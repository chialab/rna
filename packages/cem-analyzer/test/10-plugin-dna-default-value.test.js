import { describe, expect, it } from 'vitest';
import { createSourceFiles, dnaPlugins, generate } from '../lib/index.js';

/**
 * The default of the attributes and of the fields of the element.
 * @param {Record<string, string>} files
 */
async function analyze(files) {
    const manifest = await generate(await createSourceFiles(files), { plugins: dnaPlugins });
    const declaration = /** @type {import('custom-elements-manifest').CustomElementDeclaration} */ (
        manifest.modules[0].declarations?.[0]
    );
    return {
        attributes: Object.fromEntries((declaration.attributes ?? []).map((item) => [item.name, item.default])),
        fields: Object.fromEntries(
            (declaration.members ?? []).map((item) => [item.name, 'default' in item ? item.default : undefined])
        ),
    };
}

describe('10-plugin-dna-default-value', () => {
    it('keeps the declared type of a property with an initializer', async () => {
        const manifest = await generate(
            await createSourceFiles({
                './my-element.ts': /* ts */ `
import { Component, customElement, property, state } from '@chialab/dna';

@customElement('my-element')
export class MyElement extends Component {
    @state({ type: Object })
    error: Error | null = null;

    @property({ type: Array })
    names: string[] = [];

    @property({ type: Number })
    size = 4;
}`,
            }),
            { plugins: dnaPlugins }
        );
        const declaration = /** @type {import('custom-elements-manifest').CustomElementDeclaration} */ (
            manifest.modules[0].declarations?.[0]
        );
        const types = (declaration.members ?? []).map((item) => [
            item.name,
            'type' in item ? item.type?.text : undefined,
        ]);
        expect(Object.fromEntries(types)).toMatchObject({ error: 'Error | null', names: 'string[]', size: 'number' });
    });

    it('uses the defaultValue option of a property without an initializer', async () => {
        const { attributes, fields } = await analyze({
            './my-element.ts': /* ts */ `
import { Component, customElement, property } from '@chialab/dna';

@customElement('my-element')
export class MyElement extends Component {
    @property({ type: Number, defaultValue: 1 })
    get scale(): number {
        return this.getInnerPropertyValue('scale');
    }
    set scale(value: number) {
        this.setInnerPropertyValue('scale', value);
    }

    @property({ type: String, defaultValue: 'user' as const })
    mode: string;

    @property({ type: Number, defaultValue: 2 })
    min = 0;

    @property({ type: Number })
    max = 4;

    @property({ type: Number })
    step: number;
}`,
        });

        expect(attributes).toEqual({ scale: '1', mode: "'user'", min: '0', max: '4', step: undefined });
        expect(fields).toMatchObject({ scale: '1', mode: "'user'", min: '0', max: '4', step: undefined });
    });

    it('uses the defaultValue option of a static property', async () => {
        const { attributes } = await analyze({
            './my-element.js': /* js */ `
import { Component, customElement } from '@chialab/dna';

@customElement('my-element')
export class MyElement extends Component {
    static get properties() {
        return {
            list: { type: Array, defaultValue: [] },
            label: { type: String },
        };
    }
}`,
        });

        expect(attributes).toEqual({ list: '[]', label: undefined });
    });
});
