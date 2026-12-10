import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildToc } from '../src/docs/chrome.ts';

/** The observers created by the page that are still observing. */
const live = new Set<IntersectionObserver>();
const Native = globalThis.IntersectionObserver;

class CountedObserver extends Native {
    observe(target: Element): void {
        live.add(this);
        super.observe(target);
    }

    disconnect(): void {
        live.delete(this);
        super.disconnect();
    }
}

describe('buildToc', () => {
    let root: HTMLElement;
    let nav: HTMLElement;

    beforeEach(() => {
        globalThis.IntersectionObserver = CountedObserver;
        root = document.createElement('article');
        root.innerHTML = '<h2>Install</h2><p>…</p><h2>Usage</h2><p>…</p>';
        nav = document.createElement('nav');
        document.body.append(root, nav);
    });

    afterEach(() => {
        globalThis.IntersectionObserver = Native;
        root.remove();
        nav.remove();
        live.clear();
    });

    it('stops observing the headings once the signal is aborted', () => {
        const controller = new AbortController();
        expect(buildToc(root, nav, controller.signal)).toBe(true);
        expect(live.size).toBe(1);
        controller.abort();
        expect(live.size).toBe(0);
    });

    it('does not observe the headings when the signal is already aborted', () => {
        expect(buildToc(root, nav, AbortSignal.abort())).toBe(true);
        expect(nav.querySelectorAll('a')).toHaveLength(2);
        expect(live.size).toBe(0);
    });
});
