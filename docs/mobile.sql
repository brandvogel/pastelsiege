-- Phone leaderboard (v0.99.15). Supabase → SQL Editor → New query → paste → Run. Running it again is fine.
-- Runs now say how they were played: 'pc' (mouse, keyboard or controller) or 'touch' (a phone or tablet,
-- checked by the game: see touch_v*.js). Touch runs can use aim assist, so they get their own board and
-- never mix with the computer board.
alter table public.scores add column if not exists input text not null default 'pc';
create index if not exists scores_input_mode_score on public.scores (input, mode, score desc);

create or replace function public.submit_score(score_ int, floor_ int, kills_ int, secs_ int, mode_ text, input_ text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if mode_ not in ('easy', 'normal', 'hard', 'daily') then raise exception 'bad mode'; end if;
  if input_ not in ('pc', 'touch') then raise exception 'bad input'; end if;
  if score_ < 1 or score_ > 100000000 or floor_ < 1 or floor_ > 1000 or kills_ < 0 or secs_ < 0 then raise exception 'bad score'; end if;
  if exists (select 1 from public.scores s where s.user_id = auth.uid() and s.created_at > now() - interval '15 seconds') then raise exception 'slow down'; end if;
  insert into public.scores (user_id, score, floor, kills, secs, mode, input) values (auth.uid(), score_, floor_, kills_, secs_, mode_, input_);
end $$;
revoke execute on function public.submit_score(int, int, int, int, text, text) from public, anon;
grant execute on function public.submit_score(int, int, int, int, text, text) to authenticated;

-- the computer board: only mouse / keyboard / controller runs
create or replace function public.top_scores(mode_ text default 'all')
returns table (username text, role text, score int, floor int, kills int, mode text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  return query select t.username, t.role, t.score, t.floor, t.kills, t.mode, t.created_at from (
    select distinct on (s.user_id) p.username, p.role, s.score, s.floor, s.kills, s.mode, s.created_at
      from public.scores s join public.profiles p on p.id = s.user_id
      where s.input = 'pc' and (mode_ = 'all' or s.mode = mode_)
      order by s.user_id, s.score desc) t
    order by t.score desc limit 100;
end $$;
revoke execute on function public.top_scores(text) from public, anon;
grant execute on function public.top_scores(text) to authenticated;

-- either board by name ('pc' or 'touch')
create or replace function public.top_scores_by(mode_ text default 'all', input_ text default 'pc')
returns table (username text, role text, score int, floor int, kills int, mode text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  return query select t.username, t.role, t.score, t.floor, t.kills, t.mode, t.created_at from (
    select distinct on (s.user_id) p.username, p.role, s.score, s.floor, s.kills, s.mode, s.created_at
      from public.scores s join public.profiles p on p.id = s.user_id
      where s.input = input_ and (mode_ = 'all' or s.mode = mode_)
      order by s.user_id, s.score desc) t
    order by t.score desc limit 100;
end $$;
revoke execute on function public.top_scores_by(text, text) from public, anon;
grant execute on function public.top_scores_by(text, text) to authenticated;
notify pgrst, 'reload schema';
