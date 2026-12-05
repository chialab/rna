import { describe, expect, it } from 'vitest';
import { bundle, createSourceFiles, dnaPlugins } from '../lib/index.js';

describe('08-bundle', () => {
    it('uses the first source file as the entrypoint of a package', async () => {
        const manifest = await bundle(
            {
                '@x/chart': await createSourceFiles({
                    // the entrypoint comes first, even if it sorts after the other files of the package
                    '/chart/src/index.ts': "export * from './axes'; export * from './chart';",
                    '/chart/src/axes.ts': 'export const AXIS_TICK_SIZE = 6; export function measure() {}',
                    '/chart/src/chart.ts': `
                        import { Component, customElement, property } from '@chialab/dna';
                        @customElement('x-chart')
                        export class Chart extends Component {
                            /** The data. */
                            @property() data = [];
                        }`,
                }),
                '@x/bar': await createSourceFiles({
                    '/bar/src/bar.ts': `
                        import { customElement, property } from '@chialab/dna';
                        import { Chart } from '@x/chart';
                        @customElement('x-bar')
                        export class Bar extends Chart {
                            /** The orientation. */
                            @property() orientation = 'vertical';
                        }`,
                    '/bar/src/index.ts': "export * from './bar';",
                }),
            },
            { plugins: [...dnaPlugins] }
        );

        const chart = manifest.modules.find((module) => module.path === '@x/chart');
        expect(chart?.exports?.map((item) => item.name).sort()).toEqual([
            'AXIS_TICK_SIZE',
            'Chart',
            'measure',
            'x-chart',
        ]);

        const bar = manifest.modules
            .find((module) => module.path === '@x/bar')
            ?.declarations?.find((declaration) => declaration.name === 'Bar');
        const members = /** @type {{ members?: { name: string; inheritedFrom?: unknown }[] }} */ (bar)?.members ?? [];
        expect(members.map((member) => member.name)).toEqual(['data', 'orientation']);
        expect(members.find((member) => member.name === 'data')?.inheritedFrom).toBeTruthy();
    });

    it('uses the only module of a package as its entrypoint', async () => {
        const manifest = await bundle(
            {
                '@x/single': await createSourceFiles({
                    '/single/src/single.ts': 'export class Single {}',
                }),
            },
            { plugins: [...dnaPlugins] }
        );
        expect(
            manifest.modules.find((module) => module.path === '@x/single')?.exports?.map((item) => item.name)
        ).toEqual(['Single']);
    });
});
