import { VPBadge } from 'vitepress/theme';
import { h } from 'vue';
import { Section, SectionAction } from './section.js';

/**
 * @import { AxeResultMessage, AxeViolation } from '@chialab/vite-plugin-csf/protocol'
 */

const IMPACT_BADGES = /** @type {Record<string, 'danger' | 'warning' | 'info'>} */ ({
    critical: 'danger',
    serious: 'danger',
    moderate: 'warning',
    minor: 'info',
});

/**
 * The violations found by axe on the story.
 * @param {{ violations: AxeViolation[] }} props
 */
const Violations = ({ violations }) =>
    h(
        'ul',
        { class: 'vp-csf-violations', 'aria-label': 'Accessibility violations' },
        violations.map((violation) =>
            h('li', { class: 'vp-csf-violation' }, [
                h('div', { class: 'vp-csf-violation-head' }, [
                    h(VPBadge, { type: IMPACT_BADGES[violation.impact] ?? 'info', text: violation.impact }),
                    h('a', { href: violation.helpUrl, target: '_blank', rel: 'noreferrer' }, violation.id),
                ]),
                h('p', violation.description),
                violation.nodes?.length
                    ? h('ul', { class: 'vp-csf-violation-nodes' }, [
                          ...violation.nodes
                              .slice(0, 3)
                              .map((node) => h('li', h('code', { title: node.html }, node.target))),
                          violation.nodes.length > 3
                              ? h('li', { class: 'vp-csf-muted' }, `+${violation.nodes.length - 3} more`)
                              : null,
                      ])
                    : null,
            ])
        )
    );

/**
 * The axe check of the story in the frame: run on demand, from the side panel.
 * @param {{ result?: AxeResultMessage | 'running'; onRun: () => void }} props
 */
export const AccessibilityPanel = ({ result, onRun }) => {
    const done = typeof result === 'object' ? result : undefined;
    const count = done?.violations.length ?? 0;
    return Section({
        id: 'a11y',
        label: [
            'Accessibility',
            done && !done.error
                ? h(
                      VPBadge,
                      count
                          ? { type: 'danger', text: String(count) }
                          : { type: 'tip', class: 'vp-csf-success', text: 'ok' }
                  )
                : null,
        ],
        actions: SectionAction({
            label: result === 'running' ? 'Running…' : 'Run',
            run: onRun,
            disabled: result === 'running',
        }),
        children: h('div', { class: 'vp-csf-pad vp-csf-stack', 'aria-live': 'polite' }, [
            h(
                'p',
                { class: 'vp-csf-muted' },
                done && !done.error
                    ? `${done.passes} rules passed${done.incomplete ? `, ${done.incomplete} need review` : ''}.`
                    : 'Check the story with axe.'
            ),
            done?.error ? h('p', { class: 'vp-csf-danger' }, done.error) : null,
            done && !done.error && !count ? h('p', { class: 'vp-csf-success' }, 'No violations found.') : null,
            count ? Violations({ violations: done?.violations ?? [] }) : null,
        ]),
    });
};
