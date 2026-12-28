# Bitácora: project rules

An offline travel journal: the key points of a trip (flights, trains, stays and how to reach them) kept on the phone, with a stamp for every stop.
It looks like an old journal. Sello, a rubber stamp with a face, is the mascot, with voice and soft sounds. Plain HTML/CSS/JS, no build step, served from the root of its own subdomain, `https://bitacora.rvlabs.app/` (GitHub Pages, `CNAME`)
(relative paths only). The plan, decisions and data formats are in `SPEC.md`; the shared rules are in the [RV Labs conventions](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md).

## The RV Labs kit
- `kit/` is a vendored copy of the shared kit from [rvlabs-skeleton](https://github.com/grojasv/rvlabs-skeleton) (`docs/KIT.md` there): languages, the intro, updates, install, What's new and the changelog, the footer and its More sheet, backup, seasonal costumes, secrets, the sound identity (`kit/sound.js`: Sello's jingle and the shared palette), share cards (`kit/share.js`) and the release tool (`kit/tools/release.mjs`).
- `.github/workflows/kit-update.yml` is the skeleton's, unchanged (the audit compares it): every day it syncs a newer kit of the same major version, bumps the patch version with `kit/tools/release.mjs`, runs `npm test` and publishes only if it passes. So keep `VERSION`, `CACHE` and `CHANGELOG.md` where they are and `npm test` green on GitHub's runner.
- **Never edit anything in `kit/`.** `node kit/tools/check.mjs` (in `npm test` and CI) fails when a file differs from `kit/MANIFEST.json`. A kit change is made in the skeleton, released there, and synced in with `node scripts/sync.mjs ../bitacora` from the skeleton; then add any new kit file to `SHELL` in `sw.js`.
- **`app.json` is the source** of the app's name, mascot, pitch, description, languages, colours, URL, storage prefix (`bitacora`: never rename it), birthday, costume anchors and backup scope. Edit it, then `node kit/tools/app-json.mjs --write`; never edit inside the `<!-- app.json -->` markers in `index.html` and `README.md`.
- The app styles the kit through its tokens and classes in `style.css`, and words it through `Kit.strings`; it never patches the kit.

## Files
- `index.html`, `style.css`: the shell and the look (tokens on `:root`, light and dark). `kit/intro.js` in `<head>` decides the intro before the first paint.
- `app.js`: the core as `window.App` (storage, languages, data, router, mascot lines) and the hub, on the kit (footer, install, What's new, updates, Your data with the photos through the kit's `collect` / `restore` hooks). **`VERSION` here must match `CHANGELOG.md` and `CACHE` in `sw.js`.**
- Feature screens register themselves on `App` (`App.routes`, `App.acts`, `App.tabs`, `App.homeCards`, `App.need`): `trips.js` (shelf, next up, a journal's plan, a leg or stay, forms, stamping; it owns `App.trips` and `App.sections`), `notes.js` (notes and photos, `App.photos`), `share.js` (link, file, the share card as an image, receiving), `passport.js`.
- Pure rules are UMD files with no DOM, tested in `scripts/test.mjs`: `journal.js` (cleaning, timeline, next up, stamps, sharing) and `stamp.js` (stamp drawings and the line icons).
- **Everything from a form, a link or a file goes through `Journal.clean` before it is saved, and through `esc()` before it is shown.**
- `fx.js`: effects only (intro, ink bursts, eyes) and the kit's costumes and secrets. Never changes data; everything is skipped with `prefers-reduced-motion`. `?intro` forces the intro, `?season=christmas` (or `none`) a costume.
- `mascot.js`: Sello as SVG (`Mascot.svg(pose)`, `Mascot.head(pose)`), UMD so the scripts reuse it.
- `sound.js`: `Sound.play(name)` and `Sound.speak(text, lang)`. One mute for the sounds, the voice and the vibration. The sounds are the kit's (`kit/sound.js`; Sello's jingle and timbre in `app.json` `sound`) plus the app's own stamp thump, one AudioContext. **Moments only:** the jingle when Sello is tapped (his line waits for it), `success` when a journal, a leg or a stay is saved and when the last stamp completes a trip, the thump when a stamp lands. Every other tap is silent, errors too; do not add sounds to buttons. The voice is `kit/speech.js`: recorded clips in `speech/`,
  the phone's best voice for the rest. After changing a line, `npm run speech` (`npm test` fails until it is done). See the
  [voice guide](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/SPEECH.md).
- `data/lines.json` (including the `secret` pool for five taps on Sello), `data/news.json`, `data/demo.json` (the example trip): all the content. Formats in `SPEC.md`.
- `raw/`: private source material, if any. **Gitignored. Never commit or publish it.**

## Content rules
- **ES is the source language.** CA (natural Catalan) and EN are translations. Every user-facing string has all 3.
- Mascot lines are spoken: 12 words at most, no emoji, no symbols, no digits.
- Content items have stable numbers (`n`), never reused or renumbered.
- No medical, nutrition or money advice.
- What the traveller writes (names, places, notes) is never translated or changed.
- The example trip uses invented names, phone numbers and addresses. **Never commit a real trip.**

## Rules
- `npm test` must pass before every commit: `validate.mjs`, the kit check, the app.json check, the recordings check, `test.mjs`, `test-speech.mjs`, `test-browser.mjs` and `test-phone.mjs` (real Chrome through playwright-core, the last as an emulated iPhone and Android phone; `npm install` once). CI runs the same on every push (`.github/workflows/test.yml`, the skeleton's).
- Every rule change in a pure file gets a test. Every new screen gets a browser test, including the sizes below.
- Everything that needs a user gesture (sound, speech) happens inside a tap.
- Anything that must not be cut by an update reload calls `App.busy(true)` and then `App.busy(false)` (`Kit.update.busy`). A form with unsaved input counts as busy by itself. Nothing secret fires while busy.
- Everything on the phone is in `localStorage` under `bitacora.*` through `App.store`, except photos: IndexedDB `bitacora`, store `photos`, through `App.photos`. Your data must cover all of it: a new key is in the copy by itself; a new store outside `localStorage` needs adding to the `collect` / `restore` hooks of `Kit.backup.start` in `app.js` (`restore` must be safe to run twice).
- Times are the local time printed on the ticket (`YYYY-MM-DDTHH:MM`) plus the IANA zone of the place (`depZone`, `arrZone`, `zone`). Turn them into moments only with `Journal.depAt/arrAt/inAt/outAt`; show them as written, never shifted. A zone of `''` means the phone's clock.
- Saving (a photo, a shared file) and a fresh stamp are wrapped in `App.busy`. A save that the phone refuses must tell the traveller (`trips.put` does).
- Phones are upright: on its side a phone sees `kit/turn.js`, so no sideways phone layouts. Check 360×640 (the smallest supported screen) and 390×844, light and dark, after any UI change. Below 360×640 is not supported. Run with `npm start` (port 8772). After changing the mascot or `costume` in `app.json`, look at `node kit/tools/costumes.mjs` (every season, every pose, light and dark).
- Release: `VERSION` in `app.js`, a new section on top of `CHANGELOG.md` (Keep a Changelog + SemVer), `CACHE` in `sw.js` (`bitacora-<version>`),
  a line in `data/news.json` when a player would notice, new files in `SHELL`. All in the same commit as the change.
- Icons and `docs/mascot.svg` come from `npm run icons`, the link preview from `npm run og`, `docs/phones.png` from `npm run shots`. Never edit them by hand; look at them after.
- Tooling is Node and Google Chrome only: no uv, no Python tools.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
