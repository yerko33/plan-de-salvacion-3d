/**
 * Música de fondo instrumental celestial (piano felt suave + pads cálidos de adoración + reverb de catedral).
 * Inspirada en música contemplativa de oración y adoración instrumental:
 * - Progresión armónica serena (Cmaj9 → G/B → Am9 → Fmaj7) que evoluciona cada 9 segundos
 * - Piano suave con armónicos cálidos, envolvente tipo fieltro y eco espacial
 * - Reverb estéreo procedural (ConvolverNode) para atmósfera reverente
 */
const CHORDS = [
  // Cmaj9
  {
    pad: [130.81, 196.0, 246.94, 293.66, 329.63],
    piano: [261.63, 329.63, 392.0, 493.88, 587.33, 659.25, 783.99]
  },
  // Gsus4 / G (bajo en B)
  {
    pad: [123.47, 196.0, 246.94, 293.66, 392.0],
    piano: [246.94, 293.66, 392.0, 493.88, 587.33, 783.99, 659.25]
  },
  // Am9
  {
    pad: [110.0, 164.81, 220.0, 246.94, 329.63],
    piano: [220.0, 261.63, 329.63, 392.0, 493.88, 523.25, 659.25]
  },
  // Fmaj7
  {
    pad: [87.31, 174.61, 220.0, 261.63, 329.63],
    piano: [174.61, 261.63, 329.63, 392.0, 440.0, 523.25, 659.25]
  }
];

function createCathedralImpulse(ctx, seconds = 4.2, decay = 2.8) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay) * Math.min(1, i / (rate * 0.04));
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.dryGain = null;
    this.wetGain = null;
    this.reverb = null;
    this.isPlaying = false;
    this.chordIndex = 0;
    this.stepIndex = 0;
    this.chordTimer = null;
    this.pianoTimer = null;
  }

  async toggle() {
    if (!this.isPlaying) {
      await this.start();
    } else {
      this.stop();
    }
    return this.isPlaying;
  }

  ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Bus seco + bus con reverb amplia de catedral
    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.value = 0.52;
    this.dryGain.connect(this.masterGain);

    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = createCathedralImpulse(this.ctx, 4.2, 2.9);

    const reverbFilter = this.ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.value = 1850;

    this.wetGain = this.ctx.createGain();
    this.wetGain.gain.value = 0.68;

    this.reverb.connect(reverbFilter);
    reverbFilter.connect(this.wetGain);
    this.wetGain.connect(this.masterGain);
  }

  /** Pad cálido envolvente con ataque lento y caída respirada */
  triggerPadChord(freqs, duration = 9.8) {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;

    const chordGain = this.ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.linearRampToValueAtTime(0.22, now + 2.8);
    chordGain.gain.setValueAtTime(0.22, now + duration - 3.2);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.linearRampToValueAtTime(1180, now + duration * 0.48);
    filter.frequency.linearRampToValueAtTime(620, now + duration);
    filter.Q.value = 0.7;

    chordGain.connect(filter);
    filter.connect(this.dryGain);
    filter.connect(this.reverb);

    freqs.forEach((f, idx) => {
      [-4, 4].forEach((detuneCents) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(detuneCents, now);

        const voiceGain = this.ctx.createGain();
        voiceGain.gain.value = idx === 0 ? 0.28 : 0.12;
        osc.connect(voiceGain);
        voiceGain.connect(chordGain);

        osc.start(now);
        osc.stop(now + duration + 0.15);
      });
    });
  }

  /** Nota de piano felt cálido con armónicos suaves y reverberación */
  playPianoNote(freq, volume = 0.16, duration = 4.6) {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(volume, now + 0.025);
    noteGain.gain.exponentialRampToValueAtTime(volume * 0.35, now + 0.85);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 4.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.4), now + duration * 0.75);

    noteGain.connect(filter);
    filter.connect(this.dryGain);
    filter.connect(this.reverb);

    // Fundamental + 2º y 3º armónicos muy suaves (timbre de piano íntimo)
    const partials = [
      { mult: 1, type: 'triangle', amp: 0.72 },
      { mult: 2, type: 'sine', amp: 0.22 },
      { mult: 3, type: 'sine', amp: 0.06 }
    ];
    partials.forEach(({ mult, type, amp }) => {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, now);

      const pGain = this.ctx.createGain();
      pGain.gain.value = amp;
      osc.connect(pGain);
      pGain.connect(noteGain);

      osc.start(now);
      osc.stop(now + duration + 0.1);
    });
  }

  playStageChime() {
    if (!this.isPlaying) return;
    const chord = CHORDS[this.chordIndex % CHORDS.length];
    this.playPianoNote(chord.piano[3], 0.13, 3.2);
    setTimeout(() => this.playPianoNote(chord.piano[5], 0.11, 3.6), 210);
  }

  async start() {
    this.ensureContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0.45, now + 1.4);

    this.isPlaying = true;
    this.chordIndex = 0;
    this.stepIndex = 0;

    // Acorde inicial inmediato + nota tierna de piano
    this.triggerPadChord(CHORDS[0].pad, 10.2);
    this.playPianoNote(CHORDS[0].piano[0], 0.14, 4.4);
    setTimeout(() => this.playPianoNote(CHORDS[0].piano[3], 0.12, 4.8), 620);

    // Evolución de acordes cada 9 segundos
    if (this.chordTimer) clearInterval(this.chordTimer);
    this.chordTimer = setInterval(() => {
      if (!this.isPlaying) return;
      this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
      const chord = CHORDS[this.chordIndex];
      this.triggerPadChord(chord.pad, 10.2);
      // Nota grave suave en el cambio de acorde
      this.playPianoNote(chord.piano[0], 0.13, 5.0);
    }, 9000);

    // Motivo melódico de piano contemplativo respirado (patrón de adoración instrumental)
    const pattern = [2, 4, 3, 5, -1, 6, 4, 3, 2, -1, 5, 4];
    if (this.pianoTimer) clearInterval(this.pianoTimer);
    this.pianoTimer = setInterval(() => {
      if (!this.isPlaying) return;
      const noteIdx = pattern[this.stepIndex % pattern.length];
      this.stepIndex += 1;
      if (noteIdx < 0) return; // Silencio respirado
      const chord = CHORDS[this.chordIndex % CHORDS.length];
      const freq = chord.piano[noteIdx % chord.piano.length];
      const vel = 0.095 + (this.stepIndex % 3) * 0.018;
      this.playPianoNote(freq, vel, 4.6);
    }, 1500);
  }

  stop() {
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.6);
    }
    if (this.chordTimer) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.pianoTimer) {
      clearInterval(this.pianoTimer);
      this.pianoTimer = null;
    }
    this.isPlaying = false;
  }
}
