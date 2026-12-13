import { fileURLToPath } from 'node:url';
import cemPlugin from '@chialab/vite-plugin-cem';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * The Vite config of the fixture, with its stories and the analysis of its elements: the site extends it, from its
 * source folder (`docs`), and the markdown of the docs pages is rendered with it.
 */
export default defineConfig({
    plugins: [
        csfPlugin({
            root,
            stories: ['*.stories.js'],
            docs: ['*.mdx'],
            project: './project.js',
            tags: { beta: { label: 'Beta', type: 'warning' }, internal: { hidden: true } },
            order: ['Foundations', 'Fixture'],
        }),
        cemPlugin({ root, sources: ['button-element.js'], fileName: false }),
    ],
});
