import { viewports, visions } from 'virtual:workbench/config';
import { entries } from 'virtual:workbench/index';
import type { Template } from '@chialab/dna';
import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { homeHref, Link, type TocActions } from './sidebar.tsx';
import { buildToc } from './toc.ts';
import { button } from './ui.ts';

/** Unknown story or docs id: say so and suggest the closest ones. */
const NotFound = ({ id, toc }: { id: string; toc: TocActions }): Template => {
    const suggestions = buildToc(entries, id.replace(/--.*/, '').replace(/[-/]+/g, ' ').trim())
        .flatMap((section) => section.components)
        .flatMap((component) => component.stories)
        .slice(0, 5);
    return (
        <div class="wb:m-auto wb:max-w-md wb:p-8 wb:text-center">
            <p class="wb:text-xs wb:font-semibold wb:tracking-wider wb:text-zinc-400 wb:uppercase">404</p>
            <h1 class="wb:mt-2 wb:text-xl wb:font-semibold wb:text-zinc-900">Page not found</h1>
            <p class="wb:mt-2 wb:text-sm wb:text-zinc-600">
                There is no story or docs page at <code class="wb:font-mono wb:text-xs">{id}</code>.
            </p>
            {suggestions.length ? (
                <ul class="wb:mt-4 wb:flex wb:flex-col wb:gap-1 wb:text-sm">
                    {suggestions.map((entry) => (
                        <li>
                            <Link
                                entry={entry}
                                label={`${entry.title} / ${entry.name}`}
                                toc={toc}
                            />
                        </li>
                    ))}
                </ul>
            ) : null}
            <a
                href={homeHref}
                data-route=""
                class={`${button} wb:mt-6`}>
                Go to the home page
            </a>
        </div>
    );
};

/** The preview iframe, sized by the viewport and filtered by the color vision, or the 404. */
export const Stage = ({
    selected,
    src,
    notFound,
    viewport,
    rotated,
    vision: visionId,
    toc,
    frame,
}: {
    selected?: IndexEntry;
    src: string;
    /** The element of the frame: a new one for every address. */
    frame: HTMLIFrameElement;
    notFound?: string;
    viewport: string;
    rotated: boolean;
    vision: string;
    toc: TocActions;
}): Template => {
    // Viewport and vision are tools for stories: the docs always fill the area.
    const isDocs = selected?.type === 'docs';
    const preset = isDocs ? undefined : viewports.find((item) => item.id === viewport);
    const fixed = preset?.width && preset.height;
    const width = fixed ? (rotated ? preset.height : preset.width) : undefined;
    const height = fixed ? (rotated ? preset.width : preset.height) : undefined;
    const vision = isDocs ? undefined : visions.find((item) => item.id === visionId);
    const filter = vision?.matrix ? `url(#wb-${vision.id})` : (vision?.css ?? 'none');

    return (
        <div class="wb:relative wb:flex wb:min-h-0 wb:min-w-0 wb:flex-1 wb:overflow-auto wb:bg-zinc-100">
            {selected ? (
                <iframe
                    // A new frame for every address (`frame`): changing the src of the same frame would add an entry
                    // to the browser history, and Back would navigate the frame instead of the workbench.
                    ref={frame}
                    title={`Preview of ${selected.title} / ${selected.name}`}
                    src={src}
                    class={`wb:mx-auto wb:block wb:max-w-none wb:shrink-0 wb:border-0 wb:bg-white ${fixed ? 'wb:self-start' : 'wb:self-stretch'}`}
                    style={{
                        width: width ? `${width}px` : '100%',
                        height: height ? `${height}px` : undefined,
                        filter,
                    }}
                />
            ) : notFound ? (
                <NotFound
                    id={notFound}
                    toc={toc}
                />
            ) : (
                <p class="wb:p-6 wb:text-sm wb:text-zinc-600">Select a story.</p>
            )}
        </div>
    );
};
