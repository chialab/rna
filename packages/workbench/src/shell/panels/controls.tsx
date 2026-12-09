import type { Template } from '@chialab/dna';
import type { Args } from '@chialab/vite-plugin-csf';
import { type ControlSpec, optionLabel, parseControlValue } from '../controls.ts';
import { field, select } from '../ui.ts';

const label = 'min-w-0 break-words text-xs font-medium text-zinc-700';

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
                <label class="flex cursor-pointer items-center gap-2.5 text-[13px] text-zinc-800">
                    <input
                        id={id}
                        type="checkbox"
                        class="peer sr-only"
                        checked={value === undefined ? spec.defaultValue === 'true' : Boolean(value)}
                        onchange={(event) => onChange(spec.name, (event.target as HTMLInputElement).checked)}
                    />
                    <span
                        aria-hidden="true"
                        class="relative h-5 w-9 shrink-0 rounded-full bg-zinc-300 transition-colors peer-checked:bg-orange-500 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orange-500 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:content-[''] peer-checked:after:translate-x-4"
                    />
                    <span class="sr-only">{spec.name}</span>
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
                    class="h-8 w-14 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
                    value={typeof value === 'string' ? value : '#000000'}
                    oninput={(event) => emit((event.target as HTMLInputElement).value)}
                />
            );
        case 'json':
            return (
                <textarea
                    id={id}
                    class={`${field} font-mono text-xs`}
                    rows={4}
                    spellCheck={false}
                    onchange={(event) => emit((event.target as HTMLTextAreaElement).value)}>
                    {JSON.stringify(value, null, 2)}
                </textarea>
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
        return <p class="p-3 text-sm text-zinc-500">This story has no controls.</p>;
    }

    const categories = Map.groupBy(specs, (spec) => spec.category);
    return (
        <div class="flex flex-col gap-4 p-3">
            {[...categories].map(([category, items]) => (
                <fieldset class="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
                    <legend class="mb-1 p-0 text-xs font-medium capitalize text-zinc-500">{category}</legend>
                    {items.map((spec) => (
                        <div
                            class={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 ${spec.kind === 'json' ? 'items-start' : 'items-center'}`}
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
