/**
 * The protocol of the test runner of the dev server (`@chialab/vite-plugin-csf/tests`) and the page of a viewer, over
 * the websocket of Vite, and its helpers.
 *
 * - page → server: `csf:tests:request` with a {@link TestsRequest};
 * - server → page: `csf:tests:snapshot` with a {@link TestsSnapshot}.
 */

export const REQUEST_EVENT = 'csf:tests:request';
export const SNAPSHOT_EVENT = 'csf:tests:snapshot';

/**
 * @typedef {'idle' | 'running' | 'passed' | 'failed' | 'skipped'} TestState
 */

/**
 * @typedef {Object} TestCaseReport
 * @property {string} name Full name, suites included.
 * @property {TestState} state
 * @property {number} [duration]
 * @property {string} [error]
 */

/**
 * @typedef {Object} TestFileReport
 * @property {string} file Path relative to the root.
 * @property {TestState} state `idle` until the file is run.
 * @property {TestCaseReport[]} tests
 * @property {number} [duration]
 * @property {string} [error] Failure of the file itself (import error, a file that is not a test of the Vitest
 * config…).
 */

/**
 * The test files of a `vitest` field of the stories (of the meta or of a story).
 * @typedef {Object} TestsDeclaration
 * @property {string[]} files The files that its paths and globs match, relative to the root.
 * @property {string[]} unmatched Its paths and globs that match no file.
 */

/**
 * The test files of a stories module: the ones of its meta, and the ones of each story (by export name: only the
 * stories that have a `vitest` field).
 * @typedef {TestsDeclaration & { stories: Record<string, TestsDeclaration> }} ModuleTests
 */

/**
 * @typedef {Object} TestsSnapshot
 * @property {'idle' | 'starting' | 'running'} status `starting`: Vitest is being created; `running`: a run is in
 * progress.
 * @property {Record<string, TestFileReport>} files The test files of the stories, every file once.
 * @property {Record<string, ModuleTests>} modules By import path of the stories modules (`/src/button.stories.ts`):
 * only the ones that declare tests.
 * @property {string} [error] Failure of the runner, or errors outside the tests.
 */

/**
 * `init` lists the test files without running them; `run` runs the given files, or all the ones of the stories.
 * @typedef {{ type: 'init' } | { type: 'run'; files?: string[] } | { type: 'cancel' }} TestsRequest
 */

/** @returns {TestsSnapshot} */
export const emptySnapshot = () => ({ status: 'idle', files: {}, modules: {} });

/**
 * @typedef {Object} TestsSummary
 * @property {TestState} state
 * @property {number} passed
 * @property {number} failed
 * @property {number} skipped
 * @property {number} idle Files that were not run yet.
 */

/**
 * Summarize a set of files: failed if anything failed, running if anything is, passed once all were run.
 * @param {TestFileReport[]} files
 * @returns {TestsSummary}
 */
export function summarize(files) {
    /** @type {TestsSummary} */
    const summary = { state: 'idle', passed: 0, failed: 0, skipped: 0, idle: 0 };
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
 * A story of the index, as the tests need it.
 * @typedef {Object} TestsEntry
 * @property {string} importPath
 * @property {string} [exportName]
 */

/**
 * The test files of a story: the ones of the meta of its module and its own ones, with the paths and the globs that
 * match no file.
 * @param {TestsSnapshot} snapshot
 * @param {TestsEntry} entry
 * @returns {{ files: TestFileReport[]; unmatched: string[] }}
 */
export function testsOfEntry(snapshot, entry) {
    const module = snapshot.modules[entry.importPath];
    const story = entry.exportName ? module?.stories[entry.exportName] : undefined;
    const declarations = /** @type {TestsDeclaration[]} */ ([module, story].filter(Boolean));
    const files = new Set(declarations.flatMap((item) => item.files));
    return {
        files: /** @type {TestFileReport[]} */ ([...files].map((file) => snapshot.files[file]).filter(Boolean)),
        unmatched: [...new Set(declarations.flatMap((item) => item.unmatched))],
    };
}
