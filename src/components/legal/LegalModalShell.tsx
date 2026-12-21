import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ADMIN_MODAL, ADMIN_MODAL_BACKDROP } from '../admin/adminUi';

interface LegalModalShellProps {
  title: string;
  subtitle?: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** Popup frame for the Rechtstexte app: glass card, scrolling body, sticky footer, Esc closes. */
export default function LegalModalShell({ title, subtitle, closeLabel, onClose, children, footer }: LegalModalShellProps) {
  const titleId = useId();

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className={ADMIN_MODAL_BACKDROP} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`${ADMIN_MODAL} flex max-h-[92dvh] max-w-3xl flex-col`} onClick={(event) => event.stopPropagation()}>
        <header className="flex items-start justify-between gap-4 border-b border-stone-900/[0.06] px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-[#1A1714]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel}
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-900/[0.05] hover:text-[#1A1714]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse gap-2 border-t border-stone-900/[0.06] px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
