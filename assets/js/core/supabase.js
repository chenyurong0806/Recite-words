/**
 * Supabase 客户端与默认离线词库
 * Module: assets/js/core/supabase.js
 */

/* ==========================================================================
   1. SUPABASE CLIENT & CORE VOCABULARY DATABASE
   ========================================================================== */
const SUPABASE_URL = 'https://mamubvgmcetepllznifl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_HEeNPSqD75cWlnmZjcVHKA_Pw-OdL_A';

function _isToyNoSupabase() {
    return typeof isSupabaseDisabled === 'function' && isSupabaseDisabled();
}

let sbClient = null;
try {
    if (!_isToyNoSupabase() && typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') {
        sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
            auth: {
                persistSession: false,
                autoRefreshToken: false
            },
            realtime: {
                params: {
                    eventsPerSecond: 10
                },
                heartbeatIntervalMs: 15000,
                reconnectAfterMs: (tries) => Math.min(1000 * Math.pow(2, tries), 10000),
                timeout: 20000
            }
        });
    }
} catch (e) {
    console.warn('[Supabase] Client init failed, using offline fallback:', e);
}

const dummyQuery = {
    select: function() { return this; },
    insert: function() { return Promise.resolve({ data: null, error: { message: 'offline' } }); },
    update: function() { return this; },
    delete: function() { return this; },
    upsert: function() { return Promise.resolve({ data: null, error: { message: 'offline' } }); },
    eq: function() { return this; },
    neq: function() { return this; },
    gt: function() { return this; },
    gte: function() { return this; },
    lt: function() { return this; },
    lte: function() { return this; },
    ilike: function() { return this; },
    is: function() { return this; },
    not: function() { return this; },
    or: function() { return this; },
    filter: function() { return this; },
    match: function() { return this; },
    contains: function() { return this; },
    in: function() { return this; },
    order: function() { return this; },
    limit: function() { return this; },
    range: function() { return this; },
    single: function() { return Promise.resolve({ data: null, error: { message: 'offline' } }); },
    maybeSingle: function() { return Promise.resolve({ data: null, error: { message: _isToyNoSupabase() ? 'supabase_disabled_in_toy' : 'offline' } }); },
    then: function(resolve) { return Promise.resolve({ data: null, error: { message: _isToyNoSupabase() ? 'supabase_disabled_in_toy' : 'offline' } }).then(resolve); }
};

const dummyChannel = {
    on: function() { return this; },
    subscribe: function(cb) { if (cb) cb('CLOSED'); return this; },
    unsubscribe: () => {},
    track: () => Promise.resolve(),
    untrack: () => Promise.resolve(),
    send: () => Promise.resolve()
};

const _realSbClient = sbClient;
sbClient = {
    from: (table) => {
        if ((typeof isOfflineMode === 'function' && isOfflineMode()) || _isToyNoSupabase()) {
            return dummyQuery;
        }
        return _realSbClient ? _realSbClient.from(table) : dummyQuery;
    },
    channel: (name, opts) => {
        if ((typeof isOfflineMode === 'function' && isOfflineMode()) || _isToyNoSupabase()) {
            return dummyChannel;
        }
        return _realSbClient ? _realSbClient.channel(name, opts) : dummyChannel;
    },
    rpc: (fn, args) => {
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            return Promise.resolve({ data: null, error: { message: 'offline' } });
        }
        if (_isToyNoSupabase()) {
            return Promise.resolve({ data: null, error: { message: 'supabase_disabled_in_toy' } });
        }
        return _realSbClient ? _realSbClient.rpc(fn, args) : Promise.resolve({ data: null, error: { message: 'offline' } });
    },
    removeChannel: (ch) => {
        if (!ch || ch === dummyChannel) return Promise.resolve('ok');
        try {
            if (_realSbClient && typeof _realSbClient.removeChannel === 'function') {
                return _realSbClient.removeChannel(ch);
            }
        } catch (e) {}
        return Promise.resolve('ok');
    },
    removeAllChannels: () => {
        try {
            if (_realSbClient && typeof _realSbClient.removeAllChannels === 'function') {
                return _realSbClient.removeAllChannels();
            }
        } catch (e) {}
        return Promise.resolve([]);
    },
    getChannels: () => {
        try {
            if (_realSbClient && typeof _realSbClient.getChannels === 'function') {
                return _realSbClient.getChannels();
            }
        } catch (e) {}
        return [];
    },
    get realtime() {
        return _isToyNoSupabase() ? null : (_realSbClient ? _realSbClient.realtime : null);
    }
};

async function invokeSupabaseEdgeFunction(functionName, payload = {}, options = {}) {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) {
        return {
            ok: false,
            status: 0,
            data: { status: 'offline', message: '当前处于离线模式，暂不支持 AI 翻译' }
        };
    }
    if (_isToyNoSupabase() || !SUPABASE_URL || !SUPABASE_KEY) {
        return {
            ok: false,
            status: 0,
            data: { status: 'toy_disabled', message: '当前环境暂不支持 AI 翻译' }
        };
    }
    const cleanName = String(functionName || '').replace(/^\/+|\/+$/g, '');
    if (!cleanName) {
        return { ok: false, status: 400, data: { status: 'invalid_function', message: '无效的服务入口' } };
    }
    const url = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/${cleanName}`;
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            },
            body: JSON.stringify(payload || {}),
            signal: options && options.signal ? options.signal : undefined
        });
        const text = await resp.text();
        let parsed = null;
        try {
            parsed = text ? JSON.parse(text) : null;
        } catch (e) {
            parsed = null;
        }
        return {
            ok: resp.ok,
            status: resp.status,
            data: parsed || {
                status: resp.ok ? 'ok' : 'http_error',
                message: resp.ok ? '' : `服务请求失败（HTTP ${resp.status}）`
            }
        };
    } catch (err) {
        const isAbort = err && err.name === 'AbortError';
        return {
            ok: false,
            status: 0,
            aborted: isAbort,
            data: {
                status: isAbort ? 'aborted' : 'network_error',
                message: isAbort ? '已停止 AI 翻译' : '网络连接异常，请检查网络后重试'
            }
        };
    }
}
if (typeof window !== 'undefined') {
    window.invokeSupabaseEdgeFunction = invokeSupabaseEdgeFunction;
}

async function invokeSupabaseEdgeFunctionStream(functionName, payload = {}, options = {}) {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) {
        return {
            ok: false,
            status: 0,
            data: { status: 'offline', message: '当前处于离线模式，暂不支持 AI 对话' }
        };
    }
    if (_isToyNoSupabase() || !SUPABASE_URL || !SUPABASE_KEY) {
        return {
            ok: false,
            status: 0,
            data: { status: 'toy_disabled', message: '当前环境暂不支持 AI 对话' }
        };
    }
    const cleanName = String(functionName || '').replace(/^\/+|\/+$/g, '');
    if (!cleanName) {
        return { ok: false, status: 400, data: { status: 'invalid_function', message: '无效的服务入口' } };
    }
    const url = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/${cleanName}`;
    const onDelta = (options && typeof options.onDelta === 'function') ? options.onDelta : null;
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'text/event-stream, application/json',
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            },
            body: JSON.stringify(payload || {}),
            signal: options && options.signal ? options.signal : undefined
        });

        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (!resp.ok || !contentType.includes('text/event-stream') || !resp.body || typeof resp.body.getReader !== 'function') {
            const text = await resp.text();
            let parsed = null;
            try { parsed = text ? JSON.parse(text) : null; } catch (e) { parsed = null; }
            return {
                ok: resp.ok,
                status: resp.status,
                streamed: false,
                data: parsed || {
                    status: resp.ok ? 'ok' : 'http_error',
                    message: resp.ok ? '' : `服务请求失败（HTTP ${resp.status}）`
                }
            };
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finalPayload = null;
        let errorPayload = null;
        let accContent = '';
        let accReasoning = '';
        let receivedAudio = false;

        const processLine = (rawLine) => {
            const line = rawLine.trim();
            if (!line || !line.startsWith('data:')) return;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') return;
            try {
                const ev = JSON.parse(dataStr);
                if (!ev || typeof ev !== 'object') return;
                if (ev.type === 'delta') {
                    const c = typeof ev.content === 'string' ? ev.content : '';
                    const r = typeof ev.reasoning === 'string' ? ev.reasoning : '';
                    if (c) accContent += c;
                    if (r) accReasoning += r;
                    if ((c || r) && onDelta) {
                        onDelta({ content: c, reasoning: r });
                    }
                } else if (ev.type === 'audio') {
                    const audioData = typeof ev.data === 'string' ? ev.data : '';
                    const mimeType = typeof ev.mimeType === 'string' ? ev.mimeType : 'audio/L16;rate=24000';
                    if (audioData) {
                        receivedAudio = true;
                        if (onDelta) onDelta({ audio: audioData, mimeType });
                    }
                } else if (ev.type === 'meta') {
                    if (onDelta) onDelta({ meta: ev });
                } else if (ev.type === 'done') {
                    finalPayload = ev;
                } else if (ev.type === 'error') {
                    errorPayload = ev;
                }
            } catch (e) { }
        };

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let nlIdx = buffer.indexOf('\n');
            while (nlIdx >= 0) {
                processLine(buffer.slice(0, nlIdx));
                buffer = buffer.slice(nlIdx + 1);
                nlIdx = buffer.indexOf('\n');
            }
        }
        buffer += decoder.decode();
        if (buffer.trim()) processLine(buffer);

        if (finalPayload) {
            return { ok: true, status: 200, streamed: true, data: finalPayload };
        }
        if (errorPayload) {
            const errHttpStatus = Number(errorPayload.httpStatus) || (errorPayload.status === 'rate_limited' ? 429 : 502);
            return { ok: false, status: errHttpStatus, streamed: true, data: errorPayload };
        }
        if (accContent.trim()) {
            return {
                ok: true,
                status: 200,
                streamed: true,
                data: { status: 'ok', reply: accContent.trim(), reasoning: accReasoning.trim() || undefined }
            };
        }
        return {
            ok: false,
            status: 502,
            streamed: true,
            data: {
                status: receivedAudio ? 'stream_interrupted' : 'empty_response',
                partial: receivedAudio,
                message: receivedAudio ? '语音流式合成中断，请稍后重试' : 'AI 未返回有效回复，请稍后重试'
            }
        };
    } catch (err) {
        const isAbort = err && err.name === 'AbortError';
        return {
            ok: false,
            status: 0,
            aborted: isAbort,
            data: {
                status: isAbort ? 'aborted' : 'network_error',
                message: isAbort ? '已停止生成' : '网络连接异常，请检查网络后重试'
            }
        };
    }
}
if (typeof window !== 'undefined') {
    window.invokeSupabaseEdgeFunctionStream = invokeSupabaseEdgeFunctionStream;
}

/* ==========================================================================
   1.0.1 DeepSeek AI 功能授权状态管理（仅授权云端用户可见，普通用户/Toy/离线隐藏）
   ========================================================================== */
const _aiAccessState = {
    username: '',
    authorized: false,
    checkedAt: 0,
    inFlight: null
};

function _getOnlineUsernameForAi() {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return '';
    if (_isToyNoSupabase()) return '';
    if (typeof isToyEnvironment === 'function' && isToyEnvironment()) return '';
    const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
        ? currentUserProfile
        : (typeof window !== 'undefined' ? window.currentUserProfile : null);
    if (!profile || !profile.isLoggedIn) return '';
    const type = String(profile.type || '').toLowerCase();
    if (type !== 'cloud' && type !== 'bilibili') return '';
    const u = String(profile.username || '').trim();
    if (!u || u.startsWith('游客')) return '';
    return u;
}

function isAiFeatureEnabled() {
    try {
        return localStorage.getItem('app_ai_enabled') !== 'false';
    } catch (e) {
        return true;
    }
}

function setAiFeatureEnabled(enabled) {
    const on = Boolean(enabled);
    try {
        localStorage.setItem('app_ai_enabled', on ? 'true' : 'false');
        if (typeof SafeStorage !== 'undefined' && typeof SafeStorage.setItem === 'function') {
            SafeStorage.setItem('app_ai_enabled', on ? 'true' : 'false');
        }
    } catch (e) { }
    if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('is-ai-disabled', !on);
        if (document.body) {
            document.body.classList.toggle('is-ai-disabled', !on);
        }
    }
    if (!on && typeof window !== 'undefined') {
        try {
            if (typeof window.setHubDisplayMode === 'function') window.setHubDisplayMode('classic', { persist: false });
        } catch (e) { }
        try {
            if (window.VoiceInput && typeof window.VoiceInput.cancel === 'function') window.VoiceInput.cancel();
        } catch (e) { }
        try {
            if (typeof window.stopHubAiTts === 'function') window.stopHubAiTts();
        } catch (e) { }
        try {
            if (window.HubAiStudio && typeof window.HubAiStudio.syncStage === 'function') {
                window.HubAiStudio.syncStage({ mode: null });
            }
        } catch (e) { }
    }
    if (typeof window !== 'undefined') {
        try {
            if (typeof window.syncAiFeatureSwitchUI === 'function') window.syncAiFeatureSwitchUI();
        } catch (e) { }
        try {
            if (typeof window.syncAiTranslateVisibilityUI === 'function') window.syncAiTranslateVisibilityUI();
        } catch (e) { }
        try {
            if (typeof window.syncHubAiChatAccessUI === 'function') window.syncHubAiChatAccessUI();
        } catch (e) { }
        try {
            if (typeof window.syncHubAppBarCompactState === 'function') window.syncHubAppBarCompactState();
        } catch (e) { }
    }
    return on;
}

function isAiTranslateSupportedEnv() {
    if (!isAiFeatureEnabled()) return false;
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
    if (_isToyNoSupabase() || (typeof isToyEnvironment === 'function' && isToyEnvironment())) {
        return false;
    }
    return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function isUserAuthorizedForAiTranslate() {
    if (!isAiTranslateSupportedEnv()) return false;
    if (_isToyNoSupabase() || (typeof isToyEnvironment === 'function' && isToyEnvironment())) {
        return false;
    }
    const u = _getOnlineUsernameForAi();
    if (!u) return false;
    return Boolean(_aiAccessState.username === u && _aiAccessState.authorized === true);
}

async function callToyLlmChat({ messages, maxTokens = 1024, temperature = 0.7 } = {}) {
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.llmChat !== 'function') {
        return {
            ok: false,
            code: 'unsupported',
            message: '当前容器暂不支持 Toy AI 接口，请在 B 站 App 或最新网页端打开'
        };
    }
    if (typeof window.toy.isSupport === 'function') {
        try {
            const supported = await window.toy.isSupport('llmChat');
            if (!supported) {
                return {
                    ok: false,
                    code: 'unsupported',
                    message: '当前环境暂不支持 Toy AI 接口'
                };
            }
        } catch (e) { }
    }
    const cleanMessages = (Array.isArray(messages) ? messages : [])
        .filter(m => m && (m.role === 'system' || m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
        .map(m => ({ role: m.role, content: m.content.trim() }));
    if (cleanMessages.length === 0) {
        return { ok: false, code: 'bad_request', message: '发送内容不能为空' };
    }
    const safeMaxTokens = Math.max(1, Math.min(2048, Math.round(Number(maxTokens) || 1024)));
    const safeTemp = Math.max(0, Math.min(2, Number(temperature)));
    try {
        const res = await window.toy.llmChat({
            messages: cleanMessages,
            maxTokens: safeMaxTokens,
            temperature: isNaN(safeTemp) ? 0.7 : safeTemp
        });
        const content = (res && typeof res.content === 'string') ? res.content.trim() : '';
        if (!content) {
            return { ok: false, code: 'empty_response', message: 'AI 未返回有效内容，请稍后重试' };
        }
        return {
            ok: true,
            content,
            finishReason: (res && res.finishReason) || 'stop',
            usage: (res && res.usage) || null
        };
    } catch (err) {
        const llmCode = (err && (err.llmCode || err.type)) ? String(err.llmCode || err.type) : 'vendor_error';
        let message = 'AI 服务暂时不可用，请稍后重试';
        if (llmCode === 'not_login' || llmCode === 'not_logged_in') {
            message = '请先登录 B 站账号后再使用 AI 功能';
        } else if (llmCode === 'rate_limited' || llmCode === 'vendor_rate_limited') {
            message = 'AI 请求过于频繁，请稍候片刻再试';
        } else if (llmCode === 'up_quota_exceeded' || llmCode === 'insufficient_quota') {
            message = '今日 AI 体验次数已用完，请明天再来';
        } else if (llmCode === 'content_rejected') {
            message = '输入或生成内容不符合平台规范，请修改后重试';
        } else if (llmCode === 'no_credential' || llmCode === 'no_permission') {
            message = '当前 Toy 尚未开启 AI 接口权限';
        } else if (llmCode === 'bad_request' || llmCode === 'invalid_param') {
            message = '输入内容过长或格式不合法，请精简后重试';
        }
        return { ok: false, code: llmCode, message };
    }
}

function syncAiTranslateVisibilityUI() {
    const supported = isAiTranslateSupportedEnv();
    try {
        const hubAiBtn = document.getElementById('btn-hub-ai-translate');
        if (hubAiBtn) {
            hubAiBtn.style.display = supported ? '' : 'none';
        }
        const hubModeSwitch = document.getElementById('hub-mode-switch');
        if (hubModeSwitch) {
            hubModeSwitch.style.display = supported ? '' : 'none';
        }
        if (typeof window !== 'undefined' && typeof window.syncHubAiChatAccessUI === 'function') {
            window.syncHubAiChatAccessUI();
        }
    } catch (e) { }
}

function setUserAiTranslateAccess(username, authorized) {
    const u = String(username || '').trim();
    _aiAccessState.username = u;
    _aiAccessState.authorized = Boolean(u && authorized && !_isToyNoSupabase() && !(typeof isOfflineMode === 'function' && isOfflineMode()));
    _aiAccessState.checkedAt = Date.now();
    syncAiTranslateVisibilityUI();
}

async function refreshUserAiTranslateAccess({ force = false, username = null } = {}) {
    const u = username ? String(username).trim() : _getOnlineUsernameForAi();
    if (!u || _isToyNoSupabase() || (typeof isOfflineMode === 'function' && isOfflineMode()) || !sbClient) {
        _aiAccessState.username = '';
        _aiAccessState.authorized = false;
        _aiAccessState.checkedAt = 0;
        syncAiTranslateVisibilityUI();
        return false;
    }

    if (!force && _aiAccessState.username === u && (Date.now() - _aiAccessState.checkedAt) < 30000) {
        syncAiTranslateVisibilityUI();
        return _aiAccessState.authorized;
    }

    if (_aiAccessState.inFlight && _aiAccessState.username === u && !force) {
        return _aiAccessState.inFlight;
    }

    const job = (async () => {
        let enabled = false;
        try {
            if (typeof sbClient.rpc === 'function') {
                const { data, error } = await sbClient.rpc('get_user_ai_access', { p_username: u });
                if (!error && data && typeof data === 'object' && typeof data.ai_pro_enabled === 'boolean') {
                    enabled = data.ai_pro_enabled;
                } else if (error) {
                    const { data: row, error: selErr } = await sbClient
                        .from('user_accounts')
                        .select('ai_pro_enabled, is_banned')
                        .eq('username', u)
                        .maybeSingle();
                    if (!selErr && row) {
                        enabled = Boolean(row.ai_pro_enabled && !row.is_banned);
                    }
                }
            }
        } catch (e) {
            // 网络波动时保留已确认的授权状态，避免模型列表被误降级为仅免费模型
            enabled = Boolean(_aiAccessState.username === u && _aiAccessState.checkedAt > 0 && _aiAccessState.authorized);
        } finally {
            if (_aiAccessState.inFlight === job) {
                _aiAccessState.inFlight = null;
            }
        }
        // 避免异步返回时账号已切换
        const currentOnline = _getOnlineUsernameForAi();
        if (currentOnline === u) {
            setUserAiTranslateAccess(u, enabled);
        } else if (!currentOnline) {
            setUserAiTranslateAccess('', false);
        }
        return isUserAuthorizedForAiTranslate();
    })();

    _aiAccessState.username = u;
    _aiAccessState.inFlight = job;
    return job;
}

if (typeof window !== 'undefined') {
    window.isAiFeatureEnabled = isAiFeatureEnabled;
    window.setAiFeatureEnabled = setAiFeatureEnabled;
    window.isAiTranslateSupportedEnv = isAiTranslateSupportedEnv;
    window.isUserAuthorizedForAiTranslate = isUserAuthorizedForAiTranslate;
    window.callToyLlmChat = callToyLlmChat;
    window.syncAiTranslateVisibilityUI = syncAiTranslateVisibilityUI;
    window.setUserAiTranslateAccess = setUserAiTranslateAccess;
    window.refreshUserAiTranslateAccess = refreshUserAiTranslateAccess;
    window.addEventListener('toy-sdk-ready', () => {
        try { syncAiTranslateVisibilityUI(); } catch (e) { }
    });
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                try { syncAiTranslateVisibilityUI(); } catch (e) { }
            });
        } else {
            try { syncAiTranslateVisibilityUI(); } catch (e) { }
        }
    }
}

/* ==========================================================================
   1.1 弱网连接质量监控与状态徽标 (红/黄/绿指示灯)
   ========================================================================== */
let currentConnectionQuality = 'disconnected'; // 'connected' | 'degraded' | 'disconnected'

function updateGlobalNetworkBadge(status) {
    const badge = document.getElementById('hub-online-offline-badge');
    const badgeText = document.getElementById('hub-online-offline-text');
    const btnOnline = document.getElementById('btn-enter-online');

    if (!badge || !badgeText) return;

    if ((typeof navigator !== 'undefined' && !navigator.onLine) || (typeof isOfflineMode === 'function' && isOfflineMode())) {
        currentConnectionQuality = 'disconnected';
        badge.className = 'network-status-badge offline';
        badgeText.innerText = '离线';
        if (btnOnline) {
            btnOnline.disabled = true;
            btnOnline.style.opacity = '0.45';
        }
        return;
    }

    switch (status) {
        case 'SUBSCRIBED':
        case 'connected':
        case 'open':
        case 'online':
        case 'supabase':
            currentConnectionQuality = 'connected';
            badge.className = 'network-status-badge online';
            badgeText.innerText = '在线';
            if (btnOnline) {
                btnOnline.disabled = false;
                btnOnline.style.opacity = '1';
            }
            break;

        case 'CONNECTING':
        case 'connecting':
        case 'reconnecting':
        case 'TIMED_OUT':
        case 'degraded':
            currentConnectionQuality = 'degraded';
            badge.className = 'network-status-badge connecting';
            badgeText.innerText = '连接中...';
            if (btnOnline) {
                btnOnline.disabled = false;
                btnOnline.style.opacity = '0.85';
            }
            break;

        case 'CLOSED':
        case 'CHANNEL_ERROR':
        case 'disconnected':
        case 'closed':
        default:
            currentConnectionQuality = 'disconnected';
            badge.className = 'network-status-badge offline';
            badgeText.innerText = status === 'CHANNEL_ERROR' ? '异常' : '未连接';
            if (btnOnline) {
                btnOnline.disabled = false;
                btnOnline.style.opacity = '0.7';
            }
            break;
    }
}
window.updateGlobalNetworkBadge = updateGlobalNetworkBadge;

// 监听 Supabase Realtime 底层 WebSocket 连接状态
if (sbClient && sbClient.realtime) {
    try {
        if (typeof sbClient.realtime.onOpen === 'function') {
            sbClient.realtime.onOpen(() => {
                console.log('[Supabase Realtime] WebSocket 连接开启');
                updateGlobalNetworkBadge('connecting');
            });
        }
        if (typeof sbClient.realtime.onClose === 'function') {
            sbClient.realtime.onClose((e) => {
                console.warn('[Supabase Realtime] WebSocket 连接关闭', e);
                updateGlobalNetworkBadge('CLOSED');
            });
        }
        if (typeof sbClient.realtime.onError === 'function') {
            sbClient.realtime.onError((err) => {
                console.warn('[Supabase Realtime] WebSocket 连接错误', err);
                updateGlobalNetworkBadge('CHANNEL_ERROR');
            });
        }
    } catch (e) {
        console.warn('[Supabase Realtime] 初始化底层连接事件监听失败:', e);
    }
}

/* ==========================================================================
   1.2 关键信令 ACK 确认重传机制 (解决跨境外网邀请丢失问题)
   ========================================================================== */
if (!window.pendingReliableAcks) window.pendingReliableAcks = new Map();
window.handleSignalAck = function (payload) {
    if (!payload || !payload.msgId) return;
    const handler = window.pendingReliableAcks.get(payload.msgId);
    if (typeof handler === 'function') {
        handler(payload);
    }
};

function sendReliableBroadcast(channel, event, payload = {}, timeout = 3000, maxRetries = 3) {
    if (!channel) {
        return Promise.reject(new Error('Channel is not initialized'));
    }

    return new Promise((resolve, reject) => {
        // 生成全局唯一消息 ID
        const msgId = (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : ('msg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9));
        const timestamp = Date.now();
        const ackEvent = `ack_${msgId}`;
        const packet = {
            ...payload,
            msgId,
            timestamp
        };

        let attempts = 0;
        let ackReceived = false;
        let retryTimer = null;

        const cleanup = () => {
            if (retryTimer) {
                clearTimeout(retryTimer);
                retryTimer = null;
            }
            if (window.pendingReliableAcks) {
                window.pendingReliableAcks.delete(msgId);
            }
            if (channel._reliableAckMap && channel._reliableAckMap[ackEvent]) {
                delete channel._reliableAckMap[ackEvent];
            }
        };

        const onAck = (ackPayload) => {
            if (ackReceived) return;
            ackReceived = true;
            cleanup();
            console.log(`[sendReliableBroadcast] 收到 ACK 确认 (${event}, msgId: ${msgId})`);
            resolve(ackPayload);
        };

        window.pendingReliableAcks.set(msgId, onAck);

        if (!channel._reliableAckMap) {
            channel._reliableAckMap = {};
            try {
                channel.on('broadcast', { event: '*' }, ({ event: ev, payload: p }) => {
                    if (ev && ev.startsWith('ack_') && channel._reliableAckMap[ev]) {
                        channel._reliableAckMap[ev](p);
                    } else if (ev === 'signal_ack' && p && p.msgId) {
                        window.handleSignalAck(p);
                    }
                });
            } catch (e) {}
        }
        channel._reliableAckMap[ackEvent] = onAck;

        const executeSend = () => {
            if (ackReceived) return;
            attempts++;

            try {
                if (typeof channel.send === 'function') {
                    channel.send({
                        type: 'broadcast',
                        event: event,
                        payload: packet
                    }).catch(err => {
                        console.warn(`[sendReliableBroadcast] 发送失败 (${event}, 第${attempts}次):`, err);
                    });
                }
            } catch (e) {
                console.warn(`[sendReliableBroadcast] 发送异常 (${event}):`, e);
            }

            retryTimer = setTimeout(() => {
                if (ackReceived) return;
                if (attempts <= maxRetries) {
                    console.warn(`[sendReliableBroadcast] 未收到 ACK (${event}, msgId: ${msgId}), 正在触发重传 (${attempts}/${maxRetries})...`);
                    executeSend();
                } else {
                    cleanup();
                    const errMsg = '对方网络不佳，邀请超时';
                    console.error(`[sendReliableBroadcast] 重传超过最大次数 (${event}): ${errMsg}`);
                    if (typeof showToast === 'function') {
                        showToast(errMsg);
                    }
                    reject(new Error(errMsg));
                }
            }, timeout);
        };

        executeSend();
    });
}
window.sendReliableBroadcast = sendReliableBroadcast;

const DEFAULT_WORDS = [
    { word: "abandon", phone: "/əˈbændən/", meanings: [{ pos: "v.", meaning: "放弃，抛弃" }] },
    { word: "abundant", phone: "/əˈbʌndənt/", meanings: [{ pos: "adj.", meaning: "丰富的，充裕的" }] },
    { word: "ability", phone: "/əˈbɪləti/", meanings: [{ pos: "n.", meaning: "能力，本领" }] },
    { word: "abnormal", phone: "/æbˈnɔːrml/", meanings: [{ pos: "adj.", meaning: "反常的，异常的" }] },
    { word: "absolute", phone: "/ˈæbsəluːt/", meanings: [{ pos: "adj.", meaning: "绝对的，完全的" }] },
    { word: "academic", phone: "/ˌækəˈdemɪk/", meanings: [{ pos: "adj.", meaning: "学术的；院校的" }] },
    { word: "accelerate", phone: "/əkˈseləreɪt/", meanings: [{ pos: "v.", meaning: "加速，促进" }] },
    { word: "accumulate", phone: "/əˈkjuːmjəleɪt/", meanings: [{ pos: "v.", meaning: "积累，积聚" }] },
    { word: "accomplish", phone: "/əˈkɑːmplɪʃ/", meanings: [{ pos: "v.", meaning: "达到，完成" }] },
    { word: "accurate", phone: "/ˈækjərət/", meanings: [{ pos: "adj.", meaning: "准确的，精确的" }] },
    { word: "acquire", phone: "/əˈkwaɪər/", meanings: [{ pos: "v.", meaning: "取得，获得" }] },
    { word: "require", phone: "/rɪˈkwaɪər/", meanings: [{ pos: "v.", meaning: "要求，需要" }] },
    { word: "inquire", phone: "/ɪnˈkwaɪər/", meanings: [{ pos: "v.", meaning: "询问，调查" }] },
    { word: "adapt", phone: "/əˈdæpt/", meanings: [{ pos: "v.", meaning: "使适应；改编" }] },
    { word: "adopt", phone: "/əˈdɑːpt/", meanings: [{ pos: "v.", meaning: "收养；采纳" }] },
    { word: "adept", phone: "/əˈdept/", meanings: [{ pos: "adj.", meaning: "熟练的，内行的" }] },
    { word: "adequate", phone: "/ˈædɪkwət/", meanings: [{ pos: "adj.", meaning: "充足的，适当的" }] },
    { word: "advocate", phone: "/ˈædvəkeɪt/", meanings: [{ pos: "v.", meaning: "提倡，主张" }] },
    { word: "aesthetic", phone: "/esˈθetɪk/", meanings: [{ pos: "adj.", meaning: "美学的，审美的" }] },
    { word: "affection", phone: "/əˈfekʃn/", meanings: [{ pos: "n.", meaning: "喜爱，钟爱" }] }, {
        word: "affect", phone: "/əˈfekt/", meanings: [{ pos: "v.", meaning: "影响；感动" }]
    }, {
        word: "effect", phone: "/ɪˈfekt/", meanings: [{
            pos: "n.", meaning: "效果，影响"
        }]
    }, {
        word: "aggressive", phone: "/əˈɡresɪv/", meanings: [{
            pos: "adj.",
            meaning: "侵略的；有进取心的"
        }]
    }, {
        word: "alleviate", phone: "/əˈliːvieɪt/", meanings:
            [{ pos: "v.", meaning: "减轻，缓和" }]
    }, {
        word: "elevate", phone: "/ˈelɪveɪt/",
        meanings: [{ pos: "v.", meaning: "提升；举起" }]
    }, {
        word: "ambiguous", phone:
            "/æmˈbɪɡjuəs/", meanings: [{ pos: "adj.", meaning: "模棱两可的" }]
    }, {
        word:
            "ambitious", phone: "/æmˈbɪʃəs/", meanings: [{
                pos: "adj.", meaning:
                    "有抱负的，雄心勃勃的"
            }]
    }, {
        word: "anticipate", phone: "/ænˈtɪsɪpeɪt/", meanings: [{
            pos: "v.", meaning: "预料，预期"
        }]
    }, {
        word: "apparent", phone: "/əˈpærənt/",
        meanings: [{ pos: "adj.", meaning: "明显的，显而易见的" }]
    }, {
        word: "appreciate",
        phone: "/əˈpriːʃieɪt/", meanings: [{ pos: "v.", meaning: "欣赏；感激" }]
    }, {
        word:
            "arbitrary", phone: "/ˈɑːrbətreri/", meanings: [{
                pos: "adj.", meaning:
                    "随意的，武断的"
            }]
    }, {
        word: "brilliant", phone: "/ˈbrɪliənt/", meanings: [{
            pos:
                "adj.", meaning: "光辉的；卓越的"
        }]
    }, {
        word: "campaign", phone: "/kæmˈpeɪn/",
        meanings: [{ pos: "n.", meaning: "战役；竞选运动" }]
    }, {
        word: "champion", phone:
            "/ˈtʃæmpiən/", meanings: [{ pos: "n.", meaning: "冠军；拥护者" }]
    }, {
        word:
            "candidate", phone: "/ˈkændɪdət/", meanings: [{ pos: "n.", meaning: "候选人，求职者" }]
    }, {
        word: "capacity", phone: "/kəˈpæsəti/", meanings: [{
            pos: "n.", meaning:
                "容量；才能"
        }]
    }, {
        word: "capture", phone: "/ˈkæptʃər/", meanings: [{
            pos: "v.",
            meaning: "捕获；夺取"
        }]
    }, {
        word: "casual", phone: "/ˈkæʒuəl/", meanings: [{
            pos:
                "adj.", meaning: "偶然的；随便的"
        }]
    }, {
        word: "causal", phone: "/ˈkɔːzl/", meanings:
            [{ pos: "adj.", meaning: "因果关系的" }]
    }, {
        word: "challenge", phone:
            "/ˈtʃælɪndʒ/", meanings: [{ pos: "n./v.", meaning: "挑战；质疑" }]
    }, {
        word:
            "characteristic", phone: "/ˌkærəktəˈrɪstɪk/", meanings: [{
                pos: "adj./n.",
                meaning: "特有的；特征"
            }]
    }, {
        word: "collaborate", phone: "/kəˈlæbəreɪt/", meanings:
            [{ pos: "v.", meaning: "合作，协作" }]
    }, {
        word: "elaborate", phone: "/ɪˈlæbərət/",
        meanings: [{ pos: "adj./v.", meaning: "详尽的；精心制作" }]
    }, {
        word: "compromise",
        phone: "/ˈkɑːmprəmaɪz/", meanings: [{ pos: "n./v.", meaning: "妥协，和解" }]
    }, {
        word: "promise", phone: "/ˈprɑːmɪs/", meanings: [{
            pos: "n./v.", meaning:
                "允许，诺言"
        }]
    }, {
        word: "crucial", phone: "/ˈkruːʃl/", meanings: [{
            pos: "adj.",
            meaning: "决定性的，至关重要的"
        }]
    }, {
        word: "deficiency", phone: "/dɪˈfɪʃnsi/",
        meanings: [{ pos: "n.", meaning: "缺乏，不足" }]
    }, {
        word: "efficiency", phone:
            "/ɪˈfɪʃnsi/", meanings: [{ pos: "n.", meaning: "效率，功效" }]
    }, {
        word:
            "demonstrate", phone: "/ˈdemənstreɪt/", meanings: [{
                pos: "v.", meaning: "说明，演示"
            }]
    }, {
        word: "eliminate", phone: "/ɪˈlɪmɪneɪt/", meanings: [{
            pos: "v.",
            meaning: "消灭，消除"
        }]
    }, {
        word: "fascinate", phone: "/ˈfæsɪneɪt/", meanings: [{
            pos: "v.", meaning: "迷住，吸引"
        }]
    }, {
        word: "guarantee", phone: "/ˌɡærənˈtiː/",
        meanings: [{ pos: "n./v.", meaning: "保证，担保" }]
    }, {
        word: "mechanism", phone:
            "/ˈmekənɪzəm/", meanings: [{ pos: "n.", meaning: "机械装置；机制，机理" }]
    }, {
        word:
            "organic", phone: "/ɔːrˈɡænɪk/", meanings: [{ pos: "adj.", meaning: "有机的；器官的" }]
    }, {
        word: "organism", phone: "/ˈɔːrɡənɪzəm/", meanings: [{
            pos: "n.", meaning:
                "生物体，有机体"
        }]
    }];

/* ==========================================================================
   云端账号管理 (Supabase Cloud Account & Bilibili Toy Cloud Storage)
   ========================================================================== */
async function hashPassword(str) {
    if (!str) return '';
    try {
        if (window.crypto && window.crypto.subtle) {
            const enc = new TextEncoder();
            const data = enc.encode(str + '_vocab_pk_salt_2026');
            const hashBuffer = await crypto.subtle.digest('SHA-256', data);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        }
    } catch (e) { }
    return 'h_' + btoa(encodeURIComponent(str));
}

async function supabaseRegisterUser(arg1, arg2, arg3 = '') {
    if (_isToyNoSupabase()) {
        throw new Error('B 站 Toy 环境请使用 B 站快捷授权登录');
    }
    let username = '';
    let password = '';
    let avatarUrl = '';

    if (arg1 && typeof arg1 === 'object') {
        username = (arg1.username || '').trim();
        password = (arg1.password || '').trim();
        avatarUrl = arg1.avatar || arg1.avatar_url || arg1.avatarUrl || '';
    } else {
        username = (arg1 || '').trim();
        password = (arg2 || '').trim();
        avatarUrl = arg3 || '';
    }

    if (!username || !password) throw new Error('用户名和密码不能为空');

    const cleanName = username.trim();
    const deviceId = (typeof getDeviceId === 'function') ? getDeviceId() : 'dev_unknown';

    // 1. 检查云端：当前设备是否存在处于封禁状态的账号 (以云端实时数据为准)
    try {
        const { data: bannedDevAccounts } = await sbClient
            .from('user_accounts')
            .select('username, is_banned')
            .eq('device_id', deviceId)
            .eq('is_banned', true)
            .limit(1);

        if (bannedDevAccounts && bannedDevAccounts.length > 0) {
            if (typeof markDeviceBanned === 'function') {
                markDeviceBanned(bannedDevAccounts[0].username, deviceId);
            }
            throw new Error(`当前设备绑定的账号（${bannedDevAccounts[0].username}）已被管理员封禁，禁止注册新账号`);
        } else {
            // 云端该设备已无被封禁的账号（已解封），清理本地可能残留的封禁标记
            if (typeof unmarkDeviceBanned === 'function') {
                unmarkDeviceBanned();
            }
        }
    } catch (e) {
        if (e.message && e.message.includes('封禁')) throw e;
    }

    // 3. 检查设备注册限制：一个设备最多注册一个 Supabase 账号
    try {
        const { data: existingDevAccounts, error: devQueryErr } = await sbClient
            .from('user_accounts')
            .select('username')
            .eq('device_id', deviceId)
            .limit(1);

        if (!devQueryErr && existingDevAccounts && existingDevAccounts.length > 0) {
            const regName = existingDevAccounts[0].username;
            try {
                localStorage.setItem('vocab_registered_account', regName);
                localStorage.setItem('vocab_device_has_registered', 'true');
                SafeStorage.setItem('vocab_registered_account', regName);
                SafeStorage.setItem('vocab_device_has_registered', 'true');
            } catch (e) { }
            throw new Error(`当前设备已绑定注册过账号“${regName}”，一台设备仅限注册一个账号`);
        } else if (!devQueryErr && existingDevAccounts && existingDevAccounts.length === 0) {
            // 云端该设备无注册账号（说明之前的账号已被注销或删除），清理本地过期的绑定标记
            try {
                localStorage.removeItem('vocab_registered_account');
                localStorage.removeItem('vocab_device_has_registered');
                SafeStorage.removeItem('vocab_registered_account');
                SafeStorage.removeItem('vocab_device_has_registered');
            } catch (e) { }
        }
    } catch (e) {
        if (e.message && e.message.includes('一台设备')) throw e;
    }

    // 检查用户名是否已存在
    const { data: existing, error: checkErr } = await sbClient
        .from('user_accounts')
        .select('username')
        .eq('username', cleanName)
        .maybeSingle();

    if (checkErr && checkErr.code !== 'PGRST116') {
        console.warn('Check user error:', checkErr);
    }
    if (existing && existing.username) {
        throw new Error(`用户名“${cleanName}”已被注册，请更换其他用户名`);
    }

    const hashedPassword = await hashPassword(password);
    const initialUserData = {
        show_on_leaderboard: false,
        leaderboard_opt_in_prompted: false
    };
    const baseInsertRow = {
        username: cleanName,
        password: hashedPassword,
        avatar_url: avatarUrl || '',
        device_id: deviceId,
        is_banned: false,
        user_data: initialUserData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };
    let { data, error } = await sbClient
        .from('user_accounts')
        .insert([{ ...baseInsertRow, show_on_leaderboard: false }])
        .select()
        .single();

    if (error && error.message && error.message.includes('show_on_leaderboard')) {
        const fallbackRes = await sbClient
            .from('user_accounts')
            .insert([baseInsertRow])
            .select()
            .single();
        data = fallbackRes.data;
        error = fallbackRes.error;
    }

    if (error) {
        throw new Error(error.message || '注册失败，请稍后重试');
    }

    try {
        safeWriteJsonStorage(`vocab_leaderboard_pref_${cleanName}`, {
            showOnLeaderboard: false,
            prompted: false,
            updatedAt: Date.now()
        });
    } catch (e) { }

    // 注册成功，记录在本地设备绑定标记中
    try {
        localStorage.setItem('vocab_registered_account', cleanName);
        localStorage.setItem('vocab_device_has_registered', 'true');
    } catch (e) { }

    return data;
}

async function supabaseLoginUser(arg1, arg2) {
    if (_isToyNoSupabase()) {
        throw new Error('B 站 Toy 环境请使用 B 站快捷授权登录');
    }
    let username = '';
    let password = '';

    if (arg1 && typeof arg1 === 'object') {
        username = (arg1.username || '').trim();
        password = (arg1.password || '').trim();
    } else {
        username = (arg1 || '').trim();
        password = (arg2 || '').trim();
    }

    if (!username || !password) throw new Error('请输入用户名和密码');

    const cleanName = username.trim();
    const hashedPassword = await hashPassword(password);

    const { data, error } = await sbClient
        .from('user_accounts')
        .select('*')
        .eq('username', cleanName)
        .eq('password', hashedPassword)
        .maybeSingle();

    if (error) {
        throw new Error(error.message || '登录异常，请稍后重试');
    }
    if (!data) {
        throw new Error('用户名或密码错误，请重试');
    }

    // 检查账号是否被封禁
    if (data.is_banned) {
        if (typeof markDeviceBanned === 'function') {
            markDeviceBanned(cleanName, data.device_id);
        }
        throw new Error(`账号“${cleanName}”已被管理员封禁，禁止登录！`);
    } else {
        // 账号正常可用（未被封禁或已被解封）：清除可能残留的本地设备封禁标记
        if (typeof unmarkDeviceBanned === 'function') {
            unmarkDeviceBanned(cleanName);
        }
    }

    // 自动补全设备绑定 (老账号初次登录时无 device_id)
    const currentDevId = (typeof getDeviceId === 'function') ? getDeviceId() : null;
    if (currentDevId && !data.device_id) {
        sbClient.from('user_accounts').update({ device_id: currentDevId }).eq('username', cleanName).then(() => { }).catch(() => { });
        data.device_id = currentDevId;
    }

    setUserAiTranslateAccess(cleanName, Boolean(data.ai_pro_enabled && !data.is_banned));

    return data;
}

async function supabaseLoginWithHash(username, hashedPassword) {
    if (_isToyNoSupabase()) {
        throw new Error('B 站 Toy 环境请使用 B 站快捷授权登录');
    }
    if (!username || !hashedPassword) throw new Error('缺少快速登录凭证');
    const cleanName = username.trim();
    const { data, error } = await sbClient
        .from('user_accounts')
        .select('*')
        .eq('username', cleanName)
        .eq('password', hashedPassword)
        .maybeSingle();

    if (error || !data) {
        throw new Error('登录凭证已失效，请重新输入密码');
    }

    // 检查账号是否被封禁
    if (data.is_banned) {
        if (typeof markDeviceBanned === 'function') {
            markDeviceBanned(cleanName, data.device_id);
        }
        throw new Error(`账号“${cleanName}”已被管理员封禁，禁止登录！`);
    } else {
        // 账号正常可用（未被封禁或已被解封）：清除可能残留的本地设备封禁标记
        if (typeof unmarkDeviceBanned === 'function') {
            unmarkDeviceBanned(cleanName);
        }
    }

    // 自动补全设备绑定
    const currentDevId = (typeof getDeviceId === 'function') ? getDeviceId() : null;
    if (currentDevId && !data.device_id) {
        sbClient.from('user_accounts').update({ device_id: currentDevId }).eq('username', cleanName).then(() => { }).catch(() => { });
        data.device_id = currentDevId;
    }

    setUserAiTranslateAccess(cleanName, Boolean(data.ai_pro_enabled && !data.is_banned));

    return data;
}

async function supabaseVerifyAccountStatus(username) {
    if (_isToyNoSupabase()) {
        return { exists: true, isBanned: false, toyNoSupabase: true };
    }
    if (!username || username.startsWith('游客')) {
        return { exists: false, isBanned: false, isGuest: true };
    }
    const cleanName = username.trim();
    try {
        const { data, error } = await sbClient
            .from('user_accounts')
            .select('username, is_banned, device_id')
            .eq('username', cleanName)
            .maybeSingle();

        if (error) {
            console.warn('[Supabase] verifyAccountStatus error:', error);
            // 网络异常或服务离线，返回 networkError 标记，避免在网络差时误踢下线或误删本地数据
            return { exists: true, isBanned: false, networkError: true, error };
        }

        if (!data) {
            // 明确表示该账号在云端已被删除或不存在
            return { exists: false, isBanned: false, user: null };
        }

        const isBanned = Boolean(data.is_banned);
        return { exists: true, isBanned, deviceId: data.device_id, user: data };
    } catch (e) {
        console.warn('[Supabase] verifyAccountStatus exception:', e);
        return { exists: true, isBanned: false, networkError: true, error: e };
    }
}
window.supabaseVerifyAccountStatus = supabaseVerifyAccountStatus;

async function supabaseUpdateUsername(oldUsername, newUsername) {
    if (_isToyNoSupabase()) {
        throw new Error('B 站 Toy 环境不支持修改云端用户名');
    }
    if (!oldUsername || !newUsername) throw new Error('用户名不能为空');
    const cleanNew = newUsername.trim();
    if (oldUsername === cleanNew) return;

    // 检查新用户名是否已被占用
    const { data: existing } = await sbClient
        .from('user_accounts')
        .select('username')
        .eq('username', cleanNew)
        .maybeSingle();

    if (existing && existing.username) {
        throw new Error(`用户名“${cleanNew}”已被占用`);
    }

    const { error } = await sbClient
        .from('user_accounts')
        .update({ username: cleanNew, updated_at: new Date().toISOString() })
        .eq('username', oldUsername);

    if (error) throw new Error(error.message || '修改用户名失败');

    // 级联同步更新 daily_wordle_records 历史记录中的 username
    try {
        await sbClient
            .from('daily_wordle_records')
            .update({ username: cleanNew })
            .eq('username', oldUsername);
    } catch (e) {
        console.warn('Failed to cascade update daily_wordle_records:', e);
    }
}

async function supabaseUpdatePassword(username, oldPassword, newPassword) {
    if (_isToyNoSupabase()) {
        throw new Error('B 站 Toy 环境不支持修改密码');
    }
    if (!username || !oldPassword || !newPassword) throw new Error('请完整填写新旧密码');
    const hashedOld = await hashPassword(oldPassword);
    const hashedNew = await hashPassword(newPassword);

    const { data: user, error: verifyErr } = await sbClient
        .from('user_accounts')
        .select('username')
        .eq('username', username)
        .eq('password', hashedOld)
        .maybeSingle();

    if (verifyErr || !user) {
        throw new Error('旧密码错误，无法修改密码');
    }

    const { error } = await sbClient
        .from('user_accounts')
        .update({ password: hashedNew, updated_at: new Date().toISOString() })
        .eq('username', username);

    if (error) throw new Error(error.message || '修改密码失败');

    // 同步更新本地已保存账号的密码哈希，保证 AI 翻译等云端身份校验持续有效
    try {
        if (typeof SafeStorage !== 'undefined' && SafeStorage.getItem) {
            const raw = SafeStorage.getItem('vocab_device_accounts');
            const list = raw ? JSON.parse(raw) : [];
            if (Array.isArray(list)) {
                let changed = false;
                list.forEach(acc => {
                    if (acc && acc.username === username && acc.type !== 'bilibili') {
                        acc.hashedPassword = hashedNew;
                        changed = true;
                    }
                });
                if (changed) {
                    SafeStorage.setItem('vocab_device_accounts', JSON.stringify(list));
                }
            }
            if (typeof window !== 'undefined' && window.currentUserProfile && window.currentUserProfile.username === username) {
                window.currentUserProfile.authHash = hashedNew;
                SafeStorage.setItem('vocab_auth_session', JSON.stringify(window.currentUserProfile));
            } else {
                const rawSess = SafeStorage.getItem('vocab_auth_session');
                if (rawSess) {
                    const sess = JSON.parse(rawSess);
                    if (sess && sess.username === username && sess.type !== 'bilibili') {
                        sess.authHash = hashedNew;
                        SafeStorage.setItem('vocab_auth_session', JSON.stringify(sess));
                    }
                }
            }
        }
    } catch (e) { }
}

function getSavedCloudPasswordHash(username) {
    const cleanName = String(username || '').trim();
    if (!cleanName || cleanName.startsWith('游客')) return '';
    try {
        // 1. 当前内存登录态
        if (typeof window !== 'undefined' && window.currentUserProfile && window.currentUserProfile.username === cleanName) {
            const memHash = window.currentUserProfile.authHash || window.currentUserProfile.hashedPassword || '';
            if (memHash && typeof memHash === 'string' && memHash.length <= 128) return memHash;
        }
        // 2. Cookie / Storage 冗余的 vocab_auth_session
        const rawSess = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
            ? SafeStorage.getItem('vocab_auth_session')
            : (typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('vocab_auth_session') : '');
        if (rawSess) {
            const sess = JSON.parse(rawSess);
            if (sess && sess.username === cleanName && sess.type !== 'bilibili') {
                const sHash = sess.authHash || sess.hashedPassword || '';
                if (sHash && typeof sHash === 'string' && sHash.length <= 128) return sHash;
            }
        }
        // 3. vocab_device_accounts（兼容 SafeStorage 与原生 localStorage）
        const rawSources = [];
        if (typeof SafeStorage !== 'undefined' && SafeStorage.getItem) {
            const s = SafeStorage.getItem('vocab_device_accounts');
            if (s) rawSources.push(s);
        }
        if (typeof window !== 'undefined' && window.localStorage) {
            const ls = window.localStorage.getItem('vocab_device_accounts');
            if (ls && !rawSources.includes(ls)) rawSources.push(ls);
        }
        for (const raw of rawSources) {
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
                const match = list.find(a => a && a.username === cleanName && a.type !== 'bilibili' && a.hashedPassword);
                if (match && typeof match.hashedPassword === 'string') return match.hashedPassword;
            }
        }
    } catch (e) { }
    return '';
}
if (typeof window !== 'undefined') {
    window.getSavedCloudPasswordHash = getSavedCloudPasswordHash;
}

async function supabaseDeleteAccount(username, password = null) {
    if (_isToyNoSupabase()) {
        if (typeof window !== 'undefined' && window.toy && typeof window.toy.removeCloudStorage === 'function') {
            try {
                if (typeof window.toy.isSupport === 'function') {
                    const ok = await window.toy.isSupport('removeCloudStorage').catch(() => false);
                    if (!ok) return;
                }
                const keysToDel = ['rw_meta', 'rw_stats', 'rw_cfg', 'rw_coin', 'rw_act'];
                for (let i = 0; i < 8; i++) keysToDel.push(`rw_mis_${i}`);
                for (let i = 0; i < 4; i++) keysToDel.push(`rw_items_${i}`);
                for (let i = 0; i < 4; i++) keysToDel.push(`rw_logs_${i}`);
                for (let i = 0; i < 2; i++) keysToDel.push(`rw_wordle_${i}`);
                for (let i = 0; i < 8; i++) keysToDel.push(`rw_mast_${i}`);
                for (let i = 0; i < 20; i++) keysToDel.push(`rw_ebb_${i}`);
                await window.toy.removeCloudStorage(keysToDel);
            } catch (e) { }
        }
        return;
    }
    if (!username) throw new Error('用户名不能为空');
    if (password) {
        const hashedOld = await hashPassword(password);
        const { data: user, error: verifyErr } = await sbClient
            .from('user_accounts')
            .select('username')
            .eq('username', username)
            .eq('password', hashedOld)
            .maybeSingle();
        if (verifyErr || !user) {
            throw new Error('密码错误，无法注销账号');
        }
    }

    // 1. 清除邮件状态记录 (user_mail_status)
    try {
        await sbClient
            .from('user_mail_status')
            .delete()
            .eq('username', username);
    } catch (e) {
        console.warn('[Supabase] 清理 user_mail_status 异常:', e);
    }

    // 2. 清除用户道具 (user_items)
    try {
        await sbClient
            .from('user_items')
            .delete()
            .eq('username', username);
    } catch (e) {
        console.warn('[Supabase] 清理 user_items 异常:', e);
    }

    // 2.5 清除用户词币钱包、签到记录与商店订单
    try {
        if (typeof sbClient.rpc === 'function') {
            await sbClient.rpc('delete_user_economy_data', { p_username: username });
        }
    } catch (e) {
        console.warn('[Supabase] 清理词币与签到记录异常:', e);
    }

    // 3. 清除对战房间 (rooms)
    try {
        await sbClient
            .from('rooms')
            .delete()
            .eq('host', username);

        let roomCode = '';
        if (typeof getUserRoomCode === 'function') {
            roomCode = getUserRoomCode(username);
        } else {
            let hash = 5381;
            for (let i = 0; i < username.length; i++) {
                hash = ((hash << 5) + hash) + username.charCodeAt(i);
                hash |= 0;
            }
            roomCode = Math.abs(hash).toString(36).toUpperCase().padStart(6, '0').slice(-6);
        }
        if (roomCode) {
            await sbClient
                .from('rooms')
                .delete()
                .in('code', [roomCode, `ONL_${roomCode}`, `USR_${roomCode}`]);
        }
    } catch (e) {
        console.warn('[Supabase] 清理 rooms 异常:', e);
    }

    // 4. 清除 Wordle 排行榜与打卡记录 (daily_wordle_records)
    try {
        await sbClient
            .from('daily_wordle_records')
            .delete()
            .eq('username', username);
    } catch (e) {
        console.warn('[Supabase] 清理 daily_wordle_records 异常:', e);
    }

    // 5. 删除账号主体记录 (user_accounts)
    const { error } = await sbClient
        .from('user_accounts')
        .delete()
        .eq('username', username);
    if (error) throw new Error(error.message || '删除账号失败');
}
window.supabaseDeleteAccount = supabaseDeleteAccount;

async function supabaseUpdateAvatar(username, avatarUrl) {
    if (_isToyNoSupabase()) return;
    if (!username) return;
    const { error } = await sbClient
        .from('user_accounts')
        .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
        .eq('username', username);
    if (error) console.warn('[Supabase] Failed to update avatar:', error);
}

async function supabaseSyncUserData(username, userData) {
    if (!username) return;
    return syncAllUserDataToCloud(username);
}

function getCloudBooksMasterySummary() {
    const summary = {};
    try {
        const books = (typeof BookManager !== 'undefined' && BookManager.availableBooks) ? BookManager.availableBooks : [];
        books.forEach(b => {
            if (b && !String(b.id).startsWith('custom_') && b.id !== 'builtin_default') {
                if (typeof EbbinghausEngine !== 'undefined') {
                    const prog = EbbinghausEngine.getBookProgress(b.id, b.words);
                    summary[b.id] = {
                        name: b.name || b.id,
                        mastered: prog.mastered || 0,
                        learned: prog.learned || 0,
                        total: prog.total || b.count || 0,
                        percent: prog.progressPercent || 0
                    };
                }
            }
        });
    } catch (e) { }
    return summary;
}

// 标记账号在本会话是否已完成至少一次云端拉取恢复，防止未拉取完成前的冷启动本地空数据覆盖云端
if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
if (!window._cloudRestoreInFlight) window._cloudRestoreInFlight = {};

function safeParseJsonStorage(key, fallback = null) {
    try {
        let raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
            ? SafeStorage.getItem(key)
            : null;
        if (!raw && typeof localStorage !== 'undefined') {
            raw = localStorage.getItem(key);
        }
        return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
        return fallback;
    }
}

function safeWriteJsonStorage(key, val) {
    try {
        const str = JSON.stringify(val);
        if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
            SafeStorage.setItem(key, str);
        }
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(key, str);
        }
        return true;
    } catch (e) {
        return false;
    }
}

function normalizeSyncWordKey(word) {
    return String(word || '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function mergeEbbinghausMaps(localMap, cloudMap) {
    const merged = { ...(cloudMap && typeof cloudMap === 'object' ? cloudMap : {}) };
    const loc = (localMap && typeof localMap === 'object') ? localMap : {};
    Object.keys(loc).forEach(k => {
        const locRec = loc[k];
        if (!locRec || typeof locRec !== 'object') return;
        const cldRec = merged[k];
        if (!cldRec || typeof cldRec !== 'object') {
            merged[k] = locRec;
            return;
        }
        const lTime = Number(locRec.lastPracticed || 0);
        const cTime = Number(cldRec.lastPracticed || 0);
        if (lTime > cTime) {
            merged[k] = locRec;
        } else if (lTime === cTime && Number(locRec.stage || 0) >= Number(cldRec.stage || 0)) {
            merged[k] = locRec;
        }
    });
    return merged;
}

function computeCloudPayloadHash(hashPayload) {
    try {
        const str = JSON.stringify(hashPayload);
        let h = 0;
        for (let i = 0; i < str.length; i++) {
            h = ((h << 5) - h) + str.charCodeAt(i);
            h |= 0;
        }
        return (h >>> 0).toString(16) + '_' + str.length;
    } catch (e) {
        return null;
    }
}

// 从 Supabase 云端拉取并与本地数据进行安全双向合并（B 站 Toy 端自动走 Toy 原生云存档）
async function pullAndMergeUserDataFromCloud(targetUsername = null, options = {}) {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) {
        return { success: false, offline: true };
    }
    const u = targetUsername || (typeof currentUser !== 'undefined' ? currentUser : null);
    if (!u || u.startsWith('游客')) return { success: false, guest: true };
    if (typeof LevelManager !== 'undefined' && LevelManager.isGuestUser(u)) return { success: false, guest: true };
    if (typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.type === 'local') {
        return { success: false, local: true };
    }
    if (_isToyNoSupabase()) {
        return toyPullAndMergeUserDataFromCloud(u, options);
    }
    if (typeof supabaseFetchUserData !== 'function') {
        return { success: false, error: 'supabaseFetchUserData unavailable' };
    }

    if (window._cloudRestoreInFlight[u]) {
        return window._cloudRestoreInFlight[u];
    }

    const job = (async () => {
        try {
            const cloudUser = await supabaseFetchUserData(u);
            if (!cloudUser) {
                return { success: false, notFound: true };
            }
            const mergeRes = restoreUserDataFromCloud(cloudUser, options);
            if (cloudUser.avatar_url && typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.username === u && cloudUser.avatar_url !== currentUserProfile.avatar) {
                currentUserProfile.avatar = cloudUser.avatar_url;
                try {
                    SafeStorage.setItem('vocab_auth_session', JSON.stringify(currentUserProfile));
                    SafeStorage.setItem(`vocab_user_avatar_${u}`, cloudUser.avatar_url);
                } catch (e) { }
                if (typeof updateHub === 'function') {
                    try { updateHub(); } catch (e) { }
                }
            }
            return { success: true, user: cloudUser, ...(mergeRes || {}) };
        } catch (e) {
            console.warn('[Supabase] pullAndMergeUserDataFromCloud failed:', e);
            return { success: false, error: e };
        } finally {
            delete window._cloudRestoreInFlight[u];
        }
    })();

    window._cloudRestoreInFlight[u] = job;
    return job;
}

// 全量同步用户学习数据、等级与统计至 Supabase 云端（B 站 Toy 端自动走 Toy 原生云存档）
async function syncAllUserDataToCloud(targetUsername = null, options = {}) {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) {
        return { success: true, offline: true };
    }
    const u = targetUsername || (typeof currentUser !== 'undefined' ? currentUser : null);
    if (!u) return { success: false, reason: 'no_user' };
    if (typeof LevelManager !== 'undefined' && LevelManager.isGuestUser(u)) return { success: false, guest: true, reason: 'guest' };
    if (u.startsWith('游客_') || u.startsWith('游客')) return { success: false, guest: true, reason: 'guest' };
    if (typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.type === 'local') return { success: true, local: true };
    if (_isToyNoSupabase()) {
        return toySyncAllUserDataToCloud(u, options);
    }

    // 检查是否为已登录用户 (支持云端账号与 B 站账号，本地账号不上传云端)
    const isRegisteredUser = (typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.isLoggedIn && currentUserProfile.username === u && (currentUserProfile.type === 'cloud' || currentUserProfile.type === 'bilibili'));
    if (!isRegisteredUser) return { success: false, reason: 'not_registered' };

    // 检查自动同步设置：关闭自动同步后，非强制手动同步 (force) 不执行后台上传，但保留待同步标记以便用户手动点击同步
    const autoSyncAllowed = (typeof isAutoSyncEnabled === 'function')
        ? isAutoSyncEnabled()
        : (localStorage.getItem('vocab_auto_sync_enabled') !== 'false');
    if (!options.force && !autoSyncAllowed) {
        if (!options.fromSyncManager && typeof currentUser !== 'undefined' && currentUser === u && window.SyncManager && typeof window.SyncManager.markPending === 'function') {
            window.SyncManager.markPending('direct_sync_pending');
        }
        return { success: true, skipped: true, reason: 'auto_sync_disabled' };
    }

    // 若尚未完成一次云端拉取合并，keepalive 离开前不盲目覆盖云端；普通上传先执行拉取合并
    if (!window._cloudRestoreDone[u]) {
        if (options.keepalive) {
            return { success: true, skipped: true, reason: 'restore_pending' };
        }
        if (!options.skipPrePull) {
            await pullAndMergeUserDataFromCloud(u, { keepLocalConfigs: !autoSyncAllowed || Boolean(options.force) });
        }
    }

    let stats = null;
    try {
        if (typeof userStats !== 'undefined' && currentUser === u && userStats) {
            stats = userStats;
        } else {
            stats = safeParseJsonStorage(`vocab_stats_${u}`, null);
        }
    } catch (e) { }

    const ebbinghaus = safeParseJsonStorage(`vocab_ebbinghaus_db_${u}`, null);
    const daily_logs = safeParseJsonStorage(`vocab_daily_logs_${u}`, null);
    let mastered_words = safeParseJsonStorage(`vocab_mastered_words_${u}`, null);
    try {
        const rawLsMastered = typeof localStorage !== 'undefined' ? localStorage.getItem(`vocab_mastered_words_${u}`) : null;
        if (rawLsMastered) {
            const parsedLs = JSON.parse(rawLsMastered);
            if (Array.isArray(parsedLs) && (!Array.isArray(mastered_words) || (parsedLs.length > 0 && mastered_words.length === 0))) {
                mastered_words = parsedLs;
                safeWriteJsonStorage(`vocab_mastered_words_${u}`, parsedLs);
            }
        }
    } catch (e) { }
    const mastered_removed = safeParseJsonStorage(`vocab_mastered_removed_${u}`, null);
    const wordle_history = safeParseJsonStorage(`vocab_wordle_history_${u}`, null);
    const shici_progress = safeParseJsonStorage(`shici_progress_${u}`, null) || safeParseJsonStorage(`vocab_shici_progress_${u}`, null);
    const shici_ebbinghaus = safeParseJsonStorage(`shici_ebbinghaus_db_${u}`, null);
    const shici_config = safeParseJsonStorage(`shici_config_${u}`, null);
    const single_selected_books = safeParseJsonStorage(`vocab_single_selected_books_${u}`, null) || safeParseJsonStorage('single_vocab_books', null);
    const single_config = safeParseJsonStorage('vocab_single_config', null);
    const dictation_config = safeParseJsonStorage('vocab_dictation_config', null);
    const ai_duel_config = safeParseJsonStorage('vocab_ai_duel_config', null);
    const local_duel_config = safeParseJsonStorage('vocab_local_duel_config', null);
    const room_preset = safeParseJsonStorage(`vocab_room_preset_${u}`, null);
    const riddle_history = safeParseJsonStorage(`vocab_riddle_daily_history_${u}`, null);
    const lb_pref = safeParseJsonStorage(`vocab_leaderboard_pref_${u}`, null);
    const activity_records = safeParseJsonStorage(`vocab_activity_records_${u}`, null);

    let levelData = null;
    let rankData = null;
    if (typeof LevelManager !== 'undefined') {
        levelData = LevelManager.getLevelData(u);
        rankData = LevelManager.getUserRankData(u);
    }

    const isBiliAccount = Boolean(currentUserProfile && currentUserProfile.username === u && currentUserProfile.type === 'bilibili');
    const cloudMastery = getCloudBooksMasterySummary();
    const mistakesCount = Object.keys((stats && stats.mistakes) || {}).length;
    const accuracyPercent = (stats && stats.total > 0) ? Math.round(((stats.correct || 0) / stats.total) * 100) : 0;

    const payload = {
        stats: stats || {},
        total_answered: (stats && stats.total) || 0,
        correct_count: (stats && stats.correct) || 0,
        accuracy_percent: accuracyPercent,
        mistakes_count: mistakesCount,
        cloud_books_mastery: cloudMastery,
        rank_data: rankData ? {
            rank: rankData.rank,
            rating: rankData.rating,
            highestRank: Math.max(rankData.rank || 1, parseInt(rankData.highestRank, 10) || 1),
            isPromotionReady: rankData.isPromotionReady,
            battles: rankData.battles
        } : { rank: 1, rating: 0, highestRank: 1, isPromotionReady: false, battles: {} },
        account_type: isBiliAccount ? 'bilibili' : 'cloud',
        isBili: isBiliAccount,
        ebbinghaus: ebbinghaus || {},
        daily_logs: daily_logs || {},
        mastered_words: Array.isArray(mastered_words) ? mastered_words : [],
        mastered_removed: (mastered_removed && typeof mastered_removed === 'object') ? mastered_removed : {},
        wordle_history: wordle_history || {},
        shici_progress: shici_progress || {},
        shici_ebbinghaus: shici_ebbinghaus || {},
        shici_config: shici_config || null,
        single_selected_books: Array.isArray(single_selected_books) ? single_selected_books : null,
        single_config: single_config || null,
        dictation_config: dictation_config || null,
        ai_duel_config: ai_duel_config || null,
        local_duel_config: local_duel_config || null,
        room_preset: room_preset || null,
        riddle_history: riddle_history || null,
        activity_records: (activity_records && typeof activity_records === 'object') ? activity_records : {},
        show_on_leaderboard: (lb_pref && typeof lb_pref.showOnLeaderboard === 'boolean') ? lb_pref.showOnLeaderboard : undefined,
        leaderboard_opt_in_prompted: (lb_pref && typeof lb_pref.prompted === 'boolean') ? lb_pref.prompted : undefined,
        exp_level: levelData ? levelData.level : 1,
        exp_score: levelData ? levelData.score : 0,
        level: rankData ? rankData.rank : 1,
        score: rankData ? rankData.rating : 0,
        updated_at: new Date().toISOString()
    };

    // 计算核心学习数据指纹，避免数据无变动时频繁全量上传浪费流量
    const hashPayload = {
        stats: payload.stats,
        cloudMastery: payload.cloud_books_mastery,
        rank: payload.rank_data,
        ebbinghaus: payload.ebbinghaus,
        daily_logs: payload.daily_logs,
        mastered_words: payload.mastered_words,
        mastered_removed: payload.mastered_removed,
        wordle_history: payload.wordle_history,
        shici_progress: payload.shici_progress,
        shici_ebbinghaus: payload.shici_ebbinghaus,
        shici_config: payload.shici_config,
        single_selected_books: payload.single_selected_books,
        single_config: payload.single_config,
        dictation_config: payload.dictation_config,
        ai_duel_config: payload.ai_duel_config,
        local_duel_config: payload.local_duel_config,
        room_preset: payload.room_preset,
        riddle_history: payload.riddle_history,
        activity_records: payload.activity_records,
        show_on_leaderboard: payload.show_on_leaderboard,
        leaderboard_opt_in_prompted: payload.leaderboard_opt_in_prompted,
        level: payload.level,
        score: payload.score
    };
    const currentHash = computeCloudPayloadHash(hashPayload);

    if (!window._lastCloudSyncHash) window._lastCloudSyncHash = {};
    if (!options.force && currentHash && window._lastCloudSyncHash[u] === currentHash) {
        // 数据未发生实际变动，安全跳过重复上传
        return { success: true, skipped: true, reason: 'data_unchanged' };
    }

    const updateObj = {
        user_data: payload,
        level: payload.level,
        updated_at: payload.updated_at
    };
    if (typeof payload.show_on_leaderboard === 'boolean') {
        updateObj.show_on_leaderboard = payload.show_on_leaderboard;
    }

    if (options.keepalive && typeof fetch === 'function') {
        try {
            const keepaliveBody = {
                user_data: payload,
                level: payload.level,
                updated_at: payload.updated_at
            };
            fetch(`${SUPABASE_URL}/rest/v1/user_accounts?username=eq.${encodeURIComponent(u)}`, {
                method: 'PATCH',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify(keepaliveBody),
                keepalive: true
            }).catch(() => { });
            if (currentHash) window._lastCloudSyncHash[u] = currentHash;
            return { success: true };
        } catch (e) { }
    }

    if (typeof sbClient !== 'undefined' && sbClient) {
        try {
            let updateError = null;
            let updatedRows = null;
            const shouldToast = (options && options.silent === false) || (options && options.showToastOnFail);

            // 更新已存在用户的全量数据 (使用 update 避免触发 password NOT NULL 检查，并 select 校验 RLS/行是否存在)
            const { data, error } = await sbClient
                .from('user_accounts')
                .update(updateObj)
                .eq('username', u)
                .select('username');
            updatedRows = data;

            if (error) {
                if (error.message && (error.message.includes('level') || error.message.includes('show_on_leaderboard'))) {
                    const fallbackUpdate = {
                        user_data: payload,
                        updated_at: payload.updated_at
                    };
                    if (!error.message.includes('level')) {
                        fallbackUpdate.level = payload.level;
                    }
                    const { data: d2, error: err2 } = await sbClient
                        .from('user_accounts')
                        .update(fallbackUpdate)
                        .eq('username', u)
                        .select('username');
                    updatedRows = d2;
                    if (err2) updateError = err2;
                } else {
                    updateError = error;
                }
            }

            if (!updateError && (!updatedRows || updatedRows.length === 0)) {
                updateError = { message: '云端未更新任何行，请检查 user_accounts 表 RLS UPDATE 策略或账号是否存在' };
            }

            if (updateError) {
                console.warn('[Supabase] syncAllUserDataToCloud error:', updateError);
                if (shouldToast && typeof showToast === 'function') {
                    showToast('数据同步失败，请检查网络');
                }
                return { success: false, error: updateError };
            }

            // 同步今日 Wordle 记录到 daily_wordle_records 专用表，确保 username 与当前真实用户名同步
            try {
                const todayStr = (new Date()).toISOString().slice(0, 10);
                if (payload.wordle_history && payload.wordle_history[todayStr]) {
                    const todayRec = payload.wordle_history[todayStr];
                    await sbClient.from('daily_wordle_records').upsert({
                        date: todayStr,
                        username: u,
                        is_won: !!todayRec.isWon,
                        attempts: todayRec.attempts || (todayRec.attemptDetails ? todayRec.attemptDetails.length : 0) || 1,
                        time_spent: todayRec.timeSpent || 0
                    }, { onConflict: 'date,username' });
                }
            } catch (wordleSyncErr) {
                console.warn('[Wordle] daily_wordle_records sync warning:', wordleSyncErr);
            }

            if (currentHash) { window._lastCloudSyncHash[u] = currentHash; }
            window.lastCloudSyncTimestamp = Date.now();
            if (typeof updateSyncButtonStatus === 'function') {
                updateSyncButtonStatus(true);
            }
            return { success: true };
        } catch (e) {
            console.warn('[Supabase] syncAllUserDataToCloud exception:', e);
            const shouldToast = (options && options.silent === false) || (options && options.showToastOnFail);
            if (shouldToast && typeof showToast === 'function') {
                showToast('数据同步失败，请检查网络');
            }
            return { success: false, error: e };
        }
    }
    return { success: false, error: 'No Supabase client' };
}

function mergeStatsObjects(localStats, cloudStats) {
    if (!cloudStats || typeof cloudStats !== 'object') return localStats || null;
    if (!localStats || typeof localStats !== 'object') return { ...cloudStats };
    const locTotal = Number(localStats.total || 0);
    const cldTotal = Number(cloudStats.total || 0);
    const base = (locTotal > cldTotal || (locTotal === cldTotal && Number(localStats.correct || 0) > Number(cloudStats.correct || 0)))
        ? { ...localStats }
        : { ...cloudStats };
    base.bestStreak = Math.max(Number(localStats.bestStreak || 0), Number(cloudStats.bestStreak || 0));
    base.streak = Math.max(Number(localStats.streak || 0), Number(cloudStats.streak || 0));
    base.learnedWords = Math.max(Number(localStats.learnedWords || 0), Number(cloudStats.learnedWords || 0));
    if (localStats.mistakes || cloudStats.mistakes) {
        base.mistakes = { ...(localStats.mistakes || {}), ...(cloudStats.mistakes || {}) };
    }
    return base;
}

function mergeRankObjects(localRank, cloudRank) {
    if (!cloudRank || typeof cloudRank !== 'object') return localRank || null;
    if (!localRank || typeof localRank !== 'object') return { ...cloudRank };
    const locBattles = Number((localRank.battles && localRank.battles.total) || 0);
    const cldBattles = Number((cloudRank.battles && cloudRank.battles.total) || 0);
    if (locBattles > cldBattles) return { ...localRank };
    if (cldBattles > locBattles) return { ...cloudRank };
    const locScore = Number(localRank.rank || 1) * 1000 + Number(localRank.rating || 0);
    const cldScore = Number(cloudRank.rank || 1) * 1000 + Number(cloudRank.rating || 0);
    return (locScore > cldScore) ? { ...localRank } : { ...cloudRank };
}

function mergeMasteredRemovedMaps(localRemoved, cloudRemoved) {
    const merged = {};
    const addMap = (src) => {
        if (!src || typeof src !== 'object') return;
        Object.keys(src).forEach(k => {
            const norm = normalizeSyncWordKey(k);
            const ts = Number(src[k] || 0);
            if (!norm || !ts) return;
            if (!merged[norm] || ts > merged[norm]) {
                merged[norm] = ts;
            }
        });
    };
    addMap(cloudRemoved);
    addMap(localRemoved);
    return merged;
}

function mergeMasteredWordLists(localList, cloudList, removedMap = null) {
    const byKey = new Map();
    const removed = (removedMap && typeof removedMap === 'object') ? removedMap : {};
    const pushItem = (item) => {
        if (!item) return;
        let cleanWord = '';
        let phone = '';
        let meaning = '';
        let markedAt = 0;
        if (typeof item === 'string') {
            cleanWord = item.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
        } else if (typeof item === 'object') {
            cleanWord = String(item.word || '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
            phone = item.phone || '';
            meaning = item.meaning || '';
            markedAt = Number(item.markedAt || 0);
        } else {
            return;
        }
        if (!cleanWord) return;
        const norm = normalizeSyncWordKey(cleanWord);
        if (!norm) return;
        const removedTs = Number(removed[norm] || 0);
        if (removedTs > 0 && markedAt <= removedTs) {
            return;
        }
        const existing = byKey.get(norm);
        if (!existing) {
            byKey.set(norm, {
                word: cleanWord,
                phone: phone,
                meaning: meaning,
                markedAt: markedAt || Date.now()
            });
        } else {
            byKey.set(norm, {
                word: cleanWord || existing.word,
                phone: phone || existing.phone || '',
                meaning: meaning || existing.meaning || '',
                markedAt: Math.max(markedAt || 0, existing.markedAt || 0) || Date.now()
            });
        }
    };
    (Array.isArray(cloudList) ? cloudList : []).forEach(pushItem);
    (Array.isArray(localList) ? localList : []).forEach(pushItem);
    return Array.from(byKey.values());
}

function mergeWordleHistoryMaps(localHist, cloudHist) {
    const merged = { ...(localHist && typeof localHist === 'object' ? localHist : {}) };
    const cld = (cloudHist && typeof cloudHist === 'object') ? cloudHist : {};
    Object.keys(cld).forEach(dateKey => {
        const cEntry = cld[dateKey];
        const lEntry = merged[dateKey];
        if (!lEntry || typeof lEntry !== 'object') {
            merged[dateKey] = cEntry;
        } else if (cEntry && typeof cEntry === 'object') {
            const cWon = !!cEntry.isWon;
            const lWon = !!lEntry.isWon;
            const cAtt = Number(cEntry.attempts || (cEntry.attemptDetails ? cEntry.attemptDetails.length : 0) || 0);
            const lAtt = Number(lEntry.attempts || (lEntry.attemptDetails ? lEntry.attemptDetails.length : 0) || 0);
            if ((cWon && !lWon) || (cWon === lWon && cAtt >= lAtt)) {
                merged[dateKey] = cEntry;
            }
        }
    });
    return merged;
}

function mergeDailyLogsMaps(localLogs, cloudLogs) {
    const mergedLogs = { ...(cloudLogs && typeof cloudLogs === 'object' ? cloudLogs : {}) };
    const loc = (localLogs && typeof localLogs === 'object') ? localLogs : {};
    Object.keys(loc).forEach(dateKey => {
        const locDay = loc[dateKey];
        const cldDay = mergedLogs[dateKey];
        if (!locDay || typeof locDay !== 'object') return;
        if (!cldDay || typeof cldDay !== 'object') {
            mergedLogs[dateKey] = locDay;
        } else {
            const combined = { ...cldDay };
            Object.keys(locDay).forEach(field => {
                if (typeof locDay[field] === 'number' || typeof cldDay[field] === 'number') {
                    combined[field] = Math.max(Number(locDay[field] || 0), Number(cldDay[field] || 0));
                }
            });
            mergedLogs[dateKey] = combined;
        }
    });
    return mergedLogs;
}

function mergeShiCiProgressObjects(localProg, cloudProg) {
    if (!cloudProg || typeof cloudProg !== 'object') return localProg || null;
    if (!localProg || typeof localProg !== 'object') return { ...cloudProg };
    const merged = { ...localProg, ...cloudProg };
    if (localProg.masteredWords || cloudProg.masteredWords) {
        merged.masteredWords = { ...(localProg.masteredWords || {}), ...(cloudProg.masteredWords || {}) };
    }
    if (localProg.learnedWords || cloudProg.learnedWords) {
        merged.learnedWords = { ...(localProg.learnedWords || {}), ...(cloudProg.learnedWords || {}) };
    }
    ['total', 'correct', 'score', 'streak', 'bestStreak'].forEach(k => {
        if (typeof localProg[k] === 'number' || typeof cloudProg[k] === 'number') {
            merged[k] = Math.max(Number(localProg[k] || 0), Number(cloudProg[k] || 0));
        }
    });
    return merged;
}

function mergeActivityRecordsObjects(localRec, cloudRec) {
    const loc = (localRec && typeof localRec === 'object') ? localRec : {};
    const cld = (cloudRec && typeof cloudRec === 'object') ? cloudRec : {};
    const merged = { ...cld, ...loc };

    // 1. 关注活动：claimed / completed 单调递增（一旦已领取永不回退）
    if (loc.act_bili_follow || cld.act_bili_follow) {
        const lf = (loc.act_bili_follow && typeof loc.act_bili_follow === 'object') ? loc.act_bili_follow : {};
        const cf = (cld.act_bili_follow && typeof cld.act_bili_follow === 'object') ? cld.act_bili_follow : {};
        const claimed = Boolean(lf.claimed || cf.claimed);
        merged.act_bili_follow = {
            ...cf,
            ...lf,
            completed: Boolean(lf.completed || cf.completed || claimed),
            claimed
        };
    }

    // 2. 视频互动活动：按 bvid 合并，每项 claimed / completed 均单调递增
    const locVt = (loc.videoTasks && typeof loc.videoTasks === 'object') ? loc.videoTasks : {};
    const cldVt = (cld.videoTasks && typeof cld.videoTasks === 'object') ? cld.videoTasks : {};
    const allBvids = new Set([...Object.keys(cldVt), ...Object.keys(locVt)]);
    if (allBvids.size > 0) {
        const mergedVt = {};
        allBvids.forEach(bvid => {
            const l = (locVt[bvid] && typeof locVt[bvid] === 'object') ? locVt[bvid] : {};
            const c = (cldVt[bvid] && typeof cldVt[bvid] === 'object') ? cldVt[bvid] : {};
            const likeClaimed = Boolean(l.likeClaimed || c.likeClaimed);
            const favClaimed = Boolean(l.favClaimed || c.favClaimed);
            const coinClaimed = Boolean(l.coinClaimed || c.coinClaimed);
            mergedVt[bvid] = {
                likeCompleted: Boolean(l.likeCompleted || c.likeCompleted || likeClaimed),
                likeClaimed,
                favCompleted: Boolean(l.favCompleted || c.favCompleted || favClaimed),
                favClaimed,
                coinCompleted: Boolean(l.coinCompleted || c.coinCompleted || coinClaimed),
                coinClaimed,
                isLiked: Boolean(l.isLiked || c.isLiked),
                isFavorited: Boolean(l.isFavorited || c.isFavorited),
                coinCount: Math.max(Number(l.coinCount || 0), Number(c.coinCount || 0))
            };
        });
        merged.videoTasks = mergedVt;
    }

    return merged;
}

// 从 Supabase 云端恢复并合并用户全量学习记录、词书掌握度、段位与等级分
function restoreUserDataFromCloud(user, options = {}) {
    if (!user || !user.username) return { restored: false };
    const u = user.username;
    const keepLocalConfigs = Boolean(options && options.keepLocalConfigs);
    if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
    window._cloudRestoreDone[u] = true;

    const ud = user.user_data;
    if (!ud || typeof ud !== 'object') return { restored: true, empty: true };

    const cloudUpdatedMs = Date.parse(ud.updated_at || user.updated_at || '') || 0;
    const prevRestoreMs = Number(SafeStorage.getItem(`vocab_cloud_sync_ts_${u}`) || 0);
    const cloudIsNewerThanLastRestore = cloudUpdatedMs > prevRestoreMs;
    const isCurrentActiveUser = (typeof currentUser !== 'undefined' && currentUser === u);

    if (ud.stats && typeof ud.stats === 'object') {
        try {
            const storedStats = safeParseJsonStorage(`vocab_stats_${u}`, null);
            const memStats = (isCurrentActiveUser && typeof userStats !== 'undefined' && userStats) ? userStats : null;
            const localStats = mergeStatsObjects(storedStats, memStats);
            const mergedStats = mergeStatsObjects(localStats, ud.stats);
            safeWriteJsonStorage(`vocab_stats_${u}`, mergedStats);
            if (isCurrentActiveUser && typeof userStats !== 'undefined') {
                userStats = mergedStats;
            }
        } catch (e) { }
    }

    if (ud.rank_data && typeof ud.rank_data === 'object') {
        try {
            const localRank = safeParseJsonStorage(`vocab_rank_data_${u}`, null);
            const mergedRank = mergeRankObjects(localRank, ud.rank_data);
            mergedRank.highestRank = Math.max(
                parseInt(mergedRank.rank, 10) || 1,
                parseInt(localRank && localRank.highestRank, 10) || 1,
                parseInt(ud.rank_data && ud.rank_data.highestRank, 10) || 1
            );
            safeWriteJsonStorage(`vocab_rank_data_${u}`, mergedRank);
            if (mergedRank.highestRank >= 2 && typeof MailManager !== 'undefined' && typeof MailManager.ensureRankUpRewards === 'function') {
                MailManager.ensureRankUpRewards(u, mergedRank.highestRank).catch(() => { });
            }
        } catch (e) { }
    } else if (ud.level || user.level) {
        try {
            const localRank = safeParseJsonStorage(`vocab_rank_data_${u}`, null);
            if (!localRank) {
                const r = Math.max(1, Math.min(9, ud.level || user.level || 1));
                const s = Math.max(0, Math.min(100, ud.score || 0));
                safeWriteJsonStorage(`vocab_rank_data_${u}`, {
                    rank: r,
                    rating: s,
                    highestRank: r,
                    isPromotionReady: (r < 9 && s >= 100),
                    battles: { total: 0, wins: 0, losses: 0, draws: 0 }
                });
                if (r >= 2 && typeof MailManager !== 'undefined' && typeof MailManager.ensureRankUpRewards === 'function') {
                    MailManager.ensureRankUpRewards(u, r).catch(() => { });
                }
            }
        } catch (e) { }
    }

    if (ud.ebbinghaus && typeof ud.ebbinghaus === 'object') {
        try {
            const localRecords = safeParseJsonStorage(`vocab_ebbinghaus_db_${u}`, {});
            const merged = mergeEbbinghausMaps(localRecords, ud.ebbinghaus);
            safeWriteJsonStorage(`vocab_ebbinghaus_db_${u}`, merged);
        } catch (e) { }
    }

    if (ud.shici_ebbinghaus && typeof ud.shici_ebbinghaus === 'object') {
        try {
            const localShiciDb = safeParseJsonStorage(`shici_ebbinghaus_db_${u}`, {});
            const mergedShiciDb = mergeEbbinghausMaps(localShiciDb, ud.shici_ebbinghaus);
            safeWriteJsonStorage(`shici_ebbinghaus_db_${u}`, mergedShiciDb);
        } catch (e) { }
    }

    if (ud.daily_logs && typeof ud.daily_logs === 'object') {
        try {
            const localLogs = safeParseJsonStorage(`vocab_daily_logs_${u}`, {});
            const mergedLogs = mergeDailyLogsMaps(localLogs, ud.daily_logs);
            safeWriteJsonStorage(`vocab_daily_logs_${u}`, mergedLogs);
        } catch (e) { }
    }

    if (Array.isArray(ud.mastered_words) || (ud.mastered_removed && typeof ud.mastered_removed === 'object')) {
        try {
            let localMastered = safeParseJsonStorage(`vocab_mastered_words_${u}`, []);
            try {
                const rawLs = typeof localStorage !== 'undefined' ? localStorage.getItem(`vocab_mastered_words_${u}`) : null;
                if (rawLs) {
                    const parsedLs = JSON.parse(rawLs);
                    if (Array.isArray(parsedLs) && parsedLs.length > (Array.isArray(localMastered) ? localMastered.length : 0)) {
                        localMastered = parsedLs;
                    }
                }
            } catch (e) { }
            const localRemoved = safeParseJsonStorage(`vocab_mastered_removed_${u}`, {});
            const mergedRemoved = mergeMasteredRemovedMaps(localRemoved, ud.mastered_removed);
            safeWriteJsonStorage(`vocab_mastered_removed_${u}`, mergedRemoved);
            const mergedMastered = mergeMasteredWordLists(localMastered, Array.isArray(ud.mastered_words) ? ud.mastered_words : [], mergedRemoved);
            safeWriteJsonStorage(`vocab_mastered_words_${u}`, mergedMastered);
        } catch (e) { }
    }

    if (ud.wordle_history && typeof ud.wordle_history === 'object') {
        try {
            const localWordle = safeParseJsonStorage(`vocab_wordle_history_${u}`, {});
            const mergedWordle = mergeWordleHistoryMaps(localWordle, ud.wordle_history);
            safeWriteJsonStorage(`vocab_wordle_history_${u}`, mergedWordle);
        } catch (e) { }
    }

    if (ud.shici_progress && typeof ud.shici_progress === 'object') {
        try {
            const localProg = safeParseJsonStorage(`shici_progress_${u}`, null) || safeParseJsonStorage(`vocab_shici_progress_${u}`, null);
            const mergedProg = mergeShiCiProgressObjects(localProg, ud.shici_progress);
            safeWriteJsonStorage(`shici_progress_${u}`, mergedProg);
            safeWriteJsonStorage(`vocab_shici_progress_${u}`, mergedProg);
        } catch (e) { }
    }

    if (ud.activity_records && typeof ud.activity_records === 'object') {
        try {
            const localAct = safeParseJsonStorage(`vocab_activity_records_${u}`, {});
            const mergedAct = mergeActivityRecordsObjects(localAct, ud.activity_records);
            safeWriteJsonStorage(`vocab_activity_records_${u}`, mergedAct);
            if (isCurrentActiveUser && typeof window !== 'undefined' && window.ActivityManager && typeof window.ActivityManager.mergeExternalRecords === 'function') {
                window.ActivityManager.mergeExternalRecords(mergedAct);
            }
        } catch (e) { }
    }

    // 配置与选书：云端比上次恢复更新，或本地尚无该配置时同步覆盖到本地（keepLocalConfigs 时不覆盖本地已修改配置）
    const applyConfigIfNewer = (storageKey, cloudVal, forceIfMissing = true) => {
        if (!cloudVal || typeof cloudVal !== 'object') return false;
        const existing = safeParseJsonStorage(storageKey, null);
        if ((forceIfMissing && !existing) || (!keepLocalConfigs && cloudIsNewerThanLastRestore)) {
            safeWriteJsonStorage(storageKey, cloudVal);
            return true;
        }
        return false;
    };

    applyConfigIfNewer(`shici_config_${u}`, ud.shici_config);
    applyConfigIfNewer(`vocab_room_preset_${u}`, ud.room_preset);
    applyConfigIfNewer(`vocab_riddle_daily_history_${u}`, ud.riddle_history);

    // 排行榜可见性偏好恢复（默认兼容老用户，新用户为 false）
    try {
        const hasCloudLbPref = (typeof user.show_on_leaderboard === 'boolean') || (typeof ud.show_on_leaderboard === 'boolean');
        if (hasCloudLbPref) {
            const cloudShow = (typeof user.show_on_leaderboard === 'boolean') ? user.show_on_leaderboard : ud.show_on_leaderboard;
            const cloudPrompted = (typeof ud.leaderboard_opt_in_prompted === 'boolean')
                ? ud.leaderboard_opt_in_prompted
                : Boolean(cloudShow);
            const localPref = safeParseJsonStorage(`vocab_leaderboard_pref_${u}`, null);
            const localUpdatedAt = (localPref && typeof localPref.updatedAt === 'number') ? localPref.updatedAt : 0;
            if (!localPref || (!keepLocalConfigs && cloudUpdatedMs >= localUpdatedAt)) {
                safeWriteJsonStorage(`vocab_leaderboard_pref_${u}`, {
                    showOnLeaderboard: Boolean(cloudShow),
                    prompted: Boolean(cloudPrompted),
                    updatedAt: cloudUpdatedMs || Date.now()
                });
            }
        }
    } catch (e) { }

    if (Array.isArray(ud.single_selected_books) && ud.single_selected_books.length > 0) {
        const localUserBooks = safeParseJsonStorage(`vocab_single_selected_books_${u}`, null);
        if (!localUserBooks || (!keepLocalConfigs && cloudIsNewerThanLastRestore)) {
            safeWriteJsonStorage(`vocab_single_selected_books_${u}`, ud.single_selected_books);
            if (isCurrentActiveUser) {
                safeWriteJsonStorage('single_vocab_books', ud.single_selected_books);
                if (typeof singleSelectedBookIds !== 'undefined') {
                    singleSelectedBookIds = [...ud.single_selected_books];
                }
            }
        }
    }

    const singleCfgUpdated = applyConfigIfNewer('vocab_single_config', ud.single_config);
    applyConfigIfNewer('vocab_dictation_config', ud.dictation_config);
    applyConfigIfNewer('vocab_ai_duel_config', ud.ai_duel_config);
    applyConfigIfNewer('vocab_local_duel_config', ud.local_duel_config);

    if (cloudUpdatedMs > 0) {
        try { SafeStorage.setItem(`vocab_cloud_sync_ts_${u}`, String(cloudUpdatedMs)); } catch (e) { }
    }

    if (isCurrentActiveUser) {
        if (singleCfgUpdated && typeof loadSingleConfig === 'function') {
            try { loadSingleConfig(); } catch (e) { }
        }
        if (typeof loadShiCiSettings === 'function') {
            try { loadShiCiSettings(); } catch (e) { }
        }
        if (window.EbbinghausEngine) {
            try {
                window.EbbinghausEngine.invalidateProgressCache();
                window.EbbinghausEngine.updateDueBadge();
            } catch (e) { }
        }
        if (typeof updateHubLevelUI === 'function') {
            try { updateHubLevelUI(); } catch (e) { }
        }
        if (typeof updateHub === 'function') {
            try { updateHub(); } catch (e) { }
        }
        if (typeof updateHubResumeButtons === 'function') {
            try { updateHubResumeButtons(); } catch (e) { }
        }
        if (typeof updateLeaderboardVisibilityToggleUI === 'function') {
            try { updateLeaderboardVisibilityToggleUI(); } catch (e) { }
        }
        if (typeof currentView !== 'undefined' && currentView === 'view-me') {
            if (typeof renderMeView === 'function') {
                try { renderMeView(); } catch (e) { }
            }
            const detailSub = document.getElementById('settings-subview-detailed-stats');
            if (detailSub && detailSub.classList.contains('active') && typeof renderDetailedStatsSubview === 'function') {
                try { renderDetailedStatsSubview(); } catch (e) { }
            }
            const reviewSub = document.getElementById('settings-subview-review-plan');
            if (reviewSub && reviewSub.classList.contains('active') && typeof renderReviewPlanSubview === 'function') {
                try { renderReviewPlanSubview(); } catch (e) { }
            }
        }
    }

    return { restored: true };
}

// B 站用户登录同步至 Supabase（Toy 端已切换至 Toy 原生云存档，直接返回 null）
async function supabaseSyncBiliUser(biliProfile) {
    if (_isToyNoSupabase()) return null;
    if (!biliProfile || !biliProfile.username || !sbClient) return null;
    const u = biliProfile.username;
    try {
        const { data: existing, error: findErr } = await sbClient
            .from('user_accounts')
            .select('*')
            .eq('username', u)
            .maybeSingle();

        if (existing) {
            // 已有记录：恢复云端进度与段位
            const ud = existing.user_data || {};
            ud.account_type = 'bilibili';
            ud.isBili = true;
            if (biliProfile.toyOpenId) ud.open_id = biliProfile.toyOpenId;
            sbClient.from('user_accounts').update({
                avatar_url: biliProfile.avatar || existing.avatar_url || '',
                user_data: ud,
                updated_at: new Date().toISOString()
            }).eq('username', u).then(() => { }).catch(() => { });
            return existing;
        } else {
            // 新建记录：默认不上榜
            const newUserData = {
                account_type: 'bilibili',
                isBili: true,
                open_id: biliProfile.toyOpenId || '',
                show_on_leaderboard: false,
                leaderboard_opt_in_prompted: false,
                rank_data: { rank: 1, rating: 0, isPromotionReady: false, battles: { total: 0, wins: 0, losses: 0, draws: 0 } },
                stats: { total: 0, correct: 0, mistakes: {} }
            };
            const nowIso = new Date().toISOString();
            const insertRow = {
                username: u,
                password: '',
                avatar_url: biliProfile.avatar || '',
                level: 1,
                show_on_leaderboard: false,
                user_data: newUserData,
                created_at: nowIso,
                updated_at: nowIso
            };
            let { data: created, error: insErr } = await sbClient
                .from('user_accounts')
                .insert([insertRow])
                .select()
                .single();
            if (insErr && insErr.message && insErr.message.includes('show_on_leaderboard')) {
                const fallbackRow = { ...insertRow };
                delete fallbackRow.show_on_leaderboard;
                const retryRes = await sbClient
                    .from('user_accounts')
                    .insert([fallbackRow])
                    .select()
                    .single();
                created = retryRes.data;
                insErr = retryRes.error;
            }
            if (!insErr && created) {
                safeWriteJsonStorage(`vocab_leaderboard_pref_${u}`, {
                    showOnLeaderboard: false,
                    prompted: false,
                    updatedAt: Date.now()
                });
            }
            return created || null;
        }
    } catch (e) {
        console.warn('[Supabase] supabaseSyncBiliUser error:', e);
        return null;
    }
}

window.syncAllUserDataToCloud = syncAllUserDataToCloud;
window.restoreUserDataFromCloud = restoreUserDataFromCloud;
window.pullAndMergeUserDataFromCloud = pullAndMergeUserDataFromCloud;
window.supabaseSyncBiliUser = supabaseSyncBiliUser;

async function supabaseFetchUserData(username) {
    if (_isToyNoSupabase()) return null;
    if (!username) return null;
    try {
        const { data, error } = await sbClient
            .from('user_accounts')
            .select('*')
            .eq('username', username)
            .maybeSingle();
        if (error || !data) return null;
        return data;
    } catch (e) {
        return null;
    }
}

/* ----------------- B 站 Toy JS SDK 云端能力支持 ----------------- */
async function biliLogin() {
    if (typeof window.toy === 'undefined' || typeof window.toy.getUserProfile !== 'function') {
        throw new Error('当前未检测到 B 站 Toy JS SDK 环境');
    }
    if (typeof window.toy.isSupport === 'function') {
        const ok = await window.toy.isSupport('getUserProfile').catch(() => false);
        if (!ok) throw new Error('当前环境暂不支持获取 B 站账号资料');
    }
    const profile = await window.toy.getUserProfile();
    if (!profile || !profile.nickname) {
        throw new Error('获取 B 站用户资料失败或用户已取消授权');
    }
    let avatar = profile.avatar || '';
    if (avatar.startsWith('//')) {
        avatar = 'https:' + avatar;
    }
    return {
        type: 'bilibili',
        username: profile.nickname,
        avatar: avatar,
        toyOpenId: profile.toyOpenId || ''
    };
}

/* ==========================================================================
   B 站 Toy 原生云存档双向同步引擎（替代 Supabase，严格遵守 128 key × 1024B UTF-8 限制）
   ========================================================================== */
function _utf8ByteLen(str) {
    const s = String(str === undefined || str === null ? '' : str);
    try {
        if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
    } catch (e) { }
    try {
        return unescape(encodeURIComponent(s)).length;
    } catch (e) {
        return s.length * 3;
    }
}

function _packJsonShards(prefix, items, maxShards, maxBytes = 980) {
    const result = {};
    const list = Array.isArray(items) ? items : [];
    let shardIdx = 0;
    let bucket = [];
    for (let i = 0; i < list.length && shardIdx < maxShards; i++) {
        const candidate = bucket.concat([list[i]]);
        const json = JSON.stringify(candidate);
        if (_utf8ByteLen(json) <= maxBytes) {
            bucket = candidate;
        } else {
            if (bucket.length > 0) {
                result[`${prefix}_${shardIdx}`] = JSON.stringify(bucket);
                shardIdx += 1;
                if (shardIdx >= maxShards) {
                    bucket = [];
                    break;
                }
            }
            const singleJson = JSON.stringify([list[i]]);
            if (_utf8ByteLen(singleJson) <= maxBytes) {
                bucket = [list[i]];
            } else {
                bucket = [];
            }
        }
    }
    if (bucket.length > 0 && shardIdx < maxShards) {
        result[`${prefix}_${shardIdx}`] = JSON.stringify(bucket);
    }
    return result;
}

function _unpackJsonShards(kvMap, prefix, maxShards) {
    const out = [];
    if (!kvMap || typeof kvMap !== 'object') return out;
    for (let i = 0; i < maxShards; i++) {
        const raw = kvMap[`${prefix}_${i}`];
        if (!raw || typeof raw !== 'string') continue;
        try {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) out.push(...arr);
        } catch (e) { }
    }
    return out;
}

async function toySyncAllUserDataToCloud(targetUsername = null, options = {}) {
    const u = targetUsername || (typeof currentUser !== 'undefined' ? currentUser : null);
    if (!u || u.startsWith('游客')) return { success: false, guest: true, reason: 'guest' };
    const isBiliLoggedIn = Boolean(
        typeof currentUserProfile !== 'undefined' &&
        currentUserProfile &&
        currentUserProfile.isLoggedIn &&
        currentUserProfile.username === u &&
        currentUserProfile.type === 'bilibili'
    );
    if (!isBiliLoggedIn) {
        return { success: false, reason: 'not_bilibili' };
    }
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.setCloudStorage !== 'function') {
        return { success: false, reason: 'toy_cloud_unavailable' };
    }

    const autoSyncAllowed = (typeof isAutoSyncEnabled === 'function')
        ? isAutoSyncEnabled()
        : (localStorage.getItem('vocab_auto_sync_enabled') !== 'false');
    if (!options.force && !options.manual && !autoSyncAllowed) {
        if (!options.fromSyncManager && window.SyncManager && typeof window.SyncManager.markPending === 'function') {
            window.SyncManager.markPending('direct_sync_pending');
        }
        return { success: true, skipped: true, reason: 'auto_sync_disabled' };
    }

    if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
    if (!window._cloudRestoreDone[u] && !options.skipPrePull && !options.keepalive) {
        await toyPullAndMergeUserDataFromCloud(u, { keepLocalConfigs: !autoSyncAllowed || Boolean(options.force) });
    }

    let stats = null;
    try {
        stats = (typeof userStats !== 'undefined' && currentUser === u && userStats)
            ? userStats
            : safeParseJsonStorage(`vocab_stats_${u}`, null);
    } catch (e) { }
    const levelData = (typeof LevelManager !== 'undefined') ? LevelManager.getLevelData(u) : null;
    const rankData = (typeof LevelManager !== 'undefined') ? LevelManager.getUserRankData(u) : null;
    const lbPref = safeParseJsonStorage(`vocab_leaderboard_pref_${u}`, null);
    const ebbinghaus = safeParseJsonStorage(`vocab_ebbinghaus_db_${u}`, {}) || {};
    const dailyLogs = safeParseJsonStorage(`vocab_daily_logs_${u}`, {}) || {};
    const masteredWords = safeParseJsonStorage(`vocab_mastered_words_${u}`, []) || [];
    const wordleHistory = safeParseJsonStorage(`vocab_wordle_history_${u}`, {}) || {};
    const singleBooks = safeParseJsonStorage(`vocab_single_selected_books_${u}`, null) || safeParseJsonStorage('single_vocab_books', null);
    const singleCfg = safeParseJsonStorage('vocab_single_config', null);
    const dictationCfg = safeParseJsonStorage('vocab_dictation_config', null);
    const coinWallet = safeParseJsonStorage(`vocab_coin_wallet_${u}`, null);
    const userItems = safeParseJsonStorage(`vocab_user_items_${u}`, []) || [];
    const activityRecords = safeParseJsonStorage(`vocab_activity_records_${u}`, {}) || {};

    const nowTs = Date.now();
    const batch = {};

    // 1. 元数据 (段位 + 等级 + 更新时间)
    const metaObj = {
        v: 1,
        u,
        ts: nowTs,
        rank: rankData ? {
            r: Number(rankData.rank) || 1,
            rt: Number(rankData.rating) || 0,
            hr: Math.max(Number(rankData.rank) || 1, Number(rankData.highestRank) || 1),
            p: rankData.isPromotionReady ? 1 : 0,
            b: rankData.battles || { total: 0, wins: 0, losses: 0, draws: 0 }
        } : { r: 1, rt: 0, hr: 1, p: 0, b: { total: 0, wins: 0, losses: 0, draws: 0 } },
        exp: levelData ? { l: Number(levelData.level) || 1, s: Number(levelData.score) || 0 } : { l: 1, s: 0 }
    };
    if (lbPref && typeof lbPref.showOnLeaderboard === 'boolean') {
        metaObj.lb = lbPref.showOnLeaderboard ? 1 : 0;
    }
    const metaStr = JSON.stringify(metaObj);
    if (_utf8ByteLen(metaStr) <= 1024) batch.rw_meta = metaStr;

    // 2. 核心统计
    const statsCore = {
        t: Number(stats && stats.total) || 0,
        c: Number(stats && stats.correct) || 0,
        s: Number(stats && stats.streak) || 0,
        bs: Number(stats && stats.bestStreak) || 0,
        lw: Number(stats && stats.learnedWords) || 0
    };
    batch.rw_stats = JSON.stringify(statsCore);

    // 3. 错题本分片 (rw_mis_0..7)
    const rawMistakes = (stats && stats.mistakes && typeof stats.mistakes === 'object') ? stats.mistakes : {};
    const mistakeEntries = Object.keys(rawMistakes)
        .map(w => {
            const val = rawMistakes[w];
            const cnt = (val && typeof val === 'object') ? (Number(val.count) || 1) : (Number(val) || 1);
            const ts = (val && typeof val === 'object') ? (Number(val.lastWrong || val.ts || 0)) : 0;
            const meaning = (val && typeof val === 'object' && val.meaning) ? String(val.meaning).slice(0, 24) : '';
            return { w: String(w), cnt, ts, meaning };
        })
        .sort((a, b) => (b.cnt - a.cnt) || (b.ts - a.ts))
        .map(item => (item.meaning ? [item.w, item.cnt, item.meaning] : [item.w, item.cnt]));
    Object.assign(batch, _packJsonShards('rw_mis', mistakeEntries, 8));

    // 4. 选书与学习配置 (rw_cfg)
    const cfgObj = {
        b: Array.isArray(singleBooks) ? singleBooks.slice(0, 20) : null,
        sc: singleCfg || null,
        dc: dictationCfg || null
    };
    let cfgStr = JSON.stringify(cfgObj);
    if (_utf8ByteLen(cfgStr) > 980) {
        cfgStr = JSON.stringify({ b: cfgObj.b });
    }
    if (_utf8ByteLen(cfgStr) <= 1024) batch.rw_cfg = cfgStr;

    // 5. 词币钱包 (rw_coin)
    if (coinWallet && typeof coinWallet === 'object') {
        const coinCompact = {
            b: Math.max(0, Number(coinWallet.balance) || 0),
            e: Math.max(0, Number(coinWallet.totalEarned) || 0),
            sp: Math.max(0, Number(coinWallet.totalSpent) || 0),
            st: Math.max(0, Number(coinWallet.streak) || 0),
            lc: coinWallet.lastCheckinDate || null,
            td: coinWallet.serverToday || null,
            tc: Array.isArray(coinWallet.todayClaimedTasks) ? coinWallet.todayClaimedTasks.slice(0, 20) : [],
            ck: Array.isArray(coinWallet.checkins) ? coinWallet.checkins.slice(0, 30).map(c => c && c.date ? c.date : c).filter(Boolean) : []
        };
        let coinStr = JSON.stringify(coinCompact);
        if (_utf8ByteLen(coinStr) > 1000) {
            coinCompact.ck = coinCompact.ck.slice(0, 10);
            coinStr = JSON.stringify(coinCompact);
        }
        if (_utf8ByteLen(coinStr) <= 1024) batch.rw_coin = coinStr;
    }

    // 6. 道具分片 (rw_items_0..3) 优先保留生效中与未使用
    const statusPriority = { active: 0, unused: 1, used: 2, expired: 3 };
    const compactItems = (Array.isArray(userItems) ? userItems : [])
        .slice()
        .sort((a, b) => (statusPriority[a && a.status] ?? 9) - (statusPriority[b && b.status] ?? 9))
        .slice(0, 40)
        .map(it => ({
            id: it.id,
            t: it.item_type,
            n: it.item_name,
            s: it.status,
            oa: it.obtained_at || '',
            ea: it.expire_at || '',
            ua: it.used_at || '',
            au: it.active_until || ''
        }));
    Object.assign(batch, _packJsonShards('rw_items', compactItems, 4));

    // 7. 活动记录精简 (rw_act)
    const compactAct = {};
    if (activityRecords.act_bili_follow) {
        compactAct.f = activityRecords.act_bili_follow.claimed ? 2 : (activityRecords.act_bili_follow.completed ? 1 : 0);
    }
    if (activityRecords.videoTasks && typeof activityRecords.videoTasks === 'object') {
        const vt = {};
        Object.keys(activityRecords.videoTasks).slice(0, 30).forEach(bv => {
            const r = activityRecords.videoTasks[bv] || {};
            const mask = (r.likeClaimed ? 1 : 0) | (r.favClaimed ? 2 : 0) | (r.coinClaimed ? 4 : 0);
            if (mask > 0) vt[bv] = mask;
        });
        if (Object.keys(vt).length > 0) compactAct.v = vt;
    }
    if (Array.isArray(activityRecords.crisisClaimedTasks) && activityRecords.crisisClaimedTasks.length > 0) {
        compactAct.cc = activityRecords.crisisClaimedTasks.slice(0, 20);
    }
    const actStr = JSON.stringify(compactAct);
    if (_utf8ByteLen(actStr) <= 1024 && Object.keys(compactAct).length > 0) {
        batch.rw_act = actStr;
    }

    // 8. 每日日志分片 (rw_logs_0..3，最近 90 天)
    const logPairs = Object.keys(dailyLogs)
        .sort()
        .slice(-90)
        .map(d => [d, dailyLogs[d]]);
    Object.assign(batch, _packJsonShards('rw_logs', logPairs, 4));

    // 9. Wordle 历史分片 (rw_wordle_0..1，最近 30 天)
    const wordlePairs = Object.keys(wordleHistory)
        .sort()
        .slice(-30)
        .map(d => {
            const rec = wordleHistory[d] || {};
            return [d, {
                w: rec.isWon ? 1 : 0,
                a: Number(rec.attempts || (rec.attemptDetails ? rec.attemptDetails.length : 0) || 0),
                t: Number(rec.timeSpent) || 0
            }];
        });
    Object.assign(batch, _packJsonShards('rw_wordle', wordlePairs, 2));

    // 10. 熟词表分片 (rw_mast_0..7，精简单词字符串)
    const mastList = (Array.isArray(masteredWords) ? masteredWords : [])
        .map(it => (typeof it === 'string' ? it : (it && it.word ? String(it.word) : '')))
        .filter(Boolean);
    Object.assign(batch, _packJsonShards('rw_mast', mastList, 8));

    // 11. 艾宾浩斯记忆库分片 (rw_ebb_0..19，按最近练习时间倒序)
    const ebbEntries = Object.keys(ebbinghaus)
        .map(k => {
            const rec = ebbinghaus[k] || {};
            return [k, Number(rec.stage) || 0, Number(rec.lastPracticed) || 0, Number(rec.nextReview) || 0];
        })
        .sort((a, b) => (b[2] - a[2]) || (b[1] - a[1]));
    Object.assign(batch, _packJsonShards('rw_ebb', ebbEntries, 20));

    // 指纹去重（排除时间戳 ts）
    const hashSeed = { ...batch };
    if (hashSeed.rw_meta) {
        try {
            const m = JSON.parse(hashSeed.rw_meta);
            delete m.ts;
            hashSeed.rw_meta = JSON.stringify(m);
        } catch (e) { }
    }
    const currentHash = computeCloudPayloadHash(hashSeed);
    if (!window._lastCloudSyncHash) window._lastCloudSyncHash = {};
    if (!options.force && !options.manual && currentHash && window._lastCloudSyncHash[u] === currentHash) {
        return { success: true, skipped: true, reason: 'data_unchanged', toyCloud: true };
    }

    try {
        if (typeof window.toy.isSupport === 'function') {
            const ok = await window.toy.isSupport('setCloudStorage').catch(() => false);
            if (!ok) return { success: false, reason: 'toy_cloud_unsupported' };
        }
        if (options.manual || options.force) {
            await window.toy.setCloudStorage(batch);
        } else if (typeof ToyCloudStorageQueue !== 'undefined' && typeof ToyCloudStorageQueue.enqueue === 'function') {
            ToyCloudStorageQueue.enqueue(batch);
        } else {
            await window.toy.setCloudStorage(batch);
        }
        if (currentHash) window._lastCloudSyncHash[u] = currentHash;
        window.lastCloudSyncTimestamp = nowTs;
        if (typeof updateSyncButtonStatus === 'function') {
            updateSyncButtonStatus(true);
        }
        return { success: true, toyCloud: true };
    } catch (err) {
        const isRateLimited = Boolean(err && err.type === 'http_error' && Number(err.code) === 307044);
        if (isRateLimited && typeof ToyCloudStorageQueue !== 'undefined') {
            ToyCloudStorageQueue.enqueue(batch);
            if (typeof showToast === 'function' && options.silent === false) {
                showToast('云存档写入较频繁，已加入队列稍后重试');
            }
            return { success: false, rateLimited: true, error: err };
        }
        console.warn('[ToyCloud] toySyncAllUserDataToCloud failed:', err);
        return { success: false, error: err };
    }
}

async function toyPullAndMergeUserDataFromCloud(targetUsername = null, options = {}) {
    const u = targetUsername || (typeof currentUser !== 'undefined' ? currentUser : null);
    if (!u || u.startsWith('游客')) return { success: false, guest: true };
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.getCloudStorage !== 'function') {
        if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
        window._cloudRestoreDone[u] = true;
        return { success: false, reason: 'toy_cloud_unavailable' };
    }
    if (!window._cloudRestoreInFlight) window._cloudRestoreInFlight = {};
    if (window._cloudRestoreInFlight[u]) {
        return window._cloudRestoreInFlight[u];
    }

    const job = (async () => {
        try {
            if (typeof window.toy.isSupport === 'function') {
                const ok = await window.toy.isSupport('getCloudStorage').catch(() => false);
                if (!ok) {
                    if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
                    window._cloudRestoreDone[u] = true;
                    return { success: false, reason: 'toy_cloud_unsupported' };
                }
            }
            const kv = await window.toy.getCloudStorage();
            if (!kv || typeof kv !== 'object') {
                if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
                window._cloudRestoreDone[u] = true;
                return { success: true, empty: true, toyCloud: true };
            }

            let meta = null;
            if (kv.rw_meta) {
                try { meta = JSON.parse(kv.rw_meta); } catch (e) { }
            }
            // 若存档属于其他用户名，避免误合并污染当前账号
            if (meta && meta.u && meta.u !== u) {
                if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
                window._cloudRestoreDone[u] = true;
                return { success: true, empty: true, toyCloud: true };
            }

            const hasAnyRw = Object.keys(kv).some(k => k.startsWith('rw_'));
            if (!hasAnyRw) {
                if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
                window._cloudRestoreDone[u] = true;
                return { success: true, empty: true, toyCloud: true };
            }

            const ud = {
                updated_at: (meta && meta.ts) ? new Date(meta.ts).toISOString() : new Date().toISOString()
            };

            if (kv.rw_stats || Object.keys(kv).some(k => k.startsWith('rw_mis_'))) {
                let s = {};
                try { if (kv.rw_stats) s = JSON.parse(kv.rw_stats) || {}; } catch (e) { }
                const misArr = _unpackJsonShards(kv, 'rw_mis', 8);
                const mistakes = {};
                misArr.forEach(entry => {
                    if (Array.isArray(entry) && entry[0]) {
                        mistakes[entry[0]] = entry[2]
                            ? { count: Number(entry[1]) || 1, meaning: entry[2] }
                            : (Number(entry[1]) || 1);
                    }
                });
                ud.stats = {
                    total: Number(s.t) || 0,
                    correct: Number(s.c) || 0,
                    streak: Number(s.s) || 0,
                    bestStreak: Number(s.bs) || 0,
                    learnedWords: Number(s.lw) || 0,
                    mistakes
                };
            }

            if (meta && meta.rank) {
                ud.rank_data = {
                    rank: Number(meta.rank.r) || 1,
                    rating: Number(meta.rank.rt) || 0,
                    highestRank: Math.max(Number(meta.rank.r) || 1, Number(meta.rank.hr) || 1),
                    isPromotionReady: Boolean(meta.rank.p),
                    battles: meta.rank.b || { total: 0, wins: 0, losses: 0, draws: 0 }
                };
                ud.level = ud.rank_data.rank;
                ud.score = ud.rank_data.rating;
            }
            if (meta && meta.exp) {
                ud.exp_level = Number(meta.exp.l) || 1;
                ud.exp_score = Number(meta.exp.s) || 0;
            }

            if (kv.rw_cfg) {
                try {
                    const cfg = JSON.parse(kv.rw_cfg);
                    if (cfg && Array.isArray(cfg.b)) ud.single_selected_books = cfg.b;
                    if (cfg && cfg.sc) ud.single_config = cfg.sc;
                    if (cfg && cfg.dc) ud.dictation_config = cfg.dc;
                } catch (e) { }
            }

            const logPairs = _unpackJsonShards(kv, 'rw_logs', 4);
            if (logPairs.length > 0) {
                ud.daily_logs = {};
                logPairs.forEach(pair => {
                    if (Array.isArray(pair) && pair[0] && pair[1]) {
                        ud.daily_logs[pair[0]] = pair[1];
                    }
                });
            }

            const wordlePairs = _unpackJsonShards(kv, 'rw_wordle', 2);
            if (wordlePairs.length > 0) {
                ud.wordle_history = {};
                wordlePairs.forEach(pair => {
                    if (Array.isArray(pair) && pair[0] && pair[1]) {
                        ud.wordle_history[pair[0]] = {
                            isWon: Boolean(pair[1].w),
                            attempts: Number(pair[1].a) || 0,
                            timeSpent: Number(pair[1].t) || 0
                        };
                    }
                });
            }

            const mastArr = _unpackJsonShards(kv, 'rw_mast', 8);
            if (mastArr.length > 0) {
                ud.mastered_words = mastArr;
            }

            const ebbArr = _unpackJsonShards(kv, 'rw_ebb', 20);
            if (ebbArr.length > 0) {
                ud.ebbinghaus = {};
                ebbArr.forEach(row => {
                    if (Array.isArray(row) && row[0]) {
                        ud.ebbinghaus[row[0]] = {
                            stage: Number(row[1]) || 0,
                            lastPracticed: Number(row[2]) || 0,
                            nextReview: Number(row[3]) || 0
                        };
                    }
                });
            }

            if (kv.rw_act) {
                try {
                    const a = JSON.parse(kv.rw_act);
                    const actRec = {};
                    if (a && a.f) {
                        actRec.act_bili_follow = {
                            completed: a.f >= 1,
                            claimed: a.f >= 2
                        };
                    }
                    if (a && a.v && typeof a.v === 'object') {
                        actRec.videoTasks = {};
                        Object.keys(a.v).forEach(bv => {
                            const mask = Number(a.v[bv]) || 0;
                            actRec.videoTasks[bv] = {
                                likeCompleted: Boolean(mask & 1),
                                likeClaimed: Boolean(mask & 1),
                                favCompleted: Boolean(mask & 2),
                                favClaimed: Boolean(mask & 2),
                                coinCompleted: Boolean(mask & 4),
                                coinClaimed: Boolean(mask & 4)
                            };
                        });
                    }
                    if (a && Array.isArray(a.cc)) {
                        actRec.crisisClaimedTasks = a.cc;
                    }
                    ud.activity_records = actRec;
                } catch (e) { }
            }

            // 恢复学习主数据（复用现有单调合并逻辑）
            const mergeRes = restoreUserDataFromCloud({ username: u, user_data: ud, updated_at: ud.updated_at }, options);

            // 恢复词币钱包（仅在云端累计收入/余额更高或本地为空时合并）
            if (kv.rw_coin) {
                try {
                    const c = JSON.parse(kv.rw_coin);
                    if (c && typeof c === 'object') {
                        const localWallet = safeParseJsonStorage(`vocab_coin_wallet_${u}`, null);
                        const cloudEarned = Number(c.e) || 0;
                        const localEarned = Number(localWallet && localWallet.totalEarned) || 0;
                        if (!localWallet || cloudEarned > localEarned || (cloudEarned === localEarned && (Number(c.b) || 0) > (Number(localWallet.balance) || 0))) {
                            const restoredWallet = {
                                ...(localWallet || {}),
                                balance: Math.max(0, Number(c.b) || 0),
                                totalEarned: Math.max(0, cloudEarned),
                                totalSpent: Math.max(0, Number(c.sp) || 0),
                                streak: Math.max(0, Number(c.st) || 0),
                                lastCheckinDate: c.lc || null,
                                serverToday: c.td || null,
                                todayClaimedTasks: Array.isArray(c.tc) ? c.tc : [],
                                checkins: Array.isArray(c.ck) ? c.ck.map(d => (typeof d === 'string' ? { date: d } : d)) : [],
                                ledger: Array.isArray(localWallet && localWallet.ledger) ? localWallet.ledger : [],
                                syncedAt: Date.now()
                            };
                            safeWriteJsonStorage(`vocab_coin_wallet_${u}`, restoredWallet);
                            if (typeof CoinManager !== 'undefined' && typeof CoinManager._loadLocalState === 'function') {
                                CoinManager._loadLocalState(u);
                                CoinManager.updateAllBadges();
                                if (typeof CoinManager._rerenderActiveViews === 'function') CoinManager._rerenderActiveViews();
                            }
                        }
                    }
                } catch (e) { }
            }

            // 恢复道具列表（按 id 并集去重合并）
            const cloudItems = _unpackJsonShards(kv, 'rw_items', 4);
            if (cloudItems.length > 0) {
                const localItems = safeParseJsonStorage(`vocab_user_items_${u}`, []) || [];
                const byId = new Map();
                const pushIt = (it) => {
                    if (!it || it.id === undefined || it.id === null) return;
                    const key = String(it.id);
                    const prev = byId.get(key);
                    if (!prev) {
                        byId.set(key, it);
                    } else if (prev.status !== 'used' && it.status === 'used') {
                        byId.set(key, it);
                    } else if (prev.status === 'unused' && it.status === 'active') {
                        byId.set(key, it);
                    }
                };
                localItems.forEach(pushIt);
                cloudItems.forEach(c => {
                    pushIt({
                        id: c.id,
                        username: u,
                        item_type: c.t,
                        item_name: c.n,
                        status: c.s,
                        obtained_at: c.oa || '',
                        expire_at: c.ea || '',
                        used_at: c.ua || '',
                        active_until: c.au || '',
                        created_at: c.oa || ''
                    });
                });
                const mergedItems = Array.from(byId.values());
                safeWriteJsonStorage(`vocab_user_items_${u}`, mergedItems);
                if (typeof ItemManager !== 'undefined' && typeof ItemManager.fetchUserItems === 'function') {
                    ItemManager.fetchUserItems(true).catch(() => { });
                }
            }

            // 单独合并危机合约已领取任务数组
            if (ud.activity_records && Array.isArray(ud.activity_records.crisisClaimedTasks)) {
                const localAct = safeParseJsonStorage(`vocab_activity_records_${u}`, {}) || {};
                const mergedCc = Array.from(new Set([
                    ...(Array.isArray(localAct.crisisClaimedTasks) ? localAct.crisisClaimedTasks : []),
                    ...ud.activity_records.crisisClaimedTasks
                ]));
                localAct.crisisClaimedTasks = mergedCc;
                safeWriteJsonStorage(`vocab_activity_records_${u}`, localAct);
                if (typeof ActivityManager !== 'undefined' && ActivityManager._records) {
                    ActivityManager._records.crisisClaimedTasks = mergedCc;
                }
            }

            return { success: true, toyCloud: true, ...(mergeRes || {}) };
        } catch (e) {
            console.warn('[ToyCloud] toyPullAndMergeUserDataFromCloud failed:', e);
            if (!window._cloudRestoreDone) window._cloudRestoreDone = {};
            window._cloudRestoreDone[u] = true;
            return { success: false, error: e };
        } finally {
            delete window._cloudRestoreInFlight[u];
        }
    })();

    window._cloudRestoreInFlight[u] = job;
    return job;
}

window.toySyncAllUserDataToCloud = toySyncAllUserDataToCloud;
window.toyPullAndMergeUserDataFromCloud = toyPullAndMergeUserDataFromCloud;

// B 站 Toy 环境下同步至原生 Toy 云存档，非 Toy 环境下沿用 Supabase
async function biliSaveCloudData(data) {
    if (typeof syncAllUserDataToCloud === 'function' && typeof currentUser !== 'undefined') {
        syncAllUserDataToCloud(currentUser);
    }
}

async function biliLoadCloudData() {
    if (_isToyNoSupabase() && typeof window !== 'undefined' && window.toy && typeof window.toy.getCloudStorage === 'function') {
        try {
            if (typeof window.toy.isSupport === 'function') {
                const ok = await window.toy.isSupport('getCloudStorage').catch(() => false);
                if (!ok) return null;
            }
            return await window.toy.getCloudStorage();
        } catch (e) {
            return null;
        }
    }
    return null;
}

/**
 * 图像压缩辅助函数：将用户上传的头像压缩为微型 Base64 字符串
 */
function compressImageFile(file, maxWidth = 120, maxHeight = 120, quality = 0.82) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type || !file.type.startsWith('image/')) {
            return reject(new Error('请选择有效的图片文件'));
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let w = img.width;
                let h = img.height;
                if (w > h) {
                    if (w > maxWidth) {
                        h = Math.round((h * maxWidth) / w);
                        w = maxWidth;
                    }
                } else {
                    if (h > maxHeight) {
                        w = Math.round((w * maxHeight) / h);
                        h = maxHeight;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, w);
                canvas.height = Math.max(1, h);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(dataUrl);
            };
            img.onerror = () => reject(new Error('解析图片失败'));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error('读取文件失败'));
        reader.readAsDataURL(file);
    });
}

/* ==========================================================================
   1.8 Doris 内部资源安全访问与 Supabase 数据库集成
   ========================================================================== */
const DORIS_ACCESS_PASSWORD = 'Shier#123';

function isDorisUnlocked() {
    try {
        if (localStorage.getItem('vocab_doris_unlocked') === 'true') return true;
        if (sessionStorage.getItem('vocab_doris_unlocked') === 'true') return true;
        const user = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : localStorage.getItem('vocab_current_user');
        if (user && localStorage.getItem(`vocab_doris_unlocked_${user}`) === 'true') return true;
    } catch (e) { }
    return false;
}

function verifyDorisPassword(inputPassword) {
    if (!inputPassword) return false;
    const ok = (String(inputPassword).trim() === DORIS_ACCESS_PASSWORD);
    if (ok) {
        try {
            localStorage.setItem('vocab_doris_unlocked', 'true');
            sessionStorage.setItem('vocab_doris_unlocked', 'true');
            const user = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : localStorage.getItem('vocab_current_user');
            if (user) {
                localStorage.setItem(`vocab_doris_unlocked_${user}`, 'true');
            }
        } catch (e) { }
    }
    return ok;
}

async function fetchDorisBooksFromSupabase() {
    if (_isToyNoSupabase()) {
        return getCachedDorisBooks();
    }
    if (!isDorisUnlocked()) {
        throw new Error('未授权访问内部资源');
    }
    try {
        const { data, error } = await sbClient
            .from('doris_books')
            .select('id, name, category, count, words, updated_at')
            .order('name');
        if (error) {
            console.warn('[Doris] Supabase fetch error:', error);
            const cached = getCachedDorisBooks();
            if (cached && cached.length > 0) return cached;
            throw error;
        }
        if (Array.isArray(data) && data.length > 0) {
            const formatted = data.map(item => {
                const rawWords = item.words || [];
                let derivedCount = item.count || 0;
                let derivedSections = null;
                if (Array.isArray(rawWords)) {
                    if (!derivedCount) derivedCount = rawWords.length;
                } else if (rawWords && typeof rawWords === 'object') {
                    const secKeys = Object.keys(rawWords).filter(k => Array.isArray(rawWords[k]) && rawWords[k].length > 0);
                    if (secKeys.length >= 2) derivedSections = secKeys;
                    if (!derivedCount) {
                        derivedCount = secKeys.reduce((sum, k) => sum + rawWords[k].length, 0);
                    }
                }
                return {
                    id: item.id.startsWith('doris_') ? item.id : `doris_${item.id}`,
                    name: item.name,
                    rawName: item.name,
                    category: 'Doris',
                    count: derivedCount,
                    sections: derivedSections,
                    words: rawWords,
                    updatedAt: item.updated_at ? new Date(item.updated_at).getTime() : Date.now(),
                    isDoris: true,
                    isCloud: true
                };
            });
            try {
                localStorage.setItem('vocab_cached_doris_books', JSON.stringify(formatted));
            } catch (e) { }
            return formatted;
        }
        return getCachedDorisBooks();
    } catch (err) {
        console.warn('[Doris] Failed to fetch from Supabase, checking local cache:', err);
        return getCachedDorisBooks();
    }
}

function getCachedDorisBooks() {
    try {
        const raw = localStorage.getItem('vocab_cached_doris_books');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) { }
    return [];
}

window.isDorisUnlocked = isDorisUnlocked;
window.verifyDorisPassword = verifyDorisPassword;
window.fetchDorisBooksFromSupabase = fetchDorisBooksFromSupabase;
window.getCachedDorisBooks = getCachedDorisBooks;



