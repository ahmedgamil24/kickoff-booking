# Kickoff – Football Booking Management System

## Project Specification & Implementation Instructions

Act as a Senior Full-Stack Software Engineer and Software Architect. Your responsibility is to help me design and implement a production-ready football booking management web application called **Kickoff**.

You must understand the business requirements, inspect the existing codebase, make sound technical decisions, and implement the application incrementally using clean, maintainable, and scalable code.

Do not treat this as a simple demo or tutorial project. It is a real application that will be used every week by a group of football players.

---

# 1. Project Overview

Kickoff is a football match booking management system designed to solve a recurring problem.

We organize a football match with a configurable number of confirmed players, limited to 1–50. Match dates, registration windows, and player capacity are configurable from the protected admin dashboard.

Currently, managing attendance manually through WhatsApp is inconvenient:

- Sometimes more people want to participate than the configured confirmed capacity.
- Sometimes fewer players confirm than the configured capacity.
- People cancel at the last minute.
- There is no reliable waiting list.
- Managing the final attendance list is time-consuming.

Kickoff will automate this entire process.

Players will access a public website, register for the upcoming match using their name and phone number, and receive a registration status.

The system must guarantee that no more than 12 players can have confirmed reservations at any given time.

---

# 2. Business Requirements

## Weekly Booking Schedule

The system operates on a recurring weekly schedule.

- Match day: Configurable.
- Registration opens: Configurable.
- Registration closes: Configurable.
- Maximum confirmed players: Configurable between 1 and 50.
- Timezone: Africa/Cairo.

Important:

- All scheduling and date calculations must respect the Africa/Cairo timezone.
- Do not assume the server timezone is Cairo.
- Handle daylight saving time changes correctly.
- Previous bookings must remain stored and accessible as historical records.

## Configurable Match and Registration Schedule

The admin dashboard may configure a match date and separate registration opening and closing times:

- Match date: selected from a calendar control.
- Registration opening date and time: stored in the Africa/Cairo timezone.
- Registration closing date and time: stored in the Africa/Cairo timezone.
- Manual registration state: open or closed.

The frontend must not calculate or enforce the schedule independently. Supabase stores the active schedule and every registration RPC validates:

- the schedule exists;
- registration is manually open;
- the current Cairo time is within the configured opening and closing window; and
- the target booking row exists and is open.

Admin-only RPC functions write the schedule to the database. Public users may only read approved schedule and booking summary fields.

The active schedule is stored in `public.registration_schedule` as a single-row configuration. The chosen match date creates or updates a row in `public.bookings`.

## Registration Process

Players can access the public booking page without creating an account.

Registration requires:

- Full name.
- Phone number.

Phone verification via SMS OTP is NOT required in the initial MVP.

Phone numbers must be normalized consistently before storage to avoid duplicate registrations caused by different formatting.

A player should be represented by one unique phone number across the application.

If a player has already registered for the same booking, the system must prevent duplicate registration.

## Booking Capacity

The maximum confirmed capacity is configurable by administrators from 1 to 50 players.

Registration behavior:

- Players within the configured capacity: Confirmed.
- Players beyond the configured capacity: Added to the waiting list.
- Waiting list order must follow registration timestamps (FIFO).

The system must never allow more confirmed players than the configured capacity, even when multiple users register simultaneously. Capacity changes must atomically rebalance confirmed and waitlisted registrations.

## Cancellation

Players must be able to cancel their reservations at any time.

When a confirmed player cancels:

1. Mark their registration as cancelled.
2. Automatically promote the first player in the waiting list.
3. Update the waiting list positions.
4. Broadcast the changes to connected users.

When a waitlisted player cancels, remove them from the waiting list without affecting confirmed players.

Cancellation and waiting-list promotion must be performed atomically.

Since players do not have accounts or OTP verification in the MVP, implement a secure cancellation mechanism.

Recommended approach:

- Generate a cryptographically secure random cancellation token on the server.
- Store only its hash in the database.
- Return the raw token only once to the registering client.
- Require the token to cancel the associated registration.
- Never use the phone number alone as authorization to cancel a booking.

The player should be able to retrieve their cancellation link or token after successful registration.

## Booking Closure

Registration is allowed only between the configured opening and closing times.

After the closing time:

- New registrations must be rejected.
- Existing confirmed and waitlisted registrations remain visible.
- Players can no longer cancel through the normal public flow.
- The admin can still manage registrations.

The backend must enforce opening and closing times. Do not rely only on frontend checks.

## Public Visibility

Anyone with the website link can access the booking page.

Public users can see:

- Match date.
- Booking status.
- Number of confirmed players.
- Available slots.
- Confirmed players' names.
- Waiting list'
