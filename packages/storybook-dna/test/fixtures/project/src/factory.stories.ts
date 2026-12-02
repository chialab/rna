import preview from '../.storybook/preview.js';
import './my-button.js';
const meta = preview.meta({ component: 'my-button' });
export const A = meta.story({ args: { label: 'Factory' } });
