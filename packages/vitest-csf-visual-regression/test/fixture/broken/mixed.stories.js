import preview from '../factory-preview.js';

const meta = preview.meta({ title: 'Mixed', component: 'fixture-mixed' });

// A module is CSF 3 or CSF 4, not both.
export default { title: 'Mixed', component: 'fixture-mixed' };

export const Story = meta.story({});
