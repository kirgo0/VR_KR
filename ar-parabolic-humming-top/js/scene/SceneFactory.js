/**
 * SceneFactory.js
 * ---------------
 * Creates the Three.js Scene and Renderer used for AR rendering.
 *
 * Renderer notes for mobile:
 *   - alpha: true            -> the canvas is transparent so AR.js's <video>
 *                               feed is visible behind it.
 *   - antialias: true        -> generally fine on modern phones, but we cap
 *                               pixelRatio to keep performance stable.
 *   - preserveDrawingBuffer  -> false in production (better perf).
 *   - powerPreference        -> "high-performance" hints WebGL to use the
 *                               discrete GPU on devices that have one.
 */

export class SceneFactory {
    constructor(THREELib) {
        this.THREE = THREELib;
    }

    /**
     * @returns {THREE.Scene}
     */
    createScene() {
        const scene = new this.THREE.Scene();
        // Background must remain null/transparent so the camera feed shows through.
        scene.background = null;
        return scene;
    }

    /**
     * @param {HTMLElement} container element to append the canvas to
     * @param {number}      [maxPixelRatio=2]
     * @returns {THREE.WebGLRenderer}
     */
    createRenderer(container, maxPixelRatio = 2) {
        const THREE = this.THREE;

        const renderer = new THREE.WebGLRenderer({
            alpha:                 true,
            antialias:             true,
            preserveDrawingBuffer: false,
            powerPreference:       'high-performance',
        });

        renderer.setClearColor(0x000000, 0);
        // Cap DPR. iPhones report up to 3, which makes the canvas 9x more
        // pixels than logical size and quickly tanks the framerate.
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
        renderer.setSize(window.innerWidth, window.innerHeight, false);

        // Modern color management for nicer materials.
        if ('outputColorSpace' in renderer) {
            renderer.outputColorSpace = THREE.SRGBColorSpace;
        } else if ('outputEncoding' in renderer) {
            // Older Three.js fallback
            renderer.outputEncoding = THREE.sRGBEncoding;
        }

        // The renderer canvas needs to sit on top of the AR.js video feed.
        const canvas = renderer.domElement;
        canvas.style.position = 'absolute';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';

        container.appendChild(canvas);
        return renderer;
    }
}
