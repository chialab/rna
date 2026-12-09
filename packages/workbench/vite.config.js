import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { globSync } from 'tinyglobby';
import { defineConfig } from 'vite';

/**
 * The build of the package, published compiled: Node does not strip the types of the files in `node_modules`, and the
 * projects would compile the sources with their own JSX and decorators options.
 * - `ssr`: the modules, one file each, with the legacy decorators and the JSX of DNA. Their imports stay as they are:
 *   the packages, the modules of the plugins (`virtual:*`) and the stylesheets are resolved by the Vite of the project.
 * - `client`: the stylesheet of the shell, that Tailwind compiles with the utilities of the sources. The variables of
 *   the theme of Tailwind are on the element of the shell (`wb-app`), not on the document.
 * The pages and the other stylesheets are copied as they are.
 */
const SRC = fileURLToPath(new URL('./src', import.meta.url));
const TAILWIND = ['shell/shell.css'];

export default defineConfig({
    root: SRC,
    builder: {},
    oxc: {
        decorator: { legacy: true },
        jsx: { runtime: 'automatic', importSource: '@chialab/dna' },
        // `useDefineForClassFields: false`: the fields of the components are the accessors of DNA.
        assumptions: { setPublicClassFields: true },
        typescript: { removeClassFieldsWithoutInitializer: true },
    },
    build: {
        outDir: '../dist',
        emptyOutDir: false,
        minify: false,
        copyPublicDir: false,
    },
    environments: {
        client: {
            build: {
                rolldownOptions: {
                    input: TAILWIND.map((file) => `${SRC}/${file}`),
                    // At their path in the sources (`originalFileNames` are relative to the root).
                    output: { assetFileNames: (asset) => asset.originalFileNames[0] ?? '[name][extname]' },
                },
            },
        },
        ssr: {
            build: {
                ssr: true,
                rolldownOptions: {
                    input: globSync(['**/*.{ts,tsx}', '!**/*.d.ts'], { cwd: SRC, absolute: true }),
                    // Everything but the modules of the sources and the helpers of the compiler (decorators…).
                    external: (id) =>
                        id.endsWith('.css') ||
                        !(isAbsolute(id) || id.startsWith('.') || id.startsWith('@oxc-project/runtime/')),
                    output: {
                        preserveModules: true,
                        preserveModulesRoot: SRC,
                        entryFileNames: '[name].js',
                    },
                },
            },
        },
    },
    plugins: [
        tailwindcss(),
        {
            name: 'workbench-scope',
            applyToEnvironment: (environment) => environment.name === 'client',
            generateBundle(_, bundle) {
                for (const file of TAILWIND) {
                    const asset = bundle[file];
                    if (asset?.type !== 'asset') {
                        this.error(`${file} was not emitted.`);
                    }
                    const css = String(asset.source);
                    if (!css.includes(':root, :host {')) {
                        this.error(`The variables of the theme of Tailwind are not in ${file}.`);
                    }
                    asset.source = css.replaceAll(':root, :host {', 'wb-app {');
                }
            },
        },
        {
            name: 'workbench-files',
            applyToEnvironment: (environment) => environment.name === 'ssr',
            generateBundle() {
                for (const file of globSync(['**/*.html', '**/*.css', ...TAILWIND.map((file) => `!${file}`)], {
                    cwd: SRC,
                })) {
                    const source = readFileSync(`${SRC}/${file}`, 'utf8');
                    this.emitFile({
                        type: 'asset',
                        fileName: file,
                        // The scripts of the pages are compiled.
                        source: file.endsWith('.html')
                            ? source.replace(/(\ssrc="\.\/[^"]*)\.tsx?"/g, '$1.js"')
                            : source,
                    });
                }
            },
        },
        {
            // `import.meta.env` and `import.meta.hot` are the ones of the Vite of the project: they are left as they are.
            name: 'workbench-import-meta',
            enforce: 'post',
            options(options) {
                const define = options.transform?.define ?? {};
                for (const key of Object.keys(define)) {
                    if (key.startsWith('import.meta.')) {
                        delete define[key];
                    }
                }
            },
        },
    ],
});
