// @vitest-environment jsdom
import { describe, test, expect } from 'vitest';
import { agencyAppUrl, appUrl, classifyHost, setAgencyAppOrigin } from '../tenantHost';

describe('agency app addresses (white label)', () => {
  test('an agency address looks like a shop until the lookup says otherwise', () => {
    expect(classifyHost('glow.zennohq.com')).toBe('shop');
    expect(classifyHost('app.glow-partners.de')).toBe('shop');
  });

  test('builds the agency subdomain on the dev host', () => {
    expect(agencyAppUrl('glow', '/agency')).toMatch(/^http:\/\/glow\.localhost(:\d+)?\/agency$/);
  });

  test('keeps app links on the agency address once it is known', () => {
    setAgencyAppOrigin('https://app.glow-partners.de');
    expect(appUrl('/admin')).toBe('https://app.glow-partners.de/admin');
    expect(appUrl('login')).toBe('https://app.glow-partners.de/login');
  });
});
