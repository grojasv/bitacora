# Development

The app is plain HTML, CSS and JavaScript, with no build step and no dependencies. The tooling needs Node (22.2 or newer) and Google Chrome.
The rules every RV Labs app follows are in [CONVENTIONS.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md), and the project rules in [CLAUDE.md](../CLAUDE.md).

## Structure
- `app.json`: what the app is (name, mascot, pitch, colours, URL, storage prefix, birthday, costume anchors, backup scope). The head tags, the manifest and the README header follow it.
- `kit/`: the RV Labs kit, a vendored copy from rvlabs-skeleton (see below). Never edited here.
- `index.html`, `style.css`: the shell and the old-journal look (tokens on `:root`, light and dark; the kit's sheets are styled here too). `kit/intro.js` in `<head>` decides the intro.
- `app.js`: the core as `window.App` (storage, languages, data, router, mascot lines) and the hub, on the kit: footer, install, What's new, the changelog page, updates.
- `fx.js`: effects only (the intro, bursts, eyes that follow a tap) and the kit's costumes and secrets. Nothing here changes data.
- Your data (More in the footer) is the kit's backup of everything under `bitacora.*`; `app.js` adds the photos from IndexedDB through its `collect` / `restore` hooks.
- `sound.js`: the kit's sounds (`kit/sound.js`: Sello's jingle from `app.json` `sound`, and `success`) plus the stamp's own thump, and Sello's voice (`kit/speech.js`: the recorded Spanish clips in `speech/`, the phone's voice for the rest). One mute for all of it. Moments only: every other tap is silent.
- `mascot.js`: Sello as SVG, UMD, global `Mascot`.
- `journal.js`: the rules of a journal, with no DOM (cleaning, the timeline, what is next, stamps, sharing). `stamp.js`: the stamp drawings and the line icons.
- `trips.js` (the shelf, a journal, a leg or stay, the forms, stamping), `notes.js` (notes and photos in IndexedDB), `share.js` (link, file, the share card as an image through `kit/share.js`, receiving), `passport.js`.
- `data/demo.json`: the example trip, with days counted from today.
- `data/lines.json`: the mascot's lines. `data/news.json`: What's new for players.
- `sw.js`, `manifest.webmanifest`, `icons/`: the installable app.
- `scripts/`: the checks and the image tools (below). `docs/`: these pages and the README images.

## Run locally
```bash
npm install   # once: playwright-core, for the scripts that use Chrome
npm start     # http://localhost:8772/  (python3 -m http.server 8772 works too)
```
Add `?intro` to the URL to see the intro again, and `?season=christmas` (birthday, newyear, santjordi, halloween, summer, none) to see a costume.

## Tests
```bash
npm test                         # all of the below
node scripts/validate.mjs        # data, languages (the kit's strings too), spoken lines, version, service worker list, index.html tags
node kit/tools/check.mjs         # kit/ is an untouched copy (every file matches kit/MANIFEST.json)
node kit/tools/app-json.mjs      # app.json is valid and every place that repeats it agrees (--write rewrites them)
node scripts/test.mjs            # the pure logic (journal.js, stamp.js) and the mascot
node scripts/test-browser.mjs    # real Chrome: intro, languages, a journal, notes, sharing between two phones, footer, costumes,
                                 # secrets, Your data (round trip through a wiped phone), updates (also with a half-typed form), offline, sizes
node scripts/test-phone.mjs      # emulated iPhone and Android: every screen by touch, install help, safe areas, standalone,
                                 # sideways, bigger text, updates and offline. With a URL: a smoke check of the live app
```
Every screen is checked at 360×640 (the smallest supported screen; 640×360 sideways), 390×844, 412×915 and 844×390, light and dark, and with bigger text.
CI (`.github/workflows/test.yml`, the same file in every RV Labs app) runs the kit check and `npm test` in headless Chrome on every push.
What only a real phone can confirm: [PHONE-CHECK.md](PHONE-CHECK.md).

## The RV Labs kit
`kit/` comes from [rvlabs-skeleton](https://github.com/grojasv/rvlabs-skeleton) (`docs/KIT.md` there). To take a new kit version, from the skeleton:
```bash
node scripts/sync.mjs ../bitacora     # copies kit/ and says what is left (a new file for SHELL in sw.js)
node scripts/audit.mjs ../bitacora    # the app against the RV Labs conventions
```
`.github/workflows/kit-update.yml` (the skeleton's) does this by itself every day for a newer kit of the same major version: it syncs it, bumps the patch version, runs `npm test` and publishes only if it passes.

The costumes' anchors are in `app.json` `costume`; after changing them or the mascot, look at the contact sheet:
`node kit/tools/costumes.mjs --out /tmp/costumes.png` (every season and pose, light and dark).

## Images
```bash
npm run icons    # icons/ and docs/mascot.svg from mascot.js (--svg-only skips the PNGs)
npm run og       # icons/og.png, the link preview, from <title> and og:description
npm run shots    # docs/phones.png: screenshots at 390×844, framed (scripts/frame.mjs)
npm run speech   # records Sello's Spanish lines again after one changes (Piper; npm test fails until it is done)
```


