import { useEffect, useState } from 'react';
import { readShopFlags } from '../lib/shopSettings';

/** Reads the shop's "customers may pick their therapist" switch fresh (failed read = hidden). */
export async function fetchSpecialistChoice(businessId: string | null): Promise<boolean> {
  const { flags } = await readShopFlags(businessId, ['specialistChoice']);
  return flags.specialistChoice;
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
