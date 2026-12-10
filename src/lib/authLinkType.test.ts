import { describe, expect, it } from 'vitest';
import { parseAuthLinkType } from './authLinkType';

describe('parseAuthLinkType', () => {
  it('reads the type from a Supabase login hash', () => {
    expect(parseAuthLinkType('#access_token=abc&expires_in=3600&type=magiclink')).toBe('magiclink');
  });

  it('reads invite and recovery links', () => {
    expect(parseAuthLinkType('#type=invite&access_token=x')).toBe('invite');
    expect(parseAuthLinkType('#access_token=x&type=recovery')).toBe('recovery');
  });

  it('returns null when there is no type', () => {
    expect(parseAuthLinkType('')).toBeNull();
    expect(parseAuthLinkType('#access_token=x')).toBeNull();
    expect(parseAuthLinkType('#type=')).toBeNull();
  });
});
