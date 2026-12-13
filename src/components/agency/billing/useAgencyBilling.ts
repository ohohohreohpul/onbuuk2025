import { useCallback, useEffect, useState } from 'react';
import { loadAgencyInvoices, loadInvoiceSettings } from './billingApi';
import type { AgencyInvoice, InvoiceSettings } from './invoiceTypes';

export type BillingState = 'loading' | 'ready' | 'error';

/** The agency's invoices and invoice details, shared by the portal home and the customer popup. */
export function useAgencyBilling(agencyId: string | null) {
  const [invoices, setInvoices] = useState<AgencyInvoice[]>([]);
  const [settings, setSettings] = useState<InvoiceSettings | null>(null);
  const [state, setState] = useState<BillingState>('loading');

  const reload = useCallback(async () => {
    if (!agencyId) return;
    try {
      const [list, details] = await Promise.all([loadAgencyInvoices(agencyId), loadInvoiceSettings(agencyId)]);
      setInvoices(list);
      setSettings(details);
      setState('ready');
    } catch (error) {
      console.error('Could not load the invoices:', error);
      setState('error');
    }
  }, [agencyId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Puts a changed or new invoice into the list without a reload. */
  const replaceInvoice = useCallback((updated: AgencyInvoice) => {
    setInvoices((current) => (current.some((invoice) => invoice.id === updated.id)
      ? current.map((invoice) => (invoice.id === updated.id ? updated : invoice))
      : [updated, ...current]));
  }, []);

  return { invoices, settings, hasSettings: settings !== null, state, reload, replaceInvoice, setSettings };
}

export type AgencyBilling = ReturnType<typeof useAgencyBilling>;
