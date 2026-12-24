import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { adminAccessToken } from '../../lib/functionAuth';

/** Who pays for Personal: an agency, a custom contract, the shop's own subscription, or nobody yet. */
export type PersonnelCoveredBy = 'agency' | 'custom' | 'subscription' | null;

export interface PersonnelBilling {
  covered_by: PersonnelCoveredBy;
  status: string | null;
  active_count: number;
  included: number;
  base_cents: number;
  extra_cents: number;
}

/** Net monthly price for a number of active people (10 € up to 3, +5 € each further). */
export function monthlyNetCents(billing: Pick<PersonnelBilling, 'included' | 'base_cents' | 'extra_cents'>, people: number): number {
  return billing.base_cents + Math.max(0, people - billing.included) * billing.extra_cents;
}

/** How many of `adding` new people cost extra on top of what the shop has now. */
export function extraPeople(billing: PersonnelBilling, adding: number): number {
  const after = billing.active_count + adding;
  return Math.max(0, after - Math.max(billing.included, billing.active_count));
}

async function callPersonnelBilling(action: 'checkout' | 'sync'): Promise<Record<string, unknown>> {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/personnel-billing`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await adminAccessToken()}` },
    body: JSON.stringify({ action }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Personnel billing failed');
  return data;
}

export async function startPersonnelCheckout(): Promise<string> {
  const data = await callPersonnelBilling('checkout');
  if (typeof data.url !== 'string') throw new Error('No checkout URL');
  return data.url;
}

const UNLOCK_POLL_MS = 3000;
const UNLOCK_POLLS = 10;

/** Billing state of Personal; keeps the Stripe quantity in step with the number of active people. */
export function usePersonnelBilling(activeCount: number | null) {
  const [billing, setBilling] = useState<PersonnelBilling | null>(null);
  const syncedCount = useRef<number | null>(null);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.rpc('team_billing');
    if (error) {
      console.error('Personnel billing load failed', error.message);
      return null;
    }
    setBilling(data as PersonnelBilling);
    return data as PersonnelBilling;
  }, []);

  useEffect(() => {
    reload();
    // Back from Stripe: the webhook may need a moment to unlock Personal.
    if (!new URLSearchParams(window.location.search).has('personnel')) return undefined;
    let tries = 0;
    const timer = window.setInterval(async () => {
      tries += 1;
      const next = await reload();
      if (next?.covered_by || tries >= UNLOCK_POLLS) window.clearInterval(timer);
    }, UNLOCK_POLL_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    if (billing?.covered_by !== 'subscription' || activeCount === null || syncedCount.current === activeCount) return;
    syncedCount.current = activeCount;
    callPersonnelBilling('sync').catch((syncError) => console.error('Personnel seat sync failed', syncError));
    reload();
  }, [activeCount, billing?.covered_by, reload]);

  return { billing, reload };
}
