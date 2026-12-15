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

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export function speakEnglish(text: string, muted: boolean, forcePlay = false): void {
  if (muted && !forcePlay) return;
  if (!text.trim()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.94;
    utterance.pitch = 1.0;

    const voices = synth.getVoices();
    const preferred =
      voices.find((v) => v.lang === 'en-US' && /natural|google|samantha|aria|jenny/i.test(v.name)) ||
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang.startsWith('en-'));

    if (preferred) {
      utterance.voice = preferred;
    }

    synth.speak(utterance);
  } catch {
    // Ignore Web Speech errors
  }
}
