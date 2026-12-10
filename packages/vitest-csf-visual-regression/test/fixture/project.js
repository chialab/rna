/** Project annotations of the fixture: a story renders a label, in a `<span>`. */
export default {
    adapter: {
        render: (args) => args.label,
        mount: (label, canvasElement) => {
            const element = document.createElement('span');
            element.textContent = label;
            element.style.font = '16px monospace';
            canvasElement.append(element);
            // The stories that are mounted: the tests unmount them.
            globalThis.mounted ??= new Set();
            globalThis.mounted.add(element);
            return () => {
                globalThis.mounted.delete(element);
                element.remove();
            };
        },
    },
    // The decorator of the project reads its args; the preview adds its own args and parameters.
    args: { open: '(', close: ')' },
    parameters: { brackets: { close: ']' } },
    decorators: [(story, { args }) => `${args.open}${story()}${args.close}`],
};
