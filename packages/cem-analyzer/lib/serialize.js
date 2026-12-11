/**
 * @import { Node, ObjectProperty } from '@oxc-project/types'
 */
import { print } from './utils.js';

/**
 * Names that a serialized function can reference without declaring them.
 */
const GLOBALS = new Set([
    'undefined',
    'NaN',
    'Infinity',
    'globalThis',
    'Object',
    'Array',
    'String',
    'Number',
    'Boolean',
    'BigInt',
    'Symbol',
    'Date',
    'RegExp',
    'Error',
    'TypeError',
    'RangeError',
    'JSON',
    'Math',
    'Map',
    'Set',
    'WeakMap',
    'WeakSet',
    'Promise',
    'Intl',
    'URL',
    'URLSearchParams',
    'parseInt',
    'parseFloat',
    'isNaN',
    'isFinite',
    'encodeURI',
    'encodeURIComponent',
    'decodeURI',
    'decodeURIComponent',
    'arguments',
]);

const STRIPPED_KEYS = new Set(['typeAnnotation', 'returnType', 'typeParameters', 'typeArguments', 'decorators']);
const TYPE_WRAPPERS = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TSTypeAssertion']);

/**
 * Remove TypeScript syntax from a node, so that it can be printed as plain JavaScript.
 * @param {any} value The node (or list of nodes) to clean.
 * @returns {any} A copy of the node without types.
 */
function stripTypes(value) {
    if (Array.isArray(value)) {
        return value
            .filter((item) => !(item?.type === 'Identifier' && item.name === 'this'))
            .map((item) => stripTypes(item));
    }
    if (!value || typeof value !== 'object') {
        return value;
    }
    if (TYPE_WRAPPERS.has(value.type)) {
        return stripTypes(value.expression);
    }
    if (value.type === 'ParenthesizedExpression') {
        return stripTypes(value.expression);
    }

    /** @type {Record<string, unknown>} */
    const copy = {};
    for (const [key, child] of Object.entries(value)) {
        if (STRIPPED_KEYS.has(key)) {
            copy[key] = key === 'decorators' ? [] : null;
        } else if (key === 'optional' && value.type === 'Identifier') {
            copy[key] = false;
        } else {
            copy[key] = stripTypes(child);
        }
    }
    return copy;
}

/**
 * Collect the names declared by a binding pattern.
 * @param {any} pattern The binding pattern.
 * @param {Set<string>} names The set to fill.
 */
function collectBindings(pattern, names) {
    if (!pattern || typeof pattern !== 'object') {
        return;
    }
    switch (pattern.type) {
        case 'Identifier':
            names.add(pattern.name);
            break;
        case 'ObjectPattern':
            for (const prop of pattern.properties) {
                collectBindings(prop.type === 'RestElement' ? prop.argument : prop.value, names);
            }
            break;
        case 'ArrayPattern':
            for (const element of pattern.elements) {
                collectBindings(element, names);
            }
            break;
        case 'AssignmentPattern':
            collectBindings(pattern.left, names);
            break;
        case 'RestElement':
            collectBindings(pattern.argument, names);
            break;
    }
}

/**
 * Check that a function (already stripped of types) does not depend on anything outside of it.
 * @param {any} fn The function node.
 * @returns {boolean} True if it only uses its own parameters, its own variables and the allowed globals.
 */
function isSelfContained(fn) {
    const declared = new Set();
    /** @type {string[]} */
    const references = [];
    let usesThis = false;

    /**
     * @param {any} node
     * @param {any} parent
     * @param {string} key
     */
    const visit = (node, parent, key) => {
        if (Array.isArray(node)) {
            for (const item of node) {
                visit(item, parent, key);
            }
            return;
        }
        if (!node || typeof node.type !== 'string') {
            return;
        }

        switch (node.type) {
            case 'ThisExpression':
            case 'Super':
                usesThis = true;
                return;
            case 'ImportExpression':
                usesThis = true;
                return;
            case 'FunctionDeclaration':
            case 'FunctionExpression':
            case 'ArrowFunctionExpression':
            case 'ClassDeclaration':
            case 'ClassExpression':
                if (node.id) {
                    declared.add(node.id.name);
                }
                for (const param of node.params ?? []) {
                    collectBindings(param, declared);
                }
                break;
            case 'VariableDeclarator':
                collectBindings(node.id, declared);
                break;
            case 'CatchClause':
                collectBindings(node.param, declared);
                break;
            case 'Identifier': {
                const isPropertyName =
                    (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) ||
                    ((parent.type === 'Property' || parent.type === 'PropertyDefinition') &&
                        key === 'key' &&
                        !parent.computed) ||
                    parent.type === 'MethodDefinition' ||
                    parent.type === 'LabeledStatement' ||
                    parent.type === 'BreakStatement' ||
                    parent.type === 'ContinueStatement';
                if (!isPropertyName) {
                    references.push(node.name);
                }
                return;
            }
        }

        for (const [childKey, child] of Object.entries(node)) {
            if (child && typeof child === 'object') {
                visit(child, node, childKey);
            }
        }
    };

    visit(fn, {}, '');

    return !usesThis && references.every((name) => declared.has(name) || GLOBALS.has(name));
}

/**
 * Serialize a function node as the source of a JavaScript function expression.
 * The function can be restored with `new Function(`return ${source}`)()`, so it must be self-contained:
 * it cannot use `this`, imports or any binding declared outside of it.
 * @param {Node | null | undefined} node The function node.
 * @returns {string | undefined} The source of the function, or undefined when it cannot be serialized.
 */
export function serializeFunction(node) {
    if (node?.type !== 'FunctionExpression' && node?.type !== 'ArrowFunctionExpression') {
        return;
    }

    const fn = stripTypes(node);
    if (!isSelfContained(fn)) {
        return;
    }

    try {
        const source = print(fn);
        new Function(`return ${source}`);
        return source;
    } catch {
        return;
    }
}

/**
 * Serialize the function stored in a property option.
 * @param {Node[]} options The properties of the options object.
 * @param {string} name The name of the option.
 * @returns {string | undefined} The source of the function, or undefined when it cannot be serialized.
 */
export function serializeOption(options, name) {
    return serializeFunction(findOption(options, name)?.value);
}

/**
 * Print the value of a property option as JavaScript source, without types: the `default` of a member, like the
 * source of the initializer of a field.
 * @param {Node[]} options The properties of the options object.
 * @param {string} name The name of the option.
 * @returns {string | undefined} The source of the value, or undefined when the option is missing.
 */
export function printOption(options, name) {
    const option = findOption(options, name);
    return option ? print(stripTypes(option.value)) : undefined;
}

/**
 * Find a property option by its name.
 * @param {Node[]} options The properties of the options object.
 * @param {string} name The name of the option.
 * @returns {ObjectProperty | undefined}
 */
function findOption(options, name) {
    return /** @type {ObjectProperty | undefined} */ (
        options.find((opt) => opt.type === 'Property' && opt.key.type === 'Identifier' && opt.key.name === name)
    );
}
