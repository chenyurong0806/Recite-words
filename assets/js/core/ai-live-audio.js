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
        this.disposed = false;
        this.port.onmessage = (e) => {
            const d = e && e.data;
            if (!d) return;
            if (d.type === 'push' && d.samples && d.samples.length > 0) {
                const rate = Number(d.rate) || 24000;
                this.eos = false;
                this.queue.push({ samples: d.samples, rate });
            } else if (d.type === 'eos') {
                this.eos = true;
                if (!this.playing && this._bufferedSec() <= 0.0005) {
                    this.eos = false;
                    this.underrunCount = 0;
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

        let disposed = false;
        let mode = 'init'; // 'init' | 'loading' | 'worklet' | 'fallback'
        let workletNode = null;
        let pendingOps = []; // [{ type: 'push', samples, rate } | { type: 'eos' }]

        // 降级路径（无 AudioWorklet 时的合块防抖 BufferSource 调度器）
        let fbQueue = []; // [{ samples: Float32Array, rate: number }]
        let fbBufferedSec = 0;
        let fbActiveSources = [];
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
                let off = 0;
                for (let k = 0; k < count; k++) {
                    merged.set(fbQueue[k].samples, off);
                    off += fbQueue[k].samples.length;
                }
                fbQueue.splice(0, count);
                fbBufferedSec = Math.max(0, fbBufferedSec - (totalLen / rate));

                const now = ctx.currentTime;
                const isUnderrunOrFirst = !fbStarted || fbNextTime < now + 0.008;
                _applyMicroFade(merged, rate, isUnderrunOrFirst, fbEos && fbQueue.length === 0);

                const buf = ctx.createBuffer(1, totalLen, rate);
                buf.getChannelData(0).set(merged);
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(ctx.destination);
                const startAt = isUnderrunOrFirst ? (now + 0.045) : fbNextTime;
                src.start(startAt);
                fbNextTime = startAt + buf.duration;
                fbActiveSources.push(src);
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
                    } else if (d.type === 'idle') {
                        try { onIdle(); } catch (err) { }
                    }
                };
                node.connect(ctx.destination);
                workletNode = node;
                mode = 'worklet';
                for (let i = 0; i < pendingOps.length; i++) {
                    const op = pendingOps[i];
                    if (op.type === 'push') {
                        node.port.postMessage({ type: 'push', samples: op.samples, rate: op.rate }, [op.samples.buffer]);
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
                    fbQueue.push({ samples: op.samples, rate: op.rate });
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

        function pushFloat32(samples, sampleRate = 24000) {
            if (disposed || !samples || samples.length === 0) return;
            _getSharedPlaybackCtx();
            if (mode === 'init') _init();
            if (mode === 'worklet' && workletNode) {
                workletNode.port.postMessage({ type: 'push', samples, rate: sampleRate }, [samples.buffer]);
                return;
            }
            if (mode === 'fallback') {
                fbQueue.push({ samples, rate: sampleRate });
                fbBufferedSec += samples.length / sampleRate;
                _fbFlush(false);
                return;
            }
            pendingOps.push({ type: 'push', samples, rate: sampleRate });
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
            // 混音为单声道 Float32
            const chCount = audioBuf.numberOfChannels || 1;
            const len = audioBuf.length;
            let mono;
            if (chCount === 1) {
                mono = audioBuf.getChannelData(0);
            } else {
                mono = new Float32Array(len);
                for (let c = 0; c < chCount; c++) {
                    const data = audioBuf.getChannelData(c);
                    for (let i = 0; i < len; i++) mono[i] += data[i] / chCount;
                }
            }
            const pcm16 = _downsampleTo16kInt16(mono, audioBuf.sampleRate || 48000);
            if (!pcm16 || pcm16.length < 160) return null;
            const wavBytes = _wrapPcm16AsWav(new Uint8Array(pcm16.buffer), 16000, 1);
            if (wavBytes.byteLength > 3.5 * 1024 * 1024) return null;
            return {
                base64: _uint8ArrayToBase64(wavBytes),
                mimeType: 'audio/wav'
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
            onNativeSpeakingChange: typeof options.onNativeSpeakingChange === 'function' ? options.onNativeSpeakingChange : () => {},
            onLevel: typeof options.onLevel === 'function' ? options.onLevel : () => {},
            onMeta: typeof options.onMeta === 'function' ? options.onMeta : () => {},
            onError: typeof options.onError === 'function' ? options.onError : () => {},
            onClose: typeof options.onClose === 'function' ? options.onClose : () => {},
        };

        let ws = null;
        let micStream = null;
        let micCtx = null;
        let micSource = null;
        let micProcessor = null;
        let micMuted = false;

        let pcmOut = null;
        let nativeSpeaking = false;
        let levelRafId = 0;
        let pendingLevelVal = 0;

        let heartbeatTimer = 0;
        let closed = false;
        let setupCompleted = false;
        let sessionMeta = null;
        let lastProxyErrorMsg = '';
        let readyResolver = null;
        let readyRejecter = null;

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
                nativeSpeaking = next;
                try { callbacks.onNativeSpeakingChange(nativeSpeaking); } catch (e) { }
            }
        }

        function _ensureNativePcmOut() {
            if (closed || suppressNativeAudio) return null;
            if (!pcmOut) {
                pcmOut = _createContinuousPcmOutput({
                    prebufferMs: 320,
                    rebufferMs: 300,
                    onStart: () => _setNativeSpeaking(true),
                    onIdle: () => _setNativeSpeaking(false)
                });
                pcmOut.warmUp();
            }
            return pcmOut;
        }

        function _stopAllScheduledPlayback() {
            if (pcmOut) pcmOut.clear();
            _setNativeSpeaking(false);
        }

        function _enqueuePcm24kAudio(base64Data, mimeType) {
            if (closed || suppressNativeAudio || !base64Data) return;
            try {
                const out = _ensureNativePcmOut();
                if (!out) return;
                const bytes = _base64ToUint8Array(base64Data);
                const decoded = _decodeRawBytesToMonoFloat32(bytes, mimeType || 'audio/pcm;rate=24000');
                if (!decoded || !decoded.float32 || decoded.float32.length === 0) return;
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
                callbacks.onStatus('connected');
                if (readyResolver) {
                    const res = readyResolver;
                    readyResolver = null;
                    readyRejecter = null;
                    res(sessionMeta);
                }
                return;
            }

            const sc = msg.serverContent;
            if (!sc || typeof sc !== 'object') return;

            if (sc.interrupted) {
                _stopAllScheduledPlayback();
                callbacks.onInterrupted();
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
                    callbacks.onOutputTranscript(outText, isOutFinished);
                }
            }
            const modelTurn = sc.modelTurn || sc.model_turn;
            const parts = modelTurn && Array.isArray(modelTurn.parts) ? modelTurn.parts : [];
            for (let i = 0; i < parts.length; i++) {
                const p = parts[i];
                if (!p || typeof p !== 'object') continue;
                if (typeof p.text === 'string' && p.text) {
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
                        _enqueuePcm24kAudio(inline.data, m);
                    }
                }
            }
            if (sc.generationComplete) {
                if (pcmOut) pcmOut.markEndOfStream();
                callbacks.onGenerationComplete();
            }
            if (sc.turnComplete) {
                if (pcmOut) pcmOut.markEndOfStream();
                callbacks.onTurnComplete();
            }
        }

        async function _startMicCapture() {
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
                throw new Error('当前浏览器不支持麦克风采集');
            }
            micStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1
                }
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
            micProcessor = micCtx.createScriptProcessor(4096, 1, 1);
            const silentGain = micCtx.createGain();
            silentGain.gain.value = 0;

            micProcessor.onaudioprocess = (ev) => {
                if (closed || micMuted) {
                    _emitLevelThrottled(0);
                    return;
                }
                const inputData = ev.inputBuffer.getChannelData(0);
                let sumSq = 0;
                for (let i = 0; i < inputData.length; i += 8) {
                    sumSq += inputData[i] * inputData[i];
                }
                const rms = Math.sqrt(sumSq / Math.max(1, inputData.length / 8));
                _emitLevelThrottled(Math.min(1, rms * 5.2));

                if (!ws || ws.readyState !== WebSocket.OPEN || !setupCompleted) return;
                const pcm16 = _downsampleTo16kInt16(inputData, micCtx.sampleRate || 48000);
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
            };

            micSource.connect(micProcessor);
            micProcessor.connect(silentGain);
            silentGain.connect(micCtx.destination);
        }

        async function connect(tokenPayload) {
            if (closed) return false;
            callbacks.onStatus('connecting');
            window.__isVoiceInputRecording = true;

            if (!suppressNativeAudio) {
                _ensureNativePcmOut();
            }
            await _startMicCapture();
            if (closed) return false;

            if (typeof window.invokeSupabaseEdgeFunction !== 'function') {
                throw new Error('当前环境不支持云端实时语音服务');
            }
            const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                task: 'live_token',
                ...tokenPayload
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
            callbacks.onMeta(data);

            return await new Promise((resolve, reject) => {
                readyResolver = resolve;
                readyRejecter = reject;
                try {
                    ws = new WebSocket(data.wsUrl);
                    ws.binaryType = 'arraybuffer';
                } catch (err) {
                    readyResolver = null;
                    readyRejecter = null;
                    reject(err);
                    return;
                }

                const wsTextDecoder = (typeof TextDecoder === 'function') ? new TextDecoder() : null;
                let wsDecodeChain = Promise.resolve();

                const handleRawFrameText = (rawText) => {
                    if (closed || !rawText) return;
                    try {
                        const parsed = JSON.parse(rawText);
                        if (parsed && parsed.setupComplete) {
                            clearTimeout(openTimer);
                        }
                        _handleServerJson(parsed);
                    } catch (e) { }
                };

                const openTimer = setTimeout(() => {
                    if (readyRejecter) {
                        const rej = readyRejecter;
                        readyResolver = null;
                        readyRejecter = null;
                        rej(new Error('实时语音连接超时，请确认已将最新 ai-translate 函数部署到 Supabase'));
                        disconnect();
                    }
                }, 20000);

                ws.onopen = () => {
                    if (closed) {
                        clearTimeout(openTimer);
                        try { ws.close(); } catch (e) { }
                        return;
                    }
                    // 若后端处于 relayMode，服务端中继已自动发送 setup 并等待 setupComplete；
                    // 仅在兼容非中继旧端点时由前端补发 setup
                    if (!data.relayMode) {
                        try {
                            ws.send(JSON.stringify({ setup: data.setup || { model: `models/${data.model}` } }));
                        } catch (e) { }
                    }
                    // 25 秒应用层心跳，防止 Edge Function 闲置断连
                    heartbeatTimer = window.setInterval(() => {
                        if (!closed && ws && ws.readyState === WebSocket.OPEN) {
                            try { ws.send('{"ping":1}'); } catch (e) { }
                        }
                    }, 25000);
                };

                ws.onmessage = (ev) => {
                    if (closed) return;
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

                ws.onerror = () => {
                    if (readyRejecter) {
                        clearTimeout(openTimer);
                        const rej = readyRejecter;
                        readyResolver = null;
                        readyRejecter = null;
                        rej(new Error(lastProxyErrorMsg || '实时语音通道握手失败，请确认已在 Supabase 部署最新 ai-translate 函数'));
                    }
                };

                ws.onclose = (ev) => {
                    clearTimeout(openTimer);
                    const wasClosed = closed;
                    const reasonText = lastProxyErrorMsg
                        || (ev && ev.reason ? `实时连接关闭 (${ev.code}): ${ev.reason}` : '')
                        || (ev && ev.code && ev.code !== 1000 ? `实时连接断开 (${ev.code})` : '');

                    if (readyRejecter) {
                        const rej = readyRejecter;
                        readyResolver = null;
                        readyRejecter = null;
                        rej(new Error(reasonText || '实时连接已断开'));
                    } else if (!wasClosed && reasonText && !lastProxyErrorMsg) {
                        callbacks.onError(new Error(reasonText));
                    }
                    disconnect();
                    if (!wasClosed) {
                        callbacks.onClose(ev);
                    }
                };
            });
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

        function disconnect() {
            if (closed) return;
            closed = true;
            setupCompleted = false;
            if (heartbeatTimer) {
                clearInterval(heartbeatTimer);
                heartbeatTimer = 0;
            }
            _stopAllScheduledPlayback();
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
            if (pcmOut) {
                pcmOut.dispose();
                pcmOut = null;
            }
            window.__isVoiceInputRecording = false;
            try {
                if (typeof window.ensureMobilePlaybackAudioSession === 'function') {
                    window.ensureMobilePlaybackAudioSession();
                }
            } catch (e) { }
            callbacks.onLevel(0);
            callbacks.onStatus('disconnected');
        }

        return {
            connect,
            disconnect,
            sendTextTurn,
            setMuted,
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

        function _cleanup() {
            if (maxTimer) { clearTimeout(maxTimer); maxTimer = 0; }
            if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
            if (analyserCtx) { try { analyserCtx.close(); } catch (e) { } analyserCtx = null; }
            if (stream) {
                try { stream.getTracks().forEach(t => { try { t.stop(); } catch (e) { } }); } catch (e) { }
                stream = null;
            }
            window.__isVoiceInputRecording = false;
            try {
                if (typeof window.ensureMobilePlaybackAudioSession === 'function') {
                    window.ensureMobilePlaybackAudioSession();
                }
            } catch (e) { }
            if (typeof onLevel === 'function') onLevel(0);
        }

        async function start() {
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof window.MediaRecorder !== 'function') {
                throw new Error('当前浏览器不支持录音功能');
            }
            window.__isVoiceInputRecording = true;
            stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            });
            chunks = [];
            const preferred = _pickMimeType();
            const opts = { audioBitsPerSecond: 32000 };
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
    // 实时对话低延迟分句流水线 TTS 队列（节奏均衡分句并行预取 + AudioWorklet 连续环形播放）
    // ------------------------------------------------------------------------
    function createTtsPipeline(options = {}) {
        const fetchChunkAudio = typeof options.fetchChunkAudio === 'function' ? options.fetchChunkAudio : null;
        const onSpeakingChange = typeof options.onSpeakingChange === 'function' ? options.onSpeakingChange : () => {};
        const onChunkMeta = typeof options.onChunkMeta === 'function' ? options.onChunkMeta : () => {};

        let textBuffer = '';
        let seq = 0;
        let pendingQueue = []; // [{ promise, controller }]
        let pumping = false;
        let speaking = false;
        let firstSentenceSent = false;
        let turnFlushed = false;

        function _setSpeaking(val) {
            const next = Boolean(val);
            if (speaking !== next) {
                speaking = next;
                try { onSpeakingChange(speaking); } catch (e) { }
            }
        }

        const pcmOut = _createContinuousPcmOutput({
            prebufferMs: 320,
            rebufferMs: 380,
            onStart: () => _setSpeaking(true),
            onIdle: () => {
                if (pendingQueue.length === 0) _setSpeaking(false);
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

        async function _pump(mySeq) {
            if (pumping) return;
            pumping = true;
            try {
                while (pendingQueue.length > 0 && mySeq === seq) {
                    const item = pendingQueue[0];
                    let res = null;
                    try {
                        res = await item.promise;
                    } catch (e) {
                        res = null;
                    }
                    if (mySeq !== seq) break;
                    pendingQueue.shift();
                    if (res && res.audioBase64) {
                        try { onChunkMeta(res); } catch (e) { }
                        try {
                            const decoded = await _decodeChunkToFloat32(res.audioBase64, res.mimeType);
                            if (mySeq === seq && decoded && decoded.float32 && decoded.float32.length > 0) {
                                pcmOut.pushFloat32(decoded.float32, decoded.sampleRate);
                            }
                        } catch (e) {
                            playAudioBase64(res.audioBase64, res.mimeType);
                        }
                    }
                }
            } finally {
                pumping = false;
                if (mySeq === seq && pendingQueue.length > 0) {
                    _pump(mySeq);
                } else if (mySeq === seq && turnFlushed && pendingQueue.length === 0) {
                    pcmOut.markEndOfStream();
                }
            }
        }

        function _enqueueSentence(sentence) {
            const clean = String(sentence || '').replace(/\s+/g, ' ').trim();
            if (!clean || !fetchChunkAudio) return;
            const mySeq = seq;
            turnFlushed = false;
            const controller = new AbortController();
            const promise = fetchChunkAudio(clean, controller.signal);
            pendingQueue.push({ promise, controller });
            firstSentenceSent = true;
            _pump(mySeq);
        }

        function _extractReadyChunks() {
            while (textBuffer.length > 0) {
                // 均衡首句与续句长度，确保前一句播完前下一句已预取完毕，杜绝句间卡顿
                const minSentenceLen = firstSentenceSent ? 16 : 9;
                const sentenceMatch = textBuffer.match(/^([\s\S]*?[。！？!?；;\n]+|[\s\S]*?\.(?:\s+|$))/);
                if (sentenceMatch && sentenceMatch[1].trim().length >= minSentenceLen) {
                    const chunk = sentenceMatch[1];
                    textBuffer = textBuffer.slice(chunk.length);
                    _enqueueSentence(chunk);
                    continue;
                }
                const clauseThreshold = firstSentenceSent ? 38 : 18;
                if (textBuffer.length >= clauseThreshold) {
                    const clauseMatch = textBuffer.match(/^([\s\S]{10,}?[，,、：:]+)\s*/);
                    if (clauseMatch) {
                        const chunk = clauseMatch[1];
                        textBuffer = textBuffer.slice(clauseMatch[0].length);
                        _enqueueSentence(chunk);
                        continue;
                    }
                }
                if (textBuffer.length >= 68) {
                    const cut = textBuffer.slice(0, 68);
                    textBuffer = textBuffer.slice(68);
                    _enqueueSentence(cut);
                    continue;
                }
                break;
            }
        }

        function warmUp() {
            pcmOut.warmUp();
        }

        function pushTextDelta(delta) {
            if (!delta) return;
            pcmOut.warmUp();
            textBuffer += String(delta);
            _extractReadyChunks();
        }

        function flush() {
            const rem = textBuffer.trim();
            textBuffer = '';
            if (rem) _enqueueSentence(rem);
            turnFlushed = true;
            firstSentenceSent = false;
            if (!pumping && pendingQueue.length === 0) {
                pcmOut.markEndOfStream();
            }
        }

        function cancel() {
            seq++;
            textBuffer = '';
            firstSentenceSent = false;
            turnFlushed = false;
            for (let i = 0; i < pendingQueue.length; i++) {
                try { pendingQueue[i].controller.abort(); } catch (e) { }
            }
            pendingQueue = [];
            pcmOut.clear();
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
            isSpeaking: () => speaking
        };
    }

    // ------------------------------------------------------------------------
    // 流式音频播放器（用于对话/用户消息/译文朗读 SSE 实时推送：独立线程连续播放 + 防抖缓冲 + 自动缓存）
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

        let pendingDecodes = 0;
        let streamDone = false;
        let started = false;
        let stopped = false;
        let collectedPcmParts = [];
        let collectedSampleRate = 24000;
        let collectedTotalBytes = 0;
        let canMergePcmCache = true;
        let singleFallbackBlob = null;

        function _buildCachedAudio() {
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
            pcmOut.dispose();
            if (isStop && typeof onEnd === 'function') {
                try { onEnd({ stopped: true, cachedAudio: null }); } catch (e) { }
            }
        }

        const pcmOut = _createContinuousPcmOutput({
            prebufferMs: 420,
            rebufferMs: 520,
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

        function pushChunk(base64, mimeType) {
            if (stopped || !base64) return;
            try {
                const rawBytes = _base64ToUint8Array(base64);
                if (rawBytes.byteLength < 2) return;
                const fast = _decodeRawBytesToMonoFloat32(rawBytes, mimeType);
                if (fast && fast.float32 && fast.float32.length > 0) {
                    if (fast.pcmBytes) {
                        collectedSampleRate = fast.sampleRate;
                        collectedPcmParts.push(fast.pcmBytes);
                        collectedTotalBytes += fast.pcmBytes.byteLength;
                    } else {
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

        function markStreamDone() {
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
            createStreamPlayer,
            createLiveSession,
            createBatchRecorder,
            createTtsPipeline,
            convertBlobTo16kWavBase64: _convertBlobTo16kWavBase64,
            blobToBase64
        };
    }
})();
