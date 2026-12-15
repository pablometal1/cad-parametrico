// Panel de parámetros de la feature seleccionada en el timeline.
import { Icon, tip } from './icons';
import { For, Match, Show, Switch } from 'solid-js';
import type {
  BasePlane, BooleanOperation, ChamferFeature, ExtrudeDirection, ExtrudeFeature, FilletFeature, ProfileFeature,
  RevolveFeature, ShellFeature, SketchFeature, PatternFeature, MirrorFeature, GlobalAxis, SweepFeature, LoftFeature, FeatureId, PlaneFeature, HoleFeature, ThreadFeature, ImportFeature,
  PushPullFeature, OffsetFaceFeature, DraftFeature, CombineFeature, SplitFeature, MoveFeature, PatchFeature, DomeFeature, Curve3dFeature, HelixFeature, LipGrooveFeature, EmbossFeature,
} from '../document/types';
import {
  coarsePitch, HOLE_PRESETS, holeCenters, PRESET_GROUPS, threadBore, type HolePresetGroup, matchThreadSize, THREAD_SIZES, threadFaceDiameter, threadNominal, type ThreadSize,
} from '../document/holes';
import { ExprField, IconToggleField, NumberField, SelectField, TextField, type IconToggleOption } from './fields';
import type { CadStore } from './store';

const PLANES = [
  { value: 'XY', label: 'XY (planta)' },
  { value: 'XZ', label: 'XZ (frente)' },
  { value: 'YZ', label: 'YZ (lateral)' },
] as const satisfies readonly { value: BasePlane; label: string }[];

const DIRECTIONS: readonly IconToggleOption<ExtrudeDirection>[] = [
  { value: 'normal', label: 'Normal', desc: 'Extruir hacia el frente del plano', icon: 'dirNormal' },
  { value: 'reversed', label: 'Invertida', desc: 'Extruir hacia el lado opuesto', icon: 'dirReversed' },
  { value: 'symmetric', label: 'Simétrica', desc: 'Extruir mitad hacia cada lado del plano', icon: 'dirSymmetric' },
];

const OPERATIONS: readonly IconToggleOption<BooleanOperation>[] = [
  { value: 'new', label: 'Nuevo cuerpo', desc: 'Crea un sólido independiente', icon: 'opNew' },
  { value: 'join', label: 'Unir', desc: 'Suma material al sólido existente', icon: 'opJoin' },
  { value: 'cut', label: 'Cortar', desc: 'Quita material del sólido existente', icon: 'opCut' },
  { value: 'intersect', label: 'Intersección', desc: 'Conserva solo la zona común', icon: 'opIntersect' },
];

export function FeatureEditor(props: { store: CadStore }) {
  const { store } = props;
  return (
    <Show when={store.selectedFeature()} fallback={<p class="muted">Elegí una feature en el historial para editar sus parámetros.</p>}>
      {(feature) => {
        const result = () => store.results().get(feature().id);
        return (
          <div class="editor">
            <Show when={result()?.status === 'error'}>
              <div class="editor-error">{result()!.error}</div>
            </Show>
            <TextField label="Nombre" value={feature().name} onCommit={(name) => store.updateFeature(feature().id, { name })} />
            <Switch>
              <Match when={feature().type === 'sketch'}>
                <SketchPanel store={store} feature={feature() as SketchFeature} info={result()?.info} />
              </Match>
              <Match when={feature().type === 'extrude'}>
                <ExtrudePanel store={store} feature={feature() as ExtrudeFeature} />
              </Match>
              <Match when={feature().type === 'revolve'}>
                <RevolvePanel store={store} feature={feature() as RevolveFeature} />
              </Match>
              <Match when={feature().type === 'fillet' || feature().type === 'chamfer'}>
                <EdgeFeaturePanel store={store} feature={feature() as FilletFeature | ChamferFeature} />
              </Match>
              <Match when={feature().type === 'shell'}>
                <ShellPanel store={store} feature={feature() as ShellFeature} />
              </Match>
              <Match when={feature().type === 'pattern' || feature().type === 'mirror'}>
                <CopyPanel store={store} feature={feature() as PatternFeature | MirrorFeature} />
              </Match>
              <Match when={feature().type === 'import'}>
                <ImportPanel store={store} feature={feature() as ImportFeature} />
              </Match>
              <Match when={feature().type === 'thread'}>
                <ThreadPanel store={store} feature={feature() as ThreadFeature} />
              </Match>
              <Match when={feature().type === 'hole'}>
                <HolePanel store={store} feature={feature() as HoleFeature} />
              </Match>
              <Match when={feature().type === 'plane'}>
                <PlanePanel store={store} feature={feature() as PlaneFeature} />
              </Match>
              <Match when={feature().type === 'sweep'}>
                <SweepPanel store={store} feature={feature() as SweepFeature} />
              </Match>
              <Match when={feature().type === 'loft'}>
                <LoftPanel store={store} feature={feature() as LoftFeature} />
              </Match>
              <Match when={feature().type === 'pushpull'}>
                <PushPullPanel store={store} feature={feature() as PushPullFeature} />
              </Match>
              <Match when={feature().type === 'offsetface'}>
                <OffsetFacePanel store={store} feature={feature() as OffsetFaceFeature} />
              </Match>
              <Match when={feature().type === 'helix'}>
                <HelixPanel store={store} feature={feature() as HelixFeature} />
              </Match>
              <Match when={feature().type === 'lipgroove'}>
                <LipGroovePanel store={store} feature={feature() as LipGrooveFeature} />
              </Match>
              <Match when={feature().type === 'emboss'}>
                <EmbossPanel store={store} feature={feature() as EmbossFeature} />
              </Match>
              <Match when={feature().type === 'draft'}>
                <DraftPanel store={store} feature={feature() as DraftFeature} />
              </Match>
              <Match when={feature().type === 'combine'}>
                <CombinePanel store={store} feature={feature() as CombineFeature} />
              </Match>
              <Match when={feature().type === 'split'}>
                <SplitPanel store={store} feature={feature() as SplitFeature} />
              </Match>
              <Match when={feature().type === 'move'}>
                <MovePanel store={store} feature={feature() as MoveFeature} />
              </Match>
              <Match when={feature().type === 'dome'}>
                <DomePanel store={store} feature={feature() as DomeFeature} />
              </Match>
              <Match when={feature().type === 'patch'}>
                <PatchPanel store={store} feature={feature() as PatchFeature} />
              </Match>
              <Match when={feature().type === 'curve3d'}>
                <Curve3dPanel store={store} feature={feature() as Curve3dFeature} />
              </Match>
            </Switch>
          </div>
        );
      }}
    </Show>
  );
}

function SketchPanel(props: { store: CadStore; feature: SketchFeature; info?: string }) {
  const f = () => props.feature;
  const update = (patch: Partial<SketchFeature>) => props.store.updateFeature<SketchFeature>(f().id, patch);
  const curves = () => f().entities.filter((e) => e.type !== 'point').length;
  const planeValue = () => (f().plane.kind === 'face' ? 'face' : (f().plane as { plane: string }).plane);
  const planeOptions = () => [
    ...PLANES,
    ...constructionPlaneOptions(props.store, f().id),
    ...(f().plane.kind === 'face' ? [{ value: 'face', label: 'Cara del sólido' }] : []),
  ];
  return (
    <>
      <h3>Sketch</h3>
      <SelectField label="Plano" value={planeValue()} options={planeOptions()}
        onChange={(v) => {
          if (v === 'face') return;
          const offset = f().plane.offset;
          update({ plane: v === 'XY' || v === 'XZ' || v === 'YZ' ? { kind: 'base', plane: v, offset } : { kind: 'plane', plane: v, offset } });
        }} />
      <Num store={props.store} id={f().id} path="plane.offset" label="Desplazamiento" unit="mm" />
      <button class="wide with-icon" onClick={() => props.store.beginPick(f().id)} title="Elegir una cara plana del modelo como plano del sketch">
        <Icon name="select" size={15} />{f().plane.kind === 'face' ? 'Cambiar cara de apoyo…' : 'Apoyar en una cara…'}
      </button>
      <p class="hint">
        {curves()} curva{curves() === 1 ? '' : 's'} · {f().constraints.length} restricci{f().constraints.length === 1 ? 'ón' : 'ones'}
        <Show when={props.info}> · {props.info}</Show>
      </p>
      <button class="primary wide with-icon" onClick={() => props.store.editSketch(f().id)}><Icon name="sketch" size={15} />Editar sketch</button>
    </>
  );
}

/** Selector de sketch: solo los anteriores a la feature. */
function SketchSelect(props: { store: CadStore; feature: ProfileFeature; onChange: (id: string) => void }) {
  const options = () => {
    const features = props.store.doc().features;
    const i = features.findIndex((x) => x.id === props.feature.id);
    const opts = features.slice(0, i).filter((x) => x.type === 'sketch').map((x) => ({ value: x.id, label: x.name }));
    if (!opts.some((o) => o.value === props.feature.sketch)) opts.unshift({ value: props.feature.sketch, label: '(sketch no disponible)' });
    return opts;
  };
  return <SelectField label="Sketch" value={props.feature.sketch} options={options()} onChange={props.onChange} />;
}

function ExtrudePanel(props: { store: CadStore; feature: ExtrudeFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<ExtrudeFeature>) => props.store.updateFeature<ExtrudeFeature>(f().id, patch);
  return (
    <>
      <h3>Extrusión</h3>
      <SketchSelect store={props.store} feature={f()} onChange={(sketch) => update({ sketch })} />
      <IconToggleField label="Operación" value={f().operation} options={OPERATIONS} onChange={(operation) => {
        // Cortar desde un sketch apoyado en una cara: hacia adentro del material (grabar, bolsillos).
        const sk = props.store.doc().features.find((x) => x.id === f().sketch);
        const onFace = sk?.type === 'sketch' && sk.plane.kind === 'face';
        if (operation === 'cut' && onFace && f().direction === 'normal') update({ operation, direction: 'reversed' });
        else if (operation !== 'cut' && onFace && f().direction === 'reversed') update({ operation, direction: 'normal' });
        else update({ operation });
      }} />
      <Num store={props.store} id={f().id} path="distance" label="Distancia" unit="mm" />
      <IconToggleField label="Dirección" value={f().direction} options={DIRECTIONS} onChange={(direction) => update({ direction })} />
      <label class="field">
        <span class="field-label">Delgada</span>
        <span class="field-input">
          <input type="checkbox" checked={f().thin !== undefined} onChange={(e) => {
            if (e.currentTarget.checked) return update({ thin: 2 });
            // Sin espesor: se borra también su expresión (si no, la evaluación lo volvería a poner).
            const { thin: _t, ...exprs } = f().exprs ?? {};
            update({ thin: undefined, exprs });
          }} />
          <span class="muted">paredes de cada curva (nervios, tabiques)</span>
        </span>
      </label>
      <Show when={f().thin !== undefined}>
        <Num store={props.store} id={f().id} path="thin" label="Espesor" unit="mm" />
        <p class="hint">Cada línea, arco o spline del sketch (abierta o cerrada) se extruye como pared de este espesor, centrada en la curva.</p>
      </Show>
    </>
  );
}

function RevolvePanel(props: { store: CadStore; feature: RevolveFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<RevolveFeature>) => props.store.updateFeature<RevolveFeature>(f().id, patch);
  const axisValue = () => (f().axis.kind === 'sketchAxis' ? `axis:${(f().axis as { axis: string }).axis}` : `line:${(f().axis as { line: string }).line}`);
  const axisOptions = () => {
    const sk = props.store.doc().features.find((x) => x.id === f().sketch);
    const lines = sk?.type === 'sketch' ? sk.entities.filter((e) => e.type === 'line') : [];
    return [
      { value: 'axis:u', label: 'Eje horizontal del sketch' },
      { value: 'axis:v', label: 'Eje vertical del sketch' },
      ...lines.map((l) => ({ value: `line:${l.id}`, label: `Línea ${l.id}${'construction' in l && l.construction ? ' (construcción)' : ''}` })),
    ];
  };
  return (
    <>
      <h3>Revolución</h3>
      <SketchSelect store={props.store} feature={f()} onChange={(sketch) => update({ sketch })} />
      <SelectField label="Eje" value={axisValue()} options={axisOptions()} onChange={(v) => {
        const [kind, id] = v.split(':');
        update({ axis: kind === 'axis' ? { kind: 'sketchAxis', axis: id as 'u' | 'v' } : { kind: 'sketchLine', line: id } });
      }} />
      <Num store={props.store} id={f().id} path="angle" label="Ángulo" unit="°" />
      <IconToggleField label="Operación" value={f().operation} options={OPERATIONS} onChange={(operation) => update({ operation })} />
      <p class="hint">Tip: dibujá una línea de construcción en el sketch para usarla como eje.</p>
    </>
  );
}

function EdgeFeaturePanel(props: { store: CadStore; feature: FilletFeature | ChamferFeature }) {
  const f = () => props.feature;
  const isFillet = () => f().type === 'fillet';
  const variable = () => f().type === 'fillet' && (f() as FilletFeature).radius2 !== undefined;
  const setVariable = (on: boolean) => {
    const fl = f() as FilletFeature;
    if (on) return props.store.updateFeature<FilletFeature>(fl.id, { radius2: fl.radius * 2 });
    // Sin radio final: se borra también su expresión (si no, la evaluación lo volvería a poner).
    const { radius2: _r, ...exprs } = fl.exprs ?? {};
    props.store.updateFeature<FilletFeature>(fl.id, { radius2: undefined, exprs });
  };
  return (
    <>
      <h3>{isFillet() ? 'Redondeo' : 'Chaflán'}</h3>
      <Num store={props.store} id={f().id} path={isFillet() ? 'radius' : 'distance'} label={isFillet() ? (variable() ? 'Radio inicial' : 'Radio') : 'Distancia'} unit="mm" />
      <Show when={isFillet()}>
        <label class="field">
          <span class="field-label">Variable</span>
          <span class="field-input">
            <input type="checkbox" checked={variable()} onChange={(e) => setVariable(e.currentTarget.checked)} />
            <span class="muted">cambia a lo largo de la arista</span>
          </span>
        </label>
        <Show when={variable()}>
          <Num store={props.store} id={f().id} path="radius2" label="Radio final" unit="mm" />
        </Show>
      </Show>
      <p class="hint">{f().edges.length} arista{f().edges.length === 1 ? '' : 's'}</p>
      <button class="wide with-icon" onClick={() => props.store.beginPick(f().id)}><Icon name="select" size={15} />Elegir aristas…</button>
    </>
  );
}

function ShellPanel(props: { store: CadStore; feature: ShellFeature }) {
  const f = () => props.feature;
  return (
    <>
      <h3>Vaciado</h3>
      <Num store={props.store} id={f().id} path="thickness" label="Espesor" unit="mm" />
      <p class="hint">
        {f().faces.length === 0 ? 'Sin caras quitadas: queda hueco y cerrado.' : `${f().faces.length} cara${f().faces.length === 1 ? '' : 's'} quitada${f().faces.length === 1 ? '' : 's'}`}
      </p>
      <button class="wide with-icon" onClick={() => props.store.beginPick(f().id)}><Icon name="select" size={15} />Elegir caras a quitar…</button>
    </>
  );
}

function HolePanel(props: { store: CadStore; feature: HoleFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<HoleFeature>) => props.store.updateFeature<HoleFeature>(f().id, patch);
  const centers = () => {
    const sk = props.store.doc().features.find((x) => x.id === f().sketch);
    return sk?.type === 'sketch' ? holeCenters(sk).length : 0;
  };
  const groups = Object.keys(PRESET_GROUPS) as HolePresetGroup[];
  return (
    <>
      <h3>Agujero</h3>
      <SelectField label="Sketch" value={f().sketch} options={sketchOptions(props.store, f().id, f().sketch)} onChange={(sketch) => update({ sketch })} />
      <label class="field">
        <span class="field-label">Medida</span>
        <span class="field-input">
          <select value="" onChange={(e) => {
            const p = HOLE_PRESETS.find((x) => x.id === e.currentTarget.value);
            e.currentTarget.value = '';
            if (p) update(p.values);
          }}>
            <option value="">Elegir tornillo o inserto…</option>
            <For each={groups}>
              {(g) => (
                <optgroup label={PRESET_GROUPS[g]}>
                  <For each={HOLE_PRESETS.filter((p) => p.group === g)}>{(p) => <option value={p.id}>{p.label}</option>}</For>
                </optgroup>
              )}
            </For>
          </select>
        </span>
      </label>
      <IconToggleField
        label="Tipo"
        value={f().kind}
        options={[
          { value: 'simple', label: 'Simple', desc: 'Agujero cilíndrico recto', icon: 'holeSimple' },
          { value: 'counterbore', label: 'Cajeado', desc: 'Con alojamiento cilíndrico para cabeza Allen', icon: 'holeCounterbore' },
          { value: 'countersink', label: 'Avellanado', desc: 'Con alojamiento cónico para cabeza fresada', icon: 'holeCountersink' },
        ]}
        onChange={(kind) => update({ kind })}
      />
      <label class="field">
        <span class="field-label">Rosca</span>
        <span class="field-input">
          <input type="checkbox" checked={f().thread}
            onChange={(e) => update(e.currentTarget.checked ? { thread: true, threadPitch: coarsePitch(f().diameter) } : { thread: false })} />
          <span class="muted">modelada (se imprime)</span>
        </span>
      </label>
      <Num store={props.store} id={f().id} path="diameter" label={f().thread ? 'Ø nominal' : 'Diámetro'} unit="mm" />
      <Show when={f().thread}>
        <Num store={props.store} id={f().id} path="threadPitch" label="Paso" unit="mm" />
        <Num store={props.store} id={f().id} path="threadClearance" label="Holgura" unit="mm" />
        <p class="hint">
          M{fmtMm(f().diameter)} × {fmtMm(f().threadPitch)}: se perfora a Ø{fmtMm(threadBore(f().diameter, f().threadPitch, f().threadClearance))}.
          La holgura agranda la rosca para que el tornillo entre en una pieza impresa (0,2 mm suele andar en FDM).
        </p>
      </Show>
      <Show when={f().kind === 'counterbore'}>
        <Num store={props.store} id={f().id} path="cbDiameter" label="Ø cajeado" unit="mm" />
        <Num store={props.store} id={f().id} path="cbDepth" label="Prof. cajeado" unit="mm" />
      </Show>
      <Show when={f().kind === 'countersink'}>
        <Num store={props.store} id={f().id} path="csDiameter" label="Ø avellanado" unit="mm" />
        <Num store={props.store} id={f().id} path="csAngle" label="Ángulo" unit="°" />
      </Show>
      <IconToggleField
        label="Hasta"
        value={f().extent}
        options={[
          { value: 'through', label: 'Pasante', desc: 'Atraviesa toda la pieza', icon: 'holeThrough' },
          { value: 'distance', label: 'Profundidad', desc: 'Agujero ciego a una profundidad exacta', icon: 'holeDistance' },
        ]}
        onChange={(extent) => update({ extent })}
      />
      <Show when={f().extent === 'distance'}>
        <Num store={props.store} id={f().id} path="depth" label="Profundidad" unit="mm" />
        <IconToggleField
          label="Fondo"
          value={f().tip}
          options={[
            { value: 'flat', label: 'Plano', desc: 'Fondo recto plano', icon: 'tipFlat' },
            { value: 'drill', label: 'Punta 118°', desc: 'Fondo cónico como mecha de taladro', icon: 'tipDrill' },
          ]}
          onChange={(tip) => update({ tip })}
        />
      </Show>
      <label class="field">
        <span class="field-label">Dirección</span>
        <span class="field-input">
          <input type="checkbox" checked={f().reversed} onChange={(e) => update({ reversed: e.currentTarget.checked })} />
          <span class="muted">invertir</span>
        </span>
      </label>
      <p class="hint">
        {centers()} agujero{centers() === 1 ? '' : 's'}: uno por cada punto suelto o círculo del sketch.
        Las medidas de la lista son para impresión 3D; en FDM los agujeros suelen salir algo más chicos, probá con una pieza de prueba.
      </p>
    </>
  );
}

const fmtMm = (v: number) => String(Math.round(v * 1000) / 1000);

function ImportPanel(props: { store: CadStore; feature: ImportFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<ImportFeature>) => props.store.updateFeature<ImportFeature>(f().id, patch);
  const setAt = (key: 'position' | 'rotation', i: number, v: number) => {
    const next = [...f()[key]] as [number, number, number];
    next[i] = v;
    update({ [key]: next });
  };
  const sizeKb = () => Math.round((f().data.length * 3) / 4 / 1024);
  return (
    <>
      <h3>Importado</h3>
      <p class="hint">{f().fileName} · {f().format.toUpperCase()} · {sizeKb()} KB (va dentro del documento)</p>
      <IconToggleField
        label="Operación"
        value={f().operation}
        options={[
          { value: 'new', label: 'Nuevo cuerpo', desc: 'Importa como sólido separado', icon: 'opNew' },
          { value: 'join', label: 'Unir', desc: 'Suma al sólido existente', icon: 'opJoin' },
          { value: 'cut', label: 'Cortar', desc: 'Resta su forma del sólido', icon: 'opCut' },
          { value: 'intersect', label: 'Intersección', desc: 'Conserva solo la zona común', icon: 'opIntersect' },
          { value: 'reference', label: 'Referencia', desc: 'Solo guía visual (no se exporta)', icon: 'eye' },
        ]}
        onChange={(operation) => update({ operation })}
      />
      <NumberField label="X" unit={props.store.doc().units} value={f().position[0]} onCommit={(v) => setAt('position', 0, v)} />
      <NumberField label="Y" unit={props.store.doc().units} value={f().position[1]} onCommit={(v) => setAt('position', 1, v)} />
      <NumberField label="Z" unit={props.store.doc().units} value={f().position[2]} onCommit={(v) => setAt('position', 2, v)} />
      <NumberField label="Giro X" unit="°" value={f().rotation[0]} onCommit={(v) => setAt('rotation', 0, v)} />
      <NumberField label="Giro Y" unit="°" value={f().rotation[1]} onCommit={(v) => setAt('rotation', 1, v)} />
      <NumberField label="Giro Z" unit="°" value={f().rotation[2]} onCommit={(v) => setAt('rotation', 2, v)} />
      <Num store={props.store} id={f().id} path="scale" label="Escala" unit="×" />
      <p class="hint">
        Para un encastre: ubicá la pieza donde va y elegí Cortar; queda su forma restada de tu sólido. Si el STL viene en
        pulgadas, escala 25,4. Un STL se convierte en sólido: si tiene agujeros, caras dadas vuelta o
        triángulos repetidos se repara solo (el historial dice qué se arregló). Si aun así no cierra, usalo como referencia.
      </p>
    </>
  );
}

function ThreadPanel(props: { store: CadStore; feature: ThreadFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<ThreadFeature>) => props.store.updateFeature<ThreadFeature>(f().id, patch);
  /** Cara medida por el kernel (interna/externa y diámetro); falta hasta el primer cálculo. */
  const face = () => props.store.results().get(f().id)?.thread;
  const fmt = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
  /** Medida estándar que coincide con el paso actual y el diámetro de la cara ('' = a medida). */
  const current = () => {
    const t = face();
    if (!t) return '';
    return matchThreadSize(threadNominal(t.internal, t.diameter, f().pitch), f().pitch)?.id ?? '';
  };
  const sizeLabel = (s: ThreadSize) => {
    const t = face();
    if (!t) return s.name;
    return `${s.name} · ${t.internal ? 'agujero' : 'barra'} Ø${fmt(threadFaceDiameter(t.internal, s))}`;
  };
  return (
    <>
      <h3>Rosca</h3>
      <label class="field">
        <span class="field-label">Tipo</span>
        <span class="field-input">
          <select value={current()} onChange={(e) => {
            const s = THREAD_SIZES.find((x) => x.id === e.currentTarget.value);
            if (s) props.store.setFieldText(f().id, 'pitch', String(s.pitch));
          }}>
            <option value="">A medida (paso a mano)</option>
            <optgroup label="Métrica de paso grueso">
              <For each={THREAD_SIZES.filter((s) => s.series === 'coarse')}>{(s) => <option value={s.id}>{sizeLabel(s)}</option>}</For>
            </optgroup>
            <optgroup label="Métrica de paso fino">
              <For each={THREAD_SIZES.filter((s) => s.series === 'fine')}>{(s) => <option value={s.id}>{sizeLabel(s)}</option>}</For>
            </optgroup>
          </select>
        </span>
      </label>
      <Show when={face()}>
        {(t) => (
          <p class="hint">
            {t().internal ? 'Rosca interna' : 'Rosca externa'}: la cara mide Ø{fmt(t().diameter)} mm. Cada tipo dice cuánto tiene que
            medir {t().internal ? 'el agujero' : 'la barra'}; elegir uno pone su paso (el diámetro se cambia en el sketch o el agujero).
          </p>
        )}
      </Show>
      <Num store={props.store} id={f().id} path="pitch" label="Paso" unit="mm" />
      <Num store={props.store} id={f().id} path="clearance" label="Holgura" unit="mm" />
      <Num store={props.store} id={f().id} path="length" label="Largo" unit="mm" />
      <Show when={f().length > 0}>
        <label class="field">
          <span class="field-label">Desde</span>
          <span class="field-input">
            <input type="checkbox" checked={f().fromStart} onChange={(e) => update({ fromStart: e.currentTarget.checked })} />
            <span class="muted">el otro extremo</span>
          </span>
        </label>
      </Show>
      <button class="wide with-icon" onClick={() => props.store.beginPick(f().id)}><Icon name="select" size={15} />Cambiar cara…</button>
      <p class="hint">
        En un agujero la rosca es interna (su diámetro es el menor de la rosca); en una barra, externa (su diámetro es el
        mayor). Largo 0 = toda la cara. La holgura deja juego para que enrosque impreso.
      </p>
    </>
  );
}

/** Planos de construcción anteriores a la feature `before`. */
function constructionPlaneOptions(store: CadStore, before: FeatureId) {
  const features = store.doc().features;
  const i = features.findIndex((x) => x.id === before);
  return features.slice(0, i).filter((x) => x.type === 'plane').map((x) => ({ value: x.id, label: x.name }));
}

const PLANE_AXES = [
  { value: 'none', label: 'Sin giro' },
  { value: 'X', label: 'Eje X' },
  { value: 'Y', label: 'Eje Y' },
  { value: 'Z', label: 'Eje Z' },
  { value: 'edge', label: 'Arista del modelo…' },
] as const satisfies readonly { value: PlaneFeature['axis']; label: string }[];

function PlanePanel(props: { store: CadStore; feature: PlaneFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<PlaneFeature>) => props.store.updateFeature<PlaneFeature>(f().id, patch);
  const refValue = () => (f().reference.kind === 'face' ? 'face' : (f().reference as { plane: string }).plane);
  const refOptions = () => [
    ...PLANES,
    ...constructionPlaneOptions(props.store, f().id),
    ...(f().reference.kind === 'face' ? [{ value: 'face', label: 'Cara del sólido' }] : []),
  ];
  return (
    <>
      <h3>Plano de construcción</h3>
      <SelectField label="Referencia" value={refValue()} options={refOptions()} onChange={(v) => {
        if (v === 'face') return;
        update({ reference: v === 'XY' || v === 'XZ' || v === 'YZ' ? { kind: 'base', plane: v } : { kind: 'plane', plane: v } });
      }} />
      <button class="wide with-icon" onClick={() => props.store.beginPick(f().id)}>
        <Icon name="select" size={15} />{f().reference.kind === 'face' ? 'Cambiar cara de referencia…' : 'Usar una cara del modelo…'}
      </button>
      <SelectField label="Girar en" value={f().axis} options={PLANE_AXES} onChange={(axis) => {
        // Arista: se elige en el modelo (si ya había una, se reutiliza).
        if (axis === 'edge' && !f().axisEdge) props.store.beginPick(f().id, true);
        else update({ axis });
      }} />
      <Show when={f().axis === 'edge'}>
        <button class="wide with-icon" onClick={() => props.store.beginPick(f().id, true)}><Icon name="select" size={15} />Cambiar arista del eje…</button>
      </Show>
      <Show when={f().axis !== 'none'}>
        <Num store={props.store} id={f().id} path="angle" label="Ángulo" unit="°" />
      </Show>
      <Num store={props.store} id={f().id} path="distance" label="Distancia" unit="mm" />
      <p class="hint">
        {f().axis === 'edge'
          ? 'Se gira alrededor de la recta de la arista elegida'
          : `Se gira alrededor de un eje paralelo a ${f().axis === 'none' ? 'X, Y o Z' : f().axis} que pasa por el origen de la referencia`},
        y después se desplaza sobre la nueva normal. Distancia negativa: hacia el otro lado.
      </p>
      <button class="primary wide with-icon" onClick={() => props.store.newSketchOnPlane(f().id)}>
        <Icon name="sketch" size={15} />Nuevo sketch en este plano
      </button>
    </>
  );
}

/** Sketches anteriores a la feature `before`, como opciones de un selector. */
function sketchOptions(store: CadStore, before: FeatureId, current?: FeatureId) {
  const features = store.doc().features;
  const i = features.findIndex((x) => x.id === before);
  const opts = features.slice(0, i).filter((x) => x.type === 'sketch').map((x) => ({ value: x.id, label: x.name }));
  if (current && !opts.some((o) => o.value === current)) opts.unshift({ value: current, label: '(sketch no disponible)' });
  return opts;
}

function SweepPanel(props: { store: CadStore; feature: SweepFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<SweepFeature>) => props.store.updateFeature<SweepFeature>(f().id, patch);
  const profileSketches = () => [{ value: '' as FeatureId, label: f().profileFace ? 'Cara del modelo' : 'Elegir sketch…' }, ...sketchOptions(props.store, f().id, f().profile)];
  const pathSketches = () => {
    const features = props.store.doc().features;
    const i = features.findIndex((x) => x.id === f().id);
    const helices = features.slice(0, i).filter((x) => x.type === 'helix').map((x) => ({ value: x.id, label: `${x.name} (hélice)` }));
    return [
      { value: '' as FeatureId, label: f().pathEdges?.length ? plural(f().pathEdges!.length, 'arista del modelo', 'aristas del modelo') : 'Elegir sketch o hélice…' },
      ...helices,
      ...sketchOptions(props.store, f().id, f().path),
    ];
  };
  return (
    <>
      <h3>Barrido</h3>
      <SelectField
        label="Perfil"
        value={f().profileFace ? ('' as FeatureId) : f().profile}
        options={profileSketches()}
        onChange={(profile) => profile && update({ profile, profileFace: undefined })}
      />
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'sweepProfileFace')}>Elegir cara perfil…</PickButton>
      <SelectField
        label="Trayectoria"
        value={f().pathEdges?.length ? ('' as FeatureId) : f().path}
        options={pathSketches()}
        onChange={(path) => path && update({ path, pathEdges: undefined })}
      />
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'sweepPathEdges')}>Elegir aristas trayectoria…</PickButton>
      <Num store={props.store} id={f().id} path="extent" label="Recorrido" unit="%" />
      <IconToggleField label="Operación" value={f().operation} options={OPERATIONS} onChange={(operation) => update({ operation })} />
      <p class="hint">
        Modo «Sígueme»: elegí una cara plana (o sketch cerrado) y una o más aristas conectadas del modelo (o un sketch de trayectoria).
        Arrastrá la flecha en el visor o ajustá el recorrido (1–100 %) para extruir hasta donde quieras.
      </p>
    </>
  );
}

function LoftPanel(props: { store: CadStore; feature: LoftFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<LoftFeature>) => props.store.updateFeature<LoftFeature>(f().id, patch);
  const setAt = (i: number, id: FeatureId) => update({ sections: f().sections.map((s, k) => (k === i ? id : s)) });
  const remove = (i: number) => update({ sections: f().sections.filter((_, k) => k !== i) });
  const swap = (i: number, j: number) => {
    const next = f().sections.slice();
    [next[i], next[j]] = [next[j], next[i]];
    update({ sections: next });
  };
  const free = () => sketchOptions(props.store, f().id).filter((o) => !f().sections.includes(o.value) && o.value !== f().spine);
  const spineOptions = () => [{ value: '' as FeatureId, label: 'Ninguna' }, ...sketchOptions(props.store, f().id, f().spine).filter((o) => !f().sections.includes(o.value))];
  return (
    <>
      <h3>Solevación</h3>
      <For each={f().sections}>
        {(sec, i) => (
          <div class="section-row">
            <Show when={typeof sec === 'string' ? sec : null} fallback={
              <label class="field">
                <span class="field-label">{`Sección ${i() + 1}`}</span>
                <span class="field-input muted">{typeof sec === 'object' && 'edges' in sec ? plural(sec.edges.length, 'arista del modelo', 'aristas del modelo') : 'Cara del modelo'}</span>
              </label>
            }>
              {(id) => <SelectField label={`Sección ${i() + 1}`} value={id()} options={sketchOptions(props.store, f().id, id())} onChange={(v) => setAt(i(), v)} />}
            </Show>
            <span class="section-actions">
              <button class="icon-btn" disabled={i() === 0} onClick={() => swap(i(), i() - 1)} aria-label="Subir sección" data-tip="Subir sección">
                <Icon name="toTop" size={13} />
              </button>
              <button class="icon-btn" disabled={i() === f().sections.length - 1} onClick={() => swap(i(), i() + 1)} aria-label="Bajar sección" data-tip="Bajar sección">
                <Icon name="toBottom" size={13} />
              </button>
              <button class="icon-btn danger" disabled={f().sections.length <= 2} onClick={() => remove(i())} aria-label="Quitar sección" data-tip="Quitar sección">
                <Icon name="close" size={13} />
              </button>
            </span>
          </div>
        )}
      </For>
      <Show when={free().length > 0}>
        <SelectField label="Agregar" value={'' as FeatureId} options={[{ value: '' as FeatureId, label: 'Elegir sketch…' }, ...free()]}
          onChange={(id) => id && update({ sections: [...f().sections, id] })} />
      </Show>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'loftEdges')}>Agregar aristas…</PickButton>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'loftFaces')}>Agregar caras…</PickButton>
      <SelectField label="Trayectoria central" value={(f().spine ?? '') as FeatureId} options={spineOptions()}
        onChange={(id) => update({ spine: id || undefined, ...(id ? { closed: false } : {}) })} />
      <label class="field">
        <span class="field-label">Reglada</span>
        <span class="field-input">
          <input type="checkbox" checked={f().ruled} disabled={!!f().spine} onChange={(e) => update({ ruled: e.currentTarget.checked })} />
          <span class="muted">caras planas entre secciones</span>
        </span>
      </label>
      <label class="field">
        <span class="field-label">Cerrar</span>
        <span class="field-input">
          <input type="checkbox" checked={!!f().closed} disabled={!!f().spine || f().sections.length < 3}
            onChange={(e) => update({ closed: e.currentTarget.checked })} />
          <span class="muted">unir la última sección con la primera (anillo)</span>
        </span>
      </label>
      <Show when={f().sections.some((x) => typeof x === 'object')}>
        <label class="field">
          <span class="field-label">Tangente</span>
          <span class="field-input">
            <input type="checkbox" checked={!!f().continuity} disabled={!!f().spine || f().ruled} onChange={(e) => update({ continuity: e.currentTarget.checked })} />
            <span class="muted">continuar las caras del modelo en los extremos</span>
          </span>
        </label>
        <Show when={f().continuity}>
          <Num store={props.store} id={f().id} path="tensionStart" label="Tensión inicio" unit="" />
          <Num store={props.store} id={f().id} path="tensionEnd" label="Tensión fin" unit="" />
          <p class="hint">Cuánto sigue la superficie a la cara antes de curvarse (1 = normal). También se ajusta arrastrando las flechas en el visor.</p>
        </Show>
      </Show>
      <label class="field">
        <span class="field-label">Solo superficie</span>
        <span class="field-input">
          <input type="checkbox" checked={!!f().surface} onChange={(e) => update({ surface: e.currentTarget.checked })} />
          <span class="muted">sin tapas ni volumen (con contornos cerrados)</span>
        </span>
      </label>
      <Num store={props.store} id={f().id} path="thickness" label="Espesor" unit="mm" />
      <IconToggleField label="Operación" value={f().operation} options={OPERATIONS} onChange={(operation) => update({ operation })} />
      <p class="hint">
        Como en Plasticity: contornos de sketch o caras del modelo dan un sólido; curvas abiertas, aristas del modelo o «solo superficie»
        dan una superficie (espesor 0 o vacío: sin espesor, cuerpo aparte, no se exporta a STL/3MF; con espesor, se engrosa).
        Un punto al principio o al final termina en punta. Para unir dos cuerpos con una superficie, elegí sus aristas (o caras) y tocá Solevación.
      </p>
    </>
  );
}

/** Campo numérico de una feature, con soporte de expresiones y parámetros. */
function Num(props: { store: CadStore; id: string; path: string; label: string; unit: string }) {
  const displayUnit = () => (props.unit === 'mm' ? props.store.doc().units : props.unit);
  return (
    <ExprField
      label={props.label}
      unit={displayUnit()}
      value={props.store.fieldValue(props.id, props.path)}
      expr={props.store.fieldExpression(props.id, props.path)}
      onCommit={(text) => props.store.setFieldText(props.id, props.path, text)}
    />
  );
}

const AXES: readonly IconToggleOption<GlobalAxis>[] = [
  { value: 'X', label: 'Eje X', short: 'X', color: '#f07167' },
  { value: 'Y', label: 'Eje Y', short: 'Y', color: '#7bd88f' },
  { value: 'Z', label: 'Eje Z', short: 'Z', color: '#6cb4ff' },
];

const MIRROR_PLANES: readonly IconToggleOption<BasePlane>[] = [
  { value: 'YZ', label: 'Plano YZ', desc: 'Refleja en X', short: 'YZ' },
  { value: 'XZ', label: 'Plano XZ', desc: 'Refleja en Y', short: 'XZ' },
  { value: 'XY', label: 'Plano XY', desc: 'Refleja en Z', short: 'XY' },
];

/** Patrón (lineal/circular) y simetría: feature de origen y parámetros de la copia. */
function CopyPanel(props: { store: CadStore; feature: PatternFeature | MirrorFeature }) {
  const f = () => props.feature;
  const sources = () => {
    const features = props.store.doc().features;
    const i = features.findIndex((x) => x.id === f().id);
    const opts = features.slice(0, i).filter((x) => x.type === 'extrude' || x.type === 'revolve').map((x) => ({ value: x.id, label: x.name }));
    if (f().source && !opts.some((o) => o.value === f().source)) opts.unshift({ value: f().source, label: '(no disponible)' });
    return opts;
  };
  const pattern = () => (f().type === 'pattern' ? (f() as PatternFeature) : null);
  const mirror = () => (f().type === 'mirror' ? (f() as MirrorFeature) : null);
  return (
    <>
      <h3>{f().type === 'pattern' ? 'Patrón' : 'Simetría'}</h3>
      <Show when={mirror()}>
        {(m) => (
          <label class="field">
            <span class="field-label">Cuerpo completo</span>
            <span class="field-input">
              <input
                type="checkbox"
                checked={!!m().wholeBody}
                onChange={(e) => props.store.updateFeature<MirrorFeature>(f().id, { wholeBody: e.currentTarget.checked })}
              />
              <span class="muted">refleja todo el sólido actual</span>
            </span>
          </label>
        )}
      </Show>
      <Show when={!mirror()?.wholeBody}>
        <SelectField label="Repetir" value={f().source} options={sources()}
          onChange={(source) => props.store.updateFeature<PatternFeature>(f().id, { source })} />
      </Show>
      <Show when={pattern()} fallback={
        <IconToggleField label="Plano" value={(f() as MirrorFeature).plane} options={MIRROR_PLANES}
          onChange={(plane) => props.store.updateFeature<MirrorFeature>(f().id, { plane })} />
      }>
        {(p) => (
          <>
            <IconToggleField label="Tipo" value={p().kind}
              options={[
                { value: 'linear', label: 'Lineal', desc: 'Repite en línea recta', icon: 'patternLinear' },
                { value: 'circular', label: 'Circular', desc: 'Repite alrededor de un eje', icon: 'patternCircular' },
                { value: 'path', label: 'Por aristas', desc: 'Repite siguiendo aristas conectadas', icon: 'sweep' },
              ]}
              onChange={(kind) => props.store.updateFeature<PatternFeature>(f().id, { kind })} />
            <Show when={p().kind !== 'path'}>
              <IconToggleField label={p().kind === 'linear' ? 'Dirección' : 'Eje'} value={p().axis} options={AXES}
                onChange={(axis) => props.store.updateFeature<PatternFeature>(f().id, { axis })} />
            </Show>
            <Num store={props.store} id={f().id} path="count" label="Cantidad" unit="" />
            <Show when={p().kind === 'linear'}>
              <Num store={props.store} id={f().id} path="spacing" label="Separación" unit="mm" />
            </Show>
            <Show when={p().kind === 'circular'}>
              <Num store={props.store} id={f().id} path="angle" label="Ángulo total" unit="°" />
            </Show>
            <Show when={p().kind === 'path'}>
              <p class="hint">{plural(p().pathEdges?.length ?? 0, 'arista elegida', 'aristas elegidas')}.</p>
              <PickButton onClick={() => props.store.beginPick(f().id, false, 'patternPathEdges')}>Elegir aristas…</PickButton>
            </Show>
            <p class="hint">
              {p().kind === 'linear'
                ? 'Separación negativa: en el sentido contrario del eje.'
                : p().kind === 'circular'
                  ? 'Alrededor del eje por el origen. 360° reparte las copias en la vuelta completa.'
                  : 'Reparte las copias equidistantes a lo largo de las aristas conectadas.'}
            </p>
          </>
        )}
      </Show>
      <p class="hint">
        {mirror()?.wholeBody
          ? 'Refleja el sólido entero respecto del plano elegido y lo une con el original.'
          : 'Se combina igual que la feature original (unir, cortar o cuerpo nuevo).'}
      </p>
    </>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function PickButton(props: { onClick: () => void; children: string }) {
  return <button class="wide with-icon" onClick={props.onClick}><Icon name="select" size={15} />{props.children}</button>;
}

function PushPullPanel(props: { store: CadStore; feature: PushPullFeature }) {
  const f = () => props.feature;
  return (
    <>
      <h3>Empujar / tirar</h3>
      <Num store={props.store} id={f().id} path="distance" label="Distancia" unit="mm" />
      <p class="hint">{plural(f().faces.length, 'cara', 'caras')}. Positiva: la cara avanza y agrega material; negativa: retrocede y lo quita.</p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'faces')}>Elegir caras…</PickButton>
    </>
  );
}

function OffsetFacePanel(props: { store: CadStore; feature: OffsetFaceFeature }) {
  const f = () => props.feature;
  return (
    <>
      <h3>Desfase de cara</h3>
      <Num store={props.store} id={f().id} path="distance" label="Distancia" unit="mm" />
      <p class="hint">{plural(f().faces.length, 'cara', 'caras')}. Divide cada cara en un marco perimetral y una zona interior lista para Empujar/tirar.</p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'faces')}>Elegir caras…</PickButton>
    </>
  );
}

function HelixPanel(props: { store: CadStore; feature: HelixFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<HelixFeature>) => props.store.updateFeature<HelixFeature>(f().id, patch);
  return (
    <>
      <h3>Hélice / Espiral 3D</h3>
      <Num store={props.store} id={f().id} path="radius" label="Radio" unit="mm" />
      <Num store={props.store} id={f().id} path="pitch" label="Paso" unit="mm" />
      <Num store={props.store} id={f().id} path="turns" label="Vueltas" unit="" />
      <IconToggleField label="Eje" value={f().axis} options={AXES} onChange={(axis) => update({ axis })} />
      <IconToggleField
        label="Sentido"
        value={f().handedness}
        options={[
          { value: 'right', label: 'Derecha', desc: 'Hélice horaria estándar', icon: 'helixRight' },
          { value: 'left', label: 'Izquierda', desc: 'Hélice antihoraria', icon: 'helixLeft' },
        ]}
        onChange={(handedness) => update({ handedness })}
      />
      <NumberField
        label="Radio final"
        value={f().radiusEnd ?? f().radius}
        unit={props.store.doc().units}
        onCommit={(v) => { if (v > 0) update({ radiusEnd: Math.abs(v - f().radius) < 1e-6 ? undefined : v }); }}
      />
      <p class="hint">Usala como trayectoria en Barrido (Shift+B) junto con un perfil cerrado para crear resortes, sinfines o canales helicoidales.</p>
    </>
  );
}

function LipGroovePanel(props: { store: CadStore; feature: LipGrooveFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<LipGrooveFeature>) => props.store.updateFeature<LipGrooveFeature>(f().id, patch);
  return (
    <>
      <h3>Labio / Ranura (encastre)</h3>
      <IconToggleField
        label="Tipo"
        value={f().kind}
        options={[
          { value: 'lip', label: 'Labio (saliente)', desc: 'Escalón macho hacia afuera para encastrar', icon: 'lipMale' },
          { value: 'groove', label: 'Ranura (rebaje)', desc: 'Escalón hembra hacia adentro para recibir el labio', icon: 'lipFemale' },
        ]}
        onChange={(kind) => update({ kind })}
      />
      <Num store={props.store} id={f().id} path="height" label="Altura" unit="mm" />
      <Num store={props.store} id={f().id} path="width" label="Ancho" unit="mm" />
      <Num store={props.store} id={f().id} path="clearance" label="Holgura" unit="mm" />
      <p class="hint">Crea un encastre para tapas impresas en 3D sobre el borde de una caja vaciada. Usá el mismo ancho y holgura en caja y tapa.</p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'face')}>Cambiar cara del borde…</PickButton>
    </>
  );
}

function EmbossPanel(props: { store: CadStore; feature: EmbossFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<EmbossFeature>) => props.store.updateFeature<EmbossFeature>(f().id, patch);
  return (
    <>
      <h3>Relieve / Grabado cilíndrico</h3>
      <SelectField label="Sketch" value={f().sketch} options={sketchOptions(props.store, f().id, f().sketch)} onChange={(sketch) => update({ sketch })} />
      <Num store={props.store} id={f().id} path="depth" label="Profundidad" unit="mm" />
      <Num store={props.store} id={f().id} path="angle" label="Ángulo" unit="°" />
      <Num store={props.store} id={f().id} path="offsetZ" label="Altura en eje" unit="mm" />
      <p class="hint">Envuelve texto o figuras sobre la cara cilíndrica. Profundidad positiva = relieve hacia afuera; negativa = grabado hacia adentro.</p>
    </>
  );
}

function DraftPanel(props: { store: CadStore; feature: DraftFeature }) {
  const f = () => props.feature;
  return (
    <>
      <h3>Ángulo de desmoldeo</h3>
      <Num store={props.store} id={f().id} path="angle" label="Ángulo" unit="°" />
      <p class="hint">
        {plural(f().faces.length, 'cara inclinada', 'caras inclinadas')}. Giran sobre su línea en la cara neutra; con ángulo
        positivo la pieza se angosta al alejarse de ella (negativo: se ensancha).
      </p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'faces')}>Elegir caras a inclinar…</PickButton>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'neutral')}>Cambiar cara neutra…</PickButton>
    </>
  );
}

function CombinePanel(props: { store: CadStore; feature: CombineFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<CombineFeature>) => props.store.updateFeature<CombineFeature>(f().id, patch);
  return (
    <>
      <h3>Combinar cuerpos</h3>
      <IconToggleField
        label="Operación"
        value={f().operation}
        options={[
          { value: 'join', label: 'Unir', desc: 'Combina los cuerpos en uno solo', icon: 'opJoin' },
          { value: 'cut', label: 'Cortar', desc: 'Resta las herramientas del cuerpo destino', icon: 'opCut' },
          { value: 'intersect', label: 'Intersección', desc: 'Conserva solo el volumen común', icon: 'opIntersect' },
        ]}
        onChange={(operation) => update({ operation })}
      />
      <label class="field">
        <span class="field-label">Herramientas</span>
        <span class="field-input">
          <input type="checkbox" checked={f().keepTools} onChange={(e) => update({ keepTools: e.currentTarget.checked })} /> conservarlas
        </span>
      </label>
      <p class="hint">{plural(f().tools.length, 'cuerpo herramienta', 'cuerpos herramienta')}.</p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'target')}>Cambiar cuerpo de destino…</PickButton>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'tools')}>Elegir herramientas…</PickButton>
    </>
  );
}

function SplitPanel(props: { store: CadStore; feature: SplitFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<SplitFeature>) => props.store.updateFeature<SplitFeature>(f().id, patch);
  const planeValue = () => (f().plane.kind === 'face' ? 'face' : (f().plane as { plane: string }).plane);
  const planeOptions = () => [
    ...PLANES,
    ...constructionPlaneOptions(props.store, f().id),
    ...(f().plane.kind === 'face' ? [{ value: 'face', label: 'Cara del sólido' }] : []),
  ];
  return (
    <>
      <h3>Dividir</h3>
      <SelectField label="Plano" value={planeValue()} options={planeOptions()} onChange={(v) => {
        if (v === 'face') return;
        update({ plane: v === 'XY' || v === 'XZ' || v === 'YZ' ? { kind: 'base', plane: v } : { kind: 'plane', plane: v } });
      }} />
      <Num store={props.store} id={f().id} path="offset" label="Desplazamiento" unit="mm" />
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'plane')}>Usar una cara plana…</PickButton>
      <p class="hint">{f().body ? 'Divide un solo cuerpo.' : 'Divide todos los cuerpos que corta el plano.'}</p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'body')}>Elegir cuerpo…</PickButton>
    </>
  );
}

function MovePanel(props: { store: CadStore; feature: MoveFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<MoveFeature>) => props.store.updateFeature<MoveFeature>(f().id, patch);
  return (
    <>
      <h3>Mover / copiar cuerpos</h3>
      <Num store={props.store} id={f().id} path="dx" label="X" unit="mm" />
      <Num store={props.store} id={f().id} path="dy" label="Y" unit="mm" />
      <Num store={props.store} id={f().id} path="dz" label="Z" unit="mm" />
      <IconToggleField label="Girar en" value={f().axis} options={AXES} onChange={(axis) => update({ axis })} />
      <Num store={props.store} id={f().id} path="angle" label="Ángulo" unit="°" />
      <label class="field">
        <span class="field-label">Copia</span>
        <span class="field-input">
          <input type="checkbox" checked={f().copy} onChange={(e) => update({ copy: e.currentTarget.checked })} /> dejar el original
        </span>
      </label>
      <p class="hint">
        {f().bodies.length ? plural(f().bodies.length, 'cuerpo', 'cuerpos') : 'Todos los cuerpos'}. Primero gira alrededor del eje (por el origen), después traslada.
      </p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'bodies')}>Elegir cuerpos…</PickButton>
    </>
  );
}

function DomePanel(props: { store: CadStore; feature: DomeFeature }) {
  const f = () => props.feature;
  return (
    <>
      <h3>Abombar cara</h3>
      <Num store={props.store} id={f().id} path="height" label="Altura" unit="mm" />
      <p class="hint">El borde de la cara queda fijo y el centro sube (positiva) o se hunde (negativa) con una superficie suave.</p>
      <PickButton onClick={() => props.store.beginPick(f().id, false, 'face')}>Cambiar cara…</PickButton>
    </>
  );
}

function PatchPanel(props: { store: CadStore; feature: PatchFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<PatchFeature>) => props.store.updateFeature<PatchFeature>(f().id, patch);
  return (
    <>
      <h3>Parche</h3>
      <Num store={props.store} id={f().id} path="height" label="Abombado" unit="mm" />
      <Num store={props.store} id={f().id} path="thickness" label="Espesor" unit="mm" />
      <label class="field">
        <span class="field-label">Tangente</span>
        <span class="field-input">
          <input type="checkbox" checked={!!f().tangent} onChange={(e) => update({ tangent: e.currentTarget.checked })} />
          <span class="muted">sale tangente a las caras del modelo que tocan el borde</span>
        </span>
      </label>
      <IconToggleField
        label="Operación"
        value={f().operation}
        options={[
          { value: 'new', label: 'Nuevo cuerpo', desc: 'Superficie o sólido independiente', icon: 'opNew' },
          { value: 'join', label: 'Unir', desc: 'Une el parche engrosado al sólido', icon: 'opJoin' },
          { value: 'cut', label: 'Cortar', desc: 'Resta el parche engrosado del sólido', icon: 'opCut' },
        ]}
        onChange={(operation) => update({ operation })}
      />
      <p class="hint">
        {plural(f().edges.length, 'arista', 'aristas')}{f().curves?.length ? ` + ${plural(f().curves!.length, 'curva 3D', 'curvas 3D')}` : ''}. Tienen que formar un
        contorno cerrado; abombado 0 = la superficie más plana posible. Espesor 0 = superficie sin espesor (cuerpo nuevo, como en Plasticity; no se
        exporta a STL/3MF): poné un espesor para poder imprimirla, unirla o cortar con ella.
      </p>
      <PickButton onClick={() => props.store.beginPick(f().id)}>Elegir aristas…</PickButton>
    </>
  );
}

function Curve3dPanel(props: { store: CadStore; feature: Curve3dFeature }) {
  const f = () => props.feature;
  const update = (patch: Partial<Curve3dFeature>) => props.store.updateFeature<Curve3dFeature>(f().id, patch);
  /** Al abrir o cerrar cambia la cantidad de tramos: se agrega o se quita el último. */
  const setClosed = (closed: boolean) => {
    const h = f().handles;
    update({ closed, handles: h ? (closed ? [...h, null] : h.slice(0, -1)) : undefined });
  };
  const edited = () => (f().handles ?? []).filter((h) => h).length;
  return (
    <>
      <h3>Curva 3D</h3>
      <label class="field">
        <span class="field-label">Cerrada</span>
        <span class="field-input">
          <input type="checkbox" checked={f().closed} disabled={f().points.length < 3} onChange={(e) => setClosed(e.currentTarget.checked)} />
          <span class="muted">une el último vértice con el primero</span>
        </span>
      </label>
      <label class="field">
        <span class="field-label">Suave</span>
        <span class="field-input">
          <input type="checkbox" checked={!!f().smooth} onChange={(e) => update({ smooth: e.currentTarget.checked })} />
          <span class="muted">curva continua por los vértices (si no, tramos rectos)</span>
        </span>
      </label>
      <Show when={edited() > 0}>
        <button class="with-icon" onClick={() => update({ handles: undefined })} {...tip('Restablecer asas', undefined, 'Vuelve los tramos editados a su forma automática')}>
          <Icon name="undo" size={14} />Restablecer asas ({edited()})
        </button>
      </Show>
      <p class="hint">
        {plural(f().points.length, 'vértice', 'vértices')} del modelo. Arrastrá las asas azules en el visor para curvar cada tramo (con «Suave», la del
        tramo vecino gira con ella y la tangente queda continua). Las asas siguen al modelo si cambian sus cotas. Un tramo que va por una cara la parte en dos.
        Si un parche usa esta curva, editarla lo recalcula.
      </p>
    </>
  );
}
