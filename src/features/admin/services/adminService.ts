import { supabase } from "../../../lib/supabase";
import type { AdminBooking, BookingStats } from "../types";

type AdminBookingRow = {
  id: string;
  match_date: string;
  status: string;
  max_players: number;
};

export async function getAdminBookings(): Promise<AdminBooking[]> {
  const { data, error } = await supabase.rpc("get_admin_bookings");

  if (error) {
    throw new Error(error.message);
  }

  return ((data as AdminBookingRow[] | null) ?? []).map((row) => ({
    id: row.id,
    matchDate: row.match_date,
    status: row.status,
    maxPlayers: row.max_players,
  }));
}

export async function getAdminStats(): Promise<BookingStats> {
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

export type RegistrationScheduleRow = {
  match_date: string;
  opens_at: string;
  closes_at: string;
  is_registration_open: boolean;
  booking_status: string;
};

export async function getRegistrationSchedule(): Promise<RegistrationScheduleRow | null> {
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
): Promise<void> {
  const { error } = await supabase.rpc("set_registration_schedule", {
    p_match_date: matchDate,
    p_opens_at: opensAt,
    p_closes_at: closesAt,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function setRegistrationStatus(isOpen: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_registration_status", {
    p_is_open: isOpen,
  });

  if (error) {
    throw new Error(error.message);
  }
}
