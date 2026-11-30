# Email every player: "we've moved to brandvogel.com"

Files here: `recipients.sql` (who gets it), `build.mjs` (the wording), `email.html` / `email.txt` (the built email),
`send.mjs` (sends it). The email list itself never goes in this folder's git history: `*.csv` is in `.gitignore`.

## 0. Before sending: make the game work at brandvogel.com

Otherwise players click the button and can't sign in.
- **Vercel** → the project → Settings → Domains: add `brandvogel.com` (and `www.brandvogel.com`).
- **Supabase** → Authentication → URL Configuration: add `https://brandvogel.com/**` to Redirect URLs (and change the
  Site URL to `https://brandvogel.com` if that's the main address now).
- **Google Cloud** → the OAuth client: add `https://brandvogel.com` to Authorised JavaScript origins.
- **Discord developer portal**: nothing to change; it redirects to Supabase, not to the game.

## 1. Get the list

Supabase → **SQL Editor** → paste `recipients.sql` → **Run** → **Download CSV**. Save it outside the repo, e.g.
`~/pastelsiege-private/recipients.csv`.

## 2. Set up sending (Resend)

Your Gmail SMTP sends at most about 500 emails a day and puts your personal address on it, so use Resend:
1. Sign up at https://resend.com → **Domains** → add `brandvogel.com` → add the DNS records it shows → wait for
   *Verified*.
2. **API Keys** → create one with *Sending access*. Keep it private (don't paste it in chat).
3. Free plan: 100 emails a day, 3,000 a month. For more in one day, use `--limit 100` each day (it carries on where it
   stopped) or upgrade for a month.

## 3. Check, test, send

```
cd ~/pastelsiege/docs/announcements/domain-move
node build.mjs                                   # after editing the wording or the dates at the top of build.mjs
node send.mjs ~/pastelsiege-private/recipients.csv        # dry run: counts, sends nothing
export RESEND_API_KEY=re_...   FROM='Pastel Siege <hello@brandvogel.com>'
node send.mjs ~/pastelsiege-private/recipients.csv --send --only you@yourmail.com   # one test to yourself
node send.mjs ~/pastelsiege-private/recipients.csv --send --limit 100               # for real (repeat daily)
```

Open the test in Gmail and on your phone before the real send. Everyone gets their own email; nobody sees other
addresses. `recipients.csv.sent.txt` (next to the CSV) remembers who has it, so nobody gets it twice.
