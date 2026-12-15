// Hélice / espiral 3D paramétrica: genera una curva 3D visible en el visor y utilizable como
// trayectoria en Barrido (resortes, tornillos sin fin, canales helicoidales, espirales cónicas).
import { assembleWire, makeBSplineApproximation, makeHelix, type Wire } from 'replicad';
import type { BezierSegment } from '../../document/curve3d';
import type { GlobalAxis, HelixFeature, Vec3 } from '../../document/types';
import { FeatureError } from '../occtUtils';
import type { Curve3dGeometry } from './surface';

function basisFor(axis: GlobalAxis): { u: Vec3; v: Vec3; w: Vec3 } {
  if (axis === 'X') return { u: [0, 1, 0], v: [0, 0, 1], w: [1, 0, 0] };
  if (axis === 'Y') return { u: [0, 0, 1], v: [1, 0, 0], w: [0, 1, 0] };
  return { u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1] };
}

function validateHelix(f: HelixFeature) {
  if (!(f.radius > 0) || !Number.isFinite(f.radius)) throw new FeatureError(`El radio debe ser mayor que 0 (es ${f.radius})`);
  if (f.radiusEnd !== undefined && (!(f.radiusEnd > 0) || !Number.isFinite(f.radiusEnd))) {
    throw new FeatureError(`El radio final debe ser mayor que 0 (es ${f.radiusEnd})`);
  }
  if (!(f.pitch > 0) || !Number.isFinite(f.pitch)) throw new FeatureError(`El paso debe ser mayor que 0 (es ${f.pitch})`);
  if (!(f.turns > 0 && f.turns <= 50) || !Number.isFinite(f.turns)) {
    throw new FeatureError(`Las vueltas deben estar entre 0 y 50 (es ${f.turns})`);
  }
}

function sampleHelixPoints(f: HelixFeature, perTurn: number): Vec3[] {
  validateHelix(f);
  const { u, v, w } = basisFor(f.axis);
  const r0 = f.radius;
  const r1 = f.radiusEnd ?? f.radius;
  const totalHeight = f.pitch * f.turns;
  const dir = f.handedness === 'left' ? -1 : 1;
  const steps = Math.max(8, Math.round(f.turns * perTurn));
  const pts: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = dir * 2 * Math.PI * f.turns * t;
    const r = r0 + (r1 - r0) * t;
    const h = totalHeight * t;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    pts.push([
      u[0] * r * ca + v[0] * r * sa + w[0] * h,
      u[1] * r * ca + v[1] * r * sa + w[1] * h,
      u[2] * r * ca + v[2] * r * sa + w[2] * h,
    ]);
  }
  return pts;
}

/** Polilínea 3D de la hélice para mostrarla en el visor. */
export function evaluateHelix(f: HelixFeature): Curve3dGeometry {
  const pts = sampleHelixPoints(f, 24);
  const segments: BezierSegment[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const c1: Vec3 = [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3, a[2] + (b[2] - a[2]) / 3];
    const c2: Vec3 = [a[0] + (2 * (b[0] - a[0])) / 3, a[1] + (2 * (b[1] - a[1])) / 3, a[2] + (2 * (b[2] - a[2])) / 3];
    segments.push([a, c1, c2, b]);
  }
  return { vertices: pts, segments };
}

/** Wire suave de la hélice para usar como trayectoria en Barrido. */
export function buildHelixWire(f: HelixFeature): Wire {
  validateHelix(f);
  const r1 = f.radiusEnd ?? f.radius;
  const { w } = basisFor(f.axis);
  const height = f.pitch * f.turns;
  if (Math.abs(r1 - f.radius) < 1e-6) {
    return makeHelix(f.pitch, height, f.radius, [0, 0, 0], w, f.handedness === 'left');
  }
  // Espiral cónica: B-spline suave por puntos
  const pts = sampleHelixPoints(f, 20);
  const edge = makeBSplineApproximation(pts);
  try {
    return assembleWire([edge]);
  } finally {
    edge.delete();
  }
}

export function describeHelix(f: HelixFeature): string {
  const r = f.radiusEnd && Math.abs(f.radiusEnd - f.radius) > 1e-6 ? `R${f.radius}→${f.radiusEnd}` : `R${f.radius}`;
  return `${r} · paso ${f.pitch} · ${f.turns} v`;
}
