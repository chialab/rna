import { VPButton } from 'vitepress/theme';
import { h, shallowRef } from 'vue';
import { readStored, writeStored } from './state.js';

/**
 * @import { VNodeChild } from 'vue'
 */

/** The sections of the side panel closed by default. */
const CLOSED = ['source', 'a11y', 'tests'];

/** The sections of the side panel that are closed: remembered for every page. */
export const closedSections = shallowRef(new Set(CLOSED));

/** Read the closed sections: in the browser only, once the page is mounted, so that the server render matches. */
export function loadClosedSections() {
    closedSections.value = new Set(readStored('wb:closed', CLOSED));
}

/**
 * An accordion section of the side panel: a `details` block of VitePress, with the actions of the section after its
 * content.
 * @param {{ id: string; label: VNodeChild; actions?: VNodeChild; children?: VNodeChild }} props
 */
export const Section = ({ id, label, actions, children }) =>
    h(
        'details',
        {
            class: 'details custom-block vp-csf-section',
            open: !closedSections.value.has(id),
            onToggle: (/** @type {Event} */ event) => {
                const closed = new Set(closedSections.value);
                closed[/** @type {HTMLDetailsElement} */ (event.currentTarget).open ? 'delete' : 'add'](id);
                closedSections.value = closed;
                writeStored('wb:closed', [...closed]);
            },
        },
        [
            h('summary', { class: 'vp-csf-section-summary' }, [h('span', { class: 'vp-csf-section-label' }, [label])]),
            children,
            actions ? h('div', { class: 'vp-csf-section-actions' }, [actions]) : null,
        ]
    );

/**
 * A button of the actions of a section.
 * @param {{ label: string; run: () => void; disabled?: boolean }} props
 */
export const SectionAction = ({ label, run, disabled }) =>
    h(VPButton, { type: 'button', class: 'vp-csf-small', theme: 'alt', disabled, onClick: run }, () => label);
