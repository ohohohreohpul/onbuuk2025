import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { SPECIALIST_CHOICE_KEY, resolveSpecialistChoice } from '../lib/specialistChoice';

const LOOKUP_TRIES = 2;

/** Reads the shop's "customers may pick their therapist" switch fresh (one retry on errors). */
export async function fetchSpecialistChoice(businessId: string | null): Promise<boolean> {
  if (!businessId) return false;
  for (let attempt = 1; attempt <= LOOKUP_TRIES; attempt += 1) {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('business_id', businessId)
      .eq('key', SPECIALIST_CHOICE_KEY)
      .limit(1);
    if (!error) return resolveSpecialistChoice({ value: data?.[0]?.value ?? null, failed: false });
    console.error(`Could not load the therapist choice setting (try ${attempt}):`, error);
  }
  return resolveSpecialistChoice({ value: null, failed: true });
}

/**
 * Whether the booking page shows the therapist step. Hidden until the setting is known
 * (and on errors); the booking flow re-reads it right before the step anyway.
 */
export function useSpecialistChoice(businessId: string | null): boolean {
  const [isAllowed, setIsAllowed] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    fetchSpecialistChoice(businessId).then((allowed) => {
      if (!isCancelled) setIsAllowed(allowed);
    });
    return () => {
      isCancelled = true;
    };
  }, [businessId]);

  return isAllowed;
}
