import { FirebaseError } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  createInitialCustomerProfile,
  getCustomerProfile,
  updateCustomerProfile,
} from './firestoreService';

const pendingProfileSetupByUid = new Map<string, Promise<void>>();

function requireAuth(): Auth {
  if (!auth) {
    throw new Error(
      'Firebase is not configured yet. Please add your VITE_FIREBASE_* environment variables in AI Studio Secrets.'
    );
  }
  return auth;
}

/**
 * Awaits any in-flight initial Firestore profile setup for the given UID so
 * concurrent auth listeners do not overwrite a newly created profile with null.
 */
export async function waitForPendingProfileSetup(uid: string): Promise<void> {
  const pending = pendingProfileSetupByUid.get(uid);
  if (pending) {
    await pending;
  }
}

async function ensureCustomerProfileForUser(
  user: User,
  fallbackDisplayName: string,
  preferredCountry = 'United States'
): Promise<void> {
  const inFlight = pendingProfileSetupByUid.get(user.uid);
  if (inFlight) {
    await inFlight;
    return;
  }

  const task = (async () => {
    const existing = await getCustomerProfile(user.uid);
    if (!existing) {
      const cleanEmail = user.email?.trim() || '';
      if (!cleanEmail) {
        throw new Error(
          'Your Google account did not return an email address required for profile creation.'
        );
      }
      await createInitialCustomerProfile({
        uid: user.uid,
        email: cleanEmail,
        displayName:
          user.displayName?.trim() ||
          fallbackDisplayName.trim() ||
          cleanEmail.split('@')[0] ||
          'Customer',
        preferredCountry,
        emailVerified: Boolean(user.emailVerified),
      });
    } else if (user.emailVerified && !existing.emailVerified) {
      await user.getIdToken(true);
      await updateCustomerProfile(user.uid, {
        emailVerified: true,
      });
    }
  })();

  pendingProfileSetupByUid.set(user.uid, task);
  try {
    await task;
  } finally {
    pendingProfileSetupByUid.delete(user.uid);
  }
}

/**
 * Translates Firebase Auth error codes into clear, customer-friendly messages.
 */
export function mapAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/email-already-in-use':
        return 'An account with this email address already exists. Please sign in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters long.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Please verify your credentials or reset your password.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Please contact support for assistance.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a few minutes and try again.';
      case 'auth/user-token-expired':
        return 'Your session expired. Please sign in again to continue.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Google sign-in was cancelled before completion. You can try again anytime.';
      case 'auth/popup-blocked':
        return 'The sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email using another sign-in method. Please sign in with your email and password.';
      case 'auth/unauthorized-domain':
        return 'This domain is not yet authorized for authentication in the Firebase Console.';
      case 'auth/operation-not-allowed':
        return 'This sign-in provider is not yet enabled in the Firebase Console.';
      case 'auth/network-request-failed':
        return 'Network connection failed. Please check your internet connection and retry.';
      default:
        return 'Authentication request could not be completed. Please try again.';
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'An unexpected authentication error occurred.';
}

export async function registerCustomer(params: {
  email: string;
  password: string;
  displayName: string;
  preferredCountry: string;
}): Promise<User> {
  const cleanEmail = params.email.trim();
  const cleanName = params.displayName.trim();

  const firebaseAuth = requireAuth();
  const credential = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, params.password);

  const setupTask = (async () => {
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName });
    }

    await sendEmailVerification(credential.user);

    await createInitialCustomerProfile({
      uid: credential.user.uid,
      email: credential.user.email || cleanEmail,
      displayName: cleanName || cleanEmail.split('@')[0] || 'Customer',
      preferredCountry: params.preferredCountry,
      emailVerified: credential.user.emailVerified,
    });
  })();

  pendingProfileSetupByUid.set(credential.user.uid, setupTask);
  try {
    await setupTask;
  } finally {
    pendingProfileSetupByUid.delete(credential.user.uid);
  }

  return credential.user;
}

export async function loginCustomer(params: {
  email: string;
  password: string;
}): Promise<User> {
  const firebaseAuth = requireAuth();
  const credential = await signInWithEmailAndPassword(
    firebaseAuth,
    params.email.trim(),
    params.password
  );

  await ensureCustomerProfileForUser(
    credential.user,
    params.email.trim().split('@')[0] || 'Customer',
    'United States'
  );

  return credential.user;
}

export async function loginWithGoogle(params?: {
  preferredCountry?: string;
}): Promise<User> {
  const firebaseAuth = requireAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const credential = await signInWithPopup(firebaseAuth, provider);

  await ensureCustomerProfileForUser(
    credential.user,
    credential.user.email?.split('@')[0] || 'Customer',
    params?.preferredCountry || 'United States'
  );

  return credential.user;
}

export async function logoutCustomer(): Promise<void> {
  await signOut(requireAuth());
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(requireAuth(), email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  const firebaseAuth = requireAuth();
  if (!firebaseAuth.currentUser) {
    throw new Error('You must be signed in to request a verification email.');
  }
  await sendEmailVerification(firebaseAuth.currentUser);
}

export async function refreshCurrentUser(): Promise<User | null> {
  const firebaseAuth = requireAuth();
  if (!firebaseAuth.currentUser) return null;

  await reload(firebaseAuth.currentUser);
  const refreshed = firebaseAuth.currentUser;
  if (!refreshed) return null;

  // Force ID token refresh so request.auth.token.email_verified matches the reloaded state
  await refreshed.getIdToken(true);

  if (refreshed.emailVerified) {
    try {
      const existing = await getCustomerProfile(refreshed.uid);
      if (existing && !existing.emailVerified) {
        await updateCustomerProfile(refreshed.uid, {
          emailVerified: true,
        });
      }
    } catch (syncError) {
      console.warn('Unable to sync email verification status to Firestore profile:', syncError);
    }
  }

  return refreshed;
}
