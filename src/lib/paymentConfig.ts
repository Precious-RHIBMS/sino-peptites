/**
 * Shared Bitcoin (BTC) checkout receiver configuration and validation helpers.
 * Validation pattern and length boundaries mirror firestore.rules and firebase-blueprint.json.
 */

export const DEFAULT_BTC_RECEIVER_ADDRESS = 'bc1qqtane3uyg4tej44tzqsktcrr4fus7dknhlq2c';

export const BTC_ADDRESS_REGEX =
  /^(bc1[ac-hj-np-z02-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/;

export function normalizeBtcAddress(address: string): string {
  const trimmed = address.trim();
  if (/^bc1/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

export function isValidBtcAddress(address: string): boolean {
  const normalized = normalizeBtcAddress(address);
  return (
    normalized.length >= 26 &&
    normalized.length <= 90 &&
    BTC_ADDRESS_REGEX.test(normalized)
  );
}

export function resolveBtcReceiverAddress(configuredAddress?: string | null): string {
  if (typeof configuredAddress === 'string' && isValidBtcAddress(configuredAddress)) {
    return normalizeBtcAddress(configuredAddress);
  }
  return DEFAULT_BTC_RECEIVER_ADDRESS;
}

export interface BankTransferDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  routingCode?: string;
  instructions?: string;
}

export interface BankTransferInput {
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  bankRoutingCode?: string | null;
  bankTransferInstructions?: string | null;
}

export function sanitizeBankField(value: string | undefined | null, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function validateBankTransferInput(input: BankTransferInput): {
  configured: boolean;
  error?: string;
  normalized: {
    bankName: string;
    bankAccountName: string;
    bankAccountNumber: string;
    bankRoutingCode: string;
    bankTransferInstructions: string;
  };
} {
  const bankName = sanitizeBankField(input.bankName, 120);
  const bankAccountName = sanitizeBankField(input.bankAccountName, 120);
  const bankAccountNumber = sanitizeBankField(input.bankAccountNumber, 64);
  const bankRoutingCode = sanitizeBankField(input.bankRoutingCode, 64);
  const bankTransferInstructions = sanitizeBankField(input.bankTransferInstructions, 500);

  const hasAny =
    bankName.length > 0 ||
    bankAccountName.length > 0 ||
    bankAccountNumber.length > 0 ||
    bankRoutingCode.length > 0 ||
    bankTransferInstructions.length > 0;

  if (!hasAny) {
    return {
      configured: false,
      normalized: {
        bankName: '',
        bankAccountName: '',
        bankAccountNumber: '',
        bankRoutingCode: '',
        bankTransferInstructions: '',
      },
    };
  }

  if (bankName.length < 1) {
    return {
      configured: false,
      error: 'Bank Name is required (1–120 characters) when configuring Bank Transfer details.',
      normalized: {
        bankName,
        bankAccountName,
        bankAccountNumber,
        bankRoutingCode,
        bankTransferInstructions,
      },
    };
  }

  if (bankAccountName.length < 1) {
    return {
      configured: false,
      error: 'Account Holder / Beneficiary Name is required (1–120 characters).',
      normalized: {
        bankName,
        bankAccountName,
        bankAccountNumber,
        bankRoutingCode,
        bankTransferInstructions,
      },
    };
  }

  if (bankAccountNumber.length < 4) {
    return {
      configured: false,
      error: 'Account Number or IBAN must be at least 4 characters (4–64 characters).',
      normalized: {
        bankName,
        bankAccountName,
        bankAccountNumber,
        bankRoutingCode,
        bankTransferInstructions,
      },
    };
  }

  return {
    configured: true,
    normalized: {
      bankName,
      bankAccountName,
      bankAccountNumber,
      bankRoutingCode,
      bankTransferInstructions,
    },
  };
}

export function resolveBankTransferDetails(
  input?: BankTransferInput | null
): BankTransferDetails | null {
  if (!input) return null;
  const validation = validateBankTransferInput(input);
  if (!validation.configured || validation.error) {
    return null;
  }
  const { normalized } = validation;
  return {
    bankName: normalized.bankName,
    accountName: normalized.bankAccountName,
    accountNumber: normalized.bankAccountNumber,
    ...(normalized.bankRoutingCode ? { routingCode: normalized.bankRoutingCode } : {}),
    ...(normalized.bankTransferInstructions
      ? { instructions: normalized.bankTransferInstructions }
      : {}),
  };
}

