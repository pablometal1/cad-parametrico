import { describe, it, expect, beforeAll } from 'vitest';
import { addFeature, emptyDocument, makeExtrude, makeSketch, makeSweep, updateFeature } from '../src/document/ops';
import { parseDocument, serializeDocument } from '../src/document/serialize';
import type { CadDocument, SweepFeature } from '../src/document/types';
import { volume } from '../src/kernel/features/measure';
import { manipulatorFor } from '../src/kernel/manipulators';
import { edgeRefOf, faceRefOf, type NamedShape } from '../src/kernel/naming';
import { initOCCT } from '../src/kernel/occt';
import { RecomputeEngine } from '../src/kernel/recompute';
import { SketchBuilder } from '../src/sketch/builders';
import { initSolver } from '../src/sketch/solver';
import { build, rect } from './helpers';

beforeAll(async () => {
  await Promise.all([initOCCT(), initSolver()]);
}, 60_000);

function run<T>(doc: CadDocument, fn: (s: NamedShape) => T): T {
  const e = new RecomputeEngine();
  try {
    const out = e.run(doc);
    const last = out.results[out.results.length - 1];
    if (last.status !== 'ok') throw new Error(`${last.status}: ${last.error}`);
    return fn(out.shape!);
  } finally {
    e.dispose();
  }
}

describe('barrido modo «Sígueme» (Follow Me)', () => {
  it('barre un perfil siguiendo aristas del modelo y recorta el recorrido con extent (%) + flecha 3D', () => {
    // Caja base 40 × 30 × 20 (X: -20..20, Y: -15..15, Z: 0..20)
    let doc = build({ profile: rect(40, 30), distance: 20 });

    // Sketch en el plano lateral X = -20 (apoyado en la arista superior X=-20..20, Y=15, Z=20)
    // Creamos un pequeño perfil cuadrado de 4×4 mm afuera de la arista superior frontal (Y=15..19, Z=20..24)
    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'YZ', offset: -20 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.rectangle([15, 20], [19, 24]);
    doc = addFeature(doc, { ...sk, ...b.data });

    // Elegimos la arista superior frontal (Y=15, Z=20, X=-20..20, largo 40 mm)
    const edgeRef = run(doc, (s) => {
      const idx = s.shape.edges.findIndex((e) => {
        const m = e.pointAt(0.5).toTuple();
        return Math.abs(m[0] - 0) < 1e-4 && Math.abs(m[1] - 15) < 1e-4 && Math.abs(m[2] - 20) < 1e-4;
      });
      expect(idx).toBeGreaterThanOrEqual(0);
      return edgeRefOf(s, idx);
    });

    // Barrido al 100% (40 mm): agrega 4 × 4 × 40 = 640 mm³
    const sw = makeSweep(doc, sk.id, '', { pathEdges: [edgeRef], extent: 100, operation: 'join' });
    const full = addFeature(doc, sw);
    expect(run(full, (s) => volume(s.shape))).toBeCloseTo(24000 + 640, 1);

    // Barrido al 50% (20 mm): agrega 4 × 4 × 20 = 320 mm³
    const half = updateFeature<SweepFeature>(full, sw.id, { extent: 50 });
    expect(run(half, (s) => volume(s.shape))).toBeCloseTo(24000 + 320, 1);

    // Manipulador 3D en la punta del 50% (X = 0, Y = 15, Z = 20)
    const e = new RecomputeEngine();
    try {
      e.run(half);
      const ctx = e.contextOf(sw.id);
      const raw = ctx ? manipulatorFor(half.features[half.features.length - 1], ctx) : null;
      const m = Array.isArray(raw) ? raw[0] : raw;
      expect(m?.kind).toBe('linear');
      if (m?.kind === 'linear') {
        expect(m.param).toBe('extent');
        expect(m.unit).toBe('%');
        expect(m.value).toBe(50);
        expect(m.min).toBe(1);
        expect(m.max).toBe(100);
        const tipX = m.origin[0] + m.dir[0] * m.value * m.factor;
        expect(tipX).toBeCloseTo(0, 2);
      }
    } finally {
      e.dispose();
    }

    // Serialización ida y vuelta
    const parsed = parseDocument(serializeDocument(half));
    expect(run(parsed, (s) => volume(s.shape))).toBeCloseTo(24000 + 320, 1);
  });

  it('usa una cara plana del modelo como perfil y la barre siguiendo una arista (como SketchUp)', () => {
    // Caja base 40 × 30 × 20 + un pequeño bloque perfil de 4×4 en X=-24..-20, Y=15..19, Z=16..20
    let doc = build({ profile: rect(40, 30), distance: 20 });
    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'YZ', offset: -20 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.rectangle([15, 16], [19, 20]);
    doc = addFeature(doc, { ...sk, ...b.data });
    doc = addFeature(doc, makeExtrude(doc, sk.id, { distance: 4, direction: 'reversed', operation: 'new' }));

    // Seleccionamos la cara del perfil en X=-20 (normal +X) y la arista superior de la caja (Y=15, Z=20, X=-20..20)
    const { profileFace, edgeRef } = run(doc, (s) => {
      const fi = s.shape.faces.findIndex((f) => {
        const c = f.center.toTuple();
        return Math.abs(c[0] - -20) < 1e-4 && Math.abs(c[1] - 17) < 1e-4 && Math.abs(c[2] - 18) < 1e-4;
      });
      const ei = s.shape.edges.findIndex((e) => {
        const m = e.pointAt(0.5).toTuple();
        return Math.abs(m[0] - 0) < 1e-4 && Math.abs(m[1] - 15) < 1e-4 && Math.abs(m[2] - 20) < 1e-4;
      });
      expect(fi).toBeGreaterThanOrEqual(0);
      expect(ei).toBeGreaterThanOrEqual(0);
      return { profileFace: faceRefOf(s, fi), edgeRef: edgeRefOf(s, ei) };
    });

    // Barrer esa cara al 25% (10 mm) como cuerpo nuevo: suma 4 × 4 × 10 = 160 mm³
    const sw = makeSweep(doc, '', '', { profileFace, pathEdges: [edgeRef], extent: 25, operation: 'new' });
    const res = addFeature(doc, sw);
    expect(run(res, (s) => volume(s.shape))).toBeCloseTo(24000 + 64 + 160, 1);
  });

  it('trayectoria en L (arriba → derecha a 90°): mantiene la sección sin aplanarse en el tramo superior', () => {
    // Perfil cuadrado 6×6 en XY (centrado en el origen)
    let doc = emptyDocument();
    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'XY', offset: 0 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.rectangle([-3, -3], [3, 3]);
    doc = addFeature(doc, { ...sk, ...b.data });
    const profileId = sk.id;

    // Trayectoria en L en XZ: sube 30 mm en +Z y dobla 90° hacia +X otros 30 mm
    const pathSk = makeSketch(doc, { plane: { kind: 'base', plane: 'XZ', offset: 0 } });
    const pb = new SketchBuilder({ entities: [], constraints: [] });
    pb.line([0, 0], [0, 30]);
    pb.line([0, 30], [30, 30]);
    doc = addFeature(doc, { ...pathSk, ...pb.data });

    const sw = makeSweep(doc, profileId, pathSk.id, { operation: 'new' });
    const res = addFeature(doc, sw);

    const { vol, bounds } = run(res, (s) => ({
      vol: volume(s.shape),
      bounds: s.shape.boundingBox.bounds,
    }));
    // Con inglete a 45° en la esquina de 90°, el volumen es exactamente área × largo total = 36 × 60 = 2160 mm³
    expect(vol).toBeCloseTo(36 * 60, 0);
    // El tramo superior tiene que sobresalir hasta Z = 33 (30 + 3), no quedarse aplanado en Z = 30
    expect(bounds[1][2]).toBeCloseTo(33, 1);
    expect(bounds[1][0]).toBeCloseTo(30, 1);
  });
});
