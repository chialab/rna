import { storyNameFromExport, toId } from '@chialab/vite-plugin-csf';
import { defineComponent, h } from 'vue';
import { usePageUrl } from './state.js';

/** `<LinkTo kind="Forms/Button" story="Primary">…</LinkTo>`: a link to a docs page, or to a story. */
export default defineComponent({
    name: 'LinkTo',
    props: {
        /** The title of the target. */
        kind: { type: String, required: true },
        /** The export name of the story, or `docs` (the default) for the docs page. */
        story: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const pageUrl = usePageUrl();
        return () => {
            const docs = !props.story || props.story === 'docs';
            const id = toId(props.kind, docs ? 'Docs' : storyNameFromExport(/** @type {string} */ (props.story)));
            return h('a', { href: pageUrl(id) }, slots.default?.());
        };
    },
});
