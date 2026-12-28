import { describe, expect, it } from 'vitest';
import { bundle, createSourceFiles, dnaPlugins, generate } from '../lib/index.js';

const BASE = /* ts */ `
import { Component, customElement, property } from '@chialab/dna';

@customElement('x-floating')
export class Floating extends Component {
    /** Focus the first element. */
    @property({ type: Boolean, attribute: 'auto-focus' })
    autoFocus = false;

    @property({ type: Boolean })
    open = false;

    /** Update the position. */
    reposition() {}
}
`;

/** @param {string} from */
const menu = (from) => /* ts */ `
import { customElement } from '@chialab/dna';
import { Floating } from '${from}';

@customElement('x-menu')
export class Menu extends Floating {
    /** @internal */
    declare autoFocus: boolean;

    /** @ignore */
    reposition() {}
}
`;

/** @param {string} from */
const submenu = (from) => /* ts */ `
import { customElement } from '@chialab/dna';
import { Menu } from '${from}';

@customElement('x-submenu')
export class Submenu extends Menu {}
`;

/**
 * The names of the members and of the attributes of the classes.
 * @param {import('custom-elements-manifest').Package} manifest
 */
function namesOf(manifest) {
    return Object.fromEntries(
        manifest.modules
            .flatMap((module) => module.declarations ?? [])
            .map((item) => {
                const { name, members, attributes } =
                    /** @type {import('custom-elements-manifest').CustomElementDeclaration} */ (item);
                return [name, [...(members ?? []), ...(attributes ?? [])].map((item) => item.name)];
            })
    );
}

const EXPECTED = {
    Floating: ['autoFocus', 'open', 'reposition', 'auto-focus', 'open'],
    Menu: ['open', 'open'],
    Submenu: ['open', 'open'],
};

/** @param {unknown} manifest */
const expectNoTrace = (manifest) => expect(JSON.stringify(manifest)).not.toContain('ignoredMembers');

describe('13-ignored-members', () => {
    it('does not inherit the members that a class declares again with @internal or @ignore', async () => {
        const manifest = await generate(
            await createSourceFiles({
                '/a-submenu.ts': submenu('./menu'),
                '/floating.ts': BASE,
                '/menu.ts': menu('./floating'),
            }),
            { plugins: dnaPlugins }
        );
        expect(namesOf(manifest)).toEqual(EXPECTED);
        expectNoTrace(manifest);
    });

    it('does not inherit them from another package', async () => {
        const manifest = await bundle(
            {
                '@x/floating': await createSourceFiles({ './floating.ts': BASE }),
                '@x/menu': await createSourceFiles({ './menu.ts': menu('@x/floating') }),
                '@x/submenu': await createSourceFiles({ './submenu.ts': submenu('@x/menu') }),
            },
            { plugins: dnaPlugins }
        );
        expect(namesOf(manifest)).toEqual(EXPECTED);
        expectNoTrace(manifest);
    });
});
