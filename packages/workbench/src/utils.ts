/**
 * Characters of a JSON string that are not safe in the code of a module: `<` and `>` (a `</script>` when the code ends up
 * in a page) and the separators of lines and paragraphs.
 */
const UNSAFE_CHARS = /[<>\u2028\u2029]/g;

/** A value as a literal of the code of a module: `JSON.stringify`, with the unsafe characters escaped. */
export function literal(value: unknown): string {
    return (JSON.stringify(value) ?? 'undefined').replace(
        UNSAFE_CHARS,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
    );
}

/** Text escaped for the markup of a page. */
export const escapeHtml = (text: string): string => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
