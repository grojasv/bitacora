/* Bitácora sounds: the kit's sound identity (kit/sound.js: Sello's jingle and the shared palette in a soft timbre, from app.json
 * "sound"), one sound of the app's own (the stamp's thump on the desk), and the mascot's voice (kit/speech.js: recorded lines, and
 * the phone's voice for the rest). One mute silences all of it, and the vibration that comes with the kit's sounds.
 * A calm journal, so moments only: the jingle when Sello is tapped; success when a journal, a leg or a stay is saved and when the
 * last stamp completes a trip; the thump when a stamp lands. Every other tap is silent. One AudioContext for both, made on the first tap.
 * Sound.play('jingle'), Sound.speak(text, lang), Sound.muted, Sound.setMuted(true). */
(function () {
  'use strict';
  const KEY = 'bitacora.mute'; // the app's storage prefix (App.ID), written out: this file loads first
  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'true'; } catch { /* private mode */ }
  const Kit = window.Kit;

  // The AudioContext, shared with the kit (it creates it through `context` at the first tap, and resumes it there).
  let ctx = null, master = null;
  function audio() {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);
    }
    return ctx;
  }
  Kit?.sound?.start({ muted: () => muted, context: () => audio() });

  // The app's own sound: the stamp's thump, a low knock on the desk. Part of Sello's character, so it stays the app's.
  function tone({ f = 440, f2, type = 'sine', t = 0, d = 0.15, g = 0.12 }) {
    const c = ctx, s = c.currentTime + 0.01 + t;
    const o = c.createOscillator(), a = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, s);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
    a.gain.setValueAtTime(0.0001, s);
    a.gain.exponentialRampToValueAtTime(g, s + 0.015);
    a.gain.exponentialRampToValueAtTime(0.0001, s + d);
    o.connect(a); a.connect(master);
    o.start(s); o.stop(s + d + 0.03);
  }
  const OWN = {
    stamp() { tone({ f: 150, f2: 55, d: 0.16, g: 0.3, type: 'triangle' }); tone({ f: 620, f2: 180, d: 0.05, g: 0.06, type: 'square' }); tone({ f: 90, f2: 60, t: 0.09, d: 0.1, g: 0.12 }); return 220; },
  };
  function own(name) {
    if (muted || !ctx) return 0; // never while muted, nor before the first tap (the kit makes the context there)
    if (ctx.state === 'suspended') ctx.resume();
    return OWN[name]();
  }

  // The kit's modules ask for older names: the secret (five taps) 'tada', the party 'chime'. Backup's 'pop' (a button) and
  // 'oops' stay silent: a calm journal says what went wrong in words.
  const ALIAS = { tada: 'success', chime: 'jingle', pop: null, oops: null, error: null };

  // The voice is the kit's (kit/speech.js): a recorded clip when the line has one, else the phone's best voice.
  const Speech = Kit?.speech;
  const talk = (on) => document.body.classList.toggle('talking', on);
  Speech?.start({ id: KEY.slice(0, -'.mute'.length), onStart: () => talk(true), onEnd: () => talk(false) });
  let pending = 0;
  // A line waits for a kit sound that is still playing (the jingle), so the voice never talks over it.
  function speak(text, lang) {
    if (muted || !text) return;
    clearTimeout(pending);
    const go = () => Speech?.say(text, { lang }).catch(() => talk(false));
    const wait = Kit?.sound?.left?.() || 0;
    if (wait) pending = setTimeout(go, wait); else go();
  }

  window.Sound = {
    speak,
    get muted() { return muted; },
    setMuted(v) {
      muted = !!v;
      try { localStorage.setItem(KEY, JSON.stringify(muted)); } catch { /* private mode */ }
      if (muted) { clearTimeout(pending); Speech?.stop(); Kit?.sound?.stop(); }
    },
    // → how long the sound lasts, in ms (0 when nothing plays)
    play(name, opts) {
      try {
        if (OWN[name]) return own(name);
        const n = name in ALIAS ? ALIAS[name] : name;
        return n ? Kit?.sound?.play(n, opts) || 0 : 0;
      } catch { return 0; }
    },
  };
})();
