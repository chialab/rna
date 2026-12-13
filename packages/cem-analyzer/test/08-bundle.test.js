import { describe, expect, it } from 'vitest';
import { bundle, createSourceFiles, dnaPlugins } from '../lib/index.js';

describe('08-bundle', () => {
    it('resolves the imports of the files with a Windows path', async () => {
        const manifest = await bundle(
            {
                '@x/lib': await createSourceFiles({
                    'C:/project/lib/index.ts': "export * from './alpha.ts'; export const main = 0;",
                    'C:/project/lib/alpha.ts': 'export const alpha = 1;',
                }),
            },
            { plugins: [...dnaPlugins] }
        );

        const module = manifest.modules.find((module) => module.path === '@x/lib');
        expect(module?.exports?.map((item) => item.name).sort()).toEqual(['alpha', 'main']);
    });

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
    it('inherits the icons of a superclass of a package bundled after', async () => {
        const manifest = await bundle(
            {
                '@x/a-crossword': await createSourceFiles({
                    '/crossword/src/index.ts': `
                        import { customElement } from '@chialab/dna';
                        import { Exercise } from '@x/exercise';
                        @customElement('x-crossword')
                        export class Crossword extends Exercise {}`,
                }),
                '@x/exercise': await createSourceFiles({
                    '/exercise/src/index.ts': `
                        import { Component, customElement } from '@chialab/dna';
                        /**
                         * @icon check - The icon of a correct answer.
                         */
                        @customElement('x-exercise')
                        export class Exercise extends Component {}`,
                }),
            },
            { plugins: [...dnaPlugins] }
        );

        const crossword = /** @type {{ icons?: { name: string }[] } | undefined} */ (
            manifest.modules
                .find((module) => module.path === '@x/a-crossword')
                ?.declarations?.find((declaration) => declaration.name === 'Crossword')
        );
        expect(crossword?.icons?.map((icon) => icon.name)).toEqual(['check']);
    });

    it('keeps the type of a member that overrides the one of a superclass in another package', async () => {
        const manifest = await bundle(
            {
                '@x/input': await createSourceFiles({
                    '/input/src/index.ts': `
                        import { Component, customElement } from '@chialab/dna';
                        @customElement('x-input')
                        export class Input extends Component {
                            /** The minimum value. */
                            get defaultMin(): number | null {
                                return null;
                            }
                        }`,
                }),
                '@x/date-field': await createSourceFiles({
                    '/date-field/src/index.ts': `
                        import { customElement } from '@chialab/dna';
                        import { Input } from '@x/input';
                        @customElement('x-date-field')
                        export class DateField extends Input {
                            get defaultMin(): string {
                                return '1970-01-01';
                            }
                        }`,
                }),
            },
            { plugins: [...dnaPlugins] }
        );

        const field = manifest.modules
            .find((module) => module.path === '@x/date-field')
            ?.declarations?.find((declaration) => declaration.name === 'DateField');
        const members =
            /** @type {{ members?: { name: string; type?: { text: string }; description?: string; inheritedFrom?: unknown }[] }} */ (
                field
            )?.members ?? [];
        const defaultMin = members.find((member) => member.name === 'defaultMin');
        expect(defaultMin?.type?.text).toBe('string');
        expect(defaultMin?.description).toBe('The minimum value.');
        expect(defaultMin?.inheritedFrom).toBeUndefined();
    });
});
