create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'booking_status') then
    create type public.booking_status as enum ('scheduled', 'open', 'closed', 'completed', 'cancelled');
  end if;

  if not exists (select 1 from pg_type where typname = 'registration_status') then
    create type public.registration_status as enum ('confirmed', 'waitlisted', 'cancelled');
  end if;
end $$;

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null unique,
  created_at timestamptz not null default now(),
  constraint players_full_name_nonempty check (length(trim(full_name)) > 0),
  constraint players_phone_nonempty check (length(trim(phone)) > 0)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  match_date date not null unique,
  max_players integer not null default 12,
  status booking_status not null default 'scheduled',
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint bookings_max_players check (max_players > 0),
  constraint bookings_time_window check (closes_at > opens_at)
);

create table if not exists public.booking_registrations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  status registration_status not null default 'confirmed',
  cancellation_token_hash text,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  unique (booking_id, player_id),
  constraint registrations_status_valid check (status in ('confirmed', 'waitlisted', 'cancelled'))
);

-- Configurable match and registration schedule
create table if not exists public.registration_schedule (
  id smallint primary key default 1,
  match_date date not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  is_registration_open boolean not null default false,
  max_players integer not null default 12,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint registration_schedule_single_row check (id = 1),
  constraint registration_schedule_time_window check (closes_at > opens_at),
  constraint registration_schedule_max_players check (max_players between 1 and 50)
);

-- Required for databases where registration_schedule already exists without capacity.
alter table public.registration_schedule
  add column if not exists max_players integer not null default 12;

alter table public.registration_schedule
  drop constraint if exists registration_schedule_max_players;

alter table public.registration_schedule
  add constraint registration_schedule_max_players
  check (max_players between 1 and 50);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(
    auth.uid() is not null
    and (
      exists (
        select 1
        from public.admin_users au
        where au.user_id = auth.uid()
      )
      or coalesce((auth.jwt() -> 'app_metadata' ->> 'admin')::boolean, false)
    ),
    false
  );
$$;

create index if not exists idx_bookings_match_date on public.bookings(match_date);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_booking_registrations_booking_status on public.booking_registrations(booking_id, status);
create index if not exists idx_booking_registrations_player on public.booking_registrations(player_id);

alter table public.players enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_registrations enable row level security;
alter table public.registration_schedule enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "public_view_booking_summaries" on public.bookings;
drop policy if exists "public_block_booking_modifications" on public.bookings;
drop policy if exists "public_block_player_queries" on public.players;
drop policy if exists "public_block_player_modifications" on public.players;
drop policy if exists "public_block_registration_queries" on public.booking_registrations;
drop policy if exists "public_block_registration_modifications" on public.booking_registrations;
drop policy if exists "admin_view_bookings" on public.bookings;
drop policy if exists "admin_view_registrations" on public.booking_registrations;
drop policy if exists "public_block_registration_schedule" on public.registration_schedule;
drop policy if exists "admin_manage_registration_schedule" on public.registration_schedule;
drop policy if exists "admin_users_no_direct_access" on public.admin_users;

create policy "public_view_booking_summaries"
on public.bookings
for select
using (true);

create policy "public_block_booking_modifications"
on public.bookings
for all
using (false)
with check (false);

create policy "public_block_player_queries"
on public.players
for select
using (false);

create policy "public_block_player_modifications"
on public.players
for all
using (false)
with check (false);

create policy "public_block_registration_queries"
on public.booking_registrations
for select
using (false);

create policy "public_block_registration_modifications"
on public.booking_registrations
for all
using (false)
with check (false);

create policy "admin_view_bookings"
on public.bookings
for select
using (public.is_admin());

create policy "admin_view_registrations"
on public.booking_registrations
for select
using (public.is_admin());

create policy "public_block_registration_schedule"
  on public.registration_schedule
  for all
  using (false)
  with check (false);

create policy "admin_users_no_direct_access"
  on public.admin_users
  for all
  using (false)
  with check (false);

-- Seed an initial schedule. Admins can change it from the dashboard.
insert into public.registration_schedule (
  id, match_date, opens_at, closes_at, is_registration_open, max_players
)
select
  1,
  local_date + ((5 - extract(dow from local_date)::int + 7) % 7)::int,
  make_timestamptz(extract(year from (local_date + 1))::int, extract(month from (local_date + 1))::int, extract(day from (local_date + 1))::int, 0, 0, 0, 'Africa/Cairo'),
  make_timestamptz(extract(year from (local_date + 5))::int, extract(month from (local_date + 5))::int, extract(day from (local_date + 5))::int, 12, 0, 0, 'Africa/Cairo'),
  false,
  12
from (
  select (timezone('Africa/Cairo', now()))::date as local_date
) seed
on conflict (id) do nothing;

insert into public.bookings (match_date, max_players, status, opens_at, closes_at)
select rs.match_date, rs.max_players, 'scheduled', rs.opens_at, rs.closes_at
from public.registration_schedule rs
where rs.id = 1
on conflict (match_date) do nothing;

create or replace function public.get_upcoming_match_date()
returns date
language sql
stable
set search_path = public
as $$
  select coalesce(
    (select rs.match_date from public.registration_schedule rs where rs.id = 1),
    ((timezone('Africa/Cairo', now()))::date + 1)
  );
$$;

-- Dynamic schedule and capacity

drop function if exists public.get_registration_schedule();

create or replace function public.get_registration_schedule()
returns table (
  id smallint,
  match_date date,
  opens_at timestamptz,
  closes_at timestamptz,
  is_registration_open boolean,
  booking_status booking_status,
  max_players integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    rs.id,
    rs.match_date,
    rs.opens_at,
    rs.closes_at,
    rs.is_registration_open,
    coalesce(b.status, 'scheduled'::booking_status),
    rs.max_players
  from public.registration_schedule rs
  left join public.bookings b on b.match_date = rs.match_date
  where rs.id = 1;
$$;

drop function if exists public.set_registration_schedule(date, text, text, integer);

create or replace function public.set_registration_schedule(
  p_match_date date,
  p_opens_at text,
  p_closes_at text,
  p_max_players integer
)
returns public.registration_schedule
language plpgsql
security definer
set search_path = public
as $$
declare
  schedule_row public.registration_schedule%rowtype;
  booking_row public.bookings%rowtype;
  opens_ts timestamptz;
  closes_ts timestamptz;
  capacity integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;

  if p_match_date is null then
    raise exception 'Match date is required';
  end if;

  if p_max_players is null or p_max_players not between 1 and 50 then
    raise exception 'Maximum confirmed players must be between 1 and 50';
  end if;

  opens_ts := timezone('Africa/Cairo', replace(p_opens_at, 'T', ' ')::timestamp);
  closes_ts := timezone('Africa/Cairo', replace(p_closes_at, 'T', ' ')::timestamp);

  if closes_ts <= opens_ts then
    raise exception 'Closing time must be after opening time';
  end if;

  capacity := p_max_players;

  insert into public.registration_schedule (
    id, match_date, opens_at, closes_at, is_registration_open, max_players, updated_at
  )
  values (1, p_match_date, opens_ts, closes_ts, false, capacity, now())
  on conflict (id) do update
  set
    match_date = excluded.match_date,
    opens_at = excluded.opens_at,
    closes_at = excluded.closes_at,
    is_registration_open = false,
    max_players = excluded.max_players,
    updated_at = now()
  returning * into schedule_row;

  select * into booking_row
  from public.bookings
  where match_date = p_match_date
  for update;

  if booking_row.id is null then
    insert into public.bookings (
      match_date, max_players, status, opens_at, closes_at
    )
    values (p_match_date, capacity, 'scheduled', opens_ts, closes_ts)
    returning * into booking_row;
  else
    update public.bookings
    set max_players = capacity,
        opens_at = opens_ts,
        closes_at = closes_ts,
        status = 'scheduled'
    where id = booking_row.id;
  end if;

  -- Keep the earliest registrations when capacity is reduced.
  update public.booking_registrations br
  set status = 'waitlisted'
  where br.booking_id = booking_row.id
    and br.status = 'confirmed'
    and br.id in (
      select confirmed.id
      from public.booking_registrations confirmed
      where confirmed.booking_id = booking_row.id
        and confirmed.status = 'confirmed'
      order by confirmed.created_at asc, confirmed.id asc
      offset capacity
    );

  -- Promote FIFO waitlisted players when capacity is increased.
  update public.booking_registrations br
  set status = 'confirmed'
  where br.id in (
    select waiting.id
    from public.booking_registrations waiting
    where waiting.booking_id = booking_row.id
      and waiting.status = 'waitlisted'
    order by waiting.created_at asc, waiting.id asc
    limit greatest(
      capacity - (
        select count(*)::integer
        from public.booking_registrations confirmed
        where confirmed.booking_id = booking_row.id
          and confirmed.status = 'confirmed'
      ),
      0
    )
  );

  return schedule_row;
end;
$$;

drop function if exists public.get_public_booking_details();

create or replace function public.get_public_booking_details()
returns table (
  id uuid,
  match_date date,
  max_players integer,
  status booking_status,
  confirmed_count bigint,
  waiting_count bigint,
  opens_at timestamptz,
  closes_at timestamptz,
  is_registration_open boolean,
  confirmed_players jsonb,
  waiting_players jsonb
)
language sql
security definer
set search_path = public
as $$
  with schedule as (
    select * from public.registration_schedule where id = 1
  ), next_booking as (
    select b.*
    from public.bookings b
    inner join schedule rs on rs.match_date = b.match_date
    limit 1
  )
  select
    nb.id,
    nb.match_date,
    nb.max_players,
    nb.status,
    (select count(*) from public.booking_registrations br where br.booking_id = nb.id and br.status = 'confirmed'),
    (select count(*) from public.booking_registrations br where br.booking_id = nb.id and br.status = 'waitlisted'),
    rs.opens_at,
    rs.closes_at,
    rs.is_registration_open,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', p.full_name,
        'phone', left(p.phone, 3) || repeat('*', greatest(length(p.phone) - 5, 0)) || right(p.phone, 2)
      ) order by br.created_at, br.id)
      from public.booking_registrations br
      join public.players p on p.id = br.player_id
      where br.booking_id = nb.id and br.status = 'confirmed'
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', p.full_name,
        'phone', left(p.phone, 3) || repeat('*', greatest(length(p.phone) - 5, 0)) || right(p.phone, 2)
      ) order by br.created_at, br.id)
      from public.booking_registrations br
      join public.players p on p.id = br.player_id
      where br.booking_id = nb.id and br.status = 'waitlisted'
    ), '[]'::jsonb)
  from next_booking nb
  cross join (select * from public.registration_schedule where id = 1) rs;
$$;

-- Cancellation promotes the earliest waitlisted player FIFO.
create or replace function public.cancel_registration(registration_id uuid, cancellation_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  row_record public.booking_registrations%rowtype;
  next_waiting public.booking_registrations%rowtype;
  booking_row public.bookings%rowtype;
begin
  select * into row_record
  from public.booking_registrations
  where id = registration_id
  for update;

  if row_record.id is null then
    raise exception 'Registration not found';
  end if;

  if row_record.cancellation_token_hash is null
     or row_record.cancellation_token_hash <> encode(digest(convert_to(cancellation_token, 'UTF8'), 'sha256'::text), 'hex') then
    raise exception 'Cancellation token is invalid';
  end if;

  if row_record.status = 'cancelled' then
    return true;
  end if;

  if row_record.status = 'confirmed' then
    update public.booking_registrations
    set status = 'cancelled', cancelled_at = now()
    where id = registration_id;

    select * into booking_row
    from public.bookings
    where id = row_record.booking_id
    for update;

    select * into next_waiting
    from public.booking_registrations
    where booking_id = row_record.booking_id
      and status = 'waitlisted'
    order by created_at asc, id asc
    limit 1
    for update;

    if next_waiting.id is not null then
      update public.booking_registrations
      set status = 'confirmed'
      where id = next_waiting.id;
    end if;
  else
    update public.booking_registrations
    set status = 'cancelled', cancelled_at = now()
    where id = registration_id;
  end if;

  return true;
end;
$$;

drop function if exists public.register_player(text, text);

create or replace function public.register_player(full_name text, phone_number text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_phone text;
  schedule_row public.registration_schedule%rowtype;
  booking_row public.bookings%rowtype;
  player_row public.players%rowtype;
  inserted_registration public.booking_registrations%rowtype;
  raw_token text;
  current_confirmed_count integer;
  registration_status registration_status;
begin
  select * into schedule_row
  from public.registration_schedule
  where id = 1;

  if schedule_row.id is null then
    raise exception 'Registration schedule not configured';
  end if;
  if not schedule_row.is_registration_open then
    raise exception 'Registration is closed';
  end if;
  if now() < schedule_row.opens_at or now() > schedule_row.closes_at then
    raise exception 'Registration is outside the configured time window';
  end if;

  normalized_phone := regexp_replace(trim(phone_number), '[^0-9+]', '', 'g');
  if starts_with(normalized_phone, '+20') then
    normalized_phone := '0' || substr(normalized_phone, 4);
  elsif normalized_phone ~ '^20[0-9]{10}$' then
    normalized_phone := '0' || substr(normalized_phone, 3);
  end if;

  if length(trim(full_name)) < 2 then
    raise exception 'Full name is required';
  end if;
  if normalized_phone !~ '^01[0125][0-9]{8}$' then
    raise exception 'Phone number is invalid';
  end if;

  select * into booking_row
  from public.bookings
  where match_date = schedule_row.match_date
  for update;

  if booking_row.id is null then
    insert into public.bookings (match_date, max_players, status, opens_at, closes_at)
    values (schedule_row.match_date, schedule_row.max_players, 'open', schedule_row.opens_at, schedule_row.closes_at)
    returning * into booking_row;
  elsif booking_row.status <> 'open' then
    raise exception 'Registration is closed';
  end if;

  if booking_row.max_players is distinct from schedule_row.max_players then
    update public.bookings
    set max_players = schedule_row.max_players
    where id = booking_row.id;
    booking_row.max_players := schedule_row.max_players;
  end if;

  select * into player_row
  from public.players
  where phone = normalized_phone
  limit 1;

  if player_row.id is null then
    insert into public.players (full_name, phone)
    values (trim(full_name), normalized_phone)
    returning * into player_row;
  end if;

  if exists (
    select 1 from public.booking_registrations br
    where br.booking_id = booking_row.id
      and br.player_id = player_row.id
      and br.status <> 'cancelled'
  ) then
    raise exception 'Player already registered for this booking';
  end if;

  select count(*) into current_confirmed_count
  from public.booking_registrations
  where booking_id = booking_row.id and status = 'confirmed';

  registration_status := case
    when current_confirmed_count < booking_row.max_players then 'confirmed'::registration_status
    else 'waitlisted'::registration_status
  end;

  raw_token := gen_random_uuid()::text;

  insert into public.booking_registrations (
    booking_id, player_id, status, cancellation_token_hash
  )
  values (
    booking_row.id,
    player_row.id,
    registration_status,
    encode(digest(convert_to(raw_token, 'UTF8'), 'sha256'::text), 'hex')
  )
  returning * into inserted_registration;

  return json_build_object(
    'registration_id', inserted_registration.id,
    'booking_id', inserted_registration.booking_id,
    'player_id', inserted_registration.player_id,
    'status', inserted_registration.status,
    'cancellation_token', raw_token
  );
end;
$$;

create or replace function public.set_registration_status(p_is_open boolean)
returns public.registration_schedule
language plpgsql
security definer
set search_path = public
as $$
declare
  schedule_row public.registration_schedule%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;

  update public.registration_schedule
  set is_registration_open = p_is_open,
      updated_at = now()
  where id = 1
  returning * into schedule_row;

  update public.bookings
  set status = case
    when p_is_open then 'open'::booking_status
    else 'closed'::booking_status
  end
  where match_date = schedule_row.match_date;

  return schedule_row;
end;
$$;

-- Admin booking CRUD and details

drop function if exists public.get_admin_bookings();
create or replace function public.get_admin_bookings()
returns table (
  id uuid,
  match_date date,
  status booking_status,
  max_players integer,
  opens_at timestamptz,
  closes_at timestamptz,
  confirmed_count bigint,
  waiting_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;

  return query
  select
    b.id,
    b.match_date,
    b.status,
    b.max_players,
    b.opens_at,
    b.closes_at,
    (select count(*) from public.booking_registrations br where br.booking_id = b.id and br.status = 'confirmed'),
    (select count(*) from public.booking_registrations br where br.booking_id = b.id and br.status = 'waitlisted')
  from public.bookings b
  order by b.match_date desc, b.created_at desc;
end;
$$;

drop function if exists public.get_admin_dashboard_stats();
create or replace function public.get_admin_dashboard_stats()
returns table (
  total_bookings bigint,
  upcoming_bookings bigint,
  confirmed_players bigint,
  waiting_players bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;

  return query
  select
    (select count(*) from public.bookings),
    (select count(*) from public.bookings b where b.match_date >= (timezone('Africa/Cairo', now()))::date and b.status <> 'cancelled'),
    (select count(*) from public.booking_registrations br where br.status = 'confirmed'),
    (select count(*) from public.booking_registrations br where br.status = 'waitlisted');
end;
$$;

drop function if exists public.get_admin_booking_details(uuid);
create or replace function public.get_admin_booking_details(p_booking_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;

  select * into booking_row
  from public.bookings
  where id = p_booking_id;

  if booking_row.id is null then
    raise exception 'Booking not found';
  end if;

  return jsonb_build_object(
    'id', booking_row.id,
    'match_date', booking_row.match_date,
    'status', booking_row.status,
    'max_players', booking_row.max_players,
    'opens_at', booking_row.opens_at,
    'closes_at', booking_row.closes_at,
    'confirmed_players', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.full_name, 'phone', p.phone, 'status', br.status, 'registeredAt', br.created_at) order by br.created_at, br.id)
      from public.booking_registrations br join public.players p on p.id = br.player_id
      where br.booking_id = booking_row.id and br.status = 'confirmed'
    ), '[]'::jsonb),
    'waiting_players', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.full_name, 'phone', p.phone, 'status', br.status, 'registeredAt', br.created_at) order by br.created_at, br.id)
      from public.booking_registrations br join public.players p on p.id = br.player_id
      where br.booking_id = booking_row.id and br.status = 'waitlisted'
    ), '[]'::jsonb),
    'cancelled_players', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.full_name, 'phone', p.phone, 'status', br.status, 'registeredAt', br.created_at) order by br.created_at, br.id)
      from public.booking_registrations br join public.players p on p.id = br.player_id
      where br.booking_id = booking_row.id and br.status = 'cancelled'
    ), '[]'::jsonb)
  );
end;
$$;

drop function if exists public.update_admin_booking(uuid, date, text, text, integer, booking_status);
create or replace function public.update_admin_booking(
  p_booking_id uuid,
  p_match_date date,
  p_opens_at text,
  p_closes_at text,
  p_max_players integer,
  p_status booking_status
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
  opens_ts timestamptz;
  closes_ts timestamptz;
  old_match_date date;
  confirmed_count integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;
  if p_match_date is null then
    raise exception 'Match date is required';
  end if;
  if p_max_players is null or p_max_players not between 1 and 50 then
    raise exception 'Maximum confirmed players must be between 1 and 50';
  end if;

  opens_ts := timezone('Africa/Cairo', replace(p_opens_at, 'T', ' ')::timestamp);
  closes_ts := timezone('Africa/Cairo', replace(p_closes_at, 'T', ' ')::timestamp);
  if closes_ts <= opens_ts then
    raise exception 'Closing time must be after opening time';
  end if;

  select * into booking_row
  from public.bookings
  where id = p_booking_id
  for update;
  if booking_row.id is null then
    raise exception 'Booking not found';
  end if;

  old_match_date := booking_row.match_date;

  update public.bookings
  set match_date = p_match_date,
      opens_at = opens_ts,
      closes_at = closes_ts,
      max_players = p_max_players,
      status = p_status
  where id = p_booking_id
  returning * into booking_row;

  update public.booking_registrations br
  set status = 'waitlisted'
  where br.booking_id = p_booking_id
    and br.status = 'confirmed'
    and br.id in (
      select confirmed.id
      from public.booking_registrations confirmed
      where confirmed.booking_id = p_booking_id and confirmed.status = 'confirmed'
      order by confirmed.created_at asc, confirmed.id asc
      offset p_max_players
    );

  select count(*) into confirmed_count
  from public.booking_registrations
  where booking_id = p_booking_id and status = 'confirmed';

  update public.booking_registrations br
  set status = 'confirmed'
  where br.id in (
    select waiting.id
    from public.booking_registrations waiting
    where waiting.booking_id = p_booking_id and waiting.status = 'waitlisted'
    order by waiting.created_at asc, waiting.id asc
    limit greatest(p_max_players - confirmed_count, 0)
  );

  if exists (
    select 1 from public.registration_schedule rs
    where rs.id = 1 and rs.match_date = old_match_date
  ) then
    update public.registration_schedule
    set match_date = p_match_date,
        opens_at = opens_ts,
        closes_at = closes_ts,
        max_players = p_max_players,
        is_registration_open = (p_status = 'open'),
        updated_at = now()
    where id = 1;
  end if;

  return booking_row;
end;
$$;

drop function if exists public.soft_delete_admin_booking(uuid);
create or replace function public.soft_delete_admin_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin authentication required';
  end if;

  update public.bookings
  set status = 'cancelled'
  where id = p_booking_id
  returning * into booking_row;

  if booking_row.id is null then
    raise exception 'Booking not found';
  end if;

  if exists (
    select 1 from public.registration_schedule
    where id = 1 and match_date = booking_row.match_date
  ) then
    update public.registration_schedule
    set is_registration_open = false,
        updated_at = now()
    where id = 1;
  end if;

  return booking_row;
end;
$$;

grant execute on function public.get_registration_schedule() to anon, authenticated;
grant execute on function public.set_registration_schedule(date, text, text, integer) to authenticated;
grant execute on function public.get_public_booking_details() to anon, authenticated;
grant execute on function public.register_player(text, text) to anon, authenticated;
grant execute on function public.cancel_registration(uuid, text) to anon, authenticated;
grant execute on function public.set_registration_status(boolean) to authenticated;
grant execute on function public.get_admin_bookings() to authenticated;
grant execute on function public.get_admin_dashboard_stats() to authenticated;
grant execute on function public.get_admin_booking_details(uuid) to authenticated;
grant execute on function public.update_admin_booking(uuid, date, text, text, integer, booking_status) to authenticated;
grant execute on function public.soft_delete_admin_booking(uuid) to authenticated;

notify pgrst, 'reload schema';