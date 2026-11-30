import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { resolveBtcReceiverAddress } from '../lib/paymentConfig';
import { useProductImageUrls } from '../lib/storage';
import { CartItem } from '../types';
import { BitcoinIcon } from './BitcoinIcon';
import { SafeImage } from './SafeImage';

export type PaymentMethod = 'card' | 'bank-transfer' | 'bitcoin';

interface CheckoutViewProps {
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  selectedCountry: string;
  btcReceiverAddress?: string;
  onCountryChange: (country: string) => void;
  onBackToStore: () => void;
  onOrderComplete?: () => void;
}

interface SubmittedBtcOrder {
  orderRef: string;
  recipientName: string;
  recipientEmail: string;
  destination: string;
  totalAmount: number;
  btcReceiverAddress: string;
  txId: string;
  itemCount: number;
}

const TXID_SAFE_REGEX = /^[a-zA-Z0-9_-]{0,128}$/;

/**
 * Checkout view with shipping destination details, enabled Bitcoin (BTC) settlement
 * directed to the admin-configured receiver address, and disabled placeholders for
 * Card and Bank Transfer (no raw card collection or unverified bank details).
 */
export function CheckoutView({
  items,
  subtotal,
  shippingFee,
  total,
  selectedCountry,
  btcReceiverAddress,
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
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedBtcOrder | null>(null);

  const effectiveBtcAddress = resolveBtcReceiverAddress(btcReceiverAddress);

  const itemImagePaths = useMemo(
    () => items.map((item) => item.image).filter(Boolean),
    [items]
  );
  const { urls: storageImageUrls } = useProductImageUrls(itemImagePaths);

  const handleCopyAddress = async (addressToCopy: string) => {
    try {
      await navigator.clipboard.writeText(addressToCopy);
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2500);
    } catch {
      setStatusMessage(
        `Please copy the Bitcoin receiver address manually: ${addressToCopy}`
      );
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setStatusMessage('');

    if (paymentMethod !== 'bitcoin') {
      setStatusMessage(
        'Card and bank transfer processing are not currently available. Select Bitcoin (BTC) to submit your order.'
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

    if (cleanTxId && !TXID_SAFE_REGEX.test(cleanTxId)) {
      setStatusMessage(
        'Bitcoin Transaction ID (TXID) may contain only letters and numbers (up to 128 characters).'
      );
      return;
    }

    const orderRef = `SP-${Date.now().toString(36).toUpperCase()}`;
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    setSubmittedOrder({
      orderRef,
      recipientName: cleanName,
      recipientEmail: cleanEmail,
      destination: `${cleanStreet}, ${cleanCity}, ${cleanPostal}, ${country}`,
      totalAmount: total,
      btcReceiverAddress: effectiveBtcAddress,
      txId: cleanTxId,
      itemCount,
    });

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
            Shipping &amp; Bitcoin Checkout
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
              Bitcoin (BTC) Checkout Is Enabled
            </p>
            <p className="text-slate-300 leading-relaxed">
              Send your Bitcoin payment directly to the storefront receiver address below. Card and
              bank transfer processing remain disabled—no raw payment-card details or bank
              credentials are collected here.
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
                  Pending BTC Payment Verification
                </span>
                <h2 className="mt-2 font-serif text-2xl font-bold text-white">
                  Order Recorded · {submittedOrder.orderRef}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Please complete your Bitcoin transfer to the receiver address below if you have
                  not already sent it. Our fulfillment desk verifies on-chain confirmations before
                  dispatch.
                </p>
              </div>
            </div>

            <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Amount Due (USD Equivalent)</span>
                <span className="font-mono text-base font-bold text-[#1E90FF] tabular-nums">
                  ${submittedOrder.totalAmount.toFixed(2)}
                </span>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <span className="block text-slate-400">Official BTC Receiver Address</span>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0A1220] border border-white/15 rounded-lg p-3">
                  <code className="font-mono text-xs sm:text-sm text-emerald-300 break-all select-all">
                    {submittedOrder.btcReceiverAddress}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyAddress(submittedOrder.btcReceiverAddress)}
                    className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                  >
                    {copiedAddress ? (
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
              Add formulations from the catalog before proceeding to Bitcoin checkout.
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="group" aria-label="Payment method selector">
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
                    aria-pressed={paymentMethod === 'card'}
                    onClick={() => {
                      setPaymentMethod('card');
                      setStatusMessage('');
                    }}
                    className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                      paymentMethod === 'card'
                        ? 'bg-[#1E90FF]/15 border-[#1E90FF] text-white'
                        : 'bg-[#050B14] border-white/10 text-slate-200 hover:border-white/30'
                    }`}
                  >
                    <CreditCard className="h-5 w-5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold">Card</span>
                      <span className="block text-[11px] text-amber-300 font-medium">
                        Unavailable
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
                      <span className="block text-[11px] text-amber-300 font-medium">
                        Unavailable
                      </span>
                    </div>
                  </button>
                </div>

                {/* Method-Specific Details (no raw card fields, no unverified bank instructions) */}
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
                          onClick={() => void handleCopyAddress(effectiveBtcAddress)}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold shrink-0 transition-colors"
                        >
                          {copiedAddress ? (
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

                {paymentMethod === 'card' && (
                  <div className="bg-[#050B14] border border-amber-500/30 rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-white">
                          Card Payment Processing Unavailable
                        </span>
                      </div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300 shrink-0">
                        Disabled
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      Card checkout is not currently available because an approved payment processor
                      is not yet configured. To protect your security, this page does not collect
                      or store card numbers, expiration dates, or security codes. Please select
                      Bitcoin (BTC) above to proceed.
                    </p>
                  </div>
                )}

                {paymentMethod === 'bank-transfer' && (
                  <div className="bg-[#050B14] border border-amber-500/30 rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-white">
                          Bank Transfer Instructions Unavailable
                        </span>
                      </div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300 shrink-0">
                        Disabled
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      Direct bank transfer and wire settlement are not currently available. No
                      banking, routing, or account details are published here until an approved
                      payment arrangement is configured. Please select Bitcoin (BTC) above to
                      proceed.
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
                ) : (
                  <>
                    <button
                      type="submit"
                      disabled
                      aria-describedby="checkout-disabled-note"
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-700 text-slate-300 opacity-70 cursor-not-allowed text-xs sm:text-sm font-semibold whitespace-nowrap"
                    >
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Method Unavailable ·{' '}
                      <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                    </button>
                    <p id="checkout-disabled-note" className="text-[11px] text-slate-400 leading-relaxed text-center">
                      Select Bitcoin (BTC) to submit your order. Card and bank transfer remain
                      disabled.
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
