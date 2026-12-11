/** The elements of the `sources` of `@chialab/vite-plugin-cem`. */
declare module 'virtual:custom-elements' {
    /** The tag names of the elements. */
    export const keys: string[];
    /** The manifest of an element (`undefined` for an unknown tag): its module, its declaration and its definition. */
    export function load(tag: string): Promise<import('custom-elements-manifest').Package | undefined>;
    /**
     * The manifest of an element already loaded, `undefined` otherwise: the ones of `load`, and in the server
     * environments the ones of the elements whose modules were imported, which load their manifests.
     */
    export function loaded(tag: string): import('custom-elements-manifest').Package | undefined;
    /** Keep the manifest of an element for `loaded`. */
    export function register(tag: string, manifest: import('custom-elements-manifest').Package | undefined): void;
}

/** The manifest of one element of the `sources` of `@chialab/vite-plugin-cem`. */
declare module 'virtual:custom-elements/*' {
    const manifest: import('custom-elements-manifest').Package | undefined;
    export default manifest;
}
