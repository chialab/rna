import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { globSync } from 'tinyglobby';
import { transformWithOxc } from 'vite';

/**
 * The package is published compiled: Node does not strip the types of the files in `node_modules`, and the projects
 * would compile the sources with their own JSX and decorators options.
 * - TypeScript: one module per file, with the legacy decorators and the JSX of DNA, and `.js` imports;
 * - HTML: the pages, with the scripts compiled;
 * - CSS: as is, but the stylesheets that `tailwindcss` compiles: the one of the shell, with the utilities of the
 *   sources, and the variables of the theme of Tailwind.
 */
const SRC = fileURLToPath(new URL('./src', import.meta.url));
const DIST = fileURLToPath(new URL('./dist', import.meta.url));
/** The stylesheets compiled by Tailwind. */
const TAILWIND = ['shell/shell.css', 'tailwind-theme.css'];

const write = (file, code) => {
    mkdirSync(dirname(join(DIST, file)), { recursive: true });
    writeFileSync(join(DIST, file), code);
};

for (const file of globSync(['**/*.{ts,tsx}', '!**/*.d.ts'], { cwd: SRC })) {
    const result = await transformWithOxc(readFileSync(join(SRC, file), 'utf8'), join(SRC, file), {
        lang: file.endsWith('x') ? 'tsx' : 'ts',
        decorator: { legacy: true },
        jsx: { runtime: 'automatic', importSource: '@chialab/dna' },
        // `useDefineForClassFields: false`: the fields of the components are the accessors of DNA.
        assumptions: { setPublicClassFields: true },
        typescript: { removeClassFieldsWithoutInitializer: true, rewriteImportExtensions: 'rewrite' },
        sourcemap: false,
    });
    write(file.replace(/\.tsx?$/, '.js'), result.code);
}

for (const file of globSync(['**/*.html'], { cwd: SRC })) {
    write(file, readFileSync(join(SRC, file), 'utf8').replace(/(\ssrc="\.\/[^"]*)\.tsx?"/g, '$1.js"'));
}

for (const file of globSync(['**/*.css'], { cwd: SRC })) {
    mkdirSync(dirname(join(DIST, file)), { recursive: true });
    if (TAILWIND.includes(file)) {
        execFileSync('tailwindcss', ['--input', join(SRC, file), '--output', join(DIST, file)], {
            stdio: 'inherit',
            shell: process.platform === 'win32',
        });
    } else {
        copyFileSync(join(SRC, file), join(DIST, file));
    }
}
