/** @import { Package } from 'custom-elements-manifest' */

/** @type {Package} */
export const manifest = {
    schemaVersion: '1.0.0',
    modules: [
        {
            kind: 'javascript-module',
            path: 'src/my-button.js',
            declarations: [
                {
                    kind: 'class',
                    name: 'MyButton',
                    tagName: 'my-button',
                    customElement: true,
                    description: 'A button.',
                    members: [
                        {
                            kind: 'field',
                            name: 'label',
                            type: { text: 'string | undefined' },
                            default: 'Click',
                            description: 'The label.',
                        },
                        { kind: 'field', name: 'size', type: { text: "'s' | 'm'" }, privacy: 'public' },
                        { kind: 'field', name: 'internal', type: { text: 'boolean' }, privacy: 'protected' },
                        { kind: 'field', name: 'hidden', type: { text: 'string' }, privacy: 'private' },
                        { kind: 'field', name: 'registry', type: { text: 'number' }, static: true },
                        {
                            kind: 'method',
                            name: 'focus',
                            parameters: [{ name: 'options', type: { text: 'FocusOptions' } }],
                            return: { type: { text: 'void' } },
                        },
                        { kind: 'method', name: 'create', static: true },
                    ],
                    attributes: [{ name: 'label', fieldName: 'label', type: { text: 'string' } }],
                    events: [{ name: 'press', type: { text: 'CustomEvent' }, description: 'Fired on press.' }],
                    slots: [{ name: '', description: 'Default slot.' }],
                    cssProperties: [{ name: '--my-button-color', description: 'The color.' }],
                    cssParts: [{ name: 'base', description: 'The base part.' }],
                    locale: [{ name: 'press', description: 'Press label.' }],
                    icons: [{ name: 'check', description: 'Check icon.' }],
                },
            ],
        },
    ],
};
