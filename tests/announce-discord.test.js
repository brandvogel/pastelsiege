// Posting each update's notes to Discord (scripts/announce-discord.mjs): which notes it picks, how they look on
// Discord, Discord's limits and pings, and whole runs against a stand-in for Discord and the website.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir, devNull } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import {
  extractSection, toDiscord, embedDescription, buildPayload, versionChanged, previousVersion, isLive, waitUntilLive,
  sendToDiscord, checkWebhookUrl, roleIdFrom, hideWebhook, LIMITS,
} from '../scripts/announce-discord.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const changelog = read('CHANGELOG.md');
const { version } = JSON.parse(read('package.json'));
const SCRIPT = fileURLToPath(new URL('../scripts/announce-discord.mjs', import.meta.url));
const PLAY = '▶ Play now: https://www.pastelsiege.com';
const embedSize = ({ title, description, footer }) => title.length + description.length + footer.text.length;

test('the version in package.json has notes to post', () => {
  assert.ok(extractSection(changelog, version).length > 0, `CHANGELOG.md needs a "## v${version}" section`);
});

test('the real v0.99.4 and v0.99.3 notes come out of CHANGELOG.md whole, and nothing more', () => {
  const v4 = extractSection(changelog, '0.99.4');
  assert.ok(v4.length > 0 && changelog.includes(v4), 'word for word');
  assert.ok(changelog.indexOf(v4) + v4.length < changelog.indexOf('## v0.99.3'), 'stops before v0.99.3');
  assert.ok(!/^#{1,2} /m.test(v4));
  const v3 = extractSection(changelog, '0.99.3');
  assert.ok(changelog.includes(v3));
  assert.ok(v3.startsWith('- **Stamina**: a new bar under your health.'));
  assert.ok(v3.endsWith('explains how\n  to get a new one.'));
  assert.ok(!v3.includes('## ') && !v3.includes('More ways to sign in'), 'none of v0.99.2');
});

test('headings with a date or (unreleased) after the version, and versions that only start the same', () => {
  const md = '# Changelog\n\n## v1.2.10\n\nTen.\n\n## v1.2.1 (unreleased)\n\n- One.\n\n' +
    '## v1.2.0 — 2026-11-26\n\n### Fixed\n\n- Zero.\n';
  assert.equal(extractSection(md, '1.2.1'), '- One.');
  assert.equal(extractSection(md, '1.2.10'), 'Ten.');
  assert.equal(extractSection(md, '1.2.0'), '### Fixed\n\n- Zero.');
  assert.equal(extractSection(md.replace(/\n/g, '\r\n'), '1.2.1'), '- One.', 'Windows line endings');
  assert.ok(extractSection(changelog, '0.99.0').startsWith('### Changed: new player characters'));
  assert.ok(extractSection(changelog, '0.95.0').startsWith('### Fixed'));
  assert.throws(() => extractSection(md, '9.9.9'), /no "## v9\.9\.9" section/);
  assert.throws(() => extractSection(md, '1.2'), /no "## v1\.2" section/);
  assert.throws(() => extractSection('## v2.0.0\n\n## v1.0.0\n\n- Old.', '2.0.0'), /empty/);
});

test('Discord markdown: bullets, nested bullets, ### headings and wrapped lines', () => {
  const md = [
    '### Guns',
    '- **Pistol slides cycle like the real thing:** they slam back about a third of their length, pause as the case',
    '  flies, spring forward and settle.',
    '- **Reloads get slicker** as your player level goes up:',
    '  - Lv 1-4: a careful mag swap. Lv 5-9: smoother',
    '    and quicker.',
    '  - Lv 20: the *movie* reload, with `code` kept.',
    '- Back to the top.',
    '',
    '### Melee',
    '',
    'Melee weapons are held higher and every swing',
    'stays on screen.',
    '',
    'A second paragraph.',
  ].join('\n');
  assert.equal(toDiscord(md), [
    '**Guns**',
    '• **Pistol slides cycle like the real thing:** they slam back about a third of their length, pause as the case ' +
      'flies, spring forward and settle.',
    '• **Reloads get slicker** as your player level goes up:',
    '  ◦ Lv 1-4: a careful mag swap. Lv 5-9: smoother and quicker.',
    '  ◦ Lv 20: the *movie* reload, with `code` kept.',
    '• Back to the top.',
    '',
    '**Melee**',
    'Melee weapons are held higher and every swing stays on screen.',
    '',
    'A second paragraph.',
  ].join('\n'));
  // a wrapped line that happens to start like a numbered item or a quote still carries on (as on the website)
  assert.equal(toDiscord('- **Cap** raised from 40 to\n  50. Bots hit harder.\n- The FPS counter (Settings\n  > HUD) shows it.'),
    '• **Cap** raised from 40 to 50. Bots hit harder.\n• The FPS counter (Settings > HUD) shows it.');
  assert.equal(toDiscord('Steps:\n\n1. One\n2. Two\n\n> A quote'), 'Steps:\n\n1. One\n2. Two\n\n> A quote');

  // the real thing: v0.99.3 is eight bullets, each on one line now
  const v3 = toDiscord(extractSection(changelog, '0.99.3')).split('\n');
  assert.equal(v3.length, 8);
  for (const line of v3) assert.match(line, /^• \S/);
  assert.ok(v3.includes('• The Google and Discord sign-in buttons are exactly the same size.'));
  assert.ok(v3.some(l => l.includes('until a new Google / Discord player has chosen a name')), 'joined with a space');
  // v0.99.1 has nested bullets, v0.98.0 a heading with a paragraph under it
  assert.match(toDiscord(extractSection(changelog, '0.99.1')),
    /^• New `vercel\.json` .*:\n {2}◦ \*\*Content-Security-Policy\*\*: /m);
  assert.match(toDiscord(extractSection(changelog, '0.98.0')),
    /^\*\*Changed: the menus are redesigned\*\*\nSame colours, .* every page\.\n\n• \*\*Pages/);
});

test('long notes are cut after a whole line, under Discord\'s limits, with a link to the rest', () => {
  const long = Array.from({ length: 120 }, (_, i) =>
    `- Change ${i}: a note long enough that a hundred and twenty of\n  them are far too much for one post.`).join('\n');
  const all = toDiscord(long).split('\n');
  const { embeds: [embed] } = buildPayload({ version: '1.2.3', section: long });
  const d = embed.description;
  assert.ok(d.length <= LIMITS.description && embedSize(embed) <= LIMITS.embeds);
  assert.ok(d.endsWith(`\n\n…and more: https://www.pastelsiege.com/changelog#v1.2.3\n\n${PLAY}`), d.slice(-200));
  const kept = d.split('\n\n…and more')[0].split('\n');
  assert.ok(kept.join('\n').length <= 3800 && kept.length > 20);
  assert.deepEqual(kept, all.slice(0, kept.length), 'whole bullets, in order');

  // the real v0.99.1 is too long for one post too
  const big = buildPayload({ version: '0.99.1', section: extractSection(changelog, '0.99.1') }).embeds[0];
  assert.ok(big.description.length <= LIMITS.description && embedSize(big) <= LIMITS.embeds);
  assert.match(big.description, /\n\n…and more: https:\/\/www\.pastelsiege\.com\/changelog#v0\.99\.1\n\n▶ Play now/);
  // one paragraph too long for a post is cut at a word; a heading is never left with nothing under it
  const wall = embedDescription('word '.repeat(2000).trim(), '1.0.0');
  assert.ok(wall.length <= LIMITS.description && wall.startsWith('word word') && wall.includes('word…\n\n…and more'));
  const lone = embedDescription(`• ${'a'.repeat(3700)}\n\n**Next**\n• ${'b'.repeat(400)}`, '1.0.0');
  assert.ok(!lone.includes('**Next**'));
  // short notes aren't touched
  assert.equal(embedDescription('• One.', '1.0.0'), `• One.\n\n${PLAY}`);
});

test('the embed: title, link to the changelog, coral, footer and time', () => {
  const now = new Date('2026-11-29T10:00:00Z');
  const p = buildPayload({ version: '0.99.4', section: extractSection(changelog, '0.99.4'), now });
  assert.equal(p.username, 'Pastel Siege');
  assert.equal(p.embeds.length, 1);
  const [e] = p.embeds;
  assert.equal(e.title, 'Pastel Siege v0.99.4 is out!');
  assert.equal(e.url, 'https://www.pastelsiege.com/changelog#v0.99.4');
  assert.equal(e.color, 0xE07A5F);
  assert.deepEqual(e.footer, { text: 'Pastel Siege update' });
  assert.equal(e.timestamp, '2026-11-29T10:00:00.000Z');
  assert.ok(e.description.endsWith(`\n\n${PLAY}`));
});

test('pings: nothing in the notes can ping anyone; a role is pinged only from a numeric DISCORD_ROLE_ID', () => {
  const notes = '- @everyone and @here get free hats, <@&123> <@456> too';
  const quiet = buildPayload({ version: '1.0.0', section: notes });
  assert.deepEqual(quiet.allowed_mentions, { parse: [] });
  assert.equal(quiet.content, undefined);
  assert.ok(quiet.embeds[0].description.includes('@everyone and @here'), 'stays as plain text');
  const role = buildPayload({ version: '1.0.0', section: notes, roleId: ' 112233445566778899 ' });
  assert.equal(role.content, '<@&112233445566778899>');
  assert.deepEqual(role.allowed_mentions, { parse: [], roles: ['112233445566778899'] });
  for (const bad of ['', '@everyone', '<@&123>', 'everyone', '12ab', '123 456', '-5', '1'.repeat(21), undefined]) {
    assert.equal(roleIdFrom(bad), '', String(bad));
    const p = buildPayload({ version: '1.0.0', section: notes, roleId: bad });
    assert.equal(p.content, undefined);
    assert.deepEqual(p.allowed_mentions, { parse: [] });
  }
});

test('a push posts only when it raised the version', () => {
  assert.equal(versionChanged('0.99.3', '0.99.4'), true);
  assert.equal(versionChanged('0.99.4', '0.99.4'), false);
  assert.equal(versionChanged('0.99.9', '0.99.10'), true, 'numbers, not text');
  assert.equal(versionChanged('0.99.10', '0.99.9'), false, 'a revert to an older version');
  assert.equal(versionChanged('0.99.4', '1.0.0'), true);
  assert.equal(versionChanged(undefined, '1.0.0'), true, 'no version before');
  assert.match(previousVersion('').why, /no earlier commit/);
  assert.match(previousVersion('0'.repeat(40)).why, /no earlier commit/);
  assert.match(previousVersion('--output=x.txt', tmpdir()).why, /isn't a commit id/, 'only a commit id reaches git');
});

test('webhook URLs: only Discord\'s, and http://127.0.0.1 only for tests', () => {
  const ok = ['https://discord.com/api/webhooks/123456/abcDEF_-9', 'https://discordapp.com/api/webhooks/1/x',
    'https://ptb.discord.com/api/webhooks/1/x', 'https://canary.discord.com/api/webhooks/1/x',
    'https://discord.com/api/v10/webhooks/1/x', 'https://DISCORD.com/api/webhooks/1/x/'];
  for (const url of ok) assert.ok(checkWebhookUrl(url), url);
  const bad = ['', 'discord.com/api/webhooks/1/x', 'http://discord.com/api/webhooks/1/x',
    'https://discord.com.evil.example/api/webhooks/1/x', 'https://evil.example/api/webhooks/1/x',
    'https://discord.com/api/webhooks/1', 'https://discord.com/api/webhooks/abc/x',
    'https://discord.com/api/webhooks/1/x/messages/2', 'https://me:pw@discord.com/api/webhooks/1/x',
    'https://discord.com:8443/api/webhooks/1/x', 'https://discord.com/api/webhooks/1/x#y',
    'http://127.0.0.1:9/api/webhooks/1/x'];
  for (const url of bad) assert.ok(!checkWebhookUrl(url), url);
  assert.ok(checkWebhookUrl('http://127.0.0.1:9/api/webhooks/1/x', true));
  assert.ok(!checkWebhookUrl('http://localhost:9/api/webhooks/1/x', true));
  assert.ok(!checkWebhookUrl('http://127.0.0.1:9/somewhere/else', true));
  const hook = 'https://discord.com/api/webhooks/1/secrettoken42';
  assert.equal(hideWebhook(`at ${hook} and secrettoken42`, hook), 'at *** and ***');
});

test('waiting for the site: a fresh, uncached copy every 15 s until the new game file is on the page', async () => {
  const page = v => `<script type="module">const GAME = 'game_v${v}.js';</script>`;
  const replies = [page('0.99.3'), new Error('offline'), new Response('down', { status: 502 }), page('0.99.4')];
  const asked = [], waited = [];
  const fetchImpl = async (url, opts) => {
    asked.push({ url: String(url), opts });
    const r = replies.shift();
    if (r instanceof Error) throw r;
    return r instanceof Response ? r : new Response(r);
  };
  const wait = async ms => { waited.push(ms); };
  const live = await waitUntilLive({ version: '0.99.4', siteUrl: 'https://example.com/', fetchImpl, wait, log() {} });
  assert.equal(live, true);
  assert.equal(asked.length, 4);
  assert.deepEqual(waited, [15_000, 15_000, 15_000]);
  assert.equal(asked[0].opts.cache, 'no-store');
  assert.ok(asked.every(a => a.url.startsWith('https://example.com/?')), 'a cache-busting query');
  assert.equal(new Set(asked.map(a => a.url)).size, 4, 'a new query every time');

  // never live: 15 minutes is 61 looks, then it gives up; 0 minutes looks once
  let looks = 0;
  const old = async () => { looks++; return new Response(page('0.99.3')); };
  const never = minutes => waitUntilLive({ version: '0.99.4', minutes, fetchImpl: old, wait: async () => {}, log() {} });
  assert.equal(await never(15), false);
  assert.equal(looks, 61);
  looks = 0;
  assert.equal(await never(0), false);
  assert.equal(looks, 1);
  // slow checks use up the time too, so a site that hangs can't keep it waiting past the job's timeout:
  // a 0.01-minute (600 ms) wait with checks that take 400 ms stops after two, not seven
  let slow = 0;
  const slowSite = async () => {
    slow++;
    await new Promise(done => setTimeout(done, 400));
    return new Response(page('0.99.3'));
  };
  const quick = { version: '0.99.4', minutes: 0.01, every: 100, fetchImpl: slowSite, wait: async () => {}, log() {} };
  assert.equal(await waitUntilLive(quick), false);
  assert.ok(slow <= 2, `${slow} checks`);

  assert.ok(isLive(page('0.99.4'), '0.99.4'));
  assert.ok(!isLive(page('0.99.3'), '0.99.4'));
  assert.ok(isLive(page('0.99.10'), '0.99.4'), 'a newer update already replaced it');
  assert.ok(!isLive(page('0.99.40'), '0.99.400') && !isLive('', '0.99.4'));
});

test('sending: ?wait=true, a 429 waits (at most a minute) and tries once more; errors never show the webhook', async () => {
  const webhook = 'https://discord.com/api/webhooks/123/secret-token-xyz';
  const respond = (...replies) => {
    const calls = [];
    return { calls, fetchImpl: async (url, opts) => { calls.push({ url: String(url), opts }); return replies.shift(); } };
  };
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  let waited = [];
  const opts = d => ({ ...d, wait: async ms => { waited.push(ms); }, log() {} });

  let d = respond(json(429, { message: 'You are being rate limited.', retry_after: 0.25 }), json(200, { id: '1' }));
  await sendToDiscord(webhook, { content: 'hi' }, opts(d));
  assert.equal(d.calls.length, 2);
  assert.equal(d.calls[0].url, `${webhook}?wait=true`);
  assert.equal(d.calls[0].opts.method, 'POST');
  assert.equal(d.calls[0].opts.headers['content-type'], 'application/json');
  assert.equal(d.calls[0].opts.redirect, 'error', 'a redirect can never carry the message somewhere else');
  assert.deepEqual(JSON.parse(d.calls[1].opts.body), { content: 'hi' });
  assert.deepEqual(waited, [250]);

  waited = [];
  d = respond(json(429, { retry_after: 9999 }), new Response(null, { status: 204 }));
  await sendToDiscord(webhook, {}, opts(d));
  assert.deepEqual(waited, [60_000], 'capped');
  waited = [];
  d = respond(new Response('error code: 1015', { status: 429, headers: { 'retry-after': '2' } }), json(200, {}));
  await sendToDiscord(webhook, {}, opts(d));
  assert.deepEqual(waited, [2000], 'or the Retry-After header');

  d = respond(json(429, { retry_after: 0 }), json(429, { retry_after: 0 }));
  await assert.rejects(sendToDiscord(webhook, {}, opts(d)), /429/);
  assert.equal(d.calls.length, 2, 'only one more try');

  d = respond(json(404, { message: 'Unknown Webhook', code: 10015 }));
  const err = await sendToDiscord(webhook, {}, opts(d)).catch(e => e);
  assert.equal(err.status, 404);
  assert.match(err.message, /404.*Unknown Webhook/);
  const offline = async () => { throw new TypeError('fetch failed', { cause: new Error(`no route to ${webhook}`) }); };
  const lost = await sendToDiscord(webhook, {}, opts({ fetchImpl: offline })).catch(e => e);
  assert.match(lost.message, /Couldn't reach Discord/);
  assert.ok(!lost.message.includes('secret-token-xyz'));
});

// --- whole runs of the script, as the workflow runs it ---

// The script's own settings are cleared first, so a test never sees a real webhook, GitHub's variables, or the repo
// of a git hook that happens to be running the tests.
const KNOBS = /^(DISCORD_|GITHUB_|GIT_|RUNNER_|NODE_TEST)|^(EVENT_NAME|BEFORE_SHA|INPUT_VERSION|DRY_RUN|SITE_URL|WAIT_MINUTES|ALLOW_TEST_WEBHOOK)$/;
const envWith = vars => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !KNOBS.test(k))), ...vars });

const run = (vars, { script = SCRIPT, args = [] } = {}) => new Promise((done, fail) => {
  const child = spawn(process.execPath, [script, ...args], { env: envWith(vars), timeout: 20_000 });
  let stdout = '', stderr = '';
  child.stdout.on('data', d => { stdout += d; });
  child.stderr.on('data', d => { stderr += d; });
  child.on('error', fail);
  child.on('close', code => done({ code, stdout, out: stdout + stderr }));
});

// A stand-in for Discord's webhook (POSTs) and the website (GETs), on this computer.
async function fakeDiscord(replies = []) {
  const posts = [];
  let page = '<p>nothing yet</p>';
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      if (req.method === 'GET') { res.end(page); return; }
      let json = null;
      try { json = JSON.parse(body); } catch {}
      posts.push({ method: req.method, url: req.url, type: req.headers['content-type'], json });
      const [status, reply] = replies.shift() ?? [200, { id: '1' }];
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
    });
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    posts, site: `${base}/`, webhook: `${base}/api/webhooks/1234567890/fake-token-123`,
    setPage: html => { page = html; }, close: () => new Promise(done => server.close(done)),
  };
}
const TEST_HOOK = discord => ({ DISCORD_WEBHOOK_URL: discord.webhook, ALLOW_TEST_WEBHOOK: '1', WAIT_MINUTES: '0' });
const payloadIn = stdout => JSON.parse(stdout.slice(stdout.indexOf('\n{\n') + 1));

test('DRY_RUN prints the message and its JSON, posts nothing, and needs no webhook', { timeout: 30_000 }, async () => {
  const discord = await fakeDiscord();
  try {
    const runs = [
      [{ DRY_RUN: '1' }, [], version],
      [{ DRY_RUN: 'true', INPUT_VERSION: 'v0.99.3' }, [], '0.99.3'],
      [{ DISCORD_WEBHOOK_URL: discord.webhook, ALLOW_TEST_WEBHOOK: '1' }, ['--dry-run', '0.99.3'], '0.99.3'],
    ];
    for (const [vars, args, v] of runs) {
      const r = await run(vars, { args });
      assert.equal(r.code, 0, r.out);
      const p = payloadIn(r.stdout);
      assert.equal(p.embeds[0].title, `Pastel Siege v${v} is out!`);
      assert.deepEqual(p.allowed_mentions, { parse: [] });
      assert.ok(r.stdout.includes(`\n${p.embeds[0].description}\n`), 'readable, not only as JSON');
      assert.match(r.stdout, /Dry run: nothing is posted/);
    }
    assert.equal(discord.posts.length, 0);
  } finally { await discord.close(); }
});

test('a manual run posts at once: one embed, ?wait=true, the role ping, the webhook never in the log',
  { timeout: 30_000 }, async () => {
    const discord = await fakeDiscord();
    try {
      const r = await run({
        ...TEST_HOOK(discord), EVENT_NAME: 'workflow_dispatch', INPUT_VERSION: '0.99.3', DISCORD_ROLE_ID: '112233445566778899',
      });
      assert.equal(r.code, 0, r.out);
      assert.equal(discord.posts.length, 1);
      const [post] = discord.posts;
      assert.equal(post.method, 'POST');
      assert.equal(post.url, '/api/webhooks/1234567890/fake-token-123?wait=true');
      assert.match(post.type, /^application\/json/);
      assert.equal(post.json.username, 'Pastel Siege');
      assert.equal(post.json.embeds[0].title, 'Pastel Siege v0.99.3 is out!');
      assert.ok(post.json.embeds[0].description.startsWith('• **Stamina**: a new bar under your health.'));
      assert.equal(post.json.content, '<@&112233445566778899>');
      assert.deepEqual(post.json.allowed_mentions, { parse: [], roles: ['112233445566778899'] });
      assert.match(r.out, /Posted v0\.99\.3 to Discord/);
      assert.ok(!r.out.includes('fake-token-123'));
    } finally { await discord.close(); }
  });

test('Discord says slow down (429): the run waits, tries once more and posts', { timeout: 30_000 }, async () => {
  const discord = await fakeDiscord([[429, { message: 'You are being rate limited.', retry_after: 0.2, global: false }]]);
  try {
    const r = await run({ ...TEST_HOOK(discord), INPUT_VERSION: '0.99.4' });
    assert.equal(r.code, 0, r.out);
    assert.equal(discord.posts.length, 2);
    assert.deepEqual(discord.posts[1].json, discord.posts[0].json);
    assert.match(r.out, /429/);
  } finally { await discord.close(); }
});

test('Discord refuses: exit 1 with its status and reason, never the webhook URL', { timeout: 30_000 }, async () => {
  const discord = await fakeDiscord([[404, { message: 'Unknown Webhook', code: 10015 }]]);
  try {
    const r = await run({ ...TEST_HOOK(discord), INPUT_VERSION: '0.99.4' });
    assert.equal(r.code, 1);
    assert.match(r.stdout, /^::error::Not posted\. Discord answered 404 Not Found: \{"message":"Unknown Webhook","code":10015\}/m);
    assert.ok(!r.out.includes('fake-token-123'));
  } finally { await discord.close(); }
});

test('no webhook yet: a warning, exit 0; a wrong one, a bad version or missing notes: exit 1; nothing posted',
  { timeout: 30_000 }, async () => {
    const discord = await fakeDiscord();
    try {
      const manual = { EVENT_NAME: 'workflow_dispatch', INPUT_VERSION: '0.99.3', WAIT_MINUTES: '0' };
      let r = await run({ ...manual, DISCORD_WEBHOOK_URL: ' ' });
      assert.equal(r.code, 0, r.out);
      assert.match(r.stdout, /^::warning::Not posted: there's no DISCORD_WEBHOOK_URL secret yet\. .*Run workflow/m);

      r = await run({ ...manual, DISCORD_WEBHOOK_URL: 'https://evil.example/api/webhooks/1/leaky-secret-token' });
      assert.equal(r.code, 1);
      assert.match(r.stdout, /^::error::The DISCORD_WEBHOOK_URL secret isn't a Discord webhook URL/m);
      assert.ok(!r.out.includes('leaky-secret-token') && !r.out.includes('evil.example'));
      r = await run({ ...manual, DISCORD_WEBHOOK_URL: discord.webhook }); // a test URL, without ALLOW_TEST_WEBHOOK
      assert.equal(r.code, 1);
      assert.ok(!r.out.includes('fake-token-123'));

      r = await run({ ...manual, ...TEST_HOOK(discord), INPUT_VERSION: '9.9.9' });
      assert.equal(r.code, 1);
      assert.match(r.stdout, /^::error::CHANGELOG\.md has no "## v9\.9\.9" section, so nothing was posted\./m);
      r = await run({ ...manual, ...TEST_HOOK(discord), INPUT_VERSION: '$(touch pwned)' });
      assert.equal(r.code, 1);
      assert.match(r.stdout, /isn't a version number like 0\.99\.4/);
      r = await run({ ...manual, ...TEST_HOOK(discord), DISCORD_ROLE_ID: '@everyone', DRY_RUN: '1' });
      assert.match(r.stdout, /^::warning::DISCORD_ROLE_ID isn't a role ID/m);
      assert.equal(payloadIn(r.stdout).content, undefined);

      assert.equal(discord.posts.length, 0);
    } finally { await discord.close(); }
  });

const hasGit = spawnSync('git', ['--version']).status === 0;

test('after a push: posts once the site has the new version; never for the same version or with no commit before',
  { skip: !hasGit && 'git is not installed', timeout: 60_000 }, async () => {
    // a throwaway repo with two releases, outside this one and away from your own git settings
    const repo = mkdtempSync(join(tmpdir(), 'announce-test-'));
    const gitEnv = envWith({
      GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
      GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: tmpdir(),
    });
    const git = (...args) => {
      const r = spawnSync('git', ['-c', 'commit.gpgsign=false', ...args], { cwd: repo, env: gitEnv, encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout.trim();
    };
    let discord;
    try {
      discord = await fakeDiscord();
      git('init', '-q');
      mkdirSync(join(repo, 'scripts'));
      copyFileSync(SCRIPT, join(repo, 'scripts', 'announce-discord.mjs'));
      const release = v => {
        writeFileSync(join(repo, 'package.json'), JSON.stringify({ version: v }));
        writeFileSync(join(repo, 'CHANGELOG.md'),
          `# Changelog\n\n## v${v}\n\n- **New**: the notes for ${v}.\n\n## v1.0.0\n\n- The first one.\n`);
        git('add', '-A');
        git('commit', '-q', '-m', v);
        return git('rev-parse', 'HEAD');
      };
      const first = release('1.0.0'), second = release('1.1.0');
      assert.equal(previousVersion(first, repo).version, '1.0.0');
      assert.match(previousVersion('f'.repeat(40), repo).why, /couldn't read package\.json/);

      const push = before => run({ ...TEST_HOOK(discord), EVENT_NAME: 'push', BEFORE_SHA: before, SITE_URL: discord.site },
        { script: join(repo, 'scripts', 'announce-discord.mjs') });
      let r = await push(second); // the same version before and after
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /No new version, nothing to post/);
      for (const before of ['', '0'.repeat(40), 'f'.repeat(40)]) {
        r = await push(before);
        assert.equal(r.code, 0, r.out);
        assert.match(r.stdout, /^::warning::Not posted: .*Run workflow/m);
      }
      discord.setPage("<script>const GAME = 'game_v1.0.0.js';</script>"); // the old version is still live
      r = await push(first);
      assert.equal(r.code, 1);
      assert.match(r.stdout,
        /^::error::v1\.1\.0 wasn't live on .* so nothing was posted\. .*Actions → Post changelog to Discord → Run workflow/m);
      assert.equal(discord.posts.length, 0);

      discord.setPage("<script>const GAME = 'game_v1.1.0.js';</script>");
      r = await push(first);
      assert.equal(r.code, 0, r.out);
      assert.equal(discord.posts.length, 1);
      assert.equal(discord.posts[0].json.embeds[0].title, 'Pastel Siege v1.1.0 is out!');
      assert.equal(discord.posts[0].json.embeds[0].description, `• **New**: the notes for 1.1.0.\n\n${PLAY}`);
    } finally {
      await discord?.close();
      rmSync(repo, { recursive: true, force: true });
    }
  });
