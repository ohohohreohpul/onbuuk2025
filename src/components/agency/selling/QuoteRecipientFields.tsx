import { useState } from 'react';
import { fieldInput, fieldLabel } from '../AgencyModal';
import type { QuoteRecipient, SalesClient } from './sellingTypes';
import type { QuoteForm } from './useQuoteForm';
import { useSellingText } from './useSellingText';

/** Who gets the quote: pick an existing customer (fills the fields) or type a new prospect. */
export default function QuoteRecipientFields({ form, clients }: { form: QuoteForm; clients: SalesClient[] }) {
  const { t } = useSellingText();
  const [mode, setMode] = useState<'existing' | 'new'>(form.businessId ? 'existing' : 'new');
  const set = (key: keyof QuoteRecipient, value: string) => form.setRecipient({ ...form.recipient, [key]: value });

  const choose = (next: 'existing' | 'new') => {
    setMode(next);
    if (next === 'new') form.pickClient(null);
  };

  return (
    <fieldset className="space-y-4">
      <legend className={fieldLabel}>{t.recipient}</legend>
      {clients.length > 0 && (
        <div role="radiogroup" className="flex rounded-full bg-stone-100 p-1">
          {(['new', 'existing'] as const).map((option) => (
            <button key={option} type="button" role="radio" aria-checked={mode === option} onClick={() => choose(option)}
              className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold transition ${mode === option ? 'bg-white text-[#1A1714] shadow-sm' : 'text-stone-500'}`}>
              {option === 'new' ? t.newProspect : t.existingCustomer}
            </button>
          ))}
        </div>
      )}
      {mode === 'existing' && (
        <label className="block">
          <span className={fieldLabel}>{t.pickCustomer}</span>
          <select className={fieldInput} value={form.businessId ?? ''}
            onChange={(e) => form.pickClient(clients.find((client) => client.id === e.target.value) ?? null)}>
            <option value="">—</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>
      )}
      <label className="block">
        <span className={fieldLabel}>{t.company}</span>
        <input className={fieldInput} value={form.recipient.company_name} maxLength={120} onChange={(e) => set('company_name', e.target.value)} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={fieldLabel}>{t.contactName}</span>
          <input className={fieldInput} value={form.recipient.contact_name ?? ''} maxLength={120} onChange={(e) => set('contact_name', e.target.value)} />
        </label>
        <label className="block">
          <span className={fieldLabel}>{t.contactEmail}</span>
          <input type="email" className={fieldInput} value={form.recipient.email ?? ''} maxLength={254} onChange={(e) => set('email', e.target.value)} />
        </label>
      </div>
      <label className="block">
        <span className={fieldLabel}>{t.street}</span>
        <input className={fieldInput} value={form.recipient.street ?? ''} maxLength={120} onChange={(e) => set('street', e.target.value)} />
      </label>
      <div className="grid grid-cols-[120px_1fr] gap-4">
        <label className="block">
          <span className={fieldLabel}>{t.zip}</span>
          <input className={fieldInput} value={form.recipient.zip ?? ''} maxLength={12} onChange={(e) => set('zip', e.target.value)} />
        </label>
        <label className="block">
          <span className={fieldLabel}>{t.city}</span>
          <input className={fieldInput} value={form.recipient.city ?? ''} maxLength={80} onChange={(e) => set('city', e.target.value)} />
        </label>
      </div>
    </fieldset>
  );
}
