import type { Args, ArgTypes } from '@chialab/vite-plugin-csf';

export type ControlKind = 'boolean' | 'text' | 'number' | 'select' | 'color' | 'json';

export interface ControlSpec {
    name: string;
    kind: ControlKind;
    category: string;
    description?: string;
    /** Default value from the component (as written in the manifest), shown when the arg is not set. */
    defaultValue?: string;
    options?: unknown[];
    labels?: Record<string, string>;
}

/** Defaults come from the source code: `'foo'` and `""` are string literals, show their content. */
const unquote = (value: string | undefined) => value?.replace(/^(['"`])(.*)\1$/, '$2');

const SELECT_TYPES = ['select', 'radio', 'inline-radio', 'multi-select', 'check', 'inline-check'];

/**
 * Resolve the controls to show from the story argTypes and args.
 * An argType with `control: false` is hidden; without a control definition, the kind is inferred from the arg value.
 * Controls are only shown for args or argTypes that exist: custom elements manifest argTypes are not wired yet.
 */
export function resolveControls(argTypes: ArgTypes, args: Args): ControlSpec[] {
    const names = new Set([...Object.keys(argTypes), ...Object.keys(args)]);
    const specs: ControlSpec[] = [];

    for (const name of names) {
        const argType = (argTypes[name] ?? {}) as {
            control?: false | string | { type?: string; labels?: Record<string, string> };
            options?: unknown[];
            description?: string;
            table?: { category?: string; disable?: boolean; defaultValue?: { summary?: string } };
            type?: { name?: string };
        };
        if (argType.control === false || argType.table?.disable) {
            continue;
        }

        const control = typeof argType.control === 'string' ? { type: argType.control } : (argType.control ?? {});
        const value = args[name];
        const spec: ControlSpec = {
            name,
            kind: 'text',
            category: argType.table?.category ?? 'properties',
            description: argType.description,
            defaultValue: unquote(argType.table?.defaultValue?.summary),
        };

        if (argType.options?.length || (control.type && SELECT_TYPES.includes(control.type))) {
            spec.kind = 'select';
            spec.options = argType.options ?? [];
            spec.labels = (control as { labels?: Record<string, string> }).labels;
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

/** Convert the raw string from a field to the arg value, `undefined` when it cannot be parsed. */
export function parseControlValue(spec: ControlSpec, raw: string): unknown {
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

export const optionLabel = (spec: ControlSpec, option: unknown): string =>
    spec.labels?.[String(option)] ?? String(option);
