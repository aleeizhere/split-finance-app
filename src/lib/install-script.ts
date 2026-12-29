/**
 * Runs before React, from the root layout. Chrome says "this can be installed"
 * once per page load, often before hydration, so the event is kept for lib/install.ts.
 * On /install the page has its own button, so Chrome's own banner is held back there.
 */
export const installScript = `addEventListener("beforeinstallprompt",function(e){if(location.pathname==="/install")e.preventDefault();window.__installPrompt=e})`;
