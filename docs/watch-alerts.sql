-- Email alerts when a watched player starts a game (solo, daily, resumed run, co-op host or co-op join).
-- The game calls public.played(mode) when a signed-in player starts; this checks a PRIVATE watch list and, for
-- players on it, emails you through Resend. The watch list lives in the "private" schema, which the website's API
-- can't read, so players can't see who is watched. Keep player IDs and your email OUT of this file (the repo is public):
-- you add them in step 3, in the SQL Editor only.
--
-- STEP 1 (once): run everything below in Supabase → SQL Editor.

create extension if not exists pg_net with schema extensions;   -- lets the database make the web request to Resend
create schema if not exists private;
revoke all on schema private from anon, authenticated;

create table if not exists private.watch (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  notify_email text not null,                 -- your inbox
  from_addr    text not null,                 -- a sender on a domain verified in Resend, e.g. 'Pastel Siege <alerts@brandvogel.com>'
  note         text,                          -- why they're watched (just for you)
  last_sent    timestamptz
);
alter table private.watch enable row level security;   -- no policies = no website access at all (the function below still works)
revoke all on private.watch from anon, authenticated;

create or replace function public.played(mode text default 'run') returns void
language plpgsql security definer set search_path = '' as $$
declare w private.watch; k text; who text; m text;
begin
  if auth.uid() is null then return; end if;
  select * into w from private.watch where user_id = auth.uid();
  if not found then return; end if;
  if w.last_sent > now() - interval '30 seconds' then return; end if;        -- one email per game start, not duplicates
  update private.watch set last_sent = now() where user_id = w.user_id;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'resend_api_key';
  if k is null then return; end if;
  select username into who from public.profiles where id = w.user_id;
  m := left(regexp_replace(coalesce(mode, 'run'), '[^a-z-]', '', 'g'), 20);
  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    body    := jsonb_build_object(
      'from', w.from_addr, 'to', jsonb_build_array(w.notify_email),
      'subject', format('Pastel Siege: %s just started a game (%s)', coalesce(who, 'a watched player'), m),
      'text', format(E'%s (%s) started a game.\n\nType: %s\nTime: %s (Sydney)\nNote: %s\n\nSee them online: ADMIN page in the game.',
        coalesce(who, '?'), w.user_id, m, to_char(now() at time zone 'Australia/Sydney', 'Dy DD Mon YYYY HH24:MI:SS'), coalesce(w.note, '-'))),
    headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json'));
end $$;
revoke all on function public.played(text) from public, anon;
grant execute on function public.played(text) to authenticated;

-- STEP 2 (once): save your Resend API key in Supabase's encrypted Vault. Run this on its own, with your real key:
--   select vault.create_secret('re_YOUR_KEY', 'resend_api_key');
-- (To replace it later: select vault.update_secret((select id from vault.secrets where name = 'resend_api_key'), 're_NEW_KEY');)
--
-- STEP 3: watch a player (run on its own, with your details):
--   insert into private.watch (user_id, notify_email, from_addr, note)
--   values ('PLAYER-UUID', 'you@yourmail.com', 'Pastel Siege <alerts@brandvogel.com>', 'why');
--
-- Stop watching:   delete from private.watch where user_id = 'PLAYER-UUID';
-- See the list:    select w.*, p.username from private.watch w left join public.profiles p on p.id = w.user_id;
-- Did it send?     select id, status_code, content, created from net._http_response order by created desc limit 5;
