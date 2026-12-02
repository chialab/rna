/**
 * @import { Package } from 'custom-elements-manifest'
 * @import { DocgenError } from 'storybook/internal/types'
 * @import { SourceFile } from '@chialab/cem-analyzer'
 * @import { FoundTag, TagLookup } from './manifest-manager.js'
 */
import { existsSync, statSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { createSourceFile, dnaPlugins, generate } from '@chialab/cem-analyzer';
import { cwdRelative, indexTags, readManifest } from './manifest-manager.js';

/** Extensions of the modules that are analyzed. */
const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

const NODE_MODULES = /[\\/]node_modules[\\/]/;

/** Maximum number of modules read from a single story file, to keep the analysis bounded. */
const MAX_MODULES = 1000;

/**
 * @param {string} path
 */
const isFile = (path) => {
    try {
        return statSync(path).isFile();
    } catch {
        return false;
    }
};

/**
 * @param {string} path
 */
const isSourceFile = (path) => SOURCE_EXTENSIONS.includes(extname(path)) && !/\.d\.[cm]?ts$/.test(path);

/**
 * Resolves a relative import like TypeScript does: `./a.js` may point to `./a.ts`, and extensions and index files can be omitted.
 * @param {string} specifier
 * @param {string} importer
 * @returns {string | null}
 */
export function resolveRelativeImport(specifier, importer) {
    const base = resolve(dirname(importer), specifier);
    const ext = extname(base);
    /** @type {string[]} */
    const candidates = [base];
    if (ext === '.js' || ext === '.jsx') {
        const stem = base.slice(0, -ext.length);
        candidates.push(`${stem}.ts`, `${stem}.tsx`);
    } else if (ext === '.mjs') {
        candidates.push(`${base.slice(0, -4)}.mts`);
    } else if (ext === '.cjs') {
        candidates.push(`${base.slice(0, -4)}.cts`);
    }
    candidates.push(...SOURCE_EXTENSIONS.map((extension) => `${base}${extension}`));
    candidates.push(...SOURCE_EXTENSIONS.map((extension) => join(base, `index${extension}`)));

    return candidates.find((candidate) => isSourceFile(candidate) && isFile(candidate)) ?? null;
}

/**
 * Finds the `package.json` of a bare import, walking up the `node_modules` directories from the importer.
 * @param {string} specifier
 * @param {string} importer
 * @returns {string | null}
 */
export function findPackageJsonOfImport(specifier, importer) {
    const parts = specifier.split('/');
    const packageName = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
    let current = dirname(importer);
    while (true) {
        const candidate = join(current, 'node_modules', packageName, 'package.json');
        if (existsSync(candidate)) {
            return candidate;
        }
        const parent = dirname(current);
        if (parent === current) {
            return null;
        }
        current = parent;
    }
}

/**
 * @typedef {Object} ParsedModule
 * @property {number} mtime
 * @property {SourceFile} sourceFile
 * @property {string[]} specifiers The static value imports and re-exports of the module.
 */

/**
 * Generates the declarations of the custom elements from the sources reachable from a story file, for the tags that
 * no manifest file declares. The story file, the preview file and the modules they import are analyzed with the DNA
 * plugins of `@chialab/cem-analyzer`. Packages imported with a bare specifier are not analyzed: their manifest is
 * used when they declare it in the `customElements` field of their `package.json`.
 */
export class SourceManager {
    /** @type {Map<string, ParsedModule>} */
    #modules = new Map();
    /** @type {Map<string, { mtime: number, manifest: Package }>} */
    #packageManifests = new Map();
    /** @type {{ signature: string, tags: Map<string, FoundTag> } | null} */
    #lastGeneration = null;

    /**
     * @param {string} [previewFilePath] Absolute path of the preview file, whose imports are analyzed too.
     */
    constructor(previewFilePath) {
        this.previewFilePath = previewFilePath;
    }

    /**
     * @param {string} path
     * @returns {Promise<ParsedModule | null>}
     */
    async #parse(path) {
        let mtime;
        try {
            mtime = (await stat(path)).mtimeMs;
        } catch {
            this.#modules.delete(path);
            return null;
        }
        const cached = this.#modules.get(path);
        if (cached && cached.mtime === mtime) {
            return cached;
        }

        const sourceFile = await createSourceFile(path, await readFile(path, 'utf8'));
        /** @type {string[]} */
        const specifiers = [];
        for (const node of /** @type {any[]} */ (sourceFile.program.body)) {
            if (
                (node.type === 'ImportDeclaration' ||
                    node.type === 'ExportNamedDeclaration' ||
                    node.type === 'ExportAllDeclaration') &&
                node.source &&
                node.importKind !== 'type' &&
                node.exportKind !== 'type'
            ) {
                specifiers.push(node.source.value);
            }
        }
        const parsed = { mtime, sourceFile, specifiers };
        this.#modules.set(path, parsed);
        return parsed;
    }

    /**
     * @param {string} packageJsonPath
     * @returns {Promise<{ path: string, mtime: number, manifest: Package }[]>}
     */
    async #readPackageManifests(packageJsonPath) {
        const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf8'));
        const paths = typeof packageJson.customElements === 'string' ? [packageJson.customElements] : [];
        /** @type {{ path: string, mtime: number, manifest: Package }[]} */
        const manifests = [];
        for (const path of paths) {
            const manifestPath = resolve(dirname(packageJsonPath), path);
            try {
                const { mtimeMs } = await stat(manifestPath);
                const cached = this.#packageManifests.get(manifestPath);
                if (cached?.mtime === mtimeMs) {
                    manifests.push({ path: manifestPath, ...cached });
                    continue;
                }
                const manifest = await readManifest(manifestPath);
                this.#packageManifests.set(manifestPath, { mtime: mtimeMs, manifest });
                manifests.push({ path: manifestPath, mtime: mtimeMs, manifest });
            } catch {
                // A package without a readable manifest has no docs.
            }
        }
        return manifests;
    }

    /**
     * Reads the modules reachable from the entries.
     * @param {string[]} entries
     */
    async #collect(entries) {
        /** @type {Map<string, ParsedModule>} */
        const modules = new Map();
        /** @type {Map<string, string>} */
        const resolutions = new Map();
        /** @type {Set<string>} */
        const packageJsonPaths = new Set();
        const queue = [...entries];
        while (queue.length && modules.size < MAX_MODULES) {
            const path = /** @type {string} */ (queue.shift());
            if (modules.has(path)) {
                continue;
            }
            const parsed = await this.#parse(path).catch(() => null);
            if (!parsed) {
                continue;
            }
            modules.set(path, parsed);
            for (const specifier of parsed.specifiers) {
                if (specifier.startsWith('.') || specifier.startsWith('/')) {
                    const resolved = resolveRelativeImport(specifier, path);
                    if (resolved && !NODE_MODULES.test(resolved)) {
                        resolutions.set(`${path}\0${specifier}`, resolved);
                        queue.push(resolved);
                    }
                } else if (!specifier.includes(':')) {
                    const packageJsonPath = findPackageJsonOfImport(specifier, path);
                    if (packageJsonPath) {
                        packageJsonPaths.add(packageJsonPath);
                    }
                }
            }
        }

        /** @type {{ path: string, mtime: number, manifest: Package }[]} */
        const packageManifests = [];
        for (const packageJsonPath of packageJsonPaths) {
            packageManifests.push(...(await this.#readPackageManifests(packageJsonPath)));
        }

        return { modules, resolutions, packageManifests };
    }

    /**
     * @param {string} tag
     * @param {TagLookup} lookup
     * @returns {Promise<FoundTag | DocgenError>}
     */
    async find(tag, { storyFilePath }) {
        const entries = [storyFilePath, ...(this.previewFilePath ? [this.previewFilePath] : [])];
        const { modules, resolutions, packageManifests } = await this.#collect(entries);
        const signature = [
            ...Array.from(modules, ([path, { mtime }]) => `${path}:${mtime}`),
            ...packageManifests.map(({ path, mtime }) => `${path}:${mtime}`),
        ].join('\n');

        if (this.#lastGeneration?.signature !== signature) {
            const sourceFiles = Array.from(modules.values(), ({ sourceFile }) => sourceFile);
            const manifest = await generate(sourceFiles, {
                plugins: [...dnaPlugins],
                resolve: (to, from) => resolutions.get(`${from}\0${to}`) ?? to,
                thirdPartyManifests: packageManifests.map(({ manifest }) => manifest),
            });
            /** @type {Map<string, FoundTag>} */
            const tags = new Map();
            for (const mod of manifest.modules ?? []) {
                for (const [tagName, declaration] of indexTags({ ...manifest, modules: [mod] })) {
                    tags.set(tagName, { declaration, manifestPath: cwdRelative(mod.path) });
                }
            }
            for (const { path, manifest: packageManifest } of packageManifests) {
                for (const [tagName, declaration] of indexTags(packageManifest)) {
                    if (!tags.has(tagName)) {
                        tags.set(tagName, { declaration, manifestPath: cwdRelative(path) });
                    }
                }
            }
            this.#lastGeneration = { signature, tags };
        }

        const found = this.#lastGeneration.tags.get(tag);
        if (found) {
            return found;
        }

        return {
            name: 'tag-not-found',
            message: `No declaration for "${tag}" was found in the modules imported by ${cwdRelative(storyFilePath)}${this.previewFilePath ? ` and ${cwdRelative(this.previewFilePath)}` : ''}. Import the module that defines the element in the story, or provide a Custom Elements Manifest with the \`customElementsManifest\` framework option.`,
        };
    }
}
