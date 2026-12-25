import { isNativeApp } from './platform';

/**
 * "New booking" push in the iOS app: after sign-in the phone asks once for permission and saves
 * its token (register_device_token); logout removes it. Tapping a push opens its path in the app.
 * The server side is process-notifications + _shared/apnsPush.ts (docs/ios-app.md).
 */

const TOKEN_KEY = 'push_token';
const IN_APP_PATH = /^\/[a-z0-9\-/]*$/i;

let hasListeners = false;

async function saveToken(token: string): Promise<void> {
  const [{ supabase }, { App }] = await Promise.all([import('../supabase'), import('@capacitor/app')]);
  const { id } = await App.getInfo();
  const { error } = await supabase.rpc('register_device_token', { p_token: token, p_app_id: id });
  if (error) {
    console.error('Could not save the push token:', error.message);
    return;
  }
  localStorage.setItem(TOKEN_KEY, token);
}

async function addListeners(): Promise<void> {
  if (hasListeners) return;
  hasListeners = true;
  const { PushNotifications } = await import('@capacitor/push-notifications');
  await PushNotifications.addListener('registration', ({ value }) => {
    saveToken(value).catch((error) => console.error('Could not save the push token:', error));
  });
  await PushNotifications.addListener('registrationError', ({ error }) => {
    console.error('Push registration failed:', error);
  });
  await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    const path = (notification.data as { path?: unknown } | undefined)?.path;
    if (typeof path === 'string' && IN_APP_PATH.test(path)) window.location.href = path;
  });
}

/** Asks for permission (once; iOS remembers the answer) and registers this phone. */
async function registerForPush(): Promise<void> {
  const { PushNotifications } = await import('@capacitor/push-notifications');
  await addListeners();
  let { receive } = await PushNotifications.checkPermissions();
  if (receive === 'prompt' || receive === 'prompt-with-rationale') {
    ({ receive } = await PushNotifications.requestPermissions());
  }
  if (receive !== 'granted') return;
  await PushNotifications.register();
}

/** Called once at app start: registers whenever someone is signed in. */
export async function startPush(): Promise<void> {
  if (!isNativeApp()) return;
  await addListeners();
  const { supabase } = await import('../supabase');
  supabase.auth.onAuthStateChange((event, session) => {
    if (!session || (event !== 'SIGNED_IN' && event !== 'INITIAL_SESSION')) return;
    registerForPush().catch((error) => console.error('Push setup failed:', error));
  });
}

/** Before sign-out (needs the session): this phone stops getting that account's pushes. */
export async function stopPush(): Promise<void> {
  if (!isNativeApp()) return;
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  try {
    const { supabase } = await import('../supabase');
    const { error } = await supabase.rpc('unregister_device_token', { p_token: token });
    if (error) throw new Error(error.message);
    localStorage.removeItem(TOKEN_KEY);
  } catch (error) {
    console.error('Could not remove the push token:', error);
  }
}
