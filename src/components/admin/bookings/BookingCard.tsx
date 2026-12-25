import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import type { BookingState } from './bookingState';
import { ADMIN_STATUS_PILL } from '../adminUi';

export const TONE_CLASSES: Record<BookingState['tone'], string> = {
  amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70',
  green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
  stone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200/70',
  red: 'bg-red-50 text-red-700 ring-1 ring-red-200/70',
  muted: 'bg-stone-50 text-stone-500 ring-1 ring-stone-200/60',
};

export const DOT_CLASSES: Record<BookingState['tone'], string> = {
  amber: 'bg-amber-500',
  green: 'bg-emerald-500',
  stone: 'bg-stone-500',
  red: 'bg-red-500',
  muted: 'bg-stone-300',
};

interface BookingCardProps {
  customerName: string;
  when: string;
  detail: ReactNode;
  price: string;
  /** Shown under the price, e.g. "Noch nicht bezahlt" or the payment summary. */
  priceNote: ReactNode;
  state: BookingState;
  isClosed: boolean;
  editLabel: string;
  onOpen: () => void;
}

/**
 * Phones: one booking as a tappable list row (like a native list), instead of a wide table row.
 * The whole row opens the booking; status and price stay visible without scrolling sideways.
 */
export default function BookingCard({ customerName, when, detail, price, priceNote, state, isClosed, editLabel, onOpen }: BookingCardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${customerName}, ${when}. ${editLabel}`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className={`flex min-h-[72px] cursor-pointer items-center gap-3 px-4 py-3.5 transition-colors active:bg-stone-100 focus-visible:bg-stone-50 focus-visible:outline-none ${
        state.needsAction ? 'bg-amber-50/30' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className={`truncate text-[15px] font-semibold ${isClosed ? 'text-stone-500' : 'text-[#1A1714]'}`}>{customerName}</p>
          <p className={`shrink-0 text-[15px] font-semibold tabular-nums ${isClosed ? 'text-stone-400' : 'text-[#1A1714]'}`}>{price}</p>
        </div>
        <p className={`mt-0.5 text-sm ${isClosed ? 'text-stone-400 line-through decoration-stone-300' : 'text-stone-700'}`}>{when}</p>
        <div className="mt-0.5 truncate text-xs text-stone-500">{detail}</div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={`${ADMIN_STATUS_PILL} ${TONE_CLASSES[state.tone]}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[state.tone]}`} />
            {state.label}
          </span>
          <div className="text-xs" onClick={(event) => event.stopPropagation()}>{priceNote}</div>
        </div>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-stone-300" aria-hidden="true" />
    </div>
  );
}
