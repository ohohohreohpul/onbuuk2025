/**
 * One reader for the shop's on/off switches in site_settings.
 * Rule everywhere: a value that could not be read counts as OFF (never show a feature the
 * shop may have switched off). A row that does not exist uses the switch's own default.
 * Writers store JSON.stringify(boolean), i.e. 'true' / 'false'; older rows may hold
 * '"true"' or plain words, which parseFlag also understands.
 */
export const SHOP_FLAGS = {
  specialistChoice: { key: 'allowSpecialistChoice', whenMissing: true },
  onlinePayment: { key: 'booking_online_payment', whenMissing: true },
  payInPerson: { key: 'allow_pay_in_person', whenMissing: false },
  stripe: { key: 'stripe_enabled', whenMissing: false },
  paypal: { key: 'paypal_enabled', whenMissing: false },
} as const;

export type ShopFlag = keyof typeof SHOP_FLAGS;

/** 'true' / '"true"' / true → true, 'false' / '"false"' / false → false, anything else → null. */
export function parseFlag(raw: unknown): boolean | null {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/"/g, '').trim().toLowerCase();
  if (text === 'true') return true;
  if (text === 'false') return false;
  return null;
}

export interface FlagRows {
  rows: ReadonlyArray<{ key: string; value: string | null }> | null;
  failed: boolean;
}

/** Turns site_settings rows into switches with the rule above (pure, for tests). */
export function resolveFlags<K extends ShopFlag>(names: readonly K[], result: FlagRows): Record<K, boolean> {
  const byKey = new Map((result.rows ?? []).map((row) => [row.key, row.value]));
  return Object.fromEntries(names.map((name) => {
    if (result.failed) return [name, false];
    const spec = SHOP_FLAGS[name];
    if (!byKey.has(spec.key)) return [name, spec.whenMissing];
    // A stored value we cannot understand is treated as off.
    return [name, parseFlag(byKey.get(spec.key)) ?? false];
  })) as Record<K, boolean>;
}
