import { supabase } from "../../../lib/supabase";
import type {
  AdminBooking,
  AdminBookingDetails,
  BookingStats,
} from "../types";

type AdminBookingRow = {
  id: string;
  match_date: string;
  status: string;
  max_players: number;
  opens_at: string;
  closes_at: string;
  confirmed_count: number;
  waiting_count: number;
};

export async function getAdminBookings(): Promise<AdminBooking[]> {
  await ensureAuthenticatedSession();

  const { data, error } = await supabase.rpc("get_admin_bookings");

  if (error) {
    throw new Error(error.message);
  }

  return ((data as AdminBookingRow[] | null) ?? []).map((row) => ({
    id: row.id,
    matchDate: row.match_date,
    status: row.status,
    maxPlayers: row.max_players,
    opensAt: row.opens_at,
    closesAt: row.closes_at,
    confirmedCount: Number(row.confirmed_count ?? 0),
    waitingCount: Number(row.waiting_count ?? 0),
  }));
}

export async function getAdminStats(): Promise<BookingStats> {
  await ensureAuthenticatedSession();

  const { data, error } = await supabase.rpc("get_admin_dashboard_stats");

  if (error) {
    throw new Error(error.message);
  }

  const stats = data?.[0] ?? null;

  return {
    totalBookings: Number(stats?.total_bookings ?? 0),
    upcomingBookings: Number(stats?.upcoming_bookings ?? 0),
    confirmedPlayers: Number(stats?.confirmed_players ?? 0),
    waitingPlayers: Number(stats?.waiting_players ?? 0),
  };
}

export async function getAdminBookingDetails(
  bookingId: string,
): Promise<AdminBookingDetails> {
  await ensureAuthenticatedSession();

  const { data, error } = await supabase.rpc("get_admin_booking_details", {
    p_booking_id: bookingId,
  });

  if (error) {
    throw new Error(error.message);
  }

  const payload = Array.isArray(data) ? data[0] : data;
  if (!payload) {
    throw new Error("Booking not found");
  }

  return {
    id: payload.id,
    matchDate: payload.match_date,
    status: payload.status,
    maxPlayers: Number(payload.max_players),
    opensAt: payload.opens_at,
    closesAt: payload.closes_at,
    confirmedPlayers: payload.confirmed_players ?? [],
    waitingPlayers: payload.waiting_players ?? [],
    cancelledPlayers: payload.cancelled_players ?? [],
  };
}

export type UpdateAdminBookingInput = {
  matchDate: string;
  opensAt: string;
  closesAt: string;
  maxPlayers: number;
  status: "scheduled" | "open" | "closed" | "completed" | "cancelled";
};

export async function updateAdminBooking(
  bookingId: string,
  input: UpdateAdminBookingInput,
): Promise<void> {
  await ensureAuthenticatedSession();

  const { error } = await supabase.rpc("update_admin_booking", {
    p_booking_id: bookingId,
    p_match_date: input.matchDate,
    p_opens_at: input.opensAt,
    p_closes_at: input.closesAt,
    p_max_players: input.maxPlayers,
    p_status: input.status,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function softDeleteAdminBooking(
  bookingId: string,
): Promise<void> {
  await ensureAuthenticatedSession();

  const { error } = await supabase.rpc("soft_delete_admin_booking", {
    p_booking_id: bookingId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export type RegistrationScheduleRow = {
  match_date: string;
  opens_at: string;
  closes_at: string;
  is_registration_open: boolean;
  booking_status: string;
  max_players: number;
};

export async function getRegistrationSchedule(): Promise<RegistrationScheduleRow | null> {
  await ensureAuthenticatedSession();

  const { data, error } = await supabase.rpc("get_registration_schedule");

  if (error) {
    throw new Error(error.message);
  }

  const schedule = Array.isArray(data) ? data[0] : data;
  return (schedule as RegistrationScheduleRow | null) ?? null;
}

export async function setRegistrationSchedule(
  matchDate: string,
  opensAt: string,
  closesAt: string,
  maxPlayers: number,
): Promise<void> {
  await ensureAuthenticatedSession();

  const { error } = await supabase.rpc("set_registration_schedule", {
    p_match_date: matchDate,
    p_opens_at: opensAt,
    p_closes_at: closesAt,
    p_max_players: maxPlayers,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function setRegistrationStatus(isOpen: boolean): Promise<void> {
  await ensureAuthenticatedSession();

  const { error } = await supabase.rpc("set_registration_status", {
    p_is_open: isOpen,
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function ensureAuthenticatedSession(): Promise<void> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw new Error(error.message);
  }

  if (!data.session) {
    throw new Error("Admin authentication required");
  }

  const expiresAt = data.session.expires_at;
  if (expiresAt && expiresAt * 1000 <= Date.now()) {
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) {
      throw new Error("Admin authentication required");
    }
  }
}
