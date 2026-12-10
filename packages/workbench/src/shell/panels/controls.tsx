import type { Template } from '@chialab/dna';
import { type Args, type ControlSpec, optionLabel, parseControlValue } from '@chialab/vite-plugin-csf';
import { groupBy } from '../../core/group.ts';
import { field, select } from '../ui.ts';

const label = 'wb:min-w-0 wb:break-words wb:text-xs wb:font-medium wb:text-zinc-700';

function renderField(spec: ControlSpec, value: unknown, onChange: (name: string, value: unknown) => void): Template {
    const id = `control-${spec.name}`;
    const emit = (raw: string) => {
        const parsed = parseControlValue(spec, raw);
        if (parsed !== undefined || spec.kind === 'number') {
            onChange(spec.name, parsed);
        }
    };

    switch (spec.kind) {
        case 'boolean':
            return (
                <label class="wb:flex wb:cursor-pointer wb:items-center wb:gap-2.5 wb:text-[13px] wb:text-zinc-800">
                    <input
                        id={id}
                        type="checkbox"
                        class="wb:peer wb:sr-only"
                        checked={value === undefined ? spec.defaultValue === 'true' : Boolean(value)}
                        onchange={(event) => onChange(spec.name, (event.target as HTMLInputElement).checked)}
                    />
                    <span
                        aria-hidden="true"
                        class="wb:relative wb:h-5 wb:w-9 wb:shrink-0 wb:rounded-full wb:bg-zinc-300 wb:transition-colors wb:peer-checked:bg-orange-500 wb:peer-focus-visible:outline-2 wb:peer-focus-visible:outline-offset-2 wb:peer-focus-visible:outline-orange-500 wb:after:absolute wb:after:top-0.5 wb:after:left-0.5 wb:after:size-4 wb:after:rounded-full wb:after:bg-white wb:after:shadow-sm wb:after:transition-transform wb:after:content-[''] wb:peer-checked:after:translate-x-4"
                    />
                    <span class="wb:sr-only">{spec.name}</span>
                </label>
            );
        case 'select':
            return (
                <select
                    id={id}
                    class={select}
                    onchange={(event) => emit((event.target as HTMLSelectElement).value)}>
                    {(spec.options ?? []).map((option) => (
                        <option
                            value={String(option)}
                            selected={String(option) === (value == null ? '' : String(value))}>
                            {optionLabel(spec, option)}
                        </option>
                    ))}
                </select>
            );
        case 'color':
            return (
                <input
                    id={id}
                    type="color"
                    class="wb:h-8 wb:w-14 wb:cursor-pointer wb:rounded-lg wb:border wb:border-zinc-300 wb:bg-white wb:p-1"
                    value={typeof value === 'string' ? value : '#000000'}
                    oninput={(event) => emit((event.target as HTMLInputElement).value)}
                />
            );
        case 'json':
            return (
                <textarea
                    id={id}
                    class={`${field} wb:font-mono wb:text-xs`}
                    rows={4}
                    spellCheck={false}
                    // The property, not the children: they are only the default value, which an edit no longer follows.
                    value={JSON.stringify(value, null, 2) ?? ''}
                    onchange={(event) => emit((event.target as HTMLTextAreaElement).value)}
                />
            );
        default:
            return (
                <input
                    id={id}
                    class={field}
                    type={spec.kind === 'number' ? 'number' : 'text'}
                    value={value == null ? '' : String(value)}
                    placeholder={spec.defaultValue ?? ''}
                    oninput={(event) => emit((event.target as HTMLInputElement).value)}
                />
            );
    }
}

export function renderControls(
    specs: ControlSpec[],
    args: Args,
    onChange: (name: string, value: unknown) => void
): Template {
    if (!specs.length) {
        return <p class="wb:p-3 wb:text-sm wb:text-zinc-500">This story has no controls.</p>;
    }

    const categories = groupBy(specs, (spec) => spec.category);
    return (
        <div class="wb:flex wb:flex-col wb:gap-4 wb:p-3">
            {[...categories].map(([category, items]) => (
                <fieldset class="wb:m-0 wb:flex wb:min-w-0 wb:flex-col wb:gap-2 wb:border-0 wb:p-0">
                    <legend class="wb:mb-1 wb:p-0 wb:text-xs wb:font-medium wb:capitalize wb:text-zinc-500">
                        {category}
                    </legend>
                    {items.map((spec) => (
                        <div
                            class={`wb:grid wb:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] wb:gap-x-3 ${spec.kind === 'json' ? 'wb:items-start' : 'wb:items-center'}`}
                            title={spec.description}>
                            <label
                                class={label}
                                for={`control-${spec.name}`}>
                                {spec.name}
                            </label>
                            {renderField(spec, args[spec.name], onChange)}
                        </div>
                    ))}
                </fieldset>
            ))}
        </div>
    );
}
