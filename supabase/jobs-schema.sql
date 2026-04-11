-- Find: 크론잡이 수집한 공고 데이터를 저장할 테이블
-- Supabase SQL Editor에서 실행

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  rec_idx text not null,
  platform text not null,
  position_id text not null,
  position_name text,
  keyword text,

  title text,
  company text,
  location text,
  experience text,
  education text,
  employ_type text,
  salary text,
  deadline text,
  url text,

  fetched_at timestamptz,
  updated_at timestamptz not null default now(),

  constraint jobs_unique_rec unique (platform, rec_idx, position_id)
);

create index if not exists jobs_platform_idx on public.jobs (platform);
create index if not exists jobs_position_idx on public.jobs (position_id);
create index if not exists jobs_updated_at_idx on public.jobs (updated_at desc);
create index if not exists jobs_title_idx on public.jobs (title);

alter table public.jobs enable row level security;

drop policy if exists "anon read jobs" on public.jobs;
create policy "anon read jobs"
  on public.jobs for select
  to anon
  using (true);

drop policy if exists "anon insert jobs" on public.jobs;
create policy "anon insert jobs"
  on public.jobs for insert
  to anon
  with check (true);

drop policy if exists "anon update jobs" on public.jobs;
create policy "anon update jobs"
  on public.jobs for update
  to anon
  using (true)
  with check (true);

-- updated_at 자동 갱신 트리거
drop trigger if exists jobs_set_updated_at on public.jobs;
create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();
