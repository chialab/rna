/**
 * @import { ComponentInstance, Listener, PropertyObserver } from '@chialab/dna'
 */
import { getListeners, getObservers } from '@chialab/dna';

/**
 * An observer declaration: property name and observer.
 * @typedef {[string, PropertyObserver]} ObserverEntry
 */

/**
 * The listeners and observers DNA uses to set up the instances of a component.
 * @typedef {{ listeners: Listener[]; observers: ObserverEntry[] }} RegistryEntries
 */

/**
 * Read the listeners and observers DNA has registered for a component.
 * @param {object} prototype The component prototype.
 * @returns {RegistryEntries} A copy of the registered listeners and observers, in registration order.
 */
export function readRegistry(prototype) {
    const component = /** @type {ComponentInstance} */ (prototype);
    const observers = /** @type {Record<string, PropertyObserver[]>} */ (getObservers(component));
    /** @type {ObserverEntry[]} */
    const observerEntries = [];
    for (const propertyKey in observers) {
        for (const observer of observers[propertyKey]) {
            observerEntries.push([propertyKey, observer]);
        }
    }

    return {
        listeners: getListeners(component).slice(),
        observers: observerEntries,
    };
}

/**
 * Remove the entries of previous definitions from the registries of a component.
 * Up to version 4.12, DNA keeps the registries by tag name, and every definition of the same name appends its own entries:
 * without pruning, new instances would set up the listeners and observers of every previous definition.
 * Later versions have a registry for each definition, with nothing to remove.
 * @param {object} prototype The prototype of the new definition.
 * @param {object} previousPrototype The prototype of the previous definition.
 * @param {RegistryEntries} previous The entries of the previous definition.
 * @returns {RegistryEntries} The entries of the new definition.
 */
export function pruneRegistry(prototype, previousPrototype, previous) {
    const component = /** @type {ComponentInstance} */ (prototype);
    if (getListeners(component) !== getListeners(/** @type {ComponentInstance} */ (previousPrototype))) {
        return readRegistry(prototype);
    }

    getListeners(component).splice(0, previous.listeners.length);

    const observers = /** @type {Record<string, PropertyObserver[]>} */ (getObservers(component));
    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const [propertyKey] of previous.observers) {
        counts.set(propertyKey, (counts.get(propertyKey) ?? 0) + 1);
    }
    for (const [propertyKey, count] of counts) {
        const list = observers[propertyKey];
        if (!list) {
            continue;
        }
        list.splice(0, count);
        if (!list.length) {
            delete observers[propertyKey];
        }
    }

    return readRegistry(prototype);
}

/**
 * Remove the first entry matching a predicate from a list.
 * @template T
 * @param {T[]} list The list.
 * @param {(entry: T) => boolean} predicate The predicate.
 * @returns {T | undefined} The removed entry.
 */
export function take(list, predicate) {
    const index = list.findIndex(predicate);
    if (index === -1) {
        return undefined;
    }
    return list.splice(index, 1)[0];
}
