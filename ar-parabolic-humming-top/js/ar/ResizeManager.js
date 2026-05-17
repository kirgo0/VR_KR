/**
 * ResizeManager.js
 * ----------------
 * Centralised handling of viewport resize, orientation changes, and AR.js
 * source/canvas synchronisation.
 *
 * Why this is its own module:
 *   - Mobile browsers fire resize events at unexpected times (browser
 *     toolbar collapse, virtual keyboard, orientation change).
 *   - AR.js maintains THREE separate sizes that all need to stay in sync:
 *       1. The AR source <video> element size.
 *       2. The AR controller canvas size (the buffer used for marker detection).
 *       3. The Three.js renderer/canvas size.
 *     If any of these drift, you get either a black screen, a stretched feed,
 *     or markers that can never be detected.
 *   - iOS Safari needs a delayed resize after orientationchange because the
 *     reported window dimensions lag behind the actual layout.
 */

export class ResizeManager {
    /**
     * @param {object} params
     * @param {THREE.WebGLRenderer}     params.renderer
     * @param {THREE.PerspectiveCamera} params.camera
     * @param {object}                  params.arToolkitSource     - THREEx ArToolkitSource
     * @param {object}                  params.arToolkitContext    - THREEx ArToolkitContext
     * @param {number}                  [params.maxPixelRatio=2]
     */
    constructor({ renderer, camera, arToolkitSource, arToolkitContext, maxPixelRatio = 2 }) {
        this.renderer        = renderer;
        this.camera          = camera;
        this.arToolkitSource = arToolkitSource;
        this.arToolkitContext = arToolkitContext;
        this.maxPixelRatio   = maxPixelRatio;

        this._onResize       = this._onResize.bind(this);
        this._onOrientation  = this._onOrientation.bind(this);
        this._onVisibility   = this._onVisibility.bind(this);

        this._pendingTimeout = null;
        this._installed      = false;
    }

    /**
     * Install all listeners. Must be called once after AR.js is initialized.
     */
    install() {
        if (this._installed) return;

        window.addEventListener('resize',           this._onResize,      { passive: true });
        window.addEventListener('orientationchange', this._onOrientation, { passive: true });
        document.addEventListener('visibilitychange', this._onVisibility, { passive: true });

        this._installed = true;
        // Run once on install to ensure initial sizes are correct.
        this.applyResize();
    }

    /**
     * Remove all listeners.
     */
    uninstall() {
        if (!this._installed) return;
        window.removeEventListener('resize',           this._onResize);
        window.removeEventListener('orientationchange', this._onOrientation);
        document.removeEventListener('visibilitychange', this._onVisibility);
        this._installed = false;
        if (this._pendingTimeout !== null) {
            clearTimeout(this._pendingTimeout);
            this._pendingTimeout = null;
        }
    }

    _onResize() {
        this.applyResize();
    }

    /**
     * orientationchange fires before iOS finishes its layout reflow.
     * Schedule a couple of follow-up resizes to catch the post-rotation
     * dimensions reliably.
     */
    _onOrientation() {
        // Immediate
        this.applyResize();
        // Short delay (handles most Android browsers)
        this._scheduleDelayed(120);
        // Long delay (handles iOS Safari URL bar / safe-area changes)
        this._scheduleDelayed(500);
    }

    _onVisibility() {
        // When returning from the background some browsers reset the video
        // dimensions; re-sync just to be safe.
        if (document.visibilityState === 'visible') {
            this.applyResize();
        }
    }

    _scheduleDelayed(ms) {
        if (this._pendingTimeout !== null) clearTimeout(this._pendingTimeout);
        this._pendingTimeout = setTimeout(() => {
            this._pendingTimeout = null;
            this.applyResize();
        }, ms);
    }

    /**
     * Re-apply sizes everywhere. This is the single source of truth.
     */
    applyResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w === 0 || h === 0) return;

        // 1. Update the Three.js renderer to match the viewport (CSS pixels).
        this.renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, this.maxPixelRatio)
        );
        // false = do not also set canvas style; we control style via CSS.
        this.renderer.setSize(w, h, false);

        // 2. Update the camera aspect ratio. AR.js will overwrite the projection
        //    matrix from camera_para.dat next frame, but having a sane aspect
        //    here avoids one frame of distortion.
        if (this.camera && this.camera.isPerspectiveCamera) {
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
        }

        // 3. Update AR.js source. This rescales the <video> element used as
        //    the camera feed.
        if (this.arToolkitSource && typeof this.arToolkitSource.onResizeElement === 'function') {
            this.arToolkitSource.onResizeElement();

            // copyElementSizeTo copies the source <video> size onto the target
            // (renderer canvas) so the AR feed and 3D scene align pixel-perfect.
            if (this.renderer && this.renderer.domElement) {
                this.arToolkitSource.copyElementSizeTo(this.renderer.domElement);
            }

            // 4. Update the AR controller's internal canvas (used for marker
            //    detection). Without this the detector keeps using the old
            //    buffer dimensions and detection accuracy degrades or fails.
            if (this.arToolkitContext &&
                this.arToolkitContext.arController &&
                this.arToolkitContext.arController.canvas) {
                this.arToolkitSource.copyElementSizeTo(this.arToolkitContext.arController.canvas);
            }
        }
    }
}
