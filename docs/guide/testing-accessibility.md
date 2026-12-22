# Testing accessibility

Three packages test the accessibility of a page with [Vitest](https://vitest.dev/). They answer different questions, so
use them together:

|                    | [vitest-axe](./vitest-axe)                                | [vitest-plugin-a11y](./vitest-plugin-a11y)                                        | [vitest-plugin-guidepup](./vitest-plugin-guidepup)                |
| ------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Question**       | Does the markup have known errors?                        | Does the page behave as it must?                                                  | What does a screen reader user hear?                              |
| **How**            | The rules of Axe, on a state of the page                  | Criteria that you write, with real keys and the accessibility tree of the browser | The transcript of a screen reader, virtual or real                |
| **Finds**          | Missing names, invalid ARIA attributes, low contrast      | Lost focus, keys that do nothing, missing announcements                           | Changes in the reading order and in what is said                  |
| **When it fails**  | There is almost always an error                           | A criterion is not met                                                            | Something changed: read the transcript and judge it               |
| **Where it runs**  | Any browser                                               | Chromium                                                                          | Any browser; the real screen readers need a machine set up for them |

None of them replaces a test with people who use assistive technologies.

## Which one to use

- Start with **vitest-axe**: one assertion in the tests that you already have finds the most common errors.
- Add **vitest-plugin-a11y** to what people operate: fields, menus, dialogs, tabs, drag and drop. A menu can have valid
  markup and still lose the focus when it closes: Axe does not report it, a criterion does.
- Add **vitest-plugin-guidepup** where the words matter, to see in a review what a change does to who listens to the
  page. A transcript records what is said, right or wrong: when something must be true, write a criterion.

## Using them together

The criteria and the recordings can be in the same files. A second project repeats the recordings on the real screen
reader of the machine, without the criteria, which do not depend on it:

```ts[vitest.config.ts]
import a11yPlugin from '@chialab/vitest-plugin-a11y';
import guidepupPlugin from '@chialab/vitest-plugin-guidepup';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
        },
        projects: [
            {
                extends: true,
                plugins: [a11yPlugin(), guidepupPlugin()],
                test: { name: 'screen-reader', include: ['src/**/*.sr.{ts,tsx}'] },
            },
            {
                extends: true,
                plugins: [a11yPlugin({ criteria: false }), guidepupPlugin({ screenReader: 'auto' })],
                test: { name: 'screen-reader-native', include: ['src/**/*.sr.{ts,tsx}'], retry: 2 },
            },
        ],
    },
});
```

Both plugins have `press` and `type`. The ones of `@chialab/vitest-plugin-a11y/client` use the keyboard of the browser:
use them in the criteria. The ones of `screenReader`, and the steps of `recording`, go through the screen reader, which
can take some keys for itself: use them in the recordings.
