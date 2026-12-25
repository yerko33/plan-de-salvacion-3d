/**
 * Sintetizador Web Audio reverente para ambiente contemplativo:
 * - Pad armónico cálido (acorde Do mayor / La menor suave con filtro pasa-bajos)
 * - Arpegio suave tipo arpa celestial cada ciertos segundos
 * - Campana sutil al ingresar a cada etapa
 */
export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.chimeTimer = null;
    this.noteIndex = 0;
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
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;

      // Filtro cálido para evitar frecuencias estridentes
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 1400;
      this.filter.Q.value = 0.7;

      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Pad base cálido (C3, G3, C4, E4, G4)
      const padFreqs = [130.81, 196.0, 261.63, 329.63, 392.0];
      padFreqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;

        const g = this.ctx.createGain();
        g.gain.value = idx === 0 ? 0.16 : 0.09;
        osc.connect(g);
        g.connect(this.filter);
        osc.start();
      });
    }
  }

  playBellNote(freq, volume = 0.18, duration = 2.6) {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  playStageChime() {
    if (!this.isPlaying) return;
    this.playBellNote(523.25, 0.16, 1.8); // C5
    setTimeout(() => this.playBellNote(659.25, 0.13, 2.0), 140); // E5
  }

  async start() {
    this.ensureContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0.55, now + 0.8);

    this.isPlaying = true;

    // Nota inicial inmediata para confirmar que el audio funciona
    this.playBellNote(523.25, 0.2, 2.2);

    // Arpegio celestial suave cada 2.4 segundos
    const scale = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 493.88];
    if (this.chimeTimer) clearInterval(this.chimeTimer);
    this.chimeTimer = setInterval(() => {
      if (!this.isPlaying) return;
      const note = scale[this.noteIndex % scale.length];
      this.playBellNote(note, 0.14, 2.8);
      this.noteIndex++;
    }, 2400);
  }

  stop() {
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.4);
    }
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    this.isPlaying = false;
  }
}
