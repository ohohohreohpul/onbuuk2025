import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface AgencyModalProps {
  title: string;
  subtitle?: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Wider card for tabbed forms. */
  wide?: boolean;
}

/** Open popups, top-most last: Escape closes only the one in front (an invoice popup above a customer popup). */
let openModals: readonly string[] = [];

/** Bottom sheet on phones, centred card on larger screens. Escape and the backdrop close it. */
export default function AgencyModal({ title, subtitle, closeLabel, onClose, children, footer, wide = false }: AgencyModalProps) {
  const titleId = useId();

  useEffect(() => {
    openModals = [...openModals, titleId];
    return () => {
      openModals = openModals.filter((id) => id !== titleId);
    };
  }, [titleId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openModals[openModals.length - 1] === titleId) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, titleId]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button type="button" aria-label={closeLabel} onClick={onClose}
        className="absolute inset-0 bg-[#1A1714]/40 backdrop-blur-[2px] animate-in fade-in" />
      <section role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} sm:rounded-3xl`}>
        <header className="flex items-start gap-4 border-b border-stone-100 px-6 pb-4 pt-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight text-[#1A1714]">{title}</h2>
            {subtitle && <p className="mt-1 text-sm leading-relaxed text-stone-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel}
            className="-mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex flex-col-reverse gap-2 border-t border-stone-100 bg-stone-50/60 px-6 py-4 sm:flex-row sm:justify-end">{footer}</footer>}
      </section>
    </div>
  );
}

export const fieldLabel = 'block text-xs font-semibold uppercase tracking-[0.12em] text-stone-500';
export const fieldInput = 'mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-[15px] text-[#1A1714] placeholder:text-stone-400 transition focus:border-[#1A1714] focus:outline-none focus:ring-2 focus:ring-[#1A1714]/10';
export const primaryButton = 'inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1714] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2E2926] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1714]';
export const secondaryButton = 'inline-flex items-center justify-center gap-2 rounded-full border border-stone-200 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 active:scale-[0.98] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1714]';
