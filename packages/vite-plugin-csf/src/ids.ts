/**
 * Storybook-compatible id generation, so that existing links (`?path=/story/<id>`) keep working.
 */

export function sanitize(value: string): string {
    return (
        value
            .toLowerCase()
            // eslint-disable-next-line no-useless-escape
            .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, '-')
            .replace(/-+/g, '-')
            .replace(/^-+/, '')
            .replace(/-+$/, '')
    );
}

export function toId(title: string, name: string): string {
    return `${sanitize(title)}--${sanitize(name)}`;
}

/** `ButtonWithIcon` → `Button With Icon` (same as Storybook's `storyNameFromExport`). */
export function storyNameFromExport(exportName: string): string {
    return exportName
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .replace(/^./, (c) => c.toUpperCase())
        .trim();
}
