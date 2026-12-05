// Bitácora: the core (storage, languages, data, router, mascot lines) and the hub, on the RV Labs kit (kit/, docs/KIT.md in
// rvlabs-skeleton): the kit does the shared parts (languages, footer, install, What's new, updates, Your data, costumes, secrets).
// The journals themselves are in trips.js, notes.js, share.js and passport.js; their rules in journal.js.
// No build step. Feature screens live in their own files and register themselves on window.App:
//   App.routes[name] = { render(arg), tab }   a screen at #/name or #/name/arg
//   App.acts[name] = (el, event) => …         a tap on any element with data-act="name"
//   App.tabs.push({ id, hash, icon, label })  a button in the bottom nav (shown from 2 tabs)
//   App.homeCards.push(() => html)            a card on the hub, under the mascot
//   App.need('file', fallback)                a data/file.json to load before the first render
//   Object.assign(App.T, { key: { es, ca, en } })  strings
window.App = (() => {
  const VERSION = '0.3.2'; // keep in sync with CHANGELOG.md and CACHE in sw.js (scripts/validate.mjs checks)
  // The names below come from app.json (node kit/tools/app-json.mjs checks that they agree).
  const ID = 'bitacora'; // the repo name: intro key, cache name, URL
  const STORE = 'bitacora'; // the storage prefix: the repo name too, unless an older app keeps its own
  const NAME = 'Bitácora';
  const LANGS = ['es', 'ca', 'en'];
  const LOCALE = Object.fromEntries(LANGS.map((l) => [l, Kit.locale(l)])); // es-ES, ca-ES, en-GB
  Kit.config({ id: ID, name: NAME, version: VERSION, prefix: STORE });

  const T = {
    tabHome: { es: 'Inicio', ca: 'Inici', en: 'Home' },
    back: { es: '‹ Volver', ca: '‹ Torna', en: '‹ Back' },
    loadError: { es: 'No se ha podido cargar.', ca: 'No s’ha pogut carregar.', en: 'Couldn’t load it.' },
    mute: { es: 'Sonido', ca: 'So', en: 'Sound' },
    mascotLabel: { es: 'Sello, el sello de caucho', ca: 'Sello, el segell de goma', en: 'Sello, the rubber stamp' },
    hello: { es: '¡Hola! Soy Sello. Tu viaje, siempre a mano.', ca: 'Hola! Sóc en Sello. El teu viatge, sempre a mà.', en: 'Hi! I am Sello. Your trip, always at hand.' },
    updated: { es: '¡Nueva versión {v}! Mira las novedades.', ca: 'Versió nova {v}! Mira les novetats.', en: 'New version {v}! Have a look at what’s new.' },
    bkJournals: { es: 'Cuadernos: {n} · trayectos: {legs} · alojamientos: {stays}', ca: 'Quaderns: {n} · trajectes: {legs} · allotjaments: {stays}', en: 'Journals: {n} · legs: {legs} · stays: {stays}' },
    bkNotes: { es: 'Notas: {n} · con foto: {p}', ca: 'Notes: {n} · amb foto: {p}', en: 'Notes: {n} · with a photo: {p}' },
    bkStamps: { es: 'Sellos: {n}', ca: 'Segells: {n}', en: 'Stamps: {n}' },
  };

  // ---------- storage and languages (the kit: one prefix; the saved choice, else the phone's language) ----------
  // store.set is false when the phone refused (private mode, or no room left): a journal must say so, not lose a page quietly.
  const store = Kit.store(STORE);
  const L = Kit.i18n({ langs: LANGS, store, strings: T });
  const t = L.t; // t('key') reads T; t({ es, ca, en }) reads the object; {x} placeholders are filled from vars
  const fill = Kit.fill;
  const esc = Kit.esc;
  const $ = (id) => document.getElementById(id);
  const view = $('view'), foot = $('foot'), nav = $('nav'), toastEl = $('toast');
  const dateFmt = (iso) => new Intl.DateTimeFormat(LOCALE[L.lang], { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T12:00`));
  const calm = Kit.calm;

  // ---------- data: data/<name>.json, loaded once before the first render ----------
  const data = {};
  const wanted = { lines: {}, news: [] };
  const need = (name, fallback) => { wanted[name] = fallback; };
  let news = Kit.news.create({ items: [], store, itemClass: 'card' }); // What's new: filled once data/news.json is in

  // ---------- the mascot: lines, bubble, toast, voice ----------
  const mascot = (pose) => (window.Mascot ? window.Mascot.svg(pose) : '');
  const lastLine = {};
  // A random line from data/lines.json, never the same one twice in a row. Falls back to T[key].
  function line(key, vars) {
    const pool = data.lines?.[key]?.[L.lang] || data.lines?.[key]?.es;
    if (!pool?.length) return t(key, vars);
    let i = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && i === lastLine[key]) i = (i + 1) % pool.length;
    lastLine[key] = i;
    return fill(pool[i], vars);
  }
  let toastTimer = 0;
  function toast(text, { pose = 'cheer', ms = 4200 } = {}) {
    toastEl.innerHTML = `<span class="toast-head">${window.Mascot ? window.Mascot.head(pose) : ''}</span><span>${esc(text)}</span>`;
    toastEl.hidden = false;
    toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
  }
  // Shows a line: in the hub's bubble when it is on screen, else in a toast. Spoken unless quiet.
  function show(text, { quiet = false, pose } = {}) {
    const bubble = $('bubble');
    if (bubble) {
      bubble.textContent = text;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      if (pose && $('heroMascot')) $('heroMascot').innerHTML = mascot(pose);
    } else toast(text, { pose });
    if (!quiet) window.Sound?.speak(text, L.lang);
    return text;
  }
  // The mascot says a line from data/lines.json.
  const say = (key, vars, opts) => show(line(key, vars), opts);
  // The kit speaks through Sello: its messages (a copy saved) are shown, not spoken, like every routine save.
  Kit.config({ say: (text) => show(text, { quiet: true, pose: 'cheer' }), toast: (text, o) => toast(text, o) });

  // ---------- routes, actions, tabs ----------
  const routes = {}, acts = {}, homeCards = [];
  const tabs = [{ id: 'home', hash: '#/', icon: window.Stamp.icon('home', 24), label: 'tabHome' }]; // icons are ink drawings (stamp.js)
  const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

  function renderHome() {
    const fresh = news.fresh();
    view.innerHTML = `
      <section class="hero">
        <button type="button" class="mascot" id="heroMascot" data-act="mascot" aria-label="${esc(t('mascotLabel'))}">${mascot('idle')}</button>
        <p class="bubble" id="bubble">${esc(line('hello'))}</p>
      </section>
      ${fresh ? `<a class="card news-card" href="#/news"><span class="pill">${esc(Kit.t('newsFresh'))}</span> <span aria-hidden="true">${esc(fresh.emoji)}</span> ${esc(t(fresh.text))}</a>` : ''}
      ${homeCards.map((f) => f()).join('')}`;
  }
  routes.home = { render: renderHome, tab: 'home' };

  acts.mascot = (el) => {
    el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
    window.Sound?.play('pop');
    say('poke');
  };
  acts.mute = () => {
    window.Sound?.setMuted(!window.Sound.muted);
    renderMute();
    window.Sound?.play('chime');
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && acts[el.dataset.act]) acts[el.dataset.act](el, e);
  });

  let current = '';
  function route() {
    if (!loaded) return;
    const [, name = 'home', arg] = location.hash.match(/^#\/([\w-]+)(?:\/(.+))?$/) || [];
    const r = routes[name] || routes.home;
    current = routes[name] ? name : 'home';
    document.body.dataset.route = current;
    toastEl.hidden = true;
    editing = false; // whatever was being typed is left behind with the page
    if (Kit.update.apply()) return; // a new version arrived while the app was busy: it reloads now
    r.render(arg ? decodeURIComponent(arg) : undefined);
    renderNav(r.tab);
    window.scrollTo(0, 0);
  }
  function renderNav(active) {
    nav.hidden = tabs.length < 2;
    nav.innerHTML = tabs.map((x) => `<a href="${x.hash}" class="${x.id === active ? 'active' : ''}"${x.id === active ? ' aria-current="page"' : ''}><span aria-hidden="true">${x.icon}</span>${esc(t(x.label))}</a>`).join('');
  }

  // ---------- What's new (data/news.json, for players) and the changelog (CHANGELOG.md, technical): the kit draws both ----------
  routes.news = { tab: 'home', render() { news.page(view); footer.render(); } };
  routes.changelog = { tab: 'home', render() { Kit.news.changelog(view); } };

  // ---------- shell: footer (version, What's new, More, RV Labs, install), mute, language ----------
  const footer = Kit.footer.mount(foot, { name: NAME, version: VERSION, news: { href: '#/news', unseen: () => news.unseen() } });
  function renderMute() {
    const b = $('muteBtn'), m = window.Sound?.muted;
    b.textContent = m ? '🔇' : '🔊';
    b.setAttribute('aria-label', t('mute'));
    b.setAttribute('aria-pressed', m ? 'true' : 'false');
  }
  const langs = document.querySelector('.langs');
  L.switcher(langs);
  langs.addEventListener('click', (e) => { if (e.target.closest('[data-lang]')) window.Sound?.play('tap'); });
  L.onChange(() => { renderMute(); route(); }); // the footer redraws itself (the kit watches <html lang>)
  window.addEventListener('hashchange', route);

  // ---------- updates: the kit checks on return and reloads once, never while busy ----------
  // Busy: a feature says so (App.busy: saving a photo, a fresh stamp), or a form on screen holds unsaved input.
  let editing = false;
  document.addEventListener('input', (e) => { if (e.target.closest?.('#view form')) editing = true; });
  Kit.update.start({ isBusy: () => editing });

  // ---------- Your data (More in the footer): the kit's copy of everything under bitacora.*, photos too ----------
  // Photos live in IndexedDB (App.photos, notes.js), out of localStorage's reach: the kit's hooks add them to the file as
  // `extra.photos` ({ id: 'data:image/jpeg;base64,…' }) and put them back before it writes localStorage. A file from 0.3.0 or
  // before has them as `photos` at the top level, and imports the same way.
  Kit.strings({
    bkHint: { es: 'Todo se guarda solo en este teléfono: cuadernos, notas, fotos y sellos. Guarda una copia en un archivo de vez en cuando, o para pasarla a otro teléfono.', ca: 'Tot es desa només en aquest telèfon: quaderns, notes, fotos i segells. Desa’n una còpia en un fitxer de tant en tant, o per passar-la a un altre telèfon.', en: 'Everything is saved only on this phone: journals, notes, photos and stamps. Keep a copy in a file now and then, or to move it to another phone.' },
  });
  const tripsOf = (d) => (Array.isArray(d?.trips) ? d.trips.filter((x) => x && typeof x === 'object') : []);
  const photoIds = (d) => tripsOf(d).flatMap((x) => (Array.isArray(x.notes) ? x.notes : []).map((n) => n?.photo)).filter((id) => typeof id === 'string' && id);
  Kit.backup.start({
    // What a copy holds, in the traveller's words (shown before an import).
    describe(d) {
      const trips = tripsOf(d), items = trips.flatMap((x) => (Array.isArray(x.items) ? x.items : []));
      return [
        t('bkJournals', { n: trips.length, legs: items.filter((i) => i?.kind === 'leg').length, stays: items.filter((i) => i?.kind === 'stay').length }),
        t('bkNotes', { n: trips.reduce((n, x) => n + (Array.isArray(x.notes) ? x.notes.length : 0), 0), p: photoIds(d).length }),
        t('bkStamps', { n: items.filter((i) => i?.stamped).length }),
      ];
    },
    // Every photo the journals' notes use. Reading them takes a moment: no update reload in the middle.
    async collect() {
      Kit.update.busy(true, 'backup');
      try { return { photos: await window.App.photos.pack(photoIds({ trips: store.get('trips', []) })) }; } finally { Kit.update.busy(false, 'backup'); }
    },
    // The file's photos in, then the ones no journal of the file uses out (the copy takes the phone's place). Writing a photo
    // twice gives the same photo, so a restore that failed half way (the kit then leaves localStorage alone) can simply run again.
    async restore(extra, file) {
      Kit.update.busy(true, 'backup');
      try {
        const photos = window.App.photos;
        await photos.unpack(extra?.photos || file?.photos);
        const used = new Set(photoIds(file?.data));
        await photos.del((await photos.ids()).filter((id) => !used.has(id)));
      } finally { Kit.update.busy(false, 'backup'); }
    },
  });
  // A journal file (Share) chosen in Your data opens as a journal; anything else goes on to the kit, which checks and asks.
  // This runs in the capture phase, before the kit's own listener on the input.
  document.addEventListener('change', (e) => {
    const input = e.target.closest?.('.kit-bk-import input[type=file]'), file = input?.files?.[0];
    if (!file) return;
    e.stopPropagation();
    input.value = '';
    const box = input.closest('.kit-bk-main')?.parentElement;
    file.text().then((s) => JSON.parse(s)).catch(() => null).then((obj) => {
      if (window.App.journalFile?.is(obj)) { box?.closest('dialog')?.close(); window.App.journalFile.open(file); } else Kit.backup.importFile(file, box);
    });
  }, true);

  let loaded = false;
  const get = (name, d) => fetch(`data/${name}.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }).catch(() => d);
  // Runs after every script has registered its routes, tabs and data.
  window.addEventListener('DOMContentLoaded', () => {
    const names = Object.keys(wanted);
    Promise.all(names.map((n) => get(n, wanted[n]))).then((all) => {
      names.forEach((n, i) => { data[n] = all[i]; });
      news = Kit.news.create({ items: data.news, store, itemClass: 'card' }); // a first visit counts everything as seen; the entries keep the journal's card look
      footer.render(); // the news dot, now that the news are in
      loaded = true;
      L.set(L.lang);
      if (Kit.update.justUpdated({ version: VERSION, store })) setTimeout(() => say('updated', { v: VERSION }, { quiet: true, pose: 'cheer' }), Kit.intro.on ? 2400 : 600);
    });
  });

  return {
    VERSION, ID, STORE, NAME, LANGS, LOCALE, T, t, esc, $, view, store, data, need, mascot, line, say, show, toast, calm,
    routes, acts, tabs, homeCards, go, route, dateFmt, busy: (on, who) => Kit.update.busy(on, who),
    get lang() { return L.lang; },
  };
})();
