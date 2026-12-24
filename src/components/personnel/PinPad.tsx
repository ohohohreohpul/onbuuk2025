import { Delete } from 'lucide-react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

interface PinPadProps {
  value: string;
  length: number;
  /** Dots shown before typing; they grow up to `length` (for codes of 4 to 8 digits). */
  minLength?: number;
  onChange: (value: string) => void;
  label: string;
  isDisabled?: boolean;
}

/** Big touch keypad for the salon tablet. Dots show how many digits are typed, never the digits. */
export default function PinPad({ value, length, minLength = length, onChange, label, isDisabled = false }: PinPadProps) {
  const dots = Math.min(length, Math.max(minLength, value.length));
  const press = (digit: string) => {
    if (!isDisabled && value.length < length) onChange(value + digit);
  };
  const keyClass = 'h-16 rounded-2xl bg-white/80 text-2xl font-medium text-[#1A1714] ring-1 ring-inset ring-stone-900/[0.06] transition active:scale-[0.97] active:bg-stone-100 disabled:opacity-40';
  return (
    <div className="mx-auto w-full max-w-xs">
      <div className="mb-6 flex justify-center gap-3" aria-label={label} role="status">
        {Array.from({ length: dots }, (_, index) => (
          <span key={index} className={`h-3.5 w-3.5 rounded-full transition ${index < value.length ? 'bg-[#1A1714]' : 'bg-stone-300'}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {KEYS.map((digit) => (
          <button key={digit} type="button" onClick={() => press(digit)} disabled={isDisabled} className={keyClass}>{digit}</button>
        ))}
        <span aria-hidden="true" />
        <button type="button" onClick={() => press('0')} disabled={isDisabled} className={keyClass}>0</button>
        <button type="button" onClick={() => onChange(value.slice(0, -1))} disabled={isDisabled || value.length === 0}
          aria-label="⌫" className={`${keyClass} flex items-center justify-center`}>
          <Delete className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
