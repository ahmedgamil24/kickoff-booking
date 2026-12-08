import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  getAdminBookings,
  getAdminBookingDetails,
  getAdminStats,
  getRegistrationSchedule,
  setRegistrationSchedule,
  setRegistrationStatus,
  softDeleteAdminBooking,
  updateAdminBooking,
} from "../features/admin/services/adminService";
import {
  signInAdmin,
  signOutAdmin,
  getCurrentSession,
} from "../features/admin/services/authService";
import type {
  AdminBooking,
  AdminBookingDetails,
  BookingStats,
} from "../features/admin/types";
import { supabase } from "../lib/supabase";
import {
  AdminDashboardSkeleton,
  AdminSignInSkeleton,
} from "../components/shared/PageSkeletons";
import { toast } from "sonner";
import { getLocalizedToastError } from "../utils/toastMessages";
import { validateAdminCredentials } from "../utils/validation";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeft, Eye, Pencil, Trash2, X } from "lucide-react";
import { formatCairoDateTime } from "../lib/date";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";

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
  const [scheduleMaxPlayers, setScheduleMaxPlayers] = useState(12);
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [adminEmailTouched, setAdminEmailTouched] = useState(false);
  const [adminPasswordTouched, setAdminPasswordTouched] = useState(false);
  const adminCredentialErrors = validateAdminCredentials(email, password);
  const [bookingModal, setBookingModal] = useState<
    "view" | "edit" | "delete" | null
  >(null);
  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(
    null,
  );
  const [bookingDetails, setBookingDetails] =
    useState<AdminBookingDetails | null>(null);
  const [editingMatchDate, setEditingMatchDate] = useState("");
  const [editingOpensAt, setEditingOpensAt] = useState("");
  const [editingClosesAt, setEditingClosesAt] = useState("");
  const [editingMaxPlayers, setEditingMaxPlayers] = useState(12);
  const [editingStatus, setEditingStatus] = useState<
    "scheduled" | "open" | "closed" | "completed" | "cancelled"
  >("scheduled");
  const [bookingActionLoading, setBookingActionLoading] = useState(false);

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
            setScheduleMaxPlayers(nextSchedule.max_players ?? 12);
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

    if (
      !Number.isInteger(scheduleMaxPlayers) ||
      scheduleMaxPlayers < 1 ||
      scheduleMaxPlayers > 50
    ) {
      toast.error(t("admin.capacityInvalid"));
      return;
    }

    setSavingSchedule(true);

    try {
      await setRegistrationSchedule(
        scheduleMatchDate,
        scheduleOpensAt,
        scheduleClosesAt,
        scheduleMaxPlayers,
      );
      toast.success(t("admin.scheduleSaved"));
      setIsRegistrationOpen(false);

      const nextSchedule = await getRegistrationSchedule();
      if (nextSchedule) {
        setScheduleMatchDate(nextSchedule.match_date);
        setScheduleOpensAt(toCairoDateTimeLocal(nextSchedule.opens_at));
        setScheduleClosesAt(toCairoDateTimeLocal(nextSchedule.closes_at));
        setIsRegistrationOpen(nextSchedule.is_registration_open);
        setScheduleMaxPlayers(nextSchedule.max_players ?? 12);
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

  const closeBookingModal = () => {
    setBookingModal(null);
    setSelectedBooking(null);
    setBookingDetails(null);
  };

  const refreshBookingData = async () => {
    const [nextBookings, nextStats] = await Promise.all([
      getAdminBookings(),
      getAdminStats(),
    ]);
    setBookings(nextBookings);
    setStats(nextStats);
  };

  const openBookingView = async (booking: AdminBooking) => {
    setSelectedBooking(booking);
    setBookingModal("view");
    setBookingActionLoading(true);

    try {
      setBookingDetails(await getAdminBookingDetails(booking.id));
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.loadBookingFailed"));
      closeBookingModal();
    } finally {
      setBookingActionLoading(false);
    }
  };

  const openBookingEdit = async (booking: AdminBooking) => {
    setSelectedBooking(booking);
    setBookingModal("edit");
    setBookingActionLoading(true);

    try {
      const details = await getAdminBookingDetails(booking.id);
      setBookingDetails(details);
      setEditingMatchDate(details.matchDate);
      setEditingOpensAt(toCairoDateTimeLocal(details.opensAt));
      setEditingClosesAt(toCairoDateTimeLocal(details.closesAt));
      setEditingMaxPlayers(details.maxPlayers);
      setEditingStatus(details.status as typeof editingStatus);
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.loadBookingFailed"));
      closeBookingModal();
    } finally {
      setBookingActionLoading(false);
    }
  };

  const openBookingDelete = (booking: AdminBooking) => {
    setSelectedBooking(booking);
    setBookingDetails(null);
    setBookingModal("delete");
  };

  const handleUpdateBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedBooking) return;

    if (!editingMatchDate || !editingOpensAt || !editingClosesAt) {
      toast.error(t("validation.matchDateRequired"));
      return;
    }

    if (
      new Date(editingClosesAt).getTime() <= new Date(editingOpensAt).getTime()
    ) {
      toast.error(t("validation.closingTimeInvalid"));
      return;
    }

    if (
      !Number.isInteger(editingMaxPlayers) ||
      editingMaxPlayers < 1 ||
      editingMaxPlayers > 50
    ) {
      toast.error(t("admin.capacityInvalid"));
      return;
    }

    setBookingActionLoading(true);
    try {
      await updateAdminBooking(selectedBooking.id, {
        matchDate: editingMatchDate,
        opensAt: editingOpensAt,
        closesAt: editingClosesAt,
        maxPlayers: editingMaxPlayers,
        status: editingStatus,
      });
      await refreshBookingData();
      toast.success(t("admin.bookingUpdated"));
      closeBookingModal();
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.updateBookingFailed"));
    } finally {
      setBookingActionLoading(false);
    }
  };

  const handleDeleteBooking = async () => {
    if (!selectedBooking) return;

    setBookingActionLoading(true);
    try {
      await softDeleteAdminBooking(selectedBooking.id);
      await refreshBookingData();
      toast.success(t("admin.bookingDeleted"));
      closeBookingModal();
    } catch (err) {
      toast.error(getLocalizedToastError(err, "toasts.deleteBookingFailed"));
    } finally {
      setBookingActionLoading(false);
    }
  };

  if (loading) {
    return <AdminSignInSkeleton />;
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-6">
        <div className="w-full">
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

          <Link
            to="/"
            className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
          >
            <ArrowLeft className="size-4" />
            {t("admin.backToHome")}
          </Link>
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

      <section className="mt-8">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          {t("admin.bookingsTitle")}
        </h2>

        {bookings.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            {t("admin.noBookings")}
          </p>
        ) : (
          <TableContainer className="mt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[18%]">
                    {t("admin.matchDate")}
                  </TableHead>
                  <TableHead className="w-[14%]">{t("admin.status")}</TableHead>
                  <TableHead className="w-[18%]">
                    {t("admin.confirmedPlayers")}
                  </TableHead>
                  <TableHead className="w-[16%]">
                    {t("admin.waitingList")}
                  </TableHead>
                  <TableHead className="w-[14%]">
                    {t("admin.maxPlayers")}
                  </TableHead>
                  <TableHead className="w-[20%] text-right">
                    {t("admin.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell>{booking.matchDate}</TableCell>
                    <TableCell>{booking.status}</TableCell>
                    <TableCell>{booking.confirmedCount}</TableCell>
                    <TableCell>{booking.waitingCount}</TableCell>
                    <TableCell>{booking.maxPlayers}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => void openBookingView(booking)}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                          title={t("admin.viewBooking")}
                          aria-label={t("admin.viewBooking")}
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void openBookingEdit(booking)}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                          title={t("admin.editBooking")}
                          aria-label={t("admin.editBooking")}
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openBookingDelete(booking)}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
                          title={t("admin.deleteBooking")}
                          aria-label={t("admin.deleteBooking")}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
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
          <div>
            <label
              htmlFor="schedule-max-players"
              className="mb-2 block text-sm text-slate-600 dark:text-slate-300"
            >
              {t("admin.maxPlayers")}
            </label>
            <input
              id="schedule-max-players"
              type="number"
              min={1}
              max={50}
              value={scheduleMaxPlayers}
              onChange={(event) => setScheduleMaxPlayers(+event.target.value)}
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

      <Dialog.Root
        open={bookingModal !== null}
        onOpenChange={(open) => {
          if (!open) closeBookingModal();
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm" />
          <Dialog.Viewport className="fixed inset-0 z-50 grid place-items-center p-4">
            <Dialog.Popup className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Dialog.Title className="text-xl font-semibold text-slate-900 dark:text-white">
                    {bookingModal === "view"
                      ? t("admin.bookingDetails")
                      : bookingModal === "edit"
                        ? t("admin.editBooking")
                        : t("admin.deleteBookingTitle")}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {bookingModal === "view"
                      ? t("admin.bookingDetailsSubtitle")
                      : bookingModal === "edit"
                        ? t("admin.editBookingSubtitle")
                        : t("admin.deleteBookingDescription")}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                  aria-label={t("admin.cancel")}
                >
                  <X className="size-4" />
                </Dialog.Close>
              </div>

              {bookingModal === "view" ? (
                bookingActionLoading ? (
                  <p className="mt-6 text-sm text-slate-500">
                    {t("common.loading")}
                  </p>
                ) : bookingDetails ? (
                  <div className="mt-6 space-y-5">
                    <dl className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-700">
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">
                          {t("admin.bookingId")}
                        </dt>
                        <dd className="mt-1 break-all font-mono text-xs font-medium">
                          {bookingDetails.id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.matchDate")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {formatCairoDateTime(
                            `${bookingDetails.matchDate}T12:00:00`,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.status")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {bookingDetails.status}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.maxPlayers")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {bookingDetails.maxPlayers}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.confirmedPlayers")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {bookingDetails.confirmedPlayers.length}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.waitingList")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {bookingDetails.waitingPlayers.length}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.opensAt")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {formatCairoDateTime(bookingDetails.opensAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("admin.closesAt")}
                        </dt>
                        <dd className="mt-1 font-medium">
                          {formatCairoDateTime(bookingDetails.closesAt)}
                        </dd>
                      </div>
                    </dl>

                    {(
                      [
                        [
                          t("admin.confirmedPlayersList"),
                          bookingDetails.confirmedPlayers,
                        ],
                        [
                          t("admin.waitingPlayersList"),
                          bookingDetails.waitingPlayers,
                        ],
                        [
                          t("admin.cancelledPlayersList"),
                          bookingDetails.cancelledPlayers,
                        ],
                      ] as const
                    ).map(([label, players]) => (
                      <div key={label}>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          {label}
                        </h3>
                        {players.length ? (
                          <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-2">
                            {players.map((player, index) => (
                              <li
                                key={`${player.name}-${index}`}
                                className="grid gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm sm:grid-cols-[1fr_auto] dark:border-slate-700"
                              >
                                <div>
                                  <p className="font-medium">
                                    {index + 1}. {player.name}
                                  </p>
                                  <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                                    {player.phone}
                                  </p>
                                </div>
                                <p className="text-xs text-slate-500 sm:text-right dark:text-slate-400">
                                  {t("admin.registeredAt")}:{" "}
                                  {formatCairoDateTime(player.registeredAt)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-slate-500">
                            {t("admin.noPlayers")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null
              ) : null}

              {bookingModal === "edit" ? (
                bookingActionLoading ? (
                  <p className="mt-6 text-sm text-slate-500">
                    {t("common.loading")}
                  </p>
                ) : (
                  <form
                    onSubmit={handleUpdateBooking}
                    className="mt-6 grid gap-4 sm:grid-cols-2"
                  >
                    <div>
                      <label
                        htmlFor="edit-match-date"
                        className="mb-2 block text-sm"
                      >
                        {t("admin.matchDate")}
                      </label>
                      <input
                        id="edit-match-date"
                        type="date"
                        value={editingMatchDate}
                        onChange={(event) =>
                          setEditingMatchDate(event.target.value)
                        }
                        required
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-status"
                        className="mb-2 block text-sm"
                      >
                        {t("admin.status")}
                      </label>
                      <select
                        id="edit-status"
                        value={editingStatus}
                        onChange={(event) =>
                          setEditingStatus(
                            event.target.value as typeof editingStatus,
                          )
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                      >
                        <option value="scheduled">scheduled</option>
                        <option value="open">open</option>
                        <option value="closed">closed</option>
                        <option value="completed">completed</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="edit-opens-at"
                        className="mb-2 block text-sm"
                      >
                        {t("admin.opensAt")}
                      </label>
                      <input
                        id="edit-opens-at"
                        type="datetime-local"
                        value={editingOpensAt}
                        onChange={(event) =>
                          setEditingOpensAt(event.target.value)
                        }
                        required
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-closes-at"
                        className="mb-2 block text-sm"
                      >
                        {t("admin.closesAt")}
                      </label>
                      <input
                        id="edit-closes-at"
                        type="datetime-local"
                        value={editingClosesAt}
                        onChange={(event) =>
                          setEditingClosesAt(event.target.value)
                        }
                        required
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-max-players"
                        className="mb-2 block text-sm"
                      >
                        {t("admin.maxPlayers")}
                      </label>
                      <input
                        id="edit-max-players"
                        type="number"
                        min={1}
                        max={50}
                        value={editingMaxPlayers}
                        onChange={(event) =>
                          setEditingMaxPlayers(+event.target.value)
                        }
                        required
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-950"
                      />
                    </div>
                    <div className="flex items-end justify-end gap-2 sm:col-span-2">
                      <Dialog.Close className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 font-medium dark:border-slate-600">
                        {t("admin.cancel")}
                      </Dialog.Close>
                      <button
                        type="submit"
                        disabled={bookingActionLoading}
                        className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60"
                      >
                        {t("admin.saveChanges")}
                      </button>
                    </div>
                  </form>
                )
              ) : null}

              {bookingModal === "delete" ? (
                <div className="mt-6">
                  {selectedBooking ? (
                    <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                      {t("admin.deleteBookingConfirmDate", {
                        date: selectedBooking.matchDate,
                      })}
                    </p>
                  ) : null}
                  <div className="flex justify-end gap-2">
                    <Dialog.Close className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 font-medium dark:border-slate-600">
                      {t("admin.cancel")}
                    </Dialog.Close>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBooking()}
                      disabled={bookingActionLoading}
                      className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
                    >
                      {t("admin.confirmDelete")}
                    </button>
                  </div>
                </div>
              ) : null}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}
