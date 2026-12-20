/**
 * Android (Capacitor) helper.
 * The bundled launcher page opens the web app with `?android=1`; we remember that
 * flag so the login page and sidebar can offer a "change server" action that
 * navigates back to the launcher at http://localhost/index.html?change=1.
 */
export const ANDROID_APP_KEY = 'dentalcare.androidApp';
export const ANDROID_SETUP_URL = 'http://localhost/index.html?change=1';

export function markAndroidAppFromUrl() {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('android') === '1') localStorage.setItem(ANDROID_APP_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function isAndroidApp() {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(ANDROID_APP_KEY) === '1';
  } catch {
    return false;
  }
}

export function openAndroidServerSettings() {
  if (typeof window === 'undefined') return;
  window.location.href = ANDROID_SETUP_URL;
}
