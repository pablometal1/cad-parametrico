import { describe, it, expect, beforeAll } from 'vitest';
import { addFeature, makeOffsetFace, makePushPull, updateFeature } from '../src/document/ops';
import { parseDocument, serializeDocument } from '../src/document/serialize';
import type { CadDocument, OffsetFaceFeature } from '../src/document/types';
import { volume } from '../src/kernel/features/measure';
import { manipulatorFor } from '../src/kernel/manipulators';
import { faceRefOf, type NamedShape } from '../src/kernel/naming';
import { initOCCT } from '../src/kernel/occt';
import { RecomputeEngine } from '../src/kernel/recompute';
import { initSolver } from '../src/sketch/solver';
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

function lastError(doc: CadDocument): string {
  const e = new RecomputeEngine();
  try {
    const out = e.run(doc);
    return out.results[out.results.length - 1].error ?? '';
  } finally {
    e.dispose();
  }
}

function faceAt(doc: CadDocument, p: [number, number, number]) {
  return run(doc, (s) => {
    const i = s.shape.faces.findIndex((f) => {
      const c = f.center.toTuple();
      return Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) < 1e-4;
    });
    if (i < 0) throw new Error(`no hay cara en ${p}`);
    return faceRefOf(s, i);
  });
}

describe('desfase de cara (inset)', () => {
  it('divide la tapa en marco + interior y permite Empujar/tirar sobre el interior', () => {
    // Caja 40 × 30 × 20 (centrada en X=0, Y=0, tapa en Z=20)
    const box = build({ profile: rect(40, 30), distance: 20 });
    const top = faceAt(box, [0, 0, 20]);
    const of = makeOffsetFace(box, [top], 5);
    const withOffset = addFeature(box, of);

    const { faceCount, vol } = run(withOffset, (s) => ({
      faceCount: s.shape.faces.length,
      vol: volume(s.shape),
    }));
    expect(faceCount).toBe(7); // 6 originales + 1 división en la tapa
    expect(vol).toBeCloseTo(40 * 30 * 20, 1);

    // La zona interior tiene su nombre propio `${of.id}:inner:...` y se puede hundir con PushPull
    const innerRef = run(withOffset, (s) => {
      const idx = s.names.findIndex((ns) => ns.some((n) => n.startsWith(`${of.id}:inner:`)));
      expect(idx).toBeGreaterThanOrEqual(0);
      return faceRefOf(s, idx);
    });
    const pocket = addFeature(withOffset, makePushPull(withOffset, [innerRef], -8));
    // Bolsillo interior: (40 - 10) × (30 - 10) × 8 = 30 × 20 × 8 = 4800 mm³
    expect(run(pocket, (s) => volume(s.shape))).toBeCloseTo(24000 - 4800, 1);

    // Al cambiar la distancia del desfase de 5 a 8 mm, el PushPull sobrevive y actualiza el bolsillo
    const wider = updateFeature<OffsetFaceFeature>(pocket, of.id, { distance: 8 });
    // Bolsillo nuevo: (40 - 16) × (30 - 16) × 8 = 24 × 14 × 8 = 2688 mm³
    expect(run(wider, (s) => volume(s.shape))).toBeCloseTo(24000 - 2688, 1);

    // Serialización ida y vuelta
    const parsed = parseDocument(serializeDocument(wider));
    expect(run(parsed, (s) => volume(s.shape))).toBeCloseTo(24000 - 2688, 1);
  });

  it('funciona sobre la tapa circular de un cilindro y provee manipulador 3D', () => {
    const cyl = build({ profile: circle(15), distance: 20 });
    const top = faceAt(cyl, [0, 0, 20]);
    const of = makeOffsetFace(cyl, [top], 4);
    const withOffset = addFeature(cyl, of);

    const innerRef = run(withOffset, (s) => {
      expect(s.shape.faces.length).toBe(4); // pared, base, anillo, círculo interior
      const idx = s.names.findIndex((ns) => ns.some((n) => n.startsWith(`${of.id}:inner:`)));
      expect(idx).toBeGreaterThanOrEqual(0);
      return faceRefOf(s, idx);
    });

    // Tirar +5 mm del círculo interior (radio 11 mm)
    const boss = addFeature(withOffset, makePushPull(withOffset, [innerRef], 5));
    const expectedVol = Math.PI * 15 * 15 * 20 + Math.PI * 11 * 11 * 5;
    expect(run(boss, (s) => volume(s.shape))).toBeCloseTo(expectedVol, 0);

    // Manipulador lineal sobre la cara
    const e = new RecomputeEngine();
    try {
      e.run(withOffset);
      const ctx = e.contextOf(of.id);
      const raw = ctx ? manipulatorFor(of, ctx) : null;
      const m = Array.isArray(raw) ? raw[0] : raw;
      expect(m?.kind).toBe('linear');
      if (m?.kind === 'linear') {
        expect(m.param).toBe('distance');
        expect(m.value).toBe(4);
      }
    } finally {
      e.dispose();
    }
  });

  it('rechaza una distancia demasiado grande con un mensaje claro', () => {
    const box = build({ profile: rect(20, 20), distance: 10 });
    const top = faceAt(box, [0, 0, 10]);
    const tooBig = addFeature(box, makeOffsetFace(box, [top], 15));
    expect(lastError(tooBig)).toMatch(/demasiado grande|menor/i);
  });
});
