-- ─────────────────────────────────────────────
-- 약수사 홈페이지 관리자용 데이터베이스 준비
-- Supabase 대시보드 → SQL Editor → New query 에 전체를 붙여 넣고 Run.
-- 맨 아래 admin@example.com 을 관리자 로그인에 쓸 이메일로 바꾼 뒤 실행하세요.
-- 여러 번 실행해도 괜찮습니다(이미 있으면 건너뜀).
-- ─────────────────────────────────────────────

-- 공지사항
create table if not exists public.notices (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null default '',
  posted_on date not null default current_date,
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);

-- 일정 (소식 > 이달의 일정)
create table if not exists public.events (
  id bigint generated always as identity primary key,
  event_date date not null,
  title text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- 정기 법회와 기도 안내
create table if not exists public.services (
  id bigint generated always as identity primary key,
  kind text not null default '법회' check (kind in ('법회', '기도')),
  name text not null,
  day_text text not null default '',
  time_text text not null default '',
  show_home boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- 관리자 이메일 목록 (여기 있는 이메일로 로그인한 사람만 글을 고칠 수 있음)
create table if not exists public.admins (
  email text primary key
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

-- 권한: 누구나 읽기, 관리자만 쓰기
alter table public.notices  enable row level security;
alter table public.events   enable row level security;
alter table public.services enable row level security;
alter table public.admins   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['notices', 'events', 'services'] loop
    execute format('drop policy if exists "read_all" on public.%I', t);
    execute format('drop policy if exists "admin_write" on public.%I', t);
    execute format('create policy "read_all" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin_write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "see_self" on public.admins;
create policy "see_self" on public.admins for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

-- 처음 내용 (지금 홈페이지에 있는 것과 같음. 관리자 페이지에서 고치면 됩니다)
insert into public.services (kind, name, day_text, time_text, show_home, sort)
select * from (values
  ('법회', '초하루 법회', '매월 음력 1일', '', true, 1),
  ('법회', '보름 법회', '매월 음력 15일', '', true, 2),
  ('법회', '지장재일', '매월 음력 18일', '', true, 3),
  ('법회', '관음재일', '매월 음력 24일', '', false, 4),
  ('법회', '부처님오신날', '음력 4월 8일', '연등 접수는 종무소로 문의', true, 5),
  ('기도', '상시 기도', '언제든 접수', '', false, 1),
  ('기도', '백일 기도', '입재일 확인', '', false, 2),
  ('기도', '입시 기도', '입재일 확인', '', false, 3),
  ('기도', '천도재', '종무소 상담', '', false, 4)
) v
where not exists (select 1 from public.services);

insert into public.notices (title, body, posted_on)
select '홈페이지를 새로 열었습니다', '약수사 소식과 법회 일정을 이곳에서 알려드립니다.', current_date
where not exists (select 1 from public.notices);

-- ▼ 관리자 이메일. 바꿔서 실행하세요. 여러 명이면 줄을 더 추가.
insert into public.admins (email) values ('admin@example.com') on conflict do nothing;
