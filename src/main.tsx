import { isAuthHandoff, runAuthHandoff } from './lib/authHandoff';
import { rememberAuthLinkType } from './lib/authLinkType';

// A login email for a shop's own address passes through here first (see authHandoff).
// It runs before the app, so the Supabase client never takes that login for itself.
if (isAuthHandoff()) {
  void runAuthHandoff();
} else {
  // Before the Supabase client loads and clears the login from the address.
  rememberAuthLinkType();
  void import('./bootstrap');
}
