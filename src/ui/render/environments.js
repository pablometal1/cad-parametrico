// Gestión de entornos HDRI de estudio reales (.hdr CC0 bajo demanda),
// presets de escena en 1 clic, piso con desvanecimiento radial y luz interior de lámpara.
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';

export const HDRI_PRESETS = [
  {
    id: 'studio_white',
    label: 'Estudio Blanco',
    url: '/render-assets/hdri/studio_white.hdr',
    bg: '#f2f3f6',
    floorColor: '#eceef2',
    floorRough: 0.48,
    floorMetal: 0.0,
    envIntensity: 1.05,
    bgIntensity: 1.0,
    bgBlur: 0.35,
    exposure: 1.05,
    envRotation: 25,
    useSolidBg: true,
  },
  {
    id: 'studio_softbox_dark',
    label: 'Producto Oscuro',
    url: '/render-assets/hdri/studio_softbox_dark.hdr',
    bg: '#14161b',
    floorColor: '#1d2028',
    floorRough: 0.14,
    floorMetal: 0.08,
    envIntensity: 1.25,
    bgIntensity: 0.35,
    bgBlur: 0.45,
    exposure: 1.05,
    envRotation: 35,
    useSolidBg: true,
  },
  {
    id: 'studio_graphite',
    label: 'Grafito Mate',
    url: '/render-assets/hdri/studio_softbox_dark.hdr',
    bg: '#34363a',
    floorColor: '#3a3c41',
    floorRough: 0.62,
    floorMetal: 0.0,
    envIntensity: 1.15,
    bgIntensity: 0.45,
    bgBlur: 0.5,
    exposure: 1.0,
    envRotation: 140,
    useSolidBg: true,
  },
  {
    id: 'studio_jewelry',
    label: 'Joyería / Metales',
    url: '/render-assets/hdri/studio_jewelry.hdr',
    bg: '#f5f6f8',
    floorColor: '#eff0f3',
    floorRough: 0.36,
    floorMetal: 0.02,
    envIntensity: 1.35,
    bgIntensity: 1.0,
    bgBlur: 0.25,
    exposure: 1.08,
    envRotation: 55,
    useSolidBg: true,
  },
  {
    id: 'studio_window',
    label: 'Luz Natural',
    url: '/render-assets/hdri/studio_window.hdr',
    bg: '#e8e3db',
    floorColor: '#ded7cc',
    floorRough: 0.56,
    floorMetal: 0.0,
    envIntensity: 1.15,
    bgIntensity: 0.9,
    bgBlur: 0.4,
    exposure: 1.0,
    envRotation: 20,
    useSolidBg: true,
  },
  {
    id: 'studio_warm_night',
    label: 'Lámpara Encendida',
    url: '/render-assets/hdri/studio_warm_night.hdr',
    bg: '#0d0f14',
    floorColor: '#151820',
    floorRough: 0.26,
    floorMetal: 0.06,
    envIntensity: 0.24,
    bgIntensity: 0.15,
    bgBlur: 0.5,
    exposure: 1.12,
    envRotation: 40,
    useSolidBg: true,
    lampLightDefault: true,
  },
];

export const SCENE_PRESETS = [
  { id: 'catalog-white', label: 'Catálogo Blanco', hdri: 'studio_white', floorReflect: 0.15, lampLight: false, focalLength: 50, fStop: 22 },
  { id: 'dark-product', label: 'Producto Oscuro', hdri: 'studio_softbox_dark', floorReflect: 0.82, lampLight: false, focalLength: 55, fStop: 22 },
  { id: 'graphite-matte', label: 'Grafito Mate', hdri: 'studio_graphite', floorReflect: 0.12, lampLight: false, focalLength: 50, fStop: 22 },
  { id: 'jewelry-metal', label: 'Joyería / Metales', hdri: 'studio_jewelry', floorReflect: 0.32, lampLight: false, focalLength: 75, fStop: 11 },
  { id: 'lit-lamp', label: 'Lámpara Encendida', hdri: 'studio_warm_night', floorReflect: 0.55, lampLight: true, focalLength: 50, fStop: 8 },
];

export function getHdriPreset(id) {
  return HDRI_PRESETS.find((h) => h.id === id) || HDRI_PRESETS[0];
}

const _hdriCache = new Map();
const _rgbeLoader = new RGBELoader();
_rgbeLoader.setDataType(THREE.FloatType);
const _exrLoader = new EXRLoader();
_exrLoader.setDataType(THREE.FloatType);

/**
 * Carga un archivo local .hdr o .exr elegido por el usuario.
 */
export async function loadCustomHDRI(file) {
  const name = (file?.name || '').toLowerCase();
  const isExr = name.endsWith('.exr');
  const isHdr = name.endsWith('.hdr');
  if (!isHdr && !isExr) {
    throw new Error('Formato no soportado (usá .hdr o .exr)');
  }
  const url = URL.createObjectURL(file);
  try {
    const loader = isExr ? _exrLoader : _rgbeLoader;
    const tex = await loader.loadAsync(url);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Carga un archivo .hdr bajo demanda y lo cachea en memoria.
 * Si por algún motivo falla la descarga (sin red local), genera un estudio HDR procedural de respaldo.
 */
export async function loadStudioHDRI(presetId) {
  const preset = getHdriPreset(presetId);
  if (_hdriCache.has(preset.url)) return _hdriCache.get(preset.url);
  try {
    const tex = await _rgbeLoader.loadAsync(preset.url);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    _hdriCache.set(preset.url, tex);
    return tex;
  } catch (err) {
    console.warn('[RenderStudio] Fallback HDRI procedural para', preset.url, err);
    const fb = makeFallbackStudioHDRI(preset.id);
    _hdriCache.set(preset.url, fb);
    return fb;
  }
}

function makeFallbackStudioHDRI(id) {
  const W = 256, H = 128;
  const data = new Float32Array(W * H * 4);
  const dark = id === 'studio_softbox_dark' || id === 'studio_warm_night' || id === 'studio_graphite';
  for (let y = 0; y < H; y++) {
    const v = 1 - (y + 0.5) / H;
    const phi = v * Math.PI;
    const dy = Math.cos(phi);
    const sinP = Math.sin(phi);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const theta = u * Math.PI * 2;
      const dx = sinP * Math.cos(theta);
      const dz = sinP * Math.sin(theta);
      let r = dark ? 0.08 : 0.42;
      let g = dark ? 0.09 : 0.43;
      let b = dark ? 0.11 : 0.46;
      // Softbox principal arriba-derecha
      const k1 = Math.max(0, dx * 0.55 + dy * 0.68 + dz * 0.48);
      if (k1 > 0.86) { r += 8.5; g += 8.1; b += 7.6; }
      // Softbox de recorte izquierda-atrás
      const k2 = Math.max(0, -dx * 0.65 + dy * 0.42 - dz * 0.62);
      if (k2 > 0.89) { r += 5.5; g += 6.0; b += 6.8; }
      // Luz cenital suave
      if (dy > 0.82) { r += 2.2; g += 2.2; b += 2.3; }
      const i = (y * W + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 1;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Textura radial de opacidad para que el piso de estudio se funda sin costura con el fondo. */
let _floorAlphaTex = null;
function getFloorAlphaTexture() {
  if (_floorAlphaTex) return _floorAlphaTex;
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  const half = (S - 1) * 0.5;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const dist = Math.hypot(dx, dy);
      // 100% sólido hasta radio 0.42, desvanecimiento suave C2 hasta 0.96
      const t = Math.min(1, Math.max(0, (dist - 0.42) / 0.54));
      const alpha = 1 - t * t * (3 - 2 * t);
      const val = Math.round(alpha * 255);
      const i = (y * S + x) * 4;
      data[i] = val; data[i + 1] = val; data[i + 2] = val; data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  _floorAlphaTex = tex;
  return tex;
}

/**
 * Construye el escenario de estudio: piso con desvanecimiento radial + bombilla emisiva interior opcional.
 */
export function createStudioStage(radius, center) {
  const floorGeom = new THREE.CircleGeometry(radius * 10, 96);
  floorGeom.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eceef2'),
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.25,
    alphaMap: getFloorAlphaTexture(),
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });
  const floor = new THREE.Mesh(floorGeom, floorMat);
  floor.position.y = -0.04;
  floor.name = '__studio_floor__';

  // Bombilla emisiva interior para pantallas de lámparas (oculta por defecto)
  const bulbRadius = Math.max(3, Math.min(16, radius * 0.14));
  const bulbGeom = new THREE.SphereGeometry(bulbRadius, 24, 18);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff5e0'),
    emissive: new THREE.Color('#ffc978'),
    emissiveIntensity: 28,
    roughness: 0.2,
    metalness: 0.0,
  });
  const lampBulb = new THREE.Mesh(bulbGeom, bulbMat);
  lampBulb.position.set(0, Math.max(bulbRadius * 1.4, center.y * 0.88), 0);
  lampBulb.visible = false;
  lampBulb.name = '__studio_lamp_bulb__';

  return { floor, floorMat, lampBulb, bulbMat };
}

/**
 * Aplica la configuración de entorno HDRI, fondo y piso a la escena.
 */
export function applyStudioEnvironment(scene, stage, hdriTex, cfg) {
  const preset = getHdriPreset(cfg.hdri);
  const rotRad = (cfg.envRotation * Math.PI) / 180;

  scene.environment = hdriTex;
  scene.environmentIntensity = preset.envIntensity * (cfg.envBoost ?? 1.0);
  scene.environmentRotation.set(0, rotRad, 0);

  if (cfg.transparentBg) {
    scene.background = null;
  } else if (cfg.showHdriBg) {
    scene.background = hdriTex;
    scene.backgroundIntensity = cfg.isCustomHdri ? 1.0 : preset.bgIntensity;
    scene.backgroundBlurriness = cfg.hdriBlur ?? (cfg.isCustomHdri ? 0.0 : preset.bgBlur);
    scene.backgroundRotation.set(0, rotRad, 0);
  } else {
    scene.background = new THREE.Color(preset.bg);
  }

  // Piso: reflejo controlado por slider (0 = mate suave, 1 = espejo satinado estilo Braun)
  const refl = Math.min(1, Math.max(0, cfg.floorReflect ?? 0.2));
  stage.floor.visible = !!cfg.showFloor;
  stage.floorMat.color.set(preset.floorColor);
  stage.floorMat.roughness = THREE.MathUtils.lerp(0.68, 0.06, refl);
  stage.floorMat.metalness = THREE.MathUtils.lerp(0.0, 0.14, refl);
  stage.floorMat.clearcoat = THREE.MathUtils.lerp(0.0, 0.85, refl);
  stage.floorMat.clearcoatRoughness = THREE.MathUtils.lerp(0.45, 0.05, refl);
  // Shadow catcher nativo en WebGPUPathTracer cuando el fondo es transparente
  stage.floorMat.matte = Boolean(cfg.transparentBg && cfg.showFloor);
  stage.floorMat.needsUpdate = true;

  // Luz emisiva interior para lámparas
  stage.lampBulb.visible = !!cfg.lampLight;
  stage.bulbMat.emissiveIntensity = cfg.lampIntensity ?? 28;
  stage.bulbMat.needsUpdate = true;
}
