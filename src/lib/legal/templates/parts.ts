import type { LegalForm, LegalProfile, PaymentProvider, ServiceType } from '../legalProfile';

/**
 * Small building blocks for the templates. Output format (also read by legalMarkup.ts):
 * "## " starts a heading, a blank line starts a new paragraph, a single newline is a line break.
 */

const LEGAL_FORM_SUFFIX: Readonly<Record<LegalForm, string>> = {
  einzelunternehmen: '',
  gbr: 'GbR',
  ug: 'UG (haftungsbeschränkt)',
  gmbh: 'GmbH',
  ek: 'e.K.',
};

const REPRESENTATIVE_LABEL: Readonly<Record<LegalForm, string>> = {
  einzelunternehmen: 'Inhaber/in',
  gbr: 'Vertreten durch die Gesellschafter',
  ug: 'Vertreten durch die Geschäftsführung',
  gmbh: 'Vertreten durch die Geschäftsführung',
  ek: 'Inhaber/in',
};

const SERVICE_LABELS: Readonly<Record<ServiceType, string>> = {
  massage: 'Massagen',
  wellness: 'Wellnessanwendungen',
  kosmetik: 'kosmetische Behandlungen',
  nails: 'Nagelpflege',
  hair: 'Friseurleistungen',
  hair_removal: 'Haarentfernung',
};

export const PAYMENT_PROVIDER_DETAILS: Readonly<Record<PaymentProvider, { name: string; address: string; privacyUrl: string }>> = {
  stripe: {
    name: 'Stripe',
    address: 'Stripe Payments Europe, Limited, 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, D02 H210, Irland',
    privacyUrl: 'https://stripe.com/de/privacy',
  },
  paypal: {
    name: 'PayPal',
    address: 'PayPal (Europe) S.à r.l. et Cie, S.C.A., 22-24 Boulevard Royal, L-2449 Luxemburg',
    privacyUrl: 'https://www.paypal.com/de/legalhub/privacy-full',
  },
};

/** The company name with its legal form, without repeating a suffix the owner already typed. */
export function fullCompanyName(profile: LegalProfile): string {
  const suffix = LEGAL_FORM_SUFFIX[profile.legalForm];
  if (!suffix) return profile.companyName;
  const typedSuffix = suffix.split(' ')[0].toLowerCase();
  const words = profile.companyName.toLowerCase().split(/\s+/);
  return words.includes(typedSuffix) ? profile.companyName : `${profile.companyName} ${suffix}`;
}

export const representativeLabel = (profile: LegalProfile): string => REPRESENTATIVE_LABEL[profile.legalForm];

export const postalAddress = (profile: LegalProfile): string[] =>
  [fullCompanyName(profile), profile.street, `${profile.postalCode} ${profile.city}`];

/** "Massagen, Wellnessanwendungen und Nagelpflege" */
export function serviceList(services: readonly ServiceType[]): string {
  const labels = services.map((service) => SERVICE_LABELS[service]);
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} und ${labels[labels.length - 1]}`;
}

export const heading = (title: string): string => `## ${title}`;

/** Lines of one paragraph; empty lines are dropped so optional details leave no gaps. */
export const paragraph = (...lines: ReadonlyArray<string | false | null | undefined>): string =>
  lines.filter((line): line is string => typeof line === 'string' && line.trim() !== '').join('\n');

/** Joins blocks with blank lines; empty or skipped blocks disappear. */
export const document = (...blocks: ReadonlyArray<string | false | null | undefined>): string =>
  blocks.filter((block): block is string => typeof block === 'string' && block.trim() !== '').join('\n\n');

/** Optional section: only when the condition holds. */
export const when = (condition: boolean, ...blocks: ReadonlyArray<string | false | null | undefined>): string | false =>
  condition && document(...blocks);
