# Bitácora: project rules

An offline travel journal: the key points of a trip (flights, trains, stays and how to reach them) kept on the phone, with a stamp for every stop.
It looks like an old journal. Sello, a rubber stamp with a face, is the mascot, with voice and soft sounds. Plain HTML/CSS/JS, no build step, GitHub Pages under `/bitacora/`
(relative paths only). The plan, decisions and data formats are in `SPEC.md`; the shared rules are in the [RV Labs conventions](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md).

## Files
- `index.html`, `style.css`: the shell and the look (tokens on `:root`, light and dark). The `<head>` script decides the intro before the first paint.
- `app.js`: the core as `window.App` (storage, languages, data, router, mascot lines, footer, install, updates) and the hub. **`VERSION` here must match `CHANGELOG.md` and `CACHE` in `sw.js`.**
- Feature screens register themselves on `App` (`App.routes`, `App.acts`, `App.tabs`, `App.homeCards`, `App.need`): `trips.js` (shelf, next up, a journal's plan, a leg or stay, forms, stamping; it owns `App.trips` and `App.sections`), `notes.js` (notes and photos, `App.photos`), `share.js` (link, file, receiving), `passport.js`.
- Pure rules are UMD files with no DOM, tested in `scripts/test.mjs`: `journal.js` (cleaning, timeline, next up, stamps, sharing) and `stamp.js` (stamp drawings and the line icons).
- **Everything from a form, a link or a file goes through `Journal.clean` before it is saved, and through `esc()` before it is shown.**
- `fx.js`: effects only (intro, ink bursts, eyes). Never changes data; everything is skipped with `prefers-reduced-motion`. `?intro` forces the intro.
- `mascot.js`: Sello as SVG (`Mascot.svg(pose)`, `Mascot.head(pose)`), UMD so the scripts reuse it.
- `sound.js`: `Sound.play(name)` and `Sound.speak(text, lang)`. One mute for both. The voice is `kit/speech.js`: recorded clips in `speech/`,
  the phone's best voice for the rest. After changing a line, `npm run speech` (`npm test` fails until it is done). See the
  [voice guide](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/SPEECH.md).
- `kit/`: the RV Labs kit, vendored from rvlabs-skeleton (`scripts/sync.mjs` there). **Never edit it here**; `kit/tools/check.mjs` fails on any change. Only `kit/speech.js` is loaded.
- `data/lines.json`, `data/news.json`, `data/demo.json` (the example trip): all the content. Formats in `SPEC.md`.
- `raw/`: private source material, if any. **Gitignored. Never commit or publish it.**

## Content rules
- **ES is the source language.** CA (natural Catalan) and EN are translations. Every user-facing string has all 3.
- Mascot lines are spoken: 12 words at most, no emoji, no symbols, no digits.
- Content items have stable numbers (`n`), never reused or renumbered.
- No medical, nutrition or money advice.
- What the traveller writes (names, places, notes) is never translated or changed.
- The example trip uses invented names, phone numbers and addresses. **Never commit a real trip.**

## Rules
- `npm test` must pass before every commit: `validate.mjs`, the kit check, the recordings check, `test.mjs`, `test-speech.mjs` and `test-browser.mjs` (real Chrome through playwright-core; `npm install` once).
- Every rule change in a pure file gets a test. Every new screen gets a browser test, including the sizes below.
- Everything that needs a user gesture (sound, speech) happens inside a tap.
- Anything that must not be cut by an update reload calls `App.busy(true)` and then `App.busy(false)`.
- Everything on the phone is in `localStorage` under `bitacora.*` through `App.store`, except photos: IndexedDB `bitacora`, store `photos`, through `App.photos`.
- Times are the local time printed on the ticket (`YYYY-MM-DDTHH:MM`) plus the IANA zone of the place (`depZone`, `arrZone`, `zone`). Turn them into moments only with `Journal.depAt/arrAt/inAt/outAt`; show them as written, never shifted. A zone of `''` means the phone's clock.
- Saving (a photo, a shared file) and a fresh stamp are wrapped in `App.busy`. A save that the phone refuses must tell the traveller (`trips.put` does).
- Check 320×568 and 390×844, light and dark, after any UI change. Run with `npm start` (port 8772).
- Release: `VERSION` in `app.js`, a new section on top of `CHANGELOG.md` (Keep a Changelog + SemVer), `CACHE` in `sw.js` (`bitacora-<version>`),
  a line in `data/news.json` when a player would notice, new files in `SHELL`. All in the same commit as the change.
- Icons and `docs/mascot.svg` come from `npm run icons`, the link preview from `npm run og`, `docs/phones.png` from `npm run shots`. Never edit them by hand; look at them after.
- Tooling is Node and Google Chrome only: no uv, no Python tools.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
