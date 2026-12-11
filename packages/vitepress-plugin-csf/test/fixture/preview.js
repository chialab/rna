import { fileURLToPath } from 'node:url';

import { defineConfig } from '@chialab/vitepress-plugin-csf';

export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    stories: ['*.stories.js'],
    docs: ['*.mdx'],
    project: './project.js',
    theme: './theme.css',
    cem: { sources: ['button-element.js'] },
    config: {
        tags: { beta: { label: 'Beta', type: 'warning' }, internal: { hidden: true } },
        order: ['Foundations', 'Fixture'],
        // The motion of the stories has no tool: its default value.
        tools: { motion: false },
    },
});
