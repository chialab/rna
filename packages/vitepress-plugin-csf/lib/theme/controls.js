import { optionLabel, parseControlValue } from '@chialab/vite-plugin-csf';
import { h } from 'vue';

/**
 * @import { Args, ControlSpec } from '@chialab/vite-plugin-csf'
 */

/**
 * The field of a control.
 * @param {ControlSpec} spec
 * @param {unknown} value
 * @param {(name: string, value: unknown) => void} onChange
 */
function field(spec, value, onChange) {
    const id = `vp-csf-control-${spec.name}`;
    /** @param {string} raw */
    const emit = (raw) => {
        const parsed = parseControlValue(spec, raw);
        if (parsed !== undefined || spec.kind === 'number') {
            onChange(spec.name, parsed);
        }
    };
    /** @param {Event} event */
    const targetValue = (event) => /** @type {HTMLInputElement} */ (event.target).value;
    switch (spec.kind) {
        case 'boolean':
            return h('input', {
                id,
                type: 'checkbox',
                role: 'switch',
                class: 'vp-csf-switch',
                checked: value === undefined ? spec.defaultValue === 'true' : Boolean(value),
                onChange: (/** @type {Event} */ event) =>
                    onChange(spec.name, /** @type {HTMLInputElement} */ (event.target).checked),
            });
        case 'select':
            return h(
                'select',
                { id, class: 'vp-csf-field', onChange: (/** @type {Event} */ event) => emit(targetValue(event)) },
                (spec.options ?? []).map((option) =>
                    h(
                        'option',
                        { value: String(option), selected: String(option) === (value == null ? '' : String(value)) },
                        optionLabel(spec, option)
                    )
                )
            );
        case 'color':
            return h('input', {
                id,
                type: 'color',
                class: 'vp-csf-color',
                value: typeof value === 'string' ? value : '#000000',
                onInput: (/** @type {Event} */ event) => emit(targetValue(event)),
            });
        case 'json':
            return h('textarea', {
                id,
                class: 'vp-csf-field vp-csf-field-code',
                rows: 4,
                spellcheck: false,
                value: JSON.stringify(value, null, 2) ?? '',
                onChange: (/** @type {Event} */ event) => emit(targetValue(event)),
            });
        default:
            return h('input', {
                id,
                class: 'vp-csf-field',
                type: spec.kind === 'number' ? 'number' : 'text',
                value: value == null ? '' : String(value),
                placeholder: spec.defaultValue ?? '',
                onInput: (/** @type {Event} */ event) => emit(targetValue(event)),
            });
    }
}

/**
 * The controls of the args of a story, by category.
 * @param {ControlSpec[]} specs
 * @param {Args} args
 * @param {(name: string, value: unknown) => void} onChange
 */
export function renderControls(specs, args, onChange) {
    if (!specs.length) {
        return h('p', { class: 'vp-csf-muted vp-csf-pad' }, 'This story has no controls.');
    }
    return h(
        'div',
        { class: 'vp-csf-controls' },
        [...Map.groupBy(specs, (spec) => spec.category)].map(([category, items]) =>
            h('fieldset', { class: 'vp-csf-fieldset' }, [
                h('legend', category),
                ...items.map((spec) =>
                    h(
                        'div',
                        {
                            class: ['vp-csf-control', spec.kind === 'json' && 'vp-csf-control-top'],
                            title: spec.description,
                        },
                        [
                            h('label', { for: `vp-csf-control-${spec.name}` }, spec.name),
                            field(spec, args[spec.name], onChange),
                        ]
                    )
                ),
            ])
        )
    );
}
