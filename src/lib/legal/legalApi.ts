import { supabase } from '../supabase';
import { bookingLinkFor, type ShopPublicHosts } from '../bookingLink';
import { isLegalKind, parseLegalProfile, type LegalKind, type LegalProfile } from './legalProfile';

export interface LegalVersion {
  kind: LegalKind;
  version: number;
  body: string;
  source: 'template' | 'edited';
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
}

const fail = (action: string, error: { message: string }): never => {
  console.error(`Rechtstexte: could not ${action}:`, error);
  throw new Error(action);
};

export async function loadLegalProfile(businessId: string): Promise<LegalProfile | null> {
  const { data, error } = await supabase.from('legal_profiles').select('answers').eq('business_id', businessId).maybeSingle();
  if (error) fail('load the answers', error);
  return data ? parseLegalProfile(data.answers) : null;
}

export async function saveLegalProfile(businessId: string, profile: LegalProfile): Promise<void> {
  const { error } = await supabase.from('legal_profiles').upsert(
    { business_id: businessId, answers: profile, updated_at: new Date().toISOString() },
    { onConflict: 'business_id' },
  );
  if (error) fail('save the answers', error);
}

interface LegalDocumentRow {
  kind: string;
  version: number;
  body: string;
  source: string;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
}

const toVersion = (row: LegalDocumentRow): LegalVersion | null =>
  isLegalKind(row.kind)
    ? {
      kind: row.kind, version: row.version, body: row.body,
      source: row.source === 'edited' ? 'edited' : 'template',
      isPublished: row.is_published, publishedAt: row.published_at, createdAt: row.created_at,
    }
    : null;

/** All versions of all texts, newest first. */
export async function loadLegalVersions(businessId: string): Promise<LegalVersion[]> {
  const { data, error } = await supabase
    .from('legal_documents')
    .select('kind, version, body, source, is_published, published_at, created_at')
    .eq('business_id', businessId)
    .order('version', { ascending: false });
  if (error) fail('load the texts', error);
  return ((data ?? []) as LegalDocumentRow[]).map(toVersion).filter((row): row is LegalVersion => row !== null);
}

/** Saves the text as a new version; returns its number. */
export async function saveLegalVersion(kind: LegalKind, body: string, source: 'template' | 'edited', publish: boolean): Promise<number> {
  const { data, error } = await supabase.rpc('save_legal_document', {
    p_kind: kind, p_body: body, p_source: source, p_publish: publish,
  });
  if (error) fail('save the text', error);
  return Number(data);
}

export async function publishLegalVersion(kind: LegalKind, version: number): Promise<void> {
  const { error } = await supabase.rpc('publish_legal_document', { p_kind: kind, p_version: version });
  if (error) fail('publish the text', error);
}

export async function unpublishLegalText(kind: LegalKind): Promise<void> {
  const { error } = await supabase.rpc('unpublish_legal_document', { p_kind: kind });
  if (error) fail('take the text offline', error);
}

/** Kinds this shop has published (for the booking page footer). */
export async function loadPublishedKinds(businessId: string): Promise<LegalKind[]> {
  const { data, error } = await supabase
    .from('legal_documents')
    .select('kind')
    .eq('business_id', businessId)
    .eq('is_published', true);
  if (error) fail('load the published texts', error);
  return ((data ?? []) as { kind: string }[]).map((row) => row.kind).filter(isLegalKind);
}

export interface PublishedLegalText {
  body: string;
  publishedAt: string | null;
}

export async function loadPublishedText(businessId: string, kind: LegalKind): Promise<PublishedLegalText | null> {
  const { data, error } = await supabase
    .from('legal_documents')
    .select('body, published_at')
    .eq('business_id', businessId)
    .eq('kind', kind)
    .eq('is_published', true)
    .maybeSingle();
  if (error) fail('load the text', error);
  return data ? { body: data.body as string, publishedAt: (data.published_at as string | null) ?? null } : null;
}

/** The shop's booking page address (own domain or agency address first: white label). */
export async function loadShopBaseUrl(businessId: string): Promise<string> {
  const [{ data: shop, error: shopError }, { data: hosts, error: hostsError }] = await Promise.all([
    supabase.from('businesses').select('permalink').eq('id', businessId).maybeSingle(),
    supabase.rpc('get_shop_public_hosts', { p_business_id: businessId }),
  ]);
  if (shopError || !shop?.permalink) fail('load the shop address', shopError ?? { message: 'no permalink' });
  if (hostsError) console.error('Rechtstexte: could not load the shop domains, using the default address:', hostsError);
  return bookingLinkFor(shop!.permalink as string, (hosts as ShopPublicHosts | null) ?? null);
}
