/**
 * 危机合约：溯迹行动 - 战术音效合成引擎 (Web Audio API)
 * 零外部音频文件依赖，支持静音持久化。
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'crisis_trace_muted_v1';

  class CrisisAudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      try {
        this.muted = localStorage.getItem(STORAGE_KEY) === '1';
      } catch (_) {
        this.muted = false;
      }
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!this.ctx) {
        try {
          this.ctx = new Ctx();
        } catch (_) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      try {
        localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
      } catch (_) {}
      return this.muted;
    }

    toggleMute() {
      const next = this.setMuted(!this.muted);
      if (!next) this.playToggle(true, 1);
      return next;
    }

    _tone({ type = 'sine', freq = 440, freqEnd = null, duration = 0.08, gain = 0.12, delay = 0 }) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + Math.min(0.012, duration * 0.25));
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playToggle(active, tier = 1) {
      if (active) {
        const base = tier === 3 ? 620 : tier === 'dual' ? 560 : tier === 2 ? 500 : 420;
        this._tone({ type: 'triangle', freq: base, freqEnd: base * 1.28, duration: 0.065, gain: 0.1 });
        this._tone({ type: 'square', freq: base * 1.5, duration: 0.035, gain: 0.035, delay: 0.035 });
      } else {
        this._tone({ type: 'triangle', freq: 380, freqEnd: 240, duration: 0.06, gain: 0.08 });
      }
    }

    playLocked() {
      this._tone({ type: 'sawtooth', freq: 170, freqEnd: 130, duration: 0.07, gain: 0.07 });
      this._tone({ type: 'sawtooth', freq: 140, freqEnd: 110, duration: 0.07, gain: 0.06, delay: 0.07 });
    }

    playDeploy() {
      this._tone({ type: 'sawtooth', freq: 110, freqEnd: 220, duration: 0.18, gain: 0.1 });
      this._tone({ type: 'triangle', freq: 330, freqEnd: 660, duration: 0.22, gain: 0.11, delay: 0.09 });
      this._tone({ type: 'sine', freq: 880, duration: 0.25, gain: 0.08, delay: 0.2 });
    }

    playCorrect(combo = 1) {
      const semitoneBoost = Math.min(combo - 1, 10);
      const ratio = Math.pow(2, semitoneBoost / 24);
      this._tone({ type: 'triangle', freq: 520 * ratio, freqEnd: 660 * ratio, duration: 0.075, gain: 0.11 });
      this._tone({ type: 'sine', freq: 780 * ratio, duration: 0.11, gain: 0.09, delay: 0.055 });
    }

    playRetryWarn() {
      this._tone({ type: 'sawtooth', freq: 290, freqEnd: 220, duration: 0.1, gain: 0.09 });
      this._tone({ type: 'square', freq: 230, freqEnd: 190, duration: 0.12, gain: 0.07, delay: 0.09 });
    }

    playWrong() {
      this._tone({ type: 'sawtooth', freq: 210, freqEnd: 92, duration: 0.22, gain: 0.13 });
      this._tone({ type: 'square', freq: 155, freqEnd: 78, duration: 0.2, gain: 0.08, delay: 0.06 });
    }

    playChaseAlert() {
      this._tone({ type: 'sawtooth', freq: 740, freqEnd: 520, duration: 0.08, gain: 0.09, delay: 0.12 });
      this._tone({ type: 'sawtooth', freq: 820, freqEnd: 580, duration: 0.1, gain: 0.09, delay: 0.22 });
    }

    playSiphon() {
      this._tone({ type: 'sine', freq: 680, freqEnd: 1180, duration: 0.14, gain: 0.09, delay: 0.04 });
      this._tone({ type: 'triangle', freq: 1320, duration: 0.12, gain: 0.07, delay: 0.11 });
    }

    playHeal() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._tone({ type: 'sine', freq: f, duration: 0.16, gain: 0.09, delay: idx * 0.06 });
      });
    }

    playTimerTick() {
      this._tone({ type: 'square', freq: 920, duration: 0.03, gain: 0.05 });
    }

    playKeyTap() {
      this._tone({ type: 'triangle', freq: 640, freqEnd: 480, duration: 0.025, gain: 0.045 });
    }

    playVictory() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((f, idx) => {
        this._tone({ type: 'triangle', freq: f, duration: 0.24, gain: 0.11, delay: idx * 0.09 });
      });
      this._tone({ type: 'sine', freq: 1108.73, duration: 0.42, gain: 0.09, delay: 0.36 });
    }

    playDefeat() {
      const notes = [320, 260, 200, 130];
      notes.forEach((f, idx) => {
        this._tone({ type: 'sawtooth', freq: f, freqEnd: f * 0.85, duration: 0.22, gain: 0.1, delay: idx * 0.11 });
      });
    }
  }

  global.CrisisAudio = new CrisisAudioEngine();
})(typeof window !== 'undefined' ? window : globalThis);
