// Modelo del documento: única fuente de verdad del proyecto. Datos planos, inmutables y serializables a JSON.

export const DOCUMENT_FORMAT = 'cad-parametrico';
export const DOCUMENT_VERSION = 1;

export const VALID_UNITS = ['mm', 'cm', 'm', 'in'] as const;
export type LengthUnit = (typeof VALID_UNITS)[number];

export type FeatureId = string;

export type BasePlane = 'XY' | 'XZ' | 'YZ';

export type Vec3 = [number, number, number];

// ---------------------------------------------------------------- Referencias topológicas

/**
 * Referencia a una cara del sólido: nombre topológico (derivado de la historia) más una huella
 * geométrica para desempatar o recuperar la cara si el nombre cambia.
 */
export interface FaceRef {
  name: string;
  /** Tipo de superficie de OCCT (PLANE, CYLINDRE…). */
  type: string;
  center: Vec3;
  /** Solo para caras planas. */
  normal?: Vec3;
  area: number;
}

/** Referencia a una arista: nombre (par de caras vecinas) más huella geométrica. */
export interface EdgeRef {
  name: string;
  center: Vec3;
  length: number;
}

// ---------------------------------------------------------------- Sketch

/** Plano de un sketch: un plano base, una cara plana del sólido o un plano de construcción. */
export type SketchPlaneRef =
  | {
      kind: 'base';
      plane: BasePlane;
      /** Desplazamiento a lo largo de la normal del plano (mm). */
      offset: number;
    }
  | {
      kind: 'face';
      face: FaceRef;
      offset: number;
    }
  | {
      kind: 'plane';
      /** Feature de plano de construcción (tiene que estar antes en el historial). */
      plane: FeatureId;
      offset: number;
    };

/** De qué parte un plano de construcción. */
export type PlaneReference =
  | { kind: 'base'; plane: BasePlane }
  | { kind: 'plane'; plane: FeatureId }
  | { kind: 'face'; face: FaceRef };

export type SketchEntityId = string;

/**
 * Entidades implícitas de todo sketch: origen fijo y ejes. Se pueden usar en restricciones
 * pero no se guardan en `entities`.
 */
export const ORIGIN = 'origin';
export const AXIS_X = 'axisX';
export const AXIS_Y = 'axisY';
export const IMPLICIT_IDS: readonly SketchEntityId[] = [ORIGIN, AXIS_X, AXIS_Y];

export interface SketchPoint {
  id: SketchEntityId;
  type: 'point';
  x: number;
  y: number;
  /**
   * Punto fijo: su posición la da el modelo (es de una arista proyectada), no el solver. No se
   * arrastra; lo demás se acota y restringe contra él.
   */
  fixed?: true;
}

interface CurveBase {
  id: SketchEntityId;
  /** Geometría auxiliar: participa del solver pero no de los perfiles. */
  construction: boolean;
  /**
   * Arista del modelo de la que esta curva es la proyección sobre el plano del sketch. Su forma
   * se actualiza desde el modelo en cada recálculo (sus puntos son `fixed`).
   */
  projected?: EdgeRef;
}

export interface SketchLine extends CurveBase {
  type: 'line';
  p1: SketchEntityId;
  p2: SketchEntityId;
}

export interface SketchCircle extends CurveBase {
  type: 'circle';
  center: SketchEntityId;
  radius: number;
}

/** Arco antihorario desde `start` hasta `end` alrededor de `center`. */
export interface SketchArc extends CurveBase {
  type: 'arc';
  center: SketchEntityId;
  start: SketchEntityId;
  end: SketchEntityId;
}

/**
 * Spline. Con `kind` 'fit' (o sin `kind`) pasa por sus puntos, en orden. Con 'control' es una
 * curva NURBS (B-spline uniforme de grado `degree`, 3 si falta): los puntos son el polígono de
 * control, la curva empieza y termina en el primero y el último y se acerca a los demás.
 * Abierta: va del primero al último; cerrada: vuelve al primero. Los puntos son puntos comunes
 * del sketch (se acotan y se arrastran como cualquiera).
 */
/** Grado máximo de una curva NURBS del sketch (más alto se vuelve difícil de controlar). */
export const NURBS_MAX_DEGREE = 5;

export interface SketchSpline extends CurveBase {
  type: 'spline';
  points: SketchEntityId[];
  closed: boolean;
  kind?: 'fit' | 'control';
  degree?: number;
}

export type SketchCurve = SketchLine | SketchCircle | SketchArc | SketchSpline;
/**
 * Texto: su punto `point` es la esquina inferior izquierda (sobre la línea de base); se puede
 * acotar o restringir como cualquier punto. `height` es la altura de las mayúsculas (mm).
 */
export interface SketchText {
  id: SketchEntityId;
  type: 'text';
  point: SketchEntityId;
  text: string;
  height: number;
  /** Grados, antihorario. */
  angle: number;
  bold: boolean;
}

export type SketchEntity = SketchPoint | SketchCurve | SketchText;

export type SketchConstraint =
  /** Punto-punto, o punto sobre línea/círculo/arco (`b` es la curva). */
  | { id: string; type: 'coincident'; a: SketchEntityId; b: SketchEntityId }
  | { id: string; type: 'horizontal'; line: SketchEntityId }
  | { id: string; type: 'vertical'; line: SketchEntityId }
  | { id: string; type: 'parallel'; a: SketchEntityId; b: SketchEntityId }
  | { id: string; type: 'perpendicular'; a: SketchEntityId; b: SketchEntityId }
  /** Línea-círculo/arco o círculo/arco entre sí. */
  | { id: string; type: 'tangent'; a: SketchEntityId; b: SketchEntityId }
  /** Misma longitud (líneas) o mismo radio (círculos/arcos). */
  | { id: string; type: 'equal'; a: SketchEntityId; b: SketchEntityId }
  /** Longitud de una línea (sin `b`), punto-punto, punto-línea o línea-línea paralelas (mm). */
  | { id: string; type: 'distance'; a: SketchEntityId; b?: SketchEntityId; value: number }
  | { id: string; type: 'radius'; curve: SketchEntityId; value: number }
  /** Ángulo con signo de la línea `a` a la línea `b`, en grados (antihorario positivo). */
  | { id: string; type: 'angle'; a: SketchEntityId; b: SketchEntityId; value: number }
  /** Puntos `a` y `b` simétricos respecto de la recta `line`. */
  | { id: string; type: 'symmetric'; a: SketchEntityId; b: SketchEntityId; line: SketchEntityId };

export type SketchConstraintType = SketchConstraint['type'];

export interface SketchData {
  entities: SketchEntity[];
  constraints: SketchConstraint[];
}

// ---------------------------------------------------------------- Features

interface FeatureBase {
  id: FeatureId;
  name: string;
  suppressed: boolean;
  /**
   * Expresiones de campos numéricos, por ruta: `distance`, `radius`, `angle`, `thickness`,
   * `plane.offset` o `constraint:<id>` (cota de un sketch). El número guardado en el campo es
   * el último valor evaluado; la expresión manda.
   */
  exprs?: Record<string, string>;
}

/** Parámetro con nombre de la tabla de parámetros (ej. `ancho = largo / 2`). */
export interface Parameter {
  id: string;
  name: string;
  expression: string;
  comment?: string;
}

export interface SketchFeature extends FeatureBase, SketchData {
  type: 'sketch';
  plane: SketchPlaneRef;
}

export type ExtrudeDirection = 'normal' | 'reversed' | 'symmetric';
/** `intersect`: queda solo lo común entre el cuerpo nuevo y el sólido previo. */
export type BooleanOperation = 'new' | 'join' | 'cut' | 'intersect';

export interface ExtrudeFeature extends FeatureBase {
  type: 'extrude';
  /** Sketch cuyos perfiles cerrados se extruyen. Debe estar antes en el historial. */
  sketch: FeatureId;
  /** Distancia total de extrusión (mm), > 0. */
  distance: number;
  direction: ExtrudeDirection;
  operation: BooleanOperation;
  /**
   * Extrusión delgada: en lugar de las regiones cerradas, cada cadena del sketch (abierta o
   * cerrada) se extruye como pared de este espesor (mm), centrada en la curva.
   */
  thin?: number;
}

/** Eje de revolución: un eje del propio sketch o una de sus líneas. */
export type RevolveAxis =
  | { kind: 'sketchAxis'; axis: 'u' | 'v' }
  | { kind: 'sketchLine'; line: SketchEntityId };

export interface RevolveFeature extends FeatureBase {
  type: 'revolve';
  sketch: FeatureId;
  axis: RevolveAxis;
  /** Ángulo en grados (0, 360]. */
  angle: number;
  operation: BooleanOperation;
}

export interface FilletFeature extends FeatureBase {
  type: 'fillet';
  edges: EdgeRef[];
  radius: number;
  /** Radio variable: `radius` al inicio de cada arista y `radius2` al final (lineal en el medio). */
  radius2?: number;
}

export interface ChamferFeature extends FeatureBase {
  type: 'chamfer';
  edges: EdgeRef[];
  distance: number;
}

/** Vaciado hacia adentro, quitando las caras indicadas. */
export interface ShellFeature extends FeatureBase {
  type: 'shell';
  faces: FaceRef[];
  thickness: number;
}

export type GlobalAxis = 'X' | 'Y' | 'Z';

/**
 * Patrón: repite el cuerpo de una extrusión o revolución anterior y lo combina con la misma
 * operación. Lineal: `count` copias separadas `spacing` mm a lo largo de un eje global.
 * Circular: `count` copias alrededor de un eje global (por el origen) repartidas en `angle` grados.
 */
export interface PatternFeature extends FeatureBase {
  type: 'pattern';
  source: FeatureId;
  kind: 'linear' | 'circular' | 'path';
  axis: GlobalAxis;
  count: number;
  /** Lineal: distancia entre copias (mm, puede ser negativa para el otro sentido). */
  spacing: number;
  /** Circular: ángulo total (360 = vuelta completa, copias equiespaciadas). */
  angle: number;
  /** Por aristas: cadena de aristas del modelo sobre la que se reparten las copias. */
  pathEdges?: EdgeRef[];
}

/** Simetría: refleja el cuerpo de una extrusión/revolución o el cuerpo completo respecto de un plano base. */
export interface MirrorFeature extends FeatureBase {
  type: 'mirror';
  source: FeatureId;
  plane: BasePlane;
  /** Si es true, refleja el sólido completo actual (ignora `source`). */
  wholeBody?: boolean;
}

/**
 * Barrido (incluye modo «Sígueme»): un perfil cerrado (sketch o cara plana del modelo) recorre
 * una trayectoria (sketch o aristas conectadas del modelo) hasta `extent` % (por defecto 100 %).
 */
export interface SweepFeature extends FeatureBase {
  type: 'sweep';
  profile: FeatureId;
  /** Cara plana del modelo usada como perfil (tiene prioridad sobre `profile`). */
  profileFace?: FaceRef;
  path: FeatureId;
  /** Aristas del modelo usadas como trayectoria (tiene prioridad sobre `path`). */
  pathEdges?: EdgeRef[];
  /** Porcentaje del recorrido a barrer (1–100; omitido = 100 %). */
  extent?: number;
  operation: BooleanOperation;
}

/**
 * Sección de una solevación: un sketch (con un contorno cerrado, una curva abierta o un solo punto),
 * una cara del modelo (se usa su contorno exterior) o una cadena de aristas del modelo.
 */
export type LoftSection = FeatureId | { face: FaceRef } | { edges: EdgeRef[] };

/**
 * Solevación (como en Plasticity): une dos o más secciones, en orden, con una superficie suave, o
 * con caras planas entre sección y sección si `ruled`.
 * - Secciones cerradas: sólido. Secciones abiertas: superficie engrosada `thickness` mm.
 * - Un punto como primera o última sección termina en punta.
 * - `closed`: la última sección se une con la primera (anillo).
 * - `spine`: sketch con una trayectoria central que guía la forma entre las secciones.
 */
export interface LoftFeature extends FeatureBase {
  type: 'loft';
  sections: LoftSection[];
  ruled: boolean;
  operation: BooleanOperation;
  closed?: boolean;
  spine?: FeatureId;
  /** Espesor de la superficie (0 o sin indicar: superficie sin espesor, solo como cuerpo nuevo). */
  thickness?: number;
  /** Con contornos cerrados, solo la superficie lateral (sin tapas ni volumen). */
  surface?: boolean;
  /** En los extremos que son caras o aristas del modelo, continuar tangente a sus caras vecinas. */
  continuity?: boolean;
  /** Cuánto sigue la superficie a la cara vecina antes de curvarse, en cada extremo (1 = normal). */
  tensionStart?: number;
  tensionEnd?: number;
}

/**
 * Plano de construcción (como en Fusion): parte de una referencia, se gira `angle` grados
 * alrededor de un eje paralelo a X/Y/Z que pasa por el origen de la referencia, y se desplaza
 * `distance` mm a lo largo de su nueva normal. No cambia el sólido; sirve de apoyo a sketches.
 */
export interface PlaneFeature extends FeatureBase {
  type: 'plane';
  reference: PlaneReference;
  /** 'edge': gira alrededor de la recta de una arista del modelo (`axisEdge`). */
  axis: 'none' | GlobalAxis | 'edge';
  axisEdge?: EdgeRef;
  angle: number;
  distance: number;
}

/**
 * Agujero en cada centro del sketch (puntos sueltos y centros de círculos), perpendicular a su
 * plano y hacia adentro del material (contra la normal del sketch, o a favor si `reversed`).
 */
export interface HoleFeature extends FeatureBase {
  type: 'hole';
  sketch: FeatureId;
  kind: 'simple' | 'counterbore' | 'countersink';
  diameter: number;
  /** Hasta una profundidad o pasante (atraviesa todo el sólido). */
  extent: 'distance' | 'through';
  depth: number;
  /** Fondo plano o punta de mecha (118°); solo con profundidad. */
  tip: 'flat' | 'drill';
  /** Cajeado: diámetro y profundidad del alojamiento de la cabeza. */
  cbDiameter: number;
  cbDepth: number;
  /** Avellanado: diámetro en la superficie y ángulo del cono (90° para tornillos métricos). */
  csDiameter: number;
  csAngle: number;
  reversed: boolean;
  /**
   * Rosca modelada (métrica, 60°): `diameter` pasa a ser el nominal (M8 = 8); se perfora al
   * diámetro menor y se talla el hilo. `threadClearance` agranda todo (diametral) para que enrosque impreso.
   */
  thread: boolean;
  threadPitch: number;
  threadClearance: number;
}

/**
 * Rosca sobre una cara cilíndrica: interna si es un agujero (su diámetro es el menor), externa si
 * es una barra (su diámetro es el mayor). `length` 0 = toda la cara; si no, desde un extremo.
 */
export interface ThreadFeature extends FeatureBase {
  type: 'thread';
  face: FaceRef;
  pitch: number;
  clearance: number;
  length: number;
  fromStart: boolean;
}

/**
 * Pieza importada (STL o STEP), guardada dentro del documento en base64. Se escala, se gira
 * (X, luego Y, luego Z, en grados, alrededor del origen) y se traslada. 'reference': solo se ve
 * (translúcida), no cambia el sólido ni se exporta.
 */
export interface ImportFeature extends FeatureBase {
  type: 'import';
  fileName: string;
  format: 'stl' | 'step';
  data: string;
  operation: BooleanOperation | 'reference';
  position: Vec3;
  rotation: Vec3;
  scale: number;
}

/**
 * Empujar/tirar (modelado directo): mueve caras planas `distance` mm sobre su normal;
 * positiva agrega material hacia afuera, negativa lo quita.
 */
export interface PushPullFeature extends FeatureBase {
  type: 'pushpull';
  faces: FaceRef[];
  distance: number;
}

/**
 * Desfase de cara (Inset): proyecta el contorno de cada cara plana `distance` mm hacia adentro
 * y divide la cara en marco perimetral + interior, listo para Empujar/tirar o Extruir.
 */
export interface OffsetFaceFeature extends FeatureBase {
  type: 'offsetface';
  faces: FaceRef[];
  distance: number;
}

/**
 * Ángulo de desmoldeo: inclina las caras elegidas `angle` grados respecto de la dirección de
 * desmolde (la normal de la cara neutra), girándolas sobre su intersección con el plano neutro.
 */
export interface DraftFeature extends FeatureBase {
  type: 'draft';
  faces: FaceRef[];
  neutral: FaceRef;
  angle: number;
}

/** Combinar cuerpos: cada cuerpo se indica con una cara suya. */
export interface CombineFeature extends FeatureBase {
  type: 'combine';
  target: FaceRef;
  tools: FaceRef[];
  operation: 'join' | 'cut' | 'intersect';
  /** Conservar los cuerpos herramienta como cuerpos aparte. */
  keepTools: boolean;
}

/** Dividir cuerpos con un plano (desplazado `offset` mm sobre su normal). Sin `body`: todos. */
export interface SplitFeature extends FeatureBase {
  type: 'split';
  body?: FaceRef;
  plane: PlaneReference;
  offset: number;
}

/**
 * Mover o copiar cuerpos (todos si no se elige ninguno): giro de `angle` grados alrededor de un
 * eje global por el origen y después traslación (dx, dy, dz).
 */
export interface MoveFeature extends FeatureBase {
  type: 'move';
  bodies: FaceRef[];
  dx: number;
  dy: number;
  dz: number;
  axis: GlobalAxis;
  angle: number;
  copy: boolean;
}

/**
 * Parche (superficie libre): rellena un contorno cerrado de aristas del modelo con una superficie
 * suave, abombada `height` mm en el centro (0 = la más plana posible). Con `thickness` 0 queda como
 * superficie sin espesor (solo como cuerpo nuevo); si no, se engrosa esos mm. Con `tangent`, sale
 * tangente a las caras del modelo que tocan el borde (como el parche de Plasticity).
 */
export interface PatchFeature extends FeatureBase {
  type: 'patch';
  edges: EdgeRef[];
  /** Curvas 3D que también forman el borde (anteriores en el historial). */
  curves?: FeatureId[];
  height: number;
  thickness: number;
  operation: 'new' | 'join' | 'cut';
  tangent?: boolean;
}

/**
 * Vértice del modelo: el punto común de las aristas nombradas que llegan a él. `point` es dónde
 * estaba al elegirlo (desempata si queda una sola arista).
 */
export interface VertexRef {
  edges: EdgeRef[];
  point: Vec3;
}

/**
 * Asas de un tramo de curva 3D (como en Plasticity): desplazamiento del primer control respecto del
 * vértice inicial y del segundo respecto del final. Siguen al modelo si los vértices se mueven.
 */
export type Curve3dHandles = [Vec3, Vec3];

/**
 * Curva 3D que une vértices del modelo, en orden (cerrada: vuelve al primero). Cada tramo es una
 * Bézier: recto si no tiene asas, o suave con tangentes automáticas si `smooth`; las asas que se
 * arrastran en el visor quedan en `handles` (una entrada por tramo, null = automático).
 * No cambia el sólido (salvo marcar las caras por donde pasa); sirve de borde para un parche.
 */
export interface Curve3dFeature extends FeatureBase {
  type: 'curve3d';
  points: VertexRef[];
  closed: boolean;
  smooth?: boolean;
  handles?: (Curve3dHandles | null)[];
}

/** Abombar una cara plana: el borde queda fijo y el centro sube (o baja) `height` mm. */
export interface DomeFeature extends FeatureBase {
  type: 'dome';
  face: FaceRef;
  height: number;
}

/** Hélice / espiral 3D paramétrica (usable como trayectoria en Barrido). */
export interface HelixFeature extends FeatureBase {
  type: 'helix';
  radius: number;
  /** Radio final (mm); si se omite o es igual a `radius`, hélice cilíndrica. */
  radiusEnd?: number;
  pitch: number;
  turns: number;
  axis: GlobalAxis;
  handedness: 'right' | 'left';
}

/** Labio y ranura (Lip & Groove) en el borde plano de una caja vaciada para tapas con encastre. */
export interface LipGrooveFeature extends FeatureBase {
  type: 'lipgroove';
  face: FaceRef;
  kind: 'lip' | 'groove';
  height: number;
  width: number;
  clearance: number;
}

/** Relieve o grabado sobre una cara cilíndrica (Emboss / Wrap). */
export interface EmbossFeature extends FeatureBase {
  type: 'emboss';
  sketch: FeatureId;
  face: FaceRef;
  /** Positivo: relieve hacia afuera; negativo: grabado hacia adentro (mm). */
  depth: number;
  /** Posición angular alrededor del cilindro (grados). */
  angle: number;
  /** Desplazamiento a lo largo del eje del cilindro (mm). */
  offsetZ: number;
}

export type Feature =
  | SketchFeature | ExtrudeFeature | RevolveFeature | FilletFeature | ChamferFeature | ShellFeature
  | PatternFeature | MirrorFeature | SweepFeature | LoftFeature | PlaneFeature | HoleFeature | ThreadFeature | ImportFeature
  | PushPullFeature | OffsetFaceFeature | DraftFeature | CombineFeature | SplitFeature | MoveFeature | PatchFeature | DomeFeature | Curve3dFeature | HelixFeature | LipGrooveFeature | EmbossFeature;
/** Features que repiten o reflejan otra. */
export type CopyFeature = PatternFeature | MirrorFeature;
/** Features que consumen un sketch. */
export type ProfileFeature = ExtrudeFeature | RevolveFeature;
/** Features que crean cuerpo a partir de sketches (para dependencias y operación por defecto). */
export type BodyFeature = ProfileFeature | SweepFeature | LoftFeature;
export type FeatureType = Feature['type'];

export interface CadDocument {
  format: typeof DOCUMENT_FORMAT;
  version: typeof DOCUMENT_VERSION;
  units: LengthUnit;
  /** Tabla de parámetros con nombre, usables en las expresiones de las features. */
  parameters: Parameter[];
  features: Feature[];
  /**
   * Marcador de retroceso: cantidad de features activas desde el principio.
   * `null` = el marcador está al final (todas activas).
   */
  rollback: number | null;
}
