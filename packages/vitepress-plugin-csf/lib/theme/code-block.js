import { defineComponent, h, shallowRef, watchEffect } from 'vue';

/**
 * @import { HighlighterCore, ThemedToken } from 'shiki/core'
 */

/** @type {Promise<HighlighterCore> | undefined} */
let highlighter;

/**
 * The highlighter of the code blocks known only in the browser: Shiki, with the themes VitePress uses by default.
 */
const loadHighlighter = () => {
    highlighter ??= Promise.all([import('shiki/core'), import('shiki/engine/javascript')]).then(
        ([{ createHighlighterCore }, { createJavaScriptRegexEngine }]) =>
            createHighlighterCore({
                themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
                langs: [import('shiki/langs/html.mjs')],
                engine: createJavaScriptRegexEngine(),
            })
    );
    return highlighter;
};

/**
 * A code block of VitePress, for code known only in the browser: the markup of the code blocks of its markdown, so it
 * has their styles, the label of the language and the copy button, which VitePress handles. The code is highlighted
 * once Shiki is loaded; until then it is plain.
 */
export const CodeBlock = defineComponent({
    name: 'StoryCodeBlock',
    props: {
        code: { type: String, required: true },
        lang: { type: String, required: true },
    },
    setup(props) {
        /** The tokens of the code, by line, with the colors of the light and of the dark theme. */
        const tokens = shallowRef(/** @type {ThemedToken[][] | undefined} */ (undefined));

        watchEffect(async () => {
            const { code, lang } = props;
            try {
                const result = (await loadHighlighter()).codeToTokens(code, {
                    lang,
                    themes: { light: 'github-light', dark: 'github-dark' },
                    defaultColor: false,
                });
                if (code === props.code && lang === props.lang) {
                    tokens.value = result.tokens;
                }
            } catch (error) {
                console.error(error);
                tokens.value = undefined;
            }
        });

        return () => {
            const lines = tokens.value ?? props.code.split('\n').map((content) => [{ content, offset: 0 }]);
            return h('div', { class: `language-${props.lang} vp-adaptive-theme` }, [
                h('button', { type: 'button', title: 'Copy code', class: 'copy' }),
                h('span', { class: 'lang' }, props.lang),
                h('pre', { class: 'shiki shiki-themes github-light github-dark vp-code', tabindex: 0 }, [
                    h(
                        'code',
                        lines.flatMap((line, index) => [
                            index ? '\n' : null,
                            h(
                                'span',
                                { class: 'line' },
                                line.map((token) =>
                                    h('span', { style: /** @type {ThemedToken} */ (token).htmlStyle }, token.content)
                                )
                            ),
                        ])
                    ),
                ]),
            ]);
        };
    },
});
