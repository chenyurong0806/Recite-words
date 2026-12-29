/**
 * 首页 AI 对话 / 词迹知识库 / AI 生图独立模块（Toy 打包自动剔除）
 * Module: assets/js/views/hub-ai.js
 */

/* ==========================================================================
   首页「经典 / AI模式」切换与 AI 对话工作区控制器
   ========================================================================== */
(function () {
    const HUB_AI_COINS_PER_USD = 5000; // 1 词币 = $0.0002 USD

    const HUB_AI_MODELS = [
        {
            value: 'gemma-4-26b-a4b-it',
            label: 'Gemma 4 26B',
            badgeLabel: 'Gemma 4 26B',
            accessTier: 'user',
            free: false,
            freeTierOnly: true,
            isGoogleFreeFirst: true,
            tokensPerCoin: 0,
            minCoins: 0,
            supportsThinking: true,
            thinkingEfforts: ['minimal', 'high'],
            defaultThinkingEffort: 'high',
            supportsSearch: false,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: false,
            supportsPdf: false
        },
        {
            value: 'gemma-4-31b-it',
            label: 'Gemma 4 31B',
            badgeLabel: 'Gemma 4 31B',
            accessTier: 'user',
            free: false,
            freeTierOnly: true,
            isGoogleFreeFirst: true,
            tokensPerCoin: 0,
            minCoins: 0,
            supportsThinking: true,
            thinkingEfforts: ['minimal', 'high'],
            defaultThinkingEffort: 'high',
            supportsSearch: false,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: false,
            supportsPdf: false
        },
        {
            value: 'gemini-3.1-flash-lite',
            label: 'Gemini 3.1 Flash-Lite',
            badgeLabel: 'Gemini 3.1 Flash-Lite',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: true,
            tokensPerCoin: 230,
            minCoins: 2,
            pricing: { inputUsdPerM: 0.40, cachedInputUsdPerM: 0.04, outputUsdPerM: 2.40, offPeakMultiplier: 0.9 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'gemini-3.5-flash-lite',
            label: 'Gemini 3.5 Flash-Lite',
            badgeLabel: 'Gemini 3.5 Flash-Lite',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: true,
            tokensPerCoin: 140,
            minCoins: 2,
            pricing: { inputUsdPerM: 0.50, cachedInputUsdPerM: 0.05, outputUsdPerM: 4.00, offPeakMultiplier: 0.9 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'gemini-3-flash',
            label: 'Gemini 3 Flash',
            badgeLabel: 'Gemini 3 Flash',
            accessTier: 'user',
            free: false,
            freeTierOnly: true,
            isGoogleFreeFirst: true,
            tokensPerCoin: 115,
            minCoins: 1,
            pricing: { inputUsdPerM: 0.50, cachedInputUsdPerM: 0.05, outputUsdPerM: 3.00, offPeakMultiplier: 1 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'gemini-3.6-flash',
            label: 'Gemini 3.6 Flash',
            badgeLabel: 'Gemini 3.6 Flash',
            accessTier: 'user',
            free: false,
            freeTierOnly: true,
            isGoogleFreeFirst: true,
            tokensPerCoin: 90,
            minCoins: 2,
            pricing: { inputUsdPerM: 0.75, cachedInputUsdPerM: 0.075, outputUsdPerM: 3.75, offPeakMultiplier: 1 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'gemini-3.8-flash',
            label: 'Gemini 3.8 Flash',
            badgeLabel: 'Gemini 3.8 Flash',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: true,
            tokensPerCoin: 90,
            minCoins: 3,
            pricing: { inputUsdPerM: 1.20, cachedInputUsdPerM: 0.12, outputUsdPerM: 6.00, offPeakMultiplier: 0.9 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'gemini-helium',
            label: 'Gemini 4 Helium',
            badgeLabel: 'Gemini 4 Helium',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: true,
            tokensPerCoin: 45,
            minCoins: 5,
            pricing: { inputUsdPerM: 2.50, cachedInputUsdPerM: 0.15, outputUsdPerM: 12.50, offPeakMultiplier: 0.9 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'gemini-4-hydrogen',
            label: 'Gemini 4 Hydrogen',
            badgeLabel: 'Gemini 4 Hydrogen',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: true,
            tokensPerCoin: 45,
            minCoins: 5,
            pricing: { inputUsdPerM: 2.50, cachedInputUsdPerM: 0.15, outputUsdPerM: 12.50, offPeakMultiplier: 0.9 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true,
            supportsAttachments: true,
            supportsImage: true,
            supportsAudio: true,
            supportsPdf: true
        },
        {
            value: 'deepseek-flash',
            label: 'DeepSeek-V4.1-Flash',
            badgeLabel: 'DeepSeek-V4.1-Flash',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: false,
            hasPeakPricing: true,
            tokensPerCoin: 260,
            minCoins: 1,
            pricing: { inputUsdPerM: 0.30, cachedInputUsdPerM: 0.006, outputUsdPerM: 1.20, offPeakMultiplier: 0.5 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'high'],
            defaultThinkingEffort: 'high',
            supportsSearch: true
        },
        {
            value: 'qwen3.8-flash',
            label: 'Qwen3.8-Flash',
            badgeLabel: 'Qwen3.8-Flash',
            accessTier: 'pro',
            free: false,
            freeTierOnly: false,
            isGoogleFreeFirst: false,
            hasPeakPricing: true,
            tokensPerCoin: 500,
            minCoins: 1,
            pricing: { inputUsdPerM: 0.15, cachedInputUsdPerM: 0.016, outputUsdPerM: 0.47, offPeakMultiplier: 0.75 },
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'glm-4.7-flash',
            label: 'GLM-4.7-Flash',
            badgeLabel: 'GLM-4.7-Flash',
            accessTier: 'guest',
            free: true,
            freeTierOnly: false,
            isGoogleFreeFirst: false,
            tokensPerCoin: 0,
            minCoins: 0,
            supportsThinking: true,
            thinkingEfforts: [],
            defaultThinkingEffort: '',
            supportsSearch: false
        }
    ];

    const HUB_AI_TRANSLATE_MODELS = [
        {
            value: 'glm-4.7-flash',
            label: 'GLM-4.7-Flash',
            badgeLabel: 'GLM-4.7-Flash',
            accessTier: 'guest',
            free: true,
            isGoogleFreeFirst: false,
            trKind: 'text',
            desc: '免费文本翻译'
        },
        {
            value: 'gemini-3.1-flash-lite',
            label: 'Gemini 3.1 Flash-Lite',
            badgeLabel: 'Gemini 3.1 Flash-Lite',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            trKind: 'text',
            desc: '文本翻译'
        },
        {
            value: 'gemini-3.5-flash-lite',
            label: 'Gemini 3.5 Flash-Lite',
            badgeLabel: 'Gemini 3.5 Flash-Lite',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            trKind: 'batch',
            coinsPerTier: 3,
            desc: '批量翻译'
        },
        {
            value: 'gemini-4-live-translate',
            label: 'Gemini 4 Live Translate',
            badgeLabel: 'Gemini 4 Live Translate',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            trKind: 'live_s2s',
            desc: '实时语音译语音'
        },
        {
            value: 'gemini-3.5-live-translate-preview',
            label: 'Gemini 3.5 Live Translate',
            badgeLabel: 'Gemini 3.5 Live Translate',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            trKind: 'live_s2s',
            coins: 5,
            desc: '实时语音译语音'
        }
    ];

    const HUB_AI_DICTATE_MODELS = [
        {
            value: 'gemini-transcribe-1',
            label: 'Gemini Transcribe 1',
            badgeLabel: 'Gemini Transcribe 1',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            desc: '语音转写'
        },
        {
            value: 'gemini-3.5-transcribe',
            label: 'Gemini 3.5 Transcribe',
            badgeLabel: 'Gemini 3.5 Transcribe',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            coins: 3,
            desc: '智能润色 · 语音编辑'
        },
        {
            value: 'gemini-transcribe-live-1',
            label: 'Gemini Transcribe Live 1',
            badgeLabel: 'Gemini Transcribe Live 1',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            desc: '边说边出稿'
        }
    ];

    const HUB_AI_LIVE_MODELS = [
        {
            value: 'gemini-4-live',
            label: 'Gemini 4 Live',
            badgeLabel: 'Gemini 4 Live',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            desc: '可调思考档'
        },
        {
            value: 'gemini-3.8-live-extended-thinking',
            label: 'Gemini 3.8 Live Extended Thinking',
            badgeLabel: 'Gemini 3.8 Live Extended Thinking',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            desc: '复杂推理'
        },
        {
            value: 'gemini-2.5-flash-native-audio-preview-12-2025',
            label: 'Gemini 2.5 Flash Native Audio Dialog',
            badgeLabel: 'Gemini 2.5 Flash Native Audio Dialog',
            accessTier: 'pro',
            free: false,
            isGoogleFreeFirst: true,
            coins: 8,
            desc: '原生音频对话'
        }
    ];

    const HUB_AI_SHORT_TTS_MODEL_LABEL = 'Gemini 3.8 Flash-Lite TTS';
    const HUB_AI_TTS_DEFAULT_SETTINGS = {
        thinkingLevel: 'minimal', // 'minimal' | 'low' | 'medium' | 'high'
        voiceName: 'Kore',
        speed: 'normal',          // 'slow' | 'normal' | 'fast'
        pitch: 'normal',          // 'low' | 'normal' | 'high'
        tone: 'natural'           // 'natural' | 'warm' | 'cheerful' | 'calm'
    };
    const HUB_AI_TTS_THINKING_LEVELS = [
        { value: 'minimal', label: '极速' },
        { value: 'low', label: '较快' },
        { value: 'medium', label: '均衡' },
        { value: 'high', label: '精细' }
    ];
    const HUB_AI_TTS_VOICES = [
        { value: 'Kore', label: '知性女声' },
        { value: 'Puck', label: '活力男声' },
        { value: 'Aoede', label: '柔和女声' },
        { value: 'Charon', label: '低沉男声' },
        { value: 'Fenrir', label: '浑厚男声' },
        { value: 'Zephyr', label: '明快女声' }
    ];
    const HUB_AI_TTS_SPEEDS = [
        { value: 'slow', label: '偏慢' },
        { value: 'normal', label: '正常' },
        { value: 'fast', label: '稍快' }
    ];
    const HUB_AI_TTS_PITCHES = [
        { value: 'low', label: '低沉' },
        { value: 'normal', label: '标准' },
        { value: 'high', label: '清亮' }
    ];
    const HUB_AI_TTS_TONES = [
        { value: 'natural', label: '自然' },
        { value: 'warm', label: '温和' },
        { value: 'cheerful', label: '轻快' },
        { value: 'calm', label: '沉稳' }
    ];

    const HUB_AI_IMAGE_MODEL_ID = 'gemini-nano-banana-3';
    const HUB_AI_IMAGE_MODEL_LABEL = 'Nano Banana 3';
    const HUB_AI_IMAGE_CACHE_NAME = 'wordtrace-ai-images-v1';
    const HUB_AI_IMAGE_DB_NAME = 'WordTraceAiImagesDB';
    const HUB_AI_IMAGE_STORE_NAME = 'images';
    const HUB_AI_IMAGE_MAX_STORED = 80;
    const HUB_AI_IMAGE_LS_PREFIX = 'vocab_hub_ai_img_';
    const HUB_AI_IMG_PLACEHOLDER_SRC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    let hubAiImageDbPromise = null;
    let hubAiStoragePersistAsked = false;
    const HUB_AI_IMAGE_RATIOS = [
        { value: 'auto', label: '自动', desc: '模型自选' },
        { value: '1:1', label: '1:1', desc: '方图' },
        { value: '16:9', label: '16:9', desc: '横屏' },
        { value: '9:16', label: '9:16', desc: '竖屏' },
        { value: '4:3', label: '4:3', desc: '横版' },
        { value: '3:4', label: '3:4', desc: '竖版' }
    ];
    const HUB_AI_IMAGE_SIZES = [
        { value: '1K', label: '1K 标准', short: '1K', coins: 160 },
        { value: '2K', label: '2K 高清', short: '2K', coins: 260 }
    ];
    const HUB_AI_IMAGE_BACKGROUNDS = [
        { value: 'auto', label: '自动' },
        { value: 'opaque', label: '不透明' },
        { value: 'transparent', label: '透明' }
    ];
    const HUB_AI_IMAGE_THINKING_SPEC = {
        supportsThinking: true,
        thinkingEfforts: ['low', 'medium', 'high'],
        defaultThinkingEffort: 'medium'
    };

    const HUB_AI_TRANSLATE_LANGS = [
        { value: 'auto', label: '自动', desc: '智能判断', short: '自动', isZhEn: true },
        { value: 'en', label: '英文', short: '英文', isZhEn: true },
        { value: 'zh', label: '中文', short: '中文', isZhEn: true },
        { value: 'ja', label: '日语', short: '日语', isZhEn: false },
        { value: 'ko', label: '韩语', short: '韩语', isZhEn: false },
        { value: 'fr', label: '法语', short: '法语', isZhEn: false },
        { value: 'de', label: '德语', short: '德语', isZhEn: false },
        { value: 'es', label: '西班牙语', short: '西语', isZhEn: false },
        { value: 'ru', label: '俄语', short: '俄语', isZhEn: false }
    ];

    const HUB_AI_TRANSLATE_FORMATS = [
        { value: 'only', label: '仅译文'},
        { value: 'bilingual', label: '双语对照'},
        { value: 'table', label: '表格'}
    ];

    const HUB_AI_EFFORT_META = {
        minimal: { short: '极速', label: '极速', desc: '关闭深度思考，最快响应' },
        low: { short: '低', label: '低', desc: '轻量推理，响应更快' },
        medium: { short: '中', label: '中', desc: '均衡深度与速度' },
        high: { short: '高', label: '高', desc: '深度推理，适合难题' }
    };

    const HUB_AI_MAX_SYSTEM_PROMPT_CHARS = 100;

    const HUB_AI_GREETINGS = [
        '今天想聊点什么？',
        '有什么想法或问题？',
        '需要我帮什么忙？',
        '今天想学点什么？',
        '随时告诉我你想了解的内容'
    ];

    const HUB_AI_COIN_SVG = '<svg class="coin-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.75 15.1v.9a.75.75 0 0 1-1.5 0v-.92c-1.15-.16-2.06-.78-2.42-1.7a.75.75 0 1 1 1.4-.53c.24.64.89.95 1.82.95 1.07 0 1.65-.45 1.65-1.1 0-.62-.42-.97-1.7-1.26l-.52-.12c-1.58-.36-2.46-1.08-2.46-2.4 0-1.23.85-2.16 2.23-2.43V7.5a.75.75 0 0 1 1.5 0v.9c.96.17 1.72.7 2.08 1.46a.75.75 0 1 1-1.36.64c-.25-.53-.75-.8-1.47-.8-.92 0-1.5.42-1.5 1.03 0 .58.42.9 1.66 1.18l.53.12c1.73.39 2.51 1.15 2.51 2.48 0 1.32-.93 2.3-2.45 2.59Z"/></svg>';

    let hubDisplayMode = 'classic'; // 'classic' | 'ai'
    let hubAiSelectedModel = 'glm-4.7-flash';
    let hubAiThinkingEnabled = false;
    let hubAiThinkingEffort = 'medium'; // 'low' | 'medium' | 'high'
    let hubAiSearchEnabled = false;
    let hubAiTranslateEnabled = false;
    let hubAiTranslateLang = 'auto';
    let hubAiTranslateFormat = 'bilingual'; // 'only' | 'bilingual' | 'table'
    let hubAiTranslateModel = 'glm-4.7-flash';
    let hubAiDictateEnabled = false;
    let hubAiDictateModel = 'gemini-transcribe-1';
    let hubAiLiveEnabled = false;
    let hubAiLiveModel = 'gemini-4-live';
    let hubAiImageModeEnabled = false;
    let hubAiTtsPlayingKey = '';
    let hubAiTtsLoadingKey = '';
    let hubAiTtsAbortController = null;
    let hubAiTtsSeq = 0;
    let hubAiTtsSettings = { ...HUB_AI_TTS_DEFAULT_SETTINGS };
    const hubAiTtsAudioCache = new Map();
    let hubAiImageRatio = 'auto';
    let hubAiImageSize = '1K';
    let hubAiImageBackground = 'auto';
    let hubAiImageWebSearch = true;
    let hubAiImageImgSearch = true;
    const hubAiImageDataUrlMap = new Map();
    const HUB_AI_IMAGE_MAX_EDIT_ROUNDS = 3;
    const HUB_AI_ATTACH_MAX_COUNT = 3;
    const HUB_AI_ATTACH_MAX_PDF_COUNT = 1;
    const HUB_AI_ATTACH_MAX_AUDIO_COUNT = 1;
    const HUB_AI_ATTACH_IMG_MAX_RAW_BYTES = 5 * 1024 * 1024;
    const HUB_AI_ATTACH_IMG_MAX_COMP_BYTES = 350 * 1024;
    const HUB_AI_ATTACH_AUDIO_MAX_RAW_BYTES = 3 * 1024 * 1024;
    const HUB_AI_ATTACH_PDF_MAX_RAW_BYTES = 3 * 1024 * 1024;
    const HUB_AI_ATTACH_TEXT_MAX_RAW_BYTES = 250 * 1024;
    const HUB_AI_ATTACH_TEXT_MAX_CHARS = 5000;
    const HUB_AI_ATTACH_TEXT_TOTAL_MAX_CHARS = 10000;
    const HUB_AI_ATTACH_COINS = { imagePerMb: 1, audio: 4, textPer1k: 1, pdfPerMb: 2 };
    const HUB_AI_ATTACH_TEXT_EXT_RE = /\.(txt|md|json|csv|js|ts|py|html|css|xml|yaml|yml|sql|log)$/i;
    const HUB_AI_ATTACH_AUDIO_EXT_RE = /\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i;
    const HUB_AI_ATTACH_AUDIO_MIME_MAP = {
        mp3: 'audio/mpeg',
        wav: 'audio/wav',
        m4a: 'audio/mp4',
        ogg: 'audio/ogg',
        aac: 'audio/aac',
        flac: 'audio/flac',
        webm: 'audio/webm'
    };
    const HUB_AI_ATT_ICON_SVGS = {
        image: '<svg class="hub-ai-att-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/></svg>',
        audio: '<svg class="hub-ai-att-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
        pdf: '<svg class="hub-ai-att-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 15h8"/><path d="M8 18h5"/></svg>',
        text: '<svg class="hub-ai-att-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>'
    };
    const HUB_AI_ATTACH_MENU_ITEMS = [
        {
            kind: 'image',
            title: '上传图片',
            sub: '≤ 5MB \u00A0 1词币/MB',
            accept: 'image/jpeg,image/png,image/webp',
            multiple: true,
            icon: '<svg class="hub-ai-attach-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/></svg>'
        },
        {
            kind: 'audio',
            title: '上传音频',
            sub: '≤ 3MB \u00A0 4词币/份',
            accept: 'audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac,.webm',
            multiple: false,
            icon: '<svg class="hub-ai-attach-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'
        },
        {
            kind: 'pdf',
            title: '上传 PDF',
            sub: '≤ 3MB \u00A0 2词币/MB',
            accept: 'application/pdf,.pdf',
            multiple: false,
            icon: '<svg class="hub-ai-attach-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 15h8"/><path d="M8 18h5"/></svg>'
        },
        {
            kind: 'text',
            title: '上传文本',
            sub: '限5000字 \u00A0 1词币/千字',
            accept: '.txt,.md,.json,.csv,.js,.ts,.py,.html,.css,.xml,.yaml,.yml,.sql,.log,text/*',
            multiple: true,
            icon: '<svg class="hub-ai-attach-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>'
        }
    ];
    const HUB_AI_QUOTE_SVG = '<svg class="hub-ai-quote-btn-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.17 17c.51 0 .98-.29 1.2-.74l1.42-2.84c.14-.28.21-.58.21-.89V8c0-.55-.45-1-1-1H5c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h2l-1.03 2.06c-.45.89.2 1.94 1.2 1.94zm10 0c.51 0 .98-.29 1.2-.74l1.42-2.84c.14-.28.21-.58.21-.89V8c0-.55-.45-1-1-1h-4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h2l-1.03 2.06c-.45.89.2 1.94 1.2 1.94z"/></svg>';

    let hubAiActiveQuote = null; // { text, role, msgIdx }
    let hubAiEditingImageTarget = null; // { imageId, dataUrl, mimeType, editRound, aspectRatio, imageSize }
    let hubAiPendingAttachments = []; // [{ id, kind, name, mimeType, dataBase64?, textContent?, previewUrl?, coinCost }]
    let hubAiSelQuoteBtn = null;
    let hubAiSelQuotePending = null;
    let hubAiSelQuoteTimer = 0;
    let hubAiLightboxState = null;
    let hubAiLightboxBound = false;
    let hubAiMentionOpen = false;
    let hubAiMentionQuery = '';
    let hubAiMentionNode = null;
    let hubAiMentionStart = -1;
    let hubAiMentionEnd = -1;
    let hubAiMentionItems = [];
    let hubAiMentionActiveIdx = 0;
    let hubAiMentionDebounceTimer = null;
    let hubAiEditingLinkToken = null;
    let hubAiEditingLinkReadonly = false;
    let hubAiEditingLinkWord = '';
    let hubAiEditingLinkOpenedAt = 0;
    let hubAiEditingLinkScrollTop = 0;
    let hubAiBackspaceSelectedToken = null;
    let hubAiSystemPrompt = '';
    let hubAiTempMode = false;
    let hubAiTempSession = null;
    let hubAiOpenMenu = null; // null | 'thinking' | 'model' | 'img-more' | 'tr-lang'
    let hubAiThinkingSubmenuOpen = false;
    let hubAiDrawerHideTimer = null;
    let hubAiMobileKbOpen = false;
    let hubAiLastVvH = 0;
    let hubAiLastVvT = 0;
    let hubAiBaseInnerH = 0;
    let hubAiVpRaf = 0;
    let hubAiSidebarCollapsed = false;
    let hubAiCurrentGreeting = HUB_AI_GREETINGS[Math.floor(Math.random() * HUB_AI_GREETINGS.length)];
    let hubAiWelcomeSeq = 1;
    let hubAiWelcomeRenderedSeq = 0;
    let hubAiWelcomeTimer = null;
    let hubAiRenamingSessionId = null;
    let hubAiEditingMsgIdx = -1;
    let hubAiEditingMsgDraft = '';
    let hubAiEditingIsImageTurn = false;
    let hubAiEditingModel = '';
    let hubAiCachedQuota = null;
    let hubAiUsageStats = null;
    let hubAiUsageRange = 'day';
    let hubAiUsageLoading = false;
    let hubAiUsagePageOpen = false;
    let hubAiAutoFollowBottom = true;
    let hubAiThinkingAutoFollow = true;
    let hubAiProgrammaticThinkingToggle = false;
    let hubAiUserTouchingScroll = false;
    let hubAiProgrammaticScrollTop = -1;
    let hubAiComposerCollapsed = false;
    let hubAiLastScrollTop = 0;
    let hubAiScrollUpAccum = 0;
    let hubAiComposerFocusExpandUntil = 0;
    let hubAiComposerExpandAnimTimer = null;
    let hubAiToolbarResizeObserver = null;
    let hubAiLastWideFooterNeeded = 0;
    let hubAiLoadedUserKey = '';
    let hubAiSessions = [];
    let hubAiActiveSessionId = null;
    const hubAiActiveTasks = new Map(); // sessionId -> { sessionId, sessionRef, isTemp, kind, msgIdx, pendingMsg, controller, revealer, cancelled }
    const hubAiTitleGeneratingIds = new Set();
    let hubAiDoneToastTarget = null; // { sessionId, isTemp }
    let hubAiDoneToastTimer = null;
    let hubAiDoneToastPriorFocus = null;
    let hubAiInitialized = false;
    let hubAiWasViewportActive = false;
    let hubAiRulesDialogBound = false;
    let hubAiSysPromptDialogBound = false;

    const HUB_AI_MIN_COINS = 5;
    const HUB_AI_TOKENS_PER_COIN = 100;
    const HUB_AI_CONCURRENCY_MAX_RETRIES = 3;
    const HUB_AI_MAX_HISTORY_MESSAGES = 8;
    const HUB_AI_HISTORY_ASSISTANT_CAP = 600;
    const HUB_AI_MAX_CONTEXT_CHARS = 2800;

    function _prefersReducedMotion() {
        return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function _stopWelcomeTypewriter() {
        if (hubAiWelcomeTimer) {
            clearTimeout(hubAiWelcomeTimer);
            hubAiWelcomeTimer = null;
        }
    }

    function _pickNextGreeting() {
        const pool = HUB_AI_GREETINGS.filter(g => g !== hubAiCurrentGreeting);
        hubAiCurrentGreeting = pool.length > 0
            ? pool[Math.floor(Math.random() * pool.length)]
            : HUB_AI_GREETINGS[0];
        hubAiWelcomeSeq++;
    }

    function _startWelcomeTypewriter(text) {
        _stopWelcomeTypewriter();
        const textEl = document.getElementById('hub-ai-welcome-text');
        if (!textEl) return;
        const full = String(text || '');
        if (_prefersReducedMotion() || !full) {
            textEl.textContent = full;
            return;
        }
        const chars = Array.from(full);
        let pos = 0;
        textEl.textContent = '';

        const tick = () => {
            const liveEl = document.getElementById('hub-ai-welcome-text');
            if (!liveEl) {
                hubAiWelcomeTimer = null;
                return;
            }
            pos++;
            liveEl.textContent = chars.slice(0, pos).join('');
            if (pos >= chars.length) {
                hubAiWelcomeTimer = null;
                return;
            }
            const ch = chars[pos - 1];
            const pause = /[，。？！、,.?!]/.test(ch) ? 130 : 48;
            hubAiWelcomeTimer = setTimeout(tick, pause);
        };
        hubAiWelcomeTimer = setTimeout(tick, 60);
    }

    function _getSessionTask(sessionId) {
        return sessionId ? (hubAiActiveTasks.get(sessionId) || null) : null;
    }

    function _getActiveSessionTask() {
        const s = _getActiveSession();
        return s ? _getSessionTask(s.id) : null;
    }

    function _isSessionGenerating(sessionId) {
        return Boolean(_getSessionTask(sessionId));
    }

    function _isActiveSessionGenerating() {
        return Boolean(_getActiveSessionTask());
    }

    function _isSessionCurrentlyVisible(sessionId) {
        if (!sessionId) return false;
        const viewHub = document.getElementById('view-hub');
        if (!viewHub || !viewHub.classList.contains('active') || !viewHub.classList.contains('is-hub-ai-mode')) {
            return false;
        }
        if (hubDisplayMode !== 'ai') return false;
        const active = _getActiveSession();
        return Boolean(active && active.id === sessionId);
    }

    function _isSessionStillAlive(session) {
        if (!session) return false;
        if (session.isTemp) return hubAiTempMode && hubAiTempSession === session;
        return hubAiSessions.some(s => s.id === session.id);
    }

    function _clearHubAiDoneToastTimer() {
        if (hubAiDoneToastTimer) {
            clearTimeout(hubAiDoneToastTimer);
            hubAiDoneToastTimer = null;
        }
    }

    function _isHubAiDoneToastOpen(el) {
        if (!el) return false;
        try {
            if (el.matches(':popover-open')) return true;
        } catch (e) { }
        return el.classList.contains(':popover-open');
    }

    function _scheduleHubAiDoneToastAutoHide(toastEl, delayMs = 7000) {
        _clearHubAiDoneToastTimer();
        hubAiDoneToastTimer = setTimeout(() => {
            if (toastEl && document.activeElement && toastEl.contains(document.activeElement)) {
                return;
            }
            closeHubAiDoneToast();
        }, delayMs);
    }

    function _showHubAiDoneToast({ sessionId, isTemp = false, title = '新对话', kind = 'chat', isError = false } = {}) {
        const toastEl = document.getElementById('hub-ai-done-toast');
        if (!toastEl || !sessionId) return;
        const titleEl = document.getElementById('hub-ai-done-toast-title');
        const descEl = document.getElementById('hub-ai-done-toast-desc');
        const iconWrap = document.getElementById('hub-ai-done-toast-icon');

        const titleText = isError
            ? (kind === 'image' ? 'AI 生图未完成' : 'AI 生成未完成')
            : (kind === 'image' ? 'AI 生图已完成' : 'AI 回复已完成');
        const cleanSessionTitle = String(title || '新对话').trim();
        const shortTitle = cleanSessionTitle.length > 18 ? `${cleanSessionTitle.slice(0, 18)}…` : cleanSessionTitle;
        const descText = `「${shortTitle}」· 点击查看`;

        if (titleEl) titleEl.textContent = titleText;
        if (descEl) descEl.textContent = descText;
        if (iconWrap) {
            iconWrap.classList.toggle('is-error', Boolean(isError));
            const iconName = isError ? 'error_outline' : (kind === 'image' ? 'palette' : 'auto_awesome');
            iconWrap.innerHTML = `<span class="material-symbols-rounded" style="font-size:20px;">${iconName}</span>`;
        }

        hubAiDoneToastTarget = { sessionId, isTemp: Boolean(isTemp) };
        hubAiDoneToastPriorFocus = document.activeElement || null;

        if (!toastEl.dataset.listenersBound) {
            toastEl.dataset.listenersBound = '1';
            toastEl.addEventListener('pointerenter', (e) => {
                if (e && e.pointerType && e.pointerType !== 'mouse') return;
                _clearHubAiDoneToastTimer();
            });
            toastEl.addEventListener('pointerleave', (e) => {
                if (e && e.pointerType && e.pointerType !== 'mouse') return;
                if (_isHubAiDoneToastOpen(toastEl) && !(document.activeElement && toastEl.contains(document.activeElement))) {
                    _scheduleHubAiDoneToastAutoHide(toastEl, 5000);
                }
            });
            toastEl.addEventListener('focusin', () => _clearHubAiDoneToastTimer());
            toastEl.addEventListener('focusout', () => {
                setTimeout(() => {
                    if (_isHubAiDoneToastOpen(toastEl) && !(document.activeElement && toastEl.contains(document.activeElement))) {
                        _scheduleHubAiDoneToastAutoHide(toastEl, 5000);
                    }
                }, 0);
            });
        }

        if (typeof window._attachMobileSwipeUpDismiss === 'function') {
            window._attachMobileSwipeUpDismiss(toastEl, {
                onDragStart: () => _clearHubAiDoneToastTimer(),
                onDragEnd: () => {
                    if (_isHubAiDoneToastOpen(toastEl) && !(document.activeElement && toastEl.contains(document.activeElement))) {
                        _scheduleHubAiDoneToastAutoHide(toastEl, 5000);
                    }
                },
                onDismiss: () => closeHubAiDoneToast()
            });
        }

        toastEl.classList.remove('is-swiping', 'is-swipe-dismissing');
        toastEl.style.transform = '';
        toastEl.style.opacity = '';

        try {
            if (typeof toastEl.showPopover === 'function') {
                if (!toastEl.matches(':popover-open')) {
                    toastEl.showPopover();
                }
            } else {
                toastEl.classList.add(':popover-open');
            }
        } catch (e) {
            toastEl.classList.add(':popover-open');
        }

        if (typeof window._syncSystemToastsStacking === 'function') {
            window._syncSystemToastsStacking();
        }

        const announcement = `${titleText}，${descText}。Actions available`;
        try {
            if (typeof document.ariaNotify === 'function') {
                document.ariaNotify(announcement, { priority: 'normal' });
            } else {
                const liveEl = document.getElementById('update-toast-live-region');
                if (liveEl) {
                    liveEl.textContent = '';
                    setTimeout(() => { liveEl.textContent = announcement; }, 30);
                }
            }
        } catch (e) { }

        _scheduleHubAiDoneToastAutoHide(toastEl, 7000);
    }

    function closeHubAiDoneToast(event) {
        if (event) event.stopPropagation();
        _clearHubAiDoneToastTimer();
        const toastEl = document.getElementById('hub-ai-done-toast');
        const hadFocus = Boolean(toastEl && document.activeElement && toastEl.contains(document.activeElement));
        if (toastEl) {
            toastEl.classList.remove('is-swiping', 'is-swipe-dismissing');
            toastEl.style.transform = '';
            toastEl.style.opacity = '';
            try {
                if (typeof toastEl.hidePopover === 'function' && toastEl.matches(':popover-open')) {
                    toastEl.hidePopover();
                }
            } catch (e) { }
            toastEl.classList.remove(':popover-open');
        }
        if (hadFocus && hubAiDoneToastPriorFocus && typeof hubAiDoneToastPriorFocus.focus === 'function' && document.contains(hubAiDoneToastPriorFocus)) {
            try { hubAiDoneToastPriorFocus.focus(); } catch (e) { }
        }
        hubAiDoneToastPriorFocus = null;
        if (typeof window._syncSystemToastsStacking === 'function') {
            window._syncSystemToastsStacking();
        }
    }
    window.closeHubAiDoneToast = closeHubAiDoneToast;

    function openHubAiSessionFromToast() {
        const toastEl = document.getElementById('hub-ai-done-toast');
        if (toastEl && toastEl.dataset.justSwiped === '1') return;
        const target = hubAiDoneToastTarget;
        closeHubAiDoneToast();
        if (!target || !target.sessionId) return;

        // 关闭任何打开的模态遮罩层，避免遮挡目标会话
        const viewHub = document.getElementById('view-hub');
        const needSwitchView = !viewHub || !viewHub.classList.contains('active');
        if (needSwitchView && typeof switchView === 'function') {
            switchView('view-hub');
        }
        if (hubDisplayMode !== 'ai') {
            setHubDisplayMode('ai');
        }
        if (target.isTemp) {
            if (hubAiTempSession && hubAiTempSession.id === target.sessionId) {
                hubAiTempMode = true;
                _applySessionContext(hubAiTempSession);
                _renderHistoryList();
                _renderActiveMessages({ scrollMode: 'bottom' });
                _updateComposerMetaUI();
                closeHubAiDrawer();
            }
            return;
        }
        _loadSessionsForCurrentUser();
        if (hubAiSessions.some(s => s.id === target.sessionId)) {
            selectHubAiSession(target.sessionId);
        }
    }
    window.openHubAiSessionFromToast = openHubAiSessionFromToast;

    function _modelSupportsThinking(modelDef) {
        if (_isToyEnv()) return false;
        return Boolean(modelDef && modelDef.supportsThinking);
    }

    function _getModelThinkingEfforts(modelDef) {
        if (!modelDef || !Array.isArray(modelDef.thinkingEfforts)) return [];
        return modelDef.thinkingEfforts;
    }

    function _resolveEffectiveThinkingEffort(modelDef, preferredEffort = hubAiThinkingEffort) {
        const supported = _getModelThinkingEfforts(modelDef);
        if (!supported.length) return '';
        if (preferredEffort && supported.includes(preferredEffort)) return preferredEffort;
        if (preferredEffort === 'medium') {
            return supported.includes('high') ? 'high' : supported[0];
        }
        return modelDef.defaultThinkingEffort || supported[0];
    }

    function _modelSupportsSearch(modelDef) {
        if (_isToyEnv()) return false;
        return Boolean(modelDef && modelDef.supportsSearch);
    }

    function _clampSystemPrompt(raw) {
        const clean = String(raw || '').replace(/\r\n/g, '\n').replace(/\n+/g, ' ').trim();
        if (!clean) return '';
        return Array.from(clean).slice(0, HUB_AI_MAX_SYSTEM_PROMPT_CHARS).join('').trim();
    }

    function _saveHubAiSystemPrompt(val) {
        hubAiSystemPrompt = _clampSystemPrompt(val);
        try {
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_system_prompt', hubAiSystemPrompt);
            }
            localStorage.setItem('vocab_hub_ai_system_prompt', hubAiSystemPrompt);
        } catch (e) { }
    }

    function _applyHubAiSidebarCollapsedUI() {
        const ws = document.getElementById('hub-ai-chat-workspace');
        const btn = document.getElementById('btn-hub-ai-sidebar-toggle');
        if (ws) ws.classList.toggle('is-sidebar-collapsed', Boolean(hubAiSidebarCollapsed));
        if (btn) {
            btn.setAttribute('aria-expanded', hubAiSidebarCollapsed ? 'false' : 'true');
            btn.setAttribute('aria-label', hubAiSidebarCollapsed ? '展开历史记录' : '收起历史记录');
            btn.setAttribute('title', hubAiSidebarCollapsed ? '展开侧边栏' : '收起侧边栏');
        }
    }

    function toggleHubAiSidebar() {
        hubAiSidebarCollapsed = !hubAiSidebarCollapsed;
        try {
            const val = hubAiSidebarCollapsed ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_sidebar_collapsed', val);
            }
            localStorage.setItem('vocab_hub_ai_sidebar_collapsed', val);
        } catch (e) { }
        _loadHubAiTtsSettings();
        _renderHubAiTtsSettingsMenu();
        _applyHubAiSidebarCollapsedUI();
    }
    window.toggleHubAiSidebar = toggleHubAiSidebar;

    function _isConcurrencyBusyResponse(resp, data) {
        if (resp && resp.aborted) return false;
        const msg = (data && typeof data.message === 'string') ? data.message : '';
        if (msg.includes('AI 服务当前并发较高，请稍后再试')) return true;
        if (resp && resp.status === 429 && data && data.status === 'ai_error') return true;
        return false;
    }

    function _sleepWithSignal(ms, signal) {
        return new Promise((resolve, reject) => {
            if (signal && signal.aborted) {
                reject(new DOMException('Aborted', 'AbortError'));
                return;
            }
            const onAbort = () => {
                clearTimeout(timer);
                reject(new DOMException('Aborted', 'AbortError'));
            };
            const timer = setTimeout(() => {
                if (signal) signal.removeEventListener('abort', onAbort);
                resolve();
            }, ms);
            if (signal) signal.addEventListener('abort', onAbort, { once: true });
        });
    }

    function _createRequestId(prefix) {
        return (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
            ? crypto.randomUUID()
            : (`${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`);
    }

    function syncHubAiViewportLock() {
        const viewHub = document.getElementById('view-hub');
        const active = Boolean(viewHub && viewHub.classList.contains('active') && viewHub.classList.contains('is-hub-ai-mode'));
        const enteredFromInactive = active && !hubAiWasViewportActive;
        hubAiWasViewportActive = active;
        if (document.documentElement) document.documentElement.classList.toggle('hub-ai-mode-active', active);
        if (document.body) document.body.classList.toggle('hub-ai-mode-active', active);
        if (typeof updateNavVisibilityForState === 'function') {
            updateNavVisibilityForState();
        }
        if (!active) {
            _resetHubAiMobileKeyboardState();
        } else {
            if (window.innerWidth < 768) {
                try { window.scrollTo(0, 0); } catch (e) { }
            }
            _syncHubAiMobileKeyboardLayout();
            if (enteredFromInactive && hubAiInitialized) {
                _renderHistoryList();
                _renderActiveMessages({ scrollMode: 'follow' });
                _updateComposerMetaUI();
            }
        }
    }
    window.syncHubAiViewportLock = syncHubAiViewportLock;

    function _resetHubAiMobileKeyboardState() {
        hubAiMobileKbOpen = false;
        hubAiLastVvH = 0;
        hubAiLastVvT = 0;
        hubAiBaseInnerH = 0;
        if (hubAiVpRaf) {
            cancelAnimationFrame(hubAiVpRaf);
            hubAiVpRaf = 0;
        }
        if (document.documentElement) {
            document.documentElement.classList.remove('hub-ai-kb-open', 'hub-ai-input-focused');
            document.documentElement.style.removeProperty('--hub-ai-vvh');
            document.documentElement.style.removeProperty('--hub-ai-vvt');
        }
        if (document.body) {
            document.body.classList.remove('hub-ai-kb-open', 'hub-ai-input-focused');
        }
    }

    function _isHubAiInputFocused() {
        const active = document.activeElement;
        if (!active) return false;
        if (active.id === 'hub-ai-input') return true;
        if (active.classList && (active.classList.contains('hub-ai-user-edit-textarea') || active.classList.contains('hub-ai-history-rename-input'))) {
            return true;
        }
        return false;
    }

    function _scheduleHubAiMobileKeyboardLayout() {
        if (hubAiVpRaf) return;
        hubAiVpRaf = requestAnimationFrame(() => {
            hubAiVpRaf = 0;
            _syncHubAiMobileKeyboardLayout();
        });
    }

    function _syncHubAiMobileKeyboardLayout() {
        const viewHub = document.getElementById('view-hub');
        const aiActive = Boolean(viewHub && viewHub.classList.contains('active') && viewHub.classList.contains('is-hub-ai-mode'));
        if (!aiActive || window.innerWidth >= 768) {
            _resetHubAiMobileKeyboardState();
            return;
        }
        const vv = window.visualViewport;
        const innerH = window.innerHeight || document.documentElement.clientHeight || 0;
        const vvH = vv && vv.height ? Math.round(vv.height) : innerH;
        const vvT = vv && typeof vv.offsetTop === 'number' ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        const heightDiff = innerH - vvH;
        const focused = _isHubAiInputFocused();
        if (!focused && innerH > hubAiBaseInnerH) {
            hubAiBaseInnerH = innerH;
        }
        const effectiveDiff = Math.max(heightDiff, hubAiBaseInnerH > 0 ? (hubAiBaseInnerH - vvH) : 0);
        const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        const kbOpen = Boolean(effectiveDiff > 110 || (focused && isCoarse && effectiveDiff > 40));
        const mobileInputFocused = Boolean(focused && isCoarse);

        const wasKbOpen = hubAiMobileKbOpen;
        hubAiMobileKbOpen = kbOpen;
        if (document.documentElement) {
            document.documentElement.classList.toggle('hub-ai-kb-open', kbOpen);
            document.documentElement.classList.toggle('hub-ai-input-focused', mobileInputFocused);
            if (vv && vv.height && (kbOpen || Math.abs(heightDiff) > 4 || vvT > 0)) {
                const zoom = (document.body && parseFloat(document.body.style.zoom)) || 1;
                const normVvH = Math.round(vvH / zoom);
                const normVvT = Math.round(vvT / zoom);
                if (Math.abs(normVvH - hubAiLastVvH) >= 1) {
                    hubAiLastVvH = normVvH;
                    document.documentElement.style.setProperty('--hub-ai-vvh', `${normVvH}px`);
                }
                if (Math.abs(normVvT - hubAiLastVvT) >= 1 || (normVvT === 0 && hubAiLastVvT !== 0)) {
                    hubAiLastVvT = normVvT;
                    document.documentElement.style.setProperty('--hub-ai-vvt', `${normVvT}px`);
                }
            } else {
                hubAiLastVvH = 0;
                hubAiLastVvT = 0;
                document.documentElement.style.removeProperty('--hub-ai-vvh');
                document.documentElement.style.removeProperty('--hub-ai-vvt');
            }
        }
        if (document.body) {
            document.body.classList.toggle('hub-ai-kb-open', kbOpen);
            document.body.classList.toggle('hub-ai-input-focused', mobileInputFocused);
        }
        if (wasKbOpen && !kbOpen) {
            try { window.scrollTo(0, 0); } catch (e) { }
        }
        if (kbOpen && !wasKbOpen && hubAiAutoFollowBottom) {
            requestAnimationFrame(() => _scrollMessagesToBottom({ force: false }));
        }
    }

    function _isAiSupported() {
        if (_isToyEnv()) return false;
        if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
        if (typeof isAiTranslateSupportedEnv === 'function') return isAiTranslateSupportedEnv();
        return true;
    }

    function _isToyEnv() {
        return (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled())
            || (typeof isToyEnvironment === 'function' && isToyEnvironment());
    }

    function _isAuthorizedPaidAi() {
        if (_isToyEnv()) return false;
        return typeof isUserAuthorizedForAiTranslate === 'function' && isUserAuthorizedForAiTranslate();
    }

    function _getUserKey() {
        const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
            ? currentUserProfile
            : (typeof window !== 'undefined' ? window.currentUserProfile : null);
        if (profile && profile.isLoggedIn && profile.username && !String(profile.username).startsWith('游客')) {
            return String(profile.username).trim();
        }
        return 'guest';
    }

    function _storageKey(userKey) {
        return `vocab_ai_chat_sessions_${userKey || 'guest'}`;
    }

    // 实时模型额度状态与峰谷时判断（与服务端同步并持久化，避免首屏误标全免费层）
    const HUB_AI_MODEL_STATUS_LS_KEY = 'vocab_hub_ai_model_statuses_v1';
    const hubAiModelRuntimeStates = new Map();
    const hubAiPaidConfirmModels = new Set();
    let hubAiStatusRefreshTimer = 0;
    let hubAiStatusFetchInFlight = false;
    let hubAiStatusLoadedOnce = false;
    let hubAiLastStatusFetchAt = 0;

    function _getHubAiPricingPeriod(now = new Date()) {
        // 与服务端一致：UTC 周一至周五 01:00–04:00 & 06:00–10:00（北京时间 09:00–12:00 & 14:00–18:00）为峰时，其余及周末为谷时
        const day = now.getUTCDay();
        const hour = now.getUTCHours();
        const isWeekday = day >= 1 && day <= 5;
        const isPeak = isWeekday && ((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10));
        return { period: isPeak ? 'peak' : 'off_peak', label: isPeak ? '峰时' : '谷时', isPeak };
    }

    function _loadPersistedModelStatuses() {
        try {
            const raw = localStorage.getItem(HUB_AI_MODEL_STATUS_LS_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || !parsed.models || typeof parsed.models !== 'object') return;
            Object.entries(parsed.models).forEach(([mId, st]) => {
                if (st && typeof st === 'object' && st.tier) {
                    hubAiModelRuntimeStates.set(mId, {
                        tier: st.tier,
                        freeHealthyCount: Number(st.freeHealthyCount) || 0,
                        freeTotalCount: Number(st.freeTotalCount) || 0,
                        freeResetAt: st.freeResetAt ? Number(st.freeResetAt) : null,
                        paidResetAt: st.paidResetAt ? Number(st.paidResetAt) : null,
                        pricePeriod: st.pricePeriod || _getHubAiPricingPeriod().period,
                        pricePeriodLabel: st.pricePeriodLabel || _getHubAiPricingPeriod().label
                    });
                }
            });
            if (hubAiModelRuntimeStates.size > 0) {
                hubAiStatusLoadedOnce = true;
            }
        } catch (e) { }
    }

    function _persistModelStatuses() {
        try {
            const models = {};
            hubAiModelRuntimeStates.forEach((st, mId) => {
                if (st && typeof st === 'object') models[mId] = st;
            });
            localStorage.setItem(HUB_AI_MODEL_STATUS_LS_KEY, JSON.stringify({ updatedAt: Date.now(), models }));
        } catch (e) { }
    }
    _loadPersistedModelStatuses();

    function _getHubAiUserRole() {
        if (_isAuthorizedPaidAi()) return 'pro';
        if (_getUserKey() !== 'guest') return 'user';
        return 'guest';
    }

    function _canRoleUseModel(modelDef, role = _getHubAiUserRole()) {
        if (!modelDef) return false;
        const reqTier = modelDef.accessTier || (modelDef.free ? 'guest' : 'pro');
        if (role === 'pro') return true;
        if (role === 'user') return reqTier === 'guest' || reqTier === 'user';
        return reqTier === 'guest';
    }

    function _applyHubAiQuotaSnapshot(quota) {
        if (!quota || typeof quota !== 'object') return;
        const dLim = Math.max(1, Number(quota.dailyLimit ?? quota.dailyFreeLimit) || 400);
        const dUsed = Math.max(0, Number(quota.dailyUsed) || 0);
        const dRemRaw = quota.dailyRemaining ?? quota.dailyFreeRemaining;
        const dRem = (typeof dRemRaw === 'number' && Number.isFinite(dRemRaw))
            ? Math.max(0, dRemRaw)
            : Math.max(0, dLim - dUsed);
        const wLim = Math.max(1, Number(quota.weeklyLimit) || 2000);
        const wUsed = Math.max(0, Number(quota.weeklyUsed) || 0);
        const wRemRaw = quota.weeklyRemaining;
        const wRem = (typeof wRemRaw === 'number' && Number.isFinite(wRemRaw))
            ? Math.max(0, wRemRaw)
            : Math.max(0, wLim - wUsed);
        hubAiCachedQuota = {
            dailyFreeLimit: dLim,
            dailyUsed: dUsed,
            dailyFreeRemaining: dRem,
            weeklyLimit: wLim,
            weeklyUsed: wUsed,
            weeklyRemaining: wRem,
            dailyResetAt: quota.dailyResetAt || '',
            weeklyResetAt: quota.weeklyResetAt || ''
        };
        if (hubAiOpenMenu === 'usage') {
            _renderHubAiUsageMenu();
        }
        if (hubAiUsagePageOpen) {
            _renderHubAiUsageStage();
        }
    }
    window.applyHubAiQuotaSnapshot = _applyHubAiQuotaSnapshot;

    function _getHubAiModelRuntimeState(modelDef) {
        const periodInfo = _getHubAiPricingPeriod();
        if (!modelDef) {
            return { tier: 'paid', isFree: false, isDisabled: false, isChecking: false, periodLabel: periodInfo.label, isPeak: periodInfo.isPeak };
        }
        const modelId = typeof modelDef === 'string' ? modelDef : modelDef.value;
        const isPermFree = typeof modelDef === 'object' && Boolean(modelDef.free);
        const isGoogleFreeFirst = typeof modelDef === 'object' && Boolean(modelDef.isGoogleFreeFirst);
        const isFreeTierOnly = typeof modelDef === 'object' && Boolean(modelDef.freeTierOnly);
        if (isPermFree) {
            return { tier: 'free', isFree: true, isDisabled: false, isChecking: false, periodLabel: periodInfo.label, isPeak: periodInfo.isPeak };
        }
        const cached = hubAiModelRuntimeStates.get(modelId);
        if (cached && cached.tier) {
            const now = Date.now();
            let effTier = cached.tier;
            if (effTier === 'disabled' && cached.paidResetAt && cached.paidResetAt <= now) {
                effTier = isFreeTierOnly ? 'disabled' : 'paid';
            }
            if ((effTier === 'paid' || (isFreeTierOnly && effTier === 'disabled')) && isGoogleFreeFirst && cached.freeResetAt && cached.freeResetAt <= now) {
                effTier = 'free';
            }
            if (isFreeTierOnly && effTier !== 'free') {
                return {
                    tier: 'disabled',
                    isFree: false,
                    isDisabled: true,
                    isChecking: false,
                    freeResetAt: cached.freeResetAt || null,
                    paidResetAt: cached.paidResetAt || null,
                    periodLabel: cached.pricePeriodLabel || periodInfo.label,
                    isPeak: (cached.pricePeriod || periodInfo.period) === 'peak'
                };
            }
            return {
                tier: effTier,
                isFree: effTier === 'free',
                isDisabled: effTier === 'disabled',
                isChecking: false,
                freeResetAt: cached.freeResetAt || null,
                paidResetAt: cached.paidResetAt || null,
                periodLabel: cached.pricePeriodLabel || periodInfo.label,
                isPeak: (cached.pricePeriod || periodInfo.period) === 'peak'
            };
        }
        if (isGoogleFreeFirst) {
            if (!hubAiStatusLoadedOnce) {
                return { tier: 'unknown', isFree: false, isDisabled: false, isChecking: true, periodLabel: periodInfo.label, isPeak: periodInfo.isPeak };
            }
            return { tier: 'free', isFree: true, isDisabled: false, isChecking: false, periodLabel: periodInfo.label, isPeak: periodInfo.isPeak };
        }
        return { tier: 'paid', isFree: false, isDisabled: false, isChecking: false, periodLabel: periodInfo.label, isPeak: periodInfo.isPeak };
    }
    window.getHubAiModelRuntimeState = _getHubAiModelRuntimeState;

    function _scheduleHubAiModelStatusRefresh() {
        try {
            if (hubAiStatusRefreshTimer) {
                clearTimeout(hubAiStatusRefreshTimer);
                hubAiStatusRefreshTimer = 0;
            }
            const now = Date.now();
            let earliest = Infinity;
            hubAiModelRuntimeStates.forEach((st) => {
                if (!st) return;
                if (st.freeResetAt && st.freeResetAt > now && st.freeResetAt < earliest) earliest = st.freeResetAt;
                if (st.paidResetAt && st.paidResetAt > now && st.paidResetAt < earliest) earliest = st.paidResetAt;
            });
            if (Number.isFinite(earliest)) {
                const delay = Math.max(5000, Math.min(120000, (earliest - now) + 1500));
                hubAiStatusRefreshTimer = setTimeout(() => {
                    hubAiStatusRefreshTimer = 0;
                    void _refreshHubAiModelStatuses();
                }, delay);
            }
        } catch (e) { }
    }

    function _updateHubAiModelRuntimeState(modelId, statusObj) {
        if (!modelId || !statusObj || typeof statusObj !== 'object') return;
        const idStr = String(modelId);
        const freeHealthyCount = Number(statusObj.freeHealthyCount) || 0;
        const tier = statusObj.tier || 'free';
        hubAiModelRuntimeStates.set(idStr, {
            tier,
            freeHealthyCount,
            freeTotalCount: Number(statusObj.freeTotalCount) || 0,
            freeResetAt: statusObj.freeResetAt ? Number(statusObj.freeResetAt) : null,
            paidResetAt: statusObj.paidResetAt ? Number(statusObj.paidResetAt) : null,
            pricePeriod: statusObj.pricePeriod || _getHubAiPricingPeriod().period,
            pricePeriodLabel: statusObj.pricePeriodLabel || _getHubAiPricingPeriod().label
        });
        if (tier === 'free' && freeHealthyCount > 0) {
            hubAiPaidConfirmModels.delete(idStr);
        }
        hubAiStatusLoadedOnce = true;
        _persistModelStatuses();
        _scheduleHubAiModelStatusRefresh();
        _ensureModelSelect({ forceSync: true });
        if (window.HubAiStudio && typeof window.HubAiStudio.renderStage === 'function') {
            window.HubAiStudio.renderStage();
        }
    }
    window.updateHubAiModelRuntimeState = _updateHubAiModelRuntimeState;

    async function _refreshHubAiModelStatuses({ minIntervalMs = 0 } = {}) {
        if (hubAiStatusFetchInFlight || _isToyEnv() || typeof invokeSupabaseEdgeFunction !== 'function') return;
        const now = Date.now();
        if (minIntervalMs > 0 && (now - hubAiLastStatusFetchAt) < minIntervalMs) return;
        hubAiStatusFetchInFlight = true;
        hubAiLastStatusFetchAt = now;
        try {
            const resp = await invokeSupabaseEdgeFunction('ai-translate', { task: 'model_status' });
            const data = (resp && resp.data && typeof resp.data === 'object') ? resp.data : null;
            if (resp && resp.ok && data && data.status === 'ok' && data.models && typeof data.models === 'object') {
                Object.entries(data.models).forEach(([mId, st]) => {
                    if (st && typeof st === 'object') {
                        const freeHealthyCount = Number(st.freeHealthyCount) || 0;
                        const tier = st.tier || 'free';
                        hubAiModelRuntimeStates.set(mId, {
                            tier,
                            freeHealthyCount,
                            freeTotalCount: Number(st.freeTotalCount) || 0,
                            freeResetAt: st.freeResetAt ? Number(st.freeResetAt) : null,
                            paidResetAt: st.paidResetAt ? Number(st.paidResetAt) : null,
                            pricePeriod: st.pricePeriod || data.period || _getHubAiPricingPeriod().period,
                            pricePeriodLabel: st.pricePeriodLabel || data.periodLabel || _getHubAiPricingPeriod().label
                        });
                        if (tier === 'free' && freeHealthyCount > 0) {
                            hubAiPaidConfirmModels.delete(mId);
                        }
                    }
                });
                hubAiStatusLoadedOnce = true;
                _persistModelStatuses();
                _scheduleHubAiModelStatusRefresh();
                _ensureModelSelect({ forceSync: true });
                _updateComposerMetaUI();
                if (window.HubAiStudio && typeof window.HubAiStudio.renderStage === 'function') {
                    window.HubAiStudio.renderStage();
                }
            }
        } catch (e) { }
        finally {
            hubAiStatusFetchInFlight = false;
        }
    }

    function _formatShortCoinRateDesc(m) {
        if (!m || !m.pricing) return m && m.desc ? m.desc : '';
        const pInfo = _getHubAiPricingPeriod();
        const mult = pInfo.isPeak ? 1 : (Number(m.pricing.offPeakMultiplier) || 1);
        const inPerM = (m.pricing.inputUsdPerM * mult).toFixed(2);
        const outPerM = (m.pricing.outputUsdPerM * mult).toFixed(2);
        return `输入 $${inPerM} · 输出 $${outPerM} / M`;
    }

    function _getAllowedModels() {
        const role = _getHubAiUserRole();
        return HUB_AI_MODELS.filter(m => {
            if (!_canRoleUseModel(m, role)) return false;
            const rt = _getHubAiModelRuntimeState(m);
            return !rt.isDisabled;
        });
    }

    function _getActiveModelDef() {
        const allowed = _getAllowedModels();
        return allowed.find(m => m.value === hubAiSelectedModel) || allowed[0] || HUB_AI_MODELS[HUB_AI_MODELS.length - 1];
    }

    function _estimateTokens(text) {
        const s = String(text || '');
        if (!s) return 0;
        const cjk = (s.match(/[\u3400-\u9FFF\uF900-\uFAFF]/g) || []).length;
        const other = Math.max(0, s.length - cjk);
        return Math.ceil(cjk * 1.5 + other * 0.35);
    }

    function _isImageAssistantMessage(msg) {
        return Boolean(msg && msg.role === 'assistant' && (msg.isImageTask || msg.imageId || msg.model === HUB_AI_IMAGE_MODEL_ID));
    }

    function _buildHistoryForApi(messages, newUserText, { translateMode = false } = {}) {
        const clean = (s) => String(s || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        const latestContent = clean(newUserText);
        if (translateMode) {
            return [{ role: 'user', content: latestContent }];
        }
        const rawList = Array.isArray(messages) ? messages : [];
        // AI 生图上下文彻底独立：过滤生图提问与生图回复，避免混入常规/词迹对话
        const nonImageMsgs = [];
        for (let i = 0; i < rawList.length; i++) {
            const m = rawList[i];
            if (!m || m.pending || m.error) continue;
            if (m.isImagePrompt || _isImageAssistantMessage(m)) continue;
            if (m.role === 'user') {
                const next = rawList[i + 1];
                if (_isImageAssistantMessage(next)) continue;
            }
            if ((m.role === 'user' || m.role === 'assistant') && m.content) {
                nonImageMsgs.push(m);
            }
        }
        const valid = nonImageMsgs.slice(-HUB_AI_MAX_HISTORY_MESSAGES);
        const out = [{ role: 'user', content: latestContent }];
        let accChars = latestContent.length;
        for (let i = valid.length - 1; i >= 0; i--) {
            let content = clean(valid[i].content);
            if (!content && Array.isArray(valid[i].attachments) && valid[i].attachments.length > 0) {
                content = '已上传附件';
            }
            if (!content) continue;
            if (valid[i].role === 'user' && Array.isArray(valid[i].attachments) && valid[i].attachments.length > 0) {
                const names = valid[i].attachments.map(a => a && a.name).filter(Boolean).join(', ');
                if (names) content += `\n[附件: ${names}]`;
            }
            if (valid[i].role === 'user' && valid[i].quote && valid[i].quote.text) {
                content = `[引用: ${String(valid[i].quote.text).slice(0, 120)}]\n${content}`;
            }
            if (valid[i].role === 'assistant' && content.length > HUB_AI_HISTORY_ASSISTANT_CAP) {
                content = content.slice(0, HUB_AI_HISTORY_ASSISTANT_CAP) + '…';
            }
            if (accChars + content.length > HUB_AI_MAX_CONTEXT_CHARS) break;
            out.unshift({ role: valid[i].role, content });
            accChars += content.length;
        }
        return out;
    }

    function _estimateMinChatReserve(session, newText, historyMessagesOverride, extraKbTokens = 0) {
        const activeModel = _getActiveModelDef();
        const rt = _getHubAiModelRuntimeState(activeModel);
        if (!activeModel || rt.isFree) return 0;
        const baseMsgs = Array.isArray(historyMessagesOverride)
            ? historyMessagesOverride
            : ((session && Array.isArray(session.messages)) ? session.messages : []);
        const packed = _buildHistoryForApi(baseMsgs, newText, { translateMode: hubAiTranslateEnabled });
        const autoWordtrace = _isAutoWordtraceActive();
        const baseSysTokens = hubAiTranslateEnabled ? 70 : (autoWordtrace ? 72 : 30);
        const allowCustomSys = !autoWordtrace && !hubAiTranslateEnabled && !hubAiImageModeEnabled;
        let tokens = baseSysTokens + ((allowCustomSys && hubAiSystemPrompt) ? _estimateTokens(hubAiSystemPrompt) + 6 : 0) + (Number(extraKbTokens) || 0);
        for (let i = 0; i < packed.length; i++) {
            tokens += _estimateTokens(packed[i].content) + 4;
        }
        const minC = Math.max(1, Number(activeModel.minCoins) || 1);
        if (activeModel.pricing) {
            const pInfo = _getHubAiPricingPeriod();
            const mult = pInfo.isPeak ? 1 : (Number(activeModel.pricing.offPeakMultiplier) || 1);
            const estUsd = ((tokens * activeModel.pricing.inputUsdPerM) + (Math.min(256, tokens) * activeModel.pricing.outputUsdPerM * 0.5)) / 1_000_000;
            return Math.min(500, Math.max(minC, Math.ceil(estUsd * mult * HUB_AI_COINS_PER_USD)));
        }
        const tpc = Math.max(1, Number(activeModel.tokensPerCoin) || HUB_AI_TOKENS_PER_COIN);
        return Math.max(minC, Math.ceil(tokens / tpc));
    }

    function _loadSessionsForCurrentUser() {
        const key = _getUserKey();
        if (hubAiLoadedUserKey === key) return;
        hubAiLoadedUserKey = key;
        hubAiSessions = [];
        hubAiActiveSessionId = null;
        try {
            const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem(_storageKey(key)) || localStorage.getItem(_storageKey(key)))
                : localStorage.getItem(_storageKey(key));
            const parsed = raw ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) {
                hubAiSessions = parsed
                    .filter(s => s && s.id && Array.isArray(s.messages))
                    .slice(0, 30);
            }
        } catch (e) {
            hubAiSessions = [];
        }
        if (hubAiSessions.length > 0) {
            hubAiActiveSessionId = hubAiSessions[0].id;
        }
    }

    function _saveSessions() {
        const key = hubAiLoadedUserKey || _getUserKey();
        try {
            const trimmed = hubAiSessions.slice(0, 30);
            const str = JSON.stringify(trimmed);
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem(_storageKey(key), str);
            }
            localStorage.setItem(_storageKey(key), str);
        } catch (e) { }
    }

    function _getActiveSession() {
        if (hubAiTempMode) return hubAiTempSession;
        if (!hubAiActiveSessionId) return null;
        return hubAiSessions.find(s => s.id === hubAiActiveSessionId) || null;
    }

    function _formatShortTime(ts) {
        if (!ts) return '';
        try {
            const d = new Date(ts);
            if (isNaN(d.getTime())) return '';
            const now = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
                return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
            return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        } catch (e) {
            return '';
        }
    }

    function _safeEsc(str) {
        if (typeof escapeHtml === 'function') return escapeHtml(str);
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const HUB_AI_LATEX_SYMBOLS = {
        alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε',
        zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
        lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ',
        rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
        phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
        Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
        Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
        times: '×', div: '÷', pm: '±', mp: '∓', cdot: '·', ast: '∗', star: '⋆',
        circ: '∘', bullet: '•', oplus: '⊕', otimes: '⊗',
        le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
        approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝',
        ll: '≪', gg: '≫', in: '∈', notin: '∉', ni: '∋',
        subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
        cup: '∪', cap: '∩', emptyset: '∅', varnothing: '∅',
        forall: '∀', exists: '∃', nexists: '∄', neg: '¬', lnot: '¬',
        land: '∧', wedge: '∧', lor: '∨', vee: '∨',
        infty: '∞', partial: '∂', nabla: '∇',
        sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮',
        to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
        Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
        implies: '⇒', iff: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓',
        ldots: '…', cdots: '⋯', dots: '…', vdots: '⋮', ddots: '⋱',
        therefore: '∴', because: '∵', angle: '∠', triangle: '△',
        perp: '⊥', parallel: '∥', degree: '°', prime: '′',
        lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
        langle: '⟨', rangle: '⟩', mid: '∣', quad: ' ', qquad: '  ',
        ',': ' ', ';': ' ', ':': ' ', '!': ''
    };

    const HUB_AI_LATEX_FUNCS = new Set([
        'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
        'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'lim', 'max', 'min',
        'sup', 'inf', 'det', 'gcd', 'mod', 'arg', 'deg', 'dim', 'ker', 'Pr'
    ]);

    function _readLatexGroup(src, idx) {
        let i = idx;
        while (i < src.length && /\s/.test(src[i])) i++;
        if (i >= src.length) return { content: '', next: i };
        if (src[i] === '{') {
            let depth = 1;
            let j = i + 1;
            while (j < src.length && depth > 0) {
                if (src[j] === '\\' && j + 1 < src.length) {
                    j += 2;
                    continue;
                }
                if (src[j] === '{') depth++;
                else if (src[j] === '}') depth--;
                j++;
            }
            return { content: src.slice(i + 1, Math.max(i + 1, j - 1)), next: j };
        }
        if (src[i] === '\\') {
            let j = i + 1;
            while (j < src.length && /[A-Za-z]/.test(src[j])) j++;
            if (j === i + 1 && j < src.length) j++;
            return { content: src.slice(i, j), next: j };
        }
        return { content: src[i], next: i + 1 };
    }

    const HUB_AI_LATEX_IGNORE = new Set([
        'displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle',
        'limits', 'nolimits', 'nonumber', 'notag', 'allowbreak', 'mathstrut', 'relax'
    ]);

    const HUB_AI_LATEX_INTEGRALS = {
        int: '∫', iint: '∬', iiint: '∭', oint: '∮'
    };

    const HUB_AI_LATEX_BIG_OPS = {
        sum: '∑', prod: '∏', coprod: '∐',
        bigcup: '⋃', bigcap: '⋂', bigoplus: '⨁', bigotimes: '⨂'
    };

    const HUB_AI_LATEX_LIMIT_FUNCS = new Set(['lim', 'max', 'min', 'sup', 'inf', 'argmax', 'argmin']);

    const HUB_AI_LATEX_DELIM_CMDS = new Set([
        'left', 'right', 'big', 'Big', 'bigg', 'Bigg',
        'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr', 'Biggl', 'Biggr',
        'bigm', 'Bigm', 'middle'
    ]);

    function _readLatexScripts(src, idx) {
        let i = idx;
        let sub = null;
        let sup = null;
        for (let k = 0; k < 2; k++) {
            let j = i;
            while (j < src.length && /\s/.test(src[j])) j++;
            if (j < src.length && src[j] === '_' && sub === null) {
                const g = _readLatexGroup(src, j + 1);
                sub = g.content;
                i = g.next;
            } else if (j < src.length && src[j] === '^' && sup === null) {
                const g = _readLatexGroup(src, j + 1);
                sup = g.content;
                i = g.next;
            } else {
                break;
            }
        }
        return { sub, sup, next: i };
    }

    function _parseLatexExpr(tex, displayMode = false) {
        const src = String(tex || '');
        let out = '';
        let i = 0;
        let prevKind = 'start'; // 'start' | 'op' | 'atom'
        let sawSpace = false;

        while (i < src.length) {
            const ch = src[i];
            if (/\s/.test(ch)) {
                sawSpace = true;
                i++;
                continue;
            }
            const hadSpace = sawSpace;
            sawSpace = false;
            if (ch === '\\') {
                if (src.startsWith('\\begin{', i)) {
                    const envEnd = src.indexOf('}', i + 7);
                    if (envEnd > i + 7) {
                        const envName = src.slice(i + 7, envEnd).trim();
                        const closeTag = `\\end{${envName}}`;
                        const closeIdx = src.indexOf(closeTag, envEnd + 1);
                        if (closeIdx > envEnd) {
                            let innerStart = envEnd + 1;
                            if (envName === 'array') {
                                const spec = _readLatexGroup(src, innerStart);
                                innerStart = spec.next;
                            }
                            const inner = src.slice(innerStart, closeIdx).trim();
                            const rows = inner.split(/\\\\(?:\[[^\]]*\])?/).map(r => r.trim()).filter(Boolean);
                            const isAlignEnv = /^(aligned|align\*?|equation\*?|gather\*?|split|eqnarray\*?)$/.test(envName);
                            const tableRows = rows.map(row => {
                                const cells = row.split('&').map((c, cIdx) => {
                                    const alignStyle = isAlignEnv
                                        ? (cIdx % 2 === 0 ? ' style="text-align:right;padding-right:2px;"' : ' style="text-align:left;padding-left:2px;"')
                                        : '';
                                    return `<td${alignStyle}>${_parseLatexExpr(c.trim(), displayMode)}</td>`;
                                }).join('');
                                return `<tr>${cells}</tr>`;
                            }).join('');
                            let lDelim = '';
                            let rDelim = '';
                            if (envName === 'pmatrix') { lDelim = '('; rDelim = ')'; }
                            else if (envName === 'bmatrix') { lDelim = '['; rDelim = ']'; }
                            else if (envName === 'vmatrix') { lDelim = '|'; rDelim = '|'; }
                            else if (envName === 'Vmatrix') { lDelim = '‖'; rDelim = '‖'; }
                            else if (envName === 'Bmatrix') { lDelim = '{'; rDelim = '}'; }
                            else if (envName === 'cases') { lDelim = '{'; rDelim = ''; }
                            out += `${lDelim ? `<span class="hub-math-delim">${lDelim}</span>` : ''}<table class="hub-math-matrix"><tbody>${tableRows}</tbody></table>${rDelim ? `<span class="hub-math-delim">${rDelim}</span>` : ''}`;
                            i = closeIdx + closeTag.length;
                            prevKind = 'atom';
                            continue;
                        }
                    }
                }
                if (src[i + 1] === '\\') {
                    out += '<br>';
                    i += 2;
                    prevKind = 'start';
                    continue;
                }
                if (src[i + 1] === '{' || src[i + 1] === '}' || src[i + 1] === '%' || src[i + 1] === '$' || src[i + 1] === '_' || src[i + 1] === '&' || src[i + 1] === '#') {
                    out += _safeEsc(src[i + 1]);
                    i += 2;
                    prevKind = 'atom';
                    continue;
                }
                if (src[i + 1] === '|') {
                    out += '‖';
                    i += 2;
                    prevKind = 'atom';
                    continue;
                }
                if (src[i + 1] === ' ') {
                    out += ' ';
                    i += 2;
                    continue;
                }
                let j = i + 1;
                while (j < src.length && /[A-Za-z]/.test(src[j])) j++;
                if (j === i + 1 && j < src.length) {
                    const sym = HUB_AI_LATEX_SYMBOLS[src[j]];
                    out += sym !== undefined ? sym : _safeEsc(src[j]);
                    if (',;:!'.includes(src[j])) prevKind = 'op';
                    i = j + 1;
                    continue;
                }
                const cmd = src.slice(i + 1, j);
                i = j;

                if (HUB_AI_LATEX_IGNORE.has(cmd)) {
                    continue;
                }
                if (HUB_AI_LATEX_DELIM_CMDS.has(cmd)) {
                    while (i < src.length && /\s/.test(src[i])) i++;
                    if (src[i] === '.') {
                        i++;
                    } else if (src[i] === '\\' && (src[i + 1] === '{' || src[i + 1] === '}')) {
                        out += `<span class="hub-math-delim">${_safeEsc(src[i + 1])}</span>`;
                        i += 2;
                    } else if (src[i] === '\\' && src[i + 1] === '|') {
                        out += '<span class="hub-math-delim">‖</span>';
                        i += 2;
                    } else if (src[i] && '()[]|/.'.includes(src[i])) {
                        out += `<span class="hub-math-delim">${_safeEsc(src[i])}</span>`;
                        i++;
                    }
                    prevKind = cmd === 'left' || cmd.endsWith('l') ? 'op' : 'atom';
                    continue;
                }
                if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') {
                    const num = _readLatexGroup(src, i);
                    const den = _readLatexGroup(src, num.next);
                    i = den.next;
                    out += `<span class="hub-math-frac"><span class="hub-math-num">${_parseLatexExpr(num.content, false)}</span><span class="hub-math-den">${_parseLatexExpr(den.content, false)}</span></span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'sqrt') {
                    let rootIdx = '';
                    while (i < src.length && /\s/.test(src[i])) i++;
                    if (src[i] === '[') {
                        const closeBr = src.indexOf(']', i + 1);
                        if (closeBr > i) {
                            rootIdx = src.slice(i + 1, closeBr);
                            i = closeBr + 1;
                        }
                    }
                    const body = _readLatexGroup(src, i);
                    i = body.next;
                    out += `<span class="hub-math-sqrt">${rootIdx ? `<sup class="hub-math-sqrt-idx">${_parseLatexExpr(rootIdx, false)}</sup>` : ''}<span class="hub-math-sqrt-rad">√</span><span class="hub-math-sqrt-body">${_parseLatexExpr(body.content, false)}</span></span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathrm' || cmd === 'operatorname' || cmd === 'mathsf' || cmd === 'texttt') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-op">${_safeEsc(grp.content)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'mathit') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-var">${_safeEsc(grp.content)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'mathbf' || cmd === 'textbf' || cmd === 'bm' || cmd === 'boldsymbol') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<strong>${_parseLatexExpr(grp.content, false)}</strong>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'boxed') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-boxed">${_parseLatexExpr(grp.content, displayMode)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'color' || cmd === 'hspace' || cmd === 'vspace' || cmd === 'phantom' || cmd === 'tag') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    if (cmd === 'tag') out += ` <span class="hub-math-op">(${_safeEsc(grp.content)})</span>`;
                    continue;
                }
                if (cmd === 'textcolor') {
                    const cGrp = _readLatexGroup(src, i);
                    const tGrp = _readLatexGroup(src, cGrp.next);
                    i = tGrp.next;
                    out += _parseLatexExpr(tGrp.content, false);
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'mathbb' || cmd === 'mathcal' || cmd === 'mathfrak') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    const bbMap = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', E: '𝔼', P: 'ℙ', F: '𝔽', H: 'ℍ' };
                    out += `<span class="hub-math-op">${(cmd === 'mathbb' && bbMap[grp.content]) ? bbMap[grp.content] : _safeEsc(grp.content)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'overline' || cmd === 'bar' || cmd === 'overbrace') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-over">${_parseLatexExpr(grp.content, false)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'underline' || cmd === 'underbrace') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<u>${_parseLatexExpr(grp.content, false)}</u>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'hat' || cmd === 'widehat' || cmd === 'vec' || cmd === 'tilde' || cmd === 'widetilde' || cmd === 'dot' || cmd === 'ddot') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    const comb = (cmd === 'hat' || cmd === 'widehat') ? '\u0302'
                        : (cmd === 'vec' ? '\u20D7'
                        : ((cmd === 'tilde' || cmd === 'widetilde') ? '\u0303'
                        : (cmd === 'ddot' ? '\u0308' : '\u0307')));
                    out += `${_parseLatexExpr(grp.content, false)}${comb}`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'binom' || cmd === 'dbinom' || cmd === 'tbinom') {
                    const top = _readLatexGroup(src, i);
                    const bot = _readLatexGroup(src, top.next);
                    i = bot.next;
                    out += `<span class="hub-math-delim">(</span><span class="hub-math-frac"><span class="hub-math-num" style="border-bottom:none;">${_parseLatexExpr(top.content, false)}</span><span class="hub-math-den">${_parseLatexExpr(bot.content, false)}</span></span><span class="hub-math-delim">)</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'not') {
                    while (i < src.length && /\s/.test(src[i])) i++;
                    if (src.startsWith('=', i)) { out += '<span class="hub-math-bin">≠</span>'; i++; prevKind = 'op'; continue; }
                    if (src.startsWith('\\in', i)) { out += '<span class="hub-math-bin">∉</span>'; i += 3; prevKind = 'op'; continue; }
                }
                if (HUB_AI_LATEX_INTEGRALS[cmd]) {
                    const sym = HUB_AI_LATEX_INTEGRALS[cmd];
                    const scripts = _readLatexScripts(src, i);
                    i = scripts.next;
                    if (scripts.sub !== null || scripts.sup !== null) {
                        const supHtml = scripts.sup !== null ? _parseLatexExpr(scripts.sup, false) : '&nbsp;';
                        const subHtml = scripts.sub !== null ? _parseLatexExpr(scripts.sub, false) : '&nbsp;';
                        out += `<span class="hub-math-int-wrap">`
                            + `<span class="hub-math-int-sym">${sym}</span>`
                            + `<span class="hub-math-int-limits">`
                            + `<span class="hub-math-int-sup">${supHtml}</span>`
                            + `<span class="hub-math-int-sub">${subHtml}</span>`
                            + `</span></span>`;
                    } else {
                        out += `<span class="hub-math-int-wrap"><span class="hub-math-int-sym">${sym}</span></span>`;
                    }
                    prevKind = 'op';
                    continue;
                }
                if (HUB_AI_LATEX_BIG_OPS[cmd] || HUB_AI_LATEX_LIMIT_FUNCS.has(cmd)) {
                    const sym = HUB_AI_LATEX_BIG_OPS[cmd] || cmd;
                    const isFunc = HUB_AI_LATEX_LIMIT_FUNCS.has(cmd);
                    const scripts = _readLatexScripts(src, i);
                    i = scripts.next;
                    if (scripts.sub !== null || scripts.sup !== null) {
                        if (displayMode) {
                            out += `<span class="hub-math-limits">`
                                + `${scripts.sup !== null ? `<span class="hub-math-limits-top">${_parseLatexExpr(scripts.sup, false)}</span>` : ''}`
                                + `<span class="${isFunc ? 'hub-math-op' : 'hub-math-limits-sym'}">${sym}</span>`
                                + `${scripts.sub !== null ? `<span class="hub-math-limits-bot">${_parseLatexExpr(scripts.sub, false)}</span>` : ''}`
                                + `</span>`;
                        } else {
                            out += `<span class="${isFunc ? 'hub-math-op' : ''}">${sym}</span>`;
                            if (scripts.sub !== null && scripts.sup !== null) {
                                out += `<span class="hub-math-scripts"><span>${_parseLatexExpr(scripts.sup, false)}</span><span>${_parseLatexExpr(scripts.sub, false)}</span></span>`;
                            } else if (scripts.sup !== null) {
                                out += `<sup>${_parseLatexExpr(scripts.sup, false)}</sup>`;
                            } else {
                                out += `<sub>${_parseLatexExpr(scripts.sub, false)}</sub>`;
                            }
                        }
                    } else {
                        out += `<span class="${isFunc ? 'hub-math-op' : 'hub-math-limits-sym'}">${sym}</span>`;
                    }
                    prevKind = 'op';
                    continue;
                }
                if (HUB_AI_LATEX_FUNCS.has(cmd)) {
                    out += `<span class="hub-math-op">${cmd}</span>`;
                    prevKind = 'op';
                    continue;
                }
                if (HUB_AI_LATEX_SYMBOLS[cmd] !== undefined) {
                    const sym = HUB_AI_LATEX_SYMBOLS[cmd];
                    const isSpaceCmd = cmd === 'quad' || cmd === 'qquad';
                    const isRelOrBin = '×÷±∓·≤≥≠≈≡∼≃≅∝≪≫∈∉∋⊂⊆⊃⊇∪∩∧∨→←↔⇒⇐⇔↦'.includes(sym);
                    out += isRelOrBin ? `<span class="hub-math-bin">${sym}</span>` : sym;
                    prevKind = (isRelOrBin || isSpaceCmd) ? 'op' : 'atom';
                    continue;
                }
                out += `<span class="hub-math-op">${_safeEsc(cmd)}</span>`;
                prevKind = 'atom';
                continue;
            }

            if (ch === '^' || ch === '_') {
                const scripts = _readLatexScripts(src, i);
                i = scripts.next;
                if (scripts.sub !== null && scripts.sup !== null) {
                    out += `<span class="hub-math-scripts"><span>${_parseLatexExpr(scripts.sup, false)}</span><span>${_parseLatexExpr(scripts.sub, false)}</span></span>`;
                } else if (scripts.sup !== null) {
                    out += `<sup>${_parseLatexExpr(scripts.sup, false)}</sup>`;
                } else if (scripts.sub !== null) {
                    out += `<sub>${_parseLatexExpr(scripts.sub, false)}</sub>`;
                }
                prevKind = 'atom';
                continue;
            }
            if (ch === '{') {
                const grp = _readLatexGroup(src, i);
                i = grp.next;
                out += _parseLatexExpr(grp.content, false);
                prevKind = 'atom';
                continue;
            }
            if (ch === '}') {
                i++;
                continue;
            }
            if (/[A-Za-z]/.test(ch)) {
                if (hadSpace && prevKind === 'atom' && ch === 'd' && i + 1 < src.length && (/[A-Za-z]/.test(src[i + 1]) || src[i + 1] === '\\')) {
                    out += '<span class="hub-math-thin"></span>';
                }
                out += `<span class="hub-math-var">${ch}</span>`;
                i++;
                prevKind = 'atom';
                continue;
            }
            if (ch === '\'') {
                out += '′';
                i++;
                prevKind = 'atom';
                continue;
            }
            if (ch === '-') {
                out += prevKind === 'atom' ? '<span class="hub-math-bin">−</span>' : '−';
                i++;
                prevKind = 'op';
                continue;
            }
            if ('=+<>'.includes(ch)) {
                out += `<span class="hub-math-bin">${_safeEsc(ch)}</span>`;
                i++;
                prevKind = 'op';
                continue;
            }
            if (ch === ',') {
                out += ', ';
                i++;
                prevKind = 'op';
                continue;
            }
            out += _safeEsc(ch);
            i++;
            prevKind = '([,'.includes(ch) ? 'op' : 'atom';
        }
        return out;
    }

    function _renderLatexToHtml(tex, displayMode) {
        const rendered = _parseLatexExpr(String(tex || '').trim(), Boolean(displayMode));
        if (displayMode) {
            return `<div class="hub-math-block">${rendered}</div>`;
        }
        return `<span class="hub-math-inline">${rendered}</span>`;
    }

    function toggleHubAiCodeBlock(btn) {
        if (!btn) return;
        const block = btn.closest('.hub-ai-code-block');
        if (!block) return;
        const collapsed = block.classList.toggle('is-collapsed');
        btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        btn.setAttribute('title', collapsed ? '展开代码块' : '收起代码块');
    }
    window.toggleHubAiCodeBlock = toggleHubAiCodeBlock;

    function copyHubAiCodeBlock(btn) {
        if (!btn) return;
        const block = btn.closest('.hub-ai-code-block');
        const codeEl = block ? block.querySelector('pre code') : null;
        const text = codeEl ? codeEl.textContent : '';
        if (!text) return;
        if (typeof copyTextWithFeedback === 'function') {
            copyTextWithFeedback(text);
        }
    }
    window.copyHubAiCodeBlock = copyHubAiCodeBlock;

    function _formatMarkdownInline(rawStr) {
        const s = String(rawStr || '');
        if (!s) return '';
        const tokens = [];
        const stash = (html) => {
            const idx = tokens.length;
            tokens.push(html);
            return `\uE000T${idx}\uE001`;
        };

        // 1. 保护行内代码（支持单反引号与多反引号，避免行内 ```code``` 误解析）
        let work = s.replace(/(`+)([^`\n]+?)\1/g, (_, _ticks, code) => stash(`<code>${_safeEsc(code.trim())}</code>`));

        // 2. 保护行内 LaTeX：\(...\) 与 $...$，并还原转义的 \$
        work = work.replace(/\\\((.+?)\\\)/g, (_, tex) => stash(_renderLatexToHtml(tex, false)));
        work = work.replace(/(^|[^\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (m, prefix, tex) => {
            return `${prefix}${stash(_renderLatexToHtml(tex, false))}`;
        });
        work = work.replace(/\\\$/g, () => stash('$'));

        // 3. 安全支持常见行内 HTML 标签（<br>, <u>, <sup>, <sub>, <mark>, <kbd>, <b>, <i>, <strong>, <em>, <del>, <s>）
        work = work.replace(/<br\s*\/?>/gi, () => stash('<br>'));
        for (let pass = 0; pass < 2; pass++) {
            work = work.replace(/<(u|sup|sub|mark|kbd|b|i|strong|em|del|s)>([^<>]*?)<\/\1>/gi, (_, tag, inner) => {
                const safeTag = tag.toLowerCase();
                return stash(`<${safeTag}>${_formatMarkdownInline(inner)}</${safeTag}>`);
            });
        }

        // 4. 安全转义其余文本（所有非常规/危险 HTML 标签一律转义）
        work = _safeEsc(work);

        // 5. 链接 [label](url)（严格校验协议防 XSS；Toy 环境下不渲染站外跳转链接）
        const inToyEnv = (typeof isToyEnvironment === 'function') ? isToyEnvironment() : (typeof isBilibiliToy !== 'undefined' && isBilibiliToy);
        work = work.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (_, label, url) => {
            if (inToyEnv) return stash(label);
            return stash(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
        });

        // 6. 粗斜体、粗体、斜体、删除线
        work = work.replace(/\*\*\*([^*]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
        work = work.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
        work = work.replace(/(^|[\s(（【\[])__([^_]+?)__(?=[\s.,!?;:)\）\]】]|$)/g, '$1<strong>$2</strong>');
        work = work.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
        work = work.replace(/~~([^~]+?)~~/g, '<del>$1</del>');

        // 7. 还原占位符
        work = work.replace(/\uE000T(\d+)\uE001/g, (_, idx) => tokens[Number(idx)] || '');
        return work;
    }

    function _parseTableRow(line) {
        let trimmed = String(line || '').trim();
        if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
        if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
        const cells = [];
        let cur = '';
        for (let i = 0; i < trimmed.length; i++) {
            if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
                cur += '|';
                i++;
            } else if (trimmed[i] === '|') {
                cells.push(cur.trim());
                cur = '';
            } else {
                cur += trimmed[i];
            }
        }
        cells.push(cur.trim());
        return cells;
    }

    function _isTableSeparatorLine(line) {
        const trimmed = String(line || '').trim();
        if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
        const cells = _parseTableRow(trimmed);
        return cells.length > 0 && cells.every(c => /^:?-{3,}:?$/.test(c));
    }

    function _parseTableAlignments(line) {
        return _parseTableRow(line).map(c => {
            const left = c.startsWith(':');
            const right = c.endsWith(':');
            if (left && right) return 'center';
            if (right) return 'right';
            return 'left';
        });
    }

    function _extractFencedCodeBlocks(rawSrc, stashBlock) {
        const lines = rawSrc.split('\n');
        const out = [];
        let inFence = false;
        let fenceChar = '';
        let fenceLen = 0;
        let fenceLang = '';
        let nestedDepth = 0;
        let codeLines = [];

        const emitFenceBlock = () => {
            const label = fenceLang || '代码';
            const cleanCode = codeLines.join('\n').replace(/\n$/, '');
            const lineCount = cleanCode ? cleanCode.split('\n').length : 0;
            out.push(stashBlock(
                `<div class="hub-ai-code-block">`
                + `<div class="hub-ai-code-head">`
                + `<button type="button" class="hub-ai-code-toggle-btn" onclick="toggleHubAiCodeBlock(this)" aria-expanded="true" title="收起代码块">`
                + `<span class="material-symbols-rounded hub-ai-code-chevron" aria-hidden="true">expand_more</span>`
                + `<span class="hub-ai-code-lang">${_safeEsc(label)}</span>`
                + `${lineCount > 0 ? `<span class="hub-ai-code-lines-meta">${lineCount} 行</span>` : ''}`
                + `</button>`
                + `<div class="hub-ai-code-head-actions">`
                + `<button type="button" class="hub-ai-code-copy-btn" onclick="copyHubAiCodeBlock(this)" title="复制代码" aria-label="复制代码">`
                + `<span class="material-symbols-rounded" aria-hidden="true">content_copy</span><span>复制</span>`
                + `</button></div></div>`
                + `<pre class="hub-ai-code-pre"><code>${_safeEsc(cleanCode)}</code></pre>`
                + `</div>`
            ).trim());
        };

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!inFence) {
                const openMatch = line.match(/^ {0,3}(`{3,}|~{3,})([^\n]*)$/);
                if (openMatch) {
                    const fChar = openMatch[1][0];
                    const info = openMatch[2].trim();
                    // CommonMark：反引号围栏的 info string 不能包含反引号（避免误把行内 ```code``` 当块级围栏）
                    if (fChar === '`' && info.includes('`')) {
                        out.push(line);
                        continue;
                    }
                    inFence = true;
                    fenceChar = fChar;
                    fenceLen = openMatch[1].length;
                    fenceLang = info.split(/\s+/)[0] || '';
                    nestedDepth = 0;
                    codeLines = [];
                    continue;
                }
                out.push(line);
            } else {
                const isMarkdownFence = fenceLang.toLowerCase() === 'markdown' || fenceLang.toLowerCase() === 'md';
                // 若在 markdown 示例代码块中遇到带语言标识的嵌套 ```lang，记录嵌套层级避免被内层 ``` 提前闭合
                if (isMarkdownFence) {
                    const innerOpen = line.match(/^ {0,3}(`{3,}|~{3,})([A-Za-z0-9_+#.-]+)\s*$/);
                    if (innerOpen && innerOpen[1][0] === fenceChar && innerOpen[1].length === fenceLen) {
                        nestedDepth++;
                        codeLines.push(line);
                        continue;
                    }
                }
                const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`);
                if (closeRe.test(line)) {
                    if (nestedDepth > 0) {
                        nestedDepth--;
                        codeLines.push(line);
                        continue;
                    }
                    emitFenceBlock();
                    inFence = false;
                    fenceChar = '';
                    fenceLen = 0;
                    fenceLang = '';
                    codeLines = [];
                    continue;
                }
                codeLines.push(line);
            }
        }

        // 流式传输中尚未闭合的尾部代码块也即时渲染
        if (inFence) {
            emitFenceBlock();
        }
        return out.join('\n');
    }

    window.renderHubAiSafeMarkdown = _renderSafeMarkdown;

    function _renderSafeMarkdown(rawText) {
        let src = String(rawText || '').replace(/\r\n/g, '\n').trim();
        if (!src) return '';

        const blocks = [];
        const stashBlock = (html) => {
            const idx = blocks.length;
            blocks.push(html);
            return `\n\uE002B${idx}\uE003\n`;
        };

        // 1. 按行解析 CommonMark 围栏代码块（修复嵌套代码块与行内三反引号误判）
        src = _extractFencedCodeBlocks(src, stashBlock);

        // 2. 提取块级 LaTeX（$$...$$ 与 \[...\]）
        src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stashBlock(_renderLatexToHtml(tex, true)));
        src = src.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => stashBlock(_renderLatexToHtml(tex, true)));

        const lines = src.split('\n');
        const htmlParts = [];
        let paraLines = [];
        let listStack = []; // [{ tag: 'ul'|'ol', indent: number }]

        const flushPara = () => {
            if (paraLines.length > 0) {
                htmlParts.push(`<p>${paraLines.map(_formatMarkdownInline).join('<br>')}</p>`);
                paraLines = [];
            }
        };
        const closeAllLists = () => {
            while (listStack.length > 0) {
                htmlParts.push(`</${listStack.pop().tag}>`);
            }
        };

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmed = line.trim();

            // 占位符块
            const blockMatch = trimmed.match(/^\uE002B(\d+)\uE003$/);
            if (blockMatch) {
                flushPara();
                closeAllLists();
                htmlParts.push(blocks[Number(blockMatch[1])] || '');
                continue;
            }

            // 空行
            if (!trimmed) {
                flushPara();
                closeAllLists();
                continue;
            }

            // 标题 # ~ ######
            const headingMatch = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*$/);
            if (headingMatch) {
                flushPara();
                closeAllLists();
                const level = headingMatch[1].length;
                htmlParts.push(`<h${level}>${_formatMarkdownInline(headingMatch[2])}</h${level}>`);
                continue;
            }

            // 分隔线 --- / *** / ___ 或 <hr>
            if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line) || /^\s*<hr\s*\/?>\s*$/i.test(line)) {
                flushPara();
                closeAllLists();
                htmlParts.push('<hr class="hub-ai-md-hr">');
                continue;
            }

            // 引用块 > ...
            if (/^\s*>\s?/.test(line)) {
                flushPara();
                closeAllLists();
                const quoteLines = [];
                while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                    quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
                    i++;
                }
                i--;
                htmlParts.push(`<blockquote class="hub-ai-md-quote">${_renderSafeMarkdown(quoteLines.join('\n'))}</blockquote>`);
                continue;
            }

            // GFM 表格（表头行 + 分隔行）
            if (trimmed.includes('|') && i + 1 < lines.length && _isTableSeparatorLine(lines[i + 1])) {
                flushPara();
                closeAllLists();
                const headers = _parseTableRow(line);
                const aligns = _parseTableAlignments(lines[i + 1]);
                i += 2;
                const bodyRows = [];
                while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !/^\uE002B\d+\uE003$/.test(lines[i].trim())) {
                    bodyRows.push(_parseTableRow(lines[i]));
                    i++;
                }
                i--;
                const headHtml = headers.map((h, idx) => {
                    const align = aligns[idx] || 'left';
                    return `<th style="text-align:${align}">${_formatMarkdownInline(h)}</th>`;
                }).join('');
                const bodyHtml = bodyRows.map(row => {
                    const tds = headers.map((_, idx) => {
                        const align = aligns[idx] || 'left';
                        return `<td style="text-align:${align}">${_formatMarkdownInline(row[idx] || '')}</td>`;
                    }).join('');
                    return `<tr>${tds}</tr>`;
                }).join('');
                htmlParts.push(`<div class="hub-ai-table-wrap"><table class="hub-ai-md-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`);
                continue;
            }

            // 列表（支持嵌套、有序编号保留与任务复选框）
            const ulMatch = line.match(/^(\s*)[-*+•]\s+(.+)$/);
            const olMatch = line.match(/^(\s*)(\d+)[.、)]\s+(.+)$/);
            if (ulMatch || olMatch) {
                flushPara();
                const indent = (ulMatch ? ulMatch[1] : olMatch[1]).replace(/\t/g, '  ').length;
                const tag = ulMatch ? 'ul' : 'ol';
                const startNum = olMatch ? (parseInt(olMatch[2], 10) || 1) : 1;
                const itemText = ulMatch ? ulMatch[2] : olMatch[3];
                const openListTag = (tag === 'ol' && startNum !== 1) ? `<ol start="${startNum}">` : `<${tag}>`;

                while (listStack.length > 0 && indent < listStack[listStack.length - 1].indent) {
                    htmlParts.push(`</${listStack.pop().tag}>`);
                }
                if (listStack.length === 0 || indent > listStack[listStack.length - 1].indent) {
                    listStack.push({ tag, indent });
                    htmlParts.push(openListTag);
                } else if (listStack[listStack.length - 1].tag !== tag) {
                    htmlParts.push(`</${listStack.pop().tag}>`);
                    listStack.push({ tag, indent });
                    htmlParts.push(openListTag);
                }

                const taskMatch = ulMatch ? itemText.match(/^\[([ xX])\]\s+(.+)$/) : null;
                if (taskMatch) {
                    const checked = taskMatch[1].toLowerCase() === 'x';
                    htmlParts.push(`<li class="hub-ai-md-task"><span class="hub-ai-md-task-box ${checked ? 'is-checked' : ''}" aria-hidden="true">${checked ? '✓' : ''}</span>${_formatMarkdownInline(taskMatch[2])}</li>`);
                } else {
                    htmlParts.push(`<li>${_formatMarkdownInline(itemText)}</li>`);
                }
                continue;
            }

            // 普通段落
            closeAllLists();
            paraLines.push(line);
        }

        flushPara();
        closeAllLists();

        return htmlParts.join('').replace(/\uE002B(\d+)\uE003/g, (_, idx) => blocks[Number(idx)] || '');
    }

    function _loadSavedHubAiModel() {
        try {
            const val = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem('vocab_hub_ai_model') || localStorage.getItem('vocab_hub_ai_model') || '')
                : (localStorage.getItem('vocab_hub_ai_model') || '');
            return String(val || '').trim();
        } catch (e) {
            return '';
        }
    }

    function _saveHubAiModel(val) {
        if (!val) return;
        try {
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_model', val);
            }
            localStorage.setItem('vocab_hub_ai_model', val);
        } catch (e) { }
    }

    function _resolveModelValueByAny(ref) {
        if (!ref) return '';
        const s = String(ref).trim();
        if (!s) return '';
        const hit = HUB_AI_MODELS.find(m => m.value === s || m.badgeLabel === s || m.label === s);
        return hit ? hit.value : '';
    }

    function _resolveSessionLastModel(session) {
        if (!session) return '';
        if (session.lastModel) {
            const direct = _resolveModelValueByAny(session.lastModel);
            if (direct) return direct;
        }
        const msgs = Array.isArray(session.messages) ? session.messages : [];
        for (let i = msgs.length - 1; i >= 0; i--) {
            const m = msgs[i];
            if (m && m.role === 'assistant') {
                const val = _resolveModelValueByAny(m.model || m.modelLabel);
                if (val) return val;
            }
        }
        return '';
    }

    function _resolvePreferredModelForContext(session, allowed) {
        const list = Array.isArray(allowed) && allowed.length > 0 ? allowed : _getAllowedModels();
        if (session) {
            const sessionModel = _resolveSessionLastModel(session);
            if (sessionModel && list.some(m => m.value === sessionModel)) {
                return sessionModel;
            }
        }
        const savedModel = _loadSavedHubAiModel();
        if (savedModel && list.some(m => m.value === savedModel)) {
            return savedModel;
        }
        if (list.some(m => m.value === 'glm-4.7-flash')) {
            return 'glm-4.7-flash';
        }
        return list[0].value;
    }

    function _applyModelForContext(session) {
        const allowed = _getAllowedModels();
        hubAiSelectedModel = _resolvePreferredModelForContext(session, allowed);
        _ensureModelSelect({ forceSync: true });
    }

    function _resolveSessionModeAndModel(session) {
        if (!session) return { mode: null, model: '' };
        const msgs = Array.isArray(session.messages) ? session.messages : [];
        let lastAssistant = null;
        for (let i = msgs.length - 1; i >= 0; i--) {
            if (msgs[i] && msgs[i].role === 'assistant') {
                lastAssistant = msgs[i];
                break;
            }
        }
        let mode = null;
        if (session.lastMode && ['image', 'wordtrace', 'translate', 'search', 'chat', 'dictate', 'live_dialog'].includes(session.lastMode)) {
            mode = session.lastMode;
        } else if (lastAssistant) {
            if (lastAssistant.isImageTask || lastAssistant.imageId || lastAssistant.model === HUB_AI_IMAGE_MODEL_ID) {
                mode = 'image';
            } else if (lastAssistant.dictateMode) {
                mode = 'dictate';
            } else if (lastAssistant.liveDialogMode) {
                mode = 'live_dialog';
            } else if (lastAssistant.translateMode) {
                mode = 'translate';
            } else if (lastAssistant.wordtraceMode) {
                mode = 'wordtrace';
            } else if (lastAssistant.searched) {
                mode = 'search';
            } else {
                mode = 'chat';
            }
        }
        const model = mode === 'image' ? HUB_AI_IMAGE_MODEL_ID : _resolveSessionLastModel(session);
        return { mode, model, lastAssistant };
    }

    function _applySessionContext(session) {
        const allowed = _getAllowedModels();
        if (!session) {
            hubAiDictateEnabled = false;
            hubAiLiveEnabled = false;
            hubAiSelectedModel = _resolvePreferredModelForContext(null, allowed);
            _ensureModelSelect({ forceSync: true });
            return;
        }
        const ctx = _resolveSessionModeAndModel(session);
        if (ctx.mode === 'dictate') {
            hubAiDictateEnabled = true;
            hubAiLiveEnabled = false;
            hubAiImageModeEnabled = false;
            hubAiSearchEnabled = false;
            hubAiTranslateEnabled = false;
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (session.lastModel && HUB_AI_DICTATE_MODELS.some(m => m.value === session.lastModel)) {
                hubAiDictateModel = session.lastModel;
            }
            if (window.HubAiStudio && typeof window.HubAiStudio.loadDictateHistorySession === 'function') {
                window.HubAiStudio.loadDictateHistorySession(session);
            } else {
                window.__pendingHubAiStudioSession = { mode: 'dictate', session };
            }
            _ensureModelSelect({ forceSync: true });
            return;
        }
        if (ctx.mode === 'live_dialog') {
            hubAiLiveEnabled = true;
            hubAiDictateEnabled = false;
            hubAiImageModeEnabled = false;
            hubAiSearchEnabled = false;
            hubAiTranslateEnabled = false;
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (session.lastModel && HUB_AI_LIVE_MODELS.some(m => m.value === session.lastModel)) {
                hubAiLiveModel = session.lastModel;
            }
            if (window.HubAiStudio && typeof window.HubAiStudio.loadLiveDialogHistorySession === 'function') {
                window.HubAiStudio.loadLiveDialogHistorySession(session);
            } else {
                window.__pendingHubAiStudioSession = { mode: 'live_dialog', session };
            }
            _ensureModelSelect({ forceSync: true });
            return;
        }
        hubAiDictateEnabled = false;
        hubAiLiveEnabled = false;
        if (ctx.mode === 'image') {
            hubAiImageModeEnabled = true;
            hubAiSearchEnabled = false;
            hubAiTranslateEnabled = false;
            _convertHubAiInputLinksToPlainText();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            const ratio = session.lastImageRatio || (ctx.lastAssistant && ctx.lastAssistant.imageRatio);
            if (ratio && HUB_AI_IMAGE_RATIOS.some(r => r.value === ratio)) {
                hubAiImageRatio = ratio;
            }
            const size = session.lastImageSize || (ctx.lastAssistant && ctx.lastAssistant.imageSize);
            if (size && HUB_AI_IMAGE_SIZES.some(s => s.value === size)) {
                hubAiImageSize = size;
            }
            const bg = session.lastImageBackground || (ctx.lastAssistant && ctx.lastAssistant.imageBackground);
            if (bg && ['auto', 'opaque', 'transparent'].includes(bg)) {
                hubAiImageBackground = bg;
            }
            if (typeof session.lastImageWebSearch === 'boolean') {
                hubAiImageWebSearch = session.lastImageWebSearch;
            }
            if (typeof session.lastImageImgSearch === 'boolean') {
                hubAiImageImgSearch = session.lastImageImgSearch;
            }
            _ensureModelSelect({ forceSync: true });
            return;
        }
        if (ctx.mode) {
            hubAiImageModeEnabled = false;
            const resolvedModel = (ctx.model && allowed.some(m => m.value === ctx.model))
                ? ctx.model
                : _resolvePreferredModelForContext(session, allowed);
            hubAiSelectedModel = resolvedModel;
            const activeModelDef = _getActiveModelDef();
            if (ctx.mode === 'translate') {
                hubAiTranslateEnabled = true;
                hubAiSearchEnabled = false;
                const trLang = session.lastTranslateLang || (ctx.lastAssistant && ctx.lastAssistant.translateTargetLang);
                if (trLang && HUB_AI_TRANSLATE_LANGS.some(l => l.value === trLang)) {
                    hubAiTranslateLang = trLang;
                }
                const trFmt = session.lastTranslateFormat || (ctx.lastAssistant && ctx.lastAssistant.translateOutputFormat);
                if (trFmt === 'only' || trFmt === 'bilingual' || trFmt === 'table') {
                    hubAiTranslateFormat = trFmt;
                }
                _closeHubAiMentionPopover();
                _closeHubAiLinkEditor();
                if (_isZhEnTranslateLang(hubAiTranslateLang) && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
                    window.AiKbManager.ensureLoaded().catch(() => { });
                }
            } else if (ctx.mode === 'wordtrace') {
                hubAiTranslateEnabled = false;
                hubAiSearchEnabled = false;
                if (window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
                    window.AiKbManager.ensureLoaded().catch(() => { });
                }
            } else if (ctx.mode === 'search' && _modelSupportsSearch(activeModelDef)) {
                hubAiSearchEnabled = true;
                hubAiTranslateEnabled = false;
                _convertHubAiInputLinksToPlainText();
                _closeHubAiMentionPopover();
                _closeHubAiLinkEditor();
            } else {
                hubAiSearchEnabled = false;
                hubAiTranslateEnabled = false;
                _closeHubAiMentionPopover();
                _closeHubAiLinkEditor();
            }
            _ensureModelSelect({ forceSync: true });
            return;
        }
        _applyModelForContext(session);
    }

    function _closeAllHubAiMenus(restoreFocusTo = null) {
        const prev = hubAiOpenMenu;
        hubAiOpenMenu = null;
        hubAiThinkingSubmenuOpen = false;
        const modelWrap = document.getElementById('hub-ai-model-wrap');
        const thinkWrap = document.getElementById('hub-ai-thinking-wrap');
        const moreWrap = document.getElementById('hub-ai-img-more-wrap');
        const trLangWrap = document.getElementById('hub-ai-tr-lang-wrap');
        const trFmtWrap = document.getElementById('hub-ai-tr-format-wrap');
        const ttsSettingsWrap = document.getElementById('hub-ai-tts-settings-wrap');
        const usageWrap = document.getElementById('hub-ai-usage-wrap');
        const attachWrap = document.getElementById('hub-ai-attach-wrap');
        if (modelWrap) {
            modelWrap.classList.remove('is-open');
            const trig = modelWrap.querySelector('#hub-ai-model-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (thinkWrap) {
            thinkWrap.classList.remove('is-open', 'is-submenu-open');
            const trig = thinkWrap.querySelector('#btn-hub-ai-thinking-menu');
            if (trig) trig.setAttribute('aria-expanded', 'false');
            const subTrig = thinkWrap.querySelector('#hub-ai-thinking-sub-trigger');
            if (subTrig) subTrig.setAttribute('aria-expanded', 'false');
        }
        if (moreWrap) {
            moreWrap.classList.remove('is-open');
            const trig = moreWrap.querySelector('#hub-ai-img-more-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (trLangWrap) {
            trLangWrap.classList.remove('is-open');
            const trig = trLangWrap.querySelector('#hub-ai-tr-lang-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (trFmtWrap) {
            trFmtWrap.classList.remove('is-open');
            const trig = trFmtWrap.querySelector('#hub-ai-tr-format-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (ttsSettingsWrap) {
            ttsSettingsWrap.classList.remove('is-open');
            const trig = ttsSettingsWrap.querySelector('#btn-hub-ai-tts-settings');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (usageWrap) {
            usageWrap.classList.remove('is-open');
            const trig = usageWrap.querySelector('#btn-hub-ai-usage');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (attachWrap) {
            attachWrap.classList.remove('is-open');
            const trig = attachWrap.querySelector('#btn-hub-ai-attach');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (restoreFocusTo && typeof restoreFocusTo.focus === 'function') {
            try { restoreFocusTo.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'thinking' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('btn-hub-ai-thinking-menu');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'model' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-model-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'img-more' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-img-more-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'tr-lang' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-tr-lang-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'tr-format' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-tr-format-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'tts-settings' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('btn-hub-ai-tts-settings');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'attach' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('btn-hub-ai-attach');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        }
    }

    function _jumpToLoginFromAi() {
        _closeAllHubAiMenus();
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        window.__authReturnMeSubview = null;
        if (typeof switchView === 'function') {
            switchView('view-auth');
        }
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            if (typeof switchLocalAuthTab === 'function') switchLocalAuthTab('login');
        } else if (typeof switchAuthTab === 'function') {
            switchAuthTab('login');
        }
    }
    window.jumpToLoginFromAi = _jumpToLoginFromAi;

    function _syncHubAiMenuPosition(menuEl, triggerEl) {
        if (!menuEl || !triggerEl) return;
        menuEl.style.left = '';
        menuEl.style.right = '';
        const isScrollableMenu = !menuEl.classList.contains('hub-ai-thinking-menu');
        if (isScrollableMenu) {
            const trigRect = triggerEl.getBoundingClientRect();
            const topbar = document.querySelector('.hub-ai-chat-topbar');
            const topSafe = topbar ? Math.max(56, Math.ceil(topbar.getBoundingClientRect().bottom) + 6) : 64;
            const availHeight = Math.max(120, Math.floor(trigRect.top - topSafe - 8));
            menuEl.style.maxHeight = `${Math.min(340, availHeight)}px`;
        }
        requestAnimationFrame(() => {
            if (!menuEl.offsetParent) return;
            const rect = menuEl.getBoundingClientRect();
            const vw = window.innerWidth || document.documentElement.clientWidth || 375;
            const margin = 10;
            if (rect.right > vw - margin) {
                menuEl.style.left = 'auto';
                menuEl.style.right = '0';
            } else if (rect.left < margin) {
                menuEl.style.left = '0';
                menuEl.style.right = 'auto';
            }
            if (isScrollableMenu) {
                const selectedEl = menuEl.querySelector('.hub-ai-menu-item.is-selected');
                if (selectedEl && typeof selectedEl.scrollIntoView === 'function') {
                    selectedEl.scrollIntoView({ block: 'nearest' });
                }
            }
        });
    }

    function _getActiveTranslateModelDef() {
        const found = HUB_AI_TRANSLATE_MODELS.find(m => m.value === hubAiTranslateModel) || HUB_AI_TRANSLATE_MODELS[0];
        if (found && !_canRoleUseModel(found)) {
            return HUB_AI_TRANSLATE_MODELS[0];
        }
        return found;
    }

    function _getActiveDictateModelDef() {
        return HUB_AI_DICTATE_MODELS.find(m => m.value === hubAiDictateModel) || HUB_AI_DICTATE_MODELS[0];
    }

    function _getActiveLiveModelDef() {
        return HUB_AI_LIVE_MODELS.find(m => m.value === hubAiLiveModel) || HUB_AI_LIVE_MODELS[0];
    }

    function _isLiveTranslateModelActive() {
        if (!hubAiTranslateEnabled) return false;
        const m = _getActiveTranslateModelDef();
        return Boolean(m && m.trKind === 'live_s2s');
    }

    function _syncHubAiStudioStage() {
        if (typeof window === 'undefined' || !window.HubAiStudio || typeof window.HubAiStudio.syncStage !== 'function') return;
        if (hubAiDictateEnabled) {
            window.HubAiStudio.syncStage({ mode: 'dictate', model: hubAiDictateModel });
        } else if (hubAiLiveEnabled) {
            window.HubAiStudio.syncStage({ mode: 'live_dialog', model: hubAiLiveModel });
        } else if (_isLiveTranslateModelActive()) {
            window.HubAiStudio.syncStage({ mode: 'live_translate', model: hubAiTranslateModel, translateLang: hubAiTranslateLang });
        } else {
            window.HubAiStudio.syncStage({ mode: null });
        }
    }

    function _ensureModelSelect({ forceSync = false } = {}) {
        const wrap = document.getElementById('hub-ai-model-wrap');
        if (!wrap) return;
        const isGuest = _getUserKey() === 'guest';
        const authorized = _isAuthorizedPaidAi();
        const tier = isGuest ? 'guest' : (authorized ? 'auth' : 'free');
        const allowed = _getAllowedModels();
        const prevTier = wrap.dataset.authTier || '';
        const prevModeKey = wrap.dataset.modeKey || '';

        if (prevTier !== tier) {
            hubAiSelectedModel = _resolvePreferredModelForContext(_getActiveSession(), allowed);
        } else if (!allowed.some(m => m.value === hubAiSelectedModel)) {
            hubAiSelectedModel = _resolvePreferredModelForContext(_getActiveSession(), allowed);
        }

        const modeKey = hubAiImageModeEnabled
            ? 'image'
            : (hubAiDictateEnabled
                ? 'dictate'
                : (hubAiLiveEnabled ? 'live' : (hubAiTranslateEnabled ? 'translate' : 'chat')));

        const activeVal = modeKey === 'image'
            ? HUB_AI_IMAGE_MODEL_ID
            : (modeKey === 'dictate'
                ? _getActiveDictateModelDef().value
                : (modeKey === 'live'
                    ? _getActiveLiveModelDef().value
                    : (modeKey === 'translate' ? _getActiveTranslateModelDef().value : hubAiSelectedModel)));

        if (!forceSync
            && wrap.dataset.rendered === '1'
            && prevTier === tier
            && prevModeKey === modeKey
            && wrap.dataset.selectedModel === activeVal) {
            return;
        }

        const userRole = _getHubAiUserRole();
        const buildModelItemsHtml = (list, selectedVal) => list.map(m => {
            const selected = m.value === selectedVal;
            const rt = _getHubAiModelRuntimeState(m);
            const isDisabledModel = Boolean(rt.isDisabled);
            const canUse = _canRoleUseModel(m, userRole);
            const reqTier = m.accessTier || (m.free ? 'guest' : 'pro');
            const needsLogin = !isDisabledModel && !canUse && userRole === 'guest' && reqTier === 'user';
            const needsPro = !isDisabledModel && !canUse && reqTier === 'pro';
            let badgeHtml = '';
            if (isDisabledModel) {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-disabled-hint">已限额</span>';
            } else if (needsLogin) {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-login-hint">登录</span>';
            } else if (needsPro) {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-locked-hint">Pro</span>';
            } else if (m.free) {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-free">免费</span>';
            } else if (m.isGoogleFreeFirst && rt.isChecking) {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-checking">检测中</span>';
            } else if (m.isGoogleFreeFirst && rt.isFree) {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-free">免费层</span>';
            } else if (m.isGoogleFreeFirst) {
                badgeHtml = `<span class="hub-ai-menu-meta-text ${rt.isPeak ? 'is-peak' : 'is-offpeak'}">付费层·${rt.isPeak ? '峰' : '谷'}</span>`;
            } else if (m.hasPeakPricing) {
                badgeHtml = `<span class="hub-ai-menu-meta-text ${rt.isPeak ? 'is-peak' : 'is-offpeak'}">${_safeEsc(rt.periodLabel)}</span>`;
            } else {
                badgeHtml = '<span class="hub-ai-menu-meta-text is-paid-flat">按量</span>';
            }
            return `
                <button
                    type="button"
                    class="hub-ai-menu-item ${selected ? 'is-selected' : ''} ${needsLogin ? 'is-guest-locked' : ''} ${isDisabledModel ? 'is-model-disabled' : ''}"
                    role="menuitemradio"
                    aria-checked="${selected ? 'true' : 'false'}"
                    ${isDisabledModel ? 'aria-disabled="true"' : ''}
                    data-model-value="${_safeEsc(m.value)}"
                    onclick="handleHubAiModelChange('${_safeEsc(m.value)}')"
                >
                    <span class="hub-ai-menu-item-main">
                        <span class="hub-ai-menu-item-top">
                            <span class="hub-ai-menu-item-title">${_safeEsc(m.badgeLabel || m.label)}</span>
                            ${badgeHtml}
                        </span>
                    </span>
                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                </button>
            `;
        }).join('');

        let triggerText = '';
        let menuItemsHtml = '';
        if (modeKey === 'image') {
            triggerText = HUB_AI_IMAGE_MODEL_LABEL;
            const imgRt = _getHubAiModelRuntimeState({ value: HUB_AI_IMAGE_MODEL_ID, accessTier: 'pro', isGoogleFreeFirst: false, hasPeakPricing: true });
            const isImgDisabled = Boolean(imgRt.isDisabled);
            const canUseImg = userRole === 'pro';
            const selected = !isImgDisabled && canUseImg;
            const badgeHtml = isImgDisabled
                ? '<span class="hub-ai-menu-meta-text is-disabled-hint">已限额</span>'
                : (!canUseImg
                    ? '<span class="hub-ai-menu-meta-text is-locked-hint">Pro</span>'
                    : `<span class="hub-ai-menu-meta-text ${imgRt.isPeak ? 'is-peak' : 'is-offpeak'}">${_safeEsc(imgRt.periodLabel || (imgRt.isPeak ? '峰时' : '谷时'))}</span>`);
            menuItemsHtml = `
                <button
                    type="button"
                    class="hub-ai-menu-item ${selected ? 'is-selected' : ''} ${!canUseImg ? 'is-guest-locked' : ''} ${isImgDisabled ? 'is-model-disabled' : ''}"
                    role="menuitemradio"
                    aria-checked="${selected ? 'true' : 'false'}"
                    ${isImgDisabled ? 'aria-disabled="true"' : ''}
                    data-model-value="${_safeEsc(HUB_AI_IMAGE_MODEL_ID)}"
                    onclick="handleHubAiModelChange('${_safeEsc(HUB_AI_IMAGE_MODEL_ID)}')"
                >
                    <span class="hub-ai-menu-item-main">
                        <span class="hub-ai-menu-item-top">
                            <span class="hub-ai-menu-item-title">${_safeEsc(HUB_AI_IMAGE_MODEL_LABEL)}</span>
                            ${badgeHtml}
                        </span>
                    </span>
                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                </button>
            `;
        } else if (modeKey === 'translate') {
            const trDef = _getActiveTranslateModelDef();
            triggerText = trDef.badgeLabel || trDef.label;
            menuItemsHtml = buildModelItemsHtml(HUB_AI_TRANSLATE_MODELS, trDef.value);
        } else if (modeKey === 'dictate') {
            const dDef = _getActiveDictateModelDef();
            triggerText = dDef.badgeLabel || dDef.label;
            menuItemsHtml = buildModelItemsHtml(HUB_AI_DICTATE_MODELS, dDef.value);
        } else if (modeKey === 'live') {
            const lDef = _getActiveLiveModelDef();
            triggerText = lDef.badgeLabel || lDef.label;
            menuItemsHtml = buildModelItemsHtml(HUB_AI_LIVE_MODELS, lDef.value);
        } else {
            const activeDef = _getActiveModelDef();
            triggerText = activeDef.badgeLabel || activeDef.label;
            menuItemsHtml = buildModelItemsHtml(HUB_AI_MODELS, hubAiSelectedModel);
        }

        const isOpen = hubAiOpenMenu === 'model';
        wrap.classList.toggle('is-open', isOpen);
        wrap.innerHTML = `
            <button
                type="button"
                id="hub-ai-model-trigger"
                class="hub-ai-menu-trigger hub-ai-model-trigger"
                aria-haspopup="menu"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                aria-controls="hub-ai-model-menu"
                onclick="toggleHubAiModelMenu(event)"
                title="${_safeEsc(triggerText)}"
            >
                <span class="hub-ai-menu-trigger-label">${_safeEsc(triggerText)}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-model-menu" class="hub-ai-menu hub-ai-menu-end" role="menu" aria-labelledby="hub-ai-model-trigger" onclick="event.stopPropagation()">
                ${menuItemsHtml}
            </div>
        `;
        wrap.dataset.rendered = '1';
        wrap.dataset.authTier = tier;
        wrap.dataset.modeKey = modeKey;
        wrap.dataset.selectedModel = activeVal;
    }

    function toggleHubAiModelMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-model-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'model';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'model';
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#hub-ai-model-trigger');
            const menu = wrap.querySelector('#hub-ai-model-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
            void _refreshHubAiModelStatuses({ minIntervalMs: 5000 });
        }
    }
    window.toggleHubAiModelMenu = toggleHubAiModelMenu;

    function handleHubAiModelChange(val) {
        const userRole = _getHubAiUserRole();
        const _checkModelAccess = (modelDef, rt) => {
            if (rt.isDisabled) {
                _closeAllHubAiMenus();
                if (typeof showToast === 'function') showToast(modelDef.freeTierOnly ? '免费层已达限额，暂不可用' : `${modelDef.badgeLabel || modelDef.label} 已限额，暂不可用`);
                return false;
            }
            if (!_canRoleUseModel(modelDef, userRole)) {
                const reqTier = modelDef.accessTier || (modelDef.free ? 'guest' : 'pro');
                if (userRole === 'guest' && reqTier === 'user') {
                    _jumpToLoginFromAi();
                    return false;
                }
                _closeAllHubAiMenus();
                if (typeof showToast === 'function') showToast('仅限授权 Pro 会员');
                return false;
            }
            return true;
        };
        const _maybeNotifyPaidTier = (modelDef, rt) => {
            if (userRole === 'pro' && modelDef && modelDef.isGoogleFreeFirst && rt && rt.tier === 'paid' && typeof showToast === 'function') {
                showToast('免费层已用完，已切付费层（消耗增加）');
            }
        };
        if (val === HUB_AI_IMAGE_MODEL_ID) {
            const imgDef = { value: HUB_AI_IMAGE_MODEL_ID, label: HUB_AI_IMAGE_MODEL_LABEL, badgeLabel: HUB_AI_IMAGE_MODEL_LABEL, accessTier: 'pro', isGoogleFreeFirst: false, hasPeakPricing: true };
            const imgRt = _getHubAiModelRuntimeState(imgDef);
            if (!_checkModelAccess(imgDef, imgRt)) return;
            _closeAllHubAiMenus();
            return;
        }
        if (hubAiTranslateEnabled) {
            const trTarget = HUB_AI_TRANSLATE_MODELS.find(m => m.value === val);
            if (!trTarget) { _closeAllHubAiMenus(); return; }
            const trRt = _getHubAiModelRuntimeState(trTarget);
            if (!_checkModelAccess(trTarget, trRt)) return;
            _maybeNotifyPaidTier(trTarget, trRt);
            hubAiTranslateModel = trTarget.value;
            try { localStorage.setItem('vocab_hub_ai_translate_model', hubAiTranslateModel); } catch (e) { }
            _closeAllHubAiMenus();
            _ensureModelSelect({ forceSync: true });
            _updateComposerMetaUI();
            return;
        }
        if (hubAiDictateEnabled) {
            const dTarget = HUB_AI_DICTATE_MODELS.find(m => m.value === val);
            if (!dTarget) { _closeAllHubAiMenus(); return; }
            const dRt = _getHubAiModelRuntimeState(dTarget);
            if (!_checkModelAccess(dTarget, dRt)) return;
            _maybeNotifyPaidTier(dTarget, dRt);
            hubAiDictateModel = dTarget.value;
            _closeAllHubAiMenus();
            _ensureModelSelect({ forceSync: true });
            _updateComposerMetaUI();
            return;
        }
        if (hubAiLiveEnabled) {
            const lTarget = HUB_AI_LIVE_MODELS.find(m => m.value === val);
            if (!lTarget) { _closeAllHubAiMenus(); return; }
            const lRt = _getHubAiModelRuntimeState(lTarget);
            if (!_checkModelAccess(lTarget, lRt)) return;
            _maybeNotifyPaidTier(lTarget, lRt);
            hubAiLiveModel = lTarget.value;
            _closeAllHubAiMenus();
            _ensureModelSelect({ forceSync: true });
            _updateComposerMetaUI();
            return;
        }
        const targetModel = HUB_AI_MODELS.find(m => m.value === val);
        if (!targetModel) {
            _closeAllHubAiMenus();
            return;
        }
        const targetRt = _getHubAiModelRuntimeState(targetModel);
        if (!_checkModelAccess(targetModel, targetRt)) return;
        _maybeNotifyPaidTier(targetModel, targetRt);
        if (hubAiImageModeEnabled) {
            hubAiImageModeEnabled = false;
            _persistHubAiImagePref();
        }
        hubAiSelectedModel = targetModel.value;
        if (!_modelSupportsSearch(targetModel) && hubAiSearchEnabled) {
            hubAiSearchEnabled = false;
        }
        _saveHubAiModel(hubAiSelectedModel);
        _closeAllHubAiMenus();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
    }
    window.handleHubAiModelChange = handleHubAiModelChange;

    function _persistHubAiThinkingPrefs() {
        try {
            const enabledVal = hubAiThinkingEnabled ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_thinking', enabledVal);
                SafeStorage.setItem('vocab_hub_ai_thinking_effort', hubAiThinkingEffort || 'medium');
            }
            localStorage.setItem('vocab_hub_ai_thinking', enabledVal);
            localStorage.setItem('vocab_hub_ai_thinking_effort', hubAiThinkingEffort || 'medium');
        } catch (e) { }
    }

    function _getEffectiveThinkingModelDef() {
        return hubAiImageModeEnabled ? HUB_AI_IMAGE_THINKING_SPEC : _getActiveModelDef();
    }

    function _renderThinkingMenu() {
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap) return;
        const activeModel = _getEffectiveThinkingModelDef();
        const supportsThinking = !hubAiTranslateEnabled && !hubAiDictateEnabled && !hubAiLiveEnabled && _modelSupportsThinking(activeModel);
        if (!supportsThinking) {
            wrap.style.display = 'none';
            wrap.classList.remove('is-open', 'is-submenu-open');
            if (hubAiOpenMenu === 'thinking') {
                hubAiOpenMenu = null;
                hubAiThinkingSubmenuOpen = false;
            }
            return;
        }

        wrap.style.display = 'inline-flex';
        const efforts = _getModelThinkingEfforts(activeModel);
        const hasEfforts = efforts.length > 0;
        const effectiveEffort = hasEfforts ? _resolveEffectiveThinkingEffort(activeModel) : '';
        const effortMeta = effectiveEffort ? HUB_AI_EFFORT_META[effectiveEffort] : null;

        const isThinking = Boolean(hubAiThinkingEnabled);
        const triggerIcon = isThinking ? 'lightbulb' : 'bolt';
        const triggerLabelHtml = isThinking
            ? (effortMeta
                ? `<span>思考</span><span class="hub-ai-trigger-effort">${_safeEsc(effortMeta.short)}</span>`
                : '思考')
            : '快速';
        const isOpen = hubAiOpenMenu === 'thinking';
        const isSubOpen = Boolean(isOpen && hasEfforts && hubAiThinkingSubmenuOpen);

        wrap.classList.toggle('is-open', isOpen);
        wrap.classList.toggle('is-submenu-open', isSubOpen);

        const thinkingItemHtml = hasEfforts
            ? `
                <div class="hub-ai-submenu-anchor" onmouseenter="hoverHubAiThinkingSubmenu(true)" onmouseleave="hoverHubAiThinkingSubmenu(false)">
                    <button
                        type="button"
                        id="hub-ai-thinking-sub-trigger"
                        class="hub-ai-menu-item hub-ai-submenu-trigger ${isThinking ? 'is-selected' : ''}"
                        role="menuitem"
                        aria-haspopup="menu"
                        aria-expanded="${isSubOpen ? 'true' : 'false'}"
                        aria-controls="hub-ai-thinking-submenu"
                        onclick="toggleHubAiThinkingSubmenu(event)"
                    >
                        <span class="hub-ai-menu-item-leading material-symbols-rounded" aria-hidden="true">lightbulb</span>
                        <span class="hub-ai-menu-item-main">
                            <span class="hub-ai-menu-item-title">思考</span>
                            ${isThinking && effortMeta ? `<span class="hub-ai-menu-meta-text">${_safeEsc(effortMeta.short)}</span>` : ''}
                        </span>
                        <span class="material-symbols-rounded hub-ai-submenu-arrow" aria-hidden="true">chevron_right</span>
                    </button>
                    <div id="hub-ai-thinking-submenu" class="hub-ai-menu hub-ai-submenu" role="menu" aria-labelledby="hub-ai-thinking-sub-trigger" onclick="event.stopPropagation()">
                        <div class="hub-ai-menu-section-label">思考强度</div>
                        ${efforts.map(level => {
                            const meta = HUB_AI_EFFORT_META[level] || { label: level };
                            const selected = isThinking && effectiveEffort === level;
                            return `
                                <button
                                    type="button"
                                    class="hub-ai-menu-item ${selected ? 'is-selected' : ''}"
                                    role="menuitemradio"
                                    aria-checked="${selected ? 'true' : 'false'}"
                                    data-effort="${_safeEsc(level)}"
                                    onclick="selectHubAiThinkingMode(true, '${_safeEsc(level)}')"
                                >
                                    <span class="hub-ai-menu-item-main">
                                        <span class="hub-ai-menu-item-title">${_safeEsc(meta.label)}</span>
                                        <span class="hub-ai-menu-item-en">${_safeEsc(level)}</span>
                                    </span>
                                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>
            `
            : `
                <button
                    type="button"
                    class="hub-ai-menu-item ${isThinking ? 'is-selected' : ''}"
                    role="menuitemradio"
                    aria-checked="${isThinking ? 'true' : 'false'}"
                    onclick="selectHubAiThinkingMode(true, '')"
                >
                    <span class="hub-ai-menu-item-leading material-symbols-rounded" aria-hidden="true">lightbulb</span>
                    <span class="hub-ai-menu-item-main">
                        <span class="hub-ai-menu-item-title">思考</span>
                    </span>
                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${isThinking ? 'check' : ''}</span>
                </button>
            `;

        wrap.innerHTML = `
            <button
                type="button"
                id="btn-hub-ai-thinking-menu"
                class="hub-ai-menu-trigger hub-ai-thinking-trigger ${isThinking ? 'is-active' : ''}"
                aria-haspopup="menu"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                aria-controls="hub-ai-thinking-menu"
                onclick="toggleHubAiThinkingMenu(event)"
                title="${isThinking ? `思考模式${effortMeta ? `（${effortMeta.label}）` : ''}` : '快速模式'}"
            >
                <span class="material-symbols-rounded hub-ai-thinking-trigger-icon" aria-hidden="true">${triggerIcon}</span>
                <span class="hub-ai-menu-trigger-label">${triggerLabelHtml}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-thinking-menu" class="hub-ai-menu hub-ai-menu-start hub-ai-thinking-menu" role="menu" aria-labelledby="btn-hub-ai-thinking-menu" onclick="event.stopPropagation()">
                <button
                    type="button"
                    class="hub-ai-menu-item ${!isThinking ? 'is-selected' : ''}"
                    role="menuitemradio"
                    aria-checked="${!isThinking ? 'true' : 'false'}"
                    onclick="selectHubAiThinkingMode(false, '')"
                >
                    <span class="hub-ai-menu-item-leading material-symbols-rounded" aria-hidden="true">bolt</span>
                    <span class="hub-ai-menu-item-main">
                        <span class="hub-ai-menu-item-title">快速</span>
                    </span>
                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${!isThinking ? 'check' : ''}</span>
                </button>
                ${thinkingItemHtml}
            </div>
        `;
    }

    function toggleHubAiThinkingMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'thinking';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'thinking';
            hubAiThinkingSubmenuOpen = false;
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#btn-hub-ai-thinking-menu');
            const menu = wrap.querySelector('#hub-ai-thinking-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiThinkingMenu = toggleHubAiThinkingMenu;

    function _setHubAiThinkingSubmenuOpen(open) {
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap || hubAiOpenMenu !== 'thinking') return;
        hubAiThinkingSubmenuOpen = Boolean(open);
        wrap.classList.toggle('is-submenu-open', hubAiThinkingSubmenuOpen);
        const subTrig = wrap.querySelector('#hub-ai-thinking-sub-trigger');
        if (subTrig) subTrig.setAttribute('aria-expanded', hubAiThinkingSubmenuOpen ? 'true' : 'false');
        if (hubAiThinkingSubmenuOpen) {
            const submenu = wrap.querySelector('#hub-ai-thinking-submenu');
            if (submenu) {
                submenu.classList.remove('is-flip-left');
                submenu.style.left = '';
                submenu.style.right = '';
                requestAnimationFrame(() => {
                    const rect = submenu.getBoundingClientRect();
                    const vw = window.innerWidth || document.documentElement.clientWidth || 375;
                    if (rect.right > vw - 8) {
                        submenu.classList.add('is-flip-left');
                        const flippedRect = submenu.getBoundingClientRect();
                        if (flippedRect.left < 8) {
                            const shift = 8 - flippedRect.left;
                            submenu.style.right = `calc(100% + 5px - ${Math.ceil(shift)}px)`;
                        }
                    }
                });
            }
        }
    }

    function hoverHubAiThinkingSubmenu(enter) {
        if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
        if (window.innerWidth < 768) return;
        _setHubAiThinkingSubmenuOpen(enter);
    }
    window.hoverHubAiThinkingSubmenu = hoverHubAiThinkingSubmenu;

    function toggleHubAiThinkingSubmenu(event) {
        if (event) event.stopPropagation();
        _setHubAiThinkingSubmenuOpen(!hubAiThinkingSubmenuOpen);
    }
    window.toggleHubAiThinkingSubmenu = toggleHubAiThinkingSubmenu;

    function selectHubAiThinkingMode(enable, effort) {
        const activeModel = _getEffectiveThinkingModelDef();
        if (!_modelSupportsThinking(activeModel)) {
            hubAiThinkingEnabled = false;
        } else {
            hubAiThinkingEnabled = Boolean(enable);
            if (enable && effort && ['minimal', 'low', 'medium', 'high'].includes(effort)) {
                hubAiThinkingEffort = effort;
            }
        }
        _persistHubAiThinkingPrefs();
        _closeAllHubAiMenus();
        _updateComposerMetaUI();
    }
    window.selectHubAiThinkingMode = selectHubAiThinkingMode;

    function toggleHubAiThinking() {
        selectHubAiThinkingMode(!hubAiThinkingEnabled, hubAiThinkingEffort);
    }
    window.toggleHubAiThinking = toggleHubAiThinking;

    function _persistHubAiSearchPref() {
        try {
            const val = hubAiSearchEnabled ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_search', val);
            }
            localStorage.setItem('vocab_hub_ai_search', val);
        } catch (e) { }
    }

    function _getActiveTranslateLangDef(langCode) {
        const code = String(langCode || hubAiTranslateLang || 'auto').trim().toLowerCase();
        return HUB_AI_TRANSLATE_LANGS.find(l => l.value === code) || HUB_AI_TRANSLATE_LANGS[0];
    }

    function _getActiveTranslateFormat(fmt) {
        const val = String(fmt || hubAiTranslateFormat || 'bilingual').trim().toLowerCase();
        if (val === 'only' || val === 'table') return val;
        return 'bilingual';
    }

    function _isZhEnTranslateLang(langCode) {
        const def = _getActiveTranslateLangDef(langCode);
        return Boolean(def && def.isZhEn);
    }

    function _persistHubAiTranslatePref() {
        try {
            const pairs = [
                ['vocab_hub_ai_translate', hubAiTranslateEnabled ? '1' : '0'],
                ['vocab_hub_ai_translate_lang', hubAiTranslateLang || 'auto'],
                ['vocab_hub_ai_translate_format', _getActiveTranslateFormat()]
            ];
            for (let i = 0; i < pairs.length; i++) {
                const [k, v] = pairs[i];
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) SafeStorage.setItem(k, v);
                localStorage.setItem(k, v);
            }
        } catch (e) { }
    }

    function _renderTranslateFormatControl() {
        const wrap = document.getElementById('hub-ai-tr-format-wrap');
        if (!wrap) return;
        const show = Boolean(hubAiTranslateEnabled && !_isLiveTranslateModelActive());
        if (!show) {
            wrap.style.display = 'none';
            wrap.classList.remove('is-open');
            if (hubAiOpenMenu === 'tr-format') hubAiOpenMenu = null;
            return;
        }
        wrap.style.display = 'inline-flex';
        const activeFmt = _getActiveTranslateFormat();
        const activeOpt = HUB_AI_TRANSLATE_FORMATS.find(o => o.value === activeFmt) || HUB_AI_TRANSLATE_FORMATS[1];
        const isOpen = hubAiOpenMenu === 'tr-format';
        wrap.classList.toggle('is-open', isOpen);
        wrap.innerHTML = `
            <button
                type="button"
                id="hub-ai-tr-format-trigger"
                class="hub-ai-menu-trigger hub-ai-img-opt-trigger"
                aria-haspopup="menu"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                aria-controls="hub-ai-tr-format-menu"
                onclick="toggleHubAiTranslateFormatMenu(event)"
                title="选择翻译输出格式"
            >
                <span class="hub-ai-menu-trigger-label">${_safeEsc(activeOpt.label)}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-tr-format-menu" class="hub-ai-menu hub-ai-menu-start hub-ai-tr-format-menu" role="menu" aria-labelledby="hub-ai-tr-format-trigger" onclick="event.stopPropagation()">
                <div class="hub-ai-menu-section-label">输出格式</div>
                ${HUB_AI_TRANSLATE_FORMATS.map(opt => {
                    const selected = opt.value === activeFmt;
                    return `
                        <button
                            type="button"
                            class="hub-ai-menu-item ${selected ? 'is-selected' : ''}"
                            role="menuitemradio"
                            aria-checked="${selected ? 'true' : 'false'}"
                            onclick="selectHubAiTranslateFormat('${_safeEsc(opt.value)}')"
                        >
                            <span class="hub-ai-menu-item-main">
                                <span class="hub-ai-menu-item-title">${_safeEsc(opt.label)}</span>
                                ${opt.desc ? `<span class="hub-ai-menu-item-en">${_safeEsc(opt.desc)}</span>` : ''}
                            </span>
                            ${selected ? '<span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">check</span>' : ''}
                        </button>
                    `;
                }).join('')}
            </div>
        `;
    }

    function toggleHubAiTranslateFormatMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-tr-format-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'tr-format';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'tr-format';
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#hub-ai-tr-format-trigger');
            const menu = wrap.querySelector('#hub-ai-tr-format-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiTranslateFormatMenu = toggleHubAiTranslateFormatMenu;

    function selectHubAiTranslateFormat(fmt) {
        if (fmt !== 'only' && fmt !== 'bilingual' && fmt !== 'table') return;
        const changed = hubAiTranslateFormat !== fmt;
        hubAiTranslateFormat = fmt;
        if (changed) _persistHubAiTranslatePref();
        _closeAllHubAiMenus('trigger');
        if (changed) _updateComposerMetaUI();
    }
    window.selectHubAiTranslateFormat = selectHubAiTranslateFormat;

    function _renderTranslateLangMenu() {
        const wrap = document.getElementById('hub-ai-tr-lang-wrap');
        _renderTranslateFormatControl();
        if (!wrap) return;
        if (!hubAiTranslateEnabled) {
            wrap.style.display = 'none';
            wrap.classList.remove('is-open');
            if (hubAiOpenMenu === 'tr-lang') hubAiOpenMenu = null;
            return;
        }
        wrap.style.display = 'inline-flex';
        const activeDef = _getActiveTranslateLangDef();
        const isOpen = hubAiOpenMenu === 'tr-lang';
        wrap.classList.toggle('is-open', isOpen);
        wrap.innerHTML = `
            <button
                type="button"
                id="hub-ai-tr-lang-trigger"
                class="hub-ai-menu-trigger hub-ai-img-opt-trigger"
                aria-haspopup="menu"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                aria-controls="hub-ai-tr-lang-menu"
                onclick="toggleHubAiTranslateLangMenu(event)"
                title="选择目标翻译语言"
            >
                <span class="hub-ai-menu-trigger-label">${_safeEsc(activeDef.short)}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-tr-lang-menu" class="hub-ai-menu hub-ai-menu-start hub-ai-tr-lang-menu" role="menu" aria-labelledby="hub-ai-tr-lang-trigger" onclick="event.stopPropagation()">
                <div class="hub-ai-menu-section-label">目标语言</div>
                ${HUB_AI_TRANSLATE_LANGS.map(opt => {
                    const selected = opt.value === activeDef.value;
                    return `
                        <button
                            type="button"
                            class="hub-ai-menu-item ${selected ? 'is-selected' : ''}"
                            role="menuitemradio"
                            aria-checked="${selected ? 'true' : 'false'}"
                            onclick="selectHubAiTranslateLang('${_safeEsc(opt.value)}')"
                        >
                            <span class="hub-ai-menu-item-main">
                                <span class="hub-ai-menu-item-title">${_safeEsc(opt.label)}</span>
                                ${opt.desc ? `<span class="hub-ai-menu-item-en">${_safeEsc(opt.desc)}</span>` : ''}
                            </span>
                            ${selected ? '<span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">check</span>' : ''}
                        </button>
                    `;
                }).join('')}
            </div>
        `;
    }

    function toggleHubAiTranslateLangMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-tr-lang-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'tr-lang';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'tr-lang';
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#hub-ai-tr-lang-trigger');
            const menu = wrap.querySelector('#hub-ai-tr-lang-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiTranslateLangMenu = toggleHubAiTranslateLangMenu;

    function selectHubAiTranslateLang(langCode) {
        const hit = HUB_AI_TRANSLATE_LANGS.find(l => l.value === langCode);
        if (!hit) return;
        hubAiTranslateLang = hit.value;
        _persistHubAiTranslatePref();
        _closeAllHubAiMenus('trigger');
        if (hit.isZhEn && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
            window.AiKbManager.ensureLoaded().catch(() => { });
        }
        _updateComposerMetaUI();
    }
    window.selectHubAiTranslateLang = selectHubAiTranslateLang;

    function toggleHubAiTranslateMode() {
        closeHubAiUsagePage();
        hubAiTranslateEnabled = !hubAiTranslateEnabled;
        if (hubAiTranslateEnabled) {
            hubAiDictateEnabled = false;
            hubAiLiveEnabled = false;
            if (hubAiSearchEnabled) {
                hubAiSearchEnabled = false;
                _persistHubAiSearchPref();
            }
            if (hubAiImageModeEnabled) {
                hubAiImageModeEnabled = false;
                _persistHubAiImagePref();
            }
            if (_isZhEnTranslateLang(hubAiTranslateLang) && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
                window.AiKbManager.ensureLoaded().catch(() => { });
            }
        }
        _closeAllHubAiMenus();
        _persistHubAiTranslatePref();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        if (hubAiEditingMsgIdx < 0) {
            _renderActiveMessages({ scrollMode: 'preserve' });
        }
    }
    window.toggleHubAiTranslateMode = toggleHubAiTranslateMode;

    function toggleHubAiDictateMode() {
        closeHubAiUsagePage();
        const entering = !hubAiDictateEnabled;
        hubAiDictateEnabled = entering;
        if (hubAiDictateEnabled) {
            hubAiLiveEnabled = false;
            if (hubAiSearchEnabled) { hubAiSearchEnabled = false; _persistHubAiSearchPref(); }
            if (hubAiTranslateEnabled) { hubAiTranslateEnabled = false; _persistHubAiTranslatePref(); }
            if (hubAiImageModeEnabled) { hubAiImageModeEnabled = false; _persistHubAiImagePref(); }
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (window.HubAiStudio && typeof window.HubAiStudio.startFreshSession === 'function') {
                window.HubAiStudio.startFreshSession('dictate');
            }
        }
        _closeAllHubAiMenus();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        if (hubAiEditingMsgIdx < 0) {
            _renderActiveMessages({ scrollMode: 'preserve' });
        }
    }
    window.toggleHubAiDictateMode = toggleHubAiDictateMode;

    function toggleHubAiLiveMode() {
        closeHubAiUsagePage();
        const entering = !hubAiLiveEnabled;
        hubAiLiveEnabled = entering;
        if (hubAiLiveEnabled) {
            hubAiDictateEnabled = false;
            if (hubAiSearchEnabled) { hubAiSearchEnabled = false; _persistHubAiSearchPref(); }
            if (hubAiTranslateEnabled) { hubAiTranslateEnabled = false; _persistHubAiTranslatePref(); }
            if (hubAiImageModeEnabled) { hubAiImageModeEnabled = false; _persistHubAiImagePref(); }
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (window.HubAiStudio && typeof window.HubAiStudio.startFreshSession === 'function') {
                window.HubAiStudio.startFreshSession('live_dialog');
            }
        }
        _closeAllHubAiMenus();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        if (hubAiEditingMsgIdx < 0) {
            _renderActiveMessages({ scrollMode: 'preserve' });
        }
    }
    window.toggleHubAiLiveMode = toggleHubAiLiveMode;

    function exitHubAiStudioMode() {
        if (typeof window !== 'undefined' && window.HubAiStudio && typeof window.HubAiStudio.stopAllSessions === 'function') {
            window.HubAiStudio.stopAllSessions();
        }
        hubAiDictateEnabled = false;
        hubAiLiveEnabled = false;
        const active = _getActiveSession();
        if (active && (active.lastMode === 'dictate' || active.lastMode === 'live_dialog')) {
            hubAiActiveSessionId = null;
        }
        _ensureModelSelect({ forceSync: true });
        _renderHistoryList();
        _updateComposerMetaUI();
        _renderActiveMessages({ scrollMode: 'preserve' });
    }
    window.exitHubAiStudioMode = exitHubAiStudioMode;

    function _stripSessionTitlePrefix(rawTitle) {
        return String(rawTitle || '')
            .replace(/^\s*(?:批量翻译|翻译|AI\s*翻译|生图|AI\s*生图|听写|AI\s*听写|实时对话|语音对话)\s*[:：]\s*/i, '')
            .trim();
    }

    function _getSessionHistoryModeLabel(session) {
        if (!session) return '';
        const mode = String(session.lastMode || '').toLowerCase();
        if (mode === 'batch_translate') return '批量翻译';
        if (mode === 'translate') {
            return /^\s*批量翻译\s*[:：]/.test(String(session.title || '')) ? '批量翻译' : '翻译';
        }
        if (mode === 'image') return '生图';
        if (mode === 'dictate') return '听写';
        if (mode === 'live_dialog') return '实时对话';
        if (mode === 'search') return '联网';
        const rawT = String(session.title || '');
        if (/^\s*批量翻译\s*[:：]/.test(rawT)) return '批量翻译';
        if (/^\s*(?:AI\s*)?翻译\s*[:：]/i.test(rawT)) return '翻译';
        if (/^\s*(?:AI\s*)?生图\s*[:：]/i.test(rawT)) return '生图';
        if (/^\s*(?:AI\s*)?听写\s*[:：]/i.test(rawT)) return '听写';
        if (/^\s*(?:实时对话|语音对话)\s*[:：]/.test(rawT)) return '实时对话';
        return '';
    }

    function _sanitizeAiGeneratedTitle(raw, fallback = '') {
        const firstLine = String(raw || '').split(/\r?\n/).map(s => s.trim()).find(Boolean) || '';
        if (!firstLine) return fallback;
        let clean = firstLine
            .replace(/^\s*#{1,6}\s*/, '')
            .replace(/^\s*(?:对话标题|会话标题|标题|主题|总结|批量翻译|翻译|AI\s*翻译|生图|AI\s*生图|听写|AI\s*听写|实时对话|语音对话|关于)\s*[:：]?\s*/i, '')
            .replace(/\*\*/g, '')
            .replace(/__/g, '')
            .replace(/`/g, '')
            .replace(/^[\s"'“”‘’「」『』《》【】()（）\[\]-]+/, '')
            .replace(/[\s"'“”‘’「」『』《》【】()（）\[\]。！？.!?,，；;：:]+$/, '')
            .replace(/\s+/g, ' ')
            .trim();
        clean = _stripSessionTitlePrefix(clean);
        const chars = Array.from(clean);
        if (chars.length < 2) return fallback;
        return chars.slice(0, 14).join('');
    }

    async function _maybeGenerateAiSessionTitle(session, { userText = '', assistantText = '', mode = 'chat' } = {}) {
        if (!session || !session.id || session.isTemp || session.customRenamed || session.aiTitleGenerated) return;
        if (hubAiTitleGeneratingIds.has(session.id)) return;
        if (_isToyEnv() || !_isAiSupported() || typeof invokeSupabaseEdgeFunction !== 'function') return;

        const u = String(userText || '').replace(/\s+/g, ' ').trim().slice(0, 240);
        const a = String(assistantText || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (u.length + a.length < 2) return;

        const snippetParts = [];
        if (u) snippetParts.push(`用户：${u}`);
        if (a) snippetParts.push(`回复：${a}`);
        const prompt = `请用 4 到 10 个中文字符（最多 12 字）精简概括以下对话的核心主题。严禁包含「翻译」「批量翻译」「生图」「听写」「实时对话」「关于」等前缀词，不要加引号、书名号、序号或标点，只输出标题本身。\n\n${snippetParts.join('\n')}`;

        hubAiTitleGeneratingIds.add(session.id);
        try {
            const titleModels = ['glm-4.7-flash', 'gemini-3.1-flash-lite'];
            for (let i = 0; i < titleModels.length; i++) {
                try {
                    const resp = await invokeSupabaseEdgeFunction('ai-translate', {
                        task: 'chat',
                        model: titleModels[i],
                        enableThinking: false,
                        stream: false,
                        messages: [{ role: 'user', content: prompt }],
                        requestId: _createRequestId('title')
                    });
                    const data = (resp && resp.data) || {};
                    if (!resp || !resp.ok || data.status !== 'ok' || !data.reply) continue;
                    const cleanTitle = _sanitizeAiGeneratedTitle(data.reply);
                    if (!cleanTitle) continue;
                    if (!_isSessionStillAlive(session) || session.customRenamed) return;
                    session.title = cleanTitle;
                    session.aiTitleGenerated = true;
                    _saveSessions();
                    _renderHistoryList();
                    if (session.id === hubAiActiveSessionId && !hubAiTempMode) {
                        const titleEl = document.getElementById('hub-ai-active-title');
                        if (titleEl) titleEl.textContent = _stripSessionTitlePrefix(session.title);
                    }
                    return;
                } catch (innerErr) {
                    // 主模型失败时自动回退备用模型
                }
            }
        } finally {
            hubAiTitleGeneratingIds.delete(session.id);
        }
    }

    function upsertHubAiStudioSession({
        sessionId = null,
        mode = 'dictate',
        title = '',
        model = '',
        modelLabel = '',
        messages = [],
        dictateDraft = undefined,
        dictateLang = undefined,
        liveVoice = undefined,
        liveThinkingLevel = undefined
    } = {}) {
        if (hubAiTempMode) return null;
        if (mode !== 'dictate' && mode !== 'live_dialog') return null;
        _loadSessionsForCurrentUser();

        const safeMessages = Array.isArray(messages) ? messages : [];
        const fallbackTitle = mode === 'dictate' ? '听写记录' : '实时对话';
        const nextTitle = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 40) || fallbackTitle;

        let session = sessionId ? hubAiSessions.find(s => s.id === sessionId) : null;
        if (!session) {
            const prefix = mode === 'dictate' ? 'dict' : 'live';
            const newId = sessionId || `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            session = {
                id: newId,
                title: nextTitle,
                lastMode: mode,
                lastModel: model || undefined,
                lastModelLabel: modelLabel || undefined,
                updatedAt: Date.now(),
                messages: safeMessages
            };
            if (typeof dictateDraft === 'string') session.dictateDraft = dictateDraft;
            if (typeof dictateLang === 'string') session.dictateLang = dictateLang;
            if (typeof liveVoice === 'string') session.liveVoice = liveVoice;
            if (typeof liveThinkingLevel === 'string') session.liveThinkingLevel = liveThinkingLevel;
            hubAiSessions.unshift(session);
        } else {
            if (!session.customRenamed && !session.aiTitleGenerated && nextTitle) session.title = nextTitle;
            session.lastMode = mode;
            if (model) session.lastModel = model;
            if (modelLabel) session.lastModelLabel = modelLabel;
            if (typeof dictateDraft === 'string') session.dictateDraft = dictateDraft;
            if (typeof dictateLang === 'string') session.dictateLang = dictateLang;
            if (typeof liveVoice === 'string') session.liveVoice = liveVoice;
            if (typeof liveThinkingLevel === 'string') session.liveThinkingLevel = liveThinkingLevel;
            session.messages = safeMessages;
            session.updatedAt = Date.now();
            hubAiSessions = [session, ...hubAiSessions.filter(s => s.id !== session.id)];
        }
        hubAiActiveSessionId = session.id;
        _saveSessions();
        _renderHistoryList();
        const titleEl = document.getElementById('hub-ai-active-title');
        if (titleEl && !hubAiTempMode) {
            titleEl.textContent = session.title || '';
        }
        if (!session.customRenamed && !session.aiTitleGenerated && safeMessages.length > 0) {
            const firstUser = safeMessages.find(m => m && m.role === 'user' && m.content);
            const firstAsst = safeMessages.find(m => m && m.role === 'assistant' && m.content);
            const uText = mode === 'dictate'
                ? String((firstAsst && firstAsst.content) || dictateDraft || '').trim()
                : String((firstUser && firstUser.content) || '').trim();
            const aText = mode === 'dictate' ? '' : String((firstAsst && firstAsst.content) || '').trim();
            if (uText.length + aText.length >= 6) {
                void _maybeGenerateAiSessionTitle(session, { userText: uText, assistantText: aText, mode });
            }
        }
        return session.id;
    }
    window.upsertHubAiStudioSession = upsertHubAiStudioSession;

    function selectHubAiStudioModel(mode, val) {
        const isGuest = _getUserKey() === 'guest';
        const authorized = _isAuthorizedPaidAi();
        if (mode === 'dictate') {
            const dTarget = HUB_AI_DICTATE_MODELS.find(m => m.value === val);
            if (!dTarget) return false;
            if (!dTarget.free && isGuest) { _jumpToLoginFromAi(); return false; }
            if (!dTarget.free && !authorized) {
                if (typeof showToast === 'function') showToast(`${dTarget.label} 仅限已授权账号使用`);
                return false;
            }
            hubAiDictateModel = dTarget.value;
            _ensureModelSelect({ forceSync: true });
            _updateComposerMetaUI();
            return true;
        }
        if (mode === 'live_dialog') {
            const lTarget = HUB_AI_LIVE_MODELS.find(m => m.value === val);
            if (!lTarget) return false;
            if (!lTarget.free && isGuest) { _jumpToLoginFromAi(); return false; }
            if (!lTarget.free && !authorized) {
                if (typeof showToast === 'function') showToast(`${lTarget.label} 仅限已授权账号使用`);
                return false;
            }
            hubAiLiveModel = lTarget.value;
            _ensureModelSelect({ forceSync: true });
            _updateComposerMetaUI();
            return true;
        }
        return false;
    }
    window.selectHubAiStudioModel = selectHubAiStudioModel;

    function exitHubAiStudioAndFillInput(text) {
        hubAiDictateEnabled = false;
        hubAiLiveEnabled = false;
        if (_isLiveTranslateModelActive()) {
            hubAiTranslateEnabled = false;
            _persistHubAiTranslatePref();
        }
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        _renderActiveMessages({ scrollMode: 'preserve' });
        const ta = _getHubAiInputEl();
        if (ta && typeof text === 'string' && text.trim()) {
            if (ta.tagName === 'TEXTAREA') ta.value = text.trim();
            else ta.textContent = text.trim();
            _syncHubAiInputEmptyState();
            _autoResizeComposer();
            setTimeout(() => { try { ta.focus(); } catch (e) { } }, 60);
        }
    }
    window.exitHubAiStudioAndFillInput = exitHubAiStudioAndFillInput;

    function openHubAiTranslateMode(prefillText = '') {
        if (!_isAiSupported()) {
            if (typeof showToast === 'function') showToast('离线模式下暂不支持 AI 翻译');
            return;
        }
        if (typeof switchView === 'function') {
            const curr = (typeof currentView !== 'undefined' && currentView) ? currentView : 'view-hub';
            if (curr !== 'view-hub') {
                switchView('view-hub', { direction: 'back' });
            }
        }
        setHubDisplayMode('ai');
        hubAiTranslateEnabled = true;
        hubAiDictateEnabled = false;
        hubAiLiveEnabled = false;
        hubAiImageModeEnabled = false;
        hubAiSearchEnabled = false;
        if (!HUB_AI_TRANSLATE_LANGS.some(l => l.value === hubAiTranslateLang)) {
            hubAiTranslateLang = 'auto';
        }
        _closeAllHubAiMenus();
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        _persistHubAiTranslatePref();
        _persistHubAiImagePref();
        _persistHubAiSearchPref();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        _renderActiveMessages({ scrollMode: 'preserve' });
        if (_isZhEnTranslateLang(hubAiTranslateLang) && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
            window.AiKbManager.ensureLoaded().catch(() => { });
        }
        const ta = _getHubAiInputEl();
        if (ta) {
            if (typeof prefillText === 'string' && prefillText.trim()) {
                if (ta.tagName === 'TEXTAREA') ta.value = prefillText.trim();
                else ta.textContent = prefillText.trim();
                _syncHubAiInputEmptyState();
                _autoResizeComposer();
            }
            setTimeout(() => {
                try { ta.focus(); } catch (e) { }
            }, 80);
        }
    }
    window.openHubAiTranslateMode = openHubAiTranslateMode;

    function _persistHubAiImagePref() {
        try {
            const enabledVal = hubAiImageModeEnabled ? '1' : '0';
            const pairs = [
                ['vocab_hub_ai_image_mode', enabledVal],
                ['vocab_hub_ai_image_ratio', hubAiImageRatio || 'auto'],
                ['vocab_hub_ai_image_size', hubAiImageSize || '1K'],
                ['vocab_hub_ai_image_bg', hubAiImageBackground || 'auto'],
                ['vocab_hub_ai_image_web_search', hubAiImageWebSearch ? '1' : '0'],
                ['vocab_hub_ai_image_img_search', hubAiImageImgSearch ? '1' : '0']
            ];
            for (let i = 0; i < pairs.length; i++) {
                const [k, v] = pairs[i];
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) SafeStorage.setItem(k, v);
                localStorage.setItem(k, v);
            }
        } catch (e) { }
    }

    function _getActiveImageSizeDef() {
        return HUB_AI_IMAGE_SIZES.find(s => s.value === hubAiImageSize) || HUB_AI_IMAGE_SIZES[0];
    }

    function toggleHubAiSearch() {
        const activeModel = _getActiveModelDef();
        if (!_modelSupportsSearch(activeModel)) {
            hubAiSearchEnabled = false;
            _persistHubAiSearchPref();
            _updateComposerMetaUI();
            return;
        }
        hubAiSearchEnabled = !hubAiSearchEnabled;
        if (hubAiSearchEnabled) {
            hubAiDictateEnabled = false;
            hubAiLiveEnabled = false;
            _convertHubAiInputLinksToPlainText();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (hubAiTranslateEnabled) {
                hubAiTranslateEnabled = false;
                _persistHubAiTranslatePref();
                _ensureModelSelect({ forceSync: true });
            }
            if (hubAiImageModeEnabled) {
                hubAiImageModeEnabled = false;
                _persistHubAiImagePref();
                _ensureModelSelect({ forceSync: true });
            }
        }
        _persistHubAiSearchPref();
        _updateComposerMetaUI();
        if (hubAiEditingMsgIdx < 0) {
            _renderActiveMessages({ scrollMode: 'preserve' });
        }
    }
    window.toggleHubAiSearch = toggleHubAiSearch;

    function toggleHubAiImageMode() {
        closeHubAiUsagePage();
        hubAiImageModeEnabled = !hubAiImageModeEnabled;
        if (hubAiImageModeEnabled) {
            hubAiDictateEnabled = false;
            hubAiLiveEnabled = false;
            if (hubAiSearchEnabled) {
                hubAiSearchEnabled = false;
                _persistHubAiSearchPref();
            }
            _convertHubAiInputLinksToPlainText();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (hubAiTranslateEnabled) {
                hubAiTranslateEnabled = false;
                _persistHubAiTranslatePref();
            }
        }
        _closeAllHubAiMenus();
        _persistHubAiImagePref();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        if (hubAiEditingMsgIdx < 0) {
            _renderActiveMessages({ scrollMode: 'preserve' });
        }
    }
    window.toggleHubAiImageMode = toggleHubAiImageMode;

    function _renderImageOptionMenus() {
        const moreWrap = document.getElementById('hub-ai-img-more-wrap');
        if (!hubAiImageModeEnabled) {
            if (moreWrap) { moreWrap.style.display = 'none'; moreWrap.classList.remove('is-open'); }
            return;
        }
        if (moreWrap) {
            moreWrap.style.display = 'inline-flex';
            if (moreWrap.dataset.rendered !== '1') {
                moreWrap.innerHTML = `
                    <button
                        type="button"
                        id="hub-ai-img-more-trigger"
                        class="hub-ai-menu-trigger hub-ai-img-opt-trigger"
                        aria-haspopup="menu"
                        aria-expanded="false"
                        aria-controls="hub-ai-img-more-menu"
                        onclick="toggleHubAiImageOptMenu('img-more', event)"
                        title="生图设置"
                    >
                        <span class="material-symbols-rounded hub-ai-img-opt-icon" aria-hidden="true">tune</span>
                        <span class="hub-ai-menu-trigger-label hub-ai-mode-label">设置</span>
                        <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
                    </button>
                    <div id="hub-ai-img-more-menu" class="hub-ai-menu hub-ai-menu-start hub-ai-img-settings-menu" role="menu" aria-labelledby="hub-ai-img-more-trigger" onclick="event.stopPropagation()">
                        <div class="hub-ai-img-setting-group">
                            <div class="hub-ai-img-setting-label">清晰度</div>
                            <div class="hub-ai-img-seg-group" role="group" aria-label="清晰度">
                                ${HUB_AI_IMAGE_SIZES.map(opt => `
                                    <button type="button" class="hub-ai-img-seg-btn is-size-btn" data-img-opt="imageSize" data-img-val="${opt.value}" aria-pressed="false" onclick="setHubAiImageOption('imageSize', '${opt.value}')">
                                        <span>${_safeEsc(opt.short)}</span>
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                        <div class="hub-ai-img-setting-group">
                            <div class="hub-ai-img-setting-label">画面比例</div>
                            <div class="hub-ai-img-ratio-grid" role="group" aria-label="画面比例">
                                ${HUB_AI_IMAGE_RATIOS.map(opt => `
                                    <button type="button" class="hub-ai-img-ratio-chip" data-img-opt="aspectRatio" data-img-val="${opt.value}" aria-pressed="false" title="${_safeEsc(opt.label)}（${_safeEsc(opt.desc)}）" onclick="setHubAiImageOption('aspectRatio', '${opt.value}')">${_safeEsc(opt.label)}</button>
                                `).join('')}
                            </div>
                        </div>
                        <div class="hub-ai-img-setting-group">
                            <div class="hub-ai-img-setting-label">背景</div>
                            <div class="hub-ai-img-seg-group" role="group" aria-label="背景设置">
                                ${HUB_AI_IMAGE_BACKGROUNDS.map(opt => `
                                    <button type="button" class="hub-ai-img-seg-btn" data-img-opt="background" data-img-val="${opt.value}" aria-pressed="false" onclick="setHubAiImageOption('background', '${opt.value}')">${opt.label}</button>
                                `).join('')}
                            </div>
                        </div>
                        <div class="hub-ai-img-setting-divider" aria-hidden="true"></div>
                        <div class="hub-ai-img-switch-list">
                            <button type="button" class="hub-ai-img-switch-row" data-img-switch="webSearch" role="menuitemcheckbox" aria-checked="true" onclick="setHubAiImageOption('webSearch')">
                                <span class="hub-ai-img-switch-left">
                                    <span class="material-symbols-rounded" aria-hidden="true">language</span>
                                    <span class="hub-ai-img-switch-text">Google Search</span>
                                </span>
                                <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                            </button>
                            <button type="button" class="hub-ai-img-switch-row" data-img-switch="imageSearch" role="menuitemcheckbox" aria-checked="true" onclick="setHubAiImageOption('imageSearch')">
                                <span class="hub-ai-img-switch-left">
                                    <span class="material-symbols-rounded" aria-hidden="true">search</span>
                                    <span class="hub-ai-img-switch-text">Image Search</span>
                                </span>
                                <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                            </button>
                        </div>
                    </div>
                `;
                moreWrap.dataset.rendered = '1';
            }
            _syncHubAiImageMoreMenuUI();
        }
    }

    function _syncHubAiImageMoreMenuUI() {
        const moreWrap = document.getElementById('hub-ai-img-more-wrap');
        if (!moreWrap || moreWrap.dataset.rendered !== '1') return;
        const isOpen = hubAiOpenMenu === 'img-more';
        moreWrap.classList.toggle('is-open', isOpen);
        const trigger = moreWrap.querySelector('#hub-ai-img-more-trigger');
        if (trigger) {
            trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        }
        moreWrap.querySelectorAll('[data-img-opt="imageSize"]').forEach(btn => {
            const active = btn.dataset.imgVal === hubAiImageSize;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        moreWrap.querySelectorAll('[data-img-opt="aspectRatio"]').forEach(btn => {
            const active = btn.dataset.imgVal === hubAiImageRatio;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        moreWrap.querySelectorAll('[data-img-opt="background"]').forEach(btn => {
            const active = btn.dataset.imgVal === hubAiImageBackground;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const webSwitch = moreWrap.querySelector('[data-img-switch="webSearch"]');
        if (webSwitch) webSwitch.setAttribute('aria-checked', hubAiImageWebSearch ? 'true' : 'false');
        const imgSwitch = moreWrap.querySelector('[data-img-switch="imageSearch"]');
        if (imgSwitch) imgSwitch.setAttribute('aria-checked', hubAiImageImgSearch ? 'true' : 'false');
    }

    function toggleHubAiImageOptMenu(menuKey, event) {
        if (event) event.stopPropagation();
        if (menuKey !== 'img-more') return;
        const wrap = document.getElementById('hub-ai-img-more-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'img-more';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'img-more';
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#hub-ai-img-more-trigger');
            const menu = wrap.querySelector('#hub-ai-img-more-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiImageOptMenu = toggleHubAiImageOptMenu;

    function setHubAiImageOption(key, value) {
        if (key === 'imageSize' && HUB_AI_IMAGE_SIZES.some(s => s.value === value)) {
            hubAiImageSize = value;
        } else if (key === 'aspectRatio' && HUB_AI_IMAGE_RATIOS.some(r => r.value === value)) {
            hubAiImageRatio = value;
        } else if (key === 'background' && ['auto', 'opaque', 'transparent'].includes(value)) {
            hubAiImageBackground = value;
        } else if (key === 'webSearch') {
            hubAiImageWebSearch = typeof value === 'boolean' ? value : !hubAiImageWebSearch;
        } else if (key === 'imageSearch') {
            hubAiImageImgSearch = typeof value === 'boolean' ? value : !hubAiImageImgSearch;
        }
        _persistHubAiImagePref();
        _syncHubAiImageMoreMenuUI();
        requestAnimationFrame(_syncComposerToolbarCompact);
    }
    window.setHubAiImageOption = setHubAiImageOption;

    function selectHubAiImageRatio(ratio) {
        setHubAiImageOption('aspectRatio', ratio);
    }
    window.selectHubAiImageRatio = selectHubAiImageRatio;

    function selectHubAiImageSize(size) {
        setHubAiImageOption('imageSize', size);
    }
    window.selectHubAiImageSize = selectHubAiImageSize;

    const HUB_AI_MAX_LINKED_WORDS = 6;

    function _getHubAiInputEl() {
        return document.getElementById('hub-ai-input');
    }

    function _getHubAiInputPlainText() {
        const el = _getHubAiInputEl();
        if (!el) return '';
        if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
            return String(el.value || '');
        }
        let out = '';
        const walk = (node) => {
            if (!node) return;
            if (node.nodeType === Node.TEXT_NODE) {
                out += String(node.nodeValue || '').replace(/\u200B/g, '');
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            if (node.classList && node.classList.contains('hub-ai-word-link-token')) {
                out += String(node.dataset.word || node.textContent || '');
                return;
            }
            const tag = node.tagName;
            if (tag === 'BR') {
                out += '\n';
                return;
            }
            const isBlock = tag === 'DIV' || tag === 'P';
            if (isBlock && out.length > 0 && !out.endsWith('\n')) {
                out += '\n';
            }
            for (let i = 0; i < node.childNodes.length; i++) {
                walk(node.childNodes[i]);
            }
        };
        walk(el);
        return out.replace(/\u00A0/g, ' ');
    }

    function _getHubAiInputLinkedWords() {
        const el = _getHubAiInputEl();
        if (!el) return [];
        const tokens = el.querySelectorAll('.hub-ai-word-link-token');
        const list = [];
        const seen = new Set();
        tokens.forEach(tok => {
            const word = String(tok.dataset.word || tok.textContent || '').trim();
            if (!word) return;
            const k = word.toLowerCase();
            if (seen.has(k)) return;
            seen.add(k);
            const books = tok.dataset.books ? tok.dataset.books.split('\u001F').filter(Boolean) : [];
            const resolved = (window.AiKbManager && typeof window.AiKbManager.lookupExact === 'function')
                ? window.AiKbManager.lookupExact(word, { allowShici: true })
                : null;
            if (resolved) {
                list.push(resolved);
            } else {
                list.push({
                    key: tok.dataset.key || `en:${k}`,
                    word,
                    meaning: '',
                    books,
                    extra: '',
                    isShici: false
                });
            }
        });
        return list.slice(0, HUB_AI_MAX_LINKED_WORDS);
    }

    function _syncHubAiInputEmptyState() {
        const el = _getHubAiInputEl();
        if (!el || el.tagName === 'TEXTAREA') return;
        const hasTokens = Boolean(el.querySelector('.hub-ai-word-link-token'));
        const text = _getHubAiInputPlainText().replace(/\n/g, '');
        const isEmpty = !hasTokens && text.length === 0;
        if (isEmpty && el.innerHTML !== '') {
            el.innerHTML = '';
        }
        el.classList.toggle('is-empty', isEmpty);
    }

    function _clearHubAiInput() {
        const el = _getHubAiInputEl();
        if (!el) return;
        if (el.tagName === 'TEXTAREA') {
            el.value = '';
        } else {
            el.innerHTML = '';
            el.classList.add('is-empty');
        }
        _autoResizeComposer();
        _syncComposerAutoWordtraceUI();
    }

    function _isHubAiMentionSupportedMode() {
        return Boolean(!hubAiImageModeEnabled && !hubAiSearchEnabled && !hubAiDictateEnabled && !hubAiLiveEnabled);
    }

    function _hasHubAiInputWordLinks() {
        const el = _getHubAiInputEl();
        return Boolean(el && el.querySelector && el.querySelector('.hub-ai-word-link-token'));
    }

    function _isAutoWordtraceActive() {
        return Boolean(_isHubAiMentionSupportedMode() && !hubAiTranslateEnabled && _hasHubAiInputWordLinks());
    }

    function _syncComposerAutoWordtraceUI() {
        const composer = document.getElementById('hub-ai-composer');
        const autoActive = _isAutoWordtraceActive();
        if (composer) {
            composer.classList.toggle('is-wordtrace-mode', autoActive);
        }
        if (autoActive && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
            window.AiKbManager.ensureLoaded().catch(() => { });
        }
    }

    function _convertHubAiInputLinksToPlainText() {
        const el = _getHubAiInputEl();
        if (!el) return false;
        const tokens = el.querySelectorAll('.hub-ai-word-link-token');
        if (!tokens.length) return false;
        tokens.forEach((tok) => {
            const word = String(tok.dataset.word || tok.textContent || '');
            const plain = document.createTextNode(word);
            if (tok.parentNode) tok.parentNode.replaceChild(plain, tok);
        });
        _clearBackspaceSelectedToken();
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        try { el.normalize(); } catch (e) { }
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        _syncComposerAutoWordtraceUI();
        return true;
    }

    function insertHubAiVoiceText(rawText) {
        const clean = String(rawText || '').trim();
        if (!clean) return;
        const el = _getHubAiInputEl();
        if (!el) return;
        if (el.tagName === 'TEXTAREA') {
            const val = el.value || '';
            const start = typeof el.selectionStart === 'number' ? el.selectionStart : val.length;
            const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : val.length;
            el.value = val.slice(0, start) + clean + val.slice(end);
            const pos = start + clean.length;
            try {
                el.focus();
                el.setSelectionRange(pos, pos);
            } catch (e) { }
        } else {
            try { el.focus(); } catch (e) { }
            const sel = window.getSelection();
            let insertedAtSelection = false;
            if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                if (el.contains(range.commonAncestorContainer)) {
                    range.deleteContents();
                    const textNode = document.createTextNode(clean);
                    range.insertNode(textNode);
                    range.setStartAfter(textNode);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                    insertedAtSelection = true;
                }
            }
            if (!insertedAtSelection) {
                const textNode = document.createTextNode(clean);
                el.appendChild(textNode);
                try {
                    const range = document.createRange();
                    range.setStartAfter(textNode);
                    range.collapse(true);
                    if (sel) {
                        sel.removeAllRanges();
                        sel.addRange(range);
                    }
                } catch (e) { }
            }
        }
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        _refreshHubAiMentionMenu(el);
    }
    window.insertHubAiVoiceText = insertHubAiVoiceText;

    function _placeCaretAfterNode(node, ensureTrailingSpace = false) {
        const el = _getHubAiInputEl();
        if (!el || !node || !node.parentNode) return;
        let next = node.nextSibling;
        if (ensureTrailingSpace) {
            if (next && next.nodeType === Node.TEXT_NODE) {
                if (!/^\s/.test(next.nodeValue || '')) {
                    next.nodeValue = ' ' + (next.nodeValue || '');
                }
            } else {
                next = document.createTextNode(' ');
                node.parentNode.insertBefore(next, node.nextSibling);
            }
        } else if (!next || next.nodeType !== Node.TEXT_NODE) {
            next = document.createTextNode('');
            node.parentNode.insertBefore(next, node.nextSibling);
        }
        try {
            el.focus();
            const sel = window.getSelection();
            if (sel) {
                const range = document.createRange();
                const offset = ensureTrailingSpace ? Math.min(1, (next.nodeValue || '').length) : 0;
                range.setStart(next, offset);
                range.collapse(true);
                sel.removeAllRanges();
                sel.addRange(range);
            }
        } catch (e) { }
    }

    function _renderWordLinkTokenContent(span, word) {
        span.textContent = String(word || '');
    }

    function _clearBackspaceSelectedToken() {
        if (hubAiBackspaceSelectedToken) {
            hubAiBackspaceSelectedToken.classList.remove('is-backspace-selected');
            hubAiBackspaceSelectedToken = null;
        }
    }

    function _getWordLinkTokenImmediatelyBeforeCaret(el) {
        if (!el) return null;
        const sel = window.getSelection ? window.getSelection() : null;
        if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
        const node = sel.anchorNode;
        const offset = sel.anchorOffset;
        if (!node || !el.contains(node)) return null;

        let prev = null;
        if (node === el) {
            prev = offset > 0 ? el.childNodes[offset - 1] : null;
        } else if (node.nodeType === Node.TEXT_NODE) {
            const before = String(node.nodeValue || '').slice(0, offset).replace(/\u200B/g, '');
            if (before.length > 0) return null;
            prev = node.previousSibling;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.classList && node.classList.contains('hub-ai-word-link-token')) return node;
            prev = offset > 0 ? node.childNodes[offset - 1] : node.previousSibling;
        }

        while (prev && prev.nodeType === Node.TEXT_NODE && String(prev.nodeValue || '').replace(/\u200B/g, '').length === 0) {
            prev = prev.previousSibling;
        }
        if (prev && prev.nodeType === Node.ELEMENT_NODE && prev.classList && prev.classList.contains('hub-ai-word-link-token')) {
            return prev;
        }
        return null;
    }

    function _hasHubAiInputContent() {
        const el = _getHubAiInputEl();
        if (!el) return false;
        if (_getHubAiInputPlainText().trim().length > 0) return true;
        if (el.querySelector && el.querySelector('.hub-ai-word-link-token')) return true;
        if (hubAiActiveQuote && hubAiActiveQuote.text) return true;
        if (Array.isArray(hubAiPendingAttachments) && hubAiPendingAttachments.length > 0) return true;
        if (hubAiEditingImageTarget) return true;
        return false;
    }

    function _createWordLinkTokenEl(item) {
        const span = document.createElement('span');
        span.className = 'hub-ai-word-link-token';
        span.setAttribute('contenteditable', 'false');
        span.dataset.word = item.word || '';
        span.dataset.key = item.key || `en:${String(item.word || '').toLowerCase()}`;
        span.dataset.books = Array.isArray(item.books) ? item.books.slice(0, 4).join('\u001F') : '';
        span.title = '点击编辑词条链接';
        _renderWordLinkTokenContent(span, item.word || '');
        return span;
    }

    function _highlightMentionMatch(text, query) {
        const raw = String(text || '');
        const q = String(query || '').trim();
        if (!q) return _safeEsc(raw);
        const idx = raw.toLowerCase().indexOf(q.toLowerCase());
        if (idx < 0) return _safeEsc(raw);
        return `${_safeEsc(raw.slice(0, idx))}<mark>${_safeEsc(raw.slice(idx, idx + q.length))}</mark>${_safeEsc(raw.slice(idx + q.length))}`;
    }

    function _formatCompactBookLabel(books) {
        if (!Array.isArray(books) || books.length === 0) return '';
        return books.length > 1 ? `${books[0]} +${books.length - 1}` : books[0];
    }

    function _closeHubAiMentionPopover() {
        if (hubAiMentionDebounceTimer) {
            clearTimeout(hubAiMentionDebounceTimer);
            hubAiMentionDebounceTimer = null;
        }
        hubAiMentionOpen = false;
        hubAiMentionQuery = '';
        hubAiMentionNode = null;
        hubAiMentionStart = -1;
        hubAiMentionEnd = -1;
        hubAiMentionItems = [];
        hubAiMentionActiveIdx = 0;
        const pop = document.getElementById('hub-ai-mention-popover');
        if (pop) pop.hidden = true;
        const ta = _getHubAiInputEl();
        if (ta) {
            ta.setAttribute('aria-expanded', 'false');
            ta.removeAttribute('aria-activedescendant');
        }
        _syncFloatingModesVisibility();
    }

    function _restoreHubAiLinkEditorToComposer(editor) {
        if (!editor) return;
        const composer = document.getElementById('hub-ai-composer');
        const inputEl = document.getElementById('hub-ai-input');
        if (composer && editor.parentNode !== composer) {
            if (inputEl && inputEl.parentNode === composer) {
                composer.insertBefore(editor, inputEl);
            } else {
                composer.appendChild(editor);
            }
        }
    }

    function _closeHubAiLinkEditor({ restoreFocus = false } = {}) {
        const prevToken = hubAiEditingLinkToken;
        const wasReadonly = hubAiEditingLinkReadonly;
        if (prevToken) {
            prevToken.classList.remove('is-editing');
            hubAiEditingLinkToken = null;
        }
        hubAiEditingLinkReadonly = false;
        hubAiEditingLinkWord = '';
        hubAiEditingLinkOpenedAt = 0;
        const editor = document.getElementById('hub-ai-link-editor');
        if (editor) {
            editor.hidden = true;
            editor.classList.remove('is-readonly', 'is-floating');
            editor.style.top = '';
            editor.style.left = '';
            editor.style.right = '';
            editor.style.bottom = '';
            _restoreHubAiLinkEditorToComposer(editor);
        }
        _syncFloatingModesVisibility();
        if (restoreFocus && !wasReadonly && prevToken && prevToken.isConnected) {
            _placeCaretAfterNode(prevToken, false);
        }
    }

    function _positionFloatingLinkEditor(editor, anchorEl) {
        if (!editor || !anchorEl) return;
        editor.style.right = 'auto';
        editor.style.bottom = 'auto';
        const rect = anchorEl.getBoundingClientRect();
        const visW = document.documentElement.clientWidth || window.innerWidth || 375;
        const visH = document.documentElement.clientHeight || window.innerHeight || 667;
        const margin = 10;
        const gap = 6;

        // 实时探测页面缩放系数（兼容 body.style.zoom / --app-zoom），确保定位与视口像素严格对齐
        const probeRect = editor.getBoundingClientRect();
        const scale = (editor.offsetWidth > 0 && probeRect.width > 0)
            ? (probeRect.width / editor.offsetWidth)
            : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1);

        const cssVw = visW / scale;
        const cssVh = visH / scale;
        const cssMargin = margin / scale;
        const cssGap = gap / scale;
        const edW = Math.min(editor.offsetWidth || 340, Math.max(180, cssVw - cssMargin * 2));
        const edH = editor.offsetHeight || 96;

        const aLeft = rect.left / scale;
        const aTop = rect.top / scale;
        const aBottom = rect.bottom / scale;
        const aWidth = rect.width / scale;

        // 水平定位：贴近词条居中，触碰左右页面边缘时向内反弹
        let left = aLeft + aWidth / 2 - edW / 2;
        if (left + edW > cssVw - cssMargin) {
            left = cssVw - edW - cssMargin;
        }
        if (left < cssMargin) {
            left = cssMargin;
        }

        // 垂直定位：优先词条上方，触碰顶部/底栏边缘时向反方向反弹
        const headerEl = document.querySelector('.hub-ai-chat-topbar');
        const headerBottom = headerEl ? (headerEl.getBoundingClientRect().bottom / scale) : 0;
        const topLimit = Math.max(cssMargin, headerBottom + cssGap, 48 / scale);
        const composerEl = document.getElementById('hub-ai-composer');
        const composerTop = (composerEl && composerEl.offsetParent)
            ? (composerEl.getBoundingClientRect().top / scale)
            : cssVh;
        const bottomLimit = Math.min(cssVh - cssMargin, composerTop - cssGap);

        const aboveTop = aTop - edH - cssGap;
        const belowTop = aBottom + cssGap;
        let top = aboveTop;
        if (aboveTop < topLimit) {
            if (belowTop + edH <= bottomLimit || belowTop + edH <= cssVh - cssMargin) {
                top = belowTop;
            } else {
                const spaceAbove = aTop - topLimit;
                const spaceBelow = (cssVh - cssMargin) - aBottom;
                top = spaceBelow >= spaceAbove ? belowTop : aboveTop;
            }
        } else if (aboveTop + edH > cssVh - cssMargin) {
            top = Math.max(topLimit, cssVh - edH - cssMargin);
        }
        top = Math.max(cssMargin, Math.min(Math.max(cssMargin, cssVh - edH - cssMargin), top));

        editor.style.left = `${Math.round(left)}px`;
        editor.style.top = `${Math.round(top)}px`;

        // 二次实测防溢出校正：严格保证四边均留在页面与消息区可视边界内（不越过右侧滚动条）
        const scrollerEl = document.getElementById('hub-ai-messages-scroll');
        const scrollerRect = scrollerEl ? scrollerEl.getBoundingClientRect() : null;
        const scrollerInnerRight = (scrollerRect && scrollerEl.clientWidth > 0)
            ? (scrollerRect.left + scrollerEl.clientWidth * scale)
            : visW;
        const maxVisRight = Math.min(visW - margin, scrollerInnerRight - 6);
        const minVisLeft = Math.max(margin, scrollerRect ? (scrollerRect.left + 6) : margin);

        const actual = editor.getBoundingClientRect();
        const effScale = (editor.offsetWidth > 0 && actual.width > 0) ? (actual.width / editor.offsetWidth) : scale;
        let adjLeft = left;
        let adjTop = top;
        if (actual.right > maxVisRight) {
            adjLeft -= (actual.right - maxVisRight) / effScale;
        }
        if (actual.left < minVisLeft) {
            adjLeft += (minVisLeft - actual.left) / effScale;
        }
        // 若窄屏浮层宽度接近整屏，再兜底保证左侧不超出屏幕左边缘
        const estLeftVis = actual.left + (adjLeft - left) * effScale;
        if (estLeftVis < margin) {
            adjLeft += (margin - estLeftVis) / effScale;
        }
        if (actual.bottom > visH - margin) {
            adjTop -= (actual.bottom - (visH - margin)) / effScale;
        }
        if (actual.top < margin) {
            adjTop += (margin - actual.top) / effScale;
        }
        if (Math.abs(adjLeft - left) > 0.5) editor.style.left = `${Math.round(adjLeft)}px`;
        if (Math.abs(adjTop - top) > 0.5) editor.style.top = `${Math.round(adjTop)}px`;
    }

    function _populateHubAiLinkEditorContent(word, tokenEl) {
        const entry = (window.AiKbManager && typeof window.AiKbManager.lookupExact === 'function')
            ? window.AiKbManager.lookupExact(word, { allowShici: true })
            : null;
        const wordEl = document.getElementById('hub-ai-link-editor-word');
        const booksEl = document.getElementById('hub-ai-link-editor-books');
        const meaningEl = document.getElementById('hub-ai-link-editor-meaning');
        if (wordEl) wordEl.textContent = word;
        if (booksEl) {
            const books = entry
                ? entry.books
                : (tokenEl && tokenEl.dataset && tokenEl.dataset.books ? tokenEl.dataset.books.split('\u001F').filter(Boolean) : []);
            booksEl.textContent = _formatCompactBookLabel(books);
        }
        if (meaningEl) {
            const kbStatus = (window.AiKbManager && typeof window.AiKbManager.getStatus === 'function')
                ? window.AiKbManager.getStatus()
                : { ready: true, loading: false };
            meaningEl.textContent = entry && entry.meaning
                ? entry.meaning
                : (kbStatus.loading ? '正在加载释义...' : '已链接词迹词条');
            meaningEl.style.display = meaningEl.textContent ? '' : 'none';
        }
        return entry;
    }

    function _openHubAiLinkEditor(tokenEl, { readonly = false, wordOverride = '' } = {}) {
        if (!tokenEl) return;
        _closeHubAiMentionPopover();
        if (hubAiEditingLinkToken && hubAiEditingLinkToken !== tokenEl) {
            hubAiEditingLinkToken.classList.remove('is-editing');
        }
        const word = String(wordOverride || tokenEl.dataset.word || tokenEl.textContent || '').trim();
        if (!word) return;
        hubAiEditingLinkToken = tokenEl;
        hubAiEditingLinkReadonly = Boolean(readonly);
        hubAiEditingLinkWord = word;
        hubAiEditingLinkOpenedAt = Date.now();
        const scrollerForAnchor = document.getElementById('hub-ai-messages-scroll');
        hubAiEditingLinkScrollTop = scrollerForAnchor ? scrollerForAnchor.scrollTop : 0;
        tokenEl.classList.add('is-editing');

        const editor = document.getElementById('hub-ai-link-editor');
        if (!editor) return;

        if (hubAiEditingLinkReadonly) {
            if (editor.parentNode !== document.body) {
                document.body.appendChild(editor);
            }
        } else {
            _restoreHubAiLinkEditorToComposer(editor);
        }

        editor.classList.toggle('is-readonly', hubAiEditingLinkReadonly);
        editor.classList.toggle('is-floating', hubAiEditingLinkReadonly);
        if (!hubAiEditingLinkReadonly) {
            editor.style.top = '';
            editor.style.left = '';
            editor.style.right = '';
            editor.style.bottom = '';
        }

        const entry = _populateHubAiLinkEditorContent(word, tokenEl);
        editor.hidden = false;
        _syncFloatingModesVisibility();
        if (hubAiEditingLinkReadonly) {
            _positionFloatingLinkEditor(editor, tokenEl);
            requestAnimationFrame(() => {
                if (!editor.hidden && hubAiEditingLinkToken === tokenEl) {
                    _positionFloatingLinkEditor(editor, tokenEl);
                }
            });
        }

        if (!entry && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
            const st = typeof window.AiKbManager.getStatus === 'function' ? window.AiKbManager.getStatus() : null;
            if (!st || (!st.ready && !st.failed)) {
                window.AiKbManager.ensureLoaded().then(() => {
                    if (hubAiEditingLinkToken === tokenEl && hubAiEditingLinkWord === word && !editor.hidden) {
                        _populateHubAiLinkEditorContent(word, tokenEl);
                        if (hubAiEditingLinkReadonly) {
                            _positionFloatingLinkEditor(editor, tokenEl);
                        }
                    }
                }).catch(() => { });
            }
        }
    }

    function openHubAiInlineMentionCard(btnEl, word, event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (!btnEl) return;
        const targetWord = String(word || btnEl.dataset.word || btnEl.textContent || '').trim();
        if (!targetWord) return;
        if (hubAiEditingLinkToken === btnEl && hubAiEditingLinkReadonly) {
            _closeHubAiLinkEditor();
            return;
        }
        _openHubAiLinkEditor(btnEl, { readonly: true, wordOverride: targetWord });
    }
    window.openHubAiInlineMentionCard = openHubAiInlineMentionCard;

    function openActiveHubAiLinkInDict() {
        const tok = hubAiEditingLinkToken;
        const word = String(hubAiEditingLinkWord || (tok && (tok.dataset.word || tok.textContent)) || '').trim();
        _closeHubAiLinkEditor();
        if (word) openHubAiLinkedWord(word);
    }
    window.openActiveHubAiLinkInDict = openActiveHubAiLinkInDict;

    function unlinkActiveHubAiLink() {
        if (hubAiEditingLinkReadonly) {
            _closeHubAiLinkEditor();
            return;
        }
        const tok = hubAiEditingLinkToken;
        if (!tok || !tok.parentNode) {
            _closeHubAiLinkEditor();
            return;
        }
        const plain = document.createTextNode(String(tok.dataset.word || tok.textContent || ''));
        tok.parentNode.replaceChild(plain, tok);
        hubAiEditingLinkToken = null;
        _closeHubAiLinkEditor();
        _syncHubAiInputEmptyState();
        _syncComposerAutoWordtraceUI();
        const el = _getHubAiInputEl();
        if (el) {
            try {
                el.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    range.setStart(plain, plain.nodeValue.length);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            } catch (e) { }
        }
    }
    window.unlinkActiveHubAiLink = unlinkActiveHubAiLink;

    function deleteActiveHubAiLink() {
        if (hubAiEditingLinkReadonly) {
            _closeHubAiLinkEditor();
            return;
        }
        const tok = hubAiEditingLinkToken;
        if (!tok || !tok.parentNode) {
            _closeHubAiLinkEditor();
            return;
        }
        const parent = tok.parentNode;
        const prev = tok.previousSibling;
        const next = tok.nextSibling;
        parent.removeChild(tok);
        hubAiEditingLinkToken = null;
        _closeHubAiLinkEditor();
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        _syncComposerAutoWordtraceUI();
        const el = _getHubAiInputEl();
        if (el) {
            try {
                el.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    if (next && next.nodeType === Node.TEXT_NODE) {
                        range.setStart(next, 0);
                    } else if (prev && prev.nodeType === Node.TEXT_NODE) {
                        range.setStart(prev, prev.nodeValue.length);
                    } else {
                        range.selectNodeContents(el);
                        range.collapse(false);
                    }
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            } catch (e) { }
        }
    }
    window.deleteActiveHubAiLink = deleteActiveHubAiLink;

    function openHubAiLinkedWord(word) {
        const clean = String(word || '').trim();
        if (!clean) return;
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        if (typeof window.jumpToSearch === 'function') {
            window.jumpToSearch(clean);
        }
    }
    window.openHubAiLinkedWord = openHubAiLinkedWord;

    function _detectHubAiMentionTrigger(el) {
        if (!el) return null;
        const sel = window.getSelection ? window.getSelection() : null;
        if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
        let node = sel.anchorNode;
        let offset = sel.anchorOffset;
        if (!node || !el.contains(node)) return null;
        if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.closest && node.closest('.hub-ai-word-link-token')) return null;
            if (offset > 0 && node.childNodes[offset - 1] && node.childNodes[offset - 1].nodeType === Node.TEXT_NODE) {
                node = node.childNodes[offset - 1];
                offset = node.nodeValue.length;
            } else {
                return null;
            }
        }
        if (node.nodeType !== Node.TEXT_NODE) return null;
        if (node.parentElement && node.parentElement.closest('.hub-ai-word-link-token')) return null;

        const val = String(node.nodeValue || '');
        if (offset <= 0) return null;
        const scanStart = Math.max(0, offset - 36);
        let atIdx = -1;
        for (let i = offset - 1; i >= scanStart; i--) {
            const ch = val[i];
            if (ch === '\n' || ch === '\r') break;
            if (ch === '@') {
                atIdx = i;
                break;
            }
        }
        if (atIdx < 0) return null;
        // 避免邮箱地址如 abc@example.com 误触发；允许行首、空白、标点、汉字或链接词条后紧跟 @
        if (atIdx > 0) {
            const prev = val[atIdx - 1];
            if (/[A-Za-z0-9._+-]/.test(prev)) return null;
        }
        const query = val.slice(atIdx + 1, offset).replace(/\u00A0/g, ' ');
        if (query.length > 32) return null;
        if (/^\s/.test(query)) return null;
        if ((query.match(/\s/g) || []).length > 3) return null;
        return { node, start: atIdx, end: offset, query };
    }

    function _syncHubAiMentionActiveItem(scrollIntoView = true) {
        const listEl = document.getElementById('hub-ai-mention-list');
        const ta = _getHubAiInputEl();
        if (!listEl) return;
        const btns = listEl.querySelectorAll('.hub-ai-mention-item');
        btns.forEach((btn, idx) => {
            const active = idx === hubAiMentionActiveIdx;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
            if (active && scrollIntoView && typeof btn.scrollIntoView === 'function') {
                btn.scrollIntoView({ block: 'nearest' });
            }
        });
        if (ta) {
            if (hubAiMentionOpen && btns[hubAiMentionActiveIdx]) {
                ta.setAttribute('aria-activedescendant', btns[hubAiMentionActiveIdx].id);
            } else {
                ta.removeAttribute('aria-activedescendant');
            }
        }
    }

    function _renderHubAiMentionMenu() {
        const pop = document.getElementById('hub-ai-mention-popover');
        const listEl = document.getElementById('hub-ai-mention-list');
        const ta = _getHubAiInputEl();
        if (!pop || !listEl) return;

        const kbStatus = (window.AiKbManager && typeof window.AiKbManager.getStatus === 'function')
            ? window.AiKbManager.getStatus()
            : { ready: false, loading: false, entryCount: 0 };

        if (!hubAiMentionItems.length) {
            listEl.innerHTML = `<div class="hub-ai-mention-empty">${kbStatus.loading ? '正在加载词库...' : '无匹配词条'}</div>`;
        } else {
            if (hubAiMentionActiveIdx < 0 || hubAiMentionActiveIdx >= hubAiMentionItems.length) {
                hubAiMentionActiveIdx = 0;
            }
            listEl.innerHTML = hubAiMentionItems.map((item, idx) => {
                const isActive = idx === hubAiMentionActiveIdx;
                const bookText = _formatCompactBookLabel(item.books);
                return `
                    <button
                        type="button"
                        id="hub-ai-mention-opt-${idx}"
                        class="hub-ai-mention-item ${isActive ? 'is-active' : ''}"
                        role="option"
                        aria-selected="${isActive ? 'true' : 'false'}"
                        onmouseenter="hoverHubAiMentionItem(${idx})"
                        onclick="selectHubAiMentionItem(${idx})"
                    >
                        <span class="hub-ai-mention-word">${_highlightMentionMatch(item.word, hubAiMentionQuery)}</span>
                        <span class="hub-ai-mention-meaning">${_safeEsc(item.meaning)}</span>
                        ${bookText ? `<span class="hub-ai-mention-book">${_safeEsc(bookText)}</span>` : ''}
                    </button>
                `;
            }).join('');
        }

        pop.hidden = false;
        hubAiMentionOpen = true;
        _syncFloatingModesVisibility();
        if (ta) {
            ta.setAttribute('aria-expanded', 'true');
            if (hubAiMentionItems.length > 0) {
                ta.setAttribute('aria-activedescendant', `hub-ai-mention-opt-${hubAiMentionActiveIdx}`);
            } else {
                ta.removeAttribute('aria-activedescendant');
            }
        }
    }

    function hoverHubAiMentionItem(idx) {
        if (!hubAiMentionOpen || idx === hubAiMentionActiveIdx) return;
        hubAiMentionActiveIdx = idx;
        _syncHubAiMentionActiveItem(false);
    }
    window.hoverHubAiMentionItem = hoverHubAiMentionItem;

    function selectHubAiMentionItem(idx) {
        const item = hubAiMentionItems[idx];
        const el = _getHubAiInputEl();
        if (!item || !el) {
            _closeHubAiMentionPopover();
            return;
        }
        const existingLinked = _getHubAiInputLinkedWords();
        const alreadyLinked = existingLinked.some(x => x.word.toLowerCase() === item.word.toLowerCase());
        if (!alreadyLinked && existingLinked.length >= HUB_AI_MAX_LINKED_WORDS) {
            if (typeof showToast === 'function') showToast(`单次最多链接 ${HUB_AI_MAX_LINKED_WORDS} 个词条`);
            _closeHubAiMentionPopover();
            return;
        }

        let node = hubAiMentionNode;
        let start = hubAiMentionStart;
        let end = hubAiMentionEnd;
        if (!node || !node.isConnected || !el.contains(node)) {
            const live = _detectHubAiMentionTrigger(el);
            if (live) {
                node = live.node;
                start = live.start;
                end = live.end;
            }
        }

        const tokenEl = _createWordLinkTokenEl(item);
        if (node && node.nodeType === Node.TEXT_NODE && node.parentNode && start >= 0 && end >= start) {
            const val = String(node.nodeValue || '');
            const beforeText = val.slice(0, start);
            const afterText = val.slice(end);
            const parent = node.parentNode;
            if (beforeText) {
                parent.insertBefore(document.createTextNode(beforeText), node);
            }
            parent.insertBefore(tokenEl, node);
            const trailingStr = afterText
                ? (/^\s/.test(afterText) ? afterText : (' ' + afterText))
                : ' ';
            const afterNode = document.createTextNode(trailingStr);
            parent.insertBefore(afterNode, node);
            parent.removeChild(node);

            try {
                el.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    range.setStart(afterNode, 1);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            } catch (e) { }
        } else {
            el.appendChild(tokenEl);
            _placeCaretAfterNode(tokenEl, true);
        }

        _closeHubAiMentionPopover();
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        _updateComposerMetaUI();
    }
    window.selectHubAiMentionItem = selectHubAiMentionItem;

    function _refreshHubAiMentionMenu(ta, { immediate = false } = {}) {
        if (!_isHubAiMentionSupportedMode()) {
            if (hubAiMentionOpen) _closeHubAiMentionPopover();
            return;
        }
        const trigger = _detectHubAiMentionTrigger(ta);
        if (!trigger) {
            if (hubAiMentionOpen) _closeHubAiMentionPopover();
            return;
        }
        _closeHubAiLinkEditor();
        hubAiMentionNode = trigger.node;
        hubAiMentionStart = trigger.start;
        hubAiMentionEnd = trigger.end;
        const queryChanged = trigger.query !== hubAiMentionQuery;
        hubAiMentionQuery = trigger.query;
        if (queryChanged) hubAiMentionActiveIdx = 0;

        const runSearch = () => {
            hubAiMentionDebounceTimer = null;
            const liveTa = _getHubAiInputEl();
            const liveTrigger = _detectHubAiMentionTrigger(liveTa);
            if (!liveTrigger) {
                _closeHubAiMentionPopover();
                return;
            }
            hubAiMentionNode = liveTrigger.node;
            hubAiMentionStart = liveTrigger.start;
            hubAiMentionEnd = liveTrigger.end;
            hubAiMentionQuery = liveTrigger.query;
            let kbReady = false;
            if (window.AiKbManager && typeof window.AiKbManager.search === 'function') {
                const st = window.AiKbManager.getStatus();
                kbReady = Boolean(st && st.ready);
                if (!st.ready && !st.loading && !st.failed) {
                    window.AiKbManager.ensureLoaded().then(() => {
                        if (hubAiMentionOpen) {
                            const t2 = _getHubAiInputEl();
                            if (t2) _refreshHubAiMentionMenu(t2, { immediate: true });
                        }
                    }).catch(() => { });
                }
                hubAiMentionItems = window.AiKbManager.search(hubAiMentionQuery, { limit: 8, includeShici: true });
                const firstSpaceIdx = hubAiMentionQuery.search(/\s/);
                if (kbReady && firstSpaceIdx >= 0) {
                    const firstSeg = hubAiMentionQuery.slice(0, firstSpaceIdx).trim();
                    const prefixHasMatch = firstSeg
                        ? window.AiKbManager.search(firstSeg, { limit: 1, includeShici: true }).length > 0
                        : false;
                    if (!prefixHasMatch || hubAiMentionItems.length === 0) {
                        _closeHubAiMentionPopover();
                        return;
                    }
                }
            } else {
                hubAiMentionItems = [];
                if (/\s/.test(hubAiMentionQuery)) {
                    _closeHubAiMentionPopover();
                    return;
                }
            }
            _renderHubAiMentionMenu();
        };

        if (hubAiMentionDebounceTimer) {
            clearTimeout(hubAiMentionDebounceTimer);
            hubAiMentionDebounceTimer = null;
        }
        if (immediate || !hubAiMentionOpen) {
            runSearch();
        } else {
            hubAiMentionDebounceTimer = setTimeout(runSearch, 40);
        }
    }

    function _extractMentionedWordsFromText(text) {
        if (!text || !window.AiKbManager || typeof window.AiKbManager.lookupExact !== 'function') return [];
        const results = [];
        const seen = new Set();
        const regex = /(?:^|[\s,，。！？；：()（）【】\[\]「」“”'"、\u4e00-\u9fff])@([A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*){0,2}|[\u4e00-\u9fff]{1,6})/g;
        let match;
        while ((match = regex.exec(text)) !== null) {
            const rawSpan = match[1].trim();
            if (!rawSpan) continue;
            const parts = rawSpan.split(/\s+/);
            let hit = null;
            for (let len = parts.length; len >= 1; len--) {
                const cand = parts.slice(0, len).join(' ');
                const found = window.AiKbManager.lookupExact(cand, { allowShici: true });
                if (found) {
                    hit = found;
                    break;
                }
            }
            if (hit && !seen.has(hit.key)) {
                seen.add(hit.key);
                results.push(hit);
            }
        }
        return results;
    }

    function _getSystemPromptUnsupportedReason() {
        if (hubAiImageModeEnabled) return 'AI 生图不支持修改系统提示词';
        if (hubAiTranslateEnabled) return '翻译模式不支持修改系统提示词';
        if (hubAiDictateEnabled) return 'AI 听写不支持修改系统提示词';
        if (hubAiLiveEnabled) return '实时对话不支持修改系统提示词';
        return '';
    }

    function _updateTempAndPromptHeaderUI() {
        const tempBtn = document.getElementById('btn-hub-ai-temp-chat');
        const tempBadge = document.getElementById('hub-ai-temp-badge');
        const composer = document.getElementById('hub-ai-composer');
        const sysBtn = document.getElementById('btn-hub-ai-system-prompt');
        const ttsWrap = document.getElementById('hub-ai-tts-settings-wrap');
        const ttsBtn = document.getElementById('btn-hub-ai-tts-settings');
        const hideForStudio = Boolean(hubAiDictateEnabled || hubAiLiveEnabled);

        if (hideForStudio && hubAiOpenMenu === 'tts-settings') {
            _closeAllHubAiMenus();
        }
        if (tempBtn) {
            tempBtn.style.display = hideForStudio ? 'none' : '';
            tempBtn.classList.toggle('is-active', Boolean(hubAiTempMode));
            tempBtn.setAttribute('aria-pressed', hubAiTempMode ? 'true' : 'false');
            tempBtn.setAttribute('title', hubAiTempMode ? '退出临时对话' : '开启临时对话（不保存历史）');
        }
        if (tempBadge) {
            tempBadge.style.display = hubAiTempMode ? 'inline-flex' : 'none';
        }
        if (composer) {
            composer.classList.toggle('is-temp-mode', Boolean(hubAiTempMode));
        }
        const unsupportedReason = _getSystemPromptUnsupportedReason();
        const hasSysPrompt = !unsupportedReason && Boolean(hubAiSystemPrompt && hubAiSystemPrompt.trim());
        if (sysBtn) {
            sysBtn.style.display = hideForStudio ? 'none' : '';
            sysBtn.classList.toggle('is-disabled', Boolean(unsupportedReason));
            sysBtn.setAttribute('aria-disabled', unsupportedReason ? 'true' : 'false');
            sysBtn.classList.toggle('has-custom-prompt', hasSysPrompt);
            sysBtn.setAttribute(
                'title',
                unsupportedReason
                    || (hasSysPrompt ? `全局系统提示词（已设置：${hubAiSystemPrompt.slice(0, 20)}${hubAiSystemPrompt.length > 20 ? '…' : ''}）` : '全局系统提示词')
            );
        }
        if (ttsWrap) {
            ttsWrap.style.display = hideForStudio ? 'none' : '';
        }
        if (ttsBtn) {
            ttsBtn.style.display = hideForStudio ? 'none' : '';
        }
    }

    function _measureFlexRowContentWidth(container, gapPx) {
        if (!container) return 0;
        let total = 0;
        let count = 0;
        const children = container.children;
        for (let i = 0; i < children.length; i++) {
            const ch = children[i];
            if (!ch || ch.offsetParent === null) continue;
            // 对于下拉菜单包装器，仅测量触发按钮本身宽度，忽略 position:absolute 展开的菜单面板
            const target = ch.classList.contains('hub-ai-dropdown')
                ? (ch.querySelector(':scope > .hub-ai-menu-trigger') || ch)
                : ch;
            const w = target.getBoundingClientRect().width;
            if (w > 0) {
                total += w;
                count++;
            }
        }
        if (count > 1) total += (count - 1) * gapPx;
        return total;
    }

    function _syncFloatingModesVisibility() {
        const floatBar = document.getElementById('hub-ai-floating-modes');
        const optsBar = document.getElementById('hub-ai-floating-opts');
        const footer = document.getElementById('hub-ai-composer-footer');
        if (!footer) return;
        const isFloatingLayout = footer.classList.contains('is-floating-modes');
        const hasActiveMode = Boolean(hubAiSearchEnabled || hubAiTranslateEnabled || hubAiDictateEnabled || hubAiLiveEnabled || hubAiImageModeEnabled);
        const hasComposerOverlay = Boolean(hubAiMentionOpen || (hubAiEditingLinkToken && !hubAiEditingLinkReadonly));
        if (floatBar) {
            const shouldShow = Boolean(isFloatingLayout && !hasActiveMode && !hubAiComposerCollapsed && !hasComposerOverlay);
            floatBar.hidden = !shouldShow;
            if (shouldShow) {
                const activeModel = _getActiveModelDef();
                const supportsSearch = _modelSupportsSearch(activeModel);
                const floatSearchBtn = document.getElementById('btn-hub-ai-float-search');
                if (floatSearchBtn) floatSearchBtn.style.display = supportsSearch ? 'inline-flex' : 'none';
            }
        }
        if (optsBar) {
            const hasVisibleOpt = Array.from(optsBar.children).some(el => el.style && el.style.display !== 'none' && !el.hidden);
            const showOpts = Boolean(isFloatingLayout && hasActiveMode && hasVisibleOpt && !hubAiComposerCollapsed && !hasComposerOverlay);
            optsBar.hidden = !showOpts;
        }
    }

    function _syncComposerToolbarCompact() {
        const footer = document.getElementById('hub-ai-composer-footer');
        if (!footer || !footer.offsetParent) return;
        const leftEl = footer.querySelector('.hub-ai-composer-left');
        const rightEl = footer.querySelector('.hub-ai-composer-right');
        const optsBar = document.getElementById('hub-ai-floating-opts');
        const thinkWrap = document.getElementById('hub-ai-thinking-wrap');
        const modelWrap = document.getElementById('hub-ai-model-wrap');
        const attachWrap = document.getElementById('hub-ai-attach-wrap');
        const trBtn = document.getElementById('btn-hub-ai-translate-mode');
        const trLangWrap = document.getElementById('hub-ai-tr-lang-wrap');
        const trFmtWrap = document.getElementById('hub-ai-tr-format-wrap');
        const imgBtn = document.getElementById('btn-hub-ai-image');
        const imgMoreWrap = document.getElementById('hub-ai-img-more-wrap');
        if (!leftEl || !rightEl) return;

        // 先还原宽屏布局顺序再测量完整单行宽度
        footer.classList.remove('is-compact-modes', 'is-floating-modes', 'has-no-active-mode');
        if (thinkWrap && thinkWrap.parentNode !== leftEl) {
            if (attachWrap && attachWrap.parentNode === leftEl) {
                leftEl.insertBefore(thinkWrap, attachWrap.nextSibling);
            } else {
                leftEl.insertBefore(thinkWrap, leftEl.firstChild);
            }
        }
        if (trLangWrap && trLangWrap.parentNode !== leftEl) {
            if (trBtn && trBtn.parentNode === leftEl) leftEl.insertBefore(trLangWrap, trBtn.nextSibling);
            else leftEl.appendChild(trLangWrap);
        }
        if (trFmtWrap && trFmtWrap.parentNode !== leftEl) {
            if (trLangWrap && trLangWrap.parentNode === leftEl) leftEl.insertBefore(trFmtWrap, trLangWrap.nextSibling);
            else leftEl.appendChild(trFmtWrap);
        }
        if (imgMoreWrap && imgMoreWrap.parentNode !== leftEl) {
            if (imgBtn && imgBtn.parentNode === leftEl) leftEl.insertBefore(imgMoreWrap, imgBtn.nextSibling);
            else leftEl.appendChild(imgMoreWrap);
        }

        const cs = window.getComputedStyle ? window.getComputedStyle(footer) : null;
        const padX = cs ? ((parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)) : 22;
        const avail = footer.clientWidth - padX;
        if (avail <= 0) return;

        const hasActiveMode = Boolean(hubAiSearchEnabled || hubAiTranslateEnabled || hubAiDictateEnabled || hubAiLiveEnabled || hubAiImageModeEnabled);
        const leftW = _measureFlexRowContentWidth(leftEl, 6);
        const rightW = _measureFlexRowContentWidth(rightEl, 6);
        const currentNeeded = leftW + rightW + 10;
        if (!hasActiveMode) {
            hubAiLastWideFooterNeeded = currentNeeded;
        }
        const fullNeeded = hasActiveMode
            ? Math.max(currentNeeded, hubAiLastWideFooterNeeded || 540)
            : currentNeeded;

        if (fullNeeded > avail) {
            footer.classList.add('is-floating-modes');
            footer.classList.toggle('has-no-active-mode', !hasActiveMode);
            if (optsBar && hasActiveMode) {
                if (hubAiImageModeEnabled) {
                    if (imgMoreWrap) optsBar.appendChild(imgMoreWrap);
                    if (thinkWrap) optsBar.appendChild(thinkWrap);
                } else if (hubAiTranslateEnabled) {
                    if (trLangWrap) optsBar.appendChild(trLangWrap);
                    if (trFmtWrap) optsBar.appendChild(trFmtWrap);
                } else if (hubAiSearchEnabled) {
                    if (thinkWrap) optsBar.appendChild(thinkWrap);
                } else if (thinkWrap && modelWrap && thinkWrap.parentNode !== rightEl) {
                    rightEl.insertBefore(thinkWrap, modelWrap);
                }
            } else if (thinkWrap && modelWrap && thinkWrap.parentNode !== rightEl) {
                rightEl.insertBefore(thinkWrap, modelWrap);
            }
            if (hasActiveMode) {
                const narrowLeftW = _measureFlexRowContentWidth(leftEl, 6);
                const narrowRightW = _measureFlexRowContentWidth(rightEl, 6);
                if (narrowLeftW + narrowRightW + 10 > avail) {
                    footer.classList.add('is-compact-modes');
                }
            }
        }
        _syncFloatingModesVisibility();
    }

    function _updateComposerMetaUI() {
        const balancePill = document.getElementById('hub-ai-balance-pill');
        const sendBtn = document.getElementById('btn-hub-ai-send');
        const searchBtn = document.getElementById('btn-hub-ai-search');
        const translateBtn = document.getElementById('btn-hub-ai-translate-mode');
        const dictateBtn = document.getElementById('btn-hub-ai-dictate');
        const liveBtn = document.getElementById('btn-hub-ai-live');
        const imageBtn = document.getElementById('btn-hub-ai-image');
        const composer = document.getElementById('hub-ai-composer');
        const inputEl = _getHubAiInputEl();

        const activeModel = _getActiveModelDef();
        const isFree = !hubAiImageModeEnabled
            && !hubAiDictateEnabled
            && !hubAiLiveEnabled
            && !(hubAiTranslateEnabled && !_getHubAiModelRuntimeState(_getActiveTranslateModelDef()).isFree)
            && Boolean(activeModel && _getHubAiModelRuntimeState(activeModel).isFree);
        const supportsSearch = _modelSupportsSearch(activeModel);
        const authorized = _isAuthorizedPaidAi();
        const usageWrap = document.getElementById('hub-ai-usage-wrap');
        if (usageWrap) usageWrap.style.display = authorized ? 'inline-flex' : 'none';
        const balance = (authorized && typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function')
            ? CoinManager.getBalance()
            : 0;

        _renderThinkingMenu();
        _renderTranslateLangMenu();
        _renderImageOptionMenus();
        _updateTempAndPromptHeaderUI();
        _syncHubAiStudioStage();
        _syncHubAiQuoteUI();
        _syncHubAiImgEditUI();
        _renderHubAiAttachmentsBar();

        if (!supportsSearch && hubAiSearchEnabled) {
            hubAiSearchEnabled = false;
        }
        const effectiveImage = Boolean(hubAiImageModeEnabled);
        const effectiveDictate = Boolean(!effectiveImage && hubAiDictateEnabled);
        const effectiveLive = Boolean(!effectiveImage && !effectiveDictate && hubAiLiveEnabled);
        const effectiveTranslate = Boolean(!effectiveImage && !effectiveDictate && !effectiveLive && hubAiTranslateEnabled);
        const effectiveSearch = Boolean(!effectiveImage && !effectiveDictate && !effectiveLive && !effectiveTranslate && supportsSearch && hubAiSearchEnabled);
        const effectiveAutoWordtrace = Boolean(!effectiveImage && !effectiveDictate && !effectiveLive && !effectiveTranslate && !effectiveSearch && _hasHubAiInputWordLinks());

        if (translateBtn) {
            translateBtn.style.display = (effectiveSearch || effectiveImage || effectiveDictate || effectiveLive) ? 'none' : 'inline-flex';
            translateBtn.setAttribute('aria-checked', effectiveTranslate ? 'true' : 'false');
            translateBtn.classList.toggle('is-active', effectiveTranslate);
        }
        if (dictateBtn) {
            dictateBtn.style.display = (effectiveSearch || effectiveImage || effectiveTranslate || effectiveLive) ? 'none' : 'inline-flex';
            dictateBtn.setAttribute('aria-checked', effectiveDictate ? 'true' : 'false');
            dictateBtn.classList.toggle('is-active', effectiveDictate);
        }
        if (liveBtn) {
            liveBtn.style.display = (effectiveSearch || effectiveImage || effectiveTranslate || effectiveDictate) ? 'none' : 'inline-flex';
            liveBtn.setAttribute('aria-checked', effectiveLive ? 'true' : 'false');
            liveBtn.classList.toggle('is-active', effectiveLive);
        }
        if (imageBtn) {
            imageBtn.style.display = (effectiveSearch || effectiveTranslate || effectiveDictate || effectiveLive) ? 'none' : 'inline-flex';
            imageBtn.setAttribute('aria-checked', effectiveImage ? 'true' : 'false');
            imageBtn.classList.toggle('is-active', effectiveImage);
        }
        if (composer) {
            const hideComposer = Boolean(effectiveDictate || effectiveLive);
            composer.hidden = hideComposer;
            composer.classList.toggle('is-wordtrace-mode', effectiveAutoWordtrace);
            composer.classList.toggle('is-translate-mode', effectiveTranslate);
            composer.classList.toggle('is-dictate-mode', effectiveDictate);
            composer.classList.toggle('is-live-mode', effectiveLive);
            composer.classList.toggle('is-image-mode', effectiveImage);
            const composerWrap = composer.closest('.hub-ai-composer-wrap');
            if (composerWrap) {
                composerWrap.classList.toggle('is-studio-hidden', hideComposer);
            }
        }
        const attachWrap = document.getElementById('hub-ai-attach-wrap');
        const hideAttach = Boolean(effectiveImage || effectiveDictate || effectiveLive);
        if (attachWrap) {
            attachWrap.hidden = hideAttach;
            if (hideAttach && hubAiOpenMenu === 'attach') _closeAllHubAiMenus();
            else if (hubAiOpenMenu === 'attach') _renderAttachMenu();
        }
        const attachBtn = document.getElementById('btn-hub-ai-attach');
        if (attachBtn) {
            attachBtn.hidden = hideAttach;
        }
        if (inputEl) {
            const trModelDef = _getActiveTranslateModelDef();
            const nextPlaceholder = effectiveImage
                ? (hubAiEditingImageTarget
                    ? `描述如何修改这张图片（第 ${hubAiEditingImageTarget.editRound + 1}/${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮）...`
                    : '描述你想生成的图片...')
                : (effectiveDictate
                    ? '输入文字或点击上方麦克风听写...'
                    : (effectiveLive
                        ? '输入文字或点击上方开始语音对话...'
                        : (effectiveTranslate
                            ? (trModelDef.trKind === 'batch'
                                ? '每行一条，批量翻译...'
                                : (trModelDef.trKind === 'live_s2s'
                                    ? '点击上方开始实时语音翻译...'
                                    : '请输入要翻译的内容...'))
                            : '请输入问题...')));
            if (inputEl.tagName === 'TEXTAREA') {
                inputEl.placeholder = nextPlaceholder;
            } else {
                inputEl.dataset.placeholder = nextPlaceholder;
            }
        }
        _syncHubAiInputEmptyState();

        if (searchBtn) {
            if (supportsSearch && !effectiveImage && !effectiveTranslate && !effectiveDictate && !effectiveLive) {
                searchBtn.style.display = 'inline-flex';
                searchBtn.setAttribute('aria-checked', effectiveSearch ? 'true' : 'false');
                searchBtn.classList.toggle('is-active', effectiveSearch);
            } else {
                searchBtn.style.display = 'none';
                searchBtn.setAttribute('aria-checked', 'false');
                searchBtn.classList.remove('is-active');
            }
        }

        if (balancePill) {
            if (authorized && (!isFree || effectiveImage || hubAiPendingAttachments.length > 0)) {
                balancePill.style.display = 'inline-flex';
                balancePill.setAttribute('aria-label', `词币余额 ${balance}`);
                balancePill.innerHTML = `${HUB_AI_COIN_SVG}<span>${balance}</span>`;
            } else {
                balancePill.style.display = 'none';
            }
        }

        if (sendBtn) {
            if (_isActiveSessionGenerating()) {
                sendBtn.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">stop</span>';
                sendBtn.setAttribute('aria-label', '停止生成');
                sendBtn.setAttribute('title', '停止生成');
            } else {
                sendBtn.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">arrow_upward</span>';
                sendBtn.setAttribute('aria-label', effectiveImage ? '生成图片' : '发送消息');
                sendBtn.setAttribute('title', effectiveImage ? '生成图片' : '发送');
            }
        }

        requestAnimationFrame(_syncComposerToolbarCompact);
    }

    function _renderHistoryList() {
        const listEl = document.getElementById('hub-ai-history-list');
        if (!listEl) return;
        if (!hubAiSessions.length) {
            listEl.innerHTML = '<div class="hub-ai-history-empty">暂无记录</div>';
            return;
        }
        const canPatchInPlace = !hubAiRenamingSessionId
            && !listEl.querySelector('.is-renaming')
            && listEl.children.length === hubAiSessions.length
            && Array.prototype.every.call(listEl.children, (child, i) => (
                child.classList
                && child.classList.contains('hub-ai-history-item')
                && child.dataset.sessionId === String(hubAiSessions[i].id)
            ));
        if (canPatchInPlace) {
            hubAiSessions.forEach((s, i) => {
                const itemEl = listEl.children[i];
                const isActive = !hubAiTempMode && s.id === hubAiActiveSessionId;
                const isGenerating = _isSessionGenerating(s.id);
                const displayTitle = _stripSessionTitlePrefix(s.title) || '新对话';
                const modeLabel = _getSessionHistoryModeLabel(s);
                const timeText = _formatShortTime(s.updatedAt);

                itemEl.classList.toggle('active', isActive);
                const titleEl = itemEl.querySelector('.hub-ai-history-item-title');
                if (titleEl && titleEl.textContent !== displayTitle) {
                    titleEl.textContent = displayTitle;
                }
                const titleRow = itemEl.querySelector('.hub-ai-history-item-title-row');
                if (titleRow) {
                    let dotEl = titleRow.querySelector('.hub-ai-history-pending-dot');
                    if (isGenerating && !dotEl) {
                        dotEl = document.createElement('span');
                        dotEl.className = 'hub-ai-history-pending-dot';
                        dotEl.title = '正在后台生成';
                        dotEl.setAttribute('aria-label', '正在后台生成');
                        titleRow.appendChild(dotEl);
                    } else if (!isGenerating && dotEl) {
                        dotEl.remove();
                    }
                }
                const metaInner = itemEl.querySelector('.hub-ai-history-item-meta-inner');
                if (metaInner) {
                    let modeEl = metaInner.querySelector('.hub-ai-history-item-mode');
                    if (modeLabel) {
                        if (!modeEl) {
                            modeEl = document.createElement('span');
                            modeEl.className = 'hub-ai-history-item-mode';
                            metaInner.insertBefore(modeEl, metaInner.firstChild);
                        }
                        if (modeEl.textContent !== modeLabel) modeEl.textContent = modeLabel;
                    } else if (modeEl) {
                        modeEl.remove();
                    }
                    const timeEl = metaInner.querySelector('.hub-ai-history-item-time');
                    if (timeEl && timeEl.textContent !== timeText) {
                        timeEl.textContent = timeText;
                    }
                }
            });
            return;
        }
        listEl.innerHTML = hubAiSessions.map(s => {
            const isActive = !hubAiTempMode && s.id === hubAiActiveSessionId;
            const isRenaming = s.id === hubAiRenamingSessionId;
            const safeId = _safeEsc(s.id);
            if (isRenaming) {
                return `
                    <div class="hub-ai-history-item is-renaming ${isActive ? 'active' : ''}" data-session-id="${safeId}" onclick="event.stopPropagation()">
                        <div class="hub-ai-history-item-main">
                            <input
                                type="text"
                                id="hub-ai-rename-input-${safeId}"
                                class="hub-ai-history-rename-input"
                                value="${_safeEsc(s.title || '新对话')}"
                                maxlength="40"
                                aria-label="重命名对话"
                                onclick="event.stopPropagation()"
                                onkeydown="if(event.key==='Enter'){event.preventDefault();commitRenameHubAiSession('${safeId}', this.value);}else if(event.key==='Escape'){event.preventDefault();cancelRenameHubAiSession();}"
                                onblur="commitRenameHubAiSession('${safeId}', this.value)"
                            >
                        </div>
                    </div>
                `;
            }
            const isGenerating = _isSessionGenerating(s.id);
            const displayTitle = _stripSessionTitlePrefix(s.title) || '新对话';
            const modeLabel = _getSessionHistoryModeLabel(s);
            return `
                <div class="hub-ai-history-item ${isActive ? 'active' : ''}" data-session-id="${safeId}" role="button" tabindex="0" onclick="selectHubAiSession('${safeId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selectHubAiSession('${safeId}');}">
                    <div class="hub-ai-history-item-main">
                        <div class="hub-ai-history-item-title-row">
                            <div class="hub-ai-history-item-title">${_safeEsc(displayTitle)}</div>
                            ${isGenerating ? '<span class="hub-ai-history-pending-dot" title="正在后台生成" aria-label="正在后台生成"></span>' : ''}
                        </div>
                        <div class="hub-ai-history-item-meta">
                            <div class="hub-ai-history-item-meta-inner">
                                ${modeLabel ? `<span class="hub-ai-history-item-mode">${_safeEsc(modeLabel)}</span>` : ''}
                                <span class="hub-ai-history-item-time">${_safeEsc(_formatShortTime(s.updatedAt))}</span>
                            </div>
                        </div>
                    </div>
                    <div class="hub-ai-history-item-actions" onclick="event.stopPropagation()">
                        <button type="button" class="hub-ai-history-action-btn" onclick="startRenameHubAiSession('${safeId}', event)" title="重命名" aria-label="重命名对话">
                            <span class="material-symbols-rounded" aria-hidden="true">edit</span>
                        </button>
                        <button type="button" class="hub-ai-history-del-btn" onclick="deleteHubAiSession('${safeId}', event)" title="删除对话" aria-label="删除对话">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        if (hubAiRenamingSessionId) {
            const inp = document.getElementById(`hub-ai-rename-input-${hubAiRenamingSessionId}`);
            if (inp) {
                setTimeout(() => {
                    try { inp.focus(); inp.select(); } catch (e) { }
                }, 0);
            }
        }
    }

    function startRenameHubAiSession(sessionId, event) {
        if (event) event.stopPropagation();
        if (!sessionId) return;
        hubAiRenamingSessionId = sessionId;
        _renderHistoryList();
    }
    window.startRenameHubAiSession = startRenameHubAiSession;

    function commitRenameHubAiSession(sessionId, rawTitle) {
        if (hubAiRenamingSessionId !== sessionId) return;
        hubAiRenamingSessionId = null;
        const trimmed = String(rawTitle || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        const session = hubAiSessions.find(s => s.id === sessionId);
        if (session && trimmed) {
            session.title = trimmed;
            session.customRenamed = true;
            _saveSessions();
        }
        _renderHistoryList();
        const active = _getActiveSession();
        const titleEl = document.getElementById('hub-ai-active-title');
        if (titleEl && active && active.id === sessionId && active.messages && active.messages.length > 0) {
            titleEl.textContent = active.title || '';
        }
    }
    window.commitRenameHubAiSession = commitRenameHubAiSession;

    function cancelRenameHubAiSession() {
        if (!hubAiRenamingSessionId) return;
        hubAiRenamingSessionId = null;
        _renderHistoryList();
    }
    window.cancelRenameHubAiSession = cancelRenameHubAiSession;

    function _setHubAiComposerCollapsed(collapsed, { immediate = false } = {}) {
        const next = Boolean(collapsed);
        const composer = document.getElementById('hub-ai-composer');
        const floatBar = document.getElementById('hub-ai-floating-modes');
        if (!composer) {
            hubAiComposerCollapsed = false;
            return;
        }
        if (next === hubAiComposerCollapsed) {
            composer.classList.toggle('is-collapsed', next);
            _syncFloatingModesVisibility();
            return;
        }
        hubAiComposerCollapsed = next;
        hubAiScrollUpAccum = 0;
        if (hubAiComposerExpandAnimTimer) {
            clearTimeout(hubAiComposerExpandAnimTimer);
            hubAiComposerExpandAnimTimer = null;
        }
        composer.classList.remove('is-expanding');
        if (floatBar) floatBar.classList.remove('is-expanding');
        if (next) {
            _closeAllHubAiMenus();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            const ta = _getHubAiInputEl();
            if (ta && document.activeElement === ta) {
                try { ta.blur(); } catch (e) { }
            }
        }
        composer.classList.toggle('is-collapsed', next);
        if (!next) {
            // 同步计算展开后的精确高度与工具栏排版，首帧直接落位，避免按钮突现后二次微小位移
            _autoResizeComposer();
            _syncComposerToolbarCompact();
            if (hubAiAutoFollowBottom) {
                requestAnimationFrame(() => _scrollMessagesToBottom({ force: false }));
            }
            if (!immediate && !_prefersReducedMotion()) {
                composer.classList.add('is-expanding');
                if (floatBar && !floatBar.hidden) floatBar.classList.add('is-expanding');
                hubAiComposerExpandAnimTimer = setTimeout(() => {
                    composer.classList.remove('is-expanding');
                    if (floatBar) floatBar.classList.remove('is-expanding');
                    hubAiComposerExpandAnimTimer = null;
                }, 180);
            }
        } else {
            _syncFloatingModesVisibility();
        }
    }

    function _scrollMessagesToBottom({ force = false } = {}) {
        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (!scroller) return;
        if (force) {
            hubAiAutoFollowBottom = true;
            hubAiUserTouchingScroll = false;
        } else if (!hubAiAutoFollowBottom || hubAiUserTouchingScroll) {
            return;
        }
        const targetTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        hubAiProgrammaticScrollTop = targetTop;
        scroller.scrollTop = targetTop;
        hubAiLastScrollTop = targetTop;
    }

    function _openAiImageDb() {
        if (hubAiImageDbPromise) return hubAiImageDbPromise;
        if (typeof window === 'undefined' || !window.indexedDB) {
            return Promise.resolve(null);
        }
        hubAiImageDbPromise = new Promise((resolve) => {
            try {
                const req = window.indexedDB.open(HUB_AI_IMAGE_DB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(HUB_AI_IMAGE_STORE_NAME)) {
                        const store = db.createObjectStore(HUB_AI_IMAGE_STORE_NAME, { keyPath: 'id' });
                        store.createIndex('ts', 'ts', { unique: false });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => {
                    hubAiImageDbPromise = null;
                    resolve(null);
                };
                req.onblocked = () => resolve(null);
            } catch (e) {
                hubAiImageDbPromise = null;
                resolve(null);
            }
        });
        return hubAiImageDbPromise;
    }

    function _pruneAiImageDb(db) {
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(HUB_AI_IMAGE_STORE_NAME, 'readwrite');
                const store = tx.objectStore(HUB_AI_IMAGE_STORE_NAME);
                const countReq = store.count();
                countReq.onsuccess = () => {
                    const excess = (countReq.result || 0) - HUB_AI_IMAGE_MAX_STORED;
                    if (excess <= 0) {
                        resolve();
                        return;
                    }
                    let removed = 0;
                    const cursorReq = store.indexNames.contains('ts')
                        ? store.index('ts').openCursor()
                        : store.openCursor();
                    cursorReq.onsuccess = () => {
                        const cursor = cursorReq.result;
                        if (cursor && removed < excess) {
                            cursor.delete();
                            removed++;
                            cursor.continue();
                        } else {
                            resolve();
                        }
                    };
                    cursorReq.onerror = () => resolve();
                };
                countReq.onerror = () => resolve();
            } catch (e) {
                resolve();
            }
        });
    }

    function _idbSaveAiImage(imageId, dataUrl) {
        return _openAiImageDb().then(db => {
            if (!db) return false;
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(HUB_AI_IMAGE_STORE_NAME, 'readwrite');
                    tx.objectStore(HUB_AI_IMAGE_STORE_NAME).put({ id: imageId, dataUrl, ts: Date.now() });
                    tx.oncomplete = () => {
                        _pruneAiImageDb(db).catch(() => { });
                        resolve(true);
                    };
                    tx.onerror = () => resolve(false);
                    tx.onabort = () => resolve(false);
                } catch (e) {
                    resolve(false);
                }
            });
        }).catch(() => false);
    }

    function _idbLoadAiImage(imageId) {
        return _openAiImageDb().then(db => {
            if (!db) return '';
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(HUB_AI_IMAGE_STORE_NAME, 'readonly');
                    const req = tx.objectStore(HUB_AI_IMAGE_STORE_NAME).get(imageId);
                    req.onsuccess = () => resolve(req.result && typeof req.result.dataUrl === 'string' ? req.result.dataUrl : '');
                    req.onerror = () => resolve('');
                } catch (e) {
                    resolve('');
                }
            });
        }).catch(() => '');
    }

    function _getAiImageCacheUrl(imageId) {
        const rel = `/__ai_img__/${encodeURIComponent(imageId)}`;
        try {
            if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
                return new URL(rel, window.location.origin).href;
            }
        } catch (e) { }
        return rel;
    }

    function _saveAiImageToLocalFallback(imageId, dataUrl) {
        try {
            if (!dataUrl || dataUrl.length > 1800000) return false;
            const key = HUB_AI_IMAGE_LS_PREFIX + imageId;
            // 仅保留最近 3 张兜底图，避免占满 localStorage 配额
            const existing = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(HUB_AI_IMAGE_LS_PREFIX)) existing.push(k);
            }
            while (existing.length >= 3) {
                const dropKey = existing.shift();
                try { localStorage.removeItem(dropKey); } catch (e) { }
            }
            localStorage.setItem(key, dataUrl);
            return true;
        } catch (e) {
            return false;
        }
    }

    async function _saveAiImageToCache(imageId, dataUrl) {
        if (!imageId || !dataUrl) return;
        hubAiImageDataUrlMap.set(imageId, dataUrl);
        if (!hubAiStoragePersistAsked && typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
            hubAiStoragePersistAsked = true;
            navigator.storage.persist().catch(() => { });
        }
        // 1. 首选 IndexedDB（兼容 HTTPS / HTTP 局域网 / 手机端 / WebView，大容量且持久）
        const savedIdb = await _idbSaveAiImage(imageId, dataUrl);
        // 2. 镜像写入 CacheStorage（HTTPS 下提供双保险）
        let savedCache = false;
        try {
            if (typeof window !== 'undefined' && window.caches && typeof window.caches.open === 'function') {
                const cache = await window.caches.open(HUB_AI_IMAGE_CACHE_NAME);
                await cache.put(_getAiImageCacheUrl(imageId), new Response(dataUrl, {
                    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                }));
                savedCache = true;
            }
        } catch (e) { }
        // 3. 若两者均不可用（如受限无痕 WebView），回退到 localStorage 兜底
        if (!savedIdb && !savedCache) {
            _saveAiImageToLocalFallback(imageId, dataUrl);
        }
    }

    async function _loadAiImageFromCache(imageId) {
        if (!imageId) return '';
        if (hubAiImageDataUrlMap.has(imageId)) {
            return hubAiImageDataUrlMap.get(imageId) || '';
        }
        // 1. 优先读取 IndexedDB
        const idbUrl = await _idbLoadAiImage(imageId);
        if (idbUrl) {
            hubAiImageDataUrlMap.set(imageId, idbUrl);
            return idbUrl;
        }
        // 2. 兼容读取旧版/HTTPS CacheStorage，并自动迁移回 IndexedDB
        try {
            if (typeof window !== 'undefined' && window.caches && typeof window.caches.open === 'function') {
                const cache = await window.caches.open(HUB_AI_IMAGE_CACHE_NAME);
                const resp = (await cache.match(_getAiImageCacheUrl(imageId)))
                    || (await cache.match(`/__ai_img__/${encodeURIComponent(imageId)}`));
                if (resp) {
                    const dataUrl = await resp.text();
                    if (dataUrl) {
                        hubAiImageDataUrlMap.set(imageId, dataUrl);
                        _idbSaveAiImage(imageId, dataUrl).catch(() => { });
                        return dataUrl;
                    }
                }
            }
        } catch (e) { }
        // 3. 读取 localStorage 兜底
        try {
            const lsUrl = localStorage.getItem(HUB_AI_IMAGE_LS_PREFIX + imageId);
            if (lsUrl) {
                hubAiImageDataUrlMap.set(imageId, lsUrl);
                _idbSaveAiImage(imageId, lsUrl).catch(() => { });
                return lsUrl;
            }
        } catch (e) { }
        return '';
    }

    function _hydrateVisibleAiImages() {
        const imgs = document.querySelectorAll('#hub-ai-messages-list img.hub-ai-gen-img[data-img-id]');
        imgs.forEach(img => {
            const imgId = img.dataset.imgId;
            if (!imgId || img.dataset.hydrated === '1') return;
            const applyLoaded = (url) => {
                if (!img.isConnected) return;
                img.src = url;
                if (img.dataset.altText) img.alt = img.dataset.altText;
                img.dataset.hydrated = '1';
                img.classList.remove('is-loading');
            };
            const cached = hubAiImageDataUrlMap.get(imgId);
            if (cached) {
                applyLoaded(cached);
                return;
            }
            _loadAiImageFromCache(imgId).then(url => {
                if (!img.isConnected) return;
                if (url) {
                    applyLoaded(url);
                } else {
                    const frame = img.closest('.hub-ai-gen-img-frame');
                    const msgIdx = Number(img.dataset.msgIdx);
                    if (frame) {
                        frame.classList.remove('is-transparent-bg');
                        frame.innerHTML = `
                            <div class="hub-ai-gen-img-expired">
                                <span class="material-symbols-rounded" aria-hidden="true">image_not_supported</span>
                                <span>图片缓存已失效</span>
                                ${Number.isFinite(msgIdx) && msgIdx >= 0 ? `<button type="button" class="hub-ai-gen-img-retry-btn" onclick="retryHubAiMessage(${msgIdx})">重新生成</button>` : ''}
                            </div>
                        `;
                    }
                }
            }).catch(() => { });
        });
    }

    function _triggerImageDownload(dataUrl, fileName) {
        if (!dataUrl) {
            if (typeof showToast === 'function') showToast('图片数据暂不可用');
            return;
        }
        try {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = fileName || `wordtrace-ai-${Date.now()}.png`;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (typeof showToast === 'function') showToast('已开始下载图片');
        } catch (e) {
            if (typeof showToast === 'function') showToast('下载失败，请长按图片保存');
        }
    }

    async function downloadHubAiMessageImage(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.imageId) return;
        const dataUrl = await _loadAiImageFromCache(msg.imageId);
        const ext = (msg.imageMime && msg.imageMime.includes('jpeg')) ? 'jpg' : ((msg.imageMime && msg.imageMime.includes('webp')) ? 'webp' : 'png');
        const safeRatio = String(msg.imageRatio || '1x1').replace(':', 'x');
        _triggerImageDownload(dataUrl, `wordtrace-${safeRatio}-${msg.imageSize || '1K'}.${ext}`);
    }
    window.downloadHubAiMessageImage = downloadHubAiMessageImage;

    async function openHubAiImageLightbox(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.imageId) return;
        const dataUrl = await _loadAiImageFromCache(msg.imageId);
        if (!dataUrl) {
            if (typeof showToast === 'function') showToast('图片本地缓存已过期');
            return;
        }
        const dlg = document.getElementById('dialog-ai-image-preview');
        const imgEl = document.getElementById('hub-ai-img-lightbox-img');
        const metaEl = document.getElementById('hub-ai-img-lightbox-meta');
        const promptEl = document.getElementById('hub-ai-img-lightbox-prompt');
        if (!dlg || !imgEl) return;

        if (!hubAiLightboxBound) {
            hubAiLightboxBound = true;
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) dlg.close();
                    pressedOutside = false;
                });
            }
        }

        const ext = (msg.imageMime && msg.imageMime.includes('jpeg')) ? 'jpg' : ((msg.imageMime && msg.imageMime.includes('webp')) ? 'webp' : 'png');
        const safeRatio = String(msg.imageRatio || '1x1').replace(':', 'x');
        const ratioDisplay = msg.imageRatio ? (msg.imageRatio === 'auto' ? '自动比例' : msg.imageRatio) : '';
        const metaStr = `${msg.modelLabel || HUB_AI_IMAGE_MODEL_LABEL}${ratioDisplay ? ` · ${ratioDisplay}` : ''}${msg.imageSize ? ` · ${msg.imageSize}` : ''}`;
        const editRound = Number(msg.imageEditRound) || 0;
        hubAiLightboxState = {
            dataUrl,
            fileName: `wordtrace-${safeRatio}-${msg.imageSize || '1K'}.${ext}`,
            meta: metaStr,
            prompt: msg.imagePrompt || '',
            msgIdx: idx,
            editRound
        };
        const lbEditBtn = document.getElementById('btn-hub-ai-lightbox-edit');
        if (lbEditBtn) {
            lbEditBtn.hidden = editRound >= HUB_AI_IMAGE_MAX_EDIT_ROUNDS;
            lbEditBtn.title = `继续修改此图（还可修改 ${Math.max(0, HUB_AI_IMAGE_MAX_EDIT_ROUNDS - editRound)} 轮）`;
        }
        const stageEl = dlg.querySelector('.hub-ai-img-lightbox-stage');
        if (stageEl) stageEl.classList.toggle('is-transparent-bg', msg.imageBackground === 'transparent');
        imgEl.src = dataUrl;
        if (metaEl) metaEl.textContent = metaStr;
        if (promptEl) promptEl.textContent = msg.imagePrompt || '';
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
    }
    window.openHubAiImageLightbox = openHubAiImageLightbox;

    function downloadLightboxHubAiImage() {
        if (!hubAiLightboxState || !hubAiLightboxState.dataUrl) return;
        _triggerImageDownload(hubAiLightboxState.dataUrl, hubAiLightboxState.fileName);
    }
    window.downloadLightboxHubAiImage = downloadLightboxHubAiImage;

    function _getPendingAttachmentsCoinCost() {
        return hubAiPendingAttachments.reduce((sum, a) => sum + (Number(a && a.coinCost) || 0), 0);
    }

    function _compressImageDataUrlForUpload(dataUrl, { maxEdge = 1024, quality = 0.78, maxBytes = 350 * 1024, mime = 'image/jpeg' } = {}) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                try {
                    const origW = img.naturalWidth || img.width || 1;
                    const origH = img.naturalHeight || img.height || 1;
                    let scale = Math.min(1, maxEdge / Math.max(origW, origH));
                    let q = quality;
                    const outMime = (mime === 'image/png' || mime === 'image/webp') ? mime : 'image/jpeg';
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    if (!ctx) { reject(new Error('canvas unavailable')); return; }

                    for (let step = 0; step < 5; step++) {
                        const w = Math.max(1, Math.round(origW * scale));
                        const h = Math.max(1, Math.round(origH * scale));
                        canvas.width = w;
                        canvas.height = h;
                        ctx.clearRect(0, 0, w, h);
                        const resMime = (step >= 2) ? 'image/jpeg' : outMime;
                        if (resMime === 'image/jpeg') {
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(0, 0, w, h);
                        }
                        ctx.drawImage(img, 0, 0, w, h);
                        const outUrl = resMime === 'image/png' ? canvas.toDataURL(resMime) : canvas.toDataURL(resMime, q);
                        const b64 = (outUrl.split(',')[1] || '');
                        const approxBytes = Math.floor(b64.length * 0.75);
                        if (approxBytes <= maxBytes || step === 4) {
                            resolve({ dataUrl: outUrl, base64: b64, mimeType: resMime, bytes: approxBytes });
                            return;
                        }
                        scale *= 0.8;
                        q = Math.max(0.55, q - 0.08);
                    }
                } catch (err) {
                    reject(err);
                }
            };
            img.onerror = () => reject(new Error('image load failed'));
            img.src = dataUrl;
        });
    }

    function _readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result || ''));
            fr.onerror = () => reject(new Error('read failed'));
            fr.readAsDataURL(file);
        });
    }

    function _readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result || ''));
            fr.onerror = () => reject(new Error('read failed'));
            fr.readAsText(file, 'utf-8');
        });
    }

    function _syncHubAiQuoteUI() {
        const el = document.getElementById('hub-ai-composer-quote');
        const txtEl = document.getElementById('hub-ai-composer-quote-text');
        if (!el || !txtEl) return;
        const hide = Boolean(!hubAiActiveQuote || !hubAiActiveQuote.text || hubAiImageModeEnabled || hubAiDictateEnabled || hubAiLiveEnabled);
        el.hidden = hide;
        if (!hide) {
            txtEl.textContent = hubAiActiveQuote.text.replace(/\s+/g, ' ').trim();
        }
    }

    function _hideHubAiSelectionQuoteBtn() {
        if (hubAiSelQuoteBtn) hubAiSelQuoteBtn.hidden = true;
        hubAiSelQuotePending = null;
    }

    function _ensureHubAiSelectionQuoteBtn() {
        if (hubAiSelQuoteBtn) return hubAiSelQuoteBtn;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'hub-ai-selection-quote-btn';
        btn.className = 'hub-ai-selection-quote-btn';
        btn.hidden = true;
        btn.innerHTML = `${HUB_AI_QUOTE_SVG}<span>引用</span>`;
        btn.addEventListener('mousedown', (e) => e.preventDefault());
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const pending = hubAiSelQuotePending;
            _hideHubAiSelectionQuoteBtn();
            if (pending && pending.text) {
                setHubAiQuote(pending);
                try {
                    const sel = window.getSelection();
                    if (sel) sel.removeAllRanges();
                } catch (err) { }
            }
        });
        document.body.appendChild(btn);
        hubAiSelQuoteBtn = btn;
        return btn;
    }

    function _maybeShowHubAiSelectionQuote() {
        if (hubAiImageModeEnabled || hubAiDictateEnabled || hubAiLiveEnabled) {
            _hideHubAiSelectionQuoteBtn();
            return;
        }
        const sel = window.getSelection ? window.getSelection() : null;
        if (!sel || sel.isCollapsed || !sel.rangeCount) {
            _hideHubAiSelectionQuoteBtn();
            return;
        }
        const selectedText = String(sel.toString() || '').replace(/\s+/g, ' ').trim();
        if (selectedText.length < 2) {
            _hideHubAiSelectionQuoteBtn();
            return;
        }
        const listEl = document.getElementById('hub-ai-messages-list');
        if (!listEl) return;
        const range = sel.getRangeAt(0);
        const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
        const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
        if (!startEl || !endEl || !listEl.contains(startEl) || !listEl.contains(endEl)) {
            _hideHubAiSelectionQuoteBtn();
            return;
        }
        const msgEl = startEl.closest('.hub-ai-msg');
        if (!msgEl || !startEl.closest('.hub-ai-msg-bubble')) {
            _hideHubAiSelectionQuoteBtn();
            return;
        }
        const rect = range.getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) {
            _hideHubAiSelectionQuoteBtn();
            return;
        }
        const msgIdx = Number(msgEl.getAttribute('data-msg-idx'));
        const role = msgEl.classList.contains('is-user') ? 'user' : 'assistant';
        const zoom = (document.body && parseFloat(document.body.style.zoom)) || 1;
        const btn = _ensureHubAiSelectionQuoteBtn();
        hubAiSelQuotePending = { text: selectedText.slice(0, 300), role, msgIdx: Number.isFinite(msgIdx) ? msgIdx : -1 };
        const x = Math.max(48, Math.min(window.innerWidth / zoom - 48, (rect.left + rect.width / 2) / zoom));
        const y = Math.max(42, rect.top / zoom - 8);
        btn.style.left = `${Math.round(x)}px`;
        btn.style.top = `${Math.round(y)}px`;
        btn.hidden = false;
    }

    function setHubAiQuote({ text, role = 'assistant', msgIdx = -1 } = {}) {
        const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
        if (!clean) return;
        if (hubAiImageModeEnabled) {
            hubAiImageModeEnabled = false;
            _persistHubAiImagePref();
        }
        hubAiComposerFocusExpandUntil = Date.now() + 360;
        _setHubAiComposerCollapsed(false, { immediate: true });
        hubAiActiveQuote = { text: clean, role, msgIdx };
        _syncHubAiQuoteUI();
        _updateComposerMetaUI();
        const ta = _getHubAiInputEl();
        if (ta) {
            try {
                ta.focus({ preventScroll: true });
            } catch (e) {
                try { ta.focus(); } catch (err) { }
            }
        }
        const wsEl = document.getElementById('hub-ai-chat-workspace');
        if (wsEl && wsEl.scrollTop !== 0) wsEl.scrollTop = 0;
        if (window.scrollY > 0) {
            try { window.scrollTo(0, 0); } catch (e) { }
        }
        if (hubAiAutoFollowBottom) {
            requestAnimationFrame(() => _scrollMessagesToBottom({ force: false }));
        }
    }

    function clearHubAiQuote() {
        hubAiActiveQuote = null;
        _syncHubAiQuoteUI();
    }
    window.clearHubAiQuote = clearHubAiQuote;

    function quoteHubAiMessage(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.content) return;
        let pickText = '';
        try {
            const sel = window.getSelection ? window.getSelection() : null;
            if (sel && !sel.isCollapsed && sel.rangeCount) {
                const candidate = String(sel.toString() || '').replace(/\s+/g, ' ').trim();
                const node = sel.getRangeAt(0).startContainer;
                const el = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
                const msgEl = el ? el.closest('.hub-ai-msg') : null;
                if (candidate.length >= 2 && msgEl && Number(msgEl.getAttribute('data-msg-idx')) === idx) {
                    pickText = candidate;
                    sel.removeAllRanges();
                }
            }
        } catch (e) { }
        if (!pickText) {
            pickText = _extractPlainTextForTts(msg.content).replace(/\s+/g, ' ').trim().slice(0, 220);
        }
        if (!pickText) return;
        setHubAiQuote({ text: pickText, role: msg.role === 'user' ? 'user' : 'assistant', msgIdx: idx });
        _hideHubAiSelectionQuoteBtn();
    }
    window.quoteHubAiMessage = quoteHubAiMessage;

    function _syncHubAiImgEditUI() {
        const el = document.getElementById('hub-ai-composer-img-edit');
        const thumb = document.getElementById('hub-ai-composer-img-edit-thumb');
        const label = document.getElementById('hub-ai-composer-img-edit-label');
        const sub = document.getElementById('hub-ai-composer-img-edit-sub');
        if (!el) return;
        const show = Boolean(hubAiEditingImageTarget && hubAiImageModeEnabled && !hubAiDictateEnabled && !hubAiLiveEnabled);
        el.hidden = !show;
        if (show) {
            if (thumb) thumb.src = hubAiEditingImageTarget.dataUrl || HUB_AI_IMG_PLACEHOLDER_SRC;
            if (label) label.textContent = '继续修改图片';
            if (sub) sub.textContent = `第 ${hubAiEditingImageTarget.editRound + 1} / ${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮`;
        }
    }

    function clearHubAiEditingImage() {
        hubAiEditingImageTarget = null;
        _syncHubAiImgEditUI();
        _updateComposerMetaUI();
    }
    window.clearHubAiEditingImage = clearHubAiEditingImage;

    async function startEditHubAiGeneratedImage(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.imageId) return;
        const currentRound = Number(msg.imageEditRound) || 0;
        if (currentRound >= HUB_AI_IMAGE_MAX_EDIT_ROUNDS) {
            if (typeof showToast === 'function') showToast(`单张图片最多支持继续修改 ${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮`);
            return;
        }
        const dataUrl = await _loadAiImageFromCache(msg.imageId);
        if (!dataUrl) {
            if (typeof showToast === 'function') showToast('图片本地缓存已过期，无法继续修改');
            return;
        }
        hubAiEditingImageTarget = {
            imageId: msg.imageId,
            dataUrl,
            mimeType: msg.imageMime || 'image/png',
            editRound: currentRound,
            aspectRatio: msg.imageRatio || hubAiImageRatio,
            imageSize: HUB_AI_IMAGE_SIZES.some(s => s.value === msg.imageSize) ? msg.imageSize : hubAiImageSize
        };
        hubAiImageModeEnabled = true;
        hubAiTranslateEnabled = false;
        hubAiSearchEnabled = false;
        hubAiDictateEnabled = false;
        hubAiLiveEnabled = false;
        hubAiActiveQuote = null;
        _persistHubAiImagePref();
        if (msg.imageRatio && HUB_AI_IMAGE_RATIOS.some(r => r.value === msg.imageRatio)) hubAiImageRatio = msg.imageRatio;
        if (msg.imageSize && HUB_AI_IMAGE_SIZES.some(s => s.value === msg.imageSize)) hubAiImageSize = msg.imageSize;
        _closeAllHubAiMenus();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        const ta = _getHubAiInputEl();
        if (ta) setTimeout(() => { try { ta.focus(); } catch (e) { } }, 40);
    }
    window.startEditHubAiGeneratedImage = startEditHubAiGeneratedImage;

    function editLightboxHubAiImage() {
        const idx = hubAiLightboxState && typeof hubAiLightboxState.msgIdx === 'number' ? hubAiLightboxState.msgIdx : -1;
        const dlg = document.getElementById('dialog-ai-image-preview');
        if (dlg && dlg.open && typeof dlg.close === 'function') dlg.close();
        if (idx >= 0) void startEditHubAiGeneratedImage(idx);
    }
    window.editLightboxHubAiImage = editLightboxHubAiImage;

    function _renderHubAiAttachmentsBar() {
        const el = document.getElementById('hub-ai-composer-attachments');
        if (!el) return;
        const hide = Boolean(!hubAiPendingAttachments.length || hubAiImageModeEnabled || hubAiDictateEnabled || hubAiLiveEnabled);
        el.hidden = hide;
        if (hide) {
            el.innerHTML = '';
            return;
        }
        el.innerHTML = hubAiPendingAttachments.map((att, idx) => {
            const isImg = att.kind === 'image';
            const iconSvg = HUB_AI_ATT_ICON_SVGS[att.kind] || HUB_AI_ATT_ICON_SVGS.text;
            return `
                <div class="hub-ai-att-chip ${isImg ? 'is-image' : ''}" title="${_safeEsc(att.name)}（${att.coinCost}词币）">
                    ${isImg && att.previewUrl ? `<img class="hub-ai-att-thumb" src="${att.previewUrl}" alt="">` : iconSvg}
                    <span class="hub-ai-att-name">${_safeEsc(att.name)}</span>
                    <span class="hub-ai-att-coin">${att.coinCost}词币</span>
                    <button type="button" class="hub-ai-att-del" onclick="removeHubAiAttachment(${idx})" title="移除附件" aria-label="移除附件">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                </div>
            `;
        }).join('');
    }

    function _getActiveAttachCapabilities() {
        if (hubAiTranslateEnabled) {
            const trModel = _getActiveTranslateModelDef();
            const label = (trModel && (trModel.badgeLabel || trModel.label)) || '';
            if (trModel && trModel.trKind === 'batch') {
                return { image: false, audio: false, pdf: false, text: false, reason: '批量翻译不支持附件', modelLabel: label };
            }
            const isGemini = String((trModel && trModel.value) || '').startsWith('gemini-');
            return { image: isGemini, audio: isGemini, pdf: isGemini, text: true, reason: isGemini ? '' : '当前模型不支持，请切至 Gemini', modelLabel: label };
        }
        const m = _getActiveModelDef();
        const isGemini = String((m && m.value) || '').startsWith('gemini-');
        const supportsImage = (m && typeof m.supportsImage === 'boolean') ? m.supportsImage : isGemini;
        const supportsAudio = (m && typeof m.supportsAudio === 'boolean') ? m.supportsAudio : isGemini;
        const supportsPdf = (m && typeof m.supportsPdf === 'boolean') ? m.supportsPdf : isGemini;
        const reason = (!supportsImage && !supportsAudio && !supportsPdf)
            ? '当前模型不支持，请切至 Gemini / Gemma 4'
            : ((!supportsAudio || !supportsPdf) ? '仅支持 Gemini' : '');
        return {
            image: supportsImage,
            audio: supportsAudio,
            pdf: supportsPdf,
            text: true,
            reason,
            modelLabel: (m && (m.badgeLabel || m.label)) || ''
        };
    }

    function _renderAttachMenu() {
        const menuEl = document.getElementById('hub-ai-attach-menu');
        if (!menuEl) return;
        const caps = _getActiveAttachCapabilities();
        menuEl.innerHTML = HUB_AI_ATTACH_MENU_ITEMS.map(item => {
            const enabled = Boolean(caps[item.kind]);
            const subText = enabled ? item.sub : (caps.reason || '当前模型不支持');
            return `
                <button
                    type="button"
                    class="hub-ai-menu-item ${enabled ? '' : 'is-disabled'}"
                    role="menuitem"
                    ${enabled ? '' : 'disabled aria-disabled="true"'}
                    onclick="triggerHubAiAttachKind('${item.kind}')"
                >
                    ${item.icon}
                    <span class="hub-ai-attach-item-body">
                        <span class="hub-ai-attach-item-title">${_safeEsc(item.title)}</span>
                        <span class="hub-ai-attach-item-sub">${_safeEsc(subText)}</span>
                    </span>
                </button>
            `;
        }).join('');
    }

    function toggleHubAiAttachMenu(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const wrap = document.getElementById('hub-ai-attach-wrap');
        const trig = document.getElementById('btn-hub-ai-attach');
        if (!wrap || !trig) return;
        const willOpen = hubAiOpenMenu !== 'attach';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'attach';
            _renderAttachMenu();
            wrap.classList.add('is-open');
            trig.setAttribute('aria-expanded', 'true');
            const menuEl = document.getElementById('hub-ai-attach-menu');
            if (menuEl && typeof _syncHubAiMenuPosition === 'function') {
                _syncHubAiMenuPosition(menuEl, trig);
            }
        }
    }
    window.toggleHubAiAttachMenu = toggleHubAiAttachMenu;

    function triggerHubAiAttachKind(kind) {
        const caps = _getActiveAttachCapabilities();
        if (!caps[kind]) {
            if (typeof showToast === 'function') showToast(caps.reason || '当前模型暂不支持该类型附件');
            return;
        }
        const spec = HUB_AI_ATTACH_MENU_ITEMS.find(it => it.kind === kind);
        _closeAllHubAiMenus();
        const input = document.getElementById('hub-ai-attach-input');
        if (!input) return;
        if (spec) {
            input.setAttribute('accept', spec.accept);
            input.multiple = Boolean(spec.multiple);
        }
        input.click();
    }
    window.triggerHubAiAttachKind = triggerHubAiAttachKind;

    function triggerHubAiAttachPicker() {
        toggleHubAiAttachMenu();
    }
    window.triggerHubAiAttachPicker = triggerHubAiAttachPicker;

    function removeHubAiAttachment(idx) {
        if (idx >= 0 && idx < hubAiPendingAttachments.length) {
            hubAiPendingAttachments.splice(idx, 1);
            _renderHubAiAttachmentsBar();
            _updateComposerMetaUI();
        }
    }
    window.removeHubAiAttachment = removeHubAiAttachment;

    function clearHubAiAttachments() {
        hubAiPendingAttachments = [];
        _renderHubAiAttachmentsBar();
    }

    async function handleHubAiAttachFiles(fileList) {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        const caps = _getActiveAttachCapabilities();
        for (const file of files) {
            if (hubAiPendingAttachments.length >= HUB_AI_ATTACH_MAX_COUNT) {
                if (typeof showToast === 'function') showToast(`单条消息最多上传 ${HUB_AI_ATTACH_MAX_COUNT} 个附件`);
                break;
            }
            const name = String(file.name || '附件').slice(0, 60);
            const type = String(file.type || '').toLowerCase();
            if (type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(name)) {
                if (!caps.image) {
                    if (typeof showToast === 'function') showToast(caps.modelLabel ? `当前模型（${caps.modelLabel}）暂不支持图片附件，请切换至 Gemini 模型` : (caps.reason || '当前模型暂不支持图片附件'));
                    continue;
                }
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(type) && !/\.(jpe?g|png|webp)$/i.test(name)) {
                    if (typeof showToast === 'function') showToast(`不支持的图片格式：${name}`);
                    continue;
                }
                if (file.size > HUB_AI_ATTACH_IMG_MAX_RAW_BYTES) {
                    if (typeof showToast === 'function') showToast(`图片「${name}」超过 5MB 限制`);
                    continue;
                }
                try {
                    const rawUrl = await _readFileAsDataUrl(file);
                    const comp = await _compressImageDataUrlForUpload(rawUrl, {
                        maxEdge: 1024,
                        quality: 0.78,
                        maxBytes: HUB_AI_ATTACH_IMG_MAX_COMP_BYTES,
                        mime: type || 'image/jpeg'
                    });
                    if (comp.bytes > HUB_AI_ATTACH_IMG_MAX_COMP_BYTES + 12000) {
                        if (typeof showToast === 'function') showToast(`图片「${name}」压缩后仍超过 350KB，请换一张小图`);
                        continue;
                    }
                    let previewUrl = comp.dataUrl;
                    try {
                        const mini = await _compressImageDataUrlForUpload(rawUrl, { maxEdge: 96, quality: 0.6, maxBytes: 6000, mime: 'image/jpeg' });
                        previewUrl = mini.dataUrl;
                    } catch (e) { }
                    const imgCoinCost = Math.max(1, Math.ceil(file.size / (1024 * 1024))) * HUB_AI_ATTACH_COINS.imagePerMb;
                    hubAiPendingAttachments.push({
                        id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                        kind: 'image',
                        name,
                        mimeType: comp.mimeType,
                        dataBase64: comp.base64,
                        previewUrl,
                        rawSizeBytes: file.size,
                        sizeBytes: comp.bytes,
                        coinCost: imgCoinCost
                    });
                } catch (err) {
                    if (typeof showToast === 'function') showToast(`图片「${name}」处理失败`);
                }
            } else if (type.startsWith('audio/') || HUB_AI_ATTACH_AUDIO_EXT_RE.test(name)) {
                if (!caps.audio) {
                    if (typeof showToast === 'function') showToast(caps.modelLabel ? `当前模型（${caps.modelLabel}）暂不支持音频附件，请切换至 Gemini 模型` : (caps.reason || '当前模型暂不支持音频附件'));
                    continue;
                }
                if (hubAiPendingAttachments.some(a => a.kind === 'audio')) {
                    if (typeof showToast === 'function') showToast(`单条消息最多上传 ${HUB_AI_ATTACH_MAX_AUDIO_COUNT} 个音频文件`);
                    continue;
                }
                if (file.size > HUB_AI_ATTACH_AUDIO_MAX_RAW_BYTES) {
                    if (typeof showToast === 'function') showToast(`音频「${name}」超过 3MB 限制`);
                    continue;
                }
                try {
                    const extMatch = name.toLowerCase().match(/\.([a-z0-9]+)$/);
                    const extMime = extMatch ? HUB_AI_ATTACH_AUDIO_MIME_MAP[extMatch[1]] : '';
                    const cleanType = type.split(';')[0].trim();
                    const normMime = (cleanType && cleanType.startsWith('audio/') && cleanType !== 'audio/octet-stream')
                        ? (cleanType === 'audio/mp3' ? 'audio/mpeg' : (cleanType === 'audio/x-wav' || cleanType === 'audio/wave' ? 'audio/wav' : (cleanType === 'audio/x-m4a' || cleanType === 'audio/m4a' ? 'audio/mp4' : cleanType)))
                        : (extMime || 'audio/mpeg');
                    const dataUrl = await _readFileAsDataUrl(file);
                    const b64 = (dataUrl.split(',')[1] || '');
                    hubAiPendingAttachments.push({
                        id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                        kind: 'audio',
                        name,
                        mimeType: normMime,
                        dataBase64: b64,
                        sizeBytes: file.size,
                        coinCost: HUB_AI_ATTACH_COINS.audio
                    });
                } catch (err) {
                    if (typeof showToast === 'function') showToast(`音频「${name}」读取失败`);
                }
            } else if (type === 'application/pdf' || /\.pdf$/i.test(name)) {
                if (!caps.pdf) {
                    if (typeof showToast === 'function') showToast(caps.modelLabel ? `当前模型（${caps.modelLabel}）暂不支持 PDF 附件，请切换至 Gemini 模型` : (caps.reason || '当前模型暂不支持 PDF 附件'));
                    continue;
                }
                if (hubAiPendingAttachments.some(a => a.kind === 'pdf')) {
                    if (typeof showToast === 'function') showToast('单条消息最多上传 1 份 PDF');
                    continue;
                }
                if (file.size > HUB_AI_ATTACH_PDF_MAX_RAW_BYTES) {
                    if (typeof showToast === 'function') showToast(`PDF「${name}」超过 3MB 限制`);
                    continue;
                }
                try {
                    const dataUrl = await _readFileAsDataUrl(file);
                    const b64 = (dataUrl.split(',')[1] || '');
                    const pdfCoinCost = Math.max(1, Math.ceil(file.size / (1024 * 1024))) * HUB_AI_ATTACH_COINS.pdfPerMb;
                    hubAiPendingAttachments.push({
                        id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                        kind: 'pdf',
                        name,
                        mimeType: 'application/pdf',
                        dataBase64: b64,
                        sizeBytes: file.size,
                        coinCost: pdfCoinCost
                    });
                } catch (err) {
                    if (typeof showToast === 'function') showToast(`PDF「${name}」读取失败`);
                }
            } else if (type.startsWith('text/') || HUB_AI_ATTACH_TEXT_EXT_RE.test(name)) {
                if (!caps.text) {
                    if (typeof showToast === 'function') showToast(caps.reason || '当前模式暂不支持文本附件');
                    continue;
                }
                if (file.size > HUB_AI_ATTACH_TEXT_MAX_RAW_BYTES) {
                    if (typeof showToast === 'function') showToast(`文本「${name}」超过 100KB 限制`);
                    continue;
                }
                try {
                    const rawText = await _readFileAsText(file);
                    const trimmed = rawText.replace(/\r\n/g, '\n').trim();
                    if (!trimmed) continue;
                    const existingChars = hubAiPendingAttachments
                        .filter(a => a.kind === 'text')
                        .reduce((s, a) => s + (a.textContent ? a.textContent.length : 0), 0);
                    const maxAllow = Math.min(HUB_AI_ATTACH_TEXT_MAX_CHARS, Math.max(0, HUB_AI_ATTACH_TEXT_TOTAL_MAX_CHARS - existingChars));
                    if (maxAllow <= 0) {
                        if (typeof showToast === 'function') showToast('文本附件总长度已达 10000 字上限');
                        continue;
                    }
                    const clipped = trimmed.length > maxAllow ? trimmed.slice(0, maxAllow) : trimmed;
                    if (trimmed.length > clipped.length && typeof showToast === 'function') {
                        showToast(`已自动截取前 ${clipped.length} 字`);
                    }
                    const textCoinCost = Math.max(1, Math.ceil(clipped.length / 1000)) * HUB_AI_ATTACH_COINS.textPer1k;
                    hubAiPendingAttachments.push({
                        id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                        kind: 'text',
                        name,
                        mimeType: 'text/plain',
                        textContent: clipped,
                        sizeBytes: file.size,
                        coinCost: textCoinCost
                    });
                } catch (err) {
                    if (typeof showToast === 'function') showToast(`文本「${name}」读取失败`);
                }
            } else {
                if (typeof showToast === 'function') showToast(`暂不支持该文件格式：${name}`);
            }
        }
        _renderHubAiAttachmentsBar();
        _updateComposerMetaUI();
    }
    window.handleHubAiAttachFiles = handleHubAiAttachFiles;

    function _formatThinkingLabel(msg, streaming) {
        const hasContent = Boolean(msg && msg.content);
        if (streaming && !hasContent) return '正在思考...';
        const sec = msg && Number(msg.thinkingSeconds);
        if (msg && msg.stopped && !hasContent) {
            return sec && sec > 0 ? `思考已中断（用时 ${sec} 秒）` : '思考已中断';
        }
        if (sec && sec > 0) return `已思考（用时 ${sec} 秒）`;
        return '已思考';
    }

    function _renderUsageHtml(msg) {
        if (!msg || msg.pending || msg.error) return '';
        let tokens = Number(msg.usageTokens) || 0;
        let coins = Number(msg.usageCoins) || 0;
        const tierLabel = msg.paidTierFallback ? '付费层' : '';
        if (!tokens && !coins && !tierLabel && typeof msg.usageText === 'string' && msg.usageText) {
            const tokMatch = msg.usageText.match(/(\d+)\s*tokens/i);
            const coinMatch = msg.usageText.match(/(\d+)\s*词币/);
            if (tokMatch) tokens = Number(tokMatch[1]) || 0;
            if (coinMatch) coins = Number(coinMatch[1]) || 0;
            if (!tokens && !coins) {
                return '';
            }
        }
        if (!tokens && !coins && !tierLabel) return '';
        const parts = [];
        if (tierLabel) {
            parts.push(`<span class="hub-ai-usage-tier is-paid">${tierLabel}</span>`);
        }
        if (tokens > 0) parts.push(`<span>${tokens.toLocaleString()} tokens</span>`);
        if (coins > 0) {
            parts.push(`<span class="hub-ai-usage-coin" title="消耗 ${coins} 词币">${HUB_AI_COIN_SVG}<span>${coins}</span></span>`);
        }
        return `<span class="hub-ai-msg-usage">${parts.join('')}</span>`;
    }

    function _buildAssistantBodyHtml(msg, { streaming = false, msgIdx = -1 } = {}) {
        const isPending = Boolean(msg.pending);
        const isError = Boolean(msg.error);
        const isStopped = Boolean(msg.stopped);
        const hasContent = Boolean(msg.content);
        const hasReasoning = Boolean(msg.reasoning);
        if (isError) {
            const errText = _safeEsc(msg.content);
            if (msg.reauthRequired) {
                return `${errText}<div style="margin-top:8px;"><button type="button" class="btn btn-tonal btn-sm" onclick="window.promptHubAiCloudReauth && window.promptHubAiCloudReauth()"><span class="material-symbols-rounded" style="font-size:15px;" aria-hidden="true">login</span>重新验证云端账号</button></div>`;
            }
            if (msg.freeTierExhausted && Number.isFinite(msgIdx) && msgIdx >= 0) {
                return `${errText}<div><button type="button" class="btn btn-tonal btn-sm hub-ai-paid-confirm-btn" onclick="retryHubAiMessage(${msgIdx}, { confirmPaid: true })"><span class="material-symbols-rounded" style="font-size:15px;" aria-hidden="true">refresh</span>重试（启用付费层）</button></div>`;
            }
            return errText;
        }
        if (isPending && !hasContent && !hasReasoning && !msg.imageId) {
            const pendingText = msg.pendingText || ('正在思考...');
            return `<span class="smart-tr-item-pending-text"><span class="material-symbols-rounded smart-tr-spin" style="font-size:15px;" aria-hidden="true">sync</span>${_safeEsc(pendingText)}</span>`;
        }
        if (msg.imageId) {
            const cachedUrl = hubAiImageDataUrlMap.get(msg.imageId) || '';
            const isTransparent = msg.imageBackground === 'transparent';
            const captionHtml = hasContent ? `<div class="hub-ai-gen-img-caption">${_renderSafeMarkdown(msg.content)}</div>` : '';
            const safeAlt = _safeEsc(msg.imagePrompt || 'AI 生成图片');
            return `
                <div class="hub-ai-gen-img-card">
                    <div class="hub-ai-gen-img-frame ${isTransparent ? 'is-transparent-bg' : ''}">
                        <img
                            class="hub-ai-gen-img ${cachedUrl ? '' : 'is-loading'}"
                            data-img-id="${_safeEsc(msg.imageId)}"
                            data-msg-idx="${msgIdx}"
                            data-hydrated="${cachedUrl ? '1' : '0'}"
                            data-alt-text="${safeAlt}"
                            src="${cachedUrl || HUB_AI_IMG_PLACEHOLDER_SRC}"
                            alt="${cachedUrl ? safeAlt : ''}"
                            onclick="openHubAiImageLightbox(${msgIdx})"
                            title="点击放大查看（手机端可长按保存到相册）"
                        >
                    </div>
                    ${captionHtml}
                </div>
            `;
        }
        const thinkingDone = Boolean(hasContent || !isPending);
        const isExpanded = msg._thinkingUserToggled ? !msg._thinkingCollapsed : !thinkingDone;
        const thinkingOpenAttr = isExpanded ? ' open' : '';
        const thinkingLabel = _formatThinkingLabel(msg, streaming);
        const toggleAttr = msgIdx >= 0 ? ` ontoggle="toggleHubAiThinkingDetails(${msgIdx}, this.open)"` : '';
        const reasoningHtml = hasReasoning
            ? `<details class="hub-ai-thinking-details"${thinkingOpenAttr}${toggleAttr}><summary class="hub-ai-thinking-summary"><span class="material-symbols-rounded hub-ai-thinking-icon" aria-hidden="true">lightbulb</span><span class="hub-ai-thinking-label">${_safeEsc(thinkingLabel)}</span><span class="material-symbols-rounded hub-ai-thinking-chevron" aria-hidden="true">expand_more</span></summary><div class="hub-ai-thinking-content">${_renderSafeMarkdown(msg.reasoning)}</div></details>`
            : '';
        const contentHtml = hasContent ? _renderSafeMarkdown(msg.content) : '';
        const stoppedHtml = (!isPending && isStopped)
            ? `<div class="hub-ai-stopped-note">${!hasContent && hasReasoning ? '已停止思考' : '已停止生成'}</div>`
            : '';
        return `${reasoningHtml}<div class="hub-ai-answer-body">${contentHtml}${stoppedHtml}</div>`;
    }

    function toggleHubAiThinkingDetails(idx, isOpen) {
        if (hubAiProgrammaticThinkingToggle) return;
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg) return;
        msg._thinkingUserToggled = true;
        msg._thinkingCollapsed = !isOpen;
    }
    window.toggleHubAiThinkingDetails = toggleHubAiThinkingDetails;

    function _extractPlainTextForTts(raw) {
        return String(raw || '')
            .replace(/\r\n/g, '\n')
            // 保留代码块内部文字，仅移除围栏标记行
            .replace(/^\s*```[^\n]*$/gm, '')
            .replace(/```/g, '')
            .replace(/`([^`]+)`/g, '$1')
            .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
            // 移除 Markdown 分隔线与表格分隔行
            .replace(/^\s*[-*_]{3,}\s*$/gm, '')
            .replace(/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/gm, '')
            .replace(/[#>*_~|]+/g, ' ')
            .split('\n')
            .map(line => line.replace(/[ \t\f\v]+/g, ' ').trim())
            .filter(Boolean)
            .join('\n')
            .trim();
    }

    function _countTextUnits(raw) {
        const s = String(raw || '').trim();
        if (!s) return 0;
        const cjk = s.match(/[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/g);
        const nonCjk = s.replace(/[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/g, ' ');
        const words = nonCjk.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
        const total = (cjk ? cjk.length : 0) + (words ? words.length : 0);
        return total > 0 ? total : Array.from(s).length;
    }

    function _extractTranslatedOnlyFromBilingual(replyText, sourceText = '') {
        const raw = String(replyText || '').trim();
        if (!raw) return '';
        const srcLines = String(sourceText || '')
            .split(/\r?\n/)
            .map(s => s.trim())
            .filter(Boolean);
        const srcSet = new Set(srcLines.map(s => s.toLowerCase()));
        const lines = raw
            .split(/\r?\n/)
            .map(s => s.trim())
            .filter(Boolean);
        if (!lines.length) return '';

        // 0. Markdown 表格形式：提取右列译文（跳过表头与分隔行）
        const tableRows = lines.filter(l => /^\|.*\|$/.test(l));
        if (tableRows.length >= 2) {
            const cellsList = [];
            for (let i = 0; i < tableRows.length; i++) {
                const rawRow = tableRows[i].replace(/^\|/, '').replace(/\|$/, '');
                const cols = rawRow.split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, ' ').trim());
                if (cols.length < 2) continue;
                if (cols.every(c => /^:?-{2,}:?$/.test(c))) continue;
                const leftNorm = cols[0].replace(/\s+/g, '');
                const rightNorm = cols[1].replace(/\s+/g, '');
                if ((leftNorm === '原文' && rightNorm === '译文') || (/^source$/i.test(leftNorm) && /^translation$/i.test(rightNorm))) continue;
                if (cols[1]) cellsList.push(cols[1]);
            }
            if (cellsList.length > 0) return cellsList.join('\n');
        }

        const hasCjk = (str) => /[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/.test(str);
        const matchesSourcePrefix = (left) => {
            const norm = left.toLowerCase().trim();
            if (!norm) return false;
            return srcLines.some(s => s.toLowerCase() === norm || s.toLowerCase().startsWith(norm));
        };
        const extracted = [];
        let matchedInlineSepCount = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i]
                .replace(/^\s*\d+[.、)\]]\s*/, '')
                .replace(/^\s*[-*•]\s+/, '')
                .replace(/\*\*/g, '')
                .trim();
            if (!line) continue;

            // 1. 若行首精确匹配对应原文（兼容空格分隔与旧版破折号分隔）
            let strippedBySource = '';
            for (let si = 0; si < srcLines.length; si++) {
                const src = srcLines[si];
                if (src && line.toLowerCase().startsWith(src.toLowerCase())) {
                    const rest = line.slice(src.length).trim();
                    const sepMatch = rest.match(/^(?:—+|–+|--|\||｜|→|->|：|:)\s*([\s\S]+)$/);
                    if (sepMatch && sepMatch[1].trim()) {
                        strippedBySource = sepMatch[1].trim();
                        break;
                    }
                    if (rest) {
                        strippedBySource = rest;
                        break;
                    }
                }
            }
            if (strippedBySource) {
                extracted.push(strippedBySource);
                matchedInlineSepCount++;
                continue;
            }

            // 2. 标准单行对照分隔符：「原文 — 译文」等
            const segs = line.split(/\s+(?:—+|–+|--|\||｜|→|->)\s+/);
            if (segs.length === 2 && segs[1].trim()) {
                extracted.push(segs[1].trim());
                matchedInlineSepCount++;
                continue;
            }
            if (segs.length > 2) {
                const leftHasCjk = hasCjk(segs[0]);
                let splitIdx = segs.length - 1;
                for (let k = 1; k < segs.length; k++) {
                    if (hasCjk(segs[k]) !== leftHasCjk) {
                        splitIdx = k;
                        break;
                    }
                }
                const rhs = segs.slice(splitIdx).join(' — ').trim();
                if (rhs) {
                    extracted.push(rhs);
                    matchedInlineSepCount++;
                    continue;
                }
            }

            // 3. 兼容无空格破折号/竖线：仅当左右语种不同或左半匹配原文时才拆分，避免误切正文里的「——」
            const tightMatch = line.match(/^(.+?)(?:—{1,2}|｜)(.+)$/);
            if (tightMatch) {
                const leftPart = tightMatch[1].trim();
                const rightPart = tightMatch[2].trim();
                if (leftPart && rightPart && (hasCjk(leftPart) !== hasCjk(rightPart) || matchesSourcePrefix(leftPart))) {
                    extracted.push(rightPart);
                    matchedInlineSepCount++;
                    continue;
                }
            }
            const prefixMatch = line.match(/^(?:译文|翻译|Translation)\s*[：:]\s*(.+)$/i);
            if (prefixMatch && prefixMatch[1].trim()) {
                extracted.push(prefixMatch[1].trim());
                matchedInlineSepCount++;
                continue;
            }

            // 未命中对照分隔符的非原文行，先保留，避免混合格式漏读
            if (!srcSet.has(line.toLowerCase())) {
                extracted.push(line);
            }
        }

        if (matchedInlineSepCount > 0 && extracted.length > 0) {
            return extracted.join('\n');
        }

        // 4. 兜底兼容历史两行双语对照（排除原文行）
        if (lines.length >= 2) {
            const filtered = lines
                .map(l => l.replace(/^\s*\d+[.、)\]]\s*/, '').trim())
                .filter(l => l && !srcSet.has(l.toLowerCase()));
            if (filtered.length > 0 && filtered.length < lines.length) {
                return filtered.join('\n');
            }
            if (lines.length % 2 === 0) {
                const oddLines = lines.filter((_, idx) => idx % 2 === 1);
                if (oddLines.length > 0) return oddLines.join('\n');
            }
        }

        return '';
    }

    function _findPrevUserTextForMsg(session, idx) {
        if (!session || !Array.isArray(session.messages)) return '';
        for (let i = idx - 1; i >= 0; i--) {
            if (session.messages[i] && session.messages[i].role === 'user') {
                return String(session.messages[i].content || '').trim();
            }
        }
        return '';
    }

    function _getReadableTtsInfo(msg, session, idx) {
        if (!msg || msg.pending || msg.error || msg.imageId) return null;
        if (msg.role === 'user') {
            const plain = _extractPlainTextForTts(msg.content);
            if (plain.length > 0) {
                return { text: plain, units: _countTextUnits(plain), isUser: true, isTranslation: false, label: '朗读' };
            }
            return null;
        }
        if (msg.role !== 'assistant') return null;
        if (msg.translateMode) {
            let rawTranslated = typeof msg.translatedText === 'string' ? msg.translatedText.trim() : '';
            if (!rawTranslated) {
                if (msg.translateOutputFormat === 'only') {
                    rawTranslated = String(msg.content || '').trim();
                } else {
                    const prevUser = msg.sourceText || _findPrevUserTextForMsg(session, idx);
                    rawTranslated = _extractTranslatedOnlyFromBilingual(msg.content, prevUser);
                }
            }
            if (!rawTranslated) {
                rawTranslated = String(msg.content || '').trim();
            }
            const plain = _extractPlainTextForTts(rawTranslated);
            if (plain.length > 0) {
                return { text: plain, units: _countTextUnits(plain), isTranslation: true, label: '译文' };
            }
            return null;
        }
        const plain = _extractPlainTextForTts(msg.content);
        if (plain.length > 0) {
            return { text: plain, units: _countTextUnits(plain), isTranslation: false, label: '朗读' };
        }
        return null;
    }

    function _isTtsSettingsCustomized() {
        return hubAiTtsSettings.voiceName !== HUB_AI_TTS_DEFAULT_SETTINGS.voiceName
            || hubAiTtsSettings.speed !== HUB_AI_TTS_DEFAULT_SETTINGS.speed
            || hubAiTtsSettings.pitch !== HUB_AI_TTS_DEFAULT_SETTINGS.pitch
            || hubAiTtsSettings.tone !== HUB_AI_TTS_DEFAULT_SETTINGS.tone;
    }

    function _persistHubAiTtsSettings() {
        try {
            const str = JSON.stringify(hubAiTtsSettings);
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_tts_settings', str);
            }
            localStorage.setItem('vocab_hub_ai_tts_settings', str);
        } catch (e) { }
    }

    function _loadHubAiTtsSettings() {
        let next = { ...HUB_AI_TTS_DEFAULT_SETTINGS };
        try {
            const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem('vocab_hub_ai_tts_settings') || localStorage.getItem('vocab_hub_ai_tts_settings'))
                : localStorage.getItem('vocab_hub_ai_tts_settings');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    if (HUB_AI_TTS_VOICES.some(x => x.value === parsed.voiceName)) next.voiceName = parsed.voiceName;
                    if (HUB_AI_TTS_SPEEDS.some(x => x.value === parsed.speed)) next.speed = parsed.speed;
                    if (HUB_AI_TTS_PITCHES.some(x => x.value === parsed.pitch)) next.pitch = parsed.pitch;
                    if (HUB_AI_TTS_TONES.some(x => x.value === parsed.tone)) next.tone = parsed.tone;
                }
            }
        } catch (e) { }
        next.thinkingLevel = 'minimal';
        hubAiTtsSettings = next;
    }

    function _renderHubAiTtsSettingsMenu() {
        const wrap = document.getElementById('hub-ai-tts-settings-wrap');
        const menu = document.getElementById('hub-ai-tts-settings-menu');
        const trig = document.getElementById('btn-hub-ai-tts-settings');
        if (!wrap || !menu) return;
        const isCustom = _isTtsSettingsCustomized();
        if (trig) {
            trig.setAttribute('aria-expanded', hubAiOpenMenu === 'tts-settings' ? 'true' : 'false');
        }
        menu.innerHTML = `
            <div class="hub-ai-tts-settings-head">
                <span class="hub-ai-tts-settings-title">朗读设置</span>
                ${isCustom ? '<button type="button" class="hub-ai-tts-reset-btn" onclick="resetHubAiTtsSettings()">重置</button>' : ''}
            </div>
            <div class="hub-ai-img-setting-group">
                <div class="hub-ai-img-setting-label">朗读音色</div>
                <div class="hub-ai-tts-voice-grid" role="group" aria-label="朗读音色">
                    ${HUB_AI_TTS_VOICES.map(opt => {
                        const active = hubAiTtsSettings.voiceName === opt.value;
                        return `<button type="button" class="hub-ai-img-ratio-chip ${active ? 'is-active' : ''}" aria-pressed="${active ? 'true' : 'false'}" onclick="setHubAiTtsSetting('voiceName', '${opt.value}')">${opt.label}</button>`;
                    }).join('')}
                </div>
            </div>
            <div class="hub-ai-img-setting-group">
                <div class="hub-ai-img-setting-label">朗读语速</div>
                <div class="hub-ai-img-seg-group" role="group" aria-label="朗读语速">
                    ${HUB_AI_TTS_SPEEDS.map(opt => {
                        const active = hubAiTtsSettings.speed === opt.value;
                        return `<button type="button" class="hub-ai-img-seg-btn ${active ? 'is-active' : ''}" aria-pressed="${active ? 'true' : 'false'}" onclick="setHubAiTtsSetting('speed', '${opt.value}')">${opt.label}</button>`;
                    }).join('')}
                </div>
            </div>
            <div class="hub-ai-img-setting-group">
                <div class="hub-ai-img-setting-label">音调</div>
                <div class="hub-ai-img-seg-group" role="group" aria-label="朗读音调">
                    ${HUB_AI_TTS_PITCHES.map(opt => {
                        const active = hubAiTtsSettings.pitch === opt.value;
                        return `<button type="button" class="hub-ai-img-seg-btn ${active ? 'is-active' : ''}" aria-pressed="${active ? 'true' : 'false'}" onclick="setHubAiTtsSetting('pitch', '${opt.value}')">${opt.label}</button>`;
                    }).join('')}
                </div>
            </div>
            <div class="hub-ai-img-setting-group">
                <div class="hub-ai-img-setting-label">语气风格</div>
                <div class="hub-ai-img-seg-group" role="group" aria-label="语气风格">
                    ${HUB_AI_TTS_TONES.map(opt => {
                        const active = hubAiTtsSettings.tone === opt.value;
                        return `<button type="button" class="hub-ai-img-seg-btn ${active ? 'is-active' : ''}" aria-pressed="${active ? 'true' : 'false'}" onclick="setHubAiTtsSetting('tone', '${opt.value}')">${opt.label}</button>`;
                    }).join('')}
                </div>
            </div>
        `;
    }

    function toggleHubAiTtsSettingsMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-tts-settings-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'tts-settings';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'tts-settings';
            _renderHubAiTtsSettingsMenu();
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#btn-hub-ai-tts-settings');
            const menu = wrap.querySelector('#hub-ai-tts-settings-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            if (menu) {
                requestAnimationFrame(() => {
                    if (!menu.offsetParent) return;
                    menu.style.left = '';
                    menu.style.right = '0';
                    const rect = menu.getBoundingClientRect();
                    if (rect.left < 10) {
                        menu.style.right = `${Math.round(rect.left - 10)}px`;
                    }
                });
            }
        }
    }
    window.toggleHubAiTtsSettingsMenu = toggleHubAiTtsSettingsMenu;

    function setHubAiTtsSetting(field, value) {
        if (field === 'voiceName' && HUB_AI_TTS_VOICES.some(x => x.value === value)) {
            hubAiTtsSettings.voiceName = value;
        } else if (field === 'speed' && HUB_AI_TTS_SPEEDS.some(x => x.value === value)) {
            hubAiTtsSettings.speed = value;
        } else if (field === 'pitch' && HUB_AI_TTS_PITCHES.some(x => x.value === value)) {
            hubAiTtsSettings.pitch = value;
        } else if (field === 'tone' && HUB_AI_TTS_TONES.some(x => x.value === value)) {
            hubAiTtsSettings.tone = value;
        } else {
            return;
        }
        _persistHubAiTtsSettings();
        _renderHubAiTtsSettingsMenu();
    }
    window.setHubAiTtsSetting = setHubAiTtsSetting;

    function resetHubAiTtsSettings() {
        hubAiTtsSettings = { ...HUB_AI_TTS_DEFAULT_SETTINGS };
        _persistHubAiTtsSettings();
        _renderHubAiTtsSettingsMenu();
    }
    window.resetHubAiTtsSettings = resetHubAiTtsSettings;

    function _stopHubAiTtsPlayback() {
        hubAiTtsSeq++;
        if (hubAiTtsAbortController) {
            try { hubAiTtsAbortController.abort(); } catch (e) { }
            hubAiTtsAbortController = null;
        }
        if (window.AiLiveAudio && typeof window.AiLiveAudio.stopTts === 'function') {
            window.AiLiveAudio.stopTts();
        }
        hubAiTtsPlayingKey = '';
        hubAiTtsLoadingKey = '';
    }

    const HUB_AI_TTS_CACHE_MAX_ENTRIES = 12;
    const HUB_AI_TTS_CHUNK_RETRY_DELAYS_MS = [800, 1800, 3200];

    function _setHubAiTtsAudioCache(cacheKey, entry) {
        if (!cacheKey || !entry || !entry.base64) return;
        if (hubAiTtsAudioCache.has(cacheKey)) hubAiTtsAudioCache.delete(cacheKey);
        hubAiTtsAudioCache.set(cacheKey, entry);
        while (hubAiTtsAudioCache.size > HUB_AI_TTS_CACHE_MAX_ENTRIES) {
            const oldestKey = hubAiTtsAudioCache.keys().next().value;
            hubAiTtsAudioCache.delete(oldestKey);
        }
    }

    function _isRetryableTtsError(resp, data) {
        const status = Number((resp && resp.status) || 0);
        const code = String((data && data.status) || '').toLowerCase();
        const msg = String((data && data.message) || '');
        if (status === 429 || status === 503 || status >= 500 || status === 0) return true;
        if (['rate_limited', 'stream_interrupted', 'network_error', 'timeout', 'ai_error', 'empty_response'].includes(code)) return true;
        if (msg.includes('并发较高') || msg.includes('中断') || msg.includes('超时')) return true;
        return false;
    }

    function _sleepTtsRetry(ms, signal) {
        if (signal && signal.aborted) return Promise.resolve(false);
        return new Promise((resolve) => {
            const t = setTimeout(() => {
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

    function _splitTtsFastChunks(plainText) {
        if (window.AiLiveAudio && typeof window.AiLiveAudio.splitTextForTts === 'function') {
            return window.AiLiveAudio.splitTextForTts(plainText, {
                singleMaxChars: 140,
                firstTargetChars: 85,
                firstMaxChars: 120,
                chunkTargetChars: 200,
                chunkMaxChars: 260
            });
        }
        const clean = String(plainText || '').replace(/\r\n/g, '\n').trim();
        if (!clean) return [];
        if (Array.from(clean).length <= 200) return [clean];
        const chars = Array.from(clean);
        const chunks = [];
        for (let i = 0; i < chars.length; i += 200) {
            const piece = chars.slice(i, i + 200).join('').trim();
            if (piece) chunks.push(piece);
        }
        return chunks;
    }

    function _getTtsMsgKey(session, idx) {
        return `${session ? session.id : 'none'}:${idx}`;
    }

    async function _playHubAiStreamTts({ key, plainText, onUiUpdate = null } = {}) {
        if (!window.AiLiveAudio) {
            if (typeof showToast === 'function') showToast('语音播放引擎未就绪');
            return;
        }
        const cleanText = String(plainText || '').trim();
        if (!key || !cleanText) return;
        const notifyUi = () => {
            if (typeof onUiUpdate === 'function') onUiUpdate();
        };

        if ((hubAiTtsPlayingKey === key || hubAiTtsLoadingKey === key) && (window.AiLiveAudio.isPlayingTts() || hubAiTtsAbortController)) {
            _stopHubAiTtsPlayback();
            notifyUi();
            return;
        }

        _stopHubAiTtsPlayback();

        const mySeq = hubAiTtsSeq;
        const cfg = { ...hubAiTtsSettings, thinkingLevel: 'minimal' };
        const cacheKey = `${key}:${cfg.voiceName}:minimal:${cfg.speed}:${cfg.pitch}:${cfg.tone}:${cleanText}`;
        const cached = hubAiTtsAudioCache.get(cacheKey);
        if (cached && cached.base64) {
            hubAiTtsPlayingKey = key;
            notifyUi();
            window.AiLiveAudio.playAudioBase64(cached.base64, cached.mimeType, {
                onEnd: () => {
                    if (mySeq !== hubAiTtsSeq) return;
                    if (hubAiTtsPlayingKey === key) hubAiTtsPlayingKey = '';
                    notifyUi();
                },
                onError: () => {
                    if (mySeq !== hubAiTtsSeq) return;
                    if (hubAiTtsPlayingKey === key) hubAiTtsPlayingKey = '';
                    notifyUi();
                    if (typeof showToast === 'function') showToast('朗读播放失败');
                }
            });
            return;
        }

        const abortCtrl = new AbortController();
        hubAiTtsAbortController = abortCtrl;
        hubAiTtsLoadingKey = key;
        notifyUi();

        const streamFn = (typeof invokeSupabaseEdgeFunctionStream === 'function')
            ? invokeSupabaseEdgeFunctionStream
            : invokeSupabaseEdgeFunction;
        const useStreamPlayer = typeof window.AiLiveAudio.createStreamPlayer === 'function';

        if (!useStreamPlayer) {
            try {
                let lastErrMsg = '';
                let successData = null;
                for (let attempt = 0; attempt <= 2; attempt++) {
                    if (attempt > 0) {
                        const waitMs = HUB_AI_TTS_CHUNK_RETRY_DELAYS_MS[attempt - 1] + Math.floor(Math.random() * 250);
                        const okWait = await _sleepTtsRetry(waitMs, abortCtrl.signal);
                        if (!okWait || mySeq !== hubAiTtsSeq) return;
                    }
                    const resp = await invokeSupabaseEdgeFunction('ai-translate', {
                        task: 'tts',
                        ttsMode: 'short_reply',
                        text: cleanText,
                        voiceName: cfg.voiceName,
                        thinkingLevel: cfg.thinkingLevel,
                        speed: cfg.speed,
                        pitch: cfg.pitch,
                        tone: cfg.tone,
                        requestId: _createRequestId('tts')
                    }, { signal: abortCtrl.signal });
                    if (mySeq !== hubAiTtsSeq) return;
                    const data = (resp && resp.data) || {};
                    if (resp && resp.ok && data.status === 'ok' && data.audioBase64) {
                        successData = data;
                        break;
                    }
                    lastErrMsg = data.message || '语音朗读合成失败';
                    if (!_isRetryableTtsError(resp, data) || attempt >= 2) break;
                }
                if (!successData) {
                    if (typeof showToast === 'function') showToast(lastErrMsg || '语音朗读合成失败');
                    return;
                }
                _setHubAiTtsAudioCache(cacheKey, { base64: successData.audioBase64, mimeType: successData.mimeType || 'audio/wav' });
                hubAiTtsLoadingKey = '';
                hubAiTtsPlayingKey = key;
                notifyUi();
                window.AiLiveAudio.playAudioBase64(successData.audioBase64, successData.mimeType || 'audio/wav', {
                    onEnd: () => {
                        if (mySeq !== hubAiTtsSeq) return;
                        if (hubAiTtsPlayingKey === key) hubAiTtsPlayingKey = '';
                        notifyUi();
                    },
                    onError: () => {
                        if (mySeq !== hubAiTtsSeq) return;
                        if (hubAiTtsPlayingKey === key) hubAiTtsPlayingKey = '';
                        notifyUi();
                        if (typeof showToast === 'function') showToast('朗读播放失败');
                    }
                });
            } catch (err) {
                if (mySeq === hubAiTtsSeq && !(err && err.name === 'AbortError')) {
                    if (typeof showToast === 'function') showToast('语音朗读请求异常，请稍后重试');
                }
            } finally {
                if (mySeq === hubAiTtsSeq) {
                    if (hubAiTtsAbortController === abortCtrl) hubAiTtsAbortController = null;
                    if (hubAiTtsLoadingKey === key) hubAiTtsLoadingKey = '';
                    notifyUi();
                }
            }
            return;
        }

        // 流式边收边播 + 错峰预取（最多 2 路并发、每段失败自动退避重试），确保长文本完整朗读且避免突发 429
        const player = window.AiLiveAudio.createStreamPlayer({
            onStart: () => {
                if (mySeq !== hubAiTtsSeq) return;
                if (hubAiTtsLoadingKey === key) hubAiTtsLoadingKey = '';
                hubAiTtsPlayingKey = key;
                notifyUi();
            },
            onEnd: ({ stopped, cachedAudio } = {}) => {
                if (mySeq !== hubAiTtsSeq) return;
                if (!stopped && cachedAudio && cachedAudio.base64) {
                    _setHubAiTtsAudioCache(cacheKey, cachedAudio);
                }
                if (hubAiTtsPlayingKey === key) hubAiTtsPlayingKey = '';
                if (hubAiTtsLoadingKey === key) hubAiTtsLoadingKey = '';
                notifyUi();
            },
            onError: () => {
                if (mySeq !== hubAiTtsSeq) return;
                if (hubAiTtsPlayingKey === key) hubAiTtsPlayingKey = '';
                if (hubAiTtsLoadingKey === key) hubAiTtsLoadingKey = '';
                notifyUi();
                if (typeof showToast === 'function') showToast('朗读播放失败');
            }
        });
        player.warmUp();

        const chunks = _splitTtsFastChunks(cleanText);
        const chunkStates = chunks.map(() => ({
            frames: [],
            done: false,
            started: false,
            gotAudio: false,
            pushedToPlayer: 0,
            errorMsg: ''
        }));
        let activeDrainIdx = 0;
        let nextToStart = 0;
        let inFlight = 0;
        let hadAnyChunkError = false;
        let firstErrMsg = '';
        let allFinishedResolve = null;
        const allFinishedPromise = new Promise((resolve) => { allFinishedResolve = resolve; });

        const checkFinish = () => {
            if (activeDrainIdx >= chunkStates.length && inFlight === 0) {
                player.markStreamDone({ complete: !hadAnyChunkError });
                if (allFinishedResolve) {
                    const r = allFinishedResolve;
                    allFinishedResolve = null;
                    r();
                }
            }
        };

        const drainOrdered = () => {
            if (mySeq !== hubAiTtsSeq || player.isStopped()) {
                if (allFinishedResolve) {
                    const r = allFinishedResolve;
                    allFinishedResolve = null;
                    r();
                }
                return;
            }
            while (activeDrainIdx < chunkStates.length) {
                const st = chunkStates[activeDrainIdx];
                while (st.frames.length > 0) {
                    const frame = st.frames.shift();
                    st.pushedToPlayer++;
                    player.pushChunk(frame.audio, frame.mimeType);
                }
                if (!st.done) break;
                activeDrainIdx++;
            }
            maybeStartNext();
            checkFinish();
        };

        const runChunk = async (ci) => {
            const st = chunkStates[ci];
            const chunkText = chunks[ci];
            let chunkSucceeded = false;
            try {
                for (let attempt = 0; attempt <= HUB_AI_TTS_CHUNK_RETRY_DELAYS_MS.length; attempt++) {
                    if (mySeq !== hubAiTtsSeq || player.isStopped() || abortCtrl.signal.aborted) return;
                    if (attempt > 0) {
                        const waitMs = HUB_AI_TTS_CHUNK_RETRY_DELAYS_MS[attempt - 1] + Math.floor(Math.random() * 300);
                        const okWait = await _sleepTtsRetry(waitMs, abortCtrl.signal);
                        if (!okWait || mySeq !== hubAiTtsSeq || player.isStopped()) return;
                        st.frames = [];
                        st.gotAudio = false;
                        st.errorMsg = '';
                    }
                    let attemptGotAudio = false;
                    let attemptResp = null;
                    let attemptData = {};
                    let attemptThrown = null;
                    try {
                        attemptResp = await streamFn('ai-translate', {
                            task: 'tts',
                            ttsMode: 'short_reply',
                            stream: true,
                            text: chunkText,
                            voiceName: cfg.voiceName,
                            thinkingLevel: cfg.thinkingLevel,
                            speed: cfg.speed,
                            pitch: cfg.pitch,
                            tone: cfg.tone,
                            requestId: _createRequestId('tts')
                        }, {
                            signal: abortCtrl.signal,
                            onDelta: (delta) => {
                                if (mySeq !== hubAiTtsSeq || player.isStopped()) return;
                                if (delta && delta.audio) {
                                    attemptGotAudio = true;
                                    st.gotAudio = true;
                                    st.frames.push({ audio: delta.audio, mimeType: delta.mimeType || 'audio/L16;rate=24000' });
                                    drainOrdered();
                                    maybeStartNext();
                                }
                            }
                        });
                        attemptData = (attemptResp && attemptResp.data) || {};
                        if (mySeq !== hubAiTtsSeq || player.isStopped()) return;
                        if (attemptResp && attemptResp.ok && !attemptResp.streamed && attemptData.audioBase64) {
                            attemptGotAudio = true;
                            st.gotAudio = true;
                            st.frames.push({ audio: attemptData.audioBase64, mimeType: attemptData.mimeType || 'audio/wav' });
                        }
                    } catch (err) {
                        if (mySeq !== hubAiTtsSeq || player.isStopped() || (err && err.name === 'AbortError')) return;
                        attemptThrown = err;
                    }

                    const okDone = !attemptThrown && attemptResp && attemptResp.ok && attemptGotAudio;
                    if (okDone) {
                        chunkSucceeded = true;
                        break;
                    }

                    st.errorMsg = attemptThrown
                        ? '语音朗读请求异常'
                        : (attemptData.message || (attemptGotAudio ? '语音流式合成中断' : '语音朗读合成失败'));

                    // 若已推入播放器（中途断流），不再重试同段以免重复播报
                    if (st.pushedToPlayer > 0) {
                        break;
                    }

                    const canRetry = attempt < HUB_AI_TTS_CHUNK_RETRY_DELAYS_MS.length
                        && (Boolean(attemptThrown) || _isRetryableTtsError(attemptResp, attemptData) || !attemptGotAudio);
                    if (!canRetry) break;
                }
                if (!chunkSucceeded && mySeq === hubAiTtsSeq && !player.isStopped() && !abortCtrl.signal.aborted) {
                    hadAnyChunkError = true;
                    if (!firstErrMsg) firstErrMsg = st.errorMsg || '语音朗读合成失败';
                }
            } finally {
                st.done = true;
                inFlight = Math.max(0, inFlight - 1);
                drainOrdered();
            }
        };

        const maybeStartNext = () => {
            if (mySeq !== hubAiTtsSeq || player.isStopped() || abortCtrl.signal.aborted) return;
            while (nextToStart < chunkStates.length && inFlight < 2) {
                if (nextToStart === 0) {
                    const ci = nextToStart++;
                    chunkStates[ci].started = true;
                    inFlight++;
                    void runChunk(ci);
                } else {
                    const prev = chunkStates[nextToStart - 1];
                    // 仅在上一已启动分片收到首帧或已完成，且最多超前 1 段时才发起预取
                    if ((prev.gotAudio || prev.done) && nextToStart <= activeDrainIdx + 1) {
                        const ci = nextToStart++;
                        chunkStates[ci].started = true;
                        inFlight++;
                        void runChunk(ci);
                    } else {
                        break;
                    }
                }
            }
        };

        try {
            maybeStartNext();
            await allFinishedPromise;
            if (mySeq !== hubAiTtsSeq) return;
            if (!player.hasStarted() && !player.isStopped()) {
                player.stop();
                if (typeof showToast === 'function') showToast(firstErrMsg || '语音朗读合成失败，请稍后重试');
            } else if (hadAnyChunkError && !player.isStopped()) {
                if (typeof showToast === 'function') {
                    showToast(firstErrMsg ? `${firstErrMsg}（部分内容未能朗读）` : '部分内容语音合成失败，请稍后重试');
                }
            }
        } finally {
            if (mySeq === hubAiTtsSeq) {
                if (hubAiTtsAbortController === abortCtrl) hubAiTtsAbortController = null;
                if (hubAiTtsLoadingKey === key && !player.hasStarted()) {
                    hubAiTtsLoadingKey = '';
                    notifyUi();
                }
            }
        }
    }

    function _syncVisibleTtsButtonsUI() {
        const listEl = document.getElementById('hub-ai-messages-list');
        if (!listEl) return;
        const btns = listEl.querySelectorAll('.hub-ai-tts-btn[data-tts-key]');
        for (let i = 0; i < btns.length; i++) {
            const btn = btns[i];
            const key = btn.getAttribute('data-tts-key') || '';
            const isPlaying = Boolean(key && hubAiTtsPlayingKey === key);
            const isLoading = Boolean(key && hubAiTtsLoadingKey === key);
            const isIconOnly = btn.classList.contains('hub-ai-icon-action-btn');
            const isUserBtn = Boolean(btn.closest('.hub-ai-user-actions'));
            const baseLabel = btn.getAttribute('data-tts-label') || (isUserBtn ? '朗读消息' : '朗读');
            btn.classList.toggle('is-playing', isPlaying || isLoading);
            btn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
            if (isUserBtn) {
                btn.title = isLoading ? '点击取消合成' : (isPlaying ? '停止朗读' : `朗读（免费 · ${HUB_AI_SHORT_TTS_MODEL_LABEL}）`);
                btn.setAttribute('aria-label', isLoading ? '取消合成' : (isPlaying ? '停止朗读' : baseLabel));
            } else {
                btn.title = isLoading ? '点击取消加载' : (isPlaying ? '停止朗读' : baseLabel);
                btn.setAttribute('aria-label', isLoading ? '取消加载' : (isPlaying ? '停止朗读' : baseLabel));
            }
            const iconEl = btn.querySelector('.material-symbols-rounded');
            if (iconEl) {
                iconEl.classList.toggle('smart-tr-spin', isLoading);
                iconEl.textContent = isLoading ? 'sync' : (isPlaying ? 'stop' : 'volume_up');
            }
            if (!isIconOnly) {
                const labelEl = btn.querySelector('span:not(.material-symbols-rounded)');
                if (labelEl) {
                    labelEl.textContent = isLoading ? '加载中' : (isPlaying ? '停止' : baseLabel);
                }
            }
            const userActions = btn.closest('.hub-ai-user-actions');
            if (userActions) {
                userActions.classList.toggle('has-active-tts', isPlaying || isLoading);
            }
        }
    }

    async function readHubAiMessageAloud(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        const ttsInfo = _getReadableTtsInfo(msg, session, idx);
        if (!ttsInfo || !ttsInfo.text) return;
        const key = _getTtsMsgKey(session, idx);
        await _playHubAiStreamTts({
            key,
            plainText: ttsInfo.text,
            onUiUpdate: _syncVisibleTtsButtonsUI
        });
    }
    window.readHubAiMessageAloud = readHubAiMessageAloud;

    window.canReadHubAiShortText = function (text) {
        const plain = _extractPlainTextForTts(text);
        return plain.length > 0;
    };

    window.getHubAiShortTtsState = function (key) {
        return {
            playing: Boolean(key && hubAiTtsPlayingKey === key),
            loading: Boolean(key && hubAiTtsLoadingKey === key)
        };
    };

    window.playHubAiShortTextTts = async function ({ key, text, onUiUpdate = null } = {}) {
        const plain = _extractPlainTextForTts(text);
        if (!key || !plain) return;
        await _playHubAiStreamTts({ key, plainText: plain, onUiUpdate });
    };

    window.stopHubAiShortTts = function () {
        _stopHubAiTtsPlayback();
    };

    function _syncHubAiUserEditingState() {
        const wsEl = document.getElementById('hub-ai-chat-workspace');
        if (wsEl) {
            wsEl.classList.toggle('is-editing-user-msg', hubAiEditingMsgIdx >= 0);
        }
    }

    function _autoResizeHubAiEditTextarea(ta) {
        if (!ta) return;
        ta.style.height = 'auto';
        ta.style.height = Math.min(200, Math.max(44, ta.scrollHeight)) + 'px';
    }

    function _renderActiveMessages({ scrollMode = 'preserve' } = {}) {
        const listEl = document.getElementById('hub-ai-messages-list');
        const titleEl = document.getElementById('hub-ai-active-title');
        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (!listEl) return;
        _syncHubAiUserEditingState();

        const prevScrollTop = scroller ? scroller.scrollTop : 0;
        const session = _getActiveSession();
        if (titleEl) {
            titleEl.textContent = (!hubAiTempMode && session && session.messages && session.messages.length > 0 && session.title)
                ? _stripSessionTitlePrefix(session.title)
                : '';
        }

        if (!session || !Array.isArray(session.messages) || session.messages.length === 0) {
            if (hubAiComposerCollapsed) _setHubAiComposerCollapsed(false, { immediate: true });
            if (hubAiTempMode) {
                const alreadyShowingTempWelcome = Boolean(
                    listEl.querySelector('.hub-ai-welcome.is-temp-welcome') && hubAiWelcomeRenderedSeq === hubAiWelcomeSeq
                );
                if (alreadyShowingTempWelcome) return;
                hubAiWelcomeRenderedSeq = hubAiWelcomeSeq;
                listEl.innerHTML = `
                    <div class="hub-ai-welcome is-temp-welcome">
                        <h3><span id="hub-ai-welcome-text"></span></h3>
                        <p class="hub-ai-welcome-sub">临时对话不会保存到历史记录，退出后将被完全删除</p>
                    </div>
                `;
                _startWelcomeTypewriter('已进入临时对话');
                return;
            }
            const welcomeKey = hubAiImageModeEnabled
                ? 'img'
                : (hubAiTranslateEnabled ? 'tr' : (hubAiSearchEnabled ? 'sr' : '0'));
            const alreadyShowingSameWelcome = Boolean(
                listEl.querySelector('.hub-ai-welcome:not(.is-temp-welcome)')
                && hubAiWelcomeRenderedSeq === hubAiWelcomeSeq
                && listEl.dataset.wtWelcome === welcomeKey
            );
            if (alreadyShowingSameWelcome) return;
            hubAiWelcomeRenderedSeq = hubAiWelcomeSeq;
            listEl.dataset.wtWelcome = welcomeKey;
            const welcomeSubHtml = (welcomeKey === '0' || welcomeKey === 'tr')
                ? '<p class="hub-ai-welcome-sub is-mention-hint">输入 @ 可链接词迹知识库</p>'
                : (welcomeKey === 'sr'
                    ? '<p class="hub-ai-welcome-sub is-search-hint"><svg class="hub-ai-welcome-sub-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg><span>已开启联网搜索</span></p>'
                    : '');
            listEl.innerHTML = `
                <div class="hub-ai-welcome">
                    <h3><span id="hub-ai-welcome-text"></span></h3>
                    ${welcomeSubHtml}
                </div>
            `;
            const welcomeText = hubAiImageModeEnabled
                ? '今天想创作点什么？'
                : (hubAiTranslateEnabled
                    ? '请输入要翻译的内容'
                    : hubAiCurrentGreeting);
            _startWelcomeTypewriter(welcomeText);
            return;
        }

        _stopWelcomeTypewriter();
        hubAiWelcomeRenderedSeq = 0;

        const sessionGenerating = _isSessionGenerating(session.id);
        listEl.innerHTML = session.messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isPending = Boolean(msg.pending);
            const isError = Boolean(msg.error);
            if (isUser) {
                if (idx === hubAiEditingMsgIdx) {
                    const draftText = hubAiEditingMsgDraft !== null ? hubAiEditingMsgDraft : msg.content;
                    const editModelOpts = hubAiEditingIsImageTurn
                        ? []
                        : (hubAiTranslateEnabled
                            ? HUB_AI_TRANSLATE_MODELS.filter(m => (m.trKind === 'text' || m.trKind === 'batch') && _canRoleUseModel(m) && !_getHubAiModelRuntimeState(m).isDisabled)
                            : _getAllowedModels());
                    const currentEditModel = hubAiEditingModel
                        || (hubAiTranslateEnabled ? hubAiTranslateModel : hubAiSelectedModel);
                    const editModelSelectHtml = (!hubAiEditingIsImageTurn && editModelOpts.length > 0)
                        ? `<select id="hub-ai-edit-model-select" class="hub-ai-edit-model-select" aria-label="选择模型" onchange="handleHubAiEditModelChange(this.value)">${editModelOpts.map(m => `<option value="${_safeEsc(m.value)}" ${m.value === currentEditModel ? 'selected' : ''}>${_safeEsc(m.badgeLabel || m.label)}</option>`).join('')}</select>`
                        : '';
                    return `
                        <div class="hub-ai-msg is-user" data-msg-idx="${idx}">
                            <div class="hub-ai-user-edit-box">
                                <textarea
                                    id="hub-ai-edit-textarea-${idx}"
                                    class="hub-ai-user-edit-textarea"
                                    rows="2"
                                    aria-label="编辑消息"
                                    oninput="updateHubAiEditDraft(this.value, this)"
                                    onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();submitEditHubAiMessage(${idx});}else if(event.key==='Escape'){event.preventDefault();cancelEditHubAiMessage();}"
                                >${_safeEsc(draftText)}</textarea>
                                <div class="hub-ai-user-edit-actions">
                                    ${editModelSelectHtml}
                                    <button type="button" class="btn btn-text btn-sm" onclick="cancelEditHubAiMessage()">取消</button>
                                    <button type="button" class="btn btn-filled btn-sm hub-ai-edit-submit-btn" onclick="submitEditHubAiMessage(${idx})">发送</button>
                                </div>
                            </div>
                        </div>
                    `;
                }
                const trimmedUser = String(msg.content || '').trim();
                const linkedList = Array.isArray(msg.linkedWords) ? msg.linkedWords : [];
                const formatUserTextWithLinks = (rawStr) => {
                    let html = _safeEsc(rawStr);
                    if (linkedList.length > 0) {
                        const stash = [];
                        const sortedEntries = linkedList
                            .map(item => (typeof item === 'string'
                                ? { word: item, books: [] }
                                : (item && item.word ? { word: item.word, books: Array.isArray(item.books) ? item.books : [] } : null)))
                            .filter(Boolean)
                            .sort((a, b) => b.word.length - a.word.length);
                        for (let wi = 0; wi < sortedEntries.length; wi++) {
                            const w = sortedEntries[wi].word;
                            const escW = _safeEsc(w);
                            const escBooks = _safeEsc(sortedEntries[wi].books.slice(0, 4).join('\u001F'));
                            const safeReg = escW.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            const isAsciiWord = /^[A-Za-z0-9]/.test(w) && /[A-Za-z0-9]$/.test(w);
                            const pattern = isAsciiWord
                                ? new RegExp(`(?<![A-Za-z0-9])@?(${safeReg})(?![A-Za-z0-9])`, 'gi')
                                : new RegExp(`@?(${safeReg})`, 'gi');
                            html = html.replace(pattern, (_, matchedWord) => {
                                const idxTok = stash.length;
                                stash.push(`<button type="button" class="hub-ai-inline-mention" data-word="${escW}" data-books="${escBooks}" title="查看词条「${escW}」释义">${matchedWord}</button>`);
                                return `\uE005L${idxTok}\uE006`;
                            });
                        }
                        html = html.replace(/\uE005L(\d+)\uE006/g, (_, idxTok) => stash[Number(idxTok)] || '');
                    }
                    return html;
                };
                const hasCjkTrail = /[。，、；：）】》」』]$/.test(trimmedUser);
                const userBubbleHtml = hasCjkTrail
                    ? `${formatUserTextWithLinks(trimmedUser.slice(0, -1))}<span class="hub-ai-cjk-trail">${_safeEsc(trimmedUser.slice(-1))}</span>`
                    : formatUserTextWithLinks(trimmedUser);
                const userTtsInfo = _getReadableTtsInfo(msg, session, idx);
                const userTtsKey = _getTtsMsgKey(session, idx);
                const isUserTtsPlaying = hubAiTtsPlayingKey === userTtsKey;
                const isUserTtsLoading = hubAiTtsLoadingKey === userTtsKey;
                const userQuoteHtml = (msg.quote && msg.quote.text)
                    ? `<div class="hub-ai-user-quote" title="${_safeEsc(msg.quote.text)}">${_safeEsc(msg.quote.text)}</div>`
                    : '';
                const userAttHtml = (Array.isArray(msg.attachments) && msg.attachments.length > 0)
                    ? `<div class="hub-ai-user-attachments">${msg.attachments.map(att => {
                        const isImg = att.kind === 'image';
                        const iconSvg = HUB_AI_ATT_ICON_SVGS[att.kind] || HUB_AI_ATT_ICON_SVGS.text;
                        return `<span class="hub-ai-user-att-chip ${isImg && att.previewUrl ? 'has-thumb' : ''}" title="${_safeEsc(att.name)}">${isImg && att.previewUrl ? `<img src="${att.previewUrl}" alt="">` : iconSvg}<span>${_safeEsc(att.name)}</span></span>`;
                    }).join('')}</div>`
                    : '';
                const userEditBadgeHtml = (msg.isImageEdit && Number(msg.editRound) > 0)
                    ? `<div class="hub-ai-user-edit-badge">修改图片 · 第 ${Number(msg.editRound)}/${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮</div>`
                    : '';
                return `
                    <div class="hub-ai-msg is-user" data-msg-idx="${idx}">
                        ${userEditBadgeHtml}
                        ${userAttHtml}
                        <div class="hub-ai-msg-bubble">${userBubbleHtml}</div>
                        ${userQuoteHtml}
                        <div class="hub-ai-user-actions ${(isUserTtsPlaying || isUserTtsLoading) ? 'has-active-tts' : ''}">
                            ${userTtsInfo ? `
                                <button type="button" class="hub-ai-icon-action-btn hub-ai-tts-btn ${(isUserTtsPlaying || isUserTtsLoading) ? 'is-playing' : ''}" data-tts-key="${_safeEsc(userTtsKey)}" data-tts-label="朗读消息" onclick="readHubAiMessageAloud(${idx})" title="${isUserTtsLoading ? '点击取消合成' : (isUserTtsPlaying ? '停止朗读' : `朗读（免费 · ${HUB_AI_SHORT_TTS_MODEL_LABEL}）`)}" aria-label="${isUserTtsLoading ? '取消合成' : (isUserTtsPlaying ? '停止朗读' : '朗读消息')}" aria-pressed="${isUserTtsPlaying ? 'true' : 'false'}">
                                    <span class="material-symbols-rounded ${isUserTtsLoading ? 'smart-tr-spin' : ''}" aria-hidden="true">${isUserTtsLoading ? 'sync' : (isUserTtsPlaying ? 'stop' : 'volume_up')}</span>
                                </button>
                            ` : ''}
                            <button type="button" class="hub-ai-icon-action-btn" onclick="quoteHubAiMessage(${idx})" title="引用追问" aria-label="引用追问">
                                ${HUB_AI_QUOTE_SVG}
                            </button>
                            <button type="button" class="hub-ai-icon-action-btn" onclick="copyHubAiMessage(${idx})" title="复制" aria-label="复制消息">
                                <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                            </button>
                            ${!sessionGenerating ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="startEditHubAiMessage(${idx})" title="编辑" aria-label="编辑消息">
                                    <span class="material-symbols-rounded" aria-hidden="true">edit</span>
                                </button>
                                <button type="button" class="hub-ai-icon-action-btn hub-ai-delete-turn-btn" onclick="deleteHubAiTurn(${idx})" title="删除对话" aria-label="删除对话">
                                    <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `;
            }
            const modelTag = msg.modelLabel ? `<span class="smart-tr-source-badge ${isError ? 'is-warn' : 'is-ai'}">${_safeEsc(msg.modelLabel)}</span>` : '';
            const kbWords = Array.isArray(msg.kbMatchedWords) ? msg.kbMatchedWords : [];
            const trLangDef = msg.translateMode ? _getActiveTranslateLangDef(msg.translateTargetLang) : null;
            const trFmtLabel = msg.translateMode
                ? (msg.translateOutputFormat === 'only' ? '仅译文' : (msg.translateOutputFormat === 'table' ? '表格' : '对照'))
                : '';
            const trTag = (!isError && msg.translateMode && trLangDef)
                ? `<span class="hub-ai-kb-tag" title="${kbWords.length > 0 ? _safeEsc(`翻译模式（${trLangDef.short} · ${trFmtLabel}）· 已参考词迹知识库：${kbWords.join('、')}`) : _safeEsc(`翻译模式（${trLangDef.short} · ${trFmtLabel}）`)}"><span class="material-symbols-rounded" aria-hidden="true">translate</span><span>${_safeEsc(trLangDef.short)}</span></span>`
                : '';
            const kbTag = (!isError && !msg.translateMode && (msg.wordtraceMode || kbWords.length > 0))
                ? `<span class="hub-ai-kb-tag" title="${kbWords.length > 0 ? _safeEsc(`词迹知识库已引用：${kbWords.join('、')}`) : '词迹知识库'}"><span class="material-symbols-rounded" aria-hidden="true">menu_book</span><span>词迹知识库</span></span>`
                : '';
            const imgEditRound = (!isError && msg.imageId) ? (Number(msg.imageEditRound) || 0) : 0;
            const imgEditRemain = HUB_AI_IMAGE_MAX_EDIT_ROUNDS - imgEditRound;
            const imgEditTag = (imgEditRound > 0)
                ? `<span class="hub-ai-kb-tag" title="已基于原图修改 ${imgEditRound}/${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮"><span class="material-symbols-rounded" aria-hidden="true">edit</span><span>修改 ${imgEditRound}/${HUB_AI_IMAGE_MAX_EDIT_ROUNDS}</span></span>`
                : '';
            const searchTag = (!isError && msg.searched)
                ? '<span class="hub-ai-search-tag"><span class="material-symbols-rounded" aria-hidden="true">language</span><span>已联网</span></span>'
                : '';
            const usageTag = _renderUsageHtml(msg);
            const bubbleBody = _buildAssistantBodyHtml(msg, { streaming: Boolean(isPending && (msg.content || msg.reasoning)), msgIdx: idx });
            const showActions = !isPending && (Boolean(msg.content) || Boolean(msg.reasoning) || Boolean(msg.imageId) || Boolean(msg.stopped) || isError);
            const ttsInfo = _getReadableTtsInfo(msg, session, idx);
            const ttsKey = _getTtsMsgKey(session, idx);
            const isTtsPlaying = hubAiTtsPlayingKey === ttsKey;
            const isTtsLoading = hubAiTtsLoadingKey === ttsKey;
            return `
                <div class="hub-ai-msg is-assistant ${isError ? 'is-error' : ''}" data-msg-idx="${idx}">
                    ${(modelTag || trTag || kbTag || imgEditTag || searchTag) ? `<div class="hub-ai-msg-meta">${modelTag}${trTag}${kbTag}${imgEditTag}${searchTag}</div>` : ''}
                    <div class="hub-ai-msg-bubble">${bubbleBody}</div>
                    ${showActions ? `
                        <div class="hub-ai-msg-actions">
                            ${(!isError && msg.imageId) ? `
                                ${(!sessionGenerating && imgEditRemain > 0) ? `
                                    <button type="button" class="hub-ai-action-chip-btn" onclick="startEditHubAiGeneratedImage(${idx})" title="基于此图继续修改（还可修改 ${imgEditRemain} 轮）" aria-label="继续修改图片">
                                        <span class="material-symbols-rounded" aria-hidden="true">edit</span>
                                        <span>继续修改</span>
                                    </button>
                                ` : (imgEditRemain <= 0 ? `<span class="hub-ai-img-round-limit">已达 ${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮修改上限</span>` : '')}
                                <button type="button" class="hub-ai-icon-action-btn" onclick="downloadHubAiMessageImage(${idx})" title="下载图片" aria-label="下载图片">
                                    <span class="material-symbols-rounded" aria-hidden="true">download</span>
                                </button>
                                <button type="button" class="hub-ai-icon-action-btn" onclick="openHubAiImageLightbox(${idx})" title="放大查看" aria-label="放大查看">
                                    <span class="material-symbols-rounded" aria-hidden="true">zoom_in</span>
                                </button>
                            ` : ''}
                            ${(!isError && msg.content && !msg.imageId) ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="quoteHubAiMessage(${idx})" title="引用追问" aria-label="引用追问">
                                    ${HUB_AI_QUOTE_SVG}
                                </button>
                                <button type="button" class="hub-ai-icon-action-btn" onclick="copyHubAiMessage(${idx})" title="复制" aria-label="复制回复">
                                    <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                                </button>
                            ` : ''}
                            ${ttsInfo ? (ttsInfo.isTranslation ? `
                                <button type="button" class="hub-ai-action-chip-btn hub-ai-tts-btn ${isTtsPlaying || isTtsLoading ? 'is-playing' : ''}" data-tts-key="${_safeEsc(ttsKey)}" data-tts-label="译文" onclick="readHubAiMessageAloud(${idx})" title="${isTtsLoading ? '点击取消加载' : (isTtsPlaying ? '停止朗读' : '译文')}" aria-label="${isTtsLoading ? '取消加载' : (isTtsPlaying ? '停止朗读' : '译文')}" aria-pressed="${isTtsPlaying ? 'true' : 'false'}">
                                    <span class="material-symbols-rounded ${isTtsLoading ? 'smart-tr-spin' : ''}" aria-hidden="true">${isTtsLoading ? 'sync' : (isTtsPlaying ? 'stop' : 'volume_up')}</span>
                                    <span>${isTtsLoading ? '加载中' : (isTtsPlaying ? '停止' : '译文')}</span>
                                </button>
                            ` : `
                                <button type="button" class="hub-ai-icon-action-btn hub-ai-tts-btn ${isTtsPlaying || isTtsLoading ? 'is-playing' : ''}" data-tts-key="${_safeEsc(ttsKey)}" data-tts-label="朗读" onclick="readHubAiMessageAloud(${idx})" title="${isTtsLoading ? '点击取消加载' : (isTtsPlaying ? '停止朗读' : '朗读')}" aria-label="${isTtsLoading ? '取消加载' : (isTtsPlaying ? '停止朗读' : '朗读')}" aria-pressed="${isTtsPlaying ? 'true' : 'false'}">
                                    <span class="material-symbols-rounded ${isTtsLoading ? 'smart-tr-spin' : ''}" aria-hidden="true">${isTtsLoading ? 'sync' : (isTtsPlaying ? 'stop' : 'volume_up')}</span>
                                </button>
                            `) : ''}
                            ${!sessionGenerating ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="retryHubAiMessage(${idx})" title="重试" aria-label="重新生成">
                                    <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
                                </button>
                                <button type="button" class="hub-ai-icon-action-btn hub-ai-delete-turn-btn" onclick="deleteHubAiTurn(${idx})" title="删除对话" aria-label="删除对话">
                                    <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                                </button>
                            ` : ''}
                            ${usageTag}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

        _hydrateVisibleAiImages();

        if (hubAiEditingMsgIdx >= 0) {
            if (scroller) {
                hubAiProgrammaticScrollTop = prevScrollTop;
                scroller.scrollTop = prevScrollTop;
            }
            const editTa = document.getElementById(`hub-ai-edit-textarea-${hubAiEditingMsgIdx}`);
            if (editTa) {
                _autoResizeHubAiEditTextarea(editTa);
                setTimeout(() => {
                    try {
                        editTa.focus({ preventScroll: true });
                    } catch (e) {
                        try { editTa.focus(); } catch (err) { }
                    }
                    try {
                        editTa.selectionStart = editTa.selectionEnd = editTa.value.length;
                    } catch (e) { }
                    if (window.innerWidth < 768) {
                        _scheduleHubAiMobileKeyboardLayout();
                        setTimeout(() => {
                            const box = editTa.closest('.hub-ai-user-edit-box');
                            if (box && typeof box.scrollIntoView === 'function') {
                                try { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { }
                            }
                        }, 120);
                    }
                }, 0);
            }
            return;
        }

        if (scrollMode === 'bottom') {
            _scrollMessagesToBottom({ force: true });
        } else if (scrollMode === 'follow' && hubAiAutoFollowBottom) {
            _scrollMessagesToBottom({ force: false });
        } else if (scroller) {
            hubAiProgrammaticScrollTop = prevScrollTop;
            scroller.scrollTop = prevScrollTop;
        }
    }

    function _autoResizeComposer() {
        const ta = _getHubAiInputEl();
        if (!ta) return;
        if (ta.tagName === 'TEXTAREA') {
            ta.style.height = 'auto';
            ta.style.height = Math.min(140, Math.max(44, ta.scrollHeight)) + 'px';
        } else {
            ta.style.height = '';
        }
        if (hubAiAutoFollowBottom) {
            requestAnimationFrame(() => _scrollMessagesToBottom({ force: false }));
        }
    }

    function _bindHubAiEventsOnce() {
        if (hubAiInitialized) return;
        hubAiInitialized = true;

        // hub-ai-floating-modes 支持鼠标滚轮横向滚动与鼠标拖拽/触摸手势滑动
        const floatModesEl = document.getElementById('hub-ai-floating-modes');
        if (floatModesEl) {
            floatModesEl.addEventListener('wheel', (e) => {
                if (floatModesEl.scrollWidth <= floatModesEl.clientWidth + 1) return;
                const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                if (!delta) return;
                e.preventDefault();
                floatModesEl.scrollLeft += delta;
            }, { passive: false });

            let dragActive = false;
            let dragMoved = false;
            let dragStartX = 0;
            let dragStartScrollLeft = 0;
            let suppressNextClickUntil = 0;

            floatModesEl.addEventListener('pointerdown', (e) => {
                if (e.pointerType !== 'mouse' || e.button !== 0) return;
                if (floatModesEl.scrollWidth <= floatModesEl.clientWidth + 1) return;
                dragActive = true;
                dragMoved = false;
                dragStartX = e.clientX;
                dragStartScrollLeft = floatModesEl.scrollLeft;
                floatModesEl.classList.add('is-dragging');
            });

            window.addEventListener('pointermove', (e) => {
                if (!dragActive) return;
                const dx = e.clientX - dragStartX;
                if (Math.abs(dx) > 4) {
                    dragMoved = true;
                }
                if (dragMoved) {
                    floatModesEl.scrollLeft = dragStartScrollLeft - dx;
                }
            }, { passive: true });

            const finishDrag = () => {
                if (!dragActive) return;
                dragActive = false;
                floatModesEl.classList.remove('is-dragging');
                if (dragMoved) {
                    suppressNextClickUntil = Date.now() + 180;
                    dragMoved = false;
                }
            };
            window.addEventListener('pointerup', finishDrag, { passive: true });
            window.addEventListener('pointercancel', finishDrag, { passive: true });

            floatModesEl.addEventListener('click', (e) => {
                if (Date.now() < suppressNextClickUntil) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }, true);
        }

        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (scroller) {
            scroller.addEventListener('wheel', (e) => {
                if (e.target && e.target.closest && e.target.closest('.hub-ai-thinking-content')) return;
                if (e.deltaY < 0) {
                    hubAiAutoFollowBottom = false;
                }
            }, { passive: true });
            scroller.addEventListener('touchstart', (e) => {
                if (e.target && e.target.closest && e.target.closest('.hub-ai-thinking-content')) return;
                hubAiUserTouchingScroll = true;
            }, { passive: true });
            const endTouchScroll = () => {
                hubAiUserTouchingScroll = false;
                const dist = Math.max(0, scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight);
                if (dist <= 20) {
                    hubAiAutoFollowBottom = true;
                    if (hubAiComposerCollapsed) {
                        _setHubAiComposerCollapsed(false);
                    }
                }
            };
            scroller.addEventListener('touchend', endTouchScroll, { passive: true });
            scroller.addEventListener('touchcancel', endTouchScroll, { passive: true });
            scroller.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse' && e.offsetX > scroller.clientWidth - 20) {
                    hubAiUserTouchingScroll = true;
                }
            }, { passive: true });
            window.addEventListener('pointerup', () => {
                if (hubAiUserTouchingScroll) hubAiUserTouchingScroll = false;
            }, { passive: true });
            scroller.addEventListener('scroll', () => {
                _hideHubAiSelectionQuoteBtn();
                const curTop = scroller.scrollTop;
                if (hubAiProgrammaticScrollTop >= 0 && Math.abs(curTop - hubAiProgrammaticScrollTop) <= 4) {
                    hubAiProgrammaticScrollTop = -1;
                    hubAiLastScrollTop = curTop;
                    return;
                }
                hubAiProgrammaticScrollTop = -1;
                const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
                const dist = Math.max(0, maxScroll - curTop);
                const delta = curTop - hubAiLastScrollTop;
                hubAiLastScrollTop = curTop;
                hubAiAutoFollowBottom = dist <= 12;

                if (hubAiEditingLinkToken && hubAiEditingLinkReadonly) {
                    const scrolledEnough = Math.abs(curTop - hubAiEditingLinkScrollTop) > 10;
                    const pastGrace = (Date.now() - hubAiEditingLinkOpenedAt) > 250;
                    if (scrolledEnough && pastGrace) {
                        _closeHubAiLinkEditor();
                    }
                }

                if (delta < 0) {
                    hubAiScrollUpAccum += (-delta);
                    if (!hubAiComposerCollapsed
                        && maxScroll > 60
                        && dist > 40
                        && hubAiScrollUpAccum >= 24
                        && !hubAiMobileKbOpen
                        && !_hasHubAiInputContent()
                        && Date.now() >= hubAiComposerFocusExpandUntil) {
                        _setHubAiComposerCollapsed(true);
                    }
                } else if (delta > 0) {
                    hubAiScrollUpAccum = 0;
                    if (hubAiComposerCollapsed && dist <= 28) {
                        _setHubAiComposerCollapsed(false);
                    }
                }
            }, { passive: true });
        }

        const msgList = document.getElementById('hub-ai-messages-list');
        if (msgList) {
            msgList.addEventListener('click', (e) => {
                const targetEl = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
                const mentionBtn = targetEl && targetEl.closest ? targetEl.closest('.hub-ai-inline-mention') : null;
                if (!mentionBtn) return;
                const word = String(mentionBtn.dataset.word || mentionBtn.textContent || '').trim();
                openHubAiInlineMentionCard(mentionBtn, word, e);
            });
            msgList.addEventListener('scroll', (e) => {
                const t = e.target;
                if (!t || !t.classList || !t.classList.contains('hub-ai-thinking-content')) return;
                const dist = t.scrollHeight - t.scrollTop - t.clientHeight;
                hubAiThinkingAutoFollow = dist <= 14;
            }, true);
            msgList.addEventListener('wheel', (e) => {
                if (e.deltaY < 0 && e.target && e.target.closest && e.target.closest('.hub-ai-thinking-content')) {
                    hubAiThinkingAutoFollow = false;
                }
            }, { passive: true });
        }

        const ta = _getHubAiInputEl();
        if (ta) {
            ta.addEventListener('input', () => {
                _clearBackspaceSelectedToken();
                _syncHubAiInputEmptyState();
                _autoResizeComposer();
                _refreshHubAiMentionMenu(ta);
                _syncComposerAutoWordtraceUI();
            });
            ta.addEventListener('paste', (e) => {
                if (ta.tagName === 'TEXTAREA') return;
                _clearBackspaceSelectedToken();
                e.preventDefault();
                const plain = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
                if (!plain) return;
                const sel = window.getSelection();
                if (sel && sel.rangeCount > 0) {
                    const range = sel.getRangeAt(0);
                    range.deleteContents();
                    const textNode = document.createTextNode(plain);
                    range.insertNode(textNode);
                    range.setStartAfter(textNode);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                } else {
                    ta.appendChild(document.createTextNode(plain));
                }
                _syncHubAiInputEmptyState();
                _autoResizeComposer();
                _refreshHubAiMentionMenu(ta);
                _syncComposerAutoWordtraceUI();
            });
            ta.addEventListener('click', (e) => {
                _clearBackspaceSelectedToken();
                const linkTok = e.target && e.target.closest ? e.target.closest('.hub-ai-word-link-token') : null;
                if (linkTok) {
                    e.preventDefault();
                    e.stopPropagation();
                    _openHubAiLinkEditor(linkTok);
                    return;
                }
                _closeHubAiLinkEditor();
                _refreshHubAiMentionMenu(ta);
            });
            ta.addEventListener('keyup', (e) => {
                if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                    _refreshHubAiMentionMenu(ta);
                }
            });
            ta.addEventListener('keydown', (e) => {
                if (e.isComposing || e.keyCode === 229) return;
                if (e.key === 'Backspace' && ta.tagName !== 'TEXTAREA') {
                    if (hubAiBackspaceSelectedToken && hubAiBackspaceSelectedToken.isConnected) {
                        e.preventDefault();
                        const tok = hubAiBackspaceSelectedToken;
                        _clearBackspaceSelectedToken();
                        if (hubAiEditingLinkToken === tok) _closeHubAiLinkEditor();
                        const parent = tok.parentNode;
                        const prev = tok.previousSibling;
                        const next = tok.nextSibling;
                        if (parent) parent.removeChild(tok);
                        _syncHubAiInputEmptyState();
                        _autoResizeComposer();
                        _syncComposerAutoWordtraceUI();
                        try {
                            const sel = window.getSelection();
                            if (sel) {
                                const range = document.createRange();
                                if (prev && prev.nodeType === Node.TEXT_NODE) {
                                    range.setStart(prev, prev.nodeValue.length);
                                } else if (next && next.nodeType === Node.TEXT_NODE) {
                                    range.setStart(next, 0);
                                } else {
                                    range.selectNodeContents(ta);
                                    range.collapse(false);
                                }
                                range.collapse(true);
                                sel.removeAllRanges();
                                sel.addRange(range);
                            }
                        } catch (err) { }
                        _refreshHubAiMentionMenu(ta);
                        return;
                    }
                    const prevTok = _getWordLinkTokenImmediatelyBeforeCaret(ta);
                    if (prevTok) {
                        e.preventDefault();
                        _clearBackspaceSelectedToken();
                        hubAiBackspaceSelectedToken = prevTok;
                        prevTok.classList.add('is-backspace-selected');
                        return;
                    }
                } else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
                    _clearBackspaceSelectedToken();
                }
                if (hubAiMentionOpen) {
                    if (e.key === 'ArrowDown') {
                        if (hubAiMentionItems.length > 0) {
                            e.preventDefault();
                            hubAiMentionActiveIdx = (hubAiMentionActiveIdx + 1) % hubAiMentionItems.length;
                            _syncHubAiMentionActiveItem(true);
                        }
                        return;
                    }
                    if (e.key === 'ArrowUp') {
                        if (hubAiMentionItems.length > 0) {
                            e.preventDefault();
                            hubAiMentionActiveIdx = (hubAiMentionActiveIdx - 1 + hubAiMentionItems.length) % hubAiMentionItems.length;
                            _syncHubAiMentionActiveItem(true);
                        }
                        return;
                    }
                    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
                        if (hubAiMentionItems.length > 0) {
                            e.preventDefault();
                            selectHubAiMentionItem(hubAiMentionActiveIdx);
                            return;
                        }
                    }
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        _closeHubAiMentionPopover();
                        return;
                    }
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
                    if (!isCoarse) {
                        e.preventDefault();
                        handleHubAiSendClick();
                        return;
                    }
                }
                if (e.key === 'Enter' && ta.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    const sel = window.getSelection();
                    if (sel && sel.rangeCount > 0) {
                        const range = sel.getRangeAt(0);
                        range.deleteContents();
                        const nl = document.createTextNode('\n');
                        range.insertNode(nl);
                        range.setStartAfter(nl);
                        if (!nl.nextSibling) {
                            const zwsp = document.createTextNode('\u200B');
                            nl.parentNode.insertBefore(zwsp, nl.nextSibling);
                            range.setStart(zwsp, 0);
                        }
                        range.collapse(true);
                        sel.removeAllRanges();
                        sel.addRange(range);
                        _syncHubAiInputEmptyState();
                        _autoResizeComposer();
                    }
                }
            });
            ta.addEventListener('focus', () => {
                hubAiComposerFocusExpandUntil = Date.now() + 360;
                if (hubAiComposerCollapsed) {
                    _setHubAiComposerCollapsed(false);
                }
                _closeAllHubAiMenus();
                _refreshHubAiMentionMenu(ta);
                _scheduleHubAiMobileKeyboardLayout();
                setTimeout(_scheduleHubAiMobileKeyboardLayout, 100);
                setTimeout(_scheduleHubAiMobileKeyboardLayout, 300);
            });
            ta.addEventListener('blur', () => {
                _clearBackspaceSelectedToken();
                _closeHubAiMentionPopover();
                setTimeout(_scheduleHubAiMobileKeyboardLayout, 140);
            });
        }

        const composerEl = document.getElementById('hub-ai-composer');
        if (composerEl) {
            composerEl.addEventListener('pointerdown', (e) => {
                if (hubAiComposerCollapsed) {
                    if (e.target && e.target.closest && e.target.closest('#btn-hub-ai-send, #btn-hub-ai-voice')) {
                        return;
                    }
                    hubAiComposerFocusExpandUntil = Date.now() + 360;
                    _setHubAiComposerCollapsed(false);
                }
            });
            let composerDragDepth = 0;
            const hasDragFiles = (e) => {
                if (hubAiImageModeEnabled || hubAiDictateEnabled || hubAiLiveEnabled) return false;
                const types = e && e.dataTransfer && e.dataTransfer.types;
                return Boolean(types && Array.from(types).includes('Files'));
            };
            composerEl.addEventListener('dragenter', (e) => {
                if (!hasDragFiles(e)) return;
                e.preventDefault();
                composerDragDepth++;
                composerEl.classList.add('is-drag-over');
                if (hubAiComposerCollapsed) _setHubAiComposerCollapsed(false);
            });
            composerEl.addEventListener('dragover', (e) => {
                if (!hasDragFiles(e)) return;
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
                composerEl.classList.add('is-drag-over');
            });
            composerEl.addEventListener('dragleave', () => {
                if (composerDragDepth > 0) {
                    composerDragDepth--;
                    if (composerDragDepth === 0) composerEl.classList.remove('is-drag-over');
                }
            });
            composerEl.addEventListener('drop', (e) => {
                composerDragDepth = 0;
                composerEl.classList.remove('is-drag-over');
                if (!hasDragFiles(e)) return;
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    handleHubAiAttachFiles(e.dataTransfer.files);
                }
            });
        }

        const ws = document.getElementById('hub-ai-chat-workspace');
        if (ws) {
            ws.addEventListener('mouseup', () => {
                if (hubAiSelQuoteTimer) clearTimeout(hubAiSelQuoteTimer);
                hubAiSelQuoteTimer = setTimeout(_maybeShowHubAiSelectionQuote, 30);
            });
            ws.addEventListener('touchend', () => {
                if (hubAiSelQuoteTimer) clearTimeout(hubAiSelQuoteTimer);
                hubAiSelQuoteTimer = setTimeout(_maybeShowHubAiSelectionQuote, 120);
            });
            ws.addEventListener('focusin', (e) => {
                if (e.target && e.target.matches && e.target.matches('.hub-ai-user-edit-textarea, .hub-ai-history-rename-input')) {
                    setTimeout(_syncHubAiMobileKeyboardLayout, 60);
                }
            });
            ws.addEventListener('focusout', () => {
                setTimeout(_syncHubAiMobileKeyboardLayout, 140);
            });
        }

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', _scheduleHubAiMobileKeyboardLayout);
            window.visualViewport.addEventListener('scroll', _scheduleHubAiMobileKeyboardLayout);
        }
        window.addEventListener('resize', () => {
            _scheduleHubAiMobileKeyboardLayout();
            _syncComposerToolbarCompact();
        });

        const footerEl = document.getElementById('hub-ai-composer-footer');
        if (footerEl && typeof ResizeObserver !== 'undefined') {
            hubAiToolbarResizeObserver = new ResizeObserver(() => _syncComposerToolbarCompact());
            hubAiToolbarResizeObserver.observe(footerEl);
        }

        // 手机端左右滑动手势：右滑打开左侧历史记录抽屉，左滑关闭抽屉
        if (ws) {
            let swipeStartX = 0;
            let swipeStartY = 0;
            let swipeStartTime = 0;
            let swipeMode = null; // null | 'open' | 'close'
            let swipeLocked = false;
            let swipeCancelled = false;
            let swipeCurDx = 0;
            const sidebarEl = document.getElementById('hub-ai-sidebar');
            const backdropEl = document.getElementById('hub-ai-drawer-backdrop');

            const resetSwipeInlineStyles = () => {
                if (sidebarEl) {
                    sidebarEl.style.transition = '';
                    sidebarEl.style.transform = '';
                }
                if (backdropEl) {
                    backdropEl.style.transition = '';
                    backdropEl.style.opacity = '';
                }
            };

            const DRAWER_EDGE_ZONE = 24;
            ws.addEventListener('touchstart', (e) => {
                if (window.innerWidth >= 768 || !e.touches || e.touches.length !== 1) return;
                const t = e.touches[0];
                const isOpen = ws.classList.contains('is-drawer-open');
                if (!isOpen && t.clientX > DRAWER_EDGE_ZONE) {
                    swipeMode = null;
                    return;
                }
                if (!isOpen && e.target && e.target.closest && e.target.closest('.hub-ai-table-wrap, .hub-ai-code-pre, .hub-ai-mention-popover, .hub-ai-link-editor')) {
                    swipeMode = null;
                    return;
                }
                swipeStartX = t.clientX;
                swipeStartY = t.clientY;
                swipeStartTime = Date.now();
                swipeMode = isOpen ? 'close' : 'open';
                swipeLocked = false;
                swipeCancelled = false;
                swipeCurDx = 0;
            }, { passive: true });

            ws.addEventListener('touchmove', (e) => {
                if (!swipeMode || swipeCancelled || window.innerWidth >= 768 || !e.touches || e.touches.length !== 1) return;
                const t = e.touches[0];
                const dx = t.clientX - swipeStartX;
                const dy = t.clientY - swipeStartY;
                if (!swipeLocked) {
                    if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 0.9) {
                        swipeCancelled = true;
                        return;
                    }
                    if (swipeMode === 'open' && dx > 14 && dx > Math.abs(dy) * 1.35) {
                        swipeLocked = true;
                        if (backdropEl) backdropEl.hidden = false;
                    } else if (swipeMode === 'close' && dx < -14 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                        swipeLocked = true;
                    } else {
                        return;
                    }
                }
                swipeCurDx = dx;
                const drawerW = (sidebarEl && sidebarEl.offsetWidth) || Math.min(286, window.innerWidth * 0.82);
                if (sidebarEl) {
                    sidebarEl.style.transition = 'none';
                    sidebarEl.style.visibility = 'visible';
                    if (swipeMode === 'open') {
                        const progress = Math.max(0, Math.min(1, dx / drawerW));
                        sidebarEl.style.transform = `translate3d(${(-1 + progress) * 100}%, 0, 0)`;
                        if (backdropEl) {
                            backdropEl.style.transition = 'none';
                            backdropEl.style.background = 'rgba(15, 23, 42, 0.45)';
                            backdropEl.style.visibility = 'visible';
                            backdropEl.style.opacity = String(progress);
                        }
                    } else {
                        const progress = Math.max(0, Math.min(1, 1 + dx / drawerW));
                        sidebarEl.style.transform = `translate3d(${(-1 + progress) * 100}%, 0, 0)`;
                        if (backdropEl) {
                            backdropEl.style.transition = 'none';
                            backdropEl.style.opacity = String(progress);
                        }
                    }
                }
            }, { passive: true });

            const finishSwipe = () => {
                if (!swipeMode) return;
                const mode = swipeMode;
                const locked = swipeLocked;
                const dx = swipeCurDx;
                const dt = Math.max(1, Date.now() - swipeStartTime);
                swipeMode = null;
                swipeLocked = false;
                swipeCancelled = false;
                swipeCurDx = 0;
                if (!locked) return;
                resetSwipeInlineStyles();
                if (sidebarEl) sidebarEl.style.visibility = '';
                if (backdropEl) {
                    backdropEl.style.background = '';
                    backdropEl.style.visibility = '';
                }
                const velocity = Math.abs(dx) / dt;
                if (mode === 'open') {
                    if (dx > 56 || (dx > 28 && velocity > 0.35)) {
                        openHubAiDrawer();
                    } else {
                        closeHubAiDrawer();
                    }
                } else {
                    if (dx < -48 || (dx < -24 && velocity > 0.35)) {
                        closeHubAiDrawer();
                    } else {
                        openHubAiDrawer();
                    }
                }
            };
            ws.addEventListener('touchend', finishSwipe, { passive: true });
            ws.addEventListener('touchcancel', finishSwipe, { passive: true });
        }

        document.addEventListener('pointerdown', (e) => {
            const targetEl = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
            if (!targetEl) return;
            if (hubAiOpenMenu && !targetEl.closest('.hub-ai-dropdown')) {
                _closeAllHubAiMenus();
            }
            if (hubAiMentionOpen && !targetEl.closest('#hub-ai-mention-popover') && !targetEl.closest('#hub-ai-input')) {
                _closeHubAiMentionPopover();
            }
            if (hubAiEditingLinkToken && !targetEl.closest('#hub-ai-link-editor') && !targetEl.closest('.hub-ai-word-link-token') && !targetEl.closest('.hub-ai-inline-mention')) {
                _closeHubAiLinkEditor();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (hubAiEditingLinkToken) {
                    e.preventDefault();
                    _closeHubAiLinkEditor({ restoreFocus: true });
                    return;
                }
                if (hubAiMentionOpen) {
                    e.preventDefault();
                    _closeHubAiMentionPopover();
                    return;
                }
                if (hubAiOpenMenu === 'thinking' && hubAiThinkingSubmenuOpen) {
                    e.preventDefault();
                    _setHubAiThinkingSubmenuOpen(false);
                    const subTrig = document.getElementById('hub-ai-thinking-sub-trigger');
                    if (subTrig) try { subTrig.focus({ preventScroll: true }); } catch (err) { }
                    return;
                }
                if (hubAiOpenMenu) {
                    e.preventDefault();
                    _closeAllHubAiMenus('trigger');
                    return;
                }
                const wsEl = document.getElementById('hub-ai-chat-workspace');
                if (wsEl && wsEl.classList.contains('is-drawer-open')) {
                    closeHubAiDrawer();
                }
                return;
            }
            if (!hubAiOpenMenu) return;
            const activeDropdown = document.getElementById(
                hubAiOpenMenu === 'thinking'
                    ? 'hub-ai-thinking-wrap'
                    : (hubAiOpenMenu === 'img-more'
                        ? 'hub-ai-img-more-wrap'
                        : (hubAiOpenMenu === 'tr-lang'
                            ? 'hub-ai-tr-lang-wrap'
                            : (hubAiOpenMenu === 'tr-format'
                                ? 'hub-ai-tr-format-wrap'
                                : (hubAiOpenMenu === 'tts-settings'
                                    ? 'hub-ai-tts-settings-wrap'
                                    : (hubAiOpenMenu === 'usage'
                                        ? 'hub-ai-usage-wrap'
                                        : (hubAiOpenMenu === 'attach' ? 'hub-ai-attach-wrap' : 'hub-ai-model-wrap'))))))
            );
            if (!activeDropdown) return;

            if (e.key === 'Tab') {
                _closeAllHubAiMenus();
                return;
            }
            if (e.key === 'ArrowRight' && hubAiOpenMenu === 'thinking') {
                const subTrig = activeDropdown.querySelector('#hub-ai-thinking-sub-trigger');
                if (subTrig && document.activeElement === subTrig) {
                    e.preventDefault();
                    _setHubAiThinkingSubmenuOpen(true);
                    const firstSub = activeDropdown.querySelector('#hub-ai-thinking-submenu .hub-ai-menu-item');
                    if (firstSub) try { firstSub.focus({ preventScroll: true }); } catch (err) { }
                }
                return;
            }
            if (e.key === 'ArrowLeft' && hubAiOpenMenu === 'thinking' && hubAiThinkingSubmenuOpen) {
                const submenu = activeDropdown.querySelector('#hub-ai-thinking-submenu');
                if (submenu && submenu.contains(document.activeElement)) {
                    e.preventDefault();
                    _setHubAiThinkingSubmenuOpen(false);
                    const subTrig = activeDropdown.querySelector('#hub-ai-thinking-sub-trigger');
                    if (subTrig) try { subTrig.focus({ preventScroll: true }); } catch (err) { }
                }
                return;
            }
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
                const inSubmenu = Boolean(hubAiOpenMenu === 'thinking' && hubAiThinkingSubmenuOpen && activeDropdown.querySelector('#hub-ai-thinking-submenu')?.contains(document.activeElement));
                const container = inSubmenu
                    ? activeDropdown.querySelector('#hub-ai-thinking-submenu')
                    : activeDropdown.querySelector('.hub-ai-menu');
                if (!container) return;
                const items = Array.from(container.querySelectorAll('.hub-ai-menu-item')).filter(el => el.closest('[role="menu"]') === container);
                if (!items.length) return;
                e.preventDefault();
                const cur = items.indexOf(document.activeElement);
                let nextIdx = 0;
                if (e.key === 'Home') nextIdx = 0;
                else if (e.key === 'End') nextIdx = items.length - 1;
                else if (cur < 0) nextIdx = e.key === 'ArrowUp' ? items.length - 1 : 0;
                else nextIdx = (cur + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
                try { items[nextIdx].focus({ preventScroll: true }); } catch (err) { }
            }
        });
    }

    function openHubAiDrawer() {
        const ws = document.getElementById('hub-ai-chat-workspace');
        const sidebar = document.getElementById('hub-ai-sidebar');
        const backdrop = document.getElementById('hub-ai-drawer-backdrop');
        const openBtn = document.getElementById('btn-hub-ai-drawer-open');
        const closeBtn = document.getElementById('btn-hub-ai-drawer-close');
        if (!ws || !sidebar) return;
        _closeAllHubAiMenus();
        if (hubAiDrawerHideTimer) {
            clearTimeout(hubAiDrawerHideTimer);
            hubAiDrawerHideTimer = null;
        }
        if (backdrop) {
            backdrop.hidden = false;
            void backdrop.offsetWidth;
        }
        ws.classList.add('is-drawer-open');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
        if (window.innerWidth < 768) {
            const ta = document.getElementById('hub-ai-input');
            if (ta && document.activeElement === ta) {
                try { ta.blur(); } catch (e) { }
            }
            sidebar.setAttribute('role', 'dialog');
            sidebar.setAttribute('aria-modal', 'true');
            if (closeBtn && typeof closeBtn.focus === 'function') {
                setTimeout(() => { try { closeBtn.focus({ preventScroll: true }); } catch (e) { } }, 40);
            }
        }
    }
    window.openHubAiDrawer = openHubAiDrawer;

    function closeHubAiDrawer() {
        const ws = document.getElementById('hub-ai-chat-workspace');
        const sidebar = document.getElementById('hub-ai-sidebar');
        const backdrop = document.getElementById('hub-ai-drawer-backdrop');
        const openBtn = document.getElementById('btn-hub-ai-drawer-open');
        if (!ws) return;
        const wasOpen = ws.classList.contains('is-drawer-open');
        ws.classList.remove('is-drawer-open');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
        if (sidebar) {
            sidebar.removeAttribute('role');
            sidebar.removeAttribute('aria-modal');
        }
        if (hubAiDrawerHideTimer) {
            clearTimeout(hubAiDrawerHideTimer);
            hubAiDrawerHideTimer = null;
        }
        if (backdrop) {
            const hideBackdropNow = () => {
                if (!ws.classList.contains('is-drawer-open')) {
                    backdrop.hidden = true;
                }
                hubAiDrawerHideTimer = null;
            };
            if (!wasOpen || _prefersReducedMotion() || window.innerWidth >= 768) {
                hideBackdropNow();
            } else {
                hubAiDrawerHideTimer = setTimeout(hideBackdropNow, 240);
            }
        }
        if (wasOpen && openBtn && window.innerWidth < 768 && typeof openBtn.focus === 'function') {
            try { openBtn.focus({ preventScroll: true }); } catch (e) { }
        }
    }
    window.closeHubAiDrawer = closeHubAiDrawer;

    function _resetHubAiUiTransientState() {
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        _hideHubAiSelectionQuoteBtn();
        hubAiActiveQuote = null;
        hubAiEditingImageTarget = null;
        hubAiPendingAttachments = [];
        if (typeof hideSearchSelectionPopover === 'function') hideSearchSelectionPopover(false);
        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        hubAiRenamingSessionId = null;
        _syncHubAiUserEditingState();
    }

    function _abortSessionTask(sessionId, { markStopped = false } = {}) {
        const task = _getSessionTask(sessionId);
        if (!task) return;
        task.cancelled = true;
        hubAiActiveTasks.delete(sessionId);
        if (task.revealer) {
            try {
                if (markStopped && typeof task.revealer.stopAndFinalize === 'function') {
                    task.revealer.stopAndFinalize();
                } else {
                    task.revealer.cancel();
                }
            } catch (e) { }
            task.revealer = null;
        }
        if (task.controller) {
            try { task.controller.abort(); } catch (e) { }
            task.controller = null;
        }
        if (markStopped && task.pendingMsg && task.pendingMsg.pending) {
            task.pendingMsg.pending = false;
            task.pendingMsg.stopped = true;
            delete task.pendingMsg.pendingText;
            task.pendingMsg.content = String(task.pendingMsg.content || '').trim();
            if (task.pendingMsg.reasoning) {
                task.pendingMsg.reasoning = String(task.pendingMsg.reasoning).trim();
            } else {
                delete task.pendingMsg.reasoning;
            }
            if (task.sessionRef) {
                task.sessionRef.updatedAt = Date.now();
                if (!task.isTemp) _saveSessions();
            }
        }
    }

    function toggleHubAiTempChat() {
        closeHubAiUsagePage();
        _closeAllHubAiMenus();
        _resetHubAiUiTransientState();
        _setHubAiComposerCollapsed(false, { immediate: true });
        if (hubAiTempMode) {
            if (hubAiTempSession) {
                _abortSessionTask(hubAiTempSession.id, { markStopped: false });
            }
            hubAiTempMode = false;
            hubAiTempSession = null;
            hubAiActiveSessionId = null;
            _pickNextGreeting();
            _applyModelForContext(null);
        } else {
            hubAiTempMode = true;
            hubAiWelcomeSeq++;
            hubAiTempSession = {
                id: `temp_${Date.now().toString(36)}`,
                isTemp: true,
                title: '临时对话',
                lastModel: hubAiImageModeEnabled ? HUB_AI_IMAGE_MODEL_ID : hubAiSelectedModel,
                lastMode: hubAiImageModeEnabled ? 'image' : (hubAiTranslateEnabled ? 'translate' : (hubAiSearchEnabled ? 'search' : 'chat')),
                lastTranslateLang: hubAiTranslateEnabled ? hubAiTranslateLang : undefined,
                updatedAt: Date.now(),
                messages: []
            };
        }
        _renderHistoryList();
        _renderActiveMessages();
        _updateComposerMetaUI();
        closeHubAiDrawer();
        const ta = document.getElementById('hub-ai-input');
        if (ta && window.innerWidth >= 768) setTimeout(() => { try { ta.focus(); } catch (e) { } }, 60);
    }
    window.toggleHubAiTempChat = toggleHubAiTempChat;

    function createNewHubAiSession() {
        closeHubAiUsagePage();
        _closeAllHubAiMenus();
        _resetHubAiUiTransientState();
        _setHubAiComposerCollapsed(false, { immediate: true });
        if (window.HubAiStudio) {
            if (typeof window.HubAiStudio.stopAllSessions === 'function') window.HubAiStudio.stopAllSessions();
            if (typeof window.HubAiStudio.startFreshSession === 'function') {
                window.HubAiStudio.startFreshSession('dictate');
                window.HubAiStudio.startFreshSession('live_dialog');
            }
        }
        hubAiDictateEnabled = false;
        hubAiLiveEnabled = false;
        if (hubAiTempMode && hubAiTempSession) {
            _abortSessionTask(hubAiTempSession.id, { markStopped: false });
        }
        hubAiTempMode = false;
        hubAiTempSession = null;
        hubAiActiveSessionId = null;
        _pickNextGreeting();
        _applyModelForContext(null);
        _renderHistoryList();
        _renderActiveMessages();
        _updateComposerMetaUI();
        closeHubAiDrawer();
        const ta = document.getElementById('hub-ai-input');
        if (ta && window.innerWidth >= 768) setTimeout(() => { try { ta.focus(); } catch (e) { } }, 60);
    }
    window.createNewHubAiSession = createNewHubAiSession;

    function selectHubAiSession(sessionId) {
        if (!sessionId) return;
        closeHubAiUsagePage();
        const prevSessionId = hubAiActiveSessionId;
        const didSwitch = Boolean(hubAiTempMode || prevSessionId !== sessionId);
        _closeAllHubAiMenus();
        _resetHubAiUiTransientState();
        _setHubAiComposerCollapsed(false, { immediate: true });
        if (hubAiTempMode && hubAiTempSession && hubAiTempSession.id !== sessionId) {
            _abortSessionTask(hubAiTempSession.id, { markStopped: false });
        }
        hubAiTempMode = false;
        hubAiTempSession = null;
        hubAiActiveSessionId = sessionId;
        _applySessionContext(_getActiveSession());
        _renderHistoryList();
        _renderActiveMessages({ scrollMode: 'bottom' });
        if (didSwitch && !_prefersReducedMotion()) {
            const listEl = document.getElementById('hub-ai-messages-list');
            if (listEl) {
                listEl.classList.remove('is-session-switching');
                void listEl.offsetWidth;
                listEl.classList.add('is-session-switching');
                const clearAnim = () => listEl.classList.remove('is-session-switching');
                listEl.addEventListener('animationend', clearAnim, { once: true });
                setTimeout(clearAnim, 240);
            }
        }
        _updateComposerMetaUI();
        closeHubAiDrawer();
    }
    window.selectHubAiSession = selectHubAiSession;

    function deleteHubAiSession(sessionId, event) {
        if (event) event.stopPropagation();
        _abortSessionTask(sessionId, { markStopped: false });
        if (hubAiRenamingSessionId === sessionId) hubAiRenamingSessionId = null;
        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        _syncHubAiUserEditingState();
        hubAiSessions = hubAiSessions.filter(s => s.id !== sessionId);
        if (window.HubAiStudio && typeof window.HubAiStudio.onSessionDeleted === 'function') {
            window.HubAiStudio.onSessionDeleted(sessionId);
        }
        let activeChanged = false;
        if (hubAiActiveSessionId === sessionId) {
            hubAiActiveSessionId = hubAiSessions.length > 0 ? hubAiSessions[0].id : null;
            if (!hubAiActiveSessionId) _pickNextGreeting();
            activeChanged = true;
        }
        _saveSessions();
        if (activeChanged) {
            _applySessionContext(_getActiveSession());
            _updateComposerMetaUI();
        }
        _renderHistoryList();
        _renderActiveMessages();
    }
    window.deleteHubAiSession = deleteHubAiSession;

    function updateHubAiSystemPromptCounter() {
        const ta = document.getElementById('input-hub-ai-system-prompt');
        const counter = document.getElementById('hub-ai-sysprompt-count');
        if (!ta) return;
        const chars = Array.from(ta.value || '');
        if (chars.length > HUB_AI_MAX_SYSTEM_PROMPT_CHARS) {
            ta.value = chars.slice(0, HUB_AI_MAX_SYSTEM_PROMPT_CHARS).join('');
        }
        const len = Math.min(HUB_AI_MAX_SYSTEM_PROMPT_CHARS, chars.length);
        if (counter) {
            counter.textContent = `${len} / ${HUB_AI_MAX_SYSTEM_PROMPT_CHARS}`;
            counter.classList.toggle('is-limit', len >= HUB_AI_MAX_SYSTEM_PROMPT_CHARS);
        }
    }
    window.updateHubAiSystemPromptCounter = updateHubAiSystemPromptCounter;

    function clearHubAiSystemPromptInput() {
        const ta = document.getElementById('input-hub-ai-system-prompt');
        if (ta) {
            ta.value = '';
            ta.focus();
        }
        updateHubAiSystemPromptCounter();
    }
    window.clearHubAiSystemPromptInput = clearHubAiSystemPromptInput;

    function openAiSystemPromptDialog() {
        _closeAllHubAiMenus();
        const unsupportedReason = _getSystemPromptUnsupportedReason();
        if (unsupportedReason) {
            if (typeof showToast === 'function') showToast(unsupportedReason);
            return;
        }
        const dlg = document.getElementById('dialog-ai-system-prompt');
        const ta = document.getElementById('input-hub-ai-system-prompt');
        if (!dlg) return;
        if (!hubAiSysPromptDialogBound) {
            hubAiSysPromptDialogBound = true;
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) dlg.close();
                    pressedOutside = false;
                });
            }
        }
        if (ta) {
            ta.value = hubAiSystemPrompt || '';
        }
        updateHubAiSystemPromptCounter();
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
        if (ta) {
            setTimeout(() => {
                try {
                    ta.focus();
                    ta.selectionStart = ta.selectionEnd = ta.value.length;
                } catch (e) { }
            }, 40);
        }
    }
    window.openAiSystemPromptDialog = openAiSystemPromptDialog;

    function saveHubAiSystemPromptDialog() {
        const dlg = document.getElementById('dialog-ai-system-prompt');
        const ta = document.getElementById('input-hub-ai-system-prompt');
        const raw = ta ? ta.value : '';
        _saveHubAiSystemPrompt(raw);
        _updateTempAndPromptHeaderUI();
        if (dlg) {
            if (typeof dlg.close === 'function') dlg.close();
            else dlg.removeAttribute('open');
        }
        if (typeof showToast === 'function') {
            showToast(hubAiSystemPrompt ? '已保存全局系统提示词' : '已恢复默认系统提示词');
        }
    }
    window.saveHubAiSystemPromptDialog = saveHubAiSystemPromptDialog;

    function openAiChatRulesDialog() {
        const dlg = document.getElementById('dialog-ai-chat-rules');
        if (!dlg) return;
        if (!hubAiRulesDialogBound) {
            hubAiRulesDialogBound = true;
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) dlg.close();
                    pressedOutside = false;
                });
            }
        }
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
    }
    window.openAiChatRulesDialog = openAiChatRulesDialog;

    function copyHubAiMessage(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.content) return;
        if (typeof copyTextWithFeedback === 'function') {
            copyTextWithFeedback(msg.content);
        }
    }
    window.copyHubAiMessage = copyHubAiMessage;

    function _getSavedPasswordHash(username) {
        if (!username) return '';
        if (typeof window !== 'undefined' && typeof window.getSavedCloudPasswordHash === 'function') {
            const h = window.getSavedCloudPasswordHash(username);
            if (h) return h;
        }
        try {
            const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? SafeStorage.getItem('vocab_device_accounts')
                : localStorage.getItem('vocab_device_accounts');
            const list = raw ? JSON.parse(raw) : [];
            if (Array.isArray(list)) {
                const hit = list.find(a => a && a.username === username && a.type !== 'bilibili' && a.hashedPassword);
                if (hit && hit.hashedPassword) return String(hit.hashedPassword).trim();
            }
        } catch (e) { }
        return '';
    }

    function promptHubAiCloudReauth() {
        const user = (typeof currentUser === 'string' && currentUser && !currentUser.startsWith('游客'))
            ? currentUser
            : ((typeof window !== 'undefined' && window.currentUser && !String(window.currentUser).startsWith('游客')) ? String(window.currentUser) : '');
        if (typeof switchView === 'function') {
            switchView('view-auth');
        }
        if (user && typeof showManualLoginForm === 'function') {
            setTimeout(() => {
                try { showManualLoginForm(user); } catch (e) { }
            }, 60);
        }
    }
    window.promptHubAiCloudReauth = promptHubAiCloudReauth;

    function _createStreamRevealer(task, sessionId, msgIdx, pendingMsg) {
        let targetReasoning = '';
        let targetContent = '';
        let shownReasoningLen = 0;
        let shownContentLen = 0;
        let thinkingStartAt = 0;
        let streamFinished = false;
        let cancelled = false;
        let rafId = null;
        let lastTickAt = 0;
        let doneResolver = null;
        const donePromise = new Promise(resolve => { doneResolver = resolve; });

        const resolveDone = () => {
            if (doneResolver) {
                const fn = doneResolver;
                doneResolver = null;
                fn();
            }
        };

        const finalizeThinkingTimer = () => {
            if (thinkingStartAt && !pendingMsg.thinkingSeconds) {
                pendingMsg.thinkingSeconds = Math.max(1, Math.round((Date.now() - thinkingStartAt) / 1000));
            }
        };

        const syncDom = () => {
            pendingMsg.reasoning = targetReasoning.slice(0, shownReasoningLen);
            pendingMsg.content = targetContent.slice(0, shownContentLen);
            if (!_isSessionCurrentlyVisible(sessionId)) return;
            const msgEl = document.querySelector(`#hub-ai-messages-list .hub-ai-msg[data-msg-idx="${msgIdx}"]`);
            if (!msgEl) return;
            const bubbleEl = msgEl.querySelector('.hub-ai-msg-bubble');
            if (!bubbleEl) return;

            const hasReasoning = Boolean(pendingMsg.reasoning);
            const hasContent = Boolean(pendingMsg.content);
            const existingDetails = bubbleEl.querySelector('.hub-ai-thinking-details');
            const existingAnswer = bubbleEl.querySelector('.hub-ai-answer-body');

            if ((!hasReasoning || existingDetails) && existingAnswer) {
                if (hasReasoning && existingDetails) {
                    const labelEl = existingDetails.querySelector('.hub-ai-thinking-label');
                    if (labelEl) labelEl.textContent = _formatThinkingLabel(pendingMsg, true);
                    const contentEl = existingDetails.querySelector('.hub-ai-thinking-content');
                    if (contentEl) {
                        contentEl.innerHTML = _renderSafeMarkdown(pendingMsg.reasoning);
                        if (hubAiThinkingAutoFollow) {
                            contentEl.scrollTop = contentEl.scrollHeight;
                        }
                    }
                    if (hasContent && !pendingMsg._thinkingAutoCollapsed && !pendingMsg._thinkingUserToggled) {
                        pendingMsg._thinkingAutoCollapsed = true;
                        pendingMsg._thinkingCollapsed = true;
                        if (existingDetails.open) {
                            hubAiProgrammaticThinkingToggle = true;
                            existingDetails.open = false;
                            setTimeout(() => { hubAiProgrammaticThinkingToggle = false; }, 0);
                        }
                    }
                }
                existingAnswer.innerHTML = hasContent ? _renderSafeMarkdown(pendingMsg.content) : '';
            } else {
                if (hasReasoning && hasContent && !pendingMsg._thinkingAutoCollapsed && !pendingMsg._thinkingUserToggled) {
                    pendingMsg._thinkingAutoCollapsed = true;
                    pendingMsg._thinkingCollapsed = true;
                }
                bubbleEl.innerHTML = _buildAssistantBodyHtml(pendingMsg, { streaming: true, msgIdx });
                if (hasReasoning && hubAiThinkingAutoFollow && !pendingMsg._thinkingCollapsed) {
                    const contentEl = bubbleEl.querySelector('.hub-ai-thinking-content');
                    if (contentEl) contentEl.scrollTop = contentEl.scrollHeight;
                }
            }
            _scrollMessagesToBottom({ force: false });
        };

        const calcStep = (backlog, dt) => {
            if (_prefersReducedMotion() || !_isSessionCurrentlyVisible(sessionId)) return backlog;
            if (backlog <= 6) {
                return dt >= 28 ? 1 : 0;
            }
            if (backlog <= 28) {
                return dt >= 20 ? Math.max(1, Math.ceil(backlog / 8)) : 0;
            }
            return Math.max(3, Math.ceil(backlog / 7));
        };

        const tick = (now) => {
            rafId = null;
            if (cancelled || task.cancelled) {
                resolveDone();
                return;
            }
            const dt = lastTickAt ? (now - lastTickAt) : 32;
            const remReasoning = targetReasoning.length - shownReasoningLen;
            const remContent = targetContent.length - shownContentLen;

            let advanced = false;
            if (remReasoning > 0) {
                const step = calcStep(remReasoning, dt);
                if (step > 0) {
                    shownReasoningLen = Math.min(targetReasoning.length, shownReasoningLen + step);
                    advanced = true;
                }
            } else if (remContent > 0) {
                const step = calcStep(remContent, dt);
                if (step > 0) {
                    shownContentLen = Math.min(targetContent.length, shownContentLen + step);
                    advanced = true;
                }
            }

            if (advanced) {
                lastTickAt = now;
                syncDom();
            }

            if (shownReasoningLen < targetReasoning.length || shownContentLen < targetContent.length) {
                rafId = requestAnimationFrame(tick);
            } else if (streamFinished) {
                resolveDone();
            }
        };

        const ensureLoop = () => {
            if (!rafId && !cancelled && !task.cancelled) {
                rafId = requestAnimationFrame(tick);
            }
        };

        return {
            pushDelta(delta) {
                if (cancelled || task.cancelled) return;
                if (delta && typeof delta.reasoning === 'string' && delta.reasoning) {
                    if (!thinkingStartAt) thinkingStartAt = Date.now();
                    targetReasoning += delta.reasoning;
                }
                if (delta && typeof delta.content === 'string' && delta.content) {
                    if (thinkingStartAt) finalizeThinkingTimer();
                    targetContent += delta.content;
                }
                if (!_isSessionCurrentlyVisible(sessionId)) {
                    shownReasoningLen = targetReasoning.length;
                    shownContentLen = targetContent.length;
                    pendingMsg.reasoning = targetReasoning;
                    pendingMsg.content = targetContent;
                    return;
                }
                if (targetReasoning.length > shownReasoningLen || targetContent.length > shownContentLen) {
                    ensureLoop();
                }
            },
            setFinal(fullContent, fullReasoning) {
                if (cancelled || task.cancelled) return;
                if (typeof fullReasoning === 'string' && fullReasoning.length > targetReasoning.length) {
                    if (!thinkingStartAt) thinkingStartAt = Date.now() - 1000;
                    targetReasoning = fullReasoning;
                }
                if (thinkingStartAt) finalizeThinkingTimer();
                if (targetReasoning && !pendingMsg._thinkingUserToggled) {
                    pendingMsg._thinkingAutoCollapsed = true;
                    pendingMsg._thinkingCollapsed = true;
                }
                if (typeof fullContent === 'string' && fullContent.length > targetContent.length) {
                    targetContent = fullContent;
                }
                streamFinished = true;
                if (!_isSessionCurrentlyVisible(sessionId)) {
                    if (rafId) {
                        cancelAnimationFrame(rafId);
                        rafId = null;
                    }
                    shownReasoningLen = targetReasoning.length;
                    shownContentLen = targetContent.length;
                    pendingMsg.reasoning = targetReasoning;
                    pendingMsg.content = targetContent;
                    resolveDone();
                    return;
                }
                if (shownReasoningLen < targetReasoning.length || shownContentLen < targetContent.length) {
                    ensureLoop();
                } else {
                    resolveDone();
                }
            },
            waitUntilFinished() {
                if (streamFinished && shownReasoningLen >= targetReasoning.length && shownContentLen >= targetContent.length) {
                    return Promise.resolve();
                }
                return donePromise;
            },
            stopAndFinalize() {
                if (thinkingStartAt) finalizeThinkingTimer();
                pendingMsg.reasoning = targetReasoning.slice(0, shownReasoningLen).trim();
                pendingMsg.content = targetContent.slice(0, shownContentLen).trim();
                if (pendingMsg.reasoning && !pendingMsg._thinkingUserToggled) {
                    pendingMsg._thinkingAutoCollapsed = true;
                    pendingMsg._thinkingCollapsed = true;
                }
                cancelled = true;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                resolveDone();
            },
            cancel() {
                cancelled = true;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                resolveDone();
            }
        };
    }

    function updateHubAiEditDraft(val, el) {
        hubAiEditingMsgDraft = String(val ?? '');
        if (el) _autoResizeHubAiEditTextarea(el);
    }
    window.updateHubAiEditDraft = updateHubAiEditDraft;

    function startEditHubAiMessage(idx) {
        if (_isActiveSessionGenerating()) return;
        const session = _getActiveSession();
        if (!session || !session.messages || !session.messages[idx] || session.messages[idx].role !== 'user') return;
        const nextMsg = session.messages[idx + 1];
        const isImageTurn = Boolean(
            (nextMsg && nextMsg.role === 'assistant' && (nextMsg.isImageTask || nextMsg.imageId || nextMsg.model === HUB_AI_IMAGE_MODEL_ID))
            || (!nextMsg && session.lastMode === 'image')
        );
        _setHubAiComposerCollapsed(false);
        if (isImageTurn) {
            hubAiImageModeEnabled = true;
            hubAiSearchEnabled = false;
            hubAiTranslateEnabled = false;
            _convertHubAiInputLinksToPlainText();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (nextMsg && nextMsg.imageRatio && HUB_AI_IMAGE_RATIOS.some(r => r.value === nextMsg.imageRatio)) {
                hubAiImageRatio = nextMsg.imageRatio;
            }
            if (nextMsg && nextMsg.imageSize && HUB_AI_IMAGE_SIZES.some(s => s.value === nextMsg.imageSize)) {
                hubAiImageSize = nextMsg.imageSize;
            }
            if (nextMsg && nextMsg.imageBackground && ['auto', 'opaque', 'transparent'].includes(nextMsg.imageBackground)) {
                hubAiImageBackground = nextMsg.imageBackground;
            }
        } else {
            hubAiImageModeEnabled = false;
            if (nextMsg && nextMsg.role === 'assistant') {
                const resolvedModel = _resolveModelValueByAny(nextMsg.model || nextMsg.modelLabel);
                const allowed = _getAllowedModels();
                if (resolvedModel && allowed.some(m => m.value === resolvedModel)) {
                    hubAiSelectedModel = resolvedModel;
                }
                const activeModelDef = _getActiveModelDef();
                if (nextMsg.translateMode) {
                    hubAiTranslateEnabled = true;
                    hubAiSearchEnabled = false;
                    if (nextMsg.translateTargetLang && HUB_AI_TRANSLATE_LANGS.some(l => l.value === nextMsg.translateTargetLang)) {
                        hubAiTranslateLang = nextMsg.translateTargetLang;
                    }
                    if (nextMsg.translateOutputFormat === 'only' || nextMsg.translateOutputFormat === 'bilingual' || nextMsg.translateOutputFormat === 'table') {
                        hubAiTranslateFormat = nextMsg.translateOutputFormat;
                    }
                } else if (nextMsg.wordtraceMode) {
                    hubAiTranslateEnabled = false;
                    hubAiSearchEnabled = false;
                } else if (nextMsg.searched && _modelSupportsSearch(activeModelDef)) {
                    hubAiSearchEnabled = true;
                    hubAiTranslateEnabled = false;
                    _convertHubAiInputLinksToPlainText();
                } else {
                    hubAiSearchEnabled = false;
                    hubAiTranslateEnabled = false;
                }
            }
        }
        hubAiEditingMsgIdx = idx;
        hubAiEditingMsgDraft = String(session.messages[idx].content || '');
        hubAiEditingIsImageTurn = isImageTurn;
        hubAiEditingModel = isImageTurn
            ? ''
            : (hubAiTranslateEnabled ? hubAiTranslateModel : hubAiSelectedModel);
        _syncHubAiUserEditingState();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        _renderActiveMessages();
    }
    window.startEditHubAiMessage = startEditHubAiMessage;

    function handleHubAiEditModelChange(val) {
        if (!val) return;
        hubAiEditingModel = String(val);
    }
    window.handleHubAiEditModelChange = handleHubAiEditModelChange;

    function cancelEditHubAiMessage() {
        if (hubAiEditingMsgIdx < 0) return;
        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        hubAiEditingModel = '';
        _syncHubAiUserEditingState();
        _renderActiveMessages();
    }
    window.cancelEditHubAiMessage = cancelEditHubAiMessage;

    function submitEditHubAiMessage(idx) {
        if (_isActiveSessionGenerating()) return;
        const session = _getActiveSession();
        if (!session || !session.messages || !session.messages[idx] || session.messages[idx].role !== 'user') return;
        const ta = document.getElementById(`hub-ai-edit-textarea-${idx}`);
        const newText = (ta ? ta.value : hubAiEditingMsgDraft).trim();
        if (!newText) {
            if (ta) ta.focus();
            return;
        }
        const useImageModel = Boolean(hubAiImageModeEnabled);
        const maxLen = useImageModel ? 800 : 1500;
        if (newText.length > maxLen) {
            if (typeof showToast === 'function') showToast(`单次输入请控制在 ${maxLen} 字符以内`);
            return;
        }
        const selectedEditModel = (!useImageModel && hubAiEditingModel) ? hubAiEditingModel : '';
        if (selectedEditModel) {
            if (hubAiTranslateEnabled) {
                const trDef = HUB_AI_TRANSLATE_MODELS.find(m => m.value === selectedEditModel);
                if (trDef && _canRoleUseModel(trDef) && !_getHubAiModelRuntimeState(trDef).isDisabled) {
                    hubAiTranslateModel = trDef.value;
                    try { localStorage.setItem('vocab_hub_ai_translate_model', hubAiTranslateModel); } catch (e) { }
                }
            } else {
                const allowed = _getAllowedModels();
                const chatDef = allowed.find(m => m.value === selectedEditModel);
                if (chatDef) {
                    hubAiSelectedModel = chatDef.value;
                    _saveHubAiModel(hubAiSelectedModel);
                    if (!_modelSupportsSearch(chatDef) && hubAiSearchEnabled) {
                        hubAiSearchEnabled = false;
                    }
                    if (Array.isArray(chatDef.thinkingEfforts) && chatDef.thinkingEfforts.length > 0 && !chatDef.thinkingEfforts.includes(hubAiThinkingEffort)) {
                        hubAiThinkingEffort = chatDef.defaultThinkingEffort || chatDef.thinkingEfforts[0];
                        _persistHubAiThinkingPrefs();
                    }
                }
            }
            _ensureModelSelect({ forceSync: true });
            _updateComposerMetaUI();
        }
        const prevLinked = Array.isArray(session.messages[idx].linkedWords) ? session.messages[idx].linkedWords.slice() : [];
        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        hubAiEditingModel = '';
        _syncHubAiUserEditingState();
        session.messages = session.messages.slice(0, idx);
        if (idx === 0 && !session.customRenamed) {
            session.aiTitleGenerated = false;
            session.title = newText.replace(/\s+/g, ' ').slice(0, 22);
        }
        if (useImageModel) {
            _dispatchHubAiImagePrompt(newText, {
                targetSession: session,
                clearComposer: false,
                aspectRatio: hubAiImageRatio,
                imageSize: hubAiImageSize
            });
            return;
        }
        if (hubAiTranslateEnabled && _getActiveTranslateModelDef().trKind === 'batch') {
            _dispatchHubAiBatchTranslate(newText, { targetSession: session, clearComposer: false });
            return;
        }
        _dispatchHubAiPrompt(newText, { targetSession: session, clearComposer: false, linkedWordsOverride: prevLinked });
    }
    window.submitEditHubAiMessage = submitEditHubAiMessage;

    async function deleteHubAiTurn(idx) {
        if (_isActiveSessionGenerating()) return;
        const session = _getActiveSession();
        if (!session || !Array.isArray(session.messages) || idx < 0 || idx >= session.messages.length) return;
        const sessionId = session.id;
        const ok = typeof window.showConfirmModal === 'function'
            ? await window.showConfirmModal({
                title: '删除对话',
                message: '确定删除这条对话（含用户输入与 AI 回答）吗？',
                confirmText: '删除',
                cancelText: '取消',
                isDanger: true,
                icon: 'delete_outline'
            })
            : window.confirm('确定删除这条对话（含用户输入与 AI 回答）吗？');
        if (!ok) return;
        if (_isActiveSessionGenerating()) return;
        const curSession = _getActiveSession();
        if (!curSession || curSession.id !== sessionId || !Array.isArray(curSession.messages) || idx < 0 || idx >= curSession.messages.length) return;
        const msg = curSession.messages[idx];
        let startIdx = idx;
        let endIdx = idx;
        if (msg && msg.role === 'user') {
            if (curSession.messages[idx + 1] && curSession.messages[idx + 1].role === 'assistant') {
                endIdx = idx + 1;
            }
        } else if (msg && msg.role === 'assistant') {
            if (idx > 0 && curSession.messages[idx - 1] && curSession.messages[idx - 1].role === 'user') {
                startIdx = idx - 1;
            }
        }
        // Stop TTS if active on any deleted message
        for (let i = startIdx; i <= endIdx; i++) {
            const k = _getTtsMsgKey(curSession, i);
            if (hubAiTtsPlayingKey === k || hubAiTtsLoadingKey === k) {
                if (typeof _stopHubAiTtsPlayback === 'function') _stopHubAiTtsPlayback();
            }
            const delMsg = curSession.messages[i];
            if (delMsg && delMsg.imageId) {
                hubAiImageDataUrlMap.delete(delMsg.imageId);
            }
        }
        if (hubAiEditingMsgIdx >= startIdx) {
            hubAiEditingMsgIdx = -1;
            hubAiEditingMsgDraft = '';
            hubAiEditingIsImageTurn = false;
            hubAiEditingModel = '';
            _syncHubAiUserEditingState();
        }
        if (hubAiActiveQuote && typeof hubAiActiveQuote.msgIdx === 'number' && hubAiActiveQuote.msgIdx >= startIdx && hubAiActiveQuote.msgIdx <= endIdx) {
            hubAiActiveQuote = null;
            _syncHubAiQuoteUI();
        }
        curSession.messages.splice(startIdx, endIdx - startIdx + 1);
        curSession.updatedAt = Date.now();
        if (!hubAiTempMode && !curSession.isTemp) {
            _saveSessions();
        }
        _renderHistoryList();
        _renderActiveMessages();
        _updateComposerMetaUI();
        if (typeof showToast === 'function') showToast('已删除该条对话');
    }
    window.deleteHubAiTurn = deleteHubAiTurn;

    function _getQuotaRemainingPct(rem, limit) {
        const safeLimit = Math.max(1, Number(limit) || 1);
        const safeRem = Math.max(0, Number(rem) || 0);
        return Math.max(0, Math.min(100, Math.round((safeRem / safeLimit) * 100)));
    }

    function _getUsageModelDisplayName(modelId) {
        const id = String(modelId || '').trim();
        if (!id) return '未知模型';
        if (id === HUB_AI_IMAGE_MODEL_ID) return HUB_AI_IMAGE_MODEL_LABEL;
        const lists = [HUB_AI_MODELS, HUB_AI_TRANSLATE_MODELS, HUB_AI_DICTATE_MODELS, HUB_AI_LIVE_MODELS];
        for (let i = 0; i < lists.length; i++) {
            const hit = lists[i].find(m => m.value === id);
            if (hit) return hit.badgeLabel || hit.label || id;
        }
        if (id === 'gemini-3.8-flash-lite-tts') return HUB_AI_SHORT_TTS_MODEL_LABEL;
        return id;
    }

    function _renderHubAiUsageMenu() {
        const menu = document.getElementById('hub-ai-usage-menu');
        const trig = document.getElementById('btn-hub-ai-usage');
        if (!menu) return;
        if (trig) {
            trig.setAttribute('aria-expanded', hubAiOpenMenu === 'usage' ? 'true' : 'false');
        }
        const q = hubAiCachedQuota || {
            dailyFreeLimit: 400,
            dailyFreeRemaining: 400,
            weeklyLimit: 2000,
            weeklyRemaining: 2000
        };
        const dPct = _getQuotaRemainingPct(q.dailyFreeRemaining, q.dailyFreeLimit);
        const wPct = _getQuotaRemainingPct(q.weeklyRemaining, q.weeklyLimit);
        const dayStats = (hubAiUsageStats && hubAiUsageStats.day) || {};
        const dayTokens = Number(dayStats.totalTokens ?? dayStats.total_tokens) || 0;
        const dayCoins = Number(dayStats.coinsSpent ?? dayStats.coins_spent) || 0;

        menu.innerHTML = `
            <div class="hub-ai-tts-settings-head">
                <span class="hub-ai-tts-settings-title">额度与用量</span>
            </div>
            <div class="ai-usage-section">
                <div class="ai-usage-quota-item">
                    <div class="ai-usage-quota-head">
                        <span>今日剩余</span>
                        <span class="coin-num-tabular">${dPct}%</span>
                    </div>
                    <div class="ai-usage-bar-track"><div class="ai-usage-bar-fill ${dPct <= 0 ? 'is-empty' : ''}" style="width:${dPct}%;"></div></div>
                </div>
                <div class="ai-usage-quota-item">
                    <div class="ai-usage-quota-head">
                        <span>本周剩余</span>
                        <span class="coin-num-tabular">${wPct}%</span>
                    </div>
                    <div class="ai-usage-bar-track"><div class="ai-usage-bar-fill ${wPct <= 0 ? 'is-empty' : ''}" style="width:${wPct}%;"></div></div>
                </div>
            </div>
            <div class="ai-usage-section coin-num-tabular">
                <div class="ai-usage-row">
                    <span class="ai-usage-row-label">今日 Token</span>
                    <span class="ai-usage-row-val"><strong>${dayTokens.toLocaleString()}</strong></span>
                </div>
                <div class="ai-usage-row">
                    <span class="ai-usage-row-label">今日花费</span>
                    <span class="ai-usage-row-val"><strong>${dayCoins.toLocaleString()} 词币</strong></span>
                </div>
            </div>
            <button type="button" class="hub-ai-usage-detail-btn" onclick="openHubAiUsagePage()">
                <span>查看详情</span>
                <span class="material-symbols-rounded" style="font-size:16px;" aria-hidden="true">chevron_right</span>
            </button>
        `;
    }

    function toggleHubAiUsageMenu(event) {
        if (event) event.stopPropagation();
        if (!_isAuthorizedPaidAi()) {
            if (typeof showToast === 'function') showToast('仅限授权 Pro 会员');
            return;
        }
        const wrap = document.getElementById('hub-ai-usage-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'usage';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'usage';
            _renderHubAiUsageMenu();
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#btn-hub-ai-usage');
            const menu = wrap.querySelector('#hub-ai-usage-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            if (menu) {
                requestAnimationFrame(() => {
                    if (!menu.offsetParent) return;
                    menu.style.left = '';
                    menu.style.right = '0';
                    const rect = menu.getBoundingClientRect();
                    if (rect.left < 10) {
                        menu.style.right = `${Math.round(rect.left - 10)}px`;
                    }
                });
            }
            void refreshAiUsageStats();
        }
    }
    window.toggleHubAiUsageMenu = toggleHubAiUsageMenu;

    function _syncHubAiUsageStageVisibility() {
        const usageStage = document.getElementById('hub-ai-usage-stage');
        const msgScroll = document.getElementById('hub-ai-messages-scroll');
        const studioStage = document.getElementById('hub-ai-studio-stage');
        const composerWrap = document.querySelector('#hub-ai-chat-workspace .hub-ai-composer-wrap');
        if (usageStage) usageStage.hidden = !hubAiUsagePageOpen;
        if (hubAiUsagePageOpen) {
            if (msgScroll) msgScroll.style.display = 'none';
            if (studioStage) studioStage.hidden = true;
            if (composerWrap) composerWrap.style.display = 'none';
        } else {
            if (msgScroll) msgScroll.style.display = '';
            if (composerWrap) composerWrap.style.display = '';
            _syncHubAiStudioStage();
        }
    }

    function _renderHubAiUsageStage() {
        const stageEl = document.getElementById('hub-ai-usage-stage');
        if (!stageEl || !hubAiUsagePageOpen) return;
        const q = hubAiCachedQuota || {
            dailyFreeLimit: 400,
            dailyFreeRemaining: 400,
            weeklyLimit: 2000,
            weeklyRemaining: 2000
        };
        const dPct = _getQuotaRemainingPct(q.dailyFreeRemaining, q.dailyFreeLimit);
        const wPct = _getQuotaRemainingPct(q.weeklyRemaining, q.weeklyLimit);

        const statsMap = hubAiUsageStats || {};
        const rangeData = statsMap[hubAiUsageRange] || {};
        const totalTok = Number(rangeData.totalTokens ?? rangeData.total_tokens) || 0;
        const inTok = Number(rangeData.promptTokens ?? rangeData.prompt_tokens) || 0;
        const outTok = Number(rangeData.completionTokens ?? rangeData.completion_tokens) || 0;
        const coins = Number(rangeData.coinsSpent ?? rangeData.coins_spent) || 0;
        const reqs = Number(rangeData.requests ?? rangeData.request_count) || 0;
        const modelsList = Array.isArray(rangeData.models) ? rangeData.models : [];

        const modelsHtml = modelsList.length === 0
            ? `<div class="ai-usage-empty">${hubAiUsageLoading ? '加载中...' : '暂无记录'}</div>`
            : modelsList.map(item => {
                const mName = _getUsageModelDisplayName(item.model_id || item.modelId);
                const mTotal = Number(item.total_tokens ?? item.totalTokens) || 0;
                const mIn = Number(item.prompt_tokens ?? item.promptTokens) || 0;
                const mOut = Number(item.completion_tokens ?? item.completionTokens) || 0;
                const mCoins = Number(item.coins_spent ?? item.coinsSpent) || 0;
                const mReqs = Number(item.requests ?? item.request_count) || 0;
                return `
                    <div class="ai-usage-model-row coin-num-tabular">
                        <div class="ai-usage-model-main">
                            <span class="ai-usage-model-name">${_safeEsc(mName)}</span>
                            <span class="ai-usage-model-sub">输入 ${mIn.toLocaleString()} · 输出 ${mOut.toLocaleString()}</span>
                        </div>
                        <div class="ai-usage-model-right">
                            <strong>${mTotal.toLocaleString()} tok</strong>
                            <small>${mCoins.toLocaleString()} 词币 · ${mReqs.toLocaleString()} 次</small>
                        </div>
                    </div>
                `;
            }).join('');

        stageEl.innerHTML = `
            <div class="hub-ai-usage-stage-inner">
                <div class="hub-ai-usage-topbar">
                    <div class="hub-ai-usage-topbar-left">
                        <button type="button" class="hub-ai-usage-back-btn" onclick="closeHubAiUsagePage()" aria-label="返回对话" title="返回">
                            <span class="material-symbols-rounded" style="font-size:21px;" aria-hidden="true">arrow_back</span>
                        </button>
                        <span class="hub-ai-usage-stage-title">额度与用量</span>
                    </div>
                    <button type="button" class="hub-ai-usage-refresh-btn" onclick="refreshAiUsageStats()" ${hubAiUsageLoading ? 'disabled' : ''}>
                        <span class="material-symbols-rounded ${hubAiUsageLoading ? 'smart-tr-spin' : ''}" style="font-size:17px;" aria-hidden="true">${hubAiUsageLoading ? 'sync' : 'refresh'}</span>
                        <span>${hubAiUsageLoading ? '刷新中' : '刷新'}</span>
                    </button>
                </div>
                <div class="ai-usage-section">
                    <div class="ai-usage-quota-item">
                        <div class="ai-usage-quota-head">
                            <span>Google 今日剩余额度</span>
                            <span class="coin-num-tabular">${dPct}%</span>
                        </div>
                        <div class="ai-usage-bar-track"><div class="ai-usage-bar-fill ${dPct <= 0 ? 'is-empty' : ''}" style="width:${dPct}%;"></div></div>
                        <div class="ai-usage-quota-sub">每日 04:00 刷新</div>
                    </div>
                    <div class="ai-usage-quota-item">
                        <div class="ai-usage-quota-head">
                            <span>Google 本周剩余额度</span>
                            <span class="coin-num-tabular">${wPct}%</span>
                        </div>
                        <div class="ai-usage-bar-track"><div class="ai-usage-bar-fill ${wPct <= 0 ? 'is-empty' : ''}" style="width:${wPct}%;"></div></div>
                        <div class="ai-usage-quota-sub">周一 04:00 刷新</div>
                    </div>
                </div>
                <div class="ai-usage-section">
                    <div class="ai-usage-tabs" role="tablist" aria-label="统计周期">
                        <button type="button" role="tab" class="ai-usage-tab ${hubAiUsageRange === 'day' ? 'is-active' : ''}" aria-selected="${hubAiUsageRange === 'day'}" onclick="switchAiUsageRange('day')">今日</button>
                        <button type="button" role="tab" class="ai-usage-tab ${hubAiUsageRange === 'week' ? 'is-active' : ''}" aria-selected="${hubAiUsageRange === 'week'}" onclick="switchAiUsageRange('week')">本周</button>
                        <button type="button" role="tab" class="ai-usage-tab ${hubAiUsageRange === 'month' ? 'is-active' : ''}" aria-selected="${hubAiUsageRange === 'month'}" onclick="switchAiUsageRange('month')">本月</button>
                    </div>
                    <div class="ai-usage-metrics-strip coin-num-tabular">
                        <div class="ai-usage-metric">
                            <span class="ai-usage-metric-label">Token 总量</span>
                            <span class="ai-usage-metric-value">${totalTok.toLocaleString()}</span>
                            <span class="ai-usage-metric-sub">入 ${inTok.toLocaleString()} / 出 ${outTok.toLocaleString()}</span>
                        </div>
                        <div class="ai-usage-metric">
                            <span class="ai-usage-metric-label">花费词币</span>
                            <span class="ai-usage-metric-value">${coins.toLocaleString()}</span>
                        </div>
                        <div class="ai-usage-metric">
                            <span class="ai-usage-metric-label">请求次数</span>
                            <span class="ai-usage-metric-value">${reqs.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
                <div class="ai-usage-section">
                    <h3 class="ai-usage-section-title">各模型用量</h3>
                    <div class="ai-usage-list">
                        ${modelsHtml}
                    </div>
                </div>
            </div>
        `;
    }

    async function refreshAiUsageStats() {
        if (!_isAuthorizedPaidAi() || typeof invokeSupabaseEdgeFunction !== 'function') return;
        const username = _getUserKey() === 'guest' ? '' : _getUserKey();
        if (!username) return;
        hubAiUsageLoading = true;
        if (hubAiOpenMenu === 'usage') _renderHubAiUsageMenu();
        if (hubAiUsagePageOpen) _renderHubAiUsageStage();
        try {
            const resp = await invokeSupabaseEdgeFunction('ai-translate', {
                task: 'user_usage',
                username,
                passwordHash: _getSavedPasswordHash(username)
            });
            const data = (resp && resp.data) || {};
            if (resp && resp.ok && data.status === 'ok') {
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if (data.stats) hubAiUsageStats = data.stats;
            } else if (data.message && typeof showToast === 'function') {
                showToast(data.message);
            }
        } catch (e) {
            if (typeof showToast === 'function') showToast('查询失败，请稍后重试');
        } finally {
            hubAiUsageLoading = false;
            if (hubAiOpenMenu === 'usage') _renderHubAiUsageMenu();
            if (hubAiUsagePageOpen) _renderHubAiUsageStage();
        }
    }
    window.refreshAiUsageStats = refreshAiUsageStats;

    function switchAiUsageRange(range) {
        if (range !== 'day' && range !== 'week' && range !== 'month') return;
        hubAiUsageRange = range;
        if (hubAiUsagePageOpen) _renderHubAiUsageStage();
    }
    window.switchAiUsageRange = switchAiUsageRange;

    function openHubAiUsagePage() {
        if (!_isAuthorizedPaidAi()) {
            if (typeof showToast === 'function') showToast('仅限授权 Pro 会员');
            return;
        }
        _closeAllHubAiMenus();
        hubAiUsagePageOpen = true;
        _syncHubAiUsageStageVisibility();
        _renderHubAiUsageStage();
        void refreshAiUsageStats();
    }
    window.openHubAiUsagePage = openHubAiUsagePage;

    function closeHubAiUsagePage() {
        if (!hubAiUsagePageOpen) return;
        hubAiUsagePageOpen = false;
        _syncHubAiUsageStageVisibility();
        _updateComposerMetaUI();
    }
    window.closeHubAiUsagePage = closeHubAiUsagePage;

    function retryHubAiMessage(idx, opts = {}) {
        if (_isActiveSessionGenerating()) return;
        const session = _getActiveSession();
        if (!session || !Array.isArray(session.messages) || idx < 0 || idx >= session.messages.length) return;
        let userIdx = -1;
        for (let i = idx - 1; i >= 0; i--) {
            if (session.messages[i] && session.messages[i].role === 'user' && session.messages[i].content) {
                userIdx = i;
                break;
            }
        }
        if (userIdx < 0) return;
        const userText = String(session.messages[userIdx].content || '').trim();
        if (!userText) return;
        const prevAssistant = session.messages[idx];
        const prevLinked = Array.isArray(session.messages[userIdx].linkedWords) ? session.messages[userIdx].linkedWords.slice() : [];
        const confirmPaid = Boolean((opts && opts.confirmPaid) || (prevAssistant && prevAssistant.freeTierExhausted));
        if (confirmPaid && prevAssistant && prevAssistant.model) {
            hubAiPaidConfirmModels.add(String(prevAssistant.model));
        }
        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        session.messages = session.messages.slice(0, userIdx);
        if (prevAssistant && (prevAssistant.isImageTask || prevAssistant.imageId)) {
            const safeSize = HUB_AI_IMAGE_SIZES.some(s => s.value === prevAssistant.imageSize)
                ? prevAssistant.imageSize
                : hubAiImageSize;
            _dispatchHubAiImagePrompt(userText, {
                targetSession: session,
                clearComposer: false,
                aspectRatio: prevAssistant.imageRatio || hubAiImageRatio,
                imageSize: safeSize
            });
            return;
        }
        if (prevAssistant && prevAssistant.translateMode && prevAssistant.model === 'gemini-3.5-flash-lite') {
            _dispatchHubAiBatchTranslate(userText, { targetSession: session, clearComposer: false, confirmPaid });
            return;
        }
        _dispatchHubAiPrompt(userText, { targetSession: session, clearComposer: false, linkedWordsOverride: prevLinked, confirmPaid });
    }
    window.retryHubAiMessage = retryHubAiMessage;

    async function _dispatchHubAiImagePrompt(promptText, { targetSession = null, clearComposer = true, aspectRatio = hubAiImageRatio, imageSize = hubAiImageSize } = {}) {
        if (!_isAiSupported()) {
            if (typeof showToast === 'function') showToast('离线模式下暂不支持 AI 生图');
            return;
        }
        const cleanText = String(promptText || '').trim();
        if (!cleanText) return;
        if (cleanText.length > 800) {
            if (typeof showToast === 'function') showToast('生图描述请控制在 800 字符以内');
            return;
        }
        const isGuest = _getUserKey() === 'guest';
        if (isGuest) {
            if (typeof showToast === 'function') showToast('请先登录后使用 AI 生图');
            _jumpToLoginFromAi();
            return;
        }
        if (!_isAuthorizedPaidAi()) {
            if (typeof showToast === 'function') showToast(`AI 生图（${HUB_AI_IMAGE_MODEL_LABEL}）仅限已授权账号使用`);
            return;
        }

        const editTarget = hubAiEditingImageTarget;
        const nextEditRound = editTarget ? (Number(editTarget.editRound) + 1) : 0;
        if (editTarget && nextEditRound > HUB_AI_IMAGE_MAX_EDIT_ROUNDS) {
            if (typeof showToast === 'function') showToast(`单张图片最多支持继续修改 ${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮`);
            return;
        }

        const sizeDef = HUB_AI_IMAGE_SIZES.find(s => s.value === imageSize) || _getActiveImageSizeDef();
        const reqBg = hubAiImageBackground;
        const reqWebSearch = Boolean(hubAiImageWebSearch);
        const reqImgSearch = Boolean(hubAiImageImgSearch);
        const reqThinkingEnabled = Boolean(hubAiThinkingEnabled);
        const reqThinkingLevel = reqThinkingEnabled
            ? (_resolveEffectiveThinkingEffort(HUB_AI_IMAGE_THINKING_SPEC) || 'medium')
            : 'minimal';
        const needCoins = sizeDef.coins;
        let bal = (typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function') ? CoinManager.getBalance() : 0;
        if (bal < needCoins && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
            await CoinManager.syncFromCloud({ force: true }).catch(() => { });
            bal = CoinManager.getBalance();
        }
        if (bal < needCoins) {
            _updateComposerMetaUI();
            if (typeof showToast === 'function') showToast(`词币余额不足（当前 ${bal} 词币，${sizeDef.short} 生图需要 ${needCoins} 词币/张）`);
            return;
        }

        _loadSessionsForCurrentUser();
        const isTemp = Boolean(hubAiTempMode || (targetSession && targetSession.isTemp));
        let session = targetSession || _getActiveSession();
        if (session && _isSessionGenerating(session.id)) {
            return;
        }
        if (isTemp) {
            if (!session || !session.isTemp) {
                session = {
                    id: `temp_${Date.now().toString(36)}`,
                    isTemp: true,
                    title: '临时对话',
                    lastMode: 'image',
                    lastModel: HUB_AI_IMAGE_MODEL_ID,
                    updatedAt: Date.now(),
                    messages: []
                };
            } else {
                session.lastMode = 'image';
                session.lastModel = HUB_AI_IMAGE_MODEL_ID;
                session.updatedAt = Date.now();
            }
            hubAiTempSession = session;
        } else if (!session) {
            const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            session = {
                id: newId,
                title: cleanText.replace(/\s+/g, ' ').slice(0, 20),
                lastMode: 'image',
                lastModel: HUB_AI_IMAGE_MODEL_ID,
                updatedAt: Date.now(),
                messages: []
            };
            hubAiSessions.unshift(session);
            hubAiActiveSessionId = newId;
        } else {
            session.lastMode = 'image';
            session.lastModel = HUB_AI_IMAGE_MODEL_ID;
            session.updatedAt = Date.now();
            hubAiSessions = [session, ...hubAiSessions.filter(s => s.id !== session.id)];
        }
        session.lastImageRatio = aspectRatio;
        session.lastImageSize = sizeDef.value;
        session.lastImageBackground = reqBg;
        session.lastImageWebSearch = reqWebSearch;
        session.lastImageImgSearch = reqImgSearch;

        const saveIfPersistent = () => { if (!isTemp) _saveSessions(); };

        const userImgMsg = { role: 'user', content: cleanText, isImagePrompt: true, ts: Date.now() };
        if (editTarget) {
            userImgMsg.isImageEdit = true;
            userImgMsg.editRound = nextEditRound;
            userImgMsg.editRefImageId = editTarget.imageId;
        }
        session.messages.push(userImgMsg);
        const pendingMsg = {
            role: 'assistant',
            content: '',
            model: HUB_AI_IMAGE_MODEL_ID,
            modelLabel: HUB_AI_IMAGE_MODEL_LABEL,
            isImageTask: true,
            imageRatio: aspectRatio,
            imageSize: sizeDef.value,
            imageBackground: reqBg,
            imagePrompt: cleanText,
            imageEditRound: nextEditRound || undefined,
            parentImageId: editTarget ? editTarget.imageId : undefined,
            pending: true,
            pendingText: editTarget
                ? `正在修改图片（第 ${nextEditRound}/${HUB_AI_IMAGE_MAX_EDIT_ROUNDS} 轮）...`
                : `正在用 ${HUB_AI_IMAGE_MODEL_LABEL} 绘制图片...`,
            ts: Date.now()
        };
        session.messages.push(pendingMsg);
        const pendingMsgIdx = session.messages.length - 1;
        saveIfPersistent();

        if (clearComposer) {
            hubAiEditingImageTarget = null;
            _syncHubAiImgEditUI();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            _clearHubAiInput();
        }

        const controller = new AbortController();
        const task = {
            sessionId: session.id,
            sessionRef: session,
            isTemp,
            kind: 'image',
            msgIdx: pendingMsgIdx,
            pendingMsg,
            controller,
            revealer: null,
            cancelled: false
        };
        hubAiActiveTasks.set(session.id, task);
        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        hubAiAutoFollowBottom = true;
        _renderHistoryList();
        if (_isSessionCurrentlyVisible(session.id)) {
            _renderActiveMessages({ scrollMode: 'bottom' });
            _updateComposerMetaUI();
        }

        try {
            if (typeof invokeSupabaseEdgeFunction !== 'function') {
                pendingMsg.pending = false;
                delete pendingMsg.pendingText;
                pendingMsg.error = true;
                pendingMsg.content = 'AI 服务未初始化，请刷新页面后重试';
                saveIfPersistent();
                if (_isSessionCurrentlyVisible(session.id)) _renderActiveMessages();
                return;
            }
            const username = _getUserKey();
            const savedPassHash = _getSavedPasswordHash(username);
            const requestId = _createRequestId('img');
            const imgPayload = {
                task: 'image',
                prompt: cleanText,
                aspectRatio,
                imageSize: sizeDef.value,
                background: reqBg,
                thinkingLevel: reqThinkingLevel,
                enableSearch: reqWebSearch,
                enableImageSearch: reqImgSearch,
                username,
                passwordHash: savedPassHash,
                requestId
            };
            if (editTarget && editTarget.dataUrl) {
                const compRef = await _compressImageDataUrlForUpload(editTarget.dataUrl, {
                    maxEdge: 1536,
                    quality: 0.85,
                    maxBytes: 2 * 1024 * 1024,
                    mime: editTarget.mimeType || 'image/jpeg'
                });
                imgPayload.sourceImageBase64 = compRef.base64;
                imgPayload.sourceImageMimeType = compRef.mimeType;
                imgPayload.editRound = nextEditRound;
            }
            const resp = await invokeSupabaseEdgeFunction('ai-translate', imgPayload, { signal: controller.signal });

            if (task.cancelled) return;
            const data = (resp && resp.data && typeof resp.data === 'object') ? resp.data : {};

            if (resp && resp.ok && data.status === 'ok' && data.imageBase64) {
                const mime = data.mimeType || 'image/png';
                const dataUrl = `data:${mime};base64,${data.imageBase64}`;
                const imgId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
                await _saveAiImageToCache(imgId, dataUrl);
                if (task.cancelled) return;
                pendingMsg.imageId = imgId;
                pendingMsg.imageMime = mime;
                pendingMsg.imageRatio = data.aspectRatio || aspectRatio;
                pendingMsg.imageSize = data.imageSize || sizeDef.value;
                pendingMsg.imageBackground = data.background || reqBg;
                if (nextEditRound > 0) pendingMsg.imageEditRound = Number(data.editRound) || nextEditRound;
                pendingMsg.searched = Boolean(data.searched || data.imageSearched);
                pendingMsg.content = data.caption || '';
                const imgServerFree = Boolean(data.isFree);
                pendingMsg.usedTier = data.tier || (imgServerFree ? 'free' : 'paid');
                pendingMsg.quotaPoints = Number(data.quotaPoints) || 0;
                pendingMsg.paidTierFallback = Boolean(data.paidTierFallback);
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if ((data.paidTierFallback || data.tierNotice) && typeof showToast === 'function') {
                    showToast(data.tierNotice || '免费层已用完，已切付费层（消耗增加）');
                }
                if (data.modelStatus) {
                    _updateHubAiModelRuntimeState(HUB_AI_IMAGE_MODEL_ID, data.modelStatus);
                }
                const totalTokens = Number(data.usage && data.usage.total_tokens) || 0;
                const actualCost = imgServerFree ? 0 : (Number(data.cost) || 0);
                if (totalTokens > 0) pendingMsg.usageTokens = totalTokens;
                pendingMsg.usageCoins = actualCost;
                if (imgServerFree) {
                    pendingMsg.usageText = totalTokens > 0 ? `${totalTokens} tokens` : '';
                } else if (totalTokens > 0) {
                    pendingMsg.usageText = `${totalTokens} tokens · ${actualCost} 词币`;
                } else {
                    pendingMsg.usageText = `${actualCost} 词币`;
                }
                if (actualCost > 0 && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({
                        balance: typeof data.balance === 'number' ? data.balance : null,
                        delta: -actualCost,
                        title: `AI 生图（${HUB_AI_IMAGE_MODEL_LABEL} · ${pendingMsg.imageSize}）`,
                        sourceType: 'ai_translate'
                    });
                }
            } else {
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if (data.modelStatus) {
                    _updateHubAiModelRuntimeState(HUB_AI_IMAGE_MODEL_ID, data.modelStatus);
                } else if (data.status === 'model_disabled') {
                    _updateHubAiModelRuntimeState(HUB_AI_IMAGE_MODEL_ID, { tier: 'disabled', paidResetAt: Date.now() + 15 * 60000 });
                }
                if (typeof data.balance === 'number' && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({ balance: data.balance, delta: 0 });
                }
                pendingMsg.error = true;
                if (data.status === 'reauth_required') pendingMsg.reauthRequired = true;
                pendingMsg.content = data.message || (resp && resp.aborted ? '已停止生成' : 'AI 生图失败，请稍后重试');
            }
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            session.updatedAt = Date.now();
            saveIfPersistent();
            if (!isTemp && !pendingMsg.error && !session.aiTitleGenerated && !session.customRenamed) {
                void _maybeGenerateAiSessionTitle(session, { userText: cleanText, mode: 'image' });
            }
        } catch (err) {
            if (task.cancelled) return;
            if (err && err.name === 'AbortError') return;
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            pendingMsg.error = true;
            pendingMsg.content = 'AI 生图请求异常，请检查网络后重试';
            saveIfPersistent();
        } finally {
            if (hubAiActiveTasks.get(session.id) === task) {
                hubAiActiveTasks.delete(session.id);
            }
            if (!task.cancelled) {
                _renderHistoryList();
                if (_isSessionCurrentlyVisible(session.id)) {
                    _updateComposerMetaUI();
                    _renderActiveMessages({ scrollMode: 'follow' });
                } else if (_isSessionStillAlive(session)) {
                    _showHubAiDoneToast({
                        sessionId: session.id,
                        isTemp,
                        title: session.title || 'AI 生图',
                        kind: 'image',
                        isError: Boolean(pendingMsg.error)
                    });
                }
            }
        }
    }

    async function _dispatchHubAiPrompt(text, { targetSession = null, clearComposer = true, linkedWordsOverride = null, confirmPaid = false } = {}) {
        if (!_isAiSupported()) {
            if (typeof showToast === 'function') showToast('离线模式下暂不支持 AI 对话');
            return;
        }
        const cleanText = String(text || '').trim();
        const pendingAtts = clearComposer ? hubAiPendingAttachments.slice() : [];
        const activeQuote = (clearComposer && hubAiActiveQuote && hubAiActiveQuote.text) ? { ...hubAiActiveQuote } : null;
        if (!cleanText && pendingAtts.length === 0) return;
        const effectiveCleanText = cleanText || '请分析附件内容';
        if (effectiveCleanText.length > 1500) {
            if (typeof showToast === 'function') showToast('单次输入请控制在 1500 字符以内');
            return;
        }

        const useTranslate = Boolean(hubAiTranslateEnabled);
        const translateTargetLang = useTranslate ? _getActiveTranslateLangDef().value : '';
        const activeModel = useTranslate
            ? (HUB_AI_MODELS.find(m => m.value === _getActiveTranslateModelDef().value) || _getActiveTranslateModelDef())
            : _getActiveModelDef();
        const hasMediaAtt = pendingAtts.some(a => a.kind === 'image' || a.kind === 'audio' || a.kind === 'pdf');
        const isGeminiModel = String(activeModel && activeModel.value || '').startsWith('gemini-');
        if (hasMediaAtt && !isGeminiModel) {
            if (typeof showToast === 'function') showToast('图片、音频与 PDF 仅支持 Gemini 模型');
            return;
        }
        const attachCoinCost = pendingAtts.reduce((s, a) => s + (Number(a.coinCost) || 0), 0);
        const useSearchPreliminary = Boolean(!useTranslate && hubAiSearchEnabled && _modelSupportsSearch(activeModel));
        const allowLinks = Boolean(!useSearchPreliminary && !hubAiImageModeEnabled);
        let kbBuildResult = { contextText: '', matchedWords: [], entryCount: 0, estTokens: 0 };
        let explicitLinkedForMsg = [];
        let combinedLinked = [];

        const baseLinked = Array.isArray(linkedWordsOverride)
            ? linkedWordsOverride
            : ((allowLinks && clearComposer) ? _getHubAiInputLinkedWords() : []);
        const hasAtMentionInText = /@[^\s@]/.test(cleanText);
        const shouldLoadKb = Boolean(allowLinks && (baseLinked.length > 0 || hasAtMentionInText || (useTranslate && _isZhEnTranslateLang(translateTargetLang))));

        if (window.AiKbManager && shouldLoadKb) {
            try {
                await window.AiKbManager.ensureLoaded();
            } catch (e) { }
            const inlineMentioned = allowLinks ? _extractMentionedWordsFromText(cleanText) : [];
            const seenLinked = new Set();
            const pushLinked = (it) => {
                if (!it) return;
                const w = typeof it === 'string' ? it : it.word;
                if (!w) return;
                const k = String(w).trim().toLowerCase();
                if (seenLinked.has(k)) return;
                seenLinked.add(k);
                combinedLinked.push(it);
            };
            baseLinked.forEach(pushLinked);
            inlineMentioned.forEach(pushLinked);

            explicitLinkedForMsg = combinedLinked.slice(0, HUB_AI_MAX_LINKED_WORDS).map(it => {
                const w = typeof it === 'string' ? it : it.word;
                const books = (typeof it === 'object' && Array.isArray(it.books)) ? it.books.slice(0, 2) : [];
                return { word: w, books };
            });
        } else if (allowLinks && baseLinked.length > 0) {
            combinedLinked = baseLinked.slice(0, HUB_AI_MAX_LINKED_WORDS);
            explicitLinkedForMsg = combinedLinked.map(it => {
                const w = typeof it === 'string' ? it : it.word;
                const books = (typeof it === 'object' && Array.isArray(it.books)) ? it.books.slice(0, 2) : [];
                return { word: w, books };
            });
        }

        const useWordtrace = Boolean(!useTranslate && !useSearchPreliminary && combinedLinked.length > 0);
        const needsKbAutoScan = Boolean(useWordtrace || (useTranslate && _isZhEnTranslateLang(translateTargetLang)));

        if (window.AiKbManager && typeof window.AiKbManager.buildContextForPrompt === 'function') {
            if (needsKbAutoScan) {
                kbBuildResult = window.AiKbManager.buildContextForPrompt(cleanText, combinedLinked, {
                    maxChars: 650,
                    maxEntries: 6
                });
            } else if (combinedLinked.length > 0) {
                kbBuildResult = window.AiKbManager.buildContextForPrompt('', combinedLinked, {
                    maxChars: 650,
                    maxEntries: 6
                });
            }
        }

        const activeModelRt = _getHubAiModelRuntimeState(activeModel);
        if (activeModelRt.isDisabled) {
            if (typeof showToast === 'function') showToast(`${activeModel.badgeLabel || activeModel.label} 已达限额，请切换其他模型`);
            return;
        }
        const isFree = Boolean(activeModelRt.isFree);
        const isToy = _isToyEnv();
        const previewSession = targetSession || _getActiveSession();
        const apiUserText = activeQuote ? `[引用内容]\n> ${activeQuote.text}\n\n${effectiveCleanText}` : effectiveCleanText;
        const minNeedCoins = (isFree ? 0 : _estimateMinChatReserve(previewSession, apiUserText, null, kbBuildResult.estTokens)) + attachCoinCost;

        if (!isFree || attachCoinCost > 0) {
            if (!_isAuthorizedPaidAi()) {
                if (attachCoinCost > 0 && isFree) {
                    if (typeof showToast === 'function') showToast('上传附件需使用已授权账号并扣除词币');
                    return;
                }
                if (typeof showToast === 'function') showToast('当前仅可使用免费模型（GLM-4.7-Flash / Gemini 3.1 Flash-Lite）');
                hubAiSelectedModel = 'glm-4.7-flash';
                _ensureModelSelect();
                _updateComposerMetaUI();
                return;
            }
            let bal = (typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function') ? CoinManager.getBalance() : 0;
            if (bal < minNeedCoins && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
                await CoinManager.syncFromCloud({ force: true }).catch(() => { });
                bal = CoinManager.getBalance();
            }
            if (bal < minNeedCoins) {
                _updateComposerMetaUI();
                if (typeof showToast === 'function') showToast(`词币余额不足（当前 ${bal} 词币，本次至少需要 ${minNeedCoins} 词币）`);
                return;
            }
        }

        _loadSessionsForCurrentUser();
        const isTemp = Boolean(hubAiTempMode || (targetSession && targetSession.isTemp));
        let session = targetSession || _getActiveSession();
        if (session && _isSessionGenerating(session.id)) {
            return;
        }
        const useThinking = Boolean(!useTranslate && hubAiThinkingEnabled && _modelSupportsThinking(activeModel));
        const effectiveEffort = useThinking ? _resolveEffectiveThinkingEffort(activeModel) : '';
        const useSearch = Boolean(!useTranslate && !useWordtrace && hubAiSearchEnabled && _modelSupportsSearch(activeModel));
        const sessionMode = useTranslate ? 'translate' : (useSearch ? 'search' : 'chat');
        if (isTemp) {
            if (!session || !session.isTemp) {
                session = {
                    id: `temp_${Date.now().toString(36)}`,
                    isTemp: true,
                    title: '临时对话',
                    lastMode: sessionMode,
                    lastModel: activeModel.value,
                    lastTranslateLang: useTranslate ? translateTargetLang : undefined,
                    updatedAt: Date.now(),
                    messages: []
                };
            } else {
                session.lastMode = sessionMode;
                session.lastModel = activeModel.value;
                if (useTranslate) session.lastTranslateLang = translateTargetLang;
                session.updatedAt = Date.now();
            }
            hubAiTempSession = session;
        } else if (!session) {
            const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            session = {
                id: newId,
                title: effectiveCleanText.replace(/\s+/g, ' ').slice(0, 22),
                lastMode: sessionMode,
                lastModel: activeModel.value,
                lastTranslateLang: useTranslate ? translateTargetLang : undefined,
                updatedAt: Date.now(),
                messages: []
            };
            hubAiSessions.unshift(session);
            hubAiActiveSessionId = newId;
        } else {
            session.lastMode = sessionMode;
            session.lastModel = activeModel.value;
            if (useTranslate) session.lastTranslateLang = translateTargetLang;
            session.updatedAt = Date.now();
            hubAiSessions = [session, ...hubAiSessions.filter(s => s.id !== session.id)];
        }
        if (!_loadSavedHubAiModel()) {
            _saveHubAiModel(activeModel.value);
        }

        const saveIfPersistent = () => {
            if (!isTemp) _saveSessions();
        };

        const historyForApi = _buildHistoryForApi(session.messages, apiUserText, { translateMode: useTranslate });
        const customPrompt = (!useWordtrace && !useTranslate) ? _clampSystemPrompt(hubAiSystemPrompt) : '';
        const initialPendingText = useTranslate
            ? '正在翻译...'
            : ((useThinking && useSearch)
                ? '正在联网搜索...'
                : '正在思考...');

        const userMsgObj = { role: 'user', content: effectiveCleanText, ts: Date.now() };
        if (explicitLinkedForMsg.length > 0) {
            userMsgObj.linkedWords = explicitLinkedForMsg;
        }
        if (activeQuote) {
            userMsgObj.quote = { text: activeQuote.text.slice(0, 300), role: activeQuote.role };
        }
        if (pendingAtts.length > 0) {
            userMsgObj.attachments = pendingAtts.map(a => ({
                kind: a.kind,
                name: a.name,
                coinCost: a.coinCost,
                previewUrl: (a.kind === 'image' && a.previewUrl && a.previewUrl.length < 16000) ? a.previewUrl : undefined
            }));
        }
        session.messages.push(userMsgObj);
        const translateOutputFormat = useTranslate ? _getActiveTranslateFormat() : '';
        if (useTranslate && session) {
            session.lastTranslateFormat = translateOutputFormat;
        }
        const pendingMsg = {
            role: 'assistant',
            content: '',
            reasoning: '',
            model: activeModel.value,
            modelLabel: activeModel.badgeLabel,
            thinking: useThinking,
            thinkingEffort: effectiveEffort || undefined,
            searched: useSearch,
            wordtraceMode: useWordtrace,
            translateMode: useTranslate,
            translateTargetLang: useTranslate ? translateTargetLang : undefined,
            translateOutputFormat: useTranslate ? translateOutputFormat : undefined,
            sourceText: useTranslate ? effectiveCleanText : undefined,
            kbMatchedWords: kbBuildResult.matchedWords && kbBuildResult.matchedWords.length > 0 ? kbBuildResult.matchedWords : undefined,
            pending: true,
            pendingText: initialPendingText,
            ts: Date.now()
        };
        session.messages.push(pendingMsg);
        const pendingMsgIdx = session.messages.length - 1;
        saveIfPersistent();

        if (clearComposer) {
            hubAiActiveQuote = null;
            _syncHubAiQuoteUI();
            hubAiPendingAttachments = [];
            _renderHubAiAttachmentsBar();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            _clearHubAiInput();
        }

        const controller = new AbortController();
        const task = {
            sessionId: session.id,
            sessionRef: session,
            isTemp,
            kind: 'chat',
            msgIdx: pendingMsgIdx,
            pendingMsg,
            controller,
            revealer: null,
            cancelled: false
        };
        const revealer = _createStreamRevealer(task, session.id, pendingMsgIdx, pendingMsg);
        task.revealer = revealer;
        hubAiActiveTasks.set(session.id, task);

        hubAiEditingMsgIdx = -1;
        hubAiEditingMsgDraft = '';
        hubAiEditingIsImageTurn = false;
        hubAiAutoFollowBottom = true;
        hubAiThinkingAutoFollow = true;
        _renderHistoryList();
        if (_isSessionCurrentlyVisible(session.id)) {
            _renderActiveMessages({ scrollMode: 'bottom' });
            _updateComposerMetaUI();
        }

        try {
            if (isToy) {
                pendingMsg.pending = false;
                delete pendingMsg.pendingText;
                pendingMsg.error = true;
                pendingMsg.content = 'Toy 环境暂不支持 AI 对话';
                saveIfPersistent();
                if (_isSessionCurrentlyVisible(session.id)) _renderActiveMessages();
                return;
            }

            const streamFn = (typeof invokeSupabaseEdgeFunctionStream === 'function')
                ? invokeSupabaseEdgeFunctionStream
                : (typeof invokeSupabaseEdgeFunction === 'function' ? invokeSupabaseEdgeFunction : null);

            if (!streamFn) {
                pendingMsg.pending = false;
                delete pendingMsg.pendingText;
                pendingMsg.error = true;
                pendingMsg.content = 'AI 服务未初始化，请刷新页面后重试';
                saveIfPersistent();
                if (_isSessionCurrentlyVisible(session.id)) _renderActiveMessages();
                return;
            }

            const username = _getUserKey() === 'guest' ? '' : _getUserKey();
            const savedPassHash = username ? _getSavedPasswordHash(username) : '';

            let resp = null;
            let data = {};
            for (let attempt = 0; attempt <= HUB_AI_CONCURRENCY_MAX_RETRIES; attempt++) {
                const requestId = _createRequestId('chat');
                const payload = {
                    task: 'chat',
                    model: activeModel.value,
                    enableThinking: useThinking,
                    enableSearch: useSearch,
                    wordtraceMode: useWordtrace,
                    translateMode: useTranslate,
                    translateTargetLang: useTranslate ? translateTargetLang : undefined,
                    translateOutputFormat: useTranslate ? translateOutputFormat : undefined,
                    stream: true,
                    messages: historyForApi,
                    username,
                    passwordHash: savedPassHash,
                    allowPaidFallback: Boolean(confirmPaid || hubAiPaidConfirmModels.has(activeModel.value)),
                    requestId
                };
                if (kbBuildResult.contextText) {
                    payload.kbContext = kbBuildResult.contextText;
                }
                if (pendingAtts.length > 0) {
                    payload.attachments = pendingAtts.map(a => {
                        if (a.kind === 'text') return { kind: 'text', name: a.name, textContent: a.textContent };
                        if (a.kind === 'image') return { kind: 'image', name: a.name, mimeType: a.mimeType, dataBase64: a.dataBase64, rawSizeBytes: a.rawSizeBytes };
                        return { kind: a.kind, name: a.name, mimeType: a.mimeType, dataBase64: a.dataBase64 };
                    });
                }
                if (useThinking && effectiveEffort) {
                    payload.thinkingEffort = effectiveEffort;
                }
                if (customPrompt) {
                    payload.customSystemPrompt = customPrompt;
                }
                resp = await streamFn('ai-translate', payload, {
                    signal: controller.signal,
                    onDelta: (delta) => revealer.pushDelta(delta)
                });

                if (task.cancelled) return;
                data = (resp && resp.data && typeof resp.data === 'object') ? resp.data : {};

                if (resp && resp.ok && data.status === 'ok' && data.reply) {
                    break;
                }
                const shouldRetry = _isConcurrencyBusyResponse(resp, data) && !data.retriesExhausted && attempt < HUB_AI_CONCURRENCY_MAX_RETRIES;
                if (!shouldRetry) {
                    break;
                }
                pendingMsg.pendingText = `并发较高，正在自动重试 (${attempt + 1}/${HUB_AI_CONCURRENCY_MAX_RETRIES})...`;
                if (_isSessionCurrentlyVisible(session.id)) _renderActiveMessages();
                await _sleepWithSignal(900 * (attempt + 1), controller.signal);
                if (task.cancelled) return;
            }

            if (resp && resp.ok && data.status === 'ok' && data.reply) {
                let finalReply = String(data.reply).trim();
                let finalReasoning = (typeof data.reasoning === 'string' && data.reasoning.trim()) ? data.reasoning.trim() : '';
                if (!finalReasoning && finalReply.includes('<think>')) {
                    const m = finalReply.match(/<think>([\s\S]*?)<\/think>/i);
                    if (m) {
                        finalReasoning = m[1].trim();
                        finalReply = finalReply.replace(/<think>[\s\S]*?<\/think>/i, '').trim();
                    }
                }
                revealer.setFinal(finalReply, finalReasoning);
                await revealer.waitUntilFinished();
                if (task.cancelled) return;

                pendingMsg.content = finalReply;
                if (useTranslate) {
                    pendingMsg.translatedText = translateOutputFormat === 'only'
                        ? finalReply
                        : _extractTranslatedOnlyFromBilingual(finalReply, cleanText);
                }
                if (finalReasoning) pendingMsg.reasoning = finalReasoning;
                else delete pendingMsg.reasoning;
                if (typeof data.searched === 'boolean') {
                    pendingMsg.searched = data.searched;
                }

                const serverIsFree = typeof data.isFree === 'boolean' ? data.isFree : (isFree && attachCoinCost <= 0);
                pendingMsg.usedTier = data.tier || (serverIsFree ? 'free' : 'paid');
                pendingMsg.quotaPoints = Number(data.quotaPoints) || 0;
                pendingMsg.paidTierFallback = Boolean(data.paidTierFallback);
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if ((data.paidTierFallback || data.tierNotice) && typeof showToast === 'function') {
                    showToast(data.tierNotice || '免费层已用完，已切付费层（消耗增加）');
                }
                if (data.modelStatus) {
                    _updateHubAiModelRuntimeState(activeModel.value, data.modelStatus);
                }
                const totalTokens = Number(data.usage && data.usage.total_tokens) || 0;
                const actualCost = serverIsFree ? 0 : (Number(data.cost) || 0);
                const periodTag = data.pricePeriodLabel && (activeModel.isGoogleFreeFirst || activeModel.hasPeakPricing)
                    ? `${data.pricePeriodLabel} · `
                    : '';
                if (totalTokens > 0) pendingMsg.usageTokens = totalTokens;
                if (actualCost > 0) pendingMsg.usageCoins = actualCost;
                if (actualCost > 0 && totalTokens > 0 && !serverIsFree) {
                    pendingMsg.usageText = `${periodTag}${totalTokens} tokens · ${actualCost} 词币`;
                } else if (actualCost > 0) {
                    pendingMsg.usageText = (isFree && attachCoinCost > 0 && data.tier === 'free')
                        ? `附件 ${actualCost} 词币`
                        : `${periodTag}${actualCost} 词币`;
                }
                if (actualCost > 0 && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({
                        balance: typeof data.balance === 'number' ? data.balance : null,
                        delta: -actualCost,
                        title: (data.tier === 'free' && attachCoinCost > 0) ? `AI 附件（${pendingAtts.length}份）` : (totalTokens > 0 ? `AI 对话（${periodTag}${totalTokens} tokens）` : 'AI 对话'),
                        sourceType: 'ai_translate'
                    });
                }
                if (!isTemp && !pendingMsg.error && !pendingMsg.stopped && pendingMsg.content && !session.aiTitleGenerated && !session.customRenamed) {
                    void _maybeGenerateAiSessionTitle(session, {
                        userText: effectiveCleanText,
                        assistantText: pendingMsg.content,
                        mode: useTranslate ? 'translate' : 'chat'
                    });
                }
            } else {
                revealer.cancel();
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if (data.modelStatus) {
                    _updateHubAiModelRuntimeState(activeModel.value, data.modelStatus);
                } else if (data.status === 'model_disabled') {
                    _updateHubAiModelRuntimeState(activeModel.value, { tier: 'disabled', paidResetAt: Date.now() + 15 * 60000 });
                } else if (data.status === 'free_quota_exceeded') {
                    _updateHubAiModelRuntimeState(activeModel.value, { tier: activeModel.freeTierOnly ? 'disabled' : 'paid', freeResetAt: Date.now() + 65000 });
                }
                if (typeof data.balance === 'number' && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({ balance: data.balance, delta: 0 });
                }
                if (data.status === 'not_authorized' && typeof setUserAiTranslateAccess === 'function' && username) {
                    // Only revoke local Pro flag when user attempted a Pro-only model/action
                    if (activeModel.accessTier === 'pro') {
                        setUserAiTranslateAccess(username, false);
                    }
                }
                pendingMsg.error = true;
                if (data.status === 'reauth_required') pendingMsg.reauthRequired = true;
                if (data.status === 'free_tier_exhausted' || data.allowPaidConfirm) {
                    pendingMsg.freeTierExhausted = true;
                    pendingMsg.model = activeModel.value;
                    hubAiPaidConfirmModels.add(activeModel.value);
                }
                pendingMsg.content = data.message || (resp && resp.aborted ? '已停止生成' : 'AI 回复失败，请稍后重试');
            }
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            session.updatedAt = Date.now();
            saveIfPersistent();
        } catch (err) {
            if (task.cancelled) return;
            if (err && err.name === 'AbortError') return;
            revealer.cancel();
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            pendingMsg.error = true;
            pendingMsg.content = 'AI 请求异常，请检查网络后重试';
            saveIfPersistent();
        } finally {
            if (hubAiActiveTasks.get(session.id) === task) {
                hubAiActiveTasks.delete(session.id);
            }
            if (!task.cancelled) {
                _renderHistoryList();
                if (_isSessionCurrentlyVisible(session.id)) {
                    _updateComposerMetaUI();
                    _renderActiveMessages({ scrollMode: 'follow' });
                } else if (_isSessionStillAlive(session)) {
                    _showHubAiDoneToast({
                        sessionId: session.id,
                        isTemp,
                        title: session.title || '新对话',
                        kind: 'chat',
                        isError: Boolean(pendingMsg.error)
                    });
                }
            }
        }
    }

    async function _dispatchHubAiBatchTranslate(text, { targetSession = null, clearComposer = true, confirmPaid = false } = {}) {
        if (!_isAiSupported()) {
            if (typeof showToast === 'function') showToast('离线模式下暂不支持 AI 翻译');
            return;
        }
        const lines = String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (!lines.length) return;
        if (lines.length > 40) {
            if (typeof showToast === 'function') showToast('单次批量翻译最多支持 40 行');
            return;
        }
        const username = _getUserKey() === 'guest' ? '' : _getUserKey();
        if (!username) {
            _jumpToLoginFromAi();
            return;
        }
        if (!_isAuthorizedPaidAi()) {
            if (typeof showToast === 'function') showToast('Gemini 3.5 Flash-Lite 批量翻译仅限已授权账号使用');
            return;
        }

        const translateTargetLang = _getActiveTranslateLangDef().value;
        const translateOutputFormat = _getActiveTranslateFormat();
        _loadSessionsForCurrentUser();
        const isTemp = Boolean(hubAiTempMode || (targetSession && targetSession.isTemp));
        let session = targetSession || _getActiveSession();
        if (session && _isSessionGenerating(session.id)) return;
        if (isTemp) {
            if (!session || !session.isTemp) {
                session = {
                    id: `temp_${Date.now().toString(36)}`,
                    isTemp: true,
                    title: '临时对话',
                    lastMode: 'batch_translate',
                    lastModel: 'gemini-3.5-flash-lite',
                    lastTranslateLang: translateTargetLang,
                    lastTranslateFormat: translateOutputFormat,
                    updatedAt: Date.now(),
                    messages: []
                };
            }
            hubAiTempSession = session;
        } else if (!session) {
            const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            session = {
                id: newId,
                title: lines[0].slice(0, 18),
                lastMode: 'batch_translate',
                lastModel: 'gemini-3.5-flash-lite',
                lastTranslateLang: translateTargetLang,
                lastTranslateFormat: translateOutputFormat,
                updatedAt: Date.now(),
                messages: []
            };
            hubAiSessions.unshift(session);
            hubAiActiveSessionId = newId;
        } else {
            session.lastMode = 'batch_translate';
            session.lastModel = 'gemini-3.5-flash-lite';
            session.lastTranslateLang = translateTargetLang;
            session.lastTranslateFormat = translateOutputFormat;
            session.updatedAt = Date.now();
            hubAiSessions = [session, ...hubAiSessions.filter(s => s.id !== session.id)];
        }

        const saveIfPersistent = () => { if (!isTemp) _saveSessions(); };
        session.messages.push({ role: 'user', content: lines.join('\n'), ts: Date.now() });
        const pendingMsg = {
            role: 'assistant',
            content: '',
            model: 'gemini-3.5-flash-lite',
            modelLabel: 'Gemini 3.5 Flash-Lite',
            translateMode: true,
            translateTargetLang,
            translateOutputFormat,
            sourceText: lines.join('\n'),
            pending: true,
            pendingText: `正在批量翻译 ${lines.length} 条...`,
            ts: Date.now()
        };
        session.messages.push(pendingMsg);
        saveIfPersistent();
        if (clearComposer) {
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            _clearHubAiInput();
        }
        const controller = new AbortController();
        const task = {
            sessionId: session.id,
            sessionRef: session,
            isTemp,
            kind: 'chat',
            msgIdx: session.messages.length - 1,
            pendingMsg,
            controller,
            revealer: null,
            cancelled: false
        };
        hubAiActiveTasks.set(session.id, task);
        _renderHistoryList();
        if (_isSessionCurrentlyVisible(session.id)) {
            _renderActiveMessages({ scrollMode: 'bottom' });
            _updateComposerMetaUI();
        }

        try {
            const savedPassHash = _getSavedPasswordHash(username);
            const resp = await invokeSupabaseEdgeFunction('ai-translate', {
                task: 'translate',
                model: 'gemini-3.5-flash-lite',
                mode: translateTargetLang,
                lines,
                username,
                passwordHash: savedPassHash,
                allowPaidFallback: Boolean(confirmPaid || hubAiPaidConfirmModels.has('gemini-3.5-flash-lite')),
                requestId: _createRequestId('batch_tr')
            }, { signal: controller.signal });
            if (task.cancelled) return;
            const data = (resp && resp.data) || {};
            if (resp && resp.ok && data.status === 'ok' && Array.isArray(data.translations)) {
                const pureTranslations = data.translations.map(s => String(s || '').trim());
                const escMdCell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
                const formatted = translateOutputFormat === 'only'
                    ? (lines.length > 1
                        ? pureTranslations.map((dst, i) => `${i + 1}. ${dst}`).join('\n')
                        : (pureTranslations[0] || ''))
                    : (translateOutputFormat === 'table'
                        ? `| 原文 | 译文 |\n| --- | --- |\n` + lines.map((src, i) => `| ${escMdCell(src)} | ${escMdCell(pureTranslations[i] || '')} |`).join('\n')
                        : lines.map((src, i) => {
                            const dst = pureTranslations[i] || '';
                            return lines.length > 1 ? `${i + 1}. ${src} ${dst}` : `${src} ${dst}`;
                        }).join('\n'));
                pendingMsg.content = formatted;
                pendingMsg.translatedText = pureTranslations.filter(Boolean).join('\n');
                pendingMsg.modelLabel = data.displayModel || 'Gemini 3.5 Flash-Lite';
                pendingMsg.usedTier = data.tier || (data.isFree ? 'free' : 'paid');
                pendingMsg.quotaPoints = Number(data.quotaPoints) || 0;
                pendingMsg.paidTierFallback = Boolean(data.paidTierFallback);
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if ((data.paidTierFallback || data.tierNotice) && typeof showToast === 'function') {
                    showToast(data.tierNotice || '免费层已用完，已切付费层（消耗增加）');
                }
                if (data.modelStatus) {
                    _updateHubAiModelRuntimeState('gemini-3.5-flash-lite', data.modelStatus);
                }
                const costNum = data.isFree ? 0 : (Number(data.cost) || 0);
                const totalTokens = Number(data.usage && data.usage.total_tokens) || 0;
                if (totalTokens > 0) pendingMsg.usageTokens = totalTokens;
                if (data.isFree) {
                    pendingMsg.usageText = `${lines.length} 条`;
                } else if (costNum > 0) {
                    const pTag = data.pricePeriodLabel ? `${data.pricePeriodLabel} · ` : '';
                    pendingMsg.usageCoins = costNum;
                    pendingMsg.usageText = `${pTag}${lines.length} 条 · ${costNum} 词币`;
                    if (typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                        CoinManager.applyAiTranslateBalanceUpdate({
                            balance: typeof data.balance === 'number' ? data.balance : null,
                            delta: -costNum,
                            title: `AI 批量翻译（Gemini 3.5 Flash-Lite · ${pTag}${lines.length}条）`,
                            sourceType: 'ai_translate'
                        });
                    }
                }
                if (!isTemp && !session.aiTitleGenerated && !session.customRenamed) {
                    void _maybeGenerateAiSessionTitle(session, {
                        userText: lines.slice(0, 5).join(' / '),
                        assistantText: pendingMsg.content,
                        mode: 'translate'
                    });
                }
            } else {
                if (data.quota) _applyHubAiQuotaSnapshot(data.quota);
                if (data.modelStatus) {
                    _updateHubAiModelRuntimeState('gemini-3.5-flash-lite', data.modelStatus);
                }
                if (typeof data.balance === 'number' && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({ balance: data.balance, delta: 0 });
                }
                pendingMsg.error = true;
                if (data.status === 'reauth_required') pendingMsg.reauthRequired = true;
                if (data.status === 'free_tier_exhausted' || data.allowPaidConfirm) {
                    pendingMsg.freeTierExhausted = true;
                    pendingMsg.model = 'gemini-3.5-flash-lite';
                    hubAiPaidConfirmModels.add('gemini-3.5-flash-lite');
                }
                pendingMsg.content = data.message || '批量翻译失败，请稍后重试';
            }
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            session.updatedAt = Date.now();
            saveIfPersistent();
        } catch (err) {
            if (task.cancelled) return;
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            pendingMsg.error = true;
            pendingMsg.content = '批量翻译网络异常，请稍后重试';
            saveIfPersistent();
        } finally {
            if (hubAiActiveTasks.get(session.id) === task) hubAiActiveTasks.delete(session.id);
            if (!task.cancelled) {
                _renderHistoryList();
                if (_isSessionCurrentlyVisible(session.id)) {
                    _updateComposerMetaUI();
                    _renderActiveMessages({ scrollMode: 'follow' });
                }
            }
        }
    }

    async function handleHubAiSendClick() {
        const activeTask = _getActiveSessionTask();
        if (activeTask) {
            _abortSessionTask(activeTask.sessionId, { markStopped: true });
            _renderHistoryList();
            _renderActiveMessages({ scrollMode: 'preserve' });
            _updateComposerMetaUI();
            return;
        }

        const ta = _getHubAiInputEl();
        const text = _getHubAiInputPlainText().trim();
        if (!text && hubAiPendingAttachments.length === 0) {
            if (ta) ta.focus();
            return;
        }
        if (hubAiLiveEnabled && window.HubAiStudio && typeof window.HubAiStudio.sendTextToActiveLiveDialog === 'function') {
            if (window.HubAiStudio.sendTextToActiveLiveDialog(text)) {
                _clearHubAiInput();
                return;
            }
            if (typeof showToast === 'function') showToast('请先点击上方「开始实时对话」建立连接');
            return;
        }
        if (hubAiDictateEnabled) {
            exitHubAiStudioAndFillInput(text);
            await _dispatchHubAiPrompt(text, { clearComposer: true });
            return;
        }
        if (hubAiImageModeEnabled) {
            await _dispatchHubAiImagePrompt(text, { clearComposer: true });
            return;
        }
        if (hubAiTranslateEnabled) {
            const trDef = _getActiveTranslateModelDef();
            if (trDef.trKind === 'live_s2s') {
                if (typeof showToast === 'function') showToast(`当前已选 ${trDef.label}，请点击上方「开始实时同传」或切换文本翻译模型`);
                return;
            }
            if (trDef.trKind === 'batch') {
                await _dispatchHubAiBatchTranslate(text, { clearComposer: true });
                return;
            }
        }
        await _dispatchHubAiPrompt(text, { clearComposer: true });
    }
    window.handleHubAiSendClick = handleHubAiSendClick;

    function setHubDisplayMode(mode, { persist = true } = {}) {
        const supported = _isAiSupported();
        const target = (mode === 'ai' && supported) ? 'ai' : 'classic';
        hubDisplayMode = target;

        if (persist) {
            try {
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                    SafeStorage.setItem('vocab_hub_display_mode', target);
                }
                localStorage.setItem('vocab_hub_display_mode', target);
            } catch (e) { }
        }

        const viewHub = document.getElementById('view-hub');
        const workspace = document.getElementById('hub-ai-chat-workspace');
        if (viewHub) viewHub.classList.toggle('is-hub-ai-mode', target === 'ai');
        if (workspace) workspace.style.display = target === 'ai' ? 'flex' : 'none';
        syncHubAiViewportLock();

        document.querySelectorAll('#hub-mode-switch .hub-mode-switch-btn').forEach(btn => {
            const isActive = btn.dataset.hubMode === target;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });

        if (target === 'ai') {
            _bindHubAiEventsOnce();
            _setHubAiComposerCollapsed(false, { immediate: true });
            _loadSessionsForCurrentUser();
            // 打开 AI 模式自动打开新会话（不打断已在后台生成的任务）
            _resetHubAiUiTransientState();
            if (window.HubAiStudio) {
                if (typeof window.HubAiStudio.stopAllSessions === 'function') window.HubAiStudio.stopAllSessions();
                if (typeof window.HubAiStudio.startFreshSession === 'function') {
                    window.HubAiStudio.startFreshSession('dictate');
                    window.HubAiStudio.startFreshSession('live_dialog');
                }
            }
            hubAiDictateEnabled = false;
            hubAiLiveEnabled = false;
            hubAiTempMode = false;
            hubAiTempSession = null;
            hubAiActiveSessionId = null;
            _pickNextGreeting();
            _applyModelForContext(null);
            _loadHubAiTtsSettings();
            _renderHubAiTtsSettingsMenu();
            _applyHubAiSidebarCollapsedUI();
            hubAiWelcomeSeq++;
            _renderHistoryList();
            _renderActiveMessages({ scrollMode: 'bottom' });
            _updateComposerMetaUI();
            void _refreshHubAiModelStatuses();
            if (hubAiStatusRefreshTimer) clearInterval(hubAiStatusRefreshTimer);
            hubAiStatusRefreshTimer = setInterval(() => {
                if (hubDisplayMode === 'ai') {
                    void _refreshHubAiModelStatuses();
                }
            }, 60000);
            if (_isAutoWordtraceActive() && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
                window.AiKbManager.ensureLoaded().catch(() => { });
            }
            if (!_isToyEnv() && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function' && !CoinManager.isGuest()) {
                CoinManager.syncFromCloud({ force: false }).catch(() => { });
            }
        } else {
            if (hubAiStatusRefreshTimer) {
                clearInterval(hubAiStatusRefreshTimer);
                hubAiStatusRefreshTimer = 0;
            }
            if (typeof window !== 'undefined' && window.VoiceInput && typeof window.VoiceInput.cancel === 'function') {
                window.VoiceInput.cancel();
            }
            if (typeof window !== 'undefined' && window.HubAiStudio && typeof window.HubAiStudio.stopAllSessions === 'function') {
                window.HubAiStudio.stopAllSessions();
            }
            _stopHubAiTtsPlayback();
            _stopWelcomeTypewriter();
            _closeAllHubAiMenus();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (typeof hideSearchSelectionPopover === 'function') hideSearchSelectionPopover(false);
            closeHubAiDrawer();
            _resetHubAiMobileKeyboardState();
        }

        if (typeof syncHubAppBarCompactState === 'function') {
            requestAnimationFrame(() => syncHubAppBarCompactState());
        }
    }
    window.setHubDisplayMode = setHubDisplayMode;

    function syncHubAiChatAccessUI() {
        const supported = _isAiSupported();
        const modeSwitch = document.getElementById('hub-mode-switch');
        if (modeSwitch) {
            modeSwitch.style.display = supported ? '' : 'none';
        }
        if (!supported && hubDisplayMode === 'ai') {
            setHubDisplayMode('classic', { persist: false });
            return;
        }
        if (hubDisplayMode === 'ai') {
            const prevLoadedUser = hubAiLoadedUserKey;
            _loadSessionsForCurrentUser();
            if (prevLoadedUser !== hubAiLoadedUserKey) {
                _applySessionContext(_getActiveSession());
            } else {
                _ensureModelSelect();
            }
            _renderHistoryList();
            _renderActiveMessages();
            _updateComposerMetaUI();
        }
    }
    window.syncHubAiChatAccessUI = syncHubAiChatAccessUI;

    function initHubDisplayMode() {
        _bindHubAiEventsOnce();
        let saved = 'classic';
        let savedThinking = '0';
        let savedEffort = 'medium';
        let savedSearch = '0';
        let savedTranslate = '0';
        let savedTranslateLang = 'auto';
        let savedTranslateFormat = 'bilingual';
        let savedImageMode = '0';
        let savedImageRatio = 'auto';
        let savedImageSize = '1K';
        let savedImageBg = 'auto';
        let savedImageWebSearch = '1';
        let savedImageImgSearch = '1';
        let savedCollapsed = '0';
        let savedSysPrompt = '';
        try {
            const readKey = (k, defVal) => (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem(k) || localStorage.getItem(k) || defVal)
                : (localStorage.getItem(k) || defVal);
            const writeKey = (k, v) => {
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) SafeStorage.setItem(k, v);
                localStorage.setItem(k, v);
            };
            saved = readKey('vocab_hub_display_mode', 'classic');
            savedThinking = readKey('vocab_hub_ai_thinking', '0');
            savedEffort = readKey('vocab_hub_ai_thinking_effort', 'medium');
            savedSearch = readKey('vocab_hub_ai_search', '0');
            savedTranslate = readKey('vocab_hub_ai_translate', '0');
            savedTranslateLang = readKey('vocab_hub_ai_translate_lang', 'auto');
            savedTranslateFormat = readKey('vocab_hub_ai_translate_format', 'bilingual');
            savedImageMode = readKey('vocab_hub_ai_image_mode', '0');
            savedImageRatio = readKey('vocab_hub_ai_image_ratio', 'auto');
            savedImageSize = readKey('vocab_hub_ai_image_size', '1K');
            savedImageBg = readKey('vocab_hub_ai_image_bg', 'auto');
            const imgSearchDefaultMigrated = readKey('vocab_hub_ai_img_search_default_v2', '0') === '1';
            if (!imgSearchDefaultMigrated) {
                savedImageWebSearch = '1';
                savedImageImgSearch = '1';
                writeKey('vocab_hub_ai_image_web_search', '1');
                writeKey('vocab_hub_ai_image_img_search', '1');
                writeKey('vocab_hub_ai_img_search_default_v2', '1');
            } else {
                savedImageWebSearch = readKey('vocab_hub_ai_image_web_search', '1');
                savedImageImgSearch = readKey('vocab_hub_ai_image_img_search', '1');
            }
            savedCollapsed = readKey('vocab_hub_ai_sidebar_collapsed', '0');
            savedSysPrompt = readKey('vocab_hub_ai_system_prompt', '');
        } catch (e) { }
        hubAiThinkingEnabled = savedThinking === '1';
        hubAiThinkingEffort = ['minimal', 'low', 'medium', 'high'].includes(savedEffort) ? savedEffort : 'medium';
        hubAiImageRatio = HUB_AI_IMAGE_RATIOS.some(r => r.value === savedImageRatio) ? savedImageRatio : 'auto';
        hubAiImageSize = HUB_AI_IMAGE_SIZES.some(s => s.value === savedImageSize) ? savedImageSize : '1K';
        hubAiImageBackground = ['auto', 'opaque', 'transparent'].includes(savedImageBg) ? savedImageBg : 'auto';
        hubAiImageWebSearch = savedImageWebSearch !== '0';
        hubAiImageImgSearch = savedImageImgSearch !== '0';
        hubAiImageModeEnabled = savedImageMode === '1';
        hubAiTranslateLang = HUB_AI_TRANSLATE_LANGS.some(l => l.value === savedTranslateLang) ? savedTranslateLang : 'auto';
        hubAiTranslateFormat = (savedTranslateFormat === 'only' || savedTranslateFormat === 'bilingual' || savedTranslateFormat === 'table') ? savedTranslateFormat : 'bilingual';
        try {
            const savedTrModel = localStorage.getItem('vocab_hub_ai_translate_model') || 'glm-4.7-flash';
            if (HUB_AI_TRANSLATE_MODELS.some(m => m.value === savedTrModel)) {
                hubAiTranslateModel = savedTrModel;
            }
        } catch (e) { }
        hubAiTranslateEnabled = !hubAiImageModeEnabled && savedTranslate === '1';
        hubAiSearchEnabled = !hubAiImageModeEnabled && !hubAiTranslateEnabled && savedSearch === '1';
        hubAiSidebarCollapsed = savedCollapsed === '1';
        hubAiSystemPrompt = _clampSystemPrompt(savedSysPrompt);
        _loadHubAiTtsSettings();
        _renderHubAiTtsSettingsMenu();
        _applyHubAiSidebarCollapsedUI();
        setHubDisplayMode(saved === 'ai' ? 'ai' : 'classic', { persist: false });
        if (_isAiSupported()) {
            void _refreshHubAiModelStatuses({ minIntervalMs: 5000 });
        }
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && hubDisplayMode === 'ai' && _isAiSupported()) {
                void _refreshHubAiModelStatuses({ minIntervalMs: 5000 });
            }
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initHubDisplayMode);
        } else {
            initHubDisplayMode();
        }
    }
})();
