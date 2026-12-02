import { isAuthHandoff, runAuthHandoff } from './lib/authHandoff';

// A login email for a shop's own address passes through here first (see authHandoff).
// It runs before the app, so the Supabase client never takes that login for itself.
if (isAuthHandoff()) {
  void runAuthHandoff();
} else {
  void import('./bootstrap');
}
