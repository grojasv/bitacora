# Phone check: what only a real phone can confirm

`npm test` already runs every screen in an emulated iPhone and Android phone (`scripts/test-phone.mjs`). On a real phone, check:

1. **iPhone, Safari:** Share → Add to Home Screen; the installed app opens full screen, the header clears the notch and the tabs clear the home bar.
2. **Android, Chrome:** the Install button opens Chrome's own install prompt, and the installed app has the right icon and name.
3. **Offline for real:** open a journal, turn on airplane mode, close the app fully, open it again: the journal, its stay's phone number and the photos are there.
4. **Your data:** Export opens the share sheet (save to Files / Drive); Import from that file on a second phone brings back journals, photos and stamps.
5. **Photos:** a note with a photo from the camera (not the gallery) saves, and the photo is upright.
6. **Update:** after a release, the installed app picks it up when brought back from the background, without losing a half-typed form.
7. **Sound and voice:** Sello's thump and voice play after a tap, and the mute button silences both.
8. **Bigger text:** with the phone's text size at its largest, the first page, a journal and a leg are still readable and nothing is cut.
