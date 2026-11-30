// Tiny synthesized sounds — a few WebAudio oscillator blips, no audio files.
// Everything is guarded: a browser with no audio (or a muted tab) just plays
// silently, and the game never depends on sound.
export function createAudio() {
  let context = null;
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }
  function blip(frequency, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume || 0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Sound is garnish; a failure here must never stop the game.
    }
  }
  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    pickup() { blip(660, 0.12, 'sine', 0.07, 990); },
    chop() { blip(190, 0.08, 'triangle', 0.09, 120); },
    craft() { blip(392, 0.16, 'triangle', 0.08, 587); blip(587, 0.2, 'sine', 0.05, 784); },
    swing() { blip(320, 0.09, 'sawtooth', 0.04, 140); },
    hurt() { blip(140, 0.25, 'sawtooth', 0.1, 70); },
    banish() { blip(520, 0.3, 'sine', 0.07, 1040); },
    night() { blip(220, 0.5, 'sine', 0.05, 110); },
    dawn() { blip(330, 0.5, 'sine', 0.05, 660); },
  };
}
