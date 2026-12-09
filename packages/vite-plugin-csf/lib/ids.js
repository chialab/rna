/**
 * Storybook-compatible id generation, so that existing links (`?path=/story/<id>`) keep working.
 */

/**
 * @param {string} value
 * @returns {string}
 */
export function sanitize(value) {
    return (
        value
            .toLowerCase()
            // eslint-disable-next-line no-useless-escape
            .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, '-')
            .replace(/-+/g, '-')
            // The runs of dashes are one dash now: no quantifier, so no backtracking on long runs.
            .replace(/^-|-$/g, '')
    );
}

/**
 * @param {string} title
 * @param {string} name
 * @returns {string}
 */
export function toId(title, name) {
    return `${sanitize(title)}--${sanitize(name)}`;
}

/**
 * `ButtonWithIcon` → `Button With Icon` (same as Storybook's `storyNameFromExport`).
 * @param {string} exportName
 * @returns {string}
 */
export function storyNameFromExport(exportName) {
    return exportName
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .replace(/^./, (c) => c.toUpperCase())
        .trim();
}
