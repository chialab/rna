import { applyFonts } from './brand.ts';
import { followScheme } from './scheme.ts';
import './app.tsx';
import './shell.css';

// The content prerendered for the clients without JavaScript (`export.ts`): the shell frames the live docs page.
document.querySelector('.wb-prerender')?.remove();

applyFonts();
followScheme();
