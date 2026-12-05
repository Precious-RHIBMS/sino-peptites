import {
  Firestore,
  Unsubscribe,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreErrors';
import {
  isValidBtcAddress,
  normalizeBtcAddress,
  validateBankTransferInput,
} from '../lib/paymentConfig';
import {
  AdminOverviewStats,
  CookieConsentValue,
  CustomerProfile,
  SupportMessage,
  SupportMessageStatus,
  UserPreferences,
  WebsiteSettings,
} from '../types';

export const ADMIN_OWNER_EMAIL = 'embenohp@gmail.com';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function assertValidId(id: string, label: string): string {
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 128 || !SAFE_ID_REGEX.test(trimmed)) {
    throw new Error(`Invalid ${label} identifier.`);
  }
  return trimmed;
}

function createSafeMessageId(): string {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `msg_${Date.now()}_${suffix}`;
}

function requireDb(): Firestore {
  if (!db) {
    throw new Error(
      'Firestore is not configured yet. Please check your Firebase configuration.'
    );
  }
  return db;
}

async function waitForAuthenticatedUid(): Promise<string | null> {
  if (!auth) return null;
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  try {
    await currentUser.getIdToken();
  } catch {
    return null;
  }
  return auth.currentUser?.uid ?? null;
}

export async function getCustomerProfile(uid: string): Promise<CustomerProfile | null> {
  const safeUid = assertValidId(uid, 'user');
  const signedInUid = await waitForAuthenticatedUid();
  if (!signedInUid) {
    return null;
  }

  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(requireDb(), 'users', safeUid));
    return snap.exists() ? (snap.data() as CustomerProfile) : null;
  } catch (error) {
    if (!auth?.currentUser) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createInitialCustomerProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  preferredCountry: string;
  emailVerified: boolean;
}): Promise<void> {
  const safeUid = assertValidId(params.uid, 'user');
  const path = `users/${safeUid}`;
  const cleanName = sanitizeText(params.displayName, 100) || params.email.split('@')[0] || 'Customer';
  const cleanCountry = sanitizeText(params.preferredCountry, 80);
  const validCountry = cleanCountry.length >= 2 ? cleanCountry : 'United States';

  const payload = {
    uid: safeUid,
    displayName: cleanName,
    email: sanitizeText(params.email, 254),
    phone: '',
    preferredCountry: validCountry,
    emailVerified: Boolean(params.emailVerified),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(requireDb(), 'users', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerProfile(
  uid: string,
  updates: {
    displayName?: string;
    phone?: string;
    preferredCountry?: string;
    emailVerified?: boolean;
  }
): Promise<void> {
  const safeUid = assertValidId(uid, 'user');
  const path = `users/${safeUid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.displayName !== undefined) {
    const cleanName = sanitizeText(updates.displayName, 100);
    if (cleanName.length >= 1) payload.displayName = cleanName;
  }
  if (updates.phone !== undefined) {
    payload.phone = sanitizeText(updates.phone, 30);
  }
  if (updates.preferredCountry !== undefined) {
    const cleanCountry = sanitizeText(updates.preferredCountry, 80);
    if (cleanCountry.length >= 2) payload.preferredCountry = cleanCountry;
  }
  if (updates.emailVerified !== undefined) {
    payload.emailVerified = Boolean(updates.emailVerified);
  }

  try {
    await updateDoc(doc(requireDb(), 'users', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getUserPreferences(uid: string): Promise<UserPreferences | null> {
  const safeUid = assertValidId(uid, 'user');
  const signedInUid = await waitForAuthenticatedUid();
  if (!signedInUid) {
    return null;
  }

  const path = `userPreferences/${safeUid}`;
  try {
    const snap = await getDoc(doc(requireDb(), 'userPreferences', safeUid));
    return snap.exists() ? (snap.data() as UserPreferences) : null;
  } catch (error) {
    if (!auth?.currentUser) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: {
    preferredCountry: string;
    emailNotifications: boolean;
    whatsappUpdates: boolean;
    cookieConsent: CookieConsentValue;
  }
): Promise<void> {
  const safeUid = assertValidId(uid, 'user');
  const path = `userPreferences/${safeUid}`;
  const cleanCountry = sanitizeText(prefs.preferredCountry, 80);
  const validCountry = cleanCountry.length >= 2 ? cleanCountry : 'United States';
  const validConsent: CookieConsentValue =
    prefs.cookieConsent === 'accepted' || prefs.cookieConsent === 'dismissed'
      ? prefs.cookieConsent
      : 'unset';

  const payload = {
    userId: safeUid,
    preferredCountry: validCountry,
    emailNotifications: Boolean(prefs.emailNotifications),
    whatsappUpdates: Boolean(prefs.whatsappUpdates),
    cookieConsent: validConsent,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(requireDb(), 'userPreferences', safeUid), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getPublicWebsiteSettings(): Promise<WebsiteSettings | null> {
  const path = 'settings/public';
  try {
    const snap = await getDoc(doc(requireDb(), 'settings', 'public'));
    return snap.exists() ? (snap.data() as WebsiteSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function savePublicWebsiteSettings(params: {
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
  updatedBy: string;
}): Promise<void> {
  const safeAdminUid = assertValidId(params.updatedBy, 'administrator');
  const brandName = sanitizeText(params.brandName, 80);
  const tagline = sanitizeText(params.tagline, 200);
  const supportEmail = sanitizeText(params.supportEmail, 254);
  const supportPhone = sanitizeText(params.supportPhone, 40);
  const btcReceiverAddress = normalizeBtcAddress(sanitizeText(params.btcReceiverAddress, 90));

  if (brandName.length < 1) {
    throw new Error('Brand name is required (1–80 characters).');
  }
  if (tagline.length < 1) {
    throw new Error('Tagline is required (1–200 characters).');
  }
  if (supportEmail.length < 3 || !SIMPLE_EMAIL_REGEX.test(supportEmail)) {
    throw new Error('Please enter a valid support email address.');
  }
  if (supportPhone.length < 3) {
    throw new Error('Support phone number must be at least 3 characters.');
  }
  if (!isValidBtcAddress(btcReceiverAddress)) {
    throw new Error('Please enter a valid Bitcoin (BTC) receiver address (Bech32 bc1... or legacy 1.../3...).');
  }

  const bankValidation = validateBankTransferInput({
    bankName: params.bankName,
    bankAccountName: params.bankAccountName,
    bankAccountNumber: params.bankAccountNumber,
    bankRoutingCode: params.bankRoutingCode,
    bankTransferInstructions: params.bankTransferInstructions,
  });

  if (bankValidation.error) {
    throw new Error(bankValidation.error);
  }

  const path = 'settings/public';
  const payload: Record<string, unknown> = {
    brandName,
    tagline,
    supportEmail,
    supportPhone,
    announcementEnabled: Boolean(params.announcementEnabled),
    btcReceiverAddress,
    updatedAt: serverTimestamp(),
    updatedBy: safeAdminUid,
  };

  if (bankValidation.configured) {
    payload.bankName = bankValidation.normalized.bankName;
    payload.bankAccountName = bankValidation.normalized.bankAccountName;
    payload.bankAccountNumber = bankValidation.normalized.bankAccountNumber;
    if (bankValidation.normalized.bankRoutingCode) {
      payload.bankRoutingCode = bankValidation.normalized.bankRoutingCode;
    }
    if (bankValidation.normalized.bankTransferInstructions) {
      payload.bankTransferInstructions = bankValidation.normalized.bankTransferInstructions;
    }
  }

  try {
    await setDoc(doc(requireDb(), 'settings', 'public'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const firestore = requireDb();

  let totalCustomers = 0;
  try {
    const usersCountSnap = await getCountFromServer(collection(firestore, 'users'));
    totalCustomers = usersCountSnap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  try {
    const supportSnap = await getDocs(collection(firestore, 'supportMessages'));
    let openSupportMessages = 0;
    let inProgressSupportMessages = 0;
    let resolvedSupportMessages = 0;

    supportSnap.docs.forEach((entry) => {
      const status = (entry.data() as { status?: string }).status;
      if (status === 'open') openSupportMessages += 1;
      else if (status === 'in_progress') inProgressSupportMessages += 1;
      else if (status === 'resolved') resolvedSupportMessages += 1;
    });

    return {
      totalCustomers,
      totalSupportMessages: supportSnap.size,
      openSupportMessages,
      inProgressSupportMessages,
      resolvedSupportMessages,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportMessages');
  }
}

export async function submitSupportMessage(params: {
  userId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<string> {
  const safeUid = assertValidId(params.userId, 'user');
  const messageId = createSafeMessageId();
  const path = `supportMessages/${messageId}`;

  const cleanSubject = sanitizeText(params.subject, 160);
  const cleanMessage = sanitizeText(params.message, 2000);
  if (cleanSubject.length < 2) {
    throw new Error('Please enter a subject of at least 2 characters.');
  }
  if (cleanMessage.length < 5) {
    throw new Error('Please enter a message of at least 5 characters.');
  }

  const payload = {
    userId: safeUid,
    senderName: sanitizeText(params.senderName, 100) || 'Customer',
    senderEmail: sanitizeText(params.senderEmail, 254),
    subject: cleanSubject,
    message: cleanMessage,
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(requireDb(), 'supportMessages', messageId), payload);
    return messageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserSupportMessages(uid: string): Promise<SupportMessage[]> {
  const safeUid = assertValidId(uid, 'user');
  const path = 'supportMessages';
  try {
    const q = query(
      collection(requireDb(), 'supportMessages'),
      where('userId', '==', safeUid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SupportMessage, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToUserSupportMessages(
  uid: string,
  onData: (messages: SupportMessage[]) => void
): Unsubscribe {
  const safeUid = assertValidId(uid, 'user');
  const path = 'supportMessages';
  const q = query(
    collection(requireDb(), 'supportMessages'),
    where('userId', '==', safeUid),
    limit(25)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SupportMessage, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (!auth?.currentUser || auth.currentUser.uid !== safeUid) {
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function listAllCustomers(): Promise<CustomerProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(requireDb(), 'users'));
    return snap.docs.map((d) => d.data() as CustomerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateCustomerProfile(
  uid: string,
  updates: {
    displayName: string;
    phone: string;
    preferredCountry: string;
  }
): Promise<void> {
  const safeUid = assertValidId(uid, 'user');
  const displayName = sanitizeText(updates.displayName, 100);
  const phone = sanitizeText(updates.phone, 30);
  const preferredCountry = sanitizeText(updates.preferredCountry, 80);

  if (displayName.length < 1) {
    throw new Error('Display name is required (1–100 characters).');
  }
  if (preferredCountry.length < 2) {
    throw new Error('Preferred country must be at least 2 characters.');
  }

  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(requireDb(), 'users', safeUid), {
      displayName,
      phone,
      preferredCountry,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAllSupportMessages(): Promise<SupportMessage[]> {
  const path = 'supportMessages';
  try {
    const snap = await getDocs(collection(requireDb(), 'supportMessages'));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SupportMessage, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToAllSupportMessages(
  onData: (messages: SupportMessage[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const path = 'supportMessages';
  const colRef = collection(requireDb(), 'supportMessages');

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SupportMessage, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (formattedError) {
        if (onError) {
          onError(formattedError);
        } else {
          throw formattedError;
        }
      }
    }
  );
}

export function getAllowedNextSupportStatus(
  currentStatus: SupportMessageStatus
): SupportMessageStatus | null {
  if (currentStatus === 'open') return 'in_progress';
  if (currentStatus === 'in_progress') return 'resolved';
  return null;
}

export async function adminUpdateSupportMessageStatus(params: {
  messageId: string;
  currentStatus: SupportMessageStatus;
  nextStatus: SupportMessageStatus;
}): Promise<void> {
  const safeId = assertValidId(params.messageId, 'support message');
  const permittedNext = getAllowedNextSupportStatus(params.currentStatus);

  if (!permittedNext || params.nextStatus !== permittedNext) {
    throw new Error(
      'Invalid support status transition. Only Open → In Progress and In Progress → Resolved are permitted.'
    );
  }

  const path = `supportMessages/${safeId}`;
  try {
    await updateDoc(doc(requireDb(), 'supportMessages', safeId), {
      status: params.nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

