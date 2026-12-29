// audio.js — 100% Offline procedural Web Audio API sound effects

(function (global) {
  "use strict";

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.engineOsc = null;
      this.engineGain = null;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }

    ensureResume() {
      this.init();
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        this.stopEngine();
      }
      return this.muted;
    }

    playTone(freq, duration, type = "sine", vol = 0.14) {
      if (this.muted) return;
      this.ensureResume();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playCountdown(isGo) {
      if (isGo) {
        this.playTone(880, 0.36, "triangle", 0.18);
      } else {
        this.playTone(440, 0.18, "sine", 0.14);
      }
    }

    playFinish(won) {
      this.stopEngine();
      if (this.muted) return;
      const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 329.63];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.24, "triangle", 0.16), idx * 110);
      });
    }

    updateEngine(speedRatio) {
      if (this.muted) return;
      this.ensureResume();
      if (!this.ctx) return;

      if (!this.engineOsc) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        this.engineOsc.type = "sawtooth";
        this.engineGain.gain.value = 0.025;

        // Low-pass filter so engine sounds warm, not harsh
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 340;

        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }

      const clamped = Math.max(0, Math.min(1.1, speedRatio));
      const targetFreq = 58 + clamped * 115;
      this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.06);
      this.engineGain.gain.setTargetAtTime(0.02 + clamped * 0.028, this.ctx.currentTime, 0.08);
    }

    stopEngine() {
      if (this.engineOsc) {
        try {
          this.engineOsc.stop();
          this.engineOsc.disconnect();
        } catch (_) {}
        this.engineOsc = null;
        this.engineGain = null;
      }
    }
  }

  global.SoundManager = SoundManager;
})(window);
