# vitest-plugin-guidepup

A [Vitest](https://vitest.dev/) plugin to record what a screen reader says while a test operates a page, and compare it
with a snapshot. Axe checks validate the ARIA attributes; these tests validate the experience that comes out of them:
what is announced, in which order, when focus and state change.

The same test runs on two kinds of screen readers:

| Screen reader                                                                       | Where                                   | Deterministic |
| ----------------------------------------------------------------------------------- | --------------------------------------- | ------------- |
| [Guidepup virtual screen reader](https://github.com/guidepup/virtual-screen-reader) | in the page, any OS, headless           | yes           |
| NVDA, VoiceOver, Orca through [Guidepup](https://www.guidepup.dev/)                 | Windows, macOS, Linux, a headed browser | mostly        |

The virtual screen reader computes the speech from the DOM: it is fast and gives the same output for the same input,
so it fits the checks of every pull request. The real ones catch how each browser exposes the page to the operating
system and how each screen reader reads it, so they fit a nightly job.

See [Testing accessibility](./testing-accessibility) to choose between this package and the others about
accessibility.

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vitest-plugin-guidepup
```

```sh[yarn]
yarn add -D @chialab/vitest-plugin-guidepup
```

```sh[pnpm]
pnpm add -D @chialab/vitest-plugin-guidepup
```

:::

The plugin needs the browser mode of Vitest with the Playwright provider.

## Configuration

Add the plugin to a project of the browser mode. A project for the virtual screen reader and one for the real screen
reader of the machine run the same tests:

```ts[vitest.config.ts]
import guidepupPlugin from '@chialab/vitest-plugin-guidepup';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
        },
        projects: [
            {
                extends: true,
                plugins: [guidepupPlugin()],
                test: { name: 'screen-reader', include: ['src/**/*.sr.{ts,tsx}'] },
            },
            {
                extends: true,
                plugins: [guidepupPlugin({ screenReader: 'auto' })],
                test: { name: 'screen-reader-native', include: ['src/**/*.sr.{ts,tsx}'], retry: 2 },
            },
        ],
    },
});
```

```sh
vitest run --project screen-reader
vitest run --project screen-reader-native --browser webkit
```

### Options

| Option         | Type                                                  | Default     | Description                                                                                            |
| -------------- | ----------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| `screenReader` | `'virtual' \| 'voiceover' \| 'nvda' \| 'orca' \| 'auto'` | `'virtual'` | The screen reader. `auto` picks the one of the operating system: VoiceOver, NVDA or Orca.              |
| `quiet`        | `number`                                              | `600`       | Real screen readers: how long they must stay silent after a command, in ms, before the test goes on.   |
| `timeout`      | `number`                                              | `8000`      | Real screen readers: the longest wait for silence after a command, in ms.                              |
| `voiceOverSpeech` | `string` | - | VoiceOver: the path of the executable of Guidepup Speech (see [VoiceOver](#voiceover)). |
| `ignore`       | `RegExp[]`                                            | `[]`        | Phrases to drop from the recordings, besides the default noise of each screen reader (hints, modes).   |

With a real screen reader the plugin runs the browser headed and the test files one at a time: the screen reader is a
singleton of the operating system and follows one window. It starts on the first test that uses it and stops when
Vitest closes. Run one browser at a time (`--browser`), and use `retry` to absorb the timing of the real screen
readers: Vitest reports the tests that pass on a retry as flaky.

The plugin turns off the hints of VoiceOver ("You are currently on…") and the echo of the keys of Orca.

### VoiceOver

VoiceOver does not send what it says. By default the plugin asks for its last phrase after each command, until it does
not change anymore: a command takes a few seconds, so give the tests a long `testTimeout`. A phrase that is the same as
the last one of the command before cannot be told from silence, and is not recorded.

Guidepup Speech, of [guidepup/voiceover](https://github.com/guidepup/voiceover), is a silent voice that sends each phrase
as soon as VoiceOver speaks it. The tests are about three times faster, and nothing is missed. Build or download the app,
register its voice as `scripts/test-voiceover.sh` of that repository does, and give its executable to the plugin:

```ts
guidepupPlugin({
    screenReader: 'voiceover',
    voiceOverSpeech: '/path/to/GuidepupSpeech.app/Contents/MacOS/GuidepupSpeech',
});
```

## Recording a page

`recording` and `reading` define a test each, which renders a page, drives the screen reader and compares what it says
with a snapshot:

```ts
import { reading, recording } from '@chialab/vitest-plugin-guidepup/client';
import { describe } from 'vitest';

const render = (container) => {
    container.innerHTML = '<label>Name <input type="text"></label>';
};

describe('Field', () => {
    // The whole page, item by item.
    reading('Reading order', render);

    // What a user does with the keyboard.
    recording('Keyboard navigation', render, [
        ['Tab to the field', 'Tab'],
        ['Type a name', 'type:Neil'],
        ['Go to the start and delete a letter', 'Home', 'Delete'],
    ]);
});
```

- `render(container)` fills the container, with any library: `(container) => render(<Field />, container)`. If it
  returns a promise, the test waits for it. The container is removed at the end of the test; what else the library needs
  to clean goes in an `afterEach`.
- The container is between a "Before" and an "After" button. The focus is on the first one, so the first `Tab` enters the
  page, and the reading stops at the second one. It fails if it does not get there in 100 items.
- The virtual screen reader reads the whole body, so a recording also has the messages of the live regions that a library
  adds outside the container.
- A step is a label, which is a heading of the snapshot, and the keys to press one after the other. The space bar is
  `Space`, and `type:` types the text that follows.

## Writing tests

When a recording needs something else, drive the screen reader:

```ts
import { screenReader } from '@chialab/vitest-plugin-guidepup/client';
import { afterEach, expect, test } from 'vitest';

afterEach(() => screenReader.stop());

test('Keyboard toggle', async () => {
    document.body.innerHTML = `<main>
        <button type="button">Before</button>
        <button type="button" aria-pressed="false">Bold</button>
        <button type="button">After</button>
    </main>`;
    const main = document.querySelector('main');
    main.children[1].addEventListener('click', ({ currentTarget }) => {
        currentTarget.ariaPressed = String(currentTarget.ariaPressed !== 'true');
    });
    await screenReader.start({ container: main });
    main.querySelector('button').focus();

    await screenReader.step('Tab to the toggle', () => screenReader.press('Tab'));
    await screenReader.step('Press it', () => screenReader.press('Enter'));
    await screenReader.step('Tab out', () => screenReader.press('Tab'));

    await expect(screenReader).toMatchSpeechSnapshot();
});
```

- `start({ container })` starts the screen reader and forgets the recordings of the previous test. The virtual screen
  reader starts in `container` (the body by default); a real one moves into the web content of the page.
- The commands are the ones of a user: `next()`, `previous()`, `act()` (a click on the item under the cursor),
  `press(key)` and `type(text)`. Keys use the `KeyboardEvent.key` names, joined by `+` for combinations
  (`Shift+Tab`). A test that only uses them, and never touches the DOM after the setup, runs unchanged on every screen
  reader. After every command the client waits for the page to settle, and for a real screen reader to be silent.
- `step(label, action)` records what is said during the action. Commands outside a step move the screen reader without
  recording anything.
- `toMatchSpeechSnapshot()` compares the recordings with `__speech__/<test file>/<test name>.<screen reader>.txt`,
  next to the test file, like `toMatchFileSnapshot` (`-u` updates them). The name of a real screen reader includes the
  browser (`voiceover-webkit`), since the same screen reader says different things in different browsers.
  `screenReader.name` gives it, and `screenReader.recordings()` gives the recordings, to check them in other ways.

On the virtual screen reader, in a `describe('Toggle')`, the snapshot of this test is:

```md
# Toggle › Keyboard toggle (virtual)

## Tab to the toggle
- button, Bold, not pressed

## Press it
- button, Bold, pressed

## Tab out
- button, After
```

## Setting up a machine for the real screen readers

The real screen readers need permissions to be automated:

```sh
npx @guidepup/setup        # once per machine (on CI: --ci)
```

- **macOS / VoiceOver**: the setup enables "Allow VoiceOver to be controlled with AppleScript" and grants the terminal
  the accessibility permissions. Do not use the machine while the tests run: VoiceOver follows the active window.
- **Windows / NVDA**: Guidepup uses a portable NVDA with an add-on that captures the speech.
- **Linux / Orca**: supported by Guidepup on recent Ubuntu releases.
