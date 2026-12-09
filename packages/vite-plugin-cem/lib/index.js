/**
 * @import { Module, Package } from 'custom-elements-manifest';
 * @import { SourceFile, Plugin as AnalyzerPlugin } from '@chialab/cem-analyzer';
 * @import { Plugin, FilterPattern } from 'vite';
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { bundle, createSourceFile as createSourceFileFallback } from '@chialab/cem-analyzer';
import { applyInheritance } from '@chialab/cem-analyzer/helpers';
import { globSync } from 'tinyglobby';
import { createFilter } from 'vite';

/**
 * @typedef {((sourceFile: SourceFile) => string | null | void) | Record<string, string> | string} ModulePath
 */

/**
 * @typedef {((customElementManifest: Package) => string | null | void) | string} ModuleReadme
 */

/**
 * @param {SourceFile[]} sourceFiles
 * @param {ModulePath} [modulePath]
 * @return {Record<string, SourceFile[]>}
 */
function groupSourceFiles(sourceFiles, modulePath) {
    /** @type {Record<string, SourceFile[]>} */
    const grouped = {};

    /**
     * @type {((sourceFile: SourceFile) => string | null | void) | null}
     */
    const toPath = modulePath
        ? typeof modulePath === 'function'
            ? modulePath
            : typeof modulePath === 'string'
              ? () => modulePath
              : (sourceFile) => modulePath[sourceFile.fileName]
        : null;

    sourceFiles.forEach((sourceFile) => {
        const path = toPath?.(sourceFile) ?? sourceFile.fileName;
        grouped[path] ??= [];
        grouped[path].push(sourceFile);
    });

    return grouped;
}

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
 * The data of a split module, by tag name.
 * @typedef {(manifest: Package) => Record<string, unknown> | Promise<Record<string, unknown>>} SplitModule
 */

/**
 * @typedef {Object} CemPluginOptions
 * @property {FilterPattern} [include] - A filter pattern to include files for processing.
 * @property {FilterPattern} [exclude] - A filter pattern to exclude files from processing.
 * @property {AnalyzerPlugin[]} [plugins] - An array of plugins to use for processing the source files.
 * @property {string | false} [fileName] - The name of the output Custom Elements Manifest file, or `false` to emit none.
 * @property {ModulePath} [modulePath] - A function or mapping to determine the module path for each source file.
 * @property {ModuleReadme} [moduleReadme] - A function or string to determine the README content for each module.
 * @property {Package[]} [thirdPartyManifests] - An array of third-party Custom Elements Manifests to include in the final output.
 * @property {string[]} [sources] - Globs of the sources to analyze on demand, in dev and in builds, relative to the Vite root. They replace `include` and `exclude`.
 * @property {RegExp} [entrypoint] - With `sources`: the entrypoints of the modules, the first file of a module for the analyzer.
 * @property {(fileName: string, code: string) => boolean} [filter] - With `sources`: which of the files to analyze.
 * @property {(code: string) => string[]} [tagNames] - With `sources`: the tag names a source file defines, read from its text.
 * @property {Record<string, SplitModule>} [split] - With `sources`: virtual modules made of the manifest and split by tag name.
 */

/**
 * @typedef {Object} CemPluginApi
 * @property {() => Promise<Package>} manifest - The Custom Elements Manifest of the `sources`.
 */

/**
 * The modules of the sources, read without analyzing them, in the order of the sources.
 * @typedef {Object} Scan
 * @property {Map<string, { files: { fileName: string; code: string }[]; dependencies: Set<string> }>} modules - Their files (the entrypoint first) and the modules they import, directly or not.
 * @property {Map<string, string>} tags - The module that defines a tag.
 */

/**
 * The analysis of some sources: what is read and analyzed once, for every environment and every page.
 * @typedef {Object} Analysis
 * @property {Scan} scan
 * @property {Map<string, Promise<Module[]>>} modules - The manifest modules of a module of the sources, analyzed once.
 * @property {Map<string, Promise<Package>>} manifests - The manifest of a module and of its dependencies, with the inherited members.
 */

const DEFAULT_ENTRYPOINT = /\/index\.[cm]?[jt]sx?$/;
const TAG_NAMES = /(?:@customElement|customElements\.define|\bdefine)\(\s*['"]([a-z][\w.]*-[\w.-]*)['"]/g;
const IMPORTS = /\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
const ANALYSES = Symbol.for('@chialab/vite-plugin-cem');

/**
 * The analyses of the process, by root and sources. Every Vite config of the process (every environment of a build, a
 * server started by a script) loads its own copy of this module, so the cache lives on `globalThis`: the sources are
 * analyzed once.
 * @type {Map<string, Analysis>}
 */
const analyses = /** @type {{ [ANALYSES]?: Map<string, Analysis> }} */ (globalThis)[ANALYSES] ?? new Map();
/** @type {{ [ANALYSES]?: Map<string, Analysis> }} */ (globalThis)[ANALYSES] = analyses;

/**
 * The tag names in `@customElement('…')`, `customElements.define('…')` and `define('…')`.
 * @param {string} code
 * @returns {string[]}
 */
export function defaultTagNames(code) {
    return [...code.matchAll(TAG_NAMES)].map((match) => /** @type {string} */ (match[1]));
}

/**
 * Large data as `JSON.parse` of a string: much cheaper to parse, for the browser and for Vite, than an object literal.
 * @param {unknown} value
 * @returns {string}
 */
function jsonValue(value) {
    return `JSON.parse(${JSON.stringify(JSON.stringify(value))})`;
}

/**
 * The module path of a source file, from the `modulePath` option.
 * @param {ModulePath | undefined} modulePath
 * @param {string} fileName
 * @returns {string}
 */
function modulePathOf(modulePath, fileName) {
    if (!modulePath) {
        return fileName;
    }
    if (typeof modulePath === 'string') {
        return modulePath;
    }
    if (typeof modulePath === 'function') {
        // The sources are not parsed to group them: the function gets the name of the file only.
        return modulePath(/** @type {SourceFile} */ ({ fileName })) ?? fileName;
    }
    return modulePath[fileName] ?? fileName;
}

/**
 * Generate a Custom Elements Manifest for Vite builds.
 *
 * With `sources`, the sources are analyzed on demand, in dev and in builds, one module (package) at a time and once:
 * the plugin exposes the manifest to other plugins (`api.manifest()`) and the `split` virtual modules, made of the
 * manifest and split by element, so that a page waits only for the modules of its elements. A change of a source in dev
 * discards the analysis: the modules are regenerated on the next load.
 * @param {CemPluginOptions} [options]
 * @returns {Plugin<CemPluginApi>}
 */
export default function cemPlugin({
    include = /\.(j|t)sx?$/,
    exclude,
    plugins = [],
    fileName = 'custom-elements.json',
    modulePath,
    moduleReadme,
    thirdPartyManifests = [],
    sources: sourceGlobs,
    entrypoint = DEFAULT_ENTRYPOINT,
    filter: sourceFilter,
    tagNames = defaultTagNames,
    split = {},
} = {}) {
    /**
     * @type {Set<SourceFile>}
     */
    const sourceFiles = new Set();
    const filter = createFilter(include, exclude);
    let root = process.cwd();
    let command = 'build';

    const key = () => `${root}\n${(sourceGlobs ?? []).join('\n')}`;
    const sources = () => (sourceGlobs ? globSync(sourceGlobs, { cwd: root, absolute: true }) : []);

    /**
     * @returns {Scan}
     */
    const scan = () => {
        /** @type {Scan} */
        const result = { modules: new Map(), tags: new Map() };
        /** @type {Map<string, string[]>} */
        const specifiers = new Map();
        for (const fileName of sources()) {
            const code = readFileSync(fileName, 'utf8');
            if (sourceFilter && !sourceFilter(fileName, code)) {
                continue;
            }
            const path = modulePathOf(modulePath, fileName);
            let module = result.modules.get(path);
            if (!module) {
                module = { files: [], dependencies: new Set() };
                result.modules.set(path, module);
                specifiers.set(path, []);
            }
            module.files[entrypoint.test(fileName) ? 'unshift' : 'push']({ fileName, code });
            specifiers.get(path)?.push(...[...code.matchAll(IMPORTS)].map((match) => /** @type {string} */ (match[1])));
            for (const tag of tagNames(code)) {
                if (!result.tags.has(tag)) {
                    result.tags.set(tag, path);
                }
            }
        }
        // An import of another module: its name, or a path in it (`@scope/package/file`).
        /** @type {Map<string, string[]>} */
        const imports = new Map();
        for (const [path, list] of specifiers) {
            const others = [...result.modules.keys()].filter(
                (other) =>
                    other !== path && list.some((specifier) => specifier === other || specifier.startsWith(`${other}/`))
            );
            imports.set(path, others);
        }
        for (const [path, module] of result.modules) {
            /**
             * @param {string} name
             */
            const visit = (name) => {
                for (const other of imports.get(name) ?? []) {
                    if (other !== path && !module.dependencies.has(other)) {
                        module.dependencies.add(other);
                        visit(other);
                    }
                }
            };
            visit(path);
        }
        return result;
    };

    /**
     * @returns {Analysis}
     */
    const analysis = () => {
        let current = analyses.get(key());
        if (!current) {
            current = { scan: scan(), modules: new Map(), manifests: new Map() };
            analyses.set(key(), current);
        }
        return current;
    };

    /**
     * The manifest modules of a module of the sources. The analyzer knows the modules of its dependencies, but not the
     * ones that depend on it too: they would wait for each other (their inheritance is applied when they are combined).
     * @param {string} path
     * @returns {Promise<Module[]>}
     */
    const analyzeModule = (path) => {
        const { scan, modules } = analysis();
        let result = modules.get(path);
        if (!result) {
            result = (async () => {
                const module = scan.modules.get(path);
                const known = [...(module?.dependencies ?? [])].filter(
                    (other) => !scan.modules.get(other)?.dependencies.has(path)
                );
                const knownModules = (await Promise.all(known.map(analyzeModule))).flat();
                const files = await Promise.all(
                    (module?.files ?? []).map(({ fileName, code }) => createSourceFile(fileName, code))
                );
                // The analyzer only reads the manifests it knows: no copy of the cached modules.
                const manifest = await bundle(
                    { [path]: files },
                    {
                        plugins: [...plugins],
                        thirdPartyManifests: [
                            ...thirdPartyManifests,
                            { schemaVersion: '2.1.0', modules: knownModules },
                        ],
                    }
                );
                return manifest.modules;
            })();
            modules.set(path, result);
        }
        return result;
    };

    /**
     * The manifest of some modules of the sources, in the order of the sources, with the inherited members.
     * @param {Set<string>} paths
     * @returns {Promise<Package>}
     */
    const combine = async (paths) => {
        const order = [...analysis().scan.modules.keys()].filter((path) => paths.has(path));
        const modules = (await Promise.all(order.map(analyzeModule))).flat();
        /** @type {Package} */
        const manifest = { schemaVersion: '2.1.0', modules: structuredClone(modules) };
        applyInheritance(manifest);
        return manifest;
    };

    /**
     * The manifest of a module of the sources and of its dependencies: enough for the elements of the module.
     * @param {string} path
     * @returns {Promise<Package>}
     */
    const manifestOf = (path) => {
        const { scan, manifests } = analysis();
        let result = manifests.get(path);
        if (!result) {
            result = combine(new Set([path, ...(scan.modules.get(path)?.dependencies ?? [])]));
            manifests.set(path, result);
        }
        return result;
    };

    /**
     * The manifest of all the sources.
     * @returns {Promise<Package>}
     */
    const manifest = () => combine(new Set(analysis().scan.modules.keys()));

    /**
     * The data of a split module, once per manifest: the elements of a module share it.
     * @type {WeakMap<Package, Map<string, Promise<Record<string, unknown>>>>}
     */
    const splitData = new WeakMap();

    /**
     * @param {string} id
     * @param {Package} current
     * @returns {Promise<Record<string, unknown>>}
     */
    const dataOf = (id, current) => {
        let cache = splitData.get(current);
        if (!cache) {
            cache = new Map();
            splitData.set(current, cache);
        }
        let data = cache.get(id);
        if (!data) {
            data = Promise.resolve(/** @type {SplitModule} */ (split[id])(current));
            cache.set(id, data);
        }
        return data;
    };

    /**
     * `[id, tag]` of the module of a tag, `[id]` of the module of the id.
     * @param {string} id
     * @returns {[string, string?] | undefined}
     */
    const splitId = (id) => {
        if (!sourceGlobs) {
            return undefined;
        }
        if (id in split) {
            return [id];
        }
        const index = id.lastIndexOf('/');
        const parent = id.slice(0, index);
        return index > 0 && parent in split ? [parent, decodeURIComponent(id.slice(index + 1))] : undefined;
    };

    /**
     * Set the `readme` of the manifest from the `moduleReadme` option.
     * @param {Package} customElementsManifest
     */
    const applyReadme = (customElementsManifest) => {
        if (typeof moduleReadme === 'function') {
            customElementsManifest.readme = moduleReadme(customElementsManifest) || undefined;
        } else if (typeof moduleReadme === 'string') {
            customElementsManifest.readme = moduleReadme || undefined;
        }
    };

    return {
        name: 'vite-plugin-cem',

        enforce: 'pre',

        api: { manifest },

        configResolved(config) {
            root = config.root;
            command = config.command;
        },

        buildStart() {
            sourceFiles.clear();
        },

        resolveId(id) {
            return splitId(id) ? `\0${id}` : undefined;
        },

        async load(id) {
            const parts = id.startsWith('\0') ? splitId(id.slice(1)) : undefined;
            if (!parts) {
                return;
            }
            const [splitModule, tag] = parts;
            if (tag !== undefined) {
                const path = analysis().scan.tags.get(tag);
                const data = path ? await dataOf(splitModule, await manifestOf(path)) : {};
                return `export default ${data[tag] === undefined ? 'undefined' : jsonValue(data[tag])};\n`;
            }
            const tags = [...analysis().scan.tags.keys()];
            const loaders = tags.map(
                (item) =>
                    `    ${JSON.stringify(item)}: () => import(${JSON.stringify(`${splitModule}/${encodeURIComponent(item)}`)}),`
            );
            return [
                `const loaders = {\n${loaders.join('\n')}\n};`,
                `export const keys = ${JSON.stringify(tags)};`,
                'export const load = (key) =>',
                '    Object.hasOwn(loaders, key) ? loaders[key]().then((module) => module.default) : Promise.resolve(undefined);',
                '',
            ].join('\n');
        },

        transform: {
            filter: {
                id: /(?<!\.d)\.(m?ts|[jt]sx)$/,
            },
            async handler(code, id) {
                // With `sources`, the manifest is made of them, not of the files of the build.
                if (command !== 'build' || fileName === false || sourceGlobs || !filter(id) || id.match(/\.d\.ts$/)) {
                    return null;
                }
                sourceFiles.add(await createSourceFile(id, code));
            },
        },

        async generateBundle() {
            if (command !== 'build' || fileName === false) {
                return;
            }
            /** @type {Package} */
            let customElementsManifest;
            if (sourceGlobs) {
                customElementsManifest = await manifest();
            } else {
                const sourceFilesArr = Array.from(sourceFiles);
                sourceFiles.clear();
                const grouped = groupSourceFiles(sourceFilesArr, modulePath);
                customElementsManifest = await bundle(grouped, {
                    plugins: [...plugins],
                    thirdPartyManifests,
                });
            }
            applyReadme(customElementsManifest);
            this.emitFile({
                type: 'asset',
                fileName,
                source: JSON.stringify(customElementsManifest, null, 2),
            });
        },

        configureServer(server) {
            if (!sourceGlobs) {
                return;
            }
            const watched = new Set(sources());
            const invalidate = () => {
                analyses.delete(key());
                for (const [id, mod] of server.moduleGraph.idToModuleMap) {
                    if (id.startsWith('\0') && splitId(id.slice(1))) {
                        server.moduleGraph.invalidateModule(mod);
                    }
                }
            };
            server.watcher.on('change', (file) => {
                if (watched.has(resolve(file))) {
                    invalidate();
                }
            });
            for (const event of /** @type {const} */ (['add', 'unlink'])) {
                server.watcher.on(event, (file) => {
                    const files = sources();
                    if (watched.has(resolve(file)) || files.includes(resolve(file))) {
                        watched.clear();
                        for (const source of files) {
                            watched.add(source);
                        }
                        invalidate();
                    }
                });
            }
        },
    };
}
