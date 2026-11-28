import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase.js';

const LOCAL_GUEST_KEY = 'studymate_local_guest';
const LOCAL_PREFS_PREFIX = 'studymate_prefs_';

export const DEFAULT_PREFERENCES = {
  defaultMode: 'auto',
  responseLanguage: 'auto',
  detailLevel: 'medium',
};

export function getLocalPreferences(uid = 'guest') {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFS_PREFIX}${uid}`);
    return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : { ...DEFAULT_PREFERENCES };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function saveLocalPreferences(uid = 'guest', prefs) {
  try {
    const merged = { ...DEFAULT_PREFERENCES, ...prefs };
    localStorage.setItem(`${LOCAL_PREFS_PREFIX}${uid}`, JSON.stringify(merged));
    return merged;
  } catch {
    return { ...DEFAULT_PREFERENCES, ...prefs };
  }
}

export async function syncUserProfileToFirestore(user, extra = {}) {
  if (!db || !user || !user.uid || user.isLocalOnly) return;
  try {
    const userRef = doc(db, 'users', user.uid);
    await setDoc(
      userRef,
      {
        uid: user.uid,
        displayName: user.displayName || (user.isAnonymous ? 'Guest Student' : 'Student'),
        email: user.email || null,
        isGuest: Boolean(user.isAnonymous),
        updatedAt: serverTimestamp(),
        ...extra,
      },
      { merge: true }
    );
  } catch {
    // Non-blocking: offline or Firestore rules/network should never block local studying.
  }
}

export async function loadUserPreferencesFromFirestore(uid) {
  if (!db || !uid || uid === 'local-guest') return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists() && snap.data()?.preferences) {
      return { ...DEFAULT_PREFERENCES, ...snap.data().preferences };
    }
  } catch {
    // Ignore offline read failure and keep local preferences.
  }
  return null;
}

export async function saveUserPreferences(uid, preferences) {
  const saved = saveLocalPreferences(uid, preferences);
  if (db && uid && uid !== 'local-guest') {
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          preferences: saved,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Local preferences remain saved even when offline.
    }
  }
  return saved;
}

export async function signInWithEmail(email, password) {
  if (!auth) throw new Error('Firebase Authentication is not configured.');
  const cred = await signInWithEmailAndPassword(auth, email, password);
  localStorage.removeItem(LOCAL_GUEST_KEY);
  await syncUserProfileToFirestore(cred.user);
  return cred.user;
}

export async function registerWithEmail({ fullName, email, password }) {
  if (!auth) throw new Error('Firebase Authentication is not configured.');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (fullName?.trim()) {
    await updateProfile(cred.user, { displayName: fullName.trim() });
  }
  localStorage.removeItem(LOCAL_GUEST_KEY);
  await syncUserProfileToFirestore(
    { ...cred.user, displayName: fullName?.trim() || 'Student' },
    { createdAt: serverTimestamp(), preferences: DEFAULT_PREFERENCES }
  );
  return cred.user;
}

export async function signInWithGoogleAccount() {
  if (!auth) throw new Error('Firebase Authentication is not configured.');
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  localStorage.removeItem(LOCAL_GUEST_KEY);
  await syncUserProfileToFirestore(cred.user);
  return cred.user;
}

export async function signInAsGuest() {
  if (auth && isFirebaseConfigured && navigator.onLine) {
    try {
      const cred = await signInAnonymously(auth);
      localStorage.removeItem(LOCAL_GUEST_KEY);
      await syncUserProfileToFirestore(cred.user);
      return {
        uid: cred.user.uid,
        displayName: 'Guest Student',
        email: null,
        isGuest: true,
        isLocalOnly: false,
      };
    } catch {
      // Fall back to device-local guest session if anonymous auth is disabled or blocked.
    }
  }

  const localGuest = {
    uid: 'local-guest',
    displayName: 'Guest Student (Local)',
    email: null,
    isGuest: true,
    isLocalOnly: true,
  };
  localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(localGuest));
  return localGuest;
}

export function getSavedLocalGuest() {
  try {
    const raw = localStorage.getItem(LOCAL_GUEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function logoutUser() {
  localStorage.removeItem(LOCAL_GUEST_KEY);
  if (auth?.currentUser) {
    await signOut(auth);
  }
}

export function subscribeToAuthState(callback) {
  if (!auth) {
    callback(getSavedLocalGuest());
    return () => {};
  }

  return onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      callback({
        uid: firebaseUser.uid,
        displayName:
          firebaseUser.displayName ||
          (firebaseUser.isAnonymous ? 'Guest Student' : firebaseUser.email?.split('@')[0] || 'Student'),
        email: firebaseUser.email || null,
        photoURL: firebaseUser.photoURL || null,
        isGuest: firebaseUser.isAnonymous,
        isLocalOnly: false,
      });
    } else {
      callback(getSavedLocalGuest());
    }
  });
}
