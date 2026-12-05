// Bitácora: sharing a journal with someone else, with no server.
// - A link: the plan and the text notes travel inside the link itself, after the # (so they are never sent to a
//   web server). Opening it shows the journal and offers to keep it.
// - A file (`name.bitacora.json`): everything, the photos too. It is opened from the hub.
// - An image (kit/share.js): a card to show the trip, not to copy it: its name, dates, route and counts, with Sello.
//   Never a note or a photo.
// Someone who already has the journal gets it updated: their stamps and their own notes stay (Journal.merge).
(() => {
  const { T, t, esc, $, view, routes, acts, homeCards, say, go } = App;
  const ico = (name, size) => Stamp.icon(name, size);
  const FILE = 'bitacora', LONG = 6000; // the file's mark; a link longer than this is awkward to send

  Object.assign(T, {
    shareTitle: { es: 'Compartir el cuaderno', ca: 'Compartir el quadern', en: 'Share the journal' },
    shareIntro: { es: 'Quien lo reciba tendrá su propia copia en su teléfono, también sin conexión. No pasa por ningún servidor.', ca: 'Qui el rebi en tindrà una còpia al seu telèfon, també sense connexió. No passa per cap servidor.', en: 'Whoever gets it keeps their own copy on their phone, offline too. It goes through no server.' },
    byLink: { es: 'Con un enlace', ca: 'Amb un enllaç', en: 'With a link' },
    byLinkHint: { es: 'El plan y las notas de texto, sin fotos. Los datos van dentro del enlace: quien lo tenga, puede leerlos.', ca: 'El pla i les notes de text, sense fotos. Les dades van dins de l’enllaç: qui el tingui, les pot llegir.', en: 'The plan and the text notes, no photos. The data is inside the link: whoever has it can read it.' },
    sendLink: { es: 'Enviar el enlace', ca: 'Envia l’enllaç', en: 'Send the link' },
    linkLabel: { es: 'Enlace del cuaderno', ca: 'Enllaç del quadern', en: 'Link to the journal' },
    linkLong: { es: 'Es un enlace largo. Si no llega bien, envía el archivo.', ca: 'És un enllaç llarg. Si no arriba bé, envia el fitxer.', en: 'It is a long link. If it does not arrive well, send the file.' },
    byFile: { es: 'Con un archivo', ca: 'Amb un fitxer', en: 'With a file' },
    byFileHint: { es: 'Todo el cuaderno, también las fotos. Se abre desde la portada de Bitácora.', ca: 'Tot el quadern, també les fotos. S’obre des de la portada de Bitácora.', en: 'The whole journal, photos too. It is opened from the first page of Bitácora.' },
    sendFile: { es: 'Enviar el archivo', ca: 'Envia el fitxer', en: 'Send the file' },
    shareAgain: { es: 'Si cambias el plan, compártelo otra vez: su copia se actualiza y conserva sus sellos.', ca: 'Si canvies el pla, comparteix-lo un altre cop: la seva còpia s’actualitza i conserva els segells.', en: 'If you change the plan, share it again: their copy is updated and keeps its stamps.' },
    fileSaved: { es: 'Archivo guardado en las descargas.', ca: 'Fitxer desat a les baixades.', en: 'File saved to your downloads.' },
    openFile: { es: 'Abrir un archivo de cuaderno', ca: 'Obre un fitxer de quadern', en: 'Open a journal file' },
    importTitle: { es: 'Te han enviado un cuaderno', ca: 'T’han enviat un quadern', en: 'Someone sent you a journal' },
    importCount: { es: '{legs} trayectos · {stays} alojamientos · {notes} notas', ca: '{legs} trajectes · {stays} allotjaments · {notes} notes', en: '{legs} legs · {stays} stays · {notes} notes' },
    importKeep: { es: 'Guardar en mis cuadernos', ca: 'Desa als meus quaderns', en: 'Keep it in my journals' },
    importUpdate: { es: 'Actualizar mi copia', ca: 'Actualitza la meva còpia', en: 'Update my copy' },
    importHave: { es: 'Ya tienes este cuaderno. Al actualizarlo conservas tus sellos y tus notas.', ca: 'Ja tens aquest quadern. En actualitzar-lo conserves els segells i les notes.', en: 'You already have this journal. Updating it keeps your stamps and your notes.' },
    importBad: { es: 'Este enlace no contiene un cuaderno, o ha llegado cortado.', ca: 'Aquest enllaç no conté cap quadern, o ha arribat tallat.', en: 'This link holds no journal, or it arrived cut short.' },
    fileBad: { es: 'Ese archivo no es un cuaderno de Bitácora.', ca: 'Aquest fitxer no és un quadern de Bitácora.', en: 'That file is not a Bitácora journal.' },
    noThanks: { es: 'No, gracias', ca: 'No, gràcies', en: 'No, thanks' },
    byImage: { es: 'Como imagen', ca: 'Com a imatge', en: 'As an image' },
    byImageHint: { es: 'Un resumen para enseñar el viaje: el nombre, las fechas y los lugares, con Sello. Sin notas ni fotos, y no se puede abrir como cuaderno.', ca: 'Un resum per ensenyar el viatge: el nom, les dates i els llocs, amb en Sello. Sense notes ni fotos, i no es pot obrir com a quadern.', en: 'A summary to show the trip: its name, dates and places, with Sello. No notes or photos, and it cannot be opened as a journal.' },
    sendImage: { es: 'Compartir como imagen', ca: 'Comparteix com a imatge', en: 'Share as an image' },
    cardDay: { es: 'día', ca: 'dia', en: 'day' },
    cardDays: { es: 'días', ca: 'dies', en: 'days' },
    cardLeg: { es: '1 trayecto', ca: '1 trajecte', en: '1 leg' },
    cardLegs: { es: '{n} trayectos', ca: '{n} trajectes', en: '{n} legs' },
    cardStay: { es: '1 alojamiento', ca: '1 allotjament', en: '1 stay' },
    cardStays: { es: '{n} alojamientos', ca: '{n} allotjaments', en: '{n} stays' },
    cardStamp: { es: '1 sello', ca: '1 segell', en: '1 stamp' },
    cardStamps: { es: '{n} sellos', ca: '{n} segells', en: '{n} stamps' },
    cardDone: { es: 'Viaje completo: todo sellado', ca: 'Viatge complet: tot segellat', en: 'Trip complete: every stop stamped' },
  });
  // The text that goes with the card: Bitácora is not a game.
  Kit.strings({ shPlay: { es: 'Hecho con {name}: {url}', ca: 'Fet amb {name}: {url}', en: 'Made with {name}: {url}' } });

  // ---------- sending ----------
  let link = '';
  routes.share = {
    tab: 'trip',
    render(id) {
      const trip = App.trips.get(id);
      if (!trip) { go('#/'); return; }
      link = '';
      view.innerHTML = `${App.cover(trip, 'share')}
        <p class="lead">${esc(t('shareIntro'))}</p>
        <section class="card share-card">
          <h2>${ico('link', 22)}${esc(t('byLink'))}</h2><p>${esc(t('byLinkHint'))}</p>
          <input class="link-box" id="shareLink" readonly aria-label="${esc(t('linkLabel'))}" value="…">
          <p class="muted small" id="linkLong" hidden>${esc(t('linkLong'))}</p>
          <div class="row two"><button type="button" class="btn small" id="sendLink" data-act="sendLink" data-id="${trip.id}" disabled>${ico('share', 18)}${esc(t('sendLink'))}</button>
            <button type="button" class="btn ghost small" id="copyLink" data-act="copy" data-text="" disabled>${ico('copy', 18)}${esc(t('copy'))}</button></div>
        </section>
        <section class="card share-card">
          <h2>${ico('file', 22)}${esc(t('byFile'))}</h2><p>${esc(t('byFileHint'))}</p>
          <div class="row"><button type="button" class="btn small" id="sendFile" data-act="sendFile" data-id="${trip.id}">${ico('share', 18)}${esc(t('sendFile'))}</button></div>
        </section>
        <p class="muted small center">${esc(t('shareAgain'))}</p>
        ${trip.items.length ? `<section class="card share-card">
          <h2>${ico('stamp', 22)}${esc(t('byImage'))}</h2><p>${esc(t('byImageHint'))}</p>
          <div class="row"><button type="button" class="btn small" id="sendImage" data-act="sendImage" data-id="${trip.id}">${ico('share', 18)}${esc(t('sendImage'))}</button></div>
        </section>` : ''}`;
      Journal.encode(trip).then((code) => {
        if (!$('shareLink')) return;
        link = `${location.origin}${location.pathname}#/import/${code}`;
        $('shareLink').value = link;
        $('copyLink').dataset.text = link;
        $('sendLink').disabled = $('copyLink').disabled = false;
        $('linkLong').hidden = link.length < LONG;
      });
    },
  };
  acts.sendLink = (el) => {
    const trip = App.trips.get(el.dataset.id);
    if (!trip || !link) return;
    if (navigator.share) navigator.share({ title: trip.name, url: link }).then(() => say('share', null, { quiet: true }), () => { /* closed without sending */ });
    else acts.copy($('copyLink'));
  };
  const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'viaje';
  acts.sendFile = async (el) => {
    const trip = App.trips.get(el.dataset.id);
    if (!trip) return;
    App.busy(true);
    try {
      const packed = Journal.pack(trip, { photos: true });
      const body = JSON.stringify({ app: FILE, v: 1, trip: packed, photos: await App.photos.pack(packed.notes.map((n) => n.photo).filter(Boolean)) });
      const file = new File([body], `${slug(trip.name)}.${FILE}.json`, { type: 'application/json' });
      // The share sheet where the phone has one for files; a refusal (not a cancel) falls back to a download.
      const sent = navigator.canShare?.({ files: [file] })
        ? await navigator.share({ title: trip.name, files: [file] }).then(() => true, (e) => e.name === 'AbortError')
        : false;
      if (sent) say('share', null, { quiet: true });
      else {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        App.toast(t('fileSaved'), { pose: 'idle' });
      }
    } catch { App.toast(t('loadError'), { pose: 'oops' }); }
    App.busy(false);
  };

  // The share card of a journal (kit/share.js): its name, how many days, the dates, the route and the counts, with Sello cheering.
  // Only the plan goes on it, never a note or a photo. The traveller's words are never translated.
  const many = (n, one, other) => t(n === 1 ? one : other, { n });
  function card(trip) {
    const s = Journal.summary(trip);
    const counts = [s.legs && many(s.legs, 'cardLeg', 'cardLegs'), s.stays && many(s.stays, 'cardStay', 'cardStays'), s.stamps && many(s.stamps, 'cardStamp', 'cardStamps')].filter(Boolean).join(' · ');
    return {
      title: trip.name, value: `${s.days}`, label: t(s.days === 1 ? 'cardDay' : 'cardDays'), pose: 'cheer',
      lines: [App.range(trip), Journal.route(s.places), counts, s.complete ? t('cardDone') : ''].filter(Boolean),
      file: `${slug(trip.name)}-bitacora.png`,
    };
  }
  App.shareCard = card;
  acts.sendImage = (el) => {
    const trip = App.trips.get(el.dataset.id);
    if (trip?.items.length) Kit.share.open(card(trip));
  };

  // ---------- receiving ----------
  // Keeps a journal that arrived, on top of an older copy when there is one. Returns the saved journal, or null.
  function keep(incoming) {
    const mine = App.trips.get(incoming.id);
    const trip = mine ? Journal.merge(mine, incoming) : incoming;
    return App.trips.put(trip) ? trip : null;
  }
  let arrived = null; // the journal in the link being looked at
  routes.import = {
    tab: 'home',
    render(code) {
      arrived = null;
      view.innerHTML = '<p class="muted center">…</p>';
      Journal.decode(code || '').then((trip) => {
        if (document.body.dataset.route !== 'import') return;
        if (!trip) {
          view.innerHTML = `<div class="blank card with-head"><span class="blank-head">${Mascot.head('oops')}</span><p>${esc(t('importBad'))}</p></div>
            <div class="row"><a class="btn ghost small" href="#/">${esc(t('back'))}</a></div>`;
          return;
        }
        arrived = trip;
        const have = !!App.trips.get(trip.id), n = (k) => trip.items.filter((i) => i.kind === k).length;
        view.innerHTML = `<h1 class="title">${esc(t('importTitle'))}</h1>
          <header class="cover cover-${trip.cover}"><div class="cover-label"><h1>${esc(trip.name)}</h1>
            <p>${esc(t('importCount', { legs: n('leg'), stays: n('stay'), notes: trip.notes.length }))}</p></div></header>
          ${have ? `<p class="lead">${esc(t('importHave'))}</p>` : ''}
          <div class="row"><button type="button" class="btn big block" id="keepBtn" data-act="keep">${esc(t(have ? 'importUpdate' : 'importKeep'))}</button></div>
          <p class="center"><a class="link" href="#/">${esc(t('noThanks'))}</a></p>`;
      });
    },
  };
  acts.keep = () => {
    const trip = arrived && keep(arrived);
    if (!trip) return;
    arrived = null;
    window.Sound?.play('success'); // a journal saved; Sello's line waits for it
    // The long link leaves the address bar and the history: the journal is on the phone now.
    history.replaceState(null, '', `#/trip/${trip.id}`);
    App.route();
    say('imported', null, { pose: 'cheer' });
  };

  homeCards.push(() => `<p class="center open-file"><label class="link">${esc(t('openFile'))}<input type="file" id="fileInput" accept=".json,application/json" hidden></label></p>`);
  // Opens a journal file (from the first page, or chosen by mistake in Your data): keeps it, photos too, and shows it.
  async function openFile(file) {
    App.busy(true);
    try {
      if (file.size > 80e6) throw new Error('too big');
      const box = JSON.parse(await file.text()), incoming = box?.app === FILE ? Journal.clean(box.trip) : null;
      // A copy of all your data, opened here: Your data asks before it replaces anything.
      if (!incoming && box?.app === FILE && box.data) { App.busy(false); Kit.backup.importFile(file); return; }
      if (!incoming) throw new Error('not a journal');
      await App.photos.unpack(box.photos);
      const trip = keep(incoming);
      if (trip) { window.Sound?.play('success'); go(`#/trip/${trip.id}`); say('imported', null, { pose: 'cheer' }); }
    } catch {
      App.toast(t('fileBad'), { pose: 'oops' });
    }
    App.busy(false);
  }
  // A journal file has a trip; a copy of all your data (Your data, kit/backup.js) has data instead.
  App.journalFile = { open: openFile, is: (box) => box?.app === FILE && !!box.trip && !box.data };
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'fileInput' || !e.target.files[0]) return;
    const file = e.target.files[0];
    e.target.value = '';
    await openFile(file);
  });
})();
