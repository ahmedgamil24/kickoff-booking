import i18n from "../i18n";

const exactMessages: Record<string, string> = {
  "Player already registered for this booking": "toasts.alreadyRegistered",
  "Registration is closed": "toasts.registrationClosed",
  "Registration is outside the configured time window":
    "toasts.registrationWindowClosed",
  "Registration schedule not configured": "toasts.scheduleNotConfigured",
  "Admin authentication required": "toasts.adminAuthRequired",
  "Full name is required": "toasts.fullNameRequired",
  "Phone number is invalid": "toasts.phoneInvalid",
  "Invalid login credentials": "toasts.invalidAdminCredentials",
};

export function getLocalizedToastError(
  error: unknown,
  fallbackKey = "common.somethingWentWrong",
): string {
  const message = error instanceof Error ? error.message : "";

  for (const [backendMessage, translationKey] of Object.entries(
    exactMessages,
  )) {
    if (message.includes(backendMessage)) {
      return i18n.t(translationKey);
    }
  }

  return i18n.t(fallbackKey);
}
