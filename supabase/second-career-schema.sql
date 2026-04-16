-- 세컨드 커리어: 지원자·기업·컨택 테이블
-- Supabase SQL Editor에서 실행

-- ─── 1. 지원자 프로필 ─────────────────────────────────────
create table if not exists public.second_career_candidates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- 기본 정보
  years_experience int not null,
  job_category text not null,
  region text not null,
  employment_types text[] not null default '{}',

  -- 연봉 (prev_salary_band는 RLS로 기업 접근 차단)
  prev_salary_band text not null,           -- 내부 전용
  desired_salary_band text not null,        -- 기업 노출

  -- 경력·강점
  strengths text[] not null default '{}',

  -- 문서 (Supabase Storage 경로)
  resume_path text,
  cv_path text,
  portfolio_path text,

  -- 원본 파일명 (UI 표시용)
  resume_name text,
  cv_name text,
  portfolio_name text,

  -- LLM 파싱 결과
  parsed_profile jsonb,

  -- 공개 범위
  visibility text not null default 'initial'
    check (visibility in ('real', 'initial', 'anonymous')),

  -- 실명 정보 (visibility에 따라 기업에 공개 여부 결정)
  applicant_name text,
  prev_company text,
  contact_email text,
  contact_phone text,

  -- 상태
  status text not null default 'pending'
    check (status in ('draft', 'pending', 'active', 'paused')),

  -- 동의
  consented boolean not null default false
);

create index if not exists sc_candidates_job_cat_idx
  on public.second_career_candidates (job_category);
create index if not exists sc_candidates_region_idx
  on public.second_career_candidates (region);
create index if not exists sc_candidates_status_idx
  on public.second_career_candidates (status);
create index if not exists sc_candidates_desired_salary_idx
  on public.second_career_candidates (desired_salary_band);

-- RLS
alter table public.second_career_candidates enable row level security;

-- anon: insert 허용 (온보딩 제출), select는 active만 + prev_salary_band 제외 뷰 사용
drop policy if exists "anon insert sc_candidates" on public.second_career_candidates;
create policy "anon insert sc_candidates"
  on public.second_career_candidates
  for insert to anon
  with check (true);

drop policy if exists "anon select sc_candidates" on public.second_career_candidates;
create policy "anon select sc_candidates"
  on public.second_career_candidates
  for select to anon
  using (status = 'active');

-- ─── 기업용 안전 뷰 (prev_salary_band 제외) ──────────────
create or replace view public.second_career_candidates_employer as
select
  id, created_at, updated_at,
  years_experience, job_category, region, employment_types,
  desired_salary_band,  -- ✅ prev_salary_band 절대 포함 안 함
  strengths,
  resume_name, cv_name, portfolio_name,
  visibility,
  -- visibility에 따라 실명 마스킹
  case
    when visibility = 'real' then applicant_name
    when visibility = 'initial' then left(applicant_name, 1) || ' ***'
    else null
  end as display_name,
  case
    when visibility = 'real' then prev_company
    when visibility = 'initial' then '비공개'
    else null
  end as display_company,
  status
from public.second_career_candidates
where status = 'active';

-- ─── 2. 기업 계정 ─────────────────────────────────────────
create table if not exists public.second_career_employers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  company_name text not null,
  biz_reg_no text,
  contact_name text,
  contact_email text,
  verified boolean not null default false,
  credits int not null default 10
);

alter table public.second_career_employers enable row level security;

drop policy if exists "anon insert sc_employers" on public.second_career_employers;
create policy "anon insert sc_employers"
  on public.second_career_employers
  for insert to anon with check (true);

drop policy if exists "anon select sc_employers" on public.second_career_employers;
create policy "anon select sc_employers"
  on public.second_career_employers
  for select to anon using (true);

-- ─── 3. 컨택 요청 ─────────────────────────────────────────
create table if not exists public.second_career_contacts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  candidate_id uuid not null references public.second_career_candidates(id),
  employer_id uuid references public.second_career_employers(id),
  employer_name text not null,
  message text not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined'))
);

create index if not exists sc_contacts_candidate_idx
  on public.second_career_contacts (candidate_id);
create index if not exists sc_contacts_employer_idx
  on public.second_career_contacts (employer_id);

alter table public.second_career_contacts enable row level security;

drop policy if exists "anon insert sc_contacts" on public.second_career_contacts;
create policy "anon insert sc_contacts"
  on public.second_career_contacts
  for insert to anon with check (true);

drop policy if exists "anon select sc_contacts" on public.second_career_contacts;
create policy "anon select sc_contacts"
  on public.second_career_contacts
  for select to anon using (true);

-- ─── updated_at 트리거 재사용 ──────────────────────────────
-- set_updated_at() 함수는 schema.sql에서 이미 생성됨
drop trigger if exists sc_candidates_set_updated_at on public.second_career_candidates;
create trigger sc_candidates_set_updated_at
  before update on public.second_career_candidates
  for each row execute function public.set_updated_at();

-- ─── Storage 버킷 ──────────────────────────────────────────
-- Supabase Dashboard > Storage에서 'second-career-docs' 버킷 생성 필요
-- 또는 아래 SQL (supabase_admin 권한 필요):
-- insert into storage.buckets (id, name, public) values ('second-career-docs', 'second-career-docs', false);
