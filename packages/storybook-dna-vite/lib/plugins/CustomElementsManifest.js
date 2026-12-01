/**
 * @import { Plugin } from 'vite';
 * @import { Plugin as AnalyzerPlugin, SourceFile } from '@chialab/cem-analyzer';
 * @import { CustomElement } from 'custom-elements-manifest/schema';
 * @import { Package } from 'custom-elements-manifest';
 */
import { createSourceFile as createSourceFileFallback, generate } from '@chialab/cem-analyzer';
import MagicString from 'magic-string';
import { createFilter } from 'vite';
import { collectTagNames, loadManifests, mergeManifests, VIRTUAL_MANIFEST_ID } from '../custom-elements-manifest.js';

/**
 * @typedef {{ include?: string | RegExp | string[] | RegExp[]; exclude?: string | RegExp | string[] | RegExp[]; renderer: string; plugins?: AnalyzerPlugin[]; manifestPaths?: string[]; }} CustomElementsManifestOptions
 */

/**
 * @type {Map<string, Promise<unknown>>}
 */
const importCache = new Map();

/**
 * Attempts to dynamically import a module and returns null if the module is not found.
 * @param {string} moduleName The name of the module to import.
 * @returns {Promise<unknown>} The imported module or null if not found.
 */
async function tryImport(moduleName) {
    const loadPromise =
        importCache.get(moduleName) ||
        import(moduleName).catch((err) => {
            if (/** @type {{ code?: string }} */ (err).code === 'ERR_MODULE_NOT_FOUND') {
                return null;
            }
            throw err;
        });
    importCache.set(moduleName, loadPromise);
    return await loadPromise;
}

/**
 * Creates a SourceFile from the given code and identifier.
 * @param {string} id The identifier (file path) of the source code.
 * @param {string} code The source code to create the SourceFile from.
 * @returns {Promise<SourceFile>} The created SourceFile.
 */
async function createSourceFile(id, code) {
    const rolldown = /** @type {typeof import('rolldown/utils') | null} */ (await tryImport('rolldown/utils'));
    if (rolldown?.parse) {
        const { program, comments } = await rolldown.parse(id, code);
        return {
            fileName: id,
            program,
            comments,
        };
    }

    return createSourceFileFallback(id, code);
}

/**
 * A Vite plugin that provides the Custom Elements Manifest to the preview.
 *
 * - The manifest files (`manifestPaths`) are loaded and registered by a virtual module, which is a preview annotation.
 * - The custom elements that are not declared by those files are analyzed from their sources, and registered by the
 *   modules that define them. This keeps the docs working during the development, when the manifest files have not
 *   been built yet.
 * @param {CustomElementsManifestOptions} options
 * @returns {Plugin}
 */
export default function customElementsManifestPlugin(options) {
    const filter = createFilter(options.include || /\.(m?ts|[jt]sx)$/, options.exclude);
    const manifestPaths = options.manifestPaths ?? [];
    /** @type {Package[]} */
    let manifests = [];
    /** @type {Set<string>} */
    let declaredTagNames = new Set();
    const loadFiles = async () => {
        manifests = await loadManifests(manifestPaths);
        declaredTagNames = collectTagNames(manifests);
    };

    return {
        name: 'vite:storybook-cem',

        enforce: 'pre',

        async buildStart() {
            await loadFiles();
        },

        resolveId(id) {
            if (id === VIRTUAL_MANIFEST_ID) {
                return `\0${VIRTUAL_MANIFEST_ID}`;
            }
        },

        load(id) {
            if (id !== `\0${VIRTUAL_MANIFEST_ID}`) {
                return;
            }

            const manifest = mergeManifests(manifests);

            return `import { registerCustomElementsManifest } from '${options.renderer}/custom-elements-manifest';
${manifest ? `registerCustomElementsManifest(${JSON.stringify(manifest)});` : ''}
export {};
`;
        },

        configureServer(server) {
            if (!manifestPaths.length) {
                return;
            }

            server.watcher.add(manifestPaths);
            server.watcher.on('change', async (file) => {
                if (!manifestPaths.includes(file)) {
                    return;
                }

                await loadFiles();
                const mod = server.moduleGraph.getModuleById(`\0${VIRTUAL_MANIFEST_ID}`);
                if (mod) {
                    server.moduleGraph.invalidateModule(mod);
                }
                server.ws.send({ type: 'full-reload' });
            });
        },

        transform: {
            filter: {
                id: /(?<!\.d)\.(m?ts|[jt]sx)$/,
            },
            async handler(code, id) {
                if (!filter(id)) {
                    return;
                }

                const sourceFile = await createSourceFile(id, code);
                const customElementsManifest = await generate([sourceFile], {
                    plugins: options.plugins,
                    resolve: this.resolve
                        ? async (source, importer) => {
                              return (await this.resolve(source, importer))?.id || null;
                          }
                        : undefined,
                    thirdPartyManifests: manifests,
                });

                if (!customElementsManifest.modules) {
                    return;
                }

                // The manifest files win over the analysis of the sources.
                for (const mod of customElementsManifest.modules) {
                    mod.declarations = mod.declarations?.filter(
                        (decl) => !declaredTagNames.has(/** @type {CustomElement} */ (decl).tagName ?? '')
                    );
                }
                if (!customElementsManifest.modules.some((mod) => mod.declarations?.length)) {
                    return;
                }

                const declarations = customElementsManifest.modules.flatMap((mod) => mod.declarations ?? []);
                const customElements = /** @type {CustomElement[]} */ (
                    declarations.filter(
                        (decl) =>
                            /** @type {CustomElement} */ (decl).customElement &&
                            /** @type {CustomElement} */ (decl).attributes &&
                            /** @type {CustomElement} */ (decl).members
                    )
                );

                customElements.forEach((decl) => {
                    decl.attributes?.forEach((attr) => {
                        const member = decl.members?.find((m) => m.name === attr.fieldName);
                        if (!member) {
                            return;
                        }

                        attr.type = undefined;
                        attr.default = undefined;
                    });
                });

                const output = new MagicString(code);
                output.prepend(
                    `import { registerCustomElementsManifest as __registerCustomElementsManifest } from '${options.renderer}/custom-elements-manifest';\n`
                );
                output.append(`\n;__registerCustomElementsManifest(${JSON.stringify(customElementsManifest)});`);

                return {
                    code: output.toString(),
                    map: output.generateMap(),
                };
            },
        },
    };
}

/**
 * A Vite plugin that makes the preview import the virtual module which registers the manifests.
 *
 * With CSF Factories (CSF 4) Storybook imports the preview file only, and ignores the preview annotations
 * provided by the presets: the import is added to the preview file itself.
 * @param {string | undefined} previewFile The path of the preview file.
 * @returns {Plugin}
 */
export function customElementsManifestPreviewPlugin(previewFile) {
    const normalizedPreviewFile = previewFile?.replace(/\\/g, '/');

    return {
        name: 'vite:storybook-cem-preview',

        enforce: 'pre',

        transform(code, id) {
            if (!normalizedPreviewFile || id.split('?')[0].replace(/\\/g, '/') !== normalizedPreviewFile) {
                return;
            }

            const output = new MagicString(code);
            output.prepend(`import '${VIRTUAL_MANIFEST_ID}';\n`);

            return {
                code: output.toString(),
                map: output.generateMap({ hires: true }),
            };
        },
    };
}
