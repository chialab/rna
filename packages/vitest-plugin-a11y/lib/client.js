/// <reference lib="dom" />
import { inject, test } from 'vitest';
import { commands, server, userEvent } from 'vitest/browser';

/**
 * @typedef {import('./types.js').AccessibilityNode} AccessibilityNode
 * @typedef {import('./types.js').SuccessCriterion} SuccessCriterion
 * @typedef {(context: import('vitest').TestContext) => Promise<void> | void} CriterionTest
 */

/**
 * @typedef {Object} CriterionOptions
 * @property {SuccessCriterion[]} wcag - The success criteria of WCAG 2.2 that it checks, by number (`4.1.2`). Leave it empty for what only the ARIA Authoring Practices recommend: a page that does not do it is less usable, but it is not a WCAG failure.
 */

/**
 * @typedef {CriterionOptions & { reason: string }} ReasonOptions
 */

const context = inject('a11y');
if (!context) {
    throw new Error('@chialab/vitest-plugin-a11y/client needs the plugin of @chialab/vitest-plugin-a11y.');
}

/** The accessibility tree is read from the DevTools protocol, which only Chromium supports. */
const skip = !context.criteria || server.browser !== 'chromium';

const LIVE_REGIONS = '[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"], [role="log"]';

/** @type {MutationObserver | null} */
let observer = null;
/** @type {WeakSet<Element>} */
let knownRegions = new WeakSet();
/** @type {string[]} */
let messages = [];

/**
 * If the screen readers ignore an element: it is hidden, or it is outside of the open modal.
 * @param {Element} element
 * @returns {boolean}
 */
function isUnheard(element) {
    if (element.closest('[aria-hidden="true"], [hidden], [inert]') || !element.checkVisibility()) {
        return true;
    }
    const modals = [...document.querySelectorAll('[aria-modal="true"]')].filter((modal) => modal.checkVisibility());
    return modals.length > 0 && !modals.some((modal) => modal.contains(element));
}

/**
 * Record the messages of the live regions. A region that is added to the page with its text is not a message: the
 * screen readers announce the changes of the regions that they already know.
 * @param {MutationRecord[]} records
 */
function recordMessages(records) {
    for (const { target, type, addedNodes } of records) {
        const region = (target instanceof Element ? target : target.parentElement)?.closest(LIVE_REGIONS);
        if (region && knownRegions.has(region) && !isUnheard(region)) {
            const texts = type === 'characterData' ? [target] : [...addedNodes];
            messages.push(...texts.map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean));
        }
    }
    for (const region of document.querySelectorAll(LIVE_REGIONS)) {
        knownRegions.add(region);
    }
}

/** Forget the messages and listen to the live regions of the page. */
function startListening() {
    stopListening();
    messages = [];
    knownRegions = new WeakSet(document.querySelectorAll(LIVE_REGIONS));
    observer = new MutationObserver(recordMessages);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
}

function stopListening() {
    observer?.disconnect();
    observer = null;
}

/**
 * Run the test of a criterion: it listens to the live regions, and it moves the pointer out of the page at the end, so
 * that it does not hover the elements of the next tests.
 * @param {CriterionTest} run
 * @param {import('vitest').TestContext} testContext
 */
async function runCriterion(run, testContext) {
    startListening();
    try {
        await run(testContext);
    } finally {
        stopListening();
        await commands._a11yResetPointer();
    }
}

/**
 * An accessibility criterion: what a page must do for the people who use a keyboard or a screen reader, written from
 * the specifications (WCAG, ARIA Authoring Practices) and not from what the page does now.
 *
 * Its outcome goes in the table of the docs, with the reporter of `@chialab/vitest-plugin-a11y/reporter`.
 * @param {string} title What the page must do, as a full sentence: it is the row of the table.
 * @param {CriterionOptions} options The success criteria.
 * @param {CriterionTest} run The test.
 */
export function criterion(title, { wcag }, run) {
    test(title, { skip, meta: { criterion: { status: 'passed', wcag } } }, (testContext) =>
        runCriterion(run, testContext)
    );
}

/**
 * A criterion that the page does not meet yet. The test is the one of the right behavior: it must fail, on an
 * assertion. When the page is fixed it does not fail anymore and the run breaks, so that the mark is removed. An error
 * that is not of an assertion breaks the run too: it is the test that is wrong, not the page.
 * @param {string} title What the page must do.
 * @param {ReasonOptions} options The success criteria and what the page does instead.
 * @param {CriterionTest} run The test of the right behavior.
 */
criterion.fails = (title, { wcag, reason }, run) => {
    test(title, { skip, meta: { criterion: { status: 'failed', wcag, reason } } }, async (testContext) => {
        try {
            await runCriterion(run, testContext);
        } catch (error) {
            if (error instanceof Error && error.name === 'AssertionError') {
                return;
            }
            throw error;
        }
        throw new Error('This criterion is met now: replace `criterion.fails` with `criterion`.');
    });
};

/**
 * A criterion that is not tested yet, for example because it needs a real screen reader or a touch screen.
 * @param {string} title What the page must do.
 * @param {ReasonOptions} options The success criteria and what is needed to test it.
 */
criterion.todo = (title, { wcag, reason }) => {
    test.todo(title, { meta: { criterion: { status: 'todo', wcag, reason } } });
};

/** Wait for the renders and the positioning that a command triggers. */
async function settle() {
    for (let i = 0; i < 2; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }
}

/**
 * Press some keys, one after the other, with the real keyboard of the browser.
 * @param {...string} keys `KeyboardEvent.key` names, or combinations joined by `+` (`Shift+Tab`). The space bar is `Space`.
 */
export async function press(...keys) {
    for (const key of keys) {
        await commands._a11yPress(key);
        await settle();
    }
}

/**
 * Type some text in the focused field.
 * @param {string} text
 */
export async function type(text) {
    await userEvent.keyboard(text.replace(/[{[]/g, '$&$&'));
    await settle();
}

/**
 * Click an element with the real pointer of the browser, without dragging.
 * @param {Element} element
 */
export async function click(element) {
    await userEvent.click(element);
    await settle();
}

/**
 * The accessibility tree of the page, in reading order, as the browser exposes it to the assistive technologies.
 * @returns {Promise<AccessibilityNode[]>}
 */
export async function readPage() {
    return commands._a11yTree();
}

/**
 * The element with the focus, as a screen reader announces it: its role, name, description, value and states. With
 * `aria-activedescendant`, `active` is the element that it refers to.
 * @returns {Promise<AccessibilityNode | undefined>}
 */
export async function focused() {
    return (await readPage()).findLast((node) => node.focused);
}

/**
 * All the elements with a role, in reading order.
 * @param {string} role
 * @returns {Promise<AccessibilityNode[]>}
 */
export async function findAll(role) {
    return (await readPage()).filter((node) => node.role === role);
}

/**
 * The first element with a role, and with a name.
 * @param {string} role
 * @param {string} [name] The accessible name.
 * @returns {Promise<AccessibilityNode | undefined>}
 */
export async function find(role, name) {
    return (await findAll(role)).find((node) => name === undefined || node.name === name);
}

/**
 * The messages of the live regions since the start of the criterion, or since the last `clearAnnouncements()`.
 * @returns {string[]}
 */
export function announcements() {
    recordMessages(observer?.takeRecords() ?? []);
    return [...messages];
}

/** Forget the messages of the live regions, for example the ones of the first render. */
export function clearAnnouncements() {
    recordMessages(observer?.takeRecords() ?? []);
    messages = [];
}
