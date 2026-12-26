export const pageFile = new URL('./page.txt', import.meta.url);
export const workerUrl = new URL('./worker.js', import.meta.url);
export const loadLazy = () => import('../shared/lazy.js');
