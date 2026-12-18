-- 쇼핑 링크 클릭 기록 (어떤 코디·플랫폼이 구매로 이어지는지 분석)
create table public.shop_clicks (
  id         bigint generated always as identity primary key,
  platform   text not null check (platform in ('ably', 'c29', 'coupang')),
  query      text not null check (char_length(query) <= 60),
  created_at timestamptz not null default now()
);
create index shop_clicks_created_idx on public.shop_clicks (created_at);

alter table public.shop_clicks enable row level security;

-- 방문자는 기록만 가능 (조회는 대시보드에서 관리자만)
create policy "anyone can log a click"
  on public.shop_clicks for insert
  to anon, authenticated
  with check (true);

revoke all on public.shop_clicks from anon, authenticated;
grant insert (platform, query) on public.shop_clicks to anon, authenticated;
