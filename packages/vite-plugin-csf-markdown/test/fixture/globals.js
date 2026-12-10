/** Waits for an element defined later, like the modules that wait for their dependencies. */
const ready = customElements.whenDefined('fixture-late');
customElements.define('fixture-late', class {});

export const defined = await ready.then(() => 'defined');

/** The globals of the pages, while they render. */
export const registry = typeof customElements;
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
