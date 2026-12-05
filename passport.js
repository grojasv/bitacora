// Bitácora: the passport. Every stamp you have earned, journal by journal. A tap on a stamp opens what it was for.
(() => {
  const { T, t, esc, view, routes, tabs } = App;

  Object.assign(T, {
    tabPassport: { es: 'Pasaporte', ca: 'Passaport', en: 'Passport' },
    passport: { es: 'Pasaporte', ca: 'Passaport', en: 'Passport' },
    stampsOne: { es: 'Un sello', ca: 'Un segell', en: 'One stamp' },
    stampsN: { es: '{n} sellos', ca: '{n} segells', en: '{n} stamps' },
    noStamps: { es: 'Aún no hay sellos. Cuando empiece un trayecto o una estancia, ábrelo y séllalo.', ca: 'Encara no hi ha segells. Quan comenci un trajecte o una estada, obre’l i segella’l.', en: 'No stamps yet. When a leg or a stay starts, open it and stamp it.' },
  });

  tabs.push({ id: 'passport', hash: '#/passport', icon: Stamp.icon('stamp'), label: 'tabPassport' });

  routes.passport = {
    tab: 'passport',
    render() {
      const all = Journal.stamps(App.trips.list());
      const groups = new Map(); // journal id → its stamps, in the order the journals were first stamped
      for (const s of all) groups.set(s.trip.id, [...(groups.get(s.trip.id) || []), s]);
      view.innerHTML = `<h1 class="title">${esc(t('passport'))}</h1>
        ${all.length ? `<p class="muted" id="stampCount">${esc(all.length === 1 ? t('stampsOne') : t('stampsN', { n: all.length }))}</p>` : ''}
        ${all.length ? [...groups.values()].map((list) => `<section class="page">
          <h2 class="day"><span>${esc(list[0].trip.name)}</span></h2>
          <div class="stamps">${list.map(({ trip, item }) => `<a class="stamp" href="#/item/${trip.id}/${item.id}">${App.stampOf(item)}</a>`).join('')}</div>
        </section>`).join('') : `<div class="blank card with-head"><span class="blank-head">${Mascot.head('think')}</span><p>${esc(t('noStamps'))}</p></div>`}`;
    },
  };
})();
