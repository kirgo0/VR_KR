/**
 * ErrorPanel.js
 * -------------
 * Shows a fatal-error overlay with a Reload button. Called from main.js
 * whenever the AR pipeline throws an unrecoverable error.
 */

export class ErrorPanel {
    /**
     * @param {object} [opts]
     * @param {string} [opts.panelId='error-panel']
     * @param {string} [opts.textId='error-text']
     * @param {string} [opts.retryId='error-retry']
     */
    constructor(opts = {}) {
        this.panel  = document.getElementById(opts.panelId || 'error-panel');
        this.textEl = document.getElementById(opts.textId  || 'error-text');
        this.retryEl = document.getElementById(opts.retryId || 'error-retry');

        if (this.retryEl) {
            this.retryEl.addEventListener('click', () => {
                window.location.reload();
            });
        }
    }

    /**
     * Show the panel with a friendly message extracted from the error object.
     * @param {Error|string} err
     */
    show(err) {
        const message = (err && err.message) ? err.message : String(err || 'Unknown error');
        if (this.textEl) this.textEl.textContent = message;
        if (this.panel)  this.panel.classList.remove('hidden');
        // Make sure to log full details for developers.
        console.error('[AR ErrorPanel]', err);
    }

    hide() {
        if (this.panel) this.panel.classList.add('hidden');
    }
}
