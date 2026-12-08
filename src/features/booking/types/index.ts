export type BookingStatus =
  | "scheduled"
  | "open"
  | "closed"
  | "completed"
  | "cancelled";
export type RegistrationStatus = "confirmed" | "waitlisted" | "cancelled";

export type BookingSummary = {
  id: string;
  matchDate: string;
  maxPlayers: number;
  status: BookingStatus;
  confirmedCount: number;
  waitingCount: number;
  isOpen: boolean;
  opensAt: string | null;
  closesAt: string | null;
  isRegistrationOpen: boolean;
  confirmedPlayers: PublicPlayer[];
  waitingPlayers: PublicPlayer[];
};

export type BookingRegistration = {
  id: string;
  bookingId: string;
  playerId: string;
  status: RegistrationStatus;
  createdAt: string;
  cancelledAt: string | null;
};

export type PublicPlayer = {
  name: string;
  phone: string;
};
