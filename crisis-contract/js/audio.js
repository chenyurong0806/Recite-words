/**
 * 危机合约：溯迹行动 - 战术音效合成引擎 (Web Audio API)
 * 特性：
 * - 零外部音频依赖，主总线内置动态压缩防削波（多音效并发不破音）
 * - 滤波器塑形 + 微瞬态机械噪声层，消除生硬锯齿/方波刺耳感
 * - 音乐化五声音阶连击递进、倒计时终末双脉冲、评级共鸣胜利尾音
 * - 兼容 iOS/Android/B站 WebView 首触解锁与 interrupted/suspended 状态自动恢复
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'crisis_trace_muted_v1';
  // D 大调五声音阶（D5 起），用于连击递增时的清脆音乐化正向反馈
  const COMBO_PENTATONIC_HZ = [
    587.33, // D5
    659.25, // E5
    739.99, // F#5
    880.00, // A5
    987.77, // B5
    1174.66, // D6
    1318.51, // E6
    1479.98, // F#6
    1760.00 // A6
  ];

  class CrisisAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.muted = false;
      this._lastTapMs = 0;
      this._unlockBound = false;

      try {
        this.muted = localStorage.getItem(STORAGE_KEY) === '1';
      } catch (_) {
        this.muted = false;
      }

      this._bindGestureUnlock();
    }

    _bindGestureUnlock() {
      if (this._unlockBound || typeof document === 'undefined') return;
      this._unlockBound = true;

      const unlock = () => {
        if (this.muted) return;
        const ctx = this._ensureCtx();
        if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
          ctx.resume().catch(() => {});
        }
      };

      document.addEventListener('pointerdown', unlock, { passive: true, capture: true });
      document.addEventListener('touchstart', unlock, { passive: true, capture: true });
      document.addEventListener('keydown', unlock, { passive: true, capture: true });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.ctx && !this.muted) {
          if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
            this.ctx.resume().catch(() => {});
          }
        }
      });
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;

      if (!this.ctx) {
        try {
          this.ctx = new Ctx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = 0.88;

          if (typeof this.ctx.createDynamicsCompressor === 'function') {
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -14;
            this.compressor.knee.value = 16;
            this.compressor.ratio.value = 4;
            this.compressor.attack.value = 0.003;
            this.compressor.release.value = 0.12;
            this.masterGain.connect(this.compressor);
            this.compressor.connect(this.ctx.destination);
          } else {
            this.masterGain.connect(this.ctx.destination);
          }
        } catch (_) {
          this.ctx = null;
          this.masterGain = null;
          this.compressor = null;
          return null;
        }
      }

      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.25));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      try {
        localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
      } catch (_) {}
      if (this.ctx && this.masterGain) {
        try {
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.88, now, 0.015);
        } catch (_) {}
      }
      return this.muted;
    }

    toggleMute() {
      const next = this.setMuted(!this.muted);
      if (!next) this.playToggle(true, 1);
      return next;
    }

    _voice({
      type = 'sine',
      freq = 440,
      freqEnd = null,
      duration = 0.09,
      attack = 0.006,
      gain = 0.12,
      delay = 0,
      detune = 0,
      filterType = null,
      filterFreq = 2400,
      filterFreqEnd = null,
      filterQ = 1.0
    }) {
      const ctx = this._ensureCtx();
      if (!ctx || !this.masterGain) return;

      const start = ctx.currentTime + Math.max(0, delay);
      const dur = Math.max(0.015, duration);
      const atk = Math.min(Math.max(0.002, attack), dur * 0.4);

      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(24, freq), start);
      if (detune) {
        osc.detune.setValueAtTime(detune, start);
      }
      if (freqEnd !== null && freqEnd !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), start + dur);
      }

      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + atk);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      let filter = null;
      if (filterType) {
        filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.Q.setValueAtTime(filterQ, start);
        filter.frequency.setValueAtTime(Math.max(40, filterFreq), start);
        if (filterFreqEnd !== null && filterFreqEnd !== filterFreq) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterFreqEnd), start + dur);
        }
        osc.connect(filter);
        filter.connect(amp);
      } else {
        osc.connect(amp);
      }

      amp.connect(this.masterGain);
      osc.onended = () => {
        try {
          osc.disconnect();
          if (filter) filter.disconnect();
          amp.disconnect();
        } catch (_) {}
      };
      osc.start(start);
      osc.stop(start + dur + 0.025);
    }

    _noise({
      duration = 0.022,
      attack = 0.002,
      gain = 0.05,
      delay = 0,
      filterType = 'bandpass',
      filterFreq = 2600,
      filterFreqEnd = null,
      filterQ = 1.8
    }) {
      const ctx = this._ensureCtx();
      if (!ctx || !this.masterGain) return;

      const start = ctx.currentTime + Math.max(0, delay);
      const dur = Math.max(0.01, Math.min(0.24, duration));
      const atk = Math.min(Math.max(0.001, attack), dur * 0.35);

      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(filterQ, start);
      filter.frequency.setValueAtTime(Math.max(60, filterFreq), start);
      if (filterFreqEnd !== null && filterFreqEnd !== filterFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreqEnd), start + dur);
      }

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(Math.max(0.0002, gain), start + atk);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      src.connect(filter);
      filter.connect(amp);
      amp.connect(this.masterGain);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          amp.disconnect();
        } catch (_) {}
      };
      src.start(start);
      src.stop(start + dur + 0.02);
    }

    // 兼容旧内部接口
    _tone(opts) {
      return this._voice(opts);
    }

    /** 指标节点切换：按危机等级分层的机械锁扣 + 谐波确认 */
    playToggle(active, tier = 1) {
      if (active) {
        const rootMap = { 1: 523.25, 2: 587.33, dual: 659.25, 3: 739.99 };
        const base = rootMap[tier] || 523.25;
        // 精密机械卡榫瞬态
        this._noise({ duration: 0.014, gain: 0.045, filterType: 'bandpass', filterFreq: 3100, filterQ: 2.2 });
        // 温润主音上扬
        this._voice({
          type: 'triangle',
          freq: base * 0.92,
          freqEnd: base,
          duration: 0.075,
          attack: 0.004,
          gain: 0.11,
          filterType: 'lowpass',
          filterFreq: 2600
        });
        // 纯五度清脆泛音
        this._voice({
          type: 'sine',
          freq: base * 1.498,
          duration: 0.095,
          attack: 0.005,
          gain: 0.068,
          delay: 0.028
        });
        // 高阶/双刃指标追加一层金属微光
        if (tier === 3 || tier === 'dual') {
          this._voice({
            type: 'sine',
            freq: base * 2,
            duration: 0.11,
            attack: 0.006,
            gain: 0.04,
            delay: 0.045
          });
        }
      } else {
        this._noise({ duration: 0.012, gain: 0.032, filterType: 'bandpass', filterFreq: 1800, filterQ: 1.8 });
        this._voice({
          type: 'triangle',
          freq: 420,
          freqEnd: 270,
          duration: 0.065,
          attack: 0.004,
          gain: 0.085,
          filterType: 'lowpass',
          filterFreq: 1500
        });
      }
    }

    /** 互斥/未解锁阻断：浑厚克制的低频双叩，不刺耳 */
    playLocked() {
      this._noise({ duration: 0.016, gain: 0.03, filterType: 'bandpass', filterFreq: 900, filterQ: 1.4 });
      this._voice({
        type: 'triangle',
        freq: 196,
        freqEnd: 150,
        duration: 0.065,
        attack: 0.004,
        gain: 0.11,
        filterType: 'lowpass',
        filterFreq: 560
      });
      this._voice({
        type: 'triangle',
        freq: 155,
        freqEnd: 118,
        duration: 0.085,
        attack: 0.004,
        gain: 0.10,
        delay: 0.068,
        filterType: 'lowpass',
        filterFreq: 480
      });
    }

    /** 行动部署启动：低频推进引擎 + 滤波扫频 + 战术三和弦锁入 */
    playDeploy() {
      // 低频点火冲击
      this._voice({
        type: 'sine',
        freq: 84,
        freqEnd: 46,
        duration: 0.24,
        attack: 0.006,
        gain: 0.19
      });
      // 滤波模拟合成扫频
      this._voice({
        type: 'sawtooth',
        freq: 146.83,
        freqEnd: 293.66,
        duration: 0.26,
        attack: 0.018,
        gain: 0.085,
        filterType: 'lowpass',
        filterFreq: 340,
        filterFreqEnd: 2300,
        filterQ: 2.4
      });
      // 气流过场瞬态
      this._noise({
        duration: 0.18,
        attack: 0.03,
        gain: 0.04,
        delay: 0.04,
        filterType: 'bandpass',
        filterFreq: 900,
        filterFreqEnd: 3400,
        filterQ: 1.2
      });
      // 战术锁入清澈和弦 (D5 + A5 + D6)
      this._voice({ type: 'triangle', freq: 587.33, duration: 0.22, attack: 0.008, gain: 0.095, delay: 0.12, filterType: 'lowpass', filterFreq: 3000 });
      this._voice({ type: 'sine', freq: 880.0, duration: 0.24, attack: 0.008, gain: 0.085, delay: 0.17 });
      this._voice({ type: 'sine', freq: 1174.66, duration: 0.28, attack: 0.01, gain: 0.068, delay: 0.22 });
    }

    /** 答对：五声音阶连击递增 + 温润晶振双音 + 里程碑高亮泛音 */
    playCorrect(combo = 1) {
      const c = Math.max(1, Math.floor(Number(combo) || 1));
      const idx = Math.min(c - 1, COMBO_PENTATONIC_HZ.length - 1);
      const f = COMBO_PENTATONIC_HZ[idx];

      // 轻微拨片空气感
      this._noise({ duration: 0.01, gain: 0.028, filterType: 'highpass', filterFreq: 3400, filterQ: 1.0 });
      // 主音：温暖三角波经低通柔化
      this._voice({
        type: 'triangle',
        freq: f * 0.985,
        freqEnd: f,
        duration: 0.10,
        attack: 0.004,
        gain: 0.115,
        filterType: 'lowpass',
        filterFreq: 3200
      });
      // 响应音：纯五度/高八度晶振余韵
      this._voice({
        type: 'sine',
        freq: f * 1.498,
        duration: 0.15,
        attack: 0.006,
        gain: 0.082,
        delay: 0.045
      });

      // 每 5 连击增加一次高八度晶耀微光
      if (c >= 5 && c % 5 === 0) {
        this._voice({
          type: 'sine',
          freq: Math.min(2637, f * 2),
          duration: 0.22,
          attack: 0.008,
          gain: 0.058,
          delay: 0.08
        });
      }
    }

    /** 二次机会/重试预警：克制清晰的琥珀色战术提示音 */
    playRetryWarn() {
      this._voice({
        type: 'triangle',
        freq: 440,
        freqEnd: 349.23,
        duration: 0.11,
        attack: 0.006,
        gain: 0.105,
        filterType: 'lowpass',
        filterFreq: 1300
      });
      this._voice({
        type: 'sine',
        freq: 329.63,
        freqEnd: 293.66,
        duration: 0.14,
        attack: 0.006,
        gain: 0.09,
        delay: 0.085
      });
    }

    /** 答错/扣血：低频沉稳重击 + 滤波小二度下行（有力但不刺耳） */
    playWrong() {
      // 低频顿挫冲击
      this._voice({
        type: 'sine',
        freq: 130,
        freqEnd: 56,
        duration: 0.22,
        attack: 0.005,
        gain: 0.19
      });
      // 滤波失谐张力层
      this._voice({
        type: 'sawtooth',
        freq: 233.08,
        freqEnd: 155.56,
        duration: 0.20,
        attack: 0.008,
        gain: 0.085,
        filterType: 'lowpass',
        filterFreq: 760,
        filterFreqEnd: 260,
        filterQ: 1.6
      });
      this._voice({
        type: 'triangle',
        freq: 174.61,
        freqEnd: 116.54,
        duration: 0.22,
        attack: 0.008,
        gain: 0.085,
        delay: 0.045,
        filterType: 'lowpass',
        filterFreq: 540
      });
      this._noise({
        duration: 0.045,
        gain: 0.045,
        filterType: 'lowpass',
        filterFreq: 700,
        filterFreqEnd: 220
      });
    }

    /** 追猎/畸变警报：高精度声呐双脉冲，紧迫但不刺耳 */
    playChaseAlert() {
      this._voice({
        type: 'triangle',
        freq: 880,
        freqEnd: 740,
        duration: 0.085,
        attack: 0.004,
        gain: 0.095,
        delay: 0.09,
        filterType: 'lowpass',
        filterFreq: 2100
      });
      this._voice({
        type: 'sine',
        freq: 1046.5,
        freqEnd: 880,
        duration: 0.11,
        attack: 0.004,
        gain: 0.09,
        delay: 0.19
      });
      this._noise({
        duration: 0.018,
        gain: 0.025,
        delay: 0.09,
        filterType: 'bandpass',
        filterFreq: 2400,
        filterQ: 2.6
      });
    }

    /** 汲取/时间回充：清亮顺滑的能量上吸扫频 */
    playSiphon() {
      this._voice({
        type: 'sine',
        freq: 587.33,
        freqEnd: 1174.66,
        duration: 0.15,
        attack: 0.01,
        gain: 0.085,
        delay: 0.03
      });
      this._voice({
        type: 'triangle',
        freq: 880,
        freqEnd: 1760,
        duration: 0.14,
        attack: 0.012,
        gain: 0.055,
        delay: 0.075,
        filterType: 'lowpass',
        filterFreq: 3600
      });
      this._noise({
        duration: 0.10,
        attack: 0.02,
        gain: 0.024,
        delay: 0.03,
        filterType: 'bandpass',
        filterFreq: 1600,
        filterFreqEnd: 4200,
        filterQ: 2.0
      });
    }

    /** 回复生命：温暖治愈的大九和弦琶音 */
    playHeal() {
      const notes = [587.33, 739.99, 880.00, 1108.73, 1318.51];
      notes.forEach((f, idx) => {
        this._voice({
          type: 'sine',
          freq: f,
          duration: 0.24,
          attack: 0.012,
          gain: 0.078 - idx * 0.006,
          delay: idx * 0.052
        });
      });
    }

    /** 倒计时嘀嗒：精密石英战术节拍，最后 3 秒强化双脉冲心跳 */
    playTimerTick(secLeft = 10) {
      const urgent = Number(secLeft) > 0 && Number(secLeft) <= 3;
      this._noise({
        duration: 0.012,
        gain: urgent ? 0.048 : 0.032,
        filterType: 'bandpass',
        filterFreq: urgent ? 3600 : 3000,
        filterQ: 3.0
      });
      this._voice({
        type: 'sine',
        freq: urgent ? 1318.5 : 1046.5,
        duration: 0.036,
        attack: 0.002,
        gain: urgent ? 0.078 : 0.052
      });
      if (urgent) {
        this._voice({
          type: 'sine',
          freq: 880,
          duration: 0.042,
          attack: 0.003,
          gain: 0.052,
          delay: 0.078
        });
      }
    }

    /** 轻量 UI 点击与打字键帽反馈（带节流防连发过载） */
    playKeyTap() {
      const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (nowMs - this._lastTapMs < 24) return;
      this._lastTapMs = nowMs;

      this._noise({
        duration: 0.011,
        gain: 0.034,
        filterType: 'bandpass',
        filterFreq: 2900,
        filterQ: 2.3
      });
      this._voice({
        type: 'triangle',
        freq: 540,
        freqEnd: 270,
        duration: 0.024,
        attack: 0.002,
        gain: 0.048,
        filterType: 'lowpass',
        filterFreq: 1650
      });
    }

    /** 行动胜利：宽广明快的战术凯旋和弦（高评级额外叠加泛音微光） */
    playVictory(rankCode = '') {
      // 温暖低音铺底 (D3 + A3)
      this._voice({ type: 'triangle', freq: 146.83, duration: 0.65, attack: 0.02, gain: 0.09, filterType: 'lowpass', filterFreq: 680 });
      this._voice({ type: 'sine', freq: 220.0, duration: 0.62, attack: 0.025, gain: 0.07, delay: 0.06 });

      // 上行主旋律 (D5 - F#5 - A5 - D6)
      const melody = [
        { f: 587.33, d: 0.0, dur: 0.24, g: 0.10 },
        { f: 739.99, d: 0.085, dur: 0.24, g: 0.10 },
        { f: 880.00, d: 0.17, dur: 0.28, g: 0.105 },
        { f: 1174.66, d: 0.27, dur: 0.52, g: 0.11 }
      ];
      melody.forEach((n) => {
        this._voice({
          type: 'triangle',
          freq: n.f,
          duration: n.dur,
          attack: 0.008,
          gain: n.g,
          delay: n.d,
          filterType: 'lowpass',
          filterFreq: 3400
        });
        this._voice({
          type: 'sine',
          freq: n.f,
          detune: 4,
          duration: n.dur + 0.08,
          attack: 0.012,
          gain: n.g * 0.55,
          delay: n.d
        });
      });

      // 高评级 (S / V / φ) 额外叠加晶澈终末尾音
      const highRank = /^(S|V|φ|PHI)$/i.test(String(rankCode || '').trim());
      this._voice({
        type: 'sine',
        freq: highRank ? 1479.98 : 1318.51,
        duration: 0.56,
        attack: 0.018,
        gain: highRank ? 0.078 : 0.055,
        delay: 0.36
      });
      if (highRank) {
        this._voice({
          type: 'sine',
          freq: 1760.0,
          duration: 0.52,
          attack: 0.02,
          gain: 0.052,
          delay: 0.44
        });
      }
    }

    /** 行动失败：低通收束的战术断电衰减乐句 */
    playDefeat() {
      // 低频断电下潜
      this._voice({
        type: 'sine',
        freq: 92,
        freqEnd: 42,
        duration: 0.68,
        attack: 0.02,
        gain: 0.16
      });
      const notes = [329.63, 293.66, 246.94, 174.61];
      notes.forEach((f, idx) => {
        this._voice({
          type: 'sawtooth',
          freq: f,
          freqEnd: f * 0.92,
          duration: 0.28,
          attack: 0.012,
          gain: 0.068,
          delay: idx * 0.115,
          filterType: 'lowpass',
          filterFreq: Math.max(340, 1100 - idx * 210),
          filterFreqEnd: 240,
          filterQ: 1.2
        });
        this._voice({
          type: 'triangle',
          freq: f * 0.5,
          duration: 0.30,
          attack: 0.014,
          gain: 0.062,
          delay: idx * 0.115,
          filterType: 'lowpass',
          filterFreq: 480
        });
      });
    }

    /** PRTS 战术终端接入 / 步骤推进轻音：清冷晶振双脉冲 */
    playPrtsPing() {
      this._noise({
        duration: 0.012,
        gain: 0.022,
        filterType: 'bandpass',
        filterFreq: 3400,
        filterQ: 2.8
      });
      this._voice({
        type: 'sine',
        freq: 783.99, // G5
        duration: 0.065,
        attack: 0.004,
        gain: 0.068
      });
      this._voice({
        type: 'triangle',
        freq: 1174.66, // D6
        duration: 0.11,
        attack: 0.005,
        gain: 0.06,
        delay: 0.042,
        filterType: 'lowpass',
        filterFreq: 3200
      });
    }

    /** PRTS 关键信息输入轻音：仅在音频上下文已解锁时发声，避免自动弹出触发浏览器拦截 */
    playPrtsTypeTick() {
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.masterGain) return;
      const nowMs = performance.now();
      if (nowMs - (this._lastPrtsTickMs || 0) < 42) return;
      this._lastPrtsTickMs = nowMs;

      this._voice({
        type: 'triangle',
        freq: 1480,
        freqEnd: 1120,
        duration: 0.022,
        attack: 0.002,
        gain: 0.022,
        filterType: 'bandpass',
        filterFreq: 2200,
        filterQ: 2.0
      });
    }

    /** PRTS 演习节点完成确认音：干净上行战术三连音 */
    playPrtsComplete() {
      const notes = [587.33, 880.0, 1174.66]; // D5 - A5 - D6
      notes.forEach((f, idx) => {
        this._voice({
          type: idx === 2 ? 'sine' : 'triangle',
          freq: f,
          duration: idx === 2 ? 0.26 : 0.12,
          attack: 0.006,
          gain: 0.072,
          delay: idx * 0.065,
          filterType: idx === 2 ? null : 'lowpass',
          filterFreq: 3200
        });
      });
    }
  }

  global.CrisisAudio = new CrisisAudioEngine();
})(typeof window !== 'undefined' ? window : globalThis);
