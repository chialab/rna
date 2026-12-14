import { ColorMatrix } from './color-matrix.js';
import { DesignToken } from './design-token.js';
import { Token } from './token.js';
import { TokenGrid } from './token-grid.js';
import { TokenTable } from './token-table.js';
import { TokenViewSwitch } from './view.js';
import './style.css';

/**
 * @import { Theme } from 'vitepress'
 */

export { ColorMatrix, DesignToken, Token, TokenGrid, TokenTable, TokenViewSwitch };

/**
 * Register the components of the design tokens. A theme calls it in its own `enhanceApp`.
 * @type {NonNullable<Theme['enhanceApp']>}
 */
export function enhanceApp({ app }) {
    app.component('ColorMatrix', ColorMatrix);
    app.component('DesignToken', DesignToken);
    app.component('Token', Token);
    app.component('TokenGrid', TokenGrid);
    app.component('TokenTable', TokenTable);
    app.component('TokenViewSwitch', TokenViewSwitch);
}
