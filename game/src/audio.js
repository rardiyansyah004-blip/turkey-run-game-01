// audio.js — every sound in Wattle's Great Escape is a WebAudio synth
// (no audio files, no network). One file, one job: gobbles, footsteps,
// alarms, pickups and the win/lose jingles, with a mute toggle.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 900;
    const gain = c.createGain();
    gain.gain.value = vol || 0.1;
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
  }

  // A cheerful plucky bassline that walks under the run; pure synth.
  const MELODY = [262, 330, 392, 330, 294, 392, 440, 392, 330, 392, 523, 440, 392, 330, 262, 196];
  function startMusic() {
    if (musicTimer || muted) return;
    ensure();
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const f = MELODY[musicStep % MELODY.length];
      tone(f, 0.22, 'triangle', 0.05);
      if (musicStep % 4 === 0) tone(f / 2, 0.3, 'sine', 0.06);
      musicStep++;
    }, 210);
  }
  function stopMusic() {
    if (musicTimer) { window.clearInterval(musicTimer); musicTimer = null; }
  }

  return {
    unlock() { ensure(); startMusic(); },
    toggleMute() {
      muted = !muted;
      if (muted) stopMusic(); else startMusic();
      return muted;
    },
    get muted() { return muted; },
    gobble() {
      // The turkey's war-cry: three descending squawks.
      tone(520, 0.12, 'sawtooth', 0.14, 300);
      window.setTimeout(() => tone(480, 0.12, 'sawtooth', 0.14, 280), 110);
      window.setTimeout(() => tone(620, 0.2, 'sawtooth', 0.16, 260), 230);
    },
    pickup() { tone(880, 0.09, 'sine', 0.12, 1320); },
    feather() {
      tone(660, 0.1, 'sine', 0.12, 990);
      window.setTimeout(() => tone(990, 0.16, 'sine', 0.12, 1480), 90);
    },
    spotted() {
      // Farmer's shout: a rising alarm.
      tone(220, 0.25, 'square', 0.1, 440);
      tone(233, 0.25, 'square', 0.08, 466);
    },
    hurt() { noise(0.25, 0.18, 700); tone(160, 0.3, 'sawtooth', 0.14, 70); },
    hide() { noise(0.4, 0.08, 500); },
    jump() { tone(300, 0.14, 'sine', 0.08, 520); },
    stageClear() {
      [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => tone(f, 0.22, 'triangle', 0.13), i * 110));
    },
    escaped() {
      // Freedom fanfare.
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => window.setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 130));
    },
    caught() {
      [392, 370, 349, 311].forEach((f, i) => window.setTimeout(() => tone(f, 0.35, 'sawtooth', 0.1), i * 170));
    },
  };
}
