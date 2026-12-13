import { afterEach, describe, expect, it } from 'vitest';
import vitepressCsf from '../lib/index.js';
import route, { siteRoute } from '../lib/route.js';
import viteConfig from './fixture/vite.config.js';

/** @param {import('../lib/options.js').SiteOptions} site */
const siteConfig = (site) => ({ vite: { plugins: [...(viteConfig.plugins ?? []), vitepressCsf(site)] } });

describe('the dynamic route of a site', () => {
    afterEach(() => {
        delete (/** @type {any} */ (globalThis).VITEPRESS_CONFIG);
    });

    it('reads the stories and the options of the site from the config that VitePress is resolving', async () => {
        /** @type {any} */ (globalThis).VITEPRESS_CONFIG = siteConfig({ route: '/docs/' });
        expect(route.watch).toEqual(expect.arrayContaining([expect.stringMatching(/\/fixture\/\*\.stories\.js$/)]));
        const pages = await route.paths();
        expect(pages).toContainEqual(
            expect.objectContaining({ params: { id: 'fixture/button/danger', entry: 'fixture-button--danger' } })
        );
    });

    it('reads the config again when a server that restarts resolves it again', () => {
        const config = siteConfig({});
        expect(siteRoute(config)).toBe(siteRoute(config));
        expect(siteRoute(siteConfig({}))).not.toBe(siteRoute(config));
    });

    it('needs the config of VitePress, with the plugin of the site', () => {
        expect(() => route.watch).toThrow('VitePress');
        expect(() => siteRoute({ vite: viteConfig })).toThrow('no plugin of @chialab/vitepress-plugin-csf');
    });
});
