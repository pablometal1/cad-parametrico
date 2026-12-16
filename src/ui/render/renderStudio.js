// FormaKit3D CAD Render Studio — Estudio fotográfico GPU (WebGPUPathTracer + Intel OIDN / fallback WebGL2).
// Soporta HDRIs reales de estudio (.hdr CC0 bajo demanda), carga de .hdr/.exr propios,
// 12 materiales PBR, cámara física (lente en mm, f/stop, enfoque por clic) y exportación PNG hasta 4K.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MATERIAL_PRESETS, getMaterialPreset, buildOrUpdateMaterial } from './materials.js';
import {
  HDRI_PRESETS,
  SCENE_PRESETS,
  getHdriPreset,
  loadStudioHDRI,
  loadCustomHDRI,
  createStudioStage,
  applyStudioEnvironment,
} from './environments.js';
import { RenderEngine } from './engine.js';

const MM_TO_M = 0.001;

const ASPECTS = [
  { id: 'free', label: 'Libre', ratio: 0 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

const LENSES = [24, 35, 50, 85, 105];

const EXPORT_RES = [
  { id: 'view', label: 'Vista', longEdge: 0 },
  { id: 'hd', label: 'HD 1080p', longEdge: 1920 },
  { id: '2k', label: '2K', longEdge: 2048 },
  { id: '4k', label: '4K', longEdge: 3840 },
];

// Persistencia en sesión al cerrar y reabrir Render 3D dentro del CAD
const _session = {
  cfg: null,
  partOverrides: new Map(),
  customHdriTex: null,
  customHdriName: '',
  cameraPose: null,
  openSections: {
    presets: true,
    materials: true,
    lighting: true,
    camera: false,
    quality: true,
  },
};

function applyLayerUVs(geom, layerHeightM = 0.00025) {
  const pos = geom.getAttribute('position');
  if (!pos) return;
  const uv = new Float32Array(pos.count * 2);
  const scaleV = 1 / (layerHeightM * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    uv[i * 2] = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = y * scaleV;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

function prepareParts(rawParts) {
  const zToY = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const scaleM = new THREE.Matrix4().makeScale(MM_TO_M, MM_TO_M, MM_TO_M);
  const mat = new THREE.Matrix4().multiplyMatrices(scaleM, zToY);
  const box = new THREE.Box3();
  const prepared = [];

  for (let i = 0; i < rawParts.length; i++) {
    const src = rawParts[i];
    const g = src.geometry.clone();
    g.deleteAttribute('color');
    g.applyMatrix4(mat);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    applyLayerUVs(g, 0.00025);
    g.computeBoundingBox();
    if (g.boundingBox) box.union(g.boundingBox);

    const ov = _session.partOverrides.get(src.id);
    prepared.push({
      id: src.id || `part_${i}`,
      name: src.name || `Pieza ${i + 1}`,
      geometry: g,
      color: ov?.color || src.color || '#8fa3b8',
      materialId: ov?.materialId || 'pla-std',
    });
  }

  if (box.isEmpty()) {
    return {
      parts: prepared,
      size: new THREE.Vector3(0.08, 0.08, 0.08),
      center: new THREE.Vector3(0, 0.04, 0),
      radius: 0.06,
    };
  }

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  for (const p of prepared) {
    p.geometry.translate(-center.x, -box.min.y, -center.z);
    p.geometry.computeBoundingBox();
  }
  const radius = Math.max(0.015, Math.hypot(size.x, size.y, size.z) * 0.5);
  return { parts: prepared, size, center: new THREE.Vector3(0, size.y * 0.5, 0), radius };
}

export function openRenderStudio(rawParts, designName = 'formakit3d_cad') {
  if (!rawParts || !rawParts.length) return false;
  const layoutState = prepareParts(rawParts);
  if (!layoutState.parts.length) return false;

  const cfg = {
    scenePreset: 'catalog-white',
    hdri: 'studio_white',
    aspect: 'free',
    exportRes: 'view',
    selectedPart: layoutState.parts.length === 1 ? layoutState.parts[0].id : 'all',
    layers: false,
    showFloor: true,
    showHdriBg: false,
    isCustomHdri: false,
    hdriBlur: 0.15,
    transparentBg: false,
    floorReflect: 0.15,
    lampLight: false,
    lampIntensity: 28,
    denoise: true,
    exposure: 1.05,
    envRotation: 25,
    envBoost: 1.0,
    bounces: 8,
    focalLength: 50,
    fStop: 22,
    targetSamples: 64,
    focusPickMode: false,
    ...(_session.cfg || {}),
    focusPickMode: false,
  };
  if (cfg.selectedPart !== 'all' && !layoutState.parts.some((p) => p.id === cfg.selectedPart)) {
    cfg.selectedPart = layoutState.parts.length === 1 ? layoutState.parts[0].id : 'all';
  }
  if (cfg.isCustomHdri && !_session.customHdriTex) {
    cfg.isCustomHdri = false;
  }

  const overlay = document.createElement('div');
  overlay.className = 'rs-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Estudio de Render Path Tracer');
  overlay.innerHTML = `
    <div class="rs-shell">
      <div class="rs-stage-wrap">
        <div class="rs-topbar">
          <div class="rs-brand">
            <strong>Estudio de Render</strong>
            <span class="rs-badge" id="rs-engine-badge">Iniciando GPU…</span>
          </div>
          <div class="rs-status">
            <span class="rs-samples" id="rs-samples">Preparando escena…</span>
            <div class="rs-prog"><div class="rs-prog-bar" id="rs-prog-bar"></div></div>
          </div>
          <div class="rs-top-actions">
            <button type="button" class="rs-tbtn" id="rs-reset-cam">Centrar cámara</button>
            <button type="button" class="rs-tbtn rs-tbtn-primary" id="rs-download">Descargar PNG</button>
            <button type="button" class="rs-tbtn rs-close" id="rs-close" aria-label="Cerrar">✕</button>
          </div>
        </div>
        <div class="rs-canvas-host" id="rs-host">
          <div class="rs-focus-dot" id="rs-focus-dot" hidden></div>
        </div>
        <div class="rs-hint">Arrastrá para orbitar · Rueda para zoom · Clic en la pieza para editar su material · Al soltar, el motor refina la foto</div>
      </div>

      <aside class="rs-sidebar">
        <details class="rs-sec" data-sec="presets" ${_session.openSections.presets !== false ? 'open' : ''}>
          <summary>Presets de escena</summary>
          <div class="rs-sec-body">
            <div class="rs-chips rs-chips-scene" id="rs-scene-presets">
              ${SCENE_PRESETS.map((p) => `<button type="button" data-scene="${p.id}" class="${p.id === cfg.scenePreset ? 'active' : ''}">${p.label}</button>`).join('')}
            </div>
          </div>
        </details>

        <details class="rs-sec" data-sec="materials" ${_session.openSections.materials !== false ? 'open' : ''}>
          <summary>Pieza y material</summary>
          <div class="rs-sec-body">
            <div class="rs-parts-list" id="rs-parts"></div>
            <div class="rs-part-color-row" id="rs-color-row">
              <span>Color de la pieza</span>
              <input type="color" id="rs-part-color" value="${layoutState.parts[0].color}" />
            </div>
            <div class="rs-chips rs-chips-mats" id="rs-mats">
              ${MATERIAL_PRESETS.map((m) => `<button type="button" data-mat="${m.id}" class="${m.id === layoutState.parts[0].materialId ? 'active' : ''}">${m.label}</button>`).join('')}
            </div>
            <label class="rs-check">
              <input type="checkbox" id="rs-layers" ${cfg.layers ? 'checked' : ''} />
              <span>Textura sutil de capas 3D (0,2 mm)</span>
            </label>
          </div>
        </details>

        <details class="rs-sec" data-sec="lighting" ${_session.openSections.lighting !== false ? 'open' : ''}>
          <summary>Iluminación y escenario</summary>
          <div class="rs-sec-body">
            <div class="rs-chips" id="rs-studios">
              ${HDRI_PRESETS.map((s) => `<button type="button" data-studio="${s.id}" class="${!cfg.isCustomHdri && s.id === cfg.hdri ? 'active' : ''}">${s.label}</button>`).join('')}
            </div>
            <div class="rs-hdri-upload">
              <button type="button" class="rs-focus-btn rs-hdri-btn" id="rs-hdri-pick">Cargar HDRI (.hdr / .exr)…</button>
              <input type="file" id="rs-hdri-file" accept=".hdr,.exr" hidden />
              <div class="rs-hdri-tag" id="rs-hdri-tag" ${cfg.isCustomHdri && _session.customHdriName ? '' : 'hidden'}>
                <span id="rs-hdri-name">${cfg.isCustomHdri ? _session.customHdriName : ''}</span>
                <button type="button" id="rs-hdri-clear" aria-label="Quitar HDRI personalizado">✕</button>
              </div>
            </div>
            <label class="rs-slider">
              <span>Exposición <b id="rs-exp-val">${cfg.exposure.toFixed(2)}</b></span>
              <input type="range" id="rs-exp" min="0.4" max="2.2" step="0.05" value="${cfg.exposure}" />
            </label>
            <label class="rs-slider">
              <span>Rotación HDRI <b id="rs-rot-val">${cfg.envRotation}°</b></span>
              <input type="range" id="rs-rot" min="0" max="360" step="5" value="${cfg.envRotation}" />
            </label>
            <label class="rs-slider">
              <span>Reflejo del piso <b id="rs-refl-val">${Math.round(cfg.floorReflect * 100)}%</b></span>
              <input type="range" id="rs-refl" min="0" max="100" step="5" value="${Math.round(cfg.floorReflect * 100)}" />
            </label>
            <label class="rs-check">
              <input type="checkbox" id="rs-floor" ${cfg.showFloor ? 'checked' : ''} />
              <span>Piso de estudio con sombras</span>
            </label>
            <label class="rs-check">
              <input type="checkbox" id="rs-hdri-bg" ${cfg.showHdriBg ? 'checked' : ''} />
              <span>Mostrar entorno HDRI de fondo</span>
            </label>
            <label class="rs-slider" id="rs-hdri-blur-row" ${cfg.showHdriBg ? '' : 'hidden'}>
              <span>Desenfoque del fondo HDRI <b id="rs-hdri-blur-val">${Math.round(cfg.hdriBlur * 100)}%</b></span>
              <input type="range" id="rs-hdri-blur" min="0" max="100" step="5" value="${Math.round(cfg.hdriBlur * 100)}" />
            </label>
            <label class="rs-check">
              <input type="checkbox" id="rs-trans" ${cfg.transparentBg ? 'checked' : ''} />
              <span>Fondo transparente (PNG sin fondo)</span>
            </label>
            <label class="rs-check">
              <input type="checkbox" id="rs-lamp" ${cfg.lampLight ? 'checked' : ''} />
              <span>Encender luz interior (lámparas)</span>
            </label>
          </div>
        </details>

        <details class="rs-sec" data-sec="camera" ${_session.openSections.camera ? 'open' : ''}>
          <summary>Cámara física y encuadre</summary>
          <div class="rs-sec-body">
            <div class="rs-chips rs-chips-lens" id="rs-lenses">
              ${LENSES.map((mm) => `<button type="button" data-lens="${mm}" class="${mm === cfg.focalLength ? 'active' : ''}">${mm}mm</button>`).join('')}
            </div>
            <label class="rs-slider">
              <span>Apertura (DoF) <b id="rs-fstop-val">f/${cfg.fStop}</b></span>
              <input type="range" id="rs-fstop" min="1.4" max="22" step="0.2" value="${cfg.fStop}" />
            </label>
            <button type="button" class="rs-focus-btn" id="rs-focus-pick">Enfocar por clic en la pieza</button>
            <div class="rs-chips rs-chips-aspect" id="rs-aspects">
              ${ASPECTS.map((a) => `<button type="button" data-aspect="${a.id}" class="${a.id === cfg.aspect ? 'active' : ''}">${a.label}</button>`).join('')}
            </div>
          </div>
        </details>

        <details class="rs-sec" data-sec="quality" ${_session.openSections.quality !== false ? 'open' : ''}>
          <summary>Calidad y exportación</summary>
          <div class="rs-sec-body">
            <div class="rs-chips" id="rs-qual">
              <button type="button" data-samp="32" class="${cfg.targetSamples === 32 ? 'active' : ''}">Rápido (32)</button>
              <button type="button" data-samp="64" class="${cfg.targetSamples === 64 ? 'active' : ''}">Estudio (64)</button>
              <button type="button" data-samp="128" class="${cfg.targetSamples === 128 ? 'active' : ''}">Catálogo (128)</button>
              <button type="button" data-samp="256" class="${cfg.targetSamples === 256 ? 'active' : ''}">Ultra (256)</button>
            </div>
            <label class="rs-check" id="rs-oidn-row">
              <input type="checkbox" id="rs-denoise" ${cfg.denoise ? 'checked' : ''} />
              <span>Intel OIDN neuronal (limpia ruido)</span>
            </label>
            <button type="button" class="rs-focus-btn" id="rs-denoise-now" disabled>Aplicar OIDN ahora</button>
            <label class="rs-slider">
              <span>Rebotes de luz <b id="rs-bounces-val">${cfg.bounces}</b></span>
              <input type="range" id="rs-bounces" min="4" max="12" step="1" value="${cfg.bounces}" />
            </label>
            <div class="rs-chips" id="rs-res">
              ${EXPORT_RES.map((r) => `<button type="button" data-res="${r.id}" class="${r.id === cfg.exportRes ? 'active' : ''}">${r.label}</button>`).join('')}
            </div>
          </div>
        </details>
      </aside>
    </div>
  `;
  document.body.appendChild(overlay);

  const host = overlay.querySelector('#rs-host');
  const focusDot = overlay.querySelector('#rs-focus-dot');
  const engineBadge = overlay.querySelector('#rs-engine-badge');
  const samplesLbl = overlay.querySelector('#rs-samples');
  const progBar = overlay.querySelector('#rs-prog-bar');
  const denoiseNowBtn = overlay.querySelector('#rs-denoise-now');
  const downloadBtn = overlay.querySelector('#rs-download');
  const partsHost = overlay.querySelector('#rs-parts');
  const colorRow = overlay.querySelector('#rs-color-row');
  const colorInput = overlay.querySelector('#rs-part-color');
  const focusPickBtn = overlay.querySelector('#rs-focus-pick');
  const hdriPickBtn = overlay.querySelector('#rs-hdri-pick');
  const hdriFileInput = overlay.querySelector('#rs-hdri-file');
  const hdriTag = overlay.querySelector('#rs-hdri-tag');
  const hdriNameLbl = overlay.querySelector('#rs-hdri-name');
  const hdriClearBtn = overlay.querySelector('#rs-hdri-clear');

  const scene = new THREE.Scene();
  const modelGroup = new THREE.Group();
  const partEntries = [];

  for (const p of layoutState.parts) {
    const mat = buildOrUpdateMaterial(null, p.materialId, p.color, { layers: cfg.layers });
    const mesh = new THREE.Mesh(p.geometry, mat);
    mesh.userData.partId = p.id;
    modelGroup.add(mesh);
    partEntries.push({
      id: p.id,
      name: p.name,
      mesh,
      material: mat,
      materialId: p.materialId,
      color: p.color,
    });
  }
  scene.add(modelGroup);

  const stage = createStudioStage(layoutState.radius, layoutState.center);
  scene.add(stage.floor);
  scene.add(stage.lampBulb);

  const engine = new RenderEngine();
  let controls = null;
  let disposed = false;
  let currentHdriTex = null;
  let customHdriTex = cfg.isCustomHdri ? _session.customHdriTex : null;

  const updateStatusUI = (st) => {
    if (disposed) return;
    if (st.stage === 'building' || st.stage === 'compiling') {
      samplesLbl.textContent = 'Compilando trazador GPU…';
      progBar.style.width = '18%';
      return;
    }
    if (st.stage === 'denoising') {
      const pct = Math.round((st.progress || 0) * 100);
      samplesLbl.textContent = `Limpiando con Intel OIDN (${pct}%)…`;
      progBar.style.width = `${Math.max(85, 85 + pct * 0.15)}%`;
      return;
    }
    if (st.stage === 'oidn-error') {
      samplesLbl.textContent = `Listo · ${st.samples} muestras`;
      progBar.style.width = '100%';
      return;
    }
    if (st.complete) {
      const tag = engine.backend === 'webgpu' && cfg.denoise && engine._oidnAvailable ? ' + OIDN' : '';
      samplesLbl.textContent = `Listo · ${st.samples} muestras${tag}`;
      progBar.style.width = '100%';
      denoiseNowBtn.disabled = true;
      return;
    }
    const pct = Math.min(100, Math.round(((st.samples || 0) / Math.max(1, st.target || cfg.targetSamples)) * 100));
    samplesLbl.textContent = `${st.samples || 0} / ${st.target || cfg.targetSamples} muestras`;
    progBar.style.width = `${pct}%`;
    denoiseNowBtn.disabled = !(engine.backend === 'webgpu' && (st.samples || 0) >= 4);
  };

  const syncMatButtons = (matId) => {
    overlay.querySelectorAll('#rs-mats button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mat === matId);
    });
  };

  const renderPartsList = () => {
    if (partEntries.length <= 1) {
      partsHost.hidden = true;
      const entry = partEntries[0];
      colorRow.hidden = false;
      colorInput.value = entry.color;
      syncMatButtons(entry.materialId);
      return;
    }
    partsHost.hidden = false;
    const allActive = cfg.selectedPart === 'all' ? 'active' : '';
    let html = `<button type="button" class="rs-part-item ${allActive}" data-part="all">
      <span class="rs-part-dot rs-part-dot-all"></span>
      <span class="rs-part-name">Todas las piezas (${partEntries.length})</span>
    </button>`;
    for (const p of partEntries) {
      const active = cfg.selectedPart === p.id ? 'active' : '';
      const preset = getMaterialPreset(p.materialId);
      html += `<button type="button" class="rs-part-item ${active}" data-part="${p.id}">
        <span class="rs-part-dot" style="background:${p.color}"></span>
        <span class="rs-part-name">${p.name}</span>
        <span class="rs-part-mat">${preset.label}</span>
      </button>`;
    }
    partsHost.innerHTML = html;

    if (cfg.selectedPart === 'all') {
      colorRow.hidden = true;
      syncMatButtons(partEntries[0]?.materialId || 'pla-std');
    } else {
      const entry = partEntries.find((p) => p.id === cfg.selectedPart);
      if (entry) {
        colorRow.hidden = false;
        colorInput.value = entry.color;
        syncMatButtons(entry.materialId);
      }
    }
  };

  const applyMaterialChange = (matId, newColor = null) => {
    const targets = cfg.selectedPart === 'all'
      ? partEntries
      : partEntries.filter((p) => p.id === cfg.selectedPart);
    for (const p of targets) {
      if (matId) p.materialId = matId;
      if (newColor) p.color = newColor;
      buildOrUpdateMaterial(p.material, p.materialId, p.color, { layers: cfg.layers });
    }
    renderPartsList();
    engine.updateMaterials();
  };

  const frameCamera = () => {
    if (!engine.camera || !controls) return;
    const fovRad = (engine.camera.fov * Math.PI) / 180;
    const dist = (layoutState.radius / Math.sin(fovRad * 0.5)) * 1.18;
    engine.camera.position.set(
      layoutState.center.x + dist * 0.68,
      layoutState.center.y + dist * 0.44,
      layoutState.center.z + dist * 0.72,
    );
    controls.target.copy(layoutState.center);
    engine.camera.focusDistance = engine.camera.position.distanceTo(layoutState.center);
    engine.camera.lookAt(layoutState.center);
    engine.camera.updateMatrixWorld();
    controls.update();
    engine.updateCamera();
  };

  const layoutCanvas = () => {
    const rect = host.getBoundingClientRect();
    const maxW = Math.max(240, Math.floor(rect.width) - 16);
    const maxH = Math.max(240, Math.floor(rect.height) - 16);
    const asp = ASPECTS.find((a) => a.id === cfg.aspect) || ASPECTS[0];
    let w = maxW, h = maxH;
    if (asp.ratio > 0) {
      if (maxW / maxH > asp.ratio) {
        h = maxH;
        w = Math.round(h * asp.ratio);
      } else {
        w = maxW;
        h = Math.round(w / asp.ratio);
      }
    }
    engine.resize(w, h);
  };

  const clearCustomHdri = () => {
    if (customHdriTex) {
      customHdriTex.dispose();
      customHdriTex = null;
    }
    _session.customHdriTex = null;
    _session.customHdriName = '';
    cfg.isCustomHdri = false;
    hdriTag.hidden = true;
    hdriNameLbl.textContent = '';
    hdriFileInput.value = '';
  };

  const applyEnvAndStage = async (reloadHdri = false) => {
    if (customHdriTex && !reloadHdri) {
      currentHdriTex = customHdriTex;
    } else if (reloadHdri || !currentHdriTex) {
      if (reloadHdri === true) clearCustomHdri();
      samplesLbl.textContent = 'Cargando HDRI de estudio…';
      currentHdriTex = customHdriTex || (await loadStudioHDRI(cfg.hdri));
      if (disposed) return;
    }
    applyStudioEnvironment(scene, stage, currentHdriTex, cfg);
    engine.setTransparentBg(cfg.transparentBg);
    engine.setExposure(cfg.exposure);
    if (engine.ready) {
      engine.updateEnvironment();
      engine.updateMaterials();
    }
  };

  const applyScenePreset = async (presetId) => {
    const sp = SCENE_PRESETS.find((p) => p.id === presetId);
    if (!sp) return;
    cfg.scenePreset = sp.id;
    cfg.hdri = sp.hdri;
    cfg.floorReflect = sp.floorReflect;
    cfg.lampLight = sp.lampLight;
    cfg.focalLength = sp.focalLength;
    cfg.fStop = sp.fStop;
    const hp = getHdriPreset(sp.hdri);
    cfg.exposure = hp.exposure;
    cfg.envRotation = hp.envRotation;

    overlay.querySelectorAll('#rs-scene-presets button').forEach((b) => b.classList.toggle('active', b.dataset.scene === sp.id));
    overlay.querySelectorAll('#rs-studios button').forEach((b) => b.classList.toggle('active', b.dataset.studio === sp.hdri));
    overlay.querySelectorAll('#rs-lenses button').forEach((b) => b.classList.toggle('active', Number(b.dataset.lens) === sp.focalLength));
    overlay.querySelector('#rs-exp').value = String(cfg.exposure);
    overlay.querySelector('#rs-exp-val').textContent = cfg.exposure.toFixed(2);
    overlay.querySelector('#rs-rot').value = String(cfg.envRotation);
    overlay.querySelector('#rs-rot-val').textContent = `${cfg.envRotation}°`;
    overlay.querySelector('#rs-refl').value = String(Math.round(cfg.floorReflect * 100));
    overlay.querySelector('#rs-refl-val').textContent = `${Math.round(cfg.floorReflect * 100)}%`;
    overlay.querySelector('#rs-fstop').value = String(cfg.fStop);
    overlay.querySelector('#rs-fstop-val').textContent = `f/${cfg.fStop}`;
    overlay.querySelector('#rs-lamp').checked = cfg.lampLight;

    if (engine.camera) {
      const prevFocal = engine.camera.getFocalLength() || 50;
      engine.camera.setFocalLength(cfg.focalLength);
      engine.camera.fStop = cfg.fStop;
      if (controls && Math.abs(cfg.focalLength - prevFocal) > 0.5) {
        const offset = engine.camera.position.clone().sub(controls.target);
        offset.multiplyScalar(cfg.focalLength / prevFocal);
        engine.camera.position.copy(controls.target).add(offset);
        engine.camera.focusDistance = offset.length();
        controls.update();
      }
      engine.camera.updateProjectionMatrix();
      engine.updateCamera();
    }
    await applyEnvAndStage(true);
    if (engine.ready) await engine.setScene(scene);
  };

  const raycaster = new THREE.Raycaster();
  const pointerDownPos = { x: 0, y: 0 };

  const attachCanvasPointerEvents = (canvas) => {
    canvas.addEventListener('pointerdown', (e) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
    });
    canvas.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (distMoved > 5 || !engine.camera) return;

      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, engine.camera);
      const hits = raycaster.intersectObjects(modelGroup.children, false);
      if (!hits.length) return;

      const hit = hits[0];
      if (cfg.focusPickMode) {
        engine.camera.focusDistance = hit.distance;
        if (cfg.fStop > 5.6) {
          cfg.fStop = 2.8;
          engine.camera.fStop = cfg.fStop;
          overlay.querySelector('#rs-fstop').value = '2.8';
          overlay.querySelector('#rs-fstop-val').textContent = 'f/2.8';
        }
        engine.updateCamera();
        cfg.focusPickMode = false;
        focusPickBtn.classList.remove('active');
        canvas.style.cursor = '';

        const hostRect = host.getBoundingClientRect();
        focusDot.style.left = `${e.clientX - hostRect.left}px`;
        focusDot.style.top = `${e.clientY - hostRect.top}px`;
        focusDot.hidden = false;
        setTimeout(() => { focusDot.hidden = true; }, 800);
        return;
      }

      const partId = hit.object?.userData?.partId;
      if (partId) {
        cfg.selectedPart = partId;
        renderPartsList();
      }
    });
  };

  (async () => {
    renderPartsList();
    try {
      const [backend, hdriTex] = await Promise.all([
        engine.init(host, scene, cfg, updateStatusUI),
        customHdriTex ? Promise.resolve(customHdriTex) : loadStudioHDRI(cfg.hdri),
      ]);
      if (disposed) {
        engine.dispose();
        return;
      }
      currentHdriTex = hdriTex;
      applyStudioEnvironment(scene, stage, currentHdriTex, cfg);

      if (backend === 'webgpu') {
        engineBadge.textContent = 'WebGPU + Intel OIDN';
        engineBadge.classList.add('rs-badge-webgpu');
      } else {
        engineBadge.textContent = 'WebGL2 Path Tracer';
        overlay.querySelector('#rs-oidn-row').hidden = true;
        denoiseNowBtn.hidden = true;
      }

      controls = new OrbitControls(engine.camera, engine.canvas);
      controls.enableDamping = false;
      controls.addEventListener('change', () => {
        if (!engine.ready || engine.exporting) return;
        engine.camera.focusDistance = engine.camera.position.distanceTo(controls.target);
        engine.updateCamera();
      });

      attachCanvasPointerEvents(engine.canvas);
      layoutCanvas();
      if (_session.cameraPose && _session.cameraPose.designName === designName) {
        engine.camera.position.set(..._session.cameraPose.pos);
        controls.target.set(..._session.cameraPose.target);
        engine.camera.focusDistance = _session.cameraPose.focusDistance || engine.camera.position.distanceTo(controls.target);
        engine.camera.lookAt(controls.target);
        engine.camera.updateMatrixWorld();
        controls.update();
      } else {
        frameCamera();
      }
      await engine.setScene(scene);
      if (disposed) return;
      engine.startLoop();
    } catch (err) {
      console.error('[CAD RenderStudio] Error al inicializar:', err);
      samplesLbl.textContent = 'Error al iniciar el motor GPU';
    }
  })();

  overlay.querySelectorAll('details.rs-sec[data-sec]').forEach((det) => {
    det.addEventListener('toggle', () => {
      _session.openSections[det.dataset.sec] = det.open;
    });
  });

  overlay.querySelector('#rs-scene-presets').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-scene]');
    if (!btn) return;
    applyScenePreset(btn.dataset.scene);
  });

  partsHost.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-part]');
    if (!btn) return;
    cfg.selectedPart = btn.dataset.part;
    renderPartsList();
  });

  colorInput.addEventListener('input', (e) => {
    applyMaterialChange(null, e.target.value);
  });

  overlay.querySelector('#rs-mats').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mat]');
    if (!btn) return;
    applyMaterialChange(btn.dataset.mat);
  });

  overlay.querySelector('#rs-layers').addEventListener('change', (e) => {
    cfg.layers = e.target.checked;
    for (const p of partEntries) {
      buildOrUpdateMaterial(p.material, p.materialId, p.color, { layers: cfg.layers });
    }
    engine.updateMaterials();
  });

  hdriPickBtn.addEventListener('click', () => hdriFileInput.click());

  hdriFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    samplesLbl.textContent = 'Cargando HDRI personalizado…';
    try {
      const tex = await loadCustomHDRI(file);
      if (disposed) {
        tex.dispose();
        return;
      }
      if (customHdriTex && customHdriTex !== _session.customHdriTex) customHdriTex.dispose();
      else if (_session.customHdriTex && _session.customHdriTex !== tex) _session.customHdriTex.dispose();
      customHdriTex = tex;
      currentHdriTex = tex;
      _session.customHdriTex = tex;
      _session.customHdriName = file.name;
      cfg.isCustomHdri = true;
      cfg.showHdriBg = true;
      cfg.transparentBg = false;
      cfg.hdriBlur = 0.0;
      overlay.querySelector('#rs-hdri-bg').checked = true;
      overlay.querySelector('#rs-trans').checked = false;
      overlay.querySelector('#rs-hdri-blur-row').hidden = false;
      overlay.querySelector('#rs-hdri-blur').value = '0';
      overlay.querySelector('#rs-hdri-blur-val').textContent = '0%';
      hdriNameLbl.textContent = file.name;
      hdriTag.hidden = false;
      overlay.querySelectorAll('#rs-studios button').forEach((b) => b.classList.remove('active'));
      applyStudioEnvironment(scene, stage, currentHdriTex, cfg);
      engine.setTransparentBg(false);
      if (engine.ready) {
        engine.updateEnvironment();
        engine.updateMaterials();
      }
    } catch (err) {
      console.warn('[CAD RenderStudio] Error al cargar HDRI:', err);
      samplesLbl.textContent = 'Formato no soportado (usá .hdr o .exr)';
    }
  });

  hdriClearBtn.addEventListener('click', () => {
    clearCustomHdri();
    overlay.querySelectorAll('#rs-studios button').forEach((b) => b.classList.toggle('active', b.dataset.studio === cfg.hdri));
    applyEnvAndStage(true);
  });

  overlay.querySelector('#rs-studios').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-studio]');
    if (!btn) return;
    cfg.hdri = btn.dataset.studio;
    const hp = getHdriPreset(cfg.hdri);
    cfg.exposure = hp.exposure;
    cfg.envRotation = hp.envRotation;
    overlay.querySelector('#rs-exp').value = String(cfg.exposure);
    overlay.querySelector('#rs-exp-val').textContent = cfg.exposure.toFixed(2);
    overlay.querySelector('#rs-rot').value = String(cfg.envRotation);
    overlay.querySelector('#rs-rot-val').textContent = `${cfg.envRotation}°`;
    overlay.querySelectorAll('#rs-studios button').forEach((b) => b.classList.toggle('active', b === btn));
    applyEnvAndStage(true);
  });

  overlay.querySelector('#rs-exp').addEventListener('input', (e) => {
    cfg.exposure = parseFloat(e.target.value);
    overlay.querySelector('#rs-exp-val').textContent = cfg.exposure.toFixed(2);
    engine.setExposure(cfg.exposure);
  });

  overlay.querySelector('#rs-rot').addEventListener('input', (e) => {
    cfg.envRotation = parseInt(e.target.value, 10);
    overlay.querySelector('#rs-rot-val').textContent = `${cfg.envRotation}°`;
    applyEnvAndStage(false);
  });

  overlay.querySelector('#rs-refl').addEventListener('input', (e) => {
    const pct = parseInt(e.target.value, 10);
    cfg.floorReflect = pct / 100;
    overlay.querySelector('#rs-refl-val').textContent = `${pct}%`;
    applyEnvAndStage(false);
  });

  overlay.querySelector('#rs-floor').addEventListener('change', async (e) => {
    cfg.showFloor = e.target.checked;
    applyStudioEnvironment(scene, stage, currentHdriTex, cfg);
    if (engine.ready) await engine.setScene(scene);
  });

  overlay.querySelector('#rs-hdri-bg').addEventListener('change', (e) => {
    cfg.showHdriBg = e.target.checked;
    overlay.querySelector('#rs-hdri-blur-row').hidden = !cfg.showHdriBg;
    if (cfg.showHdriBg && cfg.transparentBg) {
      cfg.transparentBg = false;
      overlay.querySelector('#rs-trans').checked = false;
    }
    applyEnvAndStage(false);
  });

  overlay.querySelector('#rs-hdri-blur').addEventListener('input', (e) => {
    const pct = parseInt(e.target.value, 10);
    cfg.hdriBlur = pct / 100;
    overlay.querySelector('#rs-hdri-blur-val').textContent = `${pct}%`;
    applyEnvAndStage(false);
  });

  overlay.querySelector('#rs-trans').addEventListener('change', (e) => {
    cfg.transparentBg = e.target.checked;
    applyStudioEnvironment(scene, stage, currentHdriTex, cfg);
    engine.setTransparentBg(cfg.transparentBg);
    if (engine.ready) {
      engine.updateEnvironment();
      engine.updateMaterials();
    }
  });

  overlay.querySelector('#rs-lamp').addEventListener('change', async (e) => {
    cfg.lampLight = e.target.checked;
    applyStudioEnvironment(scene, stage, currentHdriTex, cfg);
    if (engine.ready) await engine.setScene(scene);
  });

  overlay.querySelector('#rs-lenses').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-lens]');
    if (!btn || !engine.camera) return;
    cfg.focalLength = parseInt(btn.dataset.lens, 10);
    overlay.querySelectorAll('#rs-lenses button').forEach((b) => b.classList.toggle('active', b === btn));
    engine.camera.setFocalLength(cfg.focalLength);
    engine.camera.updateProjectionMatrix();
    engine.updateCamera();
  });

  overlay.querySelector('#rs-fstop').addEventListener('input', (e) => {
    if (!engine.camera) return;
    cfg.fStop = parseFloat(e.target.value);
    overlay.querySelector('#rs-fstop-val').textContent = `f/${cfg.fStop.toFixed(1).replace(/\.0$/, '')}`;
    engine.camera.fStop = cfg.fStop;
    engine.updateCamera();
  });

  focusPickBtn.addEventListener('click', () => {
    cfg.focusPickMode = !cfg.focusPickMode;
    focusPickBtn.classList.toggle('active', cfg.focusPickMode);
    if (engine.canvas) engine.canvas.style.cursor = cfg.focusPickMode ? 'crosshair' : '';
  });

  overlay.querySelector('#rs-aspects').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-aspect]');
    if (!btn) return;
    cfg.aspect = btn.dataset.aspect;
    overlay.querySelectorAll('#rs-aspects button').forEach((b) => b.classList.toggle('active', b === btn));
    layoutCanvas();
  });

  overlay.querySelector('#rs-qual').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-samp]');
    if (!btn) return;
    cfg.targetSamples = parseInt(btn.dataset.samp, 10);
    overlay.querySelectorAll('#rs-qual button').forEach((b) => b.classList.toggle('active', b === btn));
    engine.setTargetSamples(cfg.targetSamples);
  });

  overlay.querySelector('#rs-denoise').addEventListener('change', (e) => {
    cfg.denoise = e.target.checked;
    engine.setDenoiserEnabled(cfg.denoise);
  });

  overlay.querySelector('#rs-bounces').addEventListener('input', (e) => {
    cfg.bounces = parseInt(e.target.value, 10);
    overlay.querySelector('#rs-bounces-val').textContent = String(cfg.bounces);
    engine.setBounces(cfg.bounces);
  });

  overlay.querySelector('#rs-res').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-res]');
    if (!btn) return;
    cfg.exportRes = btn.dataset.res;
    overlay.querySelectorAll('#rs-res button').forEach((b) => b.classList.toggle('active', b === btn));
  });

  denoiseNowBtn.addEventListener('click', () => engine.denoiseNow());
  overlay.querySelector('#rs-reset-cam').addEventListener('click', frameCamera);

  downloadBtn.addEventListener('click', async () => {
    if (!engine.ready || engine.exporting) return;
    const resSpec = EXPORT_RES.find((r) => r.id === cfg.exportRes) || EXPORT_RES[0];
    const safeName = (designName || 'formakit3d_cad').replace(/[^a-z0-9_-]/gi, '_');

    let blob = null;
    if (resSpec.longEdge === 0) {
      blob = await engine.captureCurrentPNG();
    } else {
      downloadBtn.disabled = true;
      const prevLabel = downloadBtn.textContent;
      downloadBtn.textContent = `Renderizando ${resSpec.label}…`;
      const asp = engine.camera.aspect || 1;
      let w = asp >= 1 ? resSpec.longEdge : Math.round(resSpec.longEdge * asp);
      let h = asp >= 1 ? Math.round(resSpec.longEdge / asp) : resSpec.longEdge;
      const maxPixels = resSpec.id === '4k' ? 3840 * 2160 : (resSpec.id === '2k' ? 2048 * 2048 : 1920 * 1920);
      if (w * h > maxPixels) {
        const s = Math.sqrt(maxPixels / (w * h));
        w = Math.round((w * s) / 2) * 2;
        h = Math.round((h * s) / 2) * 2;
      }
      const exportSamples = resSpec.id === '4k'
        ? Math.min(cfg.targetSamples, 48)
        : Math.max(48, cfg.targetSamples);
      blob = await engine.renderHighResPNG({
        width: w,
        height: h,
        samples: exportSamples,
        onProgress: (ev) => {
          if (ev.stage === 'denoising') {
            const dpct = Math.round((ev.progress || 0) * 100);
            samplesLbl.textContent = `OIDN ${resSpec.label} (${dpct}%)…`;
            progBar.style.width = `${Math.max(85, 85 + dpct * 0.15)}%`;
          } else {
            const pct = Math.min(100, Math.round((ev.progress || 0) * 100));
            samplesLbl.textContent = `Exportando ${resSpec.label} · ${pct}%`;
            progBar.style.width = `${pct}%`;
          }
        },
      });
      downloadBtn.disabled = false;
      downloadBtn.textContent = prevLabel;
    }

    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = `${safeName}_render_${resSpec.id}.png`;
      a.href = url;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  });

  const ro = new ResizeObserver(() => {
    if (!disposed && !engine.exporting) layoutCanvas();
  });
  ro.observe(host);

  const saveSession = () => {
    _session.cfg = { ...cfg };
    for (const p of partEntries) {
      _session.partOverrides.set(p.id, { materialId: p.materialId, color: p.color });
    }
    if (engine.camera && controls) {
      _session.cameraPose = {
        designName,
        pos: [engine.camera.position.x, engine.camera.position.y, engine.camera.position.z],
        target: [controls.target.x, controls.target.y, controls.target.z],
        focusDistance: engine.camera.focusDistance,
      };
    }
  };

  const close = () => {
    if (disposed) return;
    saveSession();
    disposed = true;
    ro.disconnect();
    window.removeEventListener('keydown', onKey);
    controls?.dispose();
    engine.dispose();
    for (const p of partEntries) {
      p.mesh.geometry?.dispose();
      p.material?.dispose();
    }
    stage.floor.geometry?.dispose();
    stage.floorMat?.dispose();
    stage.lampBulb.geometry?.dispose();
    stage.bulbMat?.dispose();
    overlay.remove();
  };

  const onKey = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey);
  overlay.querySelector('#rs-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  return true;
}
