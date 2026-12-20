// The advisors speak their lines out loud with the voices built into the computer (the browser's
// speech synthesis), so nothing is downloaded or sent anywhere. Each seat keeps one voice for the
// whole council. Where a language has a single voice (Hebrew on a Mac has only Carmit), the seats
// tell themselves apart by pitch and pace instead.

const NOVELTY = /bad news|good news|bahh|bells|boing|bubbles|cellos|wobble|jester|organ|superstar|whisper|zarvox|trinoids|albert|hysterical|junior|ralph|grandma|grandpa|deranged|pipe organ|fred/i;
const PITCH = [1, 0.78, 1.18, 0.9, 1.3, 0.7, 1.08, 0.84, 1.24];
const PACE = [1, 0.96, 1.05, 0.98, 1.04, 0.94, 1.02, 0.97, 1.06];
const MOUTH = ["open", "mid", "open", "base", "mid"];

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
export const sound = {
  supported: Boolean(synth),
  on: localStorage.getItem("roast-room-sound") !== "off",
  blocked: false, // the browser refuses to talk until someone clicks the page once
  voices: [],
  current: null,
};

export function initVoices() {
  if (!synth) return;
  const load = () => { sound.voices = synth.getVoices(); };
  load();
  synth.addEventListener?.("voiceschanged", load);
}

export function setSound(on) {
  sound.on = on;
  sound.blocked = false;
  localStorage.setItem("roast-room-sound", on ? "on" : "off");
  if (!on) stopSpeech();
}

export function stopSpeech() {
  if (!synth) return;
  synth.cancel();
  sound.current?.done();
}

/** The voices for a language, best first: enhanced and premium voices, then the rest, no novelty voices. */
function pool(lang) {
  const all = sound.voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang === "he" ? "he" : "en") || (lang === "he" && /^iw/i.test(v.lang)));
  const real = all.filter((v) => !NOVELTY.test(v.name));
  const rank = (v) => (/premium/i.test(v.name) ? 0 : /enhanced/i.test(v.name) ? 1 : /google/i.test(v.name) ? 2 : 3);
  const seen = new Set();
  return real.sort((a, b) => rank(a) - rank(b)).filter((v) => !seen.has(v.name) && seen.add(v.name));
}

export const hasVoice = (lang) => pool(lang).length > 0;

/** The same seat always gets the same voice, pitch and pace in a council. */
function profile(index, lang) {
  const voices = pool(lang);
  if (!voices.length) return null;
  const i = Math.max(0, index);
  if (voices.length >= 3) return { voice: voices[i % voices.length], pitch: 1, rate: PACE[i % PACE.length] };
  return { voice: voices[i % voices.length], pitch: PITCH[i % PITCH.length], rate: PACE[i % PACE.length] };
}

/**
 * Say a line out loud. Lights each word as it is spoken (spans, in order) and moves the mouth
 * with setShape while the voice talks. Resolves when the line is done, skipped or refused.
 */
export function sayAloud({ text, index, lang, speed = 1, spans = [], setShape = () => {} }) {
  return new Promise((resolve) => {
    const prof = synth && profile(index, lang);
    if (!prof) return resolve(false);
    const u = new SpeechSynthesisUtterance(text);
    u.voice = prof.voice;
    u.lang = prof.voice.lang;
    u.pitch = prof.pitch;
    u.rate = Math.min(2.6, prof.rate * (speed > 1 ? 1 + (speed - 1) * 0.6 : 1));

    // where each word starts, so a boundary event can light the words up to it
    const starts = [];
    let pos = 0;
    for (const s of spans) { const at = text.indexOf(s.textContent, pos); starts.push(at < 0 ? pos : at); pos = (at < 0 ? pos : at) + s.textContent.length; }
    let lit = 0, heard = false, finished = false;
    const light = (n) => { for (; lit < Math.min(n, spans.length); lit++) spans[lit].classList.add("on"); };
    u.onboundary = (e) => {
      if (e.name && e.name !== "word") return;
      heard = true;
      const next = starts.findIndex((s) => s > e.charIndex);
      light(next === -1 ? spans.length : next);
    };
    // voices that send no word events still light the words, by how far the line should be
    const t0 = performance.now();
    const expect = Math.max(800, (text.length / (13 * u.rate)) * 1000);
    let m = 0;
    const tick = setInterval(() => {
      setShape(MOUTH[m++ % MOUTH.length]);
      if (!heard) light(Math.ceil((spans.length * (performance.now() - t0)) / expect));
    }, 115);
    const done = (ok = true) => {
      if (finished) return;
      finished = true;
      clearInterval(tick);
      setShape("base");
      light(spans.length);
      if (sound.current?.u === u) sound.current = null;
      resolve(ok);
    };
    u.onend = () => done(true);
    u.onerror = (e) => { if (e.error === "not-allowed") sound.blocked = true; done(false); };
    sound.current = { u, done: () => done(false) };
    synth.speak(u);
    // a voice that never starts (blocked, or no audio device) must not stall the council
    setTimeout(() => { if (!synth.speaking && !synth.pending && !finished) { sound.blocked = !heard; done(false); } }, 2500);
  });
}
