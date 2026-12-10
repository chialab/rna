import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

describe('package.json', () => {
    test('every export with a module has its file in the package', () => {
        /** @type {Record<string, { default?: string }>} */
        const exports = pkg.exports;
        const missing = Object.entries(exports)
            .filter(
                ([, entry]) =>
                    entry.default && !existsSync(fileURLToPath(new URL(`../${entry.default}`, import.meta.url)))
            )
            .map(([name]) => name);
        expect(missing).toEqual([]);
    });
});
