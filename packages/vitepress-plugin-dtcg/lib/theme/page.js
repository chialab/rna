import { useData } from 'vitepress';
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue';

/**
 * Read what the browser computes, once the component is on the page and again when the appearance or the theme of the
 * project changes the values of the properties.
 * @param {() => void} read
 */
export function useComputed(read) {
    const { isDark } = useData();
    // After the components are updated, this one and the ones around it.
    const update = () => nextTick(read);
    /** @type {MutationObserver | undefined} */
    let observer;
    onMounted(() => {
        update();
        observer = new MutationObserver(update);
        observer.observe(document.documentElement, { attributes: true });
    });
    onBeforeUnmount(() => observer?.disconnect());
    watch(isDark, update);
    return { isDark };
}
