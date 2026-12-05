// Bitácora: the core (storage, languages, data, router, mascot lines) and the hub, on the RV Labs kit (kit/, docs/KIT.md in
// rvlabs-skeleton): the kit does the shared parts (languages, footer, install, What's new, updates, backup, costumes, secrets).
// The journals themselves are in trips.js, notes.js, share.js and passport.js; their rules in journal.js.
// No build step. Feature screens live in their own files and register themselves on window.App:
//   App.routes[name] = { render(arg), tab }   a screen at #/name or #/name/arg
//   App.acts[name] = (el, event) => …         a tap on any element with data-act="name"
//   App.tabs.push({ id, hash, icon, label })  a button in the bottom nav (shown from 2 tabs)
//   App.homeCards.push(() => html)            a card on the hub, under the mascot
//   App.need('file', fallback)                a data/file.json to load before the first render
//   Object.assign(App.T, { key: { es, ca, en } })  strings
window.App = (() => {
  const VERSION = '0.2.0'; // keep in sync with CHANGELOG.md and CACHE in sw.js (scripts/validate.mjs checks)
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
  let news = Kit.news.create({ items: [], store }); // What's new: filled once data/news.json is in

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
  L.onChange(() => { footer.render(); renderMute(); route(); });
  window.addEventListener('hashchange', route);

  // ---------- updates: the kit checks on return and reloads once, never while busy ----------
  // Busy: a feature says so (App.busy: saving a photo, a fresh stamp), or a form on screen holds unsaved input.
  let editing = false;
  document.addEventListener('input', (e) => { if (e.target.closest?.('#view form')) editing = true; });
  Kit.update.start({ isBusy: () => editing });

  let loaded = false;
  const get = (name, d) => fetch(`data/${name}.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }).catch(() => d);
  // Runs after every script has registered its routes, tabs and data.
  window.addEventListener('DOMContentLoaded', () => {
    const names = Object.keys(wanted);
    Promise.all(names.map((n) => get(n, wanted[n]))).then((all) => {
      names.forEach((n, i) => { data[n] = all[i]; });
      news = Kit.news.create({ items: data.news, store }); // a first visit counts everything as seen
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
