import type { GlobalType } from '@chialab/vite-plugin-csf';
import {
    type TagOptions as BaseTagOptions,
    PREVIEW_DEFAULTS,
    type PreviewConfig,
    type ViewportPreset,
    resolveConfig as withDefaults,
} from '@chialab/vite-plugin-csf/config';

export type { GlobalType, ViewportPreset };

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
export interface WorkbenchConfig extends PreviewConfig<TagOptions> {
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
    /** Size in pixels of the resizable panels. The preview takes what is left, but never less than `preview.min`. */
    layout?: {
        toc: { min: number; default: number; max: number };
        panel: { min: number; default: number; max: number };
        preview: { min: number };
    };
}

export interface BrandLink {
    label: string;
    href: string;
    /** A key of `shell/icons.ts` (`github`, `globe`, `book`, …) or inline `<svg>` markup (use `currentColor`). */
    icon?: string;
}

export interface TagOptions extends BaseTagOptions {
    color?: TagColor;
}

export type TagColor = 'zinc' | 'amber' | 'violet' | 'sky' | 'emerald' | 'rose';

export type ResolvedConfig = Required<Omit<WorkbenchConfig, 'fonts'>> & Pick<WorkbenchConfig, 'fonts'>;

const defaults: ResolvedConfig = {
    ...PREVIEW_DEFAULTS,
    title: 'Workbench',
    version: '0.0.0',
    commit: '',
    brand: {},
    links: [],
    layout: {
        toc: { min: 200, default: 288, max: 480 },
        panel: { min: 280, default: 384, max: 720 },
        preview: { min: 240 },
    },
};

/** The configuration with the defaults of what is not set. */
export function resolveConfig(config: WorkbenchConfig = {}): ResolvedConfig {
    return withDefaults<ResolvedConfig>(config, defaults);
}

/** Typed helper for the configuration file of a project. */
export function defineConfig(config: WorkbenchConfig): WorkbenchConfig {
    return config;
}
