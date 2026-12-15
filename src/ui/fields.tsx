// Campos de formulario del panel de parámetros. Confirman el valor con Enter o al salir del campo.
import { createEffect, createSignal, For, Show, type JSX } from 'solid-js';
import { Icon, tip, type IconName } from './icons';

/** Acepta coma o punto como separador decimal. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function formatNumber(n: number) {
  return String(Math.round(n * 1e6) / 1e6);
}

export function NumberField(props: {
  label: string;
  value: number;
  unit?: string;
  onCommit: (v: number) => void;
}) {
  const [text, setText] = createSignal(formatNumber(props.value));
  const [invalid, setInvalid] = createSignal(false);
  // Si el valor cambia desde afuera (otra feature, recálculo), se refleja en el campo.
  createEffect(() => {
    setText(formatNumber(props.value));
    setInvalid(false);
  });

  const commit = () => {
    const n = parseNumber(text());
    if (n === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (n !== props.value) props.onCommit(n);
    else setText(formatNumber(n));
  };

  return (
    <label class="field">
      <span class="field-label">{props.label}</span>
      <span class="field-input">
        <input
          type="text"
          inputmode="decimal"
          classList={{ invalid: invalid() }}
          value={text()}
          onInput={(e) => setText(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              setText(formatNumber(props.value));
              setInvalid(false);
            }
          }}
        />
        {props.unit && <span class="unit">{props.unit}</span>}
      </span>
    </label>
  );
}

export function TextField(props: { label: string; value: string; onCommit: (v: string) => void }) {
  const [text, setText] = createSignal(props.value);
  createEffect(() => setText(props.value));
  const commit = () => {
    const t = text().trim();
    if (t && t !== props.value) props.onCommit(t);
    else setText(props.value);
  };
  return (
    <label class="field">
      <span class="field-label">{props.label}</span>
      <span class="field-input">
        <input
          type="text"
          value={text()}
          onInput={(e) => setText(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setText(props.value);
          }}
        />
      </span>
    </label>
  );
}

export function SelectField<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <label class="field">
      <span class="field-label">{props.label}</span>
      <span class="field-input">
        <select value={props.value} onChange={(e) => props.onChange(e.currentTarget.value as T)}>
          <For each={props.options}>{(o) => <option value={o.value}>{o.label}</option>}</For>
        </select>
      </span>
    </label>
  );
}

export interface IconToggleOption<T extends string> {
  value: T;
  label: string;
  desc?: string;
  icon?: IconName;
  /** Etiqueta corta si no usa ícono (p. ej. X / Y / Z o XY / XZ / YZ). */
  short?: string;
  /** Color de acento opcional (p. ej. ejes X rojo, Y verde, Z azul). */
  color?: string;
}

/** Selector segmentado por botones con íconos y tooltips (1 clic, reemplaza desplegables cortos). */
export function IconToggleField<T extends string>(props: {
  label: string;
  value: T;
  options: readonly IconToggleOption<T>[];
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <div class="field">
      <span class="field-label">{props.label}</span>
      <div class="field-input icon-toggle" role="radiogroup" aria-label={props.label}>
        <For each={props.options}>
          {(o) => (
            <button
              type="button"
              role="radio"
              aria-checked={props.value === o.value}
              classList={{ active: props.value === o.value }}
              style={o.color ? { '--opt-color': o.color } : undefined}
              onClick={() => props.onChange(o.value)}
              {...tip(o.label, undefined, o.desc)}
            >
              <Show when={o.icon} fallback={<span>{o.short ?? o.label}</span>}>
                {(name) => <Icon name={name()} size={15} />}
              </Show>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}

/**
 * Campo numérico que acepta un número o una expresión con parámetros (`ancho / 2`).
 * Con expresión, muestra el texto y al lado el valor calculado.
 */
export function ExprField(props: {
  label: string;
  unit?: string;
  /** Valor evaluado actual. */
  value: number | undefined;
  /** Expresión actual (si el campo tiene una). */
  expr?: string;
  /** Aplica el texto; devuelve un mensaje de error o null. */
  onCommit: (text: string) => string | null;
}) {
  const shown = () => props.expr ?? (props.value === undefined ? '' : formatNumber(props.value));
  const [text, setText] = createSignal(shown());
  const [error, setError] = createSignal<string | null>(null);
  createEffect(() => {
    setText(shown());
    setError(null);
  });

  const commit = () => {
    const t = text().trim();
    if (t === shown()) return;
    const err = props.onCommit(t);
    setError(err);
  };

  return (
    <label class="field" title={error() ?? (props.expr ? `Expresión: ${props.expr}` : 'Número o expresión con parámetros (ej. ancho / 2)')}>
      <span class="field-label">{props.label}</span>
      <span class="field-input">
        <input
          type="text"
          inputmode="decimal"
          classList={{ invalid: !!error(), expr: !!props.expr }}
          value={text()}
          onInput={(e) => setText(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              setText(shown());
              setError(null);
            }
          }}
        />
        {props.unit && <span class="unit">{props.unit}</span>}
      </span>
      {props.expr && props.value !== undefined && !error() && <span class="field-value">= {formatNumber(props.value)}</span>}
      {error() && <span class="field-error">{error()}</span>}
    </label>
  );
}
