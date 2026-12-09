/** Project annotations of the fixture: a story renders a label, in a `<span>`. */
export default {
    adapter: {
        render: (args) => args.label,
        mount: (label, canvasElement) => {
            const element = document.createElement('span');
            element.textContent = label;
            element.style.font = '16px monospace';
            canvasElement.append(element);
            return () => element.remove();
        },
    },
    decorators: [(story) => `(${story()})`],
};
