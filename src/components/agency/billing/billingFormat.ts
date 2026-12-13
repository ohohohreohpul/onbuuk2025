/** Money and day formatting for the billing screens (ISO days are shown as written, without time zone shifts). */

export const formatMoney = (cents: number, locale: string, currency = 'EUR'): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);

export const formatDay = (isoDay: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${isoDay.slice(0, 10)}T00:00:00Z`));

/** A timestamp as the German calendar day it happened on. */
export const formatMoment = (timestamp: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Europe/Berlin' }).format(new Date(timestamp));

export const formatPeriod = (start: string, end: string, locale: string): string =>
  `${formatDay(start, locale)} – ${formatDay(end, locale)}`;
