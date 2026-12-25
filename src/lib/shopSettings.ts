import { supabase } from './supabase';
import { resolveFlags, SHOP_FLAGS, type ShopFlag } from './shopFlags';

export { parseFlag, resolveFlags, SHOP_FLAGS, type ShopFlag } from './shopFlags';

const READ_TRIES = 2;

/** Reads several switches in one query (one retry). `failed` tells the caller to offer a retry. */
export async function readShopFlags<K extends ShopFlag>(
  businessId: string | null, names: readonly K[], extraKeys: readonly string[] = [],
): Promise<{ flags: Record<K, boolean>; values: Record<string, string>; failed: boolean }> {
  const keys = [...names.map((name) => SHOP_FLAGS[name].key), ...extraKeys];
  for (let attempt = 1; businessId && attempt <= READ_TRIES; attempt += 1) {
    const { data, error } = await supabase.from('site_settings').select('key, value').eq('business_id', businessId).in('key', keys);
    if (!error) {
      const rows = data ?? [];
      return {
        flags: resolveFlags(names, { rows, failed: false }),
        values: Object.fromEntries(rows.map((row) => [row.key, row.value ?? ''])),
        failed: false,
      };
    }
    console.error(`Could not read the shop settings (try ${attempt}):`, error);
  }
  return { flags: resolveFlags(names, { rows: null, failed: true }), values: {}, failed: true };
}
