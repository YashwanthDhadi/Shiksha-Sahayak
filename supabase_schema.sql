-- ============================================================================
-- Shiksha Sahayak V1.0 — Supabase PostgreSQL Schema & Row-Level Security
-- Run this idempotent script in the Supabase SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Teacher profiles extending Supabase Auth users
-- ----------------------------------------------------------------------------
create table if not exists public.teachers (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  school_name text not null default 'Govt. Primary School',
  school_udise_code text default '09240105402',
  class_assigned text default 'Class 4 & 5',
  roll_strength int not null default 40 check (roll_strength >= 0),
  mdm_toll_free_number text default '15544',
  language_preference text default 'en',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Captured & confirmed daily compliance reports
-- ----------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  report_date date not null default current_date,
  input_type text not null check (input_type in ('photo', 'voice', 'text', 'multimodal')),
  raw_input_path text,               -- Private Supabase Storage path: {teacher_id}/{timestamp}_{filename}
  extracted_json jsonb not null,     -- Final teacher-confirmed structured report data
  flags jsonb not null default '[]'::jsonb,   -- Validation & RTE welfare flags present at confirmation
  status text not null default 'confirmed' check (status in ('draft', 'confirmed')),
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Helpful query indexes for reverse-chronological history and RTE lookbacks
create index if not exists idx_reports_teacher_created_at
  on public.reports (teacher_id, created_at desc);

create index if not exists idx_reports_teacher_report_date
  on public.reports (teacher_id, report_date desc);

-- ----------------------------------------------------------------------------
-- 3. Row-Level Security (RLS) — strict per-teacher tenant isolation
-- ----------------------------------------------------------------------------
alter table public.teachers enable row level security;
alter table public.reports enable row level security;

drop policy if exists "teachers manage own profile" on public.teachers;
create policy "teachers manage own profile"
  on public.teachers
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "teachers manage own reports" on public.reports;
create policy "teachers manage own reports"
  on public.reports
  for all
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);

-- ----------------------------------------------------------------------------
-- 4. Private Supabase Storage Bucket ("uploads") Policy Guide
-- ----------------------------------------------------------------------------
-- Create a PRIVATE Storage bucket named `uploads` in the Supabase Dashboard
-- (Storage -> New bucket -> Name: "uploads", Public: OFF), or run the SQL below
-- with a role that has permissions on `storage.buckets` and `storage.objects`.
--
-- Files are stored under `{teacher_id}/{timestamp}_{random}_{filename}` so
-- each teacher can only access objects inside their own top-level folder.
--
-- insert into storage.buckets (id, name, public)
-- values ('uploads', 'uploads', false)
-- on conflict (id) do nothing;
--
-- drop policy if exists "teachers upload own media" on storage.objects;
-- create policy "teachers upload own media"
--   on storage.objects
--   for insert
--   to authenticated
--   with check (
--     bucket_id = 'uploads'
--     and (storage.foldername(name))[1] = auth.uid()::text
--   );
--
-- drop policy if exists "teachers view own media" on storage.objects;
-- create policy "teachers view own media"
--   on storage.objects
--   for select
--   to authenticated
--   using (
--     bucket_id = 'uploads'
--     and (storage.foldername(name))[1] = auth.uid()::text
--   );
--
-- drop policy if exists "teachers delete own media" on storage.objects;
-- create policy "teachers delete own media"
--   on storage.objects
--   for delete
--   to authenticated
--   using (
--     bucket_id = 'uploads'
--     and (storage.foldername(name))[1] = auth.uid()::text
--   );
