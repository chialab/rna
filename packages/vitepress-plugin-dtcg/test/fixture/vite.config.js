import { fileURLToPath } from 'node:url';
import cemPlugin from '@chialab/vite-plugin-cem';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import dtcg from '@chialab/vitepress-plugin-dtcg';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
    plugins: [
        csfPlugin({ root, stories: ['*.stories.js'], docs: ['*.mdx'] }),
        cemPlugin({ root, sources: [], fileName: false }),
        dtcg({ tokens: `${root}app.resolver.json` }),
    ],
});
