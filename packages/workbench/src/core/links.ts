/** The URL of a link and the one of its page; `null` for an invalid link. */
function parse(href: string, page: string): { url: URL; current: URL } | null {
    try {
        return { url: new URL(href, page), current: new URL(page) };
    } catch {
        return null;
    }
}

/**
 * Where a link of a docs page opens. The page is in the frame of the shell, so a link without a target would open
 * there: an external site in a new tab (most refuse to be framed), a page of the workbench in the whole window (the
 * shell reads the route), an anchor of the page in the page. `null` keeps the link as it is: anchors of the same page,
 * and other schemes (`mailto:`, `tel:`…).
 */
export function linkTarget(href: string, page: string): '_blank' | '_top' | null {
    const parsed = parse(href, page);
    if (!parsed || (parsed.url.protocol !== 'http:' && parsed.url.protocol !== 'https:')) {
        return null;
    }
    const { url, current } = parsed;
    if (url.origin !== current.origin) {
        return '_blank';
    }
    if (url.pathname === current.pathname && url.search === current.search) {
        return null;
    }
    return '_top';
}

/**
 * The id that a link to an anchor of the same page points to (`#usage`, or the URL of the page with a hash), decoded;
 * `null` for the other links.
 */
export function anchorId(href: string, page: string): string | null {
    const parsed = parse(href, page);
    if (!parsed) {
        return null;
    }
    const { url, current } = parsed;
    if (url.origin !== current.origin || url.pathname !== current.pathname || url.search !== current.search) {
        return null;
    }
    try {
        return decodeURIComponent(url.hash.slice(1)) || null;
    } catch {
        return null;
    }
}

/** A click with the main button and no modifier key: the others keep the native behavior of links (new tab, …). */
export const isPlainClick = ({ metaKey, ctrlKey, shiftKey, altKey, button }: MouseEvent): boolean =>
    !metaKey && !ctrlKey && !shiftKey && !altKey && !button;
