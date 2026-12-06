// Phone screenshots of the app for the README: node scripts/shots.mjs [outDir]
// Takes the hub, a journal and a stamped flight at 390 × 844 (deviceScaleFactor 3), English UI, light theme, from this copy,
// then frames them into docs/phones.png. The single shots stay in outDir (default: a temporary folder) to look at.
// Change the screens below for each app: pick the two or three most attractive ones, with the mascot in at least one.
import { chromium } from 'playwright-core';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';
import { frame } from './frame.mjs';

const ID = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const ID = '([^']+)'/)[1];
const STORE = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const STORE = '([^']+)'/)[1]; // the storage prefix
const out = process.argv[2] || mkdtempSync(join(tmpdir(), `${ID}-shots-`));
const server = await serve();
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'en-GB', colorScheme: 'light', hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'no-preference' });
const page = await ctx.newPage();
// English and muted. The example trip gives the screens something to show.
await page.addInitScript((id) => {
  if (localStorage.getItem(`${id}.lang`)) return;
  for (const [k, v] of Object.entries({ lang: 'en', mute: true })) localStorage.setItem(`${id}.${k}`, JSON.stringify(v));
}, STORE);
// A real phone has a status bar on top (env(safe-area-inset-top)); the frame's camera pill stands for it, so leave it room.
const shot = async (name) => { await page.addStyleTag({ content: '.top { padding-top: 40px !important; }' }); await page.screenshot({ path: join(out, `${name}.png`) }); };

const quiet = () => page.locator('#toast').evaluate((e) => { e.hidden = true; });
await page.goto(server.url); await page.locator('[data-act=demo]').click(); await page.locator('.plan').waitFor();
await page.locator('.tag').first().click(); await page.locator('#stampBtn').click(); await page.waitForTimeout(1300); // a stamp on the stay
await page.goto(`${server.url}?intro&season=none`); await page.waitForTimeout(3200); // the intro is over; Sello as he is all year, not in today's costume
await page.evaluate(() => { document.getElementById('bubble').textContent = 'Tickets, beds and phone numbers. All in the journal.'; });
await shot('1-hub');
await page.locator('.book').click(); await page.locator('.plan').waitFor(); await quiet();
await shot('2-journal');
await page.locator('.ticket').first().click(); await page.locator('#stampBtn').click(); await page.waitForTimeout(1300); await quiet(); // the ink is dry
await page.evaluate(() => scrollTo(0, 0));
await shot('3-flight');

await browser.close(); await server.close();
await frame(join(ROOT, 'docs', 'phones.png'), ['1-hub', '2-journal', '3-flight'].map((n) => ({ file: join(out, `${n}.png`) })));
console.log(`docs/phones.png (single shots in ${out})`);
