-- JobFit: 이력서 및 지원자 정보 저장 테이블
-- Supabase SQL Editor에서 실행

create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- 지원자 정보 (LLM이 이력서에서 추출)
  applicant_name text,
  applicant_email text,
  applicant_phone text,

  -- 원본 이력서 텍스트
  resume_text text not null,
  resume_hash text not null,

  -- 변환 대상 사이트 및 결과
  target_site_id text,
  target_site_name text,
  converted_result jsonb,

  -- 파일 메타
  original_filename text,
  file_type text
);

create index if not exists resumes_applicant_email_idx on public.resumes (applicant_email);
create index if not exists resumes_created_at_idx on public.resumes (created_at desc);
create index if not exists resumes_resume_hash_idx on public.resumes (resume_hash);

-- RLS 활성화
alter table public.resumes enable row level security;

-- MVP용 정책: anon key로 insert/select 허용 (추후 auth 추가 시 변경)
drop policy if exists "anon insert resumes" on public.resumes;
create policy "anon insert resumes"
  on public.resumes
  for insert
  to anon
  with check (true);

drop policy if exists "anon select resumes" on public.resumes;
create policy "anon select resumes"
  on public.resumes
  for select
  to anon
  using (true);

-- updated_at 자동 갱신
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists resumes_set_updated_at on public.resumes;
create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();
