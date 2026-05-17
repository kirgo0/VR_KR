/**
 * MarkerLoader.js
 * ---------------
 * Loads marker definitions for AR.js.
 *
 * Browsers cannot list directory contents over HTTP without server-side help,
 * so we use a manifest file at /assets/markers/markers.json. If the manifest
 * is missing or invalid, we fall back to a single hard-coded default marker
 * path (the "Hiro" or user-supplied default `.patt`).
 *
 * Manifest format:
 * {
 *   "markers": [
 *     {
 *       "id":         "parabolic-top",
 *       "name":       "Parabolic Top Marker",
 *       "patternUrl": "./assets/markers/pattern-parabolic-top.patt"
 *     }
 *   ]
 * }
 */

const DEFAULT_MANIFEST_URL = './assets/markers/markers.json';
const FALLBACK_MARKER = {
    id:         'parabolic-top-default',
    name:       'Parabolic Top (default)',
    patternUrl: './assets/markers/pattern-parabolic-top.patt',
};

export class MarkerLoader {
    /**
     * @param {object} [opts]
     * @param {string} [opts.manifestUrl]
     * @param {object} [opts.fallbackMarker]
     */
    constructor(opts = {}) {
        this.manifestUrl    = opts.manifestUrl    || DEFAULT_MANIFEST_URL;
        this.fallbackMarker = opts.fallbackMarker || FALLBACK_MARKER;
        this._usedFallback  = false;
        this._lastError     = null;
    }

    get usedFallback()  { return this._usedFallback; }
    get lastError()     { return this._lastError; }

    /**
     * Attempts to load the manifest. On any failure, returns [fallbackMarker].
     *
     * @returns {Promise<Array<{id:string, name:string, patternUrl:string}>>}
     */
    async load() {
        try {
            // cache: 'no-cache' prevents stale manifests during dev.
            const response = await fetch(this.manifestUrl, { cache: 'no-cache' });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status} when loading ${this.manifestUrl}`);
            }

            const data = await response.json();
            const markers = this._validate(data);

            if (markers.length === 0) {
                throw new Error('Manifest contains no valid markers.');
            }

            this._usedFallback = false;
            return markers;
        } catch (err) {
            this._usedFallback = true;
            this._lastError    = err;
            console.warn('[MarkerLoader] Falling back to default marker:', err.message);
            return [this.fallbackMarker];
        }
    }

    /**
     * @param {*} data raw JSON
     * @returns {Array<object>} validated marker entries
     */
    _validate(data) {
        if (!data || !Array.isArray(data.markers)) return [];

        const valid = [];
        for (const m of data.markers) {
            if (!m || typeof m !== 'object') continue;
            if (typeof m.patternUrl !== 'string' || !m.patternUrl.trim()) continue;

            valid.push({
                id:         typeof m.id === 'string' && m.id    ? m.id   : `marker-${valid.length}`,
                name:       typeof m.name === 'string' && m.name ? m.name : `Marker ${valid.length}`,
                patternUrl: m.patternUrl.trim(),
            });
        }
        return valid;
    }
}
