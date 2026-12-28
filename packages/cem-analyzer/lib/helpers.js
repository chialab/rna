/**
 * @import { ClassDeclaration, Declaration, Module, Package } from 'custom-elements-manifest'
 */

export const customElementKeys = [
    'slots',
    'cssParts',
    'cssProperties',
    'attributes',
    'members',
    'events',
    'cssStates',
    'icons',
    'locale',
];

/**
 * The names of the members that a class declares with `@internal` or `@ignore`: it does not inherit them, nor do its
 * subclasses. A symbol, so that they are not in the JSON of the manifest.
 */
export const IGNORED_MEMBERS = Symbol('ignoredMembers');

/**
 * @typedef {ClassDeclaration & { [IGNORED_MEMBERS]?: string[] }} ClassWithIgnoredMembers
 */

/**
 * Clone a declaration, with its ignored members: `structuredClone` leaves out the symbols.
 * @template {Declaration} T
 * @param {T} declaration
 * @returns {T}
 */
export function cloneDeclaration(declaration) {
    const clone = structuredClone(declaration);
    const ignored = /** @type {ClassWithIgnoredMembers} */ (declaration)[IGNORED_MEMBERS];
    if (ignored) {
        /** @type {ClassWithIgnoredMembers} */ (clone)[IGNORED_MEMBERS] = ignored;
    }
    return clone;
}

/**
 * Clone a module, with the ignored members of its classes.
 * @param {Module} module
 * @returns {Module}
 */
export function cloneModule(module) {
    const clone = structuredClone(module);
    clone.declarations = module.declarations?.map(cloneDeclaration);
    return clone;
}

/**
 * Whether an item of a superclass is a member, or the attribute of a member, that a subclass ignores.
 * @param {Iterable<string>} ignored
 * @param {string} type The key of the item in the declaration.
 * @param {{ name: string; fieldName?: string }} item
 * @returns {boolean}
 */
export function isIgnored(ignored, type, item) {
    const name = type === 'members' ? item.name : type === 'attributes' ? item.fieldName : undefined;
    return name !== undefined && [...ignored].includes(name);
}

/**
 * Apply inheritance for all classes in the manifest, merging properties and members from superclasses into subclasses, and marking inherited items with their source class and module.
 * @param {Package} manifest - The custom elements manifest to apply inheritance to.
 * @return {void}
 */
export function applyInheritance(manifest) {
    // apply inheritance for all classes in the manifest
    for (const module of manifest.modules) {
        if (!module.declarations) {
            continue;
        }
        for (const declaration of module.declarations) {
            if (declaration.kind === 'class') {
                /**
                 * @type {ClassDeclaration | null}
                 */
                let klass = declaration;
                const ignored = new Set(/** @type {ClassWithIgnoredMembers} */ (declaration)[IGNORED_MEMBERS]);
                while (klass?.superclass?.name) {
                    const specifier = klass.superclass.module || klass.superclass.package || module.path;
                    klass = findDeclaration(manifest, klass.superclass.name, specifier);
                    if (klass) {
                        customElementKeys.forEach((type) => {
                            const items = klass?.[/** @type {'members'} */ (type)] || [];
                            if (!items.length) {
                                return;
                            }
                            const arr = declaration[/** @type {'members'} */ (type)] || [];
                            items.forEach((item) => {
                                const existing = arr.find((i) => i.name === item.name);
                                if (existing) {
                                    // An override, or a member inherited from a closer superclass: the superclass only
                                    // adds what it does not declare.
                                    for (const key in item) {
                                        if (
                                            key !== 'inheritedFrom' &&
                                            item[/** @type {'name'} */ (key)] &&
                                            !existing[/** @type {'name'} */ (key)]
                                        ) {
                                            existing[/** @type {'name'} */ (key)] = item[/** @type {'name'} */ (key)];
                                        }
                                    }
                                } else if (!isIgnored(ignored, type, item)) {
                                    arr.push({
                                        ...item,
                                        // The class that declares it, which is not the superclass when it inherits it too.
                                        inheritedFrom: item.inheritedFrom ?? {
                                            name: klass?.name || '',
                                            module: specifier,
                                        },
                                    });
                                }
                            });
                            arr.sort((a, b) => a.name?.localeCompare(b.name || '') || 0);
                            declaration[/** @type {'members'} */ (type)] = arr;
                        });
                        for (const name of /** @type {ClassWithIgnoredMembers} */ (klass)[IGNORED_MEMBERS] ?? []) {
                            ignored.add(name);
                        }
                    }
                }
            }
        }
    }
}

/**
 * Find a declaration in the custom elements manifest by its name and kind, returning null if the declaration is not found or if the manifest is invalid.
 * @param {Package} manifest
 * @param {string} declarationName
 * @param {string} modulePath
 * @returns {ClassDeclaration | null}
 */
export function findDeclaration(manifest, declarationName, modulePath) {
    const module = manifest.modules?.find((m) => m.path === modulePath);
    if (!module?.exports) {
        return null;
    }

    for (const exp of module.exports) {
        if (exp.name === declarationName) {
            const specifier = exp.declaration.module || exp.declaration.package;
            if (specifier) {
                return findDeclaration(manifest, exp.declaration.name || declarationName, specifier);
            }

            if (!module.declarations) {
                return null;
            }

            const declaration = module.declarations.find((d) => d.name === declarationName && d.kind === 'class');
            if (declaration) {
                return /** @type {ClassDeclaration} */ (declaration);
            }

            return null;
        }
        if (exp.name === '*') {
            const specifier = exp.declaration.module || exp.declaration.package;
            if (!specifier) {
                continue;
            }
            const found = findDeclaration(manifest, declarationName, specifier);
            if (found) {
                return found;
            }
        }
    }

    return null;
}

/**
 * Merges two custom elements manifests by combining their properties and modules, returning a new manifest that includes all unique modules from both input manifests.
 * @param {Package} manifest1
 * @param {Package} manifest2
 * @returns {Package}
 */
export function mergeCustomElementsManifests(manifest1, manifest2) {
    /**
     * @param {Package} manifest1
     * @param {Package} manifest2
     */
    const manifest = {
        ...manifest1,
        ...manifest2,
        modules: [
            ...(manifest1.modules || []).filter((m) => !manifest2.modules?.some((mod) => mod.path === m.path)),
            ...(manifest2.modules || []),
        ],
    };

    applyInheritance(manifest);

    return manifest;
}
