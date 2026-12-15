// Tipos compartidos entre el hilo principal y el worker del kernel.
import type { CadDocument, EdgeRef, FaceRef, VertexRef } from '../document/types';

/** Malla lista para Three.js. Los buffers se transfieren (sin copia) desde el worker. */
export interface MeshPayload {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** Por cara B-rep: [inicioIndice, cantidadIndices] consecutivos. La cara i ocupa faceRanges[2i], faceRanges[2i+1]. */
  faceRanges: Uint32Array;
  /** Segmentos de aristas: pares de puntos xyz. */
  edgePositions: Float32Array;
  /** Por arista B-rep: [inicioPunto, cantidadPuntos]. */
  edgeRanges: Uint32Array;
  /** Por arista: 0 normal, 1 tangente (unión suave), 2 costura (no se dibuja ni se elige). */
  edgeKinds: Uint8Array;
  bbox: { min: [number, number, number]; max: [number, number, number] };
}

export type SurfaceType =
  | 'PLANE' | 'CYLINDRE' | 'CONE' | 'SPHERE' | 'TORUS'
  | 'BEZIER_SURFACE' | 'BSPLINE_SURFACE' | 'REVOLUTION_SURFACE'
  | 'EXTRUSION_SURFACE' | 'OFFSET_SURFACE' | 'OTHER_SURFACE';

export interface FaceInfo {
  index: number;
  surfaceType: SurfaceType;
  area: number;
  center: [number, number, number];
  /** Normal en el centro de la cara (orientada hacia afuera del sólido). */
  normal: [number, number, number];
  /** Solo caras cilíndricas: radio y si es un agujero (interna) o una barra. */
  cylinder?: { radius: number; internal: boolean; length: number };
}

export interface SketchLines {
  id: string;
  /** Curvas del sketch en 3D: segmentos xyz consecutivos. */
  segments: Float32Array;
  construction: Float32Array;
  /** Contorno de la cara de apoyo en coordenadas del sketch (u1,v1,u2,v2…); vacío en planos base. */
  reference: Float32Array;
  /** Plano del sketch y extensión de su geometría (u0, v0, u1, v1), para dibujarlo en 3D. */
  plane: { origin: V3; xDir: V3; yDir: V3; normal: V3 };
  bounds: [number, number, number, number];
}

type V3 = [number, number, number];

/**
 * Asa para modificar un parámetro arrastrando en 3D.
 * - lineal: el asa está en `origin + dir · value · factor`; arrastrar a lo largo de `dir` cambia el valor.
 * - angular: el asa gira alrededor de `axis` (por `center`), desde `startDir`, a distancia `radius`.
 */
export type Manipulator =
  | {
      kind: 'linear';
      featureId: string;
      /** Campo de la feature que cambia (distance, radius, dx…). */
      param: string;
      /** Color del asa (por defecto, naranja). Ejes: X rojo, Y verde, Z azul. */
      color?: number;
      /** Largo fijo del asa además del valor (mm): con valor 0 la flecha igual se ve. */
      offset?: number;
      /** Unidad de la etiqueta (por defecto mm; '' = sin unidad, p. ej. una tensión). */
      unit?: string;
      label: string;
      origin: V3;
      dir: V3;
      factor: number;
      value: number;
      min: number;
      max?: number;
    }
  | {
      kind: 'angular';
      featureId: string;
      param: 'angle';
      color?: number;
      /** Ángulo mínimo al arrastrar (por defecto 1°). */
      min?: number;
      label: string;
      center: V3;
      axis: V3;
      startDir: V3;
      radius: number;
      value: number;
      /** Largo con el que dibujar el eje de revolución. */
      axisLength: number;
    };

export type ExportFormat = 'stl' | '3mf' | 'step';
export type ExportQuality = 'low' | 'medium' | 'high';

export interface ExportResult {
  data: Uint8Array;
  mime: string;
  extension: string;
  /** Solo mallas: cantidad de triángulos y aristas abiertas (0 = malla cerrada, apta para imprimir). */
  triangles?: number;
  openEdges?: number;
  bodies: number;
}

/** Medición entre dos elementos seleccionados (caras o aristas). */
export interface Measurement {
  /** Distancia mínima (mm) y los puntos más cercanos de cada elemento. */
  distance: number;
  p1: V3;
  p2: V3;
  /** Ángulo (grados, 0..90) entre caras planas y/o aristas rectas. */
  angle?: number;
  /** Si son caras planas paralelas: distancia entre sus planos. */
  planeDistance?: number;
}

export interface MassProperties {
  /** mm³ */
  volume: number;
  /** mm² */
  area: number;
  bodies: number;
  center: V3;
  bboxMin: V3;
  bboxMax: V3;
  check: PartCheck;
}

/** Comprobación para imprimir (todo en 0 / true = bien). */
export interface PartCheck {
  /** El B-rep pasa el control geométrico de OpenCascade. */
  valid: boolean;
  /** Aristas de la malla con un solo triángulo (agujeros). */
  openEdges: number;
  /** Aristas recorridas dos veces en el mismo sentido: normales de caras vecinas en desacuerdo. */
  flippedEdges: number;
  /** Cuerpos con volumen negativo (normales hacia adentro). */
  invertedBodies: number;
  /** Pares de cuerpos que se superponen. */
  overlappingPairs: number;
  /** false si había demasiados cuerpos para compararlos todos. */
  checkedOverlap: boolean;
  /** Caras sueltas (superficies sin espesor): no forman sólido y no se exportan a STL/3MF. */
  sheetFaces: number;
}

export interface EdgeInfo {
  index: number;
  curveType: string;
  length: number;
  midpoint: [number, number, number];
}

export type FeatureStatus = 'ok' | 'error' | 'suppressed' | 'rolledBack';

export interface FeatureResult {
  id: string;
  status: FeatureStatus;
  /** Mensaje para el timeline cuando status = 'error'. */
  error?: string;
  /** Información adicional (por ejemplo, grados de libertad de un sketch). */
  info?: string;
  /** Aviso con status = 'ok': la feature se hizo, pero no exactamente como se pidió (p. ej. radio reducido). */
  warning?: string;
  /** Rosca: si es interna (agujero) o externa (barra) y el diámetro de la cara, para elegir el tipo. */
  thread?: { internal: boolean; diameter: number };
  timeMs: number;
  /** true si se reutilizó el resultado del recálculo anterior. */
  cached: boolean;
}

export interface RecomputeResult {
  features: FeatureResult[];
  /** null si no hay sólido (documento vacío o todo suprimido/retrocedido). */
  mesh: MeshPayload | null;
  /** Curvas de los sketches evaluados, en 3D (segmentos xyz consecutivos), para dibujarlas en el viewport. */
  sketches: SketchLines[];
  /** Valor (o error) de cada parámetro de la tabla. */
  parameters: { id: string; name: string; value?: number; error?: string }[];
  /** Piezas importadas como referencia: se muestran translúcidas, no se seleccionan ni exportan. */
  references: { id: string; mesh: MeshPayload }[];
  /** Planos de construcción evaluados (para dibujarlos y apoyar sketches). */
  planes: { id: string; frame: { origin: V3; xDir: V3; yDir: V3; normal: V3 } }[];
  /** Curvas 3D evaluadas: vértices y tramos Bézier [inicio, control, control, fin] (para sus asas). */
  curves: { id: string; vertices: V3[]; segments: [V3, V3, V3, V3][] }[];
  totalMs: number;
}

/** API que expone el worker. Todos los métodos son asíncronos vistos desde la UI. */
export interface KernelApi {
  init(): { occtLoadMs: number };
  recompute(doc: CadDocument, options?: { preview?: boolean }): RecomputeResult;
  faceInfo(faceIndex: number): FaceInfo;
  edgeInfo(edgeIndex: number): EdgeInfo;
  /** Referencias topológicas (nombre + huella) de caras del sólido mostrado. */
  faceRefs(indices: number[]): FaceRef[];
  /** Agrupa aristas del sólido mostrado en cadenas conectadas. */
  edgeChains(indices: number[]): number[][];
  /** Referencias topológicas de aristas del sólido mostrado. */
  edgeRefs(indices: number[]): EdgeRef[];
  /** Sugiere un radio/distancia inicial válido para las aristas elegidas (hasta `preferred`). */
  suggestEdgeSize(indices: number[], isFillet: boolean, preferred?: number): number;
  /** Vértices del sólido actual (xyz consecutivos), para enganchar líneas 3D. */
  vertices(): Float32Array;
  /** Referencias estables a vértices (índices de `vertices()`). */
  vertexRefs(indices: number[]): VertexRef[];
  /** Exporta el sólido mostrado. */
  exportModel(format: ExportFormat, quality: ExportQuality): ExportResult;
  /** Mide entre dos elementos del sólido mostrado (índices de caras y aristas, dos en total). */
  measure(faces: number[], edges: number[]): Measurement;
  /** Volumen, área, caja envolvente y centro de masa del sólido mostrado. */
  massProperties(): MassProperties;
  /** Asas de la feature (puede tener varias, como las flechas X/Y/Z de Mover). */
  manipulator(featureId: string): Manipulator[];
  /** Arma el documento de una plantilla de la biblioteca de modelos. */
  buildTemplate(id: string): CadDocument;
}

export type KernelMethod = keyof KernelApi;

export interface RpcRequest {
  id: number;
  method: KernelMethod;
  args: unknown[];
}

export type RpcResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

/**
 * Texto con el que llega una falla de ejecución dentro del WASM de OpenCascade. Después de una, la
 * memoria del kernel no es confiable: la interfaz reinicia el worker y reintenta.
 */
export const INTERNAL_ERROR = 'error interno de OpenCascade';
