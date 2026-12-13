"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";

const SoundContext = createContext<{
  enabled: boolean;
  /** True while sound is on but the browser still keeps audio locked (until the first tap, click or key press). */
  locked: boolean;
  toggle: () => void;
  playNote: (frequency: number, click: boolean) => void;
  playKey: (key: number, volume: number, deep?: boolean) => void;
  playShuffle: (words: number, startDelay: number, revealSpan: number) => void;
  /** Opens audio and resolves once its clock is really moving (or soon after, if the browser keeps it locked). */
  prepareSound: () => Promise<void>;
  /** Plays the greeting note; returns false when the browser still keeps audio locked, so nothing was heard. */
  playGreeting: (step: number, total: number) => boolean;
}>({
  enabled: true,
  locked: false,
  toggle: () => {},
  playNote: () => {},
  playKey: () => {},
  playShuffle: () => {},
  prepareSound: () => Promise.resolve(),
  playGreeting: () => false,
});
const SOUND_KEY = "katalyst-sound";
const SOUND_EVENT = "katalyst-sound-change";
/** Gestures a browser accepts as permission to start audio (touch devices need the finished tap). */
export const UNLOCK_EVENTS = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchmove", "touchend", "click", "keydown", "keyup", "wheel"] as const;
let memoryPreference = true;

// A stable pseudo-random number in [0, 1) for a given key id.
const seeded = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const hashCode = (code: string) => { let h = 7; for (let i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) % 9973; return h; };
// Pentatonic pitches, so hovering along the nav sounds like a little melody.
const BELLS = [784, 880, 1047, 1175, 1319, 1568];

function getPreference() {
  try { return localStorage.getItem(SOUND_KEY) !== "muted"; }
  catch { return memoryPreference; }
}

function subscribePreference(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(SOUND_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(SOUND_EVENT, listener);
  };
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const enabled = useSyncExternalStore(subscribePreference, getPreference, () => true);
  const audio = useRef<AudioContext | null>(null);
  const enabledRef = useRef(true);
  const lastHover = useRef(0);
  const noise = useRef<AudioBuffer | null>(null);

  const [locked, setLocked] = useState(true);
  // One place that makes the AudioContext, so `locked` always follows its state.
  const makeContext = useCallback(() => {
    const context = new AudioContext();
    const sync = () => setLocked(context.state !== "running");
    context.addEventListener("statechange", sync);
    sync();
    return (audio.current = context);
  }, []);

  // Browsers unlock audio inside a user gesture, including a click on empty space.
  const unlock = useCallback(() => {
    if (!enabledRef.current) return;
    try {
      const context = !audio.current || audio.current.state === "closed" ? makeContext() : audio.current;
      if (context.state === "suspended") void context.resume().catch(() => {});
    } catch { /* Web Audio may not be available. */ }
  }, [makeContext]);

  const play = useCallback(async (click: boolean) => {
    if (!enabledRef.current) return;
    try {
      const context = !audio.current || audio.current.state === "closed"
        ? (click ? makeContext() : null)
        : audio.current;
      if (!context) return;
      if (context.state === "suspended" && click) await context.resume();
      if (!enabledRef.current || context.state !== "running") return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = click ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(click ? 1600 : 920, now);
      oscillator.frequency.exponentialRampToValueAtTime(click ? 180 : 700, now + (click ? 0.035 : 0.06));
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(click ? 0.09 : 0.025, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (click ? 0.05 : 0.085));
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.09);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    } catch { /* Sound is optional on browsers without Web Audio. */ }
  }, [makeContext]);

  const playNote = useCallback((frequency: number, click: boolean) => {
    if (!enabledRef.current) return;
    try {
      const context = !audio.current || audio.current.state === "closed"
        ? (click ? makeContext() : null)
        : audio.current;
      if (!context) return;
      if (context.state === "suspended" && click) void context.resume();
      if (!enabledRef.current || context.state !== "running") return;
      const now = context.currentTime;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(click ? 0.16 : 0.07, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (click ? 0.55 : 0.35));
      gain.connect(context.destination);
      [1, 2, 3].forEach((partial, index) => {
        const oscillator = context.createOscillator();
        const partialGain = context.createGain();
        partialGain.gain.value = 1 / (index + 1.6);
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(frequency * partial, now);
        oscillator.connect(partialGain);
        partialGain.connect(gain);
        oscillator.start(now);
        oscillator.stop(now + (click ? 0.6 : 0.4));
        oscillator.onended = () => { oscillator.disconnect(); partialGain.disconnect(); };
      });
    } catch { /* Sound is optional on browsers without Web Audio. */ }
  }, [makeContext]);

  const running = useCallback(() => {
    const context = audio.current;
    return enabledRef.current && context && context.state === "running" ? context : null;
  }, []);

  const noiseBuffer = useCallback((context: AudioContext) => {
    if (!noise.current || noise.current.sampleRate !== context.sampleRate) {
      const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.3), context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.current = buffer;
    }
    return noise.current;
  }, []);

  /** A short burst of filtered noise: the building block of clicks, ticks and swishes. */
  const burst = useCallback((context: AudioContext, at: number, { freq, to, q = 1, type = "bandpass", gain, attack = 0.002, duration, out }: { freq: number; to?: number; q?: number; type?: BiquadFilterType; gain: number; attack?: number; duration: number; out?: AudioNode }) => {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = noiseBuffer(context);
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, at);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.linearRampToValueAtTime(gain, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(envelope).connect(out ?? context.destination);
    source.start(at, Math.random() * 0.15, duration + 0.02);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
  }, [noiseBuffer]);

  const thock = useCallback((context: AudioContext, at: number, freq: number, gain: number, decay: number, out?: AudioNode) => {
    const body = context.createOscillator();
    const envelope = context.createGain();
    body.type = "sine";
    body.frequency.setValueAtTime(freq, at);
    body.frequency.exponentialRampToValueAtTime(freq * 0.45, at + decay);
    envelope.gain.setValueAtTime(gain, at);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    body.connect(envelope).connect(out ?? context.destination);
    body.start(at);
    body.stop(at + decay + 0.01);
    body.onended = () => { body.disconnect(); envelope.disconnect(); };
  }, []);

  // Key clicks share one volume bus, so they can fade down while something else (the archetype shuffle) speaks.
  const keys = useRef<{ context: AudioContext; bus: GainNode } | null>(null);
  const keyBus = useCallback((context: AudioContext) => {
    if (keys.current?.context !== context) {
      const bus = context.createGain();
      bus.connect(context.destination);
      keys.current = { context, bus };
    }
    return keys.current.bus;
  }, []);

  // A mechanical switch. Every key id maps to its own switch: linear "thock", tactile "bump" or clicky "blue",
  // each with its own pitch, brightness and decay — so no two keys sound the same. A softer release follows.
  const playKey = useCallback((key: number, volume: number, deep = false) => {
    const context = running();
    if (!context) return;
    const out = keyBus(context);
    const now = context.currentTime;
    const r1 = seeded(key), r2 = seeded(key + 101), r3 = seeded(key + 202);
    const kind = deep ? 3 : Math.floor(r1 * 3);
    const tune = 0.8 + r2 * 0.45;
    const level = Math.min(1, Math.max(0.05, volume));
    if (kind === 3) { // stabilised keys (space, enter, backspace): a lower, rounder clack
      burst(context, now, { freq: 1500 * tune, q: 0.7, gain: 0.22 * level, duration: 0.03, out });
      thock(context, now, 150 * tune, 0.3 * level, 0.11, out);
      burst(context, now + 0.045, { freq: 900 * tune, q: 1.2, gain: 0.07 * level, duration: 0.04, out });
    } else if (kind === 2) { // clicky
      burst(context, now, { freq: 3800 * tune, q: 2.2, gain: 0.34 * level, duration: 0.022, out });
      burst(context, now + 0.006, { freq: 5400 * tune, q: 3, gain: 0.14 * level, duration: 0.016, out });
      thock(context, now, 240 * tune, 0.16 * level, 0.055, out);
    } else if (kind === 1) { // tactile
      burst(context, now, { freq: 2600 * tune, q: 1.1, gain: 0.26 * level, duration: 0.03, out });
      thock(context, now + 0.004, 200 * tune, 0.22 * level, 0.075, out);
    } else { // linear
      burst(context, now, { freq: 1900 * tune, q: 0.8, gain: 0.2 * level, duration: 0.028, out });
      thock(context, now, 170 * tune, 0.3 * level, 0.09, out);
    }
    // key release: a quick, quiet upstroke
    burst(context, now + 0.07 + r3 * 0.02, { freq: 3200 * tune, q: 1.4, gain: 0.07 * level, duration: 0.014, out });
  }, [running, burst, thock, keyBus]);

  // The archetype shuffle: a quick riffle, then a soft rising blip as each word decodes, and a two-note chime
  // when the line settles. Key clicks fade down while it plays and fade back in after.
  const playShuffle = useCallback((words: number, startDelay: number, revealSpan: number) => {
    const context = running();
    if (!context) return;
    const now = context.currentTime;
    const count = Math.max(1, words);
    const step = revealSpan / Math.max(1, count - 1);
    const end = now + startDelay + (count - 1) * step + 0.1;

    const bus = keyBus(context).gain;
    bus.cancelScheduledValues(now);
    bus.setValueAtTime(bus.value, now);
    bus.setValueAtTime(bus.value, now + 0.06); // let the return key's own clack through
    bus.linearRampToValueAtTime(0.12, now + 0.3);
    bus.setValueAtTime(0.12, end + 0.15);
    bus.linearRampToValueAtTime(1, end + 1.1);

    const out = context.createGain();
    out.gain.value = 0.9;
    out.connect(context.destination);

    // riffle: a fast burst of tiny clicks that slows down, over an airy swish
    burst(context, now + 0.02, { freq: 900, to: 5200, q: 0.6, gain: 0.07, attack: 0.04, duration: 0.3, out });
    for (let i = 0, t = 0.02; i < 12; i++, t += 0.014 + i * 0.0035) {
      burst(context, now + t, { freq: 3000 + Math.random() * 3500, q: 2.4, gain: 0.05 + Math.random() * 0.03, duration: 0.01, out });
    }

    // one blip per word, climbing a pentatonic scale
    const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
    for (let i = 0; i < count; i++) {
      const at = now + startDelay + i * step;
      const freq = SCALE[Math.round((i / Math.max(1, count - 1)) * (SCALE.length - 1))];
      const tone = context.createOscillator();
      const env = context.createGain();
      tone.type = "triangle";
      tone.frequency.setValueAtTime(freq * 1.5, at);
      tone.frequency.exponentialRampToValueAtTime(freq, at + 0.03);
      env.gain.setValueAtTime(0.0001, at);
      env.gain.linearRampToValueAtTime(0.05, at + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      tone.connect(env).connect(out);
      tone.start(at);
      tone.stop(at + 0.1);
      tone.onended = () => { tone.disconnect(); env.disconnect(); };
      burst(context, at, { freq: 5200, q: 2, gain: 0.025, duration: 0.012, out });
    }

    // the line settles: a soft two-note chime
    [[1047, 0], [1568, 0.09]].forEach(([freq, delay]) => {
      const at = end + delay;
      const env = context.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(0.09, at + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
      env.connect(out);
      [[1, 1], [2.76, 0.3], [5.4, 0.1]].forEach(([ratio, level]) => {
        const partial = context.createOscillator();
        const partialGain = context.createGain();
        partial.type = "sine";
        partial.frequency.value = freq * ratio;
        partialGain.gain.value = level;
        partial.connect(partialGain).connect(env);
        partial.start(at);
        partial.stop(at + 1.15);
        partial.onended = () => { partial.disconnect(); partialGain.disconnect(); };
      });
    });
    window.setTimeout(() => out.disconnect(), (end - now + 1.5) * 1000);
  }, [running, burst, keyBus]);

  // A freshly opened AudioContext can say "running" while the output device is still waking up: its clock stays at 0
  // and anything scheduled then is lost. Waiting for the clock to move is what lets the first greetings be heard.
  const prepareSound = useCallback(() => new Promise<void>((resolve) => {
    if (!getPreference()) return resolve();
    try {
      if (!audio.current || audio.current.state === "closed") makeContext();
      void audio.current?.resume().catch(() => {});
    } catch { return resolve(); }
    const started = performance.now();
    const check = () => {
      const context = audio.current;
      const waited = performance.now() - started;
      const ready = context?.state === "running" && context.currentTime > 0.1;
      const locked = context?.state !== "running" && waited > 400;
      if (ready || locked || waited > 2000) resolve();
      else window.setTimeout(check, 40);
    };
    check();
  }), [makeContext]);

  // The loading screen: each greeting gets a soft glassy note, climbing a pentatonic scale across the sequence,
  // with a little shimmer of air. The last one lands as a two-note chime.
  const playGreeting = useCallback((step: number, total: number) => {
    // Nothing has been clicked yet on a fresh visit, so the browser may keep audio locked: still try to open it
    // (it works when the browser already trusts the site), and stay quiet until it is running.
    if (!getPreference()) return false;
    if (enabledRef.current && (!audio.current || audio.current.state === "closed")) {
      try { makeContext(); } catch { /* Web Audio may not be available. */ }
    }
    if (enabledRef.current && audio.current?.state === "suspended") void audio.current.resume().catch(() => {});
    const context = running();
    if (!context) return false;
    const now = context.currentTime;
    const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
    const freq = 330 * PENTATONIC[step % 5] * 2 ** Math.floor(step / 5);
    const last = step === total - 1;
    const notes: Array<[number, number]> = last ? [[freq, 0], [freq * 1.5, 0.11]] : [[freq, 0]];
    const out = context.createGain();
    out.gain.value = 1;
    out.connect(context.destination);
    notes.forEach(([note, delay]) => {
      const at = now + delay;
      const env = context.createGain();
      const decay = last ? 1.3 : 0.55;
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(last ? 0.16 : 0.14, at + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      env.connect(out);
      [[1, 1], [2.76, 0.22], [5.4, 0.08]].forEach(([ratio, level]) => {
        const partial = context.createOscillator();
        const partialGain = context.createGain();
        partial.type = "sine";
        partial.frequency.value = note * ratio;
        partialGain.gain.value = level;
        partial.connect(partialGain).connect(env);
        partial.start(at);
        partial.stop(at + decay + 0.05);
        partial.onended = () => { partial.disconnect(); partialGain.disconnect(); };
      });
    });
    // the shine: a quick rising sparkle of air under the note
    burst(context, now, { freq: 3500, to: 9000, q: 0.8, gain: last ? 0.05 : 0.03, attack: 0.05, duration: 0.28, out });
    window.setTimeout(() => out.disconnect(), last ? 1700 : 900);
    return true;
  }, [running, burst, makeContext]);

  const playTick = useCallback((volume: number) => {
    const context = running();
    if (!context) return;
    const now = context.currentTime;
    burst(context, now, { freq: 4200, q: 1.8, gain: 0.05 * volume, duration: 0.014 });
    thock(context, now, 700, 0.018 * volume, 0.02);
  }, [running, burst, thock]);

  const playScroll = useCallback((direction: 1 | -1) => {
    const context = running();
    if (!context) return;
    const now = context.currentTime;
    burst(context, now, { freq: direction > 0 ? 1500 : 2400, q: 1.3, gain: 0.05, duration: 0.026 });
    thock(context, now, direction > 0 ? 260 : 340, 0.035, 0.035);
  }, [running, burst, thock]);

  const playSwipe = useCallback((direction: 1 | -1) => {
    const context = running();
    if (!context) return;
    const now = context.currentTime;
    burst(context, now, { freq: direction > 0 ? 500 : 3200, to: direction > 0 ? 3200 : 500, q: 0.9, gain: 0.09, attack: 0.05, duration: 0.2 });
    burst(context, now + 0.01, { freq: 6000, type: "highpass", q: 0.5, gain: 0.025, attack: 0.06, duration: 0.18 });
  }, [running, burst]);

  // A small bell: a bright strike plus inharmonic partials that ring out and fade.
  const playBell = useCallback((frequency: number) => {
    const context = running();
    if (!context) return;
    const now = context.currentTime;
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.16, now + 0.004);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
    master.connect(context.destination);
    [[1, 1, 1.2], [2.76, 0.45, 0.7], [5.4, 0.22, 0.4], [8.93, 0.1, 0.22]].forEach(([ratio, level, decay]) => {
      const oscillator = context.createOscillator();
      const partial = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency * ratio;
      partial.gain.setValueAtTime(level, now);
      partial.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      oscillator.connect(partial).connect(master);
      oscillator.start(now);
      oscillator.stop(now + decay + 0.05);
      oscillator.onended = () => { oscillator.disconnect(); partial.disconnect(); };
    });
    burst(context, now, { freq: 6000, q: 1.5, gain: 0.04, duration: 0.012 });
    setTimeout(() => master.disconnect(), 1500);
  }, [running, burst]);

  // Paper: a swish of air, a crinkle of tiny clicks and a soft flap when the page lands. "open"/"close" add a cover thud.
  const playPaper = useCallback((kind: "page" | "open" | "close") => {
    const context = running();
    if (!context) return;
    const now = context.currentTime;
    if (kind !== "page") thock(context, now, 110, 0.32, 0.16);
    const lead = kind === "page" ? 0 : 0.03;
    burst(context, now + lead, { freq: 700, to: 4600, q: 0.7, gain: 0.12, attack: 0.09, duration: 0.34 });
    burst(context, now + lead, { freq: 7000, type: "highpass", q: 0.4, gain: 0.04, attack: 0.1, duration: 0.3 });
    for (let i = 0; i < 6; i++) burst(context, now + lead + 0.05 + Math.random() * 0.26, { freq: 2500 + Math.random() * 4000, q: 2, gain: 0.025 + Math.random() * 0.03, duration: 0.012 });
    // glossy stock: a crisp snap as the page flexes, then the flap and a low settle
    burst(context, now + lead + 0.12, { freq: 3800, q: 3, gain: 0.07, duration: 0.01 });
    burst(context, now + lead + 0.17, { freq: 5200, q: 3, gain: 0.05, duration: 0.01 });
    burst(context, now + lead, { freq: 260, to: 900, q: 0.8, gain: 0.07, attack: 0.1, duration: 0.3 });
    burst(context, now + lead + 0.36, { freq: 1200, q: 0.8, gain: 0.09, duration: 0.06 });
    thock(context, now + lead + 0.36, 190, 0.05, 0.05);
  }, [running, burst, thock]);

  const toggle = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    memoryPreference = next;
    try { localStorage.setItem(SOUND_KEY, next ? "on" : "muted"); } catch { /* Keep the preference for this visit when storage is unavailable. */ }
    window.dispatchEvent(new Event(SOUND_EVENT));
    if (next) { unlock(); void play(true); }
    else if (audio.current?.state === "running") void audio.current.suspend().catch(() => {});
  }, [play, unlock]);

  useEffect(() => {
    const selector = 'a, button, input, select, textarea, label, summary, [role="button"], [role="tab"], [data-hover-sound]';
    const target = (event: Event) => event.target instanceof Element ? event.target.closest(selector) : null;
    const hover = (event: PointerEvent) => {
      if (event.pointerType === "touch" || quiet()) return;
      const element = target(event);
      if (!element || element.matches(":disabled") || element.matches("[data-sound-toggle], [data-key-sound]") || (event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) return;
      if (performance.now() - lastHover.current < 60) return;
      lastHover.current = performance.now();
      const link = element.closest(".nav-fx");
      if (link) playBell(BELLS[hashCode(link.getAttribute("href") ?? "") % BELLS.length]);
      else playTick(0.9);
    };
    const click = (event: MouseEvent) => {
      const element = target(event);
      if (element && !element.matches(":disabled, [data-sound-toggle], [data-key-sound]")) void play(true);
    };

    // Zooming the page moves things under the pointer and shifts the scroll position: none of that should make a noise.
    let quietUntil = 0;
    const hush = () => { quietUntil = performance.now() + 600; };
    const quiet = () => performance.now() < quietUntil;
    const zoomWheel = (event: WheelEvent) => { if (event.ctrlKey || event.metaKey) hush(); };
    const pinch = (event: TouchEvent) => { if (event.touches.length > 1) hush(); };

    // Typing makes no sound by itself: only the on-screen keyboards (toolkit, hero keycaps, the 75% board) click,
    // and each of them presses the key that matches the physical one. Zooming (Ctrl/⌘ with +, −, 0) hushes scroll ticks.
    const typing = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && ["=", "+", "-", "_", "0"].includes(event.key)) hush();
    };

    // Every scroll — wheel, touch, keyboard, drag — ticks once per stretch of travel; down is lower than up.
    const scrollPos = new WeakMap<object, { x: number; y: number }>();
    let travelY = 0, travelX = 0, lastScrollSound = 0, lastSwipe = 0;
    const scroll = (event: Event) => {
      const node = event.target;
      const element = node instanceof Element ? node : null;
      const x = element ? element.scrollLeft : window.scrollX;
      const y = element ? element.scrollTop : window.scrollY;
      const key = element ?? window;
      const previous = scrollPos.get(key);
      scrollPos.set(key, { x, y });
      if (!previous) return;
      if (quiet()) { travelX = travelY = 0; return; }
      travelY += y - previous.y;
      travelX += x - previous.x;
      const now = performance.now();
      if (Math.abs(travelX) > 140 && now - lastSwipe > 220) {
        playSwipe(travelX > 0 ? 1 : -1);
        lastSwipe = now; travelX = 0;
      }
      if (Math.abs(travelY) > 90 && now - lastScrollSound > 70) {
        playScroll(travelY > 0 ? 1 : -1);
        lastScrollSound = now; travelY = 0;
      }
      if (Math.abs(travelY) > 600) travelY = 0;
    };

    // A horizontal swipe or drag (touch or mouse) whooshes in the direction it travels.
    let start: { x: number; y: number; time: number } | null = null;
    let last = { x: 0, y: 0 };
    const down = (event: PointerEvent) => { start = { x: event.clientX, y: event.clientY, time: performance.now() }; last = { x: event.clientX, y: event.clientY }; };
    const move = (event: PointerEvent) => { if (start) last = { x: event.clientX, y: event.clientY }; };
    const up = () => {
      if (!start) return;
      const dx = last.x - start.x, dy = last.y - start.y;
      const now = performance.now();
      if (!quiet() && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4 && now - start.time < 900 && now - lastSwipe > 220) {
        playSwipe(dx < 0 ? 1 : -1);
        lastSwipe = now;
      }
      start = null;
    };

    const paper = (event: Event) => playPaper((event as CustomEvent<"page" | "open" | "close">).detail ?? "page");
    window.addEventListener("katalyst-paper", paper);
    window.addEventListener("wheel", zoomWheel, { capture: true, passive: true });
    window.addEventListener("resize", hush);
    document.addEventListener("touchstart", pinch, { capture: true, passive: true });
    document.addEventListener("touchmove", pinch, { capture: true, passive: true });
    // iOS and Android only count a finished tap (touchend / click) as permission to play sound.
    UNLOCK_EVENTS.forEach((name) => document.addEventListener(name, unlock, { capture: true, passive: true }));
    document.addEventListener("pointerover", hover);
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", typing, true);
    document.addEventListener("scroll", scroll, { capture: true, passive: true });
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointermove", move, { capture: true, passive: true });
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("katalyst-paper", paper);
      window.removeEventListener("wheel", zoomWheel, true);
      window.removeEventListener("resize", hush);
      document.removeEventListener("touchstart", pinch, true);
      document.removeEventListener("touchmove", pinch, true);
      UNLOCK_EVENTS.forEach((name) => document.removeEventListener(name, unlock, true));
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", typing, true);
      document.removeEventListener("scroll", scroll, true);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
    };
  }, [play, playTick, playBell, playScroll, playSwipe, playPaper, unlock]);

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled && audio.current?.state === "running") void audio.current.suspend().catch(() => {});
  }, [enabled]);

  useEffect(() => () => { void audio.current?.close().catch(() => {}); }, []);
  return <SoundContext.Provider value={{ enabled, locked: locked && enabled, toggle, playNote, playKey, playShuffle, prepareSound, playGreeting }}>{children}</SoundContext.Provider>;
}

export function useSound() {
  return useContext(SoundContext);
}

export function SoundToggle() {
  const { enabled, toggle } = useContext(SoundContext);
  return (
    <button type="button" data-sound-toggle aria-label={enabled ? "Mute interface sounds" : "Enable interface sounds"} aria-pressed={enabled} title={enabled ? "Sound on" : "Sound off"} onClick={toggle}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-brand">
      {enabled ? <Volume2 className="size-[18px]" /> : <VolumeX className="size-[18px]" />}
    </button>
  );
}
