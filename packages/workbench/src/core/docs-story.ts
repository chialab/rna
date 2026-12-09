import type { Parameters } from '@chialab/vite-plugin-csf';

/**
 * The height a story declares for its docs canvas: `parameters.docs.story.iframeHeight` (or `height`), as the
 * Storybook ones. A number is pixels, a string is a CSS length. Without it the canvas follows the height of the story.
 */
export function docsHeight(parameters: Parameters | undefined): string | undefined {
    const story = (parameters as { docs?: { story?: { iframeHeight?: unknown; height?: unknown } } } | undefined)?.docs
        ?.story;
    const value = story?.iframeHeight ?? story?.height;
    if (typeof value === 'number' && value > 0) {
        return `${value}px`;
    }
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Whether the docs canvas renders the story in the page (default, as Storybook does for web components) or in an
 * iframe: `parameters.docs.story.inline: false`.
 */
export function docsInline(parameters: Parameters | undefined): boolean {
    const story = (parameters as { docs?: { story?: { inline?: unknown } } } | undefined)?.docs?.story;
    return story?.inline !== false;
}

/**
 * Whether the docs canvas runs the `play` function of the story: only when it declares
 * `parameters.docs.story.autoplay: true`, as Storybook does since version 7.
 */
export function docsAutoplay(parameters: Parameters | undefined): boolean {
    const story = (parameters as { docs?: { story?: { autoplay?: unknown } } } | undefined)?.docs?.story;
    return story?.autoplay === true;
}
