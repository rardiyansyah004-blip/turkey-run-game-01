// All sound is synthesised with WebAudio — no audio files, no network. A gobble
// is three quick pitch-dropping clucks; corn is a bright two-note chirp; a hit is
// a low thud; escaping plays a little fanfare; and a soft plucked banjo-ish line
// ambles underneath the run, quickening as the farm gets faster. Nothing starts
// until the player first interacts, as browsers require, and M or the mute button
// silences it all. A short warning cluck sounds the first time the farmer gets
// dangerously close.
//
// v2 adds the moves' own sounds: a filtered-noise whoosh for a lane change, a
// low swoosh for a duck/slide, a descending squawk for a stumble, a soft thud
// for landing, and a rising arpeggio for the Turbo Feather.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  let paceMs = 340;
  /** A small pentatonic amble in A major, one pluck per beat while running. */
  const MELODY = [440, 554, 659, 554, 440, 330, 392, 494, 659, 587, 494, 440];
  /** A shared white-noise buffer for whooshes, made once and reused. */
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration: a failure here must never break the game.
    }
  }

  /** A burst of filtered noise sweeping from one band to another. */
  function noiseSweep(dur, fromHz, toHz, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (!noiseBuffer) {
        noiseBuffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.4), ac.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      }
      const t0 = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.1;
      filter.frequency.setValueAtTime(fromHz, t0);
      filter.frequency.exponentialRampToValueAtTime(toHz, t0 + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(g).connect(ac.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration: a failure here must never break the game.
    }
  }

  function pluck(freq) {
    tone(freq, 0.34, 'triangle', 0.05);
    tone(freq * 2, 0.12, 'sine', 0.02);
  }

  function restartMusic() {
    if (musicTimer) window.clearInterval(musicTimer);
    musicTimer = window.setInterval(() => {
      if (muted) return;
      pluck(MELODY[musicStep % MELODY.length]);
      musicStep += 1;
    }, paceMs);
  }

  return {
    /** Unlock audio on the first user gesture; safe to call any time. */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopMusic();
      return muted;
    },
    gobble() {
      tone(320, 0.09, 'square', 0.06, 0, 190);
      tone(300, 0.09, 'square', 0.06, 0.1, 170);
      tone(340, 0.14, 'square', 0.07, 0.2, 150);
      tone(260, 0.16, 'square', 0.05, 0.34, 140);
    },
    jump() {
      tone(280, 0.16, 'sine', 0.05, 0, 620);
    },
    /** A soft thud for touching down after a jump. */
    land() {
      tone(160, 0.1, 'sine', 0.05, 0, 70);
    },
    /** The rush of changing lanes. */
    whoosh() {
      noiseSweep(0.18, 500, 2600, 0.09);
      tone(700, 0.12, 'sine', 0.03, 0, 300);
    },
    /** The low swoosh of ducking under a clothesline or branch. */
    slide() {
      noiseSweep(0.22, 900, 220, 0.08);
      tone(320, 0.2, 'sine', 0.04, 0, 110);
    },
    /** A comical descending squawk for stumbling through mud or a pumpkin. */
    stumble() {
      tone(520, 0.09, 'square', 0.06, 0, 300);
      tone(440, 0.09, 'square', 0.06, 0.1, 260);
      tone(360, 0.16, 'square', 0.07, 0.2, 190);
    },
    /** The rising arpeggio of a Turbo Feather. */
    turbo() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.16, 'triangle', 0.08, i * 0.06));
    },
    corn() {
      tone(880, 0.09, 'sine', 0.07);
      tone(1318, 0.14, 'sine', 0.06, 0.07);
    },
    feather() {
      tone(659, 0.1, 'sine', 0.07);
      tone(988, 0.1, 'sine', 0.07, 0.08);
      tone(1318, 0.2, 'sine', 0.06, 0.16);
    },
    hit() {
      tone(140, 0.28, 'sawtooth', 0.12, 0, 55);
      tone(90, 0.3, 'square', 0.08, 0.02, 40);
    },
    warn() {
      tone(520, 0.1, 'square', 0.06, 0, 380);
      tone(520, 0.1, 'square', 0.06, 0.14, 380);
    },
    caught() {
      tone(392, 0.22, 'sawtooth', 0.08);
      tone(311, 0.22, 'sawtooth', 0.08, 0.2);
      tone(233, 0.5, 'sawtooth', 0.09, 0.4);
    },
    escaped() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.13));
      tone(1318, 0.55, 'triangle', 0.08, 0.55);
    },
    click() {
      tone(700, 0.05, 'sine', 0.05);
    },
    startMusic() {
      if (muted || musicTimer) return;
      const ac = ensure();
      if (!ac) return;
      restartMusic();
    },
    /** Quicken (or slow) the amble as the run's level rises; ms per pluck. */
    setPace(ms) {
      const next = Math.max(200, Math.min(420, Math.round(ms)));
      if (next === paceMs) return;
      paceMs = next;
      if (musicTimer) restartMusic();
    },
    stopMusic() {
      if (musicTimer) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
