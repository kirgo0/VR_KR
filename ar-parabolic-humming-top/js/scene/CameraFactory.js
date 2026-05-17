/**
 * CameraFactory.js
 * ----------------
 * Creates the THREE.PerspectiveCamera used by AR.js.
 *
 * IMPORTANT: AR.js will OVERWRITE the camera's projection matrix every frame
 * with the projection matrix derived from the AR camera calibration file
 * (camera_para.dat). Therefore the FOV / aspect / near / far we pass to the
 * Three.js camera here only matter before the AR session starts and as a
 * sane fallback. Once AR.js runs, the projection matches the physical lens.
 *
 * We still provide reasonable defaults so the renderer has something
 * meaningful to use before the first AR frame is processed.
 */

export class CameraFactory {
    /**
     * @param {object} THREELib reference to THREE namespace
     */
    constructor(THREELib) {
        this.THREE = THREELib;
    }

    /**
     * @returns {THREE.PerspectiveCamera}
     */
    create() {
        const aspect = (typeof window !== 'undefined' && window.innerHeight > 0)
            ? window.innerWidth / window.innerHeight
            : 1;

        const camera = new this.THREE.PerspectiveCamera(
            70,        // FOV (overwritten by AR.js)
            aspect,    // aspect (overwritten by AR.js)
            0.01,      // near
            2000.0     // far
        );
        camera.position.set(0, 0, 0);
        return camera;
    }
}
