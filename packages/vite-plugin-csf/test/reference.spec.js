import { describe, expect, it } from 'vitest';
import { buildArgTypesIndex } from '../lib/cem.js';
import { buildReferenceIndex } from '../lib/reference.js';

const manifest = {
    schemaVersion: '2.0.0',
    modules: [
        {
            kind: 'javascript-module',
            path: 'x.ts',
            declarations: [
                {
                    kind: 'class',
                    name: 'Foo',
                    tagName: 'dna-foo',
                    description: 'A foo.',
                    members: [
                        { kind: 'field', name: 'open', type: { text: 'boolean' }, default: 'false', attribute: 'open' },
                        { kind: 'field', name: 'size', readonly: true, type: { text: 'number' } },
                        { kind: 'field', name: '_secret' },
                        { kind: 'field', name: 'hidden', privacy: 'private' },
                        {
                            kind: 'field',
                            name: 'busy',
                            type: { text: 'boolean' },
                            default: 'false',
                            description: 'The busy state.',
                            attribute: ':busy',
                        },
                        { kind: 'field', name: 'defaults', static: true },
                        {
                            kind: 'method',
                            name: 'toggle',
                            description: 'Toggle it.',
                            parameters: [{ name: 'force', optional: true, type: { text: 'boolean' } }],
                            return: { type: { text: 'void' } },
                        },
                        { kind: 'method', name: 'create', static: true },
                    ],
                    attributes: [
                        { name: 'open', type: { text: 'boolean' } },
                        { name: ':busy' },
                        { name: 'theme', type: { text: 'string' }, description: 'Not linked to a property.' },
                    ],
                    events: [{ name: 'change', type: { text: 'CustomEvent' }, description: 'Fired on change.' }],
                    slots: [{ name: '', description: 'Content.' }, { name: 'icon' }],
                    cssProperties: [{ name: '--foo-color', default: 'red' }],
                    cssParts: [{ name: 'label' }],
                },
                { kind: 'class', name: 'Plain' },
            ],
        },
    ],
};

describe('buildReferenceIndex', () => {
    const reference = buildReferenceIndex(manifest)['dna-foo'];
    const section = (id) => reference?.sections.find((item) => item.id === id);

    it('indexes custom elements only', () => {
        expect(Object.keys(buildReferenceIndex(manifest))).toEqual(['dna-foo']);
        expect(reference?.description).toBe('A foo.');
    });

    it('lists public properties (read-only ones too), without private ones and states', () => {
        expect(section('properties')?.items.map((item) => item.name)).toEqual(['open', 'size']);
        expect(section('properties')?.items[0]).toMatchObject({ type: 'boolean', default: 'false', attribute: 'open' });
        expect(section('static-properties')?.items.map((item) => item.name)).toEqual(['defaults']);
    });

    it('lists attributes, methods with their signature, events, slots and CSS', () => {
        expect(section('attributes')?.items.map((item) => item.name)).toEqual(['theme']);
        expect(section('methods')?.items[0]).toMatchObject({ name: 'toggle', type: '(force?: boolean): void' });
        expect(section('static-methods')?.items.map((item) => item.name)).toEqual(['create']);
        expect(section('events')?.items[0]).toMatchObject({ name: 'change', type: 'CustomEvent' });
        expect(section('slots')?.items.map((item) => item.name)).toEqual(['(default)', 'icon']);
        expect(section('css-properties')?.items[0]).toMatchObject({ name: '--foo-color', default: 'red' });
        expect(section('css-parts')?.items.map((item) => item.name)).toEqual(['label']);
    });

    it('lists the states (`:` attributes) in their own section, with their attribute', () => {
        expect(section('states')?.items).toEqual([
            { name: 'busy', type: 'boolean', default: 'false', description: 'The busy state.', attribute: ':busy' },
        ]);
        expect(reference?.sections.map((item) => item.id).slice(0, 3)).toEqual(['properties', 'states', 'attributes']);
    });

    it('leaves the attributes of the properties out of the attributes, and the section when they are all linked', () => {
        const linked = structuredClone(manifest);
        const declaration = linked.modules[0].declarations[0];
        declaration.attributes = declaration.attributes.filter((attribute) => attribute.name !== 'theme');
        const sections = buildReferenceIndex(linked)['dna-foo']?.sections ?? [];
        expect(sections.find((item) => item.id === 'attributes')).toBeUndefined();
        expect(sections.find((item) => item.id === 'properties')?.items[0]).toMatchObject({ attribute: 'open' });
    });

    it('leaves empty sections out', () => {
        expect(section('css-states')).toBeUndefined();
        expect(section('icons')).toBeUndefined();
    });

    it('leaves out the inherited members that the element hides, and their attributes', () => {
        const [module] = manifest.modules;
        const [foo] = module.declarations;
        const inheritedFrom = { name: 'Base' };
        const declaration = {
            ...foo,
            members: [
                ...foo.members.map((member) => ({ ...member, inheritedFrom })),
                { kind: 'field', name: 'own', type: { text: 'string' } },
            ],
            attributes: [{ name: 'open', fieldName: 'open', inheritedFrom }, { name: 'theme' }],
            superclass: { name: 'Base', overrides: { open: { privacy: 'private' }, toggle: { privacy: 'private' } } },
        };
        const hidden = { ...manifest, modules: [{ ...module, declarations: [declaration] }] };
        const { sections } = buildReferenceIndex(hidden)['dna-foo'];
        const names = (id) => sections.find((item) => item.id === id)?.items.map((item) => item.name);
        expect(names('properties')).toEqual(['size', 'own']);
        expect(names('attributes')).toEqual(['theme']);
        expect(names('methods')).toBeUndefined();
        expect(buildArgTypesIndex(hidden)['dna-foo']).toHaveProperty('own');
        expect(buildArgTypesIndex(hidden)['dna-foo']).not.toHaveProperty('open');
    });
});
