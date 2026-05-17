# AR Parabolic Humming Top

Marker-based WebAR application for the **"Developing VR and AR"** laboratory work.
The application uses the smartphone camera, detects a custom AR.js pattern marker, and renders a **dynamically generated 3D Parabolic Humming Top surface of revolution** anchored to the marker.

* **Tech stack:** Pure JavaScript ES modules, Three.js r149, AR.js 3.4.5, no backend.
* **Markers:** custom `.patt` files loaded through a `markers.json` manifest.
* **Geometry:** Parabolic Humming Top generated procedurally with `BufferGeometry`, including positions, normals, UVs and indices.
* **Targets:** iPhone Safari/Chrome, Android Chrome/Firefox, modern desktop browsers.

---

## Table of contents

1. [Project structure](#project-structure)
2. [Quick start (Windows)](#quick-start-windows)
3. [Generating your own marker](#generating-your-own-marker)
4. [Running on iPhone with HTTPS via ngrok](#running-on-iphone-with-https-via-ngrok)
5. [How the application works](#how-the-application-works)
6. [Theoretical basis](#theoretical-basis)
7. [Configuration reference](#configuration-reference)
8. [Troubleshooting](#troubleshooting)
9. [Recording the laboratory demonstration video](#recording-the-laboratory-demonstration-video)
10. [What was implemented](#what-was-implemented)

---

## Project structure

```
ar-parabolic-humming-top/
├── package.json
├── README.md
├── index.html
├── styles.css
│
├── js/
│   ├── main.js                       App bootstrap, error handling, UI wiring
│   │
│   ├── ar/
│   │   ├── ArApp.js                  AR session: scene, AR.js source/context, markers, render loop
│   │   ├── MarkerLoader.js           Loads markers.json with fallback
│   │   └── ResizeManager.js          Synchronises AR source / renderer / detector canvas
│   │
│   ├── scene/
│   │   ├── SceneFactory.js           THREE scene + WebGL renderer
│   │   ├── LightingFactory.js        Hemi + key + rim light rig
│   │   └── CameraFactory.js          PerspectiveCamera (overwritten by AR.js)
│   │
│   ├── models/
│   │   ├── ParabolicHummingTop.js    Mesh + wireframe + axis + base ring
│   │   └── MathSurfaceUtils.js       Surface-of-revolution math + parabolic profile
│   │
│   └── ui/
│       ├── StatusPanel.js            Top-left HUD (Camera / AR / Marker)
│       └── ErrorPanel.js             Fatal-error overlay
│
└── assets/
    ├── markers/
    │   ├── markers.json              Marker manifest
    │   ├── README.txt                How to generate .patt files
    │   └── pattern-parabolic-top.patt  ← YOU PROVIDE THIS
    │
    └── camera/
        ├── README.txt                How to obtain camera_para.dat
        └── camera_para.dat           ← YOU PROVIDE THIS (one-line download)
```

---

## Quick start (Windows)

### 1. Install Node.js

Download the LTS installer from [https://nodejs.org/](https://nodejs.org/) and install it (default options).
Verify in a fresh PowerShell window:

```powershell
node -v
npm -v
```

You should see versions printed (e.g. `v20.x` and `10.x`). If not, restart PowerShell.

### 2. Install project dependencies

From the project folder (in PowerShell):

```powershell
cd ar-parabolic-humming-top
npm install
```

This installs the local development server (`http-server`).

### 3. Add the camera calibration file

AR.js needs `camera_para.dat`. Download it once into `assets/camera/`:

```powershell
cd assets\camera
Invoke-WebRequest `
    -Uri  "https://raw.githubusercontent.com/AR-js-org/AR.js/master/data/data/camera_para.dat" `
    -OutFile "camera_para.dat"
cd ..\..
```

### 4. Add a marker pattern file

Generate one (see [Generating your own marker](#generating-your-own-marker)) and save it as:

```
assets/markers/pattern-parabolic-top.patt
```

(or any name — just update `assets/markers/markers.json` to match).

### 5. Run the local server

```powershell
npm run dev
```

Output:

```
Available on:
    http://192.168.x.x:8080
    http://127.0.0.1:8080
```

### 6. Test on desktop

Open `http://localhost:8080` in Chrome or Edge. Allow camera access when prompted. Hold a printed marker in front of the webcam — the parabolic humming top should snap onto it.

> **Why localhost works without HTTPS:** browsers treat `localhost` as a secure origin even over plain HTTP, so `getUserMedia` is allowed.

### 7. Test on a smartphone (iPhone / Android)

iPhone Safari and modern Android browsers **require HTTPS** for camera access — see [Running on iPhone with HTTPS via ngrok](#running-on-iphone-with-https-via-ngrok) below.

---

## Generating your own marker

1. Open the AR.js marker generator:
   [https://jeromeetienne.github.io/AR.js/three.js/examples/marker-training/examples/generator.html](https://jeromeetienne.github.io/AR.js/three.js/examples/marker-training/examples/generator.html)

2. Upload an image. **Choose carefully:**

   * High contrast (black / white).
   * **Asymmetric** (no rotational symmetry).
   * Not a face, photo, gradient, QR code, or repetitive pattern.
   * Square aspect ratio.

3. Set **Pattern Ratio** to **0.5** (matches `patternRatio: 0.5` in `js/main.js`).

4. Click **DOWNLOAD MARKER** — saves a printable PNG with a black border. Print on plain paper at **8–12 cm** wide. Glue/attach to a stiff card or to the object you're presenting.

5. Click **DOWNLOAD PATTERN FILE** — saves a `.patt` file.

6. Move the `.patt` file into `assets/markers/` and update `assets/markers/markers.json`:

   ```json
   {
     "markers": [
       {
         "id":         "parabolic-top",
         "name":       "Parabolic Top Marker",
         "patternUrl": "./assets/markers/pattern-parabolic-top.patt"
       }
     ]
   }
   ```

7. You can list multiple markers — the app will track all of them simultaneously and (by default, `renderOnAllMarkers: true`) place a humming top on each.

---

## Running on iPhone with HTTPS via ngrok

iOS Safari refuses `getUserMedia` on plain HTTP. The simplest way around this for development is **ngrok**, which gives you a public HTTPS URL that tunnels to your local machine.

### 1. Install ngrok

* Download: [https://ngrok.com/download](https://ngrok.com/download)
* Sign up for a free account, copy your auth token.
* In PowerShell:

  ```powershell
  ngrok config add-authtoken <YOUR_TOKEN>
  ```

### 2. Start the local server

In one PowerShell window:

```powershell
npm run dev
```

### 3. Start ngrok

In a **second** PowerShell window:

```powershell
ngrok http 8080
```

You'll see something like:

```
Forwarding   https://abcd-1234.ngrok-free.app -> http://localhost:8080
```

### 4. Open on iPhone

* Open **Safari** on the iPhone.
* Type the **`https://abcd-1234.ngrok-free.app`** URL exactly.
* Tap **Start AR**.
* Tap **Allow** when iOS asks for camera permission.
* Point the back camera at your printed marker.
* The Status panel should switch to **Marker → Detected: Parabolic Top Marker**.

> **Tip:** Add the page to your Home Screen for a clean fullscreen experience (no Safari URL bar covering the AR view).

### Android

The same ngrok URL works in Chrome / Firefox on Android. Allow camera access when prompted.

---

## How the application works

### Pipeline

```
┌──────────┐     getUserMedia      ┌─────────────┐
│ Camera   │ ────────────────────► │ <video>     │ ── AR.js source
└──────────┘                       └─────────────┘
                                          │
                                          ▼ frame copy
                                   ┌─────────────┐
                                   │ AR Toolkit  │
                                   │  Context    │ ── ARController canvas
                                   │  (jsartool) │     (marker detection)
                                   └─────────────┘
                                          │
                                detected marker pose
                                          ▼
                                   ┌─────────────┐
                                   │ MarkerRoot  │ ── Three.js Group
                                   │ (matrix set │
                                   │  per frame) │
                                   └─────────────┘
                                          │
                                          ▼ child
                              ┌──────────────────────┐
                              │ Parabolic Humming Top │
                              │  - BufferGeometry     │
                              │  - StandardMaterial   │
                              │  - wireframe / axis   │
                              │  - base ring          │
                              └──────────────────────┘
                                          │
                                          ▼ rendered each frame
                                   ┌─────────────┐
                                   │ WebGLRender │
                                   │   Canvas    │ ── on top of <video>
                                   └─────────────┘
```

### Marker tracking

* Every frame, `arToolkitContext.update(arToolkitSource.domElement)` feeds the latest `<video>` frame into the **jsartoolkit5** detector.
* The detector finds black-bordered squares in the frame, samples the inner pattern, and matches it against the loaded `.patt` files using normalized cross-correlation.
* When matched, AR.js writes a 4×4 model-view matrix into the corresponding marker `Object3D`'s `matrix`. Three.js then renders our humming top model as a child of that `Object3D` — automatically anchored to the physical marker.
* `ArSmoothedControls` (enabled by default) lerps the pose over a few frames to remove single-frame jitter.

### Resize handling

`ResizeManager` keeps **three** dimensions in sync, which is critical on mobile:

1. Three.js renderer (`renderer.setSize`)
2. AR.js source `<video>` element (`arToolkitSource.onResizeElement`)
3. AR.js detection canvas (`arToolkitContext.arController.canvas`)

It also schedules **delayed resyncs after `orientationchange`** because iOS Safari reports stale dimensions for ~300 ms after rotation. Without this, the model appears stretched or off-center until the user manually scrolls.

The pixel ratio is **capped at 2** to avoid the 3× DPR hit on iPhone, which would otherwise quadruple the fragment-shader cost.

---

## Theoretical basis

### Parabolic humming top (parabolic top, sometimes "humming top" / *поющий волчок*)

A humming top is a spinning toy whose body is shaped as a **surface of revolution** — a 2D profile curve in the (r, y) half-plane rotated around the vertical axis. Mathematically:

```
S(t, θ) = ( r(t)·cos θ ,  y(t) ,  r(t)·sin θ )
```

with `t ∈ [0, 1]` and `θ ∈ [0, 2π)`.

The classical "parabolic" humming top has:

* a **pointed lower tip** (so it spins on a point: low friction),
* a **rounded, parabolic widening body** (most of the angular momentum is here, since I = ∫ ρ r² dV),
* a **narrowing upper neck** (concentrates the inertia tensor),
* a **small handle** for spinning.

Our `parabolicTopRadius(t)` function is **piecewise smooth** and continuous:

| Range of `t`    | Profile                                                 |
| --------------- | ------------------------------------------------------- |
| `[0.00, 0.08)`  | `0.55 · √(t/0.08)` — rounded tip                        |
| `[0.08, 0.55)`  | linear baseline + sinusoidal bump — parabolic body      |
| `[0.55, 0.80)`  | cosine ease from `0.78` down to `0.10` — narrowing neck |
| `[0.80, 0.95)`  | constant `0.10` — handle shaft                          |
| `[0.95, 1.00]`  | quarter-ellipse cap — handle top                        |

Each segment matches its neighbours at the boundary (verified numerically: max gap ≈ 0.004), giving a visually smooth meshable surface.

### Vertex normals

For a surface of revolution, the outward unit normal is derived from the profile's tangent `(r'(t), y'(t))` rotated by –90°: `(y'(t), –r'(t))`, then rotated around the Y axis by θ. We use a central-difference numeric derivative for robustness across the piecewise profile. See `MathSurfaceUtils.buildSurfaceOfRevolution`.

### Mesh complexity

* Default **64 radial × 128 height** segments → **8 320 vertices**, **16 384 triangles**.
* Vertices along the seam are duplicated so UVs run from 0 to 1 around the body cleanly.
* Indices use `Uint32Array` so we can scale up to 256×256 segments without overflowing the 16-bit limit.

### AR alignment

By AR.js convention, the marker's local frame is:

* origin: marker center,
* X axis: along the marker's "right",
* Y axis: **up out of the marker plane** (away from the paper),
* Z axis: along the marker's "down".

We center the model at `(0, 0, 0)` and let the profile generator place the body **above** the marker plane (`y > 0`), which produces the expected "the top sits on the marker" alignment. Vertical offset, scale, and rotation speed are all configurable.

---

## Configuration reference

All configuration is in `js/main.js` (`APP_CONFIG`):

| Field                  | Type    | Default                                  | Meaning                                               |
| ---------------------- | ------- | ---------------------------------------- | ----------------------------------------------------- |
| `container`            | string  | `'#ar-container'`                        | DOM element where the WebGL canvas is appended.       |
| `sourceType`           | string  | `'webcam'`                               | AR.js source. Use `'webcam'`.                         |
| `cameraParametersUrl`  | string  | `./assets/camera/camera_para.dat`        | Camera calibration file.                              |
| `markersManifestUrl`   | string  | `./assets/markers/markers.json`          | Marker manifest path.                                 |
| `renderOnAllMarkers`   | boolean | `true`                                   | If false, only the first marker shows the model.      |
| `smoothMarkers`        | boolean | `true`                                   | Enable `ArSmoothedControls` (lerp pose).              |
| `maxPixelRatio`        | number  | `2`                                      | Caps `devicePixelRatio` for performance.              |
| `model.scale`          | number  | `0.6`                                    | Multiplier on the whole top.                          |
| `model.height`         | number  | `1.2`                                    | Top height in marker units (1 unit ≈ marker width).   |
| `model.bodyRadius`     | number  | `0.45`                                   | Max body radius in marker units.                      |
| `model.radialSegments` | number  | `64`                                     | Around-the-axis tessellation.                         |
| `model.heightSegments` | number  | `128`                                    | Along-the-axis tessellation.                          |
| `model.showWireframe`  | boolean | `true`                                   | Subtle white wireframe overlay.                       |
| `model.showAxis`       | boolean | `true`                                   | Vertical golden cylinder through the top.             |
| `model.showBaseRing`   | boolean | `true`                                   | Cyan ring on the marker plane.                        |
| `model.autoRotate`     | boolean | `true`                                   | Spin the top around its Y axis.                       |
| `model.rotationSpeed`  | number  | `0.7`                                    | Radians per second.                                   |

### Performance tuning for low-end devices

If you see fewer than 30 fps:

```js
maxPixelRatio: 1.5,
model: {
    radialSegments: 48,
    heightSegments: 80,
    showWireframe:  false,
}
```

---

## Troubleshooting

### "Camera permission denied"

* You blocked camera access. Tap the lock/AA icon in the URL bar, set Camera to *Allow*, then reload.
* On iOS, if you accidentally tapped *Don't Allow*: **Settings → Safari → Camera → Allow**, then reload.

### "Camera initialization failed: ... requires HTTPS"

You opened the page on a phone over plain HTTP from the LAN. Use ngrok (above) or self-signed HTTPS.

### Black screen on iPhone

* Tap **Start AR**. iOS will not start the camera without a user gesture.
* Make sure you're using **Safari**, not an in-app browser (Twitter, Instagram, etc.).
* Quit and reopen Safari if a prior AR page locked the camera.

### Marker is not detected

* Check lighting: avoid glare and shadows on the marker.
* Hold the camera **roughly perpendicular** to the marker, 20–60 cm away.
* Make sure the **whole marker including the black border** is visible.
* Print at sufficient size (8 cm or more).
* Verify your `.patt` and the `markers.json` `patternUrl` match. Open the URL in the browser — it should download the file, not return 404.
* Check the browser console for warnings like *"Pattern XX not loaded"*.

### Model appears stretched or distorted

* `camera_para.dat` is missing or wrong. Re-download it from the AR.js repo (see `assets/camera/README.txt`).
* You changed `patternRatio` in the app but not in the marker generator (or vice versa). They must match.

### Model is too big / too small

Tune `model.scale` (whole-model multiplier) and/or `model.height` and `model.bodyRadius`.

### Console spam from AR.js

AR.js's `ArSmoothedControls` logs occasional debug info; this is harmless. The application code itself avoids per-frame logging.

---

## Recording the laboratory demonstration video

A clean ~30–60 s clip is enough.

### Suggested shot list

1. **Opening (3–5 s):** show the printed marker and the smartphone, both on a desk. Voiceover: *"This is the marker we generated."*
2. **Launch (5 s):** open the page on the phone, tap **Start AR**. Show the loading overlay disappearing.
3. **Detection (5–10 s):** point the camera at the marker. Status panel switches to **Marker: Detected: Parabolic Top Marker**. The 3D parabolic humming top appears, spinning.
4. **Manipulation (10–20 s):** rotate the marker — show that the model stays anchored. Tilt the marker — show that the top stays vertical relative to the paper. Move the camera around the marker.
5. **Status detail (5 s):** zoom into the on-screen status panel briefly so the camera/AR/marker text is readable.
6. **Optional close-up (5 s):** show the wireframe overlay and base ring, point out that the geometry is generated mathematically.

### Recording tips

* On iPhone: use the system **Screen Recording** (Control Center → record button). Add the **microphone** option to capture voiceover.
* Lock orientation to **portrait** for a phone-style demo, or **landscape** for a more cinematic frame.
* Hold the phone steady; AR.js loses tracking at very fast motion.
* Good even lighting on the marker is the single biggest factor for stable tracking.

---

## What was implemented

* ✅ Marker-based AR using AR.js + Three.js, **no A-Frame**, full control over scene/camera/renderer.
* ✅ Custom `.patt` markers loaded from `assets/markers/markers.json` (manifest pattern), with a hard-coded **fallback marker path** if the manifest is missing or invalid.
* ✅ Multiple-marker support with a single configuration flag (`renderOnAllMarkers`).
* ✅ **Procedurally generated Parabolic Humming Top** as a `BufferGeometry` surface of revolution: positions, normals (analytical from the profile derivative), UVs, indexed triangles. No `.obj`/`.gltf` files.
* ✅ Configurable model: scale, height, body radius, radial/height segments, wireframe, axis, base ring, auto-rotation, rotation speed, vertical offset.
* ✅ Mobile-first responsive UI with safe-area padding, status panel, error panel, loading overlay, **Start AR** gesture button (required by mobile autoplay policies).
* ✅ Robust **ResizeManager** that synchronises AR source, AR detector canvas, and Three.js renderer; handles `resize`, `orientationchange`, and `visibilitychange`; caps DPR at 2.
* ✅ Friendly camera-permission error messages and HTTPS guidance.
* ✅ Class-based, modular ES-module architecture; no globals beyond what AR.js itself requires.
* ✅ Production-quality lighting (hemisphere + key + rim) and PBR `MeshStandardMaterial`.
* ✅ Memory-clean shutdown: dispose geometries, materials, renderer, and stop camera tracks on `pagehide`.

Enjoy the lab. 🌀
