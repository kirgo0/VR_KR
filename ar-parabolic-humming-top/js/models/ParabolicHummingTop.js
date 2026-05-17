/**
 * ParabolicHummingTop.js
 * ----------------------
 * Builds the full 3D representation of a Parabolic Humming Top:
 *   - main surface mesh (surface of revolution),
 *   - optional wireframe overlay,
 *   - optional vertical axis,
 *   - optional base ring helper,
 *   - optional auto-rotation animation.
 *
 * The class returns a THREE.Group that can be added to an AR.js marker root.
 * All physical dimensions are in *AR.js marker units*: by AR.js convention,
 * the marker is roughly 1 unit wide. We therefore default the top to ~1 unit
 * tall, which on a printed 8-12 cm marker results in the model being about
 * the same physical size as the marker itself.
 */

import {
    buildSurfaceOfRevolution,
    parabolicTopRadius,
    parabolicTopHeight,
} from './MathSurfaceUtils.js';

const DEFAULT_OPTIONS = {
    scale: 1.0,
    height: 0.6,    // model height in marker units
    bodyRadius: 0.5,   // max radius in marker units
    radialSegments: 64,
    heightSegments: 128,
    showWireframe: true,
    showAxis: true,
    showBaseRing: true,
    autoRotate: true,
    rotationSpeed: 0.6,    // radians per second
    yOffset: 0.0,    // vertical offset above marker plane
    color: 0x4ea1ff,
    metalness: 0.35,
    roughness: 0.45,
};

export class ParabolicHummingTop {
    /**
     * @param {object} THREELib  reference to the THREE namespace
     * @param {object} [opts]    overrides for DEFAULT_OPTIONS
     */
    constructor(THREELib, opts = {}) {
        this.THREE = THREELib;
        this.options = { ...DEFAULT_OPTIONS, ...opts };

        /** @type {THREE.Group} */
        this.group = new THREELib.Group();
        this.group.name = 'ParabolicHummingTop';

        this._buildMesh();
        if (this.options.showWireframe) this._buildWireframe();
        if (this.options.showAxis) this._buildAxis();
        if (this.options.showBaseRing) this._buildBaseRing();

        // Apply final scale and vertical offset.
        this.group.scale.setScalar(this.options.scale);
        this.group.position.y = this.options.yOffset;
    }

    /**
     * Build the main surface mesh. We scale the normalized profile by
     * `bodyRadius` and `height` to obtain marker-unit dimensions.
     */
    _buildMesh() {
        const { bodyRadius, height, radialSegments, heightSegments,
            color, metalness, roughness } = this.options;

        // Wrap the normalized profile functions with the requested dimensions.
        const radiusFn = (t) => parabolicTopRadius(t) * bodyRadius;
        const heightFn = (t) => parabolicTopHeight(t) * height;

        const geometry = buildSurfaceOfRevolution({
            radiusFn,
            heightFn,
            radialSegments,
            heightSegments,
        }, this.THREE);

        const material = new this.THREE.MeshStandardMaterial({
            color: color,
            metalness: metalness,
            roughness: roughness,
            flatShading: false,
            side: this.THREE.FrontSide,
        });

        this.mesh = new this.THREE.Mesh(geometry, material);
        this.mesh.castShadow = false;
        this.mesh.receiveShadow = false;
        this.mesh.name = 'ParabolicTopSurface';
        this.group.add(this.mesh);
    }

    /**
     * Subtle wireframe overlay over the surface.
     */
    _buildWireframe() {
        const wireMat = new this.THREE.MeshBasicMaterial({
            color: 0xffffff,
            wireframe: true,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
        });
        const wireMesh = new this.THREE.Mesh(this.mesh.geometry, wireMat);
        wireMesh.name = 'ParabolicTopWireframe';
        // Render slightly after the solid mesh.
        wireMesh.renderOrder = 1;
        this.group.add(wireMesh);
    }

    /**
     * Vertical axis helper through the center of the top.
     * This is decorative AND physically meaningful: on a real humming top it
     * marks the rotation axis.
     */
    _buildAxis() {
        const { height, bodyRadius } = this.options;
        const axisHeight = height * 1.10;
        const axisRadius = bodyRadius * 0.012;

        const geo = new this.THREE.CylinderGeometry(
            axisRadius, axisRadius, axisHeight, 12
        );
        const mat = new this.THREE.MeshStandardMaterial({
            color: 0xffd45a,
            metalness: 0.7,
            roughness: 0.3,
        });
        this.axis = new this.THREE.Mesh(geo, mat);
        this.axis.position.y = axisHeight * 0.5 - height * 0.05;
        this.axis.name = 'ParabolicTopAxis';
        this.group.add(this.axis);
    }

    /**
     * Thin ring on the marker plane to visually anchor the model.
     */
    _buildBaseRing() {
        const { bodyRadius } = this.options;
        const inner = bodyRadius * 0.95;
        const outer = bodyRadius * 1.10;

        const geo = new this.THREE.RingGeometry(inner, outer, 64);
        const mat = new this.THREE.MeshBasicMaterial({
            color: 0x58c4ff,
            transparent: true,
            opacity: 0.5,
            side: this.THREE.DoubleSide,
            depthWrite: false,
        });
        this.baseRing = new this.THREE.Mesh(geo, mat);
        // RingGeometry is built in the XY plane; rotate to lie on XZ (marker plane).
        this.baseRing.rotation.x = -Math.PI / 2;
        this.baseRing.position.y = 0.001; // avoid z-fighting with marker
        this.baseRing.name = 'ParabolicTopBaseRing';
        this.group.add(this.baseRing);
    }

    /**
     * Per-frame update. Called from the AR animation loop.
     *
     * @param {number} dt  Time delta in seconds since last frame.
     */
    update(dt) {
        if (this.options.autoRotate) {
            // Rotate around Y axis. The Y axis of the marker root in AR.js
            // corresponds to the vertical axis above the marker.
            this.group.rotation.y += this.options.rotationSpeed * dt;
        }
    }

    /**
     * Returns the THREE.Group to be added to a marker root.
     */
    getObject3D() {
        return this.group;
    }

    /**
     * Free GPU resources. Call when removing the model.
     */
    dispose() {
        this.group.traverse((obj) => {
            if (obj.geometry && typeof obj.geometry.dispose === 'function') {
                obj.geometry.dispose();
            }
            if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => m.dispose && m.dispose());
            }
        });
    }
}
