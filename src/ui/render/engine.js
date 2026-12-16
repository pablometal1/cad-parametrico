// Motor de Render Dual para FormaKit3D Render Studio:
// - Ruta principal (WebGPU): WebGPURenderer + WebGPUPathTracer + Intel OIDN (Beauty + Albedo + Normal).
// - Ruta de respaldo (WebGL2): WebGLRenderer + WebGLPathTracer (MIS + filterGlossyFactor).
import * as THREE from 'three';

const OIDN_AUX_WEIGHTS_URL = '/render-assets/oidn/rt_hdr_alb_nrm_small.tza';

export async function detectWebGPU() {
  if (typeof navigator === 'undefined' || !navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

export class RenderEngine {
  constructor() {
    this.backend = 'none'; // 'webgpu' | 'webgl2'
    this.renderer = null;
    this.pathTracer = null;
    this.denoiser = null;
    this.camera = null;
    this.scene = null;
    this.disposed = false;
    this.rafId = 0;
    this.ready = false;
    this.exporting = false;
    this._samples = 0;
    this._targetSamples = 64;
    this._denoiseEnabled = true;
    this._oidnAvailable = true;
    this._captureQueue = null;
    this._onStatus = null;
    this._constants = null;
    this._width = 800;
    this._height = 600;
    this._lastSampleReport = 0;
  }

  get canvas() {
    return this.renderer?.domElement || null;
  }

  async init(host, scene, cfg, onStatus) {
    this.scene = scene;
    this._onStatus = onStatus || (() => {});
    this._targetSamples = cfg.targetSamples;
    this._denoiseEnabled = cfg.denoise;

    const useWebGPU = await detectWebGPU();
    if (useWebGPU) {
      try {
        await this._initWebGPU(host, cfg);
        return this.backend;
      } catch (err) {
        console.warn('[RenderEngine] Falló inicialización WebGPU, cambiando a WebGL2:', err);
        this._cleanupPartial();
      }
    }

    await this._initWebGL2(host, cfg);
    return this.backend;
  }

  _cleanupPartial() {
    try { this.denoiser?.dispose?.(); } catch { /* ignore */ }
    try { this.pathTracer?.dispose?.(); } catch { /* ignore */ }
    try {
      if (this.renderer?.domElement?.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
      this.renderer?.dispose?.();
    } catch { /* ignore */ }
    this.denoiser = null;
    this.pathTracer = null;
    this.renderer = null;
  }

  async _initWebGPU(host, cfg) {
    const [
      { WebGPURenderer },
      ptWebGPU,
      { PhysicalCamera },
      { initUNetFromURL },
    ] = await Promise.all([
      import('three/webgpu'),
      import('three-gpu-pathtracer/webgpu'),
      import('three-gpu-pathtracer'),
      import('oidn-webgpu'),
    ]);

    const {
      WebGPUPathTracer,
      OIDNDenoiser,
      TRANSMISSIVE_BACKGROUND_TRANSPARENT,
      TRANSMISSIVE_BACKGROUND_OVERLAY,
    } = ptWebGPU;

    this._constants = {
      TRANSMISSIVE_BACKGROUND_TRANSPARENT,
      TRANSMISSIVE_BACKGROUND_OVERLAY,
    };

    const adapter = navigator.gpu ? await navigator.gpu.requestAdapter().catch(() => null) : null;
    const requiredLimits = {};
    if (adapter?.limits?.maxStorageBufferBindingSize) {
      requiredLimits.maxStorageBufferBindingSize = Math.min(
        adapter.limits.maxStorageBufferBindingSize,
        512 * 1024 * 1024,
      );
    }
    if (adapter?.limits?.maxBufferSize) {
      requiredLimits.maxBufferSize = Math.min(
        adapter.limits.maxBufferSize,
        512 * 1024 * 1024,
      );
    }

    const renderer = new WebGPURenderer({ antialias: true, alpha: true, requiredLimits });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    await renderer.init();

    // Si WebGPURenderer cayó internamente a WebGLBackend, preferir nuestro WebGLPathTracer dedicado
    if (!renderer.backend?.isWebGPUBackend) {
      renderer.dispose();
      throw new Error('WebGPURenderer fell back to WebGL backend');
    }

    host.appendChild(renderer.domElement);

    const camera = new PhysicalCamera(35, 1, 0.002, 40);
    camera.setFocalLength(cfg.focalLength || 50);
    camera.fStop = cfg.fStop || 11;
    camera.focusDistance = 0.4;

    const pathTracer = new WebGPUPathTracer(renderer);
    pathTracer.maxBounces = cfg.bounces || 8;
    pathTracer.maxSamples = cfg.targetSamples || 64;
    pathTracer.filterGlossyFactor = 0.5;
    pathTracer.clampIndirect = 10;
    pathTracer.multipleImportanceSampling = true;
    pathTracer.dynamicLowRes = true;
    pathTracer.minSamples = 1;
    pathTracer.renderDelay = 60;
    pathTracer.fadeDuration = 180;
    pathTracer.transmissiveBackground = cfg.transparentBg
      ? TRANSMISSIVE_BACKGROUND_TRANSPARENT
      : TRANSMISSIVE_BACKGROUND_OVERLAY;

    const denoiser = new OIDNDenoiser({
      initUNetFromURL,
      auxWeightsUrl: OIDN_AUX_WEIGHTS_URL,
      useAuxiliaryBuffers: true,
      maxTileSize: 512,
    });

    denoiser.addEventListener('error', (e) => {
      console.warn('[RenderEngine] Error en Intel OIDN:', e?.error || e);
      this._oidnAvailable = false;
      this._onStatus({
        stage: 'oidn-error',
        samples: this._samples,
        target: this._targetSamples,
        progress: 1,
      });
    });

    if (cfg.denoise) {
      pathTracer.setDenoiser(denoiser);
    }

    pathTracer.addEventListener('progress', (ev) => {
      if (this.disposed) return;
      const avg = ev.samples?.avg ?? this._samples;
      if (ev.stage === 'rendering') {
        this._samples = Math.floor(avg);
      }
      this._onStatus({
        stage: ev.stage,
        progress: ev.progress,
        samples: this._samples,
        target: this._targetSamples,
        complete: false,
      });
    });

    pathTracer.addEventListener('complete', () => {
      if (this.disposed) return;
      this._samples = this._targetSamples;
      this._onStatus({
        stage: 'complete',
        progress: 1,
        samples: this._samples,
        target: this._targetSamples,
        complete: true,
      });
    });

    this.backend = 'webgpu';
    this.renderer = renderer;
    this.pathTracer = pathTracer;
    this.denoiser = denoiser;
    this.camera = camera;
  }

  async _initWebGL2(host, cfg) {
    const { WebGLPathTracer, PhysicalCamera } = await import('three-gpu-pathtracer-webgl');

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const camera = new PhysicalCamera(35, 1, 0.002, 40);
    camera.setFocalLength(cfg.focalLength || 50);
    camera.fStop = cfg.fStop || 11;
    camera.focusDistance = 0.4;

    const pathTracer = new WebGLPathTracer(renderer);
    pathTracer.bounces = cfg.bounces || 6;
    pathTracer.transmissiveBounces = 10;
    pathTracer.filterGlossyFactor = 0.5;
    pathTracer.multipleImportanceSampling = true;
    pathTracer.renderToCanvas = true;
    pathTracer.tiles.set(3, 3);
    pathTracer.renderScale = 1.0;

    this.backend = 'webgl2';
    this.renderer = renderer;
    this.pathTracer = pathTracer;
    this.denoiser = null;
    this.camera = camera;
  }

  async setScene(scene) {
    this.scene = scene;
    this.ready = false;
    this._samples = 0;
    if (this.backend === 'webgpu') {
      await this.pathTracer.setScene(scene, this.camera);
    } else {
      this.pathTracer.setScene(scene, this.camera);
    }
    this.ready = true;
  }

  resize(width, height, pixelRatio = null) {
    const w = Math.max(64, Math.floor(width));
    const h = Math.max(64, Math.floor(height));
    if (this.ready && w === this._width && h === this._height && pixelRatio === null) {
      return;
    }
    this._width = w;
    this._height = h;
    if (!this.renderer || !this.camera) return;
    if (pixelRatio !== null) {
      this.renderer.setPixelRatio(pixelRatio);
    }
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.ready) {
      this.pathTracer.updateCamera();
      this._samples = 0;
    }
  }

  updateCamera() {
    if (!this.ready) return;
    this.pathTracer.updateCamera();
    this._samples = 0;
  }

  updateMaterials() {
    if (!this.ready) return;
    this.pathTracer.updateMaterials();
    this._samples = 0;
  }

  updateEnvironment() {
    if (!this.ready) return;
    this.pathTracer.updateEnvironment();
    this._samples = 0;
  }

  updateLights() {
    if (!this.ready) return;
    this.pathTracer.updateLights();
    this._samples = 0;
  }

  reset() {
    if (!this.ready) return;
    this.pathTracer.reset();
    this._samples = 0;
  }

  setExposure(value) {
    if (this.renderer) {
      this.renderer.toneMappingExposure = value;
      // En WebGPU el tonemapping ocurre al presentar, refrescar una muestra asegura visual inmediato
      if (this.backend === 'webgpu' && this.ready && this.pathTracer.complete) {
        this.pathTracer.renderSample();
      }
    }
  }

  setBounces(n) {
    if (!this.pathTracer) return;
    if (this.backend === 'webgpu') {
      this.pathTracer.maxBounces = n;
    } else {
      this.pathTracer.bounces = n;
    }
    this.reset();
  }

  setTargetSamples(n) {
    this._targetSamples = n;
    if (this.backend === 'webgpu' && this.pathTracer) {
      this.pathTracer.maxSamples = n;
    }
  }

  setDenoiserEnabled(enabled) {
    this._denoiseEnabled = Boolean(enabled);
    if (this.backend === 'webgpu' && this.pathTracer && this.denoiser) {
      this.pathTracer.setDenoiser(enabled ? this.denoiser : null);
      this._samples = 0;
    }
  }

  setTransparentBg(enabled) {
    if (this.backend === 'webgpu' && this.pathTracer && this._constants) {
      this.pathTracer.transmissiveBackground = enabled
        ? this._constants.TRANSMISSIVE_BACKGROUND_TRANSPARENT
        : this._constants.TRANSMISSIVE_BACKGROUND_OVERLAY;
    }
  }

  /**
   * En WebGPU, fuerza el fin de acumulación y ejecuta Intel OIDN sobre las muestras actuales.
   */
  denoiseNow() {
    if (this.backend !== 'webgpu' || !this.pathTracer || !this.ready) return false;
    if (!this._denoiseEnabled && this.denoiser) {
      this._denoiseEnabled = true;
      this.pathTracer.setDenoiser(this.denoiser);
    }
    const target = Math.max(4, Math.ceil(this._samples || 4));
    this._targetSamples = target;
    this.pathTracer.maxSamples = target;
    return true;
  }

  startLoop() {
    const tick = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      if (!this.ready || this.exporting) return;

      if (this.backend === 'webgpu') {
        this.pathTracer.renderSample();
        if (this._captureQueue) {
          const fn = this._captureQueue;
          this._captureQueue = null;
          fn();
        }
      } else {
        // Ruta WebGL2: presupuesto adaptativo de ~16 ms por frame sin bloquear UI
        if (this.pathTracer.samples < this._targetSamples) {
          const t0 = performance.now();
          let sub = 0;
          do {
            this.pathTracer.renderSample();
            sub++;
          } while (
            this.pathTracer.samples < this._targetSamples &&
            sub < 4 &&
            performance.now() - t0 < 16
          );
          const s = Math.floor(this.pathTracer.samples);
          const now = performance.now();
          if (s !== this._samples || now - this._lastSampleReport > 150) {
            this._samples = s;
            this._lastSampleReport = now;
            const done = this.pathTracer.samples >= this._targetSamples;
            this._onStatus({
              stage: done ? 'complete' : 'rendering',
              progress: Math.min(1, s / Math.max(1, this._targetSamples)),
              samples: s,
              target: this._targetSamples,
              complete: done,
            });
          }
        }
        if (this._captureQueue) {
          const fn = this._captureQueue;
          this._captureQueue = null;
          fn();
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _canvasToBlob() {
    return new Promise((resolve) => {
      const canvas = this.renderer?.domElement;
      if (!canvas) return resolve(null);
      if (canvas.toBlob) {
        canvas.toBlob((blob) => resolve(blob || null), 'image/png');
      } else {
        try {
          const url = canvas.toDataURL('image/png');
          fetch(url).then((r) => r.blob()).then(resolve).catch(() => resolve(null));
        } catch {
          resolve(null);
        }
      }
    });
  }

  /** Captura el frame actual del viewport como Blob PNG (sin límite de tamaño de dataURL). */
  captureCurrentPNG() {
    return new Promise((resolve) => {
      if (this.disposed || !this.renderer) return resolve(null);
      if (this.backend === 'webgl2') {
        return this._canvasToBlob().then(resolve);
      }
      this._captureQueue = () => this._canvasToBlob().then(resolve);
    });
  }

  /**
   * Renderiza una imagen en resolución exacta (HD / 2K / 4K) con OIDN completo y devuelve un Blob PNG.
   */
  async renderHighResPNG({ width, height, samples, onProgress }) {
    if (this.disposed || !this.ready || this.exporting) return null;
    this.exporting = true;

    const prevW = this._width;
    const prevH = this._height;
    const prevPR = this.renderer.getPixelRatio();
    const prevTarget = this._targetSamples;
    const prevStyleW = this.renderer.domElement.style.width;
    const prevStyleH = this.renderer.domElement.style.height;
    const prevDynamicLowRes = this.pathTracer.dynamicLowRes;
    const prevRenderDelay = this.pathTracer.renderDelay;
    const prevFadeDuration = this.pathTracer.fadeDuration;
    const prevAdaptive = this.pathTracer.adaptiveFrameBudget;
    const prevBudget = this.pathTracer.frameBudget;
    let temporarilyDetachedDenoiser = false;

    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width, height, false);
      // Mantener el tamaño visual del canvas en pantalla sin romper el layout del modal
      this.renderer.domElement.style.width = prevStyleW;
      this.renderer.domElement.style.height = prevStyleH;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();

      this._targetSamples = samples;
      if (this.backend === 'webgpu') {
        const maxBinding = this.renderer?.backend?.device?.limits?.maxStorageBufferBindingSize || (128 * 1024 * 1024);
        const neededBytes = width * height * 16;
        if (this._denoiseEnabled && this.denoiser && neededBytes > maxBinding * 0.92) {
          // Si la GPU no soporta un buffer de salida OIDN tan grande, exportar sin OIDN en vez de colgarse
          this.pathTracer.setDenoiser(null);
          temporarilyDetachedDenoiser = true;
        }
        this.pathTracer.dynamicLowRes = false;
        this.pathTracer.renderDelay = 0;
        this.pathTracer.fadeDuration = 0;
        this.pathTracer.adaptiveFrameBudget = false;
        this.pathTracer.frameBudget = 1000000;
        this.pathTracer.maxSamples = samples;
        this.pathTracer.updateCamera();
        this.pathTracer.reset();

        const blob = await new Promise((resolve) => {
          let denoiserFailed = false;
          let samplesFinished = false;
          let finishedAt = 0;

          const onProg = (ev) => {
            if (ev.stage === 'rendering' && (ev.samples?.finished ?? 0) >= 1) {
              samplesFinished = true;
              if (!finishedAt) finishedAt = performance.now();
            }
            if (onProgress) onProgress(ev);
          };
          const onDenErr = () => { denoiserFailed = true; };
          this.pathTracer.addEventListener('progress', onProg);
          this.denoiser?.addEventListener('error', onDenErr);

          const cleanup = () => {
            this.pathTracer.removeEventListener('progress', onProg);
            this.denoiser?.removeEventListener('error', onDenErr);
          };

          const step = () => {
            if (this.disposed) {
              cleanup();
              return resolve(null);
            }
            this.pathTracer.renderSample();
            const denStalled = samplesFinished && finishedAt && (performance.now() - finishedAt > 25000);
            const isDone = this.pathTracer.complete || (samplesFinished && (denoiserFailed || denStalled));
            if (isDone) {
              cleanup();
              // Un último renderSample para asegurar que el buffer con OIDN esté presentado en el canvas
              this.pathTracer.renderSample();
              this._canvasToBlob().then(resolve);
              return;
            }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
        return blob;
      } else {
        this.pathTracer.updateCamera();
        this.pathTracer.reset();
        const blob = await new Promise((resolve) => {
          const step = () => {
            if (this.disposed) return resolve(null);
            const t0 = performance.now();
            while (this.pathTracer.samples < samples && performance.now() - t0 < 24) {
              this.pathTracer.renderSample();
            }
            if (onProgress) {
              onProgress({
                stage: 'rendering',
                progress: Math.min(1, this.pathTracer.samples / samples),
                samples: { avg: this.pathTracer.samples },
              });
            }
            if (this.pathTracer.samples >= samples) {
              this._canvasToBlob().then(resolve);
              return;
            }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
        return blob;
      }
    } finally {
      this._targetSamples = prevTarget;
      if (!this.disposed) {
        if (this.backend === 'webgpu') {
          if (temporarilyDetachedDenoiser && this._denoiseEnabled && this.denoiser) {
            this.pathTracer.setDenoiser(this.denoiser);
          }
          this.pathTracer.dynamicLowRes = prevDynamicLowRes;
          this.pathTracer.renderDelay = prevRenderDelay;
          this.pathTracer.fadeDuration = prevFadeDuration;
          this.pathTracer.adaptiveFrameBudget = prevAdaptive;
          this.pathTracer.frameBudget = prevBudget;
          this.pathTracer.maxSamples = prevTarget;
        }
        this.renderer.setPixelRatio(prevPR);
        this.renderer.setSize(prevW, prevH, false);
        this.renderer.domElement.style.width = prevStyleW;
        this.renderer.domElement.style.height = prevStyleH;
        this.camera.aspect = prevW / prevH;
        this.camera.updateProjectionMatrix();
        this.pathTracer.updateCamera();
        this._samples = 0;
      }
      this.exporting = false;
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const denoiser = this.denoiser;
    const pathTracer = this.pathTracer;
    const renderer = this.renderer;
    this.denoiser = null;
    this.pathTracer = null;
    this.renderer = null;

    if (pathTracer && 'pause' in pathTracer) {
      try { pathTracer.pause = true; } catch { /* ignore */ }
    }
    try { denoiser?.dispose?.(); } catch { /* ignore */ }
    if (this.backend === 'webgpu') {
      // Dejar que cualquier readback mapAsync en curso de la GPU termine antes de destruir el dispositivo
      setTimeout(() => {
        try { pathTracer?.dispose?.(); } catch { /* ignore */ }
        try { renderer?.dispose?.(); } catch { /* ignore */ }
      }, 120);
    } else {
      try { pathTracer?.dispose?.(); } catch { /* ignore */ }
      // NO llamar WEBGL_lose_context.loseContext(): en Chromium bloquea nuevos contextos WebGL en el origen.
      try { renderer?.dispose?.(); } catch { /* ignore */ }
    }
  }
}
