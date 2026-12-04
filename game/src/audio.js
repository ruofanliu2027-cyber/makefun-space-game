// Synthesised sound effects with the Web Audio API: no audio files, nothing fetched. Every
// tone is built from oscillators at play time, and the whole module stays silent until the
// player first interacts (browsers require a gesture before audio starts).
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    /** Create the context on first user gesture; safe to call any time. */
    unlock() {
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
        return;
      }
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        if (!Ctor) return;
        audio.ctx = new Ctor();
      } catch {
        audio.ctx = null;
      }
    },
    /** A short tone: frequency, duration, waveform and gain. */
    blip(freq, dur, type = 'sine', gain = 0.08) {
      if (!audio.ctx || audio.muted) return;
      try {
        const t = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const amp = audio.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        amp.gain.setValueAtTime(gain, t);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(amp);
        amp.connect(audio.ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
      } catch {
        // Audio is decoration; a failure must never break the game.
      }
    },
    /** A rising two-note chime when a scan answers. */
    scan() {
      audio.blip(660, 0.16, 'sine', 0.07);
      setTimeout(() => audio.blip(990, 0.22, 'sine', 0.07), 120);
    },
    /** A warm chord when a find is collected. */
    collect() {
      audio.blip(523, 0.14, 'triangle', 0.09);
      setTimeout(() => audio.blip(659, 0.14, 'triangle', 0.09), 100);
      setTimeout(() => audio.blip(784, 0.26, 'triangle', 0.09), 200);
    },
    /** A low warning buzz for hazards. */
    hazard() {
      audio.blip(140, 0.2, 'sawtooth', 0.05);
    },
    /** A short double-beep when fuel runs low. */
    warn() {
      audio.blip(880, 0.1, 'square', 0.04);
      setTimeout(() => audio.blip(880, 0.1, 'square', 0.04), 140);
    },
    /** A soft dock clunk. */
    dock() {
      audio.blip(220, 0.12, 'triangle', 0.08);
      setTimeout(() => audio.blip(330, 0.18, 'triangle', 0.07), 90);
    },
  };
  return audio;
}
