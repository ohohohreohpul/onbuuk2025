import { describe, expect, it } from 'vitest';
import { parseDeepLink } from '../authDeepLink';

const HOSTS = ['book.zennohq.com', 'app.rerd.io'];

describe('parseDeepLink', () => {
  it('reads a session from the custom scheme hash', () => {
    expect(parseDeepLink('zenno://auth-callback#access_token=a&refresh_token=r&token_type=bearer', 'zenno', HOSTS))
      .toEqual({ kind: 'session', accessToken: 'a', refreshToken: 'r' });
  });

  it('reads a PKCE code from the custom scheme', () => {
    expect(parseDeepLink('zenno://auth-callback?code=xyz', 'zenno', HOSTS)).toEqual({ kind: 'code', code: 'xyz' });
  });

  it('opens a password email link on its own page', () => {
    expect(parseDeepLink('https://book.zennohq.com/reset-password#access_token=a&refresh_token=r&type=recovery', 'zenno', HOSTS))
      .toEqual({ kind: 'path', path: '/reset-password#access_token=a&refresh_token=r&type=recovery' });
  });

  it('ignores other schemes and hosts', () => {
    expect(parseDeepLink('evil://auth-callback#access_token=a&refresh_token=r', 'zenno', HOSTS)).toBeNull();
    expect(parseDeepLink('https://evil.example/admin#access_token=a&refresh_token=r', 'zenno', HOSTS)).toBeNull();
    expect(parseDeepLink('http://book.zennohq.com/admin', 'zenno', HOSTS)).toBeNull();
  });

  it('ignores a code on a web link and garbage input', () => {
    expect(parseDeepLink('https://app.rerd.io/?code=1', 'zenno', HOSTS)).toEqual({ kind: 'path', path: '/?code=1' });
    expect(parseDeepLink('not a url', 'zenno', HOSTS)).toBeNull();
  });
});
