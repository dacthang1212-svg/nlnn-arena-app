let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

export function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Ignore audio context errors
  }
}

export function playCorrectSfx(muted: boolean, combo = 1): void {
  if (muted) return;
  const semitoneShift = Math.min(7, Math.max(0, combo - 1));
  const base = 523.25 * Math.pow(2, semitoneShift / 12);
  playTone(base, 0.11, 'sine', 0.075, 0);
  playTone(base * 1.25, 0.16, 'triangle', 0.065, 0.065);
}

export function playPopSfx(muted: boolean, combo = 1): void {
  if (muted) return;
  const pitch = 400 + Math.min(240, combo * 32);
  playTone(pitch, 0.07, 'sine', 0.085, 0);
  playTone(pitch * 1.5, 0.12, 'triangle', 0.065, 0.045);
}

export function playWrongSfx(muted: boolean): void {
  if (muted) return;
  playTone(230, 0.12, 'triangle', 0.06, 0);
  playTone(175, 0.18, 'sine', 0.055, 0.08);
}

export function playClickSfx(muted: boolean): void {
  if (muted) return;
  playTone(620, 0.04, 'sine', 0.035, 0);
}

export function playVictorySfx(muted: boolean): void {
  if (muted) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.2, 'sine', 0.07, idx * 0.085);
  });
}

/** Synthesizes a sharp sword slash + metallic ring + deep punch for Critical Hits */
export function playCriticalHitSfx(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // 1. High-passed filtered noise burst (sword air whoosh / blade cut)
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + 0.13);
    filter.Q.value = 1.8;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.14, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.15);

    // 2. Metallic blade ring sweep
    const bladeOsc = ctx.createOscillator();
    const bladeGain = ctx.createGain();
    bladeOsc.type = 'sawtooth';
    bladeOsc.frequency.setValueAtTime(1480, now);
    bladeOsc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
    bladeGain.gain.setValueAtTime(0.065, now);
    bladeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    bladeOsc.connect(bladeGain);
    bladeGain.connect(ctx.destination);
    bladeOsc.start(now);
    bladeOsc.stop(now + 0.16);

    // 3. Resonant sub-impact punch
    const punchOsc = ctx.createOscillator();
    const punchGain = ctx.createGain();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(195, now + 0.02);
    punchOsc.frequency.exponentialRampToValueAtTime(58, now + 0.19);
    punchGain.gain.setValueAtTime(0.16, now + 0.02);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    punchOsc.connect(punchGain);
    punchGain.connect(ctx.destination);
    punchOsc.start(now + 0.02);
    punchOsc.stop(now + 0.22);

    // 4. Crisp heroic harmonic sparkle
    playTone(880, 0.13, 'sine', 0.055, 0.055);
    playTone(1318.5, 0.18, 'triangle', 0.055, 0.095);
  } catch {
    // Ignore audio synthesis errors
  }
}

/** Synthesizes a clean decisive strike for normal correct answers (seconds 6-15) */
export function playSwordHitSfx(muted: boolean, combo = 1): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 440 + Math.min(180, combo * 28);
    osc.frequency.setValueAtTime(base * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(base, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    playTone(base * 1.25, 0.12, 'sine', 0.06, 0.05);
  } catch {
    // Ignore
  }
}

/** Synthesizes a heavy low-frequency Boss counter-attack thud */
export function playBossCounterSfx(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    playTone(130, 0.18, 'triangle', 0.075, 0.05);
  } catch {
    // Ignore
  }
}

/** Synthesizes an uplifting crystalline chime arpeggio for Combo x3 +15 HP heal */
export function playHealSkillSfx(muted: boolean): void {
  if (muted) return;
  const notes = [587.33, 739.99, 880, 1174.66];
  notes.forEach((n, idx) => {
    playTone(n, 0.22, 'sine', 0.065, 0.08 + idx * 0.06);
  });
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

export function speakEnglish(
  text: string,
  muted: boolean,
  forcePlay = false,
  options?: SpeakOptions
): void {
  if (muted && !forcePlay) {
    options?.onEnd?.();
    return;
  }
  if (!text.trim()) {
    options?.onEnd?.();
    return;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = options?.rate ?? 0.94;
    utterance.pitch = 1.0;

    const voices = synth.getVoices();
    const preferred =
      voices.find((v) => v.lang === 'en-US' && /natural|google|samantha|aria|jenny/i.test(v.name)) ||
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang.startsWith('en-'));

    if (preferred) {
      utterance.voice = preferred;
    }

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      options?.onEnd?.();
    };

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = finish;
    utterance.onerror = finish;

    options?.onStart?.();
    synth.speak(utterance);
  } catch {
    options?.onEnd?.();
  }
}

export interface SpeakSegmentOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (errorCode: string) => void;
}

/**
 * Speaks a single English sentence segment with distinct lifecycle callbacks so a caller can
 * distinguish normal completion (`onEnd`), intentional cancellation (`canceled`/`interrupted`),
 * and missing-voice/synthesis errors (`onError`).
 */
export function speakEnglishSegment(text: string, options?: SpeakSegmentOptions): void {
  const clean = text.trim();
  if (!clean) {
    options?.onEnd?.();
    return;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onError?.('unsupported');
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    utterance.rate = options?.rate ?? 1.0;
    utterance.pitch = 1.0;

    const voices = synth.getVoices();
    const preferred =
      voices.find((v) => v.lang === 'en-US' && /natural|google|samantha|aria|jenny/i.test(v.name)) ||
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang.startsWith('en-'));

    if (preferred) {
      utterance.voice = preferred;
    }

    let settled = false;
    utterance.onstart = () => {
      options?.onStart?.();
    };
    utterance.onend = () => {
      if (settled) return;
      settled = true;
      options?.onEnd?.();
    };
    utterance.onerror = (event) => {
      if (settled) return;
      settled = true;
      const errCode = event?.error || 'synthesis-error';
      if (errCode === 'canceled' || errCode === 'interrupted') {
        return;
      }
      options?.onError?.(errCode);
    };

    synth.speak(utterance);
  } catch {
    options?.onError?.('exception');
  }
}

