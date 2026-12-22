import 'vitest';
import type { SUCCESS_CRITERIA } from './wcag.js';

/** The number of a success criterion of WCAG 2.2. */
export type SuccessCriterion = keyof typeof SUCCESS_CRITERIA;

/** An element of the accessibility tree: what the browser tells the assistive technologies about it. */
export interface AccessibilityNode {
    /** The role, computed by the browser (`StaticText` for the text). */
    role: string;
    /** The accessible name. */
    name: string;
    /** The accessible description (`aria-describedby`, `title`). */
    description?: string;
    /** The value of a field. The protocol does not report `aria-valuetext`. */
    value?: string;
    focused?: boolean;
    disabled?: boolean;
    checked?: boolean | 'mixed';
    pressed?: boolean | 'mixed';
    selected?: boolean;
    expanded?: boolean;
    required?: boolean;
    readonly?: boolean;
    invalid?: boolean;
    modal?: boolean;
    multiselectable?: boolean;
    hasPopup?: string;
    level?: number;
    valuemin?: number;
    valuemax?: number;
    /** The element that `aria-activedescendant` refers to. */
    active?: AccessibilityNode;
    /** The names of the roles that contain it, from the page to its parent. */
    path: string[];
}

/** The outcome of an accessibility criterion, as the table of the docs shows it. */
export interface CriterionMeta {
    /** `failed` is a known failure: the page does not meet the criterion yet. */
    status: 'passed' | 'failed' | 'todo';
    /** The success criteria that it checks. It is empty for a best practice. */
    wcag: SuccessCriterion[];
    /** What is wrong, for a failed criterion, or why it is not tested yet. */
    reason?: string;
}

/** What the plugin passes to the tests, through `inject`. */
export interface A11yContext {
    /** Whether the criteria run. */
    criteria: boolean;
}

declare module 'vitest' {
    interface TaskMeta {
        criterion?: CriterionMeta;
    }
    interface ProvidedContext {
        a11y: A11yContext;
    }
}

declare module 'vitest/browser' {
    interface BrowserCommands {
        _a11yTree: () => Promise<AccessibilityNode[]>;
        _a11yPress: (key: string) => Promise<void>;
        _a11yResetPointer: () => Promise<void>;
    }
}
