import { patchDefine } from './define.js';
import { watchStyleSheets } from './styles.js';

export { HOT_UPDATE_EVENT } from './define.js';

/**
 * A global flag to install the hot module replacement runtime only once,
 * even when the module is loaded from different urls.
 */
const INSTALLED = Symbol.for('@chialab/hmr-dna');

if (typeof customElements !== 'undefined' && !(/** @type {Record<symbol, unknown>} */ (globalThis)[INSTALLED])) {
    /** @type {Record<symbol, unknown>} */ (globalThis)[INSTALLED] = true;
    patchDefine();
    watchStyleSheets();
}
