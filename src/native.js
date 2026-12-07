// The native shell (Capacitor: the iOS app wraps this same page). On the web every function here is a no-op
// or the plain browser behaviour, so the game never has to ask where it runs.
//
// What changes inside the app:
// - Sign-in pages (Google, Apple on the web flow, email links) cannot come back to `location.origin`, which
//   is capacitor://localhost; they come back to the app's own URL scheme, AUTH_RETURN. The app opens them in
//   the system browser sheet (Google refuses to sign in inside a web view), and when the OS hands the app
//   AUTH_RETURN back, the page reloads with that URL's query and hash: exactly what a browser sees after the
//   same trip, so cloud.js reads it the way it always has.
// - iOS may clear a web view's storage when the phone runs out of space. Everything the game keeps in
//   localStorage (the café, the guest's sign-in, small settings) is copied to the app's native preferences,
//   and put back at the next launch if localStorage came back empty.
//
// The plugins (@capacitor/app, @capacitor/browser, @capacitor/preferences, and
// @capacitor-community/apple-sign-in for the native Apple sheet) are reached through the global the native
// bridge injects, so the web build needs no bundler and loads nothing extra.

/** The app's URL scheme (Info.plist CFBundleURLSchemes) and the path sign-in comes back to. Supabase must allow it. */
export const AUTH_RETURN = 'refillit://auth';

const cap = () => (typeof window !== 'undefined' ? window.Capacitor : null);
export const isNative = () => { const c = cap(); return !!(c && c.isNativePlatform && c.isNativePlatform()); };
/** A native plugin by name, or null (on the web, or when the app was built without it). */
export function plugin(name) {
  const c = cap();
  if (!c || !isNative()) return null;
  try { return (c.Plugins && c.Plugins[name]) || (c.registerPlugin ? c.registerPlugin(name) : null); } catch { return null; }
}

/** Where a sign-in page sends the player back to: this page on the web, the app's scheme inside the app. */
export const returnUrl = () => (isNative() ? AUTH_RETURN : location.origin + location.pathname);

/** Open a sign-in page: the same tab on the web, the system browser sheet inside the app. */
export async function openAuthPage(url) {
  const browser = plugin('Browser');
  if (!browser) { location.assign(url); return; }
  await browser.open({ url, presentationStyle: 'popover' });
}

/** Inside the app: when a sign-in page hands AUTH_RETURN back, reload with what it carried. */
export function listenForReturn() {
  const app = plugin('App');
  if (!app) return;
  app.addListener('appUrlOpen', ({ url }) => {
    if (!url || !url.startsWith(AUTH_RETURN)) return;
    const browser = plugin('Browser');
    if (browser) browser.close().catch(() => { /* already closed */ });
    let u;
    try { u = new URL(url); } catch { return; }
    location.replace(location.pathname + u.search + u.hash);
  });
}

// ---------------- the storage copy ----------------
const PREFIX = 'ls:';   // the copy's keys in the native preferences
const kept = (k) => !k.endsWith('.corrupt');   // a damaged save's backup stays out of it
const mirrored = new Map();   // key → value as last copied, so an unchanged café is not written again

/** At launch, before anything reads localStorage: if it came back empty, put the copy back. */
export async function restoreStorage() {
  const prefs = plugin('Preferences');
  if (!prefs) return;
  try {
    const { keys } = await prefs.keys();
    const ours = keys.filter((k) => k.startsWith(PREFIX));
    if (localStorage.length === 0) {
      let n = 0;
      for (const k of ours) {
        const { value } = await prefs.get({ key: k });
        if (value != null) { localStorage.setItem(k.slice(PREFIX.length), value); n++; }
      }
      if (n) console.info(`Restored ${n} saved values from the app's own storage`);
    }
    for (const k of ours) mirrored.set(k.slice(PREFIX.length), localStorage.getItem(k.slice(PREFIX.length)));
  } catch (e) { console.warn('Restoring storage failed', e); }
}

let syncing = null;
/** Copy localStorage to the native preferences: changed values, and drop what was removed (a sign-out, a reset). */
export function syncStorage() {
  const prefs = plugin('Preferences');
  if (!prefs) return Promise.resolve();
  const run = async () => {
    const now = new Map();
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && kept(k)) now.set(k, localStorage.getItem(k));
    }
    for (const [k, v] of now) {
      if (mirrored.get(k) === v) continue;
      await prefs.set({ key: PREFIX + k, value: v });
      mirrored.set(k, v);
    }
    for (const k of [...mirrored.keys()]) {
      if (now.has(k)) continue;
      await prefs.remove({ key: PREFIX + k });
      mirrored.delete(k);
    }
  };
  // one copy at a time; a call while one runs waits for it and then copies again
  syncing = (syncing || Promise.resolve()).then(run).catch((e) => console.warn('Copying storage failed', e));
  return syncing;
}

// ---------------- Sign in with Apple ----------------
/** The native Apple sheet, when the app has the plugin: { token, nonce } for Supabase's signInWithIdToken. */
export async function appleIdToken() {
  const apple = plugin('SignInWithApple');
  if (!apple) return null;
  const nonce = randomHex(16);
  const r = await apple.authorize({ clientId: APPLE_BUNDLE_ID, redirectURI: '', scopes: 'email name', state: randomHex(8), nonce: await sha256Hex(nonce) });
  const token = r && r.response && r.response.identityToken;
  if (!token) throw new Error('Apple sign-in was cancelled');
  return { token, nonce };
}
/** The app's bundle id (Xcode); the native Apple sheet signs for it, and Supabase's Apple provider must list it. */
export const APPLE_BUNDLE_ID = 'app.refillit';

function randomHex(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function sha256Hex(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
