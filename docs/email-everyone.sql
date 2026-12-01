-- "Email everyone" panel on the in-game ADMIN page (admins and the owner only).
-- The page writes the email and calls these functions. Emails go into a queue in the private schema (the website
-- can't read it), and a job sends them through Resend, at most `daily_cap` in any 24 hours (Resend's free plan: 100).
-- Uses the same Resend key in the Vault as docs/watch-alerts.sql ('resend_api_key').
--
-- STEP 1 (once): Supabase → Database → Extensions: turn on pg_cron. Then run everything below in the SQL Editor.
-- STEP 2 (once): set the sender, on a domain verified in Resend (run on its own, with your address):
--   update private.mail_settings set from_addr = 'Pastel Siege <hello@brandvogel.com>';
-- Paid Resend plan? Raise the limit:   update private.mail_settings set daily_cap = 3000;

create extension if not exists pg_net with schema extensions;
create schema if not exists private;
revoke all on schema private from anon, authenticated;

create table if not exists private.mail_settings (
  id        int primary key default 1 check (id = 1),
  from_addr text not null default '',
  daily_cap int  not null default 100
);
insert into private.mail_settings (id) values (1) on conflict do nothing;

create table if not exists private.mail_jobs (
  id         bigserial primary key,
  subject    text not null,
  html       text not null,
  txt        text not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  cancelled  boolean not null default false
);
create table if not exists private.mail_queue (
  job_id   bigint not null references private.mail_jobs (id) on delete cascade,
  email    text not null,
  username text not null default '',
  sent_at  timestamptz,
  primary key (job_id, email)
);
create table if not exists private.mail_log (sent_at timestamptz not null default now(), n int not null);
alter table private.mail_settings enable row level security;
alter table private.mail_jobs enable row level security;
alter table private.mail_queue enable row level security;
alter table private.mail_log enable row level security;
revoke all on all tables in schema private from anon, authenticated;

-- who gets it: real, confirmed addresses only (same rules as docs/announcements/domain-move/recipients.sql)
create or replace function private.mail_recipients() returns table (email text, username text)
language sql stable security definer set search_path = '' as $$
  select distinct on (lower(u.email)) lower(u.email), coalesce(p.username, '')
  from auth.users u left join public.profiles p on p.id = u.id
  where u.email is not null and u.email_confirmed_at is not null
    and u.email not ilike '%@players.pastelsiege.game'
    and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
  order by lower(u.email) $$;

create or replace function private.mail_fill(t text, username text) returns text
language sql immutable set search_path = '' as $$
  select replace(t, '{{username}}', coalesce(nullif(replace(replace(replace(replace(username, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), ''), 'there')) $$;

-- sends the next batch (up to 100, and never over the daily limit). Runs every minute from pg_cron.
create or replace function private.mail_pump() returns int
language plpgsql security definer set search_path = '' as $$
declare s private.mail_settings; k text; room int; batch jsonb; n int;
begin
  select * into s from private.mail_settings where id = 1;
  if s.from_addr = '' then return 0; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'resend_api_key';
  if k is null then return 0; end if;
  room := s.daily_cap - coalesce((select sum(l.n) from private.mail_log l where l.sent_at > now() - interval '24 hours'), 0);
  if room <= 0 then return 0; end if;
  with next as (
    select q.job_id, q.email, q.username from private.mail_queue q join private.mail_jobs j on j.id = q.job_id
    where q.sent_at is null and not j.cancelled order by q.job_id, q.email limit least(room, 100) for update of q skip locked
  ), done as (
    update private.mail_queue q set sent_at = now() from next where q.job_id = next.job_id and q.email = next.email returning q.job_id, q.email, q.username
  )
  select jsonb_agg(jsonb_build_object('from', s.from_addr, 'to', jsonb_build_array(d.email),
           'subject', replace(j.subject, '{{username}}', coalesce(nullif(d.username, ''), 'there')),
           'html', private.mail_fill(j.html, d.username), 'text', replace(j.txt, '{{username}}', coalesce(nullif(d.username, ''), 'there')))), count(*)
    into batch, n from done d join private.mail_jobs j on j.id = d.job_id;
  if coalesce(n, 0) = 0 then return 0; end if;
  insert into private.mail_log (n) values (n);
  perform net.http_post(url := 'https://api.resend.com/emails/batch', body := batch,
    headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json'));
  return n;
end $$;

-- the panel: how many would get it, whether sending is set up, and recent sends with their progress
create or replace function public.admin_mail_info() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s private.mail_settings;
begin
  if public.my_rank() < 3 then raise exception 'not allowed'; end if;
  select * into s from private.mail_settings where id = 1;
  return jsonb_build_object(
    'recipients', (select count(*) from private.mail_recipients()),
    'from', s.from_addr, 'cap', s.daily_cap,
    'key', exists (select 1 from vault.secrets where name = 'resend_api_key'),
    'cron', exists (select 1 from pg_extension where extname = 'pg_cron'),
    'sent24h', coalesce((select sum(l.n) from private.mail_log l where l.sent_at > now() - interval '24 hours'), 0),
    'jobs', coalesce((select jsonb_agg(x order by x.id desc) from (
      select j.id, j.subject, j.created_at, j.cancelled, count(q.*) as total, count(q.sent_at) as sent
      from private.mail_jobs j left join private.mail_queue q on q.job_id = j.id
      group by j.id order by j.id desc limit 8) x), '[]'::jsonb));
end $$;

-- test = true: send it to you only, right now. test = false: queue it for everyone.
create or replace function public.admin_mail_send(subject text, html text, txt text, test boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s private.mail_settings; k text; me text; who text; jid bigint; n int;
begin
  if public.my_rank() < 3 then raise exception 'not allowed'; end if;
  if coalesce(trim(subject), '') = '' or coalesce(trim(html), '') = '' then raise exception 'The email needs a subject and some text.'; end if;
  if length(subject) > 200 or length(html) > 200000 or length(txt) > 50000 then raise exception 'The email is too long.'; end if;
  select * into s from private.mail_settings where id = 1;
  if s.from_addr = '' then raise exception 'No sender set yet: run step 2 in docs/email-everyone.sql.'; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'resend_api_key';
  if k is null then raise exception 'No Resend key in the Vault yet (resend_api_key).'; end if;
  if test then
    select u.email, coalesce(p.username, '') into me, who from auth.users u left join public.profiles p on p.id = u.id where u.id = auth.uid();
    if me is null then raise exception 'Your account has no email address.'; end if;
    perform net.http_post(url := 'https://api.resend.com/emails',
      body := jsonb_build_object('from', s.from_addr, 'to', jsonb_build_array(me),
        'subject', '[TEST] ' || replace(subject, '{{username}}', coalesce(nullif(who, ''), 'there')),
        'html', private.mail_fill(html, who), 'text', replace(txt, '{{username}}', coalesce(nullif(who, ''), 'there'))),
      headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json'));
    return jsonb_build_object('test', true, 'to', me);
  end if;
  insert into private.mail_jobs (subject, html, txt, created_by) values (subject, html, txt, auth.uid()) returning id into jid;
  insert into private.mail_queue (job_id, email, username) select jid, r.email, r.username from private.mail_recipients() r;
  get diagnostics n = row_count;
  perform private.mail_pump(); -- the first batch goes now
  return jsonb_build_object('test', false, 'job', jid, 'total', n);
end $$;

create or replace function public.admin_mail_cancel(job bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_rank() < 3 then raise exception 'not allowed'; end if;
  update private.mail_jobs set cancelled = true where id = job;
end $$;

revoke all on function public.admin_mail_info() from public, anon;
revoke all on function public.admin_mail_send(text, text, text, boolean) from public, anon;
revoke all on function public.admin_mail_cancel(bigint) from public, anon;
grant execute on function public.admin_mail_info() to authenticated;
grant execute on function public.admin_mail_send(text, text, text, boolean) to authenticated;
grant execute on function public.admin_mail_cancel(bigint) to authenticated;
revoke all on function private.mail_pump() from public, anon, authenticated;

-- send the queue every minute (needs pg_cron, step 1)
select cron.unschedule('mail-pump') where exists (select 1 from cron.job where jobname = 'mail-pump');
select cron.schedule('mail-pump', '* * * * *', 'select private.mail_pump()');

-- Did Resend accept the last batches?   select status_code, content, created from net._http_response order by created desc limit 5;
