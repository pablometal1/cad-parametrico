// Biblioteca de materiales PBR calibrados físicamente para FormaKit3D Render Studio.
// Incluye texturas procedurales sutiles (micro-rugosidad, líneas de capa FDM 0,2 mm y veta de madera)
// para evitar el aspecto plástico plano de CG y lograr realismo fotográfico de estudio.
import * as THREE from 'three';

export const MATERIAL_PRESETS = [
  {
    id: 'pla-matte',
    label: 'PLA Mate',
    group: '3d',
    roughness: 0.62,
    metalness: 0.0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.48,
    transmission: 0,
    ior: 1.46,
    useMicroRough: true,
  },
  {
    id: 'pla-std',
    label: 'PLA Estándar',
    group: '3d',
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.20,
    transmission: 0,
    ior: 1.46,
    useMicroRough: true,
  },
  {
    id: 'pla-silk',
    label: 'PLA Seda (Silk)',
    group: '3d',
    roughness: 0.19,
    metalness: 0.58,
    clearcoat: 0.72,
    clearcoatRoughness: 0.13,
    transmission: 0,
    ior: 1.50,
    anisotropy: 0.42,
    useMicroRough: false,
  },
  {
    id: 'petg-clear',
    label: 'PETG / Vidrio',
    group: '3d',
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.05,
    transmission: 0.92,
    ior: 1.52,
    thickness: 5.0,
    attenuationDistance: 42.0,
    useMicroRough: false,
  },
  {
    id: 'resin',
    label: 'Resina Satinada',
    group: '3d',
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 0.78,
    clearcoatRoughness: 0.09,
    transmission: 0,
    ior: 1.54,
    useMicroRough: false,
  },
  {
    id: 'tpu',
    label: 'TPU Goma',
    group: '3d',
    roughness: 0.78,
    metalness: 0.0,
    clearcoat: 0.02,
    clearcoatRoughness: 0.7,
    transmission: 0,
    ior: 1.48,
    sheen: 0.45,
    sheenRoughness: 0.78,
    useMicroRough: true,
  },
  {
    id: 'metal-brushed',
    label: 'Metal Cepillado',
    group: 'studio',
    roughness: 0.24,
    metalness: 0.96,
    clearcoat: 0.06,
    clearcoatRoughness: 0.22,
    transmission: 0,
    ior: 1.5,
    anisotropy: 0.55,
    useMicroRough: true,
  },
  {
    id: 'chrome',
    label: 'Cromo / Espejo',
    group: 'studio',
    roughness: 0.035,
    metalness: 1.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.05,
    transmission: 0,
    ior: 1.5,
    tintOverride: '#f2f5f9',
    useMicroRough: false,
  },
  {
    id: 'gold',
    label: 'Oro Satinado',
    group: 'studio',
    roughness: 0.11,
    metalness: 1.0,
    clearcoat: 0.05,
    clearcoatRoughness: 0.1,
    transmission: 0,
    ior: 1.5,
    tintOverride: '#ecc573',
    useMicroRough: false,
  },
  {
    id: 'ceramic',
    label: 'Cerámica Mate',
    group: 'studio',
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    transmission: 0,
    ior: 1.52,
    useMicroRough: true,
  },
  {
    id: 'wood',
    label: 'Madera Natural',
    group: 'studio',
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.38,
    transmission: 0,
    ior: 1.48,
    useWoodMap: true,
    useMicroRough: false,
  },
  {
    id: 'emissive',
    label: 'Luz / Emisivo',
    group: 'studio',
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.2,
    transmission: 0,
    ior: 1.46,
    emissiveIntensity: 6.5,
    useMicroRough: false,
  },
];

export function getMaterialPreset(id) {
  return MATERIAL_PRESETS.find((m) => m.id === id) || MATERIAL_PRESETS[1];
}

// Caché de texturas procedurales reutilizables
let _texCache = null;

function hash2d(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2d(x, y, period) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2d(x0, y0);
  const b = hash2d(x1, y0);
  const c = hash2d(x0, y1);
  const d = hash2d(x1, y1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function makeMicroRoughnessTexture() {
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n1 = valueNoise2d((x / S) * 16, (y / S) * 16, 16);
      const n2 = valueNoise2d((x / S) * 48, (y / S) * 48, 48);
      // Variación sutil entre 0.84 y 1.0 para quebrar la uniformidad artificial
      const val = Math.round((0.84 + (n1 * 0.65 + n2 * 0.35) * 0.16) * 255);
      const i = (y * S + x) * 4;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function makeLayerBumpTexture() {
  const W = 8, H = 64;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const phase = ((y % 16) / 16) * Math.PI * 2;
    const val = Math.round(128 + Math.sin(phase) * 92);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeWoodTexture() {
  const S = 512;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const nx = x / S;
      const ny = y / S;
      const warp = valueNoise2d(nx * 6, ny * 6, 6) * 0.35 + valueNoise2d(nx * 18, ny * 18, 18) * 0.1;
      const rings = Math.sin((ny * 26 + warp * 8) * Math.PI * 2) * 0.5 + 0.5;
      const fine = valueNoise2d(nx * 64, ny * 8, 64) * 0.16;
      const grain = Math.min(1, Math.max(0, rings * 0.72 + fine + 0.12));
      // Roble claro cálido (estilo mango de tetera de estudio)
      const r = Math.round((0.56 + grain * 0.30) * 255);
      const g = Math.round((0.40 + grain * 0.28) * 255);
      const b = Math.round((0.23 + grain * 0.21) * 255);
      const i = (y * S + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function getProceduralTextures() {
  if (!_texCache) {
    _texCache = {
      microRough: makeMicroRoughnessTexture(),
      layerBump: makeLayerBumpTexture(),
      woodColor: makeWoodTexture(),
    };
  }
  return _texCache;
}

/**
 * Crea o actualiza un MeshPhysicalMaterial según preset, color base y opciones de capa FDM.
 */
export function buildOrUpdateMaterial(existing, presetId, hexColor, { layers = false, layerScale = 0.09 } = {}) {
  const preset = getMaterialPreset(presetId);
  const tex = getProceduralTextures();
  const mat = existing || new THREE.MeshPhysicalMaterial();

  const colorHex = preset.tintOverride && !hexColor ? preset.tintOverride : (hexColor || preset.tintOverride || '#d97742');
  const baseColor = new THREE.Color(preset.tintOverride ? preset.tintOverride : colorHex);

  if (preset.useWoodMap) {
    // Multiplicar sutilmente por el color elegido o dejar madera natural cálida
    mat.color.set('#ffffff');
    mat.map = tex.woodColor;
  } else {
    mat.map = null;
    if (preset.transmission > 0) {
      // En vidrio/PETG translúcido el albedo superficial es casi blanco y el color vive en attenuationColor
      mat.color.set('#ffffff');
    } else {
      mat.color.copy(baseColor);
    }
  }

  mat.roughness = preset.roughness;
  mat.metalness = preset.metalness;
  mat.clearcoat = preset.clearcoat || 0;
  mat.clearcoatRoughness = preset.clearcoatRoughness ?? 0.2;
  mat.transmission = preset.transmission || 0;
  mat.ior = preset.ior || 1.48;
  mat.thickness = preset.thickness || 0;
  mat.attenuationDistance = preset.attenuationDistance || Infinity;
  if (preset.transmission > 0) {
    mat.attenuationColor.copy(baseColor);
  } else {
    mat.attenuationColor.set('#ffffff');
  }

  mat.anisotropy = preset.anisotropy || 0;
  mat.sheen = preset.sheen || 0;
  mat.sheenRoughness = preset.sheenRoughness ?? 0.8;
  if (preset.sheen > 0) mat.sheenColor.copy(baseColor).lerp(new THREE.Color('#ffffff'), 0.4);

  if (preset.emissiveIntensity) {
    mat.emissive.copy(baseColor);
    mat.emissiveIntensity = preset.emissiveIntensity;
  } else {
    mat.emissive.set('#000000');
    mat.emissiveIntensity = 0;
  }

  mat.roughnessMap = preset.useMicroRough ? tex.microRough : null;
  mat.bumpMap = layers && preset.transmission === 0 && !preset.emissiveIntensity ? tex.layerBump : null;
  mat.bumpScale = layers ? layerScale : 0;
  mat.side = THREE.DoubleSide;
  mat.needsUpdate = true;
  return mat;
}
