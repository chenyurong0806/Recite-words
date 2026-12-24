/**
 * 统一语音朗读与发音引擎 (差异化优化：英语单词 / 英语词组 / 中文)
 * Module: assets/js/core/audio.js
 */

// ==========================================================================
// 1. 内存音频缓存池与发音上下文管理 (移动端兼容复用播放引擎)
// ==========================================================================
const AudioCache = new Map(); // 桌面端缓存最近 60 个 HTMLAudio 实例，实现 0 延迟二次秒播
const MAX_CACHE_SIZE = 60;
const SILENT_WAV_DATA_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
let currentActiveAudio = null;
let sharedMobileAudio = null;
let isMobileAudioUnlocked = false;
let isMobileAudioPlayingWord = false;
let mobileSpeechFallbackTimer = null;

function isMobileAudioDevice() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return true;
    if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
    return false;
}

// 手机端使用 playback 音频会话：确保 iPhone 静音拨片开启时依然能正常发出单词发音
function ensureMobilePlaybackAudioSession() {
    if (!isMobileAudioDevice()) return;
    if (typeof window !== 'undefined' && window.__isVoiceInputRecording) return;
    try {
        if (typeof navigator !== 'undefined' && navigator.audioSession) {
            if (navigator.audioSession.type !== 'playback') {
                navigator.audioSession.type = 'playback';
            }
        }
    } catch (e) { }
}

function getSharedMobileAudio() {
    if (typeof Audio === 'undefined') return null;
    if (!sharedMobileAudio) {
        const audio = new Audio();
        audio.playsInline = true;
        audio.preload = 'auto';
        try {
            audio.setAttribute('playsinline', '');
            audio.setAttribute('webkit-playsinline', '');
            audio.setAttribute('x-webkit-airplay', 'deny');
            if ('disableRemotePlayback' in audio) {
                audio.disableRemotePlayback = true;
            }
        } catch (e) { }
        sharedMobileAudio = audio;
    }
    return sharedMobileAudio;
}

function cleanupMobileAudioUnlockListeners() {
    if (typeof document === 'undefined') return;
    document.removeEventListener('pointerdown', unlockMobileAudioOnGesture);
    document.removeEventListener('touchstart', unlockMobileAudioOnGesture);
    document.removeEventListener('click', unlockMobileAudioOnGesture);
}

// 在首次用户手势时解锁共享的移动端 HTMLAudioElement，确保后续点击及切题自动发音均可通过 iOS/Android 播放策略校验
function unlockMobileAudioOnGesture() {
    if (!isMobileAudioDevice()) {
        cleanupMobileAudioUnlockListeners();
        return;
    }
    ensureMobilePlaybackAudioSession();
    if (isMobileAudioUnlocked) {
        cleanupMobileAudioUnlockListeners();
        return;
    }
    if (isMobileAudioPlayingWord) return;
    try {
        const audio = getSharedMobileAudio();
        if (!audio) return;
        const prevMuted = audio.muted;
        audio.muted = true;
        audio.src = SILENT_WAV_DATA_URI;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
            p.then(() => {
                if (!isMobileAudioPlayingWord) {
                    try { audio.pause(); } catch (e) { }
                    audio.muted = prevMuted;
                } else {
                    audio.muted = false;
                }
                isMobileAudioUnlocked = true;
                cleanupMobileAudioUnlockListeners();
            }).catch(() => {
                audio.muted = false;
            });
        } else {
            audio.muted = false;
            isMobileAudioUnlocked = true;
            cleanupMobileAudioUnlockListeners();
        }
    } catch (e) { }
}

function stopCurrentWordPlayback() {
    if (mobileSpeechFallbackTimer) {
        clearTimeout(mobileSpeechFallbackTimer);
        mobileSpeechFallbackTimer = null;
    }
    isMobileAudioPlayingWord = false;
    if (currentActiveAudio) {
        try {
            currentActiveAudio.onended = null;
            currentActiveAudio.onerror = null;
            if (!currentActiveAudio.paused && !currentActiveAudio.ended) {
                currentActiveAudio.pause();
            }
            if (currentActiveAudio !== sharedMobileAudio) {
                currentActiveAudio.currentTime = 0;
            }
        } catch (e) { }
        currentActiveAudio = null;
    }
}

function releaseAudioElement(audioEl) {
    if (!audioEl || typeof HTMLAudioElement === 'undefined' || !(audioEl instanceof HTMLAudioElement)) return;
    if (audioEl === currentActiveAudio || audioEl === sharedMobileAudio) return;
    try {
        audioEl.oncanplaythrough = null;
        audioEl.onended = null;
        audioEl.onerror = null;
        if (!audioEl.paused && !audioEl.ended) {
            audioEl.pause();
        }
        audioEl.removeAttribute('src');
        audioEl.load();
    } catch (e) { }
}

function setLruCache(map, key, value) {
    if (map.has(key)) {
        const prev = map.get(key);
        map.delete(key);
        if (prev !== value) releaseAudioElement(prev);
    } else if (map.size >= MAX_CACHE_SIZE) {
        const oldestKey = map.keys().next().value;
        const oldestVal = map.get(oldestKey);
        map.delete(oldestKey);
        releaseAudioElement(oldestVal);
    }
    map.set(key, value);
}

function createWordAudioElement(url) {
    const audio = new Audio();
    audio.playsInline = true;
    try {
        audio.setAttribute('playsinline', '');
        audio.setAttribute('webkit-playsinline', '');
        audio.setAttribute('x-webkit-airplay', 'deny');
        if ('disableRemotePlayback' in audio) {
            audio.disableRemotePlayback = true;
        }
    } catch (e) { }
    audio.preload = 'auto';
    audio.src = url;
    return audio;
}

ensureMobilePlaybackAudioSession();
if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            ensureMobilePlaybackAudioSession();
        }
    });
    document.addEventListener('pointerdown', unlockMobileAudioOnGesture, { passive: true });
    document.addEventListener('touchstart', unlockMobileAudioOnGesture, { passive: true });
    document.addEventListener('click', unlockMobileAudioOnGesture, { passive: true });
}
if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', ensureMobilePlaybackAudioSession, { passive: true });
}

// ==========================================================================
// 2. 文本清洗与发音类型分类器
// ==========================================================================
function cleanAudioText(text) {
    if (!text || typeof text !== 'string') return '';
    return text
        .replace(/\[.*?\]/g, '')
        .replace(/【.*?】/g, '')
        .replace(/\(.*?\)/g, '')
        .replace(/（.*?）/g, '')
        // 清洗词性前缀（如 n. / vt. / adj. / adv. / vi. 等），防止朗读系统生硬拼读缩写
        .replace(/^(?:adj|adv|prep|conj|pron|interj|abbr|art|num|aux|vi|vt|modal|n|v)\.\s*/i, '')
        .replace(/[=,，~…\.\/\\#@%&*+|<>"'^]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * 词组口语化清洗（将 sb. 转换为 somebody，sth. 转换为 something，one's 转换为 your）
 */
function normalizePhraseForSpeech(phrase) {
    return phrase
        .replace(/\bsb\b|\bsb\./gi, 'somebody')
        .replace(/\bsth\b|\bsth\./gi, 'something')
        .replace(/\bone's\b|\bone’s\b/gi, 'your')
        .replace(/\betc\b|\betc\./gi, 'etcetera')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * 判定发音场景类型：'chinese' | 'english_phrase' | 'english_word'
 */
function detectAudioCategory(text) {
    if (/[\u4e00-\u9fa5]/.test(text)) {
        return 'chinese';
    }
    const clean = text.replace(/[^a-zA-Z\s]/g, '').trim();
    if (clean.includes(' ') || clean.includes('-')) {
        return 'english_phrase';
    }
    return 'english_word';
}

// ==========================================================================
// 3. 原生本地离线语音合成引擎 (0 毫秒延迟，免网络请求)
// ==========================================================================
function speakNative(text, lang = 'en-US', rate = 0.95) {
    if (typeof window === 'undefined' || !window.speechSynthesis) return false;
    try {
        ensureMobilePlaybackAudioSession();
        if (mobileSpeechFallbackTimer) {
            clearTimeout(mobileSpeechFallbackTimer);
            mobileSpeechFallbackTimer = null;
        }
        if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
        }
        const needCancel = Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
        if (needCancel) {
            window.speechSynthesis.cancel();
        }

        const doSpeak = () => {
            try {
                const u = new SpeechSynthesisUtterance(text);
                u.lang = lang;
                u.rate = rate;
                u.pitch = 1.0;

                const voices = window.speechSynthesis.getVoices();
                if (voices && voices.length > 0) {
                    const matched = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.toLowerCase().slice(0, 2)));
                    if (matched) u.voice = matched;
                }

                window.speechSynthesis.speak(u);
            } catch (e2) {
                console.warn('[Audio] speakNative inner error:', e2);
            }
        };

        // iOS Safari 在 cancel() 后立即 speak() 会吞掉新语音，延迟 60ms 规避该 WebKit 缺陷
        if (needCancel && isMobileAudioDevice()) {
            mobileSpeechFallbackTimer = setTimeout(() => {
                mobileSpeechFallbackTimer = null;
                doSpeak();
            }, 60);
        } else {
            doSpeak();
        }
        return true;
    } catch (e) {
        console.warn('[Audio] speakNative error:', e);
        return false;
    }
}

// ==========================================================================
// 4. 发音口音偏好设置 (搜索页面以外的发音按钮默认英音 1，可在设置中调整为美音 2)
// ==========================================================================
function getDefaultPronunciationAccent() {
    try {
        const val = localStorage.getItem('vocab_default_pronunciation');
        if (val === '2') return 2; // 美音
        return 1; // 默认英音 (1)
    } catch (e) {
        return 1;
    }
}

function setDefaultPronunciationAccent(accent) {
    const val = Number(accent) === 2 ? 2 : 1;
    try {
        localStorage.setItem('vocab_default_pronunciation', String(val));
    } catch (e) { }
    updatePronunciationSettingsChips();
    if (typeof showToast === 'function') {
        showToast(val === 1 ? '已设为默认播放英音' : '已设为默认播放美音');
    }
}

function updatePronunciationSettingsChips() {
    const accent = getDefaultPronunciationAccent();
    document.querySelectorAll('#chips-default-pronunciation .md3-chip').forEach(c => {
        const chipVal = Number(c.getAttribute('data-accent'));
        c.classList.toggle('selected', chipVal === accent);
    });
}

// ==========================================================================
// 5. 差异化播放总路由：支持英语单词、英语词组、中文
// ==========================================================================
let audioPlayRequestSeq = 0;

function playMobileSharedAudioChain(urls, fallbackText, fallbackLang, fallbackRate, reqSeq) {
    if (!Array.isArray(urls) || urls.length === 0) {
        if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
        return;
    }
    const audio = getSharedMobileAudio();
    if (!audio) {
        if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
        return;
    }

    const playAtIndex = (idx) => {
        if (reqSeq !== audioPlayRequestSeq) return;
        if (idx >= urls.length) {
            isMobileAudioPlayingWord = false;
            if (currentActiveAudio === audio) currentActiveAudio = null;
            if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
            return;
        }

        const url = urls[idx];
        let hasAdvanced = false;
        const advance = () => {
            if (hasAdvanced || reqSeq !== audioPlayRequestSeq) return;
            hasAdvanced = true;
            playAtIndex(idx + 1);
        };

        ensureMobilePlaybackAudioSession();
        isMobileAudioPlayingWord = true;
        currentActiveAudio = audio;
        audio.muted = false;
        audio.volume = 1;
        audio.onended = () => {
            if (reqSeq === audioPlayRequestSeq) {
                isMobileAudioPlayingWord = false;
                if (currentActiveAudio === audio) currentActiveAudio = null;
            }
        };
        audio.onerror = advance;

        try {
            if (audio.src !== url) {
                audio.src = url;
                audio.load();
            } else {
                try { audio.currentTime = 0; } catch (e) { }
            }
            const playPromise = audio.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise.then(() => {
                    isMobileAudioUnlocked = true;
                    if (reqSeq !== audioPlayRequestSeq) {
                        try { audio.pause(); } catch (e) { }
                    }
                }).catch(advance);
            } else {
                isMobileAudioUnlocked = true;
            }
        } catch (e) {
            advance();
        }
    };

    // 在用户手势同步调用栈内立刻触发 play()，绝不先 await 异步网络探测导致手势失效
    playAtIndex(0);
}

function playHtmlAudioChain(urls, cacheKey, fallbackText, fallbackLang, fallbackRate, reqSeq) {
    if (!Array.isArray(urls) || urls.length === 0) {
        if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
        return;
    }

    const playAtIndex = (idx) => {
        if (reqSeq !== audioPlayRequestSeq) return;
        if (idx >= urls.length) {
            if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
            return;
        }
        const url = urls[idx];
        const audio = createWordAudioElement(url);
        currentActiveAudio = audio;
        let hasAdvanced = false;

        const advance = () => {
            if (hasAdvanced) return;
            hasAdvanced = true;
            if (currentActiveAudio === audio) currentActiveAudio = null;
            playAtIndex(idx + 1);
        };

        audio.onended = () => {
            if (currentActiveAudio === audio) currentActiveAudio = null;
        };
        audio.onerror = advance;

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(() => {
                if (reqSeq !== audioPlayRequestSeq) {
                    try { audio.pause(); } catch (e) { }
                    return;
                }
                if (cacheKey) setLruCache(AudioCache, cacheKey, audio);
            }).catch(advance);
        } else if (cacheKey) {
            setLruCache(AudioCache, cacheKey, audio);
        }
    };

    playAtIndex(0);
}

function playAudioUrlsWithDegradation({ urls, cacheKey, fallbackText = null, fallbackLang = 'en-US', fallbackRate = 0.95 }) {
    const reqSeq = ++audioPlayRequestSeq;
    const isMobile = isMobileAudioDevice();

    // 1. 手机端直接使用复用且已解锁的共享 HTMLAudioElement 同步触发播放，彻底解决异步 fetch 破坏用户手势与 iOS 静音无声问题
    if (isMobile) {
        playMobileSharedAudioChain(urls, fallbackText, fallbackLang, fallbackRate, reqSeq);
        return;
    }

    // 2. 桌面端命中 HTMLAudio 缓存，0ms 秒播
    if (cacheKey && AudioCache.has(cacheKey)) {
        const cachedAudio = AudioCache.get(cacheKey);
        try {
            cachedAudio.currentTime = 0;
            currentActiveAudio = cachedAudio;
            cachedAudio.onended = () => {
                if (currentActiveAudio === cachedAudio) currentActiveAudio = null;
            };
            const p = cachedAudio.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => {
                    if (currentActiveAudio === cachedAudio) currentActiveAudio = null;
                    if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
                });
            }
            return;
        } catch (e) {
            AudioCache.delete(cacheKey);
        }
    }

    // 3. 桌面端标准网络播放 + 本地语音兜底
    playHtmlAudioChain(urls, cacheKey, fallbackText, fallbackLang, fallbackRate, reqSeq);
}

function playWordAudio(rawText, type = null) {
    if (type !== 1 && type !== 2 && type !== '1' && type !== '2') {
        type = getDefaultPronunciationAccent();
    } else {
        type = Number(type);
    }
    if (!rawText) return;
    ensureMobilePlaybackAudioSession();

    // 停止正在播放的单词发音实例
    stopCurrentWordPlayback();

    const cleanText = cleanAudioText(rawText);
    if (!cleanText) return;

    const category = detectAudioCategory(cleanText);
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode()) || (typeof navigator !== 'undefined' && !navigator.onLine) || window._isDeviceOfflineForce;

    // ----------------------------------------------------------------------
    // 场景 1：中文发音（文言实词、词条释义、例句）
    // 策略：使用高质量线上音频源 (百度TTS / 有道词典接口)，配合内存缓存池与手机端混音降级
    // ----------------------------------------------------------------------
    if (category === 'chinese') {
        if (isOffline) {
            speakNative(cleanText, 'zh-CN', 0.95);
            return;
        }
        const cacheKey = `zh_${cleanText}`;
        const baiduUrl = `https://fanyi.baidu.com/gettts?lan=zh&text=${encodeURIComponent(cleanText)}&spd=5&source=web`;
        const youdaoUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanText)}&le=zh`;
        playAudioUrlsWithDegradation({
            urls: [baiduUrl, youdaoUrl],
            cacheKey,
            fallbackText: cleanText,
            fallbackLang: 'zh-CN',
            fallbackRate: 0.95
        });
        return;
    }

    // ----------------------------------------------------------------------
    // 场景 2：英语词组 (English Phrases)
    // 策略：仅在无网环境下播放系统自带语音，有网环境下播放有道语音
    // ----------------------------------------------------------------------
    if (category === 'english_phrase') {
        const spokenPhrase = normalizePhraseForSpeech(cleanText);
        const lang = type === 1 ? 'en-GB' : 'en-US';
        if (isOffline) {
            speakNative(spokenPhrase, lang, 0.92);
            return;
        }
        const phraseKey = `phrase_${spokenPhrase.toLowerCase()}_type${type}`;
        const url = `https://dict.youdao.com/dictvoice?type=${type}&audio=${encodeURIComponent(spokenPhrase)}`;
        playAudioUrlsWithDegradation({
            urls: [url],
            cacheKey: phraseKey,
            fallbackText: spokenPhrase,
            fallbackLang: lang,
            fallbackRate: 0.92
        });
        return;
    }

    // ----------------------------------------------------------------------
    // 场景 3：英语单词 (English Single Words)
    // 策略：优先有道在线高保真人声（手机端优先混音不打断后台音频），出错或无网络时无缝回退到本地语音
    // ----------------------------------------------------------------------
    const lang = type === 1 ? 'en-GB' : 'en-US';
    if (isOffline) {
        speakNative(cleanText, lang, 0.95);
        return;
    }

    const wordKey = `${cleanText.toLowerCase()}_type${type}`;
    const netUrl = `https://dict.youdao.com/dictvoice?type=${type}&audio=${encodeURIComponent(cleanText)}`;
    playAudioUrlsWithDegradation({
        urls: [netUrl],
        cacheKey: wordKey,
        fallbackText: cleanText,
        fallbackLang: lang,
        fallbackRate: 0.95
    });
}

function playNetworkAudioFallback(url, fallbackText = null, lang = 'en-US') {
    try {
        ensureMobilePlaybackAudioSession();
        playAudioUrlsWithDegradation({
            urls: [url],
            cacheKey: null,
            fallbackText,
            fallbackLang: lang,
            fallbackRate: 0.95
        });
    } catch (e) {
        if (fallbackText) speakNative(fallbackText, lang, 0.95);
    }
}

// ==========================================================================
// 6. 静默后台预加载当前题目发音 (用于学习/默写/对决切题时预热)
// ==========================================================================
function preloadWordAudio(rawText, type = null) {
    if (type === null || type === undefined) {
        type = getDefaultPronunciationAccent();
    }
    if (!rawText || !navigator.onLine) return;
    // 手机端跳过后台主动 preload=auto，避免提前抢占系统媒体会话打断后台音频
    if (isMobileAudioDevice()) return;
    const cleanText = cleanAudioText(rawText);
    if (!cleanText || detectAudioCategory(cleanText) !== 'english_word') return;

    const wordKey = `${cleanText.toLowerCase()}_type${type}`;
    if (AudioCache.has(wordKey)) return;

    const audio = createWordAudioElement(`https://dict.youdao.com/dictvoice?type=${type}&audio=${encodeURIComponent(cleanText)}`);
    setLruCache(AudioCache, wordKey, audio);
}

// 兼容别名导出
function playWordVoice(word, type = null) {
    if (type === null || type === undefined) {
        type = getDefaultPronunciationAccent();
    }
    playWordAudio(word, type);
}

function playCurrentSingleWordAudio() {
    if (singleState && singleState.pool && singleState.pool[singleState.currentIdx]) {
        playWordAudio(singleState.pool[singleState.currentIdx].word);
    }
}

function playDictationAudio() {
    if (dictationState && dictationState.currentQ) {
        const q = dictationState.currentQ;
        const isListenMode = (typeof dictationConfig !== 'undefined' && dictationConfig.type === 'listen') && !q.isPhrase;
        if (!dictationState.answered && !isListenMode) {
            if (typeof showToast === 'function') showToast('答题后方可发音');
            return;
        }
        playWordAudio(dictationState.currentQ.word);
    }
}

// 统一导出到全局 window，确保内联 onclick 与动态模板无缝调用
if (typeof window !== 'undefined') {
    window.playWordAudio = playWordAudio;
    window.playAudio = playWordAudio;
    window.playWordVoice = playWordVoice;
    window.preloadWordAudio = preloadWordAudio;
    window.playCurrentSingleWordAudio = playCurrentSingleWordAudio;
    window.playDictationAudio = playDictationAudio;
    window.stopCurrentWordPlayback = stopCurrentWordPlayback;
    window.ensureMobilePlaybackAudioSession = ensureMobilePlaybackAudioSession;
    if (typeof speakNative === 'function') window.speakNative = speakNative;
}
