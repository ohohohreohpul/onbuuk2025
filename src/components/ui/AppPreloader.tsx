/**
 * The one loading screen of the app. In the admin it is the admin's own frame
 * (dark sidebar + calm page) so the real page simply fills in; elsewhere a quiet
 * page with a thin progress line. index.html draws the same frame before any
 * script runs, so loading never jumps between different looks.
 */
const SIDEBAR_ROWS = [0, 1, 2, 3, 4, 5];
const CARD_COUNT = 4;

export function isAdminPath(pathname: string = window.location.pathname): boolean {
  return pathname.startsWith('/admin');
}

function ProgressLine() {
  return (
    <div className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-stone-900/[0.04]" aria-hidden="true">
      <div className="h-full w-1/3 bg-stone-900/40 motion-safe:animate-[preloadSlide_1.1s_cubic-bezier(0.65,0,0.35,1)_infinite]" />
    </div>
  );
}

function AdminFrame() {
  return (
    <>
      <div className="fixed inset-y-0 left-0 hidden w-72 bg-gradient-to-b from-[#1A1714] via-[#211D1A] to-[#151210] lg:block" aria-hidden="true">
        <div className="space-y-3 border-b border-white/10 p-6">
          <div className="h-10 w-32 rounded-lg bg-white/10 motion-safe:animate-pulse" />
          <div className="h-12 rounded-xl bg-white/[0.06]" />
          <div className="h-16 rounded-xl bg-white/[0.07] motion-safe:animate-pulse" />
        </div>
        <div className="space-y-2 p-4">
          {SIDEBAR_ROWS.map((row) => <div key={row} className="h-10 rounded-xl bg-white/[0.05]" />)}
        </div>
      </div>
      <div className="lg:pl-72" aria-hidden="true">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 pt-10 sm:px-6 lg:px-10">
          <div className="h-9 w-64 rounded-lg bg-stone-200/70 motion-safe:animate-pulse" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: CARD_COUNT }, (_, i) => <div key={i} className="h-32 rounded-2xl bg-white/80" />)}
          </div>
          <div className="h-64 rounded-2xl bg-white/80" />
        </div>
      </div>
    </>
  );
}

export default function AppPreloader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[#F7F5F2]" role="status" aria-label={label} data-testid="app-preloader">
      <ProgressLine />
      {isAdminPath() && <AdminFrame />}
    </div>
  );
}
