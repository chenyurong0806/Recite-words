/**
 * AI 实时语音 & TTS 朗读客户端引擎（Toy 打包自动隔离）
 * 支持：
 * - 通过 Supabase Edge Function WebSocket 中继安全连接 Google Gemini Live API
 *   * 官方 realtimeInput.audio (16 kHz 16-bit PCM) 实时推流
 *   * 24 kHz PCM 实时音频流调度播放（支持打断与静音原生音频以走 4-TTS 免费层配音）
 *   * 心跳保活与服务端详细错误透传
 * - AI 听写录音自动转码标准 16 kHz 单声道 WAV（兼容全平台浏览器与全部 Google Transcribe 模型）
 * - Gemini TTS 音频解码与播放（自动封装 audio/L16 PCM 为标准 WAV）
 * Module: assets/js/core/ai-live-audio.js
 */

(function () {
    'use strict';

    let activeTtsAudio = null;
    let activeTtsBlobUrl = '';
    let activeTtsOnEnd = null;
    let activeStreamPlayerStop = null;
    let activeMicCaptureCount = 0;

    function _applyRecordingAudioSessionType(preferred = 'play-and-record') {
        try {
            if (typeof navigator !== 'undefined' && navigator.audioSession) {
                if (navigator.audioSession.type !== preferred) {
                    navigator.audioSession.type = preferred;
                }
                return true;
            }
        } catch (e) {
            if (preferred !== 'auto') {
                try {
                    navigator.audioSession.type = 'auto';
                    return true;
                } catch (e2) { }
            }
        }
        return false;
    }

    function _enterRecordingAudioSession() {
        activeMicCaptureCount++;
        stopTts();
        try {
            if (typeof window.setMobileRecordingAudioSession === 'function') {
                window.setMobileRecordingAudioSession(true);
            }
        } catch (e) { }
        window.__isVoiceInputRecording = true;
        _applyRecordingAudioSessionType('play-and-record');
    }

    function _leaveRecordingAudioSession() {
        activeMicCaptureCount = Math.max(0, activeMicCaptureCount - 1);
        if (activeMicCaptureCount > 0) return;
        try {
            if (typeof window.setMobileRecordingAudioSession === 'function') {
                window.setMobileRecordingAudioSession(false);
                return;
            }
        } catch (e) { }
        window.__isVoiceInputRecording = false;
        try {
            if (typeof window.releaseMobilePlaybackAudioSession === 'function') {
                window.releaseMobilePlaybackAudioSession();
            } else if (typeof navigator !== 'undefined' && navigator.audioSession) {
                navigator.audioSession.type = 'ambient';
            }
        } catch (e) { }
    }

    async function _acquireMicStreamWithAudioSession(audioConstraints) {
        _applyRecordingAudioSessionType('play-and-record');
        try {
            return await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
        } catch (err) {
            const msg = String((err && err.message) || err || '');
            if (/AudioSession|audio capture/i.test(msg) && typeof navigator !== 'undefined' && navigator.audioSession) {
                const nextType = navigator.audioSession.type === 'play-and-record' ? 'auto' : 'play-and-record';
                _applyRecordingAudioSessionType(nextType);
                await new Promise((resolve) => setTimeout(resolve, 60));
                return await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
            }
            throw err;
        }
    }

    // 共享原生硬件采样率 AudioContext（latencyHint: 'playback'，避免频繁创建销毁与非原生采样率重采样抖动）
    let sharedPlaybackCtx = null;
    let sharedWorkletPromise = null;
    let sharedWorkletOk = null; // null | true | false

    const WORKLET_PROCESSOR_NAME = 'wordtrace-pcm-ring-player';
    const WORKLET_PROCESSOR_CODE = `
class WordtracePcmRingProcessor extends AudioWorkletProcessor {
    constructor(opts) {
        super();
        const po = (opts && opts.processorOptions) || {};
        this.prebufferSec = Math.max(0.04, Number(po.prebufferSec) || 0.16);
        this.rebufferSec = Math.max(0.04, Number(po.rebufferSec) || 0.13);
        this.queue = [];
        this.readPos = 0;
        this.playing = false;
        this.needRebuffer = false;
        this.underrunCount = 0;
        this.eos = false;
        this.fadeGain = 0;
        this.fadeStep = 1 / Math.max(1, Math.round(sampleRate * 0.005));
        this.lastOut = 0;
        this.levelSumSq = 0;
        this.levelCount = 0;
        this.levelReportSamples = Math.max(128, Math.round(sampleRate * 0.05));
        this.disposed = false;
        this.port.onmessage = (e) => {
            const d = e && e.data;
            if (!d) return;
            if (d.type === 'push' && d.samples && d.samples.length > 0) {
                const rate = Number(d.rate) || 24000;
                this.eos = false;
                this.queue.push({ samples: d.samples, rate, tag: d.tag || null });
            } else if (d.type === 'eos') {
                this.eos = true;
                if (!this.playing && this._bufferedSec() <= 0.0005) {
                    this.eos = false;
                    this.underrunCount = 0;
                    this.levelSumSq = 0;
                    this.levelCount = 0;
                    this.port.postMessage({ type: 'level', rms: 0 });
                    this.port.postMessage({ type: 'idle' });
                }
            } else if (d.type === 'clear') {
                this.queue = [];
                this.readPos = 0;
                this.playing = false;
                this.needRebuffer = false;
                this.underrunCount = 0;
                this.eos = false;
                this.fadeGain = 0;
                this.lastOut = 0;
                this.levelSumSq = 0;
                this.levelCount = 0;
                this.port.postMessage({ type: 'level', rms: 0 });
            } else if (d.type === 'dispose') {
                this.queue = [];
                this.disposed = true;
            }
        };
    }

    _bufferedSec() {
        if (!this.queue.length) return 0;
        let total = 0;
        for (let k = 0; k < this.queue.length; k++) {
            total += this.queue[k].samples.length / this.queue[k].rate;
        }
        return Math.max(0, total - (this.readPos / this.queue[0].rate));
    }

    process(inputs, outputs) {
        if (this.disposed) return false;
        const output = outputs[0];
        if (!output || !output[0]) return true;
        const ch = output[0];
        const frames = ch.length;

        if (!this.playing) {
            const bufSec = this._bufferedSec();
            const adaptiveRebuf = Math.min(0.9, this.rebufferSec + Math.min(this.underrunCount, 4) * 0.12);
            const target = this.needRebuffer ? adaptiveRebuf : this.prebufferSec;
            if (bufSec > 0.0005 && (bufSec >= target || this.eos)) {
                this.playing = true;
                this.needRebuffer = false;
                this.fadeGain = 0;
                this.levelSumSq = 0;
                this.levelCount = 0;
                this.port.postMessage({ type: 'start' });
            } else {
                for (let i = 0; i < frames; i++) {
                    this.lastOut *= 0.85;
                    ch[i] = this.lastOut;
                }
                for (let c = 1; c < output.length; c++) output[c].set(ch);
                return true;
            }
        }

        let i = 0;
        while (i < frames && this.queue.length > 0) {
            const cur = this.queue[0];
            if (cur.tag) {
                this.port.postMessage({ type: 'marker', tag: cur.tag });
                cur.tag = null;
            }
            const samples = cur.samples;
            const len = samples.length;
            const step = cur.rate / sampleRate;
            const idx = Math.floor(this.readPos);
            if (idx >= len) {
                this.queue.shift();
                this.readPos -= len;
                if (this.readPos < 0) this.readPos = 0;
                continue;
            }
            const frac = this.readPos - idx;
            const s0 = samples[idx];
            const s1 = (idx + 1 < len)
                ? samples[idx + 1]
                : (this.queue.length > 1 ? this.queue[1].samples[0] : s0);
            let val = s0 + (s1 - s0) * frac;
            if (this.fadeGain < 1) {
                this.fadeGain = Math.min(1, this.fadeGain + this.fadeStep);
                val *= this.fadeGain;
            }
            ch[i++] = val;
            this.lastOut = val;
            this.levelSumSq += val * val;
            this.levelCount++;
            if (this.levelCount >= this.levelReportSamples) {
                this.port.postMessage({ type: 'level', rms: Math.sqrt(this.levelSumSq / this.levelCount) });
                this.levelSumSq = 0;
                this.levelCount = 0;
            }
            this.readPos += step;
            while (this.queue.length > 0 && Math.floor(this.readPos) >= this.queue[0].samples.length) {
                this.readPos -= this.queue[0].samples.length;
                this.queue.shift();
            }
        }

        if (i < frames) {
            for (; i < frames; i++) {
                this.lastOut *= 0.88;
                ch[i] = this.lastOut;
            }
            this.playing = false;
            this.fadeGain = 0;
            this.levelSumSq = 0;
            this.levelCount = 0;
            this.port.postMessage({ type: 'level', rms: 0 });
            if (this.eos) {
                this.eos = false;
                this.needRebuffer = false;
                this.underrunCount = 0;
                this.readPos = 0;
                this.port.postMessage({ type: 'idle' });
            } else {
                this.needRebuffer = true;
                this.underrunCount++;
            }
        }

        for (let c = 1; c < output.length; c++) {
            output[c].set(ch);
        }
        return true;
    }
}
registerProcessor('${WORKLET_PROCESSOR_NAME}', WordtracePcmRingProcessor);
`;

    function _getSharedPlaybackCtx() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!sharedPlaybackCtx || sharedPlaybackCtx.state === 'closed') {
            try {
                sharedPlaybackCtx = new Ctx({ latencyHint: 'playback' });
            } catch (e) {
                sharedPlaybackCtx = new Ctx();
            }
            sharedWorkletPromise = null;
            sharedWorkletOk = null;
        }
        if (sharedPlaybackCtx.state === 'suspended') {
            sharedPlaybackCtx.resume().catch(() => { });
        }
        return sharedPlaybackCtx;
    }

    function _ensureWorkletLoaded(ctx) {
        if (!ctx || !ctx.audioWorklet || typeof window.AudioWorkletNode !== 'function') {
            sharedWorkletOk = false;
            return Promise.resolve(false);
        }
        if (sharedWorkletOk === true) return Promise.resolve(true);
        if (sharedWorkletOk === false) return Promise.resolve(false);
        if (!sharedWorkletPromise) {
            sharedWorkletPromise = (async () => {
                let blobUrl = '';
                try {
                    const blob = new Blob([WORKLET_PROCESSOR_CODE], { type: 'application/javascript' });
                    blobUrl = URL.createObjectURL(blob);
                    await ctx.audioWorklet.addModule(blobUrl);
                    sharedWorkletOk = true;
                    return true;
                } catch (e) {
                    sharedWorkletOk = false;
                    return false;
                } finally {
                    if (blobUrl) {
                        try { URL.revokeObjectURL(blobUrl); } catch (e) { }
                    }
                }
            })();
        }
        return sharedWorkletPromise;
    }

    function _decodeRawBytesToMonoFloat32(rawBytes, mimeType) {
        if (!rawBytes || rawBytes.byteLength < 2) return null;
        const lower = String(mimeType || '').toLowerCase();
        const isRiffWav = rawBytes.length >= 12
            && rawBytes[0] === 0x52 && rawBytes[1] === 0x49 && rawBytes[2] === 0x46 && rawBytes[3] === 0x46;

        if (!isRiffWav && (lower.includes('l16') || lower.includes('pcm') || (!lower.includes('mpeg') && !lower.includes('mp3') && !lower.includes('ogg') && !lower.includes('mp4') && !lower.includes('webm')))) {
            const sr = _parseSampleRateFromMime(mimeType, 24000);
            const samples = Math.floor(rawBytes.byteLength / 2);
            if (samples <= 0) return null;
            const pcmSlice = rawBytes.subarray(0, samples * 2);
            const float32 = new Float32Array(samples);
            const view = new DataView(pcmSlice.buffer, pcmSlice.byteOffset, pcmSlice.byteLength);
            for (let i = 0; i < samples; i++) {
                float32[i] = view.getInt16(i * 2, true) / 32768;
            }
            return { float32, sampleRate: sr, pcmBytes: pcmSlice };
        }

        if (isRiffWav && rawBytes.byteLength > 44) {
            const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
            const audioFmt = view.getUint16(20, true);
            const channels = view.getUint16(22, true);
            const sampleRate = view.getUint32(24, true);
            const bitsPerSample = view.getUint16(34, true);
            if (audioFmt === 1 && bitsPerSample === 16 && channels >= 1 && sampleRate >= 8000) {
                let off = 12;
                while (off + 8 <= rawBytes.byteLength) {
                    const id = String.fromCharCode(rawBytes[off], rawBytes[off + 1], rawBytes[off + 2], rawBytes[off + 3]);
                    const sz = view.getUint32(off + 4, true);
                    if (id === 'data') {
                        const dataStart = off + 8;
                        const dataLen = Math.min(sz, rawBytes.byteLength - dataStart);
                        const frameCount = Math.floor(dataLen / (2 * channels));
                        if (frameCount > 0) {
                            const float32 = new Float32Array(frameCount);
                            if (channels === 1) {
                                const pcmSlice = rawBytes.subarray(dataStart, dataStart + frameCount * 2);
                                for (let i = 0; i < frameCount; i++) {
                                    float32[i] = view.getInt16(dataStart + i * 2, true) / 32768;
                                }
                                return { float32, sampleRate, pcmBytes: pcmSlice };
                            }
                            for (let i = 0; i < frameCount; i++) {
                                let sum = 0;
                                for (let c = 0; c < channels; c++) {
                                    sum += view.getInt16(dataStart + (i * channels + c) * 2, true) / 32768;
                                }
                                float32[i] = sum / channels;
                            }
                            return { float32, sampleRate, pcmBytes: null };
                        }
                        break;
                    }
                    off += 8 + sz;
                }
            }
        }
        return null;
    }

    // ------------------------------------------------------------------------
    // 连续低抖动 PCM 输出器：优先独立音频线程 AudioWorklet 环形队列，降级为合并防抖 BufferSource 队列
    // ------------------------------------------------------------------------
    function _createContinuousPcmOutput(options = {}) {
        const prebufferSec = Math.max(0.05, (Number(options.prebufferMs) || 170) / 1000);
        const rebufferSec = Math.max(0.05, (Number(options.rebufferMs) || 130) / 1000);
        const onStart = typeof options.onStart === 'function' ? options.onStart : () => {};
        const onIdle = typeof options.onIdle === 'function' ? options.onIdle : () => {};
        const onMarker = typeof options.onMarker === 'function' ? options.onMarker : () => {};
        const onOutputLevel = typeof options.onOutputLevel === 'function' ? options.onOutputLevel : () => {};

        let disposed = false;
        let mode = 'init'; // 'init' | 'loading' | 'worklet' | 'fallback'
        let workletNode = null;
        let pendingOps = []; // [{ type: 'push', samples, rate, tag } | { type: 'eos' }]

        // 降级路径（无 AudioWorklet 时的合块防抖 BufferSource 调度器）
        let fbQueue = []; // [{ samples: Float32Array, rate: number, tag: any }]
        let fbBufferedSec = 0;
        let fbActiveSources = [];
        let fbMarkerTimers = [];
        let fbNextTime = 0;
        let fbStarted = false;
        let fbEos = false;
        let fbFlushTimer = 0;

        function _applyMicroFade(arr, sr, fadeIn, fadeOut) {
            const fadeLen = Math.min(Math.floor(arr.length / 2), Math.max(16, Math.round(sr * 0.004)));
            if (fadeIn) {
                for (let i = 0; i < fadeLen; i++) arr[i] *= (i / fadeLen);
            }
            if (fadeOut) {
                for (let i = 0; i < fadeLen; i++) arr[arr.length - 1 - i] *= (i / fadeLen);
            }
        }

        function _fbFlush(force = false) {
            if (disposed) return;
            if (fbFlushTimer) { clearTimeout(fbFlushTimer); fbFlushTimer = 0; }
            const ctx = _getSharedPlaybackCtx();
            if (!ctx) return;
            if (!fbQueue.length) {
                if (fbEos && fbActiveSources.length === 0) {
                    fbEos = false;
                    fbStarted = false;
                    try { onOutputLevel(0); } catch (e) { }
                    try { onIdle(); } catch (e) { }
                }
                return;
            }
            const isFallbackUnderrun = !fbStarted || fbNextTime < ctx.currentTime + 0.015;
            const minSec = isFallbackUnderrun ? (fbStarted ? rebufferSec : prebufferSec) : 0.12;
            if (!force && !fbEos && fbBufferedSec < minSec) {
                fbFlushTimer = window.setTimeout(() => _fbFlush(true), Math.round(minSec * 1000));
                return;
            }

            // 按同采样率合并连续小片为一块，显著降低调度次数并避免片间爆音
            while (fbQueue.length > 0) {
                const rate = fbQueue[0].rate;
                let count = 0;
                let totalLen = 0;
                while (count < fbQueue.length && fbQueue[count].rate === rate) {
                    totalLen += fbQueue[count].samples.length;
                    count++;
                }
                const merged = new Float32Array(totalLen);
                const markers = [];
                let off = 0;
                for (let k = 0; k < count; k++) {
                    if (fbQueue[k].tag) {
                        markers.push({ offsetSec: off / rate, tag: fbQueue[k].tag });
                    }
                    merged.set(fbQueue[k].samples, off);
                    off += fbQueue[k].samples.length;
                }
                fbQueue.splice(0, count);
                fbBufferedSec = Math.max(0, fbBufferedSec - (totalLen / rate));

                const now = ctx.currentTime;
                const isUnderrunOrFirst = !fbStarted || fbNextTime < now + 0.008;
                _applyMicroFade(merged, rate, isUnderrunOrFirst, fbEos && fbQueue.length === 0);

                // 计算降级播放块 RMS 供回声/打断门限使用
                let chunkSq = 0;
                let chunkCnt = 0;
                for (let s = 0; s < totalLen; s += 8) {
                    chunkSq += merged[s] * merged[s];
                    chunkCnt++;
                }
                const chunkRms = chunkCnt > 0 ? Math.sqrt(chunkSq / chunkCnt) : 0;

                const buf = ctx.createBuffer(1, totalLen, rate);
                buf.getChannelData(0).set(merged);
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(ctx.destination);
                const startAt = isUnderrunOrFirst ? (now + 0.045) : fbNextTime;
                src.start(startAt);
                fbNextTime = startAt + buf.duration;
                fbActiveSources.push(src);
                try { onOutputLevel(chunkRms); } catch (e) { }
                if (markers.length > 0) {
                    for (let m = 0; m < markers.length; m++) {
                        const mk = markers[m];
                        const delayMs = Math.max(0, Math.round((startAt + mk.offsetSec - ctx.currentTime) * 1000));
                        const timerId = window.setTimeout(() => {
                            const ti = fbMarkerTimers.indexOf(timerId);
                            if (ti >= 0) fbMarkerTimers.splice(ti, 1);
                            if (!disposed) {
                                try { onMarker(mk.tag); } catch (e) { }
                            }
                        }, delayMs);
                        fbMarkerTimers.push(timerId);
                    }
                }
                if (!fbStarted) {
                    fbStarted = true;
                    try { onStart(); } catch (e) { }
                }
                src.onended = () => {
                    const idx = fbActiveSources.indexOf(src);
                    if (idx >= 0) fbActiveSources.splice(idx, 1);
                    if (fbActiveSources.length === 0 && fbQueue.length === 0 && fbEos && !disposed) {
                        fbEos = false;
                        fbStarted = false;
                        try { onOutputLevel(0); } catch (e) { }
                        try { onIdle(); } catch (e) { }
                    }
                };
            }
        }

        function _init() {
            const ctx = _getSharedPlaybackCtx();
            if (!ctx) {
                mode = 'fallback';
                return;
            }
            if (sharedWorkletOk === true) {
                _attachWorklet(ctx);
                return;
            }
            if (sharedWorkletOk === false) {
                mode = 'fallback';
                return;
            }
            mode = 'loading';
            _ensureWorkletLoaded(ctx).then((ok) => {
                if (disposed) return;
                if (ok && ctx === sharedPlaybackCtx && ctx.state !== 'closed') {
                    _attachWorklet(ctx);
                } else {
                    mode = 'fallback';
                    _drainPendingToFallback();
                }
            });
        }

        function _attachWorklet(ctx) {
            if (disposed || workletNode) return;
            try {
                const node = new window.AudioWorkletNode(ctx, WORKLET_PROCESSOR_NAME, {
                    numberOfInputs: 0,
                    numberOfOutputs: 1,
                    outputChannelCount: [2],
                    processorOptions: { prebufferSec, rebufferSec }
                });
                node.port.onmessage = (e) => {
                    if (disposed) return;
                    const d = e && e.data;
                    if (!d) return;
                    if (d.type === 'start') {
                        try { onStart(); } catch (err) { }
                    } else if (d.type === 'marker') {
                        try { onMarker(d.tag); } catch (err) { }
                    } else if (d.type === 'level') {
                        try { onOutputLevel(Number(d.rms) || 0); } catch (err) { }
                    } else if (d.type === 'idle') {
                        try { onOutputLevel(0); } catch (err) { }
                        try { onIdle(); } catch (err) { }
                    }
                };
                node.connect(ctx.destination);
                workletNode = node;
                mode = 'worklet';
                for (let i = 0; i < pendingOps.length; i++) {
                    const op = pendingOps[i];
                    if (op.type === 'push') {
                        node.port.postMessage({ type: 'push', samples: op.samples, rate: op.rate, tag: op.tag || null }, [op.samples.buffer]);
                    } else if (op.type === 'eos') {
                        node.port.postMessage({ type: 'eos' });
                    }
                }
                pendingOps = [];
            } catch (e) {
                sharedWorkletOk = false;
                mode = 'fallback';
                _drainPendingToFallback();
            }
        }

        function _drainPendingToFallback() {
            for (let i = 0; i < pendingOps.length; i++) {
                const op = pendingOps[i];
                if (op.type === 'push') {
                    fbQueue.push({ samples: op.samples, rate: op.rate, tag: op.tag || null });
                    fbBufferedSec += op.samples.length / op.rate;
                } else if (op.type === 'eos') {
                    fbEos = true;
                }
            }
            pendingOps = [];
            _fbFlush(fbEos);
        }

        function warmUp() {
            if (disposed) return;
            _getSharedPlaybackCtx();
            if (mode === 'init') _init();
        }

        function pushFloat32(samples, sampleRate = 24000, tag = null) {
            if (disposed || !samples || samples.length === 0) return;
            _getSharedPlaybackCtx();
            if (mode === 'init') _init();
            if (mode === 'worklet' && workletNode) {
                workletNode.port.postMessage({ type: 'push', samples, rate: sampleRate, tag: tag || null }, [samples.buffer]);
                return;
            }
            if (mode === 'fallback') {
                fbQueue.push({ samples, rate: sampleRate, tag: tag || null });
                fbBufferedSec += samples.length / sampleRate;
                _fbFlush(false);
                return;
            }
            pendingOps.push({ type: 'push', samples, rate: sampleRate, tag: tag || null });
        }

        function markEndOfStream() {
            if (disposed) return;
            if (mode === 'worklet' && workletNode) {
                workletNode.port.postMessage({ type: 'eos' });
                return;
            }
            if (mode === 'fallback') {
                fbEos = true;
                _fbFlush(true);
                return;
            }
            pendingOps.push({ type: 'eos' });
        }

        function clear() {
            pendingOps = [];
            if (fbFlushTimer) { clearTimeout(fbFlushTimer); fbFlushTimer = 0; }
            for (let i = 0; i < fbMarkerTimers.length; i++) {
                try { clearTimeout(fbMarkerTimers[i]); } catch (e) { }
            }
            fbMarkerTimers = [];
            fbQueue = [];
            fbBufferedSec = 0;
            fbEos = false;
            fbStarted = false;
            for (let i = 0; i < fbActiveSources.length; i++) {
                try { fbActiveSources[i].onended = null; fbActiveSources[i].stop(); } catch (e) { }
            }
            fbActiveSources = [];
            if (sharedPlaybackCtx && sharedPlaybackCtx.state !== 'closed') {
                fbNextTime = sharedPlaybackCtx.currentTime;
            }
            if (workletNode) {
                try { workletNode.port.postMessage({ type: 'clear' }); } catch (e) { }
            }
        }

        function dispose() {
            if (disposed) return;
            clear();
            disposed = true;
            if (workletNode) {
                try {
                    workletNode.port.onmessage = null;
                    workletNode.port.postMessage({ type: 'dispose' });
                    workletNode.disconnect();
                } catch (e) { }
                workletNode = null;
            }
        }

        return { warmUp, pushFloat32, markEndOfStream, clear, dispose };
    }

    function _base64ToUint8Array(base64) {
        const clean = String(base64 || '').replace(/\s+/g, '');
        const bin = atob(clean);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
            bytes[i] = bin.charCodeAt(i);
        }
        return bytes;
    }

    function _uint8ArrayToBase64(bytes) {
        let binary = '';
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
            const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
            binary += String.fromCharCode.apply(null, slice);
        }
        return btoa(binary);
    }

    function _parseSampleRateFromMime(mimeType, fallbackRate = 24000) {
        const m = String(mimeType || '').match(/rate=(\d+)/i);
        const parsed = m ? Number(m[1]) : 0;
        return (parsed >= 8000 && parsed <= 96000) ? parsed : fallbackRate;
    }

    function _wrapPcm16AsWav(pcmBytes, sampleRate = 24000, numChannels = 1) {
        const dataSize = pcmBytes.byteLength;
        const buffer = new ArrayBuffer(44 + dataSize);
        const view = new DataView(buffer);
        const writeStr = (offset, str) => {
            for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + dataSize, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * numChannels * 2, true);
        view.setUint16(32, numChannels * 2, true);
        view.setUint16(34, 16, true);
        writeStr(36, 'data');
        view.setUint32(40, dataSize, true);
        new Uint8Array(buffer, 44).set(pcmBytes);
        return new Uint8Array(buffer);
    }

    function _encodeFloat32ChunksToWavBase64(chunks, sampleRate = 24000) {
        if (!Array.isArray(chunks) || chunks.length === 0) return null;
        let totalSamples = 0;
        for (let i = 0; i < chunks.length; i++) {
            const c = chunks[i];
            if (c && c.length > 0) totalSamples += c.length;
        }
        if (totalSamples <= 0) return null;
        const pcmBytes = new Uint8Array(totalSamples * 2);
        const view = new DataView(pcmBytes.buffer);
        let offset = 0;
        for (let i = 0; i < chunks.length; i++) {
            const c = chunks[i];
            if (!c || c.length === 0) continue;
            for (let j = 0; j < c.length; j++) {
                const s = Math.max(-1, Math.min(1, c[j]));
                view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
                offset += 2;
            }
        }
        const wavBytes = _wrapPcm16AsWav(pcmBytes, sampleRate || 24000, 1);
        return { base64: _uint8ArrayToBase64(wavBytes), mimeType: 'audio/wav' };
    }

    function _ensurePlayableAudioBlob(base64, mimeType) {
        const rawBytes = _base64ToUint8Array(base64);
        const lower = String(mimeType || '').toLowerCase();
        const isRiffWav = rawBytes.length >= 12
            && rawBytes[0] === 0x52 && rawBytes[1] === 0x49 && rawBytes[2] === 0x46 && rawBytes[3] === 0x46;
        if (isRiffWav) {
            return new Blob([rawBytes], { type: 'audio/wav' });
        }
        if (lower.includes('l16') || lower.includes('pcm') || (!lower.includes('wav') && !lower.includes('mpeg') && !lower.includes('mp3') && !lower.includes('ogg') && !lower.includes('mp4') && !lower.includes('webm'))) {
            const sr = _parseSampleRateFromMime(mimeType, 24000);
            const wavBytes = _wrapPcm16AsWav(rawBytes, sr, 1);
            return new Blob([wavBytes], { type: 'audio/wav' });
        }
        return new Blob([rawBytes], { type: mimeType || 'audio/wav' });
    }

    function stopTts() {
        const streamStop = activeStreamPlayerStop;
        activeStreamPlayerStop = null;
        if (typeof streamStop === 'function') {
            try { streamStop(); } catch (e) { }
        }
        const cb = activeTtsOnEnd;
        activeTtsOnEnd = null;
        if (activeTtsAudio) {
            try {
                activeTtsAudio.onended = null;
                activeTtsAudio.onerror = null;
                activeTtsAudio.pause();
                activeTtsAudio.removeAttribute('src');
                activeTtsAudio.load();
            } catch (e) { }
            activeTtsAudio = null;
        }
        if (activeTtsBlobUrl) {
            try { URL.revokeObjectURL(activeTtsBlobUrl); } catch (e) { }
            activeTtsBlobUrl = '';
        }
        if (typeof cb === 'function') {
            try { cb({ stopped: true }); } catch (e) { }
        }
    }

    function playAudioBase64(base64, mimeType, { onEnd = null, onError = null } = {}) {
        stopTts();
        try {
            if (typeof window.stopCurrentWordPlayback === 'function') {
                window.stopCurrentWordPlayback();
            }
            if (typeof window.ensureMobilePlaybackAudioSession === 'function') {
                window.ensureMobilePlaybackAudioSession();
            }
        } catch (e) { }

        try {
            const blob = _ensurePlayableAudioBlob(base64, mimeType);
            const url = URL.createObjectURL(blob);
            const audio = new Audio();
            audio.playsInline = true;
            try {
                audio.setAttribute('playsinline', '');
                audio.setAttribute('webkit-playsinline', '');
            } catch (e) { }
            audio.src = url;
            activeTtsAudio = audio;
            activeTtsBlobUrl = url;
            activeTtsOnEnd = onEnd;

            const finish = (err) => {
                if (activeTtsAudio === audio) {
                    activeTtsAudio = null;
                    if (activeTtsBlobUrl === url) {
                        try { URL.revokeObjectURL(url); } catch (e) { }
                        activeTtsBlobUrl = '';
                    }
                    const endCb = activeTtsOnEnd;
                    activeTtsOnEnd = null;
                    if (err && typeof onError === 'function') {
                        onError(err);
                    } else if (typeof endCb === 'function') {
                        endCb({ stopped: false });
                    }
                }
            };

            audio.onended = () => finish(null);
            audio.onerror = () => finish(new Error('音频播放失败'));

            const playPromise = audio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch((err) => finish(err));
            }
            return true;
        } catch (err) {
            if (typeof onError === 'function') onError(err);
            return false;
        }
    }

    // ------------------------------------------------------------------------
    // 16 kHz PCM 重采样与标准 WAV 转码
    // ------------------------------------------------------------------------
    function _downsampleTo16kInt16(float32Input, inputSampleRate) {
        const targetRate = 16000;
        if (!float32Input || float32Input.length === 0) return new Int16Array(0);
        if (inputSampleRate === targetRate) {
            const out = new Int16Array(float32Input.length);
            for (let i = 0; i < float32Input.length; i++) {
                const s = Math.max(-1, Math.min(1, float32Input[i]));
                out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
            }
            return out;
        }
        const ratio = inputSampleRate / targetRate;
        const outLen = Math.max(1, Math.floor(float32Input.length / ratio));
        const out = new Int16Array(outLen);
        for (let i = 0; i < outLen; i++) {
            const start = Math.floor(i * ratio);
            const end = Math.min(float32Input.length, Math.floor((i + 1) * ratio));
            let sum = 0;
            let count = 0;
            for (let j = start; j < end; j++) {
                sum += float32Input[j];
                count++;
            }
            const sample = count > 0 ? (sum / count) : float32Input[start];
            const clamped = Math.max(-1, Math.min(1, sample));
            out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF;
        }
        return out;
    }

    async function _convertBlobTo16kWavBase64(blob) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        let ctx = null;
        try {
            const arrBuf = await blob.arrayBuffer();
            ctx = new Ctx();
            const audioBuf = await ctx.decodeAudioData(arrBuf.slice(0));
            const sr = audioBuf.sampleRate || 48000;
            // 混音为单声道 Float32（拷贝单声道避免修改底层缓冲区）
            const chCount = audioBuf.numberOfChannels || 1;
            const len = audioBuf.length;
            if (!len) return null;
            let mono;
            if (chCount === 1) {
                mono = new Float32Array(audioBuf.getChannelData(0));
            } else {
                mono = new Float32Array(len);
                for (let c = 0; c < chCount; c++) {
                    const data = audioBuf.getChannelData(c);
                    for (let i = 0; i < len; i++) mono[i] += data[i] / chCount;
                }
            }
            // 1. 去除直流偏移
            let dcSum = 0;
            for (let i = 0; i < len; i++) dcSum += mono[i];
            const dcOffset = dcSum / len;
            if (Math.abs(dcOffset) > 1e-6) {
                for (let i = 0; i < len; i++) mono[i] -= dcOffset;
            }
            // 2. 一阶高通滤波（~85Hz）去除风噪/桌面低频震动
            const rc = 1 / (2 * Math.PI * 85);
            const dt = 1 / sr;
            const alpha = rc / (rc + dt);
            let prevX = mono[0] || 0;
            let prevY = 0;
            for (let i = 0; i < len; i++) {
                const x = mono[i];
                const y = alpha * (prevY + x - prevX);
                prevX = x;
                prevY = y;
                mono[i] = y;
            }
            // 3. 20ms 帧能量检测与首尾静音裁剪（保留前后 250ms 缓冲）
            const frameSize = Math.max(1, Math.round(sr * 0.02));
            const silenceRmsThreshold = 0.008;
            let firstActiveFrame = -1;
            let lastActiveFrame = -1;
            let peakRms = 0;
            const frameCount = Math.ceil(len / frameSize);
            for (let f = 0; f < frameCount; f++) {
                const fStart = f * frameSize;
                const fEnd = Math.min(len, fStart + frameSize);
                let sq = 0;
                for (let i = fStart; i < fEnd; i++) sq += mono[i] * mono[i];
                const rms = Math.sqrt(sq / Math.max(1, fEnd - fStart));
                if (rms > peakRms) peakRms = rms;
                if (rms >= silenceRmsThreshold) {
                    if (firstActiveFrame === -1) firstActiveFrame = f;
                    lastActiveFrame = f;
                }
            }
            const padSamples = Math.round(sr * 0.25);
            let trimmed = mono;
            if (firstActiveFrame !== -1 && lastActiveFrame >= firstActiveFrame) {
                const startIdx = Math.max(0, firstActiveFrame * frameSize - padSamples);
                const endIdx = Math.min(len, (lastActiveFrame + 1) * frameSize + padSamples);
                if (endIdx > startIdx) {
                    trimmed = mono.subarray(startIdx, endIdx);
                }
            }
            // 4. 温和峰值归一化（仅放大偏轻但非底噪的有效人声）
            let peak = 0;
            for (let i = 0; i < trimmed.length; i++) {
                const a = Math.abs(trimmed[i]);
                if (a > peak) peak = a;
            }
            if (peak >= 0.03 && peak < 0.55) {
                const gain = Math.min(4.0, 0.82 / peak);
                const norm = new Float32Array(trimmed.length);
                for (let i = 0; i < trimmed.length; i++) {
                    const v = trimmed[i] * gain;
                    norm[i] = v > 1 ? 1 : (v < -1 ? -1 : v);
                }
                trimmed = norm;
            }
            const pcm16 = _downsampleTo16kInt16(trimmed, sr);
            if (!pcm16 || pcm16.length < 160) return null;
            const wavBytes = _wrapPcm16AsWav(new Uint8Array(pcm16.buffer), 16000, 1);
            if (wavBytes.byteLength > 3.5 * 1024 * 1024) return null;
            return {
                base64: _uint8ArrayToBase64(wavBytes),
                mimeType: 'audio/wav',
                peakRms,
                durationMs: Math.round((trimmed.length / sr) * 1000)
            };
        } catch (e) {
            return null;
        } finally {
            if (ctx) {
                try { ctx.close(); } catch (e) { }
            }
        }
    }

    // ------------------------------------------------------------------------
    // Gemini Live API 双向实时流会话控制器（走 Supabase Edge Function WebSocket 中继）
    // ------------------------------------------------------------------------
    function createLiveSession(options = {}) {
        const suppressNativeAudio = Boolean(options.suppressNativeAudio);
        const softNoiseGateThreshold = Number(options.noiseGateThreshold) > 0 ? Number(options.noiseGateThreshold) : 0;
        const softNoiseGateHoldMs = Math.max(120, Number(options.noiseGateHoldMs) || 320);
        const softNoiseGateFloorGain = Math.min(1, Math.max(0.05, Number(options.noiseGateFloorGain) || 0.16));
        const echoTailMs = Math.max(100, Number(options.echoTailMs) || 520);
        let allowInterruptState = Boolean(options.allowInterrupt);
        const callbacks = {
            onStatus: typeof options.onStatus === 'function' ? options.onStatus : () => {},
            onInterimTranscript: typeof options.onInterimTranscript === 'function' ? options.onInterimTranscript : () => {},
            onInputTranscript: typeof options.onInputTranscript === 'function' ? options.onInputTranscript : () => {},
            onOutputTranscript: typeof options.onOutputTranscript === 'function' ? options.onOutputTranscript : () => {},
            onTextDelta: typeof options.onTextDelta === 'function' ? options.onTextDelta : () => {},
            onThoughtDelta: typeof options.onThoughtDelta === 'function' ? options.onThoughtDelta : () => {},
            onGenerationComplete: typeof options.onGenerationComplete === 'function' ? options.onGenerationComplete : () => {},
            onTurnComplete: typeof options.onTurnComplete === 'function' ? options.onTurnComplete : () => {},
            onInterrupted: typeof options.onInterrupted === 'function' ? options.onInterrupted : () => {},
            onLocalBargeIn: typeof options.onLocalBargeIn === 'function' ? options.onLocalBargeIn : () => {},
            onNativeSpeakingChange: typeof options.onNativeSpeakingChange === 'function' ? options.onNativeSpeakingChange : () => {},
            onLevel: typeof options.onLevel === 'function' ? options.onLevel : () => {},
            onMeta: typeof options.onMeta === 'function' ? options.onMeta : () => {},
            onError: typeof options.onError === 'function' ? options.onError : () => {},
            onClose: typeof options.onClose === 'function' ? options.onClose : () => {},
            getHistoryTurns: typeof options.getHistoryTurns === 'function' ? options.getHistoryTurns : null,
        };

        let ws = null;
        let micStream = null;
        let micCtx = null;
        let micSource = null;
        let micProcessor = null;
        let micMuted = false;

        let pcmOut = null;
        let nativeSpeaking = false;
        let nativeOutputRms = 0;
        let externalSpeaking = false;
        let externalOutputRms = 0;
        let playbackEndedAt = 0;
        let bargeInHoldFrames = 0;
        let bargeInActive = false;
        let preRollFrames = [];
        let nativeTurnAudioParts = [];
        let nativeTurnSampleRate = 24000;
        let nativeTurnSamples = 0;
        const MAX_NATIVE_CACHE_SAMPLES = 24000 * 60;
        let levelRafId = 0;
        let pendingLevelVal = 0;

        let heartbeatTimer = 0;
        let closed = false;
        let endingStream = false;
        let setupCompleted = false;
        let enteredRecSession = false;
        let sessionMeta = null;
        let lastProxyErrorMsg = '';
        let readyResolver = null;
        let readyRejecter = null;
        let pendingHistoryTurns = [];
        let lastTokenPayload = null;
        let reconnectToken = '';
        let latestResumptionHandle = '';
        let reconnectAttempts = 0;
        let reconnecting = false;
        let hasConnectedOnce = false;
        let rolloverTimer = 0;
        let rolloverForceTimer = 0;
        let rolloverPending = false;
        let turnInFlight = false;
        const LIVE_ROLLOVER_MS = 115000;
        const LIVE_ROLLOVER_FORCE_MS = 20000;
        const LIVE_RECONNECT_DELAYS_MS = [600, 1500, 3000];

        function _clearRolloverTimers() {
            if (rolloverTimer) { clearTimeout(rolloverTimer); rolloverTimer = 0; }
            if (rolloverForceTimer) { clearTimeout(rolloverForceTimer); rolloverForceTimer = 0; }
            rolloverPending = false;
        }

        function _scheduleRolloverTimer() {
            _clearRolloverTimers();
            rolloverTimer = window.setTimeout(() => {
                rolloverTimer = 0;
                if (closed || reconnecting) return;
                if (!turnInFlight) {
                    _triggerSeamlessReconnect('rollover', { silent: true });
                } else {
                    rolloverPending = true;
                    rolloverForceTimer = window.setTimeout(() => {
                        rolloverForceTimer = 0;
                        if (!closed && !reconnecting && rolloverPending) {
                            rolloverPending = false;
                            _triggerSeamlessReconnect('rollover_force', { silent: true });
                        }
                    }, LIVE_ROLLOVER_FORCE_MS);
                }
            }, LIVE_ROLLOVER_MS);
        }

        function _isNonRetryableError(err) {
            const msg = String((err && err.message) || err || '').toLowerCase();
            const code = String((err && err.responseData && err.responseData.status) || '').toLowerCase();
            const http = Number((err && err.httpStatus) || 0);
            if ([401, 402, 403].includes(http)) return true;
            if (['invalid_model', 'insufficient_coins', 'unauthorized', 'free_quota_exceeded'].includes(code)) return true;
            if (/api key|unauthorized|permission|insufficient|词币不足|未授权/.test(msg)) return true;
            return false;
        }

        function _normalizeHistoryTurns(rawTurns) {
            if (!Array.isArray(rawTurns) || rawTurns.length === 0) return [];
            const merged = [];
            for (let i = 0; i < rawTurns.length; i++) {
                const item = rawTurns[i];
                if (!item || typeof item !== 'object') continue;
                const text = String(item.text || '').trim();
                if (!text) continue;
                const role = item.role === 'user' ? 'user' : 'model';
                if (merged.length > 0 && merged[merged.length - 1].role === role) {
                    merged[merged.length - 1].text += `\n${text}`;
                } else {
                    merged.push({ role, text });
                }
            }
            const MAX_TURNS = 16;
            const MAX_CHARS = 3200;
            const picked = [];
            let charCount = 0;
            for (let i = merged.length - 1; i >= 0 && picked.length < MAX_TURNS; i--) {
                const entry = merged[i];
                if (charCount + entry.text.length > MAX_CHARS && picked.length > 0) break;
                const trimmed = entry.text.length > MAX_CHARS ? entry.text.slice(-MAX_CHARS) : entry.text;
                picked.unshift({ role: entry.role, parts: [{ text: trimmed }] });
                charCount += trimmed.length;
            }
            return picked;
        }

        function _emitLevelThrottled(val) {
            pendingLevelVal = val;
            if (levelRafId) return;
            levelRafId = window.requestAnimationFrame(() => {
                levelRafId = 0;
                if (!closed) {
                    try { callbacks.onLevel(pendingLevelVal); } catch (e) { }
                }
            });
        }

        function _setNativeSpeaking(val) {
            const next = Boolean(val);
            if (nativeSpeaking !== next) {
                const prev = nativeSpeaking;
                nativeSpeaking = next;
                if (prev && !next) {
                    playbackEndedAt = performance.now();
                    nativeOutputRms = 0;
                }
                try { callbacks.onNativeSpeakingChange(nativeSpeaking); } catch (e) { }
            }
        }

        function _ensureNativePcmOut() {
            if (closed || suppressNativeAudio) return null;
            if (!pcmOut) {
                pcmOut = _createContinuousPcmOutput({
                    prebufferMs: 110,
                    rebufferMs: 160,
                    onStart: () => _setNativeSpeaking(true),
                    onOutputLevel: (rms) => { nativeOutputRms = Math.max(0, Number(rms) || 0); },
                    onIdle: () => _setNativeSpeaking(false)
                });
                pcmOut.warmUp();
            }
            return pcmOut;
        }

        function _stopAllScheduledPlayback() {
            if (pcmOut) pcmOut.clear();
            nativeOutputRms = 0;
            _setNativeSpeaking(false);
        }

        function takeTurnAudioCache() {
            const cached = _encodeFloat32ChunksToWavBase64(nativeTurnAudioParts, nativeTurnSampleRate);
            nativeTurnAudioParts = [];
            nativeTurnSamples = 0;
            return cached;
        }

        function _enqueuePcm24kAudio(base64Data, mimeType) {
            if (closed || suppressNativeAudio || !base64Data) return;
            try {
                const out = _ensureNativePcmOut();
                if (!out) return;
                const bytes = _base64ToUint8Array(base64Data);
                const decoded = _decodeRawBytesToMonoFloat32(bytes, mimeType || 'audio/pcm;rate=24000');
                if (!decoded || !decoded.float32 || decoded.float32.length === 0) return;
                if (nativeTurnSamples < MAX_NATIVE_CACHE_SAMPLES) {
                    if (nativeTurnAudioParts.length === 0) {
                        nativeTurnSampleRate = decoded.sampleRate || 24000;
                    }
                    const copy = new Float32Array(decoded.float32.length);
                    copy.set(decoded.float32);
                    nativeTurnAudioParts.push(copy);
                    nativeTurnSamples += copy.length;
                }
                out.pushFloat32(decoded.float32, decoded.sampleRate);
            } catch (e) {
                console.warn('[AiLiveAudio] PCM playback error:', e);
            }
        }

        function _handleServerJson(msg) {
            if (!msg || typeof msg !== 'object') return;
            if (msg.pong) return;

            if (msg.proxyError) {
                const errText = String(msg.proxyError.message || msg.proxyError.reason || '实时连接中断').trim();
                lastProxyErrorMsg = errText;
                if (readyRejecter) {
                    const rej = readyRejecter;
                    readyResolver = null;
                    readyRejecter = null;
                    rej(new Error(errText));
                } else if (!closed) {
                    callbacks.onError(new Error(errText));
                }
                return;
            }

            if (msg.proxyReady) {
                return;
            }

            if (msg.setupComplete) {
                setupCompleted = true;
                hasConnectedOnce = true;
                reconnectAttempts = 0;
                reconnecting = false;
                if (pendingHistoryTurns.length > 0 && ws && ws.readyState === WebSocket.OPEN) {
                    try {
                        ws.send(JSON.stringify({
                            clientContent: {
                                turns: pendingHistoryTurns,
                                turnComplete: false
                            }
                        }));
                    } catch (e) { }
                    pendingHistoryTurns = [];
                }
                _scheduleRolloverTimer();
                callbacks.onStatus('connected');
                if (readyResolver) {
                    const res = readyResolver;
                    readyResolver = null;
                    readyRejecter = null;
                    res(sessionMeta);
                }
                return;
            }

            const sru = msg.sessionResumptionUpdate || msg.session_resumption_update;
            if (sru && typeof sru === 'object') {
                const handle = sru.newHandle || sru.new_handle;
                if (typeof handle === 'string' && handle.trim() && sru.resumable !== false) {
                    latestResumptionHandle = handle.trim();
                }
            }

            const goAway = msg.goAway || msg.go_away;
            if (goAway && hasConnectedOnce && !closed && !reconnecting) {
                _triggerSeamlessReconnect('go_away', { silent: true });
                return;
            }

            const sc = msg.serverContent;
            if (!sc || typeof sc !== 'object') return;

            if (sc.interrupted) {
                const nowMs = performance.now();
                const inEchoWindow = nativeSpeaking || externalSpeaking || (playbackEndedAt > 0 && (nowMs - playbackEndedAt) < echoTailMs);
                if (!allowInterruptState && inEchoWindow) {
                    // 非打断模式下忽略 AI 播放期间/尾音期由回声触发的伪打断
                } else {
                    turnInFlight = false;
                    bargeInHoldFrames = 0;
                    bargeInActive = false;
                    preRollFrames = [];
                    _stopAllScheduledPlayback();
                    callbacks.onInterrupted();
                }
            }
            const interimTr = sc.interimInputTranscription || sc.interim_input_transcription;
            if (interimTr && typeof interimTr === 'object' && typeof interimTr.text === 'string' && interimTr.text) {
                callbacks.onInterimTranscript(interimTr.text, interimTr);
            }
            const inTr = sc.inputTranscription || sc.input_transcription;
            if (inTr && typeof inTr === 'object') {
                const inText = typeof inTr.text === 'string' ? inTr.text : '';
                const hasFinishedField = typeof inTr.finished === 'boolean';
                const isFinished = Boolean(inTr.finished);
                if (inText || isFinished) {
                    callbacks.onInputTranscript(inText, isFinished, { hasFinishedField, raw: inTr });
                }
            }
            const outTr = sc.outputTranscription || sc.output_transcription;
            if (outTr && typeof outTr === 'object') {
                const outText = typeof outTr.text === 'string' ? outTr.text : '';
                const isOutFinished = Boolean(outTr.finished);
                if (outText || isOutFinished) {
                    if (outText) turnInFlight = true;
                    callbacks.onOutputTranscript(outText, isOutFinished);
                }
            }
            const modelTurn = sc.modelTurn || sc.model_turn;
            const parts = modelTurn && Array.isArray(modelTurn.parts) ? modelTurn.parts : [];
            for (let i = 0; i < parts.length; i++) {
                const p = parts[i];
                if (!p || typeof p !== 'object') continue;
                if (typeof p.text === 'string' && p.text) {
                    turnInFlight = true;
                    if (p.thought === true) {
                        callbacks.onThoughtDelta(p.text);
                    } else {
                        callbacks.onTextDelta(p.text);
                    }
                }
                const inline = p.inlineData || p.inline_data;
                if (inline && typeof inline.data === 'string' && inline.data) {
                    const m = String(inline.mimeType || inline.mime_type || 'audio/pcm;rate=24000');
                    if (m.toLowerCase().includes('audio')) {
                        turnInFlight = true;
                        _enqueuePcm24kAudio(inline.data, m);
                    }
                }
            }
            if (sc.generationComplete) {
                if (pcmOut) pcmOut.markEndOfStream();
                callbacks.onGenerationComplete();
            }
            if (sc.turnComplete) {
                turnInFlight = false;
                if (pcmOut) pcmOut.markEndOfStream();
                callbacks.onTurnComplete();
                if (rolloverPending && !closed && !reconnecting) {
                    _clearRolloverTimers();
                    _triggerSeamlessReconnect('rollover_idle', { silent: true });
                }
            }
        }

        async function _startMicCapture() {
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
                throw new Error('当前浏览器不支持麦克风采集');
            }
            micStream = await _acquireMicStreamWithAudioSession({
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                channelCount: 1
            });
            if (closed) {
                micStream.getTracks().forEach(t => { try { t.stop(); } catch (e) { } });
                micStream = null;
                return;
            }
            const Ctx = window.AudioContext || window.webkitAudioContext;
            micCtx = new Ctx();
            if (micCtx.state === 'suspended') {
                await micCtx.resume().catch(() => { });
            }
            micSource = micCtx.createMediaStreamSource(micStream);
            micProcessor = micCtx.createScriptProcessor(2048, 1, 1);
            const silentGain = micCtx.createGain();
            silentGain.gain.value = 0;

            let gateLastLoudAt = 0;
            let gateGain = 1;
            const gateScratch = softNoiseGateThreshold > 0 ? new Float32Array(2048) : null;

            function _sendPcmFrame(floatBuf) {
                if (!ws || ws.readyState !== WebSocket.OPEN || !setupCompleted) return;
                const pcm16 = _downsampleTo16kInt16(floatBuf, micCtx.sampleRate || 48000);
                if (pcm16.length === 0) return;
                const b64 = _uint8ArrayToBase64(new Uint8Array(pcm16.buffer));
                try {
                    ws.send(JSON.stringify({
                        realtimeInput: {
                            audio: {
                                mimeType: 'audio/pcm;rate=16000',
                                data: b64
                            }
                        }
                    }));
                } catch (e) { }
            }

            micProcessor.onaudioprocess = (ev) => {
                if (closed || micMuted) {
                    bargeInHoldFrames = 0;
                    bargeInActive = false;
                    preRollFrames = [];
                    _emitLevelThrottled(0);
                    return;
                }
                const inputData = ev.inputBuffer.getChannelData(0);
                let sumSq = 0;
                for (let i = 0; i < inputData.length; i += 8) {
                    sumSq += inputData[i] * inputData[i];
                }
                const rms = Math.sqrt(sumSq / Math.max(1, inputData.length / 8));
                const rawLevel = Math.min(1, rms * 5.2);
                const nowMs = performance.now();

                const isAiAudible = nativeSpeaking || externalSpeaking || (playbackEndedAt > 0 && (nowMs - playbackEndedAt) < echoTailMs);
                const isAiBusy = isAiAudible || (!allowInterruptState && turnInFlight);

                // Case A: 非打断模式且 AI 正在说话/思考/尾音回声期 -> 彻底丢弃上行麦克风音频
                if (!allowInterruptState && isAiBusy) {
                    bargeInHoldFrames = 0;
                    bargeInActive = false;
                    preRollFrames = [];
                    _emitLevelThrottled(0);
                    return;
                }

                // Case B: 允许实时打断且 AI 正在出声/尾音期 -> 动态能量比门限 + 5 帧确认 + 4 帧预录回放
                if (allowInterruptState && isAiAudible) {
                    if (!bargeInActive) {
                        const outRms = Math.max(nativeOutputRms, externalOutputRms);
                        const bargeInThreshold = Math.max(0.058, outRms * 0.55 + 0.036);
                        const frameCopy = new Float32Array(inputData.length);
                        frameCopy.set(inputData);
                        preRollFrames.push(frameCopy);
                        if (preRollFrames.length > 4) preRollFrames.shift();

                        if (rms >= bargeInThreshold) {
                            bargeInHoldFrames++;
                        } else {
                            bargeInHoldFrames = Math.max(0, bargeInHoldFrames - 1);
                        }

                        if (bargeInHoldFrames >= 5) {
                            bargeInActive = true;
                            bargeInHoldFrames = 0;
                            turnInFlight = false;
                            _stopAllScheduledPlayback();
                            try { callbacks.onLocalBargeIn(); } catch (e) { }
                            gateLastLoudAt = nowMs;
                            _emitLevelThrottled(rawLevel);
                            for (let k = 0; k < preRollFrames.length; k++) {
                                _sendPcmFrame(preRollFrames[k]);
                            }
                            preRollFrames = [];
                            return;
                        }
                        _emitLevelThrottled(0);
                        return;
                    }
                    // bargeInActive 为 true：已确认真实打断，继续流式上传人声
                } else {
                    if (bargeInActive && rms < Math.max(0.014, softNoiseGateThreshold)) {
                        bargeInActive = false;
                    }
                    bargeInHoldFrames = 0;
                    preRollFrames = [];
                }

                // Case C: 常规软噪声门限流式上传
                let sendBuf = inputData;
                if (softNoiseGateThreshold > 0) {
                    if (rms >= softNoiseGateThreshold) {
                        gateLastLoudAt = nowMs;
                    }
                    const isQuietHoldExpired = (nowMs - gateLastLoudAt) > softNoiseGateHoldMs;
                    const targetGain = isQuietHoldExpired ? softNoiseGateFloorGain : 1;
                    // 平滑过渡避免咔哒爆音，且仅轻度衰减环境底噪而非完全清零，以保留服务端 VAD 底噪基线
                    gateGain += (targetGain - gateGain) * (targetGain > gateGain ? 0.65 : 0.18);
                    if (gateGain < 0.985 && gateScratch && gateScratch.length >= inputData.length) {
                        for (let i = 0; i < inputData.length; i++) {
                            gateScratch[i] = inputData[i] * gateGain;
                        }
                        sendBuf = gateScratch.subarray(0, inputData.length);
                    }
                    _emitLevelThrottled(isQuietHoldExpired ? 0 : rawLevel);
                } else {
                    _emitLevelThrottled(rawLevel);
                }

                _sendPcmFrame(sendBuf);
            };

            micSource.connect(micProcessor);
            micProcessor.connect(silentGain);
            silentGain.connect(micCtx.destination);
        }

        function _closeSocketSilently() {
            if (heartbeatTimer) {
                clearInterval(heartbeatTimer);
                heartbeatTimer = 0;
            }
            setupCompleted = false;
            if (ws) {
                try {
                    ws.onopen = null;
                    ws.onmessage = null;
                    ws.onerror = null;
                    ws.onclose = null;
                    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                        ws.close(1000, 'reconnect');
                    }
                } catch (e) { }
                ws = null;
            }
        }

        function _openWebSocketAndHandshake(data, { isReconnect = false } = {}) {
            lastProxyErrorMsg = '';
            return new Promise((resolve, reject) => {
                readyResolver = resolve;
                readyRejecter = reject;
                let localWs;
                try {
                    localWs = new WebSocket(data.wsUrl);
                    localWs.binaryType = 'arraybuffer';
                    ws = localWs;
                } catch (err) {
                    readyResolver = null;
                    readyRejecter = null;
                    reject(err);
                    return;
                }

                const wsTextDecoder = (typeof TextDecoder === 'function') ? new TextDecoder() : null;
                let wsDecodeChain = Promise.resolve();

                const handleRawFrameText = (rawText) => {
                    if (closed || ws !== localWs || !rawText) return;
                    try {
                        const parsed = JSON.parse(rawText);
                        if (parsed && parsed.setupComplete) {
                            clearTimeout(openTimer);
                        }
                        _handleServerJson(parsed);
                    } catch (e) { }
                };

                const openTimer = setTimeout(() => {
                    if (readyRejecter && ws === localWs) {
                        const rej = readyRejecter;
                        readyResolver = null;
                        readyRejecter = null;
                        _closeSocketSilently();
                        rej(new Error('实时语音连接超时，请确认已将最新 ai-translate 函数部署到 Supabase'));
                    }
                }, 20000);

                localWs.onopen = () => {
                    if (closed || ws !== localWs) {
                        clearTimeout(openTimer);
                        try { localWs.close(); } catch (e) { }
                        return;
                    }
                    // 若后端处于 relayMode，服务端中继已自动发送 setup 并等待 setupComplete；
                    // 仅在兼容非中继旧端点时由前端补发 setup
                    if (!data.relayMode) {
                        try {
                            localWs.send(JSON.stringify({ setup: data.setup || { model: `models/${data.model}` } }));
                        } catch (e) { }
                    }
                    // 15 秒应用层心跳，防止 Edge Function / 中间代理闲置断连
                    heartbeatTimer = window.setInterval(() => {
                        if (!closed && ws && ws.readyState === WebSocket.OPEN) {
                            try { ws.send('{"ping":1}'); } catch (e) { }
                        }
                    }, 15000);
                };

                localWs.onmessage = (ev) => {
                    if (closed || ws !== localWs) return;
                    const payload = ev.data;
                    if (typeof payload === 'string') {
                        handleRawFrameText(payload);
                        return;
                    }
                    if (payload instanceof ArrayBuffer && wsTextDecoder) {
                        handleRawFrameText(wsTextDecoder.decode(payload));
                        return;
                    }
                    if (payload instanceof Blob) {
                        // 严格 FIFO 串行解码，杜绝大帧/小帧并发解压导致的音频乱序卡顿
                        wsDecodeChain = wsDecodeChain.then(() => payload.text()).then(handleRawFrameText).catch(() => { });
                    }
                };

                localWs.onerror = () => {
                    if (readyRejecter && ws === localWs) {
                        clearTimeout(openTimer);
                        const rej = readyRejecter;
                        readyResolver = null;
                        readyRejecter = null;
                        rej(new Error(lastProxyErrorMsg || '实时语音通道握手失败，请确认已在 Supabase 部署最新 ai-translate 函数'));
                    }
                };

                localWs.onclose = (ev) => {
                    clearTimeout(openTimer);
                    if (ws !== localWs) return;
                    const wasClosed = closed;
                    const reasonText = lastProxyErrorMsg
                        || (ev && ev.reason ? `实时连接关闭 (${ev.code}): ${ev.reason}` : '')
                        || (ev && ev.code && ev.code !== 1000 ? `实时连接断开 (${ev.code})` : '');

                    if (readyRejecter) {
                        const rej = readyRejecter;
                        readyResolver = null;
                        readyRejecter = null;
                        rej(new Error(reasonText || '实时连接已断开'));
                        return;
                    }
                    if (!wasClosed && hasConnectedOnce && !reconnecting && !endingStream && !/quota|api key|billing|unauthorized|permission/i.test(reasonText)) {
                        _triggerSeamlessReconnect('unexpected_close', { silent: false, closeEvent: ev });
                        return;
                    }
                    if (!wasClosed && reasonText && !lastProxyErrorMsg) {
                        callbacks.onError(new Error(reasonText));
                    }
                    disconnect();
                    if (!wasClosed) {
                        callbacks.onClose(ev);
                    }
                };
            });
        }

        async function _triggerSeamlessReconnect(reason, { silent = false, closeEvent = null } = {}) {
            if (closed || reconnecting || !lastTokenPayload) return;
            reconnecting = true;
            _clearRolloverTimers();
            _closeSocketSilently();
            if (!silent) {
                callbacks.onStatus('reconnecting');
            }
            let lastErr = null;
            for (let attempt = 0; attempt <= LIVE_RECONNECT_DELAYS_MS.length; attempt++) {
                if (closed) return;
                if (attempt > 0) {
                    const delay = LIVE_RECONNECT_DELAYS_MS[attempt - 1] || 3000;
                    await new Promise((r) => setTimeout(r, delay));
                    if (closed) return;
                }
                reconnectAttempts = attempt + 1;
                try {
                    const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                        task: 'live_token',
                        ...lastTokenPayload,
                        reconnectToken: reconnectToken || undefined,
                        resumptionHandle: latestResumptionHandle || undefined
                    });
                    if (closed) return;
                    const data = (resp && resp.data) || {};
                    if (!resp || !resp.ok || data.status !== 'ok' || !data.wsUrl) {
                        const err = new Error(data.message || '实时会话重连失败');
                        err.responseData = data;
                        err.httpStatus = resp ? resp.status : 0;
                        throw err;
                    }
                    sessionMeta = data;
                    if (data.reconnectToken) reconnectToken = String(data.reconnectToken);
                    if (!latestResumptionHandle && callbacks.getHistoryTurns) {
                        pendingHistoryTurns = _normalizeHistoryTurns(callbacks.getHistoryTurns());
                    } else {
                        pendingHistoryTurns = [];
                    }
                    await _openWebSocketAndHandshake(data, { isReconnect: true });
                    return;
                } catch (err) {
                    lastErr = err;
                    if (_isNonRetryableError(err)) break;
                    // 若 resumptionHandle 失效（如过期/404），下次重试改用历史上下文回填
                    if (attempt >= 1 && latestResumptionHandle) {
                        latestResumptionHandle = '';
                    }
                }
            }
            reconnecting = false;
            if (!closed) {
                callbacks.onError(lastErr || new Error('实时连接已断开，请重新开始对话'));
                disconnect();
                callbacks.onClose(closeEvent || { code: 1006, reason: 'reconnect failed' });
            }
        }

        async function connect(tokenPayload) {
            if (closed) return false;
            const { historyTurns, ...edgeTokenPayload } = tokenPayload || {};
            lastTokenPayload = { ...edgeTokenPayload };
            pendingHistoryTurns = _normalizeHistoryTurns(historyTurns);
            callbacks.onStatus('connecting');
            if (!enteredRecSession) {
                enteredRecSession = true;
                _enterRecordingAudioSession();
            }

            try {
                if (!suppressNativeAudio) {
                    _ensureNativePcmOut();
                }
                await _startMicCapture();
            } catch (err) {
                if (enteredRecSession) {
                    enteredRecSession = false;
                    _leaveRecordingAudioSession();
                }
                throw err;
            }
            if (closed) return false;

            if (typeof window.invokeSupabaseEdgeFunction !== 'function') {
                throw new Error('当前环境不支持云端实时语音服务');
            }
            const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                task: 'live_token',
                ...edgeTokenPayload
            });
            if (closed) return false;

            const data = (resp && resp.data) || {};
            if (!resp || !resp.ok || data.status !== 'ok' || !data.wsUrl) {
                const err = new Error(data.message || '实时会话初始化失败，请确认已部署最新 Edge Function');
                err.responseData = data;
                err.httpStatus = resp ? resp.status : 0;
                throw err;
            }

            sessionMeta = data;
            if (data.reconnectToken) reconnectToken = String(data.reconnectToken);
            callbacks.onMeta(data);

            return await _openWebSocketAndHandshake(data, { isReconnect: false });
        }

        function sendHistoryTurns(rawTurns) {
            const turns = _normalizeHistoryTurns(rawTurns);
            if (turns.length === 0 || !ws || ws.readyState !== WebSocket.OPEN || !setupCompleted) return false;
            try {
                ws.send(JSON.stringify({
                    clientContent: {
                        turns,
                        turnComplete: false
                    }
                }));
                return true;
            } catch (e) {
                return false;
            }
        }

        function sendTextTurn(text) {
            const clean = String(text || '').trim();
            if (!clean || !ws || ws.readyState !== WebSocket.OPEN || !setupCompleted) return false;
            try {
                ws.send(JSON.stringify({
                    clientContent: {
                        turns: [{ role: 'user', parts: [{ text: clean }] }],
                        turnComplete: true
                    }
                }));
                return true;
            } catch (e) {
                return false;
            }
        }

        function setMuted(muted) {
            const prev = micMuted;
            micMuted = Boolean(muted);
            if (!prev && micMuted && ws && ws.readyState === WebSocket.OPEN && setupCompleted) {
                try {
                    ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
                } catch (e) { }
            }
        }

        function _stopMicCaptureOnly() {
            if (micProcessor) {
                try { micProcessor.disconnect(); micProcessor.onaudioprocess = null; } catch (e) { }
                micProcessor = null;
            }
            if (micSource) {
                try { micSource.disconnect(); } catch (e) { }
                micSource = null;
            }
            if (micCtx) {
                try { micCtx.close(); } catch (e) { }
                micCtx = null;
            }
            if (micStream) {
                try { micStream.getTracks().forEach(t => { try { t.stop(); } catch (e) { } }); } catch (e) { }
                micStream = null;
            }
            if (levelRafId) {
                cancelAnimationFrame(levelRafId);
                levelRafId = 0;
            }
            if (enteredRecSession) {
                enteredRecSession = false;
                _leaveRecordingAudioSession();
            }
            callbacks.onLevel(0);
        }

        function endInputStream() {
            endingStream = true;
            micMuted = true;
            _clearRolloverTimers();
            _stopMicCaptureOnly();
            const canWait = Boolean(!closed && ws && ws.readyState === WebSocket.OPEN && setupCompleted);
            if (canWait) {
                try {
                    ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
                } catch (e) {
                    return false;
                }
            }
            return canWait;
        }

        function disconnect() {
            if (closed) return;
            closed = true;
            endingStream = false;
            reconnecting = false;
            setupCompleted = false;
            pendingHistoryTurns = [];
            latestResumptionHandle = '';
            reconnectToken = '';
            _clearRolloverTimers();
            if (heartbeatTimer) {
                clearInterval(heartbeatTimer);
                heartbeatTimer = 0;
            }
            _stopAllScheduledPlayback();
            nativeTurnAudioParts = [];
            nativeTurnSamples = 0;
            if (ws) {
                try {
                    ws.onopen = null;
                    ws.onmessage = null;
                    ws.onerror = null;
                    ws.onclose = null;
                    if (ws.readyState === WebSocket.OPEN) {
                        try { ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch (e) { }
                        ws.close(1000, 'client disconnect');
                    } else if (ws.readyState === WebSocket.CONNECTING) {
                        ws.close();
                    }
                } catch (e) { }
                ws = null;
            }
            _stopMicCaptureOnly();
            if (pcmOut) {
                pcmOut.dispose();
                pcmOut = null;
            }
            callbacks.onStatus('disconnected');
        }

        function setExternalSpeaking(isSpeaking, outputRms) {
            const next = Boolean(isSpeaking);
            if (externalSpeaking !== next) {
                const prev = externalSpeaking;
                externalSpeaking = next;
                if (prev && !next) {
                    playbackEndedAt = performance.now();
                    externalOutputRms = 0;
                }
            }
            if (typeof outputRms === 'number' && Number.isFinite(outputRms)) {
                externalOutputRms = Math.max(0, outputRms);
            }
        }

        function setExternalOutputLevel(rms) {
            externalOutputRms = Math.max(0, Number(rms) || 0);
        }

        function setAllowInterrupt(enabled) {
            const next = Boolean(enabled);
            const prev = allowInterruptState;
            allowInterruptState = next;
            bargeInHoldFrames = 0;
            bargeInActive = false;
            preRollFrames = [];
            if (lastTokenPayload) {
                lastTokenPayload.allowInterrupt = next;
            }
            // 从禁用切到允许实时打断且当前已连接时，待空闲自动无感重连以刷新服务端 activityHandling
            if (!prev && next && hasConnectedOnce && !closed && !reconnecting) {
                if (!turnInFlight && !nativeSpeaking && !externalSpeaking) {
                    _triggerSeamlessReconnect('allow_interrupt_toggle', { silent: true });
                } else {
                    rolloverPending = true;
                }
            }
        }

        return {
            connect,
            disconnect,
            endInputStream,
            sendTextTurn,
            sendHistoryTurns,
            setMuted,
            setExternalSpeaking,
            setExternalOutputLevel,
            setAllowInterrupt,
            takeTurnAudioCache,
            isConnected: () => Boolean(!closed && ws && ws.readyState === WebSocket.OPEN && setupCompleted),
            getMeta: () => sessionMeta,
        };
    }

    // ------------------------------------------------------------------------
    // 批量录音器（自动转码标准 16 kHz 单声道 WAV，彻底避免 audio/webm 不兼容报错）
    // ------------------------------------------------------------------------
    function _pickMimeType() {
        const list = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4;codecs=mp4a.40.2',
            'audio/mp4',
            'audio/ogg;codecs=opus',
            'audio/ogg'
        ];
        if (typeof window.MediaRecorder !== 'function' || typeof window.MediaRecorder.isTypeSupported !== 'function') {
            return '';
        }
        for (let i = 0; i < list.length; i++) {
            try {
                if (window.MediaRecorder.isTypeSupported(list[i])) return list[i];
            } catch (e) { }
        }
        return '';
    }

    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const res = typeof reader.result === 'string' ? reader.result : '';
                const idx = res.indexOf(',');
                resolve(idx >= 0 ? res.slice(idx + 1) : res);
            };
            reader.onerror = () => reject(new Error('读取音频数据失败'));
            reader.readAsDataURL(blob);
        });
    }

    function createBatchRecorder({ onLevel = null, maxSeconds = 120 } = {}) {
        let stream = null;
        let recorder = null;
        let chunks = [];
        let mimeType = 'audio/webm';
        let startedAt = 0;
        let analyserCtx = null;
        let rafId = 0;
        let maxTimer = 0;
        let stopped = false;
        let enteredRecSession = false;

        function _cleanup() {
            if (maxTimer) { clearTimeout(maxTimer); maxTimer = 0; }
            if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
            if (analyserCtx) { try { analyserCtx.close(); } catch (e) { } analyserCtx = null; }
            if (stream) {
                try { stream.getTracks().forEach(t => { try { t.stop(); } catch (e) { } }); } catch (e) { }
                stream = null;
            }
            if (enteredRecSession) {
                enteredRecSession = false;
                _leaveRecordingAudioSession();
            }
            if (typeof onLevel === 'function') onLevel(0);
        }

        async function start() {
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof window.MediaRecorder !== 'function') {
                throw new Error('当前浏览器不支持录音功能');
            }
            if (!enteredRecSession) {
                enteredRecSession = true;
                _enterRecordingAudioSession();
            }
            try {
                stream = await _acquireMicStreamWithAudioSession({
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1
                });
            } catch (err) {
                _cleanup();
                throw err;
            }
            chunks = [];
            const preferred = _pickMimeType();
            const opts = { audioBitsPerSecond: 64000 };
            if (preferred) opts.mimeType = preferred;
            try {
                recorder = new window.MediaRecorder(stream, opts);
            } catch (e) {
                recorder = new window.MediaRecorder(stream);
            }
            mimeType = recorder.mimeType || preferred || 'audio/webm';
            recorder.ondataavailable = (ev) => {
                if (ev && ev.data && ev.data.size > 0) chunks.push(ev.data);
            };
            startedAt = Date.now();
            recorder.start(250);

            if (typeof onLevel === 'function') {
                try {
                    const Ctx = window.AudioContext || window.webkitAudioContext;
                    if (Ctx) {
                        analyserCtx = new Ctx();
                        const src = analyserCtx.createMediaStreamSource(stream);
                        const analyser = analyserCtx.createAnalyser();
                        analyser.fftSize = 128;
                        src.connect(analyser);
                        const buf = new Uint8Array(analyser.frequencyBinCount);
                        const tick = () => {
                            if (stopped || !analyserCtx) return;
                            analyser.getByteFrequencyData(buf);
                            let s = 0;
                            const n = Math.min(24, buf.length);
                            for (let i = 1; i < n; i++) s += buf[i];
                            onLevel(Math.min(1, (s / Math.max(1, (n - 1) * 255)) * 2.6));
                            rafId = requestAnimationFrame(tick);
                        };
                        rafId = requestAnimationFrame(tick);
                    }
                } catch (e) { }
            }

            if (maxSeconds > 0) {
                maxTimer = window.setTimeout(() => {
                    if (!stopped && recorder && recorder.state !== 'inactive') {
                        try { recorder.stop(); } catch (e) { }
                    }
                }, maxSeconds * 1000);
            }
        }

        function stop() {
            return new Promise((resolve, reject) => {
                if (stopped || !recorder || recorder.state === 'inactive') {
                    _cleanup();
                    reject(new Error('录音未启动'));
                    return;
                }
                stopped = true;
                const durationMs = Date.now() - startedAt;
                recorder.onstop = async () => {
                    const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
                    _cleanup();
                    try {
                        // 优先转码为标准 16 kHz 单声道 WAV，避免 Google API 拒绝 webm/opus 容器
                        const wavConverted = await _convertBlobTo16kWavBase64(blob);
                        if (wavConverted && wavConverted.base64) {
                            resolve({
                                blob,
                                base64: wavConverted.base64,
                                mimeType: wavConverted.mimeType,
                                durationMs
                            });
                            return;
                        }
                        const base64 = await blobToBase64(blob);
                        resolve({ blob, base64, mimeType, durationMs });
                    } catch (err) {
                        reject(err);
                    }
                };
                recorder.onerror = (ev) => {
                    _cleanup();
                    reject((ev && ev.error) || new Error('录音异常'));
                };
                try {
                    if (typeof recorder.requestData === 'function') {
                        try { recorder.requestData(); } catch (e) { }
                    }
                    recorder.stop();
                } catch (e) {
                    _cleanup();
                    reject(e);
                }
            });
        }

        function cancel() {
            stopped = true;
            if (recorder) {
                try {
                    recorder.ondataavailable = null;
                    recorder.onstop = null;
                    recorder.onerror = null;
                    if (recorder.state !== 'inactive') recorder.stop();
                } catch (e) { }
                recorder = null;
            }
            chunks = [];
            _cleanup();
        }

        return { start, stop, cancel };
    }

    // ------------------------------------------------------------------------
    // 通用长文本 TTS 切分器（无字数上限，保留 100% 可朗读内容）
    // ------------------------------------------------------------------------
    function splitTextForTts(rawText, options = {}) {
        const clean = String(rawText || '')
            .replace(/\r\n/g, '\n')
            .replace(/[ \t\f\v]+/g, ' ')
            .replace(/\n{2,}/g, '\n')
            .trim();
        if (!clean) return [];

        const singleMaxChars = Math.max(40, Number(options.singleMaxChars) || 140);
        const firstTargetChars = Math.max(30, Number(options.firstTargetChars) || 85);
        const firstMaxChars = Math.max(firstTargetChars, Number(options.firstMaxChars) || 120);
        const chunkTargetChars = Math.max(60, Number(options.chunkTargetChars) || 200);
        const chunkMaxChars = Math.max(chunkTargetChars, Number(options.chunkMaxChars) || 260);

        const totalLen = Array.from(clean).length;
        if (totalLen <= singleMaxChars) {
            return [clean];
        }

        const hardSlice = (str, limit) => {
            const chars = Array.from(str);
            const out = [];
            for (let i = 0; i < chars.length; i += limit) {
                const piece = chars.slice(i, i + limit).join('').trim();
                if (piece) out.push(piece);
            }
            return out;
        };

        const splitKeepingDelims = (str, regex) => {
            const out = [];
            let lastIdx = 0;
            regex.lastIndex = 0;
            let m;
            while ((m = regex.exec(str)) !== null) {
                const end = m.index + m[0].length;
                const piece = str.slice(lastIdx, end).trim();
                if (piece) out.push(piece);
                lastIdx = end;
                if (m[0].length === 0) regex.lastIndex++;
            }
            const tail = str.slice(lastIdx).trim();
            if (tail) out.push(tail);
            return out.length > 0 ? out : (str.trim() ? [str.trim()] : []);
        };

        const splitByMax = (str, limit) => {
            if (Array.from(str).length <= limit) return [str];
            const out = [];
            const paragraphs = str.split(/\n+/).map(s => s.trim()).filter(Boolean);
            for (let pi = 0; pi < paragraphs.length; pi++) {
                const para = paragraphs[pi];
                if (Array.from(para).length <= limit) {
                    out.push(para);
                    continue;
                }
                // 句末切分：兼容中英文句号、问号、感叹号、分号；避免拆分数字小数点（3.14）与列表序号（1. ）
                const sentences = splitKeepingDelims(para, /[。！？!?；;]+|(?<!\d)\.(?=\s+|$)|(?<=\d{2,})\.(?=\s+[A-Z]|$)/g);
                for (let si = 0; si < sentences.length; si++) {
                    const sent = sentences[si];
                    if (Array.from(sent).length <= limit) {
                        out.push(sent);
                        continue;
                    }
                    const clauses = splitKeepingDelims(sent, /[，,、：:]+/g);
                    for (let ci = 0; ci < clauses.length; ci++) {
                        const cl = clauses[ci];
                        if (Array.from(cl).length <= limit) {
                            out.push(cl);
                            continue;
                        }
                        const words = cl.split(/\s+/).filter(Boolean);
                        let buf = '';
                        for (let wi = 0; wi < words.length; wi++) {
                            const w = words[wi];
                            const cand = buf ? `${buf} ${w}` : w;
                            if (Array.from(cand).length <= limit) {
                                buf = cand;
                            } else {
                                if (buf) out.push(buf);
                                if (Array.from(w).length <= limit) {
                                    buf = w;
                                } else {
                                    const sliced = hardSlice(w, limit);
                                    for (let hi = 0; hi < sliced.length; hi++) out.push(sliced[hi]);
                                    buf = '';
                                }
                            }
                        }
                        if (buf) out.push(buf);
                    }
                }
            }
            return out;
        };

        const atomicUnits = [];
        const rawParas = clean.split(/\n+/).map(s => s.trim()).filter(Boolean);
        for (let i = 0; i < rawParas.length; i++) {
            const p = rawParas[i];
            const sents = splitKeepingDelims(p, /[。！？!?；;]+|(?<!\d)\.(?=\s+|$)|(?<=\d{2,})\.(?=\s+[A-Z]|$)/g);
            for (let j = 0; j < sents.length; j++) {
                const sub = splitByMax(sents[j], chunkMaxChars);
                for (let k = 0; k < sub.length; k++) atomicUnits.push(sub[k]);
            }
        }

        const chunks = [];
        let current = '';
        for (let i = 0; i < atomicUnits.length; i++) {
            const unit = atomicUnits[i];
            const isFirst = chunks.length === 0;
            const target = isFirst ? firstTargetChars : chunkTargetChars;
            const max = isFirst ? firstMaxChars : chunkMaxChars;
            const unitLen = Array.from(unit).length;

            if (!current) {
                if (isFirst && unitLen > firstMaxChars) {
                    const firstParts = splitByMax(unit, firstMaxChars);
                    chunks.push(firstParts[0]);
                    current = firstParts.slice(1).join(' ').trim();
                    if (current && Array.from(current).length > chunkMaxChars) {
                        const remParts = splitByMax(current, chunkMaxChars);
                        for (let r = 0; r < remParts.length - 1; r++) chunks.push(remParts[r]);
                        current = remParts[remParts.length - 1];
                    }
                } else {
                    current = unit;
                }
                continue;
            }

            const cand = `${current} ${unit}`;
            const candLen = Array.from(cand).length;
            const curLen = Array.from(current).length;
            if (candLen <= target || (curLen < (isFirst ? 18 : 60) && candLen <= max)) {
                current = cand;
            } else {
                chunks.push(current);
                current = unit;
            }
        }
        if (current) chunks.push(current);
        return chunks.length > 0 ? chunks : [clean];
    }

    // ------------------------------------------------------------------------
    // 实时对话低延迟分句流水线 TTS 队列（SSE 逐帧直出 + 限并发预取 + 自动重试 + AudioWorklet 环形播放）
    // ------------------------------------------------------------------------
    function createTtsPipeline(options = {}) {
        const fetchChunkStream = typeof options.fetchChunkStream === 'function' ? options.fetchChunkStream : null;
        const fetchChunkAudio = typeof options.fetchChunkAudio === 'function' ? options.fetchChunkAudio : null;
        const maxConcurrent = Math.max(1, Number(options.maxConcurrent) || 2);
        const onSpeakingChange = typeof options.onSpeakingChange === 'function' ? options.onSpeakingChange : () => {};
        const onLoadingChange = typeof options.onLoadingChange === 'function' ? options.onLoadingChange : () => {};
        const onChunkPlayStart = typeof options.onChunkPlayStart === 'function' ? options.onChunkPlayStart : () => {};
        const onTurnAudioComplete = typeof options.onTurnAudioComplete === 'function' ? options.onTurnAudioComplete : () => {};
        const onChunkMeta = typeof options.onChunkMeta === 'function' ? options.onChunkMeta : () => {};
        const onOutputLevel = typeof options.onOutputLevel === 'function' ? options.onOutputLevel : () => {};

        let textBuffer = '';
        let seq = 0;
        let chunkIdSeq = 0;
        let emittedCumulativeText = '';
        let pendingQueue = []; // [{ id, text, cumulativeText, controller, frames: [], done: false, pendingDecodeCount: 0, metaEmitted: false, markerAttached: false, frameCount: 0, started: false }]
        let dispatchQueue = [];
        let inFlightCount = 0;
        let speaking = false;
        let loading = false;
        let firstSentenceSent = false;
        let turnFlushed = false;
        let idleFlushTimer = 0;
        let turnAudioParts = [];
        let turnSampleRate = 24000;
        let turnSamples = 0;
        let turnAudioTruncated = false;
        const MAX_TTS_CACHE_SAMPLES = 24000 * 180;
        const PIPELINE_RETRY_DELAYS_MS = [600, 1400];

        function _takeTurnCachedAudio() {
            const wasTruncated = turnAudioTruncated;
            const cached = wasTruncated ? null : _encodeFloat32ChunksToWavBase64(turnAudioParts, turnSampleRate);
            turnAudioParts = [];
            turnSamples = 0;
            turnAudioTruncated = false;
            return cached;
        }

        function _clearIdleFlushTimer() {
            if (idleFlushTimer) {
                clearTimeout(idleFlushTimer);
                idleFlushTimer = 0;
            }
        }

        function _setSpeaking(val) {
            const next = Boolean(val);
            if (speaking !== next) {
                speaking = next;
                try { onSpeakingChange(speaking); } catch (e) { }
            }
        }

        function _setLoading(val) {
            const next = Boolean(val);
            if (loading !== next) {
                loading = next;
                try { onLoadingChange(loading); } catch (e) { }
            }
        }

        const pcmOut = _createContinuousPcmOutput({
            prebufferMs: 70,
            rebufferMs: 115,
            onStart: () => {
                _setLoading(false);
                _setSpeaking(true);
            },
            onOutputLevel: (rms) => {
                try { onOutputLevel(Math.max(0, Number(rms) || 0)); } catch (e) { }
            },
            onMarker: (tag) => {
                if (!tag) return;
                _setLoading(false);
                try {
                    onChunkPlayStart({
                        id: tag.id,
                        text: tag.text,
                        cumulativeText: tag.cumulativeText,
                        fallback: false
                    });
                } catch (e) { }
            },
            onIdle: () => {
                if (pendingQueue.length === 0 && !textBuffer.trim()) {
                    _setSpeaking(false);
                    _setLoading(false);
                    const cachedAudio = _takeTurnCachedAudio();
                    try { onTurnAudioComplete(cachedAudio); } catch (e) { }
                }
            }
        });

        async function _decodeChunkToFloat32(base64, mimeType) {
            const rawBytes = _base64ToUint8Array(base64);
            const fast = _decodeRawBytesToMonoFloat32(rawBytes, mimeType);
            if (fast) return fast;
            const ctx = _getSharedPlaybackCtx();
            if (!ctx) return null;
            const copy = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength);
            const audioBuf = await ctx.decodeAudioData(copy);
            const ch0 = audioBuf.getChannelData(0);
            const out = new Float32Array(ch0.length);
            out.set(ch0);
            return { float32: out, sampleRate: audioBuf.sampleRate || 24000 };
        }

        function _drainHead() {
            while (pendingQueue.length > 0) {
                const head = pendingQueue[0];
                while (head.frames.length > 0) {
                    const f = head.frames.shift();
                    if (f && f.float32 && f.float32.length > 0) {
                        const tag = !head.markerAttached
                            ? { id: head.id, text: head.text, cumulativeText: head.cumulativeText }
                            : null;
                        head.markerAttached = true;
                        head.frameCount++;
                        if (!turnAudioTruncated) {
                            if (turnSamples + f.float32.length > MAX_TTS_CACHE_SAMPLES) {
                                turnAudioTruncated = true;
                                turnAudioParts = [];
                                turnSamples = 0;
                            } else {
                                if (turnAudioParts.length === 0) {
                                    turnSampleRate = f.sampleRate || 24000;
                                }
                                // 必须深拷贝后再传给 AudioWorklet，防止 transferable 导致缓存 Float32Array 被 detach
                                const cacheCopy = new Float32Array(f.float32.length);
                                cacheCopy.set(f.float32);
                                turnAudioParts.push(cacheCopy);
                                turnSamples += cacheCopy.length;
                            }
                        }
                        pcmOut.pushFloat32(f.float32, f.sampleRate, tag);
                    }
                }
                if (!head.done || head.pendingDecodeCount > 0) break;
                if (head.frameCount === 0) {
                    _setLoading(false);
                    try {
                        onChunkPlayStart({
                            id: head.id,
                            text: head.text,
                            cumulativeText: head.cumulativeText,
                            fallback: true
                        });
                    } catch (e) { }
                }
                pendingQueue.shift();
            }
            if (turnFlushed && pendingQueue.length === 0) {
                pcmOut.markEndOfStream();
                if (!speaking && !textBuffer.trim()) {
                    _setLoading(false);
                    const cachedAudio = _takeTurnCachedAudio();
                    try { onTurnAudioComplete(cachedAudio); } catch (e) { }
                }
            }
        }

        function _pushFrameToItem(item, mySeq, base64, mimeType) {
            if (mySeq !== seq || !base64) return;
            try {
                const rawBytes = _base64ToUint8Array(base64);
                const fast = _decodeRawBytesToMonoFloat32(rawBytes, mimeType);
                if (fast && fast.float32 && fast.float32.length > 0) {
                    item.gotAnyFrame = true;
                    item.frames.push(fast);
                    _drainHead();
                    return;
                }
                item.gotAnyFrame = true;
                item.pendingDecodeCount++;
                const decodeTask = (async () => {
                    try {
                        const ctx = _getSharedPlaybackCtx();
                        if (!ctx || mySeq !== seq) return;
                        const copy = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength);
                        const audioBuf = await ctx.decodeAudioData(copy);
                        if (mySeq !== seq) return;
                        const ch0 = audioBuf.getChannelData(0);
                        const out = new Float32Array(ch0.length);
                        out.set(ch0);
                        item.frames.push({ float32: out, sampleRate: audioBuf.sampleRate || 24000 });
                    } catch (e) {
                        if (mySeq === seq) playAudioBase64(base64, mimeType);
                    } finally {
                        item.pendingDecodeCount = Math.max(0, item.pendingDecodeCount - 1);
                        if (mySeq === seq) _drainHead();
                    }
                })();
                void decodeTask;
            } catch (e) { }
        }

        function _sleepWithSignal(ms, signal) {
            if (signal && signal.aborted) return Promise.resolve(false);
            return new Promise((resolve) => {
                const t = window.setTimeout(() => {
                    if (signal) signal.removeEventListener('abort', onAbort);
                    resolve(!(signal && signal.aborted));
                }, ms);
                const onAbort = () => {
                    clearTimeout(t);
                    resolve(false);
                };
                if (signal) signal.addEventListener('abort', onAbort, { once: true });
            });
        }

        function _pumpDispatch() {
            while (inFlightCount < maxConcurrent && dispatchQueue.length > 0) {
                const task = dispatchQueue.shift();
                if (!task || task.mySeq !== seq || task.item.controller.signal.aborted) continue;
                inFlightCount++;
                _startItemFetch(task.item, task.mySeq).finally(() => {
                    inFlightCount = Math.max(0, inFlightCount - 1);
                    if (task.mySeq === seq) _pumpDispatch();
                });
            }
        }

        async function _startItemFetch(item, mySeq) {
            const emitMetaOnce = (meta) => {
                if (mySeq !== seq || !meta || item.metaEmitted) return;
                item.metaEmitted = true;
                try { onChunkMeta(meta); } catch (e) { }
            };

            try {
                for (let attempt = 0; attempt <= PIPELINE_RETRY_DELAYS_MS.length; attempt++) {
                    if (mySeq !== seq || item.controller.signal.aborted) break;
                    if (attempt > 0) {
                        const waitMs = PIPELINE_RETRY_DELAYS_MS[attempt - 1] + Math.floor(Math.random() * 250);
                        const okWait = await _sleepWithSignal(waitMs, item.controller.signal);
                        if (!okWait || mySeq !== seq || item.controller.signal.aborted) break;
                    }
                    let attemptFailed = false;
                    try {
                        if (fetchChunkStream) {
                            const res = await fetchChunkStream(item.text, {
                                signal: item.controller.signal,
                                onMeta: emitMetaOnce,
                                onAudioFrame: (audioBase64, mimeType) => {
                                    _pushFrameToItem(item, mySeq, audioBase64, mimeType);
                                }
                            });
                            if (mySeq !== seq) break;
                            if (res) emitMetaOnce(res);
                            if (!item.gotAnyFrame && res && res.status && res.status !== 'ok') {
                                attemptFailed = true;
                            }
                        } else {
                            const res = await fetchChunkAudio(item.text, item.controller.signal);
                            if (mySeq !== seq) break;
                            if (res && res.audioBase64) {
                                emitMetaOnce(res);
                                _pushFrameToItem(item, mySeq, res.audioBase64, res.mimeType);
                            } else {
                                attemptFailed = true;
                            }
                        }
                    } catch (err) {
                        if (mySeq !== seq || item.controller.signal.aborted || (err && err.name === 'AbortError')) break;
                        attemptFailed = true;
                    }

                    if (item.gotAnyFrame || (!attemptFailed && item.frameCount > 0)) {
                        break;
                    }
                    if (!attemptFailed && !item.gotAnyFrame) {
                        // 上游返回空音频时也允许重试
                        attemptFailed = true;
                    }
                    if (!attemptFailed || item.gotAnyFrame || attempt >= PIPELINE_RETRY_DELAYS_MS.length) {
                        break;
                    }
                }
            } finally {
                item.done = true;
                if (mySeq === seq) _drainHead();
            }
        }

        function _enqueueSentence(sentence) {
            const rawStr = String(sentence || '');
            const clean = rawStr.replace(/\s+/g, ' ').trim();
            if (!clean || (!fetchChunkStream && !fetchChunkAudio)) return;
            _clearIdleFlushTimer();
            const mySeq = seq;
            turnFlushed = false;
            emittedCumulativeText += rawStr;
            const controller = new AbortController();
            const item = {
                id: ++chunkIdSeq,
                text: clean,
                cumulativeText: emittedCumulativeText.trim(),
                controller,
                frames: [],
                done: false,
                pendingDecodeCount: 0,
                metaEmitted: false,
                markerAttached: false,
                frameCount: 0,
                gotAnyFrame: false
            };
            pendingQueue.push(item);
            firstSentenceSent = true;
            if (!speaking) _setLoading(true);
            dispatchQueue.push({ item, mySeq });
            _pumpDispatch();
        }

        function _extractReadyChunks() {
            while (textBuffer.length > 0) {
                const minSentenceLen = firstSentenceSent ? 14 : 4;
                const sentenceMatch = textBuffer.match(/^([\s\S]*?[。！？!?；;\n]+|[\s\S]*?\.(?:\s+|$))/);
                if (sentenceMatch && sentenceMatch[1].trim().length >= minSentenceLen) {
                    const chunk = sentenceMatch[1];
                    textBuffer = textBuffer.slice(chunk.length);
                    _enqueueSentence(chunk);
                    continue;
                }
                const clauseThreshold = firstSentenceSent ? 36 : 10;
                if (textBuffer.length >= clauseThreshold) {
                    const clauseMatch = textBuffer.match(/^([\s\S]{4,}?[，,、：:]+)\s*/);
                    if (clauseMatch) {
                        const chunk = clauseMatch[1];
                        textBuffer = textBuffer.slice(clauseMatch[0].length);
                        _enqueueSentence(chunk);
                        continue;
                    }
                }
                const hardCap = firstSentenceSent ? 90 : 26;
                if (textBuffer.length >= hardCap) {
                    const cut = textBuffer.slice(0, hardCap);
                    textBuffer = textBuffer.slice(hardCap);
                    _enqueueSentence(cut);
                    continue;
                }
                break;
            }
        }

        function _scheduleIdleFlush() {
            _clearIdleFlushTimer();
            const minChars = firstSentenceSent ? 12 : 4;
            if (textBuffer.trim().length < minChars) return;
            idleFlushTimer = window.setTimeout(() => {
                idleFlushTimer = 0;
                const rem = textBuffer.trim();
                if (rem.length >= (firstSentenceSent ? 12 : 4)) {
                    textBuffer = '';
                    _enqueueSentence(rem);
                }
            }, 220);
        }

        function warmUp() {
            pcmOut.warmUp();
        }

        function pushTextDelta(delta) {
            if (!delta) return;
            pcmOut.warmUp();
            if (!speaking) _setLoading(true);
            textBuffer += String(delta);
            _extractReadyChunks();
            _scheduleIdleFlush();
        }

        function flush() {
            _clearIdleFlushTimer();
            const rem = textBuffer.trim();
            textBuffer = '';
            if (rem) _enqueueSentence(rem);
            turnFlushed = true;
            firstSentenceSent = false;
            emittedCumulativeText = '';
            _drainHead();
        }

        function cancel() {
            seq++;
            _clearIdleFlushTimer();
            textBuffer = '';
            emittedCumulativeText = '';
            firstSentenceSent = false;
            turnFlushed = false;
            dispatchQueue = [];
            inFlightCount = 0;
            for (let i = 0; i < pendingQueue.length; i++) {
                try { pendingQueue[i].controller.abort(); } catch (e) { }
            }
            pendingQueue = [];
            turnAudioParts = [];
            turnSamples = 0;
            turnAudioTruncated = false;
            pcmOut.clear();
            _setLoading(false);
            _setSpeaking(false);
        }

        function dispose() {
            cancel();
            pcmOut.dispose();
        }

        return {
            warmUp,
            pushTextDelta,
            flush,
            cancel,
            dispose,
            takeTurnCachedAudio: _takeTurnCachedAudio,
            isSpeaking: () => speaking,
            isBusy: () => Boolean(speaking || loading || pendingQueue.length > 0 || textBuffer.trim().length > 0)
        };
    }

    // ------------------------------------------------------------------------
    // 流式音频播放器（用于对话/用户消息/译文朗读 SSE 实时推送：独立线程连续播放 + 奇字节对齐 + 防抖缓冲 + 安全缓存）
    // ------------------------------------------------------------------------
    function createStreamPlayer({ onStart = null, onEnd = null, onError = null } = {}) {
        stopTts();
        try {
            if (typeof window.stopCurrentWordPlayback === 'function') {
                window.stopCurrentWordPlayback();
            }
            if (typeof window.ensureMobilePlaybackAudioSession === 'function') {
                window.ensureMobilePlaybackAudioSession();
            }
        } catch (e) { }

        const MAX_STREAM_CACHE_BYTES = 24000 * 2 * 180; // ~3 分钟 24kHz 单声道 PCM ≈ 8.6MB
        let pendingDecodes = 0;
        let streamDone = false;
        let streamComplete = true;
        let started = false;
        let stopped = false;
        let collectedPcmParts = [];
        let collectedSampleRate = 24000;
        let collectedTotalBytes = 0;
        let canMergePcmCache = true;
        let cacheOverflowed = false;
        let singleFallbackBlob = null;
        let pcmLeftoverByte = null;

        function _buildCachedAudio() {
            if (!streamComplete || cacheOverflowed) return null;
            if (canMergePcmCache && collectedPcmParts.length > 0 && collectedTotalBytes > 0) {
                const merged = new Uint8Array(collectedTotalBytes);
                let offset = 0;
                for (let i = 0; i < collectedPcmParts.length; i++) {
                    merged.set(collectedPcmParts[i], offset);
                    offset += collectedPcmParts[i].byteLength;
                }
                const wavBytes = _wrapPcm16AsWav(merged, collectedSampleRate, 1);
                return { base64: _uint8ArrayToBase64(wavBytes), mimeType: 'audio/wav' };
            }
            return singleFallbackBlob;
        }

        function _cleanup(isStop) {
            if (stopped) return;
            stopped = true;
            if (activeStreamPlayerStop === stop) {
                activeStreamPlayerStop = null;
            }
            pcmLeftoverByte = null;
            pcmOut.dispose();
            if (isStop && typeof onEnd === 'function') {
                try { onEnd({ stopped: true, cachedAudio: null }); } catch (e) { }
            }
        }

        const pcmOut = _createContinuousPcmOutput({
            prebufferMs: 140,
            rebufferMs: 220,
            onStart: () => {
                if (stopped) return;
                if (!started) {
                    started = true;
                    if (typeof onStart === 'function') {
                        try { onStart(); } catch (e) { }
                    }
                }
            },
            onIdle: () => {
                if (stopped || !streamDone || pendingDecodes > 0) return;
                const cached = _buildCachedAudio();
                _cleanup(false);
                if (typeof onEnd === 'function') {
                    try { onEnd({ stopped: false, cachedAudio: cached }); } catch (e) { }
                }
            }
        });

        function stop() {
            _cleanup(true);
        }

        activeStreamPlayerStop = stop;

        function warmUp() {
            pcmOut.warmUp();
        }

        function _isRawPcmChunk(rawBytes, mimeType) {
            const lower = String(mimeType || '').toLowerCase();
            const isRiffWav = rawBytes.length >= 12
                && rawBytes[0] === 0x52 && rawBytes[1] === 0x49 && rawBytes[2] === 0x46 && rawBytes[3] === 0x46;
            return !isRiffWav && (lower.includes('l16') || lower.includes('pcm') || (!lower.includes('mpeg') && !lower.includes('mp3') && !lower.includes('ogg') && !lower.includes('mp4') && !lower.includes('webm')));
        }

        function pushChunk(base64, mimeType) {
            if (stopped || !base64) return;
            try {
                let rawBytes = _base64ToUint8Array(base64);
                if (rawBytes.byteLength < 1) return;

                // 跨分片奇数字节余留拼接，确保 16-bit PCM 样本不丢字节、不错位
                if (_isRawPcmChunk(rawBytes, mimeType)) {
                    if (pcmLeftoverByte !== null) {
                        const combined = new Uint8Array(rawBytes.byteLength + 1);
                        combined[0] = pcmLeftoverByte;
                        combined.set(rawBytes, 1);
                        rawBytes = combined;
                        pcmLeftoverByte = null;
                    }
                    if (rawBytes.byteLength % 2 === 1) {
                        pcmLeftoverByte = rawBytes[rawBytes.byteLength - 1];
                        rawBytes = rawBytes.subarray(0, rawBytes.byteLength - 1);
                    }
                    if (rawBytes.byteLength < 2) return;
                } else if (rawBytes.byteLength < 2) {
                    return;
                }

                const fast = _decodeRawBytesToMonoFloat32(rawBytes, mimeType);
                if (fast && fast.float32 && fast.float32.length > 0) {
                    if (fast.pcmBytes && !cacheOverflowed) {
                        if (collectedTotalBytes + fast.pcmBytes.byteLength > MAX_STREAM_CACHE_BYTES) {
                            cacheOverflowed = true;
                            collectedPcmParts = [];
                            collectedTotalBytes = 0;
                        } else {
                            collectedSampleRate = fast.sampleRate;
                            collectedPcmParts.push(fast.pcmBytes);
                            collectedTotalBytes += fast.pcmBytes.byteLength;
                        }
                    } else if (!fast.pcmBytes) {
                        canMergePcmCache = false;
                    }
                    pcmOut.pushFloat32(fast.float32, fast.sampleRate);
                    return;
                }

                // 非 PCM/WAV 编码异步解码兜底
                const ctx = _getSharedPlaybackCtx();
                if (!ctx) return;
                canMergePcmCache = false;
                if (!singleFallbackBlob) singleFallbackBlob = { base64, mimeType: mimeType || 'audio/wav' };
                pendingDecodes++;
                const copy = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength);
                ctx.decodeAudioData(copy).then((buf) => {
                    pendingDecodes--;
                    if (!stopped && buf) {
                        const ch0 = buf.getChannelData(0);
                        const copyFloat = new Float32Array(ch0.length);
                        copyFloat.set(ch0);
                        pcmOut.pushFloat32(copyFloat, buf.sampleRate || 24000);
                    }
                    if (!stopped && streamDone && pendingDecodes === 0) {
                        pcmOut.markEndOfStream();
                    }
                }).catch((err) => {
                    pendingDecodes--;
                    if (!stopped && typeof onError === 'function') {
                        try { onError(err); } catch (e) { }
                    }
                    if (!stopped && streamDone && pendingDecodes === 0) {
                        pcmOut.markEndOfStream();
                    }
                });
            } catch (err) {
                if (!stopped && typeof onError === 'function') {
                    try { onError(err); } catch (e) { }
                }
            }
        }

        function markStreamDone(opts = {}) {
            if (opts && opts.complete === false) {
                streamComplete = false;
            }
            streamDone = true;
            if (pendingDecodes === 0) {
                pcmOut.markEndOfStream();
            }
        }

        return {
            warmUp,
            pushChunk,
            markStreamDone,
            stop,
            hasStarted: () => started,
            isStopped: () => stopped
        };
    }

    if (typeof window !== 'undefined') {
        window.AiLiveAudio = {
            playAudioBase64,
            stopTts,
            isPlayingTts: () => Boolean((activeTtsAudio && !activeTtsAudio.paused && !activeTtsAudio.ended) || activeStreamPlayerStop),
            splitTextForTts,
            createStreamPlayer,
            createLiveSession,
            createBatchRecorder,
            createTtsPipeline,
            convertBlobTo16kWavBase64: _convertBlobTo16kWavBase64,
            blobToBase64
        };
    }
})();
