import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { parseChangelog, toHtml, highlights, newer, noteText } from '../updates_v0.99.10-r1.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const md = read('CHANGELOG.md');
const { version } = JSON.parse(read('package.json'));
const notes = parseChangelog(md);
const byVer = v => notes.find(s => s.version === v);

// ---------- the real CHANGELOG.md ----------
test('every version in CHANGELOG.md is found, newest first', () => {
  const heads = md.split('\n').filter(l => /^## v\d/.test(l)).length;
  assert.ok(heads >= 9);
  assert.equal(notes.length, heads);
  for (let i = 1; i < notes.length; i++) assert.ok(newer(notes[i - 1].version, notes[i].version), `${notes[i - 1].heading} is listed before ${notes[i].heading}`);
  for (const s of notes) { assert.equal(s.heading, 'v' + s.version); assert.ok(s.body.trim().length > 20, `${s.heading} has notes`); assert.doesNotMatch(s.body, /^## /m); }
});

test('the newest notes are for the version being released', () => {
  // the front page and the after-update box show the notes for the game's own version: write them before releasing
  assert.equal(notes[0].version, version);
  assert.equal(notes[0].heading, 'v' + version);
  assert.equal(notes[0].note, '');
  assert.match(byVer('0.99.4').body, /^- \*\*What's new on the Play screen\*\*/);
});

test('headings with a note: unreleased and dated versions', () => {
  assert.equal(byVer('0.99.0').note, 'unreleased');
  assert.equal(byVer('0.98.0').note, 'unreleased');
  assert.equal(byVer('0.95.0').note, '2026-11-26');
  assert.equal(noteText('2026-11-26'), '26 November 2026');
  assert.equal(noteText('unreleased'), 'unreleased');
  assert.match(byVer('0.95.0').body, /^### Fixed/);
  assert.match(byVer('0.95.0').body, /Removed a dead `JSON\.parse` in the save-import confirmation\.$/); // the last line of the file
});

test('parseChangelog copes with odd input', () => {
  assert.deepEqual(parseChangelog(''), []);
  assert.deepEqual(parseChangelog(undefined), []);
  const s = parseChangelog('# Changelog\r\n\r\n## v1.2.3 (unreleased)\r\n\r\n- a\r\n\r\n## Notes\r\n\r\nnot a version\r\n## [1.2.2] - 2026-01-02\r\n- b\r\n');
  assert.deepEqual(s, [{ version: '1.2.3', heading: 'v1.2.3', note: 'unreleased', body: '- a' }, { version: '1.2.2', heading: 'v1.2.2', note: '2026-01-02', body: '- b' }]);
});

test('every version renders with only the tags it should', () => {
  for (const s of notes) {
    const html = toHtml(s.body);
    for (const [, tag] of html.matchAll(/<\/?([a-zA-Z][\w-]*)/g)) assert.ok(['ul', 'li', 'p', 'h4', 'b', 'i', 'code', 'a'].includes(tag), `${s.heading}: <${tag}>`);
    assert.equal((html.match(/<li>/g) || []).length, (html.match(/<\/li>/g) || []).length);
    assert.equal((html.match(/<ul>/g) || []).length, (html.match(/<\/ul>/g) || []).length);
    assert.doesNotMatch(html, /\*\*|\0/);
  }
});

// ---------- Markdown to HTML ----------
test('toHtml escapes everything in the file', () => {
  const html = toHtml('- <script>alert(1)</script>\n- <img src=x onerror=alert(1)>\n\nSay "hi" & it\'s <b>fine</b>');
  assert.doesNotMatch(html, /<script|<img|<b>fine/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /Say &quot;hi&quot; &amp; it&#39;s &lt;b&gt;fine&lt;\/b&gt;/);
  // marks around HTML don't let it through either
  assert.equal(toHtml('**<i>x</i>** `<b>y</b>` *<u>z</u>*'), '<p><b>&lt;i&gt;x&lt;/i&gt;</b> <code>&lt;b&gt;y&lt;/b&gt;</code> <i>&lt;u&gt;z&lt;/u&gt;</i></p>');
});

test('toHtml links bare https URLs, safely', () => {
  assert.equal(toHtml('See https://www.pastelsiege.com/changelog#v0.99.4.'),
    '<p>See <a href="https://www.pastelsiege.com/changelog#v0.99.4" rel="noopener" target="_blank">https://www.pastelsiege.com/changelog#v0.99.4</a>.</p>');
  // a quote ends the link, so it can't add an attribute
  const html = toHtml('https://x.com/"onmouseover="alert(1)" and https://y.com/\'onclick=\'alert(1)');
  assert.doesNotMatch(html, / onmouseover=| onclick=|href="[^"]*"[^ >]/);
  assert.match(html, /<a href="https:\/\/x\.com\/" rel="noopener" target="_blank">https:\/\/x\.com\/<\/a>&quot;onmouseover=&quot;alert\(1\)&quot;/);
  // only https, and nothing inside code or a link gets bold or italic
  assert.equal(toHtml('javascript:alert(1) http://a.com `https://b.com`'), '<p>javascript:alert(1) http://a.com <code>https://b.com</code></p>');
  assert.equal(toHtml('(https://a.com/x_(y)) https://a.com/*b*'),
    '<p>(<a href="https://a.com/x_(y)" rel="noopener" target="_blank">https://a.com/x_(y)</a>) <a href="https://a.com/*b" rel="noopener" target="_blank">https://a.com/*b</a>*</p>');
  assert.equal(toHtml('https://a.com/?x=1&y=2'), '<p><a href="https://a.com/?x=1&amp;y=2" rel="noopener" target="_blank">https://a.com/?x=1&amp;y=2</a></p>');
});

test('toHtml: bullets, wrapped lines, nested bullets, headings and paragraphs', () => {
  const html = toHtml([
    '### New things',
    '- **Stamina**: a new bar under your health, and it',
    '  refills a moment after you stop.',
    '- Reloads get slicker:',
    '  - Lv 1-4: a careful mag swap.',
    '  - Lv 20: the movie reload, with a',
    '    spin.',
    '- Last one',
    '',
    'A paragraph that is',
    'wrapped.',
    '',
    'Another *paragraph* with `code`.',
  ].join('\n'));
  assert.equal(html, [
    '<h4>New things</h4>',
    '<ul><li><b>Stamina</b>: a new bar under your health, and it refills a moment after you stop.</li>'
      + '<li>Reloads get slicker:<ul><li>Lv 1-4: a careful mag swap.</li><li>Lv 20: the movie reload, with a spin.</li></ul></li>'
      + '<li>Last one</li></ul>',
    '<p>A paragraph that is wrapped.</p>',
    '<p>Another <i>paragraph</i> with <code>code</code>.</p>',
  ].join('\n'));
});

test('toHtml on the real notes: wrapped bullets join, and code keeps its stars', () => {
  const v3 = toHtml(byVer('0.99.3').body);
  assert.match(v3, /<li><b>Stamina<\/b>: a new bar under your health\. Sprinting, sliding, dashing, double jumps, wall runs and wall kicks use it, and it refills/);
  assert.match(v3, /A third upgrade track, <b>Stamina<\/b>, sits next to Health and Speed/);
  assert.equal((v3.match(/<li>/g) || []).length, 8);
  const v1 = toHtml(byVer('0.99.1').body);
  assert.match(v1, /<h4>Security headers<\/h4>\n<ul><li>New <code>vercel\.json<\/code> gives the website proper security headers on Vercel \(which ignores the old <code>_headers<\/code> file\):<ul><li><b>Content-Security-Policy<\/b>/);
  assert.match(v1, /<i>during<\/i> play/);
  assert.match(toHtml(byVer('0.95.0').body), /renamed from <code>\*_v94\.js<\/code> to <code>\*_v95\.js<\/code>/);
  assert.match(toHtml(byVer('0.98.0').body), /<p>Same colours, fonts and chunky look, with one set of parts for every page\.<\/p>\n<ul><li><b>Pages down the left\.<\/b>/);
});

// ---------- headlines for the What's new card ----------
test('highlights: the bold lead-ins of a version made of bullets', () => {
  assert.deepEqual(highlights(byVer('0.99.3')), ['Stamina', 'Every building has windows', 'Movement reworked']);
  assert.deepEqual(highlights(byVer('0.99.4'), 3), ["What's new on the Play screen", 'Updates page', 'Discord']);
  // a bullet without a bold lead-in gives its first sentence
  assert.equal(highlights(byVer('0.99.3'), 10)[5], 'The Google and Discord sign-in buttons are exactly the same size');
  assert.equal(highlights(byVer('0.99.3'), 10).length, 8);
});

test('highlights: the titles of a version made of ### parts', () => {
  assert.deepEqual(highlights(byVer('0.99.1')), ['Security headers', 'Faster on every computer', 'Custom graphics']);
  assert.deepEqual(highlights(byVer('0.99.1'), 2), ['Security headers', 'Faster on every computer']);
  assert.deepEqual(highlights(byVer('0.99.2'), 3), ['More ways to sign in']);
  // "### Fixed" only sorts the notes, so the bullets under it are the news
  assert.deepEqual(highlights(byVer('0.95.0'), 2), ['Legacy saves are no longer wiped', 'The admin Leech is reachable again']);
});

test('highlights are short plain text', () => {
  for (const s of notes) for (const h of highlights(s, 20)) {
    assert.ok(h.length > 0 && h.length <= 71, h);
    assert.doesNotMatch(h, /\*\*|`|<\w|\s$|^\s|[:.,]$/, h);
  }
  assert.deepEqual(highlights('A first sentence that runs on. Then more.\n\nSecond paragraph: details'), ['A first sentence that runs on', 'Second paragraph']);
  assert.deepEqual(highlights('- `code` and **bold** in a very long bullet that goes on and on without stopping until it passes the limit'),
    ['code and bold in a very long bullet that goes on and on without…']);
  assert.deepEqual(highlights(''), []);
  assert.deepEqual(highlights(undefined), []);
});

test('newer compares versions by number', () => {
  assert.equal(newer('v0.99.4', '0.99.3'), true);
  assert.equal(newer('v0.99.10', 'v0.99.9'), true);
  assert.equal(newer('v1.0.0', 'v0.99.9'), true);
  assert.equal(newer('v0.99.4', 'v0.99.4'), false);
  assert.equal(newer('v0.99.3', 'v0.99.4'), false);
  assert.equal(newer('v0.99.4', null), true);
  assert.equal(newer('dev', 'v0.1.0'), false);
});

// ---------- the website ----------
test('the notes are served fresh, saved for offline play, and have their own page', () => {
  const sw = read('sw.js'), vercel = JSON.parse(read('vercel.json'));
  assert.ok(sw.includes("'./CHANGELOG.md'"), 'sw.js saves CHANGELOG.md for offline play');
  assert.match(sw, /CHANGELOG\\\.md|\/CHANGELOG\.md'/, 'sw.js fetches CHANGELOG.md network-first');
  const fresh = vercel.headers.filter(r => r.headers.some(h => h.key === 'Cache-Control' && h.value === 'no-cache')).map(r => new RegExp('^' + r.source + '$'));
  for (const p of ['/', '/index.html', '/sw.js', '/CHANGELOG.md']) assert.ok(fresh.some(re => re.test(p)), `${p} is always checked for updates`);
  assert.ok(vercel.rewrites.some(r => r.source === '/changelog' && r.destination === '/changelog.html'));
  assert.ok(read('sitemap.xml').includes('<loc>https://www.pastelsiege.com/changelog</loc>'));
  const page = read('changelog.html');
  assert.match(page, /<title>Pastel Siege updates<\/title>/);
  assert.ok(page.includes('https://discord.gg/bPGKxaRDFe') && page.includes('href="/"'));
});

// ---------- CHANGELOG.md stays inside the Markdown the game, /changelog and the Discord post all read the same way ----------
test('CHANGELOG.md only uses the shared Markdown', () => {
  for (const s of notes) {
    assert.doesNotMatch(s.body, /^\s*(```|~~~)/m, `${s.heading}: no code blocks`);
    assert.doesNotMatch(s.body, /\]\(https?:/, `${s.heading}: no [text](link) links, write the link itself`);
    assert.doesNotMatch(s.body, /^(#|#{4,6})\s/m, `${s.heading}: only ### headings inside a version`);
    assert.doesNotMatch(s.body, /(^|\n\n)\s*\d{1,9}[.)]\s/, `${s.heading}: no numbered lists, use - bullets`);
  }
});

test('toHtml: a link ending in & keeps its ;', () => {
  assert.equal(toHtml('https://a.com/&'), '<p><a href="https://a.com/&amp;" rel="noopener" target="_blank">https://a.com/&amp;</a></p>');
  assert.equal(toHtml('see https://a.com/?x=1&y=2.'), '<p>see <a href="https://a.com/?x=1&amp;y=2" rel="noopener" target="_blank">https://a.com/?x=1&amp;y=2</a>.</p>');
  assert.equal(toHtml('(https://a.com/x_(y));'), '<p>(<a href="https://a.com/x_(y)" rel="noopener" target="_blank">https://a.com/x_(y)</a>);</p>');
});

test('odd long lines stay quick', () => {
  const t0 = performance.now();
  toHtml('https://a.com/' + ')'.repeat(40000));
  toHtml('### a' + ' '.repeat(40000) + 'b'); highlights('### a' + ' '.repeat(40000) + 'b');
  highlights('- a' + '.'.repeat(100000) + 'b');
  assert.equal(toHtml('### Title  ###'), '<h4>Title</h4>'); // closing #s still come off
  assert.deepEqual(highlights('- Ends in dots... ,'), ['Ends in dots']);
  assert.ok(performance.now() - t0 < 1500, `took ${Math.round(performance.now() - t0)} ms`);
});
