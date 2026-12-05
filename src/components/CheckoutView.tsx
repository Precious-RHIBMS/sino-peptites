import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Lock,
} from 'lucide-react';
import { BankTransferDetails, resolveBtcReceiverAddress } from '../lib/paymentConfig';
import { useProductImageUrls } from '../lib/storage';
import { CartItem } from '../types';
import { BitcoinIcon } from './BitcoinIcon';
import { SafeImage } from './SafeImage';

export type PaymentMethod = 'bitcoin' | 'bank-transfer';

interface CheckoutViewProps {
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  selectedCountry: string;
  btcReceiverAddress?: string;
  bankTransferDetails?: BankTransferDetails | null;
  onCountryChange: (country: string) => void;
  onBackToStore: () => void;
  onOrderComplete?: () => void;
}

interface SubmittedOrder {
  orderRef: string;
  paymentMethod: PaymentMethod;
  recipientName: string;
  recipientEmail: string;
  destination: string;
  totalAmount: number;
  btcReceiverAddress?: string;
  txId?: string;
  bankDetails?: BankTransferDetails;
  bankReference?: string;
  itemCount: number;
}

const TXID_SAFE_REGEX = /^[a-zA-Z0-9_-]{0,128}$/;
const BANK_REF_SAFE_REGEX = /^[a-zA-Z0-9 _.-]{0,128}$/;

/**
 * Checkout view with shipping destination details, enabled Bitcoin (BTC) settlement,
 * and Direct Bank Transfer instructions managed exclusively by the store administrator.
 */
export function CheckoutView({
  items,
  subtotal,
  shippingFee,
  total,
  selectedCountry,
  btcReceiverAddress,
  bankTransferDetails,
  onCountryChange,
  onBackToStore,
  onOrderComplete,
}: CheckoutViewProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const country = selectedCountry;
  const setCountry = onCountryChange;
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bitcoin');
  const [btcTxId, setBtcTxId] = useState('');
  const [bankTransferRef, setBankTransferRef] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrder | null>(null);

  const effectiveBtcAddress = resolveBtcReceiverAddress(btcReceiverAddress);
  const hasBankTransfer = Boolean(bankTransferDetails);

  const itemImagePaths = useMemo(
    () => items.map((item) => item.image).filter(Boolean),
    [items]
  );
  const { urls: storageImageUrls } = useProductImageUrls(itemImagePaths);

  const handleCopyValue = async (fieldKey: string, valueToCopy: string, label: string) => {
    try {
      await navigator.clipboard.writeText(valueToCopy);
      setCopiedField(fieldKey);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? null : prev));
      }, 2500);
    } catch {
      setStatusMessage(`Please copy the ${label} manually: ${valueToCopy}`);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setStatusMessage('');

    if (paymentMethod === 'bank-transfer' && !bankTransferDetails) {
      setStatusMessage(
        'Bank transfer instructions are not yet configured. Please select Bitcoin (BTC) to submit your order.'
      );
      return;
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanStreet = street.trim();
    const cleanCity = city.trim();
    const cleanPostal = postalCode.trim();
    const cleanTxId = btcTxId.trim();
    const cleanBankRef = bankTransferRef.trim();

    if (
      !cleanName ||
      !cleanEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      !cleanPhone ||
      !cleanStreet ||
      !cleanCity ||
      !cleanPostal
    ) {
      setStatusMessage(
        'Please complete all required shipping destination fields (full name, valid email, phone, street address, city, and postal code) before submitting.'
      );
      return;
    }

    if (paymentMethod === 'bitcoin' && cleanTxId && !TXID_SAFE_REGEX.test(cleanTxId)) {
      setStatusMessage(
        'Bitcoin Transaction ID (TXID) may contain only letters and numbers (up to 128 characters).'
      );
      return;
    }

    if (
      paymentMethod === 'bank-transfer' &&
      cleanBankRef &&
      !BANK_REF_SAFE_REGEX.test(cleanBankRef)
    ) {
      setStatusMessage(
        'Bank Transfer Reference may contain only letters, numbers, spaces, hyphens, underscores, or periods (up to 128 characters).'
      );
      return;
    }

    const orderRef = `SP-${Date.now().toString(36).toUpperCase()}`;
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    if (paymentMethod === 'bank-transfer' && bankTransferDetails) {
      setSubmittedOrder({
        orderRef,
        paymentMethod: 'bank-transfer',
        recipientName: cleanName,
        recipientEmail: cleanEmail,
        destination: `${cleanStreet}, ${cleanCity}, ${cleanPostal}, ${country}`,
        totalAmount: total,
        bankDetails: bankTransferDetails,
        bankReference: cleanBankRef,
        itemCount,
      });
    } else {
      setSubmittedOrder({
        orderRef,
        paymentMethod: 'bitcoin',
        recipientName: cleanName,
        recipientEmail: cleanEmail,
        destination: `${cleanStreet}, ${cleanCity}, ${cleanPostal}, ${country}`,
        totalAmount: total,
        btcReceiverAddress: effectiveBtcAddress,
        txId: cleanTxId,
        itemCount,
      });
    }

    onOrderComplete?.();
  };

  return (
    <section className="py-10 lg:py-16 bg-[#050B14] min-h-[75vh]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBackToStore}
          className="min-h-[44px] inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-[#1E90FF] transition-colors mb-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Storefront
        </button>

        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1E90FF]">
            Checkout Summary
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-white">
            Shipping &amp; Payment Checkout
          </h1>
        </div>

        {/* Payment Method Notice */}
        <div
          role="status"
          className="mb-8 bg-[#0A1220] border border-emerald-500/30 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 text-xs sm:text-sm text-slate-200"
        >
          <BitcoinIcon className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-white">
              {hasBankTransfer
                ? 'Bitcoin (BTC) & Direct Bank Transfer Checkout Enabled'
                : 'Bitcoin (BTC) Checkout Is Enabled'}
            </p>
            <p className="text-slate-300 leading-relaxed">
              {hasBankTransfer
                ? 'Complete your order using Bitcoin (BTC) or Direct Bank Transfer using the verified payment instructions below. No banking credentials are collected from customers on this page.'
                : 'Send your Bitcoin payment directly to the storefront receiver address below. Direct Bank Transfer instructions will appear here once published by the store administrator.'}
            </p>
          </div>
        </div>

        {submittedOrder ? (
          <div className="bg-[#0A1220] border border-emerald-500/30 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                  {submittedOrder.paymentMethod === 'bank-transfer'
                    ? 'Pending Bank Transfer Verification'
                    : 'Pending BTC Payment Verification'}
                </span>
                <h2 className="mt-2 font-serif text-2xl font-bold text-white">
                  Order Recorded · {submittedOrder.orderRef}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {submittedOrder.paymentMethod === 'bank-transfer'
                    ? 'Please initiate your bank transfer using the beneficiary details below and include your order reference in the transfer memo. Our fulfillment desk verifies settlement before dispatch.'
                    : 'Please complete your Bitcoin transfer to the receiver address below if you have not already sent it. Our fulfillment desk verifies on-chain confirmations before dispatch.'}
                </p>
              </div>
            </div>

            <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">
                  {submittedOrder.paymentMethod === 'bank-transfer'
                    ? 'Total Amount Due'
                    : 'Amount Due (USD Equivalent)'}
                </span>
                <span className="font-mono text-base font-bold text-[#1E90FF] tabular-nums">
                  ${submittedOrder.totalAmount.toFixed(2)}
                </span>
              </div>

              {submittedOrder.paymentMethod === 'bitcoin' && submittedOrder.btcReceiverAddress && (
                <>
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <span className="block text-slate-400">Official BTC Receiver Address</span>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0A1220] border border-white/15 rounded-lg p-3">
                      <code className="font-mono text-xs sm:text-sm text-emerald-300 break-all select-all">
                        {submittedOrder.btcReceiverAddress}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyValue(
                            'submitted-btc',
                            submittedOrder.btcReceiverAddress || '',
                            'Bitcoin receiver address'
                          )
                        }
                        className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                      >
                        {copiedField === 'submitted-btc' ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy Address
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {submittedOrder.txId && (
                    <div className="pt-2 border-t border-white/10">
                      <span className="block text-slate-400">Submitted TXID</span>
                      <span className="mt-0.5 block font-mono text-slate-200 break-all">
                        {submittedOrder.txId}
                      </span>
                    </div>
                  )}
                </>
              )}

              {submittedOrder.paymentMethod === 'bank-transfer' && submittedOrder.bankDetails && (
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="bg-[#0A1220] border border-white/10 rounded-lg p-2.5">
                      <span className="block text-[11px] text-slate-400">Bank Name</span>
                      <span className="mt-0.5 block font-semibold text-white">
                        {submittedOrder.bankDetails.bankName}
                      </span>
                    </div>
                    <div className="bg-[#0A1220] border border-white/10 rounded-lg p-2.5">
                      <span className="block text-[11px] text-slate-400">Account Holder</span>
                      <span className="mt-0.5 block font-semibold text-white">
                        {submittedOrder.bankDetails.accountName}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-slate-400">Account Number / IBAN</span>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0A1220] border border-white/15 rounded-lg p-3">
                      <code className="font-mono text-xs sm:text-sm text-emerald-300 break-all select-all">
                        {submittedOrder.bankDetails.accountNumber}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyValue(
                            'submitted-acct',
                            submittedOrder.bankDetails?.accountNumber || '',
                            'account number'
                          )
                        }
                        className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                      >
                        {copiedField === 'submitted-acct' ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy Account
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {submittedOrder.bankDetails.routingCode && (
                    <div className="bg-[#0A1220] border border-white/10 rounded-lg p-2.5">
                      <span className="block text-[11px] text-slate-400">
                        Routing / SWIFT / BIC
                      </span>
                      <span className="mt-0.5 block font-mono text-slate-100 break-all">
                        {submittedOrder.bankDetails.routingCode}
                      </span>
                    </div>
                  )}

                  {submittedOrder.bankDetails.instructions && (
                    <div className="bg-[#0A1220] border border-white/10 rounded-lg p-2.5">
                      <span className="block text-[11px] text-slate-400">Transfer Instructions</span>
                      <p className="mt-0.5 text-slate-200 leading-relaxed whitespace-pre-line">
                        {submittedOrder.bankDetails.instructions}
                      </p>
                    </div>
                  )}

                  {submittedOrder.bankReference && (
                    <div>
                      <span className="block text-slate-400">Submitted Transfer Reference</span>
                      <span className="mt-0.5 block font-mono text-slate-200 break-all">
                        {submittedOrder.bankReference}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-white/10 space-y-1">
                <span className="block text-slate-400">
                  Shipping Destination ({submittedOrder.itemCount} item
                  {submittedOrder.itemCount === 1 ? '' : 's'})
                </span>
                <p className="text-slate-200 font-medium">
                  {submittedOrder.recipientName} ({submittedOrder.recipientEmail})
                </p>
                <p className="text-slate-400">{submittedOrder.destination}</p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onBackToStore}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Return to Storefront
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-10 text-center">
            <h2 className="font-serif text-xl font-bold text-white">No items in your cart</h2>
            <p className="mt-2 text-sm text-slate-400">
              Add formulations from the catalog before proceeding to checkout.
            </p>
            <button
              type="button"
              onClick={onBackToStore}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              Return to Store
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Form Column */}
            <div className="lg:col-span-7 space-y-6">
              {/* Shipping Information */}
              <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-6 space-y-5">
                <h2 className="font-serif text-xl font-bold text-white">1. Shipping Destination</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="chk-name" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Clara Bennett"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-email" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="clara@clinic.org"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-phone" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Phone Number *
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (503) 555-0148"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="chk-street" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Street Address *
                    </label>
                    <input
                      id="chk-street"
                      type="text"
                      required
                      autoComplete="street-address"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="418 NW Flanders St, Suite 300"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-city" className="block text-xs font-medium text-slate-200 mb-1.5">
                      City *
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      required
                      autoComplete="address-level2"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Portland"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-postal" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Postal Code *
                    </label>
                    <input
                      id="chk-postal"
                      type="text"
                      required
                      autoComplete="postal-code"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="97209"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-country" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Country
                    </label>
                    <select
                      id="chk-country"
                      autoComplete="country-name"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    >
                      <option value="United States">United States</option>
                      <option value="Cameroon">Cameroon</option>
                      <option value="Canada">Canada</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="Germany">Germany</option>
                      <option value="Kenya">Kenya</option>
                      <option value="Ghana">Ghana</option>
                      <option value="Nigeria">Nigeria</option>
                      <option value="Singapore">Singapore</option>
                      <option value="Australia">Australia</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="chk-notes" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Delivery Notes (Optional)
                    </label>
                    <input
                      id="chk-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Gate code or lab reception"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-6 space-y-5">
                <h2 className="font-serif text-xl font-bold text-white">2. Payment Methods</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Payment method selector">
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'bitcoin'}
                    onClick={() => {
                      setPaymentMethod('bitcoin');
                      setStatusMessage('');
                    }}
                    className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                      paymentMethod === 'bitcoin'
                        ? 'bg-[#1E90FF]/15 border-[#1E90FF] text-white'
                        : 'bg-[#050B14] border-white/10 text-slate-200 hover:border-white/30'
                    }`}
                  >
                    <BitcoinIcon className="h-5 w-5 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold">Bitcoin (BTC)</span>
                      <span className="block text-[11px] text-emerald-400 font-medium">
                        Enabled
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'bank-transfer'}
                    onClick={() => {
                      setPaymentMethod('bank-transfer');
                      setStatusMessage('');
                    }}
                    className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                      paymentMethod === 'bank-transfer'
                        ? 'bg-[#1E90FF]/15 border-[#1E90FF] text-white'
                        : 'bg-[#050B14] border-white/10 text-slate-200 hover:border-white/30'
                    }`}
                  >
                    <Building2 className="h-5 w-5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold">Bank Transfer</span>
                      <span
                        className={`block text-[11px] font-medium ${
                          hasBankTransfer ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {hasBankTransfer ? 'Enabled' : 'Pending Setup'}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Method-Specific Details */}
                {paymentMethod === 'bitcoin' && (
                  <div className="bg-[#050B14] border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <BitcoinIcon className="h-5 w-5 shrink-0" />
                        <span className="text-sm font-semibold text-white">
                          Pay with Bitcoin (BTC)
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Active
                      </span>
                    </div>

                    <p className="text-slate-300 leading-relaxed">
                      Send the Bitcoin (BTC) equivalent of{' '}
                      <span className="font-mono font-semibold text-white">
                        ${total.toFixed(2)}
                      </span>{' '}
                      on the Bitcoin main network to the official receiver address below:
                    </p>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        BTC Receiver Address
                      </span>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#0A1220] border border-white/15 rounded-xl p-3">
                        <code
                          data-testid="btc-receiver-address"
                          className="font-mono text-xs sm:text-sm text-emerald-300 break-all select-all"
                        >
                          {effectiveBtcAddress}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyValue(
                              'btc-address',
                              effectiveBtcAddress,
                              'Bitcoin receiver address'
                            )
                          }
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                        >
                          {copiedField === 'btc-address' ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy Address
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="chk-btc-txid" className="block text-xs font-medium text-slate-200 mb-1.5">
                        Bitcoin Transaction Hash / TXID (Optional)
                      </label>
                      <input
                        id="chk-btc-txid"
                        type="text"
                        maxLength={128}
                        spellCheck={false}
                        autoComplete="off"
                        value={btcTxId}
                        onChange={(e) => setBtcTxId(e.target.value)}
                        placeholder="Paste your BTC TXID after broadcasting (optional)"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#0A1220] text-white placeholder:text-slate-500 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'bank-transfer' && bankTransferDetails && (
                  <div className="bg-[#050B14] border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Building2 className="h-5 w-5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-white">
                          Pay by Direct Bank Transfer
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Active
                      </span>
                    </div>

                    <p className="text-slate-300 leading-relaxed">
                      Send{' '}
                      <span className="font-mono font-semibold text-white">
                        ${total.toFixed(2)}
                      </span>{' '}
                      via domestic or international bank transfer using the beneficiary account
                      details below:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-[#0A1220] border border-white/15 rounded-xl p-3">
                        <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                          Bank Name
                        </span>
                        <span
                          data-testid="bank-name"
                          className="mt-1 block text-xs sm:text-sm font-semibold text-white"
                        >
                          {bankTransferDetails.bankName}
                        </span>
                      </div>
                      <div className="bg-[#0A1220] border border-white/15 rounded-xl p-3">
                        <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                          Account Holder / Beneficiary
                        </span>
                        <span
                          data-testid="bank-account-name"
                          className="mt-1 block text-xs sm:text-sm font-semibold text-white"
                        >
                          {bankTransferDetails.accountName}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Account Number / IBAN
                      </span>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#0A1220] border border-white/15 rounded-xl p-3">
                        <code
                          data-testid="bank-account-number"
                          className="font-mono text-xs sm:text-sm text-emerald-300 break-all select-all"
                        >
                          {bankTransferDetails.accountNumber}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyValue(
                              'bank-account',
                              bankTransferDetails.accountNumber,
                              'account number'
                            )
                          }
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                        >
                          {copiedField === 'bank-account' ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy Account
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {bankTransferDetails.routingCode && (
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Routing / SWIFT / BIC
                        </span>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#0A1220] border border-white/15 rounded-xl p-3">
                          <code
                            data-testid="bank-routing-code"
                            className="font-mono text-xs sm:text-sm text-slate-100 break-all select-all"
                          >
                            {bankTransferDetails.routingCode}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyValue(
                                'bank-routing',
                                bankTransferDetails.routingCode || '',
                                'routing / SWIFT code'
                              )
                            }
                            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#050B14] border border-white/15 hover:border-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                          >
                            {copiedField === 'bank-routing' ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Copy Code
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {bankTransferDetails.instructions && (
                      <div className="bg-[#0A1220] border border-white/15 rounded-xl p-3 space-y-1">
                        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Transfer Instructions
                        </span>
                        <p className="text-slate-200 leading-relaxed whitespace-pre-line">
                          {bankTransferDetails.instructions}
                        </p>
                      </div>
                    )}

                    <div>
                      <label htmlFor="chk-bank-ref" className="block text-xs font-medium text-slate-200 mb-1.5">
                        Bank Transfer Reference / Confirmation ID (Optional)
                      </label>
                      <input
                        id="chk-bank-ref"
                        type="text"
                        maxLength={128}
                        spellCheck={false}
                        autoComplete="off"
                        value={bankTransferRef}
                        onChange={(e) => setBankTransferRef(e.target.value)}
                        placeholder="Enter wire reference or transfer ID after sending (optional)"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#0A1220] text-white placeholder:text-slate-500 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'bank-transfer' && !bankTransferDetails && (
                  <div className="bg-[#050B14] border border-amber-500/30 rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-white">
                          Bank Transfer Details Pending Setup
                        </span>
                      </div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300 shrink-0">
                        Pending Setup
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      Direct bank transfer instructions have not yet been published by the store
                      administrator. Please select Bitcoin (BTC) above to proceed with your order,
                      or check back shortly.
                    </p>
                  </div>
                )}

                {statusMessage && (
                  <div
                    id="checkout-status"
                    role="alert"
                    className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs sm:text-sm text-amber-100 font-medium"
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{statusMessage}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right Order Summary */}
            <aside className="lg:col-span-5 bg-[#0A1220] border border-white/10 rounded-2xl p-6 lg:sticky lg:top-24 space-y-5">
              <h2 className="font-serif text-xl font-bold text-white">Order Summary</h2>

              <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
                {items.map((item) => {
                  const resolvedImage = storageImageUrls[item.image] ?? item.image;
                  return (
                    <div key={item.variantId} className="flex items-center gap-3">
                      <div
                        className={`w-14 h-14 rounded-lg overflow-hidden p-1 shrink-0 ${
                          item.imageBg === 'dark' ? 'bg-[#080C12]' : 'bg-white'
                        }`}
                      >
                        <SafeImage
                          src={resolvedImage}
                          alt={item.name}
                          fallbackTitle={item.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {item.variantLabel} × {item.quantity}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-white tabular-nums">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-white/10 space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Tracked Delivery</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {shippingFee === 0 ? 'Complimentary' : `$${shippingFee.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Batch Documentation</span>
                  <span className="text-emerald-400 font-medium">Included</span>
                </div>
                <div className="pt-3 border-t border-white/10 flex justify-between text-base font-bold text-white">
                  <span>Total Due</span>
                  <span className="font-mono text-[#1E90FF] tabular-nums">
                    ${total.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                {paymentMethod === 'bitcoin' ? (
                  <>
                    <button
                      type="submit"
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs sm:text-sm font-semibold shadow-lg shadow-[#1E90FF]/20 transition-colors whitespace-nowrap"
                    >
                      <BitcoinIcon className="h-4 w-4 shrink-0" />
                      Confirm Bitcoin Order ·{' '}
                      <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                    </button>
                    <p className="text-[11px] text-slate-400 leading-relaxed text-center">
                      Orders are marked pending until on-chain transfer to the verified BTC receiver
                      address is confirmed.
                    </p>
                  </>
                ) : bankTransferDetails ? (
                  <>
                    <button
                      type="submit"
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs sm:text-sm font-semibold shadow-lg shadow-[#1E90FF]/20 transition-colors whitespace-nowrap"
                    >
                      <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Confirm Bank Transfer Order ·{' '}
                      <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                    </button>
                    <p className="text-[11px] text-slate-400 leading-relaxed text-center">
                      Orders remain pending until your bank transfer to {bankTransferDetails.bankName}{' '}
                      is verified by our fulfillment desk.
                    </p>
                  </>
                ) : (
                  <>
                    <button
                      type="submit"
                      disabled
                      aria-describedby="checkout-disabled-note"
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-700 text-slate-300 opacity-70 cursor-not-allowed text-xs sm:text-sm font-semibold whitespace-nowrap"
                    >
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Bank Transfer Pending Setup ·{' '}
                      <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                    </button>
                    <p id="checkout-disabled-note" className="text-[11px] text-slate-400 leading-relaxed text-center">
                      Select Bitcoin (BTC) to submit your order now, or wait for Bank Transfer
                      details to be published.
                    </p>
                  </>
                )}
              </div>
            </aside>
          </form>
        )}
      </div>
    </section>
  );
}
