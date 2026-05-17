/**
 * StatusPanel.js
 * --------------
 * Tiny DOM helper that updates the status HUD in the top-left corner.
 * Decoupled from the AR engine so we can plug in any UI (or none) later.
 */

const STATE_CLASSES = ['ok', 'warn', 'error'];

export class StatusPanel {
    /**
     * @param {object} [opts]
     * @param {string} [opts.cameraId='status-camera']
     * @param {string} [opts.arId='status-ar']
     * @param {string} [opts.markerId='status-marker']
     */
    constructor(opts = {}) {
        this.cameraEl = document.getElementById(opts.cameraId || 'status-camera');
        this.arEl     = document.getElementById(opts.arId     || 'status-ar');
        this.markerEl = document.getElementById(opts.markerId || 'status-marker');
    }

    /**
     * Update one or more status fields.
     * @param {{camera?:string, ar?:string, marker?:string}} state
     */
    update(state) {
        if (!state) return;
        if (state.camera !== undefined) this._setText(this.cameraEl, state.camera, this._classifyCamera(state.camera));
        if (state.ar     !== undefined) this._setText(this.arEl,     state.ar,     this._classifyAr(state.ar));
        if (state.marker !== undefined) this._setText(this.markerEl, state.marker, this._classifyMarker(state.marker));
    }

    _setText(el, text, stateClass) {
        if (!el) return;
        el.textContent = text;
        STATE_CLASSES.forEach((c) => el.classList.remove(c));
        if (stateClass) el.classList.add(stateClass);
    }

    _classifyCamera(text) {
        if (/denied|fail|error/i.test(text)) return 'error';
        if (/ready/i.test(text))             return 'ok';
        return 'warn';
    }

    _classifyAr(text) {
        if (/fail|error/i.test(text))        return 'error';
        if (/ready|running/i.test(text))     return 'ok';
        return 'warn';
    }

    _classifyMarker(text) {
        if (/detected/i.test(text))          return 'ok';
        if (/fallback|missing/i.test(text))  return 'warn';
        return 'warn';
    }
}
