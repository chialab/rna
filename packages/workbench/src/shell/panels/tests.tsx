import type { Template } from '@chialab/dna';
import {
    summarize,
    type TestFileReport,
    type TestState,
    type TestsEntry,
    testsOfEntry,
} from '@chialab/vite-plugin-csf/tests/protocol';
import { Section, SectionAction } from '../section.tsx';
import { tests } from '../tests.ts';

const DOTS: Record<TestState, string> = {
    idle: 'wb:bg-zinc-300',
    running: 'wb:animate-pulse wb:bg-amber-400',
    passed: 'wb:bg-emerald-500',
    failed: 'wb:bg-rose-500',
    skipped: 'wb:bg-zinc-400',
};
const TEXT: Record<TestState, string> = {
    idle: 'wb:text-zinc-400',
    running: 'wb:text-amber-500',
    passed: 'wb:text-emerald-600',
    failed: 'wb:text-rose-600',
    skipped: 'wb:text-zinc-400',
};
const MARKS: Record<TestState, string> = { idle: '·', running: '…', passed: '✓', failed: '✗', skipped: '−' };

const Badge = ({ files }: { files: TestFileReport[] }): Template => {
    if (!files.length) {
        return null;
    }
    const summary = summarize(files);
    const label =
        summary.state === 'idle'
            ? 'Tests not run'
            : `${summary.passed} passed${summary.failed ? `, ${summary.failed} failed` : ''}${summary.skipped ? `, ${summary.skipped} skipped` : ''}`;
    return (
        <span
            role="img"
            aria-label={label}
            title={label}
            class={`wb:size-2 wb:shrink-0 wb:rounded-full ${DOTS[summary.state]}`}
        />
    );
};

/**
 * The tests of the selected story, the ones of its `vitest` field and of the one of its meta, run by the dev server.
 * Every change is a render of the shell.
 */
export const TestsPanel = ({
    entry,
    onRun,
    onCancel,
}: {
    /** The selected story. */
    entry?: TestsEntry;
    onRun: (files: string[]) => void;
    onCancel: () => void;
}): Template => {
    if (!tests.available) {
        return null;
    }
    const { snapshot } = tests;
    const { files, unmatched } = entry ? testsOfEntry(snapshot, entry) : { files: [], unmatched: [] };
    const busy = snapshot.status !== 'idle';
    return (
        <Section
            id="tests"
            label={
                <>
                    Tests{busy ? (snapshot.status === 'starting' ? ' · starting…' : ' · running…') : ''}
                    <Badge files={files} />
                </>
            }
            actions={
                <>
                    {busy ? (
                        <SectionAction
                            label="Cancel"
                            run={onCancel}
                            reveal={false}
                        />
                    ) : null}
                    {files.length ? (
                        <SectionAction
                            label="Run"
                            run={() => onRun(files.map((file) => file.file))}
                            disabled={busy}
                        />
                    ) : null}
                </>
            }>
            <div class="wb:flex wb:flex-col">
                {snapshot.error ? (
                    <pre class="wb:m-3 wb:overflow-auto wb:rounded-md wb:bg-rose-50 wb:p-3 wb:text-xs wb:whitespace-pre-wrap wb:text-rose-900">
                        {snapshot.error}
                    </pre>
                ) : null}
                {unmatched.map((pattern) => (
                    <p class="wb:px-3 wb:py-1 wb:text-xs wb:text-amber-700">
                        No test file matches <code class="wb:font-mono">{pattern}</code>.
                    </p>
                ))}
                {files.length ? (
                    files.map((file) => (
                        <div class="wb:px-3 wb:py-2 wb:text-xs">
                            <div class="wb:flex wb:items-center wb:gap-2 wb:font-medium wb:text-zinc-700">
                                <span class={`wb:size-2 wb:rounded-full ${DOTS[file.state]}`} />
                                <span
                                    class="wb:truncate"
                                    title={file.file}>
                                    {file.file.split('/').pop()}
                                </span>
                            </div>
                            {file.error ? (
                                <pre class="wb:mt-1 wb:overflow-auto wb:whitespace-pre-wrap wb:text-rose-700">
                                    {file.error}
                                </pre>
                            ) : null}
                            <ul class="wb:mt-1 wb:flex wb:flex-col wb:gap-0.5">
                                {file.tests.map((test) => (
                                    <li>
                                        <div class="wb:flex wb:gap-2 wb:text-zinc-600">
                                            <span
                                                aria-hidden="true"
                                                class={TEXT[test.state]}>
                                                {MARKS[test.state]}
                                            </span>
                                            <span class="wb:flex-1">{test.name}</span>
                                            {test.duration === undefined ? null : (
                                                <span class="wb:text-zinc-400">{Math.round(test.duration)} ms</span>
                                            )}
                                        </div>
                                        {test.error ? (
                                            <pre class="wb:ml-5 wb:overflow-auto wb:whitespace-pre-wrap wb:text-rose-700">
                                                {test.error}
                                            </pre>
                                        ) : null}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))
                ) : unmatched.length ? null : (
                    <p class="wb:p-3 wb:pt-0 wb:text-xs wb:text-zinc-500">
                        No tests: list them in the <code class="wb:font-mono">vitest</code> field of the story or of its
                        meta.
                    </p>
                )}
            </div>
        </Section>
    );
};
