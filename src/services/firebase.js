import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from 'firebase/app-check';
import { getAI, GoogleAIBackend } from 'firebase/ai';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

export const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY || '';
export const appCheckProviderType =
  import.meta.env.VITE_FIREBASE_APPCHECK_PROVIDER || 'enterprise';
export const defaultCloudModel =
  import.meta.env.VITE_FIREBASE_CLOUD_MODEL || 'gemini-3.8-flash';

let app = null;
let auth = null;
let db = null;
let ai = null;
let appCheck = null;
let appCheckInitError = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);

  // Enable App Check debug token ONLY during local development on localhost.
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  if (
    import.meta.env.DEV &&
    isLocalhost &&
    import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG === 'true' &&
    typeof self !== 'undefined'
  ) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }

  if (appCheckSiteKey) {
    try {
      const provider =
        appCheckProviderType === 'v3'
          ? new ReCaptchaV3Provider(appCheckSiteKey)
          : new ReCaptchaEnterpriseProvider(appCheckSiteKey);

      appCheck = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      appCheckInitError = err instanceof Error ? err.message : String(err);
    }
  }

  ai = getAI(app, { backend: new GoogleAIBackend() });
}

export function getFirebaseStatus() {
  return {
    isConfigured: isFirebaseConfigured,
    hasAppCheckKey: Boolean(appCheckSiteKey),
    appCheckInitialized: Boolean(appCheck),
    appCheckInitError,
    isDebugMode:
      import.meta.env.DEV && import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG === 'true',
    cloudModel: defaultCloudModel,
    projectId: firebaseConfig.projectId || null,
  };
}

export { app, auth, db, ai, appCheck };
