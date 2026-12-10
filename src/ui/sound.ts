/** Optional move sounds, synthesised with WebAudio so no asset files are needed. */
export interface MoveSound {
  play(capture: boolean): void;
}

/** Returns a beeper that stays silent where WebAudio is unavailable. */
export function createBeeper(): MoveSound {
  let ctx: AudioContext | null = null;
  return {
    play(capture) {
      if (typeof window === 'undefined' || !('AudioContext' in window)) return;
      try {
        ctx ??= new window.AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = capture ? 220 : 440;
        gain.gain.value = 0.05;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.08);
      } catch {
        // Audio is a nicety; never let it break play.
      }
    },
  };
}
