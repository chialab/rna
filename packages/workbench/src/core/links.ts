/**
 * Where a link of a docs page opens. The page is in the frame of the shell, so a link without a target would open
 * there: an external site in a new tab (most refuse to be framed), a page of the workbench in the whole window (the
 * shell reads the route), an anchor of the page in the page. `null` keeps the link as it is: anchors of the same page,
 * and other schemes (`mailto:`, `tel:`…).
 */
export function linkTarget(href: string, page: string): '_blank' | '_top' | null {
    let url: URL;
    try {
        url = new URL(href, page);
    } catch {
        return null;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return null;
    }
    const current = new URL(page);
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
    let url: URL;
    try {
        url = new URL(href, page);
    } catch {
        return null;
    }
    const current = new URL(page);
    if (url.origin !== current.origin || url.pathname !== current.pathname || url.search !== current.search) {
        return null;
    }
    try {
        return decodeURIComponent(url.hash.slice(1)) || null;
    } catch {
        return null;
    }
}
