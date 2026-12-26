/**
 * Narrador del Tour Guiado con prioridad:
 * 1. Audio pre-generado con voz Puck en /audio/tour/<id>.wav
 * 2. Endpoint serverless /api/tts (Gemini TTS - voz Puck)
 * 3. Fallback automático a Web Speech API (es-ES / es-419)
 */
export class TourNarrator {
  constructor() {
    this.muted = false;
    this.cache = new Map();
    this.currentAudio = null;
    this.currentToken = 0;
    this.currentResolve = null;
    this.fallbackTimer = null;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stop();
    }
  }

  stop() {
    this.currentToken += 1;
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.currentResolve) {
      const resolve = this.currentResolve;
      this.currentResolve = null;
      resolve({ cancelled: true });
    }
  }

  async resolveAudioUrl(station, text) {
    if (this.cache.has(station.id)) {
      return this.cache.get(station.id);
    }

    const base = import.meta.env?.BASE_URL || '/';
    const staticUrl = `${base}audio/tour/${station.id}.wav`;

    try {
      const head = await fetch(staticUrl, { method: 'HEAD' });
      if (head.ok) {
        this.cache.set(station.id, { url: staticUrl, source: 'puck-static' });
        return this.cache.get(station.id);
      }
    } catch {
      // Continuar hacia /api/tts
    }

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stationId: station.id, text })
      });
      if (res.ok && res.headers.get('content-type')?.includes('audio')) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        this.cache.set(station.id, { url: objectUrl, source: 'puck-api' });
        return this.cache.get(station.id);
      }
    } catch {
      // Fallback a Web Speech API
    }

    return null;
  }

  playAudioUrl(url, token) {
    return new Promise((resolve) => {
      if (token !== this.currentToken) {
        resolve({ cancelled: true });
        return;
      }
      const audio = new Audio(url);
      this.currentAudio = audio;
      this.currentResolve = resolve;

      const finish = (cancelled = false) => {
        if (this.currentAudio === audio) this.currentAudio = null;
        if (this.currentResolve === resolve) this.currentResolve = null;
        resolve({ cancelled });
      };

      audio.addEventListener('ended', () => finish(false), { once: true });
      audio.addEventListener('error', () => finish(false), { once: true });
      audio.play().catch(() => finish(false));
    });
  }

  playWebSpeech(text, token) {
    return new Promise((resolve) => {
      if (token !== this.currentToken) {
        resolve({ cancelled: true });
        return;
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this.currentResolve = resolve;
        this.fallbackTimer = setTimeout(() => {
          this.fallbackTimer = null;
          this.currentResolve = null;
          resolve({ cancelled: false });
        }, 6500);
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'es-ES';
      utter.rate = 0.98;
      utter.pitch = 1.0;

      const voices = synth.getVoices();
      const spanishVoice =
        voices.find((v) => v.lang.startsWith('es') && /pablo|raul|diego|jorge|google|natural/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith('es'));
      if (spanishVoice) {
        utter.voice = spanishVoice;
        utter.lang = spanishVoice.lang;
      }

      this.currentResolve = resolve;
      const finish = (cancelled = false) => {
        if (this.currentResolve === resolve) this.currentResolve = null;
        resolve({ cancelled });
      };

      utter.onend = () => finish(false);
      utter.onerror = () => finish(false);
      synth.speak(utter);
    });
  }

  /**
   * Narra la breve descripción de una etapa y devuelve { cancelled, source }.
   */
  async speak(station, text) {
    this.stop();
    const token = this.currentToken;

    if (this.muted) {
      return new Promise((resolve) => {
        this.currentResolve = resolve;
        this.fallbackTimer = setTimeout(() => {
          this.fallbackTimer = null;
          this.currentResolve = null;
          resolve({ cancelled: false, source: 'muted' });
        }, 5500);
      });
    }

    const audioEntry = await this.resolveAudioUrl(station, text);
    if (token !== this.currentToken) {
      return { cancelled: true, source: 'cancelled' };
    }

    if (audioEntry?.url) {
      const result = await this.playAudioUrl(audioEntry.url, token);
      return { ...result, source: audioEntry.source };
    }

    const result = await this.playWebSpeech(text, token);
    return { ...result, source: 'browser-tts' };
  }
}
