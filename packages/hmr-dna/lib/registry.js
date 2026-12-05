/**
 * @import { ComponentInstance, DelegatedEventCallback, PropertyObserver } from '@chialab/dna'
 */
import { originalOf, trackBind } from './bind.js';

/**
 * A listener declaration: event name, selector, callback and options.
 * @typedef {[string, string | null, DelegatedEventCallback, AddEventListenerOptions | undefined]} ListenerEntry
 */

/**
 * An observer declaration: property name and observer.
 * @typedef {[string, PropertyObserver]} ObserverEntry
 */

/**
 * The listeners and observers DNA stores for a component name.
 * @typedef {{ listeners: ListenerEntry[]; observers: ObserverEntry[] }} RegistryEntries
 */

/**
 * Thrown to stop the initialization of the probe once listeners and observers have been collected.
 */
const STOP = Symbol('stop');

/**
 * Find the `initialize` method of the DNA base class.
 * @param {object} prototype The component prototype.
 * @returns {((this: unknown) => void) | undefined} The base `initialize` method.
 */
function findBaseInitialize(prototype) {
    /** @type {((this: unknown) => void) | undefined} */
    let initialize;
    let proto = prototype;
    while (proto) {
        if (Object.hasOwn(proto, 'initialize')) {
            initialize = /** @type {ComponentInstance} */ (proto).initialize;
        }
        proto = Object.getPrototypeOf(proto);
    }

    return initialize;
}

/**
 * Read the listeners and observers DNA has registered for a component name.
 *
 * DNA keeps them in private registries keyed by the tag name, and every definition of the same name appends its own
 * entries. The only way to read them is to run the base `initialize` method on a probe object which records the
 * `delegateEventListener` and `observe` calls, and stop it before the properties are initialized.
 * @param {string} name The custom element name.
 * @param {object} prototype The component prototype.
 * @returns {RegistryEntries} The registered listeners and observers, in registration order.
 */
export function readRegistry(name, prototype) {
    /** @type {ListenerEntry[]} */
    const listeners = [];
    /** @type {ObserverEntry[]} */
    const observers = [];
    const initialize = findBaseInitialize(prototype);
    if (!initialize) {
        return { listeners, observers };
    }

    /** @type {Record<PropertyKey, unknown>} */
    const target = {};
    const probe = new Proxy(target, {
        get(target, key) {
            switch (key) {
                case 'is':
                    return name;
                case 'isConnected':
                    return false;
                case 'delegateEventListener':
                    return (
                        /** @type {string} */ event,
                        /** @type {string | null} */ selector,
                        /** @type {DelegatedEventCallback} */ callback,
                        /** @type {AddEventListenerOptions | undefined} */ options
                    ) => {
                        listeners.push([event, selector, originalOf(callback), options]);
                    };
                case 'observe':
                    return (/** @type {string} */ propertyKey, /** @type {PropertyObserver} */ observer) => {
                        observers.push([propertyKey, originalOf(observer)]);
                    };
            }
            return Reflect.get(target, key);
        },
        deleteProperty() {
            // DNA deletes own properties right after the setup of listeners and observers.
            throw STOP;
        },
    });

    try {
        trackBind(probe, () => initialize.call(probe));
    } catch (error) {
        if (error !== STOP) {
            console.warn(`[hmr-dna] Unable to read listeners and observers of ${name}.`, error);
        }
    }

    return { listeners, observers };
}

/**
 * Remove the first entry matching a predicate from a list.
 * @template T
 * @param {T[]} list The list.
 * @param {(entry: T) => boolean} predicate The predicate.
 * @returns {boolean} True if an entry has been removed.
 */
export function take(list, predicate) {
    const index = list.findIndex(predicate);
    if (index === -1) {
        return false;
    }
    list.splice(index, 1);
    return true;
}

/**
 * Split the registry entries of a new definition into stale entries, left by the previous definitions, and the
 * entries of the new definition. DNA appends the entries of each definition, so stale entries come first.
 * @param {RegistryEntries} previous The entries read after the previous definition.
 * @param {RegistryEntries} next The entries read after the new definition.
 * @returns {{ stale: RegistryEntries; active: RegistryEntries }}
 */
export function splitRegistry(previous, next) {
    const staleListeners = next.listeners.slice(0, previous.listeners.length);
    const activeListeners = next.listeners.slice(previous.listeners.length);

    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const [propertyKey] of previous.observers) {
        counts.set(propertyKey, (counts.get(propertyKey) ?? 0) + 1);
    }
    /** @type {ObserverEntry[]} */
    const staleObservers = [];
    /** @type {ObserverEntry[]} */
    const activeObservers = [];
    for (const entry of next.observers) {
        const count = counts.get(entry[0]) ?? 0;
        if (count > 0) {
            counts.set(entry[0], count - 1);
            staleObservers.push(entry);
        } else {
            activeObservers.push(entry);
        }
    }

    return {
        stale: { listeners: staleListeners, observers: staleObservers },
        active: { listeners: activeListeners, observers: activeObservers },
    };
}
