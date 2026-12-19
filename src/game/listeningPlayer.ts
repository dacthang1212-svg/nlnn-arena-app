import { MockExamQuestion } from './modesEngine';
import { MAX_LISTENING_PLAYS } from './modesEngine';

export const LISTENING_PLAYBACK_RATES = [0.8, 1.0, 1.15] as const;
export type ListeningPlaybackRate = (typeof LISTENING_PLAYBACK_RATES)[number];

export type ListeningPlaybackStatus = 'idle' | 'playing' | 'paused' | 'exhausted';

export interface ListeningPlayerState {
  status: ListeningPlaybackStatus;
  playsUsed: number;
  maxPlays: number;
  currentSegmentIndex: number;
  totalSegments: number;
  rate: ListeningPlaybackRate;
}

const ABBREVIATION_PLACEHOLDERS: ReadonlyArray<[RegExp, string]> = [
  [/\ba\.m\./gi, '__AM__'],
  [/\bp\.m\./gi, '__PM__'],
  [/\bMr\./g, '__MR__'],
  [/\bMrs\./g, '__MRS__'],
  [/\bMs\./g, '__MS__'],
  [/\bDr\./g, '__DR__'],
  [/\bSt\./g, '__ST__'],
  [/\bvs\./gi, '__VS__'],
];

function restoreAbbreviations(text: string): string {
  return text
    .replace(/__AM__/g, 'a.m.')
    .replace(/__PM__/g, 'p.m.')
    .replace(/__MR__/g, 'Mr.')
    .replace(/__MRS__/g, 'Mrs.')
    .replace(/__MS__/g, 'Ms.')
    .replace(/__DR__/g, 'Dr.')
    .replace(/__ST__/g, 'St.')
    .replace(/__VS__/g, 'vs.');
}

/**
 * Splits an English listening script into speakable sentence segments using
 * `.`, `?`, `!`, and newline boundaries while preserving common abbreviations
 * (e.g., a.m., p.m., Mr., Dr.) and decimal numbers.
 */
export function splitListeningScript(script: string): string[] {
  const cleaned = script.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const lines = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const segments: string[] = [];

  for (const line of lines) {
    let protectedLine = line;
    for (const [pattern, token] of ABBREVIATION_PLACEHOLDERS) {
      protectedLine = protectedLine.replace(pattern, token);
    }
    // Protect decimal numbers like 3.5 or 7.5
    protectedLine = protectedLine.replace(/(\d)\.(\d)/g, '$1__DOT__$2');

    // Match sentence chunks ending in ., !, or ? (plus optional closing quote) or trailing text
    const matches = protectedLine.match(/[^.!?]+(?:[.!?]+["'”’]?|$)/g);
    if (!matches) continue;

    for (const raw of matches) {
      const restored = restoreAbbreviations(raw.replace(/__DOT__/g, '.'))
        .replace(/\s+/g, ' ')
        .trim();
      if (restored.length > 0) {
        segments.push(restored);
      }
    }
  }

  return segments.length > 0 ? segments : [cleaned];
}

/**
 * Detects whether all Part I Listening questions share a single audio passage
 * (true for official A1/A2 5-question True/False sets) vs. independent scripts per question.
 */
export function isSharedListeningPassage(questions: readonly MockExamQuestion[]): boolean {
  if (questions.length <= 1) return false;
  const first = questions[0];
  const firstKey = first.audioSetId?.trim() || first.audioScript?.trim() || '';
  if (!firstKey) return false;

  return questions.every((q) => {
    const key = q.audioSetId?.trim() || q.audioScript?.trim() || '';
    return key === firstKey;
  });
}

export function createInitialListeningState(
  totalSegments: number,
  maxPlays = MAX_LISTENING_PLAYS
): ListeningPlayerState {
  return {
    status: 'idle',
    playsUsed: 0,
    maxPlays,
    currentSegmentIndex: 0,
    totalSegments: Math.max(1, totalSegments),
    rate: 1.0,
  };
}

/**
 * Primary Play / Pause / Resume toggle (used by both the main button and [M] shortcut):
 * - Playing -> Paused (preserves currentSegmentIndex, does NOT consume a play)
 * - Paused -> Playing (resumes from exact preserved currentSegmentIndex, does NOT consume a play)
 * - Idle -> Playing (starts a new pass if playsUsed < maxPlays, increments playsUsed)
 * - Exhausted -> No-op
 */
export function toggleListeningPlayPause(state: ListeningPlayerState): {
  nextState: ListeningPlayerState;
  action: 'start' | 'resume' | 'pause' | 'noop';
} {
  if (state.status === 'playing') {
    return {
      nextState: { ...state, status: 'paused' },
      action: 'pause',
    };
  }

  if (state.status === 'paused') {
    return {
      nextState: { ...state, status: 'playing' },
      action: 'resume',
    };
  }

  if (state.status === 'exhausted' || state.playsUsed >= state.maxPlays) {
    return {
      nextState: { ...state, status: 'exhausted' },
      action: 'noop',
    };
  }

  const nextPlaysUsed = Math.min(state.maxPlays, state.playsUsed + 1);
  const clampedIndex = Math.max(0, Math.min(state.totalSegments - 1, state.currentSegmentIndex));
  return {
    nextState: {
      ...state,
      status: 'playing',
      playsUsed: nextPlaysUsed,
      currentSegmentIndex: clampedIndex,
    },
    action: 'start',
  };
}

/**
 * Jumps backward (-1) or forward (+1) by one sentence segment without consuming an extra listen.
 */
export function stepListeningSegment(
  state: ListeningPlayerState,
  delta: -1 | 1
): {
  nextState: ListeningPlayerState;
  shouldSpeak: boolean;
} {
  if (state.status === 'exhausted') {
    return { nextState: state, shouldSpeak: false };
  }

  const target = Math.max(0, Math.min(state.totalSegments - 1, state.currentSegmentIndex + delta));
  if (target === state.currentSegmentIndex) {
    return { nextState: state, shouldSpeak: false };
  }

  return {
    nextState: {
      ...state,
      currentSegmentIndex: target,
    },
    shouldSpeak: state.status === 'playing',
  };
}

/**
 * Updates TTS playback rate (0.8x / 1.0x / 1.15x). If currently playing, instructs the player
 * to restart only the current sentence at the new speed without resetting progress or play count.
 */
export function setListeningRate(
  state: ListeningPlayerState,
  rate: ListeningPlaybackRate
): {
  nextState: ListeningPlayerState;
  shouldRespeak: boolean;
} {
  if (state.rate === rate) {
    return { nextState: state, shouldRespeak: false };
  }
  return {
    nextState: { ...state, rate },
    shouldRespeak: state.status === 'playing',
  };
}

/**
 * Called when the currently spoken sentence finishes naturally.
 * Advances to the next sentence if any remain, or completes the listen pass.
 */
export function advanceListeningSegmentOnEnd(state: ListeningPlayerState): {
  nextState: ListeningPlayerState;
  shouldSpeakNext: boolean;
} {
  if (state.status !== 'playing') {
    return { nextState: state, shouldSpeakNext: false };
  }

  const nextIdx = state.currentSegmentIndex + 1;
  if (nextIdx < state.totalSegments) {
    return {
      nextState: {
        ...state,
        currentSegmentIndex: nextIdx,
      },
      shouldSpeakNext: true,
    };
  }

  // Finished the final sentence of this listen pass
  const exhausted = state.playsUsed >= state.maxPlays;
  return {
    nextState: {
      ...state,
      status: exhausted ? 'exhausted' : 'idle',
      currentSegmentIndex: exhausted ? state.totalSegments - 1 : 0,
    },
    shouldSpeakNext: false,
  };
}

/**
 * Stops active audio when leaving Part I, pausing the exam, or submitting.
 * Preserves playsUsed and currentSegmentIndex so if a user paused mid-pass or returns to Part I,
 * audio stays stopped until they explicitly resume/start again.
 */
export function stopListeningPlayback(state: ListeningPlayerState): ListeningPlayerState {
  if (state.status === 'playing') {
    return {
      ...state,
      status: 'paused',
    };
  }
  return state;
}

/**
 * Estimates a natural reading duration (in ms) for a sentence segment at a given playback rate,
 * used strictly as a graceful fallback if a headless/restricted browser lacks TTS voices.
 */
export function estimateSegmentDurationMs(segment: string, rate: number): number {
  const words = segment.trim().split(/\s+/).filter(Boolean).length;
  const wordsPerSecond = 2.6 * Math.max(0.5, rate);
  return Math.max(1600, Math.min(12000, Math.round((words / wordsPerSecond) * 1000)));
}
