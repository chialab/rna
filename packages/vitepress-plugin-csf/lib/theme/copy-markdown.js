import { entries } from 'virtual:vitepress-plugin-csf/index';
import { useData, withBase } from 'vitepress';
import { VPButton } from 'vitepress/theme';
import { computed, defineComponent, h, ref } from 'vue';

const COPIED_MS = 1500;

/** The "Copy as Markdown" button of a docs page: it copies the markdown of the page (`docs/<id>.md`). */
export default defineComponent({
    name: 'CopyMarkdown',
    setup() {
        const { params } = useData();
        const id = computed(() => {
            const value = params.value?.id;
            return entries.some((entry) => entry.type === 'docs' && entry.id === value) ? String(value) : undefined;
        });
        const status = ref(/** @type {'idle' | 'copied' | 'failed'} */ ('idle'));
        /** @type {ReturnType<typeof setTimeout> | undefined} */
        let timer;

        const copy = async () => {
            try {
                const response = await fetch(withBase(`/docs/${encodeURIComponent(String(id.value))}.md`));
                if (!response.ok) {
                    throw new Error(String(response.status));
                }
                await navigator.clipboard.writeText(await response.text());
                status.value = 'copied';
            } catch {
                status.value = 'failed';
            }
            clearTimeout(timer);
            timer = setTimeout(() => {
                status.value = 'idle';
            }, COPIED_MS);
        };

        return () =>
            id.value
                ? h('div', { class: 'vp-csf-doc-actions' }, [
                      h(
                          VPButton,
                          {
                              type: 'button',
                              class: 'vp-csf-small',
                              theme: 'alt',
                              title: 'Copy the markdown of this page',
                              onClick: copy,
                          },
                          () => 'Copy as Markdown'
                      ),
                      h(
                          'span',
                          { class: 'vp-csf-doc-actions-status', role: 'status' },
                          status.value === 'copied' ? 'Copied' : status.value === 'failed' ? 'Unable to copy' : ''
                      ),
                  ])
                : null;
    },
});
