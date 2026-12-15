// Panel de Ayuda: Guía interactiva de herramientas (con buscador) + Atajos de teclado (tecla "?").
import { createMemo, createSignal, For, Show } from 'solid-js';
import { GUIDE_CATEGORIES } from './guideData';
import { Icon } from './icons';
import { SHORTCUT_SECTIONS as SECTIONS } from './tools';

export function ShortcutHelp(props: { onClose: () => void }) {
  const [tab, setTab] = createSignal<'guide' | 'shortcuts'>('guide');
  const [query, setQuery] = createSignal('');

  const filteredGuide = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return GUIDE_CATEGORIES;
    return GUIDE_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          it.summary.toLowerCase().includes(q) ||
          (it.key?.toLowerCase().includes(q) ?? false) ||
          it.steps.some((s) => s.toLowerCase().includes(q)) ||
          (it.tip?.toLowerCase().includes(q) ?? false),
      ),
    })).filter((cat) => cat.items.length > 0);
  });

  return (
    <div class="tool-dialog help-dialog" role="dialog" aria-label="Guía y atajos de teclado">
      <div class="tool-dialog-title param-title">
        <span class="with-icon"><Icon name="help" size={16} />Guía de herramientas y atajos</span>
        <button class="icon-btn" aria-label="Cerrar" onClick={props.onClose}><Icon name="close" size={14} /></button>
      </div>
      <div class="help-tabs">
        <button class={tab() === 'guide' ? 'active' : ''} onClick={() => setTab('guide')}>Guía de herramientas</button>
        <button class={tab() === 'shortcuts' ? 'active' : ''} onClick={() => setTab('shortcuts')}>Atajos de teclado</button>
        <Show when={tab() === 'guide'}>
          <input
            class="help-search"
            type="search"
            placeholder="Buscar función (ej. rosca, corte, tapa, resorte…)"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </Show>
      </div>
      <Show
        when={tab() === 'guide'}
        fallback={
          <div class="help-body">
            <For each={SECTIONS}>
              {(sec) => (
                <section>
                  <h3>{sec.title}</h3>
                  <dl>
                    <For each={sec.rows}>{([k, d]) => <><dt><kbd>{k}</kbd></dt><dd>{d}</dd></>}</For>
                  </dl>
                </section>
              )}
            </For>
          </div>
        }
      >
        <div class="help-guide">
          <Show when={filteredGuide().length > 0} fallback={<p class="muted">No se encontraron herramientas para «{query()}».</p>}>
            <For each={filteredGuide()}>
              {(cat) => (
                <section class="guide-cat">
                  <h3>{cat.title}</h3>
                  <div class="guide-grid">
                    <For each={cat.items}>
                      {(it) => (
                        <article class="guide-card">
                          <div class="guide-card-head">
                            <strong>{it.name}</strong>
                            <Show when={it.key}><kbd>{it.key}</kbd></Show>
                          </div>
                          <p class="guide-summary">{it.summary}</p>
                          <ol class="guide-steps">
                            <For each={it.steps}>{(s) => <li>{s}</li>}</For>
                          </ol>
                          <Show when={it.tip}>
                            <p class="guide-tip">Tip: {it.tip}</p>
                          </Show>
                        </article>
                      )}
                    </For>
                  </div>
                </section>
              )}
            </For>
          </Show>
        </div>
      </Show>
    </div>
  );
}
