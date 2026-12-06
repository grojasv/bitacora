// Bitácora: the journals. The shelf and "next up" on the hub, a journal's plan (legs and stays in order),
// one leg or stay with everything you need at a desk, the forms, and stamping.
// The rules are in journal.js (no DOM, tested); this file only shows them and saves.
// Other files add to it: App.sections (a divider inside a journal: notes.js), App.trips (the saved journals).
(() => {
  const { T, t, esc, $, view, store, routes, acts, tabs, homeCards, data, say, go } = App;
  const ico = (name, size) => Stamp.icon(name, size);

  Object.assign(T, {
    tabTrip: { es: 'Viaje', ca: 'Viatge', en: 'Trip' },
    shelf: { es: 'Mis cuadernos', ca: 'Els meus quaderns', en: 'My journals' },
    newTrip: { es: 'Cuaderno nuevo', ca: 'Quadern nou', en: 'New journal' },
    noTrips: { es: 'Aún no hay ningún cuaderno. Empieza uno para tu próximo viaje.', ca: 'Encara no hi ha cap quadern. Comença’n un per al teu proper viatge.', en: 'No journals yet. Start one for your next trip.' },
    tryDemo: { es: 'Ver un viaje de ejemplo', ca: 'Veure un viatge d’exemple', en: 'See an example trip' },
    stSoon: { es: 'Pronto', ca: 'Aviat', en: 'Soon' },
    stActive: { es: 'En curso', ca: 'En curs', en: 'Under way' },
    stPast: { es: 'Terminado', ca: 'Acabat', en: 'Finished' },
    stEmpty: { es: 'En blanco', ca: 'En blanc', en: 'Blank' },
    nowKicker: { es: 'Ahora', ca: 'Ara', en: 'Now' },
    nextKicker: { es: 'Lo siguiente', ca: 'El següent', en: 'Next up' },
    inDH: { es: 'Faltan {d} d y {h} h', ca: 'Falten {d} d i {h} h', en: 'In {d} d and {h} h' },
    inHM: { es: 'Faltan {h} h y {m} min', ca: 'Falten {h} h i {m} min', en: 'In {h} h and {m} min' },
    inM: { es: 'Faltan {m} min', ca: 'Falten {m} min', en: 'In {m} min' },
    inNow: { es: 'Ahora mismo', ca: 'Ara mateix', en: 'Right now' },
    today: { es: 'Hoy', ca: 'Avui', en: 'Today' },
    tomorrow: { es: 'Mañana', ca: 'Demà', en: 'Tomorrow' },
    inDays: { es: 'Faltan {n} días', ca: 'Falten {n} dies', en: 'In {n} days' },
    onWay: { es: 'En camino', ca: 'En camí', en: 'On the way' },
    arrivesAt: { es: 'llega a las {time}', ca: 'arriba a les {time}', en: 'arrives at {time}' },
    tonight: { es: 'Esta noche: {name}', ca: 'Aquesta nit: {name}', en: 'Tonight: {name}' },
    mode_flight: { es: 'Vuelo', ca: 'Vol', en: 'Flight' },
    mode_train: { es: 'Tren', ca: 'Tren', en: 'Train' },
    mode_bus: { es: 'Bus', ca: 'Bus', en: 'Bus' },
    mode_ferry: { es: 'Barco', ca: 'Vaixell', en: 'Boat' },
    mode_car: { es: 'Coche', ca: 'Cotxe', en: 'Car' },
    stay: { es: 'Alojamiento', ca: 'Allotjament', en: 'Stay' },
    checkIn: { es: 'Entrada', ca: 'Entrada', en: 'Check-in' },
    checkOut: { es: 'Salida', ca: 'Sortida', en: 'Check-out' },
    outOf: { es: 'Salida de {name}', ca: 'Sortida de {name}', en: 'Check-out from {name}' },
    plan: { es: 'Plan', ca: 'Pla', en: 'Plan' },
    share: { es: 'Compartir', ca: 'Compartir', en: 'Share' },
    addLeg: { es: 'Trayecto', ca: 'Trajecte', en: 'Leg' },
    addStay: { es: 'Alojamiento', ca: 'Allotjament', en: 'Stay' },
    emptyPlan: { es: 'Este cuaderno está en blanco. Apunta el primer trayecto o dónde vas a dormir.', ca: 'Aquest quadern està en blanc. Apunta el primer trajecte o on dormiràs.', en: 'This journal is blank. Write down the first leg or where you will sleep.' },
    noTripOpen: { es: 'No hay ningún cuaderno abierto.', ca: 'No hi ha cap quadern obert.', en: 'No journal is open.' },
    gone: { es: 'Esta página ya no existe.', ca: 'Aquesta pàgina ja no existeix.', en: 'This page is gone.' },
    departure: { es: 'Salida', ca: 'Sortida', en: 'Departure' },
    arrival: { es: 'Llegada', ca: 'Arribada', en: 'Arrival' },
    fFrom: { es: 'Desde', ca: 'Des de', en: 'From' },
    fTo: { es: 'Hasta', ca: 'Fins a', en: 'To' },
    fDep: { es: 'Sale', ca: 'Surt', en: 'Leaves' },
    fArr: { es: 'Llega', ca: 'Arriba', en: 'Arrives' },
    fCompany: { es: 'Compañía', ca: 'Companyia', en: 'Company' },
    fCode: { es: 'Número', ca: 'Número', en: 'Number' },
    fSeat: { es: 'Asiento', ca: 'Seient', en: 'Seat' },
    fGate: { es: 'Puerta o andén', ca: 'Porta o andana', en: 'Gate or platform' },
    fRef: { es: 'Localizador', ca: 'Localitzador', en: 'Booking reference' },
    fNotes: { es: 'Notas', ca: 'Notes', en: 'Notes' },
    fName: { es: 'Nombre', ca: 'Nom', en: 'Name' },
    fAddress: { es: 'Dirección', ca: 'Adreça', en: 'Address' },
    fPhone: { es: 'Teléfono', ca: 'Telèfon', en: 'Phone' },
    fEmail: { es: 'Correo', ca: 'Correu', en: 'Email' },
    fInDay: { es: 'Día de entrada', ca: 'Dia d’entrada', en: 'Check-in day' },
    fOutDay: { es: 'Día de salida', ca: 'Dia de sortida', en: 'Check-out day' },
    fHour: { es: 'Hora', ca: 'Hora', en: 'Time' },
    fTripName: { es: 'Nombre del viaje', ca: 'Nom del viatge', en: 'Name of the trip' },
    fCover: { es: 'Tapa', ca: 'Tapa', en: 'Cover' },
    coverN: { es: 'Tapa {n}', ca: 'Tapa {n}', en: 'Cover {n}' },
    phTrip: { es: 'Marruecos en tren', ca: 'El Marroc en tren', en: 'Morocco by train' },
    phFrom: { es: 'Palma (PMI)', ca: 'Palma (PMI)', en: 'Palma (PMI)' },
    phTo: { es: 'Marrakech (RAK)', ca: 'Marràqueix (RAK)', en: 'Marrakesh (RAK)' },
    phStayNotes: { es: 'Código de la puerta, horario de recepción…', ca: 'Codi de la porta, horari de recepció…', en: 'Door code, reception hours…' },
    optional: { es: 'opcional', ca: 'opcional', en: 'optional' },
    save: { es: 'Guardar', ca: 'Desa', en: 'Save' },
    edit: { es: 'Editar', ca: 'Edita', en: 'Edit' },
    del: { es: 'Borrar', ca: 'Esborra', en: 'Delete' },
    delTrip: { es: 'Borrar este cuaderno', ca: 'Esborra aquest quadern', en: 'Delete this journal' },
    sure: { es: '¿Seguro? Toca otra vez', ca: 'Segur? Toca un altre cop', en: 'Sure? Tap again' },
    newLeg: { es: 'Trayecto nuevo', ca: 'Trajecte nou', en: 'New leg' },
    newStay: { es: 'Alojamiento nuevo', ca: 'Allotjament nou', en: 'New stay' },
    editTrip: { es: 'Editar el cuaderno', ca: 'Edita el quadern', en: 'Edit the journal' },
    errArr: { es: 'La llegada no puede ser antes de la salida.', ca: 'L’arribada no pot ser abans de la sortida.', en: 'The arrival cannot be before the departure.' },
    errOut: { es: 'La salida no puede ser antes de la entrada.', ca: 'La sortida no pot ser abans de l’entrada.', en: 'The check-out cannot be before the check-in.' },
    errForm: { es: 'Falta algún dato obligatorio.', ca: 'Falta alguna dada obligatòria.', en: 'A required field is missing.' },
    errSave: { es: 'El teléfono no ha podido guardarlo. Puede que no quede espacio.', ca: 'El telèfon no ho ha pogut desar. Potser no queda espai.', en: 'The phone could not save it. It may be out of space.' },
    call: { es: 'Llamar', ca: 'Truca', en: 'Call' },
    write: { es: 'Escribir', ca: 'Escriu', en: 'Write' },
    map: { es: 'Mapa', ca: 'Mapa', en: 'Map' },
    copy: { es: 'Copiar', ca: 'Copia', en: 'Copy' },
    copied: { es: 'Copiado.', ca: 'Copiat.', en: 'Copied.' },
    copyFail: { es: 'No se ha podido copiar.', ca: 'No s’ha pogut copiar.', en: 'Couldn’t copy it.' },
    fZone: { es: 'Zona horaria', ca: 'Zona horària', en: 'Time zone' },
    fDepZone: { es: 'Zona horaria de salida', ca: 'Zona horària de sortida', en: 'Time zone it leaves from' },
    fArrZone: { es: 'Zona horaria de llegada', ca: 'Zona horària d’arribada', en: 'Time zone it arrives in' },
    zoneHint: { es: 'Las horas son las del billete, en la hora local de cada sitio. Escribe la ciudad grande más cercana (Madrid, Casablanca, Tokyo) y elige su zona.', ca: 'Les hores són les del bitllet, en l’hora local de cada lloc. Escriu la ciutat gran més propera (Madrid, Casablanca, Tokyo) i tria’n la zona.', en: 'Times are the ones on the ticket, in the local time of each place. Type the nearest big city (Madrid, Casablanca, Tokyo) and pick its zone.' },
    sameZone: { es: 'La misma que la salida', ca: 'La mateixa que la sortida', en: 'Same as the departure' },
    errZone: { es: 'No conozco esa zona horaria. Elige una de la lista.', ca: 'No conec aquesta zona horària. Tria’n una de la llista.', en: 'I do not know that time zone. Pick one from the list.' },
    timeOf: { es: 'Hora de {city} ({utc})', ca: 'Hora de {city} ({utc})', en: '{city} time ({utc})' },
    phoneTime: { es: 'En tu teléfono: {time}', ca: 'Al teu telèfon: {time}', en: 'On your phone: {time}' },
    phoneClock: { es: 'Sin zona horaria: se lee con el reloj del teléfono.', ca: 'Sense zona horària: es llegeix amb el rellotge del telèfon.', en: 'No time zone: read on the phone’s clock.' },
    duration: { es: 'Duración', ca: 'Durada', en: 'Duration' },
    durH: { es: '{h} h', ca: '{h} h', en: '{h} h' },
    durHM: { es: '{h} h {m} min', ca: '{h} h {m} min', en: '{h} h {m} min' },
    stampIt: { es: 'Sellar', ca: 'Segella', en: 'Stamp it' },
    stampLater: { es: 'Podrás sellarlo cuando empiece.', ca: 'El podràs segellar quan comenci.', en: 'You can stamp it once it starts.' },
    stArrive: { es: 'Llegada', ca: 'Arribada', en: 'Arrival' },
    stStay: { es: 'Estancia', ca: 'Estada', en: 'Stay' },
    stamped: { es: 'Sellado', ca: 'Segellat', en: 'Stamped' },
  });

  App.need('demo', null);
  tabs.push({ id: 'trip', hash: '#/trip', icon: ico('book'), label: 'tabTrip' });

  // ---------- the saved journals ----------
  const trips = {
    list: () => store.get('trips', []).map(Journal.clean).filter(Boolean),
    get: (id) => trips.list().find((x) => x.id === id) || null,
    // Adds a journal or replaces the one with the same id. false (and a word from Sello) when the phone refused.
    put(trip) {
      const all = trips.list(), i = all.findIndex((x) => x.id === trip.id);
      if (i >= 0) all[i] = trip; else all.unshift(trip);
      if (store.set('trips', all)) { store.set('last', trip.id); return true; }
      App.toast(t('errSave'), { pose: 'oops', ms: 6000 });
      return false;
    },
    del(id) {
      const gone = trips.get(id);
      store.set('trips', trips.list().filter((x) => x.id !== id));
      if (gone) App.photos?.del(gone.notes.map((n) => n.photo).filter(Boolean));
    },
  };
  App.trips = trips;
  App.sections = {}; // the dividers inside a journal, beside the plan: { id: { label(trip), html(trip), after(trip) } }

  // ---------- dates and words ----------
  // A ticket time is shown as it is written, whatever its zone: it is formatted as the phone's own time and never shifted.
  const fmt = (dt, o) => new Intl.DateTimeFormat(App.LOCALE[App.lang], o).format(new Date(Journal.at(dt)));
  // ---------- time zones ----------
  const PHONE = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const city = (zone) => zone.split('/').pop().replace(/_/g, ' ');
  const utc = (ms, zone) => { const m = Journal.offset(ms, zone), a = Math.abs(m); return `UTC${m < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`; };
  // Under a time: whose clock it is, and what the phone's clock shows at that moment when it is a different one.
  function zoneLine(ms, zone) {
    if (!zone) return `<em class="zone">${esc(t('phoneClock'))}</em>`;
    const differs = Journal.offset(ms, zone) !== Journal.offset(ms);
    const phone = new Intl.DateTimeFormat(App.LOCALE[App.lang], { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
    return `<em class="zone">${esc(t('timeOf', { city: city(zone), utc: utc(ms, zone) }))}</em>${differs ? `<em class="zone phone">${esc(t('phoneTime', { time: phone }))}</em>` : ''}`;
  }
  // The zone a new leg or stay most likely needs: where the trip was last, else where the phone is.
  function lastZone(trip) {
    const e = Journal.timeline(trip).filter((x) => x.type !== 'out').pop();
    return (e && (e.type === 'leg' ? e.item.arrZone || e.item.depZone : e.item.zone)) || PHONE;
  }
  const zoneList = () => { let all = []; try { all = Intl.supportedValuesOf('timeZone'); } catch { /* an older browser: the field still takes a typed zone */ }
    const now = Date.now(); return `<datalist id="zones">${all.map((z) => `<option value="${z}">${utc(now, z)}</option>`).join('')}</datalist>`; };
  const zoneInput = (name, label, value, ph = '') => input(name, label, value, `type="text" list="zones" maxlength="50" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(ph)}"`);
  const dayLong = (dt) => fmt(dt, { weekday: 'long', day: 'numeric', month: 'long' });
  const dayShort = (dt) => fmt(dt, { weekday: 'short', day: 'numeric', month: 'short' });
  const dayYear = (dt) => fmt(dt, { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
  const time = (dt) => dt.slice(11);
  function range(trip) {
    const s = Journal.span(trip);
    if (!s) return '';
    // Both ends written the same way (Catalan abbreviates with a dot: "5 de des. – 10 de des. del 2026").
    const short = (d) => fmt(d, { day: 'numeric', month: 'short' }), long = (d) => fmt(d, { day: 'numeric', month: 'short', year: 'numeric' });
    return s.from === s.to ? long(s.from) : `${short(s.from)} – ${long(s.to)}`;
  }
  const dayGap = (day, now, zone) => Math.round((Journal.at(day.slice(0, 10)) - Journal.at(Journal.dayOf(now, zone))) / 864e5); // days, counted where the item is
  const relDay = (day, now, zone) => { const n = dayGap(day, now, zone); return n <= 0 ? t('today') : n === 1 ? t('tomorrow') : t('inDays', { n }); };
  function countdown(ms) {
    const { d, h, m } = Journal.until(ms);
    return d ? t('inDH', { d, h }) : h ? t('inHM', { h, m }) : m ? t('inM', { m }) : t('inNow');
  }
  const entryTitle = (e) => (e.type === 'leg' ? `${e.item.from} → ${e.item.to}` : e.type === 'out' ? t('outOf', { name: e.item.name }) : e.item.name);
  const entryKind = (e) => (e.type === 'leg' ? [t(`mode_${e.item.mode}`), e.item.code].filter(Boolean).join(' ') : e.type === 'in' ? t('checkIn') : t('checkOut'));
  const entryIcon = (e) => (e.type === 'leg' ? e.item.mode : e.type === 'in' ? 'stay' : 'clock');
  const itemHref = (trip, item) => `#/item/${trip.id}/${item.id}`;
  // The stamp an item earned. Its look comes from the item's id, so it is the same on every page.
  const stampOf = (item) => Stamp.svg({ id: item.id, place: Journal.place(item), date: dayYear(item.stamped), label: t(item.kind === 'leg' ? 'stArrive' : 'stStay'), icon: item.kind === 'leg' ? item.mode : 'stay' });
  App.stampOf = stampOf;

  // ---------- the hub: next up, and the shelf ----------
  function countText(n, now) {
    if (n.state === 'now') return `${t('onWay')} · ${t('arrivesAt', { time: time(n.entry.item.arr) })}`;
    return n.entry.exact ? countdown(n.entry.at - now) : relDay(n.entry.day, now, n.entry.zone);
  }
  homeCards.push(() => {
    const now = Date.now(), cur = Journal.current(trips.list(), now);
    if (!cur) return '';
    const { trip, next: n } = cur, e = n.entry, night = Journal.tonight(trip, now);
    return `<section class="next card">
      <a class="next-link" href="${itemHref(trip, e.item)}">
        <span class="kicker">${esc(t(n.state === 'now' ? 'nowKicker' : 'nextKicker'))} · ${esc(trip.name)}</span>
        <b class="next-title">${ico(entryIcon(e), 26)}<span>${esc(entryTitle(e))}</span></b>
        <span class="next-sub">${esc(entryKind(e))} · ${esc(dayShort(e.day))}${e.exact ? ` · ${time(e.item[{ leg: 'dep', in: 'in', out: 'out' }[e.type]])}` : ''}</span>
        <span class="count" id="count" data-entry="${e.item.id}.${e.type}.${n.state}">${esc(countText(n, now))}</span>
      </a>
      ${night && night.id !== e.item.id ? `<a class="next-night" href="${itemHref(trip, night)}">${ico('stay', 20)}<span>${esc(t('tonight', { name: night.name }))}</span></a>` : ''}
    </section>`;
  });
  // The countdown moves by itself while the hub is on screen. When the next moment changes, the hub is drawn again.
  setInterval(() => {
    const el = $('count');
    if (!el || document.hidden) return;
    const now = Date.now(), cur = Journal.current(trips.list(), now);
    if (!cur || `${cur.next.entry.item.id}.${cur.next.entry.type}.${cur.next.state}` !== el.dataset.entry) { App.route(); return; }
    el.textContent = countText(cur.next, now);
  }, 20000);

  function book(trip, now) {
    const st = Journal.status(trip, now), n = trip.items.length;
    return `<a class="book cover-${trip.cover}" href="#/trip/${trip.id}">
      <span class="book-label"><b>${esc(trip.name)}</b><small>${esc(range(trip) || t('stEmpty'))}</small></span>
      ${n ? `<span class="pill st-${st}">${esc(t({ soon: 'stSoon', active: 'stActive', past: 'stPast' }[st]))}</span>` : ''}</a>`;
  }
  homeCards.push(() => {
    const all = trips.list(), now = Date.now();
    return `<h2 class="sec">${esc(t('shelf'))}</h2>
      ${all.length ? `<div class="shelf">${all.map((x) => book(x, now)).join('')}</div>` : `<p class="blank card">${esc(t('noTrips'))}</p>`}
      <div class="row"><a class="btn" id="newTrip" href="#/edit/new">${ico('plus', 20)}${esc(t('newTrip'))}</a></div>
      ${all.length || !data.demo ? '' : `<p class="center"><button type="button" class="link" data-act="demo">${esc(t('tryDemo'))}</button></p>`}`;
  });
  acts.demo = () => {
    const trip = Journal.demo(data.demo, Date.now(), (o) => (typeof o === 'string' ? o : t(o)));
    if (!trip || !trips.put(trip)) return;
    go(`#/trip/${trip.id}`);
    say('demo', null, { pose: 'cheer' });
  };

  // ---------- one journal ----------
  const missing = (back = '#/') => { view.innerHTML = `<a class="back" href="${back}">${esc(t('back'))}</a><p class="blank card">${esc(t('gone'))}</p>`; };
  function cover(trip, on) {
    const tab = (id, href, label) => `<a href="${href}"${id === on ? ' class="on" aria-current="page"' : ''}>${esc(label)}</a>`;
    return `<a class="back" href="#/">${esc(t('back'))}</a>
      <header class="cover cover-${trip.cover}">
        <div class="cover-label"><h1>${esc(trip.name)}</h1><p>${esc(range(trip) || t('stEmpty'))}</p></div>
        <a class="cover-edit" href="#/edit/${trip.id}" aria-label="${esc(t('editTrip'))}">${ico('note', 22)}</a>
      </header>
      <nav class="dividers">${tab('plan', `#/trip/${trip.id}`, t('plan'))}
        ${Object.entries(App.sections).map(([id, s]) => tab(id, `#/trip/${trip.id}/${id}`, s.label(trip))).join('')}
        ${tab('share', `#/share/${trip.id}`, t('share'))}</nav>`;
  }
  App.cover = cover;
  App.range = range;
  const done = (item) => (item.stamped ? `<span class="done" title="${esc(t('stamped'))}">${ico('stamp', 18)}</span>` : '');
  function entryRow(trip, e) {
    const { item } = e, href = itemHref(trip, item);
    if (e.type === 'leg') {
      const sub = [entryKind(e), item.arr && t('arrivesAt', { time: time(item.arr) })].filter(Boolean).join(' · ');
      return `<a class="ticket" href="${href}"><span class="stub">${ico(item.mode, 24)}<b>${time(item.dep)}</b></span>
        <span class="tk-main"><b>${esc(item.from)} <i aria-hidden="true">→</i> ${esc(item.to)}</b><small>${esc(sub)}</small></span>${done(item)}</a>`;
    }
    if (e.type === 'in') {
      const sub = [e.exact ? `${t('checkIn')} ${time(item.in)}` : t('checkIn'), item.address].filter(Boolean).join(' · ');
      return `<a class="tag" href="${href}"><span class="tag-ico">${ico('stay', 24)}</span>
        <span class="tk-main"><b>${esc(item.name)}</b><small>${esc(sub)}</small></span>${done(item)}</a>`;
    }
    return `<a class="outrow" href="${href}">${ico('clock', 18)}<span>${esc(t('outOf', { name: item.name }))}${e.exact ? ` · ${time(item.out)}` : ''}</span></a>`;
  }
  function plan(trip) {
    const tl = Journal.timeline(trip), today = Journal.dayOf(Date.now());
    let html = '', day = '';
    for (const e of tl) {
      if (e.day !== day) { day = e.day; html += `<h2 class="day${day === today ? ' is-today' : ''}"><span>${esc(dayLong(day))}</span>${day === today ? `<em>${esc(t('today'))}</em>` : ''}</h2>`; }
      html += entryRow(trip, e);
    }
    return `${tl.length ? `<div class="plan">${html}</div>` : `<div class="blank card with-head"><span class="blank-head">${Mascot.head('think')}</span><p>${esc(t('emptyPlan'))}</p></div>`}
      <div class="row two"><a class="btn" id="addLeg" href="#/edit/${trip.id}/leg">${ico('plus', 20)}${esc(t('addLeg'))}</a>
        <a class="btn" id="addStay" href="#/edit/${trip.id}/stay">${ico('plus', 20)}${esc(t('addStay'))}</a></div>`;
  }
  routes.trip = {
    tab: 'trip',
    render(arg) {
      const [id, sec] = (arg || '').split('/');
      const all = trips.list(), now = Date.now();
      const trip = id ? trips.get(id) : all.find((x) => x.id === store.get('last')) || Journal.current(all, now)?.trip || all[0];
      if (!trip) {
        view.innerHTML = `<div class="blank card with-head"><span class="blank-head">${Mascot.head('think')}</span><p>${esc(t(id ? 'gone' : 'noTripOpen'))}</p></div>
          <div class="row"><a class="btn" href="#/edit/new">${ico('plus', 20)}${esc(t('newTrip'))}</a></div>`;
        return;
      }
      store.set('last', trip.id);
      const section = App.sections[sec];
      view.innerHTML = cover(trip, section ? sec : 'plan') + (section ? section.html(trip) : plan(trip));
      section?.after?.(trip);
    },
  };

  // ---------- one leg or one stay: everything you are asked for at a desk ----------
  const field = (label, value, copy) => (value ? `<div class="field"><dt>${esc(label)}</dt><dd>${esc(value)}${copy ? ` <button type="button" class="chip" data-act="copy" data-text="${esc(value)}">${ico('copy', 16)}${esc(t('copy'))}</button>` : ''}</dd></div>` : '');
  const when = (label, dt, ms, zone) => `<div><small>${esc(label)}</small><b>${dt.length > 10 ? time(dt) : esc(fmt(dt, { day: 'numeric', month: 'short' }))}</b><span>${esc(dt.length > 10 ? dayShort(dt) : fmt(dt, { weekday: 'long' }))}</span>${dt.length > 10 ? zoneLine(ms, zone) : ''}</div>`;
  const durText = (item) => { const m = Journal.duration(item); return m == null ? '' : m % 60 ? t('durHM', { h: Math.floor(m / 60), m: m % 60 }) : t('durH', { h: m / 60 }); };
  const notes = (item) => (item.notes ? `<p class="item-notes">${esc(item.notes)}</p>` : '');
  function stampArea(item, fresh) {
    if (item.stamped) return `<div class="stamp-area"><span class="stamp big${fresh ? ' fresh' : ''}" id="stamp">${stampOf(item)}</span></div>`;
    if (Journal.started(item, Date.now())) return `<div class="stamp-area"><button type="button" class="btn big block" id="stampBtn" data-act="stamp">${ico('stamp', 24)}${esc(t('stampIt'))}</button></div>`;
    return `<p class="stamp-area muted center">${esc(t('stampLater'))}</p>`;
  }
  let open = null; // { trip, item }: what the item page shows, for its buttons
  function renderItem(arg, fresh) {
    const [tripId, itemId] = (arg || '').split('/');
    const trip = trips.get(tripId), item = trip?.items.find((i) => i.id === itemId);
    if (!item) { missing(trip ? `#/trip/${trip.id}` : '#/'); return; }
    open = { trip, item };
    const leg = item.kind === 'leg';
    const body = leg ? `
      <p class="kicker">${ico(item.mode, 20)}${esc([t(`mode_${item.mode}`), item.company].filter(Boolean).join(' · '))}</p>
      <h1 class="route"><span>${esc(item.from)}</span><i aria-hidden="true">→</i><span>${esc(item.to)}</span></h1>
      <div class="times">${when(t('departure'), item.dep, Journal.depAt(item), item.depZone)}${item.arr ? when(t('arrival'), item.arr, Journal.arrAt(item), item.arrZone || item.depZone) : ''}</div>
      <dl class="fields">${field(t('duration'), durText(item))}${field(t('fCode'), item.code)}${field(t('fSeat'), item.seat)}${field(t('fGate'), item.gate)}${field(t('fRef'), item.ref, true)}</dl>` : `
      <p class="kicker">${ico('stay', 20)}${esc(t('stay'))}</p>
      <h1 class="route"><span>${esc(item.name)}</span></h1>
      <div class="times">${when(t('checkIn'), item.in, Journal.inAt(item), item.zone)}${item.out ? when(t('checkOut'), item.out, Journal.outAt(item), item.zone) : ''}</div>
      <div class="contacts">
        ${item.phone ? `<a class="contact" href="tel:${esc(item.phone.replace(/[^\d+]/g, ''))}">${ico('phone')}<span><small>${esc(t('fPhone'))}</small>${esc(item.phone)}</span><b>${esc(t('call'))}</b></a>` : ''}
        ${item.email ? `<a class="contact" href="mailto:${esc(item.email)}">${ico('mail')}<span><small>${esc(t('fEmail'))}</small>${esc(item.email)}</span><b>${esc(t('write'))}</b></a>` : ''}
        ${item.address ? `<div class="contact">${ico('pin')}<span><small>${esc(t('fAddress'))}</small>${esc(item.address)}</span>
          <span class="contact-acts"><button type="button" class="chip" data-act="copy" data-text="${esc(item.address)}">${ico('copy', 16)}${esc(t('copy'))}</button>
          <a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${item.name}, ${item.address}`)}">${ico('pin', 16)}${esc(t('map'))}</a></span></div>` : ''}
      </div>
      <dl class="fields">${field(t('fRef'), item.ref, true)}</dl>`;
    view.innerHTML = `<a class="back" href="#/trip/${trip.id}">‹ ${esc(trip.name)}</a>
      <article class="sheet ${leg ? 'is-leg' : 'is-stay'}">${body}${notes(item)}${stampArea(item, fresh)}</article>
      <div class="row two"><a class="btn ghost small" id="editItem" href="#/edit/${trip.id}/${item.id}">${ico('note', 18)}${esc(t('edit'))}</a>
        <button type="button" class="btn ghost small" id="delItem" data-act="delItem">${ico('trash', 18)}${esc(t('del'))}</button></div>`;
  }
  routes.item = { tab: 'trip', render: (arg) => renderItem(arg, false) };

  acts.stamp = () => {
    if (!open) return;
    const { trip, fresh } = Journal.stamp(trips.get(open.trip.id) || open.trip, open.item.id, Date.now());
    if (!fresh || !trips.put(trip)) return;
    App.busy(true); // an update waits until the ink is dry
    renderItem(`${trip.id}/${open.item.id}`, true);
    window.Sound?.play('stamp'); // the app's own thump
    const line = () => say('stamp', { place: Journal.place(open.item) }, { pose: 'cheer' });
    // The last stamp completes the trip: after the thump, success, and then Sello's line (it waits for the sound).
    if (Journal.complete(trip)) setTimeout(() => { window.Sound?.play('success'); line(); }, 220);
    else line();
    setTimeout(() => App.fx?.burst($('stamp')), 260); // when the stamp lands
    setTimeout(() => App.busy(false), 1200);
  };
  acts.copy = (el) => {
    (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.text) : Promise.reject())
      .then(() => App.toast(t('copied'), { pose: 'idle', ms: 1800 }), () => App.toast(t('copyFail'), { pose: 'oops', ms: 2600 }));
  };
  // Deleting takes two taps: the first one asks, and forgets after a moment.
  function sure(el) {
    if (el.dataset.sure) return true;
    el.dataset.sure = '1'; el.dataset.label = el.innerHTML; el.textContent = t('sure'); el.classList.add('danger');
    setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.innerHTML = el.dataset.label; el.classList.remove('danger'); } }, 3500);
    return false;
  }
  App.sure = sure;
  acts.delItem = (el) => {
    if (!open || !sure(el)) return;
    const trip = trips.get(open.trip.id);
    if (trip && trips.put({ ...trip, items: trip.items.filter((i) => i.id !== open.item.id) })) { go(`#/trip/${trip.id}`); }
  };
  acts.delTrip = (el) => {
    if (!sure(el)) return;
    trips.del(el.dataset.id);
    go('#/');
  };

  // ---------- the forms ----------
  const input = (name, label, value, attrs = '') => `<label class="f"><span>${esc(label)}${/\brequired\b/.test(attrs) ? '' : ` <i>${esc(t('optional'))}</i>`}</span><input name="${name}" value="${esc(value || '')}" ${attrs}></label>`;
  const area = (name, label, value, ph = '') => `<label class="f"><span>${esc(label)} <i>${esc(t('optional'))}</i></span><textarea name="${name}" rows="3" maxlength="600" placeholder="${esc(ph)}">${esc(value || '')}</textarea></label>`;
  const text = 'type="text" maxlength="80" autocomplete="off"';
  function tripForm(trip) {
    return `<h1 class="title">${esc(t(trip ? 'editTrip' : 'newTrip'))}</h1>
      <form class="form card" data-form="trip" data-id="${trip?.id || ''}">
        ${input('name', t('fTripName'), trip?.name, `type="text" maxlength="60" required autocomplete="off" placeholder="${esc(t('phTrip'))}"`)}
        <fieldset class="f"><legend>${esc(t('fCover'))}</legend><div class="covers">${Array.from({ length: Journal.COVERS }, (_, i) => `<label><input type="radio" name="cover" value="${i}" aria-label="${esc(t('coverN', { n: i + 1 }))}"${(trip?.cover || 0) === i ? ' checked' : ''}><span class="cover-${i}"></span></label>`).join('')}</div></fieldset>
        <button class="btn block big" type="submit">${esc(t('save'))}</button>
      </form>
      ${trip ? `<p class="center"><button type="button" class="link" id="delTrip" data-act="delTrip" data-id="${trip.id}">${esc(t('delTrip'))}</button></p>` : ''}`;
  }
  function legForm(trip, item) {
    return `<h1 class="title">${esc(item ? t('edit') : t('newLeg'))}</h1>
      <form class="form card" data-form="leg" data-trip="${trip.id}" data-id="${item?.id || ''}">
        <div class="modes" role="radiogroup">${Journal.MODES.map((m) => `<label><input type="radio" name="mode" value="${m}"${(item?.mode || 'flight') === m ? ' checked' : ''}><span>${ico(m, 24)}${esc(t(`mode_${m}`))}</span></label>`).join('')}</div>
        ${input('from', t('fFrom'), item?.from, `${text} required placeholder="${esc(t('phFrom'))}"`)}
        ${input('to', t('fTo'), item?.to, `${text} required placeholder="${esc(t('phTo'))}"`)}
        <p class="hint">${esc(t('zoneHint'))}</p>
        ${input('dep', t('fDep'), item?.dep, 'type="datetime-local" required')}
        ${zoneInput('depZone', t('fDepZone'), item ? item.depZone : lastZone(trip))}
        ${input('arr', t('fArr'), item?.arr, 'type="datetime-local"')}
        ${zoneInput('arrZone', t('fArrZone'), item?.arrZone, t('sameZone'))}
        <div class="pair">${input('company', t('fCompany'), item?.company, text)}${input('code', t('fCode'), item?.code, `${text} autocapitalize="characters"`)}</div>
        <div class="pair">${input('seat', t('fSeat'), item?.seat, text)}${input('gate', t('fGate'), item?.gate, text)}</div>
        ${input('ref', t('fRef'), item?.ref, `${text} autocapitalize="characters"`)}
        ${area('notes', t('fNotes'), item?.notes)}
        <button class="btn block big" type="submit">${esc(t('save'))}</button>
      </form>${zoneList()}`;
  }
  function stayForm(trip, item) {
    const [inDay, inTime] = (item?.in || '').split('T'), [outDay, outTime] = (item?.out || '').split('T');
    return `<h1 class="title">${esc(item ? t('edit') : t('newStay'))}</h1>
      <form class="form card" data-form="stay" data-trip="${trip.id}" data-id="${item?.id || ''}">
        ${input('name', t('fName'), item?.name, `${text} required`)}
        ${input('address', t('fAddress'), item?.address, 'type="text" maxlength="200" autocomplete="off"')}
        <div class="pair wide">${input('inDay', t('fInDay'), inDay, 'type="date" required')}${input('inTime', t('fHour'), inTime, 'type="time"')}</div>
        <div class="pair wide">${input('outDay', t('fOutDay'), outDay, 'type="date"')}${input('outTime', t('fHour'), outTime, 'type="time"')}</div>
        ${zoneInput('zone', t('fZone'), item ? item.zone : lastZone(trip))}
        ${input('phone', t('fPhone'), item?.phone, 'type="tel" maxlength="80" autocomplete="off"')}
        ${input('email', t('fEmail'), item?.email, 'type="email" maxlength="80" autocomplete="off"')}
        ${input('ref', t('fRef'), item?.ref, `${text} autocapitalize="characters"`)}
        ${area('notes', t('fNotes'), item?.notes, t('phStayNotes'))}
        <button class="btn block big" type="submit">${esc(t('save'))}</button>
      </form>${zoneList()}`;
  }
  routes.edit = {
    tab: 'trip',
    render(arg) {
      const [tripId, what] = (arg || 'new').split('/');
      if (tripId === 'new') { view.innerHTML = `<a class="back" href="#/">${esc(t('back'))}</a>${tripForm(null)}`; return; }
      const trip = trips.get(tripId);
      if (!trip) { missing(); return; }
      const item = trip.items.find((i) => i.id === what);
      if (what && !item && what !== 'leg' && what !== 'stay') { missing(`#/trip/${trip.id}`); return; }
      const back = item ? itemHref(trip, item) : `#/trip/${trip.id}`;
      view.innerHTML = `<a class="back" href="${back}">${esc(t('back'))}</a>${!what ? tripForm(trip) : (item ? item.kind : what) === 'leg' ? legForm(trip, item) : stayForm(trip, item)}`;
    },
  };
  const badZone = (z) => !!z && !Journal.validZone(z);
  const FORMS = {
    trip(f, form) {
      const old = trips.get(form.dataset.id);
      const trip = Journal.clean({ ...(old || { id: Journal.id(), items: [], notes: [] }), name: f.name, cover: +f.cover });
      if (!trip) return 'errForm';
      if (!trips.put(trip)) return '';
      window.Sound?.play('success'); // a journal saved; Sello's line waits for it
      go(`#/trip/${trip.id}`);
      if (!old) say('tripNew', null, { pose: 'cheer' });
      return '';
    },
    leg(f, form) {
      if ([f.depZone, f.arrZone].some(badZone)) return 'errZone';
      if (f.arr && f.dep && Journal.at(f.arr, '12:00', f.arrZone || f.depZone) < Journal.at(f.dep, '12:00', f.depZone)) return 'errArr';
      return saveItem(form, { ...f, kind: 'leg' });
    },
    stay(f, form) {
      if (badZone(f.zone)) return 'errZone';
      const join = (day, hour) => (day ? (hour ? `${day}T${hour}` : day) : '');
      const inn = join(f.inDay, f.inTime), out = join(f.outDay, f.outTime);
      if (out && Journal.at(out, '23:59') < Journal.at(inn, '00:00')) return 'errOut';
      return saveItem(form, { ...f, kind: 'stay', in: inn, out });
    },
  };
  function saveItem(form, raw) {
    const trip = trips.get(form.dataset.trip), old = trip?.items.find((i) => i.id === form.dataset.id);
    const item = Journal.cleanItem({ ...raw, id: old?.id || Journal.id(), stamped: old?.stamped });
    if (!trip || !item) return 'errForm';
    if (!trips.put({ ...trip, items: old ? trip.items.map((i) => (i.id === old.id ? item : i)) : [...trip.items, item] })) return '';
    window.Sound?.play('success'); // a leg or a stay saved
    go(old ? itemHref(trip, item) : `#/trip/${trip.id}`);
    say('saved', null, { quiet: true, pose: 'idle' });
    return '';
  }
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-form]'), save = form && FORMS[form.dataset.form];
    if (!save) return;
    e.preventDefault();
    const error = save(Object.fromEntries(new FormData(form)), form);
    if (error) App.toast(t(error), { pose: 'oops' }); // said in words, without a sound: a calm journal
  });
})();
