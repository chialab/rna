/**
 * The items grouped by their key, in the order the keys first appear, like `Map.groupBy` (Node 21+): Vite also runs on
 * Node 20.
 */
export function groupBy<T, K>(items: Iterable<T>, key: (item: T) => K): Map<K, T[]> {
    const groups = new Map<K, T[]>();
    for (const item of items) {
        const value = key(item);
        const group = groups.get(value);
        if (group) {
            group.push(item);
        } else {
            groups.set(value, [item]);
        }
    }
    return groups;
}
