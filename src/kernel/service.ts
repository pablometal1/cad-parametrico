// Lógica del kernel, independiente del transporte: la usan el worker y los tests en Node.
import { cylinderOf } from './features/thread';
import { checkPart } from './features/check';
import { edgeFeatureWorks, fmtMax, largestThatWorks } from './features/dressup';
import { sampleSegments } from '../document/curve3d';
import { area, volumeProps } from './features/measure';
import { loadFonts } from '../sketch/text';
import { measureArea } from 'replicad';
import type { CadDocument, EdgeRef, FaceRef, Vec3, VertexRef } from '../document/types';
import { initSolver } from '../sketch/solver';
import { evaluateDocument } from '../document/evaluate';
import { buildTemplate } from '../templates';
import { initOCCT } from './occt';
import { copyMesh, displayMeshOptions, shapeToMesh } from './mesh';
import { describeError, FeatureError } from './occtUtils';
import { EDGE_NORMAL, EDGE_SEAM, EDGE_TANGENT, edgeKinds, edgeRefOf, faceRefOf, vertexRefOf, type NamedShape } from './naming';
import { RecomputeEngine } from './recompute';
import { sketchSegments } from './sketchLines';
import type {
  EdgeInfo, ExportFormat, ExportQuality, ExportResult, FaceInfo, KernelApi, Manipulator, MassProperties, Measurement, MeshPayload, RecomputeResult,
  SurfaceType,
} from './protocol';
import { getOC } from 'replicad';
import { checkWatertight, to3MF, toBinarySTL, weldMesh } from './export/meshExport';

/** Tolerancias de teselado para exportar (desvío lineal en mm, angular en radianes). */
const EXPORT_QUALITY: Record<ExportQuality, { tolerance: number; angularTolerance: number }> = {
  low: { tolerance: 0.1, angularTolerance: 0.5 },
  medium: { tolerance: 0.02, angularTolerance: 0.2 },
  high: { tolerance: 0.005, angularTolerance: 0.1 },
};
import type { EvaluatedSketch } from './features/sketch';
import { manipulatorFor } from './manipulators';

export class KernelService implements Record<keyof KernelApi, (...a: never[]) => unknown> {
  private readonly engine = new RecomputeEngine();
  /** Sólido final del último recálculo, con nombres (propiedad del motor). */
  private current: NamedShape | null = null;
  /** Resultados por sólido (el motor reutiliza el mismo objeto mientras no cambie). */
  private meshes = new WeakMap<NamedShape, MeshPayload>();
  private mass = new WeakMap<NamedShape, MassProperties>();

  constructor(private readonly wasmUrl?: string, private readonly solverWasmUrl?: string) {}

  async init(): Promise<{ occtLoadMs: number }> {
    const t0 = performance.now();
    await Promise.all([initOCCT(this.wasmUrl), initSolver(this.solverWasmUrl), loadFonts()]);
    return { occtLoadMs: Math.round(performance.now() - t0) };
  }

  recompute(doc: CadDocument, options?: { preview?: boolean }): RecomputeResult {
    const t0 = performance.now();
    const isPreview = options?.preview ?? false;
    const evaluated = evaluateDocument(doc);
    const { results, shape, sketches, planes, curves, references } = this.engine.run(evaluated.doc, evaluated.errors, { preview: isPreview });
    this.current = shape;
    // En modo vista previa interactiva (arrastre), genera una malla rápida de baja resolución sin contaminar la caché definitiva.
    const mesh = shape ? copyMesh(isPreview ? meshForDisplay(shape, true) : memo(this.meshes, shape, () => meshForDisplay(shape, false))) : null;
    return {
      features: results,
      mesh,
      sketches: [...sketches].map(([id, s]) => ({
        id,
        ...sketchSegments(s),
        reference: new Float32Array(s.reference),
        plane: { origin: s.frame.origin, xDir: s.frame.xDir, yDir: s.frame.yDir, normal: s.frame.normal },
        bounds: sketchBounds(s),
      })).concat([...curves].map(([id, c]) => {
        const pts = sampleSegments(c.segments);
        return {
        // Las curvas 3D se dibujan como las líneas de un sketch (sin plano).
        id,
        segments: new Float32Array(pts.slice(1).flatMap((p, i) => [...pts[i], ...p])),
        construction: new Float32Array(0),
        reference: new Float32Array(0),
        plane: { origin: [0, 0, 0], xDir: [1, 0, 0], yDir: [0, 1, 0], normal: [0, 0, 1] },
        bounds: [0, 0, 0, 0],
        };
      })),
      curves: [...curves].map(([id, c]) => ({ id, vertices: c.vertices, segments: c.segments })),
      parameters: evaluated.parameters,
      planes: [...planes].map(([id, f]) => ({ id, frame: { origin: f.origin, xDir: f.xDir, yDir: f.yDir, normal: f.normal } })),
      references: references.flatMap((r) => {
        try {
          const m = memo(this.meshes, r.shape, () => shapeToMesh(r.shape.shape, undefined, displayMeshOptions(r.shape.shape, true)));
          return [{ id: r.id, mesh: copyMesh(m) }];
        } catch {
          return [];
        }
      }),
      totalMs: Math.round(performance.now() - t0),
    };
  }

  faceInfo(faceIndex: number): FaceInfo {
    const shape = this.requireShape();
    const faces = shape.shape.faces;
    const face = faces[faceIndex];
    if (!face) throw new Error(`Cara ${faceIndex} fuera de rango (el sólido tiene ${faces.length})`);
    const center = face.center;
    // En caras curvas el centro de masa no está sobre la superficie (en un cilindro completo cae
    // sobre el eje y proyectarlo falla): la normal se toma en un punto de la propia superficie.
    const onSurface = face.geomType === 'PLANE' ? center : face.pointOnSurface(0.5, 0.5);
    const [nx, ny, nz] = face.normalAt(onSurface).toTuple();
    const len = Math.hypot(nx, ny, nz) || 1;
    return {
      index: faceIndex,
      surfaceType: face.geomType as SurfaceType,
      area: measureArea(face),
      center: center.toTuple(),
      normal: [nx / len, ny / len, nz / len],
      cylinder: cylinderInfo(face),
    };
  }

  edgeInfo(edgeIndex: number): EdgeInfo {
    const edges = this.requireShape().shape.edges;
    const e = edges[edgeIndex];
    if (!e) throw new Error(`Arista ${edgeIndex} fuera de rango (el sólido tiene ${edges.length})`);
    return { index: edgeIndex, curveType: e.geomType, length: e.length, midpoint: e.pointAt(0.5).toTuple() };
  }

  buildTemplate(id: string): CadDocument {
    return buildTemplate(id, this);
  }

  faceRefs(indices: number[]): FaceRef[] {
    const shape = this.requireShape();
    return indices.map((i) => faceRefOf(shape, i));
  }

  vertices(): Float32Array {
    return new Float32Array(this.vertexTable().flatMap((v) => v.point));
  }

  vertexRefs(indices: number[]): VertexRef[] {
    const shape = this.requireShape();
    const table = this.vertexTable();
    return indices.map((i) => {
      const v = table[i];
      if (!v) throw new FeatureError(`El vértice ${i} no existe`);
      return vertexRefOf(shape, v.edges, v.point);
    });
  }

  /** Vértices únicos del sólido actual, cada uno con una arista real que lo toca. */
  private vertexTable(): { point: Vec3; edges: number[] }[] {
    const shape = this.requireShape();
    if (this.vertexCache?.shape === shape) return this.vertexCache.items;
    const kinds = edgeKinds(shape);
    const items: { point: Vec3; edges: number[] }[] = [];
    shape.shape.edges.forEach((e, i) => {
      if (kinds[i] === EDGE_SEAM) return;
      for (const p of [e.startPoint.toTuple() as Vec3, e.endPoint.toTuple() as Vec3]) {
        const v = items.find((x) => Math.hypot(x.point[0] - p[0], x.point[1] - p[1], x.point[2] - p[2]) < 1e-6);
        if (v) {
          if (!v.edges.includes(i)) v.edges.push(i);
        } else items.push({ point: p, edges: [i] });
      }
    });
    this.vertexCache = { shape, items };
    return items;
  }

  private vertexCache: { shape: NamedShape; items: { point: Vec3; edges: number[] }[] } | null = null;

  /** Agrupa aristas en cadenas conectadas por sus extremos (cada cadena, una sección de solevación). */
  edgeChains(indices: number[]): number[][] {
    const edges = this.requireShape().shape.edges;
    const ends = indices.map((i) => [edges[i].startPoint.toTuple(), edges[i].endPoint.toTuple()]);
    const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;
    const touch = (a: number, b: number) => ends[a].some((p) => ends[b].some((q) => near(p, q)));
    const group = indices.map((_, k) => k);
    const find = (k: number): number => (group[k] === k ? k : (group[k] = find(group[k])));
    for (let a = 0; a < indices.length; a++) for (let b = a + 1; b < indices.length; b++) if (touch(a, b)) group[find(a)] = find(b);
    const out = new Map<number, number[]>();
    indices.forEach((idx, k) => out.set(find(k), [...(out.get(find(k)) ?? []), idx]));
    return [...out.values()];
  }

  edgeRefs(indices: number[]): EdgeRef[] {
    const shape = this.requireShape();
    const kinds = edgeKinds(shape);
    const valid = indices.filter((i) => kinds[i] === EDGE_NORMAL);
    if (valid.length === 0) {
      const bad = indices.filter((i) => kinds[i] !== EDGE_NORMAL);
      const what = bad.every((i) => kinds[i] === EDGE_SEAM)
        ? 'es una costura de la superficie, no un borde real'
        : bad.every((i) => kinds[i] === EDGE_TANGENT)
          ? 'une dos caras tangentes (transición suave)'
          : 'es tangente o una costura';
      const n = bad.length === 1 ? 'Una de las aristas elegidas' : `${bad.length} de las aristas elegidas`;
      throw new Error(`${n} ${what}: no se puede redondear ni achaflanar. Elegí bordes con esquina viva.`);
    }
    return valid.map((i) => edgeRefOf(shape, i));
  }

  /**
   * Calcula un radio/distancia inicial que funcione para las aristas elegidas: si `preferred`
   * entra directamente lo devuelve; si no, busca por bisección el mayor valor válido.
   */
  suggestEdgeSize(indices: number[], isFillet: boolean, preferred = isFillet ? 2 : 1): number {
    const shape = this.requireShape();
    const kinds = edgeKinds(shape);
    const valid = [...new Set(indices.filter((i) => kinds[i] === EDGE_NORMAL))];
    if (valid.length === 0) return preferred;
    if (edgeFeatureWorks(shape, valid, isFillet, preferred)) return preferred;
    const max = largestThatWorks(preferred, (v) => edgeFeatureWorks(shape, valid, isFillet, v));
    if (max === null) return preferred;
    const safe = Number(fmtMax(max * 0.9));
    return safe > 0 ? safe : preferred;
  }

  async exportModel(format: ExportFormat, quality: ExportQuality): Promise<ExportResult> {
    const shape = this.requireShape().shape;
    const solids = shape.solids;
    if (solids.length === 0) throw new Error('No hay sólidos para exportar');
    if (format === 'step') {
      const blob = shape.blobSTEP();
      return { data: new Uint8Array(await blob.arrayBuffer()), mime: 'model/step', extension: 'step', bodies: solids.length };
    }
    const opts = EXPORT_QUALITY[quality];
    const meshes = solids.map((s) => {
      const m = s.mesh(opts);
      return weldMesh(m.vertices, m.triangles);
    });
    const triangles = meshes.reduce((n, m) => n + m.triangles.length / 3, 0);
    const openEdges = meshes.reduce((n, m) => {
      const c = checkWatertight(m);
      return n + c.boundaryEdges + c.nonManifoldEdges;
    }, 0);
    const data = format === 'stl' ? toBinarySTL(meshes) : to3MF(meshes, meshes.map((_, i) => `Cuerpo ${i + 1}`));
    return {
      data,
      mime: format === 'stl' ? 'model/stl' : 'model/3mf',
      extension: format,
      triangles,
      openEdges,
      bodies: solids.length,
    };
  }

  measure(faceIdx: number[], edgeIdx: number[]): Measurement {
    const shape = this.requireShape().shape;
    const faces = shape.faces;
    const edges = shape.edges;
    const items = [
      ...faceIdx.map((i) => ({ kind: 'face' as const, s: faces[i] })),
      ...edgeIdx.map((i) => ({ kind: 'edge' as const, s: edges[i] })),
    ];
    if (items.length !== 2 || items.some((x) => !x.s)) throw new Error('Para medir elegí exactamente dos elementos (caras o aristas)');
    const oc = getOC();
    const range = new oc.Message_ProgressRange();
    const ext = new oc.BRepExtrema_DistShapeShape(items[0].s.wrapped, items[1].s.wrapped, undefined, undefined, range);
    try {
      if (!ext.IsDone() || ext.NbSolution() < 1) throw new Error('No se pudo medir la distancia');
      const a = ext.PointOnShape1(1);
      const b = ext.PointOnShape2(1);
      const result: Measurement = { distance: ext.Value(), p1: [a.X(), a.Y(), a.Z()], p2: [b.X(), b.Y(), b.Z()] };
      a.delete();
      b.delete();
      // Direcciones: normal de cara plana o dirección de arista recta.
      const dirOf = (x: (typeof items)[number]): { v: [number, number, number]; plane: boolean } | null => {
        if (x.kind === 'face') {
          const f = x.s as (typeof faces)[number];
          if (f.geomType !== 'PLANE') return null;
          return { v: unit(f.normalAt(f.center).toTuple()), plane: true };
        }
        const e = x.s as (typeof edges)[number];
        if (e.geomType !== 'LINE') return null;
        const p0 = e.pointAt(0).toTuple();
        const p1 = e.pointAt(1).toTuple();
        return { v: unit([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), plane: false };
      };
      const d1 = dirOf(items[0]);
      const d2 = dirOf(items[1]);
      if (d1 && d2) {
        const dot = Math.abs(d1.v[0] * d2.v[0] + d1.v[1] * d2.v[1] + d1.v[2] * d2.v[2]);
        let deg = (Math.acos(Math.min(1, dot)) * 180) / Math.PI;
        // Recta contra plano: el ángulo es el complemento del ángulo con la normal.
        if (d1.plane !== d2.plane) deg = 90 - deg;
        result.angle = Math.abs(deg) < 1e-9 ? 0 : deg;
        if (d1.plane && d2.plane && dot > 1 - 1e-9) {
          const f1 = items[0].s as (typeof faces)[number];
          const f2 = items[1].s as (typeof faces)[number];
          const c1 = f1.center.toTuple();
          const c2 = f2.center.toTuple();
          result.planeDistance = Math.abs((c2[0] - c1[0]) * d1.v[0] + (c2[1] - c1[1]) * d1.v[1] + (c2[2] - c1[2]) * d1.v[2]);
        }
      }
      return result;
    } finally {
      ext.delete();
      range.delete();
    }
  }

  massProperties(): MassProperties {
    const named = this.requireShape();
    return memo(this.mass, named, () => this.computeMassProperties(named));
  }

  private computeMassProperties(named: NamedShape): MassProperties {
    const shape = named.shape;
    const vol = volumeProps(shape);
    try {
      const c = vol.CentreOfMass();
      const center: [number, number, number] = [c.X(), c.Y(), c.Z()];
      c.delete();
      const [min, max] = shape.boundingBox.bounds;
      return {
        volume: vol.Mass(),
        area: area(shape),
        bodies: shape.solids.length,
        center,
        bboxMin: [min[0], min[1], min[2]],
        bboxMax: [max[0], max[1], max[2]],
        check: checkPart(shape, this.meshes.get(named)),
      };
    } finally {
      vol.delete();
    }
  }

  manipulator(featureId: string): Manipulator[] {
    const ctx = this.engine.contextOf(featureId);
    const feature = ctx?.doc.features.find((f) => f.id === featureId);
    const m = ctx && feature ? manipulatorFor(feature, ctx) : null;
    return m === null ? [] : Array.isArray(m) ? m : [m];
  }

  dispose() {
    this.engine.dispose();
    this.current = null;
  }

  private requireShape(): NamedShape {
    if (!this.current) throw new Error('No hay sólido cargado');
    return this.current;
  }
}

/** Extensión (u0, v0, u1, v1) de la geometría y del contorno de referencia de un sketch, con margen. */
function sketchBounds(s: EvaluatedSketch): [number, number, number, number] {
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
  const grow = (u: number, v: number) => {
    u0 = Math.min(u0, u); v0 = Math.min(v0, v); u1 = Math.max(u1, u); v1 = Math.max(v1, v);
  };
  for (const e of s.data.entities) if (e.type === 'point') grow(e.x, e.y);
  for (const e of s.data.entities) {
    if (e.type !== 'circle') continue;
    const c = s.data.entities.find((p) => p.id === e.center);
    if (c?.type === 'point') {
      grow(c.x - e.radius, c.y - e.radius);
      grow(c.x + e.radius, c.y + e.radius);
    }
  }
  for (let i = 0; i + 1 < s.reference.length; i += 2) grow(s.reference[i], s.reference[i + 1]);
  if (!Number.isFinite(u0)) return [-25, -25, 25, 25];
  const m = Math.max(5, 0.15 * Math.max(u1 - u0, v1 - v0));
  return [u0 - m, v0 - m, u1 + m, v1 + m];
}

function unit(v: number[]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cylinderInfo(face: Parameters<typeof cylinderOf>[0]): FaceInfo['cylinder'] {
  if (face.geomType !== 'CYLINDRE') return undefined;
  try {
    const c = cylinderOf(face);
    return { radius: c.radius, internal: c.internal, length: c.z1 - c.z0 };
  } catch {
    return undefined;
  }
}

/**
 * Malla para el viewport, con precisión según el tamaño. Si OpenCascade falla con la fina
 * (pasa con superficies complejas, como roscas largas), se intenta una más gruesa.
 */
const MAX_DISPLAY_TRIANGLES = 150_000;

function meshForDisplay(shape: NamedShape, coarse = false): MeshPayload {
  if (coarse) {
    try {
      // En vista previa interactiva (arrastre) omitimos edgeKinds (evita 2*E proyecciones de normales).
      return shapeToMesh(shape.shape, undefined, displayMeshOptions(shape.shape, true));
    } catch {
      // Si falla la gruesa, intenta la estándar abajo
    }
  }
  const kinds = edgeKinds(shape);
  try {
    const fine = shapeToMesh(shape.shape, kinds, displayMeshOptions(shape.shape));
    if (fine.indices.length / 3 <= MAX_DISPLAY_TRIANGLES) return fine;
    // Demasiados triángulos (superficies como roscas de paso grande): una más gruesa, si es menor.
    const coarseMesh = shapeToMesh(shape.shape, kinds, displayMeshOptions(shape.shape, true));
    return coarseMesh.indices.length < fine.indices.length ? coarseMesh : fine;
  } catch {
    try {
      return shapeToMesh(shape.shape, kinds, displayMeshOptions(shape.shape, true));
    } catch (err) {
      throw new Error(`No se pudo generar la malla para mostrar la pieza (${describeError(err)})`);
    }
  }
}

function memo<K extends object, V>(map: WeakMap<K, V>, key: K, make: () => V): V {
  let v = map.get(key);
  if (v === undefined) {
    v = make();
    map.set(key, v);
  }
  return v;
}
