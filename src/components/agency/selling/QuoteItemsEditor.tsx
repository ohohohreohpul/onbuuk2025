import { Plus, X } from 'lucide-react';
import { fieldInput } from '../AgencyModal';
import type { QuoteItemKind } from './sellingTypes';
import { useSellingText } from './useSellingText';

/** One editable line; quantity and price stay text until saved so typing "49," is fine. */
export interface ItemRow {
  key: string;
  label: string;
  kind: QuoteItemKind;
  quantity: string;
  price: string;
}

export const newRow = (label: string, kind: QuoteItemKind, price = ''): ItemRow =>
  ({ key: crypto.randomUUID(), label, kind, quantity: '1', price });

const smallInput = fieldInput.replace('mt-1.5 ', '');

export default function QuoteItemsEditor({ rows, onChange }: { rows: ItemRow[]; onChange: (rows: ItemRow[]) => void }) {
  const { t } = useSellingText();
  const update = (key: string, patch: Partial<ItemRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const presets: { label: string; kind: QuoteItemKind }[] = [
    { label: t.presetPackage, kind: 'monthly' },
    { label: t.presetSetup, kind: 'one_time' },
    { label: t.presetExtra, kind: 'monthly' },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={row.key} className="rounded-2xl bg-stone-50/80 p-3 ring-1 ring-inset ring-stone-200/70">
          <div className="flex items-start gap-2">
            <input aria-label={`${t.lineName} ${index + 1}`} className={`${smallInput} flex-1`} value={row.label} maxLength={120}
              placeholder={t.lineName} onChange={(e) => update(row.key, { label: e.target.value })} />
            <button type="button" onClick={() => onChange(rows.filter((other) => other.key !== row.key))} aria-label={t.removeLine}
              disabled={rows.length === 1}
              className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-400 transition hover:bg-white hover:text-stone-700 disabled:opacity-30">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-[1fr_72px_1fr] gap-2">
            <div role="radiogroup" aria-label={t.lineKind} className="flex rounded-xl bg-white p-0.5 ring-1 ring-inset ring-stone-200">
              {(['monthly', 'one_time'] as const).map((kind) => (
                <button key={kind} type="button" role="radio" aria-checked={row.kind === kind} onClick={() => update(row.key, { kind })}
                  className={`flex-1 rounded-[10px] px-2 py-2 text-xs font-semibold transition ${row.kind === kind ? 'bg-[#1A1714] text-white' : 'text-stone-500 hover:text-[#1A1714]'}`}>
                  {t[`kind_${kind}`]}
                </button>
              ))}
            </div>
            <input aria-label={t.quantity} inputMode="numeric" className={`${smallInput} text-right tabular-nums`} value={row.quantity}
              onChange={(e) => update(row.key, { quantity: e.target.value.replace(/[^0-9]/g, '') })} />
            <input aria-label={t.unitPrice} inputMode="decimal" placeholder={t.unitPrice} className={`${smallInput} text-right tabular-nums`}
              value={row.price} onChange={(e) => update(row.key, { price: e.target.value })} />
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <button key={preset.label} type="button" onClick={() => onChange([...rows, newRow(preset.label, preset.kind)])}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:border-stone-400 hover:bg-stone-50">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />{preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
