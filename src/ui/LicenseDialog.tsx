// Diálogo de licencia Comercial Plus para FormaKit3D CAD.
import { createSignal, Show } from 'solid-js';
import { activatePlus, releasePlus, type LicenseState } from '../license';

export function LicenseDialog(props: {
  status: LicenseState;
  onUpdate: (st: LicenseState) => void;
  onClose: () => void;
}) {
  const [key, setKey] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [msg, setMsg] = createSignal<{ text: string; kind: 'ok' | 'err' | '' }>({ text: '', kind: '' });

  const doActivate = async () => {
    setBusy(true);
    setMsg({ text: 'Validando licencia…', kind: '' });
    try {
      const st = await activatePlus(key());
      props.onUpdate(st);
      if (st.state === 'active') {
        setMsg({ text: `Licencia Comercial Plus activada (n.º ${st.lic}). Ya podés exportar STL, 3MF y STEP.`, kind: 'ok' });
        setTimeout(() => props.onClose(), 1300);
      }
    } catch (e) {
      setMsg({ text: (e as Error).message, kind: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const doRelease = async () => {
    if (!window.confirm('¿Liberar este equipo? Vas a necesitar tu clave para volver a activar la licencia acá o en otra PC.')) return;
    setBusy(true);
    try {
      await releasePlus();
      props.onUpdate({ state: 'none' });
      setMsg({ text: 'Equipo liberado.', kind: 'ok' });
    } catch (e) {
      setMsg({ text: (e as Error).message, kind: 'err' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) props.onClose(); }}>
      <div class="tool-dialog lic-dialog">
        <div class="tool-dialog-title">FormaKit3D CAD · Licencia Comercial Plus</div>
        <div class="tool-dialog-body">
          <Show
            when={props.status.state === 'active' ? props.status : null}
            fallback={
              <>
                <p class="hint" style={{ 'margin-top': 0 }}>
                  Podés diseñar y probar todas las herramientas del CAD gratis. Para exportar <b>STL, 3MF o STEP</b> necesitás una licencia <b>Comercial Plus</b> de FormaKit3D.
                </p>
                <Show when={props.status.state === 'not_plus'}>
                  <div class="editor-error">
                    Tu clave actual es del plan <b>Comercial</b>. FormaKit3D CAD viene incluido en <b>Comercial Plus</b> — podés pasarte pagando solo la diferencia.
                  </div>
                </Show>
                <label class="field">
                  <span class="field-label">Clave</span>
                  <span class="field-input">
                    <input
                      type="text"
                      placeholder="FK-XXXXX-XXXXX-XXXXX-XXXXX"
                      value={key()}
                      onInput={(e) => setKey(e.currentTarget.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') void doActivate(); }}
                      spellcheck={false}
                      autocomplete="off"
                    />
                  </span>
                </label>
                <div class="lic-links">
                  <a href="https://app.formakit3d.com/?comprar=plus" target="_blank" rel="noopener">Comprar Comercial Plus ↗</a>
                  <a href="https://app.formakit3d.com/?mejorar=plus" target="_blank" rel="noopener">Pasar mi Comercial a Plus ↗</a>
                </div>
              </>
            }
          >
            {(st) => (
              <>
                <p class="hint" style={{ 'margin-top': 0 }}>
                  Licencia <b>Comercial Plus</b> activa en este equipo (n.º <b>{st().lic}</b>). Exportación STL, 3MF y STEP habilitada.
                </p>
                <p class="hint">
                  Renovación automática hasta el {new Date(st().exp).toLocaleDateString('es-UY')}.
                </p>
              </>
            )}
          </Show>
          <Show when={msg().text}>
            <div class={msg().kind === 'err' ? 'editor-error' : msg().kind === 'ok' ? 'lic-ok' : 'hint'}>{msg().text}</div>
          </Show>
        </div>
        <div class="tool-dialog-actions">
          <Show when={props.status.state === 'active'}>
            <button disabled={busy()} onClick={() => void doRelease()}>Liberar este equipo</button>
          </Show>
          <button onClick={props.onClose}>Cerrar</button>
          <Show when={props.status.state !== 'active'}>
            <button class="primary" disabled={busy()} onClick={() => void doActivate()}>
              {busy() ? 'Validando…' : 'Activar Plus'}
            </button>
          </Show>
        </div>
      </div>
    </div>
  );
}
