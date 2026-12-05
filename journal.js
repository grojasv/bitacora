/* Bitácora: the rules of a journal, with no DOM. UMD: the browser gets `Journal`, Node requires it (scripts/test.mjs).
 *
 * A trip:  { id, name, cover, items: [leg | stay], notes: [note] }
 * A leg:   { id, kind: 'leg', mode, from, to, dep, arr, code, company, seat, gate, ref, notes, stamped }
 * A stay:  { id, kind: 'stay', name, address, in, out, phone, email, ref, notes, stamped }
 * A note:  { id, text, photo, day }     photo is the id of a picture kept apart (IndexedDB), or ''
 *
 * Times are the local time printed on the ticket, as 'YYYY-MM-DDTHH:MM' (or 'YYYY-MM-DD' for a stay with no hour).
 * Nothing here knows about time zones: a countdown compares the ticket's time with the phone's clock, which is right
 * when the phone is where the leg starts. That is also why no duration is ever worked out. */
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
  // The day ('YYYY-MM-DD') of a moment on the phone's clock.
  const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  // A ticket time as a moment on the phone's clock. A day with no hour takes `fallback` ('HH:MM').
  function at(dt, fallback = '12:00') {
    if (!when(dt)) return NaN;
    const [d, t = fallback] = dt.split('T');
    const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number);
    return new Date(y, m - 1, dd, h, mi).getTime();
  }
  const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // ---------- cleaning: everything that comes from a form, a link or a file goes through here ----------
  function cleanItem(x) {
    if (!x || typeof x !== 'object' || !ID.test(x.id || '')) return null;
    const stamped = DAY.test(x.stamped || '') ? x.stamped : '';
    if (x.kind === 'leg') {
      const from = str(x.from, MAX.short), to = str(x.to, MAX.short), dep = when(x.dep);
      if (!from || !to || !exact(dep)) return null;
      const arr = exact(when(x.arr)) && at(x.arr) >= at(dep) ? x.arr : '';
      return { id: x.id, kind: 'leg', mode: MODES.includes(x.mode) ? x.mode : 'flight', from, to, dep, arr,
        code: str(x.code, MAX.short), company: str(x.company, MAX.short), seat: str(x.seat, MAX.short), gate: str(x.gate, MAX.short),
        ref: str(x.ref, MAX.short), notes: str(x.notes, MAX.notes_), stamped };
    }
    if (x.kind === 'stay') {
      const name = str(x.name, MAX.short), inn = when(x.in);
      if (!name || !inn) return null;
      const out = when(x.out) && at(x.out, '23:59') >= at(inn, '00:00') ? x.out : '';
      return { id: x.id, kind: 'stay', name, address: str(x.address, MAX.long), in: inn, out,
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
  const start = (item) => (item.kind === 'leg' ? at(item.dep) : at(item.in, '23:59'));
  // The trip as a list of moments in order: a leg leaves, a stay begins ('in'), a stay ends ('out').
  // A stay with no hour goes last in its first day and first in its last day, so it never sits in the middle of a leg.
  function timeline(trip) {
    const out = [];
    for (const item of trip.items) {
      if (item.kind === 'leg') out.push({ type: 'leg', at: at(item.dep), day: item.dep.slice(0, 10), exact: true, item });
      else {
        out.push({ type: 'in', at: at(item.in, '23:59'), day: item.in.slice(0, 10), exact: exact(item.in), item });
        if (item.out) out.push({ type: 'out', at: at(item.out, '00:00'), day: item.out.slice(0, 10), exact: exact(item.out), item });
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
    const moving = tl.filter((e) => e.type === 'leg' && e.at <= now && e.item.arr && at(e.item.arr) > now).pop();
    if (moving) return { state: 'now', entry: moving };
    const entry = tl.find((e) => (e.exact ? e.at > now : e.day >= dayOf(now)));
    return entry ? { state: 'next', entry } : null;
  }
  // Where you sleep today: the stay that covers today (the newest, on a day with a check-out and a check-in).
  function tonight(trip, now) {
    const today = dayOf(now);
    return trip.items.filter((i) => i.kind === 'stay' && i.in.slice(0, 10) <= today && (i.out ? i.out.slice(0, 10) > today : i.in.slice(0, 10) === today))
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
  const started = (item, now) => (item.kind === 'leg' ? at(item.dep) <= now : item.in.slice(0, 10) <= dayOf(now));
  // Stamps an item with today's date. The trip given is never changed. fresh is false when nothing happened.
  function stamp(trip, itemId, now) {
    const item = trip.items.find((i) => i.id === itemId);
    if (!item || item.stamped || !started(item, now)) return { trip, fresh: false };
    return { trip: { ...trip, items: trip.items.map((i) => (i.id === itemId ? { ...i, stamped: dayOf(now) } : i)) }, fresh: true };
  }
  // Every stamp of every trip, oldest first: [{ trip, item }].
  function stamps(trips) {
    return trips.flatMap((trip) => trip.items.filter((i) => i.stamped).map((item) => ({ trip, item })))
      .sort((a, b) => (a.item.stamped === b.item.stamped ? start(a.item) - start(b.item) : a.item.stamped < b.item.stamped ? -1 : 1));
  }
  // The place a stamp names: where the leg arrives, or the name of the stay.
  const place = (item) => (item.kind === 'leg' ? item.to : item.name);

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

  const Journal = { MODES, COVERS, at, dayOf, id, clean, cleanItem, cleanNote, timeline, span, status, next, tonight, current, until, started, stamp, stamps, place, pack, merge, encode, decode, demo };
  if (typeof module === 'object' && module.exports) module.exports = Journal;
  else root.Journal = Journal;
})(typeof self !== 'undefined' ? self : this);
