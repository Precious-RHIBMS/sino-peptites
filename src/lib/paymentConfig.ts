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
