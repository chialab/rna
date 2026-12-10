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
    /** `idle` until the file is run. */
    state: TestState;
    tests: TestCaseReport[];
    duration?: number;
    /** Failure of the file itself (import error, a file that is not a test of the Vitest config…). */
    error?: string;
}

/** The test files of a `vitest` field of the stories (of the meta or of a story). */
export interface TestsDeclaration {
    /** The files that its paths and globs match, relative to the root. */
    files: string[];
    /** Its paths and globs that match no file. */
    unmatched: string[];
}

/** The test files of a stories module: the ones of its meta, and the ones of each story. */
export interface ModuleTests extends TestsDeclaration {
    /** By export name: only the stories that have a `vitest` field. */
    stories: Record<string, TestsDeclaration>;
}

export interface TestsSnapshot {
    /** `starting`: Vitest is being created; `running`: a run is in progress. */
    status: 'idle' | 'starting' | 'running';
    /** The test files of the stories, every file once. */
    files: Record<string, TestFileReport>;
    /** By import path of the stories modules (`/src/button.stories.ts`): only the ones that declare tests. */
    modules: Record<string, ModuleTests>;
    /** Failure of the runner, or errors outside the tests. */
    error?: string;
}

export type TestsRequest =
    /** List the test files, without running them. */
    | { type: 'init' }
    /** Run these files, or all the ones of the stories. */
    | { type: 'run'; files?: string[] }
    | { type: 'cancel' };

export const emptySnapshot = (): TestsSnapshot => ({ status: 'idle', files: {}, modules: {} });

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

/** An entry of the index, as the tests panel needs it. */
export interface TestsEntry {
    type: 'story' | 'docs';
    importPath: string;
    exportName?: string;
    /** Docs entries: the stories modules of the page. */
    related?: string[];
}

/**
 * The test files of an entry of the index: for a story, the ones of the meta of its module and its own ones; for a docs
 * page, the ones of the meta of its stories modules. With the paths and the globs that match no file.
 */
export function testsOfEntry(
    snapshot: TestsSnapshot,
    entry: TestsEntry
): { files: TestFileReport[]; unmatched: string[] } {
    const declarations: TestsDeclaration[] = [];
    if (entry.type === 'story') {
        const module = snapshot.modules[entry.importPath];
        const story = entry.exportName ? module?.stories[entry.exportName] : undefined;
        declarations.push(...[module, story].filter((item): item is TestsDeclaration => !!item));
    } else {
        for (const importPath of entry.related ?? []) {
            const module = snapshot.modules[importPath];
            if (module) {
                declarations.push(module);
            }
        }
    }
    const files = new Set(declarations.flatMap((item) => item.files));
    return {
        files: [...files].map((file) => snapshot.files[file]).filter((item): item is TestFileReport => !!item),
        unmatched: [...new Set(declarations.flatMap((item) => item.unmatched))],
    };
}
