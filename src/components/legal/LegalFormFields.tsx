import { useId, type ReactNode } from 'react';
import { ADMIN_INPUT, ADMIN_SELECT } from '../admin/adminUi';

interface FieldFrameProps {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

function FieldFrame({ label, hint, error, children }: FieldFrameProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-stone-600">{label}</label>
      {children(id, note ? noteId : undefined)}
      {note && <p id={noteId} className={`text-xs ${error ? 'text-red-700' : 'text-stone-500'}`}>{note}</p>}
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  type?: 'text' | 'email' | 'tel';
  inputMode?: 'numeric' | 'text';
  maxLength?: number;
  isMultiline?: boolean;
}

export function TextField({ label, value, onChange, hint, error, type = 'text', inputMode, maxLength, isMultiline }: TextFieldProps) {
  return (
    <FieldFrame label={label} hint={hint} error={error}>
      {(id, describedBy) => isMultiline ? (
        <textarea id={id} value={value} maxLength={maxLength} rows={3} aria-describedby={describedBy} aria-invalid={Boolean(error)}
          onChange={(event) => onChange(event.target.value)} className={`${ADMIN_INPUT} resize-y ${error ? 'border-red-300' : ''}`} />
      ) : (
        <input id={id} type={type} inputMode={inputMode} value={value} maxLength={maxLength} aria-describedby={describedBy}
          aria-invalid={Boolean(error)} onChange={(event) => onChange(event.target.value)} className={`${ADMIN_INPUT} ${error ? 'border-red-300' : ''}`} />
      )}
    </FieldFrame>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  hint?: string;
}

export function NumberField({ label, value, min, max, onChange, hint }: NumberFieldProps) {
  const update = (raw: string) => {
    const number = Number.parseInt(raw, 10);
    onChange(Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min);
  };
  return (
    <FieldFrame label={label} hint={hint}>
      {(id, describedBy) => (
        <input id={id} type="number" min={min} max={max} value={value} aria-describedby={describedBy}
          onChange={(event) => update(event.target.value)} className={ADMIN_INPUT} />
      )}
    </FieldFrame>
  );
}

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function SelectField<T extends string>({ label, value, options, onChange }: SelectFieldProps<T>) {
  return (
    <FieldFrame label={label}>
      {(id) => (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)} className={ADMIN_SELECT}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )}
    </FieldFrame>
  );
}

export function CheckboxField({ label, isChecked, onChange }: { label: string; isChecked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-white/70 px-3.5 py-2.5 text-sm text-[#1A1714] ring-1 ring-stone-900/[0.06] transition hover:bg-white">
      <input type="checkbox" checked={isChecked} onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#1A1714]" />
      <span>{label}</span>
    </label>
  );
}

interface ChoiceChipsProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onChange: (selected: T[]) => void;
  error?: string;
}

/** Multiple choice as toggle chips; keeps the order of the options. */
export function ChoiceChips<T extends string>({ label, options, selected, onChange, error }: ChoiceChipsProps<T>) {
  const toggle = (value: T) => {
    const next = selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
    onChange(options.map((option) => option.value).filter((option) => next.includes(option)));
  };
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-medium text-stone-600">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isOn = selected.includes(option.value);
          return (
            <button key={option.value} type="button" aria-pressed={isOn} onClick={() => toggle(option.value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition active:scale-[0.97] ${isOn ? 'bg-[#1A1714] text-white' : 'bg-white/75 text-stone-600 ring-1 ring-stone-900/[0.08] hover:bg-white hover:text-[#1A1714]'}`}>
              {option.label}
            </button>
          );
        })}
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </fieldset>
  );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">{title}</h3>
      {children}
    </section>
  );
}
