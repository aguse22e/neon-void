// Synthesized WebAudio sounds: no audio files, everything is an oscillator or
// a short burst of noise. Created lazily on the first user gesture.
export function createSound() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate * 0.3;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq0, freq1, dur, type, vol, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq0, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Audio is best-effort: a failed blip never breaks the game.
    }
  }

  function noise(dur, vol, freq) {
    if (muted) return;
    const c = ensure();
    if (!c || !noiseBuf) return;
    try {
      const t = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch {
      // Best-effort.
    }
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    laser() {
      tone(920, 240, 0.09, 'square', 0.045);
    },
    kill(streak) {
      const base = 420 + Math.min(streak, 12) * 32;
      tone(base, base * 1.6, 0.08, 'triangle', 0.09);
      noise(0.12, 0.10, 2400);
    },
    hit() {
      noise(0.35, 0.22, 900);
      tone(160, 40, 0.35, 'sawtooth', 0.16);
    },
    power() {
      tone(660, 660, 0.09, 'sine', 0.12);
      tone(880, 880, 0.09, 'sine', 0.12, 0.09);
      tone(1320, 1320, 0.14, 'sine', 0.12, 0.18);
    },
    wave() {
      tone(523, 523, 0.1, 'triangle', 0.1);
      tone(659, 659, 0.1, 'triangle', 0.1, 0.1);
      tone(784, 784, 0.16, 'triangle', 0.1, 0.2);
    },
    over() {
      tone(392, 392, 0.22, 'sawtooth', 0.12);
      tone(311, 311, 0.22, 'sawtooth', 0.12, 0.22);
      tone(233, 110, 0.5, 'sawtooth', 0.14, 0.44);
    },
  };
}
