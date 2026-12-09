import { describe, expect, test } from 'vitest';
import { configModule } from '../src/config-plugin.ts';
import { resolveConfig } from '../src/options.ts';

describe('configModule', () => {
    test('exports the optional keys that are not set, as undefined', () => {
        const source = configModule(resolveConfig({ title: 'Docs' }));
        expect(source).toContain('export const title = "Docs";');
        expect(source).toContain('export const fonts = undefined;');
    });

    test('exports the optional keys that are set', () => {
        const fonts = { sans: 'Inter', mono: 'Menlo' };
        expect(configModule(resolveConfig({ fonts }))).toContain(`export const fonts = ${JSON.stringify(fonts)};`);
    });
});
