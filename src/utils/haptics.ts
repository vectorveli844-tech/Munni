export type HapticCue =
  | 'tap'
  | 'waypointApproach'
  | 'offTrailWarning'
  | 'recordingStart'
  | 'sosPulse';

const PATTERNS: Record<HapticCue, number[]> = {
  tap: [18],
  waypointApproach: [90, 60, 140],
  offTrailWarning: [180, 80, 180, 80, 260],
  recordingStart: [60, 40, 90],
  sosPulse: [220, 90, 220, 90, 450],
};

function playAudioBeep(freq: number, durationMs: number) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, durationMs);
  } catch {
    // Ignore audio context restrictions if user hasn't interacted
  }
}

export function triggerHaptic(cue: HapticCue, enabled = true): boolean {
  if (!enabled) return false;
  let vibrated = false;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      vibrated = navigator.vibrate(PATTERNS[cue]);
    } catch {
      vibrated = false;
    }
  }
  if (cue === 'waypointApproach') {
    playAudioBeep(740, 120);
  } else if (cue === 'offTrailWarning') {
    playAudioBeep(440, 200);
  } else if (cue === 'sosPulse') {
    playAudioBeep(880, 240);
  }
  return vibrated;
}
