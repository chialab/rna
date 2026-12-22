import { defineConfig } from 'vitepress';

// https://vitepress.dev/reference/site-config
export default defineConfig({
    title: 'RNA',
    description: 'Build tools for Web Components.',
    base: '/rna/',
    outDir: '../public',
    appearance: 'force-auto',

    head: [
        ['link', { rel: 'icon', href: '/rna/favicon.png' }],
        ['script', {}, `var _paq = window._paq = window._paq || [];
    /* tracker methods like "setCustomDimension" should be called before "trackPageView" */
    _paq.push(["setDomains", ["*.chialab.github.io/dna","*.chialab.github.io/loock","*.chialab.github.io/rna"]]);
    _paq.push(["disableCookies"]);
    _paq.push(['trackPageView']);
    _paq.push(['enableLinkTracking']);
    (function() {
        var u="https://analytics.chialab.io/";
        _paq.push(['setTrackerUrl', u+'matomo.php']);
        _paq.push(['setSiteId', '2']);
        var d=document, g=d.createElement('script'), s=d.getElementsByTagName('script')[0];
        g.async=true; g.src=u+'matomo.js'; s.parentNode.insertBefore(g,s);
    })();`]
    ],

    themeConfig: {
        logo: '/chialab.svg',

        search: {
            provider: 'local',
        },

        editLink: {
            pattern: 'https://github.com/chialab/rna/edit/main/docs/:path',
            text: 'Suggest changes to this page',
        },

        // https://vitepress.dev/reference/default-theme-config
        nav: [
            {
                text: 'Home',
                link: '/',
            },
            {
                text: 'Guide',
                link: '/guide/',
            },
            {
                text: 'Ecosystem',
                items: [
                    { text: 'DNA', link: 'https://chialab.github.io/dna/' },
                    { text: 'Loock', link: 'https://chialab.github.io/loock/' },
                    { text: 'Synapse', link: 'https://chialab.github.io/synapse/' },
                    { text: 'Catalog', link: 'https://catalog.chialab.io/' },
                ],
            },
            {
                text: 'Chialab',
                link: 'https://www.chialab.it',
            },
        ],

        sidebar: [
            {
                text: 'Get started',
                link: '/guide/',
            },
            {
                text: 'Tools',
                items: [{
                    text: 'CEM Analyzer',
                    link: '/guide/cem-analyzer',
                }],
            },
            {
                text: 'Vite plugins',
                items: [
                    {
                        text: 'vite-plugin-cem',
                        link: '/guide/vite-plugin-cem',
                    },
                    {
                        text: 'vite-plugin-csf',
                        link: '/guide/vite-plugin-csf',
                    },
                    {
                        text: 'vite-plugin-css-modules',
                        link: '/guide/vite-plugin-css-modules',
                    },
                    {
                        text: 'vite-plugin-commonjs',
                        link: '/guide/vite-plugin-commonjs',
                    },
                    {
                        text: 'vite-plugin-isolated-decl',
                        link: '/guide/vite-plugin-isolated-decl',
                    },
                    {
                        text: 'vite-plugin-worker-proxy',
                        link: '/guide/vite-plugin-worker-proxy',
                    },
                    {
                        text: 'vitepress-plugin-csf',
                        link: '/guide/vitepress-plugin-csf',
                    },
                    {
                        text: 'vitepress-plugin-dtcg',
                        link: '/guide/vitepress-plugin-dtcg',
                    },
                    {
                        text: 'Testing accessibility',
                        link: '/guide/testing-accessibility',
                    },
                    {
                        text: 'vitest-axe',
                        link: '/guide/vitest-axe',
                    },
                    {
                        text: 'vitest-csf-visual-regression',
                        link: '/guide/vitest-csf-visual-regression',
                    },
                    {
                        text: 'vitest-plugin-a11y',
                        link: '/guide/vitest-plugin-a11y',
                    },
                    {
                        text: 'vitest-plugin-guidepup',
                        link: '/guide/vitest-plugin-guidepup',
                    },
                    {
                        text: 'vitest-provider-browserstack',
                        link: '/guide/vitest-provider-browserstack',
                    },
                ],
            },
            {
                text: 'DNA',
                items: [
                    {
                        text: 'vite-plugin-hmr-dna',
                        link: '/guide/vite-plugin-hmr-dna',
                    },
                    {
                        text: 'storybook-dna-vite',
                        link: '/guide/storybook-dna-vite',
                    },
                ],
            },
            {
                text: 'Esbuild plugins',
                items: [
                    {
                        text: 'esbuild-plugin-any-file',
                        link: '/guide/esbuild-plugin-any-file',
                    },
                    {
                        text: 'esbuild-plugin-babel',
                        link: '/guide/esbuild-plugin-babel',
                    },
                    {
                        text: 'esbuild-plugin-commonjs',
                        link: '/guide/esbuild-plugin-commonjs',
                    },
                    {
                        text: 'esbuild-plugin-css-import',
                        link: '/guide/esbuild-plugin-css-import',
                    },
                    {
                        text: 'esbuild-plugin-env',
                        link: '/guide/esbuild-plugin-env',
                    },
                    {
                        text: 'esbuild-plugin-html',
                        link: '/guide/esbuild-plugin-html',
                    },
                    {
                        text: 'esbuild-plugin-meta-url',
                        link: '/guide/esbuild-plugin-meta-url',
                    },
                    {
                        text: 'esbuild-plugin-metadata',
                        link: '/guide/esbuild-plugin-metadata',
                    },
                    {
                        text: 'esbuild-plugin-postcss',
                        link: '/guide/esbuild-plugin-postcss',
                    },
                    {
                        text: 'esbuild-plugin-require-resolve',
                        link: '/guide/esbuild-plugin-require-resolve',
                    },
                    {
                        text: 'esbuild-plugin-virtual',
                        link: '/guide/esbuild-plugin-virtual',
                    },
                    {
                        text: 'esbuild-plugin-worker',
                        link: '/guide/esbuild-plugin-worker',
                    },
                ],
            },
            {
                text: 'Postcss plugins',
                items: [
                    {
                        text: 'postcss-dart-sass',
                        link: '/guide/postcss-dart-sass',
                    },
                    {
                        text: 'postcss-url-rebase',
                        link: '/guide/postcss-url-rebase',
                    },
                ],
            },
            {
                text: 'CLI [deprecated]',
                items: [
                    {
                        text: 'JavaScript modules',
                        link: '/guide/building-javascript',
                    },
                    {
                        text: 'CSS',
                        link: '/guide/building-css',
                    },
                    {
                        text: 'Web apps',
                        link: '/guide/building-web-apps',
                    },
                    {
                        text: 'Dev server',
                        link: '/guide/dev-server',
                    },
                ],
            },
            {
                text: 'Tutorials',
                items: [
                    {
                        text: 'Migrate from CRA',
                        link: '/guide/migrate-CRA',
                    },
                ],
            },
        ],

        socialLinks: [
            {
                icon: 'github',
                link: 'https://github.com/chialab/rna',
            },
        ],

        footer: {
            message: 'Build tools for Web Components.',
            copyright: `© ${new Date().getFullYear()} Chia Lab Srl. MIT license.`,
        },
    },
    lastUpdated: true,
});
