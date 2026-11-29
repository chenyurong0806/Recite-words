/**
 * 统一语音朗读与发音引擎 (差异化优化：英语单词 / 英语词组 / 中文)
 * Module: assets/js/core/audio.js
 */

// ==========================================================================
// 1. 内存音频缓存池与发音上下文管理 (手机端防打断后台音频混音引擎)
// ==========================================================================
const AudioCache = new Map(); // 缓存最近 60 个 HTMLAudio 实例，实现 0 延迟二次秒播
const WebAudioBufferCache = new Map(); // 缓存解码后的 Web Audio AudioBuffer，供手机端无打断混音秒播
const OriginCorsSupportMap = new Map(); // 记录各音频源是否支持 CORS fetch，避免重复探测拖慢播放
const MAX_CACHE_SIZE = 60;
let currentActiveAudio = null;
let currentActiveBufferSource = null;
let sharedAudioContext = null;
let isMobileAudioSessionPrimed = false;

function isMobileAudioDevice() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return true;
    if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
    return false;
}

function getSharedAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioContext) {
        try {
            sharedAudioContext = new AudioCtx({ latencyHint: 'interactive' });
        } catch (e) {
            try {
                sharedAudioContext = new AudioCtx();
            } catch (e2) {
                return null;
            }
        }
    }
    return sharedAudioContext;
}

// 手机端配置环境混音音频会话（ambient），尽量避免播放单词发音时打断后台音乐/播客等音频内容
function ensureMobileAmbientAudioSession() {
    if (!isMobileAudioDevice()) return false;
    let ambientApplied = false;
    try {
        if (typeof navigator !== 'undefined' && navigator.audioSession) {
            if (navigator.audioSession.type !== 'ambient') {
                navigator.audioSession.type = 'ambient';
            }
            ambientApplied = (navigator.audioSession.type === 'ambient');
        }
    } catch (e) { }
    return ambientApplied;
}

// 在首次用户手势时以 ambient 模式预热 Web Audio 上下文，帮助 iOS/WebKit 锁定混音会话
function primeMobileAmbientAudioOnGesture() {
    if (!isMobileAudioDevice()) return;
    ensureMobileAmbientAudioSession();
    if (isMobileAudioSessionPrimed) return;
    try {
        const ctx = getSharedAudioContext();
        if (ctx) {
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => { });
            }
            // 播放 1 帧静音采样以在当前手势内激活 ambient 音频会话，避免后续播放抢占后台音乐焦点
            const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
            const src = ctx.createBufferSource();
            src.buffer = silentBuf;
            src.connect(ctx.destination);
            src.start(0);
            isMobileAudioSessionPrimed = true;
        }
    } catch (e) { }
}

function releaseMobileMediaSessionState() {
    if (!isMobileAudioDevice()) return;
    try {
        if (typeof navigator !== 'undefined' && navigator.mediaSession && 'playbackState' in navigator.mediaSession) {
            navigator.mediaSession.playbackState = 'none';
        }
    } catch (e) { }
}

function stopCurrentWordPlayback() {
    if (currentActiveBufferSource) {
        try {
            currentActiveBufferSource.onended = null;
            currentActiveBufferSource.stop(0);
            currentActiveBufferSource.disconnect();
        } catch (e) { }
        currentActiveBufferSource = null;
    }
    if (currentActiveAudio) {
        try {
            if (!currentActiveAudio.paused && !currentActiveAudio.ended) {
                currentActiveAudio.pause();
            }
            currentActiveAudio.currentTime = 0;
        } catch (e) { }
        currentActiveAudio = null;
    }
}

function setLruCache(map, key, value) {
    if (map.size >= MAX_CACHE_SIZE && !map.has(key)) {
        const oldestKey = map.keys().next().value;
        map.delete(oldestKey);
    }
    map.set(key, value);
}

function getUrlOriginSafe(url) {
    try {
        return new URL(url, typeof window !== 'undefined' ? window.location.href : 'https://localhost').origin;
    } catch (e) {
        return '';
    }
}

function playDecodedAudioBuffer(audioBuffer) {
    const ctx = getSharedAudioContext();
    if (!ctx || !audioBuffer) return false;
    try {
        ensureMobileAmbientAudioSession();
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => { });
        }
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        currentActiveBufferSource = source;
        source.onended = () => {
            if (currentActiveBufferSource === source) {
                currentActiveBufferSource = null;
            }
            try { source.disconnect(); } catch (e) { }
        };
        source.start(0);
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * 手机端优先尝试 Web Audio API (AudioBufferSourceNode) 混音播放：
 * 若目标音频源支持 CORS 或当前 WebView 允许跨域拉取，可实现 iOS/Android 双端完全不打断后台音频；
 * 若环境或音频源不支持 CORS，立即记录并无缝降级至 ambient HTMLAudio / 原生语音。
 */
async function tryPlayMobileWebAudioMixing(url, cacheKey) {
    if (!isMobileAudioDevice()) return false;
    const ctx = getSharedAudioContext();
    if (!ctx || typeof fetch !== 'function') return false;

    if (cacheKey && WebAudioBufferCache.has(cacheKey)) {
        return playDecodedAudioBuffer(WebAudioBufferCache.get(cacheKey));
    }

    const origin = getUrlOriginSafe(url);
    if (origin && OriginCorsSupportMap.get(origin) === false) {
        return false;
    }

    let timeoutId = null;
    try {
        const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        if (controller) {
            timeoutId = setTimeout(() => controller.abort(), 2200);
        }
        const res = await fetch(url, {
            mode: 'cors',
            credentials: 'omit',
            signal: controller ? controller.signal : undefined
        });
        if (timeoutId) clearTimeout(timeoutId);
        if (!res || !res.ok || res.type === 'opaque') {
            if (origin) OriginCorsSupportMap.set(origin, false);
            return false;
        }
        const arrayBuf = await res.arrayBuffer();
        if (!arrayBuf || arrayBuf.byteLength === 0) return false;
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (!decoded) return false;
        if (origin) OriginCorsSupportMap.set(origin, true);
        if (cacheKey) setLruCache(WebAudioBufferCache, cacheKey, decoded);
        return playDecodedAudioBuffer(decoded);
    } catch (e) {
        if (timeoutId) clearTimeout(timeoutId);
        // CORS 拦截在浏览器中表现为 TypeError，记录该源后后续发音零延迟直接走降级通道
        if (origin && e && e.name !== 'AbortError') {
            OriginCorsSupportMap.set(origin, false);
        }
        return false;
    }
}

function createWordAudioElement(url) {
    ensureMobileAmbientAudioSession();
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
    audio.preload = isMobileAudioDevice() ? 'none' : 'auto';
    audio.src = url;
    return audio;
}

ensureMobileAmbientAudioSession();
if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            ensureMobileAmbientAudioSession();
        }
    });
    document.addEventListener('pointerdown', primeMobileAmbientAudioOnGesture, { passive: true });
    document.addEventListener('touchstart', primeMobileAmbientAudioOnGesture, { passive: true });
}
if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', ensureMobileAmbientAudioSession, { passive: true });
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
        ensureMobileAmbientAudioSession();
        if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
        }
        window.speechSynthesis.cancel(); // 停止当前正在播放的声音，防止重叠
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        u.rate = rate;
        u.pitch = 1.0;

        // 尝试选取更优质的自然人声
        const voices = window.speechSynthesis.getVoices();
        if (voices && voices.length > 0) {
            const matched = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.toLowerCase().slice(0, 2)));
            if (matched) u.voice = matched;
        }

        window.speechSynthesis.speak(u);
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
            releaseMobileMediaSessionState();
            playAtIndex(idx + 1);
        };

        audio.onended = () => {
            if (currentActiveAudio === audio) currentActiveAudio = null;
            releaseMobileMediaSessionState();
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

    // 1. 手机端优先命中 Web Audio Buffer 缓存，0ms 延迟且完全不打断后台音乐
    if (isMobile && cacheKey && WebAudioBufferCache.has(cacheKey)) {
        if (playDecodedAudioBuffer(WebAudioBufferCache.get(cacheKey))) {
            return;
        }
    }

    // 2. 命中 HTMLAudio 缓存（手机端会在播放前重新断言 ambient 混音会话）
    if (cacheKey && AudioCache.has(cacheKey)) {
        const cachedAudio = AudioCache.get(cacheKey);
        try {
            ensureMobileAmbientAudioSession();
            cachedAudio.currentTime = 0;
            currentActiveAudio = cachedAudio;
            cachedAudio.onended = () => {
                if (currentActiveAudio === cachedAudio) currentActiveAudio = null;
                releaseMobileMediaSessionState();
            };
            const p = cachedAudio.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => {
                    if (currentActiveAudio === cachedAudio) currentActiveAudio = null;
                    releaseMobileMediaSessionState();
                    if (fallbackText) speakNative(fallbackText, fallbackLang, fallbackRate);
                });
            }
            return;
        } catch (e) {
            AudioCache.delete(cacheKey);
        }
    }

    // 3. 手机端优先尝试 Web Audio API 混音通道（若支持 CORS/WebView 跨域则彻底不打断后台音频）
    if (isMobile && Array.isArray(urls) && urls.length > 0) {
        const firstOrigin = getUrlOriginSafe(urls[0]);
        const corsBlocked = firstOrigin && OriginCorsSupportMap.get(firstOrigin) === false;
        if (!corsBlocked && getSharedAudioContext() && typeof fetch === 'function') {
            (async () => {
                for (let i = 0; i < urls.length; i++) {
                    if (reqSeq !== audioPlayRequestSeq) return;
                    const played = await tryPlayMobileWebAudioMixing(urls[i], cacheKey);
                    if (played) return;
                }
                if (reqSeq !== audioPlayRequestSeq) return;
                // 环境/音频源不支持 Web Audio 混音时，平滑降级至 ambient HTMLAudio / 本地语音
                playHtmlAudioChain(urls, cacheKey, fallbackText, fallbackLang, fallbackRate, reqSeq);
            })();
            return;
        }
    }

    // 4. 标准播放 / 降级通道（iOS 17+ 仍受 ambient audioSession 保护，不打断后台音乐）
    playHtmlAudioChain(urls, cacheKey, fallbackText, fallbackLang, fallbackRate, reqSeq);
}

function playWordAudio(rawText, type = null) {
    if (type !== 1 && type !== 2 && type !== '1' && type !== '2') {
        type = getDefaultPronunciationAccent();
    } else {
        type = Number(type);
    }
    if (!rawText) return;
    ensureMobileAmbientAudioSession();
    primeMobileAmbientAudioOnGesture();

    // 停止正在播放的单词发音实例（不影响后台其他应用音频）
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
        ensureMobileAmbientAudioSession();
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
    AudioCache.set(wordKey, audio);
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
    if (typeof speakNative === 'function') window.speakNative = speakNative;
}
