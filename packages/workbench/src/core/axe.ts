/** Accessibility violation found by axe on a story (the accessibility panel). */
export interface AxeViolation {
    impact: 'minor' | 'moderate' | 'serious' | 'critical' | string;
    /** Rule id, `color-contrast`. */
    id: string;
    description: string;
    helpUrl: string;
    /** The elements that fail. */
    nodes?: { target: string; html: string }[];
}
