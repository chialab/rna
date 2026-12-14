import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig, parse } from '@terrazzo/parser';
import { transformCSSValue } from '@terrazzo/token-tools/css';
import { hexColors } from './values.js';

/**
 * @import { TokenNormalizedSet } from '@terrazzo/parser'
 */

/**
 * The CSS value of a token: the one of a `typography` token is a set of CSS properties.
 * @typedef {string | Record<string, string>} CssValue
 */

/**
 * A token of the DTCG files, with its aliases resolved.
 * @typedef {Object} Token
 * @property {string} id `color.brand.primary`.
 * @property {string} type The `$type` of the token.
 * @property {CssValue} value The value in the default context of every modifier.
 * @property {string} [description]
 * @property {boolean | string} [deprecated]
 * @property {string} [aliasOf] The id of the token this one points to.
 * @property {Record<string, Record<string, CssValue>>} [contexts] The value by context of the modifiers of a resolver
 * that change it, `{ theme: { light: '…', dark: '…' } }`.
 */

/**
 * @param {TokenNormalizedSet} set
 * @param {string} id
 * @returns {CssValue | undefined}
 */
function cssValueOf(set, id) {
    const token = set[id];
    if (!token) {
        return undefined;
    }
    // Without its aliases the value is written as it is, not as a `var()` of a variable the site may not have.
    const value = transformCSSValue(
        /** @type {any} */ ({ ...token, aliasOf: undefined, aliasChain: undefined, partialAliasOf: undefined }),
        {
            tokensSet: set,
            permutation: {},
            transformAlias: (target) => /** @type {any} */ (target.id),
        }
    );
    return typeof value === 'string'
        ? hexColors(value)
        : value && Object.fromEntries(Object.entries(value).map(([property, part]) => [property, hexColors(part)]));
}

/**
 * Read token and resolver files.
 * @param {string[]} paths The files, relative to `root` or absolute.
 * @param {string} root
 * @returns {Promise<{ tokens: Token[]; files: string[] }>} The tokens, and every file read for them.
 */
export async function loadTokens(paths, root) {
    if (!paths.length) {
        return { tokens: [], files: [] };
    }
    /** @type {Set<string>} */
    const files = new Set();
    /** @param {URL} url */
    const read = (url) => {
        files.add(fileURLToPath(url));
        return readFile(url, 'utf-8');
    };
    const inputs = await Promise.all(
        paths.map(async (path) => {
            const filename = pathToFileURL(resolve(root, path));
            return { filename, src: await read(filename) };
        })
    );
    const config = defineConfig({}, { cwd: pathToFileURL(`${resolve(root)}/`) });
    const result = await parse(inputs, { config, req: read, skipLint: true });
    // Plain token files are read as a resolver with a modifier of its own, `tzMode`.
    const modifiers = Object.entries(result.resolver?.source.modifiers ?? {}).filter(([name]) => name !== 'tzMode');
    const base = modifiers.length ? result.resolver.apply(result.resolver.inputDefault) : result.tokens;
    const variants = modifiers.map(([name, modifier]) => ({
        name,
        sets: Object.keys(modifier.contexts).map(
            (context) =>
                /** @type {const} */ ([
                    context,
                    result.resolver.apply({ ...result.resolver.inputDefault, [name]: context }),
                ])
        ),
    }));

    // The parser sorts the tokens by name: they are listed as they are written, a scale in its order.
    const order = [...files];
    /** @param {string} id */
    const positionOf = (id) => {
        const source = base[id]?.source;
        const file = source?.filename ? order.indexOf(fileURLToPath(source.filename)) : -1;
        return [file, source?.node?.loc?.start.offset ?? 0];
    };
    const tokens = Object.keys(base)
        .sort((a, b) => {
            const [fileA = 0, offsetA = 0] = positionOf(a);
            const [fileB = 0, offsetB = 0] = positionOf(b);
            return fileA - fileB || offsetA - offsetB;
        })
        .map((id) => {
            const token = /** @type {NonNullable<typeof base[string]>} */ (base[id]);
            const value = /** @type {CssValue} */ (cssValueOf(base, id));
            const contexts = variants.flatMap(({ name, sets }) => {
                const values = sets.map(([context, set]) => [context, cssValueOf(set, id) ?? value]);
                const changes = values.some(([, other]) => JSON.stringify(other) !== JSON.stringify(value));
                return changes ? [[name, Object.fromEntries(values)]] : [];
            });
            return {
                id,
                type: token.$type,
                value,
                ...(token.$description ? { description: token.$description } : {}),
                ...(token.$deprecated ? { deprecated: token.$deprecated } : {}),
                ...(token.aliasOf ? { aliasOf: token.aliasOf } : {}),
                ...(contexts.length ? { contexts: Object.fromEntries(contexts) } : {}),
            };
        });

    return { tokens, files: [...files] };
}
