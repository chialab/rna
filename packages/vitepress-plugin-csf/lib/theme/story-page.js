import { entries } from 'virtual:csf/index';
import { globalParams, globalTypes, viewports, visions } from 'virtual:vitepress-plugin-csf/config';
import { resolveControls } from '@chialab/vite-plugin-csf';
import { isMessage, parseJsonObject, previewUrl, withQuery } from '@chialab/vite-plugin-csf/protocol';
import { useData, withBase } from 'vitepress';
import { VPButton } from 'vitepress/theme';
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { AccessibilityPanel } from './accessibility.js';
import { CodeBlock } from './code-block.js';
import { renderControls } from './controls.js';
import { Loader } from './loader.js';
import { Section, SectionAction } from './section.js';
import {
    globals,
    hasTool,
    loadPanel,
    PREVIEW_PATH,
    panelCollapsed,
    setGlobal,
    togglePanel,
    useStoryGlobals,
} from './state.js';

/**
 * @import { Args } from '@chialab/vite-plugin-csf'
 * @import { AxeResultMessage, Message, RenderedMessage } from '@chialab/vite-plugin-csf/protocol'
 */

/**
 * A row of the preview tools: a label and a select.
 * @param {{ label: string; value: string | undefined; options: { value: string; label: string }[]; onChange: (value: string) => void; after?: import('vue').VNodeChild }} props
 */
const ToolRow = ({ label, value, options, onChange, after }) => {
    const id = `vp-csf-tool-${label.toLowerCase().replace(/\W+/g, '-')}`;
    return h('div', { class: 'vp-csf-tool' }, [
        h('label', { for: id }, label),
        h(
            'select',
            {
                id,
                class: 'vp-csf-field',
                onChange: (/** @type {Event} */ event) =>
                    onChange(/** @type {HTMLSelectElement} */ (event.target).value),
            },
            options.map((option) =>
                h('option', { value: option.value, selected: option.value === value }, option.label)
            )
        ),
        after,
    ]);
};

/**
 * An icon of a button, of strokes: the button names it with its `aria-label`.
 * @param {import('vue').VNode[]} children
 */
const Icon = (children) =>
    h(
        'svg',
        {
            viewBox: '0 0 24 24',
            width: 18,
            height: 18,
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': 2,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'aria-hidden': 'true',
        },
        children
    );

/** The icon of the tools: three sliders. */
const ToolsIcon = () =>
    Icon([
        h('path', { d: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1' }),
        h('circle', { cx: 15, cy: 6, r: 2 }),
        h('circle', { cx: 9, cy: 12, r: 2 }),
        h('circle', { cx: 17, cy: 18, r: 2 }),
    ]);

/** The icon of a link to a new tab: an arrow out of a box. */
const NewTabIcon = () =>
    Icon([h('path', { d: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5' })]);

/**
 * The page of a story: the story in a frame (sized by the viewport, filtered by the color vision),
 * and the side panel with the preview tools and the globals, the controls, the source and the accessibility
 * check. The args set in the controls are in the address of the page; the globals are for every page.
 * `<StoryPage of="…" />` shows the given story, `<StoryPage />` the one of the page of the dynamic route (its `entry`
 * parameter), in the browser only.
 */
export default defineComponent({
    name: 'StoryPage',
    props: { of: { type: String, default: undefined } },
    setup(props) {
        const { params } = useData();
        /** Whether the page is mounted: the story is shown in the browser only. */
        const mounted = ref(false);
        const id = computed(() => props.of ?? String(params.value?.entry ?? ''));
        const entry = computed(() => entries.find((item) => item.id === id.value));
        const storyGlobals = useStoryGlobals();
        /**
         * The address of the frame, without the base URL (the links of VitePress add it): set once the page is mounted,
         * with the args of its address.
         */
        const framePath = ref('');
        const frameSrc = computed(() => (framePath.value ? withBase(framePath.value) : ''));
        /** @type {import('vue').Ref<HTMLIFrameElement | undefined>} */
        const frame = ref();
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const root = ref();
        /**
         * The distance of the page from the top of the document (the bars of the site): on small screens the page is as
         * tall as the screen less this, so that the panel stays at the bottom of the screen.
         */
        const top = ref(/** @type {number | undefined} */ (undefined));
        const measure = () => {
            if (root.value) {
                top.value = Math.round(root.value.getBoundingClientRect().top + scrollY);
            }
        };
        const viewport = ref('responsive');
        const rotated = ref(false);
        const vision = ref('none');
        /** What the frame rendered: the args, the argTypes and the source. */
        const info = shallowRef(/** @type {RenderedMessage | undefined} */ (undefined));
        const axe = shallowRef(/** @type {AxeResultMessage | 'running' | undefined} */ (undefined));
        /**
         * The args set in the controls: the controls show them over the args the frame reports, which can be older than
         * what the user typed (the frame renders the story again asynchronously).
         */
        const overrides = shallowRef(/** @type {Args} */ ({}));

        /** @param {Message} message */
        const post = (message) => frame.value?.contentWindow?.postMessage(message, location.origin);

        /** Show the story with the current args and globals in a new frame: a new address is a new frame. */
        const load = () => {
            info.value = undefined;
            axe.value = undefined;
            if (!entry.value) {
                framePath.value = '';
                return;
            }
            framePath.value = previewUrl(PREVIEW_PATH, id.value, {
                args: overrides.value,
                globals: storyGlobals.value,
                globalTypes,
                globalParams,
            });
        };

        /** @param {MessageEvent} event */
        const onMessage = (event) => {
            if (event.origin !== location.origin || event.source !== frame.value?.contentWindow) {
                return;
            }
            if (isMessage(event.data, 'csf:rendered') && event.data.id === id.value) {
                info.value = event.data;
            } else if (isMessage(event.data, 'csf:axe-result') && event.data.id === id.value) {
                axe.value = event.data;
            }
        };

        const syncArgs = () => {
            post({ type: 'csf:update-args', args: overrides.value });
            history.replaceState(
                history.state,
                '',
                withQuery(location.pathname, { args: overrides.value }) + location.hash
            );
        };

        /**
         * @param {string} name
         * @param {unknown} value
         */
        const setArg = (name, value) => {
            overrides.value = { ...overrides.value, [name]: value };
            syncArgs();
        };

        watch(storyGlobals, (next, previous) => {
            // A global the stories read from the URL (`globalParams`) applies on load: the frame is loaded again.
            if (Object.keys(globalParams).some((id) => next[id] !== previous[id])) {
                load();
            } else {
                // The story is rendered again with the globals: the result of axe was for the previous render.
                axe.value = undefined;
                post({ type: 'csf:update-globals', globals: next });
            }
        });

        /** Show the story with the args of the address: the ones of the story, back in the history, or none. */
        const show = () => {
            overrides.value = parseJsonObject(new URLSearchParams(location.search).get('args'));
            load();
        };
        watch(id, show);

        onMounted(() => {
            addEventListener('message', onMessage);
            addEventListener('resize', measure);
            loadPanel();
            mounted.value = true;
            show();
            // Once the page is rendered and laid out under the bars of the site.
            requestAnimationFrame(measure);
        });
        onBeforeUnmount(() => {
            removeEventListener('message', onMessage);
            removeEventListener('resize', measure);
        });

        return () => {
            const current = entry.value;
            if (!current) {
                return mounted.value
                    ? h('p', { class: 'vp-csf-pad' }, id.value ? `Unknown story: ${id.value}` : 'No story selected.')
                    : null;
            }
            const args = { ...info.value?.args, ...overrides.value };
            const specs = info.value ? resolveControls(info.value.argTypes, args) : [];
            const source = info.value?.source;
            const preset = viewports.find((item) => item.id === viewport.value);
            const fixed = preset?.width && preset.height;
            const width = fixed ? (rotated.value ? preset.height : preset.width) : undefined;
            const height = fixed ? (rotated.value ? preset.width : preset.height) : undefined;
            const filter = visions.find((item) => item.id === vision.value);

            const collapsed = panelCollapsed.value;
            return h(
                'div',
                {
                    ref: root,
                    class: ['vp-csf-story-page', collapsed && 'vp-csf-story-page-collapsed'],
                    style: top.value === undefined ? undefined : { '--vp-csf-story-top': `${top.value}px` },
                },
                [
                    h('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'vp-csf-filters' }, [
                        ...visions
                            .filter((item) => item.matrix)
                            .map((item) =>
                                h('filter', { id: `vp-csf-${item.id}` }, [
                                    h('feColorMatrix', { type: 'matrix', values: item.matrix }),
                                ])
                            ),
                    ]),
                    h('div', { class: 'vp-csf-story-header' }, [
                        h('h1', { class: 'vp-csf-story-title' }, [
                            h('span', { class: 'vp-csf-muted' }, `${current.title.split('/').join(' / ')} / `),
                            current.name,
                        ]),
                        h('div', { class: 'vp-csf-story-actions' }, [
                            framePath.value &&
                                h(
                                    VPButton,
                                    {
                                        theme: 'alt',
                                        class: 'vp-csf-icon-button',
                                        href: framePath.value,
                                        target: '_blank',
                                        rel: 'noreferrer',
                                        'aria-label': 'Open in a new tab',
                                    },
                                    () => NewTabIcon()
                                ),
                            // The button of VitePress: `brand` while the tools are shown.
                            h(
                                VPButton,
                                {
                                    type: 'button',
                                    theme: collapsed ? 'alt' : 'brand',
                                    class: 'vp-csf-icon-button',
                                    'aria-label': 'Tools',
                                    'aria-pressed': collapsed ? 'false' : 'true',
                                    'aria-controls': 'vp-csf-panel',
                                    onClick: togglePanel,
                                },
                                () => ToolsIcon()
                            ),
                        ]),
                    ]),
                    h('div', { class: ['vp-csf-stage', fixed && 'vp-csf-stage-viewport'] }, [
                        frameSrc.value
                            ? h(
                                  'div',
                                  {
                                      class: [
                                          'vp-csf-frame',
                                          fixed && 'vp-csf-frame-fixed',
                                          !info.value && 'vp-csf-loading',
                                      ],
                                      'aria-busy': info.value ? 'false' : 'true',
                                      style: {
                                          width: width ? `${width}px` : '100%',
                                          // A length also without a viewport, so that the change of size is animated.
                                          height: height ? `${height}px` : '100%',
                                      },
                                  },
                                  [
                                      h('iframe', {
                                          key: frameSrc.value,
                                          ref: frame,
                                          src: frameSrc.value,
                                          title: `Preview of ${current.title} / ${current.name}`,
                                          style: {
                                              filter: filter?.matrix
                                                  ? `url(#vp-csf-${filter.id})`
                                                  : (filter?.css ?? 'none'),
                                          },
                                          // The globals may have changed since the address was made, or the frame was loaded again.
                                          onLoad: () =>
                                              post({ type: 'csf:update-globals', globals: storyGlobals.value }),
                                      }),
                                      info.value ? null : Loader(),
                                  ]
                              )
                            : null,
                    ]),
                    h(
                        'aside',
                        { id: 'vp-csf-panel', class: 'vp-csf-panel', 'aria-label': 'Story tools', hidden: collapsed },
                        [
                            Section({
                                id: 'preview',
                                label: 'Preview',
                                children: h('div', { class: 'vp-csf-tools' }, [
                                    hasTool('viewport') &&
                                        ToolRow({
                                            label: 'Viewport',
                                            value: viewport.value,
                                            options: viewports.map((item) => ({ value: item.id, label: item.label })),
                                            onChange: (value) => {
                                                viewport.value = value;
                                            },
                                            after:
                                                viewport.value === 'responsive'
                                                    ? null
                                                    : h(
                                                          VPButton,
                                                          {
                                                              type: 'button',
                                                              theme: 'alt',
                                                              'aria-pressed': rotated.value ? 'true' : 'false',
                                                              onClick: () => {
                                                                  rotated.value = !rotated.value;
                                                              },
                                                          },
                                                          () => 'Rotate'
                                                      ),
                                        }),
                                    hasTool('vision') &&
                                        ToolRow({
                                            label: 'Vision',
                                            value: vision.value,
                                            options: visions.map((item) => ({ value: item.id, label: item.label })),
                                            onChange: (value) => {
                                                vision.value = value;
                                            },
                                        }),
                                    ...globalTypes
                                        .filter((type) => hasTool(type.id))
                                        .map((type) =>
                                            ToolRow({
                                                label: type.label,
                                                value: globals.value[type.id],
                                                options: type.options,
                                                onChange: (value) => setGlobal(type.id, value),
                                            })
                                        ),
                                ]),
                            }),
                            Section({
                                id: 'controls',
                                label: 'Controls',
                                actions: specs.length
                                    ? SectionAction({
                                          label: 'Reset',
                                          run: () => {
                                              overrides.value = {};
                                              syncArgs();
                                          },
                                      })
                                    : undefined,
                                children: renderControls(specs, args, setArg),
                            }),
                            source
                                ? Section({
                                      id: 'source',
                                      label: 'Source',
                                      // The styles of the code blocks of VitePress are the ones of its docs.
                                      children: h('div', { class: 'vp-csf-source vp-doc' }, [
                                          h(CodeBlock, { code: source, lang: 'html' }),
                                      ]),
                                  })
                                : null,
                            AccessibilityPanel({
                                result: axe.value,
                                onRun: () => {
                                    axe.value = 'running';
                                    post({ type: 'csf:run-axe' });
                                },
                            }),
                        ]
                    ),
                ]
            );
        };
    },
});
