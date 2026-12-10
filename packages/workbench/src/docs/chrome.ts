import { anchorId, isPlainClick, linkTarget } from '../core/links.ts';
import type { Message } from '../core/protocol.ts';
import { anchorHtml, type Heading, tocHtml, uniqueId } from './headings.ts';
import * as styles from './styles.ts';

/**
 * What the docs page adds to the content of an MDX page once rendered: the copy buttons of the code blocks, the
 * "Copy as Markdown" button, the targets of the links, the links to the anchors of the page and the "On this page" list
 * of the headings.
 */

const COPIED_MS = 1500;

const ICONS = {
    copied: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3L13 4.5"/></svg>',
    failed: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>',
};

/** A live region, visually hidden, that tells the screen readers the outcome of a copy. */
let announcer: HTMLElement | undefined;

function announce(message: string): void {
    if (!announcer?.isConnected) {
        announcer = document.createElement('div');
        announcer.className = 'wb:sr-only';
        announcer.setAttribute('role', 'status');
        document.body.append(announcer);
    }
    const region = announcer;
    region.textContent = '';
    requestAnimationFrame(() => {
        region.textContent = message;
    });
}

const timers = new WeakMap<HTMLButtonElement, number>();

/** Show the outcome of a copy on the button (icon, text and `data-state`) for a moment, then restore it. */
function feedback(button: HTMLButtonElement, label: string, ok: boolean): void {
    clearTimeout(timers.get(button));
    const state = ok ? 'copied' : 'failed';
    const text = ok ? 'Copied' : 'Copy failed';
    button.dataset.state = state;
    button.innerHTML = `${ICONS[state]}<span>${text}</span>`;
    announce(text);
    timers.set(
        button,
        window.setTimeout(() => {
            delete button.dataset.state;
            button.textContent = label;
        }, COPIED_MS)
    );
}

async function copy(text: string, button: HTMLButtonElement, label: string): Promise<void> {
    try {
        await navigator.clipboard.writeText(text);
        feedback(button, label, true);
    } catch {
        feedback(button, label, false);
    }
}

/** The base of the copy buttons, with the outcome of a copy (`data-state`). */
const BUTTON =
    'wb:inline-flex wb:cursor-pointer wb:items-center wb:gap-1.5 wb:rounded-lg wb:border wb:font-[inherit] wb:text-xs wb:font-medium wb:transition-colors wb:data-[state=copied]:border-green-600 wb:data-[state=copied]:text-green-700 wb:data-[state=failed]:border-red-600 wb:data-[state=failed]:text-red-700';

function button(className: string, label: string, title: string): HTMLButtonElement {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `${BUTTON} ${className}`;
    element.textContent = label;
    element.title = title;
    return element;
}

/** A box for a `<pre>`, with a button that copies its code. */
export function codeBox(pre: HTMLPreElement): HTMLElement {
    const box = document.createElement('div');
    box.className = 'wb-docs-code wb:group/code wb:relative wb:my-4 wb:[&>pre]:m-0';
    const action = button(
        'wb:absolute wb:top-2 wb:right-2 wb:border-(--wb-code-border) wb:bg-(--wb-code-bg) wb:px-2 wb:py-1 wb:text-(--wb-code-muted) wb:opacity-0 wb:hover:text-(--wb-code-fg) wb:focus-visible:opacity-100 wb:group-hover/code:opacity-100 wb:data-[state]:opacity-100',
        'Copy',
        'Copy the code'
    );
    action.addEventListener('click', () => copy(pre.textContent ?? '', action, 'Copy'));
    pre.replaceWith(box);
    box.append(pre, action);
    return box;
}

/** Put every `<pre>` in a box with a copy button. */
export function decorateCode(root: HTMLElement): void {
    for (const pre of root.querySelectorAll('pre')) {
        if (!pre.parentElement?.classList.contains('wb-docs-code')) {
            codeBox(pre);
        }
    }
}

/**
 * Give the links of the page their target (`linkTarget`): without one they would open in the frame of the shell.
 * The links of the stories and the ones that have a target are left as they are.
 */
export function decorateLinks(root: HTMLElement): void {
    for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href]:not([target])')) {
        if (link.closest('wb-canvas')) {
            continue;
        }
        const target = linkTarget(link.getAttribute('href') as string, location.href);
        if (target) {
            link.target = target;
        }
        if (target === '_blank') {
            link.rel = 'noopener noreferrer';
        }
    }
}

/**
 * Follow a link to an anchor of the page (the anchors of the headings, the "On this page" list, the links of the MDX
 * page) without a new entry in the history of the frame, or Back would navigate the frame instead of the workbench
 * (see the frame of `stage.tsx`): the address of the page is replaced, and the shell is told the new hash, to replace
 * its own. The links of the stories, and the clicks with a modifier key or another button, are left as they are.
 */
export function followAnchor(event: MouseEvent, link: HTMLAnchorElement): void {
    if (
        event.defaultPrevented ||
        !isPlainClick(event) ||
        (link.target && link.target !== '_self') ||
        link.closest('wb-canvas')
    ) {
        return;
    }
    const id = anchorId(link.href, location.href);
    const target = id ? document.getElementById(id) : null;
    if (!target) {
        return;
    }
    event.preventDefault();
    const hash = new URL(link.href).hash;
    history.replaceState(history.state, '', hash);
    target.scrollIntoView();
    if (window.parent !== window) {
        const message: Message<'workbench:hash'> = { type: 'workbench:hash', hash };
        window.parent.postMessage(message, location.origin);
    }
}

/** A "Copy as Markdown" button, that copies the markdown of the page (`docs/<id>.md`, see `export.ts`). */
export function markdownButton(id: string): HTMLElement {
    const bar = document.createElement('div');
    bar.className = 'wb:float-right wb:mt-1 wb:mb-2 wb:ml-4';
    const label = 'Copy as Markdown';
    const action = button(
        'wb:border-zinc-200 wb:bg-white wb:px-3 wb:py-1.5 wb:text-zinc-600 wb:hover:bg-zinc-100 wb:hover:text-zinc-900',
        label,
        'Copy the markdown of this page'
    );
    action.addEventListener('click', async () => {
        try {
            const response = await fetch(`${import.meta.env.BASE_URL}docs/${encodeURIComponent(id)}.md`);
            if (!response.ok) {
                throw new Error(String(response.status));
            }
            await copy(await response.text(), action, label);
        } catch {
            feedback(action, label, false);
        }
    });
    bar.append(action);
    return bar;
}

/**
 * Fill `nav` with the headings (`h2`, `h3`) of `root`, and mark the one being read. The headings get an id and an
 * anchor. With less than two headings the list is empty: returns whether it has items.
 */
export function buildToc(root: HTMLElement, nav: HTMLElement): boolean {
    const used = new Set<string>();
    // The headings of the stories and of the collapsed sections are not part of the page.
    const headings = [...root.querySelectorAll<HTMLHeadingElement>('h2, h3')].filter(
        (heading) => heading.textContent?.trim() && !heading.closest('wb-canvas, details')
    );
    const items: Heading[] = headings.map((heading) => {
        const text = heading.textContent?.trim() ?? '';
        heading.id = uniqueId(text, used, heading.id);
        styles.addClasses(heading, styles.heading);
        heading.insertAdjacentHTML('beforeend', anchorHtml(heading.id));
        return { id: heading.id, level: heading.tagName === 'H3' ? 3 : 2, text };
    });

    nav.innerHTML = tocHtml(items);
    if (!nav.hasChildNodes()) {
        return false;
    }
    const anchors = nav.querySelectorAll('a');
    const links = new Map(headings.map((heading, index) => [heading, anchors[index] as HTMLAnchorElement]));

    // The headings in the reading band: the first one is the current one; when none is, the last one stays.
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    visible.add(entry.target);
                } else {
                    visible.delete(entry.target);
                }
            }
            const current = headings.find((heading) => visible.has(heading));
            if (!current) {
                return;
            }
            for (const [heading, link] of links) {
                if (heading === current) {
                    link.setAttribute('aria-current', 'location');
                } else {
                    link.removeAttribute('aria-current');
                }
            }
        },
        { rootMargin: '0px 0px -75% 0px' }
    );
    for (const heading of headings) {
        observer.observe(heading);
    }
    return true;
}
