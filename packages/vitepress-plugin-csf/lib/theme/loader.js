import { h } from 'vue';

/** The segments of the light, in hundredths of the edge: they overlap from its head, so that its trail fades. */
const TRAIL = Array.from({ length: 16 }, (_, index) => (index + 1) * 2);

/**
 * The loader of a story: a light that runs around the edge of its box, at the same speed along the whole edge. It is a
 * dash of the stroke of a rectangle as long as 100, so it is drawn by the box of whatever size.
 */
export const Loader = () =>
    h(
        'svg',
        { class: 'vp-csf-loader', 'aria-hidden': 'true' },
        TRAIL.map((length) =>
            h('rect', {
                width: '100%',
                height: '100%',
                pathLength: 100,
                style: { '--vp-csf-dash': length },
            })
        )
    );
