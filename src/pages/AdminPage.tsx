import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  getAdminBookings,
  getAdminStats,
  getRegistrationSchedule,
  setRegistrationSchedule,
  setRegistrationStatus,
} from "../features/admin/services/adminService";
import {
  signInAdmin,
  signOutAdmin,
  getCurrentSession,
} from "../features/admin/services/authService";
import type { AdminBooking, BookingStats } from "../features/admin/types";
import { supabase } from "../lib/supabase";
import {
  AdminDashboardSkeleton,
  AdminSignInSkeleton,
} from "../components/shared/PageSkeletons";
import { toast } from "sonner";
import { getLocalizedToastError } from "../utils/toastMessages";
import { validateAdminCredentials } from "../utils/validation";

const defaultStats: BookingStats = {
  totalBookings: 0,
  upcomingBookings: 0,
  confirmedPlayers: 0,
  waitingPlayers: 0,
};

function toCairoDateTimeLocal(value: string | null | undefined): string {
  if (!value) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(value));

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function AdminPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] =
    useState<Awaited<ReturnType<typeof getCurrentSession>>>(null);
  const [stats, setStats] = useState<BookingStats>(defaultStats);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [scheduleMatchDate, setScheduleMatchDate] = useState("");
  const [scheduleOpensAt, setScheduleOpensAt] = useState("");
  const [scheduleClosesAt, setScheduleClosesAt] = useState("");
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [adminEmailTouched, setAdminEmailTouched] = useState(false);
  const [adminPasswordTouched, setAdminPasswordTouched] = useState(false);
  const adminCredentialErrors = validateAdminCredentials(email, password);

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      try {
        setLoading(true);
        const currentSession = await getCurrentSession();

        if (mounted) {
          setSession(currentSession);
        }
      } catch (err) {
        if (mounted) {
          toast.error(getLocalizedToastError(err, "toasts.sessionFailed"));
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadSession();

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    let mounted = true;

    async function loadDashboardData() {
      try {
        setLoadingData(true);

        const [nextBookings, nextStats, nextSchedule] = await Promise.all([
          getAdminBookings(),
          getAdminStats(),
          getRegistrationSchedule(),
        ]);

        if (mounted) {
          setBookings(nextBookings);
          setStats(nextStats);

          if (nextSchedule) {
            setScheduleMatchDate(nextSchedule.match_date);
            setScheduleOpensAt(toCairoDateTimeLocal(nextSchedule.opens_at));
            setScheduleClosesAt(toCairoDateTimeLocal(nextSchedule.closes_at));
            setIsRegistrationOpen(nextSchedule.is_registration_open);
          }
        }
      } catch (err) {
        if (mounted) {
          toast.error(getLocalizedToastError(err, "toasts.dashboardFailed"));
        }
      } finally {
        if (mounted) {
          setLoadingData(false);
        }
      }
    }

    loadDashboardData();

    return () => {
      mounted = false;
    };
  }, [session]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAdminEmailTouched(true);
    setAdminPasswordTouched(true);

    if (adminCredentialErrors.email || adminCredentialErrors.password) {
      toast.error(
        t(
          adminCredentialErrors.email
            ? "validation.emailInvalid"
            : "validation.passwordInvalid",
        ),
      );
      return;
    }

    setSubmitting(true);

    try {
      const data = await signInAdmin(email, password);
      setSession(data.session);
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.signInFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutAdmin();
      setSession(null);
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.signOutFailed"));
    }
  };

  const handleSaveSchedule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!scheduleMatchDate) {
      toast.error(t("validation.matchDateRequired"));
      return;
    }

    if (!scheduleOpensAt) {
      toast.error(t("validation.opensAtRequired"));
      return;
    }

    if (!scheduleClosesAt) {
      toast.error(t("validation.closesAtRequired"));
      return;
    }

    if (
      new Date(scheduleClosesAt).getTime() <=
      new Date(scheduleOpensAt).getTime()
    ) {
      toast.error(t("validation.closingTimeInvalid"));
      return;
    }

    setSavingSchedule(true);

    try {
      await setRegistrationSchedule(
        scheduleMatchDate,
        scheduleOpensAt,
        scheduleClosesAt,
      );
      toast.success(t("admin.scheduleSaved"));
      setIsRegistrationOpen(false);

      const nextSchedule = await getRegistrationSchedule();
      if (nextSchedule) {
        setScheduleMatchDate(nextSchedule.match_date);
        setScheduleOpensAt(toCairoDateTimeLocal(nextSchedule.opens_at));
        setScheduleClosesAt(toCairoDateTimeLocal(nextSchedule.closes_at));
        setIsRegistrationOpen(nextSchedule.is_registration_open);
      }
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.saveScheduleFailed"));
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleSetRegistrationStatus = async (isOpen: boolean) => {
    setSavingSchedule(true);

    try {
      await setRegistrationStatus(isOpen);
      setIsRegistrationOpen(isOpen);
      toast.success(
        isOpen ? t("admin.registrationOpened") : t("admin.registrationClosed"),
      );
    } catch (err) {
      toast.error(
        getLocalizedToastError(err, "toasts.updateRegistrationFailed"),
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  if (loading) {
    return <AdminSignInSkeleton />;
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-6">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/70 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/30">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t("admin.signInTitle")}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {t("admin.signInSubtitle")}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
              >
                {t("admin.email")}
              </label>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("admin.emailPlaceholder")}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400"
                required
                onBlur={() => setAdminEmailTouched(true)}
                aria-invalid={
                  adminEmailTouched && Boolean(adminCredentialErrors.email)
                }
              />
              <p className="mt-1 min-h-5 text-xs text-red-600 dark:text-red-400">
                {adminEmailTouched && adminCredentialErrors.email
                  ? t(adminCredentialErrors.email)
                  : ""}
              </p>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
              >
                {t("admin.password")}
              </label>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("admin.passwordPlaceholder")}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400"
                required
                onBlur={() => setAdminPasswordTouched(true)}
                aria-invalid={
                  adminPasswordTouched &&
                  Boolean(adminCredentialErrors.password)
                }
              />
              <p className="mt-1 min-h-5 text-xs text-red-600 dark:text-red-400">
                {adminPasswordTouched && adminCredentialErrors.password
                  ? t(adminCredentialErrors.password)
                  : ""}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
            >
              {submitting ? t("admin.signingIn") : t("admin.signIn")}
            </button>
          </form>
        </div>
      </main>
    );
  }

  if (loadingData) {
    return <AdminDashboardSkeleton />;
  }

  return (
    <main className="mx-auto max-w-6xl p-6 text-slate-900 dark:text-slate-100">
      <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-300">
            {t("header.brand")}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {t("admin.dashboardTitle")}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-xl cursor-pointer border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-950 dark:text-white"
        >
          {t("admin.signOut")}
        </button>
      </div>

      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("admin.upcomingBookings")}
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {stats.upcomingBookings}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("admin.confirmedPlayers")}
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-300">
            {stats.confirmedPlayers}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("admin.waitingList")}
          </p>
          <p className="mt-2 text-3xl font-bold text-amber-600 dark:text-amber-300">
            {stats.waitingPlayers}
          </p>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          {t("admin.bookingsTitle")}
        </h2>

        {bookings.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            {t("admin.noBookings")}
          </p>
        ) : (
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm text-slate-700 dark:divide-slate-700 dark:text-slate-300">
              <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <tr>
                  <th className="px-4 py-3">{t("admin.matchDate")}</th>
                  <th className="px-4 py-3">{t("admin.status")}</th>
                  <th className="px-4 py-3">{t("admin.maxPlayers")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className="px-4 py-3">{booking.matchDate}</td>
                    <td className="px-4 py-3">{booking.status}</td>
                    <td className="px-4 py-3">{booking.maxPlayers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {t("admin.scheduleTitle")}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("admin.scheduleSubtitle")}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveSchedule}
          className="mt-5 grid gap-4 md:grid-cols-3"
        >
          <div>
            <label
              htmlFor="schedule-match-date"
              className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
            >
              {t("admin.matchDate")}
            </label>
            <input
              id="schedule-match-date"
              type="date"
              value={scheduleMatchDate}
              onChange={(event) => setScheduleMatchDate(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>
          <div>
            <label
              htmlFor="schedule-opens-at"
              className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
            >
              {t("admin.opensAt")}
            </label>
            <input
              id="schedule-opens-at"
              type="datetime-local"
              value={scheduleOpensAt}
              onChange={(event) => setScheduleOpensAt(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>
          <div>
            <label
              htmlFor="schedule-closes-at"
              className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
            >
              {t("admin.closesAt")}
            </label>
            <input
              id="schedule-closes-at"
              type="datetime-local"
              value={scheduleClosesAt}
              onChange={(event) => setScheduleClosesAt(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>
          <div className="md:col-span-3 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={savingSchedule}
              className="rounded-xl cursor-pointer bg-emerald-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-60"
            >
              {savingSchedule
                ? t("admin.savingSchedule")
                : t("admin.saveSchedule")}
            </button>
            {isRegistrationOpen ? (
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => void handleSetRegistrationStatus(false)}
                className="rounded-xl cursor-pointer border border-slate-300 px-4 py-3 font-semibold dark:border-slate-600"
              >
                {t("admin.closeRegistration")}
              </button>
            ) : (
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => void handleSetRegistrationStatus(true)}
                className="rounded-xl cursor-pointer border border-emerald-500 px-4 py-3 font-semibold text-emerald-700 dark:text-emerald-300"
              >
                {t("admin.openRegistration")}
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
