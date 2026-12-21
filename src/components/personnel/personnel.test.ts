import { describe, expect, test } from 'vitest';
import {
  dayWarnings, draftProblem, emptyDraft, entryProblem, formatMinutes, fromLocalInput, groupByDay,
  missingChecklist, shiftMonth, suggestedKeepUntil, toLocalInput,
} from './personnelRules';
import type { TimeEntry } from './personnelTypes';

function entry(start: string, end: string | null, breakMinutes = 0, overrides: Partial<TimeEntry> = {}): TimeEntry {
  const minutes = end ? (Date.parse(end) - Date.parse(start)) / 60000 - breakMinutes : 0;
  return {
    id: start, employee_id: 'e', work_date: start.slice(0, 10), started_at: start, ended_at: end,
    break_minutes: breakMinutes, source: 'clock', note: null, voided_at: null, void_reason: null, minutes, ...overrides,
  };
}

describe('formatMinutes', () => {
  test('shows hours and zero-padded minutes', () => {
    expect(formatMinutes(450)).toBe('7:30');
    expect(formatMinutes(5)).toBe('0:05');
    expect(formatMinutes(-3)).toBe('0:00');
  });
});

describe('shiftMonth', () => {
  test('moves across year ends', () => {
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01');
  });
});

describe('dayWarnings', () => {
  test('no warning for 6 hours without break', () => {
    expect(dayWarnings([entry('2026-12-01T08:00:00Z', '2026-12-01T14:00:00Z')])).toEqual([]);
  });

  test('more than 6 hours needs 30 minutes break', () => {
    expect(dayWarnings([entry('2026-12-01T08:00:00Z', '2026-12-01T14:30:00Z', 15)])).toEqual(['break30']);
    expect(dayWarnings([entry('2026-12-01T08:00:00Z', '2026-12-01T15:00:00Z', 30)])).toEqual([]);
  });

  test('more than 9 hours needs 45 minutes, more than 10 is flagged', () => {
    expect(dayWarnings([entry('2026-12-01T07:00:00Z', '2026-12-01T17:30:00Z', 30)])).toEqual(['break45']);
    expect(dayWarnings([entry('2026-12-01T06:00:00Z', '2026-12-01T17:45:00Z', 45)])).toEqual(['over10h']);
  });

  test('the gap between two shifts counts as break, voided entries do not count', () => {
    const split = [entry('2026-12-01T08:00:00Z', '2026-12-01T12:00:00Z'), entry('2026-12-01T12:30:00Z', '2026-12-01T15:30:00Z')];
    expect(dayWarnings(split)).toEqual([]);
    const voided = entry('2026-12-01T08:00:00Z', '2026-12-01T18:00:00Z', 0, { voided_at: '2026-12-02T00:00:00Z' });
    expect(dayWarnings([voided])).toEqual([]);
  });
});

describe('groupByDay', () => {
  test('sorts days ascending', () => {
    const days = groupByDay([entry('2026-12-03T08:00:00Z', null), entry('2026-12-01T08:00:00Z', null)]);
    expect(days.map((day) => day.day)).toEqual(['2026-12-01', '2026-12-03']);
  });
});

describe('entryProblem', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  test('accepts a normal shift', () => {
    expect(entryProblem('2026-12-09T08:00:00Z', '2026-12-09T16:00:00Z', 30, now)).toBeNull();
  });
  test('rejects wrong order, long spans, big breaks and future ends', () => {
    expect(entryProblem(null, '2026-12-09T16:00:00Z', 0, now)).toBe('missing');
    expect(entryProblem('2026-12-09T16:00:00Z', '2026-12-09T08:00:00Z', 0, now)).toBe('order');
    expect(entryProblem('2026-12-08T08:00:00Z', '2026-12-09T08:00:00Z', 0, now)).toBe('tooLong');
    expect(entryProblem('2026-12-09T08:00:00Z', '2026-12-09T09:00:00Z', 60, now)).toBe('break');
    expect(entryProblem('2026-12-10T13:00:00Z', '2026-12-10T15:00:00Z', 0, now)).toBe('future');
  });
});

describe('local datetime inputs', () => {
  test('round-trip keeps the moment', () => {
    const iso = '2026-12-09T08:15:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(fromLocalInput('nonsense')).toBeNull();
  });
});

describe('checklist and drafts', () => {
  test('lists the missing checklist points', () => {
    expect(missingChecklist({ checklist: { contract: '2026-12-01', privacy: '2026-12-01' } })).toEqual(['sofortmeldung', 'id_notice']);
  });

  test('payroll gets an 8-year keep date, other kinds none', () => {
    expect(suggestedKeepUntil('payroll', new Date('2026-12-21'))).toBe('2034-12-31');
    expect(suggestedKeepUntil('contract', new Date('2026-12-21'))).toBeNull();
  });

  test('draft needs a name and sane values', () => {
    expect(draftProblem(emptyDraft())).toBe('name');
    expect(draftProblem({ ...emptyDraft(), full_name: 'Nok', weekly_hours: '20,5' })).toBeNull();
    expect(draftProblem({ ...emptyDraft(), full_name: 'Nok', weekly_hours: '70' })).toBe('hours');
    expect(draftProblem({ ...emptyDraft(), full_name: 'Nok', email: 'x@' })).toBe('email');
    expect(draftProblem({ ...emptyDraft(), full_name: 'Nok', start_date: '2026-12-01', end_date: '2026-11-01' })).toBe('dates');
  });
});
