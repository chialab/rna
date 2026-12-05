import { describe, expect, test } from 'vitest';
import { containsComponent, hmrPlugin, injectHmr } from '../lib/index.js';

/**
 * Call a plugin hook.
 * @param {import('vite').Plugin} plugin
 * @param {'transform' | 'resolveId' | 'apply' | 'config'} hook
 * @param {...any} args
 */
function callHook(plugin, hook, ...args) {
    const value = /** @type {any} */ (plugin)[hook];
    const handler = typeof value === 'object' ? value.handler : value;
    return handler.call({}, ...args);
}

describe('containsComponent', () => {
    test('detects DNA decorators', () => {
        expect(
            containsComponent(
                "import { customElement } from '@chialab/dna';\n@customElement('x-foo') class Foo extends Component {}"
            )
        ).toBe(true);
    });

    test('detects compiled decorators', () => {
        expect(
            containsComponent(
                "import { customElement } from '@chialab/dna';\nFoo = __decorate([customElement('x-foo')], Foo);"
            )
        ).toBe(true);
    });

    test('detects the define helper', () => {
        expect(containsComponent("import { define } from '@chialab/dna';\ndefine('x-foo', Foo);")).toBe(true);
    });

    test('detects native definitions', () => {
        expect(containsComponent("customElements.define('x-foo', Foo);")).toBe(true);
    });

    test('ignores modules without definitions', () => {
        expect(containsComponent("import { html } from '@chialab/dna';\nexport const a = html`<div />`;")).toBe(false);
        expect(containsComponent("define('amd-module', [], () => {});")).toBe(false);
    });
});

describe('injectHmr', () => {
    test('injects the runtime and accepts updates', () => {
        const result = injectHmr("import { define } from '@chialab/dna';\ndefine('x-foo', Foo);");
        expect(result?.code).toBe(
            'import "@chialab/hmr-dna";\n' +
                "import { define } from '@chialab/dna';\ndefine('x-foo', Foo);\n" +
                'if (import.meta.hot) {\n    import.meta.hot.accept();\n}\n'
        );
        expect(result?.map.mappings).toBeTruthy();
    });

    test('keeps custom accept handlers', () => {
        const code = "import { define } from '@chialab/dna';\ndefine('x-foo', Foo);\nimport.meta.hot.accept(() => {});";
        expect(injectHmr(code)?.code).toBe(`import "@chialab/hmr-dna";\n${code}`);
    });

    test('does not change modules without definitions', () => {
        expect(injectHmr('export const value = 1;')).toBeNull();
    });
});

describe('hmrPlugin', () => {
    const code = "import { define } from '@chialab/dna';\ndefine('x-foo', Foo);";

    test('applies to the dev server only', () => {
        const plugin = hmrPlugin();
        expect(callHook(plugin, 'apply', {}, { command: 'serve', mode: 'development' })).toBe(true);
        expect(callHook(plugin, 'apply', {}, { command: 'build', mode: 'production' })).toBe(false);
        expect(callHook(plugin, 'apply', {}, { command: 'serve', mode: 'production', isPreview: true })).toBe(false);
        expect(callHook(plugin, 'apply', {}, { command: 'serve', mode: 'test' })).toBe(false);
    });

    test('dedupes DNA', () => {
        expect(callHook(hmrPlugin(), 'config')).toEqual({ resolve: { dedupe: ['@chialab/dna'] } });
    });

    test('transforms source modules', () => {
        const plugin = hmrPlugin();
        expect(callHook(plugin, 'transform', code, '/src/foo.ts')?.code).toContain('import "@chialab/hmr-dna"');
        expect(callHook(plugin, 'transform', code, '/src/foo.tsx?v=123')?.code).toContain('import "@chialab/hmr-dna"');
    });

    test('ignores dependencies, virtual modules and other files', () => {
        const plugin = hmrPlugin();
        expect(callHook(plugin, 'transform', code, '/project/node_modules/foo/index.js')).toBeNull();
        expect(callHook(plugin, 'transform', code, '\0virtual:foo')).toBeNull();
        expect(callHook(plugin, 'transform', code, '/src/foo.css')).toBeNull();
        expect(callHook(plugin, 'transform', code, '/src/foo.html')).toBeNull();
    });

    test('supports include and exclude options', () => {
        const plugin = hmrPlugin({ include: /\.ts$/, exclude: /legacy/ });
        expect(callHook(plugin, 'transform', code, '/src/foo.js')).toBeNull();
        expect(callHook(plugin, 'transform', code, '/src/legacy/foo.ts')).toBeNull();
        expect(callHook(plugin, 'transform', code, '/src/foo.ts')).not.toBeNull();
    });

    test('resolves the runtime from the plugin', () => {
        const plugin = hmrPlugin();
        const resolved = callHook(plugin, 'resolveId', '@chialab/hmr-dna');
        expect(resolved.replaceAll('\\', '/')).toMatch(/hmr-dna\/lib\/index\.js$/);
        expect(callHook(plugin, 'resolveId', '@chialab/dna')).toBeNull();
    });
});
