-- STAFF page: full control over one player (the MANAGE button next to each player).
-- Run this whole file once in Supabase → SQL Editor. Every function checks the caller's rank again here, so changing
-- the game can't give anyone these powers.
--
-- Who may do what (you can only act on players ranked BELOW you, or on yourself):
--   moderator+  see a player's details, rename them, clear their leaderboard scores, and send them things in the game:
--               a staff gun, a secret code, cash, a full heal, weather, a message, or end their run
--   admin+      also see and change their email, confirm it, ban / unban, sign them out everywhere, give player XP,
--               send them to a floor, spawn a boss on them, and read the staff log
-- In-game actions are queued here and picked up by the player's game within about 10 seconds (if they're not in a
-- run, gifts wait for their next run).

create schema if not exists private;
revoke all on schema private from anon, authenticated;

create table if not exists private.staff_actions (
  id bigserial primary key,
  target uuid not null references auth.users (id) on delete cascade,
  by_name text not null,
  action text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists staff_actions_target on private.staff_actions (target, id);
create table if not exists private.staff_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  by_name text, target_name text, what text, detail text
);
alter table private.staff_actions enable row level security;
alter table private.staff_log enable row level security;
revoke all on private.staff_actions, private.staff_log from anon, authenticated;

-- the player by username, if the caller outranks them (or it's the caller); raises otherwise
create or replace function private.staff_target(name text, need int) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare me int := public.my_rank(); p public.profiles;
begin
  if me < need then raise exception 'not allowed'; end if;
  select * into p from public.profiles where username = lower(trim(name));
  if not found then raise exception 'no player called %', name; end if;
  if p.id <> auth.uid() and public.rank_of(p.role) >= me then raise exception 'You can only manage players ranked below you.'; end if;
  return p;
end $$;
create or replace function private.staff_note(target text, what text, detail text) returns void
language sql security definer set search_path = '' as $$
  insert into private.staff_log (by_name, target_name, what, detail)
  values ((select username from public.profiles where id = auth.uid()), target, what, left(detail, 300)) $$;

-- everything about one player
create or replace function public.staff_player(name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 2); u auth.users; admin boolean := public.my_rank() >= 3;
begin
  select * into u from auth.users where id = p.id;
  return jsonb_build_object(
    'username', p.username, 'role', p.role, 'created_at', u.created_at, 'last_seen', p.last_seen, 'last_sign_in', u.last_sign_in_at,
    'room', case when admin then p.room end, 'kicked_until', p.kicked_until, 'muted_until', p.muted_until,
    'email', case when admin then u.email else regexp_replace(coalesce(u.email, ''), '^(.).*(@.*)$', '\1•••\2') end,
    'confirmed', u.email_confirmed_at is not null, 'banned_until', u.banned_until,
    'providers', coalesce((select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = p.id), '[]'::jsonb),
    'best', (select max(s.score) from public.scores s where s.user_id = p.id),
    'runs', (select count(*) from public.scores s where s.user_id = p.id),
    'pending', (select count(*) from private.staff_actions a where a.target = p.id));
end $$;

create or replace function public.staff_rename(name text, new_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 2); n text := lower(trim(new_name));
begin
  if n !~ '^[a-z0-9_]{3,16}$' then raise exception 'Usernames are 3 to 16 letters, numbers or _.'; end if;
  if exists (select 1 from public.profiles where username = n and id <> p.id) then raise exception 'That username is taken.'; end if;
  update public.profiles set username = n where id = p.id;
  perform private.staff_note(p.username, 'rename', 'to ' || n);
end $$;

create or replace function public.staff_set_email(name text, new_email text, confirmed boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 3); e text := lower(trim(new_email));
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'That doesn''t look like an email address.'; end if;
  if exists (select 1 from auth.users where lower(email) = e and id <> p.id) then raise exception 'Another account uses that email.'; end if;
  update auth.users set email = e, email_confirmed_at = case when confirmed then now() end, email_change = '', email_change_token_new = '',
    updated_at = now() where id = p.id;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', e), updated_at = now()
    where user_id = p.id and provider = 'email';
  perform private.staff_note(p.username, 'email', case when confirmed then 'changed (confirmed)' else 'changed (unconfirmed)' end);
end $$;

create or replace function public.staff_confirm_email(name text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 3);
begin
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = p.id;
  perform private.staff_note(p.username, 'confirm email', '');
end $$;

-- minutes = 0 lifts the ban. A banned player can't sign in or stay signed in.
create or replace function public.staff_ban(name text, minutes int) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 3);
begin
  if p.id = auth.uid() then raise exception 'You can''t ban yourself.'; end if;
  update auth.users set banned_until = case when minutes > 0 then now() + make_interval(mins => least(minutes, 5256000)) end, updated_at = now() where id = p.id;
  if minutes > 0 then
    delete from auth.sessions where user_id = p.id;
    delete from auth.refresh_tokens where user_id = p.id::text;
    update public.profiles set kicked_until = now() + make_interval(mins => least(minutes, 5256000)), room = null where id = p.id;
  else update public.profiles set kicked_until = null where id = p.id; end if;
  perform private.staff_note(p.username, case when minutes > 0 then 'ban' else 'unban' end, case when minutes > 0 then minutes || ' min' else '' end);
end $$;

create or replace function public.staff_signout(name text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 3);
begin
  delete from auth.sessions where user_id = p.id;
  delete from auth.refresh_tokens where user_id = p.id::text;
  perform private.staff_note(p.username, 'sign out everywhere', '');
end $$;

create or replace function public.staff_clear_scores(name text) returns int
language plpgsql security definer set search_path = '' as $$
declare p public.profiles := private.staff_target(name, 2); n int;
begin
  delete from public.scores where user_id = p.id; get diagnostics n = row_count;
  perform private.staff_note(p.username, 'clear scores', n || ' removed');
  return n;
end $$;

-- send something to their game: gun, code, cash, heal, weather, message, end (moderator+); xp, floor, boss (admin+)
create or replace function public.staff_act(name text, action text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare need int := case when action in ('xp', 'floor', 'boss') then 3 else 2 end; p public.profiles := private.staff_target(name, need);
begin
  if action not in ('gun', 'code', 'cash', 'heal', 'weather', 'msg', 'end', 'xp', 'floor', 'boss') then raise exception 'unknown action'; end if;
  if length(data::text) > 2000 then raise exception 'too long'; end if;
  if (select count(*) from private.staff_actions a where a.target = p.id) >= 50 then raise exception 'They have 50 things waiting already.'; end if;
  insert into private.staff_actions (target, by_name, action, data)
    values (p.id, (select username from public.profiles where id = auth.uid()), action, coalesce(data, '{}'));
  perform private.staff_note(p.username, action, data::text);
end $$;

-- the player's game picks up what staff sent it (and it's removed once picked up)
create or replace function public.my_staff_actions() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare out jsonb;
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  with gone as (delete from private.staff_actions a where a.target = auth.uid() returning a.id, a.by_name, a.action, a.data)
  select coalesce(jsonb_agg(jsonb_build_object('by', by_name, 'action', action, 'data', data) order by id), '[]'::jsonb) into out from gone;
  return out;
end $$;

drop function if exists public.staff_log_list(int);
create function public.staff_log_list(lim int default 60) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_rank() < 3 then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(to_jsonb(l) order by l.id desc) from (select * from private.staff_log order by id desc limit least(lim, 200)) l), '[]'::jsonb);
end $$;

do $$ declare f text; begin
  foreach f in array array['staff_player(text)', 'staff_rename(text, text)', 'staff_set_email(text, text, boolean)', 'staff_confirm_email(text)',
    'staff_ban(text, int)', 'staff_signout(text)', 'staff_clear_scores(text)', 'staff_act(text, text, jsonb)', 'my_staff_actions()', 'staff_log_list(int)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function private.staff_target(text, int), private.staff_note(text, text, text) from public, anon, authenticated;
