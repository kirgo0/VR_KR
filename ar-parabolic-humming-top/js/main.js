/**
 * main.js
 * -------
 * Application entry point.
 *
 * Pipeline:
 *   1. Wait for DOM ready.
 *   2. Wait for window.THREE and window.THREEx (script tags load these).
 *   3. Show "Start AR" overlay if needed (mobile autoplay policies).
 *   4. Once user taps Start, instantiate ArApp, wire up status/error UI,
 *      hide loading overlay.
 *   5. Top-level error handlers route any uncaught error to ErrorPanel.
 */

import { ArApp }       from './ar/ArApp.js';
import { StatusPanel } from './ui/StatusPanel.js';
import { ErrorPanel }  from './ui/ErrorPanel.js';

const APP_CONFIG = {
    container:           '#ar-container',
    sourceType:          'webcam',
    cameraParametersUrl: './assets/camera/camera_para.dat',
    markersManifestUrl:  './assets/markers/markers.json',
    renderOnAllMarkers:  true,
    smoothMarkers:       true,
    maxPixelRatio:       2,
    model: {
        scale:           0.6,
        height:          1.2,
        bodyRadius:      0.45,
        radialSegments:  64,
        heightSegments:  128,
        showWireframe:   true,
        showAxis:        true,
        showBaseRing:    true,
        autoRotate:      true,
        rotationSpeed:   0.7,
    },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wait until window.THREE and window.THREEx are loaded by their <script> tags. */
function waitForGlobals(timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
        const startedAt = Date.now();
        (function poll() {
            if (window.THREE && window.THREEx) return resolve();
            if (Date.now() - startedAt > timeoutMs) {
                return reject(new Error(
                    'Three.js or AR.js failed to load. Check your network connection or CDN availability.'
                ));
            }
            setTimeout(poll, 50);
        })();
    });
}

/** Returns true if mobile UAs that need an explicit user gesture before camera. */
function needsUserGesture() {
    const ua = navigator.userAgent || '';
    // Be conservative: any mobile browser benefits from a user-gesture button,
    // and even desktop Safari sometimes refuses autoplay of camera-bound video.
    return /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
}

/** Show or hide a CSS overlay element by id. */
function setOverlayVisible(id, visible) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('hidden', !visible);
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

const errorPanel  = new ErrorPanel();
const statusPanel = new StatusPanel();

/** Top-level error catcher. Any unhandled error crashes us into ErrorPanel. */
function fatal(err) {
    statusPanel.update({ camera: 'Error', ar: 'Stopped', marker: '—' });
    errorPanel.show(err);
}

window.addEventListener('error', (e) => {
    if (e && e.error) fatal(e.error);
});
window.addEventListener('unhandledrejection', (e) => {
    fatal(e.reason || new Error('Unhandled promise rejection'));
});

document.addEventListener('DOMContentLoaded', async () => {
    try {
        await waitForGlobals();
    } catch (err) {
        fatal(err);
        return;
    }

    // Decide whether to show the Start button.
    if (needsUserGesture()) {
        // Hide loading, show Start.
        setOverlayVisible('loading-overlay', false);
        setOverlayVisible('start-overlay', true);

        const btn = document.getElementById('start-button');
        if (btn) {
            btn.addEventListener('click', async () => {
                setOverlayVisible('start-overlay', false);
                setOverlayVisible('loading-overlay', true);
                await launchAr();
            }, { once: true });
        }
    } else {
        // Desktop / permissive context: just launch.
        await launchAr();
    }
});

async function launchAr() {
    const loadingText = document.getElementById('loading-text');
    if (loadingText) loadingText.textContent = 'Requesting camera access…';

    const app = new ArApp({
        ...APP_CONFIG,
        onStatus:      (s) => statusPanel.update(s),
        onError:       (e) => fatal(e),
        onMarkerFound: ({ name }) => {
            console.log('[AR] Marker found:', name);
        },
        onMarkerLost: ({ name }) => {
            console.log('[AR] Marker lost:', name);
        },
    });

    try {
        await app.start();
        // Smooth fade-out of the loading overlay once AR is running.
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.style.transition = 'opacity 0.35s ease';
            overlay.style.opacity = '0';
            setTimeout(() => setOverlayVisible('loading-overlay', false), 380);
        }
    } catch (err) {
        // ArApp.start() already calls onError, but be explicit for direct throws.
        fatal(err);
    }

    // Stop AR cleanly when the page is being torn down.
    window.addEventListener('pagehide', () => {
        try { app.stop(); } catch (_) { /* noop */ }
    });
}
