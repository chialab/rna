/**
 * @import { CsfFile, ESTreeNode, ReferenceContext, ResolvedMembers } from 'storybook/internal/csf-tools'
 */
import { readFileSync } from 'node:fs';
import {
    isStringLiteral,
    loadCsf,
    oneLineTextOf,
    resolveBindingMembers,
    resolveObjectMembers,
    unwrapExpression,
} from 'storybook/internal/csf-tools';

/**
 * @typedef {{ tag: string } | { reason: 'no-meta-component' } | { reason: 'component-not-a-tag', expression: string } | { reason: 'unresolvable-meta-spread', spread: string }} StoryComponent
 */

/**
 * Parses a story file, CSF 3 or CSF Factories.
 * @param {string} storyFilePath
 * @param {string} title
 * @returns {CsfFile | undefined}
 */
export function parseStoryFile(storyFilePath, title) {
    try {
        const source = readFileSync(storyFilePath, 'utf8');
        return loadCsf(source, { makeTitle: () => title, fileName: storyFilePath }).parse();
    } catch {
        return undefined;
    }
}

/**
 * @param {CsfFile} csf
 * @param {ESTreeNode} node
 * @returns {StoryComponent}
 */
function tagFromNode(csf, node) {
    const unwrapped = /** @type {any} */ (unwrapExpression(node));
    if (isStringLiteral(unwrapped) && unwrapped.value !== '') {
        return { tag: unwrapped.value };
    }
    if (unwrapped.type === 'TemplateLiteral' && unwrapped.expressions.length === 0) {
        const tag = unwrapped.quasis[0]?.value.cooked;
        if (tag) {
            return { tag };
        }
    }
    return { reason: 'component-not-a-tag', expression: csf.editor.source(node) };
}

/**
 * Reads the tag name of the `component` of the meta of a story file, following local spreads.
 * @param {CsfFile} csf
 * @returns {StoryComponent}
 */
export function resolveStoryComponent(csf) {
    const metaNode = /** @type {any} */ (csf)._metaNode;
    if (!metaNode) {
        return { reason: 'no-meta-component' };
    }
    /** @type {ReferenceContext} */
    const ctx = /** @type {any} */ ({ editor: csf.editor, filePath: /** @type {any} */ (csf)._options.fileName ?? '' });
    const members = resolveObjectMembers(metaNode, ctx);
    return componentIn(csf, members, metaNode, ctx, new Set()) ?? { reason: 'no-meta-component' };
}

/**
 * @param {CsfFile} csf
 * @param {ResolvedMembers} members
 * @param {any} object
 * @param {ReferenceContext} ctx
 * @param {Set<unknown>} visited
 * @returns {StoryComponent | undefined}
 */
function componentIn(csf, members, object, ctx, visited) {
    const component = members.properties.component;
    if (component && !members.shadowed.includes('component')) {
        return tagFromNode(csf, component);
    }

    const unreadable = object.properties
        .filter((/** @type {any} */ property) => property.type === 'SpreadElement')
        .filter((/** @type {any} */ spread) => members.unresolved.includes(oneLineTextOf(spread)))
        .reverse();
    for (const spread of unreadable) {
        const found = spreadComponent(csf, spread, ctx, visited);
        if (found || component) {
            return found ?? { reason: 'unresolvable-meta-spread', spread: oneLineTextOf(spread) };
        }
    }

    return component && tagFromNode(csf, component);
}

/**
 * @param {CsfFile} csf
 * @param {any} spread
 * @param {ReferenceContext} ctx
 * @param {Set<unknown>} visited
 * @returns {StoryComponent | undefined}
 */
function spreadComponent(csf, spread, ctx, visited) {
    const local = localObject(unwrapExpression(spread.argument), ctx);
    if (!local || visited.has(local.object)) {
        return { reason: 'unresolvable-meta-spread', spread: oneLineTextOf(spread) };
    }
    return componentIn(csf, local.members, local.object, ctx, new Set(visited).add(local.object));
}

/**
 * @param {any} argument
 * @param {ReferenceContext} ctx
 * @returns {{ object: any, members: ResolvedMembers } | undefined}
 */
function localObject(argument, ctx) {
    if (argument.type === 'ObjectExpression') {
        return { object: argument, members: resolveObjectMembers(argument, ctx) };
    }
    if (argument.type !== 'Identifier') {
        return undefined;
    }
    const declarator = /** @type {any} */ (ctx.editor).scopes.program.bindings.get(argument.name)?.node;
    const init =
        declarator?.type === 'VariableDeclarator' && declarator.init ? unwrapExpression(declarator.init) : undefined;
    const members = resolveBindingMembers(ctx, argument.name);
    return init?.type === 'ObjectExpression' && members ? { object: init, members } : undefined;
}
