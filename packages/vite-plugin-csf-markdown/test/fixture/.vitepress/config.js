import csfPlugin from '@chialab/vite-plugin-csf/vite';

/** The site of the docs: the pages are the markdown written by the plugin, the stories are mounted live in them. */
export default {
    title: 'Fixture',
    srcDir: 'docs',
    vite: {
        // The Vite root is the source folder of the site.
        plugins: [csfPlugin({ stories: ['../*.stories.js'], project: '../project.js' })],
    },
};
