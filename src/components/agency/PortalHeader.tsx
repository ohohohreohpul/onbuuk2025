import { LogOut } from 'lucide-react';

interface PortalHeaderProps {
  name: string;
  logoUrl: string | null;
  color: string;
  portalLabel: string;
  signOutLabel: string;
  onSignOut: () => void;
}

/** Sticky portal header: the agency's logo (or initials and name) and sign out. */
export default function PortalHeader({ name, logoUrl, color, portalLabel, signOutLabel, onSignOut }: PortalHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-[#F6F3EE]/85 backdrop-blur" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        {logoUrl ? (
          // The agency's own logo (any shape) replaces its typed name.
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <img src={logoUrl} alt={name} className="h-8 w-auto max-w-[180px] object-contain" />
            <span className="hidden h-5 w-px bg-stone-300 sm:block" aria-hidden="true" />
            <p className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400 sm:block">{portalLabel}</p>
          </div>
        ) : (
          <>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ backgroundColor: color }}>
              {name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#1A1714]">{name}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">{portalLabel}</p>
            </div>
          </>
        )}
        <button type="button" onClick={onSignOut}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-stone-200 bg-white/70 px-3.5 text-sm font-medium text-stone-600 transition hover:border-stone-300 hover:bg-white hover:text-[#1A1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{signOutLabel}</span>
        </button>
      </div>
    </header>
  );
}
