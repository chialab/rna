import {
    emptySnapshot,
    REQUEST_EVENT,
    SNAPSHOT_EVENT,
    summarize,
    testsOfEntry,
} from '@chialab/vite-plugin-csf/tests/protocol';
import { h, shallowRef } from 'vue';
import { Section, SectionAction } from './section.js';

/**
 * @import { TestFileReport, TestsEntry, TestsRequest, TestsSnapshot, TestState } from '@chialab/vite-plugin-csf/tests/protocol'
 */

/**
 * The client of the test runner of the dev server (`@chialab/vitepress-plugin-csf/tests`), over the websocket of Vite. Not
 * available in a build, which has no server to run the tests, nor in dev without the `tests` option.
 */

/** The state of the tests, once the dev server answered. */
export const tests = shallowRef(/** @type {TestsSnapshot | undefined} */ (undefined));

/** @param {TestsRequest} message */
const request = (message) => import.meta.hot?.send(REQUEST_EVENT, message);

/** Ask the dev server for the tests: in the browser only. */
export function connectTests() {
    if (import.meta.hot && !tests.value) {
        import.meta.hot.on(SNAPSHOT_EVENT, (/** @type {TestsSnapshot} */ snapshot) => {
            tests.value = snapshot;
        });
        request({ type: 'init' });
    }
}

/** @type {Record<TestState, string>} */
const MARKS = { idle: '·', running: '…', passed: '✓', failed: '✗', skipped: '−' };

/**
 * The state of a set of files, as a dot.
 * @param {{ files: TestFileReport[] }} props
 */
const Badge = ({ files }) => {
    if (!files.length) {
        return null;
    }
    const summary = summarize(files);
    const label =
        summary.state === 'idle'
            ? 'Tests not run'
            : `${summary.passed} passed${summary.failed ? `, ${summary.failed} failed` : ''}${summary.skipped ? `, ${summary.skipped} skipped` : ''}`;
    return h('span', {
        role: 'img',
        'aria-label': label,
        title: label,
        class: ['vp-csf-dot', `vp-csf-dot-${summary.state}`],
    });
};

/**
 * The tests of the story on show, the ones of its `vitest` field and of the one of its meta, run by the dev server.
 * @param {{ entry?: TestsEntry }} props
 */
export const TestsPanel = ({ entry }) => {
    const snapshot = tests.value ?? emptySnapshot();
    if (!tests.value) {
        return null;
    }
    const { files, unmatched } = entry ? testsOfEntry(snapshot, entry) : { files: [], unmatched: [] };
    const busy = snapshot.status !== 'idle';
    return Section({
        id: 'tests',
        label: [
            `Tests${busy ? (snapshot.status === 'starting' ? ' · starting…' : ' · running…') : ''}`,
            Badge({ files }),
        ],
        actions: [
            busy ? SectionAction({ label: 'Cancel', run: () => request({ type: 'cancel' }) }) : null,
            files.length
                ? SectionAction({
                      label: 'Run',
                      run: () => request({ type: 'run', files: files.map((file) => file.file) }),
                      disabled: busy,
                  })
                : null,
        ],
        children: h('div', { class: 'vp-csf-tests', 'aria-live': 'polite' }, [
            snapshot.error ? h('pre', { class: 'vp-csf-error' }, snapshot.error) : null,
            ...unmatched.map((pattern) =>
                h('p', { class: 'vp-csf-warning vp-csf-pad' }, ['No test file matches ', h('code', pattern), '.'])
            ),
            ...(files.length
                ? files.map((file) =>
                      h('div', { class: 'vp-csf-test-file' }, [
                          h('div', { class: 'vp-csf-test-file-name' }, [
                              h('span', { class: ['vp-csf-dot', `vp-csf-dot-${file.state}`], 'aria-hidden': 'true' }),
                              h('span', { title: file.file }, file.file.split('/').pop()),
                          ]),
                          file.error ? h('pre', { class: 'vp-csf-error' }, file.error) : null,
                          h(
                              'ul',
                              file.tests.map((test) =>
                                  h('li', [
                                      h('div', { class: 'vp-csf-test' }, [
                                          h(
                                              'span',
                                              { class: `vp-csf-test-${test.state}`, 'aria-hidden': 'true' },
                                              MARKS[test.state]
                                          ),
                                          h('span', { class: 'vp-csf-test-name' }, `${test.name}`),
                                          h('span', { class: 'vp-csf-visually-hidden' }, test.state),
                                          test.duration === undefined
                                              ? null
                                              : h('span', { class: 'vp-csf-muted' }, `${Math.round(test.duration)} ms`),
                                      ]),
                                      test.error ? h('pre', { class: 'vp-csf-error' }, test.error) : null,
                                  ])
                              )
                          ),
                      ])
                  )
                : unmatched.length
                  ? []
                  : [
                        h('p', { class: 'vp-csf-muted vp-csf-pad' }, [
                            'No tests: list them in the ',
                            h('code', 'vitest'),
                            ' field of the story or of its meta.',
                        ]),
                    ]),
        ]),
    });
};
