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
            .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/g, '-')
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
 * `ButtonWithIcon` → `Button With Icon`, `Story1` → `Story 1`, `with_icon` → `With Icon`: a port of Storybook's
 * `storyNameFromExport` (`toStartCaseStr`), which the ids of the stories are made from.
 * @param {string} exportName
 * @returns {string}
 */
export function storyNameFromExport(exportName) {
    return exportName
        .replace(/[_.-]/g, ' ')
        .replace(/([^\n])([A-Z])([a-z])/g, '$1 $2$3')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/([a-z])([0-9])/gi, '$1 $2')
        .replace(/([0-9])([a-z])/gi, '$1 $2')
        .replace(/(\s|^)(\w)/g, (_, space, char) => `${space}${char.toUpperCase()}`)
        .replace(/ +/g, ' ')
        .trim();
}

/**
 * The id of a story, from the `id` of its meta (or its title) and the name of its export: not from the `name` of the
 * story, as in Storybook.
 * @param {{ id?: string; title: string }} meta
 * @param {string} exportName
 * @returns {string}
 */
export function storyId(meta, exportName) {
    return toId(meta.id ?? meta.title, storyNameFromExport(exportName));
}
