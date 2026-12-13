import { afterEach, describe, expect, it, vi } from 'vitest';

const { rpc, requested } = vi.hoisted(() => ({ rpc: vi.fn(), requested: { id: null as string | null } }));

vi.mock('../supabase', () => ({
  supabase: { rpc, auth: { onAuthStateChange: vi.fn() } },
}));
vi.mock('../agencySession', () => ({ requestedBusinessId: () => requested.id }));

import { clearAdminBusinessIdCache, loadAdminBusinessId } from '../adminBusinessId';

const SHOP_A = '11111111-1111-1111-1111-111111111111';
const SHOP_B = '22222222-2222-2222-2222-222222222222';

afterEach(() => {
  clearAdminBusinessIdCache();
  rpc.mockReset();
  requested.id = null;
});

describe('loadAdminBusinessId', () => {
  it('asks the database once for callers of the same open shop', async () => {
    rpc.mockResolvedValue({ data: SHOP_A, error: null });
    const [a, b] = await Promise.all([loadAdminBusinessId(), loadAdminBusinessId()]);
    expect(a).toEqual({ data: SHOP_A, error: null });
    expect(b).toEqual({ data: SHOP_A, error: null });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('get_admin_business_id');
  });

  it('asks again when a different shop is requested (agency switches client)', async () => {
    rpc.mockResolvedValueOnce({ data: SHOP_A, error: null }).mockResolvedValueOnce({ data: SHOP_B, error: null });
    requested.id = SHOP_A;
    await loadAdminBusinessId();
    requested.id = SHOP_B;
    await expect(loadAdminBusinessId()).resolves.toEqual({ data: SHOP_B, error: null });
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('does not keep failures', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } }).mockResolvedValueOnce({ data: SHOP_A, error: null });
    await expect(loadAdminBusinessId()).resolves.toEqual({ data: null, error: { message: 'offline' } });
    await expect(loadAdminBusinessId()).resolves.toEqual({ data: SHOP_A, error: null });
  });

  it('treats a non-text answer as no shop', async () => {
    rpc.mockResolvedValue({ data: 42, error: null });
    await expect(loadAdminBusinessId()).resolves.toEqual({ data: null, error: null });
  });
});
