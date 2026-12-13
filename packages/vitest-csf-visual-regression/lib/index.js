/* global document, HTMLIFrameElement */
/// <reference lib="dom" />
/// <reference types="vitest/config" />
/// <reference types="@vitest/browser-playwright" />

import { resolve } from 'node:path';
import MagicString from 'magic-string';
import { createFilter, normalizePath } from 'vite';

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
 * @property {string} [project] - The module of the project annotations of `@chialab/vite-plugin-csf` (its default export): the stories are composed with them and rendered by their adapter, without Storybook. `framework` is ignored. Without it, when the config has the plugin of `@chialab/vite-plugin-csf`, the project annotations are the ones of its `virtual:csf/project` module.
 * @property {string} [framework='@storybook/react'] - The Storybook framework to use, without `project` and without the plugin of `@chialab/vite-plugin-csf`
 * @property {FilterPattern} [include] - Files to include. Default: the stories modules of the index of the plugin of `@chialab/vite-plugin-csf` of the config (its `stories` globs), or `['**\/*.stories.{js,jsx,ts,tsx}']` without it
 * @property {FilterPattern} [exclude] - Files to exclude
 * @property {string} [previewFile] - Preview file path: with `project`, more project annotations (its default export or its named exports), whose decorators come after the ones of the project
 * @property {number} [networkIdleTimeout=10000] - Network idle timeout in milliseconds
 * @property {string | number} [padding='10px'] - Default padding for canvas element
 */

/** The stories modules to transform without the `include` option and without the plugin of `@chialab/vite-plugin-csf`. */
const DEFAULT_INCLUDE = ['**/*.stories.{js,jsx,ts,tsx}'];

/** The module of the project annotations of the plugin of `@chialab/vite-plugin-csf`. */
const CSF_PROJECT = 'virtual:csf/project';

/** The name of the plugin of `@chialab/vite-plugin-csf`. */
const CSF_PLUGIN = 'vite-plugin-csf';

/**
 * The plugin of `@chialab/vite-plugin-csf` of a config, also in nested lists of plugins.
 * @param {import('vite').PluginOption[] | undefined} plugins
 * @returns {{ api?: { project?: string; root?: () => string; index?: () => { importPaths: string[] } } } | undefined}
 */
function csfPluginOf(plugins = []) {
    for (const plugin of plugins) {
        const found = Array.isArray(plugin)
            ? csfPluginOf(plugin)
            : plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === CSF_PLUGIN
              ? /** @type {{ api?: { project?: string; index?: () => { importPaths: string[] } } }} */ (plugin)
              : undefined;
        if (found) {
            return found;
        }
    }
    return undefined;
}

/**
 * Creates a Vite plugin for CSF visual regression testing
 * @param {PluginOptions} options - Plugin configuration options
 * @returns {Plugin} Vite plugin
 */
export default function csfVisualRegressionPlugin({
    project,
    framework = '@storybook/react',
    include,
    exclude,
    previewFile,
    networkIdleTimeout = 10_000,
    padding = '10px',
}) {
    /** The stories modules to transform: the `include` option, or the ones of the index of the plugin of the config. */
    let filter = createFilter(include ?? DEFAULT_INCLUDE, exclude);
    /**
     * Where the stories of `@chialab/vite-plugin-csf` take their project annotations from: the `project` module, or
     * `virtual:csf/project` of the plugin of `@chialab/vite-plugin-csf` of the config. Without both, the stories are
     * the ones of Storybook.
     * @type {string | undefined}
     */
    let projectModule = project;

    return {
        name: 'csf-visual-regression-plugin',
        enforce: 'pre',
        apply: (config, { mode }) => mode === 'test',
        config(config) {
            const csf = csfPluginOf(config.plugins);
            if (csf && !project) {
                projectModule = CSF_PROJECT;
            }
            const index = csf?.api?.index;
            if (index && !include) {
                // The stories modules of the index of the plugin of `@chialab/vite-plugin-csf`, from its root (the one of
                // Vite, without its `root` option): the index is built again after a change of a stories module.
                const excluded = createFilter(null, exclude);
                const root = () => csf.api?.root?.() ?? resolve(config.root ?? process.cwd());
                /** @type {string[] | undefined} */
                let importPaths;
                /** @type {Set<string>} */
                let files = new Set();
                filter = (id) => {
                    const current = index().importPaths;
                    if (current !== importPaths) {
                        importPaths = current;
                        files = new Set(current.map((path) => normalizePath(resolve(root(), path.slice(1)))));
                    }
                    const file = normalizePath(String(id).split('?')[0] ?? '');
                    return files.has(file) && excluded(file);
                };
            }
            // The module of the project annotations of the plugin of the config, to optimize its dependencies.
            const projectFile = project ?? (projectModule === CSF_PROJECT ? csf?.api?.project : undefined);
            config.optimizeDeps ??= {};
            config.optimizeDeps.include ??= [];
            config.optimizeDeps.include.push(
                '@chialab/vitest-csf-visual-regression/client',
                ...(projectModule ? ['@chialab/vite-plugin-csf'] : ['react/jsx-dev-runtime', framework])
            );
            if (projectFile || previewFile) {
                config.optimizeDeps.entries ??= [];
                config.optimizeDeps.entries = [
                    ...(Array.isArray(config.optimizeDeps.entries)
                        ? config.optimizeDeps.entries
                        : [config.optimizeDeps.entries]),
                    ...[projectFile, previewFile].filter((file) => file !== undefined),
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
            magic.append(
                testCode({ fileName, project: projectModule, framework, previewFile, networkIdleTimeout, padding })
            );

            return {
                code: magic.toString(),
                map: magic.generateMap({ hires: true }),
            };
        },
    };
}

/**
 * The imports of the test code that prepare the rendering of the stories, and the `renderStory(exportName, story,
 * canvasElement)` function that renders one of them, `meta` (the annotations of the meta of the module), `inputOf(story)`
 * (the annotations of a story) and `isStory(exportName, story)`.
 * @param {{ project?: string, framework: string, previewFile?: string, fileName: string }} options
 * @returns {string}
 */
function renderCode({ project, framework, previewFile, fileName }) {
    const preview = previewFile ? `const previewAnnotations = await import(${JSON.stringify(previewFile)});` : '';
    if (project) {
        // The stories of @chialab/vite-plugin-csf: composed with their meta and the project annotations, rendered by
        // the adapter of the project. The stories of CSF 4 (created with `meta.story()`) are composed with the
        // annotations of the preview of their meta, which replace the ones of the project.
        return `
    const { composeStory, composeStories, isPreview, isStory: isFactoryStory, metaOf, mergeParameters, previewOf } = await import('@chialab/vite-plugin-csf');
    ${
        project === CSF_PROJECT
            ? `// The project annotations of the plugin of @chialab/vite-plugin-csf of the config.
    const { project: projectModule } = await import(${JSON.stringify(CSF_PROJECT)});`
            : `const { default: projectModule } = await import(${JSON.stringify(project)});`
    }
    // The project can be a preview (created by definePreview), like the one the stories of CSF 4 are created from.
    const projectAnnotations = isPreview(projectModule) ? projectModule.input : projectModule;
    ${preview}
    const { default: previewDefault, ...previewExports } = ${previewFile ? 'previewAnnotations' : '{}'};
    const preview = previewDefault ?? previewExports;
    // The annotations of the preview are combined with the ones of the project (or of the preview of the story), as
    // Storybook combines the project annotations: the args and the argTypes and parameters (deeply) are merged, the lists
    // are concatenated.
    const combine = (base) => ({
        ...base,
        ...preview,
        args: { ...base.args, ...preview.args },
        argTypes: mergeParameters(base.argTypes, preview.argTypes),
        parameters: mergeParameters(base.parameters, preview.parameters),
        decorators: [...(base.decorators ?? []), ...(preview.decorators ?? [])],
        loaders: [...(base.loaders ?? []), ...(preview.loaders ?? [])],
        tags: [...(base.tags ?? []), ...(preview.tags ?? [])],
    });
    const factoryPreview = previewOf(stories);
    if (factoryPreview && stories.default) {
        throw new Error(${JSON.stringify(`${fileName}: the module has a default export and stories created with meta.story(): it is CSF 3 or CSF 4, not both.`)});
    }
    const annotations = combine(factoryPreview ? factoryPreview.input : projectAnnotations);
    const projectTags = annotations.tags;
    const meta = metaOf(stories) ?? {};
    const factoryStories = factoryPreview ? composeStories(stories, projectAnnotations, { transformProject: combine }) : undefined;
    const isStory = (exportName, story) => factoryStories
        ? Object.hasOwn(factoryStories, exportName)
        : exportName !== 'default' && !exportName.startsWith('__') && !!story && typeof story === 'object';
    // The annotations of a story: the ones of its object in CSF 3, the ones it was created with in CSF 4.
    const inputOf = (story) => factoryStories && isFactoryStory(story) ? story.input : story;
    const renderStory = (exportName, story, canvasElement) => factoryStories
        ? factoryStories[exportName].run({ canvasElement })
        : composeStory(exportName, story, meta, annotations).run({ canvasElement });
    const setup = async () => {};`;
    }
    return `
    const framework = await import(${JSON.stringify(framework)});
    ${preview}

    // Restore original expect in globalThis after storybook patches it.
    Object.defineProperty(globalThis, Symbol.for('expect-global'), {
        value: expect,
    });

    const projectTags = ${previewFile ? '(previewAnnotations.default ?? previewAnnotations).tags ?? []' : '[]'};
    const meta = stories.default ?? {};
    const inputOf = (story) => story;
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
    ${renderCode({ project, framework, previewFile, fileName })}

    beforeAll(async () => {
        await setup();
    });

    describe(meta.component ?? ${JSON.stringify(fileName)}, () => {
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

        // The exports that are stories for Storybook: \`includeStories\` and \`excludeStories\` of the meta.
        const matches = (exportName, pattern) => Array.isArray(pattern) ? pattern.includes(exportName) : !!exportName.match(pattern);
        // The tags of a story, combined as Storybook does: its default tags, then the ones of the project, of the meta
        // and of the story, where \`!tag\` removes a tag.
        const tagsOf = (story) =>
            ['dev', 'test', ...projectTags, ...(meta.tags ?? []), ...(inputOf(story).tags ?? [])].reduce((tags, tag) => {
                if (tag.startsWith('!')) {
                    tags.delete(tag.slice(1));
                } else {
                    tags.add(tag);
                }
                return tags;
            }, new Set());
        const isTested = (exportName, story) =>
            (!meta.includeStories || matches(exportName, meta.includeStories)) &&
            (!meta.excludeStories || !matches(exportName, meta.excludeStories)) &&
            tagsOf(story).has('test');

        for (const storyName in stories) {
            const story = stories[storyName];
            if (!isStory(storyName, story) || !isTested(storyName, story)) {
                continue;
            }
            // The options of the meta are the defaults of the ones of its stories.
            const input = inputOf(story);
            const options = { ...meta.visualRegression, ...input.visualRegression };
            if (meta.visualRegression?.mock && input.visualRegression?.mock) {
                options.mock = { ...meta.visualRegression.mock, ...input.visualRegression.mock };
            }

            test(input.name ?? storyName, async () => {
                if (options.mock) {
                    if (options.mock.date) {
                        vi.useFakeTimers({
                            toFake: ['Date'],
                        });
                        vi.setSystemTime(options.mock.date);
                    }
                    if (options.mock.random) {
                        vi.useFakeRandom(options.mock.random === true ? undefined : options.mock.random);
                    }
                    if ('geolocation' in options.mock) {
                        vi.useFakeGeolocation(options.mock.geolocation);
                    }
                }
                if (options.width) {
                    canvasElement.style.width = typeof options.width === 'number' ? options.width + 'px' : options.width;
                }
                if (options.height) {
                    canvasElement.style.height = typeof options.height === 'number' ? options.height + 'px' : options.height;
                }
                if (options.padding) {
                    canvasElement.style.padding = typeof options.padding === 'number' ? options.padding + 'px' : options.padding;
                }

                await options.beforeRender?.({ canvasElement, page, commands, userEvent, vi });
                const rendered = await renderStory(storyName, story, canvasElement);
                cleanup = typeof rendered === 'function' ? rendered : undefined;
                await commands._csfVisualRegressionWaitLoad({ timeout: ${networkIdleTimeout} });
                await options.afterRender?.({ canvasElement, page, commands, userEvent, vi });
                await commands._csfVisualRegressionSetSize();
                await expect(page.elementLocator(canvasElement)).toMatchScreenshot(options);
            });
        }
    });
}
`;
}
