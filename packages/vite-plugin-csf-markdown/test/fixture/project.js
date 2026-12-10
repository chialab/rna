/** Project annotations of the fixture: the stories render markup strings, which are their source. */
export default {
    adapter: {
        render: () => '',
        toSource: (result) => String(result),
        mount: (result, canvasElement) => {
            canvasElement.innerHTML = String(result);
            return () => {
                canvasElement.innerHTML = '';
            };
        },
    },
};
