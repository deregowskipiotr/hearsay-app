-- Manual smoke test script for supabase/migrations/0001_rooms.sql.
-- Run step-by-step in the Supabase SQL Editor (or psql) after applying 0001_rooms.sql.
-- Clean up at the end or wrap in a transaction if desired.

-- 0. Server clock
select public.server_now();
-- Expected: current timestamptz on database server.

-- 1. Create room
select code, rev, phase, edition_index, joined_a, joined_b, ready_a, ready_b, timer_status
from public.create_room(
  'SMOKE-42',
  array[
    'the-borrowed-radiator',
    'the-silent-book-club',
    'the-missing-prize-marrow',
    'the-haunted-storage-unit',
    'the-shared-umbrella-pact'
  ]
);
-- Expected: code='SMOKE-42', rev=1, phase='lobby', edition_index=0, joined_a=true, joined_b=false, ready_a=false, ready_b=false, timer_status='idle'.

-- 2. Guard no-op in lobby (ready, reveal, next do nothing and do not bump rev)
select rev, phase, ready_a from public.set_ready('SMOKE-42', 'a', 600000);
-- Expected: rev=1, phase='lobby', ready_a=false.

select rev, phase from public.reveal_room('SMOKE-42');
-- Expected: rev=1, phase='lobby'.

select rev, phase from public.next_edition('SMOKE-42');
-- Expected: rev=1, phase='lobby'.

-- 3. Join room as slot B
select rev, phase, joined_a, joined_b from public.join_room('SMOKE-42');
-- Expected: rev=2, phase='intro', joined_a=true, joined_b=true.

-- 4. Duplicate join raises ROOM_FULL
-- select * from public.join_room('SMOKE-42');
-- Expected: ERROR: ROOM_FULL

-- 5. Ready in intro: slot A once, repeated (no-op), then slot B -> scenario edition 0 reading
select rev, phase, ready_a, ready_b from public.set_ready('SMOKE-42', 'a', 600000);
-- Expected: rev=3, phase='intro', ready_a=true, ready_b=false.

select rev, phase, ready_a, ready_b from public.set_ready('SMOKE-42', 'a', 600000);
-- Expected: rev=3, phase='intro', ready_a=true, ready_b=false (no-op).

select rev, phase, edition_index, ready_a, ready_b, timer_status
from public.set_ready('SMOKE-42', 'b', 600000);
-- Expected: rev=4, phase='scenario', edition_index=0, ready_a=false, ready_b=false, timer_status='idle'.

-- 6. Reveal in reading is a no-op
select rev, phase, timer_status from public.reveal_room('SMOKE-42');
-- Expected: rev=4, phase='scenario', timer_status='idle'.

-- 7. Ready twice in reading -> timer running (duration clamped 60000..1800000)
select rev, timer_status, ready_a, ready_b from public.set_ready('SMOKE-42', 'b', 600000);
-- Expected: rev=5, timer_status='idle', ready_a=false, ready_b=true.

select rev, timer_status, ready_a, ready_b, ends_at
from public.set_ready('SMOKE-42', 'a', 600000);
-- Expected: rev=6, timer_status='running', ready_a=false, ready_b=false, ends_at ≈ now() + 10 min.

-- 8. Pause, addTime (clamped 1..600), and resume
select rev, timer_status, paused_remaining_ms, pause_reason, ends_at
from public.pause_room('SMOKE-42', 'manual');
-- Expected: rev=7, timer_status='paused', paused_remaining_ms <= 600000, pause_reason='manual', ends_at=null.

select rev, timer_status, paused_remaining_ms
from public.add_time('SMOKE-42', 120);
-- Expected: rev=8, timer_status='paused', paused_remaining_ms increased by 120000.

select rev, timer_status, paused_remaining_ms, pause_reason, ends_at
from public.resume_room('SMOKE-42');
-- Expected: rev=9, timer_status='running', paused_remaining_ms=null, pause_reason=null, ends_at set.

-- 9. Reveal edition 0, repeated reveal is a no-op
select rev, phase, timer_status, ends_at from public.reveal_room('SMOKE-42');
-- Expected: rev=10, phase='reveal', timer_status='idle', ends_at=null.

select rev, phase from public.reveal_room('SMOKE-42');
-- Expected: rev=10, phase='reveal' (no-op).

-- 10. Advance through editions 1..4 (using next/skip) to closing
select rev, phase, edition_index from public.next_edition('SMOKE-42');
-- Expected: rev=11, phase='scenario', edition_index=1.

select rev, phase, edition_index from public.next_edition('SMOKE-42');
-- Expected: rev=12, phase='scenario', edition_index=2 (skip from reading).

select rev, phase, edition_index from public.next_edition('SMOKE-42');
-- Expected: rev=13, phase='scenario', edition_index=3.

select rev, phase, edition_index from public.next_edition('SMOKE-42');
-- Expected: rev=14, phase='scenario', edition_index=4.

select rev, phase, edition_index from public.next_edition('SMOKE-42');
-- Expected: rev=15, phase='closing', edition_index=4.

-- 11. Next in closing is a no-op
select rev, phase, edition_index from public.next_edition('SMOKE-42');
-- Expected: rev=15, phase='closing', edition_index=4.

-- 12. Error cases (uncomment individually to verify raised exception messages)
-- Unknown room -> ERROR: NOT_FOUND
-- select * from public.join_room('NOPE-99');

-- Invalid slot -> ERROR: INVALID_ACTION
-- select * from public.set_ready('SMOKE-42', 'c', 600000);

-- Invalid pause reason -> ERROR: INVALID_ACTION
-- select * from public.pause_room('SMOKE-42', 'other');

-- Expired room -> ERROR: EXPIRED
-- update public.rooms set expires_at = now() - interval '1 minute' where code = 'SMOKE-42';
-- select * from public.next_edition('SMOKE-42');

-- Duplicate active code -> Postgres unique_violation (23505)
-- select * from public.create_room('SMOKE-42', array['a','b','c','d','e']);

-- Cleanup test row
delete from public.rooms where code = 'SMOKE-42';
