import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import {
  loginCustomer,
  loginWithGoogle,
  logoutCustomer,
  mapAuthError,
  refreshCurrentUser,
  registerCustomer,
  requestPasswordReset,
  resendVerificationEmail,
  waitForPendingProfileSetup,
} from '../services/authService';
import {
  ADMIN_OWNER_EMAIL,
  getCustomerProfile,
  getPublicWebsiteSettings,
  getUserPreferences,
  savePublicWebsiteSettings,
  saveUserPreferences,
  submitSupportMessage,
  subscribeToUserSupportMessages,
  updateCustomerProfile,
} from '../services/firestoreService';
import {
  CookieConsentValue,
  CustomerProfile,
  SupportMessage,
  UserPreferences,
  WebsiteSettings,
} from '../types';

function formatContextError(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        return parsed.error;
      }
    } catch {
      // Not a JSON-serialized FirestoreErrorInfo payload
    }
  }
  return mapAuthError(err);
}

interface AuthContextValue {
  user: User | null;
  profile: CustomerProfile | null;
  preferences: UserPreferences | null;
  websiteSettings: WebsiteSettings | null;
  supportMessages: SupportMessage[];
  authReady: boolean;
  isAdmin: boolean;
  isBusy: boolean;
  error: string | null;
  clearError: () => void;
  register: (params: {
    email: string;
    password: string;
    displayName: string;
    preferredCountry: string;
  }) => Promise<boolean>;
  login: (params: { email: string; password: string }) => Promise<boolean>;
  loginGoogle: (params?: { preferredCountry?: string }) => Promise<boolean>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerification: () => Promise<boolean>;
  refreshVerification: () => Promise<boolean>;
  saveProfile: (updates: {
    displayName?: string;
    phone?: string;
    preferredCountry?: string;
  }) => Promise<boolean>;
  savePreferences: (prefs: {
    preferredCountry: string;
    emailNotifications: boolean;
    whatsappUpdates: boolean;
    cookieConsent: CookieConsentValue;
  }) => Promise<boolean>;
  sendSupportMessage: (params: { subject: string; message: string }) => Promise<boolean>;
  refreshWebsiteSettings: () => Promise<WebsiteSettings | null>;
  updateWebsiteSettings: (params: {
    brandName: string;
    tagline: string;
    supportEmail: string;
    supportPhone: string;
    announcementEnabled: boolean;
    btcReceiverAddress: string;
    bankName?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    bankRoutingCode?: string;
    bankTransferInstructions?: string;
  }) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [websiteSettings, setWebsiteSettings] = useState<WebsiteSettings | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authRevision, setAuthRevision] = useState<number>(0);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const currentAuthUidRef = useRef<string | null>(null);
  const syncedEmailUidsRef = useRef<Set<string>>(new Set());
  const emailSyncInFlightRef = useRef<Map<string, Promise<void>>>(new Map());

  const clearError = useCallback(() => setError(null), []);

  const refreshWebsiteSettings = useCallback(async (): Promise<WebsiteSettings | null> => {
    if (!isFirebaseConfigured) return null;
    try {
      const settings = await getPublicWebsiteSettings();
      if (settings) {
        setWebsiteSettings(settings);
      }
      return settings;
    } catch {
      return null;
    }
  }, []);

  // Load optional public website settings once on mount
  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    let active = true;
    getPublicWebsiteSettings()
      .then((settings) => {
        if (active && settings) {
          setWebsiteSettings(settings);
        }
      })
      .catch(() => {
        // Storefront falls back gracefully to local STORE_CONFIG if /settings/public isn't seeded
      });
    return () => {
      active = false;
    };
  }, []);

  // Persistent Firebase Authentication state listener
  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      setAuthReady(true);
      return undefined;
    }

    let isMounted = true;
    let unsubscribeMessages: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubscribeMessages) {
        unsubscribeMessages();
        unsubscribeMessages = null;
      }

      currentAuthUidRef.current = firebaseUser?.uid ?? null;
      setUser(firebaseUser);

      if (!firebaseUser) {
        syncedEmailUidsRef.current.clear();
        setProfile(null);
        setPreferences(null);
        setSupportMessages([]);
        setAuthReady(true);
        return;
      }

      const activeUid = firebaseUser.uid;

      try {
        await waitForPendingProfileSetup(activeUid).catch(() => undefined);

        if (!isMounted || currentAuthUidRef.current !== activeUid || auth?.currentUser?.uid !== activeUid) {
          return;
        }

        await firebaseUser.getIdToken();
        if (!isMounted || currentAuthUidRef.current !== activeUid || auth?.currentUser?.uid !== activeUid) {
          return;
        }

        const [loadedProfile, loadedPrefs] = await Promise.all([
          getCustomerProfile(activeUid).catch(() => null),
          getUserPreferences(activeUid).catch(() => null),
        ]);

        let resolvedProfile = loadedProfile;

        if (
          firebaseUser.emailVerified &&
          resolvedProfile &&
          resolvedProfile.emailVerified === false &&
          !syncedEmailUidsRef.current.has(activeUid)
        ) {
          const existingInFlight = emailSyncInFlightRef.current.get(activeUid);
          try {
            if (existingInFlight) {
              await existingInFlight;
            } else {
              const syncTask = (async () => {
                await firebaseUser.getIdToken(true);
                await updateCustomerProfile(activeUid, {
                  emailVerified: true,
                });
              })();
              emailSyncInFlightRef.current.set(activeUid, syncTask);
              try {
                await syncTask;
              } finally {
                emailSyncInFlightRef.current.delete(activeUid);
              }
            }
            syncedEmailUidsRef.current.add(activeUid);
            const refreshedProfile = await getCustomerProfile(activeUid).catch(() => null);
            resolvedProfile = refreshedProfile ?? {
              ...resolvedProfile,
              emailVerified: true,
            };
          } catch (syncError) {
            console.warn(
              'Unable to synchronize email verification status to Firestore profile:',
              syncError
            );
          }
        } else if (resolvedProfile?.emailVerified) {
          syncedEmailUidsRef.current.add(activeUid);
        }

        if (!isMounted || currentAuthUidRef.current !== activeUid || auth?.currentUser?.uid !== activeUid) {
          return;
        }

        setProfile(resolvedProfile);
        setPreferences(loadedPrefs);

        unsubscribeMessages = subscribeToUserSupportMessages(activeUid, (msgs) => {
          setSupportMessages(msgs);
        });
      } catch (err) {
        console.warn('Could not load user Firestore records:', err);
      } finally {
        if (isMounted && currentAuthUidRef.current === activeUid) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubscribeMessages) {
        unsubscribeMessages();
      }
    };
  }, []);

  const register = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      preferredCountry: string;
    }) => {
      setIsBusy(true);
      setError(null);
      try {
        const created = await registerCustomer(params);
        const loaded = await getCustomerProfile(created.uid).catch(() => null);
        setProfile(loaded);
        return true;
      } catch (err) {
        setError(formatContextError(err));
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    []
  );

  const login = useCallback(async (params: { email: string; password: string }) => {
    setIsBusy(true);
    setError(null);
    try {
      const signedIn = await loginCustomer(params);
      const [loadedProfile, loadedPrefs] = await Promise.all([
        getCustomerProfile(signedIn.uid).catch(() => null),
        getUserPreferences(signedIn.uid).catch(() => null),
      ]);
      setProfile(loadedProfile);
      setPreferences(loadedPrefs);
      return true;
    } catch (err) {
      setError(formatContextError(err));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const loginGoogle = useCallback(async (params?: { preferredCountry?: string }) => {
    setIsBusy(true);
    setError(null);
    try {
      const signedIn = await loginWithGoogle(params);
      const [loadedProfile, loadedPrefs] = await Promise.all([
        getCustomerProfile(signedIn.uid).catch(() => null),
        getUserPreferences(signedIn.uid).catch(() => null),
      ]);
      if (loadedProfile?.emailVerified) {
        syncedEmailUidsRef.current.add(signedIn.uid);
      }
      setProfile(loadedProfile);
      setPreferences(loadedPrefs);
      return true;
    } catch (err) {
      setError(formatContextError(err));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsBusy(true);
    setError(null);
    try {
      await logoutCustomer();
    } catch (err) {
      setError(formatContextError(err));
    } finally {
      setIsBusy(false);
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    setIsBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      return true;
    } catch (err) {
      setError(formatContextError(err));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const resendVerification = useCallback(async () => {
    setIsBusy(true);
    setError(null);
    try {
      await resendVerificationEmail();
      return true;
    } catch (err) {
      setError(formatContextError(err));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const refreshVerification = useCallback(async () => {
    setIsBusy(true);
    setError(null);
    try {
      const updated = await refreshCurrentUser();
      setUser(updated);
      setAuthRevision((prev) => prev + 1);
      if (updated) {
        const loadedProfile = await getCustomerProfile(updated.uid).catch(() => null);
        if (loadedProfile?.emailVerified) {
          syncedEmailUidsRef.current.add(updated.uid);
        }
        setProfile(loadedProfile);
      }
      return Boolean(updated?.emailVerified);
    } catch (err) {
      setError(formatContextError(err));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const saveProfile = useCallback(
    async (updates: { displayName?: string; phone?: string; preferredCountry?: string }) => {
      if (!user) return false;
      if (!user.emailVerified) {
        setError('Please verify your email address before updating your account profile.');
        return false;
      }
      setIsBusy(true);
      setError(null);
      try {
        const needsVerificationSync = !profile?.emailVerified;
        if (needsVerificationSync) {
          await user.getIdToken(true);
        }
        await updateCustomerProfile(user.uid, {
          ...updates,
          ...(needsVerificationSync ? { emailVerified: true } : {}),
        });
        syncedEmailUidsRef.current.add(user.uid);
        const refreshed = await getCustomerProfile(user.uid).catch(() => null);
        setProfile(refreshed);
        return true;
      } catch (err) {
        setError(formatContextError(err));
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [user, profile]
  );

  const savePreferences = useCallback(
    async (prefs: {
      preferredCountry: string;
      emailNotifications: boolean;
      whatsappUpdates: boolean;
      cookieConsent: CookieConsentValue;
    }) => {
      if (!user) return false;
      if (!user.emailVerified) {
        setError('Please verify your email address before saving synced account preferences.');
        return false;
      }
      setIsBusy(true);
      setError(null);
      try {
        await saveUserPreferences(user.uid, prefs);
        const refreshed = await getUserPreferences(user.uid).catch(() => null);
        setPreferences(refreshed);
        return true;
      } catch (err) {
        setError(formatContextError(err));
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [user]
  );

  const sendSupportMessage = useCallback(
    async (params: { subject: string; message: string }) => {
      if (!user) return false;
      if (!user.emailVerified) {
        setError('Please verify your email address before submitting a support ticket.');
        return false;
      }
      setIsBusy(true);
      setError(null);
      try {
        await submitSupportMessage({
          userId: user.uid,
          senderName: profile?.displayName || user.displayName || 'Customer',
          senderEmail: user.email || profile?.email || '',
          subject: params.subject,
          message: params.message,
        });
        return true;
      } catch (err) {
        setError(formatContextError(err));
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [user, profile]
  );

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email === ADMIN_OWNER_EMAIL
  );

  const updateWebsiteSettings = useCallback(
    async (params: {
      brandName: string;
      tagline: string;
      supportEmail: string;
      supportPhone: string;
      announcementEnabled: boolean;
      btcReceiverAddress: string;
      bankName?: string;
      bankAccountName?: string;
      bankAccountNumber?: string;
      bankRoutingCode?: string;
      bankTransferInstructions?: string;
    }) => {
      if (!user || !user.emailVerified || user.email !== ADMIN_OWNER_EMAIL) {
        setError('Administrator authorization is required to update website settings.');
        return false;
      }
      setIsBusy(true);
      setError(null);
      try {
        await user.getIdToken(true);
        await savePublicWebsiteSettings({
          ...params,
          updatedBy: user.uid,
        });
        await refreshWebsiteSettings();
        return true;
      } catch (err) {
        setError(formatContextError(err));
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [user, refreshWebsiteSettings]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      preferences,
      websiteSettings,
      supportMessages,
      authReady,
      isAdmin,
      isBusy,
      error,
      clearError,
      register,
      login,
      loginGoogle,
      logout,
      sendPasswordReset,
      resendVerification,
      refreshVerification,
      saveProfile,
      savePreferences,
      sendSupportMessage,
      refreshWebsiteSettings,
      updateWebsiteSettings,
    }),
    [
      user,
      profile,
      preferences,
      websiteSettings,
      supportMessages,
      authReady,
      authRevision,
      isAdmin,
      isBusy,
      error,
      clearError,
      register,
      login,
      loginGoogle,
      logout,
      sendPasswordReset,
      resendVerification,
      refreshVerification,
      saveProfile,
      savePreferences,
      sendSupportMessage,
      refreshWebsiteSettings,
      updateWebsiteSettings,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
