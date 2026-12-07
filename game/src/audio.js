// audio.js — every sound is synthesized with WebAudio: no audio files, no
// network. The context is created lazily on the first user gesture so the
// page never complains about autoplay.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // A short low thump when a foot meets the ball; louder for a hard shot.
  kick(power = 0.5) {
    this.tone(140 + power * 60, 0.12, 'sine', 0.5 + power * 0.4, 0, 55);
    this.noise(0.06, 0.15 + power * 0.2, 900);
  }

  // Two-blast referee whistle (kickoff / full time), one blast for a goal.
  whistle(blasts = 2) {
    for (let i = 0; i < blasts; i++) {
      this.tone(2350, 0.28, 'square', 0.12, i * 0.34);
      this.tone(2480, 0.28, 'square', 0.08, i * 0.34);
    }
  }

  goalWhistle() {
    this.whistle(1);
  }

  // Crowd swell: filtered noise plus a rising cheer tone.
  cheer() {
    this.noise(1.6, 0.5, 700);
    this.noise(1.2, 0.3, 1400, 0.1);
    this.tone(520, 0.5, 'sine', 0.08, 0.05, 780);
  }

  bounce() {
    this.tone(180, 0.07, 'sine', 0.18, 0, 90);
  }

  click() {
    this.tone(660, 0.06, 'sine', 0.2, 0, 880);
  }
}
