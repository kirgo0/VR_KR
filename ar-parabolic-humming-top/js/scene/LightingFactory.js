/**
 * LightingFactory.js
 * ------------------
 * Creates a small, mobile-friendly lighting rig.
 * - One ambient/hemisphere light for fill (warm sky / cool ground).
 * - One directional light from above for body shading.
 * - One soft directional rim light for highlight on the parabolic body.
 *
 * No shadow maps are used: shadows are expensive on mobile and are not
 * needed for an AR demo where the camera feed is the dominant visual layer.
 */

export class LightingFactory {
    /**
     * @param {object} THREELib  reference to the THREE namespace
     */
    constructor(THREELib) {
        this.THREE = THREELib;
    }

    /**
     * Adds lights to the given scene.
     * @param {THREE.Scene} scene
     */
    addTo(scene) {
        const THREE = this.THREE;

        // Hemisphere light: simulates an outdoor sky/ground gradient.
        const hemi = new THREE.HemisphereLight(0xfff4e0, 0x202833, 0.85);
        hemi.position.set(0, 1, 0);
        scene.add(hemi);

        // Key light from upper-front.
        const key = new THREE.DirectionalLight(0xffffff, 0.95);
        key.position.set(2.5, 4.0, 2.0);
        scene.add(key);

        // Subtle rim light from the back to separate the model from the camera feed.
        const rim = new THREE.DirectionalLight(0x88ccff, 0.45);
        rim.position.set(-3.0, 2.0, -2.5);
        scene.add(rim);
    }
}
