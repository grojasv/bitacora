// The app in emulated phones (Google Chrome through playwright-core, as far as an emulator can go): node scripts/test-phone.mjs
// An iPhone (Safari's user agent, 390×844 and 375×667, DPR 3) and Android phones (Chrome's user agent, 412×915 and the smallest
// supported screen, 360×640, also turned to 640×360), touch only.
// Covers: every main screen used by taps alone (no hover, no keyboard), the install help each platform gets, the safe areas
// with viewport-fit=cover (insets simulated), the installed app (display-mode: standalone), the update flow and offline,
// turning the phone sideways, and text that is not cut with the system's text size raised. What only a real phone can
// confirm is in docs/PHONE-CHECK.md. Any page error fails the test.
//   node scripts/test-phone.mjs [live URL]   with a URL, a smoke check of the live app instead (loads, no errors, the
//                                            service worker controls the page with the current cache, the kit is there)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const app = readFileSync(join(ROOT, 'app.js'), 'utf8');
const ID = app.match(/const ID = '([^']+)'/)[1];
const STORE = app.match(/const STORE = '([^']+)'/)[1];
const VERSION = app.match(/const VERSION = '([^']+)'/)[1];
const KIT = JSON.parse(readFileSync(join(ROOT, 'kit/MANIFEST.json'), 'utf8')).kit;

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const PHONES = [
  { name: 'iPhone 390×844', ios: true, width: 390, height: 844, scale: 3, ua: IOS_UA, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
  { name: 'iPhone SE 375×667', ios: true, width: 375, height: 667, scale: 3, ua: IOS_UA, insets: { top: 20, bottom: 0, left: 0, right: 0 } },
  { name: 'Android 412×915', ios: false, width: 412, height: 915, scale: 2.625, ua: ANDROID_UA, insets: { top: 24, bottom: 24, left: 0, right: 0 } },
  // The floor of the RV Labs conventions: 360×640 upright, 640×360 sideways. Below it nothing is tested.
  { name: 'Android 360×640', ios: false, width: 360, height: 640, scale: 3, ua: ANDROID_UA, insets: { top: 24, bottom: 0, left: 0, right: 0 } },
];

const live = process.argv[2];
let bumped = false; // the update test serves a newer sw.js
const server = live ? null : await serve({ rewrite: (file, body) => (bumped && file === '/sw.js' ? body.toString().replace(/const CACHE = '([^']+)'/, "const CACHE = '$1-next'") : body) });
const URL_ = live || server.url;
const browser = await chromium.launch({ channel: 'chrome' });

let passed = 0, failed = 0;
// A phone: its size, density, user agent and touch screen; the safe-area insets of its notch and home bar; muted.
async function test(name, phone, { sw = false, standalone = false, dark = false } = {}, fn) {
  const ctx = await browser.newContext({ viewport: { width: phone.width, height: phone.height }, deviceScaleFactor: phone.scale, isMobile: true, hasTouch: true,
    userAgent: phone.ua, locale: 'es-ES', colorScheme: dark ? 'dark' : 'light', serviceWorkers: sw ? 'allow' : 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(([id, standalone, ios]) => {
    if (!sessionStorage.getItem('test.init')) { sessionStorage.setItem('test.init', '1'); localStorage.setItem(`${id}.mute`, 'true'); }
    sessionStorage.setItem(`${id}.intro`, '1'); // the intro has its own tests
    if (standalone) { // the installed app: what the page can see of it
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q));
      if (ios) Object.defineProperty(navigator, 'standalone', { get: () => true });
    }
  }, [STORE, standalone, phone.ios]);
  const cdp = await ctx.newCDPSession(page);
  // The notch and the home bar (Chrome 136+). An older Chrome has no insets: the safe-area test then checks with none.
  const insets = await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: phone.insets }).then(() => phone.insets, () => ({ top: 0, bottom: 0, left: 0, right: 0 }));
  try {
    await fn(page, ctx, insets);
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) { failed++; console.error(`✗ ${name} (${phone.name})\n  ${e.message.split('\n').slice(0, 8).join('\n  ')}`); }
  await ctx.close();
}

// ---------- helpers ----------
const tap = (page, sel) => page.locator(sel).first().tap();
async function hub(page, url = URL_) {
  await page.goto(url);
  await page.locator('.hero').waitFor();
}
// Nothing wider than the screen, nothing leaves it sideways, no text cut by its own box.
async function fits(page, selectors, where) {
  const bad = await page.evaluate((sels) => {
    const out = [], W = innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide, screen ${W}px`);
    for (const sel of sels) {
      const all = document.querySelectorAll(sel);
      if (!all.length) out.push(`${sel} is missing`);
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const text = `${sel} «${e.textContent.trim().slice(0, 24)}»`;
        if (r.left < -1 || r.right > W + 1) out.push(`${text} leaves the screen (${Math.round(r.left)} to ${Math.round(r.right)})`);
        const cs = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') out.push(`${text} is cut (${e.scrollWidth}px in ${e.clientWidth}px)`);
      }
    }
    return out;
  }, selectors);
  assert.deepEqual(bad, [], where);
}
const SHELL = ['.top', '.brand', '.langs', '#muteBtn', '.foot .ver', '.nav a'];
const pad = (n) => String(n).padStart(2, '0');
const when = (hours) => { const d = new Date(Date.now() + hours * 3600e3); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Every main screen, by taps alone: the first page, a journal, a leg and its stamp, a stay, a new leg, notes, sharing,
// the passport, What's new and the changelog, the language switch, Your data.
async function journey(page, where) {
  await hub(page);
  await tap(page, '[data-act=demo]');
  await page.locator('.plan').waitFor();
  await fits(page, [...SHELL, '.cover', '.dividers a', '.ticket', '.tag', '#addLeg', '#addStay'], `${where}: journal`);
  await tap(page, '.ticket');
  await page.locator('.sheet.is-leg').waitFor();
  await tap(page, '#stampBtn');
  await page.locator('#stamp svg').waitFor();
  await page.waitForTimeout(700); // the stamp has landed
  await fits(page, [...SHELL, '.sheet', '.times', '.field', '#stamp', '#editItem', '#delItem'], `${where}: a stamped leg`);
  await tap(page, '.back');
  await tap(page, '.tag');
  await page.locator('.contacts').waitFor();
  assert.match(await page.locator('.contact[href^="tel:"]').getAttribute('href'), /^tel:/, 'the phone number is one tap away');
  await fits(page, [...SHELL, '.sheet', '.contact', '.chip'], `${where}: a stay`);
  await tap(page, '.back');
  await tap(page, '#addLeg');
  await page.locator('form[data-form=leg]').waitFor();
  await page.locator('input[name=from]').fill('Fez'); // what the on-screen keyboard types
  await page.locator('input[name=to]').fill('Meknes');
  await page.locator('input[name=dep]').fill(when(30));
  await fits(page, [...SHELL, '.form', '.modes span', '.f', '.btn.big'], `${where}: the leg form`);
  await tap(page, 'form[data-form=leg] button[type=submit]');
  await page.waitForFunction(() => document.querySelectorAll('.ticket').length === 4);
  await tap(page, '.dividers a:nth-child(2)');
  await page.locator('.note-form').waitFor();
  await page.locator('textarea[name=text]').fill('Wifi: tinta');
  await tap(page, '#noteSave');
  await page.waitForFunction(() => document.querySelectorAll('.scrap').length === 3);
  await fits(page, [...SHELL, '.note-form', '#photoPick', '#noteSave', '.scrap'], `${where}: notes`);
  await tap(page, '.dividers a:nth-child(3)');
  await page.waitForFunction(() => document.getElementById('shareLink')?.value.includes('#/import/'));
  await fits(page, [...SHELL, '.share-card', '#sendLink', '#copyLink', '#sendFile'], `${where}: sharing`);
  await tap(page, '.nav a[href="#/passport"]');
  await page.locator('.stamps .stamp').waitFor();
  await fits(page, [...SHELL, '.title', '.stamps .stamp'], `${where}: passport`);
  await tap(page, '.nav a[href="#/"]');
  await page.locator('.next').waitFor();
  await fits(page, [...SHELL, '.hero', '.next', '.book', '#newTrip'], `${where}: the first page with a journal`);
  await tap(page, '.langs [data-lang=en]');
  assert.match(await page.locator('.sec').innerText(), /My journals/i, 'the language switch by tap');
  await tap(page, '.kit-news-link');
  await page.locator('.news li').first().waitFor();
  await tap(page, 'a[href="#/changelog"]');
  await page.locator('#clog h3').first().waitFor();
  await fits(page, [...SHELL, '#clog'], `${where}: changelog`);
  await tap(page, '.nav a[href="#/"]');
  await tap(page, '.kit-more-btn');
  await page.locator('.kit-bk-export').waitFor();
  await fits(page, ['.kit-sheet', '.kit-bk-hint', '.kit-bk-export', '.kit-bk-import'], `${where}: Your data`);
  await tap(page, '.kit-sheet-x');
  await page.locator('.kit-sheet').waitFor({ state: 'detached' });
}

if (live) {
  // ---------- the live app, after a release ----------
  for (const phone of [PHONES[0], PHONES[2]]) {
    await test(`live smoke: ${URL_}`, phone, { sw: true }, async (page) => {
      await page.goto(URL_);
      await page.locator('.hero').waitFor();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
      const keys = await page.evaluate(() => caches.keys());
      assert.ok(keys.includes(`${ID}-${VERSION}`), `the cache ${ID}-${VERSION} (has ${keys.join(', ')})`);
      assert.equal(await page.evaluate(() => window.Kit?.VERSION), KIT, `kit ${KIT} is there`);
      assert.ok((await page.locator('.foot .ver').innerText()).includes(`v${VERSION}`), 'the footer shows the new version');
      await page.reload();
      await page.locator('.hero').waitFor();
      assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the worker controls the page');
    });
  }
} else {
  // ---------- by taps alone, on every phone, light and dark ----------
  for (const phone of PHONES) {
    await test('touch only: every main screen', phone, {}, (page) => journey(page, 'light'));
  }
  await test('touch only, dark: every main screen', PHONES[3], { dark: true }, (page) => journey(page, 'dark'));

  // ---------- install help: each platform gets its own ----------
  for (const phone of [PHONES[0], PHONES[2]]) {
    await test('install: the button shows the help this phone needs', phone, {}, async (page) => {
      await hub(page);
      assert.ok(await page.locator('#installHelp').isHidden());
      await tap(page, '#installBtn');
      const help = await page.locator('#installHelp').innerText();
      if (phone.ios) assert.match(help, /iPhone: Compartir.*Añadir a pantalla de inicio/, 'the Share menu steps on iPhone');
      else assert.match(help, /menú del navegador.*Instalar aplicación/, 'the browser menu steps on Android');
    });
  }

  // ---------- safe areas (viewport-fit=cover) ----------
  for (const phone of PHONES) {
    await test('safe areas: nothing under the notch or the home bar', phone, {}, async (page, ctx, insets) => {
      assert.match(await (await page.goto(URL_)).text(), /viewport-fit=cover/);
      await page.locator('.hero').waitFor();
      const m = await page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        scrollTo(0, 0);
        const top = Math.min(r('.brand').top, r('.langs').top, r('#muteBtn').top);
        const nav = [...document.querySelectorAll('.nav a')].map((a) => a.getBoundingClientRect().bottom);
        scrollTo(0, document.documentElement.scrollHeight);
        return { top, navBottom: Math.max(...nav), foot: document.querySelector('.foot .ver').getBoundingClientRect().bottom, navTop: r('.nav').top, H: innerHeight };
      });
      assert.ok(m.top >= insets.top, `the header clears the top inset (${m.top} < ${insets.top})`);
      assert.ok(m.navBottom <= m.H - insets.bottom + 1, `the tabs clear the home bar (${m.navBottom} > ${m.H - insets.bottom})`);
      assert.ok(m.foot <= m.navTop, 'scrolled to the end, the footer sits above the tabs');
      await tap(page, '.kit-more-btn');
      await page.locator('.kit-bk-import').waitFor();
      await page.waitForTimeout(400); // the sheet has slid up
      const sheet = await page.evaluate(() => { const d = document.querySelector('.kit-sheet'); d.scrollTop = d.scrollHeight; return [document.querySelector('.kit-bk-import').getBoundingClientRect().bottom, innerHeight]; });
      assert.ok(sheet[0] <= sheet[1] - insets.bottom, `the sheet's last button clears the home bar (${sheet.join(' in ')})`);
    });
  }

  // ---------- installed: display-mode standalone ----------
  for (const phone of [PHONES[0], PHONES[2]]) {
    await test('installed (standalone): no install button, everything else in place', phone, { standalone: true }, async (page) => {
      await hub(page);
      assert.equal(await page.locator('#installBtn').count(), 0, 'no install button in the installed app');
      await fits(page, [...SHELL, '.hero', '[data-act=demo]'], 'standalone hub');
      await tap(page, '[data-act=demo]');
      await page.locator('.plan').waitFor();
    });
  }

  // ---------- sideways: the browser turns with the phone (installed, the manifest keeps it upright) ----------
  for (const phone of [PHONES[0], PHONES[2], PHONES[3]]) {
    await test('orientation: turned sideways and back, nothing is cut', phone, {}, async (page) => {
      await hub(page);
      await tap(page, '[data-act=demo]');
      await page.locator('.plan').waitFor();
      await page.setViewportSize({ width: phone.height, height: phone.width });
      await page.waitForTimeout(150);
      await fits(page, [...SHELL, '.cover', '.ticket', '.tag'], 'journal, landscape');
      await tap(page, '.nav a[href="#/"]');
      await page.locator('.next').waitFor();
      await fits(page, [...SHELL, '.hero', '.next', '.book'], 'hub, landscape');
      await page.setViewportSize({ width: phone.width, height: phone.height });
      await page.waitForTimeout(150);
      await fits(page, [...SHELL, '.hero', '.next', '.book'], 'hub, upright again');
    });
  }

  // ---------- bigger text: the system's text size raised (Chrome's text-size-adjust, as Android's font scale does) ----------
  for (const [phone, size] of [[PHONES[3], '130%'], [PHONES[0], '160%']]) {
    await test(`bigger text (${size}): nothing cut, nothing wider than the screen`, phone, {}, async (page) => {
      await page.addInitScript((s) => document.addEventListener('DOMContentLoaded', () => {
        document.head.insertAdjacentHTML('beforeend', `<style>html { -webkit-text-size-adjust: ${s} !important; text-size-adjust: ${s} !important; }</style>`);
      }), size);
      await hub(page);
      const grown = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
      assert.ok(grown > 20, `the text is bigger (${grown}px)`);
      await journey(page, `text ${size}`);
    });
  }

  // ---------- updates and offline on a phone (a real service worker) ----------
  for (const phone of [PHONES[0], PHONES[2]]) {
    await test('updates and offline: a new version reloads once when free; offline the journal is all there', phone, { sw: true }, async (page, ctx) => {
      bumped = false;
      await hub(page);
      await tap(page, '[data-act=demo]');
      await page.locator('.plan').waitFor();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
      assert.deepEqual(await page.evaluate(() => caches.keys()), [`${ID}-${VERSION}`]);
      await page.evaluate(() => { window.__same = 1; App.busy(true); });
      bumped = true;
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // back from the background
      await page.waitForFunction((v) => caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-next`, { timeout: 8000, polling: 200 });
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => window.__same), 1, 'no reload while busy');
      const reloaded = page.waitForEvent('load', { timeout: 5000 });
      await page.evaluate(() => App.busy(false));
      await reloaded;
      bumped = false;
      await ctx.setOffline(true);
      await page.reload();
      await page.locator('.plan').waitFor();
      await tap(page, '.tag');
      await page.locator('.contact[href^="tel:"]').waitFor(); // offline: where you sleep and how to call them
      await ctx.setOffline(false);
    });
  }
}

await browser.close();
await server?.close();
console.log(`test-phone${live ? ' (live)' : ''}: ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
if (failed) process.exit(1);
