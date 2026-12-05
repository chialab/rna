import '@chialab/hmr-dna';
import { Component, customElement, type EventHandler, fires, listen, observe, property, state } from '@chialab/dna';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createContainer, uniqueName } from './helpers.js';

type Spy = ReturnType<typeof vi.fn>;

/**
 * Define a version of a component using decorators, like a component module evaluated again by the bundler.
 */
function defineCounter(name: string, version: string, spy: Spy) {
    @customElement(name)
    class Counter extends Component {
        @property({ type: Number }) count = 0;

        @state({ type: String }) note = `note ${version}`;

        @fires('increment') onincrement?: EventHandler;

        @listen('click', 'button')
        protected onButtonClick() {
            spy(version, 'click');
            this.count++;
            this.dispatchEvent('increment');
        }

        @observe('count')
        protected onCountChange(oldValue: number | undefined, newValue: number) {
            spy(version, 'observe', oldValue, newValue);
        }

        render() {
            return (
                <button type="button">
                    {version} {this.count}
                </button>
            );
        }
    }

    return Counter;
}

describe('decorators', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('updates components defined with decorators', () => {
        const name = uniqueName();
        const spy = vi.fn();
        const First = defineCounter(name, 'v1', spy);

        const element = new First();
        createContainer().appendChild(element);
        element.querySelector('button')?.click();
        expect(element.textContent).toBe('v1 1');
        expect(spy.mock.calls).toEqual([
            ['v1', 'click'],
            ['v1', 'observe', 0, 1],
        ]);
        spy.mockClear();

        defineCounter(name, 'v2', spy);
        expect(element.textContent).toBe('v2 1');
        element.querySelector('button')?.click();
        expect(element.textContent).toBe('v2 2');
        expect(spy.mock.calls).toEqual([
            ['v2', 'click'],
            ['v2', 'observe', 1, 2],
        ]);
    });

    test('keeps state properties and initializes new instances', () => {
        const name = uniqueName();
        const spy = vi.fn();
        const First = defineCounter(name, 'v1', spy);
        const element = new First();
        element.note = 'custom note';
        createContainer().appendChild(element);

        const Second = defineCounter(name, 'v2', spy);
        expect(element.note).toBe('custom note');

        const created = new Second();
        createContainer().appendChild(created);
        expect(created.note).toBe('note v2');
        expect(created.count).toBe(0);
        spy.mockClear();
        created.querySelector('button')?.click();
        expect(spy.mock.calls).toEqual([
            ['v2', 'click'],
            ['v2', 'observe', 0, 1],
        ]);
    });

    test('moves event handler properties to the new definition', () => {
        const name = uniqueName();
        const spy = vi.fn();
        const First = defineCounter(name, 'v1', spy);
        const element = new First();
        const handler = vi.fn();
        element.onincrement = handler;
        createContainer().appendChild(element);

        defineCounter(name, 'v2', spy);
        element.querySelector('button')?.click();
        expect(handler).toHaveBeenCalledTimes(1);
        expect(element.onincrement).toBe(handler);
    });

    test('initializes decorated class fields added by the new definition', () => {
        const name = uniqueName();

        @customElement(name)
        class First extends Component {}

        const element = new First();
        createContainer().appendChild(element);

        @customElement(name)
        class Second extends Component {
            @property({ type: String }) label = 'field value';

            items = new Set(['plain field']);

            render() {
                return `${this.label} ${[...this.items].join()}`;
            }
        }

        expect((element as unknown as Second).label).toBe('field value');
        expect(element.textContent).toBe('field value plain field');
    });
});
