// Guía completa e integrada de todas las herramientas, menús, restricciones y análisis de FormaKit3D CAD.

export interface GuideItem {
  name: string;
  key?: string;
  summary: string;
  steps: string[];
  tip?: string;
}

export interface GuideCategory {
  title: string;
  items: GuideItem[];
}

export const GUIDE_CATEGORIES: GuideCategory[] = [
  {
    title: '1. Navegación 3D, Archivo y Proyectos',
    items: [
      {
        name: 'Navegación en el visor 3D',
        key: 'F · Esc',
        summary: 'Control de cámara, selección de geometría y manipuladores 3D interactivos.',
        steps: [
          'Arrastrar con botón izquierdo: orbitar. Botón derecho: desplazar (pan). Rueda: zoom.',
          'Clic en el Cubo de vistas (esquina superior derecha) para ir a vistas estándar (Frente, Planta, Derecha, Isométrica).',
          'Botón de Proyección (visor): alterna entre Perspectiva y Ortográfica. Tecla F encuadra toda la pieza.',
          'Clic selecciona una cara o arista; Shift+clic suma o quita elementos; Esc limpia la selección.',
        ],
        tip: 'Podés hacer clic sobre la etiqueta numérica naranja de cualquier flecha 3D para escribir la medida exacta.',
      },
      {
        name: 'Archivo, Biblioteca e Importación',
        key: 'Ctrl+O · Ctrl+S',
        summary: 'Gestión de proyectos (.cad.json), plantillas paramétricas listas para usar e importación de archivos externos.',
        steps: [
          'Menú Archivo → Nuevo, Abrir (Ctrl+O), Guardar (Ctrl+S) y Guardar como.',
          'Biblioteca de modelos: carga proyectos paramétricos completos (Caja transportadora, Caja de seguridad SSC) listos para editar.',
          'Importar STL / STEP: incorpora mallas STL o sólidos STEP al historial (repara sólidos o los carga como referencia visual).',
        ],
      },
      {
        name: 'Unidades y escala del proyecto',
        summary: 'Cambia las unidades de visualización o escala geométricamente todo el modelo.',
        steps: [
          'Tocá el botón de unidades en la barra superior o en la barra de estado inferior (mm, cm, m, in).',
          'Elegí si querés solo cambiar la unidad mostrada o escalar las medidas del modelo completo.',
        ],
      },
      {
        name: 'Historial paramétrico (Timeline)',
        key: 'Alt+↑ / Alt+↓ · Supr',
        summary: 'Árbol cronológico editable: podés retroceder en el tiempo, suprimir operaciones o reordenarlas.',
        steps: [
          'Arrastrá una feature en el historial (o usá Alt+↑ / Alt+↓) para cambiar el orden de cálculo.',
          'Marcador de retroceso (Rollback): movelo arriba de cualquier feature para ver y editar el modelo en ese momento.',
          'Usá los botones de cada fila para Editar sketch, Suprimir/Reactivar temporalmente o Borrar (Supr).',
        ],
      },
    ],
  },
  {
    title: '2. Dibujo 2D y Editor de Sketch',
    items: [
      {
        name: 'Dibujo directo en 3D y Nuevo sketch',
        key: 'K · G · Enter',
        summary: 'Permite dibujar perfiles directamente sobre cualquier cara plana, plano base (XY/XZ/YZ) o plano de construcción.',
        steps: [
          'Seleccioná una cara plana (o apretá K para elegir plano) y tocá una herramienta de dibujo.',
          'Usá G para activar/desactivar el ajuste a la grilla (mantené Alt al hacer clic para posición libre).',
          'Apretá Enter para terminar, o tocá «Cotas y restricciones» para abrir el editor 2D completo.',
        ],
      },
      {
        name: 'Herramientas de dibujo 2D (12 tipos)',
        key: 'O T L R E C A P S B N',
        summary: 'Conjunto completo de entidades geométricas para crear perfiles cerrados, curvas abiertas, texto y centros.',
        steps: [
          'Básicas: Punto (O, centros de agujeros), Línea (L), Rectángulo (R), Rectángulo desde el centro (E), Círculo (C), Arco (A).',
          'Perfiles especiales: Polígono regular (P), Ranura (S) y Texto (T, listo para extruir o grabar).',
          'Curvas libres: Spline por puntos (B, pasa por los puntos) y Curva NURBS (N, por puntos de control).',
        ],
      },
      {
        name: 'Edición dentro del sketch (6 herramientas)',
        key: 'X · D · M · G',
        summary: 'Modifica y multiplica trazos 2D manteniendo relaciones paramétricas.',
        steps: [
          'Recortar (X): clic en el tramo a borrar entre dos cruces.',
          'Desfase (D): copia paralela del contorno a una distancia (negativa = hacia adentro).',
          'Redondeo de esquina: redondea el vértice o esquina entre dos líneas con un arco tangente.',
          'Simetría (M): refleja entidades respecto de la última línea/eje elegido (queda vinculada).',
          'Patrón lineal / Patrón circular 2D: repite entidades dentro del sketch. Tecla G pasa a línea de construcción.',
        ],
      },
      {
        name: 'Restricciones geométricas y cotas (Solver 2D)',
        summary: '11 restricciones resueltas automáticamente por el solver para que tu sketch no se deforme al cambiar medidas.',
        steps: [
          'Geométricas: Coincidente (◉), Horizontal (H), Vertical (V), Paralelo (∥), Perpendicular (⊥), Tangente (T), Igual (=) y Simétrico (⇋).',
          'Cotas numéricas: Distancia, Radio y Ángulo. Hacé doble clic en una cota para editar su valor o poner una fórmula.',
          'Aristas proyectadas: cuando el sketch apoya sobre una cara, podés referenciar los bordes del sólido para que el sketch los siga.',
        ],
        tip: 'Cuando el indicador marca 0 grados de libertad (DOF), el sketch está completamente definido.',
      },
      {
        name: 'Plano de construcción',
        key: 'Shift+N',
        summary: 'Crea planos auxiliares desplazados o girados desde XY/XZ/YZ, otro plano o una cara plana.',
        steps: [
          'Opcionalmente seleccioná una cara plana o plano existente y presioná Shift+N.',
          'Configurá el Desplazamiento en mm y, si querés inclinarlo, elegí un eje (X/Y/Z o una arista recta) y el Ángulo.',
        ],
      },
    ],
  },
  {
    title: '3. Creación de Sólidos',
    items: [
      {
        name: 'Extrusión (sólida y delgada)',
        key: 'Shift+E',
        summary: 'Convierte perfiles cerrados en sólidos o curvas abiertas en paredes/nervios de espesor configurable.',
        steps: [
          'Dibujá un sketch cerrado (o abierto para extrusión delgada) y tocá Extrusión (Shift+E).',
          'Arrastrá la flecha 3D o ingresá Distancia, Dirección (Normal, Invertida, Simétrica) y Operación (Nuevo, Unir, Cortar, Intersección).',
          'Opcional: configurá Espesor de pared (extrusión delgada) o ángulo de salida.',
        ],
      },
      {
        name: 'Revolución',
        key: 'Shift+R',
        summary: 'Gira un perfil cerrado alrededor de un eje para crear piezas cilíndricas o torneadas.',
        steps: [
          'Dibujá el perfil cerrado a un solo lado del eje (sin cruzarlo).',
          'Tocá Revolución (Shift+R), elegí el eje (X, Y, Z o una línea del sketch), el Ángulo (hasta 360°) y la Operación.',
        ],
      },
      {
        name: 'Barrido y modo «Sígueme» (Follow Me)',
        key: 'Shift+B',
        summary: 'Barre un perfil por dos sketches, una Hélice 3D, o una cara/sketch siguiendo aristas del modelo con flecha de recorrido.',
        steps: [
          'Modo Sígueme: seleccioná una cara plana (o sketch cerrado) + una o más aristas conectadas con Shift+clic y tocá Barrido (Shift+B).',
          'Arrastrá la flecha 3D de Recorrido (1–100 %) para extruir exactamente hasta el punto que quieras.',
          'En esquinas de 90° (ej. arriba → derecha) aplica inglete automático (RightCorner) sin aplanar la sección.',
        ],
        tip: 'También podés elegir una Hélice 3D en «Trayectoria» para crear resortes y tornillos sin fin.',
      },
      {
        name: 'Solevación (Loft)',
        key: 'Shift+L',
        summary: 'Une dos o más secciones (sketches, caras, aristas o puntos) en un sólido o superficie suave.',
        steps: [
          'Creá dos o más sketches (o elegí caras/aristas de dos cuerpos con Shift+clic) y tocá Solevación (Shift+L).',
          'Opciones: Reglada (caras planas), Cerrar (en anillo), Trayectoria central, Solo superficie y Espesor.',
          'Con secciones del modelo, activá Tangente y arrastrá las flechas de Tensión inicio/fin para controlar la curvatura.',
        ],
      },
      {
        name: 'Hélice / Espiral 3D',
        key: 'Shift+Y',
        summary: 'Genera una curva helicoidal cilíndrica o cónica 3D utilizable como trayectoria en Barrido.',
        steps: [
          'Tocá Hélice 3D (Shift+Y) y configurá Radio, Paso, Vueltas, Eje (X/Y/Z), Sentido (Derecha/Izquierda) y Radio final.',
          'Dibujá el perfil cerrado en el inicio de la hélice y aplicá Barrido (Shift+B).',
        ],
      },
    ],
  },
  {
    title: '4. Modelado Directo sobre Caras',
    items: [
      {
        name: 'Empujar / tirar (planas y cilíndricas)',
        key: 'Shift+Q',
        summary: 'Mueve caras planas sobre su normal o cambia directamente el radio de barras, pernos y agujeros cilíndricos en 3D.',
        steps: [
          'Seleccioná una o más caras planas o cilíndricas y tocá Empujar/tirar (Shift+Q).',
          'Positivo (+): agrega material (avanza la cara / agranda perno / achica agujero). Negativo (−): quita material (achica perno / agranda agujero).',
        ],
        tip: 'Perfecto para ajustar holguras de impresión 3D (−0.2 mm en un agujero) sin editar sketches.',
      },
      {
        name: 'Desfase de cara (Inset)',
        key: 'Shift+O',
        summary: 'Proyecta el contorno de una cara plana hacia adentro y la divide en marco perimetral + zona interior.',
        steps: [
          'Seleccioná una o más caras planas (rectángulos, polígonos, círculos) y tocá Desfase de cara (Shift+O).',
          'Ajustá la distancia arrastrando la flecha 3D o ingresando mm.',
          'Luego seleccioná el interior o el marco y aplicá Empujar/tirar (Shift+Q) o Barrido.',
        ],
      },
      {
        name: 'Labio y ranura (encastre para tapas)',
        key: 'Shift+U',
        summary: 'Genera un escalón macho (Labio) o hembra (Ranura) con holgura configurable en el borde de una caja vaciada.',
        steps: [
          'Vaciá la pieza con Vaciado (Shift+V).',
          'Seleccioná la cara plana anular del borde superior y tocá Labio/ranura (Shift+U).',
          'Elegí Labio o Ranura, Altura, Ancho y Holgura (ej. 0.2 mm para impresión 3D).',
        ],
      },
      {
        name: 'Relieve / Grabado cilíndrico (Emboss)',
        key: 'Shift+W',
        summary: 'Envuelve texto o cualquier perfil cerrado de un sketch alrededor de una cara cilíndrica.',
        steps: [
          'Creá un sketch con Texto (T) o figuras cerradas.',
          'Seleccioná una cara cilíndrica del modelo y tocá Relieve curvo (Shift+W).',
          'Configurá Profundidad (+ relieve hacia afuera / − grabado hacia adentro), Ángulo (°) y Altura en eje (mm).',
        ],
      },
    ],
  },
  {
    title: '5. Acabado, Vaciado, Agujeros y Roscas',
    items: [
      {
        name: 'Redondeo (constante, variable y adaptativo)',
        key: 'Shift+F',
        summary: 'Redondea aristas vivas con propagación tangente, radio variable y adaptación automática en paredes finas.',
        steps: [
          'Seleccioná una o más aristas (Shift+clic) y tocá Redondeo (Shift+F).',
          'Arrastrá la flecha o escribí el Radio. Podés definir un Radio final distinto para redondeo variable.',
          'Si el radio supera una pared angosta, el motor adapta el radio máximo admisible y lo avisa en el historial.',
        ],
      },
      {
        name: 'Chaflán',
        key: 'Shift+C',
        summary: 'Crea biseles a 45° en las aristas seleccionadas.',
        steps: [
          'Seleccioná una o más aristas vivas y tocá Chaflán (Shift+C).',
          'Ajustá la Distancia en mm arrastrando la flecha o en el panel.',
        ],
        tip: 'En impresión 3D, un chaflán en la base suele imprimirse más limpio que un redondeo (sin voladizo pronunciado).',
      },
      {
        name: 'Vaciado (Shell)',
        key: 'Shift+V',
        summary: 'Ahueca el sólido dejando paredes de espesor uniforme y abriendo las caras elegidas.',
        steps: [
          'Seleccioná una o más caras a quitar (ej. la tapa superior) y tocá Vaciado (Shift+V).',
          'Definí el Espesor de pared en mm. Funciona incluso después de redondeos o sobre piezas ya vaciadas.',
        ],
      },
      {
        name: 'Agujero (ISO e insertos térmicos)',
        key: 'Shift+H',
        summary: 'Perfora agujeros pasantes, ciegos, cajeados (counterbore) o avellanados (countersink) con normas métricas.',
        steps: [
          'Creá un sketch con Puntos (O) — o seleccioná una cara plana y tocá Shift+H para marcar los centros directo.',
          'Elegí un preset de tornillo métrico (M2–M10) o inserto térmico, tipo de cabeza, profundidad y si querés tallar rosca.',
        ],
      },
      {
        name: 'Rosca real 3D',
        key: 'Shift+T',
        summary: 'Talla hilos métricos reales (internos en agujeros o externos en barras) aptos para impresión 3D.',
        steps: [
          'Seleccioná una cara cilíndrica y tocá Rosca (Shift+T); sugiere automáticamente el paso grueso ISO.',
          'Ajustá Paso, Largo parcial (desde inicio o fin) y Holgura (0.15–0.25 mm recomendado para que enrosque suave).',
        ],
      },
      {
        name: 'Ángulo de desmoldeo (Draft)',
        key: 'Shift+D',
        summary: 'Inclina paredes respecto de una cara plana neutra para desmoldar piezas o moldes.',
        steps: [
          'Seleccioná las caras a inclinar y, al final, la cara plana neutra (ej. la base) con Shift+clic.',
          'Tocá Desmoldeo (Shift+D) e indicá el Ángulo en grados.',
        ],
      },
    ],
  },
  {
    title: '6. Patrones, Simetría y Operaciones de Cuerpos',
    items: [
      {
        name: 'Patrón (Lineal, Circular y Por aristas)',
        key: 'Shift+P',
        summary: 'Repite una extrusión o revolución en línea, en círculo o siguiendo aristas conectadas del modelo.',
        steps: [
          'Elegí en el historial la extrusión/revolución a repetir (o seleccioná aristas del modelo para patrón por trayectoria).',
          'Tocá Patrón (Shift+P), elegí Lineal, Circular o Por aristas y configurá Cantidad y Separación / Ángulo.',
        ],
      },
      {
        name: 'Simetría (Feature o Cuerpo completo)',
        key: 'Shift+M',
        summary: 'Refleja una operación puntual o el sólido entero respecto de XY, XZ o YZ.',
        steps: [
          'Tocá Simetría (Shift+M) y elegí el plano espejo (XY, XZ o YZ).',
          'Activá «Cuerpo completo» para espejar y unir toda la pieza actual en 1 clic.',
        ],
      },
      {
        name: 'Combinar cuerpos',
        key: 'Shift+J',
        summary: 'Une, corta o intersecta varios cuerpos independientes.',
        steps: [
          'Clic en una cara del cuerpo destino + Shift+clic en una cara de cada cuerpo herramienta.',
          'Tocá Combinar (Shift+J), elegí Unir, Cortar o Intersección y si querés conservar las herramientas.',
        ],
      },
      {
        name: 'Dividir cuerpos',
        key: 'Shift+S',
        summary: 'Parte uno o todos los cuerpos usando un plano base, un plano de construcción o una cara plana.',
        steps: [
          'Seleccioná opcionalmente una cara plana de corte y tocá Dividir (Shift+S).',
          'Ajustá el Desplazamiento en mm o elegí un cuerpo específico a dividir.',
        ],
      },
      {
        name: 'Mover / copiar cuerpos',
        key: 'Shift+G',
        summary: 'Traslada, rota o duplica uno o todos los cuerpos en 3D.',
        steps: [
          'Seleccioná una cara de cada cuerpo a mover (o ninguna para mover todos) y tocá Mover/copiar (Shift+G).',
          'Arrastrá las flechas X/Y/Z o el aro de rotación, o escribí los valores. Activá «Copiar» para dejar el original.',
        ],
      },
    ],
  },
  {
    title: '7. Superficies Libres y Curvas 3D',
    items: [
      {
        name: 'Curva 3D (por vértices con asas)',
        summary: 'Traza curvas Bézier 3D entre vértices del modelo; los tramos sobre una cara la dividen automáticamente.',
        steps: [
          'Usá la herramienta de Curva 3D y hacé clic en los vértices del sólido para encadenar tramos.',
          'Arrastrá las asas de control para curvar cada tramo y usala luego en Parche o para partir caras.',
        ],
      },
      {
        name: 'Parche de superficie',
        summary: 'Rellena un contorno cerrado de aristas del modelo y/o curvas 3D con una superficie abombada o engrosada.',
        steps: [
          'Seleccioná un contorno cerrado de aristas (Shift+clic) y aplicá Parche.',
          'Ajustá la Altura de abombado con la flecha central, activá Tangente para continuar las paredes y elegí Espesor (0 = superficie libre, >0 = sólido).',
        ],
      },
      {
        name: 'Abombar cara',
        summary: 'Levanta o hunde suavemente el centro de una cara plana dejando su borde fijo.',
        steps: [
          'Seleccioná una cara plana sin agujeros y aplicá Abombar cara.',
          'Arrastrá la flecha central: positivo abomba hacia afuera, negativo crea un hundimiento cóncavo.',
        ],
      },
    ],
  },
  {
    title: '8. Análisis 3D, Parámetros y Exportación',
    items: [
      {
        name: 'Vista en corte (Section View)',
        summary: 'Corta visualmente el sólido con un plano X, Y o Z sin modificar la geometría.',
        steps: [
          'Tocá el botón «Corte» en la barra del visor 3D.',
          'Elegí eje X, Y o Z, mové el deslizador en mm y usá ⇄ para invertir el lado cortado.',
        ],
      },
      {
        name: 'Modos de sombreado y Voladizos >45°',
        key: 'Z',
        summary: '6 modos visuales de diagnóstico: Estándar, Arcilla, Cromo, Cebra, Normales y Voladizos >45°.',
        steps: [
          'Apretá Z o abrí el menú de sombreado en el visor.',
          'Voladizos >45°: pinta en rojo zonas >50° (necesitan soportes) y en naranja 45°–50°, excluyendo la base.',
          'Cebra y Cromo: revelan quiebres de tangencia o curvatura en superficies orgánicas.',
        ],
      },
      {
        name: 'Medición 3D y Propiedades físicas',
        key: 'Shift+clic ×2',
        summary: 'Mide distancia y ángulo exactos entre dos elementos y calcula peso estimado según el filamento o resina.',
        steps: [
          'Hacé Shift+clic en dos caras o aristas para ver la distancia exacta y el ángulo en pantalla.',
          'En el panel de Propiedades elegí el material (PLA, PETG, ABS, ASA, TPU, Nylon, Resina) para ver volumen, área, peso en gramos y verificación de sólido válido.',
        ],
      },
      {
        name: 'Parámetros y fórmulas matemáticas',
        key: 'Shift+X',
        summary: 'Variables globales reutilizables en cualquier cota o parámetro del modelo.',
        steps: [
          'Apretá Shift+X para abrir la tabla de Parámetros y creá variables (ej. pared = 2.4, ancho = 80).',
          'Escribí fórmulas en cualquier campo numérico (ej. ancho / 2 - pared, sin(30), sqrt(2), min/max/pi).',
        ],
      },
      {
        name: 'Exportar STL / 3MF / STEP',
        key: 'Ctrl+E',
        summary: 'Exporta el modelo terminado listo para laminar o abrir en otro CAD.',
        steps: [
          'Apretá Ctrl+E o Archivo → Exportar.',
          'Elegí formato (STL, 3MF multi-cuerpo o STEP paramétrico) y calidad de malla (Baja, Media, Alta).',
          'El exportador verifica automáticamente que la malla esté cerrada (watertight) sin bordes abiertos.',
        ],
      },
    ],
  },
];
