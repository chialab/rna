import { describe, expect, it } from 'vitest';
import { createSourceFiles, generate } from '../lib/index.js';

describe('12-unexported-declarations', () => {
    it('keeps the exported declarations, the declarations exported by name and the ones a default refers to', async () => {
        const actual = await generate(
            await createSourceFiles({
                './module.js': /* js */ `
const hidden = 1;
const referenced = 2;
const renamed = 3;
export const visible = 4;
export const options = { referenced, visible };
export { renamed as alias };
export default class {}
`,
            })
        );

        const [module] = actual.modules;
        expect(module?.declarations?.map((declaration) => declaration.name)).toEqual([
            'options',
            'referenced',
            'renamed',
            'visible',
        ]);
        expect(JSON.stringify(actual, null, 2)).toMatchSnapshot();
    });

    it('keeps the declarations of a module with many exports', async () => {
        const code = Array.from({ length: 300 }, (_, index) => `export const value${index} = ${index};`).join('\n');
        const actual = await generate(
            await createSourceFiles({
                './many.js': `${code}\nconst hidden = 1;`,
            })
        );

        const [module] = actual.modules;
        expect(module?.declarations).toHaveLength(300);
        expect(module?.declarations?.some((declaration) => declaration.name === 'hidden')).toBe(false);
    });
});
