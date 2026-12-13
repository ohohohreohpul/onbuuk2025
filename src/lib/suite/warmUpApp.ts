/**
 * Apps like E-Rechnung run on their own server, which sleeps when idle and needs a few seconds
 * to start. Touch it in the background as soon as its tile can be shown, so the first click is fast.
 * Once per page load and app; failures only mean the app starts on the click instead.
 */
const WARM_UP_PATHS: Readonly<Record<string, string>> = {
  invoices: '/rechnung/api/clerk/config',
};

const warmed = new Set<string>();

export function warmUpApp(appKey: string): void {
  const path = WARM_UP_PATHS[appKey];
  if (!path || warmed.has(appKey)) return;
  warmed.add(appKey);
  fetch(path, { cache: 'no-store' }).catch((error) => {
    console.warn(`Could not wake up the ${appKey} app in advance:`, error);
  });
}
