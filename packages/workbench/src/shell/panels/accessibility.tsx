import type { Template } from '@chialab/dna';
import type { AxeViolation } from '../../core/axe.ts';
import type { AxeResultMessage } from '../protocol.ts';
import { Section, SectionAction } from '../section.tsx';

const IMPACT: Record<string, string> = {
    critical: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    serious: 'bg-orange-50 text-orange-700 ring-orange-600/20',
    moderate: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    minor: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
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
        class={`mt-1 flex flex-col gap-1.5 ${indent ? 'ml-5' : ''}`}>
        {violations.map((violation) => (
            <li class="rounded-lg border border-zinc-200 bg-zinc-50 p-2">
                <div class="flex items-center gap-2">
                    <span
                        class={`rounded-full px-1.5 py-px text-[10px] font-medium capitalize ring-1 ring-inset ${IMPACT[violation.impact] ?? IMPACT.minor}`}>
                        {violation.impact}
                    </span>
                    <a
                        href={violation.helpUrl}
                        target="_blank"
                        rel="noreferrer"
                        class="font-mono text-[11px] font-medium text-zinc-900 underline underline-offset-2">
                        {violation.id}
                    </a>
                </div>
                <p class="mt-1 text-zinc-600">{violation.description}</p>
                {violation.nodes?.length ? (
                    <ul class="mt-1.5 flex flex-col gap-1">
                        {violation.nodes.slice(0, 3).map((node) => (
                            <li>
                                <code
                                    class="block truncate font-mono text-[11px] text-zinc-500"
                                    title={node.html}>
                                    {node.target}
                                </code>
                            </li>
                        ))}
                        {violation.nodes.length > 3 ? (
                            <li class="text-[11px] text-zinc-400">+{violation.nodes.length - 3} more</li>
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
                            class={`rounded-full px-1.5 py-px text-[10px] font-medium ring-1 ring-inset ${count ? 'bg-rose-50 text-rose-700 ring-rose-600/20' : 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'}`}>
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
            <div class="flex flex-col gap-2 px-3 pb-3">
                <p class="text-xs text-zinc-500">
                    {done && !done.error
                        ? `${done.passes} rules passed${done.incomplete ? `, ${done.incomplete} need review` : ''}.`
                        : 'Check the story with axe.'}
                </p>
                {done?.error ? <p class="text-xs text-rose-700">{done.error}</p> : null}
                {done && !done.error && !count ? <p class="text-xs text-emerald-700">No violations found.</p> : null}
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
