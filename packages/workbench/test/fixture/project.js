/** Project annotations of the fixture: the stories render the element of their component, with their args. */
export default {
    adapter: {
        render: (args, { component }) => Object.assign(document.createElement(component), args),
        mount: (element, canvasElement) => {
            canvasElement.append(element);
            return () => element.remove();
        },
        toSource: (element) => element.outerHTML,
    },
};
