/**
 * @import { CustomElement, Export, Module, Package, Reference } from 'custom-elements-manifest'
 * @import { GenerateOptions, ResolveFunction } from './generate.js'
 * @import { SourceFile } from './source-file.js'
 */
import { generate } from './generate.js';
import { applyInheritance, cloneDeclaration, cloneModule, customElementKeys } from './helpers.js';
import { createResolve } from './resolve.js';
import { isBareModuleSpecifier, sortPackage } from './utils.js';

/**
 * @param {Module} module
 * @param {{ resolve: ResolveFunction; manifest: Package }} options
 * @returns {Promise<Export[]>}
 */
async function resolveExports(module, { resolve, manifest }) {
    /** @type {Export[]} */
    const exports = [];
    if (!module.exports) {
        return exports;
    }
    for (const exp of module.exports) {
        if (exp.declaration.module === module.path) {
            exports.push(exp);
            continue;
        }
        const moduleName = exp.declaration.module ?? exp.declaration.package;
        if (!moduleName) {
            exports.push(exp);
            continue;
        }
        const resolved = await resolve(moduleName, module.path);
        if (!resolved) {
            exports.push(exp);
            continue;
        }
        const externalModule = manifest.modules?.find((m) => m.path === resolved);
        if (!externalModule) {
            exports.push(exp);
            continue;
        }
        const externalExports = await resolveExports(externalModule, {
            resolve,
            manifest,
        });
        if (exp.name === '*') {
            exports.push(...externalExports);
            continue;
        }
        exports.push({
            ...exp,
            declaration: {
                ...exp.declaration,
                module: externalModule.path,
            },
        });
    }
    return exports;
}

/**
 * @param {string} name
 * @param {Module} module
 * @returns {{ name: string; module: string } | null}
 */
function resolveExport(name, module) {
    let resolvedName = name;
    if (resolvedName === 'default') {
        if (!module.exports) {
            return null;
        }
        for (const exp of module.exports) {
            if (exp.name === 'default') {
                resolvedName = exp.declaration.name;
                break;
            }
        }
    }
    if (!module.declarations) {
        return null;
    }

    for (const declaration of module.declarations) {
        if (declaration.name === resolvedName) {
            return {
                name: declaration.name,
                module: module.path,
            };
        }
    }

    return null;
}

/**
 * The modules of a bundle are packages: the items inherited from one of them refer to it as a package, as the ones
 * inherited while its dependents were generated do.
 * @param {Package} bundle
 */
function referencePackages(bundle) {
    const packages = new Set(bundle.modules.map((module) => module.path));
    for (const module of bundle.modules) {
        for (const declaration of module.declarations ?? []) {
            for (const key of customElementKeys) {
                const items = /** @type {{ inheritedFrom?: Reference }[] | undefined} */ (
                    declaration[/** @type {keyof typeof declaration} */ (key)]
                );
                if (!Array.isArray(items)) {
                    continue;
                }
                for (const item of items) {
                    const reference = item.inheritedFrom;
                    if (reference?.module && packages.has(reference.module)) {
                        reference.package = reference.module;
                        reference.module = undefined;
                    }
                }
            }
        }
    }
}

/**
 * @param {Record<string, SourceFile[]>} modules
 * @param {GenerateOptions} [options={}]
 * @returns {Promise<Package>}
 */
export async function bundle(modules, options = {}) {
    /** @type {Package} */
    const bundle = {
        schemaVersion: '2.1.0',
        modules: [],
    };
    for (const [packageName, sourceFiles] of Object.entries(modules)) {
        const resolve = options.resolve ?? createResolve(sourceFiles);
        const manifest = await generate(sourceFiles, {
            ...options,
            resolve,
            thirdPartyManifests: [...(options.thirdPartyManifests || []), bundle],
        });
        // `generate` sorts the modules by path: the entrypoint is the first source file given by the caller, not the first module.
        const entrypoint =
            manifest.modules?.find((module) => module.path === sourceFiles[0]?.fileName) ?? manifest.modules?.[0];
        if (!entrypoint) {
            continue;
        }
        const entries = (manifest.modules || []).filter((module) => module !== entrypoint);
        /** @type {Module} */
        const mod = {
            ...cloneModule(entrypoint),
            kind: 'javascript-module',
            path: packageName,
            exports: [],
        };
        bundle.modules?.push(mod);

        // collect all symbols
        /** @type {Map<string, Map<string, string>>} */
        const renames = new Map();
        const symbols = new Set(mod.declarations?.map((declaration) => declaration.name) ?? []);
        for (const module of entries) {
            /** @type {Map<string, string>} */
            const renamed = new Map();
            renames.set(module.path, renamed);

            if (!module.declarations) {
                continue;
            }

            for (const declaration of module.declarations) {
                let name = declaration.name;
                let i = 1;
                while (symbols.has(name)) {
                    name = `${declaration.name}${i++}`;
                }

                renamed.set(declaration.name, name);
                const clone = Object.assign(cloneDeclaration(declaration), {
                    name,
                });

                mod.declarations ??= [];
                mod.declarations.push(clone);
                symbols.add(name);
            }
        }
        symbols.clear();

        if (!mod.declarations) {
            continue;
        }

        // resolve dependencies
        for (const declaration of mod.declarations) {
            if (declaration.kind !== 'class') {
                continue;
            }

            const members = /** @type {Reference[]} */ (
                [...(declaration.members ?? []).map((m) => m.inheritedFrom), declaration.superclass].filter(Boolean)
            );

            if ('customElement' in declaration) {
                const customElementDeclaration = /** @type {CustomElement} */ (declaration);
                members.push(
                    .../** @type {Reference[]} */ (
                        (customElementDeclaration.attributes ?? []).map((m) => m.inheritedFrom).filter(Boolean)
                    ),
                    .../** @type {Reference[]} */ (
                        (customElementDeclaration.events ?? []).map((m) => m.inheritedFrom).filter(Boolean)
                    ),
                    .../** @type {Reference[]} */ ((customElementDeclaration.slots ?? []).filter(Boolean))
                );
            }

            for (const reference of members) {
                const moduleName = reference.module ?? reference.package;
                if (!moduleName) {
                    continue;
                }
                const path = await resolve(moduleName, entrypoint.path);
                if (!path || !isBareModuleSpecifier(path)) {
                    continue;
                }

                const renamed = renames.get(path);
                const name = renamed?.get(reference.name) ?? reference.name;

                reference.name = name;
                reference.package = path;
                reference.module = undefined;
            }
        }

        // collect exports
        const exports = await resolveExports(entrypoint, { resolve, manifest });
        for (const exp of exports) {
            if (exp.declaration.package) {
                mod.exports ??= [];
                mod.exports.push(exp);
                continue;
            }

            if (!exp.declaration.module) {
                mod.exports ??= [];
                mod.exports.push(exp);
                continue;
            }

            const externalModule = manifest.modules?.find((m) => m.path === exp.declaration.module);
            if (!externalModule) {
                continue;
            }

            const externalExport = resolveExport(exp.declaration.name, externalModule);
            if (!externalExport) {
                continue;
            }

            const renamed = renames.get(externalModule.path);
            const declarationName = renamed?.get(externalExport.name) ?? externalExport.name;

            mod.exports ??= [];
            mod.exports.push({
                ...exp,
                declaration: {
                    name: declarationName ?? externalExport.name,
                    package: mod.path,
                },
            });
        }
    }

    applyInheritance(bundle);
    referencePackages(bundle);
    sortPackage(bundle);

    return bundle;
}
