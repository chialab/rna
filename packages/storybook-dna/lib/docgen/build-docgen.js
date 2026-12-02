/**
 * @import { CustomElement } from 'custom-elements-manifest'
 * @import { DocgenPayload, DocgenProviderInput } from 'storybook/internal/types'
 * @import { TagResolver } from './manifest-manager.js'
 */
import { resolve } from 'node:path';
import { getComponentIdFromEntry, getStoryImportPathFromEntry } from 'storybook/internal/common';
import { extractComponentDescription, extractDescription } from 'storybook/internal/csf-tools';
import { mapArgTypes } from './arg-types.js';
import { parseStoryFile, resolveStoryComponent } from './story-file.js';

/**
 * @typedef {DocgenPayload & { warning?: string, customElementsManifest?: { manifestPath: string, declaration: CustomElement } }} DnaDocgenPayload
 */

/**
 * @param {CustomElement} declaration
 * @returns {Record<string, string[]>}
 */
function declarationTags(declaration) {
    /** @type {Record<string, string[]>} */
    const tags = {};
    const summary = declaration.summary?.trim();
    if (summary) {
        tags.summary = [summary];
    }
    if (declaration.deprecated) {
        tags.deprecated = [typeof declaration.deprecated === 'string' ? declaration.deprecated : 'deprecated'];
    }
    return tags;
}

/**
 * Builds the docgen payload of the component of a story file: description and argTypes from the declaration of the
 * custom element named by `meta.component`.
 * @param {DocgenProviderInput} input
 * @param {{ resolver: TagResolver }} context
 * @returns {Promise<DnaDocgenPayload | undefined>}
 */
export async function buildDocgenPayload(input, { resolver }) {
    const storyImportPath = getStoryImportPathFromEntry(input.entry);
    if (!storyImportPath) {
        return undefined;
    }

    const id = getComponentIdFromEntry(input.entry);
    const storyFilePath = resolve(process.cwd(), storyImportPath);
    const csf = parseStoryFile(storyFilePath, input.entry.title);
    if (!csf) {
        return undefined;
    }

    /**
     * @param {string} name
     * @param {{ name: string, message: string }} error
     * @returns {DnaDocgenPayload}
     */
    const fail = (name, error) => ({ id, name, path: storyImportPath, jsDocTags: {}, error });

    const resolved = resolveStoryComponent(csf);
    if ('reason' in resolved) {
        if (resolved.reason === 'no-meta-component') {
            return undefined;
        }
        const componentName = input.entry.title.slice(input.entry.title.lastIndexOf('/') + 1);
        return resolved.reason === 'unresolvable-meta-spread'
            ? fail(componentName, {
                  name: 'unresolvable-meta-spread',
                  message: `\`meta.component\` could not be read because \`${resolved.spread}\` is not a local object literal. Set \`component: '<tag-name>'\` on the meta.`,
              })
            : fail(componentName, {
                  name: 'component-not-a-tag',
                  message: `\`meta.component\` must be the tag name of the element as a string, got \`${resolved.expression}\`.`,
              });
    }

    const { tag } = resolved;
    const found = await resolver.find(tag, { storyFilePath });
    if (!('declaration' in found)) {
        return fail(tag, found);
    }

    const { description, summary, jsDocTags } = extractComponentDescription(
        extractDescription(/** @type {any} */ (csf)._metaStatement, csf.editor) || undefined,
        found.declaration.description,
        declarationTags(found.declaration)
    );

    return {
        id,
        name: tag,
        path: storyImportPath,
        description,
        summary,
        jsDocTags,
        argTypes: /** @type {DocgenPayload['argTypes']} */ (/** @type {unknown} */ (mapArgTypes(found.declaration))),
        renderer: 'dna',
        ...(found.warning ? { warning: found.warning } : {}),
        customElementsManifest: {
            manifestPath: found.manifestPath,
            declaration: found.declaration,
        },
    };
}
