"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  return audioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startTimeOffset: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  endFreq?: number
) {
  const now = ctx.currentTime + startTimeOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playTone(
  freq: number,
  startTimeOffset: number,
  duration: number,
  type: OscillatorType = "sine",
  volume = 0.14,
  endFreq?: number
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    // iOS Safari requires resume() inside user gesture before scheduling tones
    ctx
      .resume()
      .then(() => {
        scheduleTone(ctx, freq, startTimeOffset, duration, type, volume, endFreq);
      })
      .catch(() => {});
    return;
  }

  scheduleTone(ctx, freq, startTimeOffset, duration, type, volume, endFreq);
}

export const soundEffects = {
  unlock() {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  },
  correct(muted: boolean) {
    if (muted) return;
    playTone(523.25, 0, 0.14, "triangle", 0.15); // C5
    playTone(659.25, 0.08, 0.16, "triangle", 0.15); // E5
    playTone(783.99, 0.16, 0.24, "sine", 0.16); // G5
  },
  wrong(muted: boolean) {
    if (muted) return;
    playTone(220, 0, 0.16, "sawtooth", 0.09, 175);
    playTone(175, 0.12, 0.2, "sawtooth", 0.08, 140);
  },
  flip(muted: boolean) {
    if (muted) return;
    playTone(520, 0, 0.07, "sine", 0.09, 780);
  },
  snap(muted: boolean) {
    if (muted) return;
    playTone(680, 0, 0.06, "triangle", 0.11, 920);
  },
  fanfare(muted: boolean) {
    if (muted) return;
    playTone(523.25, 0, 0.13, "triangle", 0.15); // C5
    playTone(659.25, 0.1, 0.13, "triangle", 0.15); // E5
    playTone(783.99, 0.2, 0.14, "triangle", 0.16); // G5
    playTone(1046.5, 0.31, 0.38, "sine", 0.18); // C6
  },
};
