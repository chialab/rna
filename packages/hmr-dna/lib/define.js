/**
 * @import { ComponentConstructor, ComponentInstance, DelegatedEventCallback, PropertyObserver } from '@chialab/dna'
 * @import { ListenerEntry, ObserverEntry, RegistryEntries } from './registry.js'
 */
import { getProperties, isComponentConstructor } from '@chialab/dna';
import { bind, originalOf, trackBind } from './bind.js';
import { readRegistry, splitRegistry, take } from './registry.js';
import { collectStyles, removeUnusedStyles } from './styles.js';

/**
 * The subset of a DNA property used by the hot replacement.
 * @typedef {Object} PropertyInfo
 * @property {symbol} symbol The symbol which stores the property value.
 * @property {string} [attribute] The bound attribute.
 * @property {(this: ComponentInstance, value: string | null) => unknown} [fromAttribute] Attribute converter.
 * @property {(this: ComponentInstance) => unknown} [initializer] The property initializer.
 * @property {unknown} [defaultValue] The property default value.
 */

/**
 * The hot replacement state of a custom element name.
 * @typedef {Object} HotRecord
 * @property {string} name The custom element name.
 * @property {ComponentConstructor} registered The constructor registered in the custom elements registry.
 * @property {ComponentConstructor} current The latest definition.
 * @property {Function} base The original superclass of the latest definition.
 * @property {Set<unknown>} versions All the definitions of the name.
 * @property {Record<string, PropertyInfo>} properties The properties of the latest definition.
 * @property {string[]} eventKeys The event handler properties (`on...`) of the latest definition.
 * @property {RegistryEntries} registry All the listeners and observers DNA stores for the name.
 * @property {RegistryEntries} active The listeners and observers of the latest definition.
 * @property {RegistryEntries} stale The listeners and observers left by previous definitions.
 * @property {Set<string>} nativeObserved The attributes observed by the registered constructor.
 * @property {Set<WeakRef<ComponentInstance>>} instances The initialized instances.
 * @property {Set<HTMLStyleElement>} styles The global style elements of the latest definition.
 */

/**
 * The listeners and observers set up on an instance from the registry.
 * @typedef {Object} InstanceState
 * @property {[string, string | null, DelegatedEventCallback, Function][]} listeners Event name, selector, bound and original callback.
 * @property {[string, PropertyObserver, Function][]} observers Property name, bound and original observer.
 */

/**
 * An instance being initialized.
 * @typedef {InstanceState & { skipListeners: ListenerEntry[]; skipObservers: ObserverEntry[] }} InitializeSession
 */

/**
 * Event dispatched on the document after a component has been hot replaced.
 */
export const HOT_UPDATE_EVENT = 'dna-hmr-update';

/**
 * Lifecycle callbacks the browser reads once, when the element is defined.
 */
const LIFECYCLE_CALLBACKS = [
    'connectedCallback',
    'disconnectedCallback',
    'adoptedCallback',
    'attributeChangedCallback',
    'formAssociatedCallback',
    'formResetCallback',
    'formDisabledCallback',
    'formStateRestoreCallback',
];

/**
 * Methods installed on the prototype of the registered constructor.
 */
const HOOKS = new Set([...LIFECYCLE_CALLBACKS, 'initialize', 'delegateEventListener', 'observe']);

/**
 * The hot replacement records by custom element name.
 * @type {Map<string, HotRecord>}
 */
const records = new Map();

/**
 * The listeners and observers set up on each instance.
 * @type {WeakMap<ComponentInstance, InstanceState>}
 */
const instanceStates = new WeakMap();

/**
 * The instances being initialized.
 * @type {WeakMap<ComponentInstance, InitializeSession>}
 */
const sessions = new WeakMap();

/**
 * Observers for attributes added by a hot update, which the browser does not observe.
 * @type {WeakMap<ComponentInstance, MutationObserver>}
 */
const attributeObservers = new WeakMap();

/**
 * Set while creating a reference instance, which must not be tracked.
 */
let creatingReference = false;

/**
 * Get the live instances of a record.
 * @param {HotRecord} record The record.
 * @returns {ComponentInstance[]} The instances.
 */
function getInstances(record) {
    /** @type {ComponentInstance[]} */
    const instances = [];
    for (const ref of record.instances) {
        const instance = ref.deref();
        if (instance) {
            instances.push(instance);
        } else {
            record.instances.delete(ref);
        }
    }
    return instances;
}

/**
 * Get the own accessors of a prototype which are not DNA properties, such as event handler properties.
 * @param {object} prototype The prototype.
 * @param {Record<string, PropertyInfo>} properties The DNA properties.
 * @returns {string[]} The accessor names.
 */
function getEventKeys(prototype, properties) {
    return Object.getOwnPropertyNames(prototype).filter((key) => {
        if (key === 'is' || key === 'constructor' || HOOKS.has(key) || key in properties) {
            return false;
        }
        const descriptor = Object.getOwnPropertyDescriptor(prototype, key);
        return !!descriptor?.get && !!descriptor.set;
    });
}

/**
 * Remove the members a definition added to its prototype, so that the prototype forwards to the latest definition.
 * @param {object} prototype The prototype.
 */
function stripPrototype(prototype) {
    for (const key of Reflect.ownKeys(prototype)) {
        if (key === 'constructor' || key === 'is' || (typeof key === 'string' && HOOKS.has(key))) {
            continue;
        }
        Reflect.deleteProperty(prototype, key);
    }
}

/**
 * Install a method on a prototype.
 * @param {object} prototype The prototype.
 * @param {string} key The method name.
 * @param {Function} value The method.
 */
function installMethod(prototype, key, value) {
    Object.defineProperty(prototype, key, {
        configurable: true,
        writable: true,
        enumerable: false,
        value,
    });
}

/**
 * Make a definition construct instances of the latest definition.
 * The superclass of each definition is replaced with a trampoline which constructs the original superclass of the
 * latest definition using the registered constructor as `new.target`, since only registered constructors can create
 * custom elements.
 * @param {HotRecord} record The record.
 * @param {ComponentConstructor} ctr The definition.
 * @param {Function} trampoline The trampoline constructor.
 */
function adopt(record, ctr, trampoline) {
    const base = Object.getPrototypeOf(ctr);
    record.base = base;
    record.versions.add(ctr);
    Object.setPrototypeOf(ctr, trampoline);
    Object.setPrototypeOf(trampoline, base);
    Object.setPrototypeOf(trampoline.prototype, base.prototype);
}

/**
 * Create the trampoline constructor of a record.
 * @param {HotRecord} record The record.
 * @returns {Function} The trampoline.
 */
function createTrampoline(record) {
    return class {
        /**
         * @param {...unknown} args
         */
        constructor(...args) {
            const target = record.versions.has(new.target) ? record.registered : new.target;
            // biome-ignore lint/correctness/noConstructorReturn: The trampoline returns the element created by the latest definition.
            return Reflect.construct(record.base, args, target);
        }
    };
}

/**
 * Install the hooks on the prototype of the registered constructor.
 * Every instance of the custom element, whichever definition created it, has this prototype.
 * @param {HotRecord} record The record.
 */
function installHooks(record) {
    const prototype = record.registered.prototype;
    const parent = () => Object.getPrototypeOf(prototype);
    /**
     * @param {ComponentInstance} element
     */
    const owns = (element) => element.is === record.name;

    installMethod(
        prototype,
        'initialize',
        /** @this {ComponentInstance} */ function initialize(/** @type {unknown[]} */ ...args) {
            const parentInitialize = parent().initialize;
            if (!owns(this) || sessions.has(this)) {
                return parentInitialize.apply(this, args);
            }

            /** @type {InitializeSession} */
            const session = {
                listeners: [],
                observers: [],
                skipListeners: record.stale.listeners.slice(),
                skipObservers: record.stale.observers.slice(),
            };
            sessions.set(this, session);
            try {
                return trackBind(this, () => parentInitialize.apply(this, args));
            } finally {
                sessions.delete(this);
                instanceStates.set(this, { listeners: session.listeners, observers: session.observers });
                if (!creatingReference) {
                    record.instances.add(new WeakRef(this));
                }
            }
        }
    );

    installMethod(
        prototype,
        'delegateEventListener',
        /** @this {ComponentInstance} */ function delegateEventListener(
            /** @type {string} */ event,
            /** @type {string | null} */ selector,
            /** @type {DelegatedEventCallback} */ callback,
            /** @type {AddEventListenerOptions | undefined} */ options
        ) {
            const session = owns(this) ? sessions.get(this) : undefined;
            if (session) {
                const original = originalOf(callback);
                if (
                    take(
                        session.skipListeners,
                        ([skipEvent, skipSelector, skipCallback]) =>
                            skipEvent === event && skipSelector === selector && skipCallback === original
                    )
                ) {
                    // a listener of a previous definition: DNA still has it in its registry
                    return;
                }
                session.listeners.push([event, selector, callback, original]);
            }
            return parent().delegateEventListener.call(this, event, selector, callback, options);
        }
    );

    installMethod(
        prototype,
        'observe',
        /** @this {ComponentInstance} */ function observe(
            /** @type {string} */ propertyKey,
            /** @type {PropertyObserver} */ observer
        ) {
            const session = owns(this) ? sessions.get(this) : undefined;
            if (session) {
                const original = originalOf(observer);
                if (
                    take(
                        session.skipObservers,
                        ([skipKey, skipObserver]) => skipKey === propertyKey && skipObserver === original
                    )
                ) {
                    // an observer of a previous definition: DNA still has it in its registry
                    return;
                }
                session.observers.push([propertyKey, observer, original]);
            }
            return parent().observe.call(this, propertyKey, observer);
        }
    );

    for (const callbackName of LIFECYCLE_CALLBACKS) {
        installMethod(
            prototype,
            callbackName,
            /** @this {ComponentInstance} */ function (/** @type {unknown[]} */ ...args) {
                if (callbackName === 'connectedCallback' && owns(this)) {
                    watchAttributes(record, this);
                }
                const callback = parent()[callbackName];
                if (typeof callback === 'function') {
                    return callback.apply(this, args);
                }
            }
        );
    }
}

/**
 * Observe the attributes added by hot updates, since the browser only observes the attributes declared by the
 * registered constructor.
 * @param {HotRecord} record The record.
 * @param {ComponentInstance} element The instance.
 */
function watchAttributes(record, element) {
    const observed = /** @type {string[]} */ (
        /** @type {{ observedAttributes?: string[] }} */ (record.current).observedAttributes ?? []
    );
    const extra = observed.filter((attribute) => !record.nativeObserved.has(attribute));
    attributeObservers.get(element)?.disconnect();
    attributeObservers.delete(element);
    if (!extra.length || typeof MutationObserver === 'undefined') {
        return;
    }

    const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            const attributeName = /** @type {string} */ (mutation.attributeName);
            element.attributeChangedCallback(attributeName, mutation.oldValue, element.getAttribute(attributeName));
        }
    });
    observer.observe(element, { attributes: true, attributeOldValue: true, attributeFilter: extra });
    attributeObservers.set(element, observer);
}

/**
 * Snapshot of an instance taken before the hot update.
 * @typedef {Object} InstanceSnapshot
 * @property {ComponentInstance} element The instance.
 * @property {Map<string, unknown>} values Property values by name.
 * @property {Map<string, unknown>} handlers Event handler properties by name.
 * @property {InstanceState['listeners']} listeners The listeners of the previous definition, to remove.
 */

/**
 * Collect the state of an instance and tear down what belongs to the previous definition.
 * @param {HotRecord} record The record.
 * @param {ComponentInstance} element The instance.
 * @returns {InstanceSnapshot} The snapshot.
 */
function detachInstance(record, element) {
    const prototype = record.current.prototype;
    const values = new Map();
    for (const [propertyKey, property] of Object.entries(record.properties)) {
        values.set(
            propertyKey,
            /** @type {Record<symbol, unknown>} */ (/** @type {unknown} */ (element))[property.symbol]
        );
    }

    const handlers = new Map();
    for (const key of record.eventKeys) {
        const descriptor = Object.getOwnPropertyDescriptor(prototype, key);
        const handler = descriptor?.get?.call(element);
        if (handler) {
            handlers.set(key, handler);
            descriptor?.set?.call(element, null);
        }
    }

    /** @type {InstanceState['listeners']} */
    const listeners = [];
    const state = instanceStates.get(element);
    if (state) {
        const previousListeners = record.active.listeners.slice();
        state.listeners = state.listeners.filter((entry) => {
            const [event, selector, , original] = entry;
            const fromRegistry = take(
                previousListeners,
                ([listenerEvent, listenerSelector, listenerCallback]) =>
                    listenerEvent === event && listenerSelector === selector && listenerCallback === original
            );
            if (fromRegistry) {
                listeners.push(entry);
            }
            return !fromRegistry;
        });

        const previousObservers = record.active.observers.slice();
        state.observers = state.observers.filter(([propertyKey, observer, original]) => {
            const fromRegistry = take(
                previousObservers,
                ([observerKey, observerCallback]) => observerKey === propertyKey && observerCallback === original
            );
            if (fromRegistry) {
                try {
                    element.unobserve(/** @type {keyof ComponentInstance} */ (propertyKey), observer);
                } catch {
                    // the property may not exist anymore
                }
            }
            return !fromRegistry;
        });
    }

    return { element, values, handlers, listeners };
}

/**
 * Apply the latest definition to an instance.
 * @param {HotRecord} record The record.
 * @param {InstanceSnapshot} snapshot The snapshot taken before the update.
 * @param {ComponentInstance | null} reference A new instance of the latest definition.
 */
function attachInstance(record, snapshot, reference) {
    const { element, values, handlers, listeners } = snapshot;
    const target = /** @type {Record<PropertyKey, unknown>} */ (/** @type {unknown} */ (element));

    // class fields added by the new definition
    if (reference) {
        for (const key of Object.getOwnPropertyNames(reference)) {
            if (key === 'realm' || Object.hasOwn(element, key)) {
                continue;
            }
            const descriptor = Object.getOwnPropertyDescriptor(reference, key);
            if (descriptor) {
                Object.defineProperty(element, key, descriptor);
            }
        }
    }

    for (const [propertyKey, property] of Object.entries(record.properties)) {
        if (values.has(propertyKey)) {
            target[property.symbol] = values.get(propertyKey);
            continue;
        }
        if (property.attribute && property.fromAttribute && element.hasAttribute(property.attribute)) {
            target[property.symbol] = property.fromAttribute.call(element, element.getAttribute(property.attribute));
        } else if (typeof property.initializer === 'function') {
            target[property.symbol] = property.initializer.call(element);
        } else if (property.defaultValue !== undefined) {
            target[property.symbol] = property.defaultValue;
        } else if (reference) {
            target[property.symbol] = /** @type {Record<symbol, unknown>} */ (/** @type {unknown} */ (reference))[
                property.symbol
            ];
        }
    }

    for (const [key, handler] of handlers) {
        target[key] = handler;
    }

    const state = instanceStates.get(element) ?? { listeners: [], observers: [] };
    instanceStates.set(element, state);
    for (const [event, selector, callback, options] of record.active.listeners) {
        const bound = bind(callback, element);
        element.delegateEventListener(event, selector, bound, options);
        state.listeners.push([event, selector, bound, callback]);
    }
    // Remove the previous listeners after adding the new ones: DNA does not set up the delegation of an event again
    // once all of its listeners have been removed.
    for (const [event, selector, callback] of listeners) {
        element.undelegateEventListener(event, selector, callback);
    }
    for (const [propertyKey, observer] of record.active.observers) {
        const bound = bind(observer, element);
        element.observe(/** @type {keyof ComponentInstance} */ (propertyKey), bound);
        state.observers.push([propertyKey, bound, observer]);
    }

    if (element.isConnected) {
        watchAttributes(record, element);
    }
}

/**
 * Re-render an instance.
 * @param {ComponentInstance} element The instance.
 */
function rerender(element) {
    try {
        element.requestUpdate();
    } catch (error) {
        console.error('[hmr-dna] Unable to update', element, error);
    }
}

/**
 * Register a component for the first time.
 * @param {string} name The custom element name.
 * @param {ComponentConstructor} ctr The component constructor.
 * @param {ElementDefinitionOptions | undefined} options The definition options.
 * @param {(name: string, ctr: CustomElementConstructor, options?: ElementDefinitionOptions) => void} nativeDefine The native define method.
 */
function register(name, ctr, options, nativeDefine) {
    const registry = readRegistry(name, ctr.prototype);
    const properties = /** @type {Record<string, PropertyInfo>} */ ({ ...getProperties(ctr.prototype) });
    /** @type {HotRecord} */
    const record = {
        name,
        registered: ctr,
        current: ctr,
        base: Object.getPrototypeOf(ctr),
        versions: new Set(),
        properties,
        eventKeys: getEventKeys(ctr.prototype, properties),
        registry,
        active: registry,
        stale: { listeners: [], observers: [] },
        nativeObserved: new Set(),
        instances: new Set(),
        styles: collectStyles(ctr),
    };
    adopt(record, ctr, createTrampoline(record));
    installHooks(record);
    records.set(name, record);
    nativeDefine(name, ctr, options);
    record.nativeObserved = new Set(/** @type {{ observedAttributes?: string[] }} */ (ctr).observedAttributes ?? []);
}

/**
 * Replace the definition of a component.
 * @param {HotRecord} record The record.
 * @param {ComponentConstructor} ctr The new component constructor.
 */
function update(record, ctr) {
    const { name, registered } = record;

    // DNA appended the listeners and observers of the new definition to the ones of the previous definitions.
    const registry = readRegistry(name, ctr.prototype);
    const { stale, active } = splitRegistry(record.registry, registry);

    // DNA replaced the properties declared by the new definition, but kept the removed ones.
    const previousProperties = record.properties;
    const liveProperties = /** @type {Record<string, PropertyInfo>} */ (getProperties(ctr.prototype));
    for (const propertyKey of Object.keys(liveProperties)) {
        if (liveProperties[propertyKey] === previousProperties[propertyKey]) {
            delete liveProperties[propertyKey];
        }
    }

    const instances = getInstances(record);
    const snapshots = instances.map((element) => detachInstance(record, element));

    // relink every previous definition to the new one
    adopt(record, ctr, /** @type {Function} */ (Object.getPrototypeOf(registered)));
    for (const version of record.versions) {
        if (version !== ctr) {
            const { prototype } = /** @type {ComponentConstructor} */ (version);
            stripPrototype(prototype);
            Object.setPrototypeOf(prototype, ctr.prototype);
        }
    }

    record.current = ctr;
    record.registry = registry;
    record.stale = stale;
    record.active = active;
    record.properties = { ...liveProperties };
    record.eventKeys = getEventKeys(ctr.prototype, record.properties);

    /** @type {ComponentInstance | null} */
    let reference = null;
    if (snapshots.length) {
        creatingReference = true;
        try {
            reference = /** @type {ComponentInstance} */ (new registered());
        } catch (error) {
            console.warn(`[hmr-dna] Unable to create a reference instance of ${name}.`, error);
        } finally {
            creatingReference = false;
        }
    }

    for (const snapshot of snapshots) {
        attachInstance(record, snapshot, reference);
    }

    // global styles
    const previousStyles = new Set();
    for (const entry of records.values()) {
        for (const style of entry.styles) {
            previousStyles.add(style);
        }
        entry.styles = collectStyles(entry.current);
    }
    removeUnusedStyles(
        previousStyles,
        Array.from(records.values(), (entry) => entry.styles)
    );

    for (const element of instances) {
        rerender(element);
    }
    // instances of components which extend the updated one
    for (const entry of records.values()) {
        if (entry === record) {
            continue;
        }
        for (const element of getInstances(entry)) {
            if (element instanceof registered) {
                rerender(element);
            }
        }
    }

    if (typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent(HOT_UPDATE_EVENT, { detail: { name, instances } }));
    }
}

/**
 * Patch `customElements.define` to hot replace DNA components defined more than once.
 */
export function patchDefine() {
    const nativeDefine = customElements.define.bind(customElements);

    /**
     * @param {string} name The custom element name.
     * @param {CustomElementConstructor} ctr The custom element constructor.
     * @param {ElementDefinitionOptions} [options] Definition options.
     */
    customElements.define = function hmrDefine(name, ctr, options) {
        if (!isComponentConstructor(/** @type {ComponentConstructor} */ (ctr))) {
            return nativeDefine(name, ctr, options);
        }

        const component = /** @type {ComponentConstructor} */ (ctr);
        const record = records.get(name);
        if (!record) {
            register(name, component, options, nativeDefine);
            return;
        }
        if (record.versions.has(component)) {
            return;
        }
        update(record, component);
    };
}
