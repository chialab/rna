/**
 * The protocol of the test runner of the dev server (`tests.ts`) and the shell, over the websocket of Vite, and its
 * helpers.
 *
 * - shell → server: `workbench:tests:request` with a {@link TestsRequest}
 * - server → shell: `workbench:tests:snapshot` with a {@link TestsSnapshot}
 */

export const REQUEST_EVENT = 'workbench:tests:request';
export const SNAPSHOT_EVENT = 'workbench:tests:snapshot';

export type TestState = 'idle' | 'running' | 'passed' | 'failed' | 'skipped';

export interface TestCaseReport {
    /** Full name, suites included. */
    name: string;
    state: TestState;
    duration?: number;
    error?: string;
}

export interface TestFileReport {
    /** Path relative to the root. */
    file: string;
    /** The directory of its package (the closest `package.json`), relative to the root: `''` for the root. */
    package: string;
    /** `idle` until the file is run. */
    state: TestState;
    tests: TestCaseReport[];
    duration?: number;
    /** Failure of the file itself (import error, ...). */
    error?: string;
}

export interface TestsSnapshot {
    /** `starting`: Vitest is being created; `running`: a run is in progress. */
    status: 'idle' | 'starting' | 'running';
    files: Record<string, TestFileReport>;
    /** Failure of the runner, or errors outside the tests. */
    error?: string;
}

export type TestsRequest =
    /** List the test files, without running them. */
    | { type: 'init' }
    /** Run these files, or all of them. */
    | { type: 'run'; files?: string[] }
    | { type: 'cancel' };

export const emptySnapshot = (): TestsSnapshot => ({ status: 'idle', files: {} });

export interface TestsSummary {
    state: TestState;
    passed: number;
    failed: number;
    skipped: number;
    /** Files that were not run yet. */
    idle: number;
}

/** Summarize a set of files: failed if anything failed, running if anything is, passed once all were run. */
export function summarize(files: TestFileReport[]): TestsSummary {
    const summary: TestsSummary = { state: 'idle', passed: 0, failed: 0, skipped: 0, idle: 0 };
    for (const file of files) {
        if (file.state === 'idle') {
            summary.idle += 1;
        }
        if (file.error) {
            summary.failed += 1;
        }
        for (const test of file.tests) {
            if (test.state === 'passed') {
                summary.passed += 1;
            } else if (test.state === 'failed') {
                summary.failed += 1;
            } else if (test.state === 'skipped') {
                summary.skipped += 1;
            }
        }
    }
    if (files.some((file) => file.state === 'running')) {
        summary.state = 'running';
    } else if (summary.failed) {
        summary.state = 'failed';
    } else if (files.length && summary.idle === 0) {
        summary.state = summary.passed ? 'passed' : 'skipped';
    }
    return summary;
}

/**
 * The test files of the package of a module (an import path of the index, `/packages/button/src/button.stories.ts`):
 * the ones of the closest package that contains it and has tests.
 */
export function filesOfModule(snapshot: TestsSnapshot, importPath: string): TestFileReport[] {
    const path = importPath.replace(/^\//, '');
    const files = Object.values(snapshot.files);
    const owner = files
        .map((file) => file.package)
        .filter((directory) => directory === '' || path.startsWith(`${directory}/`))
        .reduce<string | undefined>(
            (best, directory) => (best === undefined || directory.length > best.length ? directory : best),
            undefined
        );
    return owner === undefined ? [] : files.filter((file) => file.package === owner);
}
