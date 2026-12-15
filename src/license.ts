// Verificación de licencia Comercial Plus para FormaKit3D CAD.
// Usa el mismo servidor de licencias (formakit-licencias) y la misma firma Ed25519 que app.formakit3d.com.
// Cualquiera puede diseñar y probar el CAD gratis; exportar STL / 3MF / STEP requiere licencia Comercial Plus activa.

const LICENSE_API = 'https://formakit-licencias.pabloguillermeacosta.workers.dev';
const PUBLIC_KEY = 'dR2FYodhivF1DLnPr87Lo8Dr4Ny6RjPZXXfAn42hR0g=';
const KEY_ID = 'k1';
const STORE = 'formakit.cad.license';
const DEVICE = 'formakit.cad.device';
const DAY = 86_400_000;
const REFRESH_DAYS = 7;

function readSharedCookie(): { t: string; d: string } | null {
  try {
    const m = document.cookie.match(/(?:^|;\s*)fk_plus_cert=([^;]+)/);
    if (!m) return null;
    const j = JSON.parse(decodeURIComponent(m[1])) as { t?: string; d?: string };
    return j?.t && j?.d ? { t: j.t, d: j.d } : null;
  } catch { return null; }
}

export type LicenseState =
  | { state: 'dev' }
  | { state: 'none' }
  | { state: 'not_plus'; lic: string; plan: string }
  | { state: 'expired'; lic: string; plan: string }
  | { state: 'moved'; lic: string; plan: string }
  | { state: 'active'; lic: string; plan: 'plus'; exp: number; needsRefresh: boolean };

interface StoredLic {
  key: string;
  token: string;
}

const te = new TextEncoder();
const td = new TextDecoder();

const b64dec = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64urlDec = (s: string) => b64dec(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));

async function shortHash(text: string, len = 24): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(text)));
  return [...h].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, len);
}

async function verifyToken(token: string): Promise<Record<string, unknown> | null> {
  try {
    const [body, sig] = String(token).split('.');
    if (!body || !sig) return null;
    const key = await crypto.subtle.importKey('raw', b64dec(PUBLIC_KEY), { name: 'Ed25519' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'Ed25519' }, key, b64urlDec(sig), te.encode(body));
    return ok ? (JSON.parse(td.decode(b64urlDec(body))) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function read<T>(k: string): T | null {
  try { return JSON.parse(localStorage.getItem(k) || 'null') as T | null; } catch { return null; }
}
function write(k: string, v: unknown): void {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch { /* sin almacenamiento */ }
}

export function deviceId(): string {
  let id = read<string>(DEVICE);
  if (!id) { id = crypto.randomUUID(); write(DEVICE, id); }
  return id;
}

let fpCache: string | null = null;
export async function fingerprint(): Promise<string> {
  if (fpCache) return fpCache;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? String(gl?.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : String(gl?.getParameter(gl.RENDERER) || '');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* sin WebGL */ }
  const n = navigator as Navigator & { deviceMemory?: number };
  fpCache = await shortHash(JSON.stringify([gpu, n.hardwareConcurrency || 0, n.deviceMemory || 0, n.platform || '', screen.colorDepth || 0]), 24);
  return fpCache;
}

function forceLicInDev(): boolean {
  try { return new URLSearchParams(location.search).get('lic') === '1'; } catch { return false; }
}

export async function getLicenseStatus(): Promise<LicenseState> {
  if (import.meta.env.DEV && !forceLicInDev()) return { state: 'dev' };
  const s = read<StoredLic>(STORE);
  if (!s?.token) return { state: 'none' };
  const payload = await verifyToken(s.token);
  if (!payload) return { state: 'none' };
  const lic = String(payload.lic || '');
  const plan = String(payload.plan || 'comercial');
  const exp = Number(payload.exp || 0);
  if (payload.dev !== deviceId() || payload.fp !== (await fingerprint())) return { state: 'moved', lic, plan };
  const now = Date.now();
  if (now > exp) return { state: 'expired', lic, plan };
  if (plan !== 'plus') return { state: 'not_plus', lic, plan };
  return { state: 'active', lic, plan: 'plus', exp, needsRefresh: exp - now < REFRESH_DAYS * DAY };
}

export async function canExportCad(): Promise<boolean> {
  const st = await getLicenseStatus();
  return st.state === 'dev' || st.state === 'active';
}

async function post(path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  let r: Response;
  try {
    r = await fetch(`${LICENSE_API}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('No hay conexión con el servidor de licencias. Revisá tu internet y probá de nuevo.');
  }
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) {
    const err = new Error(String(j.error || 'No se pudo validar la licencia.')) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return j;
}

export async function activatePlus(key: string): Promise<LicenseState> {
  const clean = String(key || '').trim();
  if (!clean) throw new Error('Escribí tu clave de licencia Comercial Plus.');
  const j = await post('/activate', { key: clean, device: deviceId(), fp: await fingerprint(), keyId: KEY_ID });
  const token = String(j.token || '');
  const payload = await verifyToken(token);
  if (!payload) throw new Error('La respuesta del servidor no es válida.');
  write(STORE, { key: clean, token });
  const st = await getLicenseStatus();
  if (st.state === 'not_plus') {
    throw new Error('Tu clave corresponde al plan Comercial. FormaKit3D CAD requiere Comercial Plus (podés pasarte pagando solo la diferencia).');
  }
  return st;
}

export async function refreshPlus(): Promise<LicenseState> {
  const s = read<StoredLic>(STORE);
  if (!s?.key) return getLicenseStatus();
  try {
    return await activatePlus(s.key);
  } catch (e) {
    const status = (e as Error & { status?: number }).status;
    if (status === 403) {
      write(STORE, null);
      return { state: 'none' };
    }
    return getLicenseStatus();
  }
}

export async function releasePlus(): Promise<void> {
  const s = read<StoredLic>(STORE);
  if (s?.key) await post('/release', { key: s.key, device: deviceId() });
  write(STORE, null);
}

/** Recibe traspaso (#fk_tok / #fk_key / #fk_dev) o cookie compartida de app.formakit3d.com (*.formakit3d.com). */
export async function consumeHandoff(): Promise<LicenseState> {
  try {
    const raw = location.hash.replace(/^#/, '');
    if (raw.includes('fk_tok=') || raw.includes('fk_key=')) {
      const q = new URLSearchParams(raw);
      const tok = q.get('fk_tok');
      const k = q.get('fk_key') || '';
      const dev = q.get('fk_dev');
      history.replaceState(null, '', location.pathname + location.search);
      if (dev) write(DEVICE, dev);
      if (tok) {
        const p = await verifyToken(tok);
        if (p && p.plan === 'plus') {
          write(STORE, { key: k, token: tok });
          const st0 = await getLicenseStatus();
          if (st0.state === 'active') return st0;
        }
      }
      if (k) {
        try { return await activatePlus(k); } catch { /* el usuario verá el estado al abrir el diálogo */ }
      }
    }
  } catch { /* ignorar */ }

  let st = await getLicenseStatus();
  if (st.state !== 'active' && st.state !== 'dev') {
    const ck = readSharedCookie();
    if (ck) {
      const p = await verifyToken(ck.t);
      if (p && p.plan === 'plus') {
        write(DEVICE, ck.d);
        write(STORE, { key: read<StoredLic>(STORE)?.key || '', token: ck.t });
        st = await getLicenseStatus();
      }
    }
  }
  if (st.state === 'active' && st.needsRefresh && read<StoredLic>(STORE)?.key) return refreshPlus();
  return st;
}
