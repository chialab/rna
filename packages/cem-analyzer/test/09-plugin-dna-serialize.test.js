import { describe, expect, it } from 'vitest';
import { createSourceFiles, dnaPlugins, generate } from '../lib/index.js';

/**
 * @param {Record<string, string>} files
 */
async function analyze(files) {
    const manifest = await generate(await createSourceFiles(files), { plugins: dnaPlugins });
    return Object.fromEntries(
        (manifest.modules[0].declarations?.[0]?.attributes ?? []).map((attribute) => [
            attribute.name,
            /** @type {{ serialize?: string }} */ (attribute).serialize,
        ])
    );
}

/**
 * @param {string | undefined} source
 * @returns {(value: unknown) => unknown}
 */
function restore(source) {
    return new Function(`return ${source}`)();
}

describe('09-plugin-dna-serialize', () => {
    it('serializes the toAttribute of decorated properties', async () => {
        const attributes = await analyze({
            './my-element.ts': /* ts */ `
import { Component, customElement, property } from '@chialab/dna';

@customElement('my-element')
export class MyElement extends Component {
    @property({
        type: Array,
        toAttribute(value: string[] | undefined) {
            return value?.join(' ') ?? null;
        },
    })
    list: string[] = [];

    @property({
        type: Object,
        toAttribute: (value: { lat: number; lng: number }) => [value.lat, value.lng].join(','),
    })
    point = { lat: 1, lng: 2 };

    @property({
        type: Object,
        toAttribute(this: MyElement, value: { x: number } | null): string | null {
            if (!value) {
                return null;
            }
            const pad = (num: number) => \`\${num}\`.padStart(2, '0');
            return pad((value as { x: number }).x);
        },
    })
    padded: { x: number } | null = null;

    @property({ type: String })
    plain = '';

    @property({
        type: Number,
        toAttribute(value: number | null) {
            return value == null ? null : \`#\${value}\`;
        },
    })
    get accessor(): number | null {
        return this.getInnerPropertyValue('accessor');
    }
    set accessor(value: number | null) {
        this.setInnerPropertyValue('accessor', value);
    }

    get notAProperty() {
        return 1;
    }
}`,
        });

        expect(restore(attributes.accessor)(3)).toBe('#3');
        expect(Object.keys(attributes)).not.toContain('notAProperty');

        expect(restore(attributes.list)(['a', 'b'])).toBe('a b');
        expect(restore(attributes.list)(undefined)).toBe(null);
        expect(restore(attributes.point)({ lat: 1, lng: 2 })).toBe('1,2');
        expect(restore(attributes.padded)({ x: 4 })).toBe('04');
        expect(restore(attributes.padded)(null)).toBe(null);
        expect(attributes.plain).toBeUndefined();
        expect(attributes.list).not.toMatch(/string\[\]/);
        expect(attributes.padded).not.toMatch(/this|as /);
    });

    it('serializes the toAttribute of static properties', async () => {
        const attributes = await analyze({
            './my-element.js': /* js */ `
import { Component, customElement } from '@chialab/dna';

@customElement('my-element')
export class MyElement extends Component {
    static get properties() {
        return {
            list: {
                type: Array,
                toAttribute(value) {
                    return value ? value.join(',') : null;
                },
            },
        };
    }
}`,
        });

        expect(restore(attributes.list)(['a', 'b'])).toBe('a,b');
    });

    it('skips the functions that are not self-contained', async () => {
        const attributes = await analyze({
            './my-element.ts': /* ts */ `
import { Component, customElement, property } from '@chialab/dna';
import { format } from './format';

const SEPARATOR = ' ';
function join(value: string[]) {
    return value.join(SEPARATOR);
}

@customElement('my-element')
export class MyElement extends Component {
    @property({ toAttribute(value) { return format(value); } })
    imported = '';

    @property({ toAttribute(value) { return value.join(SEPARATOR); } })
    module = [];

    @property({ toAttribute: join })
    reference = [];

    @property({ toAttribute(this: MyElement, value) { return this.tagName + value; } })
    thisArg = '';

    @property({ toAttribute(value) { return value instanceof Foo ? 'foo' : 'bar'; } })
    unknownGlobal = '';
}`,
        });

        expect(Object.values(attributes).every((serialize) => serialize === undefined)).toBe(true);
    });
});
