/**
 * @import { ClassDeclaration, Module } from 'custom-elements-manifest'
 * @import { Context, Plugin } from '../../generate.js'
 * @import { ClassWithIgnoredMembers } from '../../helpers.js'
 */
import { customElementKeys, IGNORED_MEMBERS, isIgnored } from '../../helpers.js';

/**
 * @param {Context} context
 * @param {ClassDeclaration} klass
 * @returns {ClassDeclaration[]}
 */
function getInheritanceTree(context, klass) {
    /** @type {ClassDeclaration[]} */
    const tree = [];

    /** @type {ClassDeclaration | null} */
    let superClass = klass;
    /** @type {Module | null} */
    let superModule = context.getDeclarationModule(superClass);
    while (superClass?.superclass?.name && superModule) {
        superClass = context.resolveDeclaration(
            superClass.superclass.name,
            'class',
            superClass.superclass.module || superClass.superclass.package || superModule
        );
        if (!superClass) {
            break;
        }
        superModule = context.getDeclarationModule(superClass);
        tree.push(superClass);
    }
    return tree;
}

/**
 * APPLY-INHERITANCE-PLUGIN
 *
 * Applies inheritance for all classes in the manifest
 */
/** @returns {Plugin} */
export function applyInheritancePlugin() {
    return {
        name: 'CORE - APPLY-INHERITANCE',
        packageLinkPhase({ customElementsManifest }) {
            if (!customElementsManifest.modules) {
                return;
            }
            for (const module of customElementsManifest.modules) {
                if (!module.declarations) {
                    continue;
                }
                for (const customElement of module.declarations) {
                    if (customElement.kind !== 'class') {
                        continue;
                    }
                    const tree = getInheritanceTree(this, customElement);
                    const ignored = new Set(/** @type {ClassWithIgnoredMembers} */ (customElement)[IGNORED_MEMBERS]);
                    tree.forEach((klass) => {
                        customElementKeys.forEach((type) => {
                            const items = klass[/** @type {'members'} */ (type)] || [];
                            if (!items.length) {
                                return;
                            }

                            const resolution = this.resolveModuleOrPackageSpecifier(klass);
                            const arr = customElement[/** @type {'members'} */ (type)] || [];
                            customElement[/** @type {'members'} */ (type)] = arr || [];
                            items.forEach((currItem) => {
                                const newItem = { ...currItem };

                                /**
                                 * An attr or member that is already present is an override of the subclass (or was
                                 * inherited from a closer superclass): it keeps its own data, the superclass only adds
                                 * what it does not declare (a description, a type, …).
                                 */
                                const existingIndex = arr.findIndex((item) => newItem.name === item.name);

                                if (existingIndex !== -1) {
                                    const existing = arr[existingIndex];
                                    for (const key of /** @type {(keyof typeof newItem)[]} */ (Object.keys(newItem))) {
                                        if (key !== 'inheritedFrom' && newItem[key] && !existing[key]) {
                                            /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (existing))[
                                                key
                                            ] = newItem[key];
                                        }
                                    }
                                } else if (!isIgnored(ignored, type, newItem)) {
                                    // The class that declares it, which is not the superclass when it inherits it too.
                                    newItem.inheritedFrom = currItem.inheritedFrom ?? {
                                        name: klass.name,
                                        ...resolution,
                                    };

                                    arr.push(newItem);
                                }
                            });
                        });
                        for (const name of /** @type {ClassWithIgnoredMembers} */ (klass)[IGNORED_MEMBERS] ?? []) {
                            ignored.add(name);
                        }
                    });
                }
            }
        },
    };
}
