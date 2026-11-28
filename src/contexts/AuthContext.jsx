import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  DEFAULT_PREFERENCES,
  getLocalPreferences,
  loadUserPreferencesFromFirestore,
  logoutUser,
  registerWithEmail,
  saveUserPreferences,
  signInAsGuest,
  signInWithEmail,
  signInWithGoogleAccount,
  subscribeToAuthState,
} from '../services/authService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const localPrefs = getLocalPreferences(nextUser.uid);
        setPreferences(localPrefs);
        const cloudPrefs = await loadUserPreferencesFromFirestore(nextUser.uid);
        if (cloudPrefs) {
          setPreferences(cloudPrefs);
        }
      } else {
        setPreferences(DEFAULT_PREFERENCES);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const updatePreferences = useCallback(
    async (patch) => {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      if (user?.uid) {
        await saveUserPreferences(user.uid, next);
      }
      return next;
    },
    [preferences, user]
  );

  const value = {
    user,
    loading,
    preferences,
    updatePreferences,
    signInWithEmail,
    registerWithEmail,
    signInWithGoogleAccount,
    continueAsGuest: async () => {
      const guest = await signInAsGuest();
      setUser(guest);
      return guest;
    },
    logout: async () => {
      await logoutUser();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
