/**
 * Fuzzy matching for the sidebar search: every character of the query must appear in the text, in order. Matches that
 * are contiguous, that start words (`dna button`, `DropDown`) or that start the text score higher.
 */

export interface FuzzyMatch {
    score: number;
    /** Indices of the matched characters in the text. */
    indices: number[];
}

/** Characters that a match can skip between two matched ones, inside a word. */
const MAX_GAP = 3;

const isBoundary = (text: string, index: number): boolean => {
    if (index === 0) {
        return true;
    }
    const previous = text[index - 1] as string;
    const current = text[index] as string;
    return (
        /[\s/_.:-]/.test(previous) ||
        (previous === previous.toLowerCase() && current !== current.toLowerCase() && /[a-z]/i.test(previous))
    );
};

/** Match one token (no spaces) against a text. Greedy with a boundary-first retry: good enough for short titles. */
export function matchToken(token: string, text: string): FuzzyMatch | null {
    const query = token.toLowerCase();
    const haystack = text.toLowerCase();
    if (!query) {
        return { score: 0, indices: [] };
    }

    let best: FuzzyMatch | null = null;
    // Try to start the match at every occurrence of the first character: the best alignment wins.
    for (
        let start = haystack.indexOf(query[0] as string);
        start !== -1;
        start = haystack.indexOf(query[0] as string, start + 1)
    ) {
        const indices: number[] = [start];
        let cursor = start + 1;
        for (let q = 1; q < query.length; q++) {
            // Prefer the next character that starts a word, then the immediately following one, then any.
            let next = -1;
            const direct = haystack[cursor] === query[q] ? cursor : -1;
            for (let i = cursor; i < haystack.length; i++) {
                if (haystack[i] === query[q] && isBoundary(text, i)) {
                    next = i;
                    break;
                }
            }
            if (direct !== -1 && (next === -1 || next - direct > 2)) {
                next = direct;
            }
            if (next === -1) {
                next = haystack.indexOf(query[q] as string, cursor);
            }
            // Characters can skip a few others, or jump to the start of another word (`dd` → `Drag Drop`), but a
            // scattered match across a long word (`icon` → `Interaction`) is noise.
            if (next === -1 || (next - cursor > MAX_GAP && !isBoundary(text, next))) {
                indices.length = 0;
                break;
            }
            indices.push(next);
            cursor = next + 1;
        }
        if (!indices.length) {
            continue;
        }

        let score = 0;
        for (let i = 0; i < indices.length; i++) {
            const index = indices[i] as number;
            score += 10;
            if (isBoundary(text, index)) {
                score += 8;
            }
            if (i > 0) {
                const gap = index - (indices[i - 1] as number) - 1;
                score += gap === 0 ? 12 : -Math.min(gap, 6);
            }
        }
        if (indices[0] === 0) {
            score += 10;
        }
        score -= Math.min(indices[0] as number, 10) * 0.5;
        // An exact word beats a scattered subsequence.
        if (
            indices.length === query.length &&
            indices[indices.length - 1] === (indices[0] as number) + query.length - 1
        ) {
            score += 10;
        }
        if (!best || score > best.score) {
            best = { score, indices };
        }
    }
    return best;
}

/** Match a whole query (tokens separated by spaces, all of them must match) against a text. */
export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
    const tokens = query.split(/\s+/).filter(Boolean);
    if (!tokens.length) {
        return { score: 0, indices: [] };
    }
    let score = 0;
    const indices = new Set<number>();
    for (const token of tokens) {
        const match = matchToken(token, text);
        if (!match) {
            return null;
        }
        score += match.score;
        for (const index of match.indices) {
            indices.add(index);
        }
    }
    return { score, indices: [...indices].sort((a, b) => a - b) };
}

/**
 * Split a text into `{ text, match }` runs, to highlight the matched characters of a query. Every token is highlighted
 * on its own: an entry matches a query with its title and its name together (`button primary`), so a label can match
 * only some of the tokens.
 */
export function highlightParts(query: string, text: string): { text: string; match: boolean }[] {
    const marked = new Set(
        query
            .split(/\s+/)
            .filter(Boolean)
            .flatMap((token) => matchToken(token, text)?.indices ?? [])
    );
    if (!marked.size) {
        return [{ text, match: false }];
    }
    const parts: { text: string; match: boolean }[] = [];
    for (let i = 0; i < text.length; i++) {
        const isMatch = marked.has(i);
        const last = parts[parts.length - 1];
        if (last && last.match === isMatch) {
            last.text += text[i];
        } else {
            parts.push({ text: text[i] as string, match: isMatch });
        }
    }
    return parts;
}
