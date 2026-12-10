import { Content } from 'vitepress';
import { defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue';

/** A live story of the site, by its id: `<Story of="…" />` in the markdown of the pages. */
const Story = defineComponent({
    props: { of: { type: String, required: true } },
    setup(props) {
        const element = ref();
        /** @type {(() => Promise<void>) | undefined} */
        let unmount;
        onMounted(async () => {
            // Only in the browser: the stories are not rendered on the server.
            const { mountStory } = await import('@chialab/vite-plugin-csf/page');
            ({ unmount } = await mountStory(props.of, element.value));
        });
        onBeforeUnmount(() => unmount?.());
        return () => h('div', { ref: element, class: 'story', 'data-story': props.of });
    },
});

/** A theme with the content of the pages only, and the `Story` component. */
export default {
    Layout: () => h(Content),
    enhanceApp({ app }) {
        app.component('Story', Story);
    },
};
