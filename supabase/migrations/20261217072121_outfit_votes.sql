-- 코디 좋아요/싫어요 투표 (로그인 없이 익명 투표)
-- voter_id: 브라우저마다 localStorage에 만들어 두는 무작위 UUID (개인정보 아님)

create table public.outfit_votes (
  id         bigint generated always as identity primary key,
  tier       smallint not null check (tier between 0 and 7),
  gender     text     not null check (gender in ('men', 'women')),
  vote       smallint not null check (vote in (1, -1)),
  voter_id   uuid     not null,
  vote_date  date     not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  -- 한 브라우저는 하루에 같은 코디(온도 단계+성별)에 한 번만 투표
  unique (voter_id, tier, gender, vote_date)
);

-- 오늘 집계 조회용 인덱스
create index outfit_votes_day_idx on public.outfit_votes (vote_date, tier, gender);

alter table public.outfit_votes enable row level security;

-- 누구나 집계를 볼 수 있음
create policy "anyone can read votes"
  on public.outfit_votes for select
  to anon, authenticated
  using (true);

-- 누구나 오늘 날짜로만 투표 가능 (과거/미래 날짜 조작 방지)
create policy "anyone can vote for today"
  on public.outfit_votes for insert
  to anon, authenticated
  with check (vote_date = (now() at time zone 'Asia/Seoul')::date);

-- 수정/삭제 정책 없음 → 투표는 변경·삭제 불가

-- Data API 노출: 필요한 권한만 명시적으로 부여
revoke all on public.outfit_votes from anon, authenticated;
grant select on public.outfit_votes to anon, authenticated;
grant insert (tier, gender, vote, voter_id) on public.outfit_votes to anon, authenticated;

-- 실시간 집계 업데이트
alter publication supabase_realtime add table public.outfit_votes;
