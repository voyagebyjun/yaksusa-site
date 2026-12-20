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

-- 주지스님 약력 (소개 > 주지 신라스님 약력)
create table if not exists public.history (
  id bigint generated always as identity primary key,
  year_text text not null default '',
  title text not null,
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
alter table public.history  enable row level security;
alter table public.admins   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['notices', 'events', 'services', 'history'] loop
    execute format('drop policy if exists "read_all" on public.%I', t);
    execute format('drop policy if exists "admin_write" on public.%I', t);
    execute format('create policy "read_all" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin_write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "see_self" on public.admins;
create policy "see_self" on public.admins for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

-- 정기 법회 (지금 홈페이지와 같음). 공지·일정은 비어 있는 상태로 시작합니다.
insert into public.services (kind, name, day_text, time_text, show_home, sort)
select * from (values
  ('법회', '신중기도 법회', '매월 음력 초하루', '오전 11시', true, 1),
  ('법회', '화요 관음기도', '매주 화요일', '오전 11시', true, 2)
) v
where not exists (select 1 from public.services);

-- 주지스님 약력 (지금 홈페이지와 같음)
insert into public.history (year_text, title, sort)
select * from (values
  ('1974년', '경북고등학교 졸업', 1),
  ('1978년', '동국대학교 불교대학 졸업', 2),
  ('1980년', '고려대학교 교육대학원 상담심리 졸업 (교육학 석사)', 3),
  ('', '조계종 국제포교사 · 중앙포교사 역임', 4),
  ('', '인천 능인사 주지 역임', 5),
  ('1989년~', '약수사 주지 (현)', 6)
) v
where not exists (select 1 from public.history);


-- ─────────────────────────────────────────────
-- 사진 (관리자 페이지 → 사진 탭)
-- section: hero(첫 화면) spring summer autumn winter flowers(경내의 꽃) tour(경내 풍경) events(행사)
-- ─────────────────────────────────────────────
create table if not exists public.photos (
  id bigint generated always as identity primary key,
  section text not null check (section in ('hero','spring','summer','autumn','winter','flowers','tour','events')),
  src text not null,
  thumb text not null,
  alt text not null default '',
  caption text not null default '',
  sub text not null default '',
  wide boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.photos enable row level security;
drop policy if exists "read_all" on public.photos;
drop policy if exists "admin_write" on public.photos;
create policy "read_all" on public.photos for select to anon, authenticated using (true);
create policy "admin_write" on public.photos for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 사진 파일 저장소: 누구나 보기, 관리자만 올리기·지우기 (한 장 최대 5MB, JPG만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "photos_admin_insert" on storage.objects;
drop policy if exists "photos_admin_update" on storage.objects;
drop policy if exists "photos_admin_delete" on storage.objects;
create policy "photos_admin_insert" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and public.is_admin());
create policy "photos_admin_update" on storage.objects for update to authenticated using (bucket_id = 'photos' and public.is_admin());
create policy "photos_admin_delete" on storage.objects for delete to authenticated using (bucket_id = 'photos' and public.is_admin());

-- 처음 사진 목록 (지금 홈페이지에 있는 사진 그대로)
insert into public.photos (section, src, thumb, alt, caption, sub, wide, sort)
select * from (values
  ('hero', 'img/hero-spring.jpg', 'img/thumb/hero-spring.jpg', '소나무와 진달래 너머 파란 하늘 아래 전각', '소나무 아래 진달래 피는 언덕', '봄', false, 1),
  ('hero', 'img/hero-summer-lantern.jpg', 'img/thumb/hero-summer-lantern.jpg', '오색 연등이 걸린 경내 길과 전각', '오색 연등 걸린 경내 길', '여름', false, 2),
  ('hero', 'img/hero-autumn.jpg', 'img/thumb/hero-autumn.jpg', '단풍과 은행이 물든 경내', '단풍과 은행이 물드는 경내', '가을', false, 3),
  ('hero', 'img/hero-winter.jpg', 'img/thumb/hero-winter.jpg', '눈 덮인 소나무와 돌계단, 전각', '눈 덮인 소나무와 돌계단', '겨울', false, 4),
  ('spring', 'img/spring-lanterns-hall.jpg', 'img/thumb/spring-lanterns-hall.jpg', '연등이 걸린 봄날의 전각과 벚꽃', '', '', true, 1),
  ('spring', 'img/spring-azalea.jpg', 'img/thumb/spring-azalea.jpg', '소나무 아래 활짝 핀 진달래', '', '', false, 2),
  ('spring', 'img/spring-cherry-road.jpg', 'img/thumb/spring-cherry-road.jpg', '연등이 걸린 벚꽃길', '', '', false, 3),
  ('spring', 'img/spring-blossom-wall.jpg', 'img/thumb/spring-blossom-wall.jpg', '기와 담장 위로 흐드러진 흰 꽃', '', '', true, 4),
  ('spring', 'img/spring-garden.jpg', 'img/thumb/spring-garden.jpg', '꽃밭과 돌계단 너머 진달래 핀 전각', '', '', false, 5),
  ('spring', 'img/spring-lanterns.jpg', 'img/thumb/spring-lanterns.jpg', '연등이 걸린 오르는 길과 벚꽃', '', '', false, 6),
  ('summer', 'img/summer-daylily-yard.jpg', 'img/thumb/summer-daylily-yard.jpg', '원추리꽃과 화단이 핀 여름 마당', '', '', true, 1),
  ('summer', 'img/summer-roses.jpg', 'img/thumb/summer-roses.jpg', '파란 하늘 아래 붉은 장미', '', '', false, 2),
  ('summer', 'img/summer-roses-lanterns.jpg', 'img/thumb/summer-roses-lanterns.jpg', '연등 아래 핀 장미', '', '', false, 3),
  ('summer', 'img/summer-daisy-hall.jpg', 'img/thumb/summer-daisy-hall.jpg', '흰 들꽃이 핀 비탈 위의 전각', '', '', false, 4),
  ('summer', 'img/summer-flower-wall.jpg', 'img/thumb/summer-flower-wall.jpg', '분홍 꽃이 핀 기와 담장 아래', '', '', false, 5),
  ('summer', 'img/summer-daylily-hall.jpg', 'img/thumb/summer-daylily-hall.jpg', '원추리꽃 너머로 보이는 전각', '', '', false, 6),
  ('summer', 'img/summer-daisy-stairs.jpg', 'img/thumb/summer-daisy-stairs.jpg', '흰 꽃이 가득 핀 돌계단과 사진 찍는 방문객', '', '', false, 7),
  ('autumn', 'img/hero-autumn.jpg', 'img/thumb/hero-autumn.jpg', '단풍과 은행이 물든 경내', '', '', true, 1),
  ('autumn', 'img/autumn-maple-tree.jpg', 'img/thumb/autumn-maple-tree.jpg', '붉은 잎이 마당을 덮은 단풍나무', '', '', false, 2),
  ('autumn', 'img/autumn-pagoda.jpg', 'img/thumb/autumn-pagoda.jpg', '단풍 아래 석탑', '', '', false, 3),
  ('autumn', 'img/autumn-maple-ginkgo.jpg', 'img/thumb/autumn-maple-ginkgo.jpg', '단풍 사이로 노랗게 선 은행나무', '', '', false, 4),
  ('autumn', 'img/autumn-ginkgo.jpg', 'img/thumb/autumn-ginkgo.jpg', '은행나무와 한련화 핀 화단', '', '', false, 5),
  ('autumn', 'img/autumn-hall.jpg', 'img/thumb/autumn-hall.jpg', '단풍에 둘러싸인 전각', '', '', false, 6),
  ('autumn', 'img/autumn-persimmon.jpg', 'img/thumb/autumn-persimmon.jpg', '감이 주렁주렁 열린 감나무', '', '', false, 7),
  ('winter', 'img/winter-path.jpg', 'img/thumb/winter-path.jpg', '눈 덮인 경내와 오르는 길', '', '', true, 1),
  ('winter', 'img/winter-pine.jpg', 'img/thumb/winter-pine.jpg', '눈 쌓인 소나무와 전각', '', '', false, 2),
  ('winter', 'img/winter-jars.jpg', 'img/thumb/winter-jars.jpg', '눈이 소복이 쌓인 장독대', '', '', false, 3),
  ('winter', 'img/winter-hall-banner.jpg', 'img/thumb/winter-hall-banner.jpg', '눈 내린 전각과 오르는 길', '', '', true, 4),
  ('winter', 'img/winter-stairs.jpg', 'img/thumb/winter-stairs.jpg', '눈 덮인 돌계단과 소나무', '', '', true, 5),
  ('flowers', 'img/flower-boksucho.jpg', 'img/thumb/flower-boksucho.jpg', '노란 복수초', '복수초', '이른 봄', false, 1),
  ('flowers', 'img/flower-peony.jpg', 'img/thumb/flower-peony.jpg', '분홍 작약', '작약', '늦봄', false, 2),
  ('flowers', 'img/flower-clematis.jpg', 'img/thumb/flower-clematis.jpg', '보랏빛 클레마티스', '클레마티스', '초여름', false, 3),
  ('flowers', 'img/flower-honeysuckle.jpg', 'img/thumb/flower-honeysuckle.jpg', '붉은인동 꽃', '붉은인동', '초여름', false, 4),
  ('flowers', 'img/summer-hollyhock.jpg', 'img/thumb/summer-hollyhock.jpg', '접시꽃이 핀 꽃밭', '접시꽃', '여름', false, 5),
  ('flowers', 'img/flower-zinnia.jpg', 'img/thumb/flower-zinnia.jpg', '백일홍과 호랑나비', '백일홍', '여름', false, 6),
  ('flowers', 'img/flower-nasturtium.jpg', 'img/thumb/flower-nasturtium.jpg', '주황·노랑 한련화', '한련화', '여름~가을', false, 7),
  ('flowers', 'img/flower-anemone.jpg', 'img/thumb/flower-anemone.jpg', '분홍 추명국', '추명국', '초가을', false, 8),
  ('tour', 'img/tour-hall.jpg', 'img/thumb/tour-hall.jpg', '오색 번이 걸린 전각', '', '', false, 1),
  ('tour', 'img/autumn-pagoda.jpg', 'img/thumb/autumn-pagoda.jpg', '단풍 아래 석탑', '', '', false, 2),
  ('tour', 'img/tour-yard.jpg', 'img/thumb/tour-yard.jpg', '붉은 단풍나무가 선 마당', '', '', false, 3),
  ('tour', 'img/tour-jars.jpg', 'img/thumb/tour-jars.jpg', '돌길 옆 장독대', '', '', false, 4),
  ('tour', 'img/summer-flower-wall.jpg', 'img/thumb/summer-flower-wall.jpg', '꽃이 핀 기와 담장', '', '', false, 5),
  ('tour', 'img/tour-path.jpg', 'img/thumb/tour-path.jpg', '돌계단과 화단 사이로 난 진입로', '', '', false, 6),
  ('tour', 'img/hall-altar.jpg', 'img/thumb/hall-altar.jpg', '연등 아래 모셔진 부처님과 후불탱화', '', '', false, 7),
  ('tour', 'img/hall-bodhisattva.jpg', 'img/thumb/hall-bodhisattva.jpg', '보관을 쓴 금빛 보살상', '', '', false, 8),
  ('tour', 'img/hall-lanterns.jpg', 'img/thumb/hall-lanterns.jpg', '법당 천장에 빼곡히 달린 연등', '', '', false, 9),
  ('events', 'img/event-bathing.jpg', 'img/thumb/event-bathing.jpg', '부처님오신날 아기 부처님을 씻기는 관불', '부처님오신날', '아기 부처님 관불', false, 1),
  ('events', 'img/event-ceremony.jpg', 'img/thumb/event-ceremony.jpg', '마당에서 열린 봄 행사', '경내 행사', '', false, 2),
  ('events', 'img/event-offering.jpg', 'img/thumb/event-offering.jpg', '정성껏 차린 공양물', '공양', '법회 공양 준비', false, 3),
  ('events', 'img/event-lantern-booth.jpg', 'img/thumb/event-lantern-booth.jpg', '연등 아래 무료 전통찻집 천막이 차려진 꽃마당', '무료 전통찻집', '연등이 걸린 봄날, 꽃마당에서 차를 나눕니다.', false, 4),
  ('events', 'img/event-teahouse.jpg', 'img/thumb/event-teahouse.jpg', '약수사 무료 전통찻집 개원 현수막이 걸린 천막', '찻집 체험', '밀크티 만들기·화전놀이 체험과 전통차 시음', false, 5),
  ('events', 'img/event-candles-night.jpg', 'img/thumb/event-candles-night.jpg', '어둠 속에 줄지어 밝힌 등불', '등불 공양', '어둠 속에 줄지어 밝힌 발원의 등불', false, 6)
) v
where not exists (select 1 from public.photos);

-- ▼ 관리자 이메일. 바꿔서 실행하세요. 여러 명이면 줄을 더 추가.
insert into public.admins (email) values ('admin@example.com') on conflict do nothing;
