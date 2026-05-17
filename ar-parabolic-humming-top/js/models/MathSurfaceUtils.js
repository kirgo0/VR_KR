/**
 * MathSurfaceUtils.js
 * -------------------
 * Helpers for building a *surface of revolution* in Three.js using
 * BufferGeometry. We use this instead of Three.js's LatheGeometry because
 * we need full control over:
 *   - vertex layout (rings of vertices),
 *   - normals (analytical for smoothness),
 *   - UVs (so a future texture would map cleanly),
 *   - the radius profile r(t), which we want to be an explicit math function.
 *
 * A surface of revolution is defined by a profile curve in the (r, y) plane,
 * rotated 360 degrees around the Y axis. For each height parameter t in [0, 1]
 * we compute:
 *
 *     r(t)   - radius at height t
 *     y(t)   - vertical position at height t
 *     r'(t)  - derivative of r with respect to t (used for normals)
 *
 * The vertex normal at (r, theta, y) of a surface of revolution is computed
 * from the profile tangent (r'(t), y'(t)) rotated outward in 3D.
 */

/**
 * Numerical derivative using a small central difference. Used when an
 * analytical derivative is not available or convenient.
 *
 * @param {(t:number)=>number} f       Function f(t)
 * @param {number}             t       Sample point
 * @param {number}             [eps]   Step size
 * @returns {number} approximation of f'(t)
 */
export function numericDerivative(f, t, eps = 1e-4) {
    return (f(t + eps) - f(t - eps)) / (2 * eps);
}

/**
 * Builds a Three.js BufferGeometry from a profile function.
 *
 * The geometry consists of (heightSegments + 1) rings of (radialSegments + 1)
 * vertices. We duplicate the seam vertices so UVs run cleanly from u=0 to u=1
 * around the body.
 *
 * @param {object} options
 * @param {(t:number)=>number} options.radiusFn      Profile r(t), t in [0, 1]
 * @param {(t:number)=>number} options.heightFn      Profile y(t), t in [0, 1]
 * @param {(t:number)=>number} [options.radiusDerivFn] Optional r'(t)
 * @param {number}             [options.radialSegments=64]
 * @param {number}             [options.heightSegments=128]
 * @param {THREE.BufferGeometry} THREEBuf  Three.js BufferGeometry constructor
 * @param {object}             THREELib   Reference to the THREE namespace
 * @returns {THREE.BufferGeometry}
 */
export function buildSurfaceOfRevolution(options, THREELib) {
    const {
        radiusFn,
        heightFn,
        radiusDerivFn,
        radialSegments = 64,
        heightSegments = 128,
    } = options;

    const ringCount   = heightSegments + 1;
    const sliceCount  = radialSegments + 1; // +1 for UV seam

    const vertexCount = ringCount * sliceCount;
    const indexCount  = heightSegments * radialSegments * 6;

    const positions = new Float32Array(vertexCount * 3);
    const normals   = new Float32Array(vertexCount * 3);
    const uvs       = new Float32Array(vertexCount * 2);
    // Use a Uint32Array because (256+1)*(256+1) > 65535 in heavy configs.
    const indices   = new Uint32Array(indexCount);

    // Pre-compute derivative function (analytical preferred, numerical fallback).
    const dr = typeof radiusDerivFn === 'function'
        ? radiusDerivFn
        : (t) => numericDerivative(radiusFn, t);

    // Fill vertex rings.
    for (let i = 0; i < ringCount; i++) {
        const t = i / heightSegments;        // 0 .. 1
        const r = Math.max(0, radiusFn(t));  // clamp to >= 0
        const y = heightFn(t);

        // Approximate y'(t) numerically (cheap because heightFn is usually linear).
        const dyT = numericDerivative(heightFn, t);
        const drT = dr(t);

        // For a surface of revolution, the outward normal direction in the
        // (r, y) plane is perpendicular to the profile tangent (drT, dyT):
        //     tangent = (drT, dyT)
        //     normal2d = (dyT, -drT)   (rotated -90 degrees)
        // We then rotate that 2D normal around the Y axis by theta to get the
        // 3D normal at each slice.
        const nLen = Math.hypot(dyT, -drT) || 1.0;
        const nrFlat = dyT  / nLen;   // radial component of the normal
        const nyFlat = -drT / nLen;   // vertical component of the normal

        for (let j = 0; j < sliceCount; j++) {
            const u = j / radialSegments;       // 0 .. 1, wraps around
            const theta = u * Math.PI * 2;

            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);

            const idx  = (i * sliceCount + j);
            const idx3 = idx * 3;
            const idx2 = idx * 2;

            // Position
            positions[idx3 + 0] = r * cosT;
            positions[idx3 + 1] = y;
            positions[idx3 + 2] = r * sinT;

            // Normal (rotate the 2D radial normal around Y).
            // If r is exactly 0 (pole), the radial normal collapses; align with
            // the profile direction so shading at poles is still smooth.
            if (r < 1e-6) {
                normals[idx3 + 0] = 0;
                normals[idx3 + 1] = nyFlat >= 0 ? 1 : -1;
                normals[idx3 + 2] = 0;
            } else {
                normals[idx3 + 0] = nrFlat * cosT;
                normals[idx3 + 1] = nyFlat;
                normals[idx3 + 2] = nrFlat * sinT;
            }

            // UV: u around, v along height
            uvs[idx2 + 0] = u;
            uvs[idx2 + 1] = t;
        }
    }

    // Build the index buffer. Two triangles per quad cell.
    let p = 0;
    for (let i = 0; i < heightSegments; i++) {
        for (let j = 0; j < radialSegments; j++) {
            const a = i * sliceCount + j;
            const b = a + sliceCount;
            const c = a + 1;
            const d = b + 1;

            // Triangle 1: a, b, d
            indices[p++] = a;
            indices[p++] = b;
            indices[p++] = d;
            // Triangle 2: a, d, c
            indices[p++] = a;
            indices[p++] = d;
            indices[p++] = c;
        }
    }

    const geometry = new THREELib.BufferGeometry();
    geometry.setAttribute('position', new THREELib.BufferAttribute(positions, 3));
    geometry.setAttribute('normal',   new THREELib.BufferAttribute(normals,   3));
    geometry.setAttribute('uv',       new THREELib.BufferAttribute(uvs,       2));
    geometry.setIndex(new THREELib.BufferAttribute(indices, 1));

    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    return geometry;
}

/**
 * The radial profile of a Parabolic Humming Top.
 *
 * This is *not* a single parabola; it is a piecewise smooth profile that
 * mimics the actual silhouette of a wooden humming top:
 *
 *    t = 0.00          : pointed tip (r = 0)
 *    t = 0.08 .. 0.55  : parabolic widening body
 *    t = 0.55 .. 0.80  : narrowing neck (cosine ease)
 *    t = 0.80 .. 0.95  : small handle shaft
 *    t = 0.95 .. 1.00  : tiny rounded handle cap
 *
 * All coordinates are normalized: r is a fraction of the body radius (0..1)
 * and t is the height parameter (0..1). Final scaling to physical centimetres
 * is applied by ParabolicHummingTop.js.
 *
 * @param {number} t  height parameter in [0, 1]
 * @returns {number} normalized radius in [0, 1]
 */
export function parabolicTopRadius(t) {
    // Tip - pointed, parabolic opening.
    if (t < 0.08) {
        // Smooth root: r ~ sqrt(t) so the tip is rounded, not razor-sharp.
        // Scale chosen so that r(0.08) lines up with the body section.
        const tt = t / 0.08;
        return 0.55 * Math.sqrt(tt);
    }

    // Body - the parabolic widening.
    // We use a baseline that linearly interpolates between the tip (0.55) and
    // the neck-start radius (0.78), then add a sine "bump" that vanishes at
    // both ends. This gives a smooth, continuous, parabolic-looking body
    // that joins seamlessly with both the tip and the neck. Max radius ~0.97
    // is reached around t ≈ 0.35.
    if (t < 0.55) {
        const u    = (t - 0.08) / (0.55 - 0.08); // 0 .. 1
        const base = (1 - u) * 0.55 + u * 0.78;
        const bump = 0.30 * Math.sin(Math.PI * u); // 0 at u=0,1 and peaks at u=0.5
        return base + bump;
    }

    // Neck - cosine ease from body radius down to the handle shaft.
    if (t < 0.80) {
        const u = (t - 0.55) / (0.80 - 0.55); // 0 .. 1
        const start = 0.78;     // matches end of body
        const end   = 0.10;     // narrow handle shaft
        // Smooth cosine interpolation
        const k = 0.5 - 0.5 * Math.cos(u * Math.PI);
        return start + (end - start) * k;
    }

    // Handle shaft - mostly constant.
    if (t < 0.95) {
        return 0.10;
    }

    // Handle cap - small rounded top.
    const u = (t - 0.95) / (1.00 - 0.95); // 0 .. 1
    // Small ellipsoidal cap
    return 0.10 + 0.06 * Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
}

/**
 * The height profile y(t). Linear from 0 to 1 by default.
 * Kept as a separate function so it could be customised for non-uniform sampling.
 *
 * @param {number} t
 * @returns {number}
 */
export function parabolicTopHeight(t) {
    return t;
}
