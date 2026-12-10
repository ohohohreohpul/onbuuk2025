import { describe, expect, it } from 'vitest';
import { bookingLinkFor } from './bookingLink';

describe('bookingLinkFor', () => {
  it('uses the shop domain first', () => {
    expect(bookingLinkFor('satuuu99', { custom_domain: 'booking.satuuu99.de', agency_domain: 'app.rerd.io' }))
      .toBe('https://booking.satuuu99.de');
  });

  it('uses the agency address for agency clients without a domain', () => {
    expect(bookingLinkFor('lotus', { custom_domain: null, agency_domain: 'app.rerd.io' })).toBe('https://app.rerd.io/lotus');
  });

  it('never returns the platform address when either is set', () => {
    expect(bookingLinkFor('x', { custom_domain: null, agency_domain: 'app.rerd.io' })).not.toMatch(/zennohq/);
  });
});
