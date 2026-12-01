// SoundBank: every sound is synthesised with WebAudio, no audio files. The context is
// created on the first user gesture (browsers block audio before that), and every method
// is a no-op until then, so screenshot runs stay silent.
export function createSoundBank() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let musicStep = 0;

  // A quiet looping bass line: A minor arpeggio, one note every 240 ms.
  const BASS = [110, 130.81, 164.81, 196, 164.81, 130.81];

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    pickup(chain) {
      // The blip climbs with the chain, so a hot streak sounds hotter.
      const base = 520 * Math.pow(1.059, Math.min(chain, 12));
      tone(base, 0.09, 'sine', 0.25);
      tone(base * 1.5, 0.12, 'sine', 0.18);
    },
    graze() {
      noise(0.28, 0.3, 2400);
      tone(880, 0.22, 'triangle', 0.16, 1760);
    },
    crash() {
      noise(0.5, 0.5, 900);
      tone(160, 0.45, 'sawtooth', 0.3, 40);
    },
    waveClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.22, 'triangle', 0.22), i * 90);
      });
    },
    click() {
      tone(660, 0.06, 'square', 0.12);
    },
    gameOver() {
      [392, 311.13, 233.08, 155.56].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.3, 'triangle', 0.2), i * 140);
      });
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      musicTimer = setInterval(() => {
        if (muted || !ctx || ctx.state !== 'running') return;
        tone(BASS[musicStep % BASS.length], 0.22, 'triangle', 0.07);
        musicStep += 1;
      }, 240);
    },
    stopMusic() {
      if (musicTimer !== null) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
