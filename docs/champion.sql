create or replace function public.champion_runs()
returns table (score int, floor int, kills int, secs int, mode text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  return query select s.score, s.floor, s.kills, s.secs, s.mode, s.created_at from public.scores s
    where s.user_id = (select t.user_id from public.scores t order by t.score desc, t.created_at limit 1)
    order by s.created_at desc limit 30;
end $$;
revoke execute on function public.champion_runs() from public, anon;
grant execute on function public.champion_runs() to authenticated;
