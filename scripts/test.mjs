// Tests for the pure logic: node scripts/test.mjs. No dependencies, no browser.
// Pure files are UMD (journal.js, stamp.js, mascot.js), so Node can require them as they are.
// Every rule change in a pure file gets a test here.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const J = require(join(root, 'journal.js'));
const Stamp = require(join(root, 'stamp.js'));
const Mascot = require(join(root, 'mascot.js'));
const demoData = JSON.parse(readFileSync(join(root, 'data/demo.json'), 'utf8'));

let failed = 0, count = 0;
async function test(name, fn) {
  count++;
  try { await fn(); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.message.split('\n').join('\n  ')}`); }
}

// A small trip: fly out on the 3rd, sleep three nights, take the train on the 6th.
const leg = (id, dep, arr, more = {}) => ({ id, kind: 'leg', mode: 'flight', from: 'PMI', to: 'RAK', dep, arr, ...more });
const stay = (id, inn, out, more = {}) => ({ id, kind: 'stay', name: 'Riad', in: inn, out, ...more });
const trip = (items, more = {}) => J.clean({ id: 't1', name: 'Morocco', items, notes: [], ...more });
const T = trip([
  stay('s1', '2026-09-03', '2026-09-06'),
  leg('l2', '2026-09-06T08:50', '2026-09-06T15:25', { mode: 'train', from: 'Marrakech', to: 'Fez' }),
  leg('l1', '2026-09-03T09:40', '2026-09-03T11:00'),
]);
const at = (s) => J.at(s);

// ---------- cleaning ----------
await test('clean: a trip needs an id and a name; unknown fields, broken items and repeated ids are dropped', () => {
  assert.equal(J.clean(null), null);
  assert.equal(J.clean({ id: 't', name: '   ' }), null);
  assert.equal(J.clean({ id: 'bad id!', name: 'x' }), null);
  const t = J.clean({ id: 't', name: '  Rome ', cover: 99, evil: '<script>', items: [leg('a', '2026-01-01T10:00'), leg('a', '2026-01-02T10:00'), { id: 'b', kind: 'boat' }, leg('c', 'soon')], notes: [{ id: 'n', text: '' }, { id: 'm', text: 'hi' }] });
  assert.deepEqual(Object.keys(t), ['id', 'name', 'cover', 'items', 'notes']);
  assert.equal(t.name, 'Rome');
  assert.equal(t.cover, 0);
  assert.deepEqual(t.items.map((i) => i.id), ['a']);
  assert.deepEqual(t.notes.map((n) => n.id), ['m']);
});
await test('clean: a leg needs from, to and a departure with an hour; an arrival before the departure is dropped', () => {
  assert.equal(J.cleanItem(leg('a', '2026-01-01')), null, 'a day with no hour is not a departure');
  assert.equal(J.cleanItem({ ...leg('a', '2026-01-01T10:00'), to: '' }), null);
  assert.equal(J.cleanItem(leg('a', '2026-01-01T10:00', '2026-01-01T09:00')).arr, '');
  assert.equal(J.cleanItem(leg('a', '2026-01-01T10:00', '2026-01-02T01:00')).arr, '2026-01-02T01:00');
  assert.equal(J.cleanItem({ ...leg('a', '2026-01-01T10:00'), mode: 'rocket' }).mode, 'flight');
  assert.equal(J.cleanItem({ ...leg('a', '2026-01-01T10:00'), notes: 'x'.repeat(5000) }).notes.length, 600);
});
await test('clean: a stay needs a name and a check-in day; the hour is optional; a check-out before the check-in is dropped', () => {
  assert.equal(J.cleanItem(stay('s', '')), null);
  assert.equal(J.cleanItem(stay('s', '2026-01-05', '2026-01-04')).out, '');
  assert.equal(J.cleanItem(stay('s', '2026-01-05', '2026-01-05')).out, '2026-01-05', 'one day is fine');
  assert.equal(J.cleanItem(stay('s', '2026-01-05T15:00', '2026-01-07T11:00')).in, '2026-01-05T15:00');
});

// ---------- reading a trip ----------
await test('timeline: in order; on one day a check-out comes first, then the leg, then the check-in', () => {
  assert.deepEqual(J.timeline(T).map((e) => `${e.type}:${e.item.id}`), ['leg:l1', 'in:s1', 'out:s1', 'leg:l2']);
  const late = trip([stay('s', '2026-09-03'), leg('l', '2026-09-03T21:00')]);
  assert.deepEqual(J.timeline(late).map((e) => e.type), ['leg', 'in'], 'a check-in with no hour never comes before that day\'s leg');
  const timed = trip([stay('s', '2026-09-03T12:00'), leg('l', '2026-09-03T21:00')]);
  assert.deepEqual(J.timeline(timed).map((e) => e.type), ['in', 'leg'], 'with an hour, the hour decides');
});
await test('span and status: from the first day to the last, an arrival on the next day included', () => {
  assert.deepEqual(J.span(T), { from: '2026-09-03', to: '2026-09-06' });
  assert.deepEqual(J.span(trip([leg('l', '2026-09-03T23:00', '2026-09-04T02:00')])), { from: '2026-09-03', to: '2026-09-04' });
  assert.equal(J.span(trip([])), null);
  assert.equal(J.status(trip([]), at('2026-09-01')), 'empty');
  assert.equal(J.status(T, at('2026-09-02T23:00')), 'soon');
  assert.equal(J.status(T, at('2026-09-03T00:30')), 'active');
  assert.equal(J.status(T, at('2026-09-06T23:00')), 'active');
  assert.equal(J.status(T, at('2026-09-07T00:30')), 'past');
});
await test('next: the next moment to come; a leg under way is "now"; nothing after the last one', () => {
  const n = (when) => { const x = J.next(T, at(when)); return x && `${x.state}:${x.entry.type}:${x.entry.item.id}`; };
  assert.equal(n('2026-09-01T10:00'), 'next:leg:l1');
  assert.equal(n('2026-09-03T10:00'), 'now:leg:l1', 'between departure and arrival');
  assert.equal(n('2026-09-03T11:30'), 'next:in:s1', 'a check-in with no hour stays next all that day');
  assert.equal(n('2026-09-04T10:00'), 'next:out:s1');
  assert.equal(n('2026-09-06T07:00'), 'next:out:s1', 'a check-out with no hour stays next on its day');
  assert.equal(n('2026-09-06T16:00'), 'next:out:s1');
  assert.equal(n('2026-09-07T00:30'), null);
  const only = trip([leg('l', '2026-09-03T09:40')]); // no arrival time: never "now"
  assert.equal(J.next(only, at('2026-09-03T10:00')), null);
});
await test('tonight: the stay that covers today; on a changeover day, the new one', () => {
  const two = trip([stay('a', '2026-09-03', '2026-09-06'), stay('b', '2026-09-06', '2026-09-08'), stay('c', '2026-09-10')]);
  const name = (when) => J.tonight(two, at(when))?.id || null;
  assert.equal(name('2026-09-02T12:00'), null);
  assert.equal(name('2026-09-03T08:00'), 'a');
  assert.equal(name('2026-09-06T08:00'), 'b');
  assert.equal(name('2026-09-08T08:00'), null, 'the day you leave you do not sleep there');
  assert.equal(name('2026-09-10T08:00'), 'c', 'a stay with no check-out covers its first day');
});
await test('current: the trip whose next moment comes first; a leg under way wins; null when nothing is ahead', () => {
  const later = J.clean({ id: 't2', name: 'Later', items: [leg('x', '2026-10-01T10:00', '2026-10-01T12:00')] });
  assert.equal(J.current([later, T], at('2026-09-01T10:00')).trip.id, 't1');
  assert.equal(J.current([later, T], at('2026-09-20T10:00')).trip.id, 't2');
  const soon = J.clean({ id: 't3', name: 'Soon', items: [leg('y', '2026-09-03T10:30', '2026-09-03T12:00')] });
  assert.equal(J.current([soon, T], at('2026-09-03T10:00')).trip.id, 't1', 'T is in the air, the other only leaves soon');
  assert.equal(J.current([later, T], at('2027-01-01T10:00')), null);
  assert.equal(J.current([], at('2026-09-01T10:00')), null);
});
await test('until: whole days, hours and minutes, never negative', () => {
  assert.deepEqual(J.until(0), { d: 0, h: 0, m: 0 });
  assert.deepEqual(J.until(59999), { d: 0, h: 0, m: 0 });
  assert.deepEqual(J.until((26 * 60 + 5) * 60000), { d: 1, h: 2, m: 5 });
  assert.deepEqual(J.until(-5000), { d: 0, h: 0, m: 0 });
});

// ---------- time zones ----------
await test('zones: a ticket time with its zone is a real moment, summer and winter, wherever the phone is', () => {
  assert.equal(J.at('2026-07-01T12:00', '12:00', 'Europe/Madrid'), Date.UTC(2026, 6, 1, 10), 'Madrid in summer is two hours ahead');
  assert.equal(J.at('2026-12-01T12:00', '12:00', 'Europe/Madrid'), Date.UTC(2026, 11, 1, 11), 'and one in winter');
  assert.equal(J.at('2026-12-01T12:00', '12:00', 'Asia/Kolkata'), Date.UTC(2026, 11, 1, 6, 30), 'half-hour zones too');
  assert.equal(J.at('2026-03-29T03:30', '12:00', 'Europe/Madrid'), Date.UTC(2026, 2, 29, 1, 30), 'just after the clocks go forward');
  assert.equal(J.at('2026-12-01', '23:59', 'Asia/Tokyo'), Date.UTC(2026, 11, 1, 14, 59), 'a day with no hour takes the fallback, in the zone');
  assert.equal(J.offset(Date.UTC(2026, 6, 1), 'America/New_York'), -240);
  assert.equal(J.dayOf(Date.UTC(2026, 11, 1, 20), 'Asia/Tokyo'), '2026-12-02', 'it is already tomorrow in Tokyo');
  assert.equal(J.dayOf(Date.UTC(2026, 11, 1, 2), 'America/Los_Angeles'), '2026-11-30');
  assert.ok(J.validZone('Africa/Casablanca') && J.validZone('UTC'));
  for (const bad of ['', 'Mars/Olympus', 'Madrid', '<script>', null, 42]) assert.equal(J.validZone(bad), false, String(bad));
});
await test('zones: a leg has a true duration, and a clock that goes backwards is still a later moment', () => {
  const ny = J.cleanItem(leg('a', '2026-12-12T10:45', '2026-12-12T13:00', { depZone: 'Europe/Madrid', arrZone: 'America/New_York' }));
  assert.equal(J.duration(ny), 8 * 60 + 15, 'Madrid to New York: the clocks say 2 h 15, the flight is 8 h 15');
  const la = J.cleanItem(leg('b', '2026-12-12T23:00', '2026-12-12T16:00', { depZone: 'Asia/Tokyo', arrZone: 'America/Los_Angeles' }));
  assert.equal(la.arr, '2026-12-12T16:00', 'landing "before" taking off is kept across the date line');
  assert.equal(J.duration(la), 10 * 60);
  const same = J.cleanItem(leg('c', '2026-12-12T08:50', '2026-12-12T15:25', { depZone: 'Africa/Casablanca' }));
  assert.equal(same.arrZone, '');
  assert.equal(J.duration(same), 6 * 60 + 35, 'no arrival zone: the same as the departure');
  assert.equal(J.cleanItem(leg('d', '2026-12-12T10:00', '2026-12-12T09:00', { depZone: 'Europe/Madrid', arrZone: 'Europe/Madrid' })).arr, '', 'truly before: dropped');
  assert.equal(J.cleanItem(leg('e', '2026-12-12T10:00', '', { depZone: 'Nowhere/City', arrZone: 'Europe/Madrid' })).depZone, '', 'an unknown zone is dropped');
  assert.equal(J.cleanItem(leg('e', '2026-12-12T10:00', '', { arrZone: 'Europe/Madrid' })).arrZone, '', 'no arrival, no arrival zone');
  assert.equal(J.duration(J.cleanItem(leg('f', '2026-12-12T10:00'))), null);
  assert.equal(J.cleanItem(stay('s', '2026-01-05', '', { zone: 'Asia/Tokyo' })).zone, 'Asia/Tokyo');
});
await test('zones: what is next, what has started and the stamp\'s date follow the place, not the phone', () => {
  const t = trip([leg('l', '2026-12-12T23:00', '2026-12-13T08:00', { depZone: 'Asia/Tokyo', arrZone: 'Asia/Tokyo' }), stay('s', '2026-12-13', '2026-12-15', { zone: 'Asia/Tokyo' })]);
  const before = Date.UTC(2026, 11, 12, 13, 59), after = Date.UTC(2026, 11, 12, 14, 1); // 23:00 in Tokyo is 14:00 UTC
  assert.equal(J.next(t, before).state, 'next');
  assert.equal(J.next(t, before).entry.at - before, 60000, 'one minute to go, whatever the phone\'s zone');
  assert.equal(J.next(t, after).state, 'now');
  assert.equal(J.started(t.items[0], before), false);
  assert.equal(J.started(t.items[0], after), true);
  const midnightTokyo = Date.UTC(2026, 11, 12, 15, 0); // the 13th starts in Tokyo while it is still the 12th in Europe
  assert.equal(J.started(t.items[1], midnightTokyo - 60000), false);
  assert.equal(J.started(t.items[1], midnightTokyo + 60000), true, 'the stay starts when its day starts there');
  assert.equal(J.tonight(t, midnightTokyo + 60000)?.id, 's');
  assert.equal(J.stamp(t, 's', midnightTokyo + 60000).trip.items[1].stamped, '2026-12-13', 'stamped with the date it is there');
  assert.equal(J.stamp(t, 'l', Date.UTC(2026, 11, 12, 23, 30)).trip.items[0].stamped, '2026-12-13', 'a leg, with the date where it arrives');
});

// ---------- stamps ----------
await test('stamp: only once it has started, only once, and the trip given is never changed', () => {
  assert.equal(J.started(T.items.find((i) => i.id === 'l1'), at('2026-09-03T09:39')), false);
  assert.equal(J.started(T.items.find((i) => i.id === 'l1'), at('2026-09-03T09:40')), true);
  assert.equal(J.started(T.items.find((i) => i.id === 's1'), at('2026-09-02T23:59')), false);
  assert.equal(J.started(T.items.find((i) => i.id === 's1'), at('2026-09-03T00:01')), true, 'a stay from the morning of its first day');
  assert.equal(J.stamp(T, 'l1', at('2026-09-01T10:00')).fresh, false, 'too early');
  const a = J.stamp(T, 'l1', at('2026-09-03T12:00'));
  assert.equal(a.fresh, true);
  assert.equal(a.trip.items.find((i) => i.id === 'l1').stamped, '2026-09-03');
  assert.equal(T.items.find((i) => i.id === 'l1').stamped, '', 'the original is untouched');
  const b = J.stamp(a.trip, 'l1', at('2026-09-05T12:00'));
  assert.equal(b.fresh, false);
  assert.equal(b.trip.items.find((i) => i.id === 'l1').stamped, '2026-09-03', 'the first date stays');
  assert.equal(J.stamp(T, 'nope', at('2026-09-05T12:00')).fresh, false);
});
await test('stamps: every stamp of every trip, oldest first; the place is where the leg arrives or the stay\'s name', () => {
  let t = J.stamp(T, 's1', at('2026-09-04T10:00')).trip;
  t = J.stamp(t, 'l1', at('2026-09-03T12:00')).trip;
  assert.deepEqual(J.stamps([t]).map((s) => s.item.id), ['l1', 's1']);
  assert.deepEqual(J.stamps([T]), []);
  assert.equal(J.place(t.items.find((i) => i.id === 'l1')), 'RAK');
  assert.equal(J.place(t.items.find((i) => i.id === 's1')), 'Riad');
});

// ---------- sharing ----------
const stamped = J.stamp(T, 'l1', at('2026-09-03T12:00')).trip;
const withNotes = { ...stamped, notes: [{ id: 'n1', text: 'door code', photo: '', day: '2026-09-03' }, { id: 'n2', text: '', photo: 'p1', day: '' }, { id: 'n3', text: 'the ticket', photo: 'p2', day: '' }] };
await test('pack: stamps never travel; photos only when asked, and a photo note with text keeps its text', () => {
  const link = J.pack(withNotes);
  assert.ok(link.items.every((i) => i.stamped === ''));
  assert.deepEqual(link.notes.map((n) => [n.id, n.photo]), [['n1', ''], ['n3', '']]);
  const file = J.pack(withNotes, { photos: true });
  assert.deepEqual(file.notes.map((n) => n.photo), ['', 'p1', 'p2']);
  assert.equal(withNotes.items.find((i) => i.id === 'l1').stamped, '2026-09-03', 'the original keeps its stamp');
});
await test('merge: the plan is replaced, my stamps and my own notes stay, and a note keeps the photo I already had', () => {
  const incoming = J.pack({ ...withNotes, name: 'Morocco 2', items: withNotes.items.filter((i) => i.id !== 's1').concat(leg('l9', '2026-09-08T10:00')) });
  const mine = { ...withNotes, notes: [...withNotes.notes, { id: 'mine', text: 'my own', photo: '', day: '' }] };
  const out = J.merge(mine, incoming);
  assert.equal(out.name, 'Morocco 2');
  assert.deepEqual(out.items.map((i) => i.id).sort(), ['l1', 'l2', 'l9']);
  assert.equal(out.items.find((i) => i.id === 'l1').stamped, '2026-09-03');
  assert.equal(out.items.find((i) => i.id === 'l9').stamped, '');
  assert.deepEqual(out.notes.map((n) => n.id), ['n1', 'n3', 'n2', 'mine'], 'n2 (a photo with no text) was not in the link, so mine stays');
  assert.equal(out.notes.find((n) => n.id === 'n3').photo, 'p2');
});
await test('encode and decode: a trip survives the link, accents and all; anything else gives null', async () => {
  const t = { ...withNotes, name: 'Bitácora: «añil» → 東京' };
  const code = await J.encode(t);
  assert.match(code, /^1\.[\w-]+$/, 'only characters that are safe after a #');
  const back = await J.decode(code);
  assert.deepEqual(back, J.pack(t));
  assert.equal(await J.decode(''), null);
  assert.equal(await J.decode('1.not-a-journal'), null);
  assert.equal(await J.decode('9.AAAA'), null);
  assert.equal(await J.decode(`0.${Buffer.from('{"id":"x"}').toString('base64url')}`), null, 'JSON that is not a trip');
  assert.equal((await J.decode(`0.${Buffer.from(JSON.stringify({ id: 'x', name: 'Plain' })).toString('base64url')}`)).name, 'Plain', 'the uncompressed form works too');
});

// ---------- the demo ----------
await test('demo: always under way today, in every language, with fresh ids each time', () => {
  const now = at('2026-03-10T12:00');
  for (const l of ['es', 'ca', 'en']) {
    const t = J.demo(demoData, now, (o) => (typeof o === 'string' ? o : o[l]));
    assert.equal(t.items.length, demoData.items.length, `${l}: every item is valid`);
    assert.equal(J.status(t, now), 'active');
    assert.ok(J.next(t, now), `${l}: something is next`);
    assert.ok(t.items.some((i) => J.started(i, now)), `${l}: something can be stamped`);
    assert.equal(t.name, demoData.name[l]);
  }
  assert.notEqual(J.demo(demoData, now).id, J.demo(demoData, now).id);
  assert.deepEqual(J.span(J.demo(demoData, at('2026-03-01T12:00'))), { from: '2026-02-28', to: '2026-03-05' }, 'days roll over a month end');
});
await test('demo: the boarding pass the first flight points to is in the notes, in every language', () => {
  const PASS = { es: 'tarjeta de embarque', ca: 'targeta d’embarcament', en: 'boarding pass' };
  for (const l of ['es', 'ca', 'en']) {
    const t = J.demo(demoData, at('2026-03-10T12:00'), (o) => (typeof o === 'string' ? o : o[l]));
    const flight = t.items.find((i) => i.kind === 'leg' && i.mode === 'flight');
    assert.ok(flight.notes.toLowerCase().includes(PASS[l]), `${l}: the first flight mentions the boarding pass`);
    const note = t.notes.find((n) => n.text.toLowerCase().includes(PASS[l]));
    assert.ok(note, `${l}: a note holds the boarding pass`);
    assert.ok(note.text.includes(flight.code) && note.text.includes(flight.seat), `${l}: it is that flight's pass (${flight.code}, ${flight.seat})`);
  }
});

// ---------- the ink ----------
await test('stamp svg: the same id gives the same stamp, text is escaped, ids on one page never clash', () => {
  const a = Stamp.svg({ id: 'abc', place: 'Fez', date: '3 sept 2026', label: 'Arrival', icon: 'train' });
  const b = Stamp.svg({ id: 'abc', place: 'Fez', date: '3 sept 2026', label: 'Arrival', icon: 'train' });
  const look = (s) => [s.match(/ink-\d/)[0], s.match(/--tilt:-?\d+deg/)[0], s.includes('<rect'), s.includes('<ellipse'), s.includes('stroke-dasharray="2.500')].join();
  assert.equal(look(a), look(b));
  assert.notEqual(a.match(/filter id="(\w+)"/)[1], b.match(/filter id="(\w+)"/)[1]);
  const evil = Stamp.svg({ id: 'x', place: '<img src=x onerror=1>"', date: '&', label: '<b>' });
  assert.ok(!/<img|<b>|"" /.test(evil) && evil.includes('&lt;IMG'), 'a place name cannot break out of the drawing');
  const shapes = new Set(Array.from({ length: 60 }, (_, i) => look(Stamp.svg({ id: `id${i}` }))));
  assert.ok(shapes.size > 20, 'stamps differ from one another');
  for (const name of [...J.MODES, 'stay', 'home', 'book', 'stamp']) assert.ok(Stamp.ICONS[name], `an icon for ${name}`);
  assert.match(Stamp.icon('train'), /^<svg[^>]+aria-hidden="true"/);
});

// ---------- the mascot ----------
await test('complete: a trip with something in it and every stop stamped; the last stamp completes it', () => {
  assert.equal(J.complete(trip([])), false, 'an empty journal is never complete');
  let t = T;
  for (const id of ['s1', 'l1']) { t = J.stamp(t, id, at('2026-09-07T12:00')).trip; assert.equal(J.complete(t), false); }
  t = J.stamp(t, 'l2', at('2026-09-07T12:00')).trip;
  assert.equal(J.complete(t), true);
});
await test('summary: days counted both ends, the route in order without repeats, counts; never a note or a photo', () => {
  const s = J.summary(T);
  assert.deepEqual(s, { days: 4, from: '2026-09-03', to: '2026-09-06', places: ['PMI', 'RAK', 'Marrakech', 'Fez'], legs: 2, stays: 1, stamps: 0, complete: false });
  const round = trip([leg('a', '2026-09-03T09:40', '', { from: 'Palma', to: 'Fez' }), leg('b', '2026-09-05T09:40', '', { from: 'fez', to: 'Palma' })], { notes: [{ id: 'n', text: 'secret door code', photo: 'p1' }] });
  assert.deepEqual(J.summary(round).places, ['Palma', 'Fez', 'Palma'], 'the same place twice in a row once, any case');
  const codes = trip([leg('a', '2026-09-03T09:40', '', { from: 'Palma (PMI)', to: 'Fez (FEZ)' }), leg('b', '2026-09-04T09:40', '', { from: 'Fez', to: 'Rabat' })]);
  assert.deepEqual(J.summary(codes).places, ['Palma (PMI)', 'Fez (FEZ)', 'Rabat'], 'an airport code does not make it another place');
  assert.ok(!JSON.stringify(J.summary(round)).includes('secret'), 'notes never reach the card');
  assert.deepEqual(J.summary(trip([stay('s', '2026-09-03', '2026-09-03')])), { days: 1, from: '2026-09-03', to: '2026-09-03', places: ['Riad'], legs: 0, stays: 1, stamps: 0, complete: false }, 'no legs: the stays, one day');
  assert.equal(J.summary(trip([])).days, 0);
  const night = trip([leg('o', '2026-12-31T22:00', '2027-01-01T06:00')]);
  assert.equal(J.summary(night).days, 2, 'an overnight leg ends on the next day');
});
await test('route: every place when they are few, else the first ones, an ellipsis and the last', () => {
  assert.equal(J.route(['A', 'B', 'C']), 'A → B → C');
  assert.equal(J.route([]), '');
  assert.equal(J.route(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']), 'A → B → C → D → … → H');
});

await test('mascot: every pose draws, with the parts the app animates, and no text or external assets', () => {
  for (const pose of Mascot.POSES) {
    const svg = Mascot.svg(pose);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    for (const part of ['mascot-body', 'mascot-eyes', 'mascot-mouth', 'mascot-knob', 'mascot-pad']) assert.ok(svg.includes(part), `${pose}: no ${part}`);
    assert.ok(!/<text|<image|href="http|<script|<style/.test(svg), `${pose}: text, a script, a style or an external asset`);
  }
  assert.ok(Mascot.svg('idle').includes('mascot-pupils'), 'idle has pupils that can follow a tap');
  assert.ok(!Mascot.head('cheer').includes('mascot-arm'), 'the head has no arms');
  assert.ok(Mascot.svg('nope').includes('pose-idle'), 'an unknown pose falls back to idle');
  assert.ok(Mascot.POSES.includes('idle') && Mascot.POSES.includes('cheer'));
});

if (failed) { console.error(`\n✗ ${failed} of ${count} tests failed`); process.exit(1); }
console.log(`test: ✓ ${count} tests`);
