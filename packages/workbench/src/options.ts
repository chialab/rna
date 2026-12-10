import type { GlobalType } from '@chialab/vite-plugin-csf';

export type { GlobalType };

/**
 * Renders a compiled MDX page in the docs page: `Content` is the default export of the page (a component of the JSX
 * runtime it was compiled with), `props` are its props (`components`). When it resolves, the content is in `root`.
 */
export type MdxRenderer = (
    Content: unknown,
    props: { components: Record<string, unknown> },
    root: HTMLElement
) => void | Promise<void>;

/** How the MDX pages are compiled and rendered. */
export interface MdxOptions {
    /**
     * The JSX runtime of the pages (default `@chialab/dna`), for the components of the project that a page uses. The
     * blocks of `@chialab/workbench/blocks` are custom elements and work with any runtime.
     */
    jsxImportSource?: string;
    /**
     * Module whose default export is the {@link MdxRenderer} of the pages. Required with a `jsxImportSource` other than
     * DNA, e.g. with React: `(Content, props, root) => flushSync(() => createRoot(root).render(createElement(Content, props)))`.
     */
    render?: string;
}

/**
 * Configuration of the workbench: what the shell, the preview and the docs show. It is plain data, passed to the Vite plugin and
 * exposed to the pages as `virtual:workbench/config` (see `config-plugin.ts`).
 * The sidebar order is data, not a `storySort` function: sections and pages not listed come last, alphabetically.
 */
export interface WorkbenchConfig {
    /** Name of the project: the shell title and the title of the pages. */
    title?: string;
    /** Version and commit shown under the sidebar. */
    version?: string;
    commit?: string;
    /**
     * Branding of the shell. `logo` is a file of the public directory (relative to the base URL) shown in the sidebar;
     * with `withTitle` the title follows it, in capital letters. Omit the logo to fall back to the plain title.
     */
    brand?: { logo?: { src: string; alt: string; height: number; withTitle?: boolean } };
    /** Links shown under the project title in the sidebar. The label is the tooltip when there is an icon. */
    links?: BrandLink[];
    /**
     * Typography. `stylesheet` is loaded as a `<link>` (omit it for system fonts or self-hosted fonts declared in CSS);
     * `sans` and `mono` replace the `--wb-font-sans` and `--wb-font-mono` families, in the shell, in the preview and in
     * the docs.
     */
    fonts?: { stylesheet?: string; sans: string; mono: string };
    /** Order of the sections and pages of the sidebar, by title (`Section` or `Section/Page`). */
    order?: string[];
    /** How the sidebar shows the entries with a tag: with a badge, or not at all (`hidden`). */
    tags?: Record<string, TagOptions>;
    viewports?: ViewportPreset[];
    /**
     * Color vision deficiency simulations (linear RGB matrices, applied with SVG filters, or CSS filters).
     * They help to spot problems, they are not a substitute for a real accessibility review.
     */
    visions?: { id: string; label: string; matrix?: string; css?: string }[];
    /** Size in pixels of the resizable panels. The preview takes what is left, but never less than `preview.min`. */
    layout?: {
        toc: { min: number; default: number; max: number };
        panel: { min: number; default: number; max: number };
        preview: { min: number };
    };
    /**
     * Globals: toolbar-like settings applied to every story (`preview/globals.ts`) and passed to them in
     * `context.globals`. `theme`, `locale`, `direction` and `motion` are applied by the preview.
     */
    globalTypes?: GlobalType[];
    /** Globals also passed to the preview as URL parameters, by global id: `{ locale: 'lng' }`. */
    globalParams?: Record<string, string>;
}

export interface BrandLink {
    label: string;
    href: string;
    /** A key of `shell/icons.ts` (`github`, `globe`, `book`, …) or inline `<svg>` markup (use `currentColor`). */
    icon?: string;
}

export interface ViewportPreset {
    id: string;
    label: string;
    width?: number;
    height?: number;
}

export interface TagOptions {
    /** Text of the badge of the tag: without it, the tag has no badge. */
    label?: string;
    color?: TagColor;
    /** The entries with the tag are not listed. */
    hidden?: boolean;
}

export type TagColor = 'zinc' | 'amber' | 'violet' | 'sky' | 'emerald' | 'rose';

/** The configuration with its defaults: `fonts` stays optional, `undefined` when not set. */
export type ResolvedConfig = Required<Omit<WorkbenchConfig, 'fonts'>> & { fonts: WorkbenchConfig['fonts'] };

const defaults: ResolvedConfig = {
    title: 'Workbench',
    fonts: undefined,
    version: '0.0.0',
    commit: '',
    brand: {},
    links: [],
    order: [],
    tags: {},
    viewports: [
        { id: 'responsive', label: 'Responsive' },
        { id: 'mobile', label: 'Mobile (375×667)', width: 375, height: 667 },
        { id: 'tablet', label: 'Tablet (768×1024)', width: 768, height: 1024 },
        { id: 'laptop', label: 'Laptop (1280×800)', width: 1280, height: 800 },
        { id: 'desktop', label: 'Desktop (1920×1080)', width: 1920, height: 1080 },
    ],
    visions: [
        { id: 'none', label: 'None' },
        {
            id: 'protanopia',
            label: 'Protanopia',
            matrix: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0',
        },
        {
            id: 'deuteranopia',
            label: 'Deuteranopia',
            matrix: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0',
        },
        {
            id: 'tritanopia',
            label: 'Tritanopia',
            matrix: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0',
        },
        {
            id: 'achromatopsia',
            label: 'Achromatopsia',
            matrix: '0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0',
        },
        { id: 'blurred', label: 'Blurred vision', css: 'blur(2px)' },
    ],
    layout: {
        toc: { min: 200, default: 288, max: 480 },
        panel: { min: 280, default: 384, max: 720 },
        preview: { min: 240 },
    },
    globalTypes: [
        {
            id: 'theme',
            label: 'Theme',
            default: 'auto',
            options: [
                { value: 'auto', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
            ],
        },
        {
            id: 'direction',
            label: 'Direction',
            default: 'ltr',
            options: [
                { value: 'ltr', label: 'Left to right' },
                { value: 'rtl', label: 'Right to left' },
            ],
        },
        {
            id: 'motion',
            label: 'Motion',
            default: 'no-preference',
            options: [
                { value: 'no-preference', label: 'Animated' },
                { value: 'reduce', label: 'Reduced' },
            ],
        },
    ],
    globalParams: {},
};

/** The configuration with the defaults of what is not set. */
export function resolveConfig(config: WorkbenchConfig = {}): ResolvedConfig {
    const resolved = { ...defaults };
    for (const [key, value] of Object.entries(config)) {
        if (value !== undefined) {
            (resolved as Record<string, unknown>)[key] = value;
        }
    }
    return resolved;
}

/** Typed helper for the configuration file of a project. */
export function defineConfig(config: WorkbenchConfig): WorkbenchConfig {
    return config;
}
