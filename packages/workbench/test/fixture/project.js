/**
 * Project annotations of the fixture: a story renders the element of its component with its args. The result is a
 * description of the element, so that the markdown of the docs writes its source in Node, where there is no DOM.
 */
export default {
    adapter: {
        render: (args, { component }) => ({ component, args }),
        mount: ({ component, args }, canvasElement) => {
            const element = Object.assign(document.createElement(component), args);
            canvasElement.append(element);
            return () => element.remove();
        },
        update: ({ args }, canvasElement) => {
            Object.assign(canvasElement.firstElementChild, args);
        },
        toSource: ({ component, args }) =>
            `<${component}${Object.entries(args)
                .map(([name, value]) => ` ${name}="${value}"`)
                .join('')}></${component}>`,
    },
};
