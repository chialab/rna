import { entries } from 'virtual:csf/index';
import { globalParams, globalTypes } from 'virtual:vitepress-plugin-csf/config';
import { docsAutoplay, docsHeight, docsInline } from '@chialab/vite-plugin-csf/preview';
import { isMessage, previewUrl } from '@chialab/vite-plugin-csf/protocol';
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { Loader } from './loader.js';
import { previewPage, usePageUrl, useStoryGlobals } from './state.js';

/**
 * @import { ComposedStory } from '@chialab/vite-plugin-csf'
 */

/** The height of the frame of a fullscreen story: it fills the viewport, it has no height of its own. */
const FULLSCREEN_HEIGHT = '480px';

/**
 * `<Story of="…" />`: a story of a docs page (`<Canvas of>` of the MDX), with the link to its page. It is rendered in
 * the page, with the globals of the site, once it gets near the viewport; a story that declares
 * `parameters.docs.story.inline: false` is rendered in a frame, as tall as the story.
 */
export default defineComponent({
    name: 'PreviewStory',
    props: { of: { type: String, required: true } },
    setup(props) {
        const entry = computed(() => entries.find((item) => item.id === props.of));
        const pageUrl = usePageUrl();
        const globals = useStoryGlobals();
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const root = ref();
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const canvas = ref();
        /** @type {import('vue').Ref<HTMLIFrameElement | undefined>} */
        const frame = ref();
        const story = shallowRef(/** @type {ComposedStory | undefined} */ (undefined));
        const error = ref('');
        const frameHeight = ref('');
        const loading = ref(true);
        /** @type {(() => Promise<void>) | undefined} */
        let cleanup;
        /** @type {IntersectionObserver | undefined} */
        let observer;
        let visible = false;

        const unmount = async () => {
            const run = cleanup;
            cleanup = undefined;
            await run?.();
        };

        const mount = async () => {
            const composed = story.value;
            if (!composed || !docsInline(composed.parameters) || !canvas.value || !visible) {
                return;
            }
            await unmount();
            loading.value = true;
            // The `play` functions do not run in the docs, as in Storybook, unless the story asks for it.
            cleanup = await composed.run({
                canvasElement: canvas.value,
                globals: globals.value,
                viewMode: 'docs',
                play: docsAutoplay(composed.parameters),
            });
            loading.value = false;
        };

        /** @param {unknown} reason */
        const fail = (reason) => {
            console.error(reason);
            error.value = `Unable to render the story "${props.of}".`;
            loading.value = false;
        };

        /** @param {MessageEvent} event */
        const onMessage = (event) => {
            if (event.origin !== location.origin || event.source !== frame.value?.contentWindow) {
                return;
            }
            if (isMessage(event.data, 'csf:rendered')) {
                loading.value = false;
            }
            if (isMessage(event.data, 'csf:resize') && !docsHeight(story.value?.parameters)) {
                frameHeight.value =
                    event.data.layout === 'fullscreen' ? FULLSCREEN_HEIGHT : `${Math.ceil(event.data.height)}px`;
            }
        };

        watch(globals, (next, previous) => {
            if (Object.keys(globalParams).some((id) => next[id] !== previous[id])) {
                // The frame reads them on load: its address changes.
                return;
            }
            frame.value?.contentWindow?.postMessage({ type: 'csf:update-globals', globals: next }, location.origin);
            mount().catch(fail);
        });

        onMounted(async () => {
            addEventListener('message', onMessage);
            try {
                // In the browser only: the modules of the stories can need the DOM.
                const { loadStory } = await import('../stories.js');
                story.value = await loadStory(props.of);
                if (!story.value) {
                    error.value = `Unknown story: ${props.of}.`;
                    return;
                }
            } catch (reason) {
                fail(reason);
                return;
            }
            // A page can have a lot of stories: they are rendered once they get near the viewport.
            observer = new IntersectionObserver(
                (items) => {
                    if (items.some((item) => item.isIntersecting)) {
                        observer?.disconnect();
                        visible = true;
                        mount().catch(fail);
                    }
                },
                { rootMargin: '400px' }
            );
            if (root.value) {
                observer.observe(root.value);
            }
        });

        onBeforeUnmount(() => {
            removeEventListener('message', onMessage);
            observer?.disconnect();
            unmount().catch((reason) => console.error(reason));
        });

        return () => {
            const composed = story.value;
            const framed = composed && !docsInline(composed.parameters);
            const name = entry.value?.name ?? props.of;
            const busy = loading.value && !error.value;
            return h(
                'div',
                {
                    ref: root,
                    class: ['vp-csf-canvas', busy && 'vp-csf-loading'],
                    'aria-busy': busy ? 'true' : 'false',
                    'data-story': props.of,
                },
                [
                    h(
                        'div',
                        { class: 'vp-csf-canvas-stage' },
                        error.value
                            ? h('p', { class: 'vp-csf-danger vp-csf-pad' }, error.value)
                            : framed
                              ? h('iframe', {
                                    ref: frame,
                                    class: 'vp-csf-canvas-frame',
                                    title: name,
                                    loading: 'lazy',
                                    src: previewUrl(previewPage(), props.of, {
                                        globals: globals.value,
                                        globalTypes,
                                        globalParams,
                                        embed: true,
                                        viewMode: 'docs',
                                    }),
                                    style: {
                                        height: docsHeight(composed.parameters) ?? (frameHeight.value || undefined),
                                    },
                                })
                              : h('div', {
                                    ref: canvas,
                                    // Out of the styles of the docs, with the `postcssIsolateStyles` of VitePress.
                                    class: 'vp-csf-canvas-story vp-raw',
                                    dir: globals.value.direction,
                                    lang: globals.value.locale,
                                    'data-theme': globals.value.theme,
                                })
                    ),
                    h('a', { class: 'vp-csf-canvas-open', href: pageUrl(props.of) }, `Open ${name}`),
                    busy ? Loader() : null,
                ]
            );
        };
    },
});
