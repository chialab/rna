/**
 * Whether a name is among the ones of an annotation (`includeStories`, `parameters.controls.exclude`): a list of names,
 * or a pattern of them.
 * @param {string} name
 * @param {string[] | RegExp} names
 * @returns {boolean}
 */
export const matchesName = (name, names) =>
    Array.isArray(names) ? names.includes(name) : new RegExp(names).test(name);
