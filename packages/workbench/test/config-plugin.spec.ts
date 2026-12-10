import { describe, expect, test } from 'vitest';
import configPlugin, { configModule } from '../src/config-plugin.ts';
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

describe('configPlugin', () => {
    test('sets the title and the head of the shell as they are, `$` included', () => {
        const plugin = configPlugin({ config: { title: 'A $& B $$' }, head: '<meta name="x" content="$& $$">' });
        const transform = plugin.transformIndexHtml as { handler: (html: string) => string };
        expect(transform.handler('<head><title>Workbench</title></head><wb-app></wb-app>')).toBe(
            '<head><title>A $&#38; B $$</title><meta name="x" content="$& $$"></head><wb-app></wb-app>'
        );
    });
});
