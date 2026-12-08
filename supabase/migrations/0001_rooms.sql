-- Hearsay rooms table, RLS policies, atomic RPC state-machine functions, and Realtime publication.

create table if not exists public.rooms (
  code text primary key,
  rev integer not null default 1 check (rev >= 1),
  phase text not null default 'lobby'
    check (phase in ('lobby', 'intro', 'scenario', 'reveal', 'closing')),
  edition_index integer not null default 0 check (edition_index >= 0),
  scenario_ids text[] not null check (array_length(scenario_ids, 1) = 5),
  joined_a boolean not null default true,
  joined_b boolean not null default false,
  ready_a boolean not null default false,
  ready_b boolean not null default false,
  timer_status text not null default 'idle'
    check (timer_status in ('idle', 'running', 'paused')),
  ends_at timestamptz,
  paused_remaining_ms integer
    check (paused_remaining_ms is null or paused_remaining_ms >= 0),
  pause_reason text
    check (pause_reason is null or pause_reason in ('manual', 'disconnect')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists rooms_expires_at_idx on public.rooms (expires_at);

alter table public.rooms enable row level security;

revoke all on table public.rooms from public, anon, authenticated;
grant select on table public.rooms to anon, authenticated;

drop policy if exists "rooms_select_public" on public.rooms;
create policy "rooms_select_public"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

-- Server clock RPC (epoch/timestamptz source of truth for countdown offset)
create or replace function public.server_now()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select now();
$$;

-- Create a room after lazy cleanup of expired rooms.
-- Duplicate non-expired codes raise Postgres unique_violation (23505) so the client retries with a fresh code.
create or replace function public.create_room(
  p_code text,
  p_scenario_ids text[]
)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_distinct_count integer;
  v_room public.rooms;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'INVALID_ACTION';
  end if;

  if p_scenario_ids is null or array_length(p_scenario_ids, 1) is distinct from 5 then
    raise exception 'INVALID_ACTION';
  end if;

  select count(distinct s)
    into v_distinct_count
  from unnest(p_scenario_ids) as s
  where s is not null and btrim(s) <> '';

  if v_distinct_count <> 5 then
    raise exception 'INVALID_ACTION';
  end if;

  v_code := upper(btrim(p_code));

  -- Lazy cleanup of expired rooms (no cron required).
  delete from public.rooms
  where expires_at <= now();

  insert into public.rooms (
    code,
    rev,
    phase,
    edition_index,
    scenario_ids,
    joined_a,
    joined_b,
    ready_a,
    ready_b,
    timer_status,
    ends_at,
    paused_remaining_ms,
    pause_reason,
    expires_at
  )
  values (
    v_code,
    1,
    'lobby',
    0,
    p_scenario_ids,
    true,
    false,
    false,
    false,
    'idle',
    null,
    null,
    null,
    now() + interval '12 hours'
  )
  returning * into v_room;

  return v_room;
end;
$$;

-- Join an existing room as slot 'b'.
create or replace function public.join_room(p_code text)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_room public.rooms;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  v_code := upper(btrim(p_code));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  if v_room.phase <> 'lobby' or v_room.joined_b then
    raise exception 'ROOM_FULL';
  end if;

  update public.rooms
  set
    rev = rev + 1,
    joined_b = true,
    phase = 'intro',
    expires_at = now() + interval '12 hours'
  where code = v_code
    and phase = 'lobby'
    and joined_b = false
  returning * into v_room;

  return v_room;
end;
$$;

-- Mark a slot ready in intro or scenario reading.
create or replace function public.set_ready(
  p_code text,
  p_slot text,
  p_duration_ms integer
)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_duration_ms integer;
  v_room public.rooms;
  v_is_reading boolean;
  v_next_ready_a boolean;
  v_next_ready_b boolean;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  if p_slot is null or p_slot not in ('a', 'b') then
    raise exception 'INVALID_ACTION';
  end if;

  v_code := upper(btrim(p_code));
  v_duration_ms := least(1800000, greatest(60000, coalesce(p_duration_ms, 600000)));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  v_is_reading := (v_room.phase = 'scenario' and v_room.timer_status = 'idle');

  if v_room.phase <> 'intro' and not v_is_reading then
    return v_room;
  end if;

  if (p_slot = 'a' and v_room.ready_a) or (p_slot = 'b' and v_room.ready_b) then
    return v_room;
  end if;

  v_next_ready_a := (p_slot = 'a') or v_room.ready_a;
  v_next_ready_b := (p_slot = 'b') or v_room.ready_b;

  if v_next_ready_a and v_next_ready_b then
    if v_room.phase = 'intro' then
      update public.rooms
      set
        rev = rev + 1,
        phase = 'scenario',
        edition_index = 0,
        timer_status = 'idle',
        ends_at = null,
        paused_remaining_ms = null,
        pause_reason = null,
        ready_a = false,
        ready_b = false,
        expires_at = now() + interval '12 hours'
      where code = v_code
      returning * into v_room;
    else
      update public.rooms
      set
        rev = rev + 1,
        timer_status = 'running',
        ends_at = now() + (v_duration_ms * interval '1 millisecond'),
        paused_remaining_ms = null,
        pause_reason = null,
        ready_a = false,
        ready_b = false,
        expires_at = now() + interval '12 hours'
      where code = v_code
      returning * into v_room;
    end if;
  else
    update public.rooms
    set
      rev = rev + 1,
      ready_a = v_next_ready_a,
      ready_b = v_next_ready_b,
      expires_at = now() + interval '12 hours'
    where code = v_code
    returning * into v_room;
  end if;

  return v_room;
end;
$$;

-- Pause a running scenario timer.
create or replace function public.pause_room(
  p_code text,
  p_reason text
)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_room public.rooms;
  v_remaining_ms integer;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  if p_reason is null or p_reason not in ('manual', 'disconnect') then
    raise exception 'INVALID_ACTION';
  end if;

  v_code := upper(btrim(p_code));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  if v_room.phase <> 'scenario'
     or v_room.timer_status <> 'running'
     or v_room.ends_at is null then
    return v_room;
  end if;

  v_remaining_ms := greatest(
    0,
    floor(extract(epoch from (v_room.ends_at - now())) * 1000)::integer
  );

  update public.rooms
  set
    rev = rev + 1,
    timer_status = 'paused',
    paused_remaining_ms = v_remaining_ms,
    ends_at = null,
    pause_reason = p_reason,
    expires_at = now() + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return v_room;
end;
$$;

-- Resume a paused scenario timer.
create or replace function public.resume_room(p_code text)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_room public.rooms;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  v_code := upper(btrim(p_code));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  if v_room.phase <> 'scenario'
     or v_room.timer_status <> 'paused'
     or v_room.paused_remaining_ms is null then
    return v_room;
  end if;

  update public.rooms
  set
    rev = rev + 1,
    timer_status = 'running',
    ends_at = now() + (greatest(0, v_room.paused_remaining_ms) * interval '1 millisecond'),
    paused_remaining_ms = null,
    pause_reason = null,
    expires_at = now() + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return v_room;
end;
$$;

-- Extend a running or paused scenario timer by 1..600 seconds.
create or replace function public.add_time(
  p_code text,
  p_seconds integer
)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_seconds integer;
  v_room public.rooms;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  if p_seconds is null then
    raise exception 'INVALID_ACTION';
  end if;

  v_code := upper(btrim(p_code));
  v_seconds := least(600, greatest(1, p_seconds));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  if v_room.phase <> 'scenario'
     or v_room.timer_status not in ('running', 'paused') then
    return v_room;
  end if;

  if v_room.timer_status = 'running' then
    if v_room.ends_at is null then
      return v_room;
    end if;

    update public.rooms
    set
      rev = rev + 1,
      ends_at = greatest(now(), v_room.ends_at) + make_interval(secs => v_seconds),
      expires_at = now() + interval '12 hours'
    where code = v_code
    returning * into v_room;
  else
    if v_room.paused_remaining_ms is null then
      return v_room;
    end if;

    update public.rooms
    set
      rev = rev + 1,
      paused_remaining_ms = greatest(0, v_room.paused_remaining_ms) + (v_seconds * 1000),
      expires_at = now() + interval '12 hours'
    where code = v_code
    returning * into v_room;
  end if;

  return v_room;
end;
$$;

-- Reveal the current scenario once reading has finished.
create or replace function public.reveal_room(p_code text)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_room public.rooms;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  v_code := upper(btrim(p_code));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  if v_room.phase <> 'scenario' or v_room.timer_status = 'idle' then
    return v_room;
  end if;

  update public.rooms
  set
    rev = rev + 1,
    phase = 'reveal',
    timer_status = 'idle',
    ends_at = null,
    paused_remaining_ms = null,
    pause_reason = null,
    ready_a = false,
    ready_b = false,
    expires_at = now() + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return v_room;
end;
$$;

-- Advance to the next edition (from reveal, or skip from scenario) or closing after the final edition.
create or replace function public.next_edition(p_code text)
returns public.rooms
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_code text;
  v_room public.rooms;
begin
  if p_code is null or btrim(p_code) = '' then
    raise exception 'NOT_FOUND';
  end if;

  v_code := upper(btrim(p_code));

  select *
    into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= now() then
    raise exception 'EXPIRED';
  end if;

  if v_room.phase not in ('reveal', 'scenario') then
    return v_room;
  end if;

  if v_room.edition_index + 1 < array_length(v_room.scenario_ids, 1) then
    update public.rooms
    set
      rev = rev + 1,
      phase = 'scenario',
      edition_index = edition_index + 1,
      timer_status = 'idle',
      ends_at = null,
      paused_remaining_ms = null,
      pause_reason = null,
      ready_a = false,
      ready_b = false,
      expires_at = now() + interval '12 hours'
    where code = v_code
    returning * into v_room;
  else
    update public.rooms
    set
      rev = rev + 1,
      phase = 'closing',
      timer_status = 'idle',
      ends_at = null,
      paused_remaining_ms = null,
      pause_reason = null,
      ready_a = false,
      ready_b = false,
      expires_at = now() + interval '12 hours'
    where code = v_code
    returning * into v_room;
  end if;

  return v_room;
end;
$$;

-- Lock down default PUBLIC execute privileges and grant explicitly to anon and authenticated.
revoke all on function public.server_now() from public;
revoke all on function public.create_room(text, text[]) from public;
revoke all on function public.join_room(text) from public;
revoke all on function public.set_ready(text, text, integer) from public;
revoke all on function public.pause_room(text, text) from public;
revoke all on function public.resume_room(text) from public;
revoke all on function public.add_time(text, integer) from public;
revoke all on function public.reveal_room(text) from public;
revoke all on function public.next_edition(text) from public;

grant execute on function public.server_now() to anon, authenticated;
grant execute on function public.create_room(text, text[]) to anon, authenticated;
grant execute on function public.join_room(text) to anon, authenticated;
grant execute on function public.set_ready(text, text, integer) to anon, authenticated;
grant execute on function public.pause_room(text, text) to anon, authenticated;
grant execute on function public.resume_room(text) to anon, authenticated;
grant execute on function public.add_time(text, integer) to anon, authenticated;
grant execute on function public.reveal_room(text) to anon, authenticated;
grant execute on function public.next_edition(text) to anon, authenticated;

-- Register public.rooms with Supabase Realtime publication.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end
$$;
