// Zero-dependency Web Audio synthesizer for crisp Duolingo-style sound effects

let audioCtx: AudioContext | null = null;
let globalSoundEnabled = true;
let globalHapticEnabled = true;

export function setAudioPreferences(soundEnabled: boolean, hapticEnabled: boolean) {
  globalSoundEnabled = soundEnabled;
  globalHapticEnabled = hapticEnabled;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function vibrate(pattern: number | number[]) {
  if (!globalHapticEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported browsers
    }
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Bright, crisp major-chord dopamine chime + double-tap haptic for a correct answer */
export function playCorrectSound(combo = 1) {
  vibrate([12, 24, 18]);
  if (!globalSoundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const semitones = Math.min(4, Math.max(0, combo - 1));
  const ratio = Math.pow(2, semitones / 12);
  // Crisp major triad progression (C5 -> E5 -> G5), shifting up smoothly on consecutive hits
  playTone(ctx, 523.25 * ratio, 0.0, 0.14, 0.1, 'sine');
  playTone(ctx, 659.25 * ratio, 0.055, 0.17, 0.11, 'sine');
  playTone(ctx, 783.99 * ratio, 0.115, 0.28, 0.115, 'sine');
  if (combo >= 2) {
    playTone(ctx, 1046.5 * ratio, 0.15, 0.24, 0.055, 'sine');
  }
}

/** Soft, gentle descending double-boop for a wrong answer */
export function playWrongSound() {
  vibrate([20, 35, 20]);
  if (!globalSoundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  playTone(ctx, 293.66, 0, 0.15, 0.09, 'sine', 261.63);
  playTone(ctx, 220.0, 0.11, 0.24, 0.1, 'sine', 196.0);
}

/** Warm, smooth rising fanfare on lesson completion */
export function playLessonCompleteSound() {
  vibrate([18, 30, 18, 30, 36]);
  if (!globalSoundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  playTone(ctx, 440.0, 0.0, 0.16, 0.09, 'sine');
  playTone(ctx, 554.37, 0.09, 0.16, 0.095, 'sine');
  playTone(ctx, 659.25, 0.18, 0.18, 0.1, 'sine');
  playTone(ctx, 880.0, 0.27, 0.45, 0.11, 'sine');
  playTone(ctx, 440.0, 0.27, 0.45, 0.05, 'sine');
}

/** Multi-beat celebratory haptic & ascending major-7th/octave arpeggio on completing a full section */
export function playSectionCompleteSound() {
  vibrate([20, 45, 20, 45, 30, 50, 55]);
  if (!globalSoundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  // C5 -> E5 -> G5 -> B5 -> C6 with warm octave bass shimmer
  playTone(ctx, 523.25, 0.0, 0.18, 0.09, 'sine');
  playTone(ctx, 659.25, 0.09, 0.18, 0.095, 'sine');
  playTone(ctx, 783.99, 0.18, 0.2, 0.1, 'sine');
  playTone(ctx, 987.77, 0.27, 0.24, 0.1, 'sine');
  playTone(ctx, 1046.5, 0.37, 0.65, 0.12, 'sine');
  playTone(ctx, 523.25, 0.37, 0.65, 0.06, 'sine');
  playTone(ctx, 261.63, 0.37, 0.65, 0.04, 'triangle');
}

/** Crisp tactile UI pop for tab switches & starting lessons */
export function playTapSound() {
  vibrate(8);
  if (!globalSoundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  playTone(ctx, 520, 0, 0.045, 0.06, 'sine', 680);
}

/** Crisp 20ms keyboard-like haptic tick + subtle tap sound on tab switches (Android Vibration API) */
export function playTabSwitchSound() {
  vibrate(20);
  if (!globalSoundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  playTone(ctx, 520, 0, 0.045, 0.06, 'sine', 680);
}

/** Subtle toggle click (higher pitch when enabling, lower when disabling) */
export function playToggleSound(enabled: boolean, forcePlay = false) {
  vibrate(10);
  if (!globalSoundEnabled && !forcePlay) return;
  const ctx = getCtx();
  if (!ctx) return;

  if (enabled) {
    playTone(ctx, 560, 0, 0.065, 0.09, 'triangle', 840);
  } else {
    playTone(ctx, 480, 0, 0.065, 0.08, 'triangle', 320);
  }
}
