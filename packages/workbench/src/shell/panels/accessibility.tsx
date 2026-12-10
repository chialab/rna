import type { Template } from '@chialab/dna';
import type { AxeViolation } from '@chialab/vite-plugin-csf/protocol';
import type { AxeResultMessage } from '../protocol.ts';
import { Section, SectionAction } from '../section.tsx';

const IMPACT: Record<string, string> = {
    critical: 'wb:bg-rose-50 wb:text-rose-700 wb:ring-rose-600/20',
    serious: 'wb:bg-orange-50 wb:text-orange-700 wb:ring-orange-600/20',
    moderate: 'wb:bg-amber-50 wb:text-amber-700 wb:ring-amber-600/20',
    minor: 'wb:bg-zinc-100 wb:text-zinc-600 wb:ring-zinc-500/20',
};

/** The violations found by axe on the story. */
export const AxeViolations = ({
    violations,
    indent = true,
}: {
    violations: AxeViolation[];
    indent?: boolean;
}): Template => (
    <ul
        aria-label="Accessibility violations"
        class={`wb:mt-1 wb:flex wb:flex-col wb:gap-1.5 ${indent ? 'wb:ml-5' : ''}`}>
        {violations.map((violation) => (
            <li class="wb:rounded-lg wb:border wb:border-zinc-200 wb:bg-zinc-50 wb:p-2">
                <div class="wb:flex wb:items-center wb:gap-2">
                    <span
                        class={`wb:rounded-full wb:px-1.5 wb:py-px wb:text-[10px] wb:font-medium wb:capitalize wb:ring-1 wb:ring-inset ${IMPACT[violation.impact] ?? IMPACT.minor}`}>
                        {violation.impact}
                    </span>
                    <a
                        href={violation.helpUrl}
                        target="_blank"
                        rel="noreferrer"
                        class="wb:font-mono wb:text-[11px] wb:font-medium wb:text-zinc-900 wb:underline wb:underline-offset-2">
                        {violation.id}
                    </a>
                </div>
                <p class="wb:mt-1 wb:text-zinc-600">{violation.description}</p>
                {violation.nodes?.length ? (
                    <ul class="wb:mt-1.5 wb:flex wb:flex-col wb:gap-1">
                        {violation.nodes.slice(0, 3).map((node) => (
                            <li>
                                <code
                                    class="wb:block wb:truncate wb:font-mono wb:text-[11px] wb:text-zinc-500"
                                    title={node.html}>
                                    {node.target}
                                </code>
                            </li>
                        ))}
                        {violation.nodes.length > 3 ? (
                            <li class="wb:text-[11px] wb:text-zinc-400">+{violation.nodes.length - 3} more</li>
                        ) : null}
                    </ul>
                ) : null}
            </li>
        ))}
    </ul>
);

/** The axe check of the story in the preview: run on demand, from the side panel. */
export const AccessibilityPanel = ({
    result,
    onRun,
}: {
    result?: AxeResultMessage | 'running';
    onRun: () => void;
}): Template => {
    const done = typeof result === 'object' ? result : undefined;
    const count = done?.violations.length ?? 0;
    return (
        <Section
            id="a11y"
            label={
                <>
                    Accessibility
                    {done && !done.error ? (
                        <span
                            class={`wb:rounded-full wb:px-1.5 wb:py-px wb:text-[10px] wb:font-medium wb:ring-1 wb:ring-inset ${count ? 'wb:bg-rose-50 wb:text-rose-700 wb:ring-rose-600/20' : 'wb:bg-emerald-50 wb:text-emerald-700 wb:ring-emerald-600/20'}`}>
                            {count ? count : 'ok'}
                        </span>
                    ) : null}
                </>
            }
            actions={
                <SectionAction
                    label={result === 'running' ? 'Running…' : 'Run'}
                    run={onRun}
                    disabled={result === 'running'}
                />
            }>
            <div class="wb:flex wb:flex-col wb:gap-2 wb:px-3 wb:pb-3">
                <p class="wb:text-xs wb:text-zinc-500">
                    {done && !done.error
                        ? `${done.passes} rules passed${done.incomplete ? `, ${done.incomplete} need review` : ''}.`
                        : 'Check the story with axe.'}
                </p>
                {done?.error ? <p class="wb:text-xs wb:text-rose-700">{done.error}</p> : null}
                {done && !done.error && !count ? (
                    <p class="wb:text-xs wb:text-emerald-700">No violations found.</p>
                ) : null}
                {count ? (
                    <AxeViolations
                        violations={done?.violations ?? []}
                        indent={false}
                    />
                ) : null}
            </div>
        </Section>
    );
};
