// cdp-realsb.mjs - tools/cdp.mjs with a real classic scrollbar (Chrome without --hide-scrollbars), for screenshots at the
// window the operator reviews in (shots-dpr.mjs). Everything else is cdp.mjs's: where Chrome is, the network guard, the
// limits on every wait.
import { launch as start } from './cdp.mjs';

export { CHROME, sleep } from './cdp.mjs';
export const launch = (options = {}) => start({ ...options, scrollbars: true });
