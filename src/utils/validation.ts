export type PublicRegistrationErrors = {
  fullName: string | null;
  phone: string | null;
};

export function normalizePhoneNumber(phone: string): string {
  let normalized = phone.trim().replace(/[\s()-]/g, "");

  if (normalized.startsWith("+20")) {
    normalized = `0${normalized.slice(3)}`;
  } else if (/^20[0-9]{10}$/.test(normalized)) {
    normalized = `0${normalized.slice(2)}`;
  }

  return normalized;
}

export function validateFullName(fullName: string): boolean {
  const normalized = fullName.trim();
  return normalized.length >= 2 && normalized.length <= 100;
}

export function validatePhoneNumber(phone: string): boolean {
  const normalized = normalizePhoneNumber(phone);
  return /^01[0125][0-9]{8}$/.test(normalized);
}

export function validatePublicRegistration(
  fullName: string,
  phone: string,
): PublicRegistrationErrors {
  return {
    fullName: validateFullName(fullName) ? null : "validation.fullNameInvalid",
    phone: validatePhoneNumber(phone) ? null : "validation.phoneInvalid",
  };
}

export function validateAdminCredentials(email: string, password: string) {
  return {
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? null
      : "validation.emailInvalid",
    password: password.length >= 6 ? null : "validation.passwordInvalid",
  };
}
