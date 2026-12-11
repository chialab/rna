import { definePreview } from '@chialab/vite-plugin-csf';
import project from './project.js';

/**
 * The preview of the stories of CSF 4 of the fixture: the adapter of the project, and annotations of its own that
 * replace the ones of the project (the stories of CSF 4 are not composed with them).
 */
export default definePreview({
    adapter: project.adapter,
    args: { open: '<', close: '>' },
    parameters: { brackets: { close: ']' } },
    decorators: [(story, { args }) => `${args.open}${story()}${args.close}`],
});
