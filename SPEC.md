# Bitácora: spec (v1)

The plan and the decisions. Decisions are made with Guille and dated; the code follows this page, not the other way round.

## Goal
1. **The key points of a trip in two taps, with no signal:** what leaves when and from where, where you sleep, and how to reach them (phone, email, address, booking reference).
2. **It feels like an old travel journal:** paper, ink, ticket stubs, luggage tags, and a stamp for every stop.
3. **A trip can be handed to a travel companion** with no account and no server.

It replaces an older project, [offline_journey_journal](https://github.com/grojasv/offline_journey_journal) (Flutter, 2023): four tabs
(departure with a boarding countdown, lodging, arrival, SOS) with the trips written into the code. From it come the countdown,
the flight card with a seal, and the example trip to Morocco.

## Decisions

| Topic | Decision |
|---|---|
| Audience | Anyone who travels. No accounts; all data stays on the phone. |
| Repo | `grojasv/bitacora` → `https://grojasv.github.io/bitacora/`. Local only until Guille has looked at it (2026-12-05). |
| Languages | ES / CA / EN, choice remembered. **ES is the source.** What the traveller writes is never translated. |
| Mascot | **Sello**, a wooden rubber stamp with a face: round knob, brass band, oxblood rubber pad. Poses: idle, cheer (jumps and leaves its mark), think, oops (an ink blot). Chosen 2026-12-05. |
| Style | An old journal: aged paper with ruled lines, sepia ink, an oxblood leather cover, a serif for titles and a typewriter face for what is printed on a ticket. Dark is the cover by lamplight. System fonts only. |
| Sound | Moments only (since 0.4.0, kit 1.3): Sello's jingle when he is tapped (a soft knock, then a calm rising fifth that settles), `success` when a journal, a leg or a stay is saved and when the last stamp completes a trip, and the stamp's own thump. Every other tap is silent. Vibration on Android at the same moments. Sello's voice: Spanish lines are recorded (Piper), anything else is read by the phone's best voice. On by default; one mute. Routine saves are shown but not spoken. |
| Journals | Several, one per trip. Each has legs, stays and notes. The first page shows the one whose next moment comes first. |
| Legs | Flight, train, bus, boat, car. From, to and the departure are required. |
| Stays | Name and check-in day are required; hours are optional. |
| Times | **The local time printed on the ticket, with the time zone of its place** (2026-12-05). A leg has a zone where it leaves and one where it arrives (empty: the same); a stay has one. With the zone a time is a real moment: the countdown is right wherever the phone is, a leg shows its true duration, and its page says whose clock it is and what the phone's clock shows then. A new leg or stay starts with the zone the trip was last in, else the phone's. A time with no zone is read on the phone's clock. Zones are IANA names (`Africa/Casablanca`), picked from the browser's own list by typing the nearest big city. |
| Stamps | An item can be stamped once it has started (the leg has left; the check-in day has come), once. The stamp's look comes from the item's id. Stamps are earned: they never travel when a trip is shared. |
| Notes | Text, a photo, or both (2026-12-05). Photos: long side 1280 px at most, JPEG, in IndexedDB. |
| Sharing | Chosen 2026-12-05. A **link** carries the plan and the text notes inside the URL after the `#` (never sent to a web server); a **file** carries the photos too. A journal that arrives again replaces the plan and keeps the receiver's stamps and own notes. Anyone who has the link can read the trip. |
| Privacy | The repo holds only the example trip, with invented names, numbers and addresses. Never a real trip. |
| Not in v1 | SOS contacts and a documents page (passport, insurance numbers) were offered and not chosen. |
| Publishing | Guille creates the GitHub repo and turns on Pages after review. |
| Shared kit | 2026-12-05: the shared parts (languages, intro, updates, install, What's new, footer) come from the RV Labs kit; `app.json` says what the app is. Sello wears seasonal costumes (a hat on his knob, sunglasses on his eyes) and has secrets (five taps, the party). |
| Your data | 2026-12-05: a copy of everything on the phone (every journal with its notes, photos and stamps, and the settings) in one file, from More in the footer, and back. It asks before it replaces anything. |

## Screens
- **Hub** (`#/`): Sello and the speech bubble; next up with a countdown and tonight's stay; the shelf of journals; new journal; open a journal file; the example trip when the shelf is empty.
- **Journal** (`#/trip/<id>`, or `#/trip` for the one last open): the cover, three dividers (Plan, Notes, Share), the plan by day, add a leg or a stay.
- **Notes** (`#/trip/<id>/notes`): a new note with an optional photo, then the notes, newest first.
- **Leg or stay** (`#/item/<trip>/<item>`): every field, the contact buttons, the stamp or the button to stamp, edit, delete (two taps).
- **Forms** (`#/edit/new`, `#/edit/<trip>`, `#/edit/<trip>/leg`, `#/edit/<trip>/stay`, `#/edit/<trip>/<item>`).
- **Share** (`#/share/<id>`): a link, a file, or an image (the kit's share card: the trip's name, days, dates, route and counts with Sello; never a note or a photo), and **a journal that arrived** (`#/import/<code>`).
- **Passport** (`#/passport`): every stamp, journal by journal.
- **What's new** (`#/news`) and the **changelog** (`#/changelog`), from the footer.
- **More** (a sheet from the footer): **Your data**, export a copy to a file and import it back.

## Data

### A trip (`journal.js` cleans everything that comes from a form, a link or a file)
```jsonc
{ "id": "k3j2…", "name": "Marruecos en tren", "cover": 0,            // cover: 0 to 5
  "items": [
    { "id": "…", "kind": "leg", "mode": "flight",                     // flight | train | bus | ferry | car
      "from": "Palma (PMI)", "to": "Marrakech (RAK)", "dep": "2026-09-03T09:40", "depZone": "Europe/Madrid",
      "arr": "2026-09-03T11:00", "arrZone": "Africa/Casablanca",        // a zone may be "": the phone's clock (arrZone: the same as depZone)
      "code": "", "company": "", "seat": "", "gate": "", "ref": "", "notes": "", "stamped": "" },   // stamped: the day, or ""
    { "id": "…", "kind": "stay", "name": "Riad Dar Tinta", "address": "", "in": "2026-09-03T15:00", "out": "2026-09-06", "zone": "Africa/Casablanca",
      "phone": "", "email": "", "ref": "", "notes": "", "stamped": "" } ],                          // in/out: with or without an hour
  "notes": [{ "id": "…", "text": "", "photo": "", "day": "2026-09-03" }] }                          // photo: an id in IndexedDB, or ""
```
Limits: 200 items and 200 notes a trip; 80 characters a field (address 200, an item's notes 600, a note 2000).

### A link: `#/import/1.<base64url of the deflated JSON>` (`0.` when the browser cannot compress)
The trip from `Journal.pack`: no stamps, no photos.

### A file: `<name>.bitacora.json`
```jsonc
{ "app": "bitacora", "v": 1, "trip": { … }, "photos": { "<photo id>": "data:image/jpeg;base64,…" } }
```

### `data/demo.json`: the example trip
Like a trip, with days counted from today (`"depDay": -1` is yesterday) and texts as `{ es, ca, en }` where they need a translation.

### Your data: `bitacora-YYYY-MM-DD.json` (the kit's backup file, the photos in `extra`)
```jsonc
{ "rvlabs": "backup", "app": "bitacora", "kit": "1.2.0", "version": "0.3.1", "date": "2026-12-05T…", "prefix": "bitacora",
  "data": { "trips": [ … ], "last": "…", "lang": "es", "mute": false, "newsSeen": 2 },   // every bitacora.* key but lastVersion and backupAt
  "extra": { "photos": { "<photo id>": "data:image/jpeg;base64,…" } } }                  // every photo the journals' notes use (the kit's collect hook)
```
Copies from 0.3.0 and before have `"photos"` at the top level instead of `extra`; they import the same way.
An import puts the file's photos in and takes out the ones no journal of the file uses (the kit's restore hook, before anything else is
written: if it fails, nothing in `localStorage` changes and it can be tried again), then replaces every `bitacora.*` key (but `lastVersion`
and `backupAt`) with the file's. A journal file chosen there opens as a journal; a copy chosen in "open a journal file" goes to the same question.

### `data/lines.json`: the mascot's line pools, keyed by moment
```jsonc
{ "hello": { "es": ["…"], "ca": ["…"], "en": ["…"] } }   // same number of lines per language; 12 words at most, no emoji, symbols or digits
```

### `data/news.json`: What's new, newest first
```jsonc
[{ "id": 1, "version": "0.1.0", "date": "2026-12-05", "emoji": "📮", "text": { "es": "…", "ca": "…", "en": "…" } }]
```

### On the phone
`localStorage`, prefix `bitacora.`:

| Key | What |
|---|---|
| `trips` | every journal, newest first |
| `last` | the id of the journal last open (the Trip tab) |
| `lang` | `"es"`, `"ca"` or `"en"` |
| `mute` | `true` or `false` |
| `newsSeen` | the newest news id the player has seen |
| `lastVersion` | the version that ran last time (to say "updated") |
| `backupAt` | when the last copy was saved or restored (Your data) |

IndexedDB, database `bitacora`, store `photos`: one JPEG per photo id. The only data outside `localStorage`, because a photo does not fit there.

## Shell
Shared with every RV Labs app, from the RV Labs kit in `kit/`: see the [RV Labs conventions](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md) and `docs/KIT.md` there.

## Later
Ideas, not agreed yet.
- SOS contacts for a trip (it was in the old app), and a documents page.
- Picking the time zone from the place name, instead of typing the nearest big city.
- A bundled typewriter font, so Android looks like iPhone.
- Bringing a booking in from a confirmation email or a boarding pass, instead of typing it.
