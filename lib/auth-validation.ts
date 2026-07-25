export const MIN_PASSWORD_LENGTH = 10;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMMON_PASSWORDS = new Set([
  "123456",
  "12345678",
  "123456789",
  "admin",
  "iloveyou",
  "letmein",
  "password",
  "password1",
  "qwerty",
  "qwerty123",
  "welcome",
]);

export type PasswordRequirementId =
  | "length"
  | "uppercase"
  | "lowercase"
  | "number"
  | "special"
  | "uncommon";

export interface PasswordRequirement {
  id: PasswordRequirementId;
  label: string;
  met: boolean;
}

export type PasswordStrengthId =
  | "very-weak"
  | "weak"
  | "fair"
  | "good"
  | "strong";

export interface PasswordStrength {
  id: PasswordStrengthId;
  label: "Very Weak" | "Weak" | "Fair" | "Good" | "Strong";
  value: 20 | 40 | 60 | 80 | 100;
}

export interface PasswordEvaluation {
  isValid: boolean;
  requirements: PasswordRequirement[];
  strength: PasswordStrength;
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

function isCommonPassword(password: string): boolean {
  const normalized = password.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  return COMMON_PASSWORDS.has(normalized);
}

export function evaluatePassword(password: string): PasswordEvaluation {
  const requirements: PasswordRequirement[] = [
    {
      id: "length",
      label: `At least ${MIN_PASSWORD_LENGTH} characters`,
      met: password.length >= MIN_PASSWORD_LENGTH,
    },
    {
      id: "uppercase",
      label: "Contains an uppercase letter",
      met: /[A-Z]/.test(password),
    },
    {
      id: "lowercase",
      label: "Contains a lowercase letter",
      met: /[a-z]/.test(password),
    },
    {
      id: "number",
      label: "Contains a number",
      met: /\d/.test(password),
    },
    {
      id: "special",
      label: "Contains a special character",
      met: /[^A-Za-z0-9\s]/.test(password),
    },
    {
      id: "uncommon",
      label: "Is not a common password",
      met: password.length > 0 && !isCommonPassword(password),
    },
  ];
  const score = requirements.filter(({ met }) => met).length;
  const strength: PasswordStrength =
    score <= 1
      ? { id: "very-weak", label: "Very Weak", value: 20 }
      : score === 2
        ? { id: "weak", label: "Weak", value: 40 }
        : score === 3
          ? { id: "fair", label: "Fair", value: 60 }
          : score <= 5
            ? { id: "good", label: "Good", value: 80 }
            : { id: "strong", label: "Strong", value: 100 };

  return {
    isValid: requirements.every(({ met }) => met),
    requirements,
    strength,
  };
}
