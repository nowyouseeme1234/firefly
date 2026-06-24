"use client";

import type { SoundCue } from "@/types/game";

// ============================================================================
// Lightweight synthesized sound effects via Web Audio API.
// No audio files to download or host — every cue is generated from oscillator
// tones at runtime. Keeps the project dependency-free and instantly loadable.
//
// Design note: earlier versions of this file kept one shared AudioContext
// alive for the whole session. In dev mode, Turbopack's hot-reload can
// replace this module (resetting the module-level variable to a fresh
// `null`) while the *old* AudioContext instance is still alive and being
// managed by the browser's own internal scheduler. That orphaned context
// would then have its state flipped by the browser (auto-suspend on tab
// blur, etc.) independently of anything our code does, and any leftover
// reference to it would throw "Cannot resume/suspend a closed AudioContext"
// — even though our code never explicitly called those methods.
//
// The fix: don't keep a context alive across cue boundaries at all. Each
// call to playSound() creates its own short-lived AudioContext, plays its
// tones, and closes itself a moment after the last tone finishes. There's
// nothing for HMR or backgrounding to orphan, because nothing persists.
// ============================================================================

let isMuted = false;

const getAudioContextClass = (): typeof AudioContext | null => {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext ||
    null
  );
};

interface ToneStep {
  frequency: number;
  startOffset: number; // seconds from cue start
  duration: number; // seconds
  type?: OscillatorType;
  gain?: number;
}

const playTones = (steps: ToneStep[]) => {
  if (isMuted) return;

  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) return;

  let ctx: AudioContext;
  try {
    ctx = new AudioCtx();
  } catch {
    return; // some environments (e.g. certain privacy modes) block creation
  }

  // Safely attempt to start the context. Browsers that require a user
  // gesture before audio will leave this suspended — that's fine, the
  // scheduled tones just won't be audible until a future gesture, and we
  // still clean up correctly either way.
  try {
    void ctx.resume();
  } catch {
    /* ignore — context will simply stay suspended/silent */
  }

  const now = ctx.currentTime;
  let latestEnd = now;

  steps.forEach((step) => {
    try {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = step.type ?? "sine";
      osc.frequency.value = step.frequency;

      const startAt = now + step.startOffset;
      const endAt = startAt + step.duration;
      const peakGain = step.gain ?? 0.15;

      gainNode.gain.setValueAtTime(0, startAt);
      gainNode.gain.linearRampToValueAtTime(peakGain, startAt + 0.015);
      gainNode.gain.exponentialRampToValueAtTime(0.001, endAt);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(startAt);
      osc.stop(endAt + 0.05);

      latestEnd = Math.max(latestEnd, endAt + 0.05);
    } catch {
      // skip this individual tone rather than aborting the whole cue
    }
  });

  // Close the context shortly after the last scheduled tone ends, so there
  // is nothing left alive for a future hot-reload or tab-blur event to
  // operate on. remainingMs is in real wall-clock time, not audio-context
  // time, hence converting the remaining duration to milliseconds.
  const remainingMs = Math.max(0, (latestEnd - now) * 1000) + 100;
  setTimeout(() => {
    if (ctx.state !== "closed") {
      ctx.close().catch(() => {
        /* already closed by the browser — fine, that was the goal anyway */
      });
    }
  }, remainingMs);
};

// ----------------------------------------------------------------------------
// Cue definitions — each is a tiny musical phrase tuned to feel encouraging
// (major intervals, ascending pitch) rather than harsh or game-arcade-cheesy.
// ----------------------------------------------------------------------------

const CUES: Record<SoundCue, () => void> = {
  click: () =>
    playTones([{ frequency: 740, startOffset: 0, duration: 0.05, gain: 0.08 }]),

  "objective-complete": () =>
    playTones([
      { frequency: 523.25, startOffset: 0, duration: 0.12, gain: 0.12 }, // C5
      { frequency: 659.25, startOffset: 0.09, duration: 0.16, gain: 0.12 }, // E5
    ]),

  "plot-grow": () =>
    playTones([
      { frequency: 392.0, startOffset: 0, duration: 0.1, gain: 0.1 }, // G4
      { frequency: 523.25, startOffset: 0.08, duration: 0.1, gain: 0.1 }, // C5
      { frequency: 659.25, startOffset: 0.16, duration: 0.18, gain: 0.12 }, // E5
    ]),

  "streak-up": () =>
    playTones([
      { frequency: 587.33, startOffset: 0, duration: 0.1, gain: 0.12 }, // D5
      { frequency: 739.99, startOffset: 0.1, duration: 0.14, gain: 0.13 }, // F#5
    ]),

  "mission-complete": () =>
    playTones([
      { frequency: 523.25, startOffset: 0, duration: 0.12, gain: 0.13 }, // C5
      { frequency: 659.25, startOffset: 0.1, duration: 0.12, gain: 0.13 }, // E5
      { frequency: 783.99, startOffset: 0.2, duration: 0.12, gain: 0.13 }, // G5
      { frequency: 1046.5, startOffset: 0.3, duration: 0.28, gain: 0.14 }, // C6
    ]),

  "level-up": () =>
    playTones([
      { frequency: 392.0, startOffset: 0, duration: 0.1, gain: 0.12 }, // G4
      { frequency: 523.25, startOffset: 0.09, duration: 0.1, gain: 0.12 }, // C5
      { frequency: 659.25, startOffset: 0.18, duration: 0.1, gain: 0.12 }, // E5
      { frequency: 783.99, startOffset: 0.27, duration: 0.1, gain: 0.13 }, // G5
      { frequency: 1046.5, startOffset: 0.36, duration: 0.32, gain: 0.15 }, // C6
    ]),

  "weed-warning": () =>
    playTones([
      { frequency: 311.13, startOffset: 0, duration: 0.16, gain: 0.1, type: "triangle" }, // Eb4
      { frequency: 261.63, startOffset: 0.14, duration: 0.22, gain: 0.1, type: "triangle" }, // C4
    ]),
};

export const playSound = (cue: SoundCue) => {
  CUES[cue]?.();
};

export const setSoundMuted = (muted: boolean) => {
  isMuted = muted;
};

export const getSoundMuted = () => isMuted;
