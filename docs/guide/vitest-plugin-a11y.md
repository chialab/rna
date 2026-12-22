# vitest-plugin-a11y

A [Vitest](https://vitest.dev/) plugin to test the accessibility criteria of a page: what it must do for the people who
use a keyboard or a screen reader. The tests operate the page with real keys and read the accessibility tree of the
browser, which is what the browser tells the assistive technologies. A reporter keeps a table of the outcomes in the
docs.

Axe checks find ARIA attributes that are missing or wrong; these tests check the behavior: where the focus goes, what
changes when a key is pressed, what is announced.

See [Testing accessibility](./testing-accessibility) to choose between this package and the others about
accessibility.

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vitest-plugin-a11y
```

```sh[yarn]
yarn add -D @chialab/vitest-plugin-a11y
```

```sh[pnpm]
pnpm add -D @chialab/vitest-plugin-a11y
```

:::

The plugin needs the browser mode of Vitest with the Playwright provider. The criteria run on Chromium, the only browser
that gives its accessibility tree to the tests: on the others they are skipped.

## Configuration

```ts[vitest.config.ts]
import a11yPlugin from '@chialab/vitest-plugin-a11y';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [a11yPlugin()],
    test: {
        include: ['src/**/*.a11y.{ts,tsx}'],
        browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
        },
    },
});
```

| Option     | Type      | Default | Description                                                                                                                                                       |
| ---------- | --------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `criteria` | `boolean` | `true`  | Run the criteria. With `false` they are skipped, for a project that runs the same files for something else, such as the recordings of a real screen reader. |

## Writing criteria

```ts
import { criterion, find, focused, press } from '@chialab/vitest-plugin-a11y/client';
import { describe, expect } from 'vitest';

describe('Menu', () => {
    criterion('Escape closes it and gives the focus back to the button', { wcag: ['2.1.2', '2.4.3'] }, async () => {
        document.body.innerHTML = '...';
        document.querySelector('button').focus();
        await press('Enter');
        await expect.poll(focused).toMatchObject({ role: 'menuitem', name: 'Copy' });
        await press('Escape');
        await expect.poll(focused).toMatchObject({ role: 'button', expanded: false });
        expect(await find('menu')).toBeUndefined();
    });
});
```

Render the page as in any other test, with the library that you use. To test how the focus enters and leaves a
component, put a button before it and one after it.

- `criterion(title, { wcag }, run)` is a test. The title is a full sentence, and `wcag` lists the success criteria of
  WCAG 2.2 that it checks, by number. Leave it empty for a best practice, such as what only the ARIA Authoring Practices
  recommend.
- `criterion.fails(title, { wcag, reason }, run)` is a known failure: the test of the right behavior, which the page does
  not have yet. The run does not break while an assertion fails. It breaks when the page is fixed, so that the mark is
  removed, and for any other error, because then it is the test that is wrong.
- `criterion.todo(title, { wcag, reason })` is a criterion that is not tested yet, for example because it needs a real
  screen reader.

Write the criteria from the specifications and not from what the page does now: when the page does not meet one, mark it
as a known failure instead of changing what it expects.

### Operating the page

| Function          | Description                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `press(...keys)`  | Press some keys, with their `KeyboardEvent.key` names or combinations joined by `+` (`Shift+Tab`). The space bar is `Space`.             |
| `type(text)`      | Type some text in the focused field.                                                                                                     |
| `click(element)`  | Click an element with the pointer.                                                                                                       |

They send trusted events, so the browser moves the focus and changes the native fields as it does for a user, and wait
for the page to render. At the end of a criterion the pointer leaves the page, so that it does not hover the elements of
the next one.

### Reading the page

| Function               | Description                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `focused()`            | The element with the focus. With `aria-activedescendant`, its `active` property is the element that it refers to.                     |
| `find(role, name?)`    | The first element with a role, and with an accessible name.                                                                           |
| `findAll(role)`        | All the elements with a role, in reading order.                                                                                       |
| `readPage()`           | The whole accessibility tree, in reading order.                                                                                       |
| `announcements()`      | The messages of the live regions since the start of the criterion, without the ones that screen readers ignore (hidden, or added to the page together with their region). |
| `clearAnnouncements()` | Forget the messages, for example the ones of the first render.                                                                        |

An element has its `role`, `name`, `description`, `value` and states (`expanded`, `checked`, `disabled`, …), as the
browser computes them, and the `path` of the roles that contain it.

## The table of the docs

Add the reporter to the root config, with the function that gives the docs of a test file:

```ts[vitest.config.ts]
import CriteriaReporter from '@chialab/vitest-plugin-a11y/reporter';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        reporters: ['default', new CriteriaReporter({ docs: (testFile) => testFile.replace(/\.a11y\.tsx?$/, '.md') })],
    },
});
```

With `--update` it writes the table in the docs, at the end or in the place of the previous one. Without it, the run
fails when a table is out of date. The docs are left as they are when only some of their tests ran, or when one failed.

```md
### Accessibility criteria

2 criteria: **1 passed**, **1 failed**, **0 not tested yet**. They are checked on the accessibility tree of Chromium, not on real screen readers.

| Criterion | WCAG | Result |
| --- | --- | --- |
| Escape closes it and gives the focus back to the button | [2.1.2](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html), [2.4.3](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) | ✅ Passed |
| Tab closes it | [Best practice](https://www.w3.org/WAI/ARIA/apg/patterns/) | ❌ Failed: the menu stays open |
```

| Option    | Type                                         | Default                        | Description                                                                                                                      |
| --------- | -------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `docs`    | `(testFile: string) => string \| null`       |                                | The absolute path of the Markdown or MDX file of a test file, or `null` for none. The files with the same docs share a table for each `describe`. |
| `command` | `string`                                     | `'vitest run --update'`        | The command that updates the tables, for the comment that marks them and for the error.                                          |
| `heading` | `string`                                     | `'### Accessibility criteria'` | The heading of the section.                                                                                                      |
| `note`    | `string`                                     | how the criteria are checked   | The text after the count of the criteria.                                                                                        |
