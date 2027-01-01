/**
 * Strict Indian mobile number sanitizer and validator.
 * Accepts exactly 10 digits starting with 6, 7, 8, or 9 and rejects fake/repeated patterns.
 */

const BLOCKED_SEQUENCES = new Set([
  '1234567890',
  '0123456789',
  '9876543210',
  '6789012345',
  '7890123456',
  '8901234567',
  '9012345678',
  '1111122222',
  '2222211111',
  '1212121212',
  '9898989898',
  '9999900000'
]);

export function sanitizePhoneInput(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  // If user pastes +91XXXXXXXXXX or 91XXXXXXXXXX (12 digits), strip country code
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  // If user pastes 0XXXXXXXXXX (11 digits), strip leading trunk 0
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function validateIndianPhone(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const onlyDigits = String(raw || '').replace(/\D/g, '');
  if (!onlyDigits) {
    return { valid: false, cleaned: '', error: 'Mobile number is required.' };
  }

  // Explicitly reject numbers with wrong length (e.g., 8-digit, 11-digit, 13-digit)
  let cleaned = onlyDigits;
  if (onlyDigits.length === 12 && onlyDigits.startsWith('91')) {
    cleaned = onlyDigits.slice(2);
  } else if (onlyDigits.length === 11 && onlyDigits.startsWith('0')) {
    cleaned = onlyDigits.slice(1);
  } else if (onlyDigits.length !== 10) {
    return {
      valid: false,
      cleaned: onlyDigits,
      error: `Enter a valid 10-digit Indian mobile number (you entered ${onlyDigits.length} digits).`
    };
  }

  if (!/^[6-9]\d{9}$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Indian mobile number must start with 6, 7, 8, or 9.'
    };
  }

  // Reject all identical digits (e.g. 9999999999, 7777777777)
  if (/^(\d)\1{9}$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter a real mobile number (repeated digits not allowed).'
    };
  }

  // Reject 7 or more consecutive identical digits (e.g. 9999999912)
  if (/(\d)\1{6,}/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter a valid active mobile number.'
    };
  }

  if (BLOCKED_SEQUENCES.has(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter a real mobile number (sample sequence not allowed).'
    };
  }

  return { valid: true, cleaned };
}
