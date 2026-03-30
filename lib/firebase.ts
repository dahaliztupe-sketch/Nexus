import { initializeApp, getApps } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentSingleTabManager } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Initialize App Check (only in browser)
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentSingleTabManager(),
    cacheSizeBytes: 50 * 1024 * 1024,
  }),
}, firebaseConfig.firestoreDatabaseId);

export const auth = getAuth(app);

/**
 * Returns the Auth instance with the specified tenant ID.
 * If tenantId is null, it returns the default Auth instance.
 */
export const getAuthWithTenant = (tenantId: string | null): Auth => {
  const currentAuth = getAuth(app);
  currentAuth.tenantId = tenantId;
  return currentAuth;
};
