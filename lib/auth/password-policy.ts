export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordRequirement = {
  label: string;
  passed: boolean;
};

export function getPasswordRequirements(value: string): PasswordRequirement[] {
  return [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, passed: value.length >= PASSWORD_MIN_LENGTH },
    { label: "One uppercase letter (A–Z)", passed: /[A-Z]/.test(value) },
    { label: "One lowercase letter (a–z)", passed: /[a-z]/.test(value) },
    { label: "One number (0–9)", passed: /[0-9]/.test(value) },
    { label: "One special symbol", passed: /[^A-Za-z0-9]/.test(value) },
  ];
}

export function getPasswordPolicyError(value: string): string {
  if (value.length < PASSWORD_MIN_LENGTH || value.length > PASSWORD_MAX_LENGTH) {
    return `Use a password between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`;
  }
  const failed = getPasswordRequirements(value).find((requirement) => !requirement.passed);
  if (!failed) return "";
  return `Add ${failed.label.toLowerCase()}.`;
}

export function getPasswordStrength(value: string): {
  score: number;
  label: "Not started" | "Weak" | "Fair" | "Good" | "Strong";
} {
  const score = getPasswordRequirements(value).filter((requirement) => requirement.passed).length;
  const label = score === 0 ? "Not started" : score <= 2 ? "Weak" : score === 3 ? "Fair" : score === 4 ? "Good" : "Strong";
  return { score, label };
}
