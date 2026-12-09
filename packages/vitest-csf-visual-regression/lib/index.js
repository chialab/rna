/* global document, HTMLIFrameElement */
/// <reference lib="dom" />
/// <reference types="vitest/config" />
/// <reference types="@vitest/browser-playwright" />
import MagicString from 'magic-string';
import { createFilter } from 'vite';

/**
 * @typedef {import('vite').FilterPattern} FilterPattern
 * @typedef {import('vite').Plugin} Plugin
 * @typedef {import('vitest/browser').BrowserCommands} BrowserCommands
 * @typedef {import('vitest/browser').BrowserPage} BrowserPage
 * @typedef {import('vitest/browser').UserEvent} UserEvent
 * @typedef {import('vitest/node').BrowserConfigOptions} BrowserConfigOptions
 * @typedef {import('./client').VisualRegressionVitestUtils} VisualRegressionVitestUtils
 */

/**
 * @typedef {Exclude<Exclude<BrowserConfigOptions['expect'], undefined>['toMatchScreenshot'], undefined>} ScreenshotOptions
 */

/**
 * @typedef {Object} MockOptions
 * @property {Date} [date] - Date to mock before rendering the story. Uses vi.setSystemTime internally.
 * @property {boolean | number[]} [random] - Random values to mock before rendering the story. If true, uses a fixed sequence of values. If an array of numbers is provided, uses those numbers as the sequence of random values.
 * @property {{accuracy: number, altitude: number | null, altitudeAccuracy: number | null, heading: number | null, latitude: number, longitude: number, speed: number | null} | null} [geolocation] - Geolocation position to mock before rendering the story. If null, it will simulate a geolocation error.
 */

/**
 * @typedef {Object} RenderContext
 * @property {HTMLElement} canvasElement
 * @property {BrowserPage} page
 * @property {BrowserCommands} commands
 * @property {UserEvent} userEvent
 * @property {VisualRegressionVitestUtils} vi
 */

/**
 * @typedef {ScreenshotOptions & {
 *   width?: string | number,
 *   height?: string | number,
 *   padding?: string | number,
 *   mock?: MockOptions,
 *   beforeRender?: (context: RenderContext) => Promise<void> | void,
 *   afterRender?: (context: RenderContext) => Promise<void> | void
 * }} CsfVisualRegressionParams
 */

/**
 * @typedef {Object} PluginOptions
 * @property {string} [project] - The module of the project annotations of `@chialab/vite-plugin-csf` (its default export): the stories are composed with them and rendered by their adapter, without Storybook. `framework` is ignored.
 * @property {string} [framework='@storybook/react'] - The Storybook framework to use, without `project`
 * @property {FilterPattern} [include=['**\/*.stories.{js,jsx,ts,tsx}']] - Files to include
 * @property {FilterPattern} [exclude] - Files to exclude
 * @property {string} [previewFile] - Preview file path: with `project`, more project annotations (its default export or its named exports), whose decorators come after the ones of the project
 * @property {number} [networkIdleTimeout=10000] - Network idle timeout in milliseconds
 * @property {string | number} [padding='10px'] - Default padding for canvas element
 */

/**
 * Creates a Vite plugin for CSF visual regression testing
 * @param {PluginOptions} options - Plugin configuration options
 * @returns {Plugin} Vite plugin
 */
export default function csfVisualRegressionPlugin({
    project,
    framework = '@storybook/react',
    include = ['**/*.stories.{js,jsx,ts,tsx}'],
    exclude,
    previewFile,
    networkIdleTimeout = 10_000,
    padding = '10px',
}) {
    const filter = createFilter(include, exclude);

    return {
        name: 'csf-visual-regression-plugin',
        enforce: 'pre',
        apply: (config, { mode }) => mode === 'test',
        config(config) {
            config.optimizeDeps ??= {};
            config.optimizeDeps.include ??= [];
            config.optimizeDeps.include.push(
                '@chialab/vitest-csf-visual-regression/client',
                ...(project ? ['@chialab/vite-plugin-csf'] : ['react/jsx-dev-runtime', framework])
            );
            if (project || previewFile) {
                config.optimizeDeps.entries ??= [];
                config.optimizeDeps.entries = [
                    ...(Array.isArray(config.optimizeDeps.entries)
                        ? config.optimizeDeps.entries
                        : [config.optimizeDeps.entries]),
                    ...[project, previewFile].filter((file) => file !== undefined),
                ];
            }

            config.test ??= {};
            config.test.browser ??= {};
            config.test.browser.commands ??= {};
            config.test.browser.commands._csfVisualRegressionWaitLoad = async ({ provider, frame }, options) => {
                if (provider.name === 'playwright') {
                    const iframe = await frame();
                    await iframe.waitForLoadState('networkidle', {
                        timeout: options.timeout,
                    });
                    await iframe.evaluate(() => {
                        document.getAnimations().forEach((animation) => {
                            animation.pause();
                        });
                    });
                } else {
                    // eslint-disable-next-line no-console
                    console.warn('_csfVisualRegressionWaitLoad command is only implemented for Playwright provider.');
                }
            };
            config.test.browser.commands._csfVisualRegressionSetSize = async ({ provider, page, frame }) => {
                if (provider.name === 'playwright') {
                    const iframe = await frame();
                    const { width, height } = await iframe.evaluate(async () => {
                        const html = document.documentElement;
                        const body = document.body;

                        return {
                            width: Math.max(
                                body.scrollWidth,
                                body.offsetWidth,
                                html.clientWidth,
                                html.scrollWidth,
                                html.offsetWidth
                            ),
                            height: Math.max(
                                body.scrollHeight,
                                body.offsetHeight,
                                html.clientHeight,
                                html.scrollHeight,
                                html.offsetHeight
                            ),
                        };
                    });

                    await page.evaluate(
                        ({ width, height }) => {
                            const iframe = document.querySelector('[data-vitest="true"]');
                            if (iframe instanceof HTMLIFrameElement) {
                                // The size of the frame before the first resize, restored after the test.
                                iframe.dataset.csfVisualRegressionSize ??= JSON.stringify([
                                    iframe.style.width,
                                    iframe.style.height,
                                ]);
                                iframe.style.width = `${width}px`;
                                iframe.style.height = `${height}px`;
                            }
                        },
                        { width, height }
                    );
                } else {
                    // eslint-disable-next-line no-console
                    console.warn('_csfVisualRegressionSetSize command is only implemented for Playwright provider.');
                }
            };

            config.test.browser.commands._csfVisualRegressionResetSize = async ({ provider, page }) => {
                if (provider.name === 'playwright') {
                    await page.evaluate(() => {
                        const iframe = document.querySelector('[data-vitest="true"]');
                        if (iframe instanceof HTMLIFrameElement && iframe.dataset.csfVisualRegressionSize) {
                            const [width, height] = JSON.parse(iframe.dataset.csfVisualRegressionSize);
                            iframe.style.width = width;
                            iframe.style.height = height;
                            delete iframe.dataset.csfVisualRegressionSize;
                        }
                    });
                }
            };

            return config;
        },

        transform(code, id) {
            if (!filter(id)) {
                return null;
            }

            const fileName = /** @type {string} */ (id.split('/').pop());
            const magic = new MagicString(code);
            magic.append(testCode({ fileName, project, framework, previewFile, networkIdleTimeout, padding }));

            return {
                code: magic.toString(),
                map: magic.generateMap({ hires: true }),
            };
        },
    };
}

/**
 * The imports of the test code that prepare the rendering of the stories, and the `renderStory(exportName, story,
 * canvasElement)` function that renders one of them.
 * @param {{ project?: string, framework: string, previewFile?: string }} options
 * @returns {string}
 */
function renderCode({ project, framework, previewFile }) {
    const preview = previewFile ? `const previewAnnotations = await import(${JSON.stringify(previewFile)});` : '';
    if (project) {
        // The stories of @chialab/vite-plugin-csf: composed with their meta and the project annotations, rendered by
        // the adapter of the project.
        return `
    const { composeStory, mergeParameters } = await import('@chialab/vite-plugin-csf');
    const { default: projectAnnotations } = await import(${JSON.stringify(project)});
    ${preview}
    const { default: previewDefault, ...previewExports } = ${previewFile ? 'previewAnnotations' : '{}'};
    const preview = previewDefault ?? previewExports;
    // The annotations of the preview are combined with the ones of the project, as Storybook combines the project
    // annotations: the args and the argTypes and parameters (deeply) are merged, the lists are concatenated.
    const annotations = {
        ...projectAnnotations,
        ...preview,
        args: { ...projectAnnotations.args, ...preview.args },
        argTypes: mergeParameters(projectAnnotations.argTypes, preview.argTypes),
        parameters: mergeParameters(projectAnnotations.parameters, preview.parameters),
        decorators: [...(projectAnnotations.decorators ?? []), ...(preview.decorators ?? [])],
        loaders: [...(projectAnnotations.loaders ?? []), ...(preview.loaders ?? [])],
        tags: [...(projectAnnotations.tags ?? []), ...(preview.tags ?? [])],
    };
    const isStory = (exportName, story) => exportName !== 'default' && !exportName.startsWith('__') && !!story && typeof story === 'object';
    const renderStory = (exportName, story, canvasElement) =>
        composeStory(exportName, story, stories.default ?? {}, annotations).run({ canvasElement });
    const setup = async () => {};`;
    }
    return `
    const framework = await import(${JSON.stringify(framework)});
    ${preview}

    // Restore original expect in globalThis after storybook patches it.
    Object.defineProperty(globalThis, Symbol.for('expect-global'), {
        value: expect,
    });

    const isStory = (exportName, story) => exportName !== 'default' && !!story && typeof story === 'object' && typeof story.render === 'function';
    const renderStory = (exportName, story, canvasElement) => framework.renderStory(story, canvasElement);
    const setup = () => framework.setProjectAnnotations(${previewFile ? '[previewAnnotations]' : '[]'}).beforeAll();`;
}

/**
 * The test code appended to a stories module: a test for every story, which renders it and matches its screenshot.
 * @param {{ fileName: string, project?: string, framework: string, previewFile?: string, networkIdleTimeout: number, padding: string | number }} options
 * @returns {string}
 */
function testCode({ fileName, project, framework, previewFile, networkIdleTimeout, padding }) {
    return `
if (import.meta.vitest && import.meta.url?.includes('browserv')) {
    const { afterEach, beforeEach, beforeAll, describe, expect, test } = import.meta.vitest;
    const { vi } = await import('@chialab/vitest-csf-visual-regression/client');
    const { commands, page, userEvent } = await import('vitest/browser');
    const stories = await import(${JSON.stringify(`./${fileName}`)});
    ${renderCode({ project, framework, previewFile })}

    beforeAll(async () => {
        await setup();
    });

    describe(stories.default?.component ?? ${JSON.stringify(fileName)}, () => {
        let canvasElement;
        let cleanup;
        beforeEach(() => {
            canvasElement = document.createElement('div');
            canvasElement.className = 'csf-visual-regression-root';
            canvasElement.style.position = 'relative';
            canvasElement.style.display = 'block';
            canvasElement.style.width = 'fit-content';
            canvasElement.style.height = 'fit-content';
            canvasElement.style.padding = '${typeof padding === 'number' ? `${padding}px` : padding}';
            document.body.appendChild(canvasElement);
        });
        afterEach(async () => {
            // Unmount the story, with the cleanup of its render.
            await cleanup?.();
            cleanup = undefined;
            canvasElement?.remove();
            vi.useRealTimers();
            vi.useRealRandom();
            vi.useRealGeolocation();
            // The next story renders in the frame of the size of the config, not of the size of this one.
            await commands._csfVisualRegressionResetSize();
        });

        for (const storyName in stories) {
            const story = stories[storyName];
            if (!isStory(storyName, story)) {
                continue;
            }

            test(story.name ?? storyName, async () => {
                if (story.visualRegression?.mock) {
                    if (story.visualRegression.mock?.date) {
                        vi.useFakeTimers({
                            toFake: ['Date'],
                        });
                        vi.setSystemTime(story.visualRegression.mock.date);
                    }
                    if (story.visualRegression.mock.random) {
                        vi.useFakeRandom(story.visualRegression.mock.random === true ? undefined : story.visualRegression.mock.random);
                    }
                    if ('geolocation' in story.visualRegression.mock) {
                        vi.useFakeGeolocation(story.visualRegression.mock.geolocation);
                    }
                }
                if (story.visualRegression?.width) {
                    canvasElement.style.width = typeof story.visualRegression.width === 'number' ? story.visualRegression.width + 'px' : story.visualRegression.width;
                }
                if (story.visualRegression?.height) {
                    canvasElement.style.height = typeof story.visualRegression.height === 'number' ? story.visualRegression.height + 'px' : story.visualRegression.height;
                }
                if (story.visualRegression?.padding) {
                    canvasElement.style.padding = typeof story.visualRegression.padding === 'number' ? story.visualRegression.padding + 'px' : story.visualRegression.padding;
                }

                await story.visualRegression?.beforeRender?.({ canvasElement, page, commands, userEvent, vi });
                const rendered = await renderStory(storyName, story, canvasElement);
                cleanup = typeof rendered === 'function' ? rendered : undefined;
                await commands._csfVisualRegressionWaitLoad({ timeout: ${networkIdleTimeout} });
                await story.visualRegression?.afterRender?.({ canvasElement, page, commands, userEvent, vi });
                await commands._csfVisualRegressionSetSize();
                await expect(page.elementLocator(canvasElement)).toMatchScreenshot(story.visualRegression);
            });
        }
    });
}
`;
}
