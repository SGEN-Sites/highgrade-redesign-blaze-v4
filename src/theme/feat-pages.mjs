// feat-pages.mjs - the pages that exist only with a feature (src/content/features.json): My account.
import { on } from './features.mjs';
import { accountPage } from './feat-account.mjs';

export const render = (ctx) => (on(ctx, 'account') ? [accountPage(ctx)] : []);
