import csf from '@chialab/vitepress-plugin-csf';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitepress';
import viteConfig from '../vite.config.js';

export default defineConfig({
    title: 'Fixture',
    srcDir: 'docs',
    vite: mergeConfig(viteConfig, { plugins: [csf()] }),
});
