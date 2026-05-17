/**
 * ArApp.js
 * --------
 * Top-level AR application class.
 *
 * Responsibilities:
 *   - Build Three.js scene, camera, renderer.
 *   - Initialize AR.js (ArToolkitSource + ArToolkitContext).
 *   - Create one marker root per marker definition and attach the
 *     Parabolic Humming Top model to it (or only the first, depending on
 *     the renderOnAllMarkers flag).
 *   - Emit status updates via callbacks.
 *   - Run the animation loop (requestAnimationFrame).
 *   - Clean shutdown.
 *
 * AR.js works through a global window.THREEx namespace exposed by the
 * ar-threex.js script tag in index.html. It depends on a global window.THREE
 * which is also loaded via <script>. We do not import either as ES modules
 * here because the AR.js build is not packaged as one.
 *
 * --- Marker setup notes ---
 * AR.js's `ArMarkerControls` writes a 4x4 matrix into the Object3D it controls
 * each frame, AND sets that object's `matrixAutoUpdate = false`. The object
 * MUST be in the scene graph for the model attached to it to render.
 * The `smooth: true` constructor option enables AR.js's internal pose
 * smoothing - simpler and more reliable than wiring up ArSmoothedControls
 * manually with a second root. We use it here.
 */

import { SceneFactory } from '../scene/SceneFactory.js';
import { LightingFactory } from '../scene/LightingFactory.js';
import { CameraFactory } from '../scene/CameraFactory.js';
import { ParabolicHummingTop } from '../models/ParabolicHummingTop.js';
import { MarkerLoader } from './MarkerLoader.js';
import { ResizeManager } from './ResizeManager.js';

/**
 * Default configuration. Can be overridden by passing a config object
 * to the ArApp constructor.
 */
const DEFAULT_CONFIG = {
    container: '#ar-container',

    // AR.js source (camera) configuration
    sourceType: 'webcam',
    sourceWidth: 1280,
    sourceHeight: 960,
    displayWidth: 1280,
    displayHeight: 960,

    // AR.js context configuration
    cameraParametersUrl: './assets/camera/camera_para.dat',
    detectionMode: 'mono',          // 'mono' for .patt; 'color' for color markers
    matrixCodeType: '3x3',
    canvasWidth: 640,
    canvasHeight: 480,
    maxDetectionRate: 60,
    patternRatio: 0.5,             // matches AR.js default for .patt files

    // Marker behaviour
    markersManifestUrl: './assets/markers/markers.json',
    renderOnAllMarkers: true,
    smoothMarkers: true,
    smoothCount: 5,
    smoothTolerance: 0.01,
    smoothThreshold: 2,

    // Renderer behaviour
    maxPixelRatio: 2,

    // Model options forwarded to ParabolicHummingTop
    model: {
        scale: 0.6,
        height: 1.2,
        bodyRadius: 0.45,
        radialSegments: 64,
        heightSegments: 128,
        showWireframe: true,
        showAxis: true,
        showBaseRing: true,
        autoRotate: true,
        rotationSpeed: 0.7,
        yOffset: 0.0,
    },

    // Status callbacks (all optional). The UI hooks these.
    onStatus: null, // ({camera, ar, marker}) => void
    onError: null, // (Error) => void
    onMarkerFound: null, // ({id, name}) => void
    onMarkerLost: null, // ({id, name}) => void
};

export class ArApp {
    /**
     * @param {object} [config]
     */
    constructor(config = {}) {
        this.config = this._mergeConfig(DEFAULT_CONFIG, config);

        // Resolve THREE/THREEx from the global scope.
        if (typeof window === 'undefined' || !window.THREE) {
            throw new Error('THREE is not available on window. Did the Three.js script load?');
        }
        if (!window.THREEx) {
            throw new Error('THREEx (AR.js) is not available on window. Did the AR.js script load?');
        }

        this.THREE = window.THREE;
        this.THREEx = window.THREEx;

        this._raf = 0;
        this._running = false;
        this._lastFrameTime = 0;
        this._statusEmitted = null; // last status emitted, used to suppress duplicates

        /** @type {Array<{def, root, controls, modelInstance, isVisible}>} */
        this._markers = [];

        this._container = null;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.arToolkitSource = null;
        this.arToolkitContext = null;
        this.resizeManager = null;
    }

    /**
     * Initialize and start the AR session.
     * @returns {Promise<void>}
     */
    async start() {
        try {
            this._emitStatus({ camera: 'Initializing camera…', ar: 'Loading…', marker: 'Waiting…' });

            this._resolveContainer();
            this._buildSceneStack();
            await this._loadMarkers();
            await this._initArToolkit();

            this.resizeManager = new ResizeManager({
                renderer: this.renderer,
                camera: this.camera,
                arToolkitSource: this.arToolkitSource,
                arToolkitContext: this.arToolkitContext,
                maxPixelRatio: this.config.maxPixelRatio,
            });
            this.resizeManager.install();

            this._emitStatus({ camera: 'Camera ready', ar: 'AR ready', marker: 'Searching for marker…' });

            this._running = true;
            this._lastFrameTime = performance.now();
            this._tick = this._tick.bind(this);
            this._raf = requestAnimationFrame(this._tick);
        } catch (err) {
            this._emitError(err);
            throw err;
        }
    }

    /**
     * Stop the AR session and free resources.
     */
    stop() {
        this._running = false;
        if (this._raf) cancelAnimationFrame(this._raf);
        if (this.resizeManager) this.resizeManager.uninstall();

        // Dispose all model instances.
        this._markers.forEach((m) => {
            if (m.modelInstance) m.modelInstance.dispose();
        });
        this._markers.length = 0;

        // Stop the camera tracks if AR.js exposes them.
        const videoEl = this.arToolkitSource && this.arToolkitSource.domElement;
        if (videoEl && videoEl.srcObject && typeof videoEl.srcObject.getTracks === 'function') {
            videoEl.srcObject.getTracks().forEach((t) => t.stop());
        }

        if (this.renderer) this.renderer.dispose();
    }

    // ---------------------------------------------------------------------
    // Internal: container + scene
    // ---------------------------------------------------------------------

    _resolveContainer() {
        const c = typeof this.config.container === 'string'
            ? document.querySelector(this.config.container)
            : this.config.container;

        if (!c) throw new Error(`AR container not found: ${this.config.container}`);
        this._container = c;
    }

    _buildSceneStack() {
        const sceneFactory = new SceneFactory(this.THREE);
        const cameraFactory = new CameraFactory(this.THREE);
        const lightingFactory = new LightingFactory(this.THREE);

        this.scene = sceneFactory.createScene();
        this.camera = cameraFactory.create();
        this.renderer = sceneFactory.createRenderer(this._container, this.config.maxPixelRatio);

        // The camera must be added to the scene so its world matrix updates
        // get applied (AR.js writes directly into camera.matrix).
        this.scene.add(this.camera);
        lightingFactory.addTo(this.scene);
    }

    // ---------------------------------------------------------------------
    // Internal: marker loading
    // ---------------------------------------------------------------------

    async _loadMarkers() {
        const loader = new MarkerLoader({ manifestUrl: this.config.markersManifestUrl });
        this._markerDefinitions = await loader.load();

        if (loader.usedFallback) {
            this._emitStatus({
                camera: 'Initializing camera…',
                ar: 'Loading…',
                marker: 'Manifest missing — using fallback marker',
            });
        }
    }

    // ---------------------------------------------------------------------
    // Internal: AR.js initialization
    // ---------------------------------------------------------------------

    async _initArToolkit() {
        const THREEx = this.THREEx;
        const cfg = this.config;

        // -- Source (camera feed) --------------------------------------------------
        this.arToolkitSource = new THREEx.ArToolkitSource({
            sourceType: cfg.sourceType,
            sourceWidth: cfg.sourceWidth,
            sourceHeight: cfg.sourceHeight,
            displayWidth: cfg.displayWidth,
            displayHeight: cfg.displayHeight,
        });

        await new Promise((resolve, reject) => {
            this.arToolkitSource.init(
                () => {
                    // Some browsers complete `init` before the video reports its
                    // real dimensions. Wait one frame for the size to settle so
                    // the first resize uses correct values.
                    requestAnimationFrame(() => {
                        setTimeout(() => resolve(), 50);
                    });
                },
                (err) => {
                    const friendly = this._friendlyCameraError(err);
                    reject(friendly);
                }
            );
        });

        // -- Context (marker detector) --------------------------------------------
        this.arToolkitContext = new THREEx.ArToolkitContext({
            cameraParametersUrl: cfg.cameraParametersUrl,
            detectionMode: cfg.detectionMode,
            matrixCodeType: cfg.matrixCodeType,
            canvasWidth: cfg.canvasWidth,
            canvasHeight: cfg.canvasHeight,
            maxDetectionRate: cfg.maxDetectionRate,
            patternRatio: cfg.patternRatio,
        });

        await new Promise((resolve, reject) => {
            this.arToolkitContext.init(
                () => {
                    // Copy the AR projection matrix into the THREE camera. AR.js
                    // will keep doing this every frame inside .update(), but we
                    // do it once here to start clean.
                    this.camera.projectionMatrix.copy(
                        this.arToolkitContext.getProjectionMatrix()
                    );
                    resolve();
                },
                (err) => reject(err || new Error('AR context init failed'))
            );
        });

        // -- Build a marker root + model per marker definition ---------------------
        //
        // We use AR.js's built-in smoothing (smooth: true on ArMarkerControls)
        // rather than a separate ArSmoothedControls. With this approach there
        // is exactly ONE root per marker and the model attaches directly to it.
        // This matches the canonical AR.js example pattern and avoids any
        // matrix-propagation bugs that can occur with dual-root setups.
        const defs = this._markerDefinitions;
        const renderOnAll = cfg.renderOnAllMarkers;

        for (let i = 0; i < defs.length; i++) {
            const def = defs[i];

            const markerRoot = new this.THREE.Group();
            markerRoot.name = `MarkerRoot:${def.id}`;
            // ArMarkerControls will set markerRoot.matrixAutoUpdate = false
            // and write directly into markerRoot.matrix every frame.
            this.scene.add(markerRoot);

            const controls = new THREEx.ArMarkerControls(
                this.arToolkitContext,
                markerRoot,
                {
                    type: 'pattern',
                    patternUrl: def.patternUrl,
                    changeMatrixMode: 'modelViewMatrix',
                    smooth: cfg.smoothMarkers,
                    smoothCount: cfg.smoothCount,
                    smoothTolerance: cfg.smoothTolerance,
                    smoothThreshold: cfg.smoothThreshold,
                }
            );

            // Render the model only on the markers we're configured for.
            let modelInstance = null;
            if (renderOnAll || i === 0) {
                modelInstance = new ParabolicHummingTop(this.THREE, this.config.model);
                markerRoot.add(modelInstance.getObject3D());
                console.log(
                    `[ArApp] Attached Parabolic Humming Top model to marker "${def.name}". ` +
                    `Children of markerRoot: ${markerRoot.children.length}`
                );
            }

            this._markers.push({
                def,
                root: markerRoot,
                controls,
                modelInstance,
                isVisible: false,
            });
        }
    }

    // ---------------------------------------------------------------------
    // Animation loop
    // ---------------------------------------------------------------------

    _tick(now) {
        if (!this._running) return;

        const dt = Math.min(0.1, (now - this._lastFrameTime) / 1000);
        this._lastFrameTime = now;

        // 1. Run AR detection (only when the source is ready).
        if (this.arToolkitSource && this.arToolkitSource.ready) {
            this.arToolkitContext.update(this.arToolkitSource.domElement);
            // The scene itself stays visible; per-marker visibility is handled
            // automatically by AR.js (it sets markerRoot.visible based on
            // detection state).
            this.scene.visible = true;
        }

        // 2. Update visibility status and animate models.
        this._updateMarkerStatuses();
        this._markers.forEach((m) => {
            // Animate the model only when its marker is currently visible -
            // saves a tiny bit of work and avoids accumulating rotation when
            // the user can't see the result.
            if (m.modelInstance && m.root.visible) {
                m.modelInstance.update(dt);
            }
        });

        // 3. Render.
        this.renderer.render(this.scene, this.camera);

        this._raf = requestAnimationFrame(this._tick);
    }

    _updateMarkerStatuses() {
        let detectedDef = null;
        let visibilityChanged = false;

        this._markers.forEach((m) => {
            // ArMarkerControls toggles markerRoot.visible based on detection.
            const visible = m.root.visible;

            if (visible && !m.isVisible) {
                m.isVisible = true;
                visibilityChanged = true;
                if (typeof this.config.onMarkerFound === 'function') {
                    this.config.onMarkerFound({ id: m.def.id, name: m.def.name });
                }
            } else if (!visible && m.isVisible) {
                m.isVisible = false;
                visibilityChanged = true;
                if (typeof this.config.onMarkerLost === 'function') {
                    this.config.onMarkerLost({ id: m.def.id, name: m.def.name });
                }
            }

            if (visible && !detectedDef) detectedDef = m.def;
        });

        if (visibilityChanged) {
            const markerStatus = detectedDef
                ? `Detected: ${detectedDef.name}`
                : 'Searching for marker…';

            this._emitStatus({
                camera: 'Camera ready',
                ar: 'AR running',
                marker: markerStatus,
            });
        }
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    _emitStatus(status) {
        // Suppress identical consecutive updates to keep the DOM quiet.
        const key = `${status.camera || ''}|${status.ar || ''}|${status.marker || ''}`;
        if (key === this._statusEmitted) return;
        this._statusEmitted = key;

        if (typeof this.config.onStatus === 'function') {
            try { this.config.onStatus(status); } catch (_) { /* ignore */ }
        }
    }

    _emitError(err) {
        if (typeof this.config.onError === 'function') {
            try { this.config.onError(err); } catch (_) { /* ignore */ }
        }
    }

    _friendlyCameraError(rawErr) {
        const name = rawErr && (rawErr.name || rawErr.code) || '';
        const msg = rawErr && (rawErr.message || rawErr.toString()) || 'Unknown camera error';

        if (name === 'NotAllowedError' || /denied|permission/i.test(msg)) {
            return new Error(
                'Camera permission denied. Please allow camera access in your browser settings and reload.'
            );
        }
        if (name === 'NotFoundError') {
            return new Error('No camera was found on this device.');
        }
        if (name === 'NotReadableError') {
            return new Error('The camera is currently in use by another application.');
        }
        if (/secure context|https/i.test(msg) || (location.protocol === 'http:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1')) {
            return new Error(
                'Camera access requires HTTPS on mobile. Please open this page over a secure connection (e.g. via ngrok).'
            );
        }
        return new Error(`Camera initialization failed: ${msg}`);
    }

    /**
     * Deep-merge two config objects (one level into `model`).
     */
    _mergeConfig(base, override) {
        const result = { ...base, ...override };
        if (override && override.model) {
            result.model = { ...base.model, ...override.model };
        }
        return result;
    }
}