/**
 * @import { CustomElement } from 'custom-elements-manifest'
 * @import { CsfFile, ESTreeNode, ResolvedStoryArgs, StoryArgsResolver } from 'storybook/internal/csf-tools'
 * @import { StoryDoc, StoryDocsPayload, StoryDocsProviderInput } from 'storybook/internal/types'
 * @import { DnaDocgenPayload } from './build-docgen.js'
 */
import { resolve } from 'node:path';
import { getComponentIdFromEntry, getStoryImportPathFromEntry } from 'storybook/internal/common';
import { storyNameFromExport } from 'storybook/internal/csf';
import {
    authoredSource,
    createStoryArgsResolver,
    createStoryReferenceResolver,
    detachedTextOf,
    extractStoryJSDocInfo,
    noSnippetWarning,
    oneLineTextOf,
    resolveEffectiveRender,
    returnedExpression,
    textOf,
    unresolvedWarning,
    unwrapExpression,
} from 'storybook/internal/csf-tools';
import { dedent } from 'ts-dedent';
import { parseStoryFile, resolveStoryComponent } from './story-file.js';

/**
 * @typedef {{ snippet?: string, warning?: string }} SnippetResult
 */

/**
 * @typedef {Object} StoryDocsContext
 * @property {(componentId: string) => Promise<DnaDocgenPayload | undefined>} getDocgenPayload Reads the docgen payload of a component.
 */

const NO_COMPONENT_WARNING = 'No static snippet: `meta.component` is not set.';

/** A value that a static pass could not read. */
const UNRESOLVED = Symbol('unresolved');

const openStoryReferences = createStoryReferenceResolver();

/**
 * @param {string} input
 */
function escapeHtml(input) {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Evaluates an arg value written as a literal. Objects and arrays are reported as such, without their content.
 * @param {ESTreeNode} node
 * @returns {unknown}
 */
export function evaluateArgValue(node) {
    const unwrapped = /** @type {any} */ (unwrapExpression(node));
    switch (unwrapped.type) {
        case 'Literal':
            if ('regex' in unwrapped || 'bigint' in unwrapped) {
                return UNRESOLVED;
            }
            return unwrapped.value;
        case 'StringLiteral':
        case 'NumericLiteral':
        case 'BooleanLiteral':
            return unwrapped.value;
        case 'NullLiteral':
            return null;
        case 'Identifier':
            return unwrapped.name === 'undefined' ? undefined : UNRESOLVED;
        case 'UnaryExpression':
            if (unwrapped.operator === 'void') {
                return undefined;
            }
            if (
                (unwrapped.operator === '-' || unwrapped.operator === '+') &&
                typeof unwrapped.argument.value === 'number'
            ) {
                return unwrapped.operator === '-' ? -unwrapped.argument.value : unwrapped.argument.value;
            }
            return UNRESOLVED;
        case 'TemplateLiteral':
            return unwrapped.expressions.length === 0 ? unwrapped.quasis[0]?.value.cooked : UNRESOLVED;
        case 'ArrayExpression':
            return [];
        case 'ObjectExpression':
            return {};
        case 'ArrowFunctionExpression':
        case 'FunctionExpression':
            return () => {};
        default:
            return UNRESOLVED;
    }
}

/**
 * Finds how an arg is written in HTML, from the declaration of the element.
 * @param {string} key
 * @param {CustomElement | undefined} declaration
 * @returns {{ name: string, defaultValue?: string }}
 */
function attributeFor(key, declaration) {
    const attribute =
        declaration?.attributes?.find((attr) => attr.fieldName === key) ??
        declaration?.attributes?.find((attr) => attr.name === key);
    const member = declaration?.members?.find(
        (item) => item.kind === 'field' && item.name === (attribute?.fieldName ?? key)
    );
    return {
        name: attribute?.name ?? key,
        defaultValue: attribute?.default ?? /** @type {{ default?: string }} */ (member)?.default,
    };
}

/**
 * Whether a value equals the default value written in the declaration.
 * @param {unknown} value
 * @param {string | undefined} defaultValue
 */
function isDefaultValue(value, defaultValue) {
    if (defaultValue === undefined) {
        return false;
    }
    const text = defaultValue.trim();
    if (typeof value === 'string') {
        return text === JSON.stringify(value) || text === `'${value}'` || text === `\`${value}\``;
    }
    return text === String(value);
}

/**
 * Prints the element that the default DNA render creates, `h(component, args)`, as HTML.
 * @param {string} tag
 * @param {ResolvedStoryArgs} resolved
 * @param {CustomElement | undefined} declaration
 * @returns {SnippetResult}
 */
export function argsSnippet(tag, resolved, declaration) {
    /** @type {string[]} */
    const attributes = [];
    /** @type {string[]} */
    const unresolved = [...resolved.unresolved];
    for (const [key, node] of Object.entries(resolved.args)) {
        if (key.includes('/')) {
            // argTypes of attributes, events, slots, etc. are documentation only.
            continue;
        }
        let value = evaluateArgValue(node);
        if (value === UNRESOLVED) {
            unresolved.push(oneLineTextOf(node));
            continue;
        }
        const { name, defaultValue } = attributeFor(key, declaration);
        if (value == null || value === false || isDefaultValue(value, defaultValue)) {
            continue;
        }
        if (typeof value === 'function') {
            attributes.push(`${name}="..."`);
            continue;
        }
        if (Array.isArray(value)) {
            value = '[...]';
        } else if (typeof value === 'object') {
            value = '{...}';
        }
        attributes.push(value === true || value === '' ? name : `${name}="${escapeHtml(String(value))}"`);
    }

    const warning = unresolvedWarning(unresolved);
    return {
        snippet: `<${tag}${attributes.length ? ` ${attributes.join(' ')}` : ''}></${tag}>`,
        ...(warning ? { warning } : {}),
    };
}

/**
 * Maps the local names of the args in a render function to the arg keys: `(args) => args.label` and
 * `({ label }) => label` both read `label`.
 * @param {any} render
 * @returns {{ argsName?: string, locals: Map<string, string> }}
 */
function renderArgNames(render) {
    const param = render.params?.[0];
    /** @type {Map<string, string>} */
    const locals = new Map();
    if (!param) {
        return { locals };
    }
    if (param.type === 'Identifier') {
        return { argsName: param.name, locals };
    }
    if (param.type === 'ObjectPattern') {
        for (const property of param.properties) {
            if (property.type !== 'Property' || property.computed) {
                continue;
            }
            const key = property.key.type === 'Identifier' ? property.key.name : property.key.value;
            const value = property.value.type === 'AssignmentPattern' ? property.value.left : property.value;
            if (value.type === 'Identifier' && typeof key === 'string') {
                locals.set(value.name, key);
            }
        }
    }
    return { locals };
}

/**
 * Prints a render function that returns a template literal (DNA's `html` or a plain string) as HTML, with the args
 * that are written as literals filled in. Other renders, such as JSX, are printed as they are written.
 * @param {any} render
 * @param {Record<string, ESTreeNode>} args
 * @returns {SnippetResult}
 */
export function renderSnippet(render, args) {
    const expression = /** @type {any} */ (returnedExpression(render));
    if (!expression) {
        return { snippet: detachedTextOf(render) };
    }

    const unwrappedExpression = /** @type {any} */ (unwrapExpression(expression));
    if (typeof unwrappedExpression.value === 'string' && unwrappedExpression.type !== 'TemplateLiteral') {
        // DNA renders the strings returned by a story as HTML.
        return { snippet: dedent(unwrappedExpression.value).trim() };
    }

    const template =
        expression.type === 'TaggedTemplateExpression'
            ? expression.quasi
            : expression.type === 'TemplateLiteral'
              ? expression
              : null;
    if (!template) {
        return { snippet: detachedTextOf(expression) };
    }

    const { argsName, locals } = renderArgNames(render);
    /** @type {string[]} */
    const unresolved = [];
    let html = '';
    template.quasis.forEach((/** @type {any} */ quasi, /** @type {number} */ index) => {
        html += quasi.value.raw;
        const node = template.expressions[index];
        if (!node) {
            return;
        }

        const unwrapped = /** @type {any} */ (unwrapExpression(node));
        /** @type {string | undefined} */
        let key;
        if (
            unwrapped.type === 'MemberExpression' &&
            !unwrapped.computed &&
            unwrapped.object.type === 'Identifier' &&
            unwrapped.object.name === argsName
        ) {
            key = unwrapped.property.name;
        } else if (unwrapped.type === 'Identifier') {
            key = locals.get(unwrapped.name);
        }

        const value = key && key in args ? evaluateArgValue(args[key]) : UNRESOLVED;
        if (value === UNRESOLVED || (value !== null && typeof value === 'object') || typeof value === 'function') {
            unresolved.push(textOf(node));
            html += `\${${textOf(node)}}`;
            return;
        }

        const text = value == null ? '' : String(value);
        html += /=\s*$/.test(quasi.value.raw) ? `"${escapeHtml(text)}"` : escapeHtml(text);
    });

    const warning = unresolvedWarning(unresolved);
    return {
        snippet: dedent(html).trim(),
        ...(warning ? { warning } : {}),
    };
}

/**
 * @param {(string | undefined)[]} parts
 * @returns {{ warning?: string }}
 */
function joinWarnings(parts) {
    const warning = [...new Set(parts.filter(Boolean))].join('\n');
    return warning ? { warning } : {};
}

/**
 * @param {string} exportName
 * @param {StoryArgsResolver} resolver
 * @param {(resolved: ResolvedStoryArgs) => SnippetResult} fallback
 * @returns {SnippetResult}
 */
function authoredOrFallback(exportName, resolver, fallback) {
    const resolved = resolver.resolve(exportName);
    const authored = authoredSource(resolved, resolver.ctx);
    if (authored.kind === 'code') {
        return { snippet: authored.code };
    }
    if (authored.kind === 'disabled') {
        return {};
    }
    const warning = authored.kind === 'unresolvable' ? unresolvedWarning([authored.source]) : undefined;
    const result = fallback(resolved);
    return { ...result, ...joinWarnings([warning, result.warning]) };
}

/**
 * @param {CsfFile} csf
 * @param {string} storyFilePath
 * @param {string | undefined} tag
 * @param {CustomElement | undefined} declaration
 * @returns {(exportName: string) => SnippetResult}
 */
function snippetFactory(csf, storyFilePath, tag, declaration) {
    const resolver = createStoryArgsResolver(csf, {
        filePath: storyFilePath,
        resolveModule: openStoryReferences().resolveModule,
    });

    return (exportName) =>
        authoredOrFallback(exportName, resolver, (resolved) => {
            const render = resolveEffectiveRender(csf, exportName, resolver.ctx);
            if (render.kind === 'resolved') {
                return renderSnippet(render.node, resolved.args);
            }
            /** @type {string[]} */
            const warnings = [];
            if (render.kind === 'unresolved') {
                const node =
                    resolved.storyMembers.properties.render ??
                    resolved.metaMembers.properties.render ??
                    render.shadowedRender;
                warnings.push(unresolvedWarning(node ? [oneLineTextOf(node)] : []) ?? '');
            }
            if (!tag) {
                return joinWarnings([...warnings, NO_COMPONENT_WARNING]);
            }
            if (render.kind === 'unresolved') {
                return joinWarnings([...warnings, noSnippetWarning([])]);
            }
            const result = argsSnippet(tag, resolved, declaration);
            return { ...result, ...joinWarnings([...warnings, result.warning]) };
        });
}

/**
 * @param {CsfFile} csf
 * @param {string} exportName
 * @param {any} story
 * @param {(exportName: string) => SnippetResult} snippetFor
 * @returns {StoryDoc}
 */
function buildStoryDoc(csf, exportName, story, snippetFor) {
    const name = story.name ?? storyNameFromExport(exportName);
    try {
        const result = snippetFor(exportName);
        const { description, summary } = extractStoryJSDocInfo(
            /** @type {any} */ (csf)._storyStatements[exportName],
            csf.editor
        );
        return {
            id: story.id,
            name,
            ...(result.snippet === undefined ? {} : { snippet: result.snippet }),
            ...(result.warning === undefined ? {} : { warning: result.warning }),
            ...(description ? { description } : {}),
            ...(summary === undefined ? {} : { summary }),
        };
    } catch (err) {
        const error = err instanceof Error ? err : undefined;
        return {
            id: story.id,
            name,
            error: { name: error?.name ?? 'Error', message: error?.message ?? String(err) },
        };
    }
}

/**
 * Builds the source snippets of the stories of a story file. Storybook shows them in the docs and in the code panel
 * when the docgen server is enabled, in place of the snippets generated in the preview.
 *
 * - A `parameters.docs.source.code` wins.
 * - A render that returns a template is printed as HTML, with the args written as literals filled in.
 * - A story without a render is printed as the element that the default render creates.
 * @param {StoryDocsProviderInput} input
 * @param {StoryDocsContext} context
 * @returns {Promise<StoryDocsPayload | undefined>}
 */
export async function buildStoryDocsPayload(input, { getDocgenPayload }) {
    const storyImportPath = getStoryImportPathFromEntry(input.entry);
    if (!storyImportPath) {
        return undefined;
    }

    const storyFilePath = resolve(process.cwd(), storyImportPath);
    const csf = parseStoryFile(storyFilePath, input.entry.title);
    if (!csf) {
        return undefined;
    }

    const componentId = getComponentIdFromEntry(input.entry);
    const resolved = resolveStoryComponent(csf);
    /** @type {string | undefined} */
    let tag;
    /** @type {CustomElement | undefined} */
    let declaration;
    let name = input.entry.title.slice(input.entry.title.lastIndexOf('/') + 1);
    if ('tag' in resolved) {
        const docgenPayload = await getDocgenPayload(componentId);
        tag = resolved.tag;
        name = docgenPayload?.name ?? tag;
        declaration = docgenPayload?.customElementsManifest?.declaration;
    }

    const snippetFor = snippetFactory(csf, storyFilePath, tag, declaration);
    const stories = Object.fromEntries(
        Object.entries(/** @type {Record<string, any>} */ (csf._stories)).map(([exportName, story]) => [
            story.id,
            buildStoryDoc(csf, exportName, story, snippetFor),
        ])
    );

    return {
        id: componentId,
        name,
        path: storyImportPath,
        stories,
    };
}
