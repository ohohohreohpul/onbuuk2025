import { describe, expect, test } from 'vitest';
import { welcomeNotices } from '../welcomeNotices';

const NOW = new Date('2026-12-21T21:00:00Z');

describe('welcomeNotices', () => {
  test('shows the classic notice alone', () => {
    expect(welcomeNotices({ noticeTitle: ' Siam ', noticeText: 'Nur telefonisch.' }, NOW))
      .toEqual([{ title: 'Siam', text: 'Nur telefonisch.' }]);
  });

  test('puts extra notices first and keeps the classic one', () => {
    const step = {
      noticeTitle: 'Siam', noticeText: 'Nur telefonisch.',
      extraNotices: [{ title: 'Sonderöffnungszeiten', text: 'Mo–Mi 10–19 Uhr', until: '2026-12-30T19:00:00+01:00' }],
    };
    expect(welcomeNotices(step, NOW).map((notice) => notice.title)).toEqual(['Sonderöffnungszeiten', 'Siam']);
  });

  test('hides a dated notice after its end', () => {
    const step = { extraNotices: [{ title: 'Alt', text: 'Vorbei', until: '2026-12-30T19:00:00+01:00' }] };
    expect(welcomeNotices(step, new Date('2026-12-30T18:01:00Z'))).toEqual([]);
    expect(welcomeNotices(step, new Date('2026-12-30T17:59:00Z'))).toHaveLength(1);
  });

  test('skips malformed entries instead of failing', () => {
    const step = { extraNotices: [null, 'x', { title: 'Leer' }, { text: 'Ok', until: 'kein Datum' }, { text: 'Gut' }] };
    expect(welcomeNotices(step, NOW)).toEqual([{ title: '', text: 'Gut' }]);
    expect(welcomeNotices(undefined, NOW)).toEqual([]);
    expect(welcomeNotices({ extraNotices: 'nope' }, NOW)).toEqual([]);
  });
});
