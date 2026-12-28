import path from 'node:path';
import { fileURLToPath } from 'node:url';
import virtual from '@chialab/esbuild-plugin-virtual';
import esbuild from 'esbuild';
import { describe, expect, test } from 'vitest';
import metaUrl from '../lib/index.js';

describe('esbuild-plugin-meta-url', () => {
    test('should load a file', async () => {
        const {
            outputFiles: [result, file],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: "export const file = new URL('./file.txt', import.meta.url);",
            },
            format: 'esm',
            outdir: 'out',
            assetNames: '[name]',
            loader: {
                '.txt': 'file',
            },
            bundle: true,
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`// test.spec.js
var file = new URL("./file.txt?hash=4e1243bd", import.meta.url);
export {
  file
};
`);
        expect(file.text).toBe('test\n');
        expect(path.dirname(result.path)).toBe(path.dirname(file.path));
    });

    test('should load a file that was part of another build', async () => {
        const {
            outputFiles: [result, file],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: "export * from './file1.js';export * from './file2.js';",
            },
            assetNames: '[name]-[hash]',
            format: 'esm',
            outdir: 'out',
            loader: {
                '.txt': 'file',
            },
            bundle: true,
            write: false,
            plugins: [
                virtual([
                    {
                        path: './file1.js',
                        contents: "export const file = new URL('./file.txt', import.meta.url);",
                        loader: 'js',
                    },
                    {
                        path: './file2.js',
                        contents: "export const file2 = new URL('./file.txt', import.meta.url);",
                        loader: 'js',
                    },
                ]),
                metaUrl(),
            ],
        });

        expect(result.text).toBe(`// file1.js
var file = new URL("./file-4e1243bd.txt?hash=4e1243bd", import.meta.url);

// file2.js
var file2 = new URL("./file-4e1243bd.txt?hash=4e1243bd", import.meta.url);
export {
  file,
  file2
};
`);
        expect(file.text).toBe('test\n');
        expect(path.dirname(result.path)).toBe(path.dirname(file.path));
    });

    test('should search for non literal references', async () => {
        const {
            outputFiles: [result, file],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: `const fileName = './file.txt';
export const file = new URL(fileName, import.meta.url);`,
            },
            format: 'esm',
            outdir: 'out',
            bundle: true,
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`// test.spec.js
var file = new URL("./file-4e1243bd.txt?hash=4e1243bd", import.meta.url);
export {
  file
};
`);

        expect(file.text).toBe('test\n');
        expect(path.dirname(result.path)).toBe(path.dirname(file.path));
    });

    test('should skip unknown references', async () => {
        const {
            outputFiles: [result],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: 'export const file = new URL(globalThis.test, import.meta.url);',
            },
            format: 'esm',
            outdir: 'out',
            bundle: true,
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`// test.spec.js
var file = new URL(globalThis.test, import.meta.url);
export {
  file
};
`);
    });

    test('should use browser base url for iife', async () => {
        const {
            outputFiles: [result, file],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: "export var file = new URL('./file.txt', import.meta.url);",
            },
            platform: 'browser',
            format: 'iife',
            outdir: 'out',
            loader: {
                '.txt': 'file',
            },
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`(() => {
  var __currentScriptUrl__ = document.currentScript && document.currentScript.src || document.baseURI;
  var file = new URL("./file-4e1243bd.txt?hash=4e1243bd", __currentScriptUrl__);
})();
`);
        expect(file.text).toBe('test\n');
        expect(path.dirname(result.path)).toBe(path.dirname(file.path));
    });

    test('should use node legacy file path', async () => {
        const {
            outputFiles: [result, file],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: "export const file = new URL('./file.txt', import.meta.url);",
            },
            platform: 'node',
            format: 'cjs',
            outdir: 'out',
            loader: {
                '.txt': 'file',
            },
            bundle: true,
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// test.spec.js
var test_spec_exports = {};
__export(test_spec_exports, {
  file: () => file
});
module.exports = __toCommonJS(test_spec_exports);
var file = new URL("./file-4e1243bd.txt?hash=4e1243bd", "file://" + __filename);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  file
});
`);
        expect(file.text).toBe('test\n');
        expect(path.dirname(result.path)).toBe(path.dirname(file.path));
    });

    test('should not resolve a module with warnings', async () => {
        const {
            warnings,
            outputFiles: [result],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: "export const file = new URL('./missing.txt', import.meta.url);",
            },
            format: 'esm',
            outdir: 'out',
            loader: {
                '.txt': 'file',
            },
            bundle: true,
            write: false,
            plugins: [
                virtual([
                    {
                        path: 'npm_module',
                        contents: 'test\n',
                        loader: 'js',
                    },
                ]),
                metaUrl(),
            ],
        });

        expect(result.text).toBe(`// test.spec.js
var file = new URL("./missing.txt", import.meta.url);
export {
  file
};
`);
        expect(warnings).toEqual([
            {
                id: '',
                pluginName: 'meta-url',
                text: "Unable to resolve './missing.txt' file.",
                detail: '',
                notes: [],
                location: {
                    column: 20,
                    file: 'test.spec.js',
                    length: 41,
                    line: 1,
                    lineText: "export const file = new URL('./missing.txt', import.meta.url);",
                    namespace: 'file',
                    suggestion: '',
                },
            },
        ]);
    });

    test('should inline assets with iife format', async () => {
        const {
            outputFiles: [result],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('.', import.meta.url)),
                sourcefile: fileURLToPath(import.meta.url),
                contents: "export const file = new URL('./file.txt', import.meta.url);",
            },
            format: 'iife',
            platform: 'browser',
            outdir: 'out',
            loader: {
                '.txt': 'file',
            },
            bundle: true,
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`(() => {
  // test.spec.js
  var file = new URL("data:text/plain;base64,dGVzdAo=");
})();
`);
    });

    test('should load a file outside and src into the dist folder', async () => {
        const {
            outputFiles: [result, file],
        } = await esbuild.build({
            absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
            stdin: {
                resolveDir: fileURLToPath(new URL('src/', import.meta.url)),
                sourcefile: fileURLToPath(new URL('src/index.js', import.meta.url)),
                contents: "export const file = new URL('../file.txt', import.meta.url);",
            },
            format: 'esm',
            outdir: 'out',
            outbase: fileURLToPath(new URL('src/', import.meta.url)),
            assetNames: '[dir]/[name]-[hash]',
            loader: {
                '.txt': 'file',
            },
            bundle: true,
            write: false,
            plugins: [metaUrl()],
        });

        expect(result.text).toBe(`// src/index.js
var file = new URL("./_.._/file-4e1243bd.txt?hash=4e1243bd", import.meta.url);
export {
  file
};
`);
        expect(file.text).toBe('test\n');
        expect(path.join(path.dirname(result.path), '_.._')).toBe(path.dirname(file.path));
    });

    test('should resolve assets and chunks relative to nested outputs', async () => {
        const fixtures = fileURLToPath(new URL('fixtures/splitting/', import.meta.url));
        const outdir = path.join(fixtures, 'out');
        const { outputFiles } = await esbuild.build({
            absWorkingDir: fixtures,
            entryPoints: ['pages/index.js', 'admin/index.js'],
            format: 'esm',
            outdir: 'out',
            entryNames: '[dir]/[name]',
            assetNames: '[dir]/[name]-[hash]',
            bundle: true,
            splitting: true,
            write: false,
            plugins: [metaUrl()],
        });

        const files = new Map(
            outputFiles.map((file) => [path.relative(outdir, file.path).split(path.sep).join('/'), file])
        );
        const page = files.get('pages/index.js');
        const worker = files.get('worker.js');
        const lazy = [...files.entries()].find(([name]) => /^lazy-.*\.js$/.test(name))?.[1];

        expect(page).toBeDefined();
        expect(worker).toBeDefined();
        expect(lazy).toBeDefined();
        expect(page.text).toContain('new URL("./page-');
        expect(page.text).toContain('new URL("../worker.js?');
        expect(lazy.text).toContain('new URL("./shared/lazy-');

        for (const [name, file] of files) {
            if (!name.endsWith('.js')) {
                continue;
            }
            for (const match of file.text.matchAll(/new URL\("([^"]+)", import\.meta\.url\)/g)) {
                const url = match[1].split('?')[0];
                const target = path.posix.normalize(path.posix.join(path.posix.dirname(name), url));
                expect(files.has(target), `${name} -> ${match[1]}`).toBe(true);
            }
        }
    });
});
