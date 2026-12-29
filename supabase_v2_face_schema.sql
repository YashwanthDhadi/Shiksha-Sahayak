-- ============================================================================
-- Shiksha Sahayak V2.0 — Privacy-First Face-Recognition Attendance Schema
-- Run this idempotent script in the Supabase SQL Editor (after V1 schema).
-- Zero raw student or classroom photos are ever stored in DB or Storage.
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists vector;

-- ----------------------------------------------------------------------------
-- 1. Enrolled student roster (metadata only, no photos)
-- ----------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  roll_no text not null default '',
  full_name text not null,
  class_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_teacher_class
  on public.students (teacher_id, class_name);

-- ----------------------------------------------------------------------------
-- 2. Mathematical 512-d ArcFace embeddings (non-reversible vectors only)
-- ----------------------------------------------------------------------------
create table if not exists public.student_face_embeddings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  embedding vector(512) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_student_face_embeddings_student
  on public.student_face_embeddings (student_id);

create index if not exists idx_student_face_embeddings_teacher
  on public.student_face_embeddings (teacher_id);

-- ----------------------------------------------------------------------------
-- 3. Teacher-confirmed attendance sessions
-- ----------------------------------------------------------------------------
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_name text not null,
  session_date date not null default current_date,
  total_enrolled int not null check (total_enrolled >= 0),
  present_count int not null check (present_count >= 0),
  absent_count int not null check (absent_count >= 0),
  unrecognized_count int not null default 0 check (unrecognized_count >= 0),
  notes text default '',
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_attendance_sessions_teacher_class
  on public.attendance_sessions (teacher_id, class_name, session_date desc);

-- ----------------------------------------------------------------------------
-- 4. Per-student attendance records within a confirmed session
-- ----------------------------------------------------------------------------
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('present', 'absent')),
  match_confidence double precision,
  manually_overridden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_attendance_records_session
  on public.attendance_records (session_id);

create index if not exists idx_attendance_records_student
  on public.attendance_records (student_id);

-- ----------------------------------------------------------------------------
-- 5. Row-Level Security (RLS) — strict per-teacher tenant isolation
-- ----------------------------------------------------------------------------
alter table public.students enable row level security;
alter table public.student_face_embeddings enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;

drop policy if exists "teachers manage own students" on public.students;
create policy "teachers manage own students"
  on public.students
  for all
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);

drop policy if exists "teachers manage own student face embeddings" on public.student_face_embeddings;
create policy "teachers manage own student face embeddings"
  on public.student_face_embeddings
  for all
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);

drop policy if exists "teachers manage own attendance sessions" on public.attendance_sessions;
create policy "teachers manage own attendance sessions"
  on public.attendance_sessions
  for all
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);

drop policy if exists "teachers manage own attendance records" on public.attendance_records;
create policy "teachers manage own attendance records"
  on public.attendance_records
  for all
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);
