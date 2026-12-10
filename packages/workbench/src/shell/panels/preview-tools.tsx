import { globalTypes, viewports, visions } from 'virtual:workbench/config';
import type { Template } from '@chialab/dna';
import type { GlobalValues } from '@chialab/vite-plugin-csf';
import { button, select } from '../ui.ts';

const Row = ({
    label,
    value,
    options,
    onChange,
    children,
}: {
    label: string;
    value: string | undefined;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    children?: Template;
}): Template => (
    <div class="wb:flex wb:items-center wb:gap-2 wb:text-xs wb:text-zinc-600">
        <span class="wb:w-16 wb:shrink-0">{label}</span>
        <select
            aria-label={label}
            class={`${select} wb:min-w-0 wb:flex-1`}
            onchange={(event) => onChange((event.target as HTMLSelectElement).value)}>
            {options.map((option) => (
                <option
                    value={option.value}
                    selected={option.value === value}>
                    {option.label}
                </option>
            ))}
        </select>
        {children}
    </div>
);

/** Viewport, color vision filter and the globals (theme, language...) of the preview. */
export const PreviewTools = ({
    viewport,
    rotated,
    vision,
    globals,
    onTool,
    onGlobal,
}: {
    viewport: string;
    rotated: boolean;
    vision: string;
    globals: GlobalValues;
    /** A tool of the shell changed: the viewport, its rotation or the vision. */
    onTool: (changes: { viewport?: string; rotated?: boolean; vision?: string }) => void;
    /** A global changed. */
    onGlobal: (id: string, value: string) => void;
}): Template => (
    <div class="wb:flex wb:flex-col wb:gap-3 wb:p-3 wb:pt-0">
        <Row
            label="Viewport"
            value={viewport}
            options={viewports.map((item) => ({ value: item.id, label: item.label }))}
            onChange={(value) => onTool({ viewport: value })}>
            {viewport === 'responsive' ? null : (
                <button
                    type="button"
                    class={button}
                    aria-pressed={rotated ? 'true' : 'false'}
                    onclick={() => onTool({ rotated: !rotated })}>
                    Rotate
                </button>
            )}
        </Row>
        <Row
            label="Vision"
            value={vision}
            options={visions.map((item) => ({ value: item.id, label: item.label }))}
            onChange={(value) => onTool({ vision: value })}
        />
        {globalTypes.map((type) => (
            <Row
                label={type.label}
                value={globals[type.id]}
                options={type.options}
                onChange={(value) => onGlobal(type.id, value)}
            />
        ))}
    </div>
);
