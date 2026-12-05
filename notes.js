// Bitácora: the loose pages of a journal. A note is a few lines of text, a photo, or both (a ticket, a door, a map).
// Photos do not fit in localStorage, so they live in IndexedDB (database `bitacora`, store `photos`), made smaller
// first: the long side is 1280 px at most, as JPEG. The note keeps only the photo's id.
(() => {
  const { T, t, esc, $, acts, say } = App;
  const ico = (name, size) => Stamp.icon(name, size);

  Object.assign(T, {
    notes: { es: 'Notas', ca: 'Notes', en: 'Notes' },
    notesN: { es: 'Notas ({n})', ca: 'Notes ({n})', en: 'Notes ({n})' },
    noteHint: { es: 'Una dirección, una contraseña, un punto de encuentro…', ca: 'Una adreça, una contrasenya, un punt de trobada…', en: 'An address, a password, a meeting point…' },
    noteLabel: { es: 'Nota nueva', ca: 'Nota nova', en: 'New note' },
    addPhoto: { es: 'Foto', ca: 'Foto', en: 'Photo' },
    photoReady: { es: 'Foto lista', ca: 'Foto a punt', en: 'Photo ready' },
    addNote: { es: 'Guardar la nota', ca: 'Desa la nota', en: 'Save the note' },
    noNotes: { es: 'Aquí van las notas sueltas y las fotos de lo que no quieres perder.', ca: 'Aquí hi van les notes soltes i les fotos del que no vols perdre.', en: 'Loose notes go here, and photos of what you do not want to lose.' },
    errNote: { es: 'Escribe algo o añade una foto.', ca: 'Escriu alguna cosa o afegeix una foto.', en: 'Write something or add a photo.' },
    errPhoto: { es: 'No se ha podido guardar la foto.', ca: 'No s’ha pogut desar la foto.', en: 'Couldn’t save the photo.' },
    photoAlt: { es: 'Foto de la nota', ca: 'Foto de la nota', en: 'Photo of the note' },
    delNote: { es: 'Borrar la nota', ca: 'Esborra la nota', en: 'Delete the note' },
  });

  // ---------- photos: IndexedDB, one Blob per id ----------
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open(App.STORE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { dbp = null; no(r.error); };
  }));
  const tx = (mode, fn) => db().then((d) => new Promise((ok, no) => {
    const x = d.transaction('photos', mode), req = fn(x.objectStore('photos'));
    x.oncomplete = () => ok(req?.result);
    x.onerror = x.onabort = () => no(x.error);
  }));
  const dataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  const photos = {
    put: (id, blob) => tx('readwrite', (s) => s.put(blob, id)),
    get: (id) => tx('readonly', (s) => s.get(id)),
    has: (id) => tx('readonly', (s) => s.getKey(id)).then((k) => k !== undefined, () => false),
    ids: () => tx('readonly', (s) => s.getAllKeys()).then((k) => k || []),
    del: (ids) => (ids.length ? tx('readwrite', (s) => { ids.forEach((id) => s.delete(id)); }).catch(() => { /* nothing to clean */ }) : Promise.resolve()),
    // For a shared file: { id: 'data:image/jpeg;base64,…' } for the photos that are still there.
    async pack(ids) {
      const out = {};
      for (const id of ids) { const b = await photos.get(id).catch(() => null); if (b) out[id] = await dataUrl(b); }
      return out;
    },
    // From a shared file. Only real pictures get in.
    async unpack(map) {
      for (const [id, url] of Object.entries(map || {})) {
        if (!/^[\w-]{1,40}$/.test(id) || typeof url !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(url)) continue;
        await photos.put(id, await (await fetch(url)).blob());
      }
    },
  };
  App.photos = photos;

  // A photo from the camera is several megabytes: keep a copy that is easy to read and small to store.
  async function shrink(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.72));
    if (!blob) throw new Error('no picture');
    return blob;
  }

  // ---------- the Notes divider of a journal ----------
  let urls = []; // object URLs on screen, freed on the next draw
  function html(trip) {
    const list = [...trip.notes].reverse(); // newest first
    return `<form class="form card note-form" data-form="note" data-trip="${trip.id}">
        <label class="f"><span>${esc(t('noteLabel'))}</span><textarea name="text" rows="3" maxlength="2000" placeholder="${esc(t('noteHint'))}"></textarea></label>
        <div class="row two">
          <label class="btn ghost small" id="photoPick">${ico('camera', 20)}<span id="photoState">${esc(t('addPhoto'))}</span><input type="file" name="photo" id="photoInput" accept="image/*" hidden></label>
          <button class="btn small" type="submit" id="noteSave">${esc(t('addNote'))}</button>
        </div>
      </form>
      ${list.length ? `<div class="scraps">${list.map((n, i) => `<article class="${n.photo ? 'polaroid' : 'scrap'} tilt-${i % 4}" data-note="${n.id}">
        ${n.photo ? `<button type="button" class="shot" data-act="zoom" aria-label="${esc(t('photoAlt'))}"><img alt="${esc(t('photoAlt'))}" data-photo="${n.photo}"></button>` : ''}
        ${n.text ? `<p>${esc(n.text)}</p>` : ''}
        <button type="button" class="chip quiet" data-act="delNote" data-trip="${trip.id}" data-id="${n.id}" aria-label="${esc(t('delNote'))}">${ico('trash', 16)}</button>
      </article>`).join('')}</div>` : `<p class="blank card">${esc(t('noNotes'))}</p>`}`;
  }
  function after() {
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    document.querySelectorAll('img[data-photo]').forEach((img) => {
      photos.get(img.dataset.photo).then((blob) => {
        if (!blob || !img.isConnected) return;
        const u = URL.createObjectURL(blob); urls.push(u); img.src = u;
      }).catch(() => { /* the photo is gone: the frame stays empty */ });
    });
  }
  App.sections.notes = { label: (trip) => (trip.notes.length ? t('notesN', { n: trip.notes.length }) : t('notes')), html, after };

  document.addEventListener('change', (e) => {
    if (e.target.id !== 'photoInput') return;
    $('photoState').textContent = t(e.target.files.length ? 'photoReady' : 'addPhoto');
    $('photoPick').classList.toggle('on', !!e.target.files.length);
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[data-form="note"]');
    if (!form) return;
    e.preventDefault();
    const text = form.elements.text.value.trim(), file = form.elements.photo.files[0];
    if (!text && !file) { window.Sound?.play('oops'); App.toast(t('errNote'), { pose: 'oops' }); return; }
    App.busy(true); // an update must not cut a photo that is being saved
    $('noteSave').disabled = true;
    let photo = '';
    try {
      if (file) { photo = Journal.id(); await photos.put(photo, await shrink(file)); navigator.storage?.persist?.().catch(() => { /* optional */ }); }
      const trip = App.trips.get(form.dataset.trip);
      const note = Journal.cleanNote({ id: Journal.id(), text, photo, day: Journal.dayOf(Date.now()) });
      if (trip && note && App.trips.put({ ...trip, notes: [...trip.notes, note] })) {
        window.Sound?.play('page');
        App.route();
        say('note', null, { quiet: true, pose: 'idle' });
      } else if (photo) photos.del([photo]);
    } catch {
      window.Sound?.play('oops');
      App.toast(t('errPhoto'), { pose: 'oops' });
      if ($('noteSave')) $('noteSave').disabled = false;
    }
    App.busy(false);
  });
  acts.delNote = (el) => {
    if (!App.sure(el)) return;
    const trip = App.trips.get(el.dataset.trip), note = trip?.notes.find((n) => n.id === el.dataset.id);
    if (!note || !App.trips.put({ ...trip, notes: trip.notes.filter((n) => n.id !== note.id) })) return;
    if (note.photo) photos.del([note.photo]);
    window.Sound?.play('page');
    App.route();
  };
  // A tap on a photo shows it as large as the screen allows; another tap puts it back.
  acts.zoom = (el) => { el.classList.toggle('zoomed'); };
})();
