-- Everyone to email about the move: real, confirmed email addresses only.
-- Run in Supabase → SQL Editor, then click "Download CSV" (top right of the results) and save it OUTSIDE the repo,
-- for example ~/pastelsiege-private/recipients.csv. Never commit it: the GitHub repo is public.
select u.email, coalesce(p.username, '') as username
from auth.users u
left join public.profiles p on p.id = u.id
where u.email is not null
  and u.email_confirmed_at is not null                      -- confirmed addresses only (fewer bounces)
  and u.email not ilike '%@players.pastelsiege.game'        -- the old made-up addresses can't receive email
  and u.deleted_at is null
  and (u.banned_until is null or u.banned_until < now())
order by u.created_at;
