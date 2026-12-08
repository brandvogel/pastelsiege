-- Pastel Siege shooting range leaderboards (v0.99.15: adds the aim trainers). Safe to run again.
create table if not exists public.range_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  course text not null, score int not null default 0, ms int not null,
  created_at timestamptz not null default now());
create index if not exists range_scores_course on public.range_scores (course, score desc, ms);
alter table public.range_scores enable row level security;
revoke all on public.range_scores from anon, authenticated;
create or replace function public.submit_range(course_ text, score_ int, ms_ int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if course_ not in ('speed', 'precision', 'long', 'moving', 'grid', 'track', 'reflex', 'micro', 'foe') then raise exception 'bad course'; end if;
  if score_ < 0 or ms_ < 1 or ms_ > 600000 then raise exception 'bad score'; end if;
  -- what is humanly possible: 20 targets take at least 4 s, Precision tops out near 10 points a shot for 60 s,
  -- Long Range can't pass 10 plates x 150 m, Moving can't pass about 4 headshots a second
  if (course_ = 'speed' and ms_ < 4000) or (course_ = 'precision' and score_ > 3000) or (course_ = 'long' and score_ > 1500)
     or (course_ = 'moving' and score_ > 40000)
     -- aim trainers: Gridshot can't pass about 5 pops a second for 60 s, Tracking 20 hits a second for 30 s,
     -- nobody reacts in under 120 ms on average, Micro and Friend or Foe can't pass about 4 hits a second
     or (course_ = 'grid' and score_ > 60000) or (course_ = 'track' and score_ > 6000) or (course_ = 'reflex' and ms_ < 120)
     or (course_ = 'micro' and score_ > 54000) or (course_ = 'foe' and score_ > 36000) then raise exception 'bad score'; end if;
  if exists (select 1 from public.range_scores s where s.user_id = auth.uid() and s.created_at > now() - interval '5 seconds') then raise exception 'slow down'; end if;
  insert into public.range_scores (user_id, course, score, ms) values (auth.uid(), course_, score_, ms_);
end $$;
revoke execute on function public.submit_range(text, int, int) from public, anon;
grant execute on function public.submit_range(text, int, int) to authenticated;
-- each player's best on a course (top 50). Speed ranks by time, the rest by points.
create or replace function public.top_range(course_ text)
returns table (username text, role text, score int, ms int, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  return query select t.username, t.role, t.score, t.ms, t.created_at from (
    select distinct on (s.user_id) p.username, p.role, s.score, s.ms, s.created_at
      from public.range_scores s join public.profiles p on p.id = s.user_id
      where s.course = course_
      order by s.user_id, case when course_ in ('speed', 'reflex') then s.ms else -s.score end, s.ms) t
    order by case when course_ in ('speed', 'reflex') then t.ms else -t.score end, t.ms limit 50;
end $$;
revoke execute on function public.top_range(text) from public, anon;
grant execute on function public.top_range(text) to authenticated;
