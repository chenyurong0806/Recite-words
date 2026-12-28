/**
 * IndexedDB 缓存与本地持久化引擎
 * Module: assets/js/core/storage.js
 */

/* ==========================================================================
   2. 离线缓存、本地数据库与工具函数
   ========================================================================== */
function safeJsonParse(str) {
    if (typeof str !== 'string') return str;
    const trimmed = str.trim();
    try {
        return JSON.parse(trimmed);
    } catch (e1) {
        const cleaned = trimmed.replace(/,\s*([\]}])/g, '$1');
        try {
            return JSON.parse(cleaned);
        } catch (e2) {
            throw e1;
        }
    }
}

/* ==========================================================================
   Toy 云存储合批防抖队列（遵守 SDK 频率限制与 307044 指数退避最佳实践）
   - 合并短时间内多次 key 写入为单次批量 setCloudStorage
   - 对未变化的 key 自动去重，零冗余请求
   - 严格按 UTF-8 字节校验 key(≤128B, 非 __ 开头) 与 value(≤1024B)
   - 命中 307044 限流时自动指数退避重试，避免放大限流
   ========================================================================== */
const ToyCloudStorageQueue = {
    _pending: {},
    _lastWritten: {},
    _timer: null,
    _flushing: false,
    _retryCount: 0,
    _maxRetries: 4,
    _debounceMs: 650,
    _baseBackoffMs: 2000,
    _rateLimitToastAt: 0,

    utf8ByteLength(str) {
        const s = String(str === undefined || str === null ? '' : str);
        try {
            if (typeof TextEncoder !== 'undefined') {
                return new TextEncoder().encode(s).length;
            }
        } catch (e) { }
        return unescape(encodeURIComponent(s)).length;
    },

    isValidKey(key) {
        if (!key || typeof key !== 'string') return false;
        if (key.startsWith('__')) return false;
        if (!/^[A-Za-z0-9_-]+$/.test(key)) return false;
        return this.utf8ByteLength(key) <= 128;
    },

    enqueue(items) {
        if (!items || typeof items !== 'object') return;
        if (typeof window === 'undefined' || !window.toy || typeof window.toy.setCloudStorage !== 'function') return;

        let changed = false;
        Object.keys(items).forEach((k) => {
            if (!this.isValidKey(k)) return;
            const v = String(items[k] === undefined || items[k] === null ? '' : items[k]);
            if (this.utf8ByteLength(v) > 1024) return;
            // 若和已成功写入或待写入的值完全一致，直接跳过
            if (Object.prototype.hasOwnProperty.call(this._pending, k)) {
                if (this._pending[k] === v) return;
            } else if (Object.prototype.hasOwnProperty.call(this._lastWritten, k) && this._lastWritten[k] === v) {
                return;
            }
            this._pending[k] = v;
            changed = true;
        });

        if (changed) {
            this._scheduleFlush(this._debounceMs);
        }
    },

    _scheduleFlush(delayMs) {
        if (this._timer) {
            clearTimeout(this._timer);
            this._timer = null;
        }
        this._timer = setTimeout(() => {
            this._timer = null;
            this.flush();
        }, Math.max(0, Number(delayMs) || 0));
    },

    async flush() {
        if (this._flushing) return;
        if (typeof window === 'undefined' || !window.toy || typeof window.toy.setCloudStorage !== 'function') return;
        const keys = Object.keys(this._pending);
        if (keys.length === 0) return;

        if (this._timer) {
            clearTimeout(this._timer);
            this._timer = null;
        }

        const batch = {};
        keys.forEach((k) => {
            batch[k] = this._pending[k];
            delete this._pending[k];
        });

        this._flushing = true;
        try {
            if (typeof window.toy.isSupport === 'function') {
                if (this._setCloudSupported === undefined) {
                    this._setCloudSupported = await window.toy.isSupport('setCloudStorage').catch(() => false);
                }
                if (!this._setCloudSupported) return;
            }
            await window.toy.setCloudStorage(batch);
            Object.keys(batch).forEach((k) => {
                this._lastWritten[k] = batch[k];
            });
            this._retryCount = 0;
        } catch (err) {
            const isRateLimited = Boolean(err && err.type === 'http_error' && Number(err.code) === 307044);
            if (isRateLimited && this._retryCount < this._maxRetries) {
                // 把本次未落盘的数据回合并（保留后续新写入的较新值）
                Object.keys(batch).forEach((k) => {
                    if (!Object.prototype.hasOwnProperty.call(this._pending, k)) {
                        this._pending[k] = batch[k];
                    }
                });
                const delay = this._baseBackoffMs * Math.pow(2, this._retryCount);
                this._retryCount += 1;
                const now = Date.now();
                if (now - this._rateLimitToastAt > 15000 && typeof showToast === 'function') {
                    this._rateLimitToastAt = now;
                    showToast('云端存档请求较频繁，将在稍后自动重试');
                }
                this._scheduleFlush(delay);
            } else {
                // 其他错误（未登录 / 参数错误 / 重试耗尽）静默记录，不立即原样重试放大限流
                this._retryCount = 0;
                console.warn('[ToyCloudStorageQueue] setCloudStorage failed:', err);
            }
        } finally {
            this._flushing = false;
            if (Object.keys(this._pending).length > 0 && !this._timer) {
                this._scheduleFlush(this._debounceMs);
            }
        }
    }
};

if (typeof window !== 'undefined') {
    window.ToyCloudStorageQueue = ToyCloudStorageQueue;
    window.flushToyCloudStorage = () => {
        try { ToyCloudStorageQueue.flush(); } catch (e) { }
    };
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                ToyCloudStorageQueue.flush();
            }
        });
    }
    window.addEventListener('pagehide', () => {
        ToyCloudStorageQueue.flush();
    });
}

function _getCookieSecurityPart() {
    const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:';
    let inCrossOriginFrame = false;
    try {
        inCrossOriginFrame = typeof window !== 'undefined' && window.self !== window.top;
    } catch (e) {
        inCrossOriginFrame = true;
    }
    if (isSecure) {
        return inCrossOriginFrame ? '; SameSite=None; Secure' : '; SameSite=Lax; Secure';
    }
    return '; SameSite=Lax';
}

function getCookie(name) {
    try {
        if (typeof document === 'undefined' || !document.cookie) return null;
        const matches = document.cookie.match(new RegExp('(?:^|; )' + encodeURIComponent(name).replace(/[\-\.\+\*]/g, '\\$&') + '=([^;]*)'));
        return matches ? decodeURIComponent(matches[1]) : null;
    } catch (e) {
        return null;
    }
}

function setCookie(name, val, days = 365) {
    try {
        if (typeof document === 'undefined') return;
        const expires = new Date(Date.now() + days * 864e5).toUTCString();
        const secPart = _getCookieSecurityPart();
        document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(val)}; expires=${expires}; path=/${secPart}`;
    } catch (e) { }
}

function removeCookie(name) {
    try {
        if (typeof document === 'undefined') return;
        const encoded = encodeURIComponent(name);
        const expired = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = `${encoded}=; ${expired}${_getCookieSecurityPart()}`;
        document.cookie = `${encoded}=; ${expired}; SameSite=Lax`;
        if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
            document.cookie = `${encoded}=; ${expired}; SameSite=None; Secure`;
            document.cookie = `${encoded}=; ${expired}; SameSite=Lax; Secure`;
        }
    } catch (e) { }
}
window.getCookie = getCookie;
window.setCookie = setCookie;
window.removeCookie = removeCookie;

// 仅允许极少数体积小的关键状态键写入 Cookie，彻底避免 Cookie 超过 4KB 上限导致登录态/版本标记被挤出淘汰
const COOKIE_WHITELIST_KEYS = new Set([
    'vocab_auth_session',
    'vocab_pk_user',
    'vocab_guest_name',
    'vocab_user_logged_out',
    'vocab_last_seen_version',
    'vocab_local_current_user',
    'vocab_device_unique_id'
]);

const CRITICAL_PERSIST_KEYS = new Set([
    'vocab_auth_session',
    'vocab_device_accounts',
    'vocab_pk_user',
    'vocab_guest_name',
    'vocab_user_logged_out',
    'vocab_last_seen_version',
    'vocab_local_current_user',
    'vocab_device_unique_id'
]);

function _shouldMirrorToCookie(key) {
    if (!key) return false;
    if (COOKIE_WHITELIST_KEYS.has(key)) return true;
    if (key.startsWith('vocab_read_activities_')) return true;
    return false;
}

function _compactAuthSessionForStorage(strVal, maxAvatarLen = 300) {
    try {
        const p = JSON.parse(strVal);
        if (p && typeof p === 'object') {
            const avatar = (typeof p.avatar === 'string' && p.avatar.length <= maxAvatarLen) ? p.avatar : '';
            const rawHash = (typeof p.authHash === 'string' && p.authHash.length <= 128)
                ? p.authHash
                : ((typeof p.hashedPassword === 'string' && p.hashedPassword.length <= 128) ? p.hashedPassword : '');
            return JSON.stringify({
                isLoggedIn: Boolean(p.isLoggedIn),
                type: p.type || 'cloud',
                username: p.username || '',
                avatar,
                openId: p.openId || '',
                authHash: rawHash
            });
        }
    } catch (e) { }
    return strVal;
}

// 申请持久化存储（防止移动端/PWA/Toy添加到主屏幕后本地存储被系统清理）
if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
    navigator.storage.persist().catch(() => {});
}

// PWA CacheStorage 冗余持久层：在 iOS/Android 独立 PWA 环境下作为 localStorage + IndexedDB 之外的第三重稳定持久化保障
const PwaCacheBackup = {
    CACHE_NAME: 'vocab-pwa-persist-v1',
    STATE_URL: '/_vocab_pwa_state_v1.json',
    _saveTimer: null,
    _restored: false,

    isSupported() {
        try {
            return typeof window !== 'undefined' &&
                (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
                typeof window.caches !== 'undefined' &&
                typeof window.caches.open === 'function' &&
                typeof Response === 'function';
        } catch (e) {
            return false;
        }
    },

    _collectPersistableSnapshot() {
        const snapshot = {};
        const addPair = (k, v) => {
            if (!k || v === null || v === undefined) return;
            if (!k.startsWith('vocab_') && k !== 'single_vocab_books') return;
            const s = String(v);
            // 避免把超大 base64 头像塞进快速快照，影响读写速度
            if (k === 'vocab_auth_session') {
                snapshot[k] = _compactAuthSessionForStorage(s, 300);
            } else if (s.length <= 65536) {
                snapshot[k] = s;
            }
        };
        try {
            if (SafeStorage.isAvailable && window.localStorage) {
                for (let i = 0; i < window.localStorage.length; i++) {
                    const k = window.localStorage.key(i);
                    addPair(k, window.localStorage.getItem(k));
                }
            }
        } catch (e) { }
        Object.keys(memoryStorageMap).forEach(k => addPair(k, memoryStorageMap[k]));
        return snapshot;
    },

    async flushNow() {
        if (!this.isSupported()) return false;
        if (this._saveTimer) {
            clearTimeout(this._saveTimer);
            this._saveTimer = null;
        }
        try {
            const snapshot = this._collectPersistableSnapshot();
            const cache = await window.caches.open(this.CACHE_NAME);
            const res = new Response(JSON.stringify({ updatedAt: Date.now(), kv: snapshot }), {
                headers: { 'Content-Type': 'application/json; charset=utf-8' }
            });
            await cache.put(this.STATE_URL, res);
            return true;
        } catch (e) {
            return false;
        }
    },

    scheduleSave(immediate = false) {
        if (!this.isSupported()) return;
        if (immediate) {
            this.flushNow().catch(() => { });
            return;
        }
        if (this._saveTimer) return;
        this._saveTimer = setTimeout(() => {
            this._saveTimer = null;
            this.flushNow().catch(() => { });
        }, 350);
    },

    async restore() {
        if (this._restored || !this.isSupported()) return false;
        this._restored = true;
        try {
            const cache = await window.caches.open(this.CACHE_NAME);
            const match = await cache.match(this.STATE_URL);
            if (!match) return false;
            const payload = await match.json();
            const kv = payload && payload.kv && typeof payload.kv === 'object' ? payload.kv : null;
            if (!kv) return false;
            let restoredAny = false;
            Object.keys(kv).forEach(k => {
                const v = kv[k];
                if (v === null || v === undefined) return;
                if (_shouldRestorePersistedKey(k, String(v))) {
                    memoryStorageMap[k] = String(v);
                    try {
                        if (SafeStorage.isAvailable) {
                            window.localStorage.setItem(k, String(v));
                        }
                    } catch (e) { }
                    restoredAny = true;
                }
            });
            return restoredAny;
        } catch (e) {
            return false;
        }
    }
};
if (typeof window !== 'undefined') {
    window.PwaCacheBackup = PwaCacheBackup;
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                PwaCacheBackup.flushNow().catch(() => { });
            }
        });
    }
    window.addEventListener('pagehide', () => {
        PwaCacheBackup.flushNow().catch(() => { });
    });
}

function _shouldRestorePersistedKey(key, persistedVal) {
    if (!key || persistedVal === null || persistedVal === undefined || persistedVal === '') return false;
    let cur = null;
    try {
        cur = SafeStorage.isAvailable ? window.localStorage.getItem(key) : null;
    } catch (e) { }
    if (cur === null || cur === '' || cur === 'null' || cur === 'undefined') {
        return true;
    }
    // 若当前 localStorage 仅存有临时游客值，而持久化层存有正式登录账号，优先恢复正式登录态
    if (key === 'vocab_pk_user' && String(cur).startsWith('游客') && !String(persistedVal).startsWith('游客')) {
        return true;
    }
    if (key === 'vocab_auth_session') {
        try {
            const curObj = JSON.parse(cur);
            const perObj = JSON.parse(persistedVal);
            if ((!curObj || !curObj.isLoggedIn) && perObj && perObj.isLoggedIn && perObj.username) {
                return true;
            }
        } catch (e) { }
    }
    return false;
}

const memoryStorageMap = {};
const SafeStorage = {
    isAvailable: (() => {
        try {
            const testKey = '__storage_test__';
            window.localStorage.setItem(testKey, testKey);
            window.localStorage.removeItem(testKey);
            return true;
        } catch (e) {
            return false;
        }
    })(),

    getItem(key) {
        if (!key) return null;
        try {
            if (this.isAvailable) {
                const val = window.localStorage.getItem(key);
                if (val !== null) return val;
            }
        } catch (e) { }
        if (Object.prototype.hasOwnProperty.call(memoryStorageMap, key)) {
            return memoryStorageMap[key];
        }
        // 苹果设备与移动端/独立容器兜底：尝试从 Cookie 读取
        try {
            const cookieVal = getCookie(key);
            if (cookieVal !== null) {
                memoryStorageMap[key] = cookieVal;
                try {
                    if (this.isAvailable) window.localStorage.setItem(key, cookieVal);
                } catch (e) { }
                return cookieVal;
            }
        } catch (e) { }
        return null;
    },

    setItem(key, value) {
        if (!key) return;
        const strVal = String(value);
        let savedToLS = false;
        try {
            if (this.isAvailable) {
                window.localStorage.setItem(key, strVal);
                savedToLS = true;
            }
        } catch (e) {
            console.warn('[SafeStorage] localStorage.setItem failed, retained in memory:', key, e);
        }
        if (!savedToLS) {
            memoryStorageMap[key] = strVal;
        } else if (Object.prototype.hasOwnProperty.call(memoryStorageMap, key)) {
            delete memoryStorageMap[key];
        }
        // 仅对精简白名单关键键写入 Cookie，确保永不超 4KB Cookie 容量导致登录态与版本已读标记被驱逐
        if (_shouldMirrorToCookie(key)) {
            const cookiePayload = (key === 'vocab_auth_session')
                ? _compactAuthSessionForStorage(strVal, 200)
                : strVal;
            if (cookiePayload.length < 1024) {
                try {
                    setCookie(key, cookiePayload, 365);
                } catch (e) { }
            }
        }
        // 异步镜像至 IndexedDB，保障 PWA/Toy 独立窗口全量本地持久化
        if (typeof VocabOfflineDB !== 'undefined' && typeof VocabOfflineDB.saveKV === 'function') {
            VocabOfflineDB.saveKV(key, strVal).catch(() => {});
        }
        // 同步镜像至 PWA CacheStorage（关键认证/版本/活动状态立即落盘，其余防抖合批）
        if (typeof PwaCacheBackup !== 'undefined') {
            const isCritical = CRITICAL_PERSIST_KEYS.has(key) || key.startsWith('vocab_read_activities_');
            PwaCacheBackup.scheduleSave(isCritical);
        }
        // 如果运行在 Toy 平台环境，将关键账号与登录凭证合批防抖写入云存储（遵守 value ≤ 1024 UTF-8 字节与防 307044 限流最佳实践）
        const inToyEnv = (typeof isToyEnvironment === 'function') ? isToyEnvironment() : false;
        if (inToyEnv && typeof window !== 'undefined' && (key === 'vocab_auth_session' || key === 'vocab_device_accounts' || key === 'vocab_pk_user' || key === 'vocab_guest_name')) {
            try {
                const toyPayload = {};
                if (key === 'vocab_auth_session') {
                    try {
                        const p = JSON.parse(strVal);
                        const compact = JSON.stringify({
                            isLoggedIn: Boolean(p.isLoggedIn),
                            type: p.type || 'cloud',
                            username: p.username || '',
                            openId: p.openId || ''
                        });
                        toyPayload['auth_session'] = compact;
                    } catch (e) {
                        toyPayload['auth_session'] = strVal;
                    }
                } else if (key === 'vocab_device_accounts') {
                    try {
                        const arr = JSON.parse(strVal);
                        if (Array.isArray(arr)) {
                            // 逐步缩减条数直至满足 ≤ 1024 UTF-8 字节约束
                            for (let take = Math.min(5, arr.length); take >= 1; take--) {
                                const compactArr = arr.slice(0, take).map(a => ({
                                    username: a.username,
                                    type: a.type || 'cloud',
                                    hashedPassword: a.hashedPassword || '',
                                    lastLoginTime: a.lastLoginTime || Date.now()
                                }));
                                const compactStr = JSON.stringify(compactArr);
                                if (ToyCloudStorageQueue.utf8ByteLength(compactStr) <= 1024) {
                                    toyPayload['device_accounts'] = compactStr;
                                    break;
                                }
                            }
                        }
                    } catch (e) { }
                } else if (key === 'vocab_pk_user') {
                    toyPayload['current_user'] = strVal;
                } else if (key === 'vocab_guest_name') {
                    toyPayload['guest_id'] = strVal;
                }
                if (Object.keys(toyPayload).length > 0) {
                    ToyCloudStorageQueue.enqueue(toyPayload);
                }
            } catch (e) { }
        }
    },

    removeItem(key) {
        if (!key) return;
        delete memoryStorageMap[key];
        try {
            if (this.isAvailable) {
                window.localStorage.removeItem(key);
            }
        } catch (e) { }
        try {
            removeCookie(key);
        } catch (e) { }
        if (typeof VocabOfflineDB !== 'undefined' && typeof VocabOfflineDB.deleteKV === 'function') {
            VocabOfflineDB.deleteKV(key).catch(() => {});
        }
        if (typeof PwaCacheBackup !== 'undefined') {
            PwaCacheBackup.scheduleSave(CRITICAL_PERSIST_KEYS.has(key));
        }
    },

    clear() {
        Object.keys(memoryStorageMap).forEach(k => delete memoryStorageMap[k]);
        try {
            if (this.isAvailable) {
                window.localStorage.clear();
            }
        } catch (e) { }
    }
};
window.SafeStorage = SafeStorage;

let localFolders = [];

const VocabOfflineDB = {
    dbName: 'VocabLocalBooksDB',
    version: 3,
    db: null,
    _initPromise: null,

    async init() {
        if (this.db) return this.db;
        if (this._initPromise) return this._initPromise;
        this._initPromise = new Promise((resolve) => {
            try {
                if (!window.indexedDB) {
                    resolve(null);
                    return;
                }
                const request = indexedDB.open(this.dbName, this.version);
                request.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains('books')) {
                        db.createObjectStore('books', { keyPath: 'id' });
                    }
                    if (!db.objectStoreNames.contains('folders')) {
                        db.createObjectStore('folders', { keyPath: 'id' });
                    }
                    if (!db.objectStoreNames.contains('kv_store')) {
                        db.createObjectStore('kv_store', { keyPath: 'k' });
                    }
                };
                request.onsuccess = (e) => {
                    this.db = e.target.result;
                    // 同步从 IndexedDB 恢复可能缺失的 localStorage 关键数据 (如账号信息、版本已读、活动已读、段位等)
                    try {
                        if (!this.db.objectStoreNames.contains('kv_store')) {
                            resolve(this.db);
                            return;
                        }
                        const tx = this.db.transaction('kv_store', 'readwrite');
                        const store = tx.objectStore('kv_store');
                        const req = store.getAll();
                        req.onsuccess = () => {
                            const list = req.result || [];
                            const idbKeys = new Set();
                            list.forEach(item => {
                                if (item && item.k && item.v !== undefined) {
                                    idbKeys.add(item.k);
                                    if (_shouldRestorePersistedKey(item.k, item.v)) {
                                        let restoredLS = false;
                                        try {
                                            if (SafeStorage.isAvailable) {
                                                window.localStorage.setItem(item.k, item.v);
                                                restoredLS = true;
                                            }
                                        } catch (err) { }
                                        if (!restoredLS) {
                                            memoryStorageMap[item.k] = item.v;
                                        }
                                    } else if (!SafeStorage.isAvailable && !Object.prototype.hasOwnProperty.call(memoryStorageMap, item.k)) {
                                        memoryStorageMap[item.k] = item.v;
                                    }
                                }
                            });
                            // 反向同步：若 localStorage 中存在 vocab_ 开头的数据但 IndexedDB 中尚未建立，自动同步进 IndexedDB
                            try {
                                if (SafeStorage.isAvailable && window.localStorage) {
                                    for (let i = 0; i < window.localStorage.length; i++) {
                                        const lsKey = window.localStorage.key(i);
                                        if (lsKey && lsKey.startsWith('vocab_') && !idbKeys.has(lsKey)) {
                                            const lsVal = window.localStorage.getItem(lsKey);
                                            if (lsVal !== null && lsVal !== undefined) {
                                                store.put({ k: lsKey, v: lsVal });
                                            }
                                        }
                                    }
                                }
                            } catch (syncErr) { }
                            resolve(this.db);
                        };
                        req.onerror = () => resolve(this.db);
                    } catch (err) {
                        resolve(this.db);
                    }
                };
                request.onerror = (e) => {
                    resolve(null);
                };
            } catch (err) {
                resolve(null);
            }
        });
        return this._initPromise;
    },

    async saveKV(key, val) {
        await this.init();
        if (!this.db) return false;
        return new Promise((resolve) => {
            try {
                const tx = this.db.transaction('kv_store', 'readwrite');
                const store = tx.objectStore('kv_store');
                store.put({ k: key, v: val });
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (e) {
                resolve(false);
            }
        });
    },

    async deleteKV(key) {
        await this.init();
        if (!this.db) return false;
        return new Promise((resolve) => {
            try {
                const tx = this.db.transaction('kv_store', 'readwrite');
                const store = tx.objectStore('kv_store');
                store.delete(key);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (e) {
                resolve(false);
            }
        });
    },

    async getAllBooks() {
        await this.init();
        if (!this.db) {
            try {
                return JSON.parse(SafeStorage.getItem('vocab_offline_books') || '[]');
            } catch (e) { return []; }
        }
        return new Promise((resolve) => {
            const tx = this.db.transaction('books', 'readonly');
            const store = tx.objectStore('books');
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
        });
    },

    async getBook(bookId) {
        await this.init();
        if (!this.db) {
            const list = await this.getAllBooks();
            return list.find(b => b.id === bookId) || null;
        }
        return new Promise((resolve) => {
            try {
                const tx = this.db.transaction('books', 'readonly');
                const store = tx.objectStore('books');
                const req = store.get(bookId);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            } catch (e) {
                resolve(null);
            }
        });
    },

    async saveBook(book) {
        await this.init();
        if (!this.db) {
            const list = await this.getAllBooks();
            const idx = list.findIndex(b => b.id === book.id);
            if (idx >= 0) list[idx] = book; else list.push(book);
            try { SafeStorage.setItem('vocab_offline_books', JSON.stringify(list)); } catch (e) { }
            return true;
        }
        return new Promise((resolve) => {
            const tx = this.db.transaction('books', 'readwrite');
            const store = tx.objectStore('books');
            const req = store.put(book);
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
        });
    },

    async deleteBook(bookId) {
        await this.init();
        if (!this.db) {
            const list = (await this.getAllBooks()).filter(b => b.id !== bookId);
            SafeStorage.setItem('vocab_offline_books', JSON.stringify(list));
            return true;
        }
        return new Promise((resolve) => {
            const tx = this.db.transaction('books', 'readwrite');
            const store = tx.objectStore('books');
            const req = store.delete(bookId);
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
        });
    },

    async getAllFolders() {
        await this.init();
        if (!this.db) {
            try {
                return JSON.parse(SafeStorage.getItem('vocab_offline_folders') || '[]');
            } catch (e) { return []; }
        }
        return new Promise((resolve) => {
            const tx = this.db.transaction('folders', 'readonly');
            const store = tx.objectStore('folders');
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
        });
    },

    async saveFolder(folder) {
        await this.init();
        if (!this.db) {
            const list = await this.getAllFolders();
            const idx = list.findIndex(f => f.id === folder.id);
            if (idx >= 0) list[idx] = folder; else list.push(folder);
            SafeStorage.setItem('vocab_offline_folders', JSON.stringify(list));
            return true;
        }
        return new Promise((resolve) => {
            const tx = this.db.transaction('folders', 'readwrite');
            const store = tx.objectStore('folders');
            const req = store.put(folder);
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
        });
    },

    async deleteFolder(folderId) {
        await this.init();
        if (!this.db) {
            const list = (await this.getAllFolders()).filter(f => f.id !== folderId);
            SafeStorage.setItem('vocab_offline_folders', JSON.stringify(list));
            return true;
        }
        return new Promise((resolve) => {
            const tx = this.db.transaction('folders', 'readwrite');
            const store = tx.objectStore('folders');
            const req = store.delete(folderId);
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
        });
    }
};

/**
 * 清理目前储存在 Toy 云储存中的所有词书残留数据
 */
// async function cleanToyLegacyBookStorage() {
//     if (typeof window !== 'undefined' && window.toy && typeof window.toy.getCloudStorage === 'function' && typeof window.toy.removeCloudStorage === 'function') {
//         try {
//             const allKeys = await window.toy.getCloudStorage();
//             if (allKeys && typeof allKeys === 'object') {
//                 const legacyKeys = Object.keys(allKeys).filter(k => {
//                     const lk = k.toLowerCase();
//                     return lk.includes('book') || lk.includes('doris') || lk.includes('word') || lk.startsWith('books_') || lk === 'cached_cloud_books';
//                 });
//                 if (legacyKeys.length > 0) {
//                     await window.toy.removeCloudStorage(legacyKeys);
//                     console.log('[Toy Storage] 已成功删除储存于 Toy 云储存中的词书残留数据:', legacyKeys);
//                 }
//             }
//         } catch (e) {
//             console.warn('[Toy Storage] 清理云端词书残留异常:', e);
//         }
//     }
// }
// window.cleanToyLegacyBookStorage = cleanToyLegacyBookStorage;


