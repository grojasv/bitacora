// The app in a real browser (Google Chrome through playwright-core): node scripts/test-browser.mjs
// Needs `npm install` once (dev tooling only: the app itself has no dependencies) and Google Chrome.
// Covers: the intro (plays, never flashes the hub, a tap skips it, no replay, ?intro, reduced motion), the language
// switch, a journal from the first page to a stamp in the passport, notes with a photo, sharing by link and by file
// between two phones, the footer, What's new, mute and install help, the update flow and offline, and that nothing
// is cut off at the smallest supported screen (360×640, 640×360) and at 390×844, 412×915 and 844×390, light and dark, with
// text at 130 % on 360×640 and 160 % on 390×844. Any page error fails the test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const ID = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const ID = '([^']+)'/)[1];
const STORE = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const STORE = '([^']+)'/)[1]; // the storage prefix
const VERSION = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
const KIT = JSON.parse(readFileSync(join(ROOT, 'kit/MANIFEST.json'), 'utf8')).kit;
let bumped = false; // the update tests set this ('-next') to serve a newer sw.js, its cache name ending in it
const server = await serve({ rewrite: (file, body) => (bumped && file === '/sw.js' ? body.toString().replace(/const CACHE = '([^']+)'/, `const CACHE = '$1${bumped === true ? '-next' : bumped}'`) : body) });
const URL_ = server.url;
const browser = await chromium.launch({ channel: 'chrome' });

let passed = 0, failed = 0;
// text: the traveller's text size in per cent (130 = 130 %): the browser's default font size, as a text-size setting sets it.
async function test(name, { width = 390, height = 844, dark = false, motion = 'no-preference', sw = false, setup, text = 100 } = {}, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: motion, locale: 'es-ES', hasTouch: true, serviceWorkers: sw ? 'allow' : 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // Muted, so the test makes no noise; the first-paint probe records what the first frame would show.
  await page.addInitScript(([id, s]) => {
    if (!sessionStorage.getItem('test.init')) { sessionStorage.setItem('test.init', '1'); localStorage.setItem(`${id}.mute`, 'true'); for (const [k, v] of Object.entries(s || {})) localStorage.setItem(`${id}.${k}`, JSON.stringify(v)); }
    requestAnimationFrame(() => {
      const top = document.querySelector('.top');
      window.__firstFrame = { intro: document.documentElement.classList.contains('kit-intro'), hubShown: !!top && getComputedStyle(top).visibility !== 'hidden' };
    });
  }, [STORE, setup]);
  if (text !== 100) await (await ctx.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: Math.round(16 * text / 100), fixed: Math.round(13 * text / 100) } });
  try {
    await fn(page, ctx);
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) { failed++; console.error(`✗ ${name} (${width}×${height}${dark ? ' dark' : ''}${text !== 100 ? ` text ${text} %` : ''})\n  ${e.message.split('\n').slice(0, 8).join('\n  ')}`); }
  await ctx.close();
}

// ---------- helpers ----------
const playing = (page) => page.evaluate(() => document.documentElement.classList.contains('kit-intro'));
const stored = (page, k) => page.evaluate(([id, key]) => JSON.parse(localStorage.getItem(`${id}.${key}`)), [STORE, k]);
async function hub(page, url = URL_) { // open the app and wait until the intro (if any) is over
  await page.goto(url);
  await page.locator('.hero').waitFor({ state: 'attached' });
  await page.waitForFunction(() => !document.documentElement.classList.contains('kit-intro') && !document.getElementById('intro'), null, { timeout: 4000 });
}
// Nothing wider than the screen, nothing that leaves it sideways, and no text cut by its own box.
async function fits(page, selectors, where) {
  const bad = await page.evaluate((sels) => {
    const out = [], W = innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide, screen ${W}px`);
    for (const sel of sels) {
      const all = document.querySelectorAll(sel);
      if (!all.length) out.push(`${sel} is missing`);
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue; // hidden at this size
        const text = `${sel} «${e.textContent.trim().slice(0, 24)}»`;
        if (r.left < -1 || r.right > W + 1) out.push(`${text} leaves the screen (${Math.round(r.left)} to ${Math.round(r.right)})`);
        const cs = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') out.push(`${text} is cut (${e.scrollWidth}px in ${e.clientWidth}px)`);
        // A button or a tab: its words stay inside it (no spilling past its edge) and whole (never broken in the middle).
        if (e.matches('.btn, .dividers a, .chip, .nav a')) {
          const all = document.createRange(); all.selectNodeContents(e);
          const c = all.getBoundingClientRect();
          if (c.left < r.left - 1 || c.right > r.right + 1) out.push(`${text}: its words spill out (${Math.round(c.left)} to ${Math.round(c.right)} in ${Math.round(r.left)} to ${Math.round(r.right)})`);
          const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            for (const m of n.data.matchAll(/\S+/g)) {
              const w = document.createRange(); w.setStart(n, m.index); w.setEnd(n, m.index + m[0].length);
              if (new Set([...w.getClientRects()].map((x) => Math.round(x.top))).size > 1) out.push(`${text}: «${m[0]}» is broken across lines`);
            }
          }
        }
      }
    }
    return out;
  }, selectors);
  assert.deepEqual(bad, [], where);
}
// The bottom nav must not hide the last thing on the page: scrolled to the end, the footer sits above it.
async function clearOfNav(page, where) {
  const gap = await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    const nav = document.getElementById('nav');
    return nav.hidden ? 1 : nav.getBoundingClientRect().top - document.querySelector('.foot .ver').getBoundingClientRect().bottom;
  });
  assert.ok(gap >= 0, `${where}: the footer is under the bottom nav (${gap}px)`);
}
const SHELL = ['.top', '.brand', '.langs', '#muteBtn', '.foot .ver', '.nav a'];
// A ticket time some hours from now, as the forms take it ('YYYY-MM-DDTHH:MM', the phone's own clock).
const pad = (n) => String(n).padStart(2, '0');
const when = (hours) => { const d = new Date(Date.now() + hours * 3600e3); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const trips = (page) => stored(page, 'trips');
// A small real picture (PNG, 40 × 30, one colour), as the camera would give.
const PNG = (() => {
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(40, 0); head.writeUInt32BE(30, 4); head.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(120, 0x7a)]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(Array(30).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
})();
async function demo(page) { // the hub, then the example trip
  await hub(page);
  await page.locator('[data-act=demo]').click();
  await page.locator('.plan').waitFor();
}
async function newTrip(page, name) {
  await page.locator('#newTrip').click();
  await page.locator('input[name=name]').fill(name);
  await page.locator('form[data-form=trip] button[type=submit]').click();
  await page.locator('.cover').waitFor();
}
async function addLeg(page, { from, to, dep, arr, code, depZone, arrZone }) {
  await page.locator('#addLeg').click();
  await page.locator('input[name=from]').fill(from);
  await page.locator('input[name=to]').fill(to);
  await page.locator('input[name=dep]').fill(dep);
  if (arr) await page.locator('input[name=arr]').fill(arr);
  if (code) await page.locator('input[name=code]').fill(code);
  if (depZone != null) await page.locator('input[name=depZone]').fill(depZone);
  if (arrZone != null) await page.locator('input[name=arrZone]').fill(arrZone);
  await page.locator('form[data-form=leg] button[type=submit]').click();
}

// ---------- every screen at every phone size, light and dark ----------
// The floor is 360×640 in portrait and 640×360 sideways (the RV Labs conventions); below it nothing is tested.
const SIZES = [[360, 640], [390, 844], [412, 915], [640, 360], [844, 390]];
// The main action is on screen at once, above the bottom nav, without scrolling.
async function onScreen(page, sel, where) {
  const r = await page.evaluate((s) => {
    const b = document.querySelector(s).getBoundingClientRect(), nav = document.getElementById('nav');
    return { top: b.top, bottom: b.bottom, limit: nav && !nav.hidden ? nav.getBoundingClientRect().top : innerHeight };
  }, sel);
  assert.ok(r.top >= 0 && r.bottom <= r.limit + 1, `${where}: ${sel} is not on screen without scrolling (${Math.round(r.top)} to ${Math.round(r.bottom)}, room to ${Math.round(r.limit)})`);
}
await test('one screen at the floor: the first page shows its main buttons without scrolling', { width: 360, height: 640 }, async (page) => {
  await hub(page);
  await onScreen(page, '#newTrip', 'empty hub');
  await page.locator('[data-act=demo]').click();
  await page.locator('.plan').waitFor();
  await page.goto(URL_);
  await page.locator('.next').waitFor();
  await onScreen(page, '.next', 'hub with a journal');
});
const runs = [...SIZES.flatMap(([width, height]) => [false, true].map((dark) => ({ width, height, dark }))), { width: 360, height: 640, text: 130 }, { width: 390, height: 844, text: 160 }];
for (const o of runs) {
  await test('screens fit: hub, journal, leg, stay, forms, notes, sharing, passport, What\'s new, changelog', o, async (page) => {
    await hub(page);
    await fits(page, [...SHELL, '.hero', '.mascot', '.bubble', '.blank', '#newTrip', '[data-act=demo]', '.open-file', '#installBtn'], 'empty hub');
    assert.equal(await page.locator('h1').count(), 1, 'the first page has one main heading');
    await clearOfNav(page, 'hub');
    await page.locator('[data-act=demo]').click();
    await page.locator('.plan').waitFor();
    await fits(page, [...SHELL, '.cover', '.cover-label', '.dividers a', '.day', '.ticket', '.tk-main b', '.tk-main small', '.tag', '.outrow', '#addLeg', '#addStay', '.toast'], 'journal');
    await page.goto(`${URL_}#/trip`); // the journal again, in Catalan: "+ ALLOTJAMENT" and "COMPARTIR" are the longest words
    await page.locator('.langs [data-lang=ca]').click();
    await fits(page, ['.dividers a', '#addLeg', '#addStay'], 'journal in Catalan');
    if (!o.text && o.width === 390 && !o.dark) assert.match(await page.locator('.cover-label p').innerText(), /^\d+ de \S+\. – \d+ de \S+\. del \d{4}$/, 'both ends of the dates written the same way in Catalan');
    await page.locator('.langs [data-lang=es]').click();
    await clearOfNav(page, 'journal');
    await page.locator('.ticket').first().click();
    await page.locator('#stampBtn').click();
    await page.locator('#stamp').waitFor();
    await page.waitForTimeout(600); // the stamp has landed
    await fits(page, [...SHELL, '.back', '.sheet', '.kicker', '.route', '.times', '.field', '.item-notes', '#stamp', '#editItem', '#delItem', '.toast'], 'leg, stamped');
    await page.locator('#delItem').click(); // the first tap only asks
    await fits(page, ['#delItem'], 'the "sure?" button');
    await page.locator('#editItem').click();
    await page.locator('form[data-form=leg]').waitFor();
    await fits(page, [...SHELL, '.title', '.form', '.modes span', '.f', '.f input', '.f textarea', '.btn.big'], 'leg form');
    await page.locator('.back').click();
    await page.locator('.back').click();
    await page.locator('.tag').first().click();
    await page.locator('.contacts').waitFor();
    await fits(page, [...SHELL, '.sheet', '.route', '.times', '.contact', '.contact > b', '.chip', '.field', '.item-notes', '#stampBtn'], 'stay');
    await clearOfNav(page, 'stay');
    await page.locator('#editItem').click();
    await page.locator('form[data-form=stay]').waitFor();
    await fits(page, [...SHELL, '.form', '.pair', '.f', '.f textarea', '.btn.big'], 'stay form'); // not the inputs: a long email scrolls inside its line, as it should
    await page.goto(`${URL_}#/trip`);
    await page.locator('.dividers a').nth(1).click();
    await page.locator('.note-form').waitFor();
    await page.locator('#photoInput').setInputFiles({ name: 'door.png', mimeType: 'image/png', buffer: PNG });
    await page.locator('textarea[name=text]').fill('La puerta azul, segundo timbre. Contraseña del wifi: riad-dar-tinta-2026-invitados');
    await page.locator('#noteSave').click();
    await page.locator('.polaroid img[src^="blob:"]').waitFor();
    await fits(page, [...SHELL, '.note-form', '#photoPick', '#noteSave', '.scrap', '.scrap p', '.polaroid', '.polaroid p', '.shot'], 'notes');
    await page.locator('.dividers a').nth(2).click();
    await page.waitForFunction(() => document.getElementById('shareLink')?.value.includes('#/import/'));
    await fits(page, [...SHELL, '.lead', '.share-card', '.share-card h2', '#shareLink', '#sendLink', '#copyLink', '#sendFile', '#sendImage'], 'sharing');
    await page.locator('#sendImage').click(); // the share card's preview sheet (kit/share.js)
    await page.locator('.kit-sh-img').waitFor();
    await fits(page, ['.kit-share', '.kit-sheet-head h2', '.kit-sh-hint', '.kit-sh-img', '.kit-sh-save'], 'the share card sheet');
    await page.locator('.kit-sheet-x').click();
    await page.locator('dialog.kit-sheet').waitFor({ state: 'detached' });
    const link = await page.locator('#shareLink').inputValue();
    await page.goto(link);
    await page.locator('#keepBtn').waitFor();
    await fits(page, [...SHELL, '.title', '.cover', '.lead', '#keepBtn'], 'a journal that arrived');
    assert.equal(await page.locator('h1').count(), 1, 'a journal that arrived has one title');
    await page.goto(`${URL_}#/passport`);
    await page.locator('.stamps').waitFor();
    await fits(page, [...SHELL, '.title', '.day', '.stamps .stamp'], 'passport');
    await page.goto(`${URL_}#/edit/new`);
    await fits(page, [...SHELL, '.form', '.covers span', '.btn.big'], 'journal form');
    await page.goto(URL_);
    await page.locator('.next').waitFor();
    await fits(page, [...SHELL, '.hero', '.next', '.next-title', '.next-sub', '.count', '.book', '.book-label', '.book .pill', '#newTrip'], 'hub with a journal');
    await clearOfNav(page, 'hub with a journal');
    await page.goto(`${URL_}#/news`);
    await fits(page, [...SHELL, '.news li', '.news p'], 'What\'s new');
    await page.locator('a[href="#/changelog"]').click();
    await page.locator('#clog h3').first().waitFor();
    await fits(page, [...SHELL, '#clog', '#clog li'], 'changelog');
  });
}

// ---------- the intro ----------
await test('intro: plays with no flash of the hub, a tap skips it, no replay, ?intro forces it, the hub works after', {}, async (page) => {
  await page.goto(URL_);
  await page.locator('#intro').waitFor();
  assert.ok(await playing(page), 'the intro plays when the app opens');
  const first = await page.evaluate(() => window.__firstFrame);
  assert.ok(first.intro && !first.hubShown, `the first frame hides the hub (${JSON.stringify(first)})`);
  assert.equal(await page.locator('.top').evaluate((e) => getComputedStyle(e).visibility), 'hidden', 'the hub is hidden under the intro');
  await page.mouse.click(8, 600); // a tap anywhere
  assert.ok(!(await playing(page)), 'a tap skips the intro');
  await page.locator('#intro').waitFor({ state: 'detached', timeout: 600 });
  await page.reload();
  await page.locator('.hero').waitFor();
  assert.ok(!(await playing(page)) && !(await page.locator('#intro').count()), 'a reload in the same session does not replay it');
  await page.goto(`${URL_}?intro`);
  await page.locator('#intro').waitFor();
  assert.ok(await playing(page), '?intro forces the intro');
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 3000 }); // it ends by itself, in about 2 s
  await page.locator('#newTrip').click(); // the hub works after the intro: nothing left on top of it
  await page.locator('form[data-form=trip]').waitFor();
});
await test('intro: never on a deep link', {}, async (page) => {
  await page.goto(`${URL_}#/passport`);
  await page.locator('.title').waitFor();
  assert.ok(!(await playing(page)) && !(await page.locator('#intro').count()), 'no intro outside the hub');
});
await test('reduced motion: no intro even with ?intro, no bursts', { motion: 'reduce' }, async (page) => {
  await page.goto(`${URL_}?intro`);
  await page.locator('.hero').waitFor();
  assert.ok(!(await playing(page)) && !(await page.locator('#intro').count()), 'no intro with reduced motion');
  await page.locator('[data-act=demo]').click();
  await page.locator('.ticket').first().click();
  await page.locator('#stampBtn').click();
  await page.locator('#stamp').waitFor();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.fx-drop, .fx-star').count(), 0, 'no burst with reduced motion');
});

// ---------- languages ----------
await test('languages: ES from the phone, EN and CA by tap, remembered', {}, async (page) => {
  await demo(page);
  await page.goto(URL_);
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'es', 'Spanish from the phone\'s language');
  assert.equal((await page.locator('.nav a').first().innerText()).trim().toLowerCase(), 'inicio');
  assert.match(await page.locator('.book').innerText(), /Marruecos en tren/, 'the example trip is written in the language it was made in');
  await page.locator('.langs [data-lang=en]').click();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  assert.match(await page.locator('.nav').innerText(), /Home[\s\S]*Trip[\s\S]*Passport/i);
  assert.match(await page.locator('.sec').innerText(), /My journals/i);
  assert.match(await page.locator('.next .kicker').innerText(), /Next up/i);
  assert.equal(await page.locator('.langs [data-lang=en]').getAttribute('aria-pressed'), 'true');
  await page.reload();
  await page.locator('.hero').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'the choice is remembered');
  await page.locator('.langs [data-lang=ca]').click();
  assert.match(await page.locator('.sec').innerText(), /Els meus quaderns/i);
  assert.equal(await stored(page, 'lang'), 'ca');
});

// ---------- a journal, from the first page to a stamp ----------
await test('journal: new, a leg and a stay in order, next up, details, stamp, passport, edit, delete', {}, async (page) => {
  await hub(page);
  await page.locator('.langs [data-lang=en]').click();
  assert.equal(await page.locator('.next').count(), 0, 'nothing is next with no journals');
  await newTrip(page, 'Lisbon');
  assert.match(await page.locator('#toast').innerText(), /journal|Page one/i, 'Sello greets a new journal');
  assert.match(await page.locator('.blank').innerText(), /blank/);
  await page.locator('#addStay').click(); // the stay first: the plan must still come out in order
  await page.locator('input[name=name]').fill('Casa do Sello');
  await page.locator('input[name=address]').fill('Rua da Tinta 7, Lisboa');
  await page.locator('input[name=inDay]').fill(when(30).slice(0, 10));
  await page.locator('input[name=outDay]').fill(when(100).slice(0, 10));
  await page.locator('input[name=phone]').fill('+351 21 000 00 07');
  await page.locator('input[name=email]').fill('ola@casa.example');
  await page.locator('form[data-form=stay] button[type=submit]').click();
  await page.locator('.tag').waitFor();
  await addLeg(page, { from: 'Madrid', to: 'Lisboa', dep: when(-3), arr: when(-1), code: 'TP 1013' });
  await page.locator('.ticket').waitFor();
  // after the stay's first day ends (at most 54 h from now) and before its last day starts (at least 76 h): in order at any hour
  await addLeg(page, { from: 'Lisboa', to: 'Porto', dep: when(60), arr: when(63) });
  await page.waitForFunction(() => document.querySelectorAll('.ticket').length === 2);
  const order = await page.locator('.plan .tk-main b, .plan .outrow span').allInnerTexts();
  assert.deepEqual(order.map((s) => s.replace(/\s+/g, ' ').replace(/ · .*/, '')), ['Madrid → Lisboa', 'Casa do Sello', 'Lisboa → Porto', 'Check-out from Casa do Sello'], 'the plan is in order of time');
  assert.equal((await trips(page))[0].items.length, 3, 'saved under the app\'s prefix');

  await page.locator('#addLeg').click(); // an arrival before the departure is refused, and nothing is saved
  await page.locator('input[name=from]').fill('A'); await page.locator('input[name=to]').fill('B');
  await page.locator('input[name=dep]').fill(when(10)); await page.locator('input[name=arr]').fill(when(5));
  await page.locator('form[data-form=leg] button[type=submit]').click();
  assert.match(await page.locator('#toast').innerText(), /arrival cannot be before/);
  assert.equal((await trips(page))[0].items.length, 3);

  // Time zones: a leg remembers the zone of each end, the page says whose clock it is and what the phone's shows.
  const zoned = { timeZone: 'Asia/Tokyo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' };
  const tokyo = (hours) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', zoned).formatToParts(Date.now() + hours * 3600e3).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  // (the leg form is still open from the refusal above)
  assert.equal(await page.locator('input[name=depZone]').inputValue(), await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone), 'a new leg starts in the phone\'s zone');
  assert.ok(await page.locator('#zones option[value="Africa/Casablanca"]').count(), 'the zones can be picked from a list');
  await page.locator('input[name=dep]').fill(when(60)); await page.locator('input[name=arr]').fill(''); await page.locator('input[name=depZone]').fill('Tokio');
  await page.locator('form[data-form=leg] button[type=submit]').click();
  assert.match(await page.locator('#toast').innerText(), /do not know that time zone/);
  await page.locator('.back').click();
  await page.locator('#addLeg').waitFor();
  await addLeg(page, { from: 'Tokyo', to: 'Osaka', dep: tokyo(200), arr: tokyo(202.5), depZone: 'Asia/Tokyo', arrZone: '' });
  await page.waitForFunction(() => document.querySelectorAll('.ticket').length === 3);
  const tk = (await trips(page))[0].items.find((i) => i.from === 'Tokyo');
  assert.equal(tk.depZone, 'Asia/Tokyo');
  await page.locator('.ticket').last().click();
  await page.locator('.sheet.is-leg').waitFor();
  assert.match(await page.locator('.times').innerText(), /Tokyo time \(UTC\+9\)[\s\S]*On your phone:/, 'whose clock it is, and the phone\'s');
  assert.match(await page.locator('.fields').innerText(), /Duration\s*2 h 30 min/i);
  const ahead = await page.evaluate(([id, itemId]) => (Journal.depAt(JSON.parse(localStorage.getItem(`${id}.trips`))[0].items.find((i) => i.id === itemId)) - Date.now()) / 3600e3, [STORE, tk.id]);
  assert.ok(Math.abs(ahead - 200) < 0.1, `the countdown counts to the real moment, 200 h away (${ahead.toFixed(2)})`);
  await page.locator('#delItem').click(); await page.locator('#delItem').click();
  await page.locator('.plan').waitFor();

  await page.goto(URL_); // the hub: what is next, with a countdown, and the shelf
  assert.match(await page.locator('.next').innerText(), /Next up · Lisbon[\s\S]*Casa do Sello/i);
  assert.match(await page.locator('.book').innerText(), /Lisbon[\s\S]*Under way/i);
  await page.locator('.next-link').click();
  await page.locator('.contacts').waitFor();
  assert.match(await page.locator('.contact[href^="tel:"]').getAttribute('href'), /^tel:\+351210000007$/, 'the phone is one tap away');
  assert.equal(await page.locator('.contact[href^="mailto:"]').getAttribute('href'), 'mailto:ola@casa.example');
  assert.match(await page.locator('.contact-acts a').getAttribute('href'), /google\.com\/maps\/search\/\?api=1&query=Casa%20do%20Sello%2C%20Rua/);
  assert.equal(await page.locator('#stampBtn').count(), 0, 'a stay that has not started cannot be stamped');
  assert.match(await page.locator('.stamp-area').innerText(), /once it starts/);

  await page.locator('.back').click();
  await page.locator('.ticket').first().click(); // the leg that already left
  await page.locator('.sheet.is-leg').waitFor();
  assert.match(await page.locator('.fields').innerText(), /Duration\s*2 h\s[\s\S]*TP 1013/i, 'a round duration has no "0 min"');
  await page.locator('#stampBtn').click();
  await page.locator('#stamp svg').waitFor();
  assert.match(await page.locator('#toast').innerText(), /Lisboa/, 'Sello names the place it stamped');
  await page.waitForFunction(() => document.querySelectorAll('.fx-drop').length > 0, null, { timeout: 2000 }); // ink flies from a fresh stamp
  const item = (await trips(page))[0].items.find((i) => i.from === 'Madrid');
  assert.match(item.stamped, /^\d{4}-\d{2}-\d{2}$/, 'the stamp is saved with its date');
  assert.equal(await page.locator('#stampBtn').count(), 0, 'one stamp for each');
  await page.locator('.back').click();
  await page.locator('.ticket .done').waitFor(); // the plan marks what is stamped
  await page.locator('.nav a[href="#/passport"]').click();
  await page.locator('#stampCount').waitFor();
  assert.match(await page.locator('#stampCount').innerText(), /One stamp/);
  await page.locator('.stamps .stamp').click(); // a stamp opens what it was for
  await page.locator('#stamp svg').waitFor();

  await page.locator('#editItem').click(); // editing keeps the stamp
  await page.locator('input[name=seat]').fill('12A');
  await page.locator('form[data-form=leg] button[type=submit]').click();
  await page.locator('.sheet').waitFor();
  assert.match(await page.locator('.fields').innerText(), /12A/);
  assert.equal(await page.locator('#stamp svg').count(), 1);
  await page.reload();
  await page.locator('#stamp svg').waitFor(); // a reload keeps everything

  await page.locator('#delItem').click(); // deleting takes two taps
  assert.match(await page.locator('#delItem').innerText(), /Sure/i);
  assert.equal((await trips(page))[0].items.length, 3);
  await page.locator('#delItem').click();
  await page.locator('.plan').waitFor();
  assert.equal((await trips(page))[0].items.length, 2);
  await page.locator('.nav a[href="#/trip"]').click(); // the Trip tab opens the journal you had open
  await page.locator('.cover').waitFor();
  assert.match(await page.locator('.cover').innerText(), /Lisbon/);
  await page.locator('.cover-edit').click();
  await page.locator('input[name=name]').fill('Lisbon and Porto');
  await page.locator('.covers label').nth(2).click();
  await page.locator('form[data-form=trip] button[type=submit]').click();
  await page.locator('.cover.cover-2').waitFor();
  assert.match(await page.locator('.cover.cover-2').innerText(), /Lisbon and Porto/);
  await page.locator('.cover-edit').click();
  await page.locator('#delTrip').waitFor();
  await page.locator('#delTrip').click();
  await page.locator('#delTrip').click();
  await page.locator('.hero').waitFor();
  assert.deepEqual(await trips(page), [], 'the journal is gone');
});

// ---------- notes ----------
await test('notes: text, a photo kept on the phone, zoom, an empty note is refused, delete', {}, async (page) => {
  await demo(page);
  await page.locator('.dividers a').nth(1).click();
  await page.locator('.note-form').waitFor();
  assert.equal(await page.locator('.scrap').count(), 3, 'the example trip has three notes, the boarding pass among them');
  assert.match(await page.locator('.scrap').first().innerText(), /Tarjeta de embarque del SL 3427/, 'the boarding pass the first flight points to is on top');
  await page.locator('#noteSave').click();
  assert.match(await page.locator('#toast').innerText(), /Escribe algo/);
  await page.locator('textarea[name=text]').fill('Wifi: tinta2026');
  await page.locator('#noteSave').click();
  await page.waitForFunction(() => document.querySelectorAll('.scrap').length === 4);
  assert.match(await page.locator('.scrap').first().innerText(), /Wifi: tinta2026/, 'the newest note is on top');
  await page.locator('#photoInput').setInputFiles({ name: 'ticket.png', mimeType: 'image/png', buffer: PNG });
  assert.match(await page.locator('#photoPick').innerText(), /Foto lista/i);
  await page.locator('#noteSave').click(); // a photo alone is a note too
  await page.locator('.polaroid img[src^="blob:"]').waitFor();
  const note = (await trips(page))[0].notes.at(-1);
  assert.ok(note.photo && !note.text, 'the note keeps only the photo\'s id');
  assert.ok(!JSON.stringify(await trips(page)).includes('data:image'), 'the picture itself is not in localStorage');
  assert.match(await page.locator('.dividers a').nth(1).innerText(), /\(5\)/);
  await page.reload();
  await page.locator('.polaroid img[src^="blob:"]').waitFor(); // still there after a reload
  assert.ok(await page.locator('.polaroid img').evaluate((img) => img.decode().then(() => img.naturalWidth > 0)), 'the photo is a real picture');
  await page.locator('.shot').click();
  assert.ok(await page.locator('.shot.zoomed').count(), 'a tap shows the photo large');
  await page.locator('.shot').click();
  const del = page.locator('.polaroid [data-act=delNote]');
  await del.click(); await del.click();
  await page.waitForFunction(() => !document.querySelector('.polaroid'));
  assert.equal(await page.evaluate((id) => new Promise((ok) => { const r = indexedDB.open(id, 1); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => ok(q.result); }; }), STORE), 0, 'the photo is deleted with its note');
});

// An example trip kept before the boarding-pass note was added stays exactly as it was: the example is copied once, never re-merged.
const OLD_DEMO = { id: 'demo-old1', name: 'Marruecos en tren', cover: 0, items: [], notes: [
  { id: 'n1', text: 'Punto de encuentro en Fez: la puerta azul, Bab Bou Jeloud, a las seis.', photo: '', day: '2026-03-10' },
  { id: 'n2', text: 'La estación de tren queda a diez minutos andando del riad.', photo: '', day: '2026-03-10' }] };
await test('notes: an example trip kept from before keeps its own two notes', { setup: { trips: [OLD_DEMO], last: 'demo-old1' } }, async (page) => {
  await hub(page);
  await page.goto(`${URL_}#/trip/demo-old1/notes`);
  await page.locator('.note-form').waitFor();
  assert.equal(await page.locator('.scrap').count(), 2);
  assert.doesNotMatch(await page.locator('#view').innerText(), /Tarjeta de embarque/);
  assert.deepEqual(await trips(page), [OLD_DEMO], 'the saved journal is not touched');
});

// ---------- sharing between two phones ----------
await test('share: a link carries the plan to another phone; sharing again updates it and keeps their stamps', {}, async (page, ctx) => {
  await demo(page);
  await page.locator('.dividers a').nth(2).click();
  await page.waitForFunction(() => document.getElementById('shareLink')?.value.includes('#/import/'));
  const link = await page.locator('#shareLink').inputValue();
  assert.ok(link.startsWith(`${URL_}#/import/1.`) && link.length < 3000, `a link short enough to send (${link.length})`);
  assert.ok(!(await page.locator('#sendLink').isDisabled()));

  const other = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB', hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errors = []; other.on('pageerror', (e) => errors.push(e.message));
  await other.addInitScript((id) => localStorage.setItem(`${id}.mute`, 'true'), STORE);
  await other.goto(link);
  assert.match(await other.locator('.cover').innerText(), /Marruecos en tren[\s\S]*3 legs · 2 stays · 3 notes/);
  assert.equal(await other.evaluate(() => document.documentElement.classList.contains('kit-intro')), false, 'no intro in front of a journal that arrived');
  await other.locator('#keepBtn').click();
  await other.locator('.plan').waitFor();
  assert.ok(!other.url().includes('import'), 'the long link leaves the address bar');
  assert.equal(await other.locator('.ticket').count(), 3);
  const theirs = await stored(other, 'trips');
  assert.equal(theirs[0].id, (await trips(page))[0].id, 'the same journal on both phones');
  await other.locator('.ticket').first().click();
  await other.locator('#stampBtn').click();
  await other.locator('#stamp svg').waitFor();

  await page.locator('.dividers a').first().click(); // the plan changes on the first phone, and is shared again
  await page.locator('#addLeg').waitFor();
  await addLeg(page, { from: 'Fez', to: 'Meknes', dep: when(60) });
  await page.waitForFunction(() => document.querySelectorAll('.ticket').length === 4);
  await page.locator('.dividers a').nth(2).click();
  await page.waitForFunction(() => document.getElementById('shareLink')?.value.includes('#/import/'));
  await other.goto(await page.locator('#shareLink').inputValue());
  assert.match(await other.locator('.lead').innerText(), /already have this journal/);
  assert.match(await other.locator('#keepBtn').innerText(), /Update my copy/i);
  await other.locator('#keepBtn').click();
  await other.locator('.plan').waitFor();
  assert.equal(await other.locator('.ticket').count(), 4, 'the new leg arrived');
  assert.equal(await other.locator('.ticket .done').count(), 1, 'their stamp is still there');
  assert.equal((await stored(other, 'trips')).length, 1, 'updated, not copied twice');

  await other.goto(`${URL_}#/import/1.broken`);
  assert.match(await other.locator('.blank').innerText(), /holds no journal/);
  assert.deepEqual(errors, [], 'no errors on the other phone');
  await other.context().close();
});
await test('share: a file carries the photos too, and a file that is not a journal is refused', {}, async (page) => {
  await demo(page);
  await page.locator('.dividers a').nth(1).click();
  await page.locator('#photoInput').setInputFiles({ name: 'door.png', mimeType: 'image/png', buffer: PNG });
  await page.locator('textarea[name=text]').fill('The blue door');
  await page.locator('#noteSave').click();
  await page.locator('.polaroid img[src^="blob:"]').waitFor();
  await page.locator('.dividers a').nth(2).click();
  await page.locator('#sendFile').waitFor();
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#sendFile').click()]);
  assert.equal(download.suggestedFilename(), 'marruecos-en-tren.bitacora.json');
  const file = readFileSync(await download.path(), 'utf8'), box = JSON.parse(file);
  assert.equal(Object.keys(box.photos).length, 1, 'the photo is inside the file');
  assert.ok(box.trip.items.every((i) => !i.stamped));

  const other = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB', hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errors = []; other.on('pageerror', (e) => errors.push(e.message));
  await other.addInitScript((id) => localStorage.setItem(`${id}.mute`, 'true'), STORE);
  await other.goto(URL_);
  await other.locator('.hero').waitFor();
  await other.locator('#fileInput').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other","trip":{}}') });
  await other.waitForFunction(() => /not a Bitácora journal/.test(document.getElementById('toast').textContent));
  assert.equal(await stored(other, 'trips'), null);
  await other.locator('#fileInput').setInputFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(file) });
  await other.locator('.plan').waitFor();
  await other.locator('.dividers a').nth(1).click();
  await other.locator('.note-form').waitFor();
  await other.locator('.polaroid img[src^="blob:"]').waitFor();
  assert.match(await other.locator('.polaroid').innerText(), /The blue door/);
  assert.ok(await other.locator('.polaroid img').evaluate((img) => img.decode().then(() => img.naturalWidth > 0)), 'the photo arrived whole');
  assert.deepEqual(errors, [], 'no errors on the other phone');
  await other.context().close();
});

// ---------- the shell ----------
await test('shell: footer, What\'s new, mute, install help, mascot', {}, async (page) => {
  await hub(page);
  const lab = page.locator('.foot .ver a.lab');
  assert.equal(await lab.getAttribute('href'), 'https://rvlabs.app/');
  assert.equal((await lab.innerText()).trim(), 'RV Labs');
  assert.ok((await page.locator('.foot .ver').innerText()).includes(`v${VERSION}`), 'the footer shows the version');
  assert.equal(await page.locator('.news-card').count(), 0, 'a first visit has no news to show');
  await page.evaluate((id) => localStorage.setItem(`${id}.newsSeen`, '0'), STORE); // as if a release came out since the last visit
  await page.reload();
  await page.locator('.news-card').waitFor();
  assert.equal(await page.locator('.foot .kit-dot').count(), 1, 'the footer marks the news');
  await page.locator('.news-card').click();
  await page.locator('.news li').first().waitFor();
  await page.goto(URL_);
  assert.equal(await page.locator('.news-card').count(), 0, 'seen news leave the hub');
  // The button is called "Sound": a screen reader hears it pressed while the sound is on, not while it is off.
  assert.equal(await page.locator('#muteBtn').getAttribute('aria-pressed'), 'false', 'muted: Sound is not pressed');
  await page.locator('#muteBtn').click();
  assert.equal(await stored(page, 'mute'), false, 'one tap unmutes, saved');
  assert.equal(await page.locator('#muteBtn').getAttribute('aria-pressed'), 'true', 'sound on: Sound is pressed');
  await page.locator('#muteBtn').click();
  assert.equal(await stored(page, 'mute'), true);
  assert.ok(await page.locator('#installHelp').isHidden());
  await page.locator('#installBtn').click(); // no install prompt in a test browser: the help shows instead
  assert.ok(await page.locator('#installHelp').isVisible(), 'the install help shows when the browser cannot prompt');
  const before = await page.locator('#bubble').innerText();
  await page.locator('#heroMascot').click();
  await page.waitForTimeout(50);
  assert.notEqual(await page.locator('#bubble').innerText(), before, 'a tap on Sello gets a new line');
  await page.goto(`${URL_}#/trip`); // the Trip tab with nothing to open, and pages that no longer exist
  assert.match(await page.locator('.blank').innerText(), /No hay ningún cuaderno abierto/);
  await page.goto(`${URL_}#/item/nope/nope`);
  assert.match(await page.locator('.blank').innerText(), /ya no existe/);
});

// ---------- the kit: costumes ----------
await test('costume: ?season= dresses Sello inside his own body, follows a redraw, room above the hat, ?season=none leaves him bare', { width: 360, height: 640 }, async (page) => {
  for (const season of ['birthday', 'newyear', 'halloween', 'christmas']) { // the hats (the kit measures the room above them: --kit-hat-room-px)
    await hub(page, `${URL_}?season=${season}`);
    await page.locator(`#heroMascot svg[data-kit-costume="${season}"] .mascot-body > .kit-costume-${season}`).waitFor({ state: 'attached' });
    const gap = await page.evaluate(() => document.querySelector('#heroMascot .kit-costume').getBoundingClientRect().top - document.querySelector('.top').getBoundingClientRect().bottom);
    assert.ok(gap >= 0, `${season}: the hat stays clear of the header (${gap.toFixed(1)}px)`);
  }
  await page.locator('#heroMascot').click(); // Sello is drawn again with another pose: the costume comes back by itself
  await page.evaluate(() => App.say('poke', null, { quiet: true, pose: 'cheer' }));
  await page.waitForTimeout(50);
  assert.equal(await page.locator('#heroMascot .kit-costume').count(), 1, 'one hat, also after a redraw');
  await hub(page, `${URL_}?season=summer`);
  await page.locator('#heroMascot .mascot-body > .kit-costume-summer').waitFor({ state: 'attached' });
  await hub(page, `${URL_}?season=none`);
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.kit-costume').count(), 0, 'no costume when forced off');
});

// ---------- the kit: secrets ----------
await test('secrets: five quick taps make Sello do something silly and say a secret line; the Konami code starts the party', {}, async (page) => {
  await hub(page);
  await page.locator('.langs [data-lang=en]').click();
  for (let i = 0; i < 5; i++) await page.locator('#heroMascot').click();
  await page.waitForFunction(() => /golden ink|official stamp of secrets|new passport/.test(document.getElementById('bubble').textContent), null, { timeout: 2000 });
  assert.ok(await page.evaluate(() => !!document.querySelector('#heroMascot.kit-spin, #heroMascot.kit-jump')), 'a silly move');
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
  await page.locator('.kit-party img').first().waitFor({ state: 'attached' });
  assert.ok(await page.locator('.kit-party img').count() > 10, 'it rains Sellos');
  assert.equal(await page.locator('.kit-party').evaluate((e) => getComputedStyle(e).pointerEvents), 'none', 'the party never takes a tap');
  await page.locator('#newTrip').click(); // the app works under it
  await page.locator('form[data-form=trip]').waitFor();
});
await test('secrets: a long press on the version starts the party; nothing while busy or while a form holds unsaved input', {}, async (page) => {
  await hub(page);
  await page.evaluate(() => App.busy(true));
  for (let i = 0; i < 5; i++) await page.locator('#heroMascot').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#heroMascot.kit-spin, #heroMascot.kit-jump, #heroMascot.kit-glow').count(), 0, 'no secret while busy');
  const v = await page.locator('.kit-ver-name').boundingBox();
  await page.mouse.move(v.x + 5, v.y + 5); await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
  assert.equal(await page.locator('.kit-party').count(), 0, 'no party while busy');
  await page.evaluate(() => App.busy(false));
  await page.locator('#newTrip').click();
  await page.locator('input[name=name]').fill('Half typed');
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k, { delay: 5 });
  await page.locator('.foot').click({ position: { x: 2, y: 2 } }); // leave the field: the code on the page itself
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.kit-party').count(), 0, 'no party over a form with unsaved input');
  await page.goto(URL_);
  await page.locator('.hero').waitFor();
  const w = await page.locator('.kit-ver-name').boundingBox();
  await page.mouse.move(w.x + 5, w.y + 5); await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
  await page.locator('.kit-party').waitFor({ state: 'attached' });
});
await test('secrets: with reduced motion nothing moves, the line is still said, the party is a still row', { motion: 'reduce' }, async (page) => {
  await hub(page);
  for (let i = 0; i < 5; i++) await page.locator('#heroMascot').click();
  await page.locator('#heroMascot.kit-glow').waitFor({ state: 'attached' });
  assert.equal(await page.locator('#heroMascot.kit-spin, #heroMascot.kit-jump, .kit-confetti').count(), 0);
  await page.evaluate(() => Kit.secrets.party());
  await page.locator('.kit-party-calm').waitFor();
});

// ---------- the kit: Your data (backup and restore, photos too) ----------
const photoCount = (page) => page.evaluate((id) => new Promise((ok) => { const r = indexedDB.open(id, 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => ok(q.result); }; }), STORE);
for (const o of runs) {
  await test('Your data sheet fits', o, async (page) => {
    await hub(page);
    await page.locator('.kit-more-btn').click();
    await page.locator('.kit-bk-export').waitFor();
    await fits(page, ['.kit-sheet', '.kit-sheet-head h2', '.kit-bk-hint', '.kit-bk-last', '.kit-bk-export', '.kit-bk-import'], 'More sheet');
  });
}
await test('Your data: the example trip and edits, a photo and a stamp: export, wipe the phone, import, everything is back', {}, async (page) => {
  await demo(page);
  await page.locator('.langs [data-lang=en]').click();
  await addLeg(page, { from: 'Fez', to: 'Meknes', dep: when(60), code: 'ONCF 9' }); // an edit of the traveller's own
  await page.waitForFunction(() => document.querySelectorAll('.ticket').length === 4);
  await page.locator('.ticket').first().click();
  await page.locator('#stampBtn').click();
  await page.locator('#stamp svg').waitFor();
  await page.goto(`${URL_}#/trip`);
  await page.locator('.dividers a').nth(1).click();
  await page.locator('#photoInput').setInputFiles({ name: 'door.png', mimeType: 'image/png', buffer: PNG });
  await page.locator('textarea[name=text]').fill('The blue door');
  await page.locator('#noteSave').click();
  await page.locator('.polaroid img[src^="blob:"]').waitFor();
  const before = await trips(page);
  assert.equal(await photoCount(page), 1);

  await page.goto(URL_);
  await page.locator('.kit-more-btn').click();
  assert.match(await page.locator('.kit-bk-hint').innerText(), /journals, notes, photos and stamps/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.kit-bk-export').click()]);
  assert.match(dl.suggestedFilename(), /^bitacora-\d{4}-\d{2}-\d{2}\.json$/);
  const text = readFileSync(await dl.path(), 'utf8'), file = JSON.parse(text);
  assert.equal(file.rvlabs, 'backup'); assert.equal(file.app, ID); assert.equal(file.version, VERSION);
  assert.deepEqual(file.data.trips, before, 'every journal, item, note and stamp is in the file');
  assert.equal(file.data.lang, 'en');
  assert.ok(!('lastVersion' in file.data) && !('backupAt' in file.data), 'not the device\'s own notes');
  assert.equal(file.kit, KIT);
  assert.equal(Object.keys(file.extra.photos).length, 1, 'the photo is in the file (the kit\'s collect hook)');
  assert.match(Object.values(file.extra.photos)[0], /^data:image\/jpeg;base64,/);
  assert.ok(!('photos' in file), 'only once');
  await page.locator('.kit-bk-last').filter({ hasText: /Last copy/ }).waitFor();

  // A new phone: nothing in localStorage, no photos.
  await page.evaluate((id) => new Promise((ok) => { localStorage.clear(); localStorage.setItem(`${id}.mute`, 'true'); const r = indexedDB.deleteDatabase(id); r.onsuccess = r.onerror = r.onblocked = () => ok(); }), STORE);
  await page.goto(URL_);
  await page.reload();
  await page.locator('[data-act=demo]').waitFor();
  assert.equal(await trips(page), null, 'wiped');
  await page.locator('.langs [data-lang=en]').click();
  await page.locator('.kit-more-btn').click();
  const input = page.locator('.kit-bk-import input');
  await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...file, app: 'padel-score' })) });
  await page.locator('.kit-bk-msg').filter({ hasText: /another app \(padel-score\)/ }).waitFor({ timeout: 3000 }); // another app's copy is refused
  await input.setInputFiles({ name: dl.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.locator('.kit-bk-confirm').waitFor();
  const facts = await page.locator('.kit-bk-facts').innerText();
  assert.match(facts, /Journals: 1 · legs: 4 · stays: 2/);
  assert.match(facts, /Notes: 4 · with a photo: 1/);
  assert.match(facts, /Stamps: 1/);
  await page.locator('.kit-bk-no').click(); // no: the phone is left as it was
  assert.equal(await trips(page), null);
  await page.waitForTimeout(100);
  assert.equal(await photoCount(page), 0, 'no photo left behind after a no');
  await input.setInputFiles({ name: dl.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(text) });
  const reloaded = page.waitForEvent('load');
  await page.locator('.kit-bk-yes').click();
  await reloaded;
  await page.locator('.hero').waitFor();
  assert.deepEqual(await trips(page), before, 'every journal is back, as it was');
  assert.equal(await stored(page, 'lang'), 'en');
  assert.match(await page.locator('.book').innerText(), /Marruecos en tren/);
  await page.goto(`${URL_}#/trip`);
  await page.waitForFunction(() => document.querySelectorAll('.ticket').length === 4);
  assert.equal(await page.locator('.ticket .done').count(), 1, 'the stamp is back');
  await page.locator('.dividers a').nth(1).click();
  await page.locator('.polaroid img[src^="blob:"]').waitFor();
  assert.ok(await page.locator('.polaroid img').evaluate((img) => img.decode().then(() => img.naturalWidth > 0)), 'the photo is back, whole');
  await page.goto(`${URL_}#/passport`);
  assert.match(await page.locator('#stampCount').innerText(), /One stamp/);

  // A copy made by 0.3.0 and before (kit 1.1, Bitácora's own wrapper): the photos at the top level, no `extra`. It still imports,
  // and a photo no journal of the copy uses (here a stray one) does not stay behind.
  const old = { ...file, kit: '1.1.0', version: '0.3.0', photos: file.extra.photos };
  delete old.extra;
  await page.evaluate((id) => new Promise((ok) => { localStorage.removeItem(`${id}.trips`); const r = indexedDB.deleteDatabase(id); r.onsuccess = r.onerror = r.onblocked = () => ok(); }), STORE);
  await page.goto(URL_);
  await page.reload();
  await page.locator('[data-act=demo]').waitFor();
  await page.evaluate((id) => new Promise((ok) => { const r = indexedDB.open(id, 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => { const x = r.result.transaction('photos', 'readwrite'); x.objectStore('photos').put(new Blob(['x']), 'stray'); x.oncomplete = () => { r.result.close(); ok(); }; }; }), STORE);
  assert.equal(await photoCount(page), 1);
  await page.locator('.kit-more-btn').click();
  await page.locator('.kit-bk-import input').setInputFiles({ name: 'bitacora-old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await page.locator('.kit-bk-confirm').waitFor();
  assert.match(await page.locator('.kit-bk-facts').innerText(), /with a photo: 1/);
  const again = page.waitForEvent('load');
  await page.locator('.kit-bk-yes').click();
  await again;
  await page.locator('.hero').waitFor();
  assert.deepEqual(await trips(page), before, 'every journal is back from the old copy');
  assert.equal(await photoCount(page), 1, 'the copy\'s photo, and not the stray one');
  await page.goto(`${URL_}#/trip`);
  await page.locator('.dividers a').nth(1).click();
  await page.locator('.polaroid img[src^="blob:"]').waitFor();
  assert.ok(await page.locator('.polaroid img').evaluate((img) => img.decode().then(() => img.naturalWidth > 0)), 'the photo of the old copy is back, whole');
});
await test('Your data and journal files: each opens where the other is chosen', {}, async (page) => {
  await demo(page);
  await page.locator('.dividers a').nth(2).click();
  const [jf] = await Promise.all([page.waitForEvent('download'), page.locator('#sendFile').click()]);
  const journal = readFileSync(await jf.path());
  await page.goto(URL_);
  await page.locator('.kit-more-btn').click();
  const [bf] = await Promise.all([page.waitForEvent('download'), page.locator('.kit-bk-export').click()]);
  const backup = readFileSync(await bf.path());
  await page.evaluate((id) => { localStorage.removeItem(`${id}.trips`); }, STORE);
  await page.goto(`${URL_}#/passport`); await page.goto(URL_);
  await page.locator('.kit-more-btn').click();
  await page.locator('.kit-bk-import input').setInputFiles({ name: jf.suggestedFilename(), mimeType: 'application/json', buffer: journal });
  await page.locator('.plan').waitFor(); // a journal file chosen in Your data opens as a journal (the kit's accept hook)
  assert.equal(await page.locator('dialog[open]').count(), 0, 'the Your data sheet closed');
  assert.equal((await trips(page)).length, 1);
  await page.goto(URL_);
  await page.locator('#fileInput').setInputFiles({ name: bf.suggestedFilename(), mimeType: 'application/json', buffer: backup });
  await page.locator('.kit-bk-confirm').waitFor(); // a copy chosen on the first page asks before it replaces anything
  await page.locator('.kit-bk-no').click();
});

// ---------- kit 1.3: Sello's jingle and the moments that sound (kit/sound.js through sound.js) ----------
// Counts what Web Audio is asked to make and what the phone is asked to vibrate (Linux Chrome has no vibration: a stub records it).
const audioProbe = () => {
  window.__osc = 0; window.__vib = [];
  const A = window.AudioContext;
  if (A) { const make = A.prototype.createOscillator; A.prototype.createOscillator = function () { window.__osc++; return make.call(this); }; }
  Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(p) { window.__vib.push(p); return true; } });
};
const probe = (page) => page.evaluate(() => ({ osc: window.__osc, vib: window.__vib.length, last: window.__vib[window.__vib.length - 1] || null }));
// Which kit sounds the app asked for, and whether they played (ms > 0).
const recordKit = (page) => page.evaluate(() => {
  window.__kit = [];
  const play = Kit.sound.play;
  Kit.sound.play = (n, o) => { const ms = play(n, o); window.__kit.push(`${n}${ms > 0 ? '' : ' (silent)'}`); return ms; };
});
const kitPlayed = (page) => page.evaluate(() => window.__kit.slice());
// Sello has finished: no kit sound and no line for a whole second (a line starts a moment after the sound it waits for).
const quiet = async (page) => page.evaluate(() => { window.__quietSince = 0; }).then(() => page.waitForFunction(() => {
  if (Kit.speech?.talking || Kit.sound.left() || document.body.classList.contains('talking')) { window.__quietSince = 0; return false; }
  window.__quietSince = window.__quietSince || Date.now();
  return Date.now() - window.__quietSince > 1000;
}, null, { timeout: 20000, polling: 100 }));
await test('sound: nothing before the first tap; a tap on Sello plays his jingle and vibrates with it; ordinary taps stay silent', { setup: { mute: false } }, async (page) => {
  await page.addInitScript(audioProbe);
  await hub(page);
  assert.equal(await page.evaluate(() => Sound.play('success')), 0, 'no sound before a gesture');
  assert.deepEqual(await probe(page), { osc: 0, vib: 0, last: null });
  await page.locator('#heroMascot').click();
  await page.waitForFunction(() => window.__osc > 0, null, { timeout: 2000 });
  const after = await probe(page);
  assert.ok(after.osc >= 7, `the jingle scheduled its notes (${after.osc} oscillators)`);
  assert.ok(Array.isArray(after.last) && after.last.length >= 5 && after.last.every((x) => x > 0), `vibrated with a pattern (${JSON.stringify(after.last)})`);
  assert.ok(await page.evaluate(() => Kit.sound.unlocked && Kit.sound.context.state === 'running'), 'the tap started the AudioContext');
  assert.ok(await page.evaluate(() => Kit.sound.left()) > 1000, 'his line waits for the jingle');
  await quiet(page);
  const before = await probe(page);
  await page.locator('.langs [data-lang=en]').click();
  await page.locator('.langs [data-lang=es]').click();
  await page.locator('#muteBtn').click(); // off…
  await page.locator('#muteBtn').click(); // …and on again: a toggle makes no sound
  await page.locator('[data-act=demo]').click();
  await page.locator('.plan').waitFor();
  await quiet(page);
  await page.locator('.dividers a').nth(1).click();
  await page.locator('.dividers a').nth(2).click();
  await page.locator('.nav a').first().click();
  await page.locator('.hero').waitFor();
  assert.deepEqual(await probe(page), before, 'languages, mute, the example trip, the dividers and the nav make no sound');
});
await test('sound: success when a journal, a leg or a stay is saved and when the last stamp completes the trip; a stamp keeps its thump', { setup: { mute: false } }, async (page) => {
  await page.addInitScript(audioProbe);
  await hub(page);
  await recordKit(page);
  await newTrip(page, 'Lisboa');
  assert.deepEqual(await kitPlayed(page), ['success'], 'a journal saved');
  await quiet(page);
  await addLeg(page, { from: 'Palma', to: 'Lisboa', dep: when(-3), arr: when(-2), depZone: '', arrZone: '' });
  await page.locator('.ticket').waitFor();
  assert.deepEqual(await kitPlayed(page), ['success', 'success'], 'a leg saved');
  await quiet(page);
  await page.locator('#addStay').click();
  await page.locator('input[name=name]').fill('Casa do Sello');
  await page.locator('input[name=inDay]').fill(when(0).slice(0, 10));
  await page.locator('input[name=zone]').fill('');
  await page.locator('form[data-form=stay] button[type=submit]').click();
  await page.locator('.tag').waitFor();
  assert.deepEqual(await kitPlayed(page), ['success', 'success', 'success'], 'a stay saved');
  await quiet(page);
  await page.locator('.ticket').click();
  const o = (await probe(page)).osc;
  await page.locator('#stampBtn').click();
  await page.locator('#stamp').waitFor();
  await page.waitForTimeout(500);
  assert.ok((await probe(page)).osc >= o + 3, 'the stamp\'s own thump');
  assert.equal((await kitPlayed(page)).length, 3, 'a stamp that does not complete the trip: no kit sound');
  await quiet(page);
  await page.locator('.back').click();
  await page.locator('.tag').click();
  await page.locator('#stampBtn').click();
  await page.locator('#stamp').waitFor();
  await page.waitForFunction(() => window.__kit.length === 4, null, { timeout: 2000 });
  assert.equal((await kitPlayed(page))[3], 'success', 'the last stamp completes the trip: success, after the thump');
});
await test('sound: muted means silent and still, Sello and every moment', {}, async (page) => {
  await page.addInitScript(audioProbe);
  await hub(page);
  await page.locator('#heroMascot').click();
  await newTrip(page, 'Lisboa');
  assert.equal(await page.evaluate(() => Sound.play('jingle')), 0);
  assert.deepEqual(await probe(page), { osc: 0, vib: 0, last: null }, 'muted: no sound, no vibration');
});

// ---------- kit 1.3: a journal's share card (kit/share.js through share.js) ----------
// The card of a stored journal, read back from its PNG: size, colours, whether Sello's box holds a drawing, and every line inside.
const readCard = (page, id, more = {}) => page.evaluate(async ([tripId, extra]) => {
  const c = await Kit.share.card({ ...App.shareCard(App.trips.get(tripId)), ...extra });
  const head = new Uint8Array(await c.blob.slice(0, 8).arrayBuffer());
  const bmp = await createImageBitmap(c.blob);
  const cv = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0);
  const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data.slice(0, 3)).join();
  const colours = new Set();
  for (let y = 5; y < bmp.height; y += 37) for (let x = 5; x < bmp.width; x += 37) colours.add(px(x, y));
  let inked = 0, total = 0;
  const m = c.layout.mascot;
  if (m) { const bg = px(3, Math.round(m.y + m.h / 2)); for (let y = m.y; y < m.y + m.h; y += 9) for (let x = m.x; x < m.x + m.w; x += 9) { total++; if (px(x, y) !== bg) inked++; } }
  const gm = c.canvas.getContext('2d'), out = [];
  for (const b of c.layout.blocks) for (const l of b.lines) {
    gm.font = `${b.weight} ${b.size.toFixed(1)}px ${getComputedStyle(document.body).fontFamily}`;
    const w = gm.measureText(l.text).width;
    if (w > c.layout.inner + 1 || l.y + b.size / 2 > c.layout.band.y) out.push(`${b.kind} «${l.text}» ${Math.round(w)} > ${c.layout.inner}`);
  }
  return { png: Array.from(head).join() === '137,80,78,71,13,10,26,10', w: bmp.width, h: bmp.height, colours: colours.size, mascot: m ? inked / total : 0,
    cut: out, fits: c.layout.fits, text: c.text, name: c.name, lines: c.layout.blocks.flatMap((b) => b.lines.map((l) => l.text)) };
}, [id, more]);
await test('share card: a journal\'s card is a PNG of 1080 × 1350 with Sello, its name, days, dates and route, and no note', {}, async (page) => {
  await demo(page);
  const id = await page.evaluate(() => App.trips.list()[0].id);
  const r = await readCard(page, id);
  assert.ok(r.png, 'a PNG');
  assert.deepEqual([r.w, r.h], [1080, 1350]);
  assert.ok(r.colours >= 6, `not blank (${r.colours} colours)`);
  assert.ok(r.mascot > 0.15, `Sello is drawn (${Math.round(r.mascot * 100)} % of his box)`);
  assert.deepEqual(r.cut, [], 'nothing cut');
  const all = r.lines.join(' ');
  for (const bit of ['Marruecos en tren', 'días', 'Palma (PMI) → Marrakech (RAK)', 'trayectos', 'alojamiento']) assert.ok(all.includes(bit), `«${bit}» is on the card: ${all}`);
  assert.ok(!/equipaje|puerta azul/.test(r.text + all), 'no note goes on the card');
  assert.match(r.text, /^Marruecos en tren: \d+ días\n/);
  assert.match(r.text, /\nHecho con Bitácora: https:\/\/grojasv\.github\.io\/bitacora\/$/, 'the text with the address, not a game\'s words');
  assert.equal(r.name, 'marruecos-en-tren-bitacora.png');
});
// The longest realistic journal: the longest name the form takes, eight legs with the longest places, every stop stamped.
const longPlace = (n) => `Aeropuerto Internacional Adolfo Suárez Madrid-Barajas, Terminal ${n} (MAD)`.slice(0, 80);
const LONG_TRIP = {
  id: 'long', name: 'Vuelta al mundo por los cinco continentes con la familia ent', cover: 3, notes: [],
  items: Array.from({ length: 8 }, (_, i) => ({ id: `l${i}`, kind: 'leg', mode: 'train', from: longPlace(i), to: longPlace(i + 1), dep: `2026-${String(i + 1).padStart(2, '0')}-03T09:40`, depZone: '', arr: '', arrZone: '', stamped: '2026-12-01' }))
    .concat([{ id: 's1', kind: 'stay', name: 'Hotel', in: '2026-12-30', out: '2026-12-31', zone: '', stamped: '2026-12-30' }]),
};
for (const dark of [false, true]) await test('share card: the longest journal still fits (it wraps and shrinks, never cut), light and dark', { dark, setup: { trips: [LONG_TRIP] } }, async (page) => {
  await hub(page);
  const r = await readCard(page, 'long');
  assert.ok(r.fits, 'it fits');
  assert.deepEqual(r.cut, []);
  const all = r.lines.join(' ').replace(/\s+/g, '');
  for (const bit of [LONG_TRIP.name, '363', '8trayectos·1alojamiento·9sellos', 'Viajecompleto:todosellado', '…']) assert.ok(all.includes(bit.replace(/\s+/g, '')), `«${bit}» is on the card`);
  assert.ok(r.mascot > 0.1, 'Sello is still there');
});
await test('share card: with no navigator.share (GitHub\'s Linux Chrome) Save downloads the image and copies the text', {}, async (page) => {
  await page.addInitScript(() => {
    delete Navigator.prototype.share; delete Navigator.prototype.canShare;
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { window.__copied.push(s); } } });
  });
  await hub(page);
  await page.locator('.langs [data-lang=en]').click();
  await page.locator('[data-act=demo]').click();
  await page.locator('.plan').waitFor();
  await page.locator('.dividers a').nth(2).click();
  await page.locator('#sendImage').click();
  await page.locator('.kit-sh-img').waitFor();
  assert.equal(await page.locator('.kit-sh-share').count(), 0, 'no Share button where the browser cannot share');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.kit-sh-save').click()]);
  assert.equal(dl.suggestedFilename(), 'morocco-by-train-bitacora.png');
  const buf = readFileSync(await dl.path());
  assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1080, 1350], 'the downloaded PNG');
  await page.locator('.kit-sh-msg:not([hidden])').waitFor();
  assert.match(await page.locator('.kit-sh-msg').innerText(), /Image saved and text copied/);
  const copied = await page.evaluate(() => window.__copied);
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^Morocco by train: \d+ days\n.+\nPalma \(PMI\) → Marrakesh \(RAK\) → Fez → Palma \(PMI\)\n3 legs · 2 stays\nMade with Bitácora: https:\/\/grojasv\.github\.io\/bitacora\/$/);
});
await test('share card: where the phone can share files, Share sends one PNG; a blank journal offers no card', {}, async (page) => {
  await page.addInitScript(() => {
    window.__shared = [];
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (d) => { window.__shared.push({ files: (d.files || []).map((f) => [f.name, f.type, f.size]), text: d.text }); } });
  });
  await demo(page);
  await page.locator('.dividers a').nth(2).click();
  await page.locator('#sendImage').click();
  await page.locator('.kit-sh-share:not([disabled])').click();
  await page.waitForFunction(() => window.__shared.length === 1, null, { timeout: 3000 });
  const [s] = await page.evaluate(() => window.__shared);
  assert.equal(s.files.length, 1);
  assert.deepEqual(s.files[0].slice(0, 2), ['marruecos-en-tren-bitacora.png', 'image/png']);
  assert.ok(s.files[0][2] > 20000, 'a real image');
  await page.goto(URL_);
  await newTrip(page, 'En blanco');
  await page.locator('.dividers a').nth(2).click();
  await page.locator('#sendFile').waitFor();
  assert.equal(await page.locator('#sendImage').count(), 0, 'nothing to show yet');
});

// ---------- updates and offline (a real service worker) ----------
await test('updates: no reload on first install, waits while busy, reloads once, works offline', { sw: true }, async (page, ctx) => {
  bumped = false;
  await demo(page); // a journal on the phone before the network goes
  await page.goto(URL_);
  await page.locator('.hero').waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  await page.evaluate(() => { window.__same = 1; });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__same), 1, 'the first install does not reload the page');
  const cache = await page.evaluate(() => caches.keys().then((k) => k.filter((n) => !n.endsWith('-speech')))); // recorded voice clips live in their own cache, kept across releases
  assert.deepEqual(cache, [`${ID}-${VERSION}`], 'the cache is named after the version');
  bumped = true; // a new release is out
  await page.evaluate(() => { App.busy(true); document.dispatchEvent(new Event('visibilitychange')); }); // the app comes back to the screen
  await page.waitForFunction((v) => navigator.serviceWorker.controller && caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-next`, { timeout: 8000, polling: 200 });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__same), 1, 'no reload while the app is busy');
  const reloaded = page.waitForEvent('load', { timeout: 5000 });
  await page.evaluate(() => App.busy(false));
  await reloaded;
  await page.locator('.hero').waitFor();
  assert.equal(await page.evaluate(() => window.__same), undefined, 'reloaded once the app was free');
  assert.deepEqual(await page.evaluate(() => caches.keys().then((k) => k.filter((n) => !n.endsWith('-speech')))), [`${ID}-${VERSION}-next`], 'the old cache is gone');
  bumped = false;
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('.hero').waitFor();
  assert.match(await page.locator('.next').innerText(), /Marruecos en tren/i, 'offline, the hub still knows what is next');
  await page.locator('.book').click();
  await page.locator('.plan').waitFor();
  assert.equal(await page.locator('.ticket').count(), 3, 'offline, the app loads from the cache and the journal from the phone');
  await page.locator('.tag').first().click();
  await page.locator('.contact[href^="tel:"]').waitFor(); // the phone number you need with no signal
  await ctx.setOffline(false);
});
await test('updates: a form with unsaved input holds the reload until it is left', { sw: true }, async (page) => {
  bumped = false;
  await demo(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  await page.locator('#addLeg').click();
  await page.locator('input[name=from]').fill('Fez'); // typed, not saved
  await page.evaluate(() => { window.__same = 1; });
  bumped = '-form';
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForFunction((v) => caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-form`, { timeout: 8000, polling: 200 });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__same), 1, 'no reload while a form holds unsaved input');
  assert.equal(await page.locator('input[name=from]').inputValue(), 'Fez', 'what was typed is still there');
  const reloaded = page.waitForEvent('load', { timeout: 5000 });
  await page.locator('.back').click(); // leaving the form lets the new version in
  await reloaded;
  await page.locator('.plan').waitFor();
  assert.equal(await page.evaluate(() => window.__same), undefined, 'reloaded once the form was left');
  bumped = false;
});

// ---------- the language switch (kit 1.5): the kit builds it, CA · ES · EN, 44 × 44 to tap, the app sets only its look ----------
// Each button's tap area (the button and its ::after), as a rectangle on the screen.
const LANG_HITS = () => [...document.querySelectorAll('.langs [data-lang]')].map((b) => {
  const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), bw = getComputedStyle(b);
  const px = (v) => parseFloat(v) || 0;
  const pad = { l: r.left + px(bw.borderLeftWidth), t: r.top + px(bw.borderTopWidth), r: r.right - px(bw.borderRightWidth), b: r.bottom - px(bw.borderBottomWidth) };
  const hit = a.position === 'absolute' ? { l: pad.l + px(a.left), t: pad.t + px(a.top), r: pad.r - px(a.right), b: pad.b - px(a.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom };
  const x = { l: Math.min(hit.l, r.left), t: Math.min(hit.t, r.top), r: Math.max(hit.r, r.right), b: Math.max(hit.b, r.bottom) };
  const n = (v) => Math.round(v * 100) / 100;
  return { lang: b.dataset.lang, w: n(x.r - x.l), h: n(x.b - x.t), box: [n(r.width), n(r.height)], ...x };
});
async function langSwitch(page, where, oneLine = true) { // oneLine: up to 130 % text the top bar keeps one line (at 160 % it may wrap, as it always did)
  const s = await page.evaluate(() => {
    const g = document.querySelector('.langs');
    return {
      order: [...g.querySelectorAll('button')].map((b) => b.dataset.lang),
      attrs: [...g.querySelectorAll('button')].map((b) => [b.type, b.getAttribute('lang'), b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.classList.contains('active')]),
      group: [g.classList.contains('kit-langs'), g.getAttribute('role'), g.getAttribute('aria-label')],
      widths: [...g.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().width)),
    };
  });
  assert.deepEqual(s.order, ['ca', 'es', 'en'], `${where}: CA, ES, EN`);
  const cur = await page.evaluate(() => document.documentElement.lang);
  assert.deepEqual(s.attrs, [['button', 'ca', 'Català', String(cur === 'ca'), cur === 'ca'], ['button', 'es', 'Español', String(cur === 'es'), cur === 'es'], ['button', 'en', 'English', String(cur === 'en'), cur === 'en']], where);
  assert.deepEqual(s.group.slice(0, 2), [true, 'group'], where);
  assert.equal(s.group[2], { es: 'Idioma', ca: 'Idioma', en: 'Language' }[cur], `${where}: the group's label in the current language`);
  assert.equal(new Set(s.widths).size, 1, `${where}: every button the same width (${s.widths})`);
  const hits = await page.evaluate(LANG_HITS);
  for (const h of hits) assert.ok(h.w >= 43.99 && h.h >= 43.99, `${where}: ${h.lang} takes a tap of ${h.w}×${h.h} (drawn ${h.box.join('×')})`);
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i].l >= hits[i - 1].r - 0.5, `${where}: the tap areas of ${hits[i - 1].lang} and ${hits[i].lang} overlap`);
  const own = await page.evaluate((hs) => hs.every((h) => [0.05, 0.5, 0.95].every((fx) => [0.05, 0.5, 0.95].every((fy) => {
    const e = document.elementFromPoint(h.l + (h.r - h.l) * fx, h.t + (h.b - h.t) * fy);
    return e && e.closest('[data-lang]')?.dataset.lang === h.lang;
  }))), hits);
  assert.ok(own, `${where}: every point of each tap area is its own button's`);
  // The top bar, on one line: nothing leaves the screen, nothing overlaps.
  const bar = await page.evaluate(() => {
    const W = innerWidth, els = ['.brand', '#muteBtn', '.langs'].map((q) => document.querySelector(q).getBoundingClientRect());
    const cross = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    return { out: els.some((r) => r.left < -0.5 || r.right > W + 0.5), overlap: cross(els[1], els[2]) || cross(els[0], els[1]) || cross(els[0], els[2]), page: document.documentElement.scrollWidth - W, oneLine: Math.abs(els[0].top + els[0].height / 2 - (els[2].top + els[2].height / 2)) < 4 };
  });
  assert.deepEqual(bar, { out: false, overlap: false, page: 0, oneLine: oneLine || bar.oneLine }, `${where}: the top bar fits${oneLine ? " on one line" : ""}`);
}
for (const [width, height, text, dark] of [[360, 640, 100, false], [360, 640, 130, true], [390, 844, 100, true], [390, 844, 160, false]]) {
  await test('language switch (kit 1.5): CA · ES · EN, the same width, 44 × 44 to tap with no overlap, the top bar fits', { width, height, text, dark }, async (page) => {
    await hub(page);
    await langSwitch(page, 'Spanish', text <= 130);
    await page.locator('.langs [data-lang=en]').click();
    await langSwitch(page, 'English', text <= 130);
  });
}
await test('language switch (kit 1.5): the journal\'s look, a joined pill with a thin ink outline in the typewriter\'s letters', { width: 360, height: 640 }, async (page) => {
  await hub(page);
  const look = await page.evaluate(() => {
    const g = document.querySelector('.langs'), es = document.querySelector('.langs [data-lang=es]'), cs = getComputedStyle(es);
    return { joined: g.classList.contains('kit-langs-joined'), border: cs.borderTopWidth, group: getComputedStyle(g).borderTopWidth, font: /Typewriter|Courier/.test(cs.fontFamily), tracking: cs.letterSpacing !== 'normal' };
  });
  // 1.5px, which Chrome draws as 1px on a screen of one device pixel per CSS pixel: thinner than the kit's 2px either way
  assert.deepEqual([look.joined, look.border, ['1px', '1.5px'].includes(look.group), look.font, look.tracking], [true, '0px', true, true, true], JSON.stringify(look));
});
// The first open (kit 1.5): the phone's languages in order; the first that is CA, ES or EN wins; none: English.
for (const [phone, want, home] of [[['fr-FR'], 'en', 'home'], [['fr', 'es-MX'], 'es', 'inicio'], [['de-DE', 'ca-ES', 'es-ES'], 'ca', 'inici'], [['en-GB', 'ca'], 'en', 'home']]) {
  await test(`languages (kit 1.5): a first open on a phone set to ${phone.join(', ')} shows ${want.toUpperCase()}`, { width: 360, height: 640 }, async (page) => {
    await page.addInitScript((l) => { Object.defineProperty(Navigator.prototype, 'languages', { get: () => l }); Object.defineProperty(Navigator.prototype, 'language', { get: () => l[0] }); }, phone);
    await hub(page);
    assert.equal(await page.evaluate(() => document.documentElement.lang), want);
    assert.equal((await page.locator('.nav a').first().innerText()).trim().split('\n').pop().toLowerCase(), home);
    assert.equal(await page.locator(`.langs [data-lang=${want}]`).getAttribute('aria-pressed'), 'true');
    await page.reload();
    await page.locator('.hero').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), want);
  });
}

// ---------- the speech bubble (kit 1.5): the kit's .kit-bubble, its tail joined and on Sello's mouth ----------
const ONE = '¡Sellado!', THREE = 'Cada parada merece su sello: guarda el billete, la dirección y cómo llegar, y no te pierdas nada.';
const tailOf = (page) => page.evaluate(() => {
  const b = document.getElementById('bubble'), cs = getComputedStyle(b);
  const r = b.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(b);
  const lines = new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size;
  const pe = (p) => { const s = getComputedStyle(b, p); return { content: s.content, x: parseFloat(s.left) + parseFloat(cs.borderLeftWidth), y: parseFloat(s.top) + parseFloat(cs.borderTopWidth), w: parseFloat(s.width), clip: s.clipPath, events: s.pointerEvents }; };
  return { side: b.dataset.tail, width: r.width, height: r.height, lines, before: pe('::before'), after: pe('::after'), text: b.innerText };
});
for (const [width, height] of [[360, 640], [390, 844]]) await test('bubble (kit 1.5): the kit\'s, tail on the left, attached, at the same place for one line and three', { width, height }, async (page) => {
  await hub(page);
  assert.deepEqual(await page.evaluate(() => { const b = document.getElementById('bubble'); return [b.tagName, b.classList.contains('kit-bubble'), b.dataset.tail, b.closest('[aria-live]')?.id]; }), ['P', true, 'left', 'view']);
  const seen = [];
  for (const text of [ONE, THREE]) {
    await page.evaluate((t) => { document.getElementById('bubble').textContent = t; }, text);
    const t = await tailOf(page);
    for (const p of ['before', 'after']) {
      assert.equal(t[p].content, '""', `::${p} is drawn, with no text`);
      assert.ok(t[p].w > 10 && t[p].clip.startsWith('polygon'), `::${p} is a triangle`);
      assert.equal(t[p].events, 'none', `::${p} takes no taps`);
    }
    assert.equal(t.text, text, 'the bubble\'s text is only the line');
    assert.ok(Math.abs(t.before.x) < 0.75, `the tail sits on the left edge (${t.before.x.toFixed(2)})`);
    seen.push({ at: t.before.y, lines: t.lines });
  }
  assert.equal(seen[0].lines, 1, `«${ONE}» takes one line`);
  assert.ok(seen[1].lines >= 3, `the long line takes three lines or more (${seen[1].lines})`);
  assert.ok(Math.abs(seen[0].at - seen[1].at) < 0.5, `the tail stays put from one line to three (${seen[0].at} → ${seen[1].at})`);
});
for (const [width, height, season] of [[360, 640, 'none'], [390, 844, 'none'], [390, 844, 'christmas'], [360, 640, 'christmas']]) {
  await test(`bubble (kit 1.5): the tail points at Sello's mouth (${season})`, { width, height, motion: 'reduce' }, async (page) => {
    await hub(page, `${URL_}?season=${season}`);
    for (const text of [ONE, THREE]) {
      await page.evaluate((t) => { document.getElementById('bubble').textContent = t; }, text);
      const { tail, mouth, gap } = await page.evaluate(() => {
        const b = document.getElementById('bubble'), r = b.getBoundingClientRect(), s = getComputedStyle(b, '::before');
        const m = document.querySelector('#heroMascot .mascot-mouth').getBoundingClientRect(), svg = document.querySelector('#heroMascot svg').getBoundingClientRect();
        return { tail: r.top + parseFloat(s.top) + parseFloat(getComputedStyle(b).borderTopWidth), mouth: m.top + m.height / 2, gap: r.left - svg.right };
      });
      assert.ok(Math.abs(tail - mouth) <= 8, `«${text.slice(0, 12)}»: the tail is at ${tail.toFixed(1)}, Sello's mouth at ${mouth.toFixed(1)}`);
      assert.ok(gap >= 12, `the bubble leaves the tail its room beside Sello (${gap.toFixed(1)}px)`);
    }
  });
}
for (const [width, height, text, dark] of [[360, 640, 130, false], [390, 844, 160, true]]) await test('bubble (kit 1.5): with large text the tail stays attached and the line fits', { width, height, text, dark }, async (page) => {
  await hub(page);
  await page.evaluate((t) => { document.getElementById('bubble').textContent = t; }, THREE);
  const t = await tailOf(page);
  assert.ok(Math.abs(t.before.x) < 0.75 && t.before.y > 0 && t.before.y < t.height, 'the tail is on the left edge, inside its height');
  await fits(page, ['.hero', '.bubble'], 'the hub with a long line');
});
await test('bubble (kit 1.5): a tap on Sello pops the kit\'s bubble', {}, async (page) => {
  await hub(page);
  await page.locator('#heroMascot').click();
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('bubble')).animationName), 'kit-bubble-pop', 'a new line pops');
});

await browser.close();
await server.close();
console.log(`test-browser: ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
if (failed) process.exit(1);
