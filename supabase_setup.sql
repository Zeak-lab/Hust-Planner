-- =============================================================
-- HUST Planner 2026.1 — Supabase Real-Time Sync Setup
-- Paste this into: Supabase Dashboard -> SQL Editor -> Run
-- =============================================================

create table if not exists public.planner_sync (
  sync_key text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (required on public schema)
alter table public.planner_sync enable row level security;

-- Grant Data API table access to anon & authenticated roles
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.planner_sync to anon, authenticated;

-- Scoped RLS policies locked to your personal sync_key
drop policy if exists "hust_planner_select" on public.planner_sync;
create policy "hust_planner_select"
  on public.planner_sync
  for select
  to anon, authenticated
  using (sync_key = 'hust-2026-planner-dung');

drop policy if exists "hust_planner_insert" on public.planner_sync;
create policy "hust_planner_insert"
  on public.planner_sync
  for insert
  to anon, authenticated
  with check (sync_key = 'hust-2026-planner-dung');

drop policy if exists "hust_planner_update" on public.planner_sync;
create policy "hust_planner_update"
  on public.planner_sync
  for update
  to anon, authenticated
  using (sync_key = 'hust-2026-planner-dung')
  with check (sync_key = 'hust-2026-planner-dung');

-- Enable Supabase Realtime on planner_sync
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'planner_sync'
  ) then
    alter publication supabase_realtime add table public.planner_sync;
  end if;
end $$;
