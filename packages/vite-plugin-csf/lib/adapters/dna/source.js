/// <reference types="vite/client" />
import { Fragment, getProperties, isComponentConstructor } from '@chialab/dna';

/**
 * @import { Template, VObject } from '@chialab/dna'
 * @import { Attribute, ClassField, CustomElementDeclaration, Package } from 'custom-elements-manifest'
 */

/**
 * The manifest of an element, by its tag (`loaded` of `virtual:custom-elements` of `@chialab/vite-plugin-cem`):
 * `undefined` when it is not known.
 * @typedef {(tag: string) => Package | undefined} ManifestOf
 */

/**
 * The options of the source of the stories of DNA.
 * @typedef {object} DnaSourceOptions
 * @property {ManifestOf} [manifest] The manifests of the elements, read in the server (the markdown of the docs, where the
 * classes of the elements may be missing) for the defaults and the attributes of their properties. In the browser, and
 * without a manifest, they come from the classes of the elements.
 */

/**
 * What the source needs of a property of an element: its attribute, its default value and its serializer.
 * @typedef {{ attribute?: string; defaultValue?: unknown; toAttribute?: (value: unknown) => unknown }} PropertyInfo
 */

/**
 * The properties of the elements read from their manifests, by manifest: a change of an element in dev loads a new one.
 * @type {WeakMap<Package, Record<string, PropertyInfo>>}
 */
const manifestProperties = new WeakMap();

/** A literal of the source of a default value: a number, a boolean, `null`, `undefined` or a plain string. */
const LITERAL = /^(?:-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null|undefined|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")$/;

/**
 * The source of a JavaScript literal (`'user'`, `480`), or a function expression, evaluated.
 * @param {string} source
 * @returns {unknown}
 */
const evaluate = (source) => new Function(`return (${source});`)();

/**
 * The default value of a property from its source, when it is a literal; `undefined` otherwise.
 * @param {string | undefined} source
 */
const defaultOf = (source) =>
    source !== undefined && LITERAL.test(source.trim()) ? evaluate(source.trim()) : undefined;

/**
 * The serializer of an attribute (`serialize`, the source of its `toAttribute`), `undefined` when it cannot run.
 * @param {string | undefined} source
 * @returns {PropertyInfo['toAttribute']}
 */
function serializerOf(source) {
    if (!source) {
        return undefined;
    }
    try {
        const serialize = evaluate(source);
        return typeof serialize === 'function' ? /** @type {PropertyInfo['toAttribute']} */ (serialize) : undefined;
    } catch {
        return undefined;
    }
}

/**
 * The properties of an element from its manifest, by name.
 * @param {CustomElementDeclaration} declaration
 */
function propertiesOf(declaration) {
    /** @type {Record<string, PropertyInfo>} */
    const properties = {};
    for (const member of declaration.members ?? []) {
        if (member.kind === 'field' && !member.static) {
            properties[member.name] = { defaultValue: defaultOf(/** @type {ClassField} */ (member).default) };
        }
    }
    for (const attribute of /** @type {(Attribute & { serialize?: string })[]} */ (declaration.attributes ?? [])) {
        if (!attribute.fieldName) {
            continue;
        }
        properties[attribute.fieldName] = {
            defaultValue: defaultOf(attribute.default),
            ...properties[attribute.fieldName],
            attribute: attribute.name,
            toAttribute: serializerOf(attribute.serialize),
        };
    }
    return properties;
}

/**
 * The properties of an element from its manifest.
 * @param {ManifestOf} manifestOf
 * @param {string} tag
 * @returns {Record<string, PropertyInfo> | undefined}
 */
function propertiesOfManifest(manifestOf, tag) {
    const manifest = manifestOf(tag);
    if (!manifest) {
        return undefined;
    }
    let properties = manifestProperties.get(manifest);
    if (!properties) {
        const declaration = /** @type {CustomElementDeclaration | undefined} */ (
            manifest.modules
                .flatMap((module) => module.declarations ?? [])
                .find((item) => 'tagName' in item && item.tagName === tag)
        );
        properties = declaration ? propertiesOf(declaration) : {};
        manifestProperties.set(manifest, properties);
    }
    return properties;
}

/**
 * The properties of the elements read from their classes, by tag (and `is`).
 * @type {Map<string, Record<string, PropertyInfo>>}
 */
const classProperties = new Map();

/**
 * The properties of an element from its class: their attributes and their serializers, with the values of a new element
 * as their defaults, those of its initializers and of the `defaultValue` options, like the defaults of the manifest.
 * @param {string} tag
 * @param {string | undefined} is
 * @returns {Record<string, PropertyInfo> | undefined}
 */
function propertiesOfClass(tag, is) {
    const ctr = typeof customElements !== 'undefined' ? customElements.get(is ?? tag) : undefined;
    if (!ctr || !isComponentConstructor(ctr)) {
        return undefined;
    }
    const prototype = ctr.prototype;
    const defined =
        /** @type {Record<string, { defaultValue?: unknown; toAttribute?: (this: unknown, value: unknown) => unknown; attribute?: string }>} */ (
            getProperties(prototype)
        );
    /** @type {Record<string, unknown> | undefined} */
    let element;
    try {
        element = /** @type {Record<string, unknown>} */ (
            /** @type {unknown} */ (document.createElement(tag, is ? { is } : undefined))
        );
    } catch {
        // An element that cannot be created: the defaultValue options only.
    }
    return Object.fromEntries(
        Object.entries(defined).map(([name, { defaultValue, toAttribute, attribute }]) => [
            name,
            {
                attribute,
                defaultValue: element ? element[name] : defaultValue,
                toAttribute:
                    typeof toAttribute === 'function'
                        ? (/** @type {unknown} */ value) => toAttribute.call(prototype, value)
                        : undefined,
            },
        ])
    );
}

/**
 * The properties of an element: from the manifest in the server, else from its class (`undefined` for an unknown
 * element). Either way, a property whose value is the one of a new element is left out of the source.
 * @param {DnaSourceOptions} options
 * @param {string} tag
 * @param {string | undefined} is
 */
function elementProperties(options, tag, is) {
    // In the browser, the classes: the manifests may be loaded only for some of the elements (the controls).
    const properties =
        options.manifest && import.meta.env?.SSR ? propertiesOfManifest(options.manifest, is ?? tag) : undefined;
    if (properties) {
        return properties;
    }
    const key = is ? `${tag}[is=${is}]` : tag;
    // Kept once the element is defined: it may be defined after a first source.
    const known = classProperties.get(key) ?? propertiesOfClass(tag, is);
    if (known) {
        classProperties.set(key, known);
    }
    return known;
}

/**
 * The value, or what a string with a JSON object or array parses to.
 * @param {unknown} value
 * @returns {unknown}
 */
function parseJsonLike(value) {
    if (typeof value !== 'string') {
        return value;
    }
    const trimmedValue = value.trim();
    if (trimmedValue[0] !== '{' && trimmedValue[0] !== '[') {
        return undefined;
    }
    try {
        return JSON.parse(trimmedValue);
    } catch {
        return undefined;
    }
}

/** @param {unknown} value */
const isObject = (value) => {
    const parsed = parseJsonLike(value);
    return typeof parsed === 'object' && parsed !== null;
};

/** @param {unknown} value */
const isArray = (value) => Array.isArray(parseJsonLike(value));

const voidElements = `area base basefont bgsound br col command embed frame hr image img input isindex keygen link
    menuitem meta nextid param source track wbr`.split(/\s+/);

const inlineElements = `a abbr acronym b bdi bdo big br data del dfn em i ins kbd mark q ruby s samp small span strong
    sub sup time u tt var wbr`.split(/\s+/);

const simpleBlockElements = ['button', 'h1', 'h2', 'h3', 'h4', 'h5'];

/** @param {string} input */
function escapeHtml(input) {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * The markup of a template of DNA, which documents a story: a port of the source decorator of `@chialab/storybook-dna`.
 * The properties equal to the default of their element are left out, objects and arrays are shortened, functions are
 * not shown.
 * @param {Template} vnode
 * @param {DnaSourceOptions} [options]
 * @returns {string}
 */
export function dnaSource(vnode, options = {}) {
    /** @param {Template} child */
    const sourceOf = (child) => dnaSource(child, options);
    if (vnode == null) {
        return '';
    }
    if (typeof vnode !== 'object') {
        return vnode ? String(vnode) : '';
    }
    if (Array.isArray(vnode)) {
        return vnode.map(sourceOf).join('\n');
    }

    const hyperObject = /** @type {VObject} */ (vnode);
    /** @type {Template[]} */
    const children = hyperObject.children
        ? Array.isArray(hyperObject.children)
            ? hyperObject.children
            : [hyperObject.children]
        : [];

    if (hyperObject.type === Fragment) {
        return children.map(sourceOf).join('\n');
    }

    const tag = (typeof hyperObject.type === 'string' && hyperObject.type) || '#unknown';
    if (tag === 'style') {
        return '';
    }

    const properties = /** @type {Record<string, unknown>} */ ({ ...hyperObject.properties });
    const definedProperties = elementProperties(
        options,
        tag,
        /** @type {string | undefined} */ (properties.is) || undefined
    );

    const attrs = Object.keys(properties)
        .map((prop) => {
            if (prop === 'ref' || prop === 'children' || prop === 'class' || prop === 'style') {
                return false;
            }

            if (prop === 'is') {
                return `is="${properties[prop]}"`;
            }

            let value = properties[prop];
            if (value == null) {
                return false;
            }

            const definedProperty = definedProperties?.[prop];
            if (definedProperty?.defaultValue === value) {
                return false;
            }

            const toAttribute = definedProperty?.toAttribute;
            if (toAttribute) {
                value = toAttribute(value) ?? value;
            }
            const normalizedProp = definedProperty?.attribute ?? prop;

            if (value == null || value === false) {
                return false;
            }
            if (isArray(value)) {
                value = '[...]';
            }
            if (value instanceof Date) {
                value = value.toISOString();
            }
            if (isObject(value)) {
                value = '{...}';
            }
            if (typeof value === 'function') {
                return `${normalizedProp}="..."`;
            }
            if (value === true || value === '') {
                return normalizedProp;
            }
            return `${normalizedProp}="${escapeHtml(`${value}`)}"`;
        })
        .filter(Boolean)
        .join(' ');

    if (typeof hyperObject.type === 'function') {
        return `<${hyperObject.type.name}${attrs ? ` ${attrs}` : ''} />`;
    }

    const tagBlock = inlineElements.includes(tag) ? '' : '\n';
    const childrenBlock = [...inlineElements, ...simpleBlockElements].includes(tag) ? '' : '\n';
    if (voidElements.includes(tag)) {
        return `${tagBlock}<${tag}${attrs ? ` ${attrs}` : ''} />${tagBlock}`;
    }
    if (!children.length) {
        return `${tagBlock}<${tag}${attrs ? ` ${attrs}` : ''}></${tag}>${tagBlock}`;
    }

    const prefix = ''.padStart(4, ' ');
    const childContents = children
        .reduce((/** @type {(Template | string)[]} */ acc, /** @type {Template} */ child) => {
            /** @type {Template | string} */
            let convertedChild = child;
            if (typeof child !== 'object') {
                convertedChild = sourceOf(child);
            }

            if (typeof convertedChild === 'string' && typeof acc[acc.length - 1] === 'string') {
                acc[acc.length - 1] += convertedChild;
            } else {
                acc.push(convertedChild);
            }

            return acc;
        }, [])
        .map((child) => sourceOf(child).replace(/\n/g, `\n${prefix}`));

    return `${tagBlock}<${tag}${attrs ? ` ${attrs}` : ''}>${
        childrenBlock ? `${childrenBlock}${prefix}` : ''
    }${childContents.join('')}${childrenBlock}</${tag}>${tagBlock}`;
}
