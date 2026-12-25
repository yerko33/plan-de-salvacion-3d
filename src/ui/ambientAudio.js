/**
 * Sintetizador Web Audio opcional y reverente para ambiente contemplativo.
 * Permanece silenciado por defecto hasta que el usuario lo active.
 */
export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
  }

  toggle() {
    if (!this.isPlaying) {
      this.start();
    } else {
      this.stop();
    }
    return this.isPlaying;
  }

  start() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      // Acorde suave en Do mayor (C4, E4, G4) con ondas senoidales filtradas
      const freqs = [130.81, 196.0, 261.63, 329.63];
      freqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.04;
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
      });
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.masterGain.gain.setTargetAtTime(0.35, this.ctx.currentTime, 0.6);
    this.isPlaying = true;
  }

  stop() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.4);
    }
    this.isPlaying = false;
  }
}
