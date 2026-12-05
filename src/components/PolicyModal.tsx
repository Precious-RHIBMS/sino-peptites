import { useRef } from 'react';
import { X } from 'lucide-react';
import { PolicyType } from '../types';
import { useDialogAccessibility } from '../utils/useDialogAccessibility';

interface PolicyModalProps {
  policy: PolicyType;
  shippingFee: number;
  freeThreshold: number;
  contactEmail: string;
  onClose: () => void;
}

/**
 * Displays Shipping Policy, Privacy Policy, or Terms of Sale in an accessible modal.
 */
export function PolicyModal({
  policy,
  shippingFee,
  freeThreshold,
  contactEmail,
  onClose,
}: PolicyModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogAccessibility(Boolean(policy), dialogRef, closeButtonRef, onClose);

  if (!policy) return null;

  const contentMap = {
    shipping: {
      title: 'Shipping & Dispatch Policy',
      updated: 'Effective November 2026',
      sections: [
        {
          heading: 'Flat-Rate & Complimentary Insured Delivery',
          body: `Domestic and international cold-chain orders dispatch within 24–48 business hours at a flat shipping rate of $${shippingFee.toFixed(2)}. Orders reaching $${freeThreshold.toFixed(0)} or more qualify automatically for complimentary tracked delivery.`,
        },
        {
          heading: 'Discreet Cold-Chain Packaging',
          body: 'All lyophilized vials are packed in temperature-buffered mailers with tamper-evident lot seals and enclosed batch Certificates of Analysis.',
        },
        {
          heading: 'Carrier Tracking & Confirmation',
          body: 'Tracking credentials are issued upon payment confirmation and fulfillment desk clearance.',
        },
      ],
    },
    privacy: {
      title: 'Privacy & Data Protection Policy',
      updated: 'Effective November 2026',
      sections: [
        {
          heading: 'Account & Fulfillment Records',
          body: 'Verified customer profiles, shipping preferences, and support tickets are stored strictly to fulfill orders, sync account settings, and provide customer assistance.',
        },
        {
          heading: 'Checkout & Payment Privacy',
          body: 'Checkout supports Bitcoin (BTC) and Direct Bank Transfer settlement. Customer banking credentials and payment card details are never collected or stored on this storefront.',
        },
        {
          heading: 'Essential Browser Storage & Contact',
          body: `Essential local storage maintains your shopping cart and regional shipping country. For privacy or data deletion inquiries, contact ${contactEmail}.`,
        },
      ],
    },
    terms: {
      title: 'Terms of Sale & Research Compliance',
      updated: 'Effective November 2026',
      sections: [
        {
          heading: 'Research Use Designation',
          body: 'All peptide formulations and sterile laboratory diluents are sold strictly for analytical, laboratory, and scientific research purposes only.',
        },
        {
          heading: 'Order Verification & Returns',
          body: 'Orders paid via Bitcoin (BTC) or Direct Bank Transfer are held pending payment confirmation. Unopened, tamper-sealed vials may be reviewed for return eligibility within 30 days of delivery.',
        },
      ],
    },
  };

  const active = contentMap[policy];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg bg-[#0A1220] border border-white/15 rounded-2xl p-6 sm:p-7 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-mono text-[#1E90FF]">{active.updated}</span>
            <h2 id="policy-modal-title" className="mt-1 font-serif text-2xl font-bold text-white">
              {active.title}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {active.sections.map((section) => (
            <div key={section.heading} className="border-t border-white/10 pt-3.5">
              <h3 className="text-sm font-semibold text-white">{section.heading}</h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {section.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
