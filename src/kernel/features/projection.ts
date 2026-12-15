// Aristas del modelo proyectadas sobre el plano de un sketch: quedan como geometría del sketch
// (línea, círculo, arco o spline) con sus puntos fijos, y siguen al modelo en cada recálculo.
import type { Edge } from 'replicad';
import { toPlane, type PlaneFrame, type Vec3 } from '../../document/planes';
import type { EdgeRef, SketchData, SketchEntity, SketchEntityId } from '../../document/types';
import type { Vec2 } from '../../sketch/model';
import { EDGE_NORMAL, edgeKinds, edgeRefOf, resolveEdge, ShapeTable, type NamedShape } from '../naming';
import { FeatureError } from '../occtUtils';

/** Puntos de una spline proyectada (curvas que no quedan como línea, círculo ni arco). */
export const PROJECTED_SPLINE_POINTS = 9;

/** Forma de una arista vista sobre el plano del sketch (coordenadas del plano). */
export type ProjectedGeometry =
  | { kind: 'line'; p1: Vec2; p2: Vec2 }
  | { kind: 'circle'; center: Vec2; radius: number }
  /** Arco antihorario de `start` a `end`. */
  | { kind: 'arc'; center: Vec2; start: Vec2; end: Vec2 }
  | { kind: 'spline'; points: Vec2[]; closed: boolean };

/** Arista del modelo que se puede proyectar en un sketch, lista para dibujar y elegir. */
export interface ProjectionCandidate {
  ref: EdgeRef;
  geometry: ProjectedGeometry;
  /** Polilínea en el plano del sketch (para mostrarla y elegirla con el mouse). */
  polyline: Vec2[];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const dist2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Proyección de una arista sobre el plano. null si no deja nada útil (una recta perpendicular al
 * plano se ve como un punto).
 */
export function projectEdge(edge: Edge, frame: PlaneFrame): ProjectedGeometry | null {
  const at = (t: number) => edge.pointAt(t).toTuple() as Vec3;
  const uv = (p: Vec3): Vec2 => toPlane(frame, p);
  const [p0, p1] = [at(0), at(1)];
  if (edge.geomType === 'LINE') {
    const [a, b] = [uv(p0), uv(p1)];
    return dist2(a, b) > 1e-6 ? { kind: 'line', p1: a, p2: b } : null;
  }
  const closed = norm(sub(p0, p1)) < 1e-7;
  if (edge.geomType === 'CIRCLE') {
    // Centro y eje del círculo a partir de tres puntos.
    const [a, b, c] = [at(0), at(1 / 3), at(2 / 3)];
    const n = cross(sub(b, a), sub(c, a));
    const nl = norm(n);
    if (nl > 1e-12 && Math.abs(Math.abs(dot(n, frame.normal)) / nl - 1) < 1e-9) {
      const center = circumcenter(uv(a), uv(b), uv(c));
      if (center) {
        const radius = dist2(center, uv(a));
        if (closed) return { kind: 'circle', center, radius };
        // Arco: antihorario de `start` a `end` pasando por el punto medio.
        const [s, m, e] = [uv(p0), uv(at(0.5)), uv(p1)];
        const ang = (q: Vec2) => Math.atan2(q[1] - center[1], q[0] - center[0]);
        const ccw = (from: number, to: number) => ((to - from) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        const forward = ccw(ang(s), ang(m)) < ccw(ang(s), ang(e));
        return forward ? { kind: 'arc', center, start: s, end: e } : { kind: 'arc', center, start: e, end: s };
      }
    }
  }
  // Cualquier otra curva (o un círculo visto de costado): spline por puntos de la proyección.
  const n = PROJECTED_SPLINE_POINTS;
  const points = Array.from({ length: closed ? n - 1 : n }, (_, k) => uv(at(k / (n - 1))));
  const span = Math.max(...points.map((q) => dist2(q, points[0])));
  return span > 1e-6 ? { kind: 'spline', points, closed } : null;
}

function circumcenter(a: Vec2, b: Vec2, c: Vec2): Vec2 | null {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-12) return null;
  const [a2, b2, c2] = [a[0] ** 2 + a[1] ** 2, b[0] ** 2 + b[1] ** 2, c[0] ** 2 + c[1] ** 2];
  return [
    (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d,
    (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d,
  ];
}

/** Polilínea de la arista sobre el plano. */
function edgePolyline(edge: Edge, frame: PlaneFrame): Vec2[] {
  const n = edge.geomType === 'LINE' ? 1 : 32;
  return Array.from({ length: n + 1 }, (_, k) => toPlane(frame, edge.pointAt(k / n).toTuple() as Vec3));
}

/** Todas las aristas reales del sólido que se pueden proyectar sobre el plano. */
export function projectionCandidates(input: NamedShape, frame: PlaneFrame): ProjectionCandidate[] {
  const kinds = edgeKinds(input);
  const out: ProjectionCandidate[] = [];
  ShapeTable.edges(input.shape).items.forEach((edge, i) => {
    if (kinds[i] !== EDGE_NORMAL) return;
    const geometry = projectEdge(edge, frame);
    if (geometry) out.push({ ref: edgeRefOf(input, i), geometry, polyline: edgePolyline(edge, frame) });
  });
  return out;
}

/**
 * Actualiza la geometría proyectada del sketch desde el modelo: cada curva con `projected` toma
 * la posición actual de su arista (sus puntos son fijos para el solver). Sin proyecciones devuelve
 * los mismos datos.
 */
export function applyProjections(data: SketchData, frame: PlaneFrame, input: NamedShape | null): SketchData {
  const projected = data.entities.filter((e) => e.type !== 'point' && e.type !== 'text' && e.projected);
  if (projected.length === 0) return data;
  if (!input) throw new FeatureError('El sketch tiene aristas proyectadas, pero antes no hay un sólido');
  const table = ShapeTable.edges(input.shape);
  const points = new Map<SketchEntityId, Vec2>();
  const radii = new Map<SketchEntityId, number>();
  for (const c of projected) {
    if (c.type === 'point' || c.type === 'text' || !c.projected) continue;
    const g = projectEdge(table.items[resolveEdge(input, c.projected)], frame);
    const changed = () => new FeatureError('Una arista proyectada cambió de forma (ya no es del mismo tipo): borrala del sketch y volvé a proyectarla');
    if (!g) throw new FeatureError('Una arista proyectada quedó perpendicular al plano del sketch: borrala del sketch');
    if (c.type === 'line' && g.kind === 'line') {
      points.set(c.p1, g.p1).set(c.p2, g.p2);
    } else if (c.type === 'circle' && g.kind === 'circle') {
      points.set(c.center, g.center);
      radii.set(c.id, g.radius);
    } else if (c.type === 'arc' && g.kind === 'arc') {
      points.set(c.center, g.center).set(c.start, g.start).set(c.end, g.end);
    } else if (c.type === 'spline' && g.kind === 'spline' && c.points.length === g.points.length && c.closed === g.closed) {
      c.points.forEach((id, k) => points.set(id, g.points[k]));
    } else throw changed();
  }
  const entities = data.entities.map((e): SketchEntity => {
    if (e.type === 'point') {
      const p = points.get(e.id);
      return p ? { ...e, x: p[0], y: p[1] } : e;
    }
    if (e.type === 'circle' && radii.has(e.id)) return { ...e, radius: radii.get(e.id)! };
    return e;
  });
  return { ...data, entities };
}
