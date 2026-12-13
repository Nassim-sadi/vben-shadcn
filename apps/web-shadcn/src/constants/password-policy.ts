/**
 * Single source of truth for frontend password rules.
 * Keep in sync with backend: mesManagerAPI/mesManagerAPI/Common/UserPasswordPolicy.cs
 */
export const PASSWORD_POLICY = {
  /** Minimum password length. */
  minLength: 6,
  /** Passwords that are explicitly disallowed. */
  disallowedPasswords: ['123'] as const,
  /** Require at least one letter. */
  requireLetter: true,
  /** Require at least one number. */
  requireNumber: true,
  /** Require at least one special (non-alphanumeric) character. */
  requireSpecialChar: true,
};

export function isDisallowedPassword(value: string) {
  return (PASSWORD_POLICY.disallowedPasswords as readonly string[]).includes(
    value,
  );
}

export function hasLetter(value: string) {
  return /[A-Za-z]/.test(value);
}

export function hasNumber(value: string) {
  return /\d/.test(value);
}

export function hasSpecialChar(value: string) {
  return /[^A-Za-z0-9]/.test(value);
}
