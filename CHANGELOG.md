# Changelog

All notable changes to Bitácora. Format: [Keep a Changelog](https://keepachangelog.com/), versions: [SemVer](https://semver.org/). New feature = minor, fix or content tweak = patch.

## [0.7.0] - 2026-12-28
### Added
- Share the app: a button in the footer sends its name and address to somebody (kit 1.9.0).
- Service worker cache `bitacora-0.7.0`.

## [0.6.0] - 2026-12-28
### Added
- **Upright on phones** (kit 1.8): a phone on its side shows the mascot, a phone that turns and "Turn your phone upright!" (`kit/turn.js`), and the app rests under it until it is upright again. Tablets and computers never see it.
### Changed
- The manifest's `orientation` is `any`: `portrait` also locked the installed app on a tablet.
- Tests: 1280×720 (tablets, computers) instead of 640×360 and 844×390, and one for the turning screen.
- **Kit 1.8.0** (from 1.7.1). What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `bitacora-0.6.0`.

## [0.5.7] - 2026-12-28
### Changed
- **Kit 1.8.0** (from 1.7.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `bitacora-0.5.7`.

## [0.5.6] - 2026-12-23
### Changed
- **Kit 1.7.1** (from 1.6.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `bitacora-0.5.6`.

## [0.5.5] - 2026-12-23
### Fixed
- Catalan: «Xit», not «Xxt», in the mascot's secret line.
- Service worker cache `bitacora-0.5.5`.

## [0.5.4] - 2026-12-07
### Fixed
- The app's name in the top bar takes a tap of 44 × 44 (the kit's `kit-tap`, kit 1.6.1); nothing drawn or moved.
- `validate.mjs`: the og:url check reads app.json `url` instead of the address written out.
- Service worker cache `bitacora-0.5.4`.

## [0.5.3] - 2026-12-07
### Changed
- **Kit 1.6.1** (from 1.5.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `bitacora-0.5.3`.

## [0.5.2] - 2026-12-07
### Changed
- New address: https://bitacora.rvlabs.app/ (the old one redirects; data saved at the old address stays there). Kit 1.5.1.
- Service worker cache `bitacora-0.5.2`.

## [0.5.1] - 2026-12-07
### Changed
- **Kit 1.5.0** (from 1.4.0): one language switch, one first-open rule and one speech bubble for every RV Labs app ([the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md)).
- The language switch is the kit's: always CA · ES · EN, each a 44 × 44 tap. Bitácora only gives it its look through the `--kit-langs-*` tokens: the same joined pill with a 1.5 px ink outline, the typewriter letters with their spacing, the current one in oxblood (amber in the dark).
- The first open follows the phone: the first of Catalan, Spanish or English in its language list, else English.
- Sello's speech bubble is the kit's (`kit-bubble`, `data-tail="left"`), still a paper label (1.5 px outline, 6 px corners, the soft shadow, now on the tail too). Its tail is joined to the outline and points at Sello's mouth whether the line takes one line or three, bare or in a seasonal hat: the bubble no longer sits centred on him (where a long line moved the tail away from the mouth); it starts at his mouth and grows down.
- At 360 px with 130 % text the stamped name stops growing at 17 px, so the top bar stays on one line with the kit's wider language taps.
- `scripts/validate.mjs` checks the switch and the bubble with the kit's `langProblems` and `bubbleProblems`; new browser tests for the switch (order, labels, taps, the top bar at 360 px), the first open from the phone's languages, and the bubble (attached, the same place for one line and three, on Sello's mouth with and without the Christmas hat, large text).
- Service worker cache `bitacora-0.5.1`.

## [0.5.0] - 2026-12-06
### Changed
- **Kit 1.4.0** (from 1.3.2): the RV Labs family rules for mascots, icons and the name under the icon ([the skeleton's conventions, § 8](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md#8-the-mascot)).
- The icon is drawn by the kit's shared recipe (`kit/tools/icons.mjs`): Sello's real head, bigger, on one flat colour, with a thicker outline; no rays and no ring. A maskable set of its own in 192 and 512, fitted inside the safe circle.
- `docs/mascot.svg` is in the frame all the RV Labs apps share (238 × 220, the same height, the feet on one line).
- On the dark theme Sello wears the kit's thin warm rim (`--kit-rim`) instead of the blurred halo.
- The name under the icon stays `Bitácora`; an iPhone is now told it too (`apple-mobile-web-app-title`).
- Service worker cache `bitacora-0.5.0`.

## [0.4.4] - 2026-12-06
### Fixed
- The example trip's first flight says its boarding pass is in the notes, and now it is: the example has a third note with the pass for SL 3427 (booking, seat, boarding time and gate), in Spanish, Catalan and English, on top of the notes. An example trip already kept on a phone is not changed. A test checks the note is there in every language and that an older example keeps its own notes.
- `app.json` `shelf.blurb` matches the RV Labs website's text again (it adds "Share a journal with a link, no account needed.").
- Service worker cache `bitacora-0.4.4`.

## [0.4.3] - 2026-12-06
### Changed
- **Kit 1.3.2** (from 1.3.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `bitacora-0.4.3`.

## [0.4.2] - 2026-12-06
### Fixed
- On a small phone or with bigger text, the "+ Stay" button of a journal ("+ ALOJAMIENTO", "+ ALLOTJAMENT") no longer spills out of its box: two buttons side by side stand one above the other when their words do not fit. The journal's tabs no longer break a word in two ("COMPART / IR"). The browser test now checks that the words of every button, chip and tab stay inside it and whole, in Spanish and in Catalan.
- Bigger targets for a finger: the sound button and the language switch are 42 px tall, and Back, the "Check-out" rows of the plan, the Copy and Map chips, a note's delete button and the text links get a touch area of about 44 px, with the same look.
- The sound button tells a screen reader the truth: it is called "Sound" and is now pressed while the sound is on (it said pressed while muted).
- Headings in order: the first page has a heading (the app's name, for screen readers only), and a journal that arrives by link has one title, not two. Each cover in the journal form has its name on the choice itself.
- In Catalan, both ends of a trip's dates are written the same way ("5 de des. – 10 de des. del 2026", not "… 10 de des del 2026"), on the shelf, the cover and the share card. The Catalan lines, the example trip and What's new use the typographic apostrophe like the rest of the app, and What's new calls Sello "he" in English everywhere.
- The share card's text uses the kit's own invitation for apps that are not games (`app.json` `"share": { "invite": "made" }`, kit 1.3.1) instead of renaming the game one in `share.js`: the same words, "Made with Bitácora".
- README and docs/DEVELOPMENT.md describe the app as it is: Sello's voice and tune, the share card, the 360 × 640 floor, the automatic kit updates and `npm run speech`. `docs/phones.png` is made again from this version, with Sello out of costume (`?season=none`).
- Service worker cache `bitacora-0.4.2`.

## [0.4.1] - 2026-12-05
### Changed
- **Kit 1.3.1** (from 1.3.0), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `bitacora-0.4.1`.

## [0.4.0] - 2026-12-05
### Added
- **Kit 1.3.0** (from 1.2.1): Sello's own jingle and the shared sounds (`kit/sound.js`), share cards (`kit/share.js`), and the kit-update workflow (`.github/workflows/kit-update.yml`, the skeleton's): a newer kit is synced, tested and published by itself.
- Sello's jingle (`app.json` `sound`: soft timbre, triangle wave, palette two semitones up): a low knock like a stamp touching paper, then a calm rising fifth that settles on an open D–A chord, `D4:0.5 D5:0.5 A5:0.75 F#5:0.5 E5:0.5 D5+A5:1.5` at 140 bpm (1.8 s). It plays when Sello is tapped; his line waits for it.
- Moments only: `success` when a journal, a leg or a stay is saved (a new one or a received one) and when the last stamp completes a trip; the stamp keeps its own thump. Every other tap is silent: the language switch, the mute button, the intro skip, deleting, notes and errors no longer make a sound (the app's tap, pop, page, chime, tada and oops are gone). One mute silences the sounds, the voice and the vibration; nothing sounds before the first tap. One AudioContext for the kit and the thump.
- Share as an image: the journal's Share page has a third way, a card with Sello cheering (in today's costume), the trip's name, how many days, the dates, the route and the counts (legs, stays, stamps, and "trip complete" when every stop is stamped). Only the plan goes on it, never a note or a photo. `Journal.summary`, `Journal.route` and `Journal.complete` (tested).
- Tests: the jingle on a tap on Sello (oscillators and a vibration pattern), nothing before the first tap or while muted, ordinary taps silent, success at each save and on the completing stamp; the card's size, colours, Sello, the longest journal in light and dark, Save without `navigator.share`, Share with one PNG; the card's sheet at every screen size.
- Service worker cache `bitacora-0.4.0`.

## [0.3.4] - 2026-12-05
### Fixed
- With bigger text, what is typed in a leg's form is no longer cut in its field: two fields side by side (company and number,
  seat and gate) stand one above the other when they would be too narrow, and the fields' text is `1rem` instead of `1.05rem`.
  GitHub's Linux runner, with wider fonts, caught it at 130 % on 360×640 and 160 % on 390×844.
- Service worker cache `bitacora-0.3.4`.

## [0.3.3] - 2026-12-05
### Changed
- RV Labs kit 1.2.1. A journal file chosen in Your data still opens as a journal, now through the kit's own `accept` hook
  in `Kit.backup.start` instead of a capture-phase listener in `app.js` that stopped the kit's event. A full copy chosen on
  the first page still goes to Your data (`share.js` calls `Kit.backup.importFile`).
- The smallest supported screen is 360×640 (640×360 sideways), as in the RV Labs conventions: the browser and phone tests
  check every screen at 360×640, 390×844, 412×915, 640×360 and 844×390, light and dark, with text at 130 % on 360×640 and
  160 % on 390×844, and that the first page shows its main buttons at once at 360×640. The 320×568 checks are gone.
- The body text is `1.0625rem` instead of `17px` (the same size), so the phone's text-size setting reaches it. At bigger text
  the header wraps the language switch to a second line instead of pushing it off the screen.
- Service worker cache `bitacora-0.3.3`.

## [0.3.2] - 2026-12-05
### Changed
- **Sello has its own voice:** the Spanish clips are recorded again with the Piper voice `es_ES-sharvard-medium` (female speaker), calmer and slower (0.92×), to suit an old journal, and no longer like the other RV Labs mascots (`speech/config.json`).

## [0.3.1] - 2026-12-05
### Changed
- RV Labs kit 1.2.0. Your data now keeps the photos through the kit's own hooks (`collect` and `restore`): they go in the copy as
  `extra.photos`, and are back on the phone before anything else is replaced, so a restore that fails leaves the phone as it was
  and can simply be tried again. Copies saved with 0.3.0 (the photos at the top of the file) still import. `yourdata.js` is gone:
  the little left of it (what a copy holds, a journal file chosen there opens as a journal) is in `app.js`.
- An import now also clears the photos no journal of the copy uses, as it does with everything else the copy replaces.
- The room above Sello's seasonal hat is measured by the kit (`--kit-hat-room-px`) instead of a fixed gap, so the larger party hat never touches the header.
- What's new keeps the journal's card look (`itemClass: 'card'`), and the footer redraws itself on a language change.
- Removed what kit 1.2 does by itself: the intro's hide rule (the class is now `kit-intro`) and the fix for the voice list at bigger text.
- Service worker cache `bitacora-0.3.1`.

## [0.3.0] - 2026-12-05
### Added
- Your data, under More in the footer: a copy of every journal (plan, notes, photos and stamps) and the settings in one file, and back, on this phone or a new one. It says what the copy holds and asks before it replaces anything. A journal file and a copy each open wherever they are chosen.
- Seasonal costumes on Sello: a Santa hat in December, a party hat on the app's birthday and on New Year's Day, a rose on Sant Jordi, a witch hat at Halloween, sunglasses in summer.
- Secrets: a few quick taps on Sello, and a party for those who know the code.
- A phone check in the tests: every screen in an emulated iPhone and Android phone, by touch, with the safe areas, the installed app, sideways and bigger text (`scripts/test-phone.mjs`), and a short list of what only a real phone can confirm (`docs/PHONE-CHECK.md`).

### Changed
- The shared parts now come from the RV Labs kit (`kit/`, 1.1.0): languages, the intro, updates, install, What's new, the changelog and the footer. They look and work as before; the footer gains a More link.
- `app.json` says what the app is; the head tags, the manifest and the README header are checked against it.
- A new version now also waits while a form has unsaved input, so nothing typed is lost to the reload.
- Service worker cache `bitacora-0.3.0`.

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
