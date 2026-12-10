/** More annotations of the visual tests: they are merged with the ones of the project, and their decorators come after. */
export const args = { label: 'Preview' };
export const parameters = { brackets: { open: '[' } };
export const decorators = [(story, { parameters }) => `${parameters.brackets.open}${story()}${parameters.brackets.close}`];
