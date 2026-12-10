import type { Parameters } from '@chialab/vite-plugin-csf';

/** How the docs show a story, from its `parameters.docs.story`, as the Storybook ones. */
export interface DocsStoryOptions {
    /**
     * The height of its canvas: `iframeHeight` (or `height`). A number is pixels, a string is a CSS length. Without
     * it the canvas follows the height of the story.
     */
    height?: string;
    /**
     * The story is rendered in the page (default, as Storybook does for web components), or in a frame
     * (`inline: false`).
     */
    inline: boolean;
    /** Its `play` function runs only when it declares `autoplay: true`, as Storybook does since version 7. */
    autoplay: boolean;
}

/** How the docs show a story, from its parameters. */
export function docsStory(parameters: Parameters | undefined): DocsStoryOptions {
    const story = (parameters as { docs?: { story?: Record<string, unknown> } } | undefined)?.docs?.story;
    const height = story?.iframeHeight ?? story?.height;
    return {
        height:
            typeof height === 'number' && height > 0
                ? `${height}px`
                : typeof height === 'string' && height.trim()
                  ? height.trim()
                  : undefined,
        inline: story?.inline !== false,
        autoplay: story?.autoplay === true,
    };
}
