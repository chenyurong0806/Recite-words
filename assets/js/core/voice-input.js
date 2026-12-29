/**
 * 统一语音输入引擎（MediaRecorder + Supabase 云端 ASR，兼容 Web / Electron / Android）
 * B 站 Toy 环境暂不支持（打包隔离 + 运行时禁用）
 * Module: assets/js/core/voice-input.js
 */

(function () {
    'use strict';

    const MIN_RECORD_MS = 350;
    const MAX_DURATION_BY_SCENE = {
        search: 15,
        translate: 45,
        chat: 60
    };
    const SCENE_LABELS = {
        search: '语音搜索',
        translate: '翻译语音输入',
        chat: 'AI 语音输入'
    };

    const PREFERRED_MIME_TYPES = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4;codecs=mp4a.40.2',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
        'audio/aac'
    ];

    const MIC_SVG = '<svg class="voice-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M9 21h6"/></svg>';
    const STOP_SVG = '<svg class="voice-btn-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect fill="currentColor" x="6.5" y="6.5" width="11" height="11" rx="2.5"/></svg>';
    const SPINNER_SVG = '<svg class="voice-btn-svg voice-btn-spinner" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="36 22"/></svg>';

    let state = 'idle'; // 'idle' | 'requesting' | 'recording' | 'transcribing'
    let activeSession = null;
    let sessionSeq = 0;

    let mediaStream = null;
    let mediaRecorder = null;
    let recordedChunks = [];
    let recordedMimeType = 'audio/webm';
    let audioCtx = null;
    let analyserNode = null;
    let analyserData = null;
    let analyserTimeData = null;
    let peakRecordedRms = 0;
    let meterSampleCount = 0;
    let stopping = false;
    let stopGraceTimerId = 0;
    let meterRafId = 0;
    let timerIntervalId = 0;
    let recordStartAt = 0;
    let asrAbortController = null;
    let speechRecognition = null;
    let speechTranscript = '';
    let keydownBound = false;

    function _toast(msg) {
        if (!msg) return;
        if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
            window.showToast(msg);
        }
    }

    function _isToyEnv() {
        try {
            if (typeof window !== 'undefined') {
                if (typeof window.isToyEnvironment === 'function' && window.isToyEnvironment()) return true;
                if (typeof window.isSupabaseDisabled === 'function' && window.isSupabaseDisabled()) return true;
                if (window.isBilibiliToy) return true;
            }
        } catch (e) { }
        return false;
    }

    function _isOffline() {
        try {
            if (typeof isOfflineMode === 'function' && isOfflineMode()) return true;
            if (typeof window !== 'undefined' && window._isDeviceOfflineForce) return true;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
        } catch (e) { }
        return false;
    }

    function _isElectron() {
        try {
            if (typeof isElectronApp === 'function' && isElectronApp()) return true;
            if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.isElectron) return true;
        } catch (e) { }
        return false;
    }

    function _hasMediaRecorderSupport() {
        return Boolean(
            typeof navigator !== 'undefined' &&
            navigator.mediaDevices &&
            typeof navigator.mediaDevices.getUserMedia === 'function' &&
            typeof window !== 'undefined' &&
            typeof window.MediaRecorder === 'function'
        );
    }

    function _getWebSpeechCtor() {
        if (typeof window === 'undefined' || _isElectron()) return null;
        return window.SpeechRecognition || window.webkitSpeechRecognition || null;
    }

    function isSupported() {
        if (typeof window === 'undefined' || _isToyEnv()) return false;
        if (typeof window.isAiFeatureEnabled === 'function' && !window.isAiFeatureEnabled()) return false;
        const canCloudAsr = _hasMediaRecorderSupport() && typeof window.invokeSupabaseEdgeFunction === 'function';
        const canWebSpeech = Boolean(_getWebSpeechCtor());
        return canCloudAsr || canWebSpeech;
    }

    function _pickRecorderMimeType() {
        if (typeof window === 'undefined' || typeof window.MediaRecorder !== 'function') return '';
        if (typeof window.MediaRecorder.isTypeSupported !== 'function') return '';
        for (const mime of PREFERRED_MIME_TYPES) {
            try {
                if (window.MediaRecorder.isTypeSupported(mime)) return mime;
            } catch (e) { }
        }
        return '';
    }

    function _formatSeconds(sec) {
        const s = Math.max(0, Math.floor(sec));
        const mm = String(Math.floor(s / 60)).padStart(2, '0');
        const ss = String(s % 60).padStart(2, '0');
        return `${mm}:${ss}`;
    }

    function _stopActiveTtsAndSetAudioSession(recording) {
        if (typeof window === 'undefined') return;
        if (typeof window.setMobileRecordingAudioSession === 'function') {
            window.setMobileRecordingAudioSession(Boolean(recording));
            return;
        }
        window.__isVoiceInputRecording = Boolean(recording);
        if (recording) {
            try {
                if (typeof window.stopCurrentWordPlayback === 'function') {
                    window.stopCurrentWordPlayback();
                }
            } catch (e) { }
            try {
                if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
                    window.speechSynthesis.cancel();
                }
            } catch (e) { }
            try {
                if (typeof navigator !== 'undefined' && navigator.audioSession) {
                    navigator.audioSession.type = 'play-and-record';
                }
            } catch (e) {
                try {
                    if (typeof navigator !== 'undefined' && navigator.audioSession) {
                        navigator.audioSession.type = 'auto';
                    }
                } catch (e2) { }
            }
        } else {
            try {
                if (typeof window.releaseMobilePlaybackAudioSession === 'function') {
                    window.releaseMobilePlaybackAudioSession();
                } else if (typeof navigator !== 'undefined' && navigator.audioSession) {
                    navigator.audioSession.type = 'ambient';
                }
            } catch (e) { }
        }
    }

    function _ensureHudEl() {
        if (typeof document === 'undefined') return null;
        let hud = document.getElementById('voice-input-hud');
        if (hud) return hud;

        hud = document.createElement('div');
        hud.id = 'voice-input-hud';
        hud.className = 'voice-input-hud';
        hud.setAttribute('role', 'region');
        hud.setAttribute('aria-label', '语音输入状态');
        hud.hidden = true;
        hud.innerHTML = `
            <div class="voice-hud-indicator" aria-hidden="true">
                <div class="voice-hud-wave" id="voice-hud-wave">
                    <span class="voice-hud-bar is-dot"></span>
                    <span class="voice-hud-bar"></span>
                    <span class="voice-hud-bar"></span>
                    <span class="voice-hud-bar"></span>
                    <span class="voice-hud-bar"></span>
                    <span class="voice-hud-bar is-dot"></span>
                </div>
                <span class="voice-hud-spinner" id="voice-hud-spinner">${SPINNER_SVG}</span>
            </div>
            <div class="voice-hud-text">
                <span class="voice-hud-status" id="voice-hud-status" role="status" aria-live="polite"></span>
                <span class="voice-hud-timer" id="voice-hud-timer" aria-hidden="true">00:00</span>
            </div>
            <div class="voice-hud-actions">
                <button type="button" class="voice-hud-btn voice-hud-cancel" id="voice-hud-cancel" aria-label="取消语音输入">取消</button>
                <button type="button" class="voice-hud-btn voice-hud-done" id="voice-hud-done" aria-label="完成录音并识别">完成</button>
            </div>
        `;
        document.body.appendChild(hud);

        const cancelBtn = hud.querySelector('#voice-hud-cancel');
        const doneBtn = hud.querySelector('#voice-hud-done');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                cancel();
            });
        }
        if (doneBtn) {
            doneBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                stop();
            });
        }
        return hud;
    }

    function _syncButtonUI(btn, btnState) {
        if (!btn) return;
        const isRecording = btnState === 'recording' || btnState === 'requesting';
        const isTranscribing = btnState === 'transcribing';
        btn.classList.toggle('is-voice-recording', isRecording);
        btn.classList.toggle('is-voice-transcribing', isTranscribing);
        btn.setAttribute('aria-pressed', isRecording ? 'true' : 'false');
        if (isTranscribing) {
            btn.setAttribute('aria-busy', 'true');
        } else {
            btn.removeAttribute('aria-busy');
        }

        const iconSlot = btn.querySelector('.voice-btn-icon');
        if (iconSlot) {
            iconSlot.innerHTML = isTranscribing ? SPINNER_SVG : (isRecording ? STOP_SVG : MIC_SVG);
        }
        const labelSlot = btn.querySelector('.voice-btn-label');
        if (labelSlot) {
            const defaultLabel = btn.dataset.voiceLabel || '语音';
            labelSlot.textContent = isTranscribing ? '识别中' : (isRecording ? '停止' : defaultLabel);
        }
    }

    function _updateHudAndButtons() {
        const hud = _ensureHudEl();
        const buttons = activeSession && Array.isArray(activeSession.buttons) ? activeSession.buttons : [];

        // 清理所有非当前按钮状态
        document.querySelectorAll('.voice-trigger-btn.is-voice-recording, .voice-trigger-btn.is-voice-transcribing').forEach((el) => {
            if (!buttons.includes(el)) _syncButtonUI(el, 'idle');
        });
        buttons.forEach((btn) => _syncButtonUI(btn, state));

        if (!hud) return;
        if (state === 'idle') {
            hud.classList.remove('is-visible', 'is-recording', 'is-transcribing', 'is-meter-live');
            hud.hidden = true;
            return;
        }

        hud.hidden = false;
        hud.classList.add('is-visible');
        hud.classList.toggle('is-recording', state === 'recording' || state === 'requesting');
        hud.classList.toggle('is-transcribing', state === 'transcribing');
        if (state !== 'recording') {
            hud.classList.remove('is-meter-live');
        }
        hud.setAttribute('aria-label', state === 'recording' ? '正在录音' : '语音输入状态');

        const statusEl = hud.querySelector('#voice-hud-status');
        const timerEl = hud.querySelector('#voice-hud-timer');
        const doneBtn = hud.querySelector('#voice-hud-done');

        if (statusEl) {
            if (state === 'requesting') {
                statusEl.textContent = '正在开启麦克风';
                statusEl.style.display = '';
            } else if (state === 'recording') {
                statusEl.textContent = '';
                statusEl.style.display = 'none';
            } else if (state === 'transcribing') {
                statusEl.textContent = '正在识别';
                statusEl.style.display = '';
            }
        }
        if (timerEl) {
            if (state === 'recording') {
                const elapsed = Math.floor((Date.now() - recordStartAt) / 1000);
                const maxSec = (activeSession && activeSession.maxSeconds) || 45;
                timerEl.textContent = `${_formatSeconds(elapsed)} / ${_formatSeconds(maxSec)}`;
                timerEl.style.display = '';
            } else {
                timerEl.style.display = 'none';
            }
        }
        if (doneBtn) {
            doneBtn.style.display = state === 'recording' ? '' : 'none';
        }
    }

    function _startAudioMeter(stream) {
        _stopAudioMeter();
        peakRecordedRms = 0;
        meterSampleCount = 0;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            audioCtx = new Ctx();
            const src = audioCtx.createMediaStreamSource(stream);
            analyserNode = audioCtx.createAnalyser();
            analyserNode.fftSize = 128;
            analyserNode.smoothingTimeConstant = 0.72;
            src.connect(analyserNode);
            analyserData = new Uint8Array(analyserNode.frequencyBinCount);
            analyserTimeData = new Float32Array(analyserNode.fftSize);

            const bars = Array.from(document.querySelectorAll('#voice-hud-wave .voice-hud-bar'));
            const multipliers = [0.18, 0.56, 1.0, 0.88, 0.5, 0.16];
            const hudEl = document.getElementById('voice-input-hud');
            if (hudEl) hudEl.classList.add('is-meter-live');
            let smoothedLevel = 0;

            const tick = () => {
                if (state !== 'recording' || !analyserNode || !analyserData) return;
                if (analyserTimeData && typeof analyserNode.getFloatTimeDomainData === 'function') {
                    analyserNode.getFloatTimeDomainData(analyserTimeData);
                    let sq = 0;
                    for (let i = 0; i < analyserTimeData.length; i++) {
                        sq += analyserTimeData[i] * analyserTimeData[i];
                    }
                    const rms = Math.sqrt(sq / Math.max(1, analyserTimeData.length));
                    if (rms > peakRecordedRms) peakRecordedRms = rms;
                    meterSampleCount++;
                }
                analyserNode.getByteFrequencyData(analyserData);
                let sum = 0;
                const bins = Math.min(28, analyserData.length);
                for (let i = 1; i < bins; i++) sum += analyserData[i];
                const avg = bins > 1 ? sum / ((bins - 1) * 255) : 0;
                const rawLvl = avg < 0.035 ? 0 : Math.min(1, avg * 2.65);
                smoothedLevel = smoothedLevel * 0.84 + rawLvl * 0.16;

                const now = performance.now();
                for (let i = 0; i < bars.length; i++) {
                    const phase = 0.9 + 0.12 * Math.sin(now * 0.0042 + i * 1.05);
                    const lvl = smoothedLevel < 0.03 ? 0 : Math.min(1, smoothedLevel * multipliers[i] * phase);
                    bars[i].style.setProperty('--bar-lvl', lvl.toFixed(2));
                }
                meterRafId = requestAnimationFrame(tick);
            };
            meterRafId = requestAnimationFrame(tick);
        } catch (e) {
            // 某些旧内核不支持 AudioContext 时静默退回纯 CSS 动画
        }
    }

    function _stopAudioMeter() {
        if (meterRafId) {
            cancelAnimationFrame(meterRafId);
            meterRafId = 0;
        }
        const hudEl = typeof document !== 'undefined' ? document.getElementById('voice-input-hud') : null;
        if (hudEl) {
            hudEl.classList.remove('is-meter-live');
            hudEl.querySelectorAll('.voice-hud-bar').forEach((bar) => bar.style.setProperty('--bar-lvl', '0'));
        }
        if (audioCtx) {
            try { audioCtx.close(); } catch (e) { }
            audioCtx = null;
        }
        analyserNode = null;
        analyserData = null;
        analyserTimeData = null;
    }

    function _stopMediaStream() {
        if (mediaStream) {
            try {
                mediaStream.getTracks().forEach((track) => {
                    try { track.stop(); } catch (e) { }
                });
            } catch (e) { }
            mediaStream = null;
        }
    }

    function _clearTimers() {
        if (timerIntervalId) {
            clearInterval(timerIntervalId);
            timerIntervalId = 0;
        }
        if (stopGraceTimerId) {
            clearTimeout(stopGraceTimerId);
            stopGraceTimerId = 0;
        }
    }

    function _cleanupResources() {
        _clearTimers();
        _stopAudioMeter();
        if (mediaRecorder) {
            try {
                mediaRecorder.ondataavailable = null;
                mediaRecorder.onstop = null;
                mediaRecorder.onerror = null;
                if (mediaRecorder.state !== 'inactive') {
                    mediaRecorder.stop();
                }
            } catch (e) { }
            mediaRecorder = null;
        }
        if (speechRecognition) {
            try {
                speechRecognition.onresult = null;
                speechRecognition.onerror = null;
                speechRecognition.onend = null;
                speechRecognition.abort();
            } catch (e) { }
            speechRecognition = null;
        }
        if (asrAbortController) {
            try { asrAbortController.abort(); } catch (e) { }
            asrAbortController = null;
        }
        recordedChunks = [];
        speechTranscript = '';
        _stopMediaStream();
        _stopActiveTtsAndSetAudioSession(false);
    }

    function _resetToIdle() {
        const prevButtons = activeSession && Array.isArray(activeSession.buttons) ? activeSession.buttons : [];
        stopping = false;
        _cleanupResources();
        state = 'idle';
        activeSession = null;
        prevButtons.forEach((btn) => _syncButtonUI(btn, 'idle'));
        _updateHudAndButtons();
    }

    function _blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const res = typeof reader.result === 'string' ? reader.result : '';
                const idx = res.indexOf(',');
                resolve(idx >= 0 ? res.slice(idx + 1) : res);
            };
            reader.onerror = () => reject(new Error('读取录音数据失败'));
            reader.readAsDataURL(blob);
        });
    }

    function _mapMicErrorToMessage(err) {
        const name = (err && err.name) ? String(err.name) : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
            return '未获得麦克风权限，请在浏览器或系统设置中允许访问麦克风';
        }
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            return '未检测到可用的麦克风设备';
        }
        if (name === 'NotReadableError' || name === 'TrackStartError') {
            return '麦克风正被其他应用占用，请稍后再试';
        }
        if (name === 'OverconstrainedError') {
            return '当前麦克风配置不受支持，请检查音频设备';
        }
        return '无法开启麦克风，请检查设备权限后重试';
    }

    async function _transcribeBlob(blob, mimeType, session, seq) {
        if (seq !== sessionSeq) return;
        if (!blob || blob.size < 256) {
            _resetToIdle();
            _toast('录音数据为空，请靠近麦克风重试');
            return;
        }

        state = 'transcribing';
        _updateHudAndButtons();

        try {
            let uploadMimeType = mimeType || blob.type || 'audio/webm';
            let audioBase64 = '';
            if (typeof window !== 'undefined' && window.AiLiveAudio && typeof window.AiLiveAudio.convertBlobTo16kWavBase64 === 'function') {
                const wavConverted = await window.AiLiveAudio.convertBlobTo16kWavBase64(blob);
                if (seq !== sessionSeq) return;
                if (wavConverted && wavConverted.base64) {
                    if (typeof wavConverted.peakRms === 'number' && wavConverted.peakRms < 0.004) {
                        _resetToIdle();
                        _toast('未检测到有效人声，请靠近麦克风重试');
                        return;
                    }
                    audioBase64 = wavConverted.base64;
                    uploadMimeType = wavConverted.mimeType || 'audio/wav';
                }
            }
            if (!audioBase64) {
                audioBase64 = await _blobToBase64(blob);
                if (seq !== sessionSeq) return;
            }

            if (typeof window.invokeSupabaseEdgeFunction !== 'function') {
                _resetToIdle();
                _toast('当前环境暂不支持云端语音识别');
                return;
            }

            asrAbortController = new AbortController();
            const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                task: 'asr',
                scene: session.scene || 'chat',
                langHint: session.langHint || 'auto',
                mimeType: uploadMimeType,
                audioBase64
            }, { signal: asrAbortController.signal });

            if (seq !== sessionSeq) return;
            asrAbortController = null;

            const data = (resp && resp.data) || {};
            if (!resp || !resp.ok) {
                const msg = data.message || '语音识别失败，请稍后重试';
                _resetToIdle();
                if (!resp || !resp.aborted) _toast(msg);
                return;
            }

            if (data.status === 'empty_speech' || !String(data.text || '').trim()) {
                _resetToIdle();
                _toast(data.message || '未识别到有效语音，请重试');
                return;
            }

            const finalText = String(data.text).trim();
            const cb = session.onResult;
            _resetToIdle();
            if (typeof cb === 'function') {
                cb(finalText);
            }
        } catch (err) {
            if (seq !== sessionSeq) return;
            const isAbort = err && err.name === 'AbortError';
            _resetToIdle();
            if (!isAbort) {
                console.warn('[VoiceInput] transcribe error:', err);
                _toast('语音识别异常，请检查网络后重试');
            }
        }
    }

    function _startWebSpeechFallback(session, seq) {
        const Ctor = _getWebSpeechCtor();
        if (!Ctor) {
            _resetToIdle();
            _toast('当前浏览器不支持语音输入');
            return;
        }
        try {
            const recog = new Ctor();
            speechRecognition = recog;
            speechTranscript = '';
            recog.lang = session.langHint === 'en' ? 'en-US' : 'zh-CN';
            recog.interimResults = true;
            recog.continuous = session.scene !== 'search';
            recog.maxAlternatives = 1;

            recog.onresult = (event) => {
                if (seq !== sessionSeq) return;
                let text = '';
                for (let i = 0; i < event.results.length; i++) {
                    text += (event.results[i][0] && event.results[i][0].transcript) || '';
                }
                speechTranscript = text.trim();
            };

            recog.onerror = (event) => {
                if (seq !== sessionSeq) return;
                const code = event && event.error;
                _resetToIdle();
                if (code === 'not-allowed' || code === 'service-not-allowed') {
                    _toast('未获得麦克风权限，请在浏览器设置中允许访问');
                } else if (code === 'no-speech') {
                    _toast('未检测到语音，请靠近麦克风重试');
                } else if (code !== 'aborted') {
                    _toast('浏览器语音识别暂不可用，请稍后重试');
                }
            };

            recog.onend = () => {
                if (seq !== sessionSeq) return;
                const text = speechTranscript.trim();
                const cb = session.onResult;
                _resetToIdle();
                if (text && typeof cb === 'function') {
                    cb(text);
                } else if (!text) {
                    _toast('未识别到有效语音，请重试');
                }
            };

            recordStartAt = Date.now();
            state = 'recording';
            _updateHudAndButtons();
            _startDurationTimer(session, seq);
            recog.start();
        } catch (e) {
            _resetToIdle();
            _toast('无法启动语音识别，请稍后再试');
        }
    }

    function _startDurationTimer(session, seq) {
        _clearTimers();
        const maxSec = session.maxSeconds || 45;
        timerIntervalId = setInterval(() => {
            if (seq !== sessionSeq || state !== 'recording') {
                _clearTimers();
                return;
            }
            const elapsedSec = Math.floor((Date.now() - recordStartAt) / 1000);
            const timerEl = document.getElementById('voice-hud-timer');
            if (timerEl) {
                timerEl.textContent = `${_formatSeconds(elapsedSec)} / ${_formatSeconds(maxSec)}`;
            }
            if (elapsedSec >= maxSec) {
                stop();
            }
        }, 250);
    }

    function _bindGlobalListenersOnce() {
        if (keydownBound || typeof window === 'undefined') return;
        keydownBound = true;
        document.addEventListener('keydown', (e) => {
            if (state === 'idle') return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                cancel();
            }
        }, true);
        window.addEventListener('pagehide', () => {
            if (state !== 'idle') cancel();
        });
    }

    function start(options = {}) {
        if (_isToyEnv()) {
            _toast('B 站 Toy 端暂不支持语音输入');
            return false;
        }
        if (typeof window !== 'undefined' && typeof window.isAiFeatureEnabled === 'function' && !window.isAiFeatureEnabled()) {
            _toast('AI 功能已关闭');
            return false;
        }
        if (_isOffline()) {
            _toast('当前处于离线模式，暂不支持语音输入');
            return false;
        }
        if (typeof window !== 'undefined' && window.isSecureContext === false && !_isElectron()) {
            _toast('语音输入需要在 HTTPS 安全环境下使用');
            return false;
        }
        if (!isSupported()) {
            _toast('当前浏览器暂不支持语音输入');
            return false;
        }

        _bindGlobalListenersOnce();

        // 若正在进行其他会话，先清理
        if (state !== 'idle') {
            cancel();
        }

        const seq = ++sessionSeq;
        const scene = options.scene || 'chat';
        const buttons = [];
        if (options.button) buttons.push(options.button);
        if (Array.isArray(options.buttons)) {
            options.buttons.forEach((b) => { if (b && !buttons.includes(b)) buttons.push(b); });
        }

        const session = {
            id: options.id || scene,
            scene,
            langHint: options.langHint || 'auto',
            maxSeconds: options.maxSeconds || MAX_DURATION_BY_SCENE[scene] || 45,
            buttons,
            onResult: typeof options.onResult === 'function' ? options.onResult : null
        };
        activeSession = session;
        state = 'requesting';
        _stopActiveTtsAndSetAudioSession(true);
        _updateHudAndButtons();

        // 优先使用 MediaRecorder + 云端 ASR（跨 Web / Electron / Android 一致可用）
        if (_hasMediaRecorderSupport() && typeof window.invokeSupabaseEdgeFunction === 'function') {
            const audioConstraints = {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                channelCount: 1,
                sampleRate: { ideal: 16000 }
            };
            navigator.mediaDevices.getUserMedia({ audio: audioConstraints })
                .then((stream) => {
                    if (seq !== sessionSeq) {
                        stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { } });
                        return;
                    }
                    mediaStream = stream;
                    recordedChunks = [];
                    const preferredMime = _pickRecorderMimeType();
                    const recorderOpts = {};
                    if (preferredMime) recorderOpts.mimeType = preferredMime;
                    recorderOpts.audioBitsPerSecond = 64000;

                    try {
                        mediaRecorder = new window.MediaRecorder(stream, recorderOpts);
                    } catch (e) {
                        mediaRecorder = new window.MediaRecorder(stream);
                    }
                    recordedMimeType = mediaRecorder.mimeType || preferredMime || 'audio/webm';

                    mediaRecorder.ondataavailable = (ev) => {
                        if (ev && ev.data && ev.data.size > 0) {
                            recordedChunks.push(ev.data);
                        }
                    };
                    mediaRecorder.onerror = (ev) => {
                        if (seq !== sessionSeq) return;
                        console.warn('[VoiceInput] MediaRecorder error:', ev && ev.error);
                        _resetToIdle();
                        _toast('录音异常中断，请重试');
                    };
                    mediaRecorder.onstop = () => {
                        if (seq !== sessionSeq) return;
                        stopping = false;
                        const durationMs = Date.now() - recordStartAt;
                        const chunks = recordedChunks.slice();
                        const mime = recordedMimeType;
                        const recPeakRms = peakRecordedRms;
                        const recMeterCount = meterSampleCount;
                        _clearTimers();
                        _stopAudioMeter();
                        _stopMediaStream();
                        _stopActiveTtsAndSetAudioSession(false);
                        mediaRecorder = null;
                        recordedChunks = [];

                        if (durationMs < MIN_RECORD_MS) {
                            _resetToIdle();
                            _toast('说话时间太短，请重试');
                            return;
                        }
                        if (recMeterCount > 0 && recPeakRms < 0.006) {
                            _resetToIdle();
                            _toast('未检测到有效人声，请靠近麦克风重试');
                            return;
                        }
                        const blob = new Blob(chunks, { type: mime || 'audio/webm' });
                        _transcribeBlob(blob, mime, session, seq);
                    };

                    recordStartAt = Date.now();
                    state = 'recording';
                    _updateHudAndButtons();
                    _startAudioMeter(stream);
                    _startDurationTimer(session, seq);
                    mediaRecorder.start(250);
                })
                .catch((err) => {
                    if (seq !== sessionSeq) return;
                    console.warn('[VoiceInput] getUserMedia error:', err);
                    _resetToIdle();
                    _toast(_mapMicErrorToMessage(err));
                });
            return true;
        }

        // 极端降级：纯浏览器 Web Speech API
        _startWebSpeechFallback(session, seq);
        return true;
    }

    function stop() {
        if (state === 'recording') {
            if (stopping) return true;
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                stopping = true;
                const stopSeq = sessionSeq;
                if (stopGraceTimerId) {
                    clearTimeout(stopGraceTimerId);
                    stopGraceTimerId = 0;
                }
                stopGraceTimerId = setTimeout(() => {
                    stopGraceTimerId = 0;
                    if (stopSeq !== sessionSeq || !mediaRecorder || mediaRecorder.state === 'inactive') {
                        stopping = false;
                        return;
                    }
                    try {
                        if (typeof mediaRecorder.requestData === 'function') {
                            try { mediaRecorder.requestData(); } catch (e) { }
                        }
                        mediaRecorder.stop();
                    } catch (e) {
                        _resetToIdle();
                    }
                }, 180);
                return true;
            }
            if (speechRecognition) {
                try {
                    stopping = true;
                    speechRecognition.stop();
                    return true;
                } catch (e) {
                    _resetToIdle();
                    return false;
                }
            }
        } else if (state === 'requesting' || state === 'transcribing') {
            cancel();
        }
        return false;
    }

    function cancel() {
        if (state === 'idle') return;
        sessionSeq++;
        _resetToIdle();
    }

    function toggle(options = {}) {
        const targetId = options.id || options.scene || 'chat';
        if (activeSession && activeSession.id === targetId) {
            if (state === 'recording') {
                stop();
            } else {
                cancel();
            }
            return;
        }
        start(options);
    }

    function getState() {
        return {
            state,
            activeId: activeSession ? activeSession.id : null,
            scene: activeSession ? activeSession.scene : null
        };
    }

    // ----------------------------------------------------------------------
    // 三大入口绑定（首页搜索框 / 搜索页、翻译页输入框、AI 模式输入框）
    // ----------------------------------------------------------------------
    function _applySearchVoiceResult(text) {
        const clean = String(text || '').trim();
        if (!clean) return;
        const inp = document.getElementById('search-page-input');
        const clearBtn = document.getElementById('search-page-clear-btn');
        if (inp) {
            inp.value = clean;
            if (clearBtn) clearBtn.style.display = 'flex';
        }
        if (typeof window.executeHubSearch === 'function') {
            window.executeHubSearch(clean, true, true);
        } else if (typeof window.handleSearchPageInput === 'function') {
            window.handleSearchPageInput(clean);
        }
    }

    function startHubSearchVoiceInput(event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (_isToyEnv()) return;
        // 必须在点击手势同步栈内启动 getUserMedia，同时跳转到独立搜索页
        const searchBtn = document.getElementById('search-page-voice-btn');
        const hubBtn = document.getElementById('hub-search-voice-btn');
        if (typeof window.openSearchPageFromHub === 'function') {
            window.openSearchPageFromHub(false, { skipFocus: true });
        }
        toggle({
            id: 'search',
            scene: 'search',
            langHint: 'auto',
            buttons: [searchBtn, hubBtn].filter(Boolean),
            onResult: _applySearchVoiceResult
        });
    }

    function toggleSearchPageVoiceInput(event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const searchBtn = document.getElementById('search-page-voice-btn');
        const hubBtn = document.getElementById('hub-search-voice-btn');
        toggle({
            id: 'search',
            scene: 'search',
            langHint: 'auto',
            buttons: [searchBtn, hubBtn].filter(Boolean),
            onResult: _applySearchVoiceResult
        });
    }

    function toggleSmartTranslatorVoiceInput(event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const btn = document.getElementById('btn-smart-tr-voice');
        let langHint = 'auto';
        try {
            const activeTab = document.querySelector('#translator-mode-tabs .settings-cat-tab.active');
            const mode = activeTab ? activeTab.getAttribute('data-mode') : 'auto';
            if (mode === 'zh2en') langHint = 'zh';
            else if (mode === 'en2zh') langHint = 'en';
        } catch (e) { }

        toggle({
            id: 'translate',
            scene: 'translate',
            langHint,
            button: btn,
            onResult: (text) => {
                const ta = document.getElementById('smart-tr-input');
                if (!ta) return;
                const clean = String(text || '').trim();
                if (!clean) return;
                const val = ta.value || '';
                const startPos = typeof ta.selectionStart === 'number' ? ta.selectionStart : val.length;
                const endPos = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : val.length;
                const before = val.slice(0, startPos);
                const after = val.slice(endPos);
                const needNewline = before.length > 0 && !before.endsWith('\n') && startPos === val.length;
                const insertStr = (needNewline ? '\n' : '') + clean;
                ta.value = before + insertStr + after;
                const caret = before.length + insertStr.length;
                try {
                    ta.focus();
                    ta.setSelectionRange(caret, caret);
                } catch (e) { }
                ta.dispatchEvent(new Event('input', { bubbles: true }));
                if (typeof window.updateSmartTranslatorLineCounter === 'function') {
                    window.updateSmartTranslatorLineCounter();
                }
            }
        });
    }

    function toggleHubAiVoiceInput(event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const btn = document.getElementById('btn-hub-ai-voice');
        toggle({
            id: 'chat',
            scene: 'chat',
            langHint: 'auto',
            button: btn,
            onResult: (text) => {
                const clean = String(text || '').trim();
                if (!clean) return;
                if (typeof window.insertHubAiVoiceText === 'function') {
                    window.insertHubAiVoiceText(clean);
                    return;
                }
                const el = document.getElementById('hub-ai-input');
                if (!el) return;
                if (el.tagName === 'TEXTAREA') {
                    el.value = (el.value ? `${el.value} ` : '') + clean;
                } else {
                    el.appendChild(document.createTextNode(clean));
                    el.classList.remove('is-empty');
                }
                el.dispatchEvent(new Event('input', { bubbles: true }));
                try { el.focus(); } catch (e) { }
            }
        });
    }

    function initVoiceInputButtons() {
        const supported = isSupported();
        document.querySelectorAll('.voice-trigger-btn').forEach((btn) => {
            if (!supported) {
                btn.style.display = 'none';
                return;
            }
            const iconSlot = btn.querySelector('.voice-btn-icon');
            if (iconSlot && !iconSlot.innerHTML.trim()) {
                iconSlot.innerHTML = MIC_SVG;
            }
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initVoiceInputButtons);
        } else {
            initVoiceInputButtons();
        }
    }

    const VoiceInput = {
        isSupported,
        start,
        stop,
        cancel,
        toggle,
        getState,
        initButtons: initVoiceInputButtons,
        MIC_SVG
    };

    if (typeof window !== 'undefined') {
        window.VoiceInput = VoiceInput;
        window.startHubSearchVoiceInput = startHubSearchVoiceInput;
        window.toggleSearchPageVoiceInput = toggleSearchPageVoiceInput;
        window.toggleSmartTranslatorVoiceInput = toggleSmartTranslatorVoiceInput;
        window.toggleHubAiVoiceInput = toggleHubAiVoiceInput;
    }
})();
