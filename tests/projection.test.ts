import { describe, it, expect, beforeAll } from 'vitest';
import { addFeature, makeExtrude, makeSketch, requiredFeatures, updateFeature } from '../src/document/ops';
import { basePlaneFrame } from '../src/document/planes';
import { DocumentFormatError, parseDocument, serializeDocument } from '../src/document/serialize';
import type { CadDocument, SketchData, SketchFeature } from '../src/document/types';
import { volume } from '../src/kernel/features/measure';
import { projectionCandidates, type ProjectionCandidate } from '../src/kernel/features/projection';
import { initOCCT } from '../src/kernel/occt';
import { RecomputeEngine } from '../src/kernel/recompute';
import { SketchBuilder } from '../src/sketch/builders';
import { SketchIndex } from '../src/sketch/model';
import { initSolver, solveSketch } from '../src/sketch/solver';
import { build, circle, profileData, rect } from './helpers';

beforeAll(async () => {
  await Promise.all([initOCCT(), initSolver()]);
}, 60_000);

const TOP = basePlaneFrame({ kind: 'base', plane: 'XY', offset: 20 });

/** Aristas proyectables del sólido del documento sobre el plano XY a z = 20. */
function candidates(doc: CadDocument): ProjectionCandidate[] {
  const e = new RecomputeEngine();
  try {
    return projectionCandidates(e.run(doc).shape!, TOP);
  } finally {
    e.dispose();
  }
}

/** La candidata cuya polilínea pasa más cerca de `p` (en el plano del sketch). */
function near(list: ProjectionCandidate[], p: [number, number], kind?: string): ProjectionCandidate {
  const seg = (a: number[], b: number[]) => {
    const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(a[0] + t * vx - p[0], a[1] + t * vy - p[1]);
  };
  const d = (c: ProjectionCandidate) => Math.min(...c.polyline.slice(1).map((q, i) => seg(c.polyline[i], q)));
  const pool = kind ? list.filter((c) => c.geometry.kind === kind) : list;
  return pool.reduce((a, b) => (d(b) < d(a) ? b : a));
}

function run(doc: CadDocument) {
  const e = new RecomputeEngine();
  try {
    const out = e.run(doc);
    return { results: out.results, vol: out.shape ? volume(out.shape.shape) : 0, sketches: out.sketches };
  } finally {
    e.dispose();
  }
}

describe('proyección de aristas sobre el plano del sketch', () => {
  it('rectas, círculos paralelos al plano y arcos salen con su forma exacta', () => {
    // Bloque 40 × 30 × 20 con un agujero de radio 4 en (5, 0).
    const doc = build({ profile: [rect(40, 30), circle(4, [5, 0])], distance: 20 });
    const list = candidates(doc);

    const right = near(list, [20, 0], 'line').geometry;
    if (right.kind !== 'line') throw new Error('se esperaba una línea');
    expect([right.p1[0], right.p2[0]]).toEqual([expect.closeTo(20, 9), expect.closeTo(20, 9)]);
    expect(Math.abs(right.p1[1] - right.p2[1])).toBeCloseTo(30, 9);

    const hole = near(list, [9, 0], 'circle').geometry;
    if (hole.kind !== 'circle') throw new Error('se esperaba un círculo');
    expect(hole.center[0]).toBeCloseTo(5, 9);
    expect(hole.center[1]).toBeCloseTo(0, 9);
    expect(hole.radius).toBeCloseTo(4, 9);

    // Las aristas verticales se ven como un punto: no se ofrecen.
    expect(list.some((c) => c.geometry.kind === 'line' && Math.hypot(c.geometry.p1[0] - c.geometry.p2[0], c.geometry.p1[1] - c.geometry.p2[1]) < 1e-6)).toBe(false);
  });

  it('un círculo visto de costado se proyecta como spline por puntos', () => {
    // Cilindro acostado: su eje va por Y; visto desde arriba los círculos de las tapas son segmentos.
    const doc = build({ profile: circle(6), distance: 20, plane: 'XZ' });
    const list = projectionCandidates((() => {
      const e = new RecomputeEngine();
      return e.run(doc).shape!;
    })(), TOP);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((c) => c.geometry.kind === 'spline')).toBe(true);
  });
});

describe('sketch con aristas proyectadas', () => {
  /** Bloque de ancho `w` y un sketch en z = 20 con el borde derecho proyectado y un círculo a 5 mm de él. */
  function plate(w: number) {
    const base = build({ profile: rect(w, 30), distance: 20 });
    const edge = near(candidates(base), [w / 2, 0], 'line');
    const b = new SketchBuilder({ entities: [], constraints: [] });
    const line = b.projected(edge.geometry, edge.ref);
    const hole = b.circle([0, 0], 3);
    const c = b.data.entities.find((e) => e.id === hole);
    if (c?.type !== 'circle') throw new Error();
    b.constrain({ type: 'distance', a: c.center, b: line, value: 5 });
    b.constrain({ type: 'coincident', a: c.center, b: 'axisX' });
    b.constrain({ type: 'radius', curve: hole, value: 3 });
    const sk = makeSketch(base, { plane: { kind: 'base', plane: 'XY', offset: 20 }, ...(b.data as SketchData) });
    let doc = addFeature(base, sk);
    doc = addFeature(doc, makeExtrude(doc, sk.id, { distance: 20, direction: 'reversed', operation: 'cut' }));
    return { doc, sketch: sk, center: c.center, line };
  }

  it('la proyección no agrega grados de libertad y sus puntos no se mueven', () => {
    const { sketch, line } = plate(40);
    const solved = solveSketch(sketch);
    expect(solved.ok).toBe(true);
    // El círculo queda totalmente definido: distancia al borde, centro sobre el eje X y radio.
    expect(solved.dof).toBe(0);
    const idx = new SketchIndex(solved.data);
    const l = idx.get(line);
    if (l?.type !== 'line') throw new Error();
    expect(idx.point(l.p1)[0]).toBeCloseTo(20, 9);
    expect(idx.point(l.p2)[0]).toBeCloseTo(20, 9);
    // Arrastrar un punto fijo no lo mueve.
    const dragged = solveSketch(sketch, [{ point: l.p1, to: [0, 0] }]);
    expect(new SketchIndex(dragged.data).point(l.p1)[0]).toBeCloseTo(20, 9);
  });

  it('el agujero queda a 5 mm del borde, y lo sigue cuando la pieza se ensancha', () => {
    const { doc, sketch, center } = plate(40);
    const r = run(doc);
    expect(r.results.map((x) => x.status)).toEqual(['ok', 'ok', 'ok', 'ok']);
    expect(r.vol).toBeCloseTo(40 * 30 * 20 - Math.PI * 9 * 20, 2);
    expect(new SketchIndex(r.sketches.get(sketch.id)!.data).point(center)[0]).toBeCloseTo(15, 6);

    // Se ensancha el bloque a 60: el borde derecho pasa de x = 20 a x = 30.
    const first = doc.features[0] as SketchFeature;
    const wide = updateFeature<SketchFeature>(doc, first.id, profileData(rect(60, 30)));
    const r2 = run(wide);
    expect(r2.results.map((x) => x.status)).toEqual(['ok', 'ok', 'ok', 'ok']);
    expect(new SketchIndex(r2.sketches.get(sketch.id)!.data).point(center)[0]).toBeCloseTo(25, 6);
    expect(r2.vol).toBeCloseTo(60 * 30 * 20 - Math.PI * 9 * 20, 2);
  });

  it('el motor vuelve a resolver el sketch cuando cambia el sólido (aunque esté en un plano base)', () => {
    const { doc, sketch, center } = plate(40);
    const e = new RecomputeEngine();
    try {
      e.run(doc);
      const first = doc.features[0] as SketchFeature;
      const out = e.run(updateFeature<SketchFeature>(doc, first.id, profileData(rect(50, 30))));
      expect(out.results[2].cached).toBe(false);
      expect(new SketchIndex(out.sketches.get(sketch.id)!.data).point(center)[0]).toBeCloseTo(20, 6);
    } finally {
      e.dispose();
    }
  });

  it('si la arista proyectada desaparece, el sketch queda en error con un mensaje claro', () => {
    const { doc, sketch, line } = plate(40);
    const broken = updateFeature<SketchFeature>(doc, sketch.id, {
      entities: sketch.entities.map((e) => (e.id === line && e.type === 'line' ? { ...e, projected: { ...e.projected!, name: 'no:existe|tampoco:existe', center: [999, 999, 999] } } : e)),
    });
    const r = run(broken);
    expect(r.results[2].status).toBe('error');
    expect(r.results[2].error).toBeTruthy();
  });

  it('depende de la feature dueña de la arista; se guarda y se vuelve a abrir', () => {
    const { doc, sketch } = plate(40);
    const extrude = doc.features[1];
    expect(requiredFeatures(sketch).has(extrude.id)).toBe(true);
    const text = serializeDocument(doc);
    expect(parseDocument(text)).toEqual(doc);
    expect(() => parseDocument(text.replace('"fixed": true', '"fixed": "sí"'))).toThrow(DocumentFormatError);
  });
});
