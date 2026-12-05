// Bitácora: Your data, in the footer's More sheet. A copy of everything on this phone in one file, and back.
// The kit (kit/backup.js) packs, checks and restores everything under bitacora.* in localStorage: every journal with its
// plan, notes and stamps, and the settings. Photos live in IndexedDB, which the kit does not reach, so this file adds them
// to the same file (`photos`: { id: 'data:image/jpeg;base64,…' }, as in a journal file) and puts them back on the phone
// before the kit asks and restores. The kit draws the section (its markup and strings); only the two buttons are ours.
(() => {
  const { T, t, store } = App;

  Object.assign(T, {
    bkJournals: { es: 'Cuadernos: {n} · trayectos: {legs} · alojamientos: {stays}', ca: 'Quaderns: {n} · trajectes: {legs} · allotjaments: {stays}', en: 'Journals: {n} · legs: {legs} · stays: {stays}' },
    bkNotes: { es: 'Notas: {n} · con foto: {p}', ca: 'Notes: {n} · amb foto: {p}', en: 'Notes: {n} · with a photo: {p}' },
    bkStamps: { es: 'Sellos: {n}', ca: 'Segells: {n}', en: 'Stamps: {n}' },
  });
  Kit.strings({
    bkHint: { es: 'Todo se guarda solo en este teléfono: cuadernos, notas, fotos y sellos. Guarda una copia en un archivo de vez en cuando, o para pasarla a otro teléfono.', ca: 'Tot es desa només en aquest telèfon: quaderns, notes, fotos i segells. Desa’n una còpia en un fitxer de tant en tant, o per passar-la a un altre telèfon.', en: 'Everything is saved only on this phone: journals, notes, photos and stamps. Keep a copy in a file now and then, or to move it to another phone.' },
  });

  const tripsOf = (data) => (Array.isArray(data?.trips) ? data.trips.filter((x) => x && typeof x === 'object') : []);
  const photoIds = (data) => tripsOf(data).flatMap((x) => (Array.isArray(x.notes) ? x.notes : []).map((n) => n?.photo)).filter((id) => typeof id === 'string' && id);
  // What a copy holds, in the traveller's words (shown before an import).
  function describe(data) {
    const trips = tripsOf(data), items = trips.flatMap((x) => (Array.isArray(x.items) ? x.items : []));
    const notes = trips.reduce((n, x) => n + (Array.isArray(x.notes) ? x.notes.length : 0), 0);
    return [
      t('bkJournals', { n: trips.length, legs: items.filter((i) => i?.kind === 'leg').length, stays: items.filter((i) => i?.kind === 'stay').length }),
      t('bkNotes', { n: notes, p: photoIds(data).length }),
      t('bkStamps', { n: items.filter((i) => i?.stamped).length }),
    ];
  }

  let opts = null; // what Kit.backup.start settled: id, prefix, skip (from app.json)
  Kit.backup.start({ more: false, describe }).then((o) => { opts = o; });

  // ---------- export: the kit's file, with the photos ----------
  async function exportAll() {
    const o = opts || { id: App.ID, prefix: App.STORE, skip: ['lastVersion', 'backupAt'] };
    const obj = Kit.backup.pack(localStorage, { id: o.id, prefix: o.prefix, keys: o.keys, skip: o.skip, version: App.VERSION });
    const photos = await App.photos.pack(photoIds(obj.data));
    if (Object.keys(photos).length) obj.photos = photos;
    const name = `${o.id}-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([JSON.stringify(obj, null, 2)], name, { type: 'application/json' });
    // The share sheet on a phone that can share files (save to Files, send to yourself); a download elsewhere.
    let shared = false;
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); shared = true; }
    } catch (e) {
      if (e?.name === 'AbortError') return false; // closed without saving
    }
    if (!shared) {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    store.set('backupAt', new Date().toISOString());
    return true;
  }

  // ---------- import: the photos first, then the kit checks, asks and restores ----------
  // A journal file (from Share) chosen here opens as a journal. Photos the phone did not have are added before the
  // question, and taken away again when the traveller says no.
  async function importAll(file, box) {
    let obj = null;
    try { obj = JSON.parse(await file.text()); } catch { /* not JSON: the kit says so */ }
    if (App.journalFile.is(obj)) { box?.closest('dialog')?.close(); return App.journalFile.open(file); }
    const added = [];
    if (Kit.backup.check(obj, { id: App.ID }).ok && obj.photos && typeof obj.photos === 'object') {
      App.busy(true, 'backup');
      try {
        const fresh = {};
        for (const [id, url] of Object.entries(obj.photos)) if (!(await App.photos.has(id))) fresh[id] = url;
        await App.photos.unpack(fresh);
        for (const id of Object.keys(fresh)) if (await App.photos.has(id)) added.push(id);
      } catch { /* a photo the phone refused: the journals still come back */ }
      App.busy(false, 'backup');
    }
    const r = await Kit.backup.importFile(file, box);
    if (!r.ok && added.length) App.photos.del(added); // cancelled, or not a copy: leave the phone as it was
    return r;
  }

  // The kit's section, with our export and import behind its buttons.
  function section(el) {
    Kit.backup.section(el);
    const exp = el.querySelector('.kit-bk-export'), input = el.querySelector('.kit-bk-import input[type=file]');
    const exp2 = exp.cloneNode(true), input2 = input.cloneNode(true); // the same buttons, without the kit's own handlers
    exp.replaceWith(exp2); input.replaceWith(input2);
    exp2.addEventListener('click', async () => {
      window.Sound?.play('pop');
      App.busy(true, 'backup'); // reading the photos takes a moment: no update reload in the middle
      exp2.disabled = true;
      let done = false;
      try { done = await exportAll(); } catch { App.toast(t('loadError'), { pose: 'oops' }); }
      App.busy(false, 'backup');
      if (done) { section(el); Kit.ctx.say(Kit.t('bkDone')); } else exp2.disabled = false;
    });
    input2.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) importAll(file, el);
    });
  }
  Kit.more.add({ id: 'backup', order: 10, title: 'bkTitle', render: (box) => section(box) });

  App.backup = { exportAll, importAll, describe, open: () => { const sh = Kit.sheet.open({ title: Kit.t('bkTitle'), className: 'kit-backup' }); section(sh.body); return sh; } };
})();
