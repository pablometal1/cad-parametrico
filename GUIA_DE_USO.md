# Manual Completo de Usuario — FormaKit3D CAD

Documentación completa de **todas las herramientas, restricciones de sketch, operaciones 3D, menús, análisis de impresión 3D y atajos de teclado** de **FormaKit3D CAD** (`https://cad.formakit3d.com`).

> **Acceso rápido dentro de la app:** presioná **`?`** (o el botón de ayuda en la barra superior) para abrir la **Guía interactiva con buscador en vivo** y la tabla completa de atajos.

---

## Tabla de contenidos
1. [Navegación 3D, Archivo, Unidades e Historial](#1-navegación-3d-archivo-unidades-e-historial)
2. [Dibujo 2D y Editor de Sketch completo](#2-dibujo-2d-y-editor-de-sketch-completo)
3. [Creación de sólidos](#3-creación-de-sólidos)
4. [Modelado directo sobre caras](#4-modelado-directo-sobre-caras)
5. [Acabado, vaciado, agujeros, roscas y desmoldeo](#5-acabado-vaciado-agujeros-roscas-y-desmoldeo)
6. [Patrones, simetría y operaciones entre cuerpos](#6-patrones-simetría-y-operaciones-entre-cuerpos)
7. [Superficies libres y Curvas 3D](#7-superficies-libres-y-curvas-3d)
8. [Análisis en el visor 3D, Parámetros y Exportación](#8-análisis-en-el-visor-3d-parámetros-y-exportación)
9. [Flujos prácticos recomendados para impresión 3D](#9-flujos-prácticos-recomendados-para-impresión-3d)

---

## 1. Navegación 3D, Archivo, Unidades e Historial

### Navegación y selección en el visor 3D
- **Orbitar:** arrastrar con botón izquierdo.
- **Desplazar (Pan):** arrastrar con botón derecho.
- **Zoom:** rueda del mouse.
- **Encuadrar modelo:** tecla `F` (o botón Encuadrar en la barra superior).
- **Cubo de vistas (ViewCube):** clic en cualquier cara/arista/esquina del cubo superior derecho para alinear a vistas estándar (Frente, Atrás, Izquierda, Derecha, Arriba, Abajo, Isométrica).
- **Proyección:** botón en la esquina del visor para alternar entre **Perspectiva** y **Ortográfica**.
- **Selección:**
  - `Clic`: selecciona una cara o arista.
  - `Shift+clic`: agrega o quita elementos de la selección.
  - `Esc`: limpia la selección o cancela la herramienta actual.
- **Manipuladores 3D (flechas y aros):** al crear o editar una operación aparecen flechas/aros naranjas en el modelo. Arrastralos para ajustar en vivo, o **hacé clic en su etiqueta numérica** para escribir la medida exacta.

### Menú Archivo, Biblioteca e Importación
- **Nuevo / Abrir (`Ctrl+O`) / Guardar (`Ctrl+S`) / Guardar como:** guarda y abre proyectos paramétricos completos en formato `.cad.json`.
- **Deshacer (`Ctrl+Z`) / Rehacer (`Ctrl+Y`):** historial ilimitado de cambios con caché instantáneo.
- **Unidades y escala:** accesible desde **Archivo → Unidades y escala** o haciendo clic en la unidad actual (`mm`, `cm`, `m`, `in`) en la barra superior o inferior. Permite cambiar solo la unidad de visualización o **escalar geométricamente todo el documento**.
- **Biblioteca de modelos:** carga plantillas paramétricas completas listas para personalizar (por ejemplo *Caja transportadora* y *Caja de seguridad SSC*).
- **Importar STL / STEP:** incorpora archivos externos al historial. Los STEP se importan como sólidos editables; las mallas STL se reparan automáticamente si es posible, o se cargan como referencia visual si están abiertas.

### Historial paramétrico (Timeline)
- Cada operación aparece en orden cronológico en el panel izquierdo.
- **Marcador de retroceso (*Rollback*):** arrastrá o mové el marcador encima de una feature (o usá los botones *Retroceder al inicio*, *Avanzar al final*, *Mover el marcador hasta acá*) para inspeccionar o insertar operaciones en un punto anterior de la historia.
- **Reordenar features:** arrastrá una fila en el historial o usá `Alt+↑` / `Alt+↓`.
- **Suprimir / Reactivar:** desactiva temporalmente una feature sin borrarla.
- **Editar sketch:** vuelve a abrir el editor 2D de cualquier sketch anterior y recalcula todo lo que depende de él.
- **Borrar (`Supr`):** elimina la feature seleccionada.

---

## 2. Dibujo 2D y Editor de Sketch completo

### Cómo crear un sketch
- **Dibujo directo en 3D:** seleccioná una cara plana (o presioná `K` para elegir `XY`, `XZ`, `YZ` o un plano de construcción) y tocá directamente una herramienta de dibujo. Usá `G` para activar/desactivar la grilla (`Alt` + clic para posición libre) y `Enter` para terminar.
- **Editor 2D completo:** tocá **«Cotas y restricciones»** (o el botón editar en el historial) para abrir la vista ortogonal 2D con todas las herramientas de edición y restricciones.

### Las 12 herramientas de dibujo 2D
| Herramienta | Atajo | Qué hace |
|---|---|---|
| **Seleccionar** | `Esc` | Selecciona puntos, líneas, arcos o cotas para mover o restringir. |
| **Punto** | `O` | Coloca puntos de referencia (usados como centros para la herramienta **Agujero**). |
| **Texto** | `T` | Crea texto vectorial cerrado listo para Extruir, Grabar o envolver en cilindros (**Relieve curvo**). |
| **Línea** | `L` | Traza segmentos rectos encadenados. |
| **Rectángulo** | `R` | Rectángulo definido por dos esquinas opuestas. |
| **Rectángulo desde el centro** | `E` | Rectángulo simétrico desde su centro (útil para centrar en el origen). |
| **Círculo** | `C` | Círculo definido por centro y radio. |
| **Arco** | `A` | Arco circular definido por puntos. |
| **Polígono regular** | `P` | Triángulos, hexágonos (tuercas), octógonos, etc. |
| **Ranura (Slot)** | `S` | Contorno oblongo con extremos semicirculares (correderas de tornillos). |
| **Spline** | `B` | Curva suave que pasa exactamente por los puntos marcados (`Enter` termina; clic en el primer punto la cierra). |
| **Curva NURBS** | `N` | Curva orgánica controlada por puntos de control. |

### Las 6 herramientas de edición dentro del sketch
- **Recortar (`X`):** clic sobre el tramo de curva que querés borrar entre dos intersecciones.
- **Desfase (`D`):** genera una copia paralela del contorno seleccionado a una distancia (`+` afuera / `−` adentro).
- **Redondeo de esquina:** redondea el vértice o esquina entre dos líneas con un arco tangente del radio indicado.
- **Simetría (`M`):** refleja la geometría elegida respecto de la última línea o eje seleccionado (las copias quedan vinculadas).
- **Patrón lineal 2D:** repite las entidades seleccionadas `N` veces a lo largo del eje X o de una línea guía.
- **Patrón circular 2D:** repite entidades alrededor del último punto seleccionado (o del origen) en un ángulo total.
- **Construcción (`G`):** convierte líneas en auxiliares (punteadas) que sirven como ejes o guías sin cerrar perfiles.
- **Aristas proyectadas:** cuando dibujás sobre una cara del modelo, podés proyectar bordes del sólido para acotar respecto a ellos (si la pieza cambia de tamaño, el sketch la sigue).

### Las 11 restricciones y cotas del Solver 2D
- **Geométricas:**
  - `◉` **Coincidente:** une dos puntos o fija un punto sobre una curva.
  - `H` **Horizontal** / `V` **Vertical:** alinea líneas o pares de puntos.
  - `∥` **Paralelo** / `⊥` **Perpendicular:** fija orientación relativa entre líneas.
  - `T` **Tangente:** transición suave entre líneas, arcos y círculos.
  - `=` **Igual:** iguala longitudes de líneas o radios de círculos/arcos.
  - `⇋` **Simétrico:** mantiene dos puntos simétricos respecto de una línea eje.
- **Cotas numéricas:** **Distancia**, **Radio** y **Ángulo**. Hacé **doble clic** sobre cualquier cota para editar su número o escribir una expresión paramétrica (ej. `ancho / 2`).
- **Grados de libertad (DOF):** el editor indica si faltan medidas por definir o si hay restricciones en conflicto.

### Plano de construcción (`Shift+N`)
- Crea planos auxiliares desplazados y/o girados desde `XY`/`XZ`/`YZ`, otro plano o una cara plana seleccionada. Podés girar el plano alrededor de `X`, `Y`, `Z` o de una arista recta del modelo.

---

## 3. Creación de sólidos

### Extrusión (`Shift+E`)
- **Qué hace:** convierte perfiles cerrados en sólidos, o curvas abiertas en paredes/nervios de espesor uniforme (*extrusión delgada*).
- **Parámetros:** Distancia (mm), Dirección (`Normal`, `Invertida`, `Simétrica`), Operación (`Nuevo cuerpo`, `Unir`, `Cortar`, `Intersección`), Espesor de pared (opcional para curvas abiertas) y ángulo de salida.

### Revolución (`Shift+R`)
- **Qué hace:** gira un perfil cerrado alrededor de un eje para crear sólidos de revolución (poleas, perillas, recipientes, tapas).
- **Parámetros:** Eje (`X`, `Y`, `Z` o línea del sketch), Ángulo (`1°–360°`), Operación booleana.

### Barrido y modo «Sígueme» (`Shift+B`)
- **Qué hace:** barre un perfil a lo largo de una trayectoria. Admite tres modos:
  1. **Clásico:** sketch de perfil cerrado + sketch de trayectoria.
  2. **Modo «Sígueme» (Follow Me, estilo SketchUp):** seleccioná una **cara plana del modelo** (o tené un sketch cerrado) + **una o más aristas conectadas del modelo** (`Shift+clic`) y presioná `Shift+B`.
  3. **Helicoidal:** elegí una **Hélice 3D** como trayectoria para crear resortes o tornillos sin fin.
- **Flecha 3D de Recorrido (`1–100 %`):** arrastrá la flecha en la punta del barrido para extruir exactamente hasta donde quieras.
- **Ingletes automáticos a 90°:** en trayectorias con quiebres (ej. *arriba → derecha*), el motor usa `RightCorner` para girar la sección perpendicularmente en cada tramo sin aplanarla.

### Solevación / Loft (`Shift+L`)
- **Qué hace:** une dos o más secciones (sketches, caras, aristas o puntos) en una transición suave o reglada.
- **Parámetros:** Secciones (reordenables), Trayectoria central (opcional), Reglada (caras planas), Cerrar en anillo, **Tangente** (continúa las caras vecinas del modelo) con **Tensión inicio/fin** (ajustable con flechas 3D), **Solo superficie** y **Espesor**.

### Hélice / Espiral 3D (`Shift+Y`)
- **Qué hace:** genera una curva 3D helicoidal cilíndrica o cónica lista para usar en **Barrido (`Shift+B`)**.
- **Parámetros:** Radio (mm), Radio final (mm, para espiral cónica), Paso (mm por vuelta), Vueltas, Eje (`X`/`Y`/`Z`), Sentido (`Derecha`/`Izquierda`).

---

## 4. Modelado directo sobre caras

### Empujar / tirar (`Shift+Q`)
- **Qué hace:**
  - En **caras planas:** mueve la cara sobre su normal (`+` agrega material, `−` quita material), conservando sus nombres para que redondeos y sketches posteriores no se rompan.
  - En **caras cilíndricas:** cambia directamente el radio de barras/pernos y agujeros en 3D (`+` agranda perno / achica agujero; `−` achica perno / agranda agujero).
- **Uso típico en impresión 3D:** ajustar tolerancias de agujeros o pernos (`±0.2 mm`) en segundos sin volver a los sketches.

### Desfase de cara / Inset (`Shift+O`)
- **Qué hace:** proyecta el contorno de una o varias caras planas hacia adentro y las divide en **marco perimetral + zona interior** con nombres estables.
- **Cómo usarlo:** seleccioná las caras planas, tocá `Shift+O`, ajustá la distancia con la flecha 3D y luego usá **Empujar/tirar (`Shift+Q`)** sobre el interior o el marco.

### Labio y ranura para tapas (`Shift+U`)
- **Qué hace:** crea automáticamente un encastre macho (**Labio**) o hembra (**Ranura**) con holgura configurable en el borde plano de cualquier caja vaciada (rectangular, circular o con esquinas redondeadas).
- **Parámetros:** Tipo (`Labio` / `Ranura`), Altura (mm), Ancho (mm), Holgura (mm, ej. `0.2 mm` para impresión 3D).

### Relieve / Grabado cilíndrico (`Shift+W`)
- **Qué hace:** envuelve los contornos cerrados de un sketch (texto, logos, figuras) alrededor de una cara cilíndrica con curvatura exacta.
- **Parámetros:** Sketch, Profundidad (`+` relieve hacia afuera / `−` grabado hacia adentro), Ángulo (`°` alrededor del cilindro) y Altura en eje (`mm`).

---

## 5. Acabado, vaciado, agujeros, roscas y desmoldeo

### Redondeo (`Shift+F`)
- Soporta **radio constante**, **radio variable** (radio inicial → radio final), propagación por cadenas tangentes y **adaptación automática** cuando el radio pedido supera una pared angosta (avisando en el historial el radio aplicado).

### Chaflán (`Shift+C`)
- Bisela a 45° las aristas seleccionadas. Muy recomendable en la base de piezas para impresión 3D porque evita voladizos bruscos en las primeras capas.

### Vaciado / Shell (`Shift+V`)
- Ahueca el sólido dejando paredes de espesor uniforme y quitando las caras elegidas. Resuelve incluso piezas que ya tienen redondeos o vaciados previos.

### Agujero (`Shift+H`)
- Crea perforaciones **pasantes**, **ciegas**, **cajeados** (*counterbore* para tornillos Allen) o **avellanados** (*countersink*) en los puntos de un sketch.
- Incluye **presets estándar** de tornillos métricos ISO e **insertos térmicos** (M2 a M10), además de opción de roscado directo.

### Rosca real 3D (`Shift+T`)
- Talla hilos métricos 3D reales en caras cilíndricas (internos en agujeros, externos en barras/tornillos).
- **Parámetros:** Paso ISO (sugerido automáticamente según diámetro), Largo parcial, Inicio/Fin y **Holgura** (`0.15–0.25 mm` recomendado para FDM).

### Ángulo de desmoldeo (`Shift+D`)
- Inclina las caras seleccionadas un ángulo (`°`) respecto de una cara plana neutra (la última seleccionada). Ideal para moldes y piezas termoformadas o coladas.

---

## 6. Patrones, simetría y operaciones entre cuerpos

### Patrón (`Shift+P`)
- Repite una extrusión o revolución con su misma operación booleana en tres modos:
  - **Lineal:** `N` copias separadas `spacing` mm sobre X, Y o Z.
  - **Circular:** `N` copias alrededor de X, Y o Z en un ángulo total (`360°` = vuelta completa equiespaciada).
  - **Por aristas:** `N` copias repartidas equidistantemente a lo largo de una o varias aristas conectadas del modelo.

### Simetría (`Shift+M`)
- Refleja respecto de `XY`, `XZ` o `YZ`.
- Activá **«Cuerpo completo»** para espejar y unir el sólido entero en 1 clic (ideal para modelar solo media pieza simétrica).

### Combinar (`Shift+J`), Dividir (`Shift+S`) y Mover/copiar (`Shift+G`)
- **Combinar (`Shift+J`):** Unir, Cortar (con opción *Conservar herramientas*) o Intersectar cuerpos.
- **Dividir (`Shift+S`):** parte uno o todos los cuerpos con un plano (`XY/XZ/YZ`, plano de construcción o cara plana) y desplazamiento en mm.
- **Mover / copiar (`Shift+G`):** desplaza (`dx`, `dy`, `dz`), gira alrededor de un eje y opcionalmente duplica cuerpos.

---

## 7. Superficies libres y Curvas 3D

- **Curva 3D:** traza curvas Bézier entre vértices del modelo; las asas ajustan la curvatura y los tramos apoyados sobre una cara la dividen automáticamente.
- **Parche:** rellena un contorno cerrado de aristas del modelo y/o curvas 3D con abombado central, continuidad **Tangente** y espesor configurable (`0` = superficie abierta, `>0` = sólido).
- **Abombar cara:** levanta (`+`) o hunde (`−`) suavemente el centro de una cara plana manteniendo fijo su contorno.

---

## 8. Análisis en el visor 3D, Parámetros y Exportación

### Vista en corte (botón **Corte** en el visor)
- Corta visualmente la pieza con un plano `X`, `Y` o `Z` y un deslizador en mm (con botón `⇄` para invertir lado) sin modificar el sólido.

### Modos de sombreado (`Z`)
- **Estándar:** iluminación normal de modelado.
- **Arcilla:** matcap mate sin reflejos para leer volúmenes.
- **Cromo / Cebra:** muestran continuidad de tangencia y curvatura en superficies orgánicas.
- **Normales:** colorea según la orientación de cada cara (útil para detectar caras invertidas).
- **Voladizos >45° (impresión 3D):** pinta en **rojo** voladizos `>50°` (requieren soportes) y en **naranja** la zona `45°–50°`, ignorando la base apoyada en cama.

### Medición 3D y Propiedades físicas
- **`Shift+clic ×2`** sobre dos caras o aristas muestra la **distancia exacta** y el **ángulo** en el visor.
- El panel de **Propiedades** muestra volumen, área superficial, **peso estimado en gramos** por material (**PLA, PETG, ABS, ASA, TPU, Nylon, Resina**) y verificación automática de sólido válido.

### Parámetros y fórmulas (`Shift+X`)
- Definí variables globales con nombre (ej. `pared = 2.4`, `holgura = 0.2`) y usalas en cualquier cota o parámetro con operaciones matemáticas (`+`, `-`, `*`, `/`, `()`, `sin`, `cos`, `tan`, `sqrt`, `abs`, `min`, `max`, `pi`).

### Exportar (`Ctrl+E`)
- **STL:** malla binaria lista para cualquier laminador (Orca, PrusaSlicer, Cura, Bambu Studio, FlashPrint).
- **3MF:** preserva múltiples cuerpos por separado.
- **STEP:** formato B-Rep paramétrico estándar para compartir con otros programas CAD.
- Incluye selector de calidad (**Baja**, **Media**, **Alta**) y verificación automática de malla cerrada (*watertight*).

---

## 9. Flujos prácticos recomendados para impresión 3D

1. **Caja con tapa encastrable:**
   Rectángulo (`R`) → Extrusión (`Shift+E`) → Redondeo vertical (`Shift+F`) → Vaciado (`Shift+V`, pared `2.4 mm`) → Labio/ranura (`Shift+U`, *Labio*, altura `2 mm`, ancho `1.2 mm`, holgura `0.2 mm`) → repetí en la tapa con *Ranura*.
2. **Ajuste rápido de holgura en un agujero:**
   Seleccioná la pared cilíndrica del agujero → Empujar/tirar (`Shift+Q`) → `-0.2 mm` (agranda el diámetro `0.4 mm` en total sin tocar el sketch).
3. **Bolsillo o reborde en una cara sin crear sketch:**
   Seleccioná la cara plana → Desfase de cara (`Shift+O`, ej. `3 mm`) → seleccioná el interior → Empujar/tirar (`Shift+Q`, ej. `-4 mm`).
4. **Moldura o borde siguiendo aristas (modo Sígueme):**
   Dibujá el perfil en un extremo → seleccioná el perfil + las aristas del borde con `Shift+clic` → Barrido (`Shift+B`) → arrastrá la flecha de Recorrido hasta donde quieras.
5. **Resorte o tornillo sin fin:**
   Hélice 3D (`Shift+Y`, ej. `R=12`, `paso=8`, `4 vueltas`) → Sketch círculo en `XZ` en `(12, 0)` → Barrido (`Shift+B`).
6. **Texto grabado en un vaso o mango cilíndrico:**
   Sketch con Texto (`T`) → seleccioná la cara cilíndrica → Relieve curvo (`Shift+W`, profundidad `-0.8 mm` para grabado o `+1 mm` para relieve).
7. **Revisión antes de exportar:**
   Activá **Corte** para verificar paredes internas y roscas → cambiá sombreado a **Voladizos >45°** (`Z`) para ver dónde hacen falta soportes → Exportar (`Ctrl+E`).
