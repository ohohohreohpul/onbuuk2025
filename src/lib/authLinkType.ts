/**
 * Which kind of login email brought someone here: magiclink, recovery, invite, signup.
 *
 * The Supabase client reads the login from the address and then clears it, often
 * before a lazily loaded page (ResetPassword) gets to look. So the type is noted
 * at start-up, before the client loads, and read once by the page that needs it.
 */
const STORAGE_KEY = 'zenno_auth_link_type';

export function parseAuthLinkType(hash: string): string | null {
  const type = new URLSearchParams(hash.replace(/^#/, '')).get('type');
  return type && type.trim() ? type.trim() : null;
}

export function rememberAuthLinkType(): void {
  const type = parseAuthLinkType(window.location.hash);
  if (type) sessionStorage.setItem(STORAGE_KEY, type);
}

/** The noted type (or the one still in the address); forgotten after reading. */
export function takeAuthLinkType(): string | null {
  const stored = sessionStorage.getItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
  return stored ?? parseAuthLinkType(window.location.hash);
}
