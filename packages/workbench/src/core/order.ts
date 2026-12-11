/** The place of a title in the configured order: the titles that are not listed come after the others. */
const rank = (order: readonly string[], title: string) => {
    const index = order.indexOf(title);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
};

/**
 * Compare two titles (a section, `Interaction`, or a page, `Interaction/Button`) in the order of the sidebar: the
 * configured order (`order`), then alphabetically.
 */
export const compareTitles = (order: readonly string[], a: string, b: string): number => {
    const diff = rank(order, a) - rank(order, b);
    return Number.isNaN(diff) || diff === 0 ? a.localeCompare(b) : diff;
};
