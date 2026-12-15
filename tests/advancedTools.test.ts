import { describe, it, expect, beforeAll } from 'vitest';
import {
  addFeature, emptyDocument, makeEmboss, makeExtrude, makeHelix, makeLipGroove, makeMirror, makePattern, makePushPull, makeShell, makeSketch, makeSweep,
} from '../src/document/ops';
import { parseDocument, serializeDocument } from '../src/document/serialize';
import type { CadDocument } from '../src/document/types';
import { volume } from '../src/kernel/features/measure';
import { edgeRefOf, faceRefOf, type NamedShape } from '../src/kernel/naming';
import { initOCCT } from '../src/kernel/occt';
import { RecomputeEngine } from '../src/kernel/recompute';
import { SketchBuilder } from '../src/sketch/builders';
import { initSolver } from '../src/sketch/solver';
import { isShadingMode } from '../src/viewport/shading';
import { build, circle, rect } from './helpers';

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

describe('nuevas herramientas avanzadas de modelado', () => {
  it('Empujar/tirar en caras cilíndricas: agranda/achica barras y agujeros', () => {
    // Barra cilíndrica r=10, h=20
    const cyl = build({ profile: circle(10), distance: 20 });
    const cylFace = run(cyl, (s) => {
      const idx = s.shape.faces.findIndex((f) => f.geomType === 'CYLINDRE');
      expect(idx).toBeGreaterThanOrEqual(0);
      return faceRefOf(s, idx);
    });
    const bigger = addFeature(cyl, makePushPull(cyl, [cylFace], 2));
    expect(run(bigger, (s) => volume(s.shape))).toBeCloseTo(Math.PI * 12 * 12 * 20, 0);

    const smaller = addFeature(cyl, makePushPull(cyl, [cylFace], -2));
    expect(run(smaller, (s) => volume(s.shape))).toBeCloseTo(Math.PI * 8 * 8 * 20, 0);

    // Bloque 40×40×20 con agujero pasante r=5 → empujar -1 mm agranda el agujero a r=6
    let block = build({ profile: rect(40, 40), distance: 20 });
    const holeSk = makeSketch(block, { plane: { kind: 'base', plane: 'XY', offset: 0 } });
    const hb = new SketchBuilder({ entities: [], constraints: [] });
    hb.circle([0, 0], 5);
    block = addFeature(block, { ...holeSk, ...hb.data });
    block = addFeature(block, makeExtrude(block, holeSk.id, { distance: 20, operation: 'cut' }));

    const holeFace = run(block, (s) => {
      const idx = s.shape.faces.findIndex((f) => f.geomType === 'CYLINDRE');
      expect(idx).toBeGreaterThanOrEqual(0);
      return faceRefOf(s, idx);
    });
    const widerHole = addFeature(block, makePushPull(block, [holeFace], -1));
    expect(run(widerHole, (s) => volume(s.shape))).toBeCloseTo(40 * 40 * 20 - Math.PI * 6 * 6 * 20, 0);
  });

  it('Simetría de cuerpo completo refleja y une todo el sólido', () => {
    let doc = emptyDocument();
    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'XY', offset: 0 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.rectangle([0, -10], [20, 10]);
    doc = addFeature(doc, { ...sk, ...b.data });
    doc = addFeature(doc, makeExtrude(doc, sk.id, { distance: 15, operation: 'new' }));
    const mirrored = addFeature(doc, makeMirror(doc, '', 'YZ', { wholeBody: true }));

    const { vol, solids } = run(mirrored, (s) => ({ vol: volume(s.shape), solids: s.shape.solids.length }));
    expect(solids).toBe(1);
    expect(vol).toBeCloseTo(20 * 20 * 15 * 2, 1);

    const parsed = parseDocument(serializeDocument(mirrored));
    expect(run(parsed, (s) => volume(s.shape))).toBeCloseTo(20 * 20 * 15 * 2, 1);
  });

  it('Patrón por aristas reparte copias equidistantes siguiendo una arista del modelo', () => {
    // Placa 50×20×10 (X: -25..25, Y: -10..10, Z: 0..10) + tetón 4×4×5 en X=-25..-21
    let doc = build({ profile: rect(50, 20), distance: 10 });
    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'XY', offset: 10 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.rectangle([-25, -2], [-21, 2]);
    doc = addFeature(doc, { ...sk, ...b.data });
    const boss = makeExtrude(doc, sk.id, { distance: 5, operation: 'join' });
    doc = addFeature(doc, boss);

    // Arista larga en Y=10, Z=10 (largo 50 mm)
    const edgeRef = run(doc, (s) => {
      const idx = s.shape.edges.findIndex((e) => {
        const m = e.pointAt(0.5).toTuple();
        return Math.abs(m[0]) < 1e-3 && Math.abs(m[1] - 10) < 1e-3 && Math.abs(m[2] - 10) < 1e-3;
      });
      expect(idx).toBeGreaterThanOrEqual(0);
      return edgeRefOf(s, idx);
    });

    const pat = addFeature(doc, makePattern(doc, boss.id, { kind: 'path', count: 4, pathEdges: [edgeRef] }));
    // Placa (10000) + 4 tetones de 4×4×5 (80 c/u) = 10320 (el último cae en X=25..29 parcialmente fuera o 4 copias enteras)
    expect(run(pat, (s) => volume(s.shape))).toBeCloseTo(10000 + 4 * 80, 0);
  });

  it('Hélice 3D conectada a Barrido genera un resorte sólido válido', () => {
    let doc = emptyDocument();
    const hx = makeHelix(doc, { radius: 12, pitch: 8, turns: 2, axis: 'Z', handedness: 'right' });
    doc = addFeature(doc, hx);

    // Perfil circular r=1.2 en XZ centrado en (12, 0) → punto inicial de la hélice (12, 0, 0)
    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'XZ', offset: 0 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.circle([12, 0], 1.2);
    doc = addFeature(doc, { ...sk, ...b.data });

    const sw = addFeature(doc, makeSweep(doc, sk.id, hx.id, { operation: 'new' }));
    const vol = run(sw, (s) => volume(s.shape));
    expect(vol).toBeGreaterThan(500);

    const parsed = parseDocument(serializeDocument(sw));
    expect(run(parsed, (s) => volume(s.shape))).toBeCloseTo(vol, 1);
  });

  it('Labio y ranura (Lip & Groove) crea escalón saliente y rebaje sobre caja vaciada', () => {
    let doc = build({ profile: rect(40, 30), distance: 20 });
    const topFace = run(doc, (s) => {
      const idx = s.shape.faces.findIndex((f) => Math.abs(f.center.toTuple()[2] - 20) < 1e-4);
      return faceRefOf(s, idx);
    });
    doc = addFeature(doc, makeShell(doc, [topFace], 3));
    const shelledVol = run(doc, (s) => volume(s.shape));

    const rimFace = run(doc, (s) => {
      const idx = s.shape.faces.findIndex((f) => f.geomType === 'PLANE' && Math.abs(f.center.toTuple()[2] - 20) < 1e-4);
      expect(idx).toBeGreaterThanOrEqual(0);
      return faceRefOf(s, idx);
    });

    const withLip = addFeature(doc, makeLipGroove(doc, rimFace, { kind: 'lip', height: 2, width: 1.5, clearance: 0.2 }));
    const { lipVol, lipMaxZ } = run(withLip, (s) => ({ lipVol: volume(s.shape), lipMaxZ: s.shape.boundingBox.bounds[1][2] }));
    expect(lipVol).toBeGreaterThan(shelledVol + 100);
    expect(lipMaxZ).toBeCloseTo(22, 1);

    const withGroove = addFeature(doc, makeLipGroove(doc, rimFace, { kind: 'groove', height: 2, width: 1.5, clearance: 0.2 }));
    expect(run(withGroove, (s) => volume(s.shape))).toBeLessThan(shelledVol - 100);
  });

  it('Relieve y grabado cilíndrico (Emboss) envuelve un sketch sobre un cilindro', () => {
    let doc = build({ profile: circle(15), distance: 30 });
    const baseVol = run(doc, (s) => volume(s.shape));
    const cylFace = run(doc, (s) => {
      const idx = s.shape.faces.findIndex((f) => f.geomType === 'CYLINDRE');
      return faceRefOf(s, idx);
    });

    const sk = makeSketch(doc, { plane: { kind: 'base', plane: 'XY', offset: 0 } });
    const b = new SketchBuilder({ entities: [], constraints: [] });
    b.rectangle([-4, -4], [4, 4]);
    doc = addFeature(doc, { ...sk, ...b.data });

    const relief = addFeature(doc, makeEmboss(doc, sk.id, cylFace, { depth: 2, angle: 0, offsetZ: 0 }));
    expect(run(relief, (s) => volume(s.shape))).toBeGreaterThan(baseVol + 50);

    const engrave = addFeature(doc, makeEmboss(doc, sk.id, cylFace, { depth: -2, angle: 0, offsetZ: 0 }));
    expect(run(engrave, (s) => volume(s.shape))).toBeLessThan(baseVol - 50);
  });

  it('Modo de sombreado Voladizos >45° está registrado', () => {
    expect(isShadingMode('overhang')).toBe(true);
  });
});
