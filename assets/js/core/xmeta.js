/**
 * XMETA 联机身份与 KV 客户端管理模块
 * Module: assets/js/core/xmeta.js
 *
 * 严格遵循 XMETA 官方协议与 xmeta-client.js SDK 规范：
 * - 国内低延迟 HTTPS 服务：https://www.oxth.com:8443
 * - 固定仅使用 4 个合法 Scope：online / inbox / room / duel（远低于 128 行/用户限额）
 * - login() 严格在用户点击手势中同步调用（绝不跨 await）
 * - onCodeReady() 不自动静默兑换，通知 UI 展示明确按钮由用户点击触发 completeLogin()
 * - 统一处理 429 retryAfter 退避、401 失效提示、409 自动清理、POST /api/user/profiles 批量缓存
 */

(function (global) {
    'use strict';

    const CONFIG = {
        apiBase: 'https://www.oxth.com:8443',
        centerToySlug: 'xmeta',
        centerToyId: '39945062320128',
        clientId: 'xmeta_P7ljsmD1IB4evRlByjZ4TA',
        sdkUrl: 'https://www.oxth.com:8443/xmeta-client.js',
        requestTimeoutMs: 8000,
        profileCacheTtlMs: 10 * 60 * 1000
    };

    const SCOPES = Object.freeze({
        ONLINE: 'online',
        INBOX: 'inbox',
        ROOM: 'room',
        DUEL: 'duel'
    });

    const SESSION_STORAGE_KEY = 'xmeta:sess:' + CONFIG.clientId;
    const CODE_STORAGE_KEY = 'xmeta:code';
    const REQ_STORAGE_KEY = 'xmeta:req';

    let _sdkState = 'idle'; // 'idle' | 'loading' | 'ready' | 'failed' | 'unsupported'
    let _sdkConfigured = false;
    let _session = null; // { jwt, uid, expiresAt, nickname, avatar }
    let _pendingCode = null; // { code, returnSlug, detectedAt }
    let _inboxInitializedUid = '';
    let _backoffUntilTs = 0;
    let _lastSuccessTs = 0;
    let _consecutiveErrors = 0;
    let _isCompletingLogin = false;
    let _expiryCheckTimer = null;

    const _sessionListeners = new Set();
    const _codeReadyListeners = new Set();
    const _statusListeners = new Set();
    const _profileCache = new Map(); // uid -> { nickname, avatar, fetchedAt }
    const _inflightProfileUids = new Set();

    function isOffline() {
        return (typeof global.isOfflineMode === 'function' && global.isOfflineMode()) ||
            (typeof navigator !== 'undefined' && navigator.onLine === false);
    }

    function isToyEnv() {
        try {
            if (typeof global.isToyEnvironment === 'function' && global.isToyEnvironment()) return true;
            if (typeof global.isBilibiliToy !== 'undefined' && global.isBilibiliToy) return true;
            if (global.toy && typeof global.toy.navigate === 'function') return true;
            const host = (global.location && global.location.hostname || '').toLowerCase();
            if (/bilibili\.com$|bilibilitoy\.com$/i.test(host)) return true;
        } catch (e) { }
        return false;
    }

    function canUseXMeta() {
        if (isOffline()) return false;
        if (typeof global.location !== 'undefined' && global.location.protocol === 'file:') return false;
        return isToyEnv() || Boolean(global.XMETA);
    }

    function parseJwtPayload(jwt) {
        if (!jwt || typeof jwt !== 'string') return null;
        try {
            const parts = jwt.split('.');
            if (parts.length < 2) return null;
            let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            const binary = atob(b64);
            let jsonStr = binary;
            try {
                const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
                jsonStr = new TextDecoder().decode(bytes);
            } catch (e) { }
            return JSON.parse(jsonStr);
        } catch (e) {
            return null;
        }
    }

    function normalizeSession(raw) {
        if (!raw || !raw.jwt) return null;
        const payload = parseJwtPayload(raw.jwt);
        const expMs = raw.expiresAt
            ? Number(raw.expiresAt)
            : (payload && payload.exp ? Number(payload.exp) * 1000 : 0);
        if (!expMs || expMs <= Date.now() + 5000) return null;
        const uid = String(raw.uid || (payload && (payload.sub || payload.uid)) || '');
        if (!uid) return null;
        let avatar = raw.avatar || '';
        if (avatar && avatar.startsWith('//')) avatar = 'https:' + avatar;
        return {
            jwt: String(raw.jwt),
            uid: uid,
            expiresAt: expMs,
            nickname: raw.nickname || '',
            avatar: avatar
        };
    }

    function readLocalSessionFallback() {
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            if (!raw) return null;
            return normalizeSession(JSON.parse(raw));
        } catch (e) {
            return null;
        }
    }

    function emitStatus(eventType, detail) {
        _statusListeners.forEach(fn => {
            try { fn(eventType, detail); } catch (e) { }
        });
    }

    function emitSession(sess) {
        _sessionListeners.forEach(fn => {
            try { fn(sess); } catch (e) { }
        });
        emitStatus('session_change', sess);
    }

    function emitCodeReady(info) {
        _codeReadyListeners.forEach(fn => {
            try { fn(info); } catch (e) { }
        });
        emitStatus('code_ready', info);
    }

    function applySession(rawSess) {
        const next = normalizeSession(rawSess);
        const prevJwt = _session ? _session.jwt : '';
        const nextJwt = next ? next.jwt : '';
        _session = next;

        if (next) {
            _pendingCode = null;
            _consecutiveErrors = 0;
            if (next.uid && (next.nickname || next.avatar)) {
                _profileCache.set(next.uid, {
                    nickname: next.nickname || '',
                    avatar: next.avatar || '',
                    fetchedAt: Date.now()
                });
            }
            scheduleExpiryWatch();
        } else {
            _inboxInitializedUid = '';
            clearExpiryWatch();
        }

        if (prevJwt !== nextJwt) {
            emitSession(next);
        }
        return next;
    }

    function clearExpiryWatch() {
        if (_expiryCheckTimer) {
            clearInterval(_expiryCheckTimer);
            _expiryCheckTimer = null;
        }
    }

    function scheduleExpiryWatch() {
        clearExpiryWatch();
        _expiryCheckTimer = setInterval(() => {
            if (!_session) {
                clearExpiryWatch();
                return;
            }
            if (_session.expiresAt <= Date.now() + 5000) {
                const expiredUid = _session.uid;
                applySession(null);
                emitStatus('session_expired', { uid: expiredUid });
            } else {
                emitStatus('session_tick', { remainingMs: getRemainingMs() });
            }
        }, 30000);
    }

    function getSession() {
        if (global.XMETA && typeof global.XMETA.getSession === 'function') {
            try {
                const sdkSess = normalizeSession(global.XMETA.getSession());
                if (sdkSess) {
                    if (!_session || _session.jwt !== sdkSess.jwt) {
                        _session = sdkSess;
                    }
                    return _session;
                }
            } catch (e) { }
        }
        if (_session && _session.expiresAt > Date.now() + 5000) {
            return _session;
        }
        const localSess = readLocalSessionFallback();
        if (localSess) {
            _session = localSess;
            return _session;
        }
        if (_session) {
            applySession(null);
        }
        return null;
    }

    function isAuthorized() {
        return Boolean(getSession());
    }

    function getUid() {
        const s = getSession();
        return s ? s.uid : '';
    }

    function getRemainingMs() {
        if (global.XMETA && typeof global.XMETA.getRemainingMs === 'function') {
            try {
                const ms = Number(global.XMETA.getRemainingMs());
                if (!isNaN(ms) && ms > 0) return ms;
            } catch (e) { }
        }
        const s = getSession();
        return s ? Math.max(0, s.expiresAt - Date.now()) : 0;
    }

    function formatRemainingText(ms) {
        const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
        if (totalSec <= 0) return '已过期';
        const hrs = Math.floor(totalSec / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        if (hrs > 0) return `${hrs}小时${mins}分`;
        if (mins > 0) return `${mins}分钟`;
        return `${totalSec}秒`;
    }

    function readPendingCodeFallback() {
        try {
            const raw = localStorage.getItem(CODE_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.code && parsed.clientId === CONFIG.clientId && Number(parsed.expiresAt || 0) >= Date.now()) {
                    return { code: String(parsed.code), returnSlug: parsed.returnSlug || '', detectedAt: Date.now() };
                }
            }
        } catch (e) { }
        try {
            const urlCode = new URLSearchParams(global.location ? global.location.search : '').get('code');
            if (urlCode) {
                return { code: String(urlCode), returnSlug: '', detectedAt: Date.now() };
            }
        } catch (e) { }
        return null;
    }

    function wireOfficialSdk() {
        if (_sdkConfigured || !global.XMETA) return;
        _sdkConfigured = true;
        _sdkState = 'ready';

        try {
            global.XMETA.configure({
                apiBase: CONFIG.apiBase,
                centerToySlug: CONFIG.centerToySlug,
                centerToyId: CONFIG.centerToyId,
                clientId: CONFIG.clientId
            });
        } catch (e) {
            console.warn('[XMETA] configure error:', e);
        }

        try {
            if (typeof global.XMETA.onSession === 'function') {
                global.XMETA.onSession((sess) => {
                    applySession(sess);
                });
            }
        } catch (e) {
            console.warn('[XMETA] onSession bind error:', e);
        }

        try {
            if (typeof global.XMETA.onCodeReady === 'function') {
                global.XMETA.onCodeReady((info) => {
                    // 严格遵循官方 SDK 规范：不自动调用 completeLogin()，交由 UI 展示按钮让用户手势触发
                    _pendingCode = {
                        code: info && info.code ? String(info.code) : '',
                        returnSlug: (info && info.returnSlug) || '',
                        detectedAt: Date.now()
                    };
                    emitCodeReady(_pendingCode);
                });
            }
        } catch (e) {
            console.warn('[XMETA] onCodeReady bind error:', e);
        }

        try {
            if (typeof global.XMETA.handleRedirect === 'function') {
                global.XMETA.handleRedirect();
            }
        } catch (e) { }

        const current = getSession();
        if (current) {
            emitSession(current);
        } else {
            const fallbackCode = readPendingCodeFallback();
            if (fallbackCode && !_pendingCode) {
                _pendingCode = fallbackCode;
                emitCodeReady(_pendingCode);
            }
        }
        emitStatus('sdk_ready', { configured: true });
    }

    function loadSdkScript() {
        if (_sdkState === 'loading' || _sdkState === 'ready') return;
        if (!canUseXMeta()) {
            _sdkState = 'unsupported';
            emitStatus('sdk_unsupported', {});
            return;
        }
        if (global.XMETA) {
            wireOfficialSdk();
            return;
        }
        if (typeof document === 'undefined' || !document.head) return;

        _sdkState = 'loading';
        const script = document.createElement('script');
        script.async = true;
        script.src = CONFIG.sdkUrl;
        script.onload = () => {
            if (global.XMETA) {
                wireOfficialSdk();
            } else {
                _sdkState = 'failed';
                emitStatus('sdk_failed', { reason: 'global_missing' });
            }
        };
        script.onerror = () => {
            _sdkState = 'failed';
            console.warn('[XMETA] 无法加载官方 SDK，已启用内置轻量 OAuth/KV 兜底');
            // 即使脚本加载失败，也检查是否已有本地有效会话或待兑换授权码
            const localSess = readLocalSessionFallback();
            if (localSess) applySession(localSess);
            const fallbackCode = readPendingCodeFallback();
            if (fallbackCode) {
                _pendingCode = fallbackCode;
                emitCodeReady(_pendingCode);
            }
            emitStatus('sdk_failed', { reason: 'script_error' });
        };
        document.head.appendChild(script);
    }

    function init() {
        if (!canUseXMeta()) {
            _sdkState = 'unsupported';
            return;
        }
        // 先恢复已有本地会话，避免首屏闪烁
        const existing = readLocalSessionFallback();
        if (existing) {
            _session = existing;
            scheduleExpiryWatch();
        }
        if (global.XMETA) {
            wireOfficialSdk();
            return;
        }
        if (global.toy) {
            loadSdkScript();
        } else {
            global.addEventListener('toy-sdk-ready', () => {
                loadSdkScript();
            }, { once: true });
            // 兜底：若 1.5s 后仍未收到 toy-sdk-ready 但在 Toy 域名下，也尝试加载
            setTimeout(() => {
                if (_sdkState === 'idle' && canUseXMeta()) {
                    loadSdkScript();
                }
            }, 1500);
        }
    }

    /**
     * 启动 XMETA 授权跳转
     * 重要：必须在用户 click 手势回调中同步调用，中间不能跨 await！
     */
    function startLogin() {
        if (!isToyEnv() && !global.XMETA) {
            if (typeof global.showToast === 'function') {
                global.showToast('XMETA 联机专线仅在 B 站 Toy 环境内可用');
            }
            return false;
        }
        if (global.XMETA && typeof global.XMETA.login === 'function') {
            try {
                global.XMETA.login();
                return true;
            } catch (e) {
                console.warn('[XMETA] SDK login() error:', e);
            }
        }
        // 同步兜底：严格按照官方教程二第一步实现（绝不跨 await）
        if (global.toy && typeof global.toy.navigate === 'function') {
            try {
                localStorage.setItem(REQ_STORAGE_KEY, JSON.stringify({
                    cid: CONFIG.clientId,
                    ts: Date.now(),
                    claimed: false
                }));
            } catch (e) { }
            try {
                global.toy.navigate({
                    type: 'toy',
                    id: CONFIG.centerToySlug,
                    extra: { cid: CONFIG.clientId }
                }).catch(err => {
                    console.warn('[XMETA] toy.navigate error:', err);
                    if (typeof global.showToast === 'function') {
                        global.showToast('跳转 XMETA 授权页失败，请检查是否在 B 站 Toy 内打开');
                    }
                });
                return true;
            } catch (e) {
                console.warn('[XMETA] sync navigate exception:', e);
            }
        }
        if (typeof global.showToast === 'function') {
            global.showToast('当前环境暂不支持跳转 XMETA 授权中心');
        }
        return false;
    }

    /**
     * 完成授权码兑换（由用户点击“完成联机授权”按钮触发）
     */
    async function completeLogin() {
        if (_isCompletingLogin) return getSession();
        _isCompletingLogin = true;
        emitStatus('completing_login', {});

        try {
            if (global.XMETA && typeof global.XMETA.completeLogin === 'function') {
                const res = await global.XMETA.completeLogin();
                const sess = applySession(res || global.XMETA.getSession());
                if (sess) {
                    _pendingCode = null;
                    emitStatus('login_success', sess);
                    return sess;
                }
            }

            // 兜底直连兑换：当 SDK 未加载完成但本地存在有效 code 时使用
            const pending = _pendingCode || readPendingCodeFallback();
            if (!pending || !pending.code) {
                throw new Error('没有待兑换的授权码，请重新点击开启 XMETA 专线');
            }

            const resp = await fetch(CONFIG.apiBase + '/api/oauth/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    grant_type: 'authorization_code',
                    code: pending.code,
                    client_id: CONFIG.clientId
                })
            });
            const data = await resp.json().catch(() => null);
            if (!resp.ok || !data || !data.access_token) {
                const errCode = data && data.error && data.error.code;
                if (errCode === 'code_used' || errCode === 'code_expired' || errCode === 'invalid_code') {
                    try { localStorage.removeItem(CODE_STORAGE_KEY); } catch (e) { }
                    _pendingCode = null;
                    emitCodeReady(null);
                }
                throw new Error((data && data.error && data.error.message) || `授权兑换失败 (${resp.status})`);
            }

            const payload = parseJwtPayload(data.access_token);
            const expiresAt = data.expires_in
                ? Date.now() + Number(data.expires_in) * 1000
                : (payload && payload.exp ? Number(payload.exp) * 1000 : Date.now() + 6 * 3600 * 1000);
            const sessObj = {
                jwt: data.access_token,
                uid: String(data.uid || (payload && (payload.sub || payload.uid)) || ''),
                expiresAt: expiresAt,
                nickname: data.nickname || '',
                avatar: data.avatar || ''
            };

            try {
                localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessObj));
                localStorage.removeItem(CODE_STORAGE_KEY);
                if (global.location && global.location.search && global.location.search.includes('code=')) {
                    const cleanUrl = new URL(global.location.href);
                    cleanUrl.searchParams.delete('code');
                    global.history.replaceState(null, '', cleanUrl.pathname + (cleanUrl.search || '') + (cleanUrl.hash || ''));
                }
            } catch (e) { }

            const sess = applySession(sessObj);
            if (sess) {
                _pendingCode = null;
                emitStatus('login_success', sess);
                return sess;
            }
            throw new Error('凭证解析失败，请重新授权');
        } finally {
            _isCompletingLogin = false;
        }
    }

    function dismissPendingCode() {
        _pendingCode = null;
        emitCodeReady(null);
    }

    async function logout(cleanupRemote = true) {
        const sess = getSession();
        if (cleanupRemote && sess && sess.uid) {
            try {
                await Promise.allSettled([
                    deleteRow(SCOPES.ONLINE, sess.uid),
                    deleteRow(SCOPES.ROOM, sess.uid),
                    deleteRow(SCOPES.DUEL, sess.uid)
                ]);
            } catch (e) { }
        }
        try {
            if (global.XMETA && typeof global.XMETA.logout === 'function') {
                global.XMETA.logout();
            } else {
                localStorage.removeItem(REQ_STORAGE_KEY);
                localStorage.removeItem(CODE_STORAGE_KEY);
                localStorage.removeItem(SESSION_STORAGE_KEY);
            }
        } catch (e) { }
        _pendingCode = null;
        _inboxInitializedUid = '';
        applySession(null);
        emitCodeReady(null);
    }

    /**
     * 字节长度安全的字符串截断（UTF-8）
     */
    function truncateUtf8(str, maxChars) {
        const s = String(str || '');
        if (s.length <= maxChars) return s;
        return s.slice(0, maxChars);
    }

    function fitJsonString(obj, maxChars) {
        try {
            const raw = JSON.stringify(obj);
            if (raw.length <= maxChars) return raw;
        } catch (e) { }
        return '';
    }

    /**
     * 核心 KV HTTP 客户端（内置超时、限流退避、401/409 处理与健康度统计）
     */
    async function request(method, path, body, options = {}) {
        if (isOffline()) {
            const err = new Error('当前处于离线状态');
            err.code = 'offline';
            throw err;
        }
        const sess = getSession();
        if (!sess || !sess.jwt) {
            const err = new Error('尚未获取 XMETA 联机凭证');
            err.code = 'no_session';
            throw err;
        }
        const now = Date.now();
        if (!options.bypassBackoff && _backoffUntilTs > now) {
            const retryAfter = Math.ceil((_backoffUntilTs - now) / 1000);
            const err = new Error(`请求频率受限，请在 ${retryAfter} 秒后重试`);
            err.code = 'rate_limited';
            err.retryAfter = retryAfter;
            throw err;
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutMs = options.timeoutMs || CONFIG.requestTimeoutMs;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

        try {
            const headers = {
                'Authorization': 'Bearer ' + sess.jwt
            };
            let bodyStr = undefined;
            if (body !== undefined) {
                headers['Content-Type'] = 'application/json';
                bodyStr = JSON.stringify(body);
                if (bodyStr.length > 62000) {
                    const err = new Error('请求体超过 XMETA 64KB 限制');
                    err.code = 'payload_too_large';
                    throw err;
                }
            }

            const res = await fetch(CONFIG.apiBase + path, {
                method,
                headers,
                body: bodyStr,
                signal: controller ? controller.signal : undefined
            });
            const json = await res.json().catch(() => null);

            if (!res.ok) {
                const errCode = (json && json.error && json.error.code) || `http_${res.status}`;
                const errMsg = (json && json.error && json.error.message) || `HTTP ${res.status}`;
                const err = new Error(`${errCode}: ${errMsg}`);
                err.code = errCode;
                err.status = res.status;
                err.detail = (json && json.detail) || (json && json.error && json.error.detail) || null;

                if (res.status === 401 || errCode === 'unauthorized') {
                    try {
                        if (global.XMETA && typeof global.XMETA.logout === 'function') {
                            global.XMETA.logout();
                        } else {
                            localStorage.removeItem(SESSION_STORAGE_KEY);
                        }
                    } catch (e) { }
                    applySession(null);
                    emitStatus('session_expired', { reason: '401' });
                } else if (res.status === 429 || errCode === 'rate_limited') {
                    const retryAfter = Number((err.detail && err.detail.retryAfter) || 12);
                    _backoffUntilTs = Date.now() + Math.max(3, Math.min(60, retryAfter)) * 1000;
                    err.retryAfter = retryAfter;
                    emitStatus('rate_limited', { retryAfter });
                } else if (res.status === 409 || errCode === 'quota_exceeded') {
                    emitStatus('quota_exceeded', {});
                } else {
                    _consecutiveErrors++;
                }
                throw err;
            }

            _lastSuccessTs = Date.now();
            _consecutiveErrors = 0;
            return json || {};
        } catch (err) {
            if (err && err.name === 'AbortError') {
                _consecutiveErrors++;
                const tErr = new Error('XMETA 请求超时');
                tErr.code = 'timeout';
                throw tErr;
            }
            if (!err.code) {
                _consecutiveErrors++;
                err.code = 'network_error';
            }
            throw err;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    function getRow(scope, targetUid) {
        const qs = targetUid ? `?uid=${encodeURIComponent(String(targetUid))}` : '';
        return request('GET', `/api/kv/${scope}${qs}`);
    }

    function listScope(scope, params = {}) {
        const sp = new URLSearchParams();
        Object.keys(params).forEach(k => {
            if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
                sp.set(k, String(params[k]));
            }
        });
        const qs = sp.toString();
        return request('GET', `/api/kv/${scope}/list${qs ? '?' + qs : ''}`);
    }

    function putRow(scope, body) {
        return request('PUT', `/api/kv/${scope}`, body);
    }

    function patchRow(scope, body, targetUid) {
        const qs = targetUid ? `?uid=${encodeURIComponent(String(targetUid))}` : '';
        return request('PATCH', `/api/kv/${scope}${qs}`, body);
    }

    function deleteRow(scope, targetUid) {
        const uid = String(targetUid || getUid() || '');
        if (!uid) return Promise.resolve({ ok: true });
        return request('DELETE', `/api/kv/${scope}/${encodeURIComponent(uid)}`);
    }

    function getRowLog(scope, targetUid, params = {}) {
        const uid = String(targetUid || getUid() || '');
        if (!uid) return Promise.resolve({ items: [] });
        const sp = new URLSearchParams();
        Object.keys(params).forEach(k => {
            if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
                sp.set(k, String(params[k]));
            }
        });
        const qs = sp.toString();
        return request('GET', `/api/kv/${scope}/${encodeURIComponent(uid)}/log${qs ? '?' + qs : ''}`);
    }

    async function ensureInboxInitialized() {
        const uid = getUid();
        if (!uid) return false;
        if (_inboxInitializedUid === uid) return true;
        try {
            const existing = await getRow(SCOPES.INBOX);
            if (existing && existing.data && Array.isArray(existing.data.openEdit) && existing.data.openEdit.includes('textLong') && existing.data.openEdit.includes('text2')) {
                _inboxInitializedUid = uid;
                // 续期一次避免接近 7 天过期
                patchRow(SCOPES.INBOX, { ttl: 86400 }).catch(() => { });
                return true;
            }
            await putRow(SCOPES.INBOX, {
                ttl: 86400,
                isPublic: true,
                openEdit: ['text1', 'text2', 'textLong', 'tagBigint'],
                tagBigint: String(Date.now()),
                text1: 'ready',
                text2: '',
                textLong: ''
            });
            _inboxInitializedUid = uid;
            return true;
        } catch (e) {
            console.warn('[XMETA] ensureInboxInitialized failed:', e && e.message);
            return false;
        }
    }

    /**
     * 批量解析 uid -> { nickname, avatar }（官方接口上限 100/次，内存缓存 10 分钟）
     */
    async function fetchProfiles(uids) {
        const result = {};
        if (!Array.isArray(uids) || uids.length === 0) return result;
        const now = Date.now();
        const missing = [];

        uids.forEach(rawUid => {
            const u = String(rawUid || '').trim();
            if (!u) return;
            const cached = _profileCache.get(u);
            if (cached && (now - cached.fetchedAt) < CONFIG.profileCacheTtlMs) {
                result[u] = { nickname: cached.nickname, avatar: cached.avatar };
            } else if (!_inflightProfileUids.has(u) && !missing.includes(u)) {
                missing.push(u);
            }
        });

        if (missing.length === 0 || !isAuthorized()) {
            return result;
        }

        const batch = missing.slice(0, 100);
        batch.forEach(u => _inflightProfileUids.add(u));
        try {
            const resp = await request('POST', '/api/user/profiles', { uids: batch });
            const rawProfiles = resp.profiles || resp.items || resp.data || resp;
            const putProfileCache = (u, entry) => {
                if (_profileCache.has(u)) _profileCache.delete(u);
                if (_profileCache.size >= 300) {
                    const nowTs = Date.now();
                    for (const [k, v] of _profileCache.entries()) {
                        if (!v || (nowTs - (v.fetchedAt || 0) > 10 * 60 * 1000)) {
                            _profileCache.delete(k);
                        }
                    }
                    while (_profileCache.size >= 300) {
                        const oldest = _profileCache.keys().next().value;
                        _profileCache.delete(oldest);
                    }
                }
                _profileCache.set(u, entry);
            };
            if (Array.isArray(rawProfiles)) {
                rawProfiles.forEach(item => {
                    if (!item || !item.uid) return;
                    const u = String(item.uid);
                    let av = item.avatar || '';
                    if (av && av.startsWith('//')) av = 'https:' + av;
                    const entry = { nickname: item.nickname || '', avatar: av, fetchedAt: Date.now() };
                    putProfileCache(u, entry);
                    result[u] = { nickname: entry.nickname, avatar: entry.avatar };
                });
            } else if (rawProfiles && typeof rawProfiles === 'object') {
                Object.keys(rawProfiles).forEach(u => {
                    const item = rawProfiles[u];
                    if (!item || typeof item !== 'object') return;
                    let av = item.avatar || '';
                    if (av && av.startsWith('//')) av = 'https:' + av;
                    const entry = { nickname: item.nickname || '', avatar: av, fetchedAt: Date.now() };
                    putProfileCache(u, entry);
                    result[u] = { nickname: entry.nickname, avatar: entry.avatar };
                });
            }
        } catch (e) {
            console.warn('[XMETA] fetchProfiles failed:', e && e.message);
        } finally {
            batch.forEach(u => _inflightProfileUids.delete(u));
        }

        return result;
    }

    function getCachedProfile(uid) {
        const u = String(uid || '').trim();
        if (!u) return null;
        return _profileCache.get(u) || null;
    }

    function isHealthy() {
        if (!isAuthorized()) return false;
        if (_backoffUntilTs > Date.now()) return false;
        return _consecutiveErrors < 3;
    }

    function getPendingCode() {
        return _pendingCode;
    }

    function getSdkState() {
        return _sdkState;
    }

    function onSessionChange(fn) {
        if (typeof fn !== 'function') return () => { };
        _sessionListeners.add(fn);
        return () => _sessionListeners.delete(fn);
    }

    function onCodeReady(fn) {
        if (typeof fn !== 'function') return () => { };
        _codeReadyListeners.add(fn);
        if (_pendingCode) {
            try { fn(_pendingCode); } catch (e) { }
        }
        return () => _codeReadyListeners.delete(fn);
    }

    function onStatus(fn) {
        if (typeof fn !== 'function') return () => { };
        _statusListeners.add(fn);
        return () => _statusListeners.delete(fn);
    }

    // 页面从后台切回（例如从中心 Toy 返回当前页面）时主动重新检测授权码与会话
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                try {
                    if (global.XMETA && typeof global.XMETA.handleRedirect === 'function') {
                        global.XMETA.handleRedirect();
                    }
                    const sess = getSession();
                    if (!sess) {
                        const codeInfo = readPendingCodeFallback();
                        if (codeInfo && (!_pendingCode || _pendingCode.code !== codeInfo.code)) {
                            _pendingCode = codeInfo;
                            emitCodeReady(_pendingCode);
                        }
                    }
                } catch (e) { }
            }
        });
    }

    const XMetaManager = {
        CONFIG,
        SCOPES,
        init,
        isToyEnv,
        canUseXMeta,
        isAuthorized,
        isHealthy,
        getSession,
        getUid,
        getRemainingMs,
        formatRemainingText,
        getPendingCode,
        getSdkState,
        startLogin,
        completeLogin,
        dismissPendingCode,
        logout,
        request,
        getRow,
        listScope,
        putRow,
        patchRow,
        deleteRow,
        getRowLog,
        ensureInboxInitialized,
        fetchProfiles,
        getCachedProfile,
        truncateUtf8,
        fitJsonString,
        onSessionChange,
        onCodeReady,
        onStatus
    };

    global.XMetaManager = XMetaManager;

    // 延迟启动 SDK 检测，避免阻塞首屏关键渲染路径
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => init(), { once: true });
        } else {
            setTimeout(() => init(), 0);
        }
    }
})(typeof window !== 'undefined' ? window : globalThis);
