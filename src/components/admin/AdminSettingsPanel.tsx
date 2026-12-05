import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_BTC_RECEIVER_ADDRESS,
  isValidBtcAddress,
  normalizeBtcAddress,
  resolveBtcReceiverAddress,
  sanitizeBankField,
  validateBankTransferInput,
} from '../../lib/paymentConfig';
import { STORE_CONFIG } from '../../products.js';
import { BitcoinIcon } from '../BitcoinIcon';

function formatTimestamp(value: unknown): string | null {
  if (!value) return null;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toLocaleString();
  }
  if (value instanceof Date) {
    return value.toLocaleString();
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
  }
  return null;
}

/**
 * Stage A Website Settings editor allowing the verified administrator to update
 * /settings/public in Firestore using serverTimestamp() and updatedBy audit fields.
 */
export function AdminSettingsPanel() {
  const {
    user,
    websiteSettings,
    updateWebsiteSettings,
    isBusy,
    error,
    clearError,
  } = useAuth();

  const baseline = {
    brandName: websiteSettings?.brandName ?? STORE_CONFIG.brandName,
    tagline: websiteSettings?.tagline ?? STORE_CONFIG.tagline,
    supportEmail: websiteSettings?.supportEmail ?? STORE_CONFIG.contact.email,
    supportPhone: websiteSettings?.supportPhone ?? STORE_CONFIG.contact.phone,
    announcementEnabled: websiteSettings?.announcementEnabled ?? true,
    btcReceiverAddress: resolveBtcReceiverAddress(websiteSettings?.btcReceiverAddress),
    bankName: sanitizeBankField(websiteSettings?.bankName, 120),
    bankAccountName: sanitizeBankField(websiteSettings?.bankAccountName, 120),
    bankAccountNumber: sanitizeBankField(websiteSettings?.bankAccountNumber, 64),
    bankRoutingCode: sanitizeBankField(websiteSettings?.bankRoutingCode, 64),
    bankTransferInstructions: sanitizeBankField(websiteSettings?.bankTransferInstructions, 500),
  };

  const [brandName, setBrandName] = useState(baseline.brandName);
  const [tagline, setTagline] = useState(baseline.tagline);
  const [supportEmail, setSupportEmail] = useState(baseline.supportEmail);
  const [supportPhone, setSupportPhone] = useState(baseline.supportPhone);
  const [announcementEnabled, setAnnouncementEnabled] = useState(baseline.announcementEnabled);
  const [btcReceiverAddress, setBtcReceiverAddress] = useState(baseline.btcReceiverAddress);
  const [bankName, setBankName] = useState(baseline.bankName);
  const [bankAccountName, setBankAccountName] = useState(baseline.bankAccountName);
  const [bankAccountNumber, setBankAccountNumber] = useState(baseline.bankAccountNumber);
  const [bankRoutingCode, setBankRoutingCode] = useState(baseline.bankRoutingCode);
  const [bankTransferInstructions, setBankTransferInstructions] = useState(
    baseline.bankTransferInstructions
  );

  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  useEffect(() => {
    setBrandName(websiteSettings?.brandName ?? STORE_CONFIG.brandName);
    setTagline(websiteSettings?.tagline ?? STORE_CONFIG.tagline);
    setSupportEmail(websiteSettings?.supportEmail ?? STORE_CONFIG.contact.email);
    setSupportPhone(websiteSettings?.supportPhone ?? STORE_CONFIG.contact.phone);
    setAnnouncementEnabled(websiteSettings?.announcementEnabled ?? true);
    setBtcReceiverAddress(resolveBtcReceiverAddress(websiteSettings?.btcReceiverAddress));
    setBankName(sanitizeBankField(websiteSettings?.bankName, 120));
    setBankAccountName(sanitizeBankField(websiteSettings?.bankAccountName, 120));
    setBankAccountNumber(sanitizeBankField(websiteSettings?.bankAccountNumber, 64));
    setBankRoutingCode(sanitizeBankField(websiteSettings?.bankRoutingCode, 64));
    setBankTransferInstructions(sanitizeBankField(websiteSettings?.bankTransferInstructions, 500));
  }, [websiteSettings]);

  const isDirty =
    brandName !== baseline.brandName ||
    tagline !== baseline.tagline ||
    supportEmail !== baseline.supportEmail ||
    supportPhone !== baseline.supportPhone ||
    announcementEnabled !== baseline.announcementEnabled ||
    normalizeBtcAddress(btcReceiverAddress) !== baseline.btcReceiverAddress ||
    sanitizeBankField(bankName, 120) !== baseline.bankName ||
    sanitizeBankField(bankAccountName, 120) !== baseline.bankAccountName ||
    sanitizeBankField(bankAccountNumber, 64) !== baseline.bankAccountNumber ||
    sanitizeBankField(bankRoutingCode, 64) !== baseline.bankRoutingCode ||
    sanitizeBankField(bankTransferInstructions, 500) !== baseline.bankTransferInstructions;

  const hasAnyBankDraft = Boolean(
    bankName.trim() ||
      bankAccountName.trim() ||
      bankAccountNumber.trim() ||
      bankRoutingCode.trim() ||
      bankTransferInstructions.trim()
  );

  const handleReset = () => {
    setBrandName(baseline.brandName);
    setTagline(baseline.tagline);
    setSupportEmail(baseline.supportEmail);
    setSupportPhone(baseline.supportPhone);
    setAnnouncementEnabled(baseline.announcementEnabled);
    setBtcReceiverAddress(baseline.btcReceiverAddress);
    setBankName(baseline.bankName);
    setBankAccountName(baseline.bankAccountName);
    setBankAccountNumber(baseline.bankAccountNumber);
    setBankRoutingCode(baseline.bankRoutingCode);
    setBankTransferInstructions(baseline.bankTransferInstructions);
    setLocalError(null);
    setSuccessMessage(null);
    clearError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMessage(null);
    clearError();

    const trimmedBrand = brandName.trim();
    const trimmedTagline = tagline.trim();
    const trimmedEmail = supportEmail.trim();
    const trimmedPhone = supportPhone.trim();
    const normalizedBtc = normalizeBtcAddress(btcReceiverAddress);

    if (trimmedBrand.length < 1 || trimmedBrand.length > 80) {
      setLocalError('Brand name must be between 1 and 80 characters.');
      return;
    }
    if (trimmedTagline.length < 1 || trimmedTagline.length > 200) {
      setLocalError('Tagline must be between 1 and 200 characters.');
      return;
    }
    if (trimmedEmail.length < 3 || trimmedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Please enter a valid support email address (3–254 characters).');
      return;
    }
    if (trimmedPhone.length < 3 || trimmedPhone.length > 40) {
      setLocalError('Support phone must be between 3 and 40 characters.');
      return;
    }
    if (!isValidBtcAddress(normalizedBtc)) {
      setLocalError(
        'Please enter a valid Bitcoin (BTC) receiver address (Bech32 bc1... or Base58 1.../3..., 26–90 characters).'
      );
      return;
    }

    const bankValidation = validateBankTransferInput({
      bankName,
      bankAccountName,
      bankAccountNumber,
      bankRoutingCode,
      bankTransferInstructions,
    });
    if (bankValidation.error) {
      setLocalError(bankValidation.error);
      return;
    }

    const ok = await updateWebsiteSettings({
      brandName: trimmedBrand,
      tagline: trimmedTagline,
      supportEmail: trimmedEmail,
      supportPhone: trimmedPhone,
      announcementEnabled,
      btcReceiverAddress: normalizedBtc,
      bankName: bankValidation.normalized.bankName,
      bankAccountName: bankValidation.normalized.bankAccountName,
      bankAccountNumber: bankValidation.normalized.bankAccountNumber,
      bankRoutingCode: bankValidation.normalized.bankRoutingCode,
      bankTransferInstructions: bankValidation.normalized.bankTransferInstructions,
    });

    if (ok) {
      setBtcReceiverAddress(normalizedBtc);
      setBankName(bankValidation.normalized.bankName);
      setBankAccountName(bankValidation.normalized.bankAccountName);
      setBankAccountNumber(bankValidation.normalized.bankAccountNumber);
      setBankRoutingCode(bankValidation.normalized.bankRoutingCode);
      setBankTransferInstructions(bankValidation.normalized.bankTransferInstructions);
      setSuccessMessage(
        'Website settings, BTC address, and Bank Transfer payment details saved to Firestore (/settings/public) and refreshed across the storefront.'
      );
    }
  };

  const lastSavedAt = formatTimestamp(websiteSettings?.updatedAt);
  const displayedError = localError || error;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-[#1E90FF]">
          Configuration · /settings/public
        </p>
        <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-white">
          Website Settings
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">
          Edit public storefront branding, support contact channels, Bitcoin payment address, bank
          transfer payment details, and announcement bar visibility.
        </p>
      </div>

      {/* Sync Status Strip */}
      <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-[#1E90FF]/10 border border-[#1E90FF]/25 flex items-center justify-center shrink-0">
            <Settings className="h-4 w-4 text-[#1E90FF]" aria-hidden="true" />
          </div>
          <div className="text-xs">
            <p className="font-semibold text-white">
              {websiteSettings
                ? 'Synced with Firestore document settings/public'
                : 'Using fallback defaults (settings/public not yet created)'}
            </p>
            <p className="mt-0.5 text-slate-400 font-mono">
              {lastSavedAt
                ? `Last updated ${lastSavedAt}`
                : 'Save this form to create settings/public with your admin UID.'}
            </p>
          </div>
        </div>

        <span
          className={`self-start sm:self-center px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider border ${
            websiteSettings
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
          }`}
        >
          {websiteSettings ? 'Live' : 'Unseeded'}
        </span>
      </div>

      {displayedError && (
        <div
          role="alert"
          className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-white">Unable to Save Website Settings</p>
            <p className="mt-1 break-words">{displayedError}</p>
          </div>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-emerald-200"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#0A1220] border border-white/10 rounded-2xl p-5 sm:p-7 shadow-xl shadow-black/25 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="admin-brand-name" className="block text-xs font-medium text-slate-200 mb-1.5">
              Brand Name
            </label>
            <input
              id="admin-brand-name"
              type="text"
              required
              minLength={1}
              maxLength={80}
              value={brandName}
              onChange={(e) => {
                setBrandName(e.target.value);
                setSuccessMessage(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Displayed in the navigation bar, page title, about view, and footer (max 80 chars).
            </p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="admin-tagline" className="block text-xs font-medium text-slate-200 mb-1.5">
              Storefront Tagline
            </label>
            <input
              id="admin-tagline"
              type="text"
              required
              minLength={1}
              maxLength={200}
              value={tagline}
              onChange={(e) => {
                setTagline(e.target.value);
                setSuccessMessage(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Used in storefront metadata and main browser title (max 200 chars).
            </p>
          </div>

          <div>
            <label htmlFor="admin-support-email" className="block text-xs font-medium text-slate-200 mb-1.5">
              Support Email
            </label>
            <input
              id="admin-support-email"
              type="email"
              required
              minLength={3}
              maxLength={254}
              value={supportEmail}
              onChange={(e) => {
                setSupportEmail(e.target.value);
                setSuccessMessage(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          <div>
            <label htmlFor="admin-support-phone" className="block text-xs font-medium text-slate-200 mb-1.5">
              Support Phone
            </label>
            <input
              id="admin-support-phone"
              type="tel"
              required
              minLength={3}
              maxLength={40}
              value={supportPhone}
              onChange={(e) => {
                setSupportPhone(e.target.value);
                setSuccessMessage(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          {/* Bitcoin Payment Address — Admin Only */}
          <div className="sm:col-span-2 bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="admin-btc-address"
                className="inline-flex items-center gap-2 text-xs font-semibold text-white"
              >
                <BitcoinIcon className="h-4 w-4 shrink-0" />
                Bitcoin Payment Address
              </label>
              <div className="flex items-center gap-2">
                {normalizeBtcAddress(btcReceiverAddress) !== DEFAULT_BTC_RECEIVER_ADDRESS && (
                  <button
                    type="button"
                    onClick={() => {
                      setBtcReceiverAddress(DEFAULT_BTC_RECEIVER_ADDRESS);
                      setLocalError(null);
                      setSuccessMessage(null);
                    }}
                    className="text-[11px] font-medium text-[#1E90FF] hover:underline"
                  >
                    Restore Primary Address
                  </button>
                )}
                <span className="px-2 py-0.5 rounded-md bg-[#1E90FF]/10 border border-[#1E90FF]/25 text-[10px] font-mono uppercase tracking-wider text-[#1E90FF]">
                  Admin-Only Edit
                </span>
              </div>
            </div>
            <input
              id="admin-btc-address"
              name="btcReceiverAddress"
              type="text"
              required
              minLength={26}
              maxLength={90}
              spellCheck={false}
              autoComplete="off"
              value={btcReceiverAddress}
              onChange={(e) => {
                setBtcReceiverAddress(e.target.value);
                setLocalError(null);
                setSuccessMessage(null);
              }}
              placeholder={DEFAULT_BTC_RECEIVER_ADDRESS}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#0A1220] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            />
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Updates <span className="font-mono text-slate-300">btcReceiverAddress</span> in{' '}
              <span className="font-mono text-slate-300">/settings/public</span> for Bitcoin checkout.
              Protected by Firestore security rules so only the verified administrator account (
              <span className="font-mono text-slate-300">embenohp@gmail.com</span>) can edit this
              address.
            </p>
          </div>

          {/* Bank Transfer Payment Details — Admin Only */}
          <div className="sm:col-span-2 bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                <Building2 className="h-4 w-4 text-[#1E90FF] shrink-0" aria-hidden="true" />
                <span>Bank Transfer Payment Details</span>
              </div>
              <div className="flex items-center gap-2">
                {hasAnyBankDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setBankName('');
                      setBankAccountName('');
                      setBankAccountNumber('');
                      setBankRoutingCode('');
                      setBankTransferInstructions('');
                      setLocalError(null);
                      setSuccessMessage(null);
                    }}
                    className="text-[11px] font-medium text-amber-300 hover:underline"
                  >
                    Clear Bank Details
                  </button>
                )}
                <span className="px-2 py-0.5 rounded-md bg-[#1E90FF]/10 border border-[#1E90FF]/25 text-[10px] font-mono uppercase tracking-wider text-[#1E90FF]">
                  Admin-Only Edit
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="admin-bank-name" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Bank Name
                </label>
                <input
                  id="admin-bank-name"
                  name="bankName"
                  type="text"
                  maxLength={120}
                  value={bankName}
                  onChange={(e) => {
                    setBankName(e.target.value);
                    setLocalError(null);
                    setSuccessMessage(null);
                  }}
                  placeholder="e.g. Pacific Commercial Bank"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#0A1220] text-white placeholder:text-slate-500 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                />
              </div>

              <div>
                <label htmlFor="admin-bank-account-name" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Account Holder / Beneficiary Name
                </label>
                <input
                  id="admin-bank-account-name"
                  name="bankAccountName"
                  type="text"
                  maxLength={120}
                  value={bankAccountName}
                  onChange={(e) => {
                    setBankAccountName(e.target.value);
                    setLocalError(null);
                    setSuccessMessage(null);
                  }}
                  placeholder="e.g. SINO_PETTS Research Labs LLC"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#0A1220] text-white placeholder:text-slate-500 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                />
              </div>

              <div>
                <label htmlFor="admin-bank-account-number" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Account Number / IBAN
                </label>
                <input
                  id="admin-bank-account-number"
                  name="bankAccountNumber"
                  type="text"
                  maxLength={64}
                  spellCheck={false}
                  autoComplete="off"
                  value={bankAccountNumber}
                  onChange={(e) => {
                    setBankAccountNumber(e.target.value);
                    setLocalError(null);
                    setSuccessMessage(null);
                  }}
                  placeholder="e.g. 004829104821 or GB29 NWBK 6016 1331 9268 19"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#0A1220] text-white placeholder:text-slate-500 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                />
              </div>

              <div>
                <label htmlFor="admin-bank-routing-code" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Routing / SWIFT / BIC (Optional)
                </label>
                <input
                  id="admin-bank-routing-code"
                  name="bankRoutingCode"
                  type="text"
                  maxLength={64}
                  spellCheck={false}
                  autoComplete="off"
                  value={bankRoutingCode}
                  onChange={(e) => {
                    setBankRoutingCode(e.target.value);
                    setLocalError(null);
                    setSuccessMessage(null);
                  }}
                  placeholder="e.g. 121000358 / BOFAUS3N"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#0A1220] text-white placeholder:text-slate-500 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-bank-instructions"
                  className="block text-xs font-medium text-slate-200 mb-1.5"
                >
                  Transfer / Reference Instructions (Optional)
                </label>
                <textarea
                  id="admin-bank-instructions"
                  name="bankTransferInstructions"
                  rows={2}
                  maxLength={500}
                  value={bankTransferInstructions}
                  onChange={(e) => {
                    setBankTransferInstructions(e.target.value);
                    setLocalError(null);
                    setSuccessMessage(null);
                  }}
                  placeholder="e.g. Include your order email or reference ID in the wire/transfer memo."
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0A1220] text-white placeholder:text-slate-500 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Displayed to customers selecting Bank Transfer at checkout. Leave all bank fields
              blank to keep Bank Transfer in pending-setup state, or fill Bank Name, Account
              Holder, and Account Number / IBAN to publish active instructions. Only{' '}
              <span className="font-mono text-slate-300">embenohp@gmail.com</span> can save edits to{' '}
              <span className="font-mono text-slate-300">/settings/public</span>.
            </p>
          </div>
        </div>

        {/* Announcement Bar Toggle */}
        <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-4">
          <div>
            <p id="announcement-toggle-label" className="text-sm font-semibold text-white">
              Top Announcement Bar
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Show or hide the shipping &amp; policy announcement strip at the top of the storefront.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={announcementEnabled}
            aria-labelledby="announcement-toggle-label"
            onClick={() => {
              setAnnouncementEnabled((prev) => !prev);
              setSuccessMessage(null);
            }}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E90FF] ${
              announcementEnabled
                ? 'bg-[#1673D6] border-[#1E90FF]'
                : 'bg-slate-800 border-white/20'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                announcementEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Audit Metadata Footer */}
        <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
            <p>
              updatedBy: <span className="text-slate-200">{user?.uid}</span>
            </p>
            <p>
              updatedAt: <span className="text-slate-200">serverTimestamp()</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isBusy || (!isDirty && Boolean(websiteSettings))}
              onClick={handleReset}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#050B14] border border-white/15 hover:border-white/30 disabled:opacity-50 text-xs font-semibold text-slate-200 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>

            <button
              type="submit"
              disabled={isBusy}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] disabled:opacity-60 text-xs font-semibold text-white shadow-lg shadow-[#1E90FF]/20 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving Settings...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save Website Settings
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
