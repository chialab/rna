/**
 * @import { Module, Package } from 'custom-elements-manifest';
 * @import { SourceFile, Plugin as AnalyzerPlugin } from '@chialab/cem-analyzer';
 * @import { Plugin, FilterPattern, RunnableDevEnvironment } from 'vite';
 */
import { readFileSync } from 'node:fs';
import { isAbsolute, posix, relative, resolve } from 'node:path';
import { bundle } from '@chialab/cem-analyzer';
import { applyInheritance, cloneModule } from '@chialab/cem-analyzer/helpers';
import picomatch from 'picomatch';
import { globSync } from 'tinyglobby';
import { createFilter, normalizePath, parse } from 'vite';

/**
 * @typedef {((sourceFile: SourceFile) => string | null | void) | Record<string, string> | string} ModulePath
 */

/**
 * @typedef {((customElementManifest: Package) => string | null | void) | string} ModuleReadme
 */

/**
 * The module path of a source file, from the `modulePath` option. The paths of the files always have `/` (on Windows
 * too), like the keys of a mapping once normalized.
 * @param {ModulePath | undefined} modulePath
 * @returns {(sourceFile: SourceFile) => string}
 */
function modulePathOf(modulePath) {
    if (!modulePath) {
        return (sourceFile) => sourceFile.fileName;
    }
    if (typeof modulePath === 'string') {
        return () => modulePath;
    }
    if (typeof modulePath === 'function') {
        return (sourceFile) => modulePath(sourceFile) ?? sourceFile.fileName;
    }
    const paths = new Map(Object.entries(modulePath).map(([fileName, path]) => [normalizePath(fileName), path]));
    return (sourceFile) => paths.get(normalizePath(sourceFile.fileName)) ?? sourceFile.fileName;
}

/**
 * @param {SourceFile[]} sourceFiles
 * @param {ModulePath} [modulePath]
 * @return {Record<string, SourceFile[]>}
 */
function groupSourceFiles(sourceFiles, modulePath) {
    /** @type {Record<string, SourceFile[]>} */
    const grouped = {};
    const toPath = modulePathOf(modulePath);
    sourceFiles.forEach((sourceFile) => {
        const path = toPath(sourceFile);
        grouped[path] ??= [];
        grouped[path].push(sourceFile);
    });
    return grouped;
}

/**
 * Creates a SourceFile from the given code and identifier, with the parser of Vite.
 * @param {string} id The identifier (file path) of the source code.
 * @param {string} code The source code to create the SourceFile from.
 * @returns {Promise<SourceFile>} The created SourceFile.
 */
async function createSourceFile(id, code) {
    const { program, comments } = await parse(id, code);
    return {
        // With `/` on Windows too: the entrypoint, the order of the files and their imports depend on it.
        fileName: normalizePath(id),
        program,
        comments,
    };
}

/**
 * @typedef {Object} CemPluginOptions
 * @property {FilterPattern} [include] - A filter pattern to include files for processing.
 * @property {FilterPattern} [exclude] - A filter pattern to exclude files from processing.
 * @property {AnalyzerPlugin[]} [plugins] - An array of plugins to use for processing the source files.
 * @property {string | false} [fileName] - The name of the output Custom Elements Manifest file, or `false` to emit none.
 * @property {ModulePath} [modulePath] - A function or mapping to determine the module path for each source file.
 * @property {ModuleReadme} [moduleReadme] - A function or string to determine the README content for each module.
 * @property {Package[]} [thirdPartyManifests] - An array of third-party Custom Elements Manifests to include in the final output.
 * @property {string[]} [sources] - Globs of the sources to analyze on demand, in dev and in builds, relative to `root`. They replace `include` and `exclude`.
 * @property {string} [root] - With `sources`: the folder of their globs. Default: the Vite root. Set it in a config that other configs extend with another root (the one of VitePress is its source folder).
 * @property {RegExp} [entrypoint] - The entrypoints of the modules, the first file of a module for the analyzer: its exports are the ones of the module.
 * @property {(fileName: string, code: string) => boolean} [filter] - With `sources`: which of the files to analyze.
 * @property {(code: string) => string[]} [tagNames] - With `sources`: the tag names a source file defines, read from its text.
 */

/**
 * @typedef {Object} CemPluginApi
 * @property {() => Promise<Package>} manifest - The Custom Elements Manifest of the `sources`.
 * @property {(other: CemPluginApi) => void} use - Use the analysis of another instance of the plugin, with the same
 * options, instead of analyzing the sources again: e.g. a second build of the same Vite config, beside the first one. It
 * applies while the two have the same root and the same `sources`.
 */

/**
 * The modules of the sources, read without analyzing them, in the order of the sources.
 * @typedef {Object} Scan
 * @property {Map<string, { files: { fileName: string; code: string }[]; dependencies: Set<string>; entrypoint: boolean }>} modules - Their files (the entrypoint first, if one of them matches it) and the modules they import, directly or not.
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
/** The module of the elements of the `sources`. */
export const ELEMENTS_ID = 'virtual:custom-elements';
/**
 * The query of the module that registers the manifest of an element (`virtual:custom-elements/<tag>?register`), which
 * the modules that define the element import in the server environments.
 */
const REGISTER_QUERY = '?register';
/** The ids of the modules of the elements, and the ones they resolve to. */
const ELEMENTS_FILTER = /^virtual:custom-elements(?:\/|$)/;
const RESOLVED_ELEMENTS_FILTER = /^\0virtual:custom-elements(?:\/|$)/;
/** The scripts that the analysis may read: not the declaration files. */
const SCRIPT_FILTER = /(?<!\.d)\.(?:[cm]?[jt]s|[jt]sx)$/;

/**
 * The tag names in `@customElement('…')`, `customElements.define('…')` and `define('…')`.
 * @param {string} code
 * @returns {string[]}
 */
export function defaultTagNames(code) {
    return [...code.matchAll(TAG_NAMES)].map((match) => /** @type {string} */ (match[1]));
}

/**
 * Characters of a JSON string that are not safe in the code of a module: `<` and `>` (a `</script>` when the code ends up
 * in a page) and the separators of lines and paragraphs.
 */
const UNSAFE_CHARS = /[<>\u2028\u2029]/g;

/**
 * A value as a literal of the code of a module: `JSON.stringify`, with the unsafe characters escaped.
 * @param {unknown} value
 * @returns {string}
 */
function literal(value) {
    return (JSON.stringify(value) ?? 'undefined').replace(
        UNSAFE_CHARS,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
    );
}

/**
 * Large data as `JSON.parse` of a string: much cheaper to parse, for the browser and for Vite, than an object literal.
 * @param {unknown} value
 * @returns {string}
 */
function jsonValue(value) {
    return `JSON.parse(${literal(JSON.stringify(value))})`;
}

/**
 * The manifest of one element: its module, with the declaration of the element (and its inherited members) and its
 * definition only.
 * @param {Package} manifest
 * @param {string} tag
 * @returns {Package | undefined}
 */
export function elementManifest(manifest, tag) {
    for (const module of manifest.modules) {
        const declaration = module.declarations?.find((item) => 'tagName' in item && item.tagName === tag);
        if (declaration) {
            const exports = module.exports?.filter(
                (item) => item.kind === 'custom-element-definition' && item.declaration?.name === declaration.name
            );
            return {
                schemaVersion: manifest.schemaVersion,
                modules: [{ ...module, declarations: [declaration], ...(exports?.length ? { exports } : {}) }],
            };
        }
    }
    return undefined;
}

/**
 * The analysis of every instance of the plugin, by its api (`use`): `undefined` for another root or other sources.
 * @type {WeakMap<CemPluginApi, (key: string) => Analysis | undefined>}
 */
const analyses = new WeakMap();

/**
 * Generate a Custom Elements Manifest for Vite builds.
 *
 * With `sources`, the sources are analyzed on demand, in dev and in builds, one module (package) at a time and once:
 * the plugin exposes the manifest to other plugins (`api.manifest()`) and to the pages, one element at a time
 * (`virtual:custom-elements`), so that a page waits only for the modules of its elements. A change of a source in dev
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
    root: sourceRoot,
} = {}) {
    /**
     * The files of the build of every environment: the instance of the plugin is shared by the environments.
     * @type {Map<string, Set<SourceFile>>}
     */
    const sourceFiles = new Map();
    const filter = createFilter(include, exclude);
    let root = resolve(sourceRoot ?? process.cwd());
    let command = 'build';

    const toModulePath = modulePathOf(modulePath);
    // The order of the crawl of the globs depends on the file system: the sources are sorted by path.
    const sources = () => (sourceGlobs ? globSync(sourceGlobs, { cwd: root, absolute: true }).sort() : []);

    /**
     * The globs of the sources as absolute paths (with `/`, on Windows too), and their negations.
     * @param {string[]} globs
     * @returns {{ patterns: string[]; ignore: string[] }}
     */
    const absoluteGlobs = (globs) => {
        const base = normalizePath(root);
        /** @param {string} glob */
        const absolute = (glob) => (isAbsolute(glob) ? normalizePath(glob) : posix.join(base, glob));
        return {
            patterns: globs.filter((glob) => !glob.startsWith('!')).map(absolute),
            ignore: globs.filter((glob) => glob.startsWith('!')).map((glob) => absolute(glob.slice(1))),
        };
    };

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
            // The sources are not parsed to group them: a function gets the name of the file only.
            const path = toModulePath(/** @type {SourceFile} */ ({ fileName }));
            let module = result.modules.get(path);
            if (!module) {
                module = { files: [], dependencies: new Set(), entrypoint: false };
                result.modules.set(path, module);
                specifiers.set(path, []);
            }
            // The first file of the module that matches the entrypoint is its entrypoint.
            if (!module.entrypoint && entrypoint.test(fileName)) {
                module.entrypoint = true;
                module.files.unshift({ fileName, code });
            } else {
                module.files.push({ fileName, code });
            }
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
     * The analysis of the sources, until one of them changes.
     * @type {Analysis | undefined}
     */
    let current;

    /**
     * The instance of the plugin whose analysis this one uses (`api.use`).
     * @type {CemPluginApi | undefined}
     */
    let other;

    /** Whether the analysis is being asked to the other instance. */
    let asking = false;

    /** The sources of the instance, to share its analysis with another one. */
    const key = () => JSON.stringify([root, sourceGlobs ?? null]);

    /**
     * @returns {Analysis}
     */
    const analysis = () => {
        if (other && !asking) {
            asking = true;
            try {
                const shared = analyses.get(other)?.(key());
                if (shared) {
                    return shared;
                }
            } finally {
                asking = false;
            }
        }
        current ??= { scan: scan(), modules: new Map(), manifests: new Map() };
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
        const manifest = { schemaVersion: '2.1.0', modules: modules.map(cloneModule) };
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

    /** @type {{ scan: Scan; owners: Map<string, string> } | undefined} */
    let owners;

    /**
     * The module of the sources of every file of the sources, by its path (with `/`), for the current analysis.
     * @returns {Map<string, string>}
     */
    const moduleOfFile = () => {
        const { scan } = analysis();
        if (owners?.scan !== scan) {
            const map = new Map();
            for (const [path, module] of scan.modules) {
                for (const file of module.files) {
                    map.set(normalizePath(file.fileName), path);
                }
            }
            owners = { scan, owners: map };
        }
        return owners.owners;
    };

    /**
     * The manifest of all the sources.
     * @returns {Promise<Package>}
     */
    const manifest = () => combine(new Set(analysis().scan.modules.keys()));

    /**
     * The tag of the module of an element (`virtual:custom-elements/<tag>`), `''` for the module of the elements.
     * @param {string} id
     * @returns {string | undefined}
     */
    const elementsId = (id) => {
        if (!sourceGlobs) {
            return undefined;
        }
        if (id === ELEMENTS_ID) {
            return '';
        }
        if (!id.startsWith(`${ELEMENTS_ID}/`)) {
            return undefined;
        }
        const encoded = id.slice(ELEMENTS_ID.length + 1).replace(REGISTER_QUERY, '');
        try {
            return decodeURIComponent(encoded);
        } catch {
            // A malformed escape (`%`) is the module of no element, like the one of an unknown tag.
            return encoded;
        }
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

    /** @type {CemPluginApi} */
    const api = {
        manifest,
        use(instance) {
            other = instance;
        },
    };
    // While it asks the other instance (which uses this one too), the analysis that it already has, if any.
    analyses.set(api, (sharedKey) => (sharedKey !== key() ? undefined : asking ? current : analysis()));

    return {
        name: 'vite-plugin-cem',

        enforce: 'pre',

        // The environments of a build share the analysis of the sources.
        sharedDuringBuild: true,

        api,

        configResolved(config) {
            if (!sourceRoot) {
                root = config.root;
            }
            command = config.command;
        },

        buildStart() {
            sourceFiles.set(this.environment.name ?? '', new Set());
            if (sourceGlobs && this.meta.watchMode) {
                // The sources may not be in the module graph of the build: watch them all for `vite build --watch`.
                for (const source of sources()) {
                    this.addWatchFile(source);
                }
            }
        },

        watchChange(id) {
            // A change of a source in `vite build --watch` (a new or removed one too): the next build analyzes the
            // sources again.
            if (!sourceGlobs || !current) {
                return;
            }
            const file = normalizePath(id);
            const scanned = [...current.scan.modules.values()].some((module) =>
                module.files.some((item) => item.fileName === file)
            );
            if (scanned || sources().includes(file)) {
                current = undefined;
            }
        },

        resolveId: {
            // The bundler calls the hook only for the modules of the elements, not for every import.
            filter: { id: ELEMENTS_FILTER },
            handler(id) {
                return elementsId(id) !== undefined ? `\0${id}` : undefined;
            },
        },

        load: {
            filter: { id: RESOLVED_ELEMENTS_FILTER },
            async handler(id) {
                const tag = elementsId(id.slice(1));
                if (tag === undefined) {
                    return;
                }
                if (tag && id.endsWith(REGISTER_QUERY)) {
                    const element = literal(`${ELEMENTS_ID}/${encodeURIComponent(tag)}`);
                    return [
                        `import manifest from ${element};`,
                        `import { register } from ${literal(ELEMENTS_ID)};`,
                        `register(${literal(tag)}, manifest);`,
                        '',
                    ].join('\n');
                }
                if (tag) {
                    const path = analysis().scan.tags.get(tag);
                    const element = path ? elementManifest(await manifestOf(path), tag) : undefined;
                    return `export default ${element ? jsonValue(element) : 'undefined'};\n`;
                }
                const tags = [...analysis().scan.tags.keys()];
                const loaders = tags.map(
                    (item) =>
                        `    ${literal(item)}: () => import(${literal(`${ELEMENTS_ID}/${encodeURIComponent(item)}`)}),`
                );
                return [
                    `const loaders = {\n${loaders.join('\n')}\n};`,
                    'const manifests = new Map();',
                    `export const keys = ${literal(tags)};`,
                    'export const register = (key, manifest) => {',
                    '    if (manifest) {',
                    '        manifests.set(key, manifest);',
                    '    }',
                    '};',
                    'export const loaded = (key) => manifests.get(key);',
                    'export const load = (key) =>',
                    '    Object.hasOwn(loaders, key)',
                    '        ? loaders[key]().then((module) => (register(key, module.default), module.default))',
                    '        : Promise.resolve(undefined);',
                    '',
                ].join('\n');
            },
        },

        transform: {
            filter: {
                // With `sources`, the modules of the packages are left out: the handler skips them.
                id: sourceGlobs ? { include: SCRIPT_FILTER, exclude: /\/node_modules\// } : SCRIPT_FILTER,
            },
            async handler(code, id) {
                if (sourceGlobs) {
                    // In a server environment (e.g. the markdown of the docs), a module that defines elements of the
                    // sources, or imports a module of the sources, loads the manifests of the elements of those
                    // modules: `loaded` of `virtual:custom-elements` gives them at once. The importer loads them too:
                    // a build may leave out a module of elements that it imports for nothing but their definitions.
                    if (this.environment.config.consumer !== 'server' || id.includes('/node_modules/')) {
                        return null;
                    }
                    const { scan } = analysis();
                    const owners = moduleOfFile();
                    /** @type {Set<string>} */
                    const paths = new Set();
                    const own = owners.get(normalizePath(id.replace(/\?.*$/, '')));
                    if (own) {
                        paths.add(own);
                    }
                    for (const [, specifier] of code.matchAll(IMPORTS)) {
                        if (!specifier || specifier.startsWith('virtual:')) {
                            continue;
                        }
                        const resolved = await this.resolve(specifier, id, { skipSelf: true });
                        const path = resolved && owners.get(normalizePath(resolved.id.replace(/\?.*$/, '')));
                        if (path) {
                            paths.add(path);
                        }
                    }
                    const imports = [...scan.tags]
                        .filter(([, path]) => paths.has(path))
                        .map(
                            ([tag]) =>
                                `import ${literal(`${ELEMENTS_ID}/${encodeURIComponent(tag)}${REGISTER_QUERY}`)};`
                        );
                    if (!imports.length) {
                        return null;
                    }
                    // Appended: the lines of the code do not move.
                    return { code: `${code}\n${imports.join('\n')}\n`, map: null };
                }
                // With `sources`, the manifest is made of them, not of the files of the build.
                if (
                    command !== 'build' ||
                    fileName === false ||
                    !filter(id) ||
                    !/\.(m?ts|[jt]sx)$/.test(id) ||
                    id.match(/\.d\.ts$/)
                ) {
                    return null;
                }
                sourceFiles.get(this.environment.name ?? '')?.add(await createSourceFile(id, code));
            },
        },

        async generateBundle() {
            if (command !== 'build' || fileName === false) {
                return;
            }
            /** @type {Package} */
            let customElementsManifest;
            if (sourceGlobs) {
                // The manifest of the sources is the same for every environment: emit it once, with the client.
                const config = this.environment.config;
                if (config?.builder) {
                    const names = Object.keys(config.environments);
                    if (this.environment.name !== (names.includes('client') ? 'client' : names[0])) {
                        return;
                    }
                }
                customElementsManifest = await manifest();
            } else {
                const name = this.environment.name ?? '';
                // The files come in the order of the transforms, which changes from a build to another: like the sources,
                // in the order of their paths, the entrypoints first.
                const sourceFilesArr = Array.from(sourceFiles.get(name) ?? []).sort(
                    (a, b) =>
                        Number(entrypoint.test(b.fileName)) - Number(entrypoint.test(a.fileName)) ||
                        (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0)
                );
                sourceFiles.delete(name);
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
            const { patterns, ignore } = absoluteGlobs(sourceGlobs);
            // The paths of the watcher are native, the ones of the globs always have `/` (on Windows too).
            const isSource = picomatch(patterns, { ignore });
            // The watcher of Vite covers the root only.
            for (const pattern of patterns) {
                const { base } = picomatch.scan(pattern);
                const path = relative(root, base);
                if (path.startsWith('..') || isAbsolute(path)) {
                    server.watcher.add(base);
                }
            }
            // The modules of the elements in every environment (`server.moduleGraph` has the client and ssr ones
            // only): a runnable one (e.g. the markdown of the docs) executed them too, and so did the pages.
            const invalidate = () => {
                current = undefined;
                for (const environment of Object.values(server.environments)) {
                    const ids = [...environment.moduleGraph.idToModuleMap.keys()].filter(
                        (id) => id.startsWith('\0') && elementsId(id.slice(1)) !== undefined
                    );
                    for (const id of ids) {
                        const mod = environment.moduleGraph.getModuleById(id);
                        if (mod) {
                            environment.moduleGraph.invalidateModule(mod);
                        }
                    }
                    if (!ids.length) {
                        continue;
                    }
                    if ('runner' in environment) {
                        // The runner keeps the exports of the modules it evaluated, and of the ones that import them.
                        const { evaluatedModules } = /** @type {RunnableDevEnvironment} */ (environment).runner;
                        /** @type {string[]} */
                        const queue = [...ids];
                        const seen = new Set(queue);
                        for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
                            const node = evaluatedModules.getModuleById(id);
                            if (!node) {
                                continue;
                            }
                            const importers = [...node.importers];
                            evaluatedModules.invalidateModule(node);
                            for (const importer of importers) {
                                if (!seen.has(importer)) {
                                    seen.add(importer);
                                    queue.push(importer);
                                }
                            }
                        }
                    } else if (environment.config.consumer === 'client') {
                        // The pages keep the controls of the elements they loaded.
                        environment.hot.send({ type: 'full-reload' });
                    }
                }
            };
            for (const event of /** @type {const} */ (['change', 'add', 'unlink'])) {
                server.watcher.on(event, (file) => {
                    if (isSource(normalizePath(file))) {
                        invalidate();
                    }
                });
            }
        },
    };
}
