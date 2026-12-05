/* Bitácora: the rules of a journal, with no DOM. UMD: the browser gets `Journal`, Node requires it (scripts/test.mjs).
 *
 * A trip:  { id, name, cover, items: [leg | stay], notes: [note] }
 * A leg:   { id, kind: 'leg', mode, from, to, dep, depZone, arr, arrZone, code, company, seat, gate, ref, notes, stamped }
 * A stay:  { id, kind: 'stay', name, address, in, out, zone, phone, email, ref, notes, stamped }
 * A note:  { id, text, photo, day }     photo is the id of a picture kept apart (IndexedDB), or ''
 *
 * Times are the local time printed on the ticket, as 'YYYY-MM-DDTHH:MM' (or 'YYYY-MM-DD' for a stay with no hour),
 * each with the time zone of its place ('Africa/Casablanca'): a leg has one where it leaves and one where it arrives,
 * a stay has one. With the zone a time is a real moment, so a countdown is right wherever the phone is, and a leg has
 * a true duration. A time with no zone ('') is read on the phone's own clock: right only while the phone is there. */
(function (root) {
  'use strict';

  const MODES = ['flight', 'train', 'bus', 'ferry', 'car'];
  const COVERS = 6;
  const MAX = { items: 200, notes: 200, short: 80, long: 200, notes_: 600, text: 2000 };
  const WHEN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const ID = /^[\w-]{1,40}$/;

  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const when = (v) => (typeof v === 'string' && WHEN.test(v) ? v : '');
  const exact = (dt) => dt.length > 10; // it has an hour
  const pad = (n) => String(n).padStart(2, '0');
  // ---------- time zones ----------
  const formats = new Map(); // zone → its formatter, or null when the browser does not know the zone
  function zoneFormat(zone) {
    if (!formats.has(zone)) {
      let f = null;
      try { f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { /* not a zone */ }
      formats.set(zone, f);
    }
    return formats.get(zone);
  }
  const validZone = (z) => typeof z === 'string' && z.length > 2 && z.length < 50 && /^[A-Za-z_+\-/0-9]+$/.test(z) && !!zoneFormat(z);
  const zoneOr = (z) => (validZone(z) ? z : '');
  // What the clocks of a zone show at a moment: { y, m, d, h, mi }.
  function clock(ms, zone) {
    if (!zone) { const d = new Date(ms); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() }; }
    const p = {};
    for (const { type, value } of zoneFormat(zone).formatToParts(ms)) p[type] = +value;
    return { y: p.year, m: p.month, d: p.day, h: p.hour, mi: p.minute };
  }
  // Minutes a zone is ahead of UTC at a moment (the phone's own zone when none is given).
  function offset(ms, zone) {
    const c = clock(ms, zone);
    return Math.round((Date.UTC(c.y, c.m - 1, c.d, c.h, c.mi) - Math.floor(ms / 60000) * 60000) / 60000);
  }
  // The day ('YYYY-MM-DD') it is at a moment, in a zone or on the phone.
  const dayOf = (ms, zone) => { const c = clock(ms, zone); return `${c.y}-${pad(c.m)}-${pad(c.d)}`; };
  // A ticket time as a real moment. A day with no hour takes `fallback` ('HH:MM'). With no zone, the phone's clock.
  function at(dt, fallback = '12:00', zone = '') {
    if (!when(dt)) return NaN;
    const [d, t = fallback] = dt.split('T');
    const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number);
    if (!zone) return new Date(y, m - 1, dd, h, mi).getTime();
    const wall = Date.UTC(y, m - 1, dd, h, mi);
    const first = wall - offset(wall, zone) * 60000; // close; right unless a clock change sits in between
    return wall - offset(first, zone) * 60000;
  }
  // The moments of an item, each read in its own zone. A leg arrives in the zone it left from unless it says otherwise.
  const depAt = (i) => at(i.dep, '12:00', i.depZone);
  const arrAt = (i) => at(i.arr, '12:00', i.arrZone || i.depZone);
  const inAt = (i, fallback) => at(i.in, fallback, i.zone);
  const outAt = (i, fallback) => at(i.out, fallback, i.zone);
  // How long a leg takes, in minutes, or null when it has no arrival.
  const duration = (i) => (i.kind === 'leg' && i.arr ? Math.round((arrAt(i) - depAt(i)) / 60000) : null);
  const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // ---------- cleaning: everything that comes from a form, a link or a file goes through here ----------
  function cleanItem(x) {
    if (!x || typeof x !== 'object' || !ID.test(x.id || '')) return null;
    const stamped = DAY.test(x.stamped || '') ? x.stamped : '';
    if (x.kind === 'leg') {
      const from = str(x.from, MAX.short), to = str(x.to, MAX.short), dep = when(x.dep);
      if (!from || !to || !exact(dep)) return null;
      const depZone = zoneOr(x.depZone), arrZone = zoneOr(x.arrZone);
      // Across zones the clock can go backwards (Tokyo 23:00 to Los Angeles 16:00): only the real moments are compared.
      const arr = exact(when(x.arr)) && at(x.arr, '12:00', arrZone || depZone) >= at(dep, '12:00', depZone) ? x.arr : '';
      return { id: x.id, kind: 'leg', mode: MODES.includes(x.mode) ? x.mode : 'flight', from, to, dep, depZone, arr, arrZone: arr ? arrZone : '',
        code: str(x.code, MAX.short), company: str(x.company, MAX.short), seat: str(x.seat, MAX.short), gate: str(x.gate, MAX.short),
        ref: str(x.ref, MAX.short), notes: str(x.notes, MAX.notes_), stamped };
    }
    if (x.kind === 'stay') {
      const name = str(x.name, MAX.short), inn = when(x.in);
      if (!name || !inn) return null;
      const out = when(x.out) && at(x.out, '23:59') >= at(inn, '00:00') ? x.out : '';
      return { id: x.id, kind: 'stay', name, address: str(x.address, MAX.long), in: inn, out, zone: zoneOr(x.zone),
        phone: str(x.phone, MAX.short), email: str(x.email, MAX.short), ref: str(x.ref, MAX.short), notes: str(x.notes, MAX.notes_), stamped };
    }
    return null;
  }
  function cleanNote(x) {
    if (!x || typeof x !== 'object' || !ID.test(x.id || '')) return null;
    const text = str(x.text, MAX.text), photo = ID.test(x.photo || '') ? x.photo : '';
    if (!text && !photo) return null;
    return { id: x.id, text, photo, day: DAY.test(x.day || '') ? x.day : '' };
  }
  // A trip that is safe to keep and to show, or null. Unknown fields and broken items are dropped.
  function clean(t) {
    if (!t || typeof t !== 'object' || !ID.test(t.id || '')) return null;
    const name = str(t.name, 60);
    if (!name) return null;
    const seen = new Set();
    const once = (x) => x && !seen.has(x.id) && seen.add(x.id);
    return {
      id: t.id, name, cover: Number.isInteger(t.cover) && t.cover >= 0 && t.cover < COVERS ? t.cover : 0,
      items: (Array.isArray(t.items) ? t.items : []).slice(0, MAX.items).map(cleanItem).filter(once),
      notes: (Array.isArray(t.notes) ? t.notes : []).slice(0, MAX.notes).map(cleanNote).filter(once),
    };
  }

  // ---------- reading a trip ----------
  const start = (item) => (item.kind === 'leg' ? depAt(item) : inAt(item, '23:59'));
  // The trip as a list of moments in order: a leg leaves, a stay begins ('in'), a stay ends ('out').
  // A stay with no hour goes last in its first day and first in its last day, so it never sits in the middle of a leg.
  function timeline(trip) {
    const out = [];
    for (const item of trip.items) {
      if (item.kind === 'leg') out.push({ type: 'leg', at: depAt(item), day: item.dep.slice(0, 10), exact: true, zone: item.depZone, item });
      else {
        out.push({ type: 'in', at: inAt(item, '23:59'), day: item.in.slice(0, 10), exact: exact(item.in), zone: item.zone, item });
        if (item.out) out.push({ type: 'out', at: outAt(item, '00:00'), day: item.out.slice(0, 10), exact: exact(item.out), zone: item.zone, item });
      }
    }
    const order = { out: 0, leg: 1, in: 2 };
    return out.sort((a, b) => a.at - b.at || order[a.type] - order[b.type]);
  }
  // The first and last day of a trip, from its items. null when it has none.
  function span(trip) {
    const days = timeline(trip).map((e) => e.day);
    for (const i of trip.items) if (i.kind === 'leg' && i.arr) days.push(i.arr.slice(0, 10));
    days.sort();
    return days.length ? { from: days[0], to: days[days.length - 1] } : null;
  }
  // 'empty' (nothing written), 'soon' (not started), 'active' or 'past'.
  function status(trip, now) {
    const s = span(trip), today = dayOf(now);
    return !s ? 'empty' : today < s.from ? 'soon' : today > s.to ? 'past' : 'active';
  }
  // What matters now: a leg under way ('now'), else the next moment to come ('next'), else null.
  function next(trip, now) {
    const tl = timeline(trip);
    const moving = tl.filter((e) => e.type === 'leg' && e.at <= now && e.item.arr && arrAt(e.item) > now).pop();
    if (moving) return { state: 'now', entry: moving };
    const entry = tl.find((e) => (e.exact ? e.at > now : e.day >= dayOf(now, e.zone)));
    return entry ? { state: 'next', entry } : null;
  }
  // Where you sleep today: the stay that covers today (the newest, on a day with a check-out and a check-in).
  function tonight(trip, now) {
    const covers = (i) => { const today = dayOf(now, i.zone); return i.in.slice(0, 10) <= today && (i.out ? i.out.slice(0, 10) > today : i.in.slice(0, 10) === today); };
    return trip.items.filter((i) => i.kind === 'stay' && covers(i))
      .sort((a, b) => (a.in < b.in ? 1 : -1))[0] || null;
  }
  // The trip to put on the first page: one with a leg under way, else the one whose next moment comes first.
  function current(trips, now) {
    let best = null;
    for (const trip of trips) {
      const n = next(trip, now);
      if (!n) continue;
      const rank = n.state === 'now' ? -Infinity : n.entry.at;
      if (!best || rank < best.rank) best = { trip, next: n, rank };
    }
    return best && { trip: best.trip, next: best.next };
  }
  // Whole days, hours and minutes in a stretch of time. Never negative.
  function until(ms) {
    const m = Math.max(0, Math.floor(ms / 60000));
    return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 };
  }

  // ---------- stamps ----------
  // An item can be stamped once it has begun: the leg has left, or the day of the check-in has come.
  const started = (item, now) => (item.kind === 'leg' ? depAt(item) <= now : item.in.slice(0, 10) <= dayOf(now, item.zone));
  // Stamps an item with today's date, the date it is where the item is. The trip given is never changed. fresh is false when nothing happened.
  function stamp(trip, itemId, now) {
    const item = trip.items.find((i) => i.id === itemId);
    if (!item || item.stamped || !started(item, now)) return { trip, fresh: false };
    return { trip: { ...trip, items: trip.items.map((i) => (i.id === itemId ? { ...i, stamped: dayOf(now, i.kind === 'leg' ? i.arrZone || i.depZone : i.zone) } : i)) }, fresh: true };
  }
  // Every stamp of every trip, oldest first: [{ trip, item }].
  function stamps(trips) {
    return trips.flatMap((trip) => trip.items.filter((i) => i.stamped).map((item) => ({ trip, item })))
      .sort((a, b) => (a.item.stamped === b.item.stamped ? start(a.item) - start(b.item) : a.item.stamped < b.item.stamped ? -1 : 1));
  }
  // The place a stamp names: where the leg arrives, or the name of the stay.
  const place = (item) => (item.kind === 'leg' ? item.to : item.name);
  // A trip is complete when it has something in it and every leg and stay is stamped: the last stamp completes it.
  const complete = (trip) => trip.items.length > 0 && trip.items.every((i) => i.stamped);

  // ---------- a share card: the trip in a few facts ----------
  // days: from the first day to the last, both counted (0 with no items). places: the route in order, from where the first
  // leg leaves through every arrival (the same place twice in a row once, its first spelling); with no legs, the stays. legs, stays, stamps: counts.
  // Only the plan: never a note or a photo.
  function summary(trip) {
    const s = span(trip), tl = timeline(trip), places = [];
    const key = (p) => p.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase(); // 'Fez (FEZ)' and 'fez' are one place
    const add = (p) => { if (p && (!places.length || key(places[places.length - 1]) !== key(p))) places.push(p); };
    for (const e of tl) if (e.type === 'leg') { add(e.item.from); add(e.item.to); }
    if (!places.length) for (const e of tl) if (e.type === 'in') add(e.item.name);
    const n = (k) => trip.items.filter((i) => i.kind === k).length;
    return {
      days: s ? Math.round((at(s.to) - at(s.from)) / 864e5) + 1 : 0, from: s ? s.from : '', to: s ? s.to : '',
      places, legs: n('leg'), stays: n('stay'), stamps: trip.items.filter((i) => i.stamped).length, complete: complete(trip),
    };
  }
  // A route short enough for a card: every place up to `max`, else the first ones, '…' and the last.
  function route(places, max = 6) {
    if (places.length <= max) return places.join(' → ');
    return [...places.slice(0, max - 2), '…', places[places.length - 1]].join(' → ');
  }

  // ---------- sharing ----------
  // The copy of a trip that travels to someone else: no stamps (they are earned), and no photos unless asked
  // (a link carries text only; a file carries the photos too).
  function pack(trip, { photos = false } = {}) {
    const t = clean(trip);
    t.items = t.items.map((i) => ({ ...i, stamped: '' }));
    if (!photos) t.notes = t.notes.map((n) => ({ ...n, photo: '' })).filter((n) => n.text);
    return t;
  }
  // A shared trip arriving where an older copy lives: the plan is replaced, my stamps stay on the items that are
  // still there, and the notes I wrote myself stay too.
  function merge(mine, incoming) {
    const stampOf = new Map(mine.items.map((i) => [i.id, i.stamped]));
    const ids = new Set(incoming.notes.map((n) => n.id));
    // A note that arrives without its photo (a link carries text only) keeps the photo I already have.
    const photoOf = new Map(mine.notes.map((n) => [n.id, n.photo]));
    return {
      ...incoming,
      items: incoming.items.map((i) => ({ ...i, stamped: stampOf.get(i.id) || '' })),
      notes: [...incoming.notes.map((n) => ({ ...n, photo: n.photo || photoOf.get(n.id) || '' })), ...mine.notes.filter((n) => !ids.has(n.id))],
    };
  }

  // A trip as text for a link: '1.' + deflate + base64url, or '0.' + base64url where the browser cannot compress.
  const b64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  async function encode(trip) {
    const bytes = new TextEncoder().encode(JSON.stringify(pack(trip)));
    if (typeof CompressionStream === 'undefined') return `0.${b64(bytes)}`;
    return `1.${b64(await through(bytes, new CompressionStream('deflate-raw')))}`;
  }
  // The trip in a link's text, cleaned, or null when it is not one.
  async function decode(text) {
    try {
      const [v, body] = String(text).split('.');
      if (!body || body.length > 200000 || !/^[\w-]+$/.test(body)) return null;
      let bytes = unb64(body);
      if (v === '1') bytes = await through(bytes, new DecompressionStream('deflate-raw'));
      else if (v !== '0') return null;
      return clean(JSON.parse(new TextDecoder().decode(bytes)));
    } catch { return null; }
  }

  // ---------- the demo trip ----------
  // data/demo.json holds a trip with days counted from today ("day": -1 is yesterday), so it is always under way.
  // Texts may be { es, ca, en }: `say` picks the language.
  function demo(data, now, say = (o) => (typeof o === 'string' ? o : o?.es || '')) {
    const day = (n) => dayOf(new Date(now).setDate(new Date(now).getDate() + n));
    const dt = (n, time) => (n == null ? '' : time ? `${day(n)}T${time}` : day(n));
    const text = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === 'object' ? say(v) : v]));
    return clean({
      id: `demo-${id()}`, name: say(data.name), cover: data.cover,
      items: data.items.map((x) => ({ ...text(x), id: id(), dep: dt(x.depDay, x.depTime), arr: dt(x.arrDay, x.arrTime), in: dt(x.inDay, x.inTime), out: dt(x.outDay, x.outTime) })),
      notes: data.notes.map((x) => ({ id: id(), text: say(x.text), day: day(0) })),
    });
  }

  const Journal = { MODES, COVERS, at, dayOf, offset, validZone, depAt, arrAt, inAt, outAt, duration, id, clean, cleanItem, cleanNote, timeline, span, status, next, tonight, current, until, started, stamp, stamps, place, complete, summary, route, pack, merge, encode, decode, demo };
  if (typeof module === 'object' && module.exports) module.exports = Journal;
  else root.Journal = Journal;
})(typeof self !== 'undefined' ? self : this);
