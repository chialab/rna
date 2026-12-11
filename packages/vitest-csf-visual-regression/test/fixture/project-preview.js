import { definePreview } from '@chialab/vite-plugin-csf';
import project from './project.js';

/** The project annotations of the fixture as a preview: the stories of CSF 3 use its annotations. */
export default definePreview(project);
