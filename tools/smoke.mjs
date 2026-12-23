// Smoke check for the dashboard, run by .github/workflows/smoke.yml on every PR and every push to main.
// Serves this repo as GitHub Pages would, opens index.html in headless Chromium, and fails on anything
// that would publish a broken page to the reps: a console error or uncaught error, the load-error
// message (data.js missing or broken), an empty Total leaderboard, or a page that stops answering.
// It also opens every core rep's own link (/<name>, 2026-10-18) the way they would, and fails when a rep has
// no page, a page belongs to someone off the core team, or a link opens anyone but that rep.
//
// Run it locally:
//   npm install --no-save playwright@1.63.0 && npx playwright install --only-shell chromium
//   node tools/smoke.mjs [--out <screenshot folder>] [--only <words in a check's name>]

import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { checkPages, masterList, slugOf } from './rep-pages.mjs';
import { pretendSeason } from './pretend-season.mjs';

const { values: args } = parseArgs({ options: {
  root: { type: 'string', default: resolve(dirname(fileURLToPath(import.meta.url)), '..') },
  out: { type: 'string', default: join(tmpdir(), 'rsd-dashboard-smoke') },
  only: { type: 'string', default: '' },
} });

const VIEWPORTS = [{ width: 1280, height: 900 }, { width: 375, height: 812 }];
const TABS = ['total', 'campaigns', 'products', 'rep'];
const LOAD_MS = 15000;       // a page load, a tab tap, a screenshot
const SETTLE_MS = 800;       // bars grow in over 600ms the first time a tab is shown
const ANSWER_MS = 5000;      // once settled, the page must answer within this or it is frozen
const WATCHDOG_MS = 480000;  // the whole run (21 rep pages included); a hang the per-step timeouts did not catch

const results = [];  // { where, problems: [] }, one per page opened
const shots = [];

class Hang extends Error {}
const within = (ms, what, promise) => {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Hang(`${what} did not answer within ${ms / 1000}s`)), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

setTimeout(() => {
  results.push({ where: 'smoke check', problems: [`hang: still running after ${WATCHDOG_MS / 1000}s`] });
  report();
  process.exit(1);
}, WATCHDOG_MS).unref();

// --- Static server: the repo folder, as GitHub Pages serves it ----------------------------------
const ROOT = resolve(args.root);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};
// Like Pages: a folder without its slash is sent to the slash (/matt-foss -> /matt-foss/), and an address with
// no page gets the site's 404.html (which hands a typed name on to ?rep=).
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = join(ROOT, normalize(path.endsWith('/') ? path + 'index.html' : path));
    if (!file.startsWith(ROOT + sep)) throw new Error('outside the repo');
    if ((await stat(file)).isDirectory()) { res.writeHead(301, { location: path + '/' }).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    const page404 = await readFile(join(ROOT, '404.html')).catch(() => null);
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(page404 || 'not found');
  }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

// --- Checks ----------------------------------------------------------------------------------------
const size = vp => `${vp.width}x${vp.height}`;
const firstLine = e => String(e && e.message || e).split('\n')[0];

function consoleProblem(msg, allow404) {
  const { url, lineNumber } = msg.location();
  // A typed name lands on 404.html on purpose; Chromium logs that 404 as a console error.
  if (allow404 && url === allow404 && /404/.test(msg.text())) return null;
  if (url && !url.startsWith(ORIGIN)) return `console error from off-site ${new URL(url).host} (not the dashboard's own files; re-run if that service was down): ${msg.text()}`;
  const at = url ? ` (${url.slice(ORIGIN.length + 1)}${lineNumber >= 0 ? ':' + (lineNumber + 1) : ''})` : '';
  return `console error: ${msg.text()}${at}`;
}

// Waits for the tab to settle, then asks the page for its state. The answer has to come back through
// an animation frame and a timer, so a page whose main thread is stuck (an observer retriggering
// itself, an endless loop) fails here instead of hanging the run.
async function settle(page) {
  await sleep(SETTLE_MS);
  return within(ANSWER_MS, 'the page', page.evaluate(() => new Promise(done =>
    requestAnimationFrame(() => setTimeout(() => done({
      loadError: !!document.querySelector('.load-error'),
      view: (document.querySelector('.view.active') || {}).id || null,
      lbRows: document.querySelectorAll('#t-lb-body tr[data-rep]').length,
    }), 0)))));
}

function stateProblems(state, tab) {
  if (state.loadError) return ['data.js is missing or broken: the page shows its "The numbers didn\'t load." message'];
  const problems = [];
  if (state.view !== `${tab}-view`) problems.push(`#${tab} did not open (showing ${state.view || 'no view'})`);
  if (!state.lbRows) problems.push('the Total leaderboard (#t-lb-body) has no rep rows');
  return problems;
}

// Opens a path of the site (index.html#<tab>, or a rep's /<name>) in a fresh browser tab, runs fn, and records
// everything the page reported. lands: where a redirect must end up (a rep's link ends at ?rep=<name>).
async function inPage(browser, vp, path, where, fn, { lands, allow404, dataJs } = {}) {
  if (!where.includes(args.only)) return;
  const problems = [];
  const context = await browser.newContext({ viewport: vp });
  const page = await context.newPage();
  if (dataJs) await page.route(/\/data\.js(\?|$)/, r => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: dataJs }));
  const url404 = allow404 ? `${ORIGIN}/${path}` : null;
  page.on('console', msg => { if (msg.type() === 'error') { const p = consoleProblem(msg, url404); if (p) problems.push(p); } });
  page.on('pageerror', err => problems.push(`uncaught error: ${firstLine(err)}`));
  page.on('crash', () => problems.push('the page crashed'));
  try {
    await page.goto(`${ORIGIN}/${path}`, { waitUntil: 'load', timeout: LOAD_MS }).catch(err => {
      throw err.name === 'TimeoutError' ? new Hang(`/${path} did not finish loading within ${LOAD_MS / 1000}s`) : err;
    });
    if (lands) await page.waitForURL(u => u.search === lands, { waitUntil: 'load', timeout: LOAD_MS }).catch(() => {
      throw new Error(`/${path} did not end up at ${lands} (stopped at ${page.url().slice(ORIGIN.length)})`);
    });
    await fn(page, problems);
  } catch (err) {
    problems.push(err instanceof Hang ? `hang: ${err.message}` : firstLine(err));
  } finally {
    await within(LOAD_MS, 'closing the page', context.close()).catch(() => {});
  }
  results.push({ where, problems });
}

async function shoot(page, name) {
  const file = join(args.out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: LOAD_MS });
  shots.push(file);
}

// One tab, opened straight from its link, as a rep opening #rep would see it. Screenshot kept.
const checkTab = (browser, vp, tab) => inPage(browser, vp, `index.html#${tab}`, `${size(vp)} #${tab}`, async (page, problems) => {
  problems.push(...stateProblems(await settle(page), tab));
  if (tab === 'rep') {
    if (!(await page.$('#rep-copy'))) problems.push('Rep View on the team page has no Copy link button');
    const shut = await page.$$eval('#rep-view details', ds => ds.filter(d => !d.open && d.style.display !== 'none').length);
    if (shut) problems.push(`${shut} Rep View section(s) start closed on the team page`);
  }
  await shoot(page, `${size(vp)}-${tab}`);
});

// A rep's own page: personal mode on, the jump bar instead of the tabs, that rep's name, the 10-second card whole (a
// number, a sentence, three facts), a sentence on every chapter, the campaign grid filled in, and the rows closed.
async function personalProblems(page, name) {
  const s = await within(ANSWER_MS, 'the page', page.evaluate(() => ({
    personal: document.documentElement.classList.contains('personal'),
    tabs: !!document.getElementById('team-nav').offsetParent,
    name: (document.querySelector('.name-static') || {}).textContent || null,
    big: ((document.querySelector('.g-big') || {}).textContent || '').trim(),
    read: ((document.querySelector('.g-read') || {}).textContent || '').trim(),
    facts: document.querySelectorAll('.g-facts .g-fact').length,
    grid: document.querySelectorAll('#rep-history tbody tr').length,
    open: document.querySelectorAll('#rep-view details[open]').length,
    jump: [...document.querySelectorAll('#chapter-nav button')].filter(b => b.offsetParent).map(b => b.textContent),
    silent: [...document.querySelectorAll('#rep-view .chapter .ch-say')].filter(e => e.offsetParent && !e.textContent.trim()).length,
    plan: !!document.getElementById('plan-section').offsetParent,
    planGoal: (document.getElementById('plan-goal') || {}).value,
    planCamps: document.querySelectorAll('#plan-camps .plan-camp').length,
    planCampsShown: !!document.getElementById('plan-camps').offsetParent,
  })));
  const problems = [];
  if (!s.personal) problems.push('personal mode is off');
  if (s.tabs) problems.push('the team tabs show');
  if (s.name !== name) problems.push(`opened ${s.name || 'no one'} instead of ${name}`);
  if (!/^\$[\d,]+$/.test(s.big)) problems.push(`the big number reads "${s.big || 'nothing'}"`);
  if (!s.read) problems.push('the sentence under the big number is empty');
  if (s.facts !== 3) problems.push(`the first screen has ${s.facts} facts, not 3`);
  if (s.grid !== 4) problems.push(`the My campaigns grid has ${s.grid} rows, not 4 (C1, C2, C3, Year)`);
  if (s.open) problems.push(`${s.open} section(s) start open on a rep's own page`);
  if (s.jump.length < 4) problems.push(`the jump bar shows ${s.jump.length} chapters (${s.jump.join(', ') || 'none'})`);
  if (s.silent) problems.push(`${s.silent} chapter(s) have an empty sentence`);
  // Alan, 2026-10-22: no suggestions. A fresh browser must find the goal empty; the three campaign cards wait for one.
  if (s.plan && s.planGoal !== '') problems.push(`the Plan goal starts filled in ("${s.planGoal}"); it must start empty`);
  if (s.plan && s.planCamps !== 3) problems.push(`the Plan has ${s.planCamps} campaign cards, not 3`);
  if (s.plan && s.planCampsShown) problems.push('the Plan shows its campaign cards before a goal is typed');
  return problems;
}
// The link exactly as it gets texted: /<name>, through that folder's page, to ?rep=<name>.
const checkRepLink = (browser, vp, name) => inPage(browser, vp, slugOf(name), `${size(vp)} /${slugOf(name)}`, async (page, problems) => {
  problems.push(...stateProblems(await settle(page), 'rep'), ...await personalProblems(page, name));
  await shoot(page, `${size(vp)}-rep-${slugOf(name)}`);
}, { lands: `?rep=${slugOf(name)}` });
// The jump bar, tapped the way a rep would: each chapter's top lands just under the bar (or the page has run out of
// scroll), the bar marks that chapter, and the chapters run in the order the bar lists them.
const checkJumpBar = (browser, vp, name) => inPage(browser, vp, slugOf(name), `${size(vp)} /${slugOf(name)} jump bar`, async (page, problems) => {
  await settle(page);
  const ids = await page.$$eval('#chapter-nav button', bs => bs.map(b => b.dataset.to));
  const order = await page.$$eval('#rep-view .chapter', cs => cs.filter(c => c.offsetParent).map(c => c.id));
  if (ids.join() !== order.join()) problems.push(`the jump bar (${ids.join()}) and the page (${order.join()}) disagree on the order`);
  for (const id of [...ids.slice(1).reverse(), ids[0]]) {
    await page.click(`#chapter-nav button[data-to="${id}"]`, { timeout: LOAD_MS });
    await sleep(1300);
    const s = await within(ANSWER_MS, 'the page', page.evaluate(id => {
      const nav = document.getElementById('chapter-nav').getBoundingClientRect(), top = document.getElementById(id).getBoundingClientRect().top;
      return { off: Math.round(top - nav.bottom), bottom: innerHeight + scrollY >= document.documentElement.scrollHeight - 2, y: Math.round(scrollY),
        cur: (document.querySelector('#chapter-nav button[aria-current="true"]') || {}).textContent || null,
        want: document.querySelector(`#chapter-nav button[data-to="${id}"]`).textContent, navShown: nav.height > 0 };
    }, id));
    if (s.cur !== s.want) problems.push(`tapping ${s.want} left the bar on ${s.cur || 'nothing'}`);
    if (!s.navShown) problems.push(`the jump bar is gone after tapping ${s.want}`);
    if (id === ids[0] ? s.y !== 0 : (!s.bottom && Math.abs(s.off - 12) > 6)) problems.push(`tapping ${s.want} stopped ${s.off}px under the bar (scrollY ${s.y})`);
  }
}, { lands: `?rep=${slugOf(name)}` });
// A first name only one rep has, typed by hand: 404.html passes it on and the page finds that rep.
const checkFirstName = (browser, vp, first, name) => inPage(browser, vp, first, `${size(vp)} /${first} (typed first name)`, async (page, problems) => {
  problems.push(...stateProblems(await settle(page), 'rep'), ...await personalProblems(page, name));
}, { lands: `?rep=${first}`, allow404: true });
// A name nobody has: the names to pick from, one per core rep, and no rep's numbers.
const checkUnknown = (browser, vp, count) => inPage(browser, vp, 'nobody-by-this-name', `${size(vp)} /nobody-by-this-name (pick your name)`, async (page, problems) => {
  await sleep(SETTLE_MS);
  const s = await within(ANSWER_MS, 'the page', page.evaluate(() => ({
    names: document.querySelectorAll('.chooser .chooser-name').length,
    view: (document.querySelector('.view.active') || {}).id || null,
  })));
  if (s.names !== count) problems.push(`the name list shows ${s.names} names, not ${count}`);
  if (s.view) problems.push(`${s.view} is showing under the name list`);
}, { lands: '?rep=nobody-by-this-name', allow404: true });

// Tapping through every tab from Total and back: the path where pill thumbs and observers fire.
const checkSwitching = (browser, vp) => inPage(browser, vp, 'index.html#total', `${size(vp)} tab switching`, async (page, problems) => {
  if ((await settle(page)).loadError) { problems.push('not tested: data.js did not load'); return; }
  for (const tab of [...TABS.slice(1), TABS[0]]) {
    await page.click(`.nav button[data-view="${tab}"]`, { timeout: LOAD_MS }).catch(async err => {
      const answers = await within(ANSWER_MS, 'the page', page.evaluate(() => true)).catch(() => false);
      throw answers ? new Error(`could not tap the ${tab} tab: ${firstLine(err)}`) : new Hang(`the page stopped answering after tapping the ${tab} tab`);
    });
    const state = await settle(page);
    if (state.view !== `${tab}-view`) problems.push(`tapping ${tab} did not open it (showing ${state.view || 'no view'})`);
  }
});

// Same point at the start of a season (tools/pretend-season.mjs): last year has the same month on file, the years before
// don't. They step aside, out loud, and never turn the switch off or stand there in full beside one month.
const checkSamePoint = (browser, vp, p) => inPage(browser, vp, 'index.html#total', `${size(vp)} Same point in January ${p.now} (pretend)`, async (page, problems) => {
  const look = () => within(ANSWER_MS, 'the page', page.evaluate(() => {
    const el = id => document.getElementById(id), sw = el('t-same'), text = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
    const growth = document.querySelector('#t-lb-sort button[data-s="growth"]');
    return { on: sw.getAttribute('aria-checked') === 'true', off: sw.getAttribute('aria-disabled') === 'true', tip: sw.dataset.tip || '', headline: text(el('t-headline')),
      cols: [...document.querySelectorAll('#t-grid thead th')].map(text).filter(t => /^20\d\d/.test(t)),
      lb: [...document.querySelectorAll('#t-lb-body thead th.yr')].map(text), cards: [...document.querySelectorAll('#t-kpis .kcard')].map(text),
      chips: Object.fromEntries([...document.querySelectorAll('#t-compare button')].map(b => [b.dataset.y, { on: b.classList.contains('active'), off: b.getAttribute('aria-disabled') === 'true', tip: b.dataset.tip || '' }])),
      growthOff: growth.getAttribute('aria-disabled') === 'true' };
  }));
  const want = (ok, what, got) => { if (!ok) problems.push(`${what} (got ${JSON.stringify(got)})`); };
  const years = list => list.map(t => +t.slice(0, 4)).join(), oldest = p.older[0];
  problems.push(...stateProblems(await settle(page), 'total'));
  const a = await look(), pct = ((p.event[p.now] - p.event[p.last]) / p.event[p.last] * 100).toFixed(1);
  want(a.on && !a.off, 'Same point is on and can be tapped', { on: a.on, off: a.off, tip: a.tip });
  want(years(a.cols) === `${p.last},${p.now}` && /Jan/.test(a.cols[0]) && /so far/.test(a.cols[1]), `the table is January ${p.last} beside January ${p.now} and no other year`, a.cols);
  want(years(a.lb) === `${p.last},${p.now}`, 'so is the leaderboard', a.lb);
  want(a.headline.includes(`+${pct}%`), `the headline is January against January (+${pct}%)`, a.headline);
  want(new RegExp(`${p.older.join('.*')} (is|are) left out`).test(a.headline), `it says ${p.older.join(' and ')} left out`, a.headline);
  for (const y of p.older) want(a.chips[y] && !a.chips[y].on && a.chips[y].off && /isn't on file/.test(a.chips[y].tip), `${y}'s button is off and says why`, a.chips);
  want(!a.growthOff, 'Biggest growth works', a.growthOff);
  await shoot(page, `${size(vp)}-same-point`);
  await page.click('#t-same', { timeout: LOAD_MS });
  const b = await look();
  want(!b.on && !b.off, 'it turns off', b);
  want(years(b.cols) === [...p.older, p.last, p.now].join() && b.cols.filter(t => /full year/.test(t)).length === p.older.length + 1, 'and every year is back, in full', b.cols);
  want(b.growthOff && !/ahead of|behind|on pace/.test(b.headline) && b.cards.slice(0, 2).every(t => !/▲|▼/.test(t)), 'a month beside a full year is a share, never up or down', { headline: b.headline, cards: b.cards });
  await page.click('#t-same', { timeout: LOAD_MS });
  want((await look()).on, 'and on again', null);
  await page.selectOption('#t-bench', String(oldest));
  const c = await look();
  want(!c.on && c.off && new RegExp(`${oldest} isn't on file`).test(c.tip), `against ${oldest} it is off and says why`, { on: c.on, off: c.off, tip: c.tip });
  want(c.growthOff && !/ahead of|behind|on pace/.test(c.headline), 'and nothing is called up or down', c.headline);
  await page.selectOption('#t-bench', String(p.last));
  want((await look()).on, `back to ${p.last}, back on`, null);
  for (const tab of [...TABS.slice(1), TABS[0]]) {
    await page.click(`.nav button[data-view="${tab}"]`, { timeout: LOAD_MS });
    const st = await settle(page);
    if (st.view !== `${tab}-view`) problems.push(`tapping ${tab} did not open it (showing ${st.view || 'no view'})`);
    const odd = await within(ANSWER_MS, 'the page', page.evaluate(() => ((document.querySelector('.view.active') || document.body).innerText.match(/NaN|undefined|Infinity|\$null/g) || [])));
    if (odd.length) problems.push(`${tab} shows ${[...new Set(odd)].join(', ')}`);
  }
}, { dataJs: p.js });

// --- Report ----------------------------------------------------------------------------------------
function report() {
  const failed = results.filter(r => r.problems.length);
  for (const r of results) {
    console.log(`${r.problems.length ? 'FAIL' : 'ok  '} ${r.where}`);
    for (const p of r.problems) console.log(`       ${p}`);
  }
  console.log(failed.length
    ? `\n${failed.length} of ${results.length} checks failed. Do not merge until this is green.`
    : `\nAll ${results.length} checks passed. ${shots.length} screenshots in ${args.out}`);
  if (!process.env.GITHUB_ACTIONS) return;
  const esc = s => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  for (const r of failed) for (const p of r.problems) console.log(`::error title=Dashboard smoke check: ${esc(r.where)}::${esc(p)}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const cell = s => s.replace(/\|/g, '\\|');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      `## Dashboard smoke check: ${failed.length ? `${failed.length} of ${results.length} failed` : 'passed'}`, '',
      '| Page | Result |', '|---|---|',
      ...results.map(r => `| ${r.where} | ${r.problems.length ? '❌ ' + r.problems.map(cell).join('<br>') : '✅'} |`), '',
      'Screenshots of every tab at 1280x900 and 375x812, and of every rep\'s own page at 375x812, are in the **dashboard-screenshots** artifact on this run.', '',
    ].join('\n'));
  }
}

let browser;
try {
  await mkdir(args.out, { recursive: true });
  const team = await masterList(ROOT);
  results.push({ where: 'rep pages match the core team (tools/rep-pages.mjs --check)', problems: await checkPages(ROOT) });
  const pretend = pretendSeason(await readFile(join(ROOT, 'data.js'), 'utf8'));
  browser = await chromium.launch();
  for (const vp of VIEWPORTS) {
    for (const tab of TABS) await checkTab(browser, vp, tab);
    await checkSwitching(browser, vp);
    await checkSamePoint(browser, vp, pretend);
  }
  // Every rep's own link on a phone, where reps read it; one at desktop size; then the two fallbacks.
  const [phone, desktop] = [VIEWPORTS[1], VIEWPORTS[0]];
  for (const name of team) await checkRepLink(browser, phone, name);
  await checkRepLink(browser, desktop, team[0]);
  await checkJumpBar(browser, phone, team[0]);
  const firsts = team.map(n => slugOf(n.split(' ')[0]));
  const solo = team.find((n, i) => firsts.indexOf(firsts[i]) === firsts.lastIndexOf(firsts[i]));
  if (solo) await checkFirstName(browser, phone, slugOf(solo.split(' ')[0]), solo);
  await checkUnknown(browser, phone, team.length);
  const want = VIEWPORTS.length * (TABS.length + 1) + team.length + 1;
  if (!args.only && results.every(r => !r.problems.length) && shots.length !== want) {
    results.push({ where: 'smoke check', problems: [`expected ${want} screenshots, took ${shots.length}`] });
  }
} catch (err) {
  results.push({ where: 'smoke check', problems: [`could not run: ${firstLine(err)}`] });
} finally {
  await (browser && within(LOAD_MS, 'closing the browser', browser.close()).catch(() => {}));
  server.close();
}
report();
process.exit(results.some(r => r.problems.length) ? 1 : 0);
