# Update posts on Discord

When a new version of Pastel Siege goes live, GitHub posts its notes from `CHANGELOG.md` to a channel on the Pastel
Siege Discord, with a link to the full changelog on the website. It's a GitHub workflow called **Post changelog to
Discord**, so there's no bot to keep running. It needs these steps once.

## 1. Make a webhook in Discord

A webhook is a private link that can post in one channel.

1. In Discord, open the Pastel Siege server, click the server name (top left) → **Server Settings**.
2. **Integrations** → **Webhooks** → **New Webhook**. (With no webhooks yet, the button says **Create Webhook**.)
3. Click the new webhook to open it:
   - **Name**: Pastel Siege
   - **Channel**: where the updates go, for example **#updates** (a normal text channel, not a forum).
   - Click the round picture and upload the game icon as its avatar (a square PNG or JPG).
4. **Save Changes**, then **Copy Webhook URL**.

## 2. Give it to GitHub

1. Open https://github.com/brandvogel/pastelsiege/settings/secrets/actions/new
2. **Name**: `DISCORD_WEBHOOK_URL`
3. **Secret**: paste the webhook URL (it starts with `https://discord.com/api/webhooks/`).
4. **Add secret**.

## 3. Optional: ping a role with each post

1. In Discord, turn on Developer Mode: **User Settings** (the cog by your name) → **Advanced** → **Developer Mode**.
2. **Server Settings** → **Roles**, click **⋯** next to the role (for example @Updates) → **Copy Role ID**. It's a
   long number.
3. On GitHub, open https://github.com/brandvogel/pastelsiege/settings/variables/actions/new (that's Settings →
   Secrets and variables → Actions → the **Variables** tab → **New repository variable**).
   **Name**: `DISCORD_ROLE_ID`, **Value**: the number. **Add variable**.

If the post shows the role but nobody gets a ping, turn on **Allow anyone to @mention this role** for that role
(Server Settings → Roles). To stop the pings, delete the variable. Nothing written in the changelog can ping anyone:
`@everyone`, `@here` and names in the notes stay plain text.

## 4. Test it

1. Open https://github.com/brandvogel/pastelsiege/actions, click **Post changelog to Discord** on the left, then
   **Run workflow** on the right.
2. Tick **Dry run**, then the green **Run workflow** button. When the run has a green tick, click it: the page shows
   the message it would post. Nothing is posted.
3. If the newest update hasn't been posted yet (for example, it went out before you added the secret), run it again
   without **Dry run** to post it now. To post an older update, type its version (like `0.99.3`) in the version box.

## When does it post?

After every push to `main` that raises the version in `package.json`. It first waits until the website has the new
version (up to 15 minutes, while Vercel puts it online), so a post never sends players to an update they can't get
yet. Pushes that don't change the version post nothing.

- Write the version's `## v…` section in `CHANGELOG.md` in the same push as the new version. Without it, the run
  stops and posts nothing.
- If a run fails (a red cross on the Actions page), click it to see why. Once it's fixed, post the update with
  **Run workflow**.

## Keep the webhook URL secret

Anyone who has the webhook URL can post in that channel, so never put it in the code, a screenshot or a chat. GitHub
keeps the secret hidden, even in the run logs. If it leaks: in Discord, open the webhook (step 1) → **Delete
Webhook**, make a new one, and save its URL over the old secret (on the secrets page, the pencil next to
`DISCORD_WEBHOOK_URL`).
