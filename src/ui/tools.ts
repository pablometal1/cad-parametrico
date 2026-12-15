// Herramientas de la barra y atajos de teclado (una sola fuente para la barra, el teclado y la ayuda).
import type { DrawTool } from './draw3d/controller';
import type { IconName } from './iconPaths';

export const DRAW_TOOLS: { id: DrawTool; label: string; icon: IconName; key: string }[] = [
  { id: 'point', label: 'Punto (centro de agujero)', icon: 'point', key: 'O' },
  { id: 'text', label: 'Texto (grabar o en relieve)', icon: 'text', key: 'T' },
  { id: 'line', label: 'Línea', icon: 'line', key: 'L' },
  { id: 'rectangle', label: 'Rectángulo', icon: 'rectangle', key: 'R' },
  { id: 'circle', label: 'Círculo', icon: 'circle', key: 'C' },
  { id: 'arc', label: 'Arco', icon: 'arc', key: 'A' },
  { id: 'centerRect', label: 'Rectángulo desde el centro', icon: 'centerRect', key: 'E' },
  { id: 'polygon', label: 'Polígono regular', icon: 'polygon', key: 'P' },
  { id: 'slot', label: 'Ranura', icon: 'slot', key: 'S' },
];

export type FeatureTool =
  | 'extrude' | 'revolve' | 'sweep' | 'loft' | 'helix' | 'hole' | 'thread' | 'pattern' | 'mirror' | 'fillet' | 'chamfer' | 'shell'
  | 'lipgroove' | 'emboss' | 'pushpull' | 'offsetface' | 'draft' | 'combine' | 'split' | 'move';

export const FEATURE_TOOLS: { id: FeatureTool; label: string; icon: IconName; key: string; desc: string; sepBefore?: boolean }[] = [
  { id: 'extrude', label: 'Extrusión', icon: 'extrude', key: 'Shift+E', desc: 'Extruir el sketch seleccionado o el último sin usar' },
  { id: 'revolve', label: 'Revolución', icon: 'revolve', key: 'Shift+R', desc: 'Girar el sketch seleccionado alrededor de un eje' },
  { id: 'sweep', label: 'Barrido', icon: 'sweep', key: 'Shift+B', desc: 'Barrer un perfil (sketch o cara plana) siguiendo aristas del modelo (modo Sígueme) o un sketch de trayectoria, con flecha de recorrido' },
  { id: 'loft', label: 'Solevación', icon: 'loft', key: 'Shift+L', desc: 'Unir dos o más secciones con una forma suave: contornos, puntos (punta), curvas abiertas (superficie) o la cara elegida; con trayectoria central o cerrada en anillo' },
  { id: 'helix', label: 'Hélice 3D', icon: 'helix', key: 'Shift+Y', desc: 'Crear una hélice o espiral cónica 3D para usar como trayectoria en Barrido (resortes, sinfines, canales)' },
  { id: 'hole', label: 'Agujero', icon: 'hole', key: 'Shift+H', desc: 'Agujeros en los puntos de un sketch: pasante, ciego, cajeado o avellanado, con medidas de tornillos e insertos', sepBefore: true },
  { id: 'thread', label: 'Rosca', icon: 'thread', key: 'Shift+T', desc: 'Rosca modelada en la cara cilíndrica seleccionada: interna en un agujero, externa en una barra (tornillos, tapas)' },
  { id: 'pattern', label: 'Patrón', icon: 'pattern', key: 'Shift+P', desc: 'Repetir la extrusión/revolución seleccionada (lineal o circular)', sepBefore: true },
  { id: 'mirror', label: 'Simetría', icon: 'mirror', key: 'Shift+M', desc: 'Reflejar la extrusión/revolución seleccionada respecto de un plano' },
  { id: 'fillet', label: 'Redondeo', icon: 'fillet', key: 'Shift+F', desc: 'Redondear las aristas seleccionadas', sepBefore: true },
  { id: 'chamfer', label: 'Chaflán', icon: 'chamfer', key: 'Shift+C', desc: 'Achaflanar las aristas seleccionadas' },
  { id: 'shell', label: 'Vaciado', icon: 'shell', key: 'Shift+V', desc: 'Vaciar el sólido quitando las caras seleccionadas' },
  { id: 'lipgroove', label: 'Labio/ranura', icon: 'lipgroove', key: 'Shift+U', desc: 'Crear escalón de encastre (labio macho o ranura hembra con holgura) en el borde plano de una caja vaciada' },
  { id: 'emboss', label: 'Relieve curvo', icon: 'emboss', key: 'Shift+W', desc: 'Envolver un sketch (texto o figuras) sobre una cara cilíndrica como relieve (+) o grabado (−)' },
  { id: 'draft', label: 'Desmoldeo', icon: 'draft', key: 'Shift+D', desc: 'Inclinar las caras elegidas; la última cara elegida es la neutra (la que no cambia, p. ej. la base)' },
  { id: 'pushpull', label: 'Empujar/tirar', icon: 'pushpull', key: 'Shift+Q', desc: 'Mover caras planas sobre su normal o cambiar el radio de caras cilíndricas (agujeros/pernos) directo en 3D', sepBefore: true },
  { id: 'offsetface', label: 'Desfase de cara', icon: 'offset', key: 'Shift+O', desc: 'Desfasar el contorno de las caras planas elegidas hacia adentro para dividirlas en marco e interior' },
  { id: 'combine', label: 'Combinar', icon: 'combine', key: 'Shift+J', desc: 'Unir, cortar o intersectar cuerpos: primero una cara del cuerpo destino, después una de cada herramienta' },
  { id: 'split', label: 'Dividir', icon: 'split', key: 'Shift+S', desc: 'Partir los cuerpos con un plano: la cara plana elegida, el plano de construcción elegido o XY' },
  { id: 'move', label: 'Mover/copiar', icon: 'move', key: 'Shift+G', desc: 'Trasladar y girar los cuerpos de las caras elegidas (ninguna: todos), o copiarlos' },
];

/** Plano de construcción (va junto al menú de sketch, no entre las operaciones). */
export const PLANE_TOOL = {
  label: 'Plano de construcción',
  key: 'Shift+N',
  desc: 'Desde XY/XZ/YZ, otro plano o la cara plana seleccionada: girarlo en un eje y desplazarlo una distancia',
} as const;

/** Atajos de una tecla (sin Ctrl): tecla → herramienta. */
export const DRAW_KEYS: Record<string, DrawTool> = Object.fromEntries(DRAW_TOOLS.map((t) => [t.key.toLowerCase(), t.id]));
export const FEATURE_KEYS: Record<string, FeatureTool> = Object.fromEntries(FEATURE_TOOLS.map((t) => [t.key.slice(-1).toLowerCase(), t.id]));

export const SHORTCUT_SECTIONS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'General',
    rows: [
      ['Ctrl+Z / Ctrl+Y', 'Deshacer / rehacer'],
      ['Ctrl+S', 'Guardar'],
      ['Ctrl+O', 'Abrir'],
      ['Ctrl+E', 'Exportar STL / 3MF / STEP'],
      ['F', 'Encuadrar'],
      ['Esc', 'Quitar selección / cancelar'],
      ['?', 'Esta ayuda'],
    ],
  },
  {
    title: 'Dibujar en 3D',
    rows: [
      ['K', 'Nuevo sketch (elegir plano)'],
      [PLANE_TOOL.key, PLANE_TOOL.label],
      ...DRAW_TOOLS.map((t): [string, string] => [t.key, t.label]),
      ['G', 'Grilla sí/no (mientras se dibuja)'],
      ['Enter', 'Terminar de dibujar'],
    ],
  },
  {
    title: 'Operaciones',
    rows: [
      ...FEATURE_TOOLS.map((t): [string, string] => [t.key, t.label]),
      ['Shift+X', 'Parámetros'],
    ],
  },
  {
    title: 'Modelo 3D',
    rows: [
      ['Clic', 'Seleccionar cara o arista'],
      ['Shift+clic', 'Agregar / quitar de la selección'],
      ['Shift+clic ×2', 'Medir distancia y ángulo entre dos'],
      ['Arrastrar', 'Orbitar'],
      ['Clic der.', 'Arrastrar para desplazar'],
      ['Rueda', 'Zoom'],
      ['Z', 'Sombreado: estándar, arcilla, cromo, cebra, normales'],
      ['Supr', 'Borrar la feature elegida en el historial'],
      ['Alt+↑ / Alt+↓', 'Mover la feature elegida en el historial (o arrastrarla)'],
    ],
  },
  {
    title: 'Editor de sketch',
    rows: [
      ['O T L R E C A P S', 'Las mismas herramientas de dibujo'],
      ['B', 'Spline (Enter termina; clic en el primer punto la cierra)'],
      ['X', 'Recortar (clic en el tramo a borrar)'],
      ['D', 'Desfase de la selección'],
      ['M', 'Simetría (la última línea elegida es el eje)'],
      ['G', 'Pasar a construcción'],
      ['Supr', 'Borrar selección'],
      ['Doble clic', 'Editar el valor de una cota'],
      ['Esc', 'Cancelar / seleccionar'],
    ],
  },
];
