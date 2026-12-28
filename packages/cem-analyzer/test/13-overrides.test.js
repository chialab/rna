import { describe, expect, it } from 'vitest';
import { mergeOverrides } from '../lib/helpers.js';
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

    /**
     * @inheritdoc
     * @ignore
     */
    reposition() {}

    /** @internal */
    cache = 1;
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
 * The overrides of the classes, and the names of their members and attributes, once merged with them.
 * @param {import('custom-elements-manifest').Package} manifest
 */
function summary(manifest) {
    return Object.fromEntries(
        manifest.modules
            .flatMap((module) => module.declarations ?? [])
            .map((item) => {
                const declaration = /** @type {import('custom-elements-manifest').CustomElementDeclaration} */ (item);
                const { members = [], attributes = [] } = mergeOverrides(declaration);
                const { overrides } = /** @type {import('../lib/helpers.js').Superclass} */ (declaration.superclass);
                return [
                    item.name,
                    {
                        overrides,
                        names: [...members, ...attributes]
                            .filter((entry) => !('privacy' in entry) || entry.privacy !== 'private')
                            .map((entry) => entry.name),
                        inherited: declaration.members?.map((member) => member.name),
                    },
                ];
            })
    );
}

const OVERRIDES = { autoFocus: { privacy: 'private' }, reposition: { privacy: 'private' } };
const MEMBERS = ['autoFocus', 'open', 'reposition'];
const EXPECTED = {
    Floating: {
        overrides: undefined,
        names: ['autoFocus', 'open', 'reposition', 'auto-focus', 'open'],
        inherited: MEMBERS,
    },
    Menu: { overrides: OVERRIDES, names: ['open', 'open'], inherited: MEMBERS },
    Submenu: { overrides: OVERRIDES, names: ['open', 'open'], inherited: MEMBERS },
    Popup: {
        overrides: { reposition: { privacy: 'private' } },
        names: ['autoFocus', 'open', 'auto-focus', 'open'],
        inherited: MEMBERS,
    },
};

/**
 * A subclass that documents again a member that its superclass hides.
 * @param {string} from
 */
const popup = (from) => /* ts */ `
import { customElement, property } from '@chialab/dna';
import { Menu } from '${from}';

@customElement('x-popup')
export class Popup extends Menu {
    @property({ type: Boolean, attribute: 'auto-focus' })
    autoFocus = true;
}
`;

describe('13-overrides', () => {
    it('writes in the superclass the inherited members declared again with @internal or @ignore', async () => {
        const manifest = await generate(
            await createSourceFiles({
                '/a-submenu.ts': submenu('./menu'),
                '/floating.ts': BASE,
                '/menu.ts': menu('./floating'),
                '/popup.ts': popup('./menu'),
            }),
            { plugins: dnaPlugins }
        );
        expect(summary(manifest)).toEqual(EXPECTED);
        expect(JSON.stringify(manifest)).not.toContain('cache');
    });

    it('writes them for the members of another package too', async () => {
        const manifest = await bundle(
            {
                '@x/floating': await createSourceFiles({ './floating.ts': BASE }),
                '@x/menu': await createSourceFiles({ './menu.ts': menu('@x/floating') }),
                '@x/submenu': await createSourceFiles({ './submenu.ts': submenu('@x/menu') }),
                '@x/popup': await createSourceFiles({ './popup.ts': popup('@x/menu') }),
            },
            { plugins: dnaPlugins }
        );
        expect(summary(manifest)).toEqual(EXPECTED);
    });

    it('does not hide a static member with the name of a hidden one', async () => {
        const manifest = await generate(
            await createSourceFiles({
                '/icon.ts': /* ts */ `
import { Component, customElement } from '@chialab/dna';

@customElement('x-icon')
export class Icon extends Component {
    /** Render an icon. */
    static render() {}

    /**
     * @inheritdoc
     * @internal
     */
    render() {}
}`,
            }),
            { plugins: dnaPlugins }
        );
        expect(summary(manifest).Icon).toMatchObject({ names: ['render'] });
    });
});
