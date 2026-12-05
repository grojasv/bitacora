# Changelog

All notable changes to Bitácora. Format: [Keep a Changelog](https://keepachangelog.com/), versions: [SemVer](https://semver.org/). New feature = minor, fix or content tweak = patch.

## [0.2.0] - 2026-12-05
### Added
- **A recorded voice for Sello** (`kit/speech.js` from the RV Labs kit 1.1.0, vendored in `kit/`): every Spanish line is a recording made
  with Piper, an open-source voice that runs on the computer. Stamps of the example trip are recorded too; a stamp of a place the
  traveller typed, and Catalan and English, are read by the phone's voice, now the best one it has (ranked, at a natural pitch) instead
  of the first match, which on Apple devices was a robotic one. Clips are cached for offline use and kept across releases.
- `npm run speech` records what is missing (`speech/phrases.mjs` lists what Sello may say). `npm test` runs the kit check, the recordings check and `scripts/test-speech.mjs`.
- Service worker cache `bitacora-0.2.0`.

## [0.1.0] - 2026-12-05
### Added
- Journals: one per trip, kept on the phone. Legs (flight, train, bus, boat, car) and stays, shown in order of time as ticket stubs and luggage tags.
- Next up on the first page, with a countdown, and where you sleep tonight.
- A page for each leg and stay with everything asked for at a desk: times, number, seat, gate or platform, booking reference, and for a stay the phone, email and address one tap away (call, write, copy, map).
- Time zones: every time is the local one on the ticket, with the zone of its place, so the countdown is right wherever the phone is. A leg shows its true duration, and each time says whose clock it is and what the phone's clock shows then.
- Stamps: a leg or a stay can be stamped once it starts. Each stamp has its own shape, ink and tilt, and they collect in the passport.
- Notes: text, a photo, or both. Photos are made smaller and kept in IndexedDB.
- Sharing with no server: a link that carries the plan and the text notes, or a file that carries the photos too. Sharing again updates the other copy and keeps its stamps.
- An example trip to look around, always under way today.
- Sello, a rubber stamp with a face, as the mascot, with lines in ES, CA and EN.
- Started from [rvlabs-skeleton](https://github.com/grojasv/rvlabs-skeleton): the shared shell, the intro, the service worker and the scripts.
- Service worker cache `bitacora-0.1.0`.
