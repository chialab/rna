/**
 * The native `Function.prototype.bind` method.
 */
const nativeBind = Function.prototype.bind;

/**
 * Map bound functions to the function they were created from.
 * @type {WeakMap<Function, Function>}
 */
const originals = new WeakMap();

/**
 * The `this` values whose bound functions are being tracked.
 * @type {Map<unknown, number>}
 */
const targets = new Map();

/**
 * A `bind` replacement which remembers the original function of bound functions created for tracked targets.
 * @this {Function}
 * @param {unknown} thisArg
 * @param {...unknown} args
 * @returns {Function}
 */
function trackingBind(thisArg, ...args) {
    const bound = nativeBind.call(this, thisArg, ...args);
    if (targets.has(thisArg)) {
        originals.set(bound, this);
    }
    return bound;
}

/**
 * Run a function while tracking the functions bound to the given target.
 * DNA binds listeners and observers to the instance while initializing it:
 * tracking them is the only way to know which declaration a bound callback comes from.
 * @template T
 * @param {unknown} target The `this` value to track.
 * @param {() => T} fn The function to run.
 * @returns {T} The result of the function.
 */
export function trackBind(target, fn) {
    targets.set(target, (targets.get(target) ?? 0) + 1);
    Function.prototype.bind = trackingBind;
    try {
        return fn();
    } finally {
        const count = /** @type {number} */ (targets.get(target)) - 1;
        if (count === 0) {
            targets.delete(target);
        } else {
            targets.set(target, count);
        }
        if (targets.size === 0) {
            Function.prototype.bind = nativeBind;
        }
    }
}

/**
 * Get the function a tracked bound function has been created from.
 * @template {Function} T
 * @param {T} fn The bound function.
 * @returns {T} The original function, or the function itself when it is not a tracked bound function.
 */
export function originalOf(fn) {
    return /** @type {T} */ (originals.get(fn) ?? fn);
}

/**
 * Bind a function using the native method.
 * @template {Function} T
 * @param {T} fn The function to bind.
 * @param {unknown} thisArg The `this` value.
 * @returns {T} The bound function.
 */
export function bind(fn, thisArg) {
    return /** @type {T} */ (nativeBind.call(fn, thisArg));
}
