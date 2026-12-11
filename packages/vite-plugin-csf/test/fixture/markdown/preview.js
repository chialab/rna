import { definePreview } from '@chialab/vite-plugin-csf';
import project from './project.js';

/** The preview of the stories of CSF 4 of the fixture: the adapter of the project, and a decorator of its own. */
export default definePreview({
    ...project,
    decorators: [(storyFn) => `<div class="preview">${storyFn()}</div>`],
});
