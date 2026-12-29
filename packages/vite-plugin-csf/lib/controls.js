import { matchesName } from './names.js';

/**
 * @import { Args, ArgTypes, Parameters } from './types.js'
 */

/**
 * @typedef {'boolean' | 'text' | 'number' | 'select' | 'color' | 'json'} ControlKind
 */

/**
 * @typedef {Object} ControlSpec
 * @property {string} name
 * @property {ControlKind} kind
 * @property {string} category
 * @property {string} [description]
 * @property {string} [defaultValue] Default value from the component (as written in the manifest), shown when the arg
 * is not set.
 * @property {unknown[]} [options]
 * @property {Record<string, string>} [labels]
 */

/**
 * @typedef {Object} ControlArgType
 * @property {false | string | { type?: string; labels?: Record<string, string> }} [control]
 * @property {unknown[]} [options]
 * @property {string} [description]
 * @property {{ category?: string; disable?: boolean; defaultValue?: { summary?: string } }} [table]
 * @property {{ name?: string }} [type]
 */

/**
 * Defaults come from the source code: `'foo'` and `""` are string literals, show their content.
 * @param {string | undefined} value
 */
const unquote = (value) => value?.replace(/^(['"`])(.*)\1$/, '$2');

const SELECT_TYPES = ['select', 'radio', 'inline-radio', 'multi-select', 'check', 'inline-check'];

/**
 * The argTypes of a story, without the controls left out by its `parameters.controls`, as in Storybook: `include` has
 * the names of the only controls to show, `exclude` the ones to hide (names, or a pattern of them).
 * @param {ArgTypes} argTypes
 * @param {Args} args
 * @param {Parameters} [parameters] The parameters of the story.
 * @returns {ArgTypes}
 */
export function filterControls(argTypes, args, parameters) {
    const { include, exclude } = /** @type {{ include?: string[] | RegExp; exclude?: string[] | RegExp }} */ (
        parameters?.controls ?? {}
    );
    if (!include && !exclude) {
        return argTypes;
    }
    const result = { ...argTypes };
    for (const name of new Set([...Object.keys(argTypes), ...Object.keys(args)])) {
        if ((include && !matchesName(name, include)) || (exclude && matchesName(name, exclude))) {
            result[name] = { ...argTypes[name], control: false };
        }
    }
    return result;
}

/**
 * Resolve the controls to show from the story argTypes and args.
 * An argType with `control: false` is hidden; without a control definition, the kind is inferred from the arg value.
 * Controls are only shown for args or argTypes that exist: custom elements manifest argTypes are not wired yet.
 * @param {ArgTypes} argTypes
 * @param {Args} args
 * @returns {ControlSpec[]}
 */
export function resolveControls(argTypes, args) {
    const names = new Set([...Object.keys(argTypes), ...Object.keys(args)]);
    /** @type {ControlSpec[]} */
    const specs = [];

    for (const name of names) {
        const argType = /** @type {ControlArgType} */ (argTypes[name] ?? {});
        if (argType.control === false || argType.table?.disable) {
            continue;
        }

        const control = typeof argType.control === 'string' ? { type: argType.control } : (argType.control ?? {});
        const value = args[name];
        /** @type {ControlSpec} */
        const spec = {
            name,
            kind: 'text',
            category: argType.table?.category ?? 'properties',
            description: argType.description,
            defaultValue: unquote(argType.table?.defaultValue?.summary),
        };

        if (argType.options?.length || (control.type && SELECT_TYPES.includes(control.type))) {
            spec.kind = 'select';
            spec.options = argType.options ?? [];
            spec.labels = /** @type {{ labels?: Record<string, string> }} */ (control).labels;
        } else if (control.type === 'color') {
            spec.kind = 'color';
        } else if (control.type === 'boolean' || typeof value === 'boolean' || argType.type?.name === 'boolean') {
            spec.kind = 'boolean';
        } else if (control.type === 'number' || typeof value === 'number' || argType.type?.name === 'number') {
            spec.kind = 'number';
        } else if (typeof value === 'object' && value !== null) {
            spec.kind = 'json';
        } else if (value === undefined && !argTypes[name]) {
            continue;
        }

        specs.push(spec);
    }

    return specs.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

/**
 * Convert the raw string from a field to the arg value, `undefined` when it cannot be parsed.
 * @param {ControlSpec} spec
 * @param {string} raw
 * @returns {unknown}
 */
export function parseControlValue(spec, raw) {
    switch (spec.kind) {
        case 'number': {
            if (raw === '') {
                return undefined;
            }
            const value = Number(raw);
            return Number.isNaN(value) ? undefined : value;
        }
        case 'json':
            try {
                return JSON.parse(raw);
            } catch {
                return undefined;
            }
        case 'select':
            return spec.options?.find((option) => String(option) === raw) ?? raw;
        default:
            return raw;
    }
}

/**
 * @param {ControlSpec} spec
 * @param {unknown} option
 * @returns {string}
 */
export const optionLabel = (spec, option) => spec.labels?.[String(option)] ?? String(option);
