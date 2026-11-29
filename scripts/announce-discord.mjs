// Posts a version's notes from CHANGELOG.md to the Pastel Siege Discord through a webhook, once that version is live.
// GitHub runs it after every release (.github/workflows/discord-changelog.yml); setup: docs/discord-announcements.md.
// Preview without posting: npm run announce:preview (another version: npm run announce:preview -- 0.99.3)
//
// Node 20+, no packages. Settings come from environment variables:
//   DISCORD_WEBHOOK_URL   the webhook. Anyone who has it can post in the channel, so it's never printed
//   DISCORD_ROLE_ID       optional: the ID (only digits) of a role to ping with each post
//   EVENT_NAME=push       after a push: post only if it raised the version (BEFORE_SHA is the commit before the push),
//                         and only once the site has it. Any other run (Run workflow, or by hand) posts straight away
//   INPUT_VERSION         post this version's notes instead of the one in package.json
//   DRY_RUN=1             print the message instead of posting it (or --dry-run)
//   SITE_URL, WAIT_MINUTES  the page that shows which version is live, and how long to wait for it (15 minutes)
//   ALLOW_TEST_WEBHOOK=1  tests only: allows a stand-in webhook on http://127.0.0.1
import { readFileSync, appendFileSync, realpathSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://www.pastelsiege.com';
export const LIMITS = { description: 4096, embeds: 6000, cut: 3800 }; // Discord's limits, and where long notes are cut
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SECRETS = 'https://github.com/brandvogel/pastelsiege/settings/secrets/actions';
const RERUN = 'Actions → Post changelog to Discord → Run workflow';
const HOSTS = ['discord.com', 'discordapp.com', 'ptb.discord.com', 'canary.discord.com'];
const VERSION = /^\d+\.\d+\.\d+$/;
const sleep = ms => new Promise(done => setTimeout(done, ms));

export const changelogLink = version => `${SITE}/changelog#v${version}`;

// The notes under '## v0.99.4' (or '## v0.99.0 (unreleased)', '## v0.95.0 — 2026-11-26'), up to the next version.
export function extractSection(changelog, version) {
  const lines = changelog.replace(/\r\n?/g, '\n').split('\n');
  const v = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp(`^##\\s+\\[?v?${v}\\]?(?![\\w.-])`); // so 0.99.4 never picks up 0.99.40
  let start = -1, end = lines.length, code = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) code = !code;
    if (code) continue;
    if (start < 0) { if (heading.test(lines[i])) start = i + 1; }
    else if (/^#{1,2}\s/.test(lines[i])) { end = i; break; }
  }
  if (start < 0) throw new Error(`CHANGELOG.md has no "## v${version}" section`);
  const notes = lines.slice(start, end).join('\n').replace(/^\s*\n/, '').trimEnd();
  if (!notes.trim()) throw new Error(`The "## v${version}" section of CHANGELOG.md is empty`);
  return notes;
}

// CHANGELOG.md markdown → Discord markdown: '### Title' → '**Title**', '- ' → '• ', '  - ' → '  ◦ ', and the file's
// hard-wrapped lines joined back into the bullet or paragraph they belong to. **bold**, *italic* and `code` stay.
export function toDiscord(md) {
  const blocks = [], indents = [];
  let open = null, code = null, gap = false;
  const add = block => { block.gap = gap; gap = false; blocks.push(block); return block; };
  for (const raw of md.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd(), fence = line.match(/^\s*(```|~~~)/);
    let m;
    if (code) { code.lines.push(line); if (fence?.[1] === code.fence) code = null; }
    else if (fence) { code = add({ kind: 'code', fence: fence[1], lines: [line.trim()] }); open = null; }
    else if (!line.trim()) { open = null; gap = true; }
    else if ((m = line.match(/^ {0,3}#{1,6}\s+(.*?)(?:\s+#+)?$/))) {
      add({ kind: 'heading', text: m[1].replace(/\*\*/g, '') }); open = null; indents.length = 0;
    } else if ((m = line.match(/^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/)) && !(/\d/.test(m[2]) && open && !open.mark)) {
      const indent = m[1].replace(/\t/g, '    ').length; // nesting follows the indent, however many spaces it uses
      while (indents.length && indent < indents.at(-1)) indents.pop();
      if (!indents.length || indent > indents.at(-1)) indents.push(indent);
      const mark = /\d/.test(m[2]) ? m[2] : '';
      open = add({ kind: 'item', level: indents.length - 1, mark, text: m[3].trim() });
    } else if (/^\s*>/.test(line) && !open) { add({ kind: 'quote', text: line.trim() }); open = null; }
    // a wrapped line joins the bullet or paragraph above, even one that starts like "50. Bots" or "> HUD" (as on the
    // website, which has no numbered lists or quotes)
    else if (open) open.text += ' ' + line.trim();
    else { open = add({ kind: 'para', text: line.trim() }); indents.length = 0; }
  }
  return blocks.map((b, i) => {
    const prev = blocks[i - 1];
    const before = !prev ? '' : b.kind === 'heading' ? '\n\n' : prev.kind === 'heading' ? '\n'
      : prev.kind === b.kind && (b.kind === 'item' || b.kind === 'quote') ? '\n' : b.gap ? '\n\n' : '\n';
    return before + (b.kind === 'heading' ? `**${b.text}**`
      : b.kind === 'item' ? '  '.repeat(b.level) + (b.mark || (b.level ? '◦' : '•')) + ' ' + b.text
      : b.kind === 'code' ? b.lines.join('\n') + (b === code ? '\n' + b.fence : '')
      : b.text);
  }).join('');
}

// The embed's text: the notes, then the Play now line. Notes too long for one post are cut after a whole line (never
// partway through a bullet), with a link to the rest on the website.
export function embedDescription(notes, version) {
  const play = `▶ Play now: ${SITE}`;
  if (notes.length + 2 + play.length <= LIMITS.description) return `${notes}\n\n${play}`;
  const kept = [];
  let size = 0;
  for (const line of notes.split('\n')) { if ((size += line.length + 1) > LIMITS.cut) break; kept.push(line); }
  while (kept.length && (!kept.at(-1).trim() || /^\*\*[^*]+\*\*$/.test(kept.at(-1)))) kept.pop(); // no lone heading
  let cut = kept.length ? kept.join('\n') : cutAtWord(notes, LIMITS.cut);
  if ((cut.match(/^\s*(```|~~~)/gm) || []).length % 2) cut += '\n```';
  return `${cut}\n\n…and more: ${changelogLink(version)}\n\n${play}`;
}
const cutAtWord = (text, max) => {
  let s = text.slice(0, max - 1);
  if (/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1); // don't split an emoji in half
  return s.replace(/\s+\S*$/, '') + '…';
};

// a role to ping: its ID, all digits. Anything else pings nobody.
export const roleIdFrom = value => {
  const id = String(value ?? '').trim();
  return /^\d{1,20}$/.test(id) ? id : '';
};

// The webhook message: one embed in the game's coral. Mentions are switched off, so nothing in the notes can ping
// anyone (@everyone, @here, users or roles); only the role in DISCORD_ROLE_ID, if there is one, is pinged.
export function buildPayload({ version, section, roleId, now = new Date() }) {
  const role = roleIdFrom(roleId);
  const embed = {
    title: `Pastel Siege v${version} is out!`,
    url: changelogLink(version),
    description: embedDescription(toDiscord(section), version),
    color: 0xE07A5F,
    footer: { text: 'Pastel Siege update' },
    timestamp: now.toISOString(),
  };
  if (embed.title.length + embed.description.length + embed.footer.text.length > LIMITS.embeds) {
    throw new Error('The message is longer than Discord allows');
  }
  return {
    username: 'Pastel Siege',
    ...(role ? { content: `<@&${role}>` } : {}),
    embeds: [embed],
    allowed_mentions: role ? { parse: [], roles: [role] } : { parse: [] },
  };
}

const parts = v => (VERSION.test(v ?? '') ? v.split('.').map(Number) : null);
// 1 if a is newer than b, -1 if older, 0 if the same, null if either isn't MAJOR.MINOR.PATCH
export function compareVersions(a, b) {
  const x = parts(a), y = parts(b);
  if (!x || !y) return null;
  const i = x.findIndex((n, j) => n !== y[j]);
  return i < 0 ? 0 : x[i] > y[i] ? 1 : -1;
}

// A push announces a version only if it went up: the same version, or a revert to an older one, posts nothing.
export const versionChanged = (previous, current) => {
  const c = compareVersions(current, previous);
  return c === null ? previous !== current : c > 0;
};

// The version in package.json just before the push, from git (the workflow checks out the whole history), or why
// it can't be known.
export function previousVersion(before, cwd = ROOT) {
  if (!before || /^0+$/.test(before)) {
    return { why: 'this push has no earlier commit to compare with (a new branch or a force push)' };
  }
  if (!/^[0-9a-f]{7,64}$/i.test(before)) return { why: "BEFORE_SHA isn't a commit id" };
  const git = spawnSync('git', ['show', `${before}:package.json`], { cwd, encoding: 'utf8' });
  if (git.status !== 0) {
    const reason = (git.stderr || git.error?.message || '').trim().split('\n')[0];
    return { why: `git couldn't read package.json from the commit before the push (${reason})` };
  }
  try { return { version: JSON.parse(git.stdout).version }; }
  catch { return { why: "package.json before the push isn't valid JSON" }; }
}

// the newest game_v….js the page loads
export const siteVersion = html => [...html.matchAll(/game_v(\d+\.\d+\.\d+)\.js/g)]
  .map(m => m[1]).sort((a, b) => compareVersions(b, a))[0] ?? null;
// live: the page loads this version's game file (or a newer one, if the next update beat this post to it)
export const isLive = (html, version) =>
  html.includes(`game_v${version}.js`) || compareVersions(siteVersion(html), version) === 1;

// After a push, Vercel needs a minute or two to put the new version online. Posting before that would send players
// to the old game, so this loads the page every 15 s (a fresh copy every time, never a cached one) until it's there,
// for up to `minutes`: slow or unanswered checks use up that time too, so it always gives up before the job's timeout.
export async function waitUntilLive({
  version, siteUrl = `${SITE}/`, minutes = 15, every = 15_000, fetchImpl = fetch, wait = sleep, log = console.log,
}) {
  const tries = Math.floor((minutes * 60_000) / every) + 1, end = Date.now() + minutes * 60_000;
  for (let i = 1; i <= tries; i++) {
    const url = new URL(siteUrl);
    url.searchParams.set('deploy-check', `${Date.now().toString(36)}-${i}`);
    let state;
    try {
      const res = await fetchImpl(url, {
        cache: 'no-store', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(20_000),
      });
      const html = await res.text();
      if (res.ok && isLive(html, version)) return true;
      const has = res.ok && siteVersion(html);
      state = !res.ok ? `the site answered ${res.status}` : has ? `the site still has v${has}` : 'no game file on the page';
    } catch (e) {
      state = `couldn't load the site (${e.cause?.message || e.message})`;
    }
    const again = i < tries && Date.now() < end;
    log(`v${version} isn't live yet: ${state}.${again ? ` Checking again in ${every / 1000} s.` : ''}`);
    if (!again) break;
    await wait(every);
  }
  return false;
}

// https://discord.com/api/webhooks/<id>/<token>, as Discord's Copy Webhook URL gives it. Tests may use
// http://127.0.0.1.
export function checkWebhookUrl(value, allowTest = false) {
  let url;
  try { url = new URL(value); } catch { return false; }
  const local = allowTest && url.protocol === 'http:' && url.hostname === '127.0.0.1';
  const discord = url.protocol === 'https:' && HOSTS.includes(url.hostname) && !url.port;
  return (local || discord) && !url.username && !url.password && !url.hash
    && /^\/api(\/v\d+)?\/webhooks\/\d+\/[\w-]+\/?$/.test(url.pathname);
}

// Never show the webhook URL or its token (the secret part) in a message.
export function hideWebhook(text, webhook) {
  let out = String(text);
  if (!webhook) return out;
  out = out.split(webhook).join('***');
  const token = webhook.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop();
  return token.length >= 8 ? out.split(token).join('***') : out;
}

// how long Discord asks to wait after a 429, in ms: retry_after in the reply, else the Retry-After header (seconds)
function retryAfter(res, body) {
  let s;
  try { s = JSON.parse(body).retry_after; } catch {}
  if (!(s >= 0)) { const h = res.headers.get('retry-after'); s = h === null ? NaN : Number(h); }
  return s >= 0 ? Math.ceil(s * 1000) : 1000;
}

// Posts the message (?wait=true: Discord answers once it's in the channel; any 2xx is a success). A 429 (too many
// messages) waits as long as Discord asks, at most a minute, and tries once more. Nothing else is retried, as the
// message may have gone through. Errors never contain the webhook URL.
export async function sendToDiscord(webhook, payload, {
  fetchImpl = fetch, wait = sleep, log = console.log, maxWait = 60_000,
} = {}) {
  const url = new URL(webhook);
  url.searchParams.set('wait', 'true');
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await fetchImpl(url, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
        redirect: 'error', signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      throw new Error(hideWebhook(`Couldn't reach Discord: ${e.cause?.message || e.message}`, webhook));
    }
    const body = await res.text().catch(() => '');
    if (res.ok) return res;
    if (res.status === 429 && attempt === 1) {
      const ms = Math.min(maxWait, retryAfter(res, body));
      log(`Discord asked to slow down (429). Trying again in ${(ms / 1000).toFixed(1)} s.`);
      await wait(ms);
      continue;
    }
    const status = `${res.status}${res.statusText ? ' ' + res.statusText : ''}`;
    const err = new Error(hideWebhook(`Discord answered ${status}: ${body.slice(0, 1500) || '(no details)'}`, webhook));
    err.status = res.status;
    throw err;
  }
}

// A GitHub annotation: shown on the run's page, not only in the log.
const annotation = (level, text) =>
  `::${level}::${String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`;

// The run's summary page on GitHub shows the message too (two spaces end each line, so GitHub keeps the breaks).
function summary(env, heading, payload) {
  if (!env.GITHUB_STEP_SUMMARY) return;
  const { title, description } = payload.embeds[0];
  const text = `${heading}\n\n**${title}**\n\n${description.replace(/\n/g, '  \n')}\n`;
  try { appendFileSync(env.GITHUB_STEP_SUMMARY, text); } catch {}
}

export async function main({ args = process.argv.slice(2), env = process.env, root = ROOT, log = console.log } = {}) {
  const note = (level, text) => log(annotation(level, text));
  const push = env.EVENT_NAME === 'push';
  const dryRun = args.includes('--dry-run') || /^(1|true|yes)$/i.test((env.DRY_RUN || '').trim());

  // 1. Which version: the one asked for, else package.json's. After a push, only if the push raised it.
  const current = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const asked = (args.find(a => !a.startsWith('-')) || env.INPUT_VERSION || '').trim().replace(/^v/i, '');
  const version = asked || current;
  if (!VERSION.test(version)) {
    note('error', `${JSON.stringify(version)} isn't a version number like 0.99.4.`);
    return 1;
  }
  if (push) {
    const before = previousVersion((env.BEFORE_SHA || '').trim(), root);
    if (before.why) {
      note('warning', `Not posted: ${before.why}. To post v${version}: ${RERUN}.`);
      return 0;
    }
    const was = before.version ? `v${before.version}` : 'no version';
    if (!versionChanged(before.version, version)) {
      log(`No new version, nothing to post (${was} before this push, v${version} now).`);
      return 0;
    }
    log(`New version: ${was} → v${version}.`);
  }

  // 2. Its notes.
  let section;
  try {
    section = extractSection(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), version);
  } catch (e) {
    note('error', `${e.message}, so nothing was posted. Add the notes, push them, then post them: ${RERUN}.`);
    return 1;
  }
  const roleId = roleIdFrom(env.DISCORD_ROLE_ID);
  if (!roleId && (env.DISCORD_ROLE_ID || '').trim()) {
    note('warning', "DISCORD_ROLE_ID isn't a role ID (only digits), so this post pings nobody. " +
      'See docs/discord-announcements.md.');
  }

  // 3. A dry run shows the message and stops: no webhook needed, no waiting.
  if (dryRun) {
    const payload = buildPayload({ version, section, roleId });
    const { title, description } = payload.embeds[0];
    log(`Dry run: nothing is posted. This is the message for v${version}:\n\n${title}\n${description}\n`);
    log('The JSON for Discord:');
    log(JSON.stringify(payload, null, 2));
    summary(env, `Dry run: nothing was posted. This is the Discord message for v${version}:`, payload);
    return 0;
  }

  // 4. The webhook. Checked before any waiting, so a missing or wrong one shows up straight away.
  const webhook = (env.DISCORD_WEBHOOK_URL || '').trim();
  if (!webhook) {
    note('warning', `Not posted: there's no DISCORD_WEBHOOK_URL secret yet. Add it at ${SECRETS}/new ` +
      `(steps in docs/discord-announcements.md), then post this update: ${RERUN}.`);
    return 0;
  }
  if (!checkWebhookUrl(webhook, env.ALLOW_TEST_WEBHOOK === '1')) {
    note('error', "The DISCORD_WEBHOOK_URL secret isn't a Discord webhook URL (https://discord.com/api/webhooks/…). " +
      'Copy it again in Discord (Server Settings → Integrations → Webhooks → Copy Webhook URL) and save it as the secret.');
    return 1;
  }

  // 5. After a push, wait until the site has the new version.
  if (push) {
    const site = env.SITE_URL || `${SITE}/`, minutes = Number(env.WAIT_MINUTES?.trim() || 15);
    try { new URL(site); } catch { note('error', "SITE_URL isn't a web address."); return 1; }
    if (!Number.isFinite(minutes) || minutes < 0) { note('error', 'WAIT_MINUTES should be a number of minutes.'); return 1; }
    if (!await waitUntilLive({ version, siteUrl: site, minutes, log })) {
      note('error', `v${version} wasn't live on ${site} after ${minutes} minutes, so nothing was posted. ` +
        `Once the site has it, post it: ${RERUN}.`);
      return 1;
    }
    log(`v${version} is live on ${site}`);
  }

  // 6. Post it.
  const payload = buildPayload({ version, section, roleId });
  try {
    await sendToDiscord(webhook, payload, { log });
  } catch (e) {
    const gone = [401, 403, 404].includes(e.status) ? '\nThe webhook may have been deleted: make a new one and save ' +
      'its URL as the DISCORD_WEBHOOK_URL secret (docs/discord-announcements.md).' : '';
    note('error', `Not posted. ${e.message}${gone}`);
    return 1;
  }
  log(`Posted v${version} to Discord.`);
  summary(env, `Posted v${version} to Discord:`, payload);
  return 0;
}

const direct = (() => {
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (direct) {
  main().then(code => { process.exitCode = code; }, e => {
    console.log(annotation('error', hideWebhook(e.stack || e.message, (process.env.DISCORD_WEBHOOK_URL || '').trim())));
    process.exitCode = 1;
  });
}
