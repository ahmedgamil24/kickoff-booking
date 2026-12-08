export type AdminBooking = {
  id: string;
  matchDate: string;
  status: string;
  maxPlayers: number;
  opensAt: string;
  closesAt: string;
  confirmedCount: number;
  waitingCount: number;
};

export type AdminBookingPlayer = {
  name: string;
  phone: string;
  status: "confirmed" | "waitlisted" | "cancelled";
  registeredAt: string;
};

export type AdminBookingDetails = {
  id: string;
  matchDate: string;
  status: string;
  maxPlayers: number;
  opensAt: string;
  closesAt: string;
  confirmedPlayers: AdminBookingPlayer[];
  waitingPlayers: AdminBookingPlayer[];
  cancelledPlayers: AdminBookingPlayer[];
};

export type BookingStats = {
  totalBookings: number;
  upcomingBookings: number;
  confirmedPlayers: number;
  waitingPlayers: number;
};

export type RegistrationSchedule = {
  matchDate: string;
  opensAt: string;
  closesAt: string;
  isRegistrationOpen: boolean;
  bookingStatus: string;
};
