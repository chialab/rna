import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, relative } from 'node:path';
import { SUCCESS_CRITERIA } from './wcag.js';

/**
 * @typedef {import('vitest/node').TestModule} TestModule
 * @typedef {import('vitest/node').TestCase} TestCase
 * @typedef {import('./types.js').CriterionMeta} CriterionMeta
 */

/**
 * @typedef {Object} ReporterOptions
 * @property {(testFile: string) => string | null | undefined} docs - The absolute path of the Markdown or MDX file with the table of a test file, or nothing for a file that has none. The files with the same docs share a table.
 * @property {string} [command='vitest run --update'] - The command that updates the tables, for the comment that marks them and for the error of the ones out of date.
 * @property {string} [heading='### Accessibility criteria'] - The heading of the section.
 * @property {string} [note] - The text after the count of the criteria, which says how they are tested.
 */

/**
 * A row of the table.
 * @typedef {CriterionMeta & { title: string; group: string }} Row The `group` is the `describe` of the test.
 */

const NAME = 'accessibility-criteria';

/**
 * Escape a text for a cell of a table, in Markdown and in MDX, where the code between backticks needs no entities.
 * @param {string} text
 * @returns {string}
 */
function cell(text) {
    return text
        .replaceAll('|', '\\|')
        .split(/(`[^`]*`)/)
        .map((part) => (part.startsWith('`') ? part : part.replaceAll('<', '&lt;').replaceAll('{', '&#123;')))
        .join('');
}

/**
 * What a criterion comes from: the success criteria, or the recommendations of the ARIA Authoring Practices.
 * @param {Row} row
 * @returns {string}
 */
function source({ wcag }) {
    return (
        wcag
            .map((number) => {
                const page = SUCCESS_CRITERIA[number];
                if (!page) {
                    throw new Error(`"${number}" is not a success criterion of WCAG 2.2.`);
                }
                return `[${number}](https://www.w3.org/WAI/WCAG22/Understanding/${page}.html)`;
            })
            .join(', ') || '[Best practice](https://www.w3.org/WAI/ARIA/apg/patterns/)'
    );
}

/**
 * @param {Row} row
 * @returns {string}
 */
function result({ status, reason = '' }) {
    switch (status) {
        case 'passed':
            return '✅ Passed';
        case 'failed':
            return `❌ Failed: ${cell(reason)}`;
        case 'todo':
            return `⏳ Not tested yet: ${cell(reason)}`;
    }
}

/**
 * @param {Row[]} rows
 * @returns {string}
 */
function table(rows) {
    return [
        '| Criterion | WCAG | Result |',
        '| --- | --- | --- |',
        ...rows.map((row) => `| ${cell(row.title)} | ${source(row)} | ${result(row)} |`),
    ].join('\n');
}

/**
 * @param {TestCase} test
 * @returns {Row | null}
 */
function toRow(test) {
    const { criterion } = test.meta();
    return criterion
        ? { ...criterion, title: test.name, group: test.parent.type === 'suite' ? test.parent.name : '' }
        : null;
}

/**
 * If all the tests of some files ran and passed, so that their outcomes can go in the docs.
 * @param {TestCase[]} tests
 * @returns {boolean}
 */
function isComplete(tests) {
    return tests.every((test) => {
        const { state } = test.result();
        return state === 'passed' || (state === 'skipped' && test.meta().criterion?.status === 'todo');
    });
}

/**
 * Keep a table of the accessibility criteria in the docs, equal to the outcomes of the tests. With `--update` it writes
 * them, otherwise the run fails when they are out of date. The docs of which only some tests ran are skipped.
 */
export default class CriteriaReporter {
    /** @type {import('vitest/node').Vitest | undefined} */
    #vitest;
    /** @type {Required<ReporterOptions>} */
    #options;

    /**
     * @param {ReporterOptions} options
     */
    constructor({
        docs,
        command = 'vitest run --update',
        heading = '### Accessibility criteria',
        note = 'They are checked on the accessibility tree of Chromium, not on real screen readers.',
    }) {
        this.#options = { docs, command, heading, note };
    }

    /**
     * @param {import('vitest/node').Vitest} vitest
     */
    onInit(vitest) {
        this.#vitest = vitest;
    }

    /**
     * @param {readonly TestModule[]} modules
     */
    async onTestRunEnd(modules) {
        const update = this.#vitest?.config.snapshotOptions.updateSnapshot === 'all';
        for (const { docs, tests } of await this.#collect(modules)) {
            const current = await readFile(docs, 'utf-8');
            const expected = this.#withSection(docs, current, tests);
            if (current === expected) {
                continue;
            }
            if (update) {
                await writeFile(docs, expected);
            } else {
                process.exitCode = 1;
                console.error(
                    `The accessibility criteria of ${relative(process.cwd(), docs)} are out of date: run \`${this.#options.command}\` and commit them.`
                );
            }
        }
    }

    /**
     * The docs to check, with the tests of their criteria. The outcomes of each project are considered on their own.
     * @param {readonly TestModule[]} modules
     * @returns {Promise<{ docs: string; tests: TestCase[] }[]>}
     */
    async #collect(modules) {
        /** @type {Map<TestModule['project'], Map<string, TestModule[]>>} */
        const projects = new Map();
        for (const module of modules) {
            const docs = this.#options.docs(module.moduleId);
            if (docs && [...module.children.allTests()].some((test) => test.meta().criterion)) {
                const files = projects.get(module.project) ?? new Map();
                projects.set(module.project, files.set(docs, [...(files.get(docs) ?? []), module]));
            }
        }

        const result = [];
        for (const [project, files] of projects) {
            const { testFiles } = await project.globTestFiles();
            for (const [docs, run] of files) {
                const ids = new Set(run.map((module) => module.moduleId));
                const missing = testFiles.some((file) => !ids.has(file) && this.#options.docs(file) === docs);
                const tests = run
                    .toSorted((a, b) => a.moduleId.localeCompare(b.moduleId))
                    .flatMap((module) => [...module.children.allTests()]);
                if (!missing && isComplete(tests) && existsSync(docs)) {
                    result.push({ docs, tests });
                }
            }
        }
        return result;
    }

    /**
     * The docs with the section, in the place of the previous one or at the end.
     * @param {string} file
     * @param {string} content
     * @param {TestCase[]} tests
     * @returns {string}
     */
    #withSection(file, content, tests) {
        const mdx = extname(file) === '.mdx';
        const [open, close] = mdx ? ['{/*', '*/}'] : ['<!--', '-->'];
        const section = [
            `${open} ${NAME}:start (generated by \`${this.#options.command}\`, do not edit) ${close}`,
            this.#section(tests.map(toRow).filter((row) => row !== null)),
            `${open} ${NAME}:end ${close}`,
        ].join('\n\n');
        const start = content.indexOf(`${open} ${NAME}:start`);
        const endMark = `${open} ${NAME}:end ${close}`;
        const end = content.indexOf(endMark);
        if (start === -1 || end === -1) {
            return `${content.trimEnd()}\n\n${section}\n`;
        }
        return `${content.slice(0, start)}${section}${content.slice(end + endMark.length)}`;
    }

    /**
     * The content of the section, with a table for every group.
     * @param {Row[]} rows
     * @returns {string}
     */
    #section(rows) {
        const { heading, note } = this.#options;
        /** @param {Row['status']} status */
        const count = (status) => rows.filter((row) => row.status === status).length;
        const groups = [...new Set(rows.map((row) => row.group))];
        return [
            heading,
            `${rows.length} criteria: **${count('passed')} passed**, **${count('failed')} failed**, **${count('todo')} not tested yet**. ${note}`.trimEnd(),
            ...groups.flatMap((group) => {
                const content = table(rows.filter((row) => row.group === group));
                return groups.length > 1 && group ? [`#${heading.split(' ')[0]} \`${group}\``, content] : [content];
            }),
        ].join('\n\n');
    }
}
