/** A note shown under the welcome text of the booking page. */
export interface WelcomeNotice {
  title: string;
  text: string;
}

const MAX_EXTRA_NOTICES = 3;

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * The welcome step's notices, newest first:
 * - `extraNotices`: [{ title, text, until? }], dated ones hide themselves after `until` (ISO time)
 * - the classic `noticeTitle` / `noticeText`
 * Anything malformed is skipped, so a bad entry never breaks the booking page.
 */
export function welcomeNotices(step: Record<string, unknown> | null | undefined, now: Date = new Date()): WelcomeNotice[] {
  if (!step) return [];
  const extras: unknown[] = Array.isArray(step.extraNotices) ? step.extraNotices : [];
  const notices: WelcomeNotice[] = [];

  for (const raw of extras) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const text = clean(entry.text);
    if (!text) continue;
    const until = clean(entry.until);
    if (until) {
      const end = Date.parse(until);
      if (Number.isNaN(end) || now.getTime() > end) continue;
    }
    notices.push({ title: clean(entry.title), text });
    if (notices.length === MAX_EXTRA_NOTICES) break;
  }

  const classicText = clean(step.noticeText);
  if (classicText) notices.push({ title: clean(step.noticeTitle), text: classicText });
  return notices;
}
