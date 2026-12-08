import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BookingPageSkeleton } from "../components/shared/PageSkeletons";
import { useBookingFlow } from "../features/booking/hooks/useBookingFlow";
import {
  getPublicBookingDetails,
  registerPlayer,
} from "../features/booking/services/bookingService";
import {
  MAX_CONFIRMED_PLAYERS,
  getAvailableSpots,
} from "../features/booking/utils/bookingRules";
import type { BookingSummary } from "../features/booking/types";
import { getLocalizedToastError } from "../utils/toastMessages";
import { normalizePhoneNumber } from "../utils/validation";

export function BookingPage() {
  const { t } = useTranslation();
  const { state, errors, setFullName, setPhone, setSubmitted } =
    useBookingFlow();
  const [booking, setBooking] = useState<BookingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fullNameTouched, setFullNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function loadBooking() {
      try {
        setLoading(true);
        const summary = await getPublicBookingDetails();

        if (isActive) {
          setBooking(summary);
        }
      } catch (err) {
        if (isActive) {
          toast.error(getLocalizedToastError(err, "toasts.loadBookingFailed"));
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    loadBooking();

    return () => {
      isActive = false;
    };
  }, []);

  const confirmedPlayers = booking?.confirmedCount ?? 0;
  const waitingPlayers = booking?.waitingCount ?? 0;
  const availableSpots = getAvailableSpots(
    confirmedPlayers,
    booking?.maxPlayers ?? MAX_CONFIRMED_PLAYERS,
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!booking?.isOpen) {
      toast.error(t("booking.registrationClosed"));
      return;
    }

    setFullNameTouched(true);
    setPhoneTouched(true);

    if (!state.isFormValid) {
      toast.error(
        t(
          errors.fullName
            ? "validation.fullNameInvalid"
            : "validation.phoneInvalid",
        ),
      );
      return;
    }

    setSubmitting(true);

    try {
      const result = await registerPlayer({
        fullName: state.fullName.trim(),
        phone: normalizePhoneNumber(state.phone),
      });

      setSubmitted(true);
      toast.success(
        result.status === "confirmed"
          ? t("booking.successConfirmed")
          : t("booking.successWaiting"),
      );

      const refreshed = await getPublicBookingDetails();
      setBooking(refreshed);
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.registrationFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <BookingPageSkeleton />;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-6 text-slate-900 dark:text-slate-50">
      <header className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 shadow-lg shadow-emerald-200/60 dark:border-emerald-700/40 dark:bg-emerald-950/70 dark:shadow-emerald-950/40">
        <p className="text-sm uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-300">
          {t("header.brand")}
        </p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
          {t("booking.headerTitle")}
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-slate-600 dark:text-emerald-100/85">
          {t("booking.headerSubtitle")}
        </p>
        <p className="mt-4 w-fit rounded-full bg-white/70 px-3 py-1 text-sm font-medium text-slate-700 dark:bg-slate-950/50 dark:text-slate-200">
          {booking?.isOpen
            ? t("booking.registrationOpen")
            : t("booking.registrationClosed")}
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 md:gap-6">
        <div className="max-h-44 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("booking.confirmed")}
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-300">
            {confirmedPlayers} / {booking?.maxPlayers ?? MAX_CONFIRMED_PLAYERS}
          </p>
          {booking?.confirmedPlayers.length ? (
            <ul className="mt-4 max-h-17 space-y-2 overflow-y-auto overscroll-y-auto border-t border-slate-100 pt-3 pr-2 text-sm scrollbar-thin dark:border-slate-800">
              {booking.confirmedPlayers.map((player, index) => (
                <li
                  key={`${player.name}-${index}`}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {player.name}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {player.phone}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="max-h-44 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("booking.availableSpots")}
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {availableSpots}
          </p>
        </div>
        <div className="max-h-44 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:col-span-2 md:col-span-1">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("booking.waitingList")}
          </p>
          <p className="mt-2 text-3xl font-bold text-amber-600 dark:text-amber-300">
            {waitingPlayers}
          </p>
          {booking?.waitingPlayers.length ? (
            <ol className="mt-4 max-h-17 space-y-2 overflow-y-auto overscroll-y-auto border-t border-slate-100 pt-3 pr-2 text-sm scrollbar-thin dark:border-slate-800">
              {booking.waitingPlayers.map((player, index) => (
                <li
                  key={`${player.name}-${index}`}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {index + 1}. {player.name}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {player.phone}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/30"
        >
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            {t("booking.registerTitle")}
          </h2>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="fullName"
                className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
              >
                {t("booking.fullName")}
              </label>
              <input
                id="fullName"
                value={state.fullName}
                onChange={(event) => setFullName(event.target.value)}
                onBlur={() => setFullNameTouched(true)}
                required
                minLength={2}
                maxLength={100}
                aria-invalid={fullNameTouched && Boolean(errors.fullName)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 aria-invalid:border-red-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400"
                placeholder={t("booking.fullNamePlaceholder")}
              />
              <p className="mt-1 min-h-5 text-xs text-red-600 dark:text-red-400">
                {fullNameTouched && errors.fullName ? t(errors.fullName) : ""}
              </p>
            </div>

            <div>
              <label
                htmlFor="phone"
                className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
              >
                {t("booking.phoneNumber")}
              </label>
              <input
                id="phone"
                value={state.phone}
                onChange={(event) => setPhone(event.target.value)}
                onBlur={() => setPhoneTouched(true)}
                required
                inputMode="tel"
                minLength={7}
                maxLength={18}
                aria-invalid={phoneTouched && Boolean(errors.phone)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 aria-invalid:border-red-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400"
                placeholder={t("booking.phonePlaceholder")}
              />
              <p className="mt-1 min-h-5 text-xs text-red-600 dark:text-red-400">
                {phoneTouched && errors.phone ? t(errors.phone) : ""}
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={!booking?.isOpen || !state.isFormValid || submitting}
            className="mt-6 cursor-pointer w-full rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
          >
            {t("booking.registerNow")}
          </button>
        </form>

        <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            {t("booking.overviewTitle")}
          </h3>

          <ul className="mt-5 space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <li>
              • {t("booking.matchDateLabel")}: {booking?.matchDate || "—"}
            </li>
            <li>
              • {t("booking.openWindow")}:{" "}
              {booking?.opensAt
                ? new Date(booking.opensAt).toLocaleString()
                : "—"}
            </li>
            <li>
              • {t("booking.closeWindow")}:{" "}
              {booking?.closesAt
                ? new Date(booking.closesAt).toLocaleString()
                : "—"}
            </li>
            <li>
              • {t("booking.capacity")}:{" "}
              {booking?.maxPlayers ?? MAX_CONFIRMED_PLAYERS}{" "}
              {t("booking.capacityValue")}
            </li>
            <li>
              • {t("booking.safety")}: {t("booking.safetyValue")}
            </li>
          </ul>
        </aside>
      </section>
    </main>
  );
}
