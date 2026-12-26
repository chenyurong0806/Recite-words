/**
 * 活动系统管理器 (ActivityManager)
 * Module: assets/js/managers/activity-manager.js
 *
 * 核心功能：
 * 1. 首页“活动”入口状态与未读数徽标管理（离线模式不显示）
 * 2. 平台活动过滤：关注和视频互动活动仅在 Toy 平台显示
 * 3. 活动中心页面 (#view-activity) 与独立活动详情页面 (#view-activity-detail)
 * 4. 活动 1: 关注 up 主 (Toy平台，一次性，通过 toy.getAuthorRelation() 检测，奖励段位保护卡)
 * 5. 活动 2: 视频互动 (Toy平台，动态通过 toy.getAuthorVideoRange() 拉取作者所有含“词迹”二字的视频，
 *            通过 toy.getVideoUserActions() 批量核验，每个视频的点赞/收藏/投币均可独立领取排位翻倍卡)
 */

function openActivityView() {
    if (typeof window === 'undefined' || !window.ActivityManager) return;
    if (!window.ActivityManager.isAvailable()) {
        if (typeof showToast === 'function') showToast('离线模式下无法查看活动');
        return;
    }
    window.ActivityManager.markAllActivitiesAsRead();
    const badgeEl = document.getElementById('hub-activity-unread-badge');
    if (badgeEl) badgeEl.style.display = 'none';
    const appBarBadgeEl = document.getElementById('hub-appbar-activity-unread-badge');
    if (appBarBadgeEl) appBarBadgeEl.style.display = 'none';

    window.ActivityManager.renderActivitiesView();
    if (typeof switchView === 'function') {
        switchView('view-activity');
    }
    if (window.ActivityManager.canDetectTasks()) {
        window.ActivityManager.refreshAllActivityStates({ silent: true }).catch(() => { });
    } else {
        window.ActivityManager.syncClaimsFromCloud({ force: true }).catch(() => { });
    }
    if (typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
        CoinManager.syncFromCloud({ force: false }).catch(() => { });
    }
    if (typeof window.ActivityManager.syncCrisisContractFromCloud === 'function') {
        window.ActivityManager.syncCrisisContractFromCloud({ force: false }).catch(() => { });
    }
}

function exitActivityView() {
    if (typeof switchView === 'function') {
        switchView('view-hub', { direction: 'back' });
    }
    if (typeof window !== 'undefined' && window.ActivityManager) {
        window.ActivityManager.updateBadge();
    }
}

function openActivityDetailView(activityId) {
    if (typeof window !== 'undefined' && window.ActivityManager) {
        window.ActivityManager.openDetailView(activityId);
    }
}

function exitActivityDetailView() {
    if (typeof window !== 'undefined' && window.ActivityManager) {
        window.ActivityManager.closeDetailView();
    } else if (typeof switchView === 'function') {
        switchView('view-activity', { direction: 'back' });
    }
}

function openActivityModal() {
    return openActivityView();
}

(function (window) {
    'use strict';

    const AUTHOR_MID = '1569750390';
    // 词迹主站与危机合约独立 Toy 的 slug 配置（危机合约发布为独立 Toy 后填入 CRISIS_CONTRACT_TOY_SLUG）
    const RECITE_WORDS_TOY_SLUG = 'cyr';
    const CRISIS_CONTRACT_TOY_SLUG = 'crisis-contract';
    const CRISIS_MAX_SCORE = 1000;
    const CRISIS_BOARD_ID = 2;
    // B站创作中心「共享存档」ID（创建后填入，形如 st_xxxxxxxxxxxxxxxx；支持通过 window.TOY_SHARED_STORAGE_ID 覆盖）
    const CRISIS_SHARED_STORAGE_ID = 'st_dq7p922f2kwuwjre';
    const CRISIS_SHARED_STORAGE_KEYS = ['cc_best_score', 'cc_best_rank', 'cc_best_tier', 'cc_best_at', 'cc_cleared_count', 'cc_total_runs'];
    function getCrisisSharedStorageId() {
        const raw = (typeof window !== 'undefined' && window.TOY_SHARED_STORAGE_ID)
            ? window.TOY_SHARED_STORAGE_ID
            : CRISIS_SHARED_STORAGE_ID;
        return String(raw || '').trim();
    }
    const CRISIS_CONTRACT_TASKS = [
        { taskId: 'cc_first_clear', rankCode: 'C', reqClear: 1, reqScore: 80, coins: 30, itemLabel: '' },
        { taskId: 'cc_score_100', rankCode: 'B', reqClear: 1, reqScore: 240, coins: 40, itemLabel: '' },
        { taskId: 'cc_score_340', rankCode: 'A', reqClear: 1, reqScore: 340, coins: 60, itemLabel: '' },
        { taskId: 'cc_score_520', rankCode: 'S', reqClear: 1, reqScore: 560, coins: 80, itemLabel: '' },
        { taskId: 'cc_score_700', rankCode: 'V', reqClear: 1, reqScore: 880, coins: 120, itemLabel: '' },
        { taskId: 'cc_score_940', rankCode: 'φ', reqClear: 1, reqScore: 1000, coins: 200, itemLabel: '段位保护卡 ×1' }
    ];

    function getCrisisRankByScore(score, maxScore = CRISIS_MAX_SCORE) {
        const s = Math.max(0, Math.round(Number(score) || 0));
        const cap = Math.max(100, Math.round(Number(maxScore) || CRISIS_MAX_SCORE));
        if (s >= cap) return { code: 'φ', tier: 'phi' };
        if (s >= 880) return { code: 'V', tier: 'v' };
        if (s >= 560) return { code: 'S', tier: 's' };
        if (s >= 340) return { code: 'A', tier: 'a' };
        if (s >= 240) return { code: 'B', tier: 'b' };
        if (s >= 80) return { code: 'C', tier: 'c' };
        return { code: 'F', tier: 'f' };
    }

    function normalizeCrisisRankTier(codeOrTier) {
        const raw = String(codeOrTier || 'f').trim();
        const low = raw.toLowerCase();
        if (raw === 'φ' || low === 'phi' || low === 'max') return 'phi';
        if (low === 'v_fc' || low === 'v+' || low === 'blue_v') return 'v_fc';
        if (low === 'v' || low === 'sss') return 'v';
        if (low === 's' || low === 'ss') return 's';
        if (low === 'a') return 'a';
        if (low === 'b') return 'b';
        if (low === 'c') return 'c';
        return 'f';
    }

    function renderCrisisRankBadgeHtml(codeOrScore, size = 20, maxScore = CRISIS_MAX_SCORE) {
        let code = 'F';
        let tier = 'f';
        if (typeof codeOrScore === 'number') {
            const info = getCrisisRankByScore(codeOrScore, maxScore);
            code = info.code;
            tier = info.tier;
        } else {
            tier = normalizeCrisisRankTier(codeOrScore);
            code = tier === 'phi' ? 'φ' : tier.toUpperCase();
        }
        return `<span class="crisis-dlg-grade-chip" data-rank="${tier}" title="评级 ${safeEscapeHtml(code)}" aria-label="评级 ${safeEscapeHtml(code)}"><svg class="crisis-rank-glyph-svg" width="${size}" height="${size}" aria-hidden="true"><use href="#cc-rank-icon-${tier}"/></svg></span>`;
    }
    const RELATED_VIDEO_KEYWORD = '词迹';
    const VIDEO_CACHE_TTL_MS = 3 * 60 * 1000; // 3 分钟内复用已拉取视频列表，手动刷新可强制更新
    const VIDEO_RANGE_WINDOW_SEC = 365 * 86400;
    const VIDEO_RANGE_MAX_WINDOWS = 3; // 向前回溯最多 3 年
    const VIDEO_RANGE_MAX_PAGES_PER_WINDOW = 20;

    function safeEscapeHtml(str) {
        if (typeof escapeHtml === 'function') return escapeHtml(str);
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatVideoDuration(sec) {
        const total = Math.max(0, Math.floor(Number(sec) || 0));
        if (!total) return '';
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        if (h > 0) {
            return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function formatPublishDate(unixSec) {
        const ts = Number(unixSec) || 0;
        if (!ts) return '';
        try {
            const d = new Date(ts * 1000);
            if (isNaN(d.getTime())) return '';
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        } catch (e) {
            return '';
        }
    }

    function normalizeCoverUrl(url) {
        if (!url || typeof url !== 'string') return '';
        const trimmed = url.trim();
        if (trimmed.startsWith('//')) return 'https:' + trimmed;
        if (trimmed.startsWith('http://')) return trimmed.replace(/^http:\/\//i, 'https://');
        return trimmed;
    }

    const ActivityManager = {
        _activities: [],
        _records: {},
        _readActivityIds: new Set(),
        _seenBadgeSignatures: {},
        _hasNotifiedCompleted: {},
        _activeDetailId: null,
        _relatedVideos: [],
        _videosLoadedAt: 0,
        _isLoadingVideos: false,
        _videosLoadError: '',
        _isRefreshing: false,
        _currentUsername: '',
        _claimingKeys: new Set(),
        _isClaimingAll: false,
        _isClaimingAllCenter: false,
        _cloudClaimsSyncedForUser: '',
        _cloudClaimsSyncPromise: null,
        _legacySyncedUsers: new Set(),
        _crisisCloudProfile: null,
        _crisisCloudUser: '',
        _crisisCloudSyncedAt: 0,
        _crisisCloudSyncPromise: null,
        _crisisHandoffToken: '',
        _crisisHandoffTokenAt: 0,
        _crisisHandoffTokenUser: '',
        _crisisLeaderboardTab: 'third_party',
        _crisisDialogsBound: false,
        _crisisPortraitDismissed: false,

        isAvailable() {
            if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
            return true;
        },

        isToyPlatform() {
            if (typeof isToyEnvironment === 'function') return isToyEnvironment();
            return Boolean(
                (typeof isBilibiliToy !== 'undefined' && isBilibiliToy) ||
                (typeof window !== 'undefined' && (window.isBilibiliToy || window.__toyHandshakeSucceeded || window.__toyContainerState || window.__cachedToyGuestId))
            );
        },

        isGuest() {
            const u = this.getCurrentUsername();
            if (!u) return true;
            if (typeof LevelManager !== 'undefined' && typeof LevelManager.isGuestUser === 'function') {
                return LevelManager.isGuestUser(u);
            }
            return u.startsWith('游客') || u === 'guest';
        },

        canParticipateActivity(act = null) {
            if (!this.isAvailable()) return false;
            const p = act ? (act.platform || act.targetPlatform) : 'toy';
            if (p === 'toy' || p === 'bilibili_toy') {
                return this.isToyPlatform();
            }
            return true;
        },

        canDetectTasks() {
            if (!this.isToyPlatform()) return false;
            if (this.isGuest()) return false;
            if (typeof window === 'undefined') return false;
            return Boolean(
                window.toy && (
                    typeof window.toy.getAuthorRelation === 'function' ||
                    typeof window.toy.getVideoUserActions === 'function' ||
                    typeof window.toy.getAuthorVideoRange === 'function'
                )
            );
        },

        canFetchAuthorVideos() {
            if (!this.isToyPlatform()) return false;
            return Boolean(
                typeof window !== 'undefined' &&
                window.toy &&
                typeof window.toy.getAuthorVideoRange === 'function'
            );
        },

        isBiliAppEnv() {
            return this.canDetectTasks();
        },

        isToyBiliUser() {
            const isToy = this.isToyPlatform();
            const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
                ? currentUserProfile
                : (window.currentUserProfile || null);
            const isBili = Boolean(profile && profile.isLoggedIn && profile.type === 'bilibili');
            return isToy && isBili;
        },

        getCurrentUsername() {
            if (typeof currentUser !== 'undefined' && currentUser && !currentUser.startsWith('游客')) {
                return currentUser;
            }
            const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile) ? currentUserProfile : null;
            if (profile && profile.username) return profile.username;
            return '';
        },

        getCurrentToyOpenId() {
            const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
                ? currentUserProfile
                : (window.currentUserProfile || null);
            const id = (profile && (profile.openId || profile.toyOpenId)) || '';
            return String(id || '').trim();
        },

        async init() {
            const u = this.getCurrentUsername();
            if (this._currentUsername && this._currentUsername !== u) {
                this._claimingKeys = new Set();
                this._isClaimingAll = false;
                this._cloudClaimsSyncedForUser = '';
                this._cloudClaimsSyncPromise = null;
            }
            this._currentUsername = u || '';
            this.loadState();
            this.initActivitiesList();
            this.updateBadge();
            if (this.isAvailable() && !this.isGuest() && u) {
                this.syncClaimsFromCloud().catch(() => { });
            }
        },

        resetForUser(username) {
            const u = (username && !String(username).startsWith('游客')) ? String(username).trim() : '';
            this._currentUsername = u;
            this._records = {};
            this._readActivityIds = new Set();
            this._seenBadgeSignatures = {};
            this._claimingKeys = new Set();
            this._isClaimingAll = false;
            this._cloudClaimsSyncedForUser = '';
            this._cloudClaimsSyncPromise = null;
            this._crisisCloudProfile = null;
            this._crisisCloudUser = '';
            this._crisisCloudSyncedAt = 0;
            this._crisisCloudSyncPromise = null;
            this._crisisHandoffToken = '';
            this._crisisHandoffTokenAt = 0;
            this._crisisHandoffTokenUser = '';
            if (u) {
                this.loadState(u);
                this.updateBadge();
                if (this.isAvailable()) {
                    this.syncClaimsFromCloud({ force: true }).catch(() => { });
                    this.syncCrisisContractFromCloud({ force: true }).catch(() => { });
                }
            } else {
                this.updateBadge();
            }
        },

        loadState(targetUser = null) {
            const u = targetUser || this.getCurrentUsername() || 'guest';
            try {
                const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                    ? (SafeStorage.getItem(`vocab_activity_records_${u}`) || localStorage.getItem(`vocab_activity_records_${u}`))
                    : localStorage.getItem(`vocab_activity_records_${u}`);
                this._records = raw ? JSON.parse(raw) : {};
            } catch (e) {
                this._records = {};
            }

            try {
                const rawRead = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                    ? (SafeStorage.getItem(`vocab_read_activities_${u}`) || localStorage.getItem(`vocab_read_activities_${u}`))
                    : localStorage.getItem(`vocab_read_activities_${u}`);
                this._readActivityIds = rawRead ? new Set(JSON.parse(rawRead)) : new Set();
            } catch (e) {
                this._readActivityIds = new Set();
            }

            try {
                const rawSeen = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                    ? (SafeStorage.getItem(`vocab_activity_seen_badges_${u}`) || localStorage.getItem(`vocab_activity_seen_badges_${u}`))
                    : localStorage.getItem(`vocab_activity_seen_badges_${u}`);
                const parsedSeen = rawSeen ? JSON.parse(rawSeen) : {};
                this._seenBadgeSignatures = (parsedSeen && typeof parsedSeen === 'object') ? parsedSeen : {};
            } catch (e) {
                this._seenBadgeSignatures = {};
            }

            try {
                const rawVideos = localStorage.getItem('vocab_activity_related_videos_v2');
                if (rawVideos) {
                    const parsed = JSON.parse(rawVideos);
                    if (Array.isArray(parsed)) {
                        this._relatedVideos = parsed.filter(v => v && v.bvid && String(v.title || '').includes(RELATED_VIDEO_KEYWORD));
                    }
                }
            } catch (e) {
                this._relatedVideos = [];
            }
        },

        saveState() {
            const u = this.getCurrentUsername() || 'guest';
            try {
                const recStr = JSON.stringify(this._records);
                const readStr = JSON.stringify(Array.from(this._readActivityIds));
                const seenStr = JSON.stringify(this._seenBadgeSignatures || {});
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                    SafeStorage.setItem(`vocab_activity_records_${u}`, recStr);
                    SafeStorage.setItem(`vocab_read_activities_${u}`, readStr);
                    SafeStorage.setItem(`vocab_activity_seen_badges_${u}`, seenStr);
                }
                localStorage.setItem(`vocab_activity_records_${u}`, recStr);
                localStorage.setItem(`vocab_read_activities_${u}`, readStr);
                localStorage.setItem(`vocab_activity_seen_badges_${u}`, seenStr);
            } catch (e) { }
        },

        _makeClaimKey(activityId, taskId, bvid = null) {
            if (activityId === 'act_bili_follow') {
                return 'act_bili_follow';
            }
            if (activityId === 'act_bili_video_interaction' && bvid) {
                const actionMap = {
                    task_video_like: 'like',
                    task_video_fav: 'fav',
                    task_video_coin: 'coin',
                    like: 'like',
                    fav: 'fav',
                    coin: 'coin'
                };
                const action = actionMap[taskId];
                if (action) {
                    return `video:${String(bvid).trim()}:${action}`;
                }
            }
            return '';
        },

        _collectLocalClaimedKeys(records = null) {
            const src = records || this._records || {};
            const keys = [];
            if (src.act_bili_follow && src.act_bili_follow.claimed) {
                keys.push('act_bili_follow');
            }
            if (src.videoTasks && typeof src.videoTasks === 'object') {
                Object.keys(src.videoTasks).forEach(bvid => {
                    const vt = src.videoTasks[bvid];
                    if (!vt || typeof vt !== 'object') return;
                    const cleanBvid = String(bvid).trim();
                    if (!cleanBvid) return;
                    if (vt.likeClaimed) keys.push(`video:${cleanBvid}:like`);
                    if (vt.favClaimed) keys.push(`video:${cleanBvid}:fav`);
                    if (vt.coinClaimed) keys.push(`video:${cleanBvid}:coin`);
                });
            }
            return keys;
        },

        _applyClaimKeyToRecords(claimKey) {
            if (!claimKey || typeof claimKey !== 'string') return false;
            const key = claimKey.trim();
            if (key === 'act_bili_follow') {
                const prev = this._records.act_bili_follow || { completed: false, claimed: false };
                const changed = !prev.claimed || !prev.completed;
                this._records.act_bili_follow = {
                    ...prev,
                    completed: true,
                    claimed: true
                };
                return changed;
            }
            const m = key.match(/^video:([^:]+):(like|fav|coin)$/);
            if (m) {
                const bvid = m[1];
                const action = m[2];
                const vt = this._ensureVideoRecord(bvid);
                const compKey = `${action}Completed`;
                const claimedKey = `${action}Claimed`;
                const changed = !vt[claimedKey] || !vt[compKey];
                vt[compKey] = true;
                vt[claimedKey] = true;
                return changed;
            }
            return false;
        },

        _isClaimKeyInRecords(records, claimKey) {
            if (!records || typeof records !== 'object' || !claimKey) return false;
            if (claimKey === 'act_bili_follow') {
                return Boolean(records.act_bili_follow && records.act_bili_follow.claimed);
            }
            const m = claimKey.match(/^video:([^:]+):(like|fav|coin)$/);
            if (m) {
                const vt = records.videoTasks && records.videoTasks[m[1]];
                if (!vt) return false;
                return Boolean(vt[`${m[2]}Claimed`]);
            }
            return false;
        },

        mergeExternalRecords(externalRecords) {
            if (!externalRecords || typeof externalRecords !== 'object') return false;
            let changed = false;
            const keys = this._collectLocalClaimedKeys(externalRecords);
            keys.forEach(k => {
                if (this._applyClaimKeyToRecords(k)) changed = true;
            });
            if (externalRecords.act_bili_follow && externalRecords.act_bili_follow.completed) {
                const cur = this._records.act_bili_follow || { completed: false, claimed: false };
                if (!cur.completed) {
                    cur.completed = true;
                    this._records.act_bili_follow = cur;
                    changed = true;
                }
            }
            if (externalRecords.videoTasks && typeof externalRecords.videoTasks === 'object') {
                Object.keys(externalRecords.videoTasks).forEach(bvid => {
                    const ext = externalRecords.videoTasks[bvid];
                    if (!ext || typeof ext !== 'object') return;
                    const vt = this._ensureVideoRecord(bvid);
                    ['likeCompleted', 'favCompleted', 'coinCompleted'].forEach(f => {
                        if (ext[f] && !vt[f]) {
                            vt[f] = true;
                            changed = true;
                        }
                    });
                });
            }
            if (changed) {
                this.saveState();
                this.updateBadge();
                this._rerenderIfListActive();
                if (this._activeDetailId) {
                    this._rerenderIfDetailActive(this._activeDetailId);
                }
            }
            return changed;
        },

        _isRpcMissingError(error) {
            if (!error) return false;
            const code = String(error.code || '');
            const msg = String(error.message || error.details || error.hint || '');
            return code === 'PGRST202' ||
                code === '42883' ||
                msg.includes('Could not find the function') ||
                msg.includes('does not exist');
        },

        /**
         * 从 Supabase 云端拉取当前账号（及当前 Toy B站用户）的已领取活动记录，作为防重唯一权威来源
         */
        async syncClaimsFromCloud({ force = false } = {}) {
            if (!this.isAvailable() || this.isGuest()) return false;
            const u = this.getCurrentUsername();
            if (!u) return false;
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
                this._cloudClaimsSyncedForUser = u;
                return true;
            }
            if (typeof sbClient === 'undefined' || !sbClient) return false;

            if (!force && this._cloudClaimsSyncedForUser === u) {
                return true;
            }
            if (this._cloudClaimsSyncPromise) {
                return this._cloudClaimsSyncPromise;
            }

            const openId = this.getCurrentToyOpenId();
            const job = (async () => {
                try {
                    // 1. 若本地存在旧版本已领取记录，静默补记到云端防重表（绝不重复发道具）
                    if (!this._legacySyncedUsers.has(u) && typeof sbClient.rpc === 'function') {
                        const localClaimed = this._collectLocalClaimedKeys();
                        if (localClaimed.length > 0) {
                            const { error: legErr } = await sbClient.rpc('sync_legacy_activity_claims', {
                                p_username: u,
                                p_claim_keys: localClaimed,
                                p_toy_open_id: openId || null
                            });
                            if (!legErr || this._isRpcMissingError(legErr)) {
                                this._legacySyncedUsers.add(u);
                            }
                        } else {
                            this._legacySyncedUsers.add(u);
                        }
                    }

                    // 2. 从云端防重表拉取已领取记录
                    let syncedOk = false;
                    let changed = false;

                    if (typeof sbClient.rpc === 'function') {
                        const { data, error } = await sbClient.rpc('get_user_activity_claims', {
                            p_username: u,
                            p_toy_open_id: openId || null
                        });
                        if (!error && Array.isArray(data)) {
                            data.forEach(row => {
                                if (row && row.claim_key && this._applyClaimKeyToRecords(row.claim_key)) {
                                    changed = true;
                                }
                            });
                            syncedOk = true;
                        } else if (error && !this._isRpcMissingError(error)) {
                            console.warn('[ActivityManager] get_user_activity_claims warning:', error);
                        }
                    }

                    // 3. 兼容兜底：若云端尚未执行防重 SQL，则从 user_accounts.user_data.activity_records 读取
                    if (!syncedOk && typeof sbClient.from === 'function') {
                        const { data: userRow, error: userErr } = await sbClient
                            .from('user_accounts')
                            .select('user_data')
                            .eq('username', u)
                            .maybeSingle();
                        if (!userErr && userRow && userRow.user_data && userRow.user_data.activity_records) {
                            if (this.mergeExternalRecords(userRow.user_data.activity_records)) {
                                changed = true;
                            }
                            syncedOk = true;
                        }
                    }

                    if (syncedOk) {
                        this._cloudClaimsSyncedForUser = u;
                    }
                    if (changed) {
                        this.saveState();
                        this.updateBadge();
                        this._rerenderIfListActive();
                        if (this._activeDetailId) {
                            this._rerenderIfDetailActive(this._activeDetailId);
                        }
                    }
                    return syncedOk;
                } catch (e) {
                    console.warn('[ActivityManager] syncClaimsFromCloud error:', e);
                    return false;
                } finally {
                    this._cloudClaimsSyncPromise = null;
                }
            })();

            this._cloudClaimsSyncPromise = job;
            return job;
        },

        /**
         * 通过 Supabase 原子防重 RPC 领取奖励；若数据库尚未执行 SQL，则退化为 user_accounts 云端校验写入兜底
         */
        async _claimRewardViaCloud({ activityId, taskId, bvid = null, claimKey, itemType, durationDays = 30 }) {
            if (!this.isAvailable()) {
                return { status: 'error', message: '离线模式下无法领取活动奖励' };
            }
            const u = this.getCurrentUsername();
            if (!u || this.isGuest()) {
                return { status: 'error', message: '登录账号才可以领取奖励！' };
            }
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
                if (this._isClaimKeyInRecords(this._records, claimKey)) {
                    return { status: 'already_claimed', message: '该奖励已经领取过了' };
                }
                this._applyClaimKeyToRecords(claimKey);
                this.saveState();
                let grantedItem = null;
                if (typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                    grantedItem = await ItemManager.grantItem(u, itemType, durationDays);
                }
                if (typeof syncAllUserDataToCloud === 'function') {
                    syncAllUserDataToCloud(u, { force: true, silent: true }).catch(() => { });
                }
                return { status: 'claimed', item: grantedItem };
            }
            if (typeof sbClient === 'undefined' || !sbClient) {
                return { status: 'error', message: '云端连接未就绪，请稍后重试' };
            }

            const openId = this.getCurrentToyOpenId();

            // 优先使用服务端原子防重 RPC (claim_activity_reward)
            if (typeof sbClient.rpc === 'function') {
                try {
                    const { data, error } = await sbClient.rpc('claim_activity_reward', {
                        p_username: u,
                        p_activity_id: activityId,
                        p_task_id: taskId,
                        p_bvid: bvid || null,
                        p_toy_open_id: openId || null
                    });

                    if (!error && data && typeof data === 'object') {
                        if (data.status === 'claimed') {
                            this._applyClaimKeyToRecords(claimKey);
                            this.saveState();
                            if (typeof ItemManager !== 'undefined') {
                                if (data.item && typeof ItemManager.addClaimedItemToCache === 'function') {
                                    ItemManager.addClaimedItemToCache(u, data.item);
                                } else if (typeof ItemManager.fetchUserItems === 'function') {
                                    ItemManager.fetchUserItems(true).catch(() => { });
                                }
                            }
                            if (typeof syncAllUserDataToCloud === 'function') {
                                syncAllUserDataToCloud(u, { force: true, silent: true }).catch(() => { });
                            }
                            return { status: 'claimed', item: data.item || null };
                        }
                        if (data.status === 'already_claimed') {
                            this._applyClaimKeyToRecords(claimKey);
                            this.saveState();
                            return { status: 'already_claimed', message: data.message || '该奖励已经领取过了' };
                        }
                        return { status: 'error', message: data.message || '领取失败，请稍后重试' };
                    }

                    if (error && !this._isRpcMissingError(error)) {
                        console.warn('[ActivityManager] claim_activity_reward rpc error:', error);
                        return { status: 'error', message: '网络异常，领取失败，请稍后重试' };
                    }
                    // 若 error 为函数未部署，则继续进入下方 user_accounts 云端校验兜底
                    if (error) {
                        console.warn('[ActivityManager] 未检测到 Supabase RPC claim_activity_reward，已启用 user_accounts 云端防重兜底。请尽快在 Supabase SQL Editor 执行 scripts/supabase_activity_claims.sql。');
                    }
                } catch (e) {
                    console.warn('[ActivityManager] claim_activity_reward exception:', e);
                    return { status: 'error', message: '网络异常，领取失败，请稍后重试' };
                }
            }

            // 兼容兜底：在 Supabase 尚未部署 user_activity_claims SQL 时，先读云端 user_accounts.user_data.activity_records 防重并强制落库
            try {
                const { data: userRow, error: fetchErr } = await sbClient
                    .from('user_accounts')
                    .select('user_data')
                    .eq('username', u)
                    .maybeSingle();

                if (fetchErr || !userRow) {
                    return { status: 'error', message: '云端账号校验失败，请检查网络后重试' };
                }

                const ud = (userRow.user_data && typeof userRow.user_data === 'object') ? { ...userRow.user_data } : {};
                const cloudAct = (ud.activity_records && typeof ud.activity_records === 'object') ? ud.activity_records : {};
                if (this._isClaimKeyInRecords(cloudAct, claimKey)) {
                    this._applyClaimKeyToRecords(claimKey);
                    this.saveState();
                    return { status: 'already_claimed', message: '该奖励已经领取过了' };
                }

                // 先把防重标记写回云端 user_accounts.user_data，确认云端落库成功后再发放道具
                const nextAct = JSON.parse(JSON.stringify(cloudAct));
                if (claimKey === 'act_bili_follow') {
                    nextAct.act_bili_follow = { ...(nextAct.act_bili_follow || {}), completed: true, claimed: true };
                } else {
                    const m = claimKey.match(/^video:([^:]+):(like|fav|coin)$/);
                    if (m) {
                        if (!nextAct.videoTasks) nextAct.videoTasks = {};
                        const prevVt = nextAct.videoTasks[m[1]] || {};
                        nextAct.videoTasks[m[1]] = {
                            ...prevVt,
                            [`${m[2]}Completed`]: true,
                            [`${m[2]}Claimed`]: true
                        };
                    }
                }
                ud.activity_records = nextAct;
                const nowIso = new Date().toISOString();
                ud.updated_at = nowIso;

                const { data: updRows, error: updErr } = await sbClient
                    .from('user_accounts')
                    .update({ user_data: ud, updated_at: nowIso })
                    .eq('username', u)
                    .select('username');

                if (updErr || !updRows || updRows.length === 0) {
                    return { status: 'error', message: '云端记录写入失败，请稍后重试' };
                }

                this._applyClaimKeyToRecords(claimKey);
                this.saveState();

                let grantedItem = null;
                if (typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                    grantedItem = await ItemManager.grantItem(u, itemType, durationDays);
                }
                return { status: 'claimed', item: grantedItem };
            } catch (e) {
                console.warn('[ActivityManager] fallback cloud claim error:', e);
                return { status: 'error', message: '网络异常，领取失败，请稍后重试' };
            }
        },

        saveRelatedVideosCache() {
            try {
                localStorage.setItem('vocab_activity_related_videos_v2', JSON.stringify(this._relatedVideos || []));
            } catch (e) { }
        },

        initActivitiesList() {
            this._activities = [
                {
                    id: 'act_crisis_contract',
                    title: '危机合约：溯迹行动',
                    type: 'event',
                    typeLabel: '高难挑战',
                    icon: 'crisis',
                    theme: 'crisis',
                    platform: 'all',
                    toySlug: CRISIS_CONTRACT_TOY_SLUG,
                    entryUrl: './crisis-contract/index.html?from=recite',
                    rewardPreview: '满配 1000',
                    summary: '高难词汇协议挑战',
                    tasks: []
                },
                {
                    id: 'act_daily_tasks',
                    title: '每日任务',
                    type: 'daily',
                    typeLabel: '每日重置',
                    icon: 'coin',
                    theme: 'gold',
                    platform: 'all',
                    rewardPreview: '每日领词币',
                    summary: '每日签到、学习、复习、排位首胜与晒成绩均可领词币。',
                    tasks: [
                        { taskId: 'daily_checkin', title: '每日签到', rewardDesc: '+5 词币（第7天 +30）' },
                        { taskId: 'daily_first_learn', title: '每日首组学习', rewardDesc: '+10 词币' },
                        { taskId: 'daily_first_review', title: '每日首组复习', rewardDesc: '+10 词币' },
                        { taskId: 'daily_ranked_first_win', title: '每日排位首胜', rewardDesc: '+10 词币' },
                        { taskId: 'daily_first_share', title: '每日首次晒成绩', rewardDesc: '+5 词币' }
                    ]
                },
                {
                    id: 'act_bili_follow',
                    title: '关注作者 B 站账号',
                    type: 'once',
                    typeLabel: '一次性',
                    icon: 'person_add',
                    theme: 'primary',
                    platform: 'toy',
                    rewardPreview: '段位保护卡 ×1',
                    summary: '关注作者 B 站账号，即可领取【段位保护卡】！',
                    tasks: [
                        {
                            taskId: 'task_follow_author',
                            title: '关注作者 B 站账号',
                            rewardType: 'tier_protect',
                            rewardDesc: '段位保护卡 ×1 (30天有效)'
                        }
                    ]
                },
                {
                    id: 'act_bili_video_interaction',
                    title: '视频互动',
                    type: 'periodic',
                    typeLabel: '长期任务',
                    icon: 'play_arrow',
                    theme: 'primary',
                    platform: 'toy',
                    rewardPreview: '排位翻倍卡 ×1 / 项',
                    summary: '给相关视频点赞、收藏、投币，每个视频均可独立领奖！',
                    tasks: [
                        {
                            taskId: 'task_video_like',
                            title: '点赞视频',
                            rewardType: 'rank_double',
                            rewardDesc: '排位翻倍卡 ×1 (30天有效)'
                        },
                        {
                            taskId: 'task_video_fav',
                            title: '收藏视频',
                            rewardType: 'rank_double',
                            rewardDesc: '排位翻倍卡 ×1 (30天有效)'
                        },
                        {
                            taskId: 'task_video_coin',
                            title: '投币视频',
                            rewardType: 'rank_double',
                            rewardDesc: '排位翻倍卡 ×1 (30天有效)'
                        }
                    ]
                }
            ];
        },

        isActivitySupported(act) {
            // 非 Toy 环境也支持查看全部活动内容，仅限制参与与领奖
            return Boolean(act);
        },

        getAvailableActivities() {
            return this._activities.filter(act => this.isActivitySupported(act));
        },

        _ensureVideoRecord(bvid) {
            if (!this._records.videoTasks) this._records.videoTasks = {};
            if (!this._records.videoTasks[bvid]) {
                this._records.videoTasks[bvid] = {
                    likeCompleted: false,
                    likeClaimed: false,
                    favCompleted: false,
                    favClaimed: false,
                    coinCompleted: false,
                    coinClaimed: false,
                    isLiked: false,
                    isFavorited: false,
                    coinCount: 0
                };
            }
            return this._records.videoTasks[bvid];
        },

        /**
         * 动态拉取当前 Toy 作者的所有公开视频，并筛选出标题含“词迹”二字的视频（不写死任何链接/BVID）
         */
        async fetchRelatedAuthorVideos(forceRefresh = false) {
            if (!this.canFetchAuthorVideos()) {
                this._videosLoadError = '当前环境暂不支持自动获取作者视频列表';
                return this._relatedVideos;
            }

            const nowMs = Date.now();
            if (!forceRefresh && this._videosLoadedAt > 0 && (nowMs - this._videosLoadedAt) < VIDEO_CACHE_TTL_MS && this._relatedVideos.length > 0) {
                return this._relatedVideos;
            }

            if (this._isLoadingVideos) {
                return this._relatedVideos;
            }

            this._isLoadingVideos = true;
            this._videosLoadError = '';
            this._rerenderIfDetailActive('act_bili_video_interaction');

            try {
                if (typeof window.toy.isSupport === 'function') {
                    const supported = await window.toy.isSupport('getAuthorVideoRange').catch(() => true);
                    if (supported === false) {
                        this._videosLoadError = '当前客户端版本暂不支持获取作者视频';
                        return this._relatedVideos;
                    }
                }

                const seen = new Map();
                const nowSec = Math.floor(Date.now() / 1000);
                let anyWindowSucceeded = false;

                for (let w = 0; w < VIDEO_RANGE_MAX_WINDOWS; w++) {
                    const winEnd = nowSec - w * VIDEO_RANGE_WINDOW_SEC;
                    const winStart = winEnd - VIDEO_RANGE_WINDOW_SEC;
                    if (winEnd <= 0) break;

                    let cursorStart = (w === 0) ? undefined : Math.max(1, winStart);
                    let pages = 0;

                    while (pages < VIDEO_RANGE_MAX_PAGES_PER_WINDOW) {
                        pages++;
                        const req = cursorStart !== undefined
                            ? { start: cursorStart, end: winEnd }
                            : { end: winEnd };

                        let res;
                        try {
                            res = await window.toy.getAuthorVideoRange(req);
                            anyWindowSucceeded = true;
                        } catch (winErr) {
                            console.warn('[ActivityManager] getAuthorVideoRange window error:', winErr);
                            break;
                        }

                        const items = (res && Array.isArray(res.items))
                            ? res.items
                            : (res && res.data && Array.isArray(res.data.items) ? res.data.items : []);

                        items.forEach(v => {
                            if (!v || !v.bvid) return;
                            const bvid = String(v.bvid).trim();
                            if (!bvid) return;
                            seen.set(bvid, {
                                aid: v.aid || 0,
                                bvid,
                                title: String(v.title || '').trim(),
                                cover: normalizeCoverUrl(v.cover || ''),
                                publishTime: Number(v.publishTime) || 0,
                                duration: Number(v.duration) || 0,
                                stat: v.stat || null,
                                isCooperation: Boolean(v.isCooperation)
                            });
                        });

                        const hasMore = Boolean(res && (res.hasMore || (res.data && res.data.hasMore)));
                        if (!hasMore || items.length === 0) break;

                        const lastPub = Number(items[items.length - 1].publishTime) || 0;
                        if (!lastPub || (cursorStart !== undefined && lastPub < cursorStart)) break;
                        if (cursorStart !== undefined && lastPub === cursorStart) {
                            cursorStart = lastPub + 1;
                            if (cursorStart > winEnd) break;
                        } else {
                            cursorStart = lastPub;
                        }
                    }
                }

                if (!anyWindowSucceeded && seen.size === 0) {
                    this._videosLoadError = '暂时无法获取作者视频列表，请稍后点击刷新重试';
                } else {
                    const matched = Array.from(seen.values())
                        .filter(v => v.title.includes(RELATED_VIDEO_KEYWORD))
                        .sort((a, b) => (b.publishTime || 0) - (a.publishTime || 0));

                    this._relatedVideos = matched;
                    this._videosLoadedAt = Date.now();
                    this.saveRelatedVideosCache();
                }
            } catch (e) {
                console.warn('[ActivityManager] fetchRelatedAuthorVideos error:', e);
                this._videosLoadError = '获取视频列表失败，请稍后重试';
            } finally {
                this._isLoadingVideos = false;
                this._rerenderIfDetailActive('act_bili_video_interaction');
                this._rerenderIfListActive();
                this.updateBadge();
            }

            return this._relatedVideos;
        },

        async detectFollowTask() {
            if (!this.canDetectTasks()) return false;

            const record = this._records.act_bili_follow || { completed: false, claimed: false };
            if (record.claimed) return true;

            try {
                if (typeof window.toy !== 'undefined' && typeof window.toy.getAuthorRelation === 'function') {
                    if (typeof window.toy.isSupport === 'function') {
                        const supported = await window.toy.isSupport('getAuthorRelation').catch(() => false);
                        if (!supported) return false;
                    }
                    const res = await window.toy.getAuthorRelation();
                    let isFollowing = false;
                    if (res) {
                        if (res === true) {
                            isFollowing = true;
                        } else {
                            const d = (typeof res === 'object' && res.data !== undefined) ? res.data : res;
                            if (d === true) {
                                isFollowing = true;
                            } else if (d && typeof d === 'object') {
                                isFollowing = Boolean(
                                    d.isFollowing ||
                                    d.is_following ||
                                    d.following ||
                                    d.relation === 2 ||
                                    d.relation === 6 ||
                                    d.attribute === 2 ||
                                    d.attribute === 6
                                );
                            }
                            if (!isFollowing && (res.isFollowing || res.is_following)) {
                                isFollowing = true;
                            }
                        }
                    }

                    if (isFollowing && !record.completed) {
                        record.completed = true;
                        this._records.act_bili_follow = record;
                        this.saveState();
                        this.notifyTaskStatusChange('关注 up 主');
                        this.updateBadge();
                    }
                    return isFollowing;
                }
            } catch (e) {
                console.warn('[ActivityManager] detectFollowTask error:', e);
            }
            return false;
        },

        /**
         * 批量检测所有含“词迹”的相关视频互动状态（点赞/收藏/投币），支持按 50 条分批请求
         */
        async detectVideoInteractionTasks(targetBvids = null, notifyOnUpdate = false, forceFetchList = false) {
            if (forceFetchList || (!targetBvids && (this._relatedVideos.length === 0 || (Date.now() - this._videosLoadedAt) >= VIDEO_CACHE_TTL_MS))) {
                await this.fetchRelatedAuthorVideos(forceFetchList);
            }

            if (!this.canDetectTasks()) return;
            if (!window.toy || typeof window.toy.getVideoUserActions !== 'function') return;
            if (typeof window.toy.isSupport === 'function') {
                const supported = await window.toy.isSupport('getVideoUserActions').catch(() => false);
                if (!supported) return;
            }

            let bvids = [];
            if (typeof targetBvids === 'string' && targetBvids.trim()) {
                bvids = [targetBvids.trim()];
            } else if (Array.isArray(targetBvids) && targetBvids.length > 0) {
                bvids = targetBvids.map(x => String(x || '').trim()).filter(Boolean);
            } else {
                bvids = (this._relatedVideos || []).map(v => v.bvid).filter(Boolean);
            }

            if (bvids.length === 0) return;

            const aidToBvid = new Map();
            (this._relatedVideos || []).forEach(v => {
                if (v && v.aid && v.bvid) aidToBvid.set(Number(v.aid), v.bvid);
            });

            let stateChanged = false;
            let newlyCompletedCount = 0;

            try {
                // SDK 单次最多 50 个视频
                for (let i = 0; i < bvids.length; i += 50) {
                    const chunk = bvids.slice(i, i + 50);
                    const res = await window.toy.getVideoUserActions({
                        videos: chunk.map(bvid => ({ bvid }))
                    });

                    const items = (res && Array.isArray(res.items))
                        ? res.items
                        : (res && res.data && Array.isArray(res.data.items)
                            ? res.data.items
                            : (res && Array.isArray(res.data) ? res.data : null));

                    if (!items || items.length === 0) continue;

                    items.forEach((item, idx) => {
                        if (!item) return;
                        if (item.status && item.status !== 'ok') return;

                        const resolvedBvid = String(
                            item.bvid ||
                            (item.ref && item.ref.bvid) ||
                            (item.aid ? aidToBvid.get(Number(item.aid)) : '') ||
                            chunk[idx] ||
                            ''
                        ).trim();
                        if (!resolvedBvid) return;

                        const videoRec = this._ensureVideoRecord(resolvedBvid);
                        const isLiked = Boolean(item.liked || item.isLiked || item.is_liked);
                        const isFavorited = Boolean(item.favorited || item.isFavorited || item.is_favorited);
                        const coinCount = parseInt(item.coinCount || item.coin_count || item.coins || 0, 10) || 0;

                        if (videoRec.isLiked !== isLiked || videoRec.isFavorited !== isFavorited || videoRec.coinCount !== coinCount) {
                            stateChanged = true;
                        }

                        videoRec.isLiked = isLiked;
                        videoRec.isFavorited = isFavorited;
                        videoRec.coinCount = coinCount;

                        if (isLiked && !videoRec.likeCompleted) {
                            videoRec.likeCompleted = true;
                            stateChanged = true;
                            if (!videoRec.likeClaimed) newlyCompletedCount++;
                        }
                        if (isFavorited && !videoRec.favCompleted) {
                            videoRec.favCompleted = true;
                            stateChanged = true;
                            if (!videoRec.favClaimed) newlyCompletedCount++;
                        }
                        if (coinCount > 0 && !videoRec.coinCompleted) {
                            videoRec.coinCompleted = true;
                            stateChanged = true;
                            if (!videoRec.coinClaimed) newlyCompletedCount++;
                        }
                    });
                }

                this.saveState();
                if (notifyOnUpdate && newlyCompletedCount > 0) {
                    this.notifyTaskStatusChange(`视频互动（新增 ${newlyCompletedCount} 项可领取）`);
                }
                if (stateChanged) {
                    this.updateBadge();
                    this._rerenderIfListActive();
                    this._rerenderIfDetailActive('act_bili_video_interaction');
                }
            } catch (e) {
                console.warn('[ActivityManager] detectVideoInteractionTasks error:', e);
            }
        },

        async refreshAllActivityStates({ silent = false, forceFetchList = false } = {}) {
            if (this._isRefreshing) return;
            this._isRefreshing = true;
            try {
                // 先同步云端已领取记录，防止本地清空后误报“新增可领取”
                await this.syncClaimsFromCloud({ force: true }).catch(() => { });
                const avail = this.getAvailableActivities();
                const tasks = [];
                if (avail.some(a => a.id === 'act_bili_follow')) {
                    tasks.push(this.detectFollowTask());
                }
                if (avail.some(a => a.id === 'act_bili_video_interaction')) {
                    tasks.push(this.detectVideoInteractionTasks(null, !silent, forceFetchList));
                }
                await Promise.allSettled(tasks);
                this.updateBadge();
                this._rerenderIfListActive();
                if (this._activeDetailId) {
                    this._rerenderIfDetailActive(this._activeDetailId);
                }
            } finally {
                this._isRefreshing = false;
            }
        },

        notifyTaskStatusChange(taskName) {
            const now = Date.now();
            if (this._hasNotifiedCompleted[taskName] && now - this._hasNotifiedCompleted[taskName] < 60000) {
                return;
            }
            this._hasNotifiedCompleted[taskName] = now;
            if (typeof showToast === 'function') {
                showToast(`活动任务【${taskName}】已完成，快去领取奖励吧！`, 4000);
            }
        },

        _getVideoStatsSummary() {
            const videos = this._relatedVideos || [];
            let totalTasks = 0;
            let claimedTasks = 0;
            let claimableTasks = 0;

            videos.forEach(v => {
                const vt = (this._records.videoTasks && this._records.videoTasks[v.bvid]) || {};
                const likeDone = Boolean(vt.likeCompleted || vt.isLiked);
                const favDone = Boolean(vt.favCompleted || vt.isFavorited);
                const coinDone = Boolean(vt.coinCompleted || (vt.coinCount > 0));

                totalTasks += 3;
                if (vt.likeClaimed) claimedTasks++;
                else if (likeDone) claimableTasks++;

                if (vt.favClaimed) claimedTasks++;
                else if (favDone) claimableTasks++;

                if (vt.coinClaimed) claimedTasks++;
                else if (coinDone) claimableTasks++;
            });

            return {
                videoCount: videos.length,
                totalTasks,
                claimedTasks,
                claimableTasks
            };
        },

        async claimActivityTaskReward(activityId, taskId, bvid = null) {
            if (!this.isToyPlatform()) {
                if (typeof showToast === 'function') showToast('非 Toy 环境仅支持查看活动内容，请前往 B站 Toy 参与');
                return;
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('登录账号才可以参与活动！');
                return;
            }
            const u = this.getCurrentUsername();
            if (!u) {
                if (typeof showToast === 'function') showToast('登录账号才可以领取奖励！');
                return;
            }

            if (activityId === 'act_bili_follow') {
                const claimKey = 'act_bili_follow';
                if (this._claimingKeys.has(claimKey)) {
                    return;
                }
                const existing = this._records.act_bili_follow || { completed: false, claimed: false };
                if (existing.claimed) {
                    if (typeof showToast === 'function') showToast('该奖励已经领取过了');
                    return;
                }

                this._claimingKeys.add(claimKey);
                this._rerenderIfDetailActive(activityId);

                try {
                    await this.syncClaimsFromCloud();
                    const r = this._records.act_bili_follow || { completed: false, claimed: false };
                    if (r.claimed) {
                        if (typeof showToast === 'function') showToast('该奖励已经领取过了');
                        return;
                    }
                    if (!r.completed) {
                        if (!this.isBiliAppEnv()) {
                            if (typeof showToast === 'function') showToast('请在 B 站 Toy 环境内操作');
                            return;
                        }
                        const isFollow = await this.detectFollowTask();
                        if (!isFollow) {
                            if (typeof showToast === 'function') showToast('请关注后重试');
                            return;
                        }
                    }

                    const res = await this._claimRewardViaCloud({
                        activityId: 'act_bili_follow',
                        taskId: 'task_follow_author',
                        bvid: null,
                        claimKey,
                        itemType: 'tier_protect',
                        durationDays: 30
                    });

                    if (res.status === 'claimed') {
                        if (typeof showToast === 'function') showToast('领取成功！已发放【段位保护卡 ×1】', 3600);
                    } else if (res.status === 'already_claimed') {
                        if (typeof showToast === 'function') showToast(res.message || '该奖励已经领取过了');
                    } else {
                        if (typeof showToast === 'function') showToast(res.message || '领取失败，请稍后重试');
                    }
                } finally {
                    this._claimingKeys.delete(claimKey);
                    this.renderActivityDetail(activityId);
                    this.renderActivitiesView();
                    this.updateBadge();
                }
                return;
            }

            if (activityId === 'act_bili_video_interaction') {
                const actionMap = {
                    task_video_like: 'like',
                    task_video_fav: 'fav',
                    task_video_coin: 'coin',
                    like: 'like',
                    fav: 'fav',
                    coin: 'coin'
                };
                const actionKey = actionMap[taskId];
                if (actionKey && bvid) {
                    await this.claimVideoTaskReward(bvid, actionKey);
                }
            }
        },

        async claimVideoTaskReward(bvid, actionKey) {
            if (!bvid || !actionKey) return;
            if (!this.isToyPlatform()) {
                if (typeof showToast === 'function') showToast('非 Toy 环境仅支持查看活动内容，请前往 B站 Toy 参与');
                return;
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('登录账号才可以参与活动！');
                return;
            }
            const u = this.getCurrentUsername();
            if (!u) {
                if (typeof showToast === 'function') showToast('登录账号才可以领取奖励！');
                return;
            }

            const cleanBvid = String(bvid).trim();
            const claimKey = this._makeClaimKey('act_bili_video_interaction', actionKey, cleanBvid);
            if (!claimKey) return;

            if (this._isClaimingAll || this._claimingKeys.has(claimKey)) {
                return;
            }

            const vtInitial = this._ensureVideoRecord(cleanBvid);
            const metaMap = {
                like: { completedKey: 'likeCompleted', claimedKey: 'likeClaimed', flagCheck: (rec) => Boolean(rec.likeCompleted || rec.isLiked), tip: '请给该视频点赞后重试', label: '点赞' },
                fav: { completedKey: 'favCompleted', claimedKey: 'favClaimed', flagCheck: (rec) => Boolean(rec.favCompleted || rec.isFavorited), tip: '请收藏该视频后重试', label: '收藏' },
                coin: { completedKey: 'coinCompleted', claimedKey: 'coinClaimed', flagCheck: (rec) => Boolean(rec.coinCompleted || rec.coinCount > 0), tip: '请给该视频投币后重试', label: '投币' }
            };
            const meta = metaMap[actionKey];
            if (!meta) return;

            if (vtInitial[meta.claimedKey]) {
                if (typeof showToast === 'function') showToast('该视频此项奖励已领取');
                return;
            }

            this._claimingKeys.add(claimKey);
            this._rerenderIfDetailActive('act_bili_video_interaction');

            try {
                await this.syncClaimsFromCloud();
                const vt = this._ensureVideoRecord(cleanBvid);
                if (vt[meta.claimedKey]) {
                    if (typeof showToast === 'function') showToast('该视频此项奖励已领取');
                    return;
                }

                if (!meta.flagCheck(vt)) {
                    if (!this.isBiliAppEnv()) {
                        if (typeof showToast === 'function') showToast('请在 B 站 Toy 环境内核验');
                        return;
                    }
                    await this.detectVideoInteractionTasks([cleanBvid], false, false);
                    const vtAfter = this._ensureVideoRecord(cleanBvid);
                    if (!meta.flagCheck(vtAfter)) {
                        if (typeof showToast === 'function') showToast(meta.tip);
                        return;
                    }
                }

                const res = await this._claimRewardViaCloud({
                    activityId: 'act_bili_video_interaction',
                    taskId: actionKey,
                    bvid: cleanBvid,
                    claimKey,
                    itemType: 'rank_double',
                    durationDays: 30
                });

                if (res.status === 'claimed') {
                    if (typeof showToast === 'function') {
                        showToast('领取成功！已发放【排位翻倍卡 ×1】', 3500);
                    }
                } else if (res.status === 'already_claimed') {
                    if (typeof showToast === 'function') {
                        showToast(res.message || '该视频此项奖励已领取');
                    }
                } else {
                    if (typeof showToast === 'function') {
                        showToast(res.message || '领取失败，请稍后重试');
                    }
                }
            } finally {
                this._claimingKeys.delete(claimKey);
                this.renderActivityDetail('act_bili_video_interaction');
                this.renderActivitiesView();
                this.updateBadge();
            }
        },

        async claimAllReadyVideoRewards() {
            if (!this.isToyPlatform()) {
                if (typeof showToast === 'function') showToast('非 Toy 环境仅支持查看活动内容，请前往 B站 Toy 参与');
                return;
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('登录账号才可以领取奖励！');
                return;
            }
            const u = this.getCurrentUsername();
            if (!u) return;

            if (this._isClaimingAll) return;
            this._isClaimingAll = true;
            this._rerenderIfDetailActive('act_bili_video_interaction');

            let newlyClaimedCount = 0;
            let alreadyClaimedCount = 0;
            let failedCount = 0;

            try {
                // 先强制与云端防重表同步，过滤掉已在其他环境领取过的任务
                await this.syncClaimsFromCloud({ force: true });

                for (const v of (this._relatedVideos || [])) {
                    const cleanBvid = String(v.bvid || '').trim();
                    if (!cleanBvid) continue;
                    const vt = this._ensureVideoRecord(cleanBvid);
                    const actions = [
                        { actionKey: 'like', ready: Boolean(vt.likeCompleted || vt.isLiked), claimedKey: 'likeClaimed' },
                        { actionKey: 'fav', ready: Boolean(vt.favCompleted || vt.isFavorited), claimedKey: 'favClaimed' },
                        { actionKey: 'coin', ready: Boolean(vt.coinCompleted || vt.coinCount > 0), claimedKey: 'coinClaimed' }
                    ];
                    for (const a of actions) {
                        if (!a.ready || vt[a.claimedKey]) continue;
                        const claimKey = this._makeClaimKey('act_bili_video_interaction', a.actionKey, cleanBvid);
                        if (!claimKey || this._claimingKeys.has(claimKey)) continue;

                        this._claimingKeys.add(claimKey);
                        try {
                            const res = await this._claimRewardViaCloud({
                                activityId: 'act_bili_video_interaction',
                                taskId: a.actionKey,
                                bvid: cleanBvid,
                                claimKey,
                                itemType: 'rank_double',
                                durationDays: 30
                            });
                            if (res.status === 'claimed') {
                                newlyClaimedCount++;
                            } else if (res.status === 'already_claimed') {
                                alreadyClaimedCount++;
                            } else {
                                failedCount++;
                            }
                        } finally {
                            this._claimingKeys.delete(claimKey);
                        }
                    }
                }

                if (newlyClaimedCount > 0) {
                    if (typeof showToast === 'function') {
                        showToast(`一键领取成功！共获得【排位翻倍卡 ×${newlyClaimedCount}】`, 4000);
                    }
                } else if (alreadyClaimedCount > 0) {
                    if (typeof showToast === 'function') {
                        showToast('这些奖励均已领取过，已同步最新状态');
                    }
                } else if (failedCount > 0) {
                    if (typeof showToast === 'function') {
                        showToast('部分奖励领取失败，请检查网络后重试');
                    }
                } else {
                    if (typeof showToast === 'function') {
                        showToast('当前暂无可领取的视频互动奖励');
                    }
                }
            } finally {
                this._isClaimingAll = false;
                this.saveState();
                this.renderActivityDetail('act_bili_video_interaction');
                this.renderActivitiesView();
                this.updateBadge();
            }
        },

        async openVideo(bvid) {
            if (!bvid) return;
            if (!this.isToyPlatform()) {
                if (typeof showToast === 'function') showToast('非 Toy 环境仅支持查看活动内容，无法参与');
                return;
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('请登录账号后参与活动！');
                return;
            }
            const cleanBvid = String(bvid).trim();
            if (typeof window.toy !== 'undefined' && typeof window.toy.navigate === 'function') {
                try {
                    if (typeof window.toy.isSupport === 'function') {
                        const ok = await window.toy.isSupport('navigate.video').catch(() => false)
                            || await window.toy.isSupport('navigate').catch(() => false);
                        if (!ok) {
                            if (typeof showToast === 'function') showToast('当前环境暂不支持跳转视频页面');
                            return;
                        }
                    }
                    await window.toy.navigate({
                        type: 'video',
                        id: cleanBvid
                    });
                    return;
                } catch (e) {
                    console.warn('[Toy] navigate to video failed:', e);
                }
            }
            if (typeof showToast === 'function') showToast('当前环境暂不支持跳转视频页面');
        },

        async doActivityAction(action, payload = null) {
            if (!this.isToyPlatform()) {
                if (typeof showToast === 'function') showToast('非 Toy 环境仅支持查看活动内容，请前往 B站 Toy 参与');
                return;
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('请登录账号后参与活动！');
                return;
            }

            if (action === 'follow_author') {
                if (typeof window.toy !== 'undefined' && typeof window.toy.navigate === 'function') {
                    try {
                        if (typeof window.toy.isSupport === 'function') {
                            const ok = await window.toy.isSupport('navigate.space').catch(() => false)
                                || await window.toy.isSupport('navigate').catch(() => false);
                            if (!ok) {
                                if (typeof showToast === 'function') showToast('当前环境暂不支持跳转作者空间');
                                return;
                            }
                        }
                        await window.toy.navigate({
                            type: 'space',
                            id: String(AUTHOR_MID)
                        });
                        return;
                    } catch (e) {
                        console.warn('[Toy] navigate to space failed:', e);
                    }
                }
                if (typeof showToast === 'function') showToast('当前环境暂不支持跳转作者空间');
                return;
            }

            if (action === 'open_video' && payload) {
                await this.openVideo(payload);
            }
        },

        _getActivityClaimableSignature(activityId) {
            if (activityId === 'act_daily_tasks') {
                if (typeof CoinManager === 'undefined' || typeof CoinManager.getDailyTasksSummary !== 'function') return '';
                const dSum = CoinManager.getDailyTasksSummary();
                if (!dSum || dSum.isGuest || !dSum.claimableCount) return '';
                const ids = (dSum.tasks || []).filter(t => t && t.claimable).map(t => t.id).sort();
                return ids.length > 0 ? `${dSum.today}:${ids.join(',')}` : '';
            }
            if (activityId === 'act_crisis_contract') {
                const cSum = this._getCrisisTasksSummary();
                if (!cSum || cSum.isGuest || !cSum.claimableCount) return '';
                const ids = Array.isArray(cSum.claimableIds) ? cSum.claimableIds.slice().sort() : [];
                return ids.length > 0 ? ids.join(',') : '';
            }
            return '';
        },

        _isActivityBadgeSeen(activityId, currentSig) {
            if (!currentSig) return true;
            return Boolean(this._seenBadgeSignatures && this._seenBadgeSignatures[activityId] === currentSig);
        },

        markActivityBadgeSeen(activityId) {
            if (!activityId) return;
            this._readActivityIds.add(activityId);
            if (activityId === 'act_daily_tasks' || activityId === 'act_crisis_contract') {
                if (!this._seenBadgeSignatures || typeof this._seenBadgeSignatures !== 'object') {
                    this._seenBadgeSignatures = {};
                }
                this._seenBadgeSignatures[activityId] = this._getActivityClaimableSignature(activityId);
            }
            this.saveState();
            this.updateBadge();
        },

        getUnreadAndPendingCount() {
            if (!this.isAvailable()) return 0;
            let count = 0;
            const availActivities = this.getAvailableActivities();

            availActivities.forEach(act => {
                if (!this._readActivityIds.has(act.id)) {
                    count++;
                }

                if (act.id === 'act_crisis_contract') {
                    const cSummary = this._getCrisisTasksSummary();
                    const cSig = this._getActivityClaimableSignature('act_crisis_contract');
                    if (cSummary && cSummary.claimableCount > 0 && !this._isActivityBadgeSeen('act_crisis_contract', cSig)) {
                        count += cSummary.claimableCount;
                    }
                } else if (act.id === 'act_daily_tasks') {
                    if (typeof CoinManager !== 'undefined' && typeof CoinManager.getDailyTasksSummary === 'function') {
                        const dSum = CoinManager.getDailyTasksSummary();
                        const dSig = this._getActivityClaimableSignature('act_daily_tasks');
                        if (!dSum.isGuest && dSum.claimableCount > 0 && !this._isActivityBadgeSeen('act_daily_tasks', dSig)) {
                            count += dSum.claimableCount;
                        }
                    }
                } else if (act.id === 'act_bili_follow') {
                    const r = this._records.act_bili_follow;
                    if (r && r.completed && !r.claimed) {
                        count++;
                    }
                } else if (act.id === 'act_bili_video_interaction') {
                    if (this._relatedVideos && this._relatedVideos.length > 0) {
                        count += this._getVideoStatsSummary().claimableTasks;
                    } else if (this._records.videoTasks) {
                        Object.values(this._records.videoTasks).forEach(vt => {
                            if (!vt) return;
                            if ((vt.likeCompleted || vt.isLiked) && !vt.likeClaimed) count++;
                            if ((vt.favCompleted || vt.isFavorited) && !vt.favClaimed) count++;
                            if ((vt.coinCompleted || (vt.coinCount > 0)) && !vt.coinClaimed) count++;
                        });
                    }
                }
            });

            return count;
        },

        updateBadge() {
            const badgeEl = document.getElementById('hub-activity-unread-badge');
            const appBarBadgeEl = document.getElementById('hub-appbar-activity-unread-badge');
            const entryCard = document.getElementById('hub-activity-entry-card');
            const appBarBtn = document.getElementById('btn-hub-appbar-activity');
            const homeCfg = (typeof getHomeLayoutConfig === 'function') ? getHomeLayoutConfig() : null;
            const isCollapsed = Boolean(homeCfg && homeCfg.collapseActivityCard);

            if (!this.isAvailable()) {
                if (entryCard) entryCard.style.display = 'none';
                if (appBarBtn) appBarBtn.style.display = 'none';
                if (badgeEl) badgeEl.style.display = 'none';
                if (appBarBadgeEl) appBarBadgeEl.style.display = 'none';
                return;
            }

            const availActivities = this.getAvailableActivities();

            if (entryCard) {
                entryCard.style.display = isCollapsed ? 'none' : 'flex';
            }
            if (appBarBtn) {
                appBarBtn.style.display = isCollapsed ? 'inline-flex' : 'none';
            }

            const count = (availActivities.length === 0) ? 0 : this.getUnreadAndPendingCount();
            const badgeText = count > 99 ? '99+' : String(count);
            [badgeEl, appBarBadgeEl].forEach(el => {
                if (!el) return;
                if (count > 0) {
                    el.style.display = 'inline-flex';
                    el.innerText = badgeText;
                } else {
                    el.style.display = 'none';
                }
            });
        },

        markActivityAsRead(activityId) {
            this._readActivityIds.add(activityId);
            this.saveState();
            this.updateBadge();
        },

        markAllActivitiesAsRead() {
            const avail = this.getAvailableActivities();
            avail.forEach(act => this._readActivityIds.add(act.id));
            this.saveState();
            this.updateBadge();
        },

        _rerenderIfListActive() {
            const viewEl = document.getElementById('view-activity');
            if (viewEl && viewEl.classList.contains('active')) {
                this.renderActivitiesView();
            }
        },

        _rerenderIfDetailActive(activityId = null) {
            const detailView = document.getElementById('view-activity-detail');
            if (detailView && detailView.classList.contains('active') && this._activeDetailId) {
                if (!activityId || this._activeDetailId === activityId) {
                    if (this._activeDetailId === 'act_daily_tasks' || this._activeDetailId === 'act_crisis_contract') {
                        this.markActivityBadgeSeen(this._activeDetailId);
                    }
                    this.renderActivityDetail(this._activeDetailId);
                }
            }
        },

        async claimAllActivityRewards() {
            if (!this.isAvailable()) {
                if (typeof showToast === 'function') showToast('离线模式下无法领取奖励');
                return;
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('请先登录云端账号后再领取！');
                return;
            }
            const u = this.getCurrentUsername();
            if (!u) return;
            if (this._isClaimingAllCenter) return;

            this._isClaimingAllCenter = true;
            this.renderActivitiesView();

            let claimedCount = 0;
            let totalCoins = 0;
            let totalItems = 0;
            let needSyncCoins = false;
            let needSyncItems = false;
            let needSyncCrisis = false;

            try {
                const availActivities = this.getAvailableActivities();

                // 1. 每日任务（词币）
                if (availActivities.some(a => a.id === 'act_daily_tasks') && typeof CoinManager !== 'undefined' && typeof CoinManager.getDailyTasksSummary === 'function') {
                    const dSum = CoinManager.getDailyTasksSummary();
                    if (!dSum.isGuest && Array.isArray(dSum.tasks)) {
                        for (const t of dSum.tasks) {
                            if (!t.claimable) continue;
                            try {
                                const r = t.isCheckin
                                    ? await CoinManager.performCheckin()
                                    : await CoinManager.claimDailyTask(t.id);
                                if (r && (r.status === 'claimed' || r.status === 'checked_in')) {
                                    claimedCount++;
                                    totalCoins += Number(r.coins_rewarded) || Number(t.displayRewardCoins) || 0;
                                    needSyncCoins = true;
                                }
                            } catch (e) { }
                        }
                    }
                }

                // 2. 危机合约里程碑任务
                if (availActivities.some(a => a.id === 'act_crisis_contract')) {
                    const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
                    const rec = this._getCrisisContractRecord();
                    const claimedSet = this._getCrisisClaimedTaskSet();
                    if (toyNoSb) {
                        for (const task of CRISIS_CONTRACT_TASKS) {
                            if (claimedSet.has(task.taskId)) continue;
                            if (rec.clearedCount < task.reqClear || rec.bestScore < task.reqScore) continue;
                            try {
                                const res = await this._claimCrisisContractTaskToyLocal(u, task);
                                if (res && res.status === 'claimed') {
                                    claimedCount++;
                                    totalCoins += Number(res.coins_rewarded) || 0;
                                    needSyncCoins = true;
                                    needSyncCrisis = true;
                                    if (res.item) {
                                        totalItems++;
                                        needSyncItems = true;
                                    }
                                }
                            } catch (e) { }
                        }
                    } else if (typeof sbClient !== 'undefined' && sbClient && typeof sbClient.rpc === 'function' && rec && rec.source === 'cloud') {
                        for (const task of CRISIS_CONTRACT_TASKS) {
                            if (claimedSet.has(task.taskId)) continue;
                            if (rec.clearedCount < task.reqClear || rec.bestScore < task.reqScore) continue;
                            try {
                                const { data, error } = await sbClient.rpc('claim_crisis_contract_task', {
                                    p_username: u,
                                    p_task_id: task.taskId
                                });
                                if (!error && data && data.status === 'claimed') {
                                    claimedCount++;
                                    totalCoins += Number(data.coins_rewarded) || Number(task.coins) || 0;
                                    needSyncCoins = true;
                                    needSyncCrisis = true;
                                    if (data.item) {
                                        totalItems++;
                                        needSyncItems = true;
                                    }
                                }
                            } catch (e) { }
                        }
                    }
                }

                // 3. Toy 平台专属活动（关注作者 + 视频互动）
                if (this.isToyPlatform()) {
                    await this.syncClaimsFromCloud({ force: true }).catch(() => { });

                    if (availActivities.some(a => a.id === 'act_bili_follow')) {
                        const rFollow = this._records.act_bili_follow || {};
                        if (rFollow.completed && !rFollow.claimed) {
                            try {
                                const res = await this._claimRewardViaCloud({
                                    activityId: 'act_bili_follow',
                                    taskId: 'task_follow_author',
                                    bvid: null,
                                    claimKey: 'act_bili_follow',
                                    itemType: 'tier_protect',
                                    durationDays: 30
                                });
                                if (res && res.status === 'claimed') {
                                    claimedCount++;
                                    totalItems++;
                                    needSyncItems = true;
                                }
                            } catch (e) { }
                        }
                    }

                    if (availActivities.some(a => a.id === 'act_bili_video_interaction')) {
                        for (const v of (this._relatedVideos || [])) {
                            const cleanBvid = String(v.bvid || '').trim();
                            if (!cleanBvid) continue;
                            const vt = this._ensureVideoRecord(cleanBvid);
                            const actions = [
                                { actionKey: 'like', ready: Boolean(vt.likeCompleted || vt.isLiked), claimedKey: 'likeClaimed' },
                                { actionKey: 'fav', ready: Boolean(vt.favCompleted || vt.isFavorited), claimedKey: 'favClaimed' },
                                { actionKey: 'coin', ready: Boolean(vt.coinCompleted || vt.coinCount > 0), claimedKey: 'coinClaimed' }
                            ];
                            for (const a of actions) {
                                if (!a.ready || vt[a.claimedKey]) continue;
                                const claimKey = this._makeClaimKey('act_bili_video_interaction', a.actionKey, cleanBvid);
                                if (!claimKey || this._claimingKeys.has(claimKey)) continue;
                                this._claimingKeys.add(claimKey);
                                try {
                                    const res = await this._claimRewardViaCloud({
                                        activityId: 'act_bili_video_interaction',
                                        taskId: a.actionKey,
                                        bvid: cleanBvid,
                                        claimKey,
                                        itemType: 'rank_double',
                                        durationDays: 30
                                    });
                                    if (res && res.status === 'claimed') {
                                        claimedCount++;
                                        totalItems++;
                                        needSyncItems = true;
                                    }
                                } catch (e) {
                                } finally {
                                    this._claimingKeys.delete(claimKey);
                                }
                            }
                        }
                    }
                }

                if (needSyncCoins && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
                    await CoinManager.syncFromCloud({ force: true }).catch(() => { });
                }
                if (needSyncItems && typeof ItemManager !== 'undefined' && typeof ItemManager.syncItemsFromCloud === 'function') {
                    await ItemManager.syncItemsFromCloud().catch(() => { });
                }
                if (needSyncCrisis) {
                    await this.syncCrisisContractFromCloud({ force: true }).catch(() => { });
                }

                if (typeof showToast === 'function') {
                    if (claimedCount > 0) {
                        const parts = [];
                        if (totalCoins > 0) parts.push(`+${totalCoins} 词币`);
                        if (totalItems > 0) parts.push(`${totalItems} 件道具`);
                        const detail = parts.length > 0 ? `（${parts.join('、')}）` : '';
                        showToast(`已领取 ${claimedCount} 项奖励${detail}`, 3800);
                    } else {
                        showToast('当前暂无可领取的奖励');
                    }
                }
            } finally {
                this._isClaimingAllCenter = false;
                this.saveState();
                this.renderActivitiesView();
                this.updateBadge();
            }
        },

        // 渲染美化后的活动主页面 (#view-activity)
        renderActivitiesView() {
            const listEl = document.getElementById('activity-list-container');
            if (!listEl) return;

            const availActivities = this.getAvailableActivities();
            if (availActivities.length === 0) {
                listEl.innerHTML = `
                    <div class="activity-empty-state">
                        <div class="activity-empty-icon">
                            <span class="material-symbols-rounded" aria-hidden="true">campaign</span>
                        </div>
                        <h4>暂无进行中的活动</h4>
                        <p>当前平台暂未开放专属活动，敬请期待～</p>
                    </div>
                `;
                return;
            }

            // 计算总待领取奖励数量用于顶部横幅提示
            let totalClaimable = 0;
            availActivities.forEach(act => {
                if (act.id === 'act_crisis_contract') {
                    const cSummary = this._getCrisisTasksSummary();
                    if (cSummary && cSummary.claimableCount > 0) {
                        totalClaimable += cSummary.claimableCount;
                    }
                } else if (act.id === 'act_daily_tasks') {
                    if (typeof CoinManager !== 'undefined' && typeof CoinManager.getDailyTasksSummary === 'function') {
                        const dSum = CoinManager.getDailyTasksSummary();
                        if (!dSum.isGuest) totalClaimable += dSum.claimableCount;
                    }
                } else if (act.id === 'act_bili_follow') {
                    const r = this._records.act_bili_follow || {};
                    if (r.completed && !r.claimed) totalClaimable++;
                } else if (act.id === 'act_bili_video_interaction') {
                    totalClaimable += this._getVideoStatsSummary().claimableTasks;
                }
            });

            const coinIconSvg = '<svg class="coin-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.75 15.1v.9a.75.75 0 0 1-1.5 0v-.92c-1.15-.16-2.06-.78-2.42-1.7a.75.75 0 1 1 1.4-.53c.24.64.89.95 1.82.95 1.07 0 1.65-.45 1.65-1.1 0-.62-.42-.97-1.7-1.26l-.52-.12c-1.58-.36-2.46-1.08-2.46-2.4 0-1.23.85-2.16 2.23-2.43V7.5a.75.75 0 0 1 1.5 0v.9c.96.17 1.72.7 2.08 1.46a.75.75 0 1 1-1.36.64c-.25-.53-.75-.8-1.47-.8-.92 0-1.5.42-1.5 1.03 0 .58.42.9 1.66 1.18l.53.12c1.73.39 2.51 1.15 2.51 2.48 0 1.32-.93 2.3-2.45 2.59Z"/></svg>';
            const coinBal = (typeof CoinManager !== 'undefined' && !CoinManager.isGuest()) ? CoinManager.getBalance() : null;
            const coinBarHtml = `
                <div class="activity-coin-toolbar">
                    <div class="activity-coin-balance-chip" onclick="openShopView('view-activity')" role="button" tabindex="0" title="前往词币商店">
                        ${coinIconSvg}
                        <strong class="coin-num-tabular" id="activity-coin-balance-val">${coinBal === null ? '未登录' : coinBal}</strong>
                        </div>
                    <div class="activity-coin-toolbar-actions">
                        <button type="button" class="btn btn-tonal btn-sm" onclick="openShopView('view-activity')" style="border-radius:999px; height:32px; min-height:32px; padding:0 12px; font-size:0.8rem;">
                            <span class="material-symbols-rounded" aria-hidden="true" style="font-size:16px;">storefront</span>
                            <span>词币商店</span>
                        </button>
                    </div>
                </div>
            `;

            const bannerHtml = `
                <section class="activity-center-banner">
                    <div class="activity-center-banner-content">
                        <h4>参与活动，赢取词币与排位道具</h4>
                        <p>词币可兑换排位道具，自动发放至「我的道具」。</p>
                    </div>
                    ${totalClaimable > 0 ? `
                        <button type="button" class="activity-center-banner-pill is-ready is-claim-btn" onclick="ActivityManager.claimAllActivityRewards()" ${this._isClaimingAllCenter ? 'disabled' : ''}>
                            <span class="material-symbols-rounded ${this._isClaimingAllCenter ? 'activity-spin' : ''}" aria-hidden="true">${this._isClaimingAllCenter ? 'sync' : 'redeem'}</span>
                            <span>${this._isClaimingAllCenter ? '领取中...' : `领取所有奖励(${totalClaimable})`}</span>
                        </button>
                    ` : `
                        <div class="activity-center-banner-pill">
                            <span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span>
                            <span>${availActivities.length} 个活动进行中</span>
                        </div>
                    `}
                </section>
                ${coinBarHtml}
            `;

            const cardsHtml = availActivities.map(act => {
                let statusBadge = '';
                let claimableNotice = false;
                let metaHint = '';
                let progressBarHtml = '';

                if (act.id === 'act_crisis_contract') {
                    const cRec = this._getCrisisContractRecord() || { bestScore: 0, bestRank: 'STD', clearedCount: 0, maxScoreCap: CRISIS_MAX_SCORE };
                    const bestScore = Number(cRec.bestScore) || 0;
                    const maxCap = Number(cRec.maxScoreCap) || CRISIS_MAX_SCORE;
                    const taskSummary = this._getCrisisTasksSummary();
                    return `
                        <article class="activity-item-card is-crisis-card is-crisis-featured ${taskSummary.claimableCount > 0 ? 'has-claimable' : ''}">
                            <div class="crisis-card-wedge" aria-hidden="true"></div>
                            <svg class="crisis-card-art" viewBox="0 0 360 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
                                <defs>
                                    <radialGradient id="ccCardGlow" cx="76%" cy="55%" r="55%">
                                        <stop offset="0%" stop-color="#F5E027" stop-opacity="0.34"/>
                                        <stop offset="55%" stop-color="#0EA5E9" stop-opacity="0.12"/>
                                        <stop offset="100%" stop-color="#0B0F17" stop-opacity="0"/>
                                    </radialGradient>
                                </defs>
                                <rect width="360" height="120" fill="url(#ccCardGlow)"/>
                                <g stroke="#F5E027" stroke-opacity="0.22" fill="none" stroke-width="1">
                                    <polygon points="245,28 295,52 245,76 195,52"/>
                                    <polygon points="295,52 345,76 295,100 245,76"/>
                                    <polygon points="195,52 245,76 195,100 145,76"/>
                                </g>
                                <polygon points="245,38 274,52 245,66 216,52" fill="#F5E027" fill-opacity="0.22" stroke="#FFE11A" stroke-width="1.2"/>
                                <line x1="245" y1="0" x2="245" y2="52" stroke="#FFE11A" stroke-width="1.8" stroke-opacity="0.85"/>
                                <circle cx="245" cy="52" r="3" fill="#FFFFFF"/>
                            </svg>
                            <div class="crisis-card-main">
                                <div class="crisis-card-top">
                                    <span class="crisis-card-kicker">CONTINGENCY CONTRACT · TRACEBACK</span>
                                    <span class="crisis-card-difficulty-text">${taskSummary.claimableCount > 0 ? `高难挑战活动 · ${taskSummary.claimableCount} 项可领` : '高难挑战活动'}</span>
                                </div>
                                <h3 class="activity-item-title crisis-card-title">
                                    <button type="button" class="activity-card-stretched-btn" onclick="ActivityManager.openDetailView('${act.id}')">
                                        危机合约 · <span class="crisis-card-title-accent">溯迹行动</span>
                                    </button>
                                </h3>
                                <div class="crisis-card-foot">
                                    <span class="crisis-card-score-pill"><strong>${bestScore}</strong> / ${maxCap}</span>
                                    <span class="crisis-card-arrow" aria-hidden="true">
                                        <span class="material-symbols-rounded">arrow_forward</span>
                                    </span>
                                </div>
                            </div>
                        </article>
                    `;
                } else if (act.id === 'act_daily_tasks') {
                    const dSum = (typeof CoinManager !== 'undefined' && typeof CoinManager.getDailyTasksSummary === 'function')
                        ? CoinManager.getDailyTasksSummary()
                        : null;
                    if (dSum && !dSum.isGuest) {
                        const pct = Math.round((dSum.claimedCount / dSum.totalCount) * 100);
                        metaHint = `已完成 ${dSum.claimedCount}/${dSum.totalCount} 项`;
                        progressBarHtml = `
                            <div class="activity-card-progress">
                                <div class="activity-card-progress-track">
                                    <div class="activity-card-progress-fill" style="width:${pct}%;"></div>
                                </div>
                                <span class="activity-card-progress-pct">${pct}%</span>
                            </div>
                        `;
                        if (dSum.claimedCount >= dSum.totalCount) {
                            statusBadge = `<span class="activity-status-pill is-done">今日全达成</span>`;
                        } else if (dSum.claimableCount > 0) {
                            statusBadge = `<span class="activity-status-pill is-claimable">${dSum.claimableCount} 项可领</span>`;
                            claimableNotice = true;
                        } else {
                            statusBadge = `<span class="activity-status-pill is-tag">${safeEscapeHtml(act.typeLabel)}</span>`;
                        }
                    } else {
                        statusBadge = `<span class="activity-status-pill is-tag">${safeEscapeHtml(act.typeLabel)}</span>`;
                        metaHint = '登录云端账号即可每日领词币';
                    }
                } else if (act.id === 'act_bili_follow') {
                    const r = this._records.act_bili_follow || {};
                    if (r.claimed) {
                        statusBadge = `<span class="activity-status-pill is-done">已完成</span>`;
                        metaHint = '奖励已发放至道具背包';
                    } else if (r.completed) {
                        statusBadge = `<span class="activity-status-pill is-claimable">可领取奖励</span>`;
                        metaHint = '已关注作者，点击立即领取';
                        claimableNotice = true;
                    } else {
                        statusBadge = `<span class="activity-status-pill is-tag">${safeEscapeHtml(act.typeLabel)}</span>`;
                        metaHint = '';
                    }
                } else if (act.id === 'act_bili_video_interaction') {
                    const stats = this._getVideoStatsSummary();
                    if (stats.videoCount > 0) {
                        const pct = stats.totalTasks > 0 ? Math.round((stats.claimedTasks / stats.totalTasks) * 100) : 0;
                        metaHint = `已发现 ${stats.videoCount} 个“词迹”视频 · 已领 ${stats.claimedTasks}/${stats.totalTasks}`;
                        progressBarHtml = `
                            <div class="activity-card-progress">
                                <div class="activity-card-progress-track">
                                    <div class="activity-card-progress-fill" style="width:${pct}%;"></div>
                                </div>
                                <span class="activity-card-progress-pct">${pct}%</span>
                            </div>
                        `;
                        if (stats.claimedTasks >= stats.totalTasks && stats.totalTasks > 0) {
                            statusBadge = `<span class="activity-status-pill is-done">全部已领</span>`;
                        } else if (stats.claimableTasks > 0) {
                            statusBadge = `<span class="activity-status-pill is-claimable">${stats.claimableTasks} 项可领</span>`;
                            claimableNotice = true;
                        } else {
                            statusBadge = `<span class="activity-status-pill is-tag">${safeEscapeHtml(act.typeLabel)}</span>`;
                        }
                    } else {
                        statusBadge = `<span class="activity-status-pill is-tag">${safeEscapeHtml(act.typeLabel)}</span>`;
                        metaHint = '';
                    }
                }

                const crisisIconSvg = '<svg class="crisis-svg-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 22 7 22 17 12 22 2 17 2 7 12 2"/><path d="M12 8v5"/><circle cx="12" cy="16.5" r="0.8" fill="currentColor"/></svg>';
                const iconInnerHtml = act.icon === 'coin'
                    ? coinIconSvg
                    : (act.icon === 'crisis'
                        ? crisisIconSvg
                        : `<span class="material-symbols-rounded" aria-hidden="true">${act.icon}</span>`);

                const isCrisisCard = act.id === 'act_crisis_contract';

                return `
                    <article class="activity-item-card ${claimableNotice ? 'has-claimable' : ''} ${isCrisisCard ? 'is-crisis-card' : ''}">
                        <div class="activity-item-icon-box">
                            ${iconInnerHtml}
                        </div>
                        <div class="activity-item-body">
                            <div class="activity-item-title-row">
                                <h3 class="activity-item-title">
                                    <button type="button" class="activity-card-stretched-btn" onclick="ActivityManager.openDetailView('${act.id}')">
                                        ${safeEscapeHtml(act.title)}
                                    </button>
                                </h3>
                                ${statusBadge}
                            </div>
                            <p class="activity-item-summary">${safeEscapeHtml(act.summary)}</p>
                            <div class="activity-item-meta-row">
                                <span class="activity-reward-chip">
                                    <span class="material-symbols-rounded" aria-hidden="true">redeem</span>
                                    <span>${safeEscapeHtml(act.rewardPreview)}</span>
                                </span>
                                ${metaHint ? `<span class="activity-meta-hint">${safeEscapeHtml(metaHint)}</span>` : ''}
                            </div>
                            ${progressBarHtml}
                        </div>
                        <div class="activity-item-arrow-col" aria-hidden="true">
                            <span class="material-symbols-rounded">arrow_forward</span>
                        </div>
                    </article>
                `;
            }).join('');

            listEl.innerHTML = `${bannerHtml}<div class="activity-cards-stack">${cardsHtml}</div>`;
        },

        // 在新页面中打开活动详情 (#view-activity-detail)
        openDetailView(activityId, options = {}) {
            if (!Array.isArray(this._activities) || this._activities.length === 0) {
                this.initActivitiesList();
            }
            const act = this._activities.find(a => a.id === activityId);
            if (!act || !this.isActivitySupported(act)) return;

            this._activeDetailId = activityId;
            this.markActivityBadgeSeen(activityId);

            const titleEl = document.getElementById('activity-detail-page-title');
            if (titleEl) titleEl.textContent = act.title || '活动详情';

            // 危机合约详情页铺满整屏、移除外层顶栏与刷新按钮，并执行横屏适配与入场动效
            const isCrisisDetail = (activityId === 'act_crisis_contract');
            const detailViewEl = document.getElementById('view-activity-detail');
            if (detailViewEl) {
                detailViewEl.classList.toggle('is-crisis-fullscreen', isCrisisDetail);
            }
            const refreshBtn = document.getElementById('btn-activity-detail-refresh');
            if (refreshBtn) {
                refreshBtn.hidden = isCrisisDetail;
            }
            if (isCrisisDetail) {
                this._crisisPortraitDismissed = false;
                const openSeq = ++this._crisisDetailOpenSeq;
                const landscapeReady = this._setCrisisDetailLandscape(true);

                this.renderActivityDetail(activityId);

                if (typeof switchView === 'function') {
                    switchView('view-activity-detail', {
                        direction: 'forward',
                        skipTransition: true
                    });
                }

                this.syncCrisisContractFromCloud({ force: true }).catch(() => { });
                this.prepareCrisisHandoffToken().catch(() => { });

                Promise.resolve(landscapeReady)
                    .then(() => this._waitForLandscapeLayoutSettle())
                    .then(() => {
                        if (this._crisisDetailOpenSeq !== openSeq || this._activeDetailId !== 'act_crisis_contract') return;
                        this._syncCrisisDetailForceLandscape();
                        this._playCrisisStageEntrance();
                    })
                    .catch(() => {
                        if (this._crisisDetailOpenSeq !== openSeq || this._activeDetailId !== 'act_crisis_contract') return;
                        this._syncCrisisDetailForceLandscape();
                        this._playCrisisStageEntrance();
                    });
                return;
            }

            this._setCrisisDetailLandscape(false);

            this.renderActivityDetail(activityId);

            if (typeof switchView === 'function') {
                switchView('view-activity-detail', {
                    direction: 'forward',
                    skipTransition: Boolean(options && options.skipTransition)
                });
            }

            if (activityId === 'act_daily_tasks') {
                if (typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
                    CoinManager.syncFromCloud({ force: true }).then(() => {
                        if (this._activeDetailId === 'act_daily_tasks') {
                            this.markActivityBadgeSeen('act_daily_tasks');
                        }
                        this._rerenderIfDetailActive(activityId);
                    }).catch(() => { });
                }
            } else if (activityId === 'act_bili_follow') {
                this.syncClaimsFromCloud({ force: true }).then(() => {
                    if (this.canDetectTasks()) {
                        return this.detectFollowTask();
                    }
                }).then(() => this._rerenderIfDetailActive(activityId)).catch(() => { });
            } else if (activityId === 'act_bili_video_interaction') {
                Promise.allSettled([
                    this.syncClaimsFromCloud({ force: true }),
                    this.fetchRelatedAuthorVideos(false)
                ]).then(() => {
                    if (this.canDetectTasks()) {
                        return this.detectVideoInteractionTasks(null, false, false);
                    }
                }).then(() => {
                    this._rerenderIfDetailActive(activityId);
                }).catch(() => { });
            }
        },

        closeDetailView() {
            this._crisisDetailOpenSeq = (this._crisisDetailOpenSeq || 0) + 1;
            this._activeDetailId = null;
            this._crisisPortraitDismissed = false;
            this._setCrisisDetailLandscape(false);
            const detailViewEl = document.getElementById('view-activity-detail');
            if (detailViewEl) detailViewEl.classList.remove('is-crisis-fullscreen');
            const refreshBtn = document.getElementById('btn-activity-detail-refresh');
            if (refreshBtn) refreshBtn.hidden = false;
            this.renderActivitiesView();
            if (typeof switchView === 'function') {
                switchView('view-activity', { direction: 'back' });
            }
            this.updateBadge();
        },

        // 兼容旧调用别名
        openDetailModal(activityId) {
            return this.openDetailView(activityId);
        },

        closeDetailModal() {
            return this.closeDetailView();
        },

        renderActivityDetail(activityId) {
            const container = document.getElementById('activity-detail-content');
            if (!container) return;

            const act = this._activities.find(a => a.id === activityId);
            if (!act || !this.isActivitySupported(act)) return;

            if (act.id === 'act_crisis_contract') {
                container.innerHTML = this._renderCrisisContractDetail(act);
                return;
            }

            if (act.id === 'act_daily_tasks') {
                container.innerHTML = this._renderDailyTasksDetail();
                return;
            }

            const isToyEnv = this.isToyPlatform();
            const isGuestUser = this.isGuest();

            let guestNoticeHtml = '';
            if (!isToyEnv) {
                guestNoticeHtml = `
                    <div class="activity-guest-banner">
                        <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                        <span>当前为非 B站 Toy 环境，仅支持查看活动内容，无法参与任务或领取奖励。请前往 B站 Toy 内参与！</span>
                    </div>
                `;
            } else if (isGuestUser) {
                guestNoticeHtml = `
                    <div class="activity-guest-banner">
                        <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                        <span>当前为游客模式，仅支持浏览活动。请登录账号后参与任务并领取奖励！</span>
                    </div>
                `;
            }

            if (act.id === 'act_bili_follow') {
                const r = this._records.act_bili_follow || {};
                const isCompleted = Boolean(r.completed);
                const isClaimed = Boolean(r.claimed);
                const isClaiming = this._claimingKeys.has('act_bili_follow');

                container.innerHTML = `
                    ${guestNoticeHtml}
                    ${this._renderSingleTaskCard({
                        icon: act.icon || 'person_add',
                        title: '关注作者 B 站账号',
                        typeLabel: act.typeLabel || '一次性',
                        subtitle: '关注作者 B 站账号，即可领取【段位保护卡】！',
                        rewardType: 'tier_protect',
                        rewardName: '段位保护卡',
                        rewardCount: 1,
                        rewardNote: '30天有效期',
                        isCompleted,
                        isClaimed,
                        isClaiming,
                        onClaimCode: `ActivityManager.claimActivityTaskReward('act_bili_follow', 'task_follow_author')`,
                        onActionCode: `ActivityManager.doActivityAction('follow_author')`,
                        actionLabel: '前往关注'
                    })}
                `;
                return;
            }

            let heroMetaHtml = '';
            let bodyHtml = '';

            if (act.id === 'act_bili_video_interaction') {
                const stats = this._getVideoStatsSummary();

                heroMetaHtml = `
                    <div class="activity-detail-hero-stats">
                        <span class="activity-hero-stat-pill">
                            <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>
                            <span>共 ${stats.videoCount} 个相关视频</span>
                        </span>
                        <span class="activity-hero-stat-pill">
                            <span class="material-symbols-rounded" aria-hidden="true">redeem</span>
                            <span>已领 ${stats.claimedTasks} / ${stats.totalTasks} 项</span>
                        </span>
                        ${isToyEnv && stats.claimableTasks > 0 ? `
                            <button type="button" class="activity-claim-all-btn" ${this._isClaimingAll ? 'disabled' : `onclick="ActivityManager.claimAllReadyVideoRewards()"`}>
                                <span class="material-symbols-rounded ${this._isClaimingAll ? 'activity-spin' : ''}" aria-hidden="true">${this._isClaimingAll ? 'sync' : 'done_all'}</span>
                                <span>${this._isClaimingAll ? '领取中...' : `一键领取 (${stats.claimableTasks})`}</span>
                            </button>
                        ` : ''}
                    </div>
                `;

                bodyHtml = this._renderVideoInteractionList();
            }

            container.innerHTML = `
                <section class="activity-detail-hero">
                    <div class="activity-detail-hero-top">
                        <div class="activity-detail-hero-icon">
                            ${act.icon === 'coin'
                                ? '<svg class="coin-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.75 15.1v.9a.75.75 0 0 1-1.5 0v-.92c-1.15-.16-2.06-.78-2.42-1.7a.75.75 0 1 1 1.4-.53c.24.64.89.95 1.82.95 1.07 0 1.65-.45 1.65-1.1 0-.62-.42-.97-1.7-1.26l-.52-.12c-1.58-.36-2.46-1.08-2.46-2.4 0-1.23.85-2.16 2.23-2.43V7.5a.75.75 0 0 1 1.5 0v.9c.96.17 1.72.7 2.08 1.46a.75.75 0 1 1-1.36.64c-.25-.53-.75-.8-1.47-.8-.92 0-1.5.42-1.5 1.03 0 .58.42.9 1.66 1.18l.53.12c1.73.39 2.51 1.15 2.51 2.48 0 1.32-.93 2.3-2.45 2.59Z"/></svg>'
                                : `<span class="material-symbols-rounded" aria-hidden="true">${act.icon}</span>`}
                        </div>
                        <div class="activity-detail-hero-info">
                            <div class="activity-detail-hero-title-row">
                                <h3>${safeEscapeHtml(act.title)}</h3>
                                <span class="activity-detail-type-badge">${safeEscapeHtml(act.typeLabel)}</span>
                            </div>
                            <p>${safeEscapeHtml(act.summary)}</p>
                        </div>
                    </div>
                    ${heroMetaHtml}
                </section>

                ${guestNoticeHtml}

                <div class="activity-detail-body">
                    ${bodyHtml}
                </div>
            `;
        },

        _renderSingleTaskCard({
            icon,
            title,
            typeLabel,
            subtitle,
            rewardType,
            rewardName,
            rewardCount,
            rewardNote,
            isCompleted,
            isClaimed,
            isClaiming = false,
            onClaimCode,
            onActionCode,
            actionLabel
        }) {
            let statusTag = '';
            let hintText = '';
            let btnHtml = '';

            const isToyEnv = this.isToyPlatform();
            if (!isToyEnv) {
                statusTag = isClaimed
                    ? `<span class="activity-status-pill is-done">已领取</span>`
                    : `<span class="activity-status-pill is-tag">仅限 Toy 参与</span>`;
                hintText = isClaimed
                    ? '奖励已发放至「我 → 我的道具」'
                    : '当前环境仅支持查看活动内容，请在 B站 Toy 内参与并领奖';
                btnHtml = `
                    <button type="button" class="btn btn-tonal btn-sm activity-btn-claimed" disabled>
                        <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                        <span>${isClaimed ? '已领取' : '仅限 Toy 参与'}</span>
                    </button>
                `;
            } else if (isClaimed) {
                statusTag = `<span class="activity-status-pill is-done">已领取</span>`;
                hintText = '奖励已发放至「我 → 我的道具」';
                btnHtml = `
                    <button type="button" class="btn btn-tonal btn-sm activity-btn-claimed" disabled>
                        <span class="material-symbols-rounded" aria-hidden="true">check</span>
                        <span>已领取</span>
                    </button>
                `;
            } else if (isClaiming) {
                statusTag = `<span class="activity-status-pill is-claimable">领取中</span>`;
                hintText = '正在向云端校验并发放奖励，请稍候...';
                btnHtml = `
                    <button type="button" class="btn btn-filled btn-sm activity-btn-claim" disabled>
                        <span class="material-symbols-rounded activity-spin" aria-hidden="true">sync</span>
                        <span>领取中...</span>
                    </button>
                `;
            } else if (isCompleted) {
                statusTag = `<span class="activity-status-pill is-claimable">可领取</span>`;
                hintText = '已核验关注，点击右侧领取奖励';
                btnHtml = `
                    <button type="button" class="btn btn-filled btn-sm activity-btn-claim" onclick="${onClaimCode}">
                        <span class="material-symbols-rounded" aria-hidden="true">redeem</span>
                        <span>领取奖励</span>
                    </button>
                `;
            } else {
                statusTag = `<span class="activity-status-pill is-tag">待完成</span>`;
                hintText = '若未自动更新，可点击右上角「刷新状态」';
                btnHtml = `
                    <button type="button" class="btn btn-filled btn-sm activity-btn-go" onclick="${onActionCode}">
                        <span>${safeEscapeHtml(actionLabel || '前往')}</span>
                        <span class="material-symbols-rounded" aria-hidden="true">open_in_new</span>
                    </button>
                `;
            }

            return `
                <article class="activity-task-card ${isCompleted && !isClaimed ? 'is-ready' : ''}">
                    <div class="activity-task-card-header">
                        <div class="activity-task-title-wrap">
                            <span class="activity-detail-hero-icon">
                                <span class="material-symbols-rounded" aria-hidden="true">${icon || 'check_circle'}</span>
                            </span>
                            <div class="activity-task-title-block">
                                <div class="activity-detail-hero-title-row">
                                    <h3 class="activity-task-card-title">${safeEscapeHtml(title)}</h3>
                                    ${typeLabel ? `<span class="activity-detail-type-badge">${safeEscapeHtml(typeLabel)}</span>` : ''}
                                </div>
                                ${subtitle ? `<p class="activity-task-card-sub">${safeEscapeHtml(subtitle)}</p>` : ''}
                            </div>
                        </div>
                        ${statusTag}
                    </div>
                    <div class="activity-task-reward-strip">
                        <span class="activity-reward-chip">
                            <span class="material-symbols-rounded" aria-hidden="true">redeem</span>
                            <span>${safeEscapeHtml(rewardName)} ×${rewardCount}</span>
                        </span>
                        ${rewardNote ? `<span class="activity-task-reward-note">${safeEscapeHtml(rewardNote)}</span>` : ''}
                    </div>
                    <div class="activity-task-card-footer">
                        <div class="activity-task-hint-text ${isCompleted && !isClaimed ? 'is-ready' : ''}">${safeEscapeHtml(hintText)}</div>
                        <div style="flex-shrink:0;">${btnHtml}</div>
                    </div>
                </article>
            `;
        },

        _renderVideoInteractionList() {
            const isToyEnv = this.isToyPlatform();
            if (!isToyEnv && this._relatedVideos.length === 0) {
                return `
                    <article class="activity-task-card">
                        <div class="activity-task-card-header">
                            <div class="activity-task-title-wrap">
                                <span class="activity-detail-hero-icon">
                                    <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>
                                </span>
                                <div class="activity-task-title-block">
                                    <div class="activity-detail-hero-title-row">
                                        <h3 class="activity-task-card-title">视频互动任务说明</h3>
                                        <span class="activity-detail-type-badge">仅限 Toy 参与</span>
                                    </div>
                                    <p class="activity-task-card-sub">在 B站 Toy 内打开本活动页，可自动获取作者全部含“${RELATED_VIDEO_KEYWORD}”的视频并核验三连互动状态。</p>
                                </div>
                            </div>
                        </div>
                        <div class="activity-video-actions-grid" style="margin-top:12px;">
                            <div class="activity-video-action-slot is-pending">
                                <div class="activity-slot-top">
                                    <span class="material-symbols-rounded activity-slot-icon" aria-hidden="true">thumb_up</span>
                                    <span class="activity-slot-label">点赞视频</span>
                                </div>
                                <div class="activity-slot-reward">排位翻倍卡 ×1</div>
                                <button type="button" class="activity-slot-btn is-claimed" disabled>
                                    <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                                    <span>仅限 Toy</span>
                                </button>
                            </div>
                            <div class="activity-video-action-slot is-pending">
                                <div class="activity-slot-top">
                                    <span class="material-symbols-rounded activity-slot-icon" aria-hidden="true">star</span>
                                    <span class="activity-slot-label">收藏视频</span>
                                </div>
                                <div class="activity-slot-reward">排位翻倍卡 ×1</div>
                                <button type="button" class="activity-slot-btn is-claimed" disabled>
                                    <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                                    <span>仅限 Toy</span>
                                </button>
                            </div>
                            <div class="activity-video-action-slot is-pending">
                                <div class="activity-slot-top">
                                    <span class="material-symbols-rounded activity-slot-icon" aria-hidden="true">workspace_premium</span>
                                    <span class="activity-slot-label">投币视频</span>
                                </div>
                                <div class="activity-slot-reward">排位翻倍卡 ×1</div>
                                <button type="button" class="activity-slot-btn is-claimed" disabled>
                                    <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                                    <span>仅限 Toy</span>
                                </button>
                            </div>
                        </div>
                    </article>
                `;
            }

            if (this._isLoadingVideos && this._relatedVideos.length === 0) {
                return `
                    <div class="activity-video-loading">
                        <span class="material-symbols-rounded activity-spin" aria-hidden="true">sync</span>
                        <div>正在获取相关视频...</div>
                    </div>
                `;
            }

            if (this._relatedVideos.length === 0) {
                const msg = this._videosLoadError || `暂未检测到标题包含“${RELATED_VIDEO_KEYWORD}”的视频`;
                return `
                    <div class="activity-empty-state compact">
                        <div class="activity-empty-icon">
                            <span class="material-symbols-rounded" aria-hidden="true">search_off</span>
                        </div>
                        <h4>暂无匹配的“词迹”视频</h4>
                        <p>${safeEscapeHtml(msg)}</p>
                        <button type="button" class="btn btn-tonal btn-sm" onclick="ActivityManager.detectAndRefresh('act_bili_video_interaction')">
                            <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
                            <span>重新获取</span>
                        </button>
                    </div>
                `;
            }

            const renderActionSlot = (bvid, actionKey, iconName, label, isDone, isClaimed) => {
                const safeBvid = safeEscapeHtml(bvid);
                const claimKey = this._makeClaimKey('act_bili_video_interaction', actionKey, bvid);
                const isClaiming = Boolean(this._isClaimingAll || (claimKey && this._claimingKeys.has(claimKey)));
                let stateClass = 'is-pending';
                let btnHtml = '';

                if (!isToyEnv) {
                    stateClass = isClaimed ? 'is-claimed' : 'is-pending';
                    btnHtml = `
                        <button type="button" class="activity-slot-btn is-claimed" disabled>
                            <span class="material-symbols-rounded" aria-hidden="true">${isClaimed ? 'check_circle' : 'lock'}</span>
                            <span>${isClaimed ? '已领取' : '仅限 Toy'}</span>
                        </button>
                    `;
                } else if (isClaimed) {
                    stateClass = 'is-claimed';
                    btnHtml = `
                        <button type="button" class="activity-slot-btn is-claimed" disabled>
                            <span class="material-symbols-rounded" aria-hidden="true">check_circle</span>
                            <span>已领取</span>
                        </button>
                    `;
                } else if (isDone && isClaiming) {
                    stateClass = 'is-claimable';
                    btnHtml = `
                        <button type="button" class="activity-slot-btn is-claim" disabled>
                            <span class="material-symbols-rounded activity-spin" aria-hidden="true">sync</span>
                            <span>领取中...</span>
                        </button>
                    `;
                } else if (isDone) {
                    stateClass = 'is-claimable';
                    btnHtml = `
                        <button type="button" class="activity-slot-btn is-claim" onclick="ActivityManager.claimVideoTaskReward('${safeBvid}', '${actionKey}')">
                            <span class="material-symbols-rounded" aria-hidden="true">redeem</span>
                            <span>领取 ×1</span>
                        </button>
                    `;
                } else {
                    btnHtml = `
                        <button type="button" class="activity-slot-btn is-go" onclick="ActivityManager.openVideo('${safeBvid}')">
                            <span>去${label}</span>
                            <span class="material-symbols-rounded" aria-hidden="true">open_in_new</span>
                        </button>
                    `;
                }

                return `
                    <div class="activity-video-action-slot ${stateClass}">
                        <div class="activity-slot-top">
                            <span class="material-symbols-rounded activity-slot-icon" aria-hidden="true">${iconName}</span>
                            <span class="activity-slot-label">${label}</span>
                        </div>
                        <div class="activity-slot-reward">排位翻倍卡 ×1</div>
                        ${btnHtml}
                    </div>
                `;
            };

            const cards = this._relatedVideos.map(video => {
                const vt = (this._records.videoTasks && this._records.videoTasks[video.bvid]) || {};
                const likeDone = Boolean(vt.likeCompleted || vt.isLiked);
                const favDone = Boolean(vt.favCompleted || vt.isFavorited);
                const coinDone = Boolean(vt.coinCompleted || (vt.coinCount > 0));

                const claimedCount = (vt.likeClaimed ? 1 : 0) + (vt.favClaimed ? 1 : 0) + (vt.coinClaimed ? 1 : 0);
                const claimableCount =
                    ((likeDone && !vt.likeClaimed) ? 1 : 0) +
                    ((favDone && !vt.favClaimed) ? 1 : 0) +
                    ((coinDone && !vt.coinClaimed) ? 1 : 0);

                let badgeHtml = '';
                if (claimedCount === 3) {
                    badgeHtml = `<span class="activity-status-pill is-done">已领完 3/3</span>`;
                } else if (claimableCount > 0) {
                    badgeHtml = `<span class="activity-status-pill is-claimable">${claimableCount} 项可领</span>`;
                } else {
                    badgeHtml = `<span class="activity-status-pill is-tag">已领 ${claimedCount}/3</span>`;
                }

                const pubDate = formatPublishDate(video.publishTime);
                const durText = formatVideoDuration(video.duration);
                const safeBvid = safeEscapeHtml(video.bvid);
                const safeTitle = safeEscapeHtml(video.title);
                const coverUrl = normalizeCoverUrl(video.cover);

                return `
                    <article class="activity-video-card ${claimableCount > 0 ? 'has-claimable' : ''} ${claimedCount === 3 ? 'all-claimed' : ''}">
                        <div class="activity-video-head">
                            <button type="button" class="activity-video-cover-btn" onclick="ActivityManager.openVideo('${safeBvid}')" title="前往观看：${safeTitle}">
                                ${coverUrl ? `
                                    <img src="${safeEscapeHtml(coverUrl)}" alt="" referrerpolicy="no-referrer" loading="lazy"
                                         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                                ` : ''}
                                <div class="activity-video-cover-fallback" style="${coverUrl ? 'display:none;' : 'display:flex;'}">
                                    <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>
                                </div>
                                ${durText ? `<span class="activity-video-duration">${safeEscapeHtml(durText)}</span>` : ''}
                            </button>

                            <div class="activity-video-meta">
                                <div class="activity-video-title-row">
                                    <h4 class="activity-video-title" onclick="ActivityManager.openVideo('${safeBvid}')">${safeTitle}</h4>
                                </div>
                                <div class="activity-video-subrow">
                                    <div class="activity-video-info-group">
                                        ${pubDate ? `<span class="activity-video-date">${safeEscapeHtml(pubDate)}</span>` : ''}
                                        <span class="activity-video-bvid">${safeBvid}</span>
                                    </div>
                                    ${badgeHtml}
                                </div>
                            </div>
                        </div>

                        <div class="activity-video-actions-grid">
                            ${renderActionSlot(video.bvid, 'like', 'thumb_up', '点赞', likeDone, Boolean(vt.likeClaimed))}
                            ${renderActionSlot(video.bvid, 'fav', 'star', '收藏', favDone, Boolean(vt.favClaimed))}
                            ${renderActionSlot(video.bvid, 'coin', 'workspace_premium', '投币', coinDone, Boolean(vt.coinClaimed))}
                        </div>
                    </article>
                `;
            }).join('');

            return `
                <div class="activity-video-cards-stack">
                    ${cards}
                </div>
            `;
        },

        _renderDailyTasksDetail() {
            if (typeof CoinManager === 'undefined') {
                return `<div class="activity-empty-state"><h4>日常活动加载中...</h4></div>`;
            }

            const summary = CoinManager.getDailyTasksSummary();
            const isGuestUser = summary.isGuest;
            const balance = CoinManager.getBalance();
            const isCheckingIn = Boolean(CoinManager._isCheckingIn);
            const isClaimingAll = Boolean(CoinManager._isClaimingAllDaily);
            const coinSvg = '<svg class="coin-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.75 15.1v.9a.75.75 0 0 1-1.5 0v-.92c-1.15-.16-2.06-.78-2.42-1.7a.75.75 0 1 1 1.4-.53c.24.64.89.95 1.82.95 1.07 0 1.65-.45 1.65-1.1 0-.62-.42-.97-1.7-1.26l-.52-.12c-1.58-.36-2.46-1.08-2.46-2.4 0-1.23.85-2.16 2.23-2.43V7.5a.75.75 0 0 1 1.5 0v.9c.96.17 1.72.7 2.08 1.46a.75.75 0 1 1-1.36.64c-.25-.53-.75-.8-1.47-.8-.92 0-1.5.42-1.5 1.03 0 .58.42.9 1.66 1.18l.53.12c1.73.39 2.51 1.15 2.51 2.48 0 1.32-.93 2.3-2.45 2.59Z"/></svg>';

            // 7日连续签到进度条
            const completedCycleDays = summary.checkedInToday
                ? summary.cycleDay
                : Math.max(0, summary.cycleDay - 1);

            const sevenDayStripHtml = [1, 2, 3, 4, 5, 6, 7].map(dayNum => {
                const coins = dayNum === 7 ? 30 : 5;
                const isDone = !isGuestUser && (dayNum <= completedCycleDays);
                const isCurrentTarget = !isGuestUser && !summary.checkedInToday && (dayNum === summary.cycleDay);
                const isTodayDone = !isGuestUser && summary.checkedInToday && (dayNum === summary.cycleDay);
                const cls = [
                    'daily-streak-node',
                    dayNum === 7 ? 'is-day7' : '',
                    isDone ? 'is-done' : '',
                    isCurrentTarget ? 'is-today-target' : '',
                    isTodayDone ? 'is-today-done' : ''
                ].filter(Boolean).join(' ');
                return `
                    <div class="${cls}">
                        <span class="daily-streak-day-label">第${dayNum}天</span>
                        <span class="daily-streak-coin-val">
                            ${isDone ? '<span class="material-symbols-rounded filled" aria-hidden="true">check_circle</span>' : (dayNum === 7 ? '<span class="material-symbols-rounded filled" aria-hidden="true">workspace_premium</span>' : '')}
                            <span>+${coins}</span>
                        </span>
                    </div>
                `;
            }).join('');

            const guestNoticeHtml = isGuestUser ? `
                <div class="activity-guest-banner">
                    <span class="material-symbols-rounded" aria-hidden="true">lock</span>
                    <span style="flex:1;">登录后即可参与每日任务并领取词币。</span>
                    <button type="button" class="btn btn-filled btn-sm" onclick="switchView('view-auth')" style="border-radius:999px; flex-shrink:0;">去登录</button>
                </div>
            ` : '';

            const taskRowsHtml = summary.tasks.map(task => {
                const isClaiming = task.isCheckin ? isCheckingIn : CoinManager._claimingTaskIds.has(task.id);
                let btnHtml = '';

                if (isGuestUser) {
                    btnHtml = `
                        <button type="button" class="btn btn-tonal btn-sm daily-task-btn" onclick="switchView('view-auth')">
                            <span>去登录</span>
                        </button>
                    `;
                } else if (task.claimed) {
                    btnHtml = `
                        <button type="button" class="btn btn-tonal btn-sm daily-task-btn activity-btn-claimed" disabled>
                            <span class="material-symbols-rounded" aria-hidden="true">check</span>
                            <span>已领取</span>
                        </button>
                    `;
                } else if (isClaiming || isClaimingAll) {
                    btnHtml = `
                        <button type="button" class="btn btn-filled btn-sm daily-task-btn activity-btn-claim" disabled>
                            <span class="material-symbols-rounded activity-spin" aria-hidden="true">sync</span>
                            <span>处理中</span>
                        </button>
                    `;
                } else if (task.claimable) {
                    const clickHandler = task.isCheckin
                        ? 'CoinManager.performCheckin()'
                        : `CoinManager.claimDailyTask('${task.id}')`;
                    btnHtml = `
                        <button type="button" class="btn btn-filled btn-sm daily-task-btn activity-btn-claim" onclick="${clickHandler}">
                            <span>${task.isCheckin ? '立即签到' : '领取'}</span>
                        </button>
                    `;
                } else {
                    btnHtml = `
                        <button type="button" class="btn btn-outlined btn-sm daily-task-btn activity-btn-go" onclick="CoinManager.goToDailyTaskAction('${task.id}')">
                            <span>${safeEscapeHtml(task.actionLabel)}</span>
                        </button>
                    `;
                }

                const rewardLabel = (task.isCheckin && !task.claimed && summary.cycleDay === 7)
                    ? '+30 词币'
                    : `+${task.displayRewardCoins} 词币`;

                return `
                    <article class="daily-task-row ${task.claimable ? 'is-ready' : ''} ${task.claimed ? 'is-claimed' : ''}">
                        <div class="daily-task-icon-box ${task.claimed ? 'is-done' : ''}">
                            <span class="material-symbols-rounded" aria-hidden="true">${task.icon}</span>
                        </div>
                        <div class="daily-task-info">
                            <div class="daily-task-title-line">
                                <h4>${safeEscapeHtml(task.title)}</h4>
                                <span class="daily-task-reward-tag ${task.displayRewardCoins >= 30 ? 'is-gold' : ''} coin-num-tabular">${rewardLabel}</span>
                            </div>
                            <p>${safeEscapeHtml(task.shortDesc)}</p>
                        </div>
                        <div class="daily-task-action-col">
                            ${btnHtml}
                        </div>
                    </article>
                `;
            }).join('');

            return `
                <section class="daily-summary-bar" aria-label="每日任务概览">
                    <div class="daily-summary-main">
                        <div class="daily-summary-balance">
                            ${coinSvg}
                            <strong class="coin-num-tabular">${isGuestUser ? '--' : balance}</strong>
                            <span>词币</span>
                        </div>
                    </div>
                    <div class="daily-summary-actions">
                        ${!isGuestUser && summary.claimableCount > 0 ? `
                            <button type="button" class="activity-claim-all-btn" ${isClaimingAll ? 'disabled' : 'onclick="CoinManager.claimAllReadyDailyTasks()"'}>
                                <span class="material-symbols-rounded ${isClaimingAll ? 'activity-spin' : ''}" aria-hidden="true">${isClaimingAll ? 'sync' : 'done_all'}</span>
                                <span>${isClaimingAll ? '领取中...' : `一键领取 (${summary.claimableCount})`}</span>
                            </button>
                        ` : ''}
                        <button type="button" class="btn btn-tonal btn-sm shop-action-pill" onclick="openShopView('view-activity-detail')">
                            <span class="material-symbols-rounded" aria-hidden="true">storefront</span>
                            <span>词币商店</span>
                        </button>
                        <button type="button" class="btn btn-outlined btn-sm shop-action-pill" onclick="openCoinRulesView('view-activity-detail')">
                            <span>规则</span>
                        </button>
                    </div>
                </section>

                <section class="daily-streak-section" aria-label="连续签到进度">
                    <div class="daily-streak-panel-head">
                        <div class="daily-streak-title">
                            <span class="material-symbols-rounded filled" aria-hidden="true" style="color:#d97706;">bolt</span>
                            <span>连续签到 <strong>${summary.streak}</strong> 天</span>
                            <span class="daily-streak-sub">第 7 天 +30</span>
                        </div>
                        <button type="button" class="checkin-cal-link-btn" onclick="openMeSubview('detailed-stats')">
                            <span class="material-symbols-rounded" aria-hidden="true" style="font-size:15px;">calendar_month</span>
                            <span>签到日历</span>
                        </button>
                    </div>
                    <div class="daily-streak-grid">
                        ${sevenDayStripHtml}
                    </div>
                </section>

                ${guestNoticeHtml}

                <section class="daily-tasks-list" aria-label="今日任务列表">
                    ${taskRowsHtml}
                </section>

                <p class="shop-footnote">每日 00:00（北京时间）重置任务进度。</p>
            `;
        },

        _crisisDetailLandscapeActive: false,
        _crisisDetailResizeBound: false,
        _crisisDetailOpenSeq: 0,
        _crisisLandscapeTransitioning: false,

        _getCrisisActualViewport() {
            const toyState = (typeof window !== 'undefined' && window.__toyContainerState) ? window.__toyContainerState : null;
            const toyVp = toyState && toyState.viewport && Number(toyState.viewport.width) > 0 && Number(toyState.viewport.height) > 0
                ? { width: Math.round(Number(toyState.viewport.width)), height: Math.round(Number(toyState.viewport.height)) }
                : null;
            const vv = (typeof window !== 'undefined' && window.visualViewport) ? window.visualViewport : null;
            const winW = Math.round(Number((vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 0));
            const winH = Math.round(Number((vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 0));

            if (toyVp) {
                // B站 App 原生横屏旋转瞬间，window.innerHeight 或 100dvh 可能短暂滞留竖屏高度；以容器真实 viewport 为准
                if (toyState.orientation === 'landscape' && toyVp.width > toyVp.height) {
                    return {
                        width: Math.max(toyVp.width, winW > winH ? winW : toyVp.width),
                        height: winW > winH && winH > 0 ? Math.min(toyVp.height, winH) : toyVp.height
                    };
                }
                return toyVp;
            }
            return { width: winW, height: winH };
        },

        _isMobileDeviceViewport() {
            const toyState = (typeof window !== 'undefined' && window.__toyContainerState) ? window.__toyContainerState : null;
            if (toyState && toyState.deviceType) {
                if (toyState.deviceType === 'desktop') return false;
                if (toyState.deviceType === 'phone') return true;
            }
            const ua = navigator.userAgent || '';
            const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
            const isMobUa = /Android|iPhone|iPod|Mobile|HarmonyOS|MicroMessenger|BiliApp/i.test(ua);
            const vp = this._getCrisisActualViewport();
            const minSide = Math.min(vp.width || 0, vp.height || 0);
            return Boolean((isCoarse || isMobUa) && minSide > 0 && minSide <= 640);
        },

        _isMobilePortraitViewport() {
            const vp = this._getCrisisActualViewport();
            const isMob = this._isMobileDeviceViewport();
            const isPortrait = vp.width > 0 && vp.height > 0 && vp.width < vp.height;
            return Boolean(isMob && isPortrait);
        },

        _syncCrisisDetailViewportMetrics() {
            const root = document.documentElement;
            if (!this._crisisDetailLandscapeActive) {
                root.style.removeProperty('--crisis-stage-w');
                root.style.removeProperty('--crisis-stage-h');
                root.classList.remove('crisis-detail-mobile-landscape', 'crisis-detail-mobile-portrait', 'crisis-detail-ultra-compact');
                return;
            }
            const vp = this._getCrisisActualViewport();
            const forceRotated = root.getAttribute('data-crisis-detail-force-landscape') === 'true';
            if (vp.width > 0 && vp.height > 0) {
                if (forceRotated) {
                    root.style.setProperty('--crisis-stage-w', `${vp.height}px`);
                    root.style.setProperty('--crisis-stage-h', `${vp.width}px`);
                } else {
                    root.style.setProperty('--crisis-stage-w', `${vp.width}px`);
                    root.style.setProperty('--crisis-stage-h', `${vp.height}px`);
                }
            }
            const effW = forceRotated ? vp.height : vp.width;
            const effH = forceRotated ? vp.width : vp.height;
            const isMob = this._isMobileDeviceViewport();
            const isLandscape = effW >= effH;
            const isCompactLandscape = Boolean(isLandscape && (isMob || (effH > 0 && effH <= 540)));
            const isUltraCompact = Boolean(isLandscape && effH > 0 && effH <= 385);
            const isMobilePortrait = Boolean(!forceRotated && !isLandscape && (isMob || (effW > 0 && effW <= 640)));

            root.classList.toggle('crisis-detail-mobile-landscape', isCompactLandscape);
            root.classList.toggle('crisis-detail-ultra-compact', isUltraCompact);
            root.classList.toggle('crisis-detail-mobile-portrait', isMobilePortrait);
        },

        _syncCrisisDetailForceLandscape() {
            const root = document.documentElement;
            const tipEl = document.getElementById('crisis-portrait-tip');
            if (!this._crisisDetailLandscapeActive) {
                root.removeAttribute('data-crisis-detail-force-landscape');
                this._syncCrisisDetailViewportMetrics();
                if (tipEl) tipEl.hidden = true;
                return;
            }
            const isMobPortrait = this._isMobilePortraitViewport();
            const isToy = this.isToyPlatform();

            if (isToy) {
                // 等待原生容器横屏切换期间暂不叠加 CSS 90° 旋转，防止双重旋转闪动
                if (this._crisisLandscapeTransitioning) {
                    if (tipEl) tipEl.hidden = true;
                    return;
                }
                // Toy 环境下直接强制横屏（优先原生容器横屏，未横屏时使用 CSS 90° 横屏兜底）
                if (isMobPortrait) {
                    root.setAttribute('data-crisis-detail-force-landscape', 'true');
                } else {
                    root.removeAttribute('data-crisis-detail-force-landscape');
                }
                if (tipEl) tipEl.hidden = true;
            } else {
                // 非 Toy 环境下不强制 CSS 旋转，移动竖屏时提醒用户横屏查看
                root.removeAttribute('data-crisis-detail-force-landscape');
                if (tipEl) {
                    tipEl.hidden = !(isMobPortrait && !this._crisisPortraitDismissed);
                }
            }
            this._syncCrisisDetailViewportMetrics();
        },

        _waitForLandscapeLayoutSettle() {
            return new Promise((resolve) => {
                const finish = () => {
                    requestAnimationFrame(() => {
                        requestAnimationFrame(resolve);
                    });
                };
                // 若容器刚切完原生横屏但 window.innerWidth 尚未同步更新，短暂等待一次 resize 后再播动效
                const expectNativeLandscape = Boolean(
                    this.isToyPlatform() &&
                    this._isBiliAppHost() &&
                    (!window.__toyContainerState || window.__toyContainerState.deviceType !== 'desktop') &&
                    this._isMobilePortraitViewport()
                );
                if (!expectNativeLandscape) {
                    finish();
                    return;
                }
                let done = false;
                const onSettle = () => {
                    if (done) return;
                    if (window.innerWidth >= window.innerHeight) {
                        done = true;
                        window.removeEventListener('resize', onSettle);
                        finish();
                    }
                };
                window.addEventListener('resize', onSettle, { passive: true });
                setTimeout(() => {
                    if (done) return;
                    done = true;
                    window.removeEventListener('resize', onSettle);
                    finish();
                }, 260);
            });
        },

        dismissCrisisPortraitTip() {
            this._crisisPortraitDismissed = true;
            const tipEl = document.getElementById('crisis-portrait-tip');
            if (tipEl) tipEl.hidden = true;
        },

        async tryCrisisNativeLandscape() {
            try {
                if (document.documentElement && typeof document.documentElement.requestFullscreen === 'function' && !document.fullscreenElement) {
                    await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { });
                }
                if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.lock === 'function') {
                    await screen.orientation.lock('landscape');
                    this._syncCrisisDetailForceLandscape();
                    return;
                }
            } catch (e) { }
            if (typeof showToast === 'function') {
                showToast('请旋转手机至横屏以获得最佳体验');
            }
        },

        _playCrisisStageEntrance() {
            const stage = document.querySelector('#activity-detail-content .crisis-ef-stage');
            if (!stage) return;
            stage.classList.remove('is-stage-awaiting-landscape');
            stage.classList.remove('is-stage-entering');
            void stage.offsetWidth;
            stage.classList.add('is-stage-entering');
        },

        async _setCrisisDetailLandscape(enable) {
            const shouldEnable = Boolean(enable);
            this._crisisDetailLandscapeActive = shouldEnable;
            const root = document.documentElement;
            root.classList.toggle('crisis-detail-landscape-active', shouldEnable);

            if (!this._crisisDetailResizeBound) {
                this._crisisDetailResizeBound = true;
                const onResize = () => this._syncCrisisDetailForceLandscape();
                window.addEventListener('resize', onResize, { passive: true });
                window.addEventListener('orientationchange', () => setTimeout(onResize, 80), { passive: true });
                window.addEventListener('toy-container-change', onResize, { passive: true });
                if (window.visualViewport) {
                    window.visualViewport.addEventListener('resize', onResize, { passive: true });
                }
            }

            if (shouldEnable) {
                // 立即同步首帧视口指标，避免原生横屏过渡瞬间出现 100dvh 错位拉伸
                this._syncCrisisDetailViewportMetrics();
                if (this.isToyPlatform()) {
                    const devType = window.__toyContainerState && window.__toyContainerState.deviceType;
                    const canTryNative = devType !== 'desktop' && (
                        typeof window.requestToyContainerMode === 'function' ||
                        (typeof window.toy !== 'undefined' && typeof window.toy.setContainerMode === 'function')
                    );
                    if (canTryNative) {
                        this._crisisLandscapeTransitioning = true;
                        try {
                            if (typeof window.requestToyContainerMode === 'function') {
                                await window.requestToyContainerMode({ orientation: 'landscape', immersive: true });
                            } else if (typeof window.toy !== 'undefined' && typeof window.toy.setContainerMode === 'function') {
                                const sup = typeof window.toy.isSupport === 'function'
                                    ? await window.toy.isSupport('setContainerMode').catch(() => false)
                                    : true;
                                if (sup) {
                                    await window.toy.setContainerMode({ orientation: 'landscape', immersive: true }).catch(() => { });
                                }
                            }
                        } catch (e) { } finally {
                            this._crisisLandscapeTransitioning = false;
                        }
                    }
                }
                this._syncCrisisDetailForceLandscape();
            } else {
                this._crisisLandscapeTransitioning = false;
                root.removeAttribute('data-crisis-detail-force-landscape');
                this._syncCrisisDetailViewportMetrics();
                if (this.isToyPlatform()) {
                    try {
                        const devType = window.__toyContainerState && window.__toyContainerState.deviceType;
                        if (devType !== 'desktop' && typeof window.requestToyContainerMode === 'function') {
                            await window.requestToyContainerMode({ orientation: 'portrait', immersive: false });
                        } else if (devType !== 'desktop' && typeof window.toy !== 'undefined' && typeof window.toy.setContainerMode === 'function') {
                            const sup = typeof window.toy.isSupport === 'function'
                                ? await window.toy.isSupport('setContainerMode').catch(() => false)
                                : true;
                            if (sup) {
                                await window.toy.setContainerMode({ orientation: 'portrait', immersive: false }).catch(() => { });
                            }
                        }
                    } catch (e) { }
                }
                try {
                    if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.unlock === 'function') {
                        screen.orientation.unlock();
                    }
                    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                        await document.exitFullscreen().catch(() => { });
                    }
                } catch (e) { }
            }
        },

        _getLocalCrisisContractRecord() {
            try {
                const raw = localStorage.getItem('crisis_trace_records_v1');
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                return (parsed && typeof parsed === 'object') ? parsed : null;
            } catch (e) {
                return null;
            }
        },

        _getCrisisContractRecord() {
            const username = this.getCurrentUsername();
            const isCloudUser = Boolean(username && !this.isGuest());
            const localRec = this._getLocalCrisisContractRecord();
            const cloudRec = (isCloudUser && this._crisisCloudProfile && this._crisisCloudUser === username && this._crisisCloudProfile.record)
                ? this._crisisCloudProfile.record
                : null;

            if (cloudRec && localRec) {
                const useCloud = (Number(cloudRec.bestScore) || 0) >= (Number(localRec.bestScore) || 0);
                return {
                    bestScore: Math.max(Number(cloudRec.bestScore) || 0, Number(localRec.bestScore) || 0),
                    bestRank: useCloud ? (cloudRec.bestRank || 'STD') : (localRec.bestRank || 'STD'),
                    maxScoreCap: Number(cloudRec.maxScoreCap) || CRISIS_MAX_SCORE,
                    clearedCount: Math.max(Number(cloudRec.clearedCount) || 0, Number(localRec.clearedCount) || 0),
                    totalRuns: Math.max(Number(cloudRec.totalRuns) || 0, Number(localRec.totalRuns) || 0),
                    myRank: Number(this._crisisCloudProfile.myRank) || 0,
                    source: 'cloud'
                };
            }
            if (cloudRec) {
                return {
                    bestScore: Number(cloudRec.bestScore) || 0,
                    bestRank: cloudRec.bestRank || 'STD',
                    maxScoreCap: Number(cloudRec.maxScoreCap) || CRISIS_MAX_SCORE,
                    clearedCount: Number(cloudRec.clearedCount) || 0,
                    totalRuns: Number(cloudRec.totalRuns) || 0,
                    myRank: Number(this._crisisCloudProfile.myRank) || 0,
                    source: 'cloud'
                };
            }
            if (localRec) {
                return {
                    bestScore: Number(localRec.bestScore) || 0,
                    bestRank: localRec.bestRank || 'STD',
                    maxScoreCap: CRISIS_MAX_SCORE,
                    clearedCount: Number(localRec.clearedCount) || 0,
                    totalRuns: Number(localRec.totalRuns) || 0,
                    myRank: 0,
                    source: 'local'
                };
            }
            return {
                bestScore: 0,
                bestRank: 'STD',
                maxScoreCap: CRISIS_MAX_SCORE,
                clearedCount: 0,
                totalRuns: 0,
                myRank: 0,
                source: 'empty'
            };
        },

        _getCrisisClaimedTaskSet() {
            const username = this.getCurrentUsername();
            if (!username || this.isGuest()) return new Set();
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
                const localClaimed = (this._records && Array.isArray(this._records.crisisClaimedTasks))
                    ? this._records.crisisClaimedTasks
                    : [];
                const profileClaimed = (this._crisisCloudProfile && this._crisisCloudUser === username && Array.isArray(this._crisisCloudProfile.claimedTasks))
                    ? this._crisisCloudProfile.claimedTasks
                    : [];
                return new Set([...localClaimed, ...profileClaimed]);
            }
            if (this._crisisCloudProfile && this._crisisCloudUser === username && Array.isArray(this._crisisCloudProfile.claimedTasks)) {
                return new Set(this._crisisCloudProfile.claimedTasks);
            }
            return new Set();
        },

        _getCrisisTasksSummary() {
            const rec = this._getCrisisContractRecord();
            const claimedSet = this._getCrisisClaimedTaskSet();
            const isGuestUser = this.isGuest();
            let completedCount = 0;
            let claimedCount = 0;
            let claimableCount = 0;
            const claimableIds = [];
            CRISIS_CONTRACT_TASKS.forEach(t => {
                const done = (rec.clearedCount >= t.reqClear) && (rec.bestScore >= t.reqScore);
                const claimed = claimedSet.has(t.taskId);
                if (done) completedCount++;
                if (claimed) claimedCount++;
                if (!isGuestUser && done && !claimed && rec.source === 'cloud') {
                    claimableCount++;
                    claimableIds.push(t.taskId);
                }
            });
            return {
                totalCount: CRISIS_CONTRACT_TASKS.length,
                completedCount,
                claimedCount,
                claimableCount,
                claimableIds,
                isGuest: isGuestUser
            };
        },

        async _claimCrisisContractTaskToyLocal(username, task) {
            const claimedSet = this._getCrisisClaimedTaskSet();
            if (claimedSet.has(task.taskId)) {
                return { status: 'already_claimed', message: '该奖励已经领取过了' };
            }
            const nextClaimed = Array.from(new Set([...claimedSet, task.taskId]));
            if (!this._records || typeof this._records !== 'object') this._records = {};
            this._records.crisisClaimedTasks = nextClaimed;
            if (this._crisisCloudProfile && this._crisisCloudUser === username) {
                this._crisisCloudProfile.claimedTasks = nextClaimed;
            }
            this.saveState();
            const coinsRewarded = Number(task.coins) || 0;
            if (coinsRewarded > 0 && typeof CoinManager !== 'undefined' && typeof CoinManager.grantCoinsLocally === 'function') {
                CoinManager.grantCoinsLocally(username, coinsRewarded, `危机合约里程碑（${task.rankCode}）`, 'crisis_contract');
            }
            let grantedItem = null;
            if (task.itemLabel && typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                grantedItem = await ItemManager.grantItem(username, 'tier_protect', 30);
            }
            if (typeof syncAllUserDataToCloud === 'function') {
                syncAllUserDataToCloud(username, { force: true, silent: true }).catch(() => { });
            }
            return { status: 'claimed', coins_rewarded: coinsRewarded, item: grantedItem };
        },

        async syncCrisisContractFromCloud({ force = false } = {}) {
            const username = this.getCurrentUsername();
            if (!username || this.isGuest()) return null;
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
                let bestScore = 0;
                let bestRank = 'F';
                let bestRankTier = 'f';
                let bestAt = 0;
                let clearedCount = 0;
                let totalRuns = 0;
                try {
                    const rawRec = localStorage.getItem('crisis_trace_records_v1');
                    if (rawRec) {
                        const parsed = JSON.parse(rawRec);
                        if (parsed && typeof parsed === 'object') {
                            bestScore = Math.max(bestScore, Number(parsed.bestScore) || 0);
                            if (parsed.bestRank) bestRank = String(parsed.bestRank);
                            if (parsed.bestRankTier) bestRankTier = String(parsed.bestRankTier);
                            bestAt = Math.max(bestAt, Number(parsed.bestAt) || 0);
                            clearedCount = Math.max(clearedCount, Number(parsed.clearedCount) || 0);
                            totalRuns = Math.max(totalRuns, Number(parsed.totalRuns) || 0);
                        }
                    }
                } catch (e) { }
                // 通过 B站 Toy 共享存档读取危机合约同步成绩
                const sharedId = getCrisisSharedStorageId();
                if (sharedId && typeof window.toy !== 'undefined' && typeof window.toy.getSharedStorage === 'function') {
                    try {
                        const canRead = typeof window.toy.isSupport === 'function'
                            ? await window.toy.isSupport('getSharedStorage').catch(() => false)
                            : true;
                        if (canRead) {
                            const shared = await window.toy.getSharedStorage(sharedId, CRISIS_SHARED_STORAGE_KEYS);
                            if (shared && typeof shared === 'object') {
                                const sBest = Math.max(0, Math.round(Number(shared.cc_best_score) || 0));
                                if (sBest >= bestScore && sBest > 0) {
                                    bestScore = sBest;
                                    if (shared.cc_best_rank) bestRank = String(shared.cc_best_rank);
                                    if (shared.cc_best_tier) bestRankTier = String(shared.cc_best_tier);
                                    bestAt = Math.max(bestAt, Number(shared.cc_best_at) || 0);
                                }
                                clearedCount = Math.max(clearedCount, Number(shared.cc_cleared_count) || 0);
                                totalRuns = Math.max(totalRuns, Number(shared.cc_total_runs) || 0);
                            }
                        }
                    } catch (e) {
                        const errType = e && e.type ? String(e.type) : '';
                        if (errType === 'no_permission' || errType === 'not_found') {
                            console.warn('[ActivityManager] getSharedStorage stopped:', errType, e && e.message);
                        }
                    }
                }
                if (bestScore > 0 && bestRank === 'F') {
                    const rankMeta = getCrisisRankByScore(bestScore, CRISIS_MAX_SCORE);
                    bestRank = rankMeta.code;
                    bestRankTier = rankMeta.tier;
                }
                const claimedTasks = Array.from(this._getCrisisClaimedTaskSet());
                this._crisisCloudProfile = {
                    status: 'ok',
                    record: {
                        bestScore,
                        bestRank,
                        bestRankTier,
                        bestAt,
                        clearedCount,
                        totalRuns
                    },
                    maxScoreCap: CRISIS_MAX_SCORE,
                    myRank: 0,
                    claimedTasks
                };
                this._crisisCloudUser = username;
                this._crisisCloudSyncedAt = Date.now();
                const actView = document.getElementById('view-activity');
                if (actView && actView.classList.contains('active')) {
                    this.renderActivitiesView();
                }
                if (this._activeDetailId === 'act_crisis_contract') {
                    this._patchCrisisDetailLiveNumbers();
                }
                this.updateBadge();
                return this._crisisCloudProfile;
            }
            if (typeof sbClient === 'undefined' || !sbClient || typeof sbClient.rpc !== 'function') return null;
            const now = Date.now();
            if (!force && this._crisisCloudUser === username && this._crisisCloudProfile && (now - this._crisisCloudSyncedAt) < 15000) {
                return this._crisisCloudProfile;
            }
            if (this._crisisCloudSyncPromise) return this._crisisCloudSyncPromise;

            this._crisisCloudSyncPromise = (async () => {
                try {
                    const { data, error } = await sbClient.rpc('get_crisis_contract_profile', { p_username: username });
                    if (!error && data && data.status === 'ok') {
                        this._crisisCloudProfile = data;
                        this._crisisCloudUser = username;
                        this._crisisCloudSyncedAt = Date.now();

                        // 同步更新当前可见的活动中心卡片与危机合约详情页
                        const actView = document.getElementById('view-activity');
                        if (actView && actView.classList.contains('active')) {
                            this.renderActivitiesView();
                        }
                        if (this._activeDetailId === 'act_crisis_contract') {
                            this.markActivityBadgeSeen('act_crisis_contract');
                            this._patchCrisisDetailLiveNumbers();
                        }
                        this.updateBadge();
                        return data;
                    }
                } catch (e) {
                    console.warn('[ActivityManager] syncCrisisContractFromCloud error:', e);
                } finally {
                    this._crisisCloudSyncPromise = null;
                }
                return this._crisisCloudProfile;
            })();
            return this._crisisCloudSyncPromise;
        },

        _patchCrisisDetailLiveNumbers() {
            const rec = this._getCrisisContractRecord();
            const taskSum = this._getCrisisTasksSummary();
            const scoreEl = document.getElementById('crisis-ef-live-score');
            const maxEl = document.getElementById('crisis-ef-live-max');
            const fillEl = document.getElementById('crisis-ef-live-fill');
            const taskValEl = document.getElementById('crisis-ef-tasks-val');
            const taskDotEl = document.getElementById('crisis-ef-tasks-dot');
            const lbValEl = document.getElementById('crisis-ef-lb-val');
            const maxCap = Number(rec.maxScoreCap) || CRISIS_MAX_SCORE;
            const pct = Math.min(100, Math.round(((Number(rec.bestScore) || 0) / maxCap) * 100));

            if (scoreEl) scoreEl.textContent = String(rec.bestScore || 0);
            if (maxEl) maxEl.textContent = `/${maxCap}`;
            if (fillEl) fillEl.style.width = `${pct}%`;
            if (taskValEl) {
                taskValEl.innerHTML = taskSum.claimableCount > 0
                    ? `${taskSum.claimableCount} 项可领 <small>${taskSum.claimedCount}/${taskSum.totalCount}</small>`
                    : `${taskSum.claimedCount} / ${taskSum.totalCount}`;
            }
            const cSig = this._getActivityClaimableSignature('act_crisis_contract');
            const showTaskDot = taskSum.claimableCount > 0 && !this._isActivityBadgeSeen('act_crisis_contract', cSig);
            if (taskDotEl) taskDotEl.hidden = !showTaskDot;
            if (lbValEl) {
                lbValEl.textContent = rec.myRank > 0 ? `第 ${rec.myRank} 名` : '查看全端榜';
            }
        },

        async prepareCrisisHandoffToken() {
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) return '';
            const username = this.getCurrentUsername();
            if (!username || this.isGuest()) {
                this._crisisHandoffToken = '';
                this._crisisHandoffTokenUser = '';
                return '';
            }
            const now = Date.now();
            if (this._crisisHandoffToken && this._crisisHandoffTokenUser === username && (now - this._crisisHandoffTokenAt) < 5 * 60 * 1000) {
                return this._crisisHandoffToken;
            }
            if (typeof sbClient === 'undefined' || !sbClient || typeof sbClient.rpc !== 'function') return '';
            try {
                const { data, error } = await sbClient.rpc('create_crisis_handoff_token', { p_username: username });
                if (!error && data && data.status === 'ok' && data.token) {
                    this._crisisHandoffToken = String(data.token);
                    this._crisisHandoffTokenUser = username;
                    this._crisisHandoffTokenAt = Date.now();
                    return this._crisisHandoffToken;
                }
            } catch (e) {
                console.warn('[ActivityManager] prepareCrisisHandoffToken error:', e);
            }
            return '';
        },

        _consumeCachedCrisisHandoffToken() {
            const username = this.getCurrentUsername();
            if (!username || this.isGuest()) return '';
            if (this._crisisHandoffToken && this._crisisHandoffTokenUser === username && (Date.now() - this._crisisHandoffTokenAt) < 8 * 60 * 1000) {
                const tok = this._crisisHandoffToken;
                this._crisisHandoffToken = '';
                return tok;
            }
            return '';
        },

        _ensureCrisisDialogsSetup() {
            if (this._crisisDialogsBound) return;
            this._crisisDialogsBound = true;
            const supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && ('closedBy' in HTMLDialogElement.prototype);
            ['dialog-crisis-leaderboard', 'dialog-crisis-tasks'].forEach(id => {
                const dlg = document.getElementById(id);
                if (!dlg) return;
                if (!supportsClosedBy && dlg.getAttribute('closedby') === 'any') {
                    let pressedOutside = false;
                    const isOutside = (e) => {
                        const r = dlg.getBoundingClientRect();
                        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                    };
                    dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
                    dlg.addEventListener('pointerup', (e) => {
                        if (pressedOutside && isOutside(e)) dlg.close('backdrop');
                        pressedOutside = false;
                    });
                }
                dlg.addEventListener('close', () => { dlg.returnValue = ''; });
            });
        },

        openCrisisLeaderboardModal() {
            this._ensureCrisisDialogsSetup();
            const dlg = document.getElementById('dialog-crisis-leaderboard');
            if (!dlg) return;
            const thirdTabBtn = dlg.querySelector('[data-main-cc-lb-tab="third_party"]');
            if (thirdTabBtn) {
                thirdTabBtn.style.display = 'none';
            }
            this._crisisLeaderboardTab = 'official';
            this._syncCrisisMainLbTabs();
            if (!dlg.open) dlg.showModal();
            const focusTarget = dlg.querySelector('[data-dialog-focus]');
            if (focusTarget && typeof focusTarget.focus === 'function') {
                try { focusTarget.focus({ preventScroll: true }); } catch (e) { }
            }
            this.refreshCrisisLeaderboard(false);
        },

        _syncCrisisMainLbTabs() {
            document.querySelectorAll('[data-main-cc-lb-tab]').forEach(btn => {
                const active = btn.getAttribute('data-main-cc-lb-tab') === this._crisisLeaderboardTab;
                btn.classList.toggle('is-active', active);
                btn.setAttribute('aria-selected', active ? 'true' : 'false');
            });
        },

        switchCrisisLeaderboardTab() {
            this._crisisLeaderboardTab = 'official';
            this._syncCrisisMainLbTabs();
            this.refreshCrisisLeaderboard(false);
        },

        async refreshCrisisLeaderboard(force = false) {
            const listEl = document.getElementById('main-cc-lb-list');
            const myRankEl = document.getElementById('main-cc-lb-my-rank');
            if (!listEl) return;
            const tab = this._crisisLeaderboardTab;
            listEl.innerHTML = `<div class="crisis-dlg-empty">加载中...</div>`;
            if (myRankEl) myRankEl.hidden = true;

            const username = (!this.isGuest() && this.getCurrentUsername()) ? this.getCurrentUsername() : null;

            if (tab === 'official') {
                // 官方榜：优先在 Toy 环境通过 SDK 读取，否则经 Supabase 读取 B站官方账号镜像
                let officialList = null;
                let myOfficialRank = null;
                if (typeof window !== 'undefined' && window.toy && typeof window.toy.getRankList === 'function') {
                    try {
                        const canList = typeof window.toy.isSupport === 'function'
                            ? await window.toy.isSupport('getRankList').catch(() => false)
                            : false;
                        if (canList) {
                            const isBiliUser = Boolean(
                                typeof currentUserProfile !== 'undefined' &&
                                currentUserProfile &&
                                currentUserProfile.isLoggedIn &&
                                currentUserProfile.type === 'bilibili'
                            );
                            const [toyList, toyMine] = await Promise.all([
                                window.toy.getRankList({ board: CRISIS_BOARD_ID, period: 'all', limit: 30 }).catch(() => null),
                                (isBiliUser && typeof window.toy.getMyRank === 'function')
                                    ? window.toy.getMyRank({ board: CRISIS_BOARD_ID, period: 'all' }).catch(() => null)
                                    : Promise.resolve(null)
                            ]);
                            if (Array.isArray(toyList)) {
                                officialList = toyList;
                                myOfficialRank = toyMine;
                            }
                        }
                    } catch (e) { }
                }

                if (!Array.isArray(officialList) && !(typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) && typeof sbClient !== 'undefined' && sbClient) {
                    try {
                        const [recRes, biliRes] = await Promise.all([
                            sbClient
                                .from('crisis_contract_records')
                                .select('username, best_score, best_at, updated_at')
                                .gt('best_score', 0)
                                .order('best_score', { ascending: false })
                                .limit(100),
                            sbClient
                                .from('user_accounts')
                                .select('username, is_banned, user_data')
                                .eq('user_data->>account_type', 'bilibili')
                                .limit(200)
                        ]);
                        if (!recRes.error && Array.isArray(recRes.data) && !biliRes.error && Array.isArray(biliRes.data)) {
                            const biliSet = new Set(
                                biliRes.data
                                    .filter(u => u && u.username && !u.is_banned)
                                    .map(u => String(u.username))
                            );
                            const filtered = [];
                            for (const row of recRes.data) {
                                const uname = row && row.username ? String(row.username) : '';
                                if (!uname || !biliSet.has(uname)) continue;
                                const sc = Math.max(0, Math.round(Number(row.best_score) || 0));
                                if (sc <= 0) continue;
                                const r = filtered.length + 1;
                                if (filtered.length < 30) {
                                    filtered.push({ rank: r, username: uname, nickname: uname, score: sc });
                                }
                                if (username && uname === username) {
                                    myOfficialRank = { ranked: true, rank: r, score: sc };
                                }
                            }
                            officialList = filtered;
                        }
                    } catch (e) { }
                }

                if (!Array.isArray(officialList)) {
                    listEl.innerHTML = '<div class="crisis-dlg-empty">官方榜暂不可用</div>';
                    return;
                }

                if (myRankEl) {
                    if (myOfficialRank && myOfficialRank.ranked) {
                        const myScore = Math.max(0, Math.round(Number(myOfficialRank.score) || 0));
                        myRankEl.hidden = false;
                        myRankEl.innerHTML = `
                            <div class="crisis-dlg-my-left">
                                <span class="crisis-dlg-my-pos tabular">#${myOfficialRank.rank}</span>
                                <span class="crisis-dlg-my-label">我的排名</span>
                            </div>
                            <div class="crisis-dlg-my-right">
                                ${renderCrisisRankBadgeHtml(myScore, 20)}
                                <strong class="crisis-dlg-my-score tabular">${myScore}<small>/${CRISIS_MAX_SCORE}</small></strong>
                            </div>
                        `;
                    } else {
                        myRankEl.hidden = true;
                    }
                }

                if (officialList.length === 0) {
                    listEl.innerHTML = '<div class="crisis-dlg-empty">暂无记录</div>';
                    return;
                }

                listEl.innerHTML = officialList.map((row, idx) => {
                    const r = Number(row.rank) || (idx + 1);
                    const topCls = r === 1 ? 'is-top1' : (r === 2 ? 'is-top2' : (r === 3 ? 'is-top3' : ''));
                    const displayName = row.nickname || row.username || '匿名指挥官';
                    const isSelf = Boolean(username && (row.username === username || displayName === username));
                    const sc = Math.max(0, Math.round(Number(row.score) || 0));
                    return `
                        <div class="crisis-dlg-lb-row ${topCls} ${isSelf ? 'is-self' : ''}">
                            <div class="crisis-dlg-lb-left">
                                <span class="crisis-dlg-rank tabular">${r}</span>
                                <span class="crisis-dlg-name">${safeEscapeHtml(displayName)}</span>
                            </div>
                            <div class="crisis-dlg-lb-right">
                                ${renderCrisisRankBadgeHtml(sc, 18)}
                                <span class="crisis-dlg-score tabular">${sc}</span>
                            </div>
                        </div>
                    `;
                }).join('');
                return;
            }

            // 第三方全端榜（Supabase）
            if ((typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) || typeof sbClient === 'undefined' || !sbClient || typeof sbClient.rpc !== 'function') {
                listEl.innerHTML = `<div class="crisis-dlg-empty">${(typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) ? 'B 站 Toy 环境仅展示官方榜' : '离线模式不可用'}</div>`;
                return;
            }
            try {
                const { data, error } = await sbClient.rpc('get_crisis_contract_leaderboard', {
                    p_limit: 50,
                    p_username: username
                });
                if (error || !data || data.status !== 'ok') {
                    listEl.innerHTML = '<div class="crisis-dlg-empty">榜单加载失败</div>';
                    return;
                }
                if (myRankEl) {
                    if (data.myRank && data.myRank.ranked) {
                        const myScore = Math.max(0, Math.round(Number(data.myRank.score) || 0));
                        myRankEl.hidden = false;
                        myRankEl.innerHTML = `
                            <div class="crisis-dlg-my-left">
                                <span class="crisis-dlg-my-pos tabular">#${data.myRank.rank}</span>
                                <span class="crisis-dlg-my-label">我的排名</span>
                            </div>
                            <div class="crisis-dlg-my-right">
                                ${renderCrisisRankBadgeHtml(myScore, 20)}
                                <strong class="crisis-dlg-my-score tabular">${myScore}<small>/${CRISIS_MAX_SCORE}</small></strong>
                            </div>
                        `;
                    } else if (!username) {
                        myRankEl.hidden = false;
                        myRankEl.innerHTML = '<span class="crisis-dlg-my-hint">登录后同步上榜</span>';
                    } else {
                        myRankEl.hidden = false;
                        myRankEl.innerHTML = '<span class="crisis-dlg-my-hint">暂未上榜</span>';
                    }
                }
                const list = Array.isArray(data.list) ? data.list : [];
                if (list.length === 0) {
                    listEl.innerHTML = '<div class="crisis-dlg-empty">暂无记录</div>';
                    return;
                }
                listEl.innerHTML = list.map((row, idx) => {
                    const r = Number(row.rank) || (idx + 1);
                    const topCls = r === 1 ? 'is-top1' : (r === 2 ? 'is-top2' : (r === 3 ? 'is-top3' : ''));
                    const isSelf = Boolean(username && row.username === username);
                    const sc = Math.max(0, Math.round(Number(row.score) || 0));
                    return `
                        <div class="crisis-dlg-lb-row ${topCls} ${isSelf ? 'is-self' : ''}">
                            <div class="crisis-dlg-lb-left">
                                <span class="crisis-dlg-rank tabular">${r}</span>
                                <span class="crisis-dlg-name">${safeEscapeHtml(row.nickname || row.username || '匿名指挥官')}</span>
                            </div>
                            <div class="crisis-dlg-lb-right">
                                ${renderCrisisRankBadgeHtml(sc, 18)}
                                <span class="crisis-dlg-score tabular">${sc}</span>
                            </div>
                        </div>
                    `;
                }).join('');
            } catch (e) {
                listEl.innerHTML = '<div class="crisis-dlg-empty">加载失败，请重试</div>';
            }
        },

        openCrisisTasksModal() {
            this._ensureCrisisDialogsSetup();
            this.markActivityBadgeSeen('act_crisis_contract');
            const taskDotEl = document.getElementById('crisis-ef-tasks-dot');
            if (taskDotEl) taskDotEl.hidden = true;
            const dlg = document.getElementById('dialog-crisis-tasks');
            if (!dlg) return;
            this._renderCrisisTasksModalContent();
            if (!dlg.open) dlg.showModal();
            const focusTarget = dlg.querySelector('[data-dialog-focus]');
            if (focusTarget && typeof focusTarget.focus === 'function') {
                try { focusTarget.focus({ preventScroll: true }); } catch (e) { }
            }
            this.syncCrisisContractFromCloud({ force: true }).then(() => {
                if (dlg.open) this._renderCrisisTasksModalContent();
            }).catch(() => { });
        },

        async refreshCrisisContractModalData() {
            await this.syncCrisisContractFromCloud({ force: true });
            this._renderCrisisTasksModalContent();
            if (typeof showToast === 'function') showToast('已刷新危机合约云端战绩与任务进度');
        },

        _renderCrisisTasksModalContent() {
            const sumEl = document.getElementById('main-cc-tasks-summary');
            const listEl = document.getElementById('main-cc-tasks-list');
            if (!listEl) return;
            const rec = this._getCrisisContractRecord();
            const claimedSet = this._getCrisisClaimedTaskSet();
            const isGuestUser = this.isGuest();
            const maxCap = Number(rec.maxScoreCap) || CRISIS_MAX_SCORE;
            const totalCount = CRISIS_CONTRACT_TASKS.length;
            const claimedPct = Math.round((claimedSet.size / Math.max(1, totalCount)) * 100);

            if (sumEl) {
                sumEl.innerHTML = isGuestUser
                    ? '<span class="crisis-dlg-my-hint">登录后可领取任务奖励</span>'
                    : `
                        <div class="crisis-dlg-sum-row">
                            <span class="crisis-dlg-sum-item crisis-dlg-sum-grade">
                                ${renderCrisisRankBadgeHtml(rec.bestScore, 20, maxCap)}
                                <strong class="tabular">${rec.bestScore}</strong><small class="tabular">/${maxCap}</small>
                            </span>
                            <span class="crisis-dlg-sum-item"><strong class="tabular">${claimedSet.size}</strong><small class="tabular">/${totalCount}</small></span>
                        </div>
                        <div class="crisis-dlg-sum-bar" aria-hidden="true"><span style="width:${claimedPct}%;"></span></div>
                    `;
            }

            listEl.innerHTML = CRISIS_CONTRACT_TASKS.map(task => {
                const isCloudVerified = !isGuestUser && rec.source === 'cloud';
                const reached = (rec.clearedCount >= task.reqClear) && (rec.bestScore >= task.reqScore);
                const claimed = claimedSet.has(task.taskId);

                let actionHtml = '';
                if (claimed) {
                    actionHtml = '<span class="crisis-task-status is-claimed">已领</span>';
                } else if (isGuestUser) {
                    actionHtml = '<span class="crisis-task-status is-locked">需登录</span>';
                } else if (reached && isCloudVerified) {
                    actionHtml = `<button type="button" class="crisis-task-claim-btn" onclick="ActivityManager.claimCrisisContractTask('${task.taskId}', this)">领取</button>`;
                } else if (reached && !isCloudVerified) {
                    actionHtml = '<span class="crisis-task-status is-locked">待同步</span>';
                } else {
                    const progressText = task.reqScore > 0
                        ? `${Math.min(rec.bestScore, task.reqScore)}/${task.reqScore}`
                        : `${Math.min(rec.clearedCount, task.reqClear)}/${task.reqClear}`;
                    actionHtml = `<span class="crisis-task-status is-pending tabular">${progressText}</span>`;
                }

                const rewardBadgesHtml = `
                    <span class="crisis-task-reward-pill tabular">+${task.coins} 词币</span>
                    ${task.itemLabel ? `<span class="crisis-task-reward-pill is-item">${safeEscapeHtml(task.itemLabel)}</span>` : ''}
                `;
                const scoreThresholdText = task.reqScore >= maxCap ? `${task.reqScore}` : `≥ ${task.reqScore}`;

                return `
                    <div class="crisis-dlg-task-row ${claimed ? 'is-claimed' : (reached && isCloudVerified ? 'is-ready' : '')}">
                        <div class="crisis-dlg-task-info">
                            <div class="crisis-dlg-task-head">
                                ${renderCrisisRankBadgeHtml(task.rankCode, 22, maxCap)}
                                <span class="crisis-dlg-task-score tabular">${scoreThresholdText}</span>
                                <div class="crisis-dlg-task-rewards">${rewardBadgesHtml}</div>
                            </div>
                        </div>
                        <div class="crisis-dlg-task-action">${actionHtml}</div>
                    </div>
                `;
            }).join('');
        },

        async claimCrisisContractTask(taskId, btnEl = null) {
            const username = this.getCurrentUsername();
            if (!username || this.isGuest()) {
                if (typeof showToast === 'function') {
                    showToast((typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) ? '请先使用 B 站快捷授权登录' : '请先登录词迹云端账号');
                }
                return;
            }
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
                const task = CRISIS_CONTRACT_TASKS.find(t => t.taskId === taskId);
                if (!task) return;
                const rec = this._getCrisisContractRecord();
                if (rec.clearedCount < task.reqClear || rec.bestScore < task.reqScore) {
                    if (typeof showToast === 'function') showToast('暂不满足领取条件');
                    return;
                }
                const res = await this._claimCrisisContractTaskToyLocal(username, task);
                if (res && res.status === 'claimed') {
                    const msg = res.item
                        ? `领取成功！获得 +${res.coins_rewarded} 词币 与 ${res.item.item_name || '道具'}`
                        : `领取成功！获得 +${res.coins_rewarded} 词币`;
                    if (typeof showToast === 'function') showToast(msg);
                } else if (res && res.message && typeof showToast === 'function') {
                    showToast(res.message);
                }
                this._renderCrisisTasksModalContent();
                this._patchCrisisDetailLiveNumbers();
                return;
            }
            if (typeof sbClient === 'undefined' || !sbClient || typeof sbClient.rpc !== 'function') {
                if (typeof showToast === 'function') showToast('离线模式下无法领取奖励');
                return;
            }
            const lockKey = `crisis:${taskId}`;
            if (this._claimingKeys.has(lockKey)) return;
            this._claimingKeys.add(lockKey);
            if (btnEl) {
                btnEl.disabled = true;
                btnEl.textContent = '领取中...';
            }
            try {
                const { data, error } = await sbClient.rpc('claim_crisis_contract_task', {
                    p_username: username,
                    p_task_id: taskId
                });
                if (error || !data) {
                    if (typeof showToast === 'function') showToast((error && error.message) || '领取失败，请稍后重试');
                    return;
                }
                if (data.status === 'claimed') {
                    const msg = data.item
                        ? `领取成功！获得 +${data.coins_rewarded} 词币 与 ${data.item.item_name || '道具'}`
                        : `领取成功！获得 +${data.coins_rewarded} 词币`;
                    if (typeof showToast === 'function') showToast(msg);
                    if (typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
                        CoinManager.syncFromCloud({ force: true }).catch(() => { });
                    }
                    if (data.item && typeof ItemManager !== 'undefined' && typeof ItemManager.syncItemsFromCloud === 'function') {
                        ItemManager.syncItemsFromCloud().catch(() => { });
                    }
                    await this.syncCrisisContractFromCloud({ force: true });
                    this._renderCrisisTasksModalContent();
                } else {
                    if (typeof showToast === 'function') showToast(data.message || '暂不满足领取条件');
                    await this.syncCrisisContractFromCloud({ force: true });
                    this._renderCrisisTasksModalContent();
                }
            } catch (e) {
                if (typeof showToast === 'function') showToast('网络异常，领取失败');
            } finally {
                this._claimingKeys.delete(lockKey);
                if (btnEl && btnEl.isConnected) {
                    btnEl.disabled = false;
                }
            }
        },

        _getCrisisContractToySlug(act = null) {
            try {
                const params = new URLSearchParams(window.location.search || '');
                const qSlug = String(params.get('crisisToy') || '').trim();
                if (qSlug && /^[A-Za-z0-9_-]{1,64}$/.test(qSlug)) return qSlug;
            } catch (e) { }
            if (typeof window !== 'undefined' && window.CRISIS_CONTRACT_TOY_SLUG) {
                const wSlug = String(window.CRISIS_CONTRACT_TOY_SLUG).trim();
                if (wSlug && /^[A-Za-z0-9_-]{1,64}$/.test(wSlug)) return wSlug;
            }
            const aSlug = (act && act.toySlug) ? String(act.toySlug).trim() : String(CRISIS_CONTRACT_TOY_SLUG || '').trim();
            return (aSlug && /^[A-Za-z0-9_-]{1,64}$/.test(aSlug)) ? aSlug : '';
        },

        _isBiliAppHost() {
            try {
                if (window.__toyContainerState) return true;
                if (window.__toyCanCloseBrowser === true) return true;
                const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
                if (/BiliApp/i.test(ua)) return true;
            } catch (e) { }
            return false;
        },

        _wasLaunchedFromCrisisToy() {
            try {
                if (window.__returningFromCrisisActivity) return true;
                const params = new URLSearchParams(window.location.search || '');
                if (params.get('from') === 'crisis') return true;
                const ref = String(document.referrer || '').toLowerCase();
                const slug = this._getCrisisContractToySlug();
                if (slug && ref.includes(`/toy/${slug.toLowerCase()}`)) return true;
            } catch (e) { }
            return false;
        },

        _isBilibiliToyHostUrl() {
            try {
                const host = (window.location && window.location.hostname) ? window.location.hostname.toLowerCase() : '';
                const pathname = (window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : '';
                return host.includes('bilibili.com') || host.includes('bilibilitoy.com') || host.includes('hdslb.com') || /\/toy\/[^/]+/i.test(pathname);
            } catch (e) {
                return false;
            }
        },

        async launchCrisisContract() {
            const act = (this._activities || []).find(a => a.id === 'act_crisis_contract');
            const baseEntryUrl = (act && act.entryUrl) || './crisis-contract/index.html?from=recite';
            const syncToken = this._consumeCachedCrisisHandoffToken();
            const targetUrl = syncToken
                ? `${baseEntryUrl}${baseEntryUrl.includes('?') ? '&' : '?'}syncToken=${encodeURIComponent(syncToken)}`
                : baseEntryUrl;
            const toySlug = this._getCrisisContractToySlug(act);
            const inToyPlatform = this.isToyPlatform();
            const isBiliToyUrl = this._isBilibiliToyHostUrl();
            const isBiliApp = this._isBiliAppHost();

            const navigateSameTab = (destUrl) => {
                try {
                    sessionStorage.setItem('recite_crisis_transition', JSON.stringify({
                        dir: 'enter',
                        mode: 'deploy-loader',
                        ts: Date.now()
                    }));
                } catch (e) { }

                try {
                    window.location.replace(destUrl);
                } catch (e) {
                    try {
                        window.location.href = destUrl;
                    } catch (_) { }
                }
            };

            const navigateToyFallback = () => {
                if (inToyPlatform) {
                    if (typeof showToast === 'function') showToast('当前环境暂不支持跳转至危机合约 Toy');
                    return;
                }
                navigateSameTab(targetUrl);
            };

            const navigateViaToySdk = async () => {
                if (typeof window.toy !== 'undefined' && typeof window.toy.navigate === 'function') {
                    try {
                        if (typeof window.toy.isSupport === 'function') {
                            const ok = await window.toy.isSupport('navigate.toy').catch(() => false)
                                || await window.toy.isSupport('navigate').catch(() => false);
                            if (!ok) {
                                navigateToyFallback();
                                return false;
                            }
                        }
                        const navExtra = {
                            from: 'recite',
                            returnToy: RECITE_WORDS_TOY_SLUG
                        };
                        if (syncToken) navExtra.syncToken = syncToken;
                        await window.toy.navigate({
                            type: 'toy',
                            id: toySlug,
                            extra: navExtra
                        });
                        return true;
                    } catch (e) {
                        console.warn('[ActivityManager] Toy navigate to crisis-contract failed, falling back:', e);
                        navigateToyFallback();
                        return true;
                    }
                }
                return false;
            };

            // B站 App 内：若当前主站页正是从危机合约直接跳转过来（栈底已是危机合约），直接 closeBrowser() 返回原页不堆叠
            if (toySlug && inToyPlatform && isBiliApp) {
                if (
                    this._wasLaunchedFromCrisisToy() &&
                    typeof window.toy !== 'undefined' &&
                    typeof window.toy.closeBrowser === 'function' &&
                    window.__toyCanCloseBrowser !== false
                ) {
                    try {
                        const closePromise = window.toy.closeBrowser();
                        if (closePromise && typeof closePromise.then === 'function') {
                            closePromise.catch(async (err) => {
                                console.warn('[ActivityManager] closeBrowser back to crisis-contract rejected, falling back:', err);
                                window.__toyCanCloseBrowser = false;
                                const jumped = await navigateViaToySdk();
                                if (!jumped) navigateToyFallback();
                            });
                        }
                        return;
                    } catch (e) {
                        console.warn('[ActivityManager] closeBrowser back to crisis-contract threw, falling back:', e);
                        window.__toyCanCloseBrowser = false;
                    }
                }
                if (await navigateViaToySdk()) return;
            }

            if (toySlug && (inToyPlatform || isBiliToyUrl)) {
                if (await navigateViaToySdk()) return;
                navigateToyFallback();
                return;
            }

            navigateSameTab(targetUrl);
        },

        _renderCrisisContractDetail(act) {
            const rec = this._getCrisisContractRecord() || { bestScore: 0, bestRank: 'STD', maxScoreCap: CRISIS_MAX_SCORE, clearedCount: 0, totalRuns: 0, myRank: 0 };
            const bestScore = Number(rec.bestScore) || 0;
            const maxCap = Number(rec.maxScoreCap) || CRISIS_MAX_SCORE;
            const pct = Math.min(100, Math.round((bestScore / maxCap) * 100));
            const taskSum = this._getCrisisTasksSummary();
            const showPortraitTip = !this.isToyPlatform() && this._isMobilePortraitViewport() && !this._crisisPortraitDismissed;
            const tasksValHtml = taskSum.claimableCount > 0
                ? `${taskSum.claimableCount} 项可领 <small>${taskSum.claimedCount}/${taskSum.totalCount}</small>`
                : `${taskSum.claimedCount} / ${taskSum.totalCount}`;
            const lbValText = rec.myRank > 0 ? `第 ${rec.myRank} 名` : '查看全端榜';
            const cSig = this._getActivityClaimableSignature('act_crisis_contract');
            const showTaskDot = taskSum.claimableCount > 0 && !this._isActivityBadgeSeen('act_crisis_contract', cSig);

            return `
                <section class="crisis-ef-stage is-stage-awaiting-landscape" aria-label="危机合约：溯迹行动">
                    <!-- 终末地风格全幅等轴测战术舞台 × 建筑字标装饰 × 溯迹行动雕塑徽章 -->
                    <div class="crisis-ef-backdrop" aria-hidden="true">
                        <svg class="crisis-ef-art" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" focusable="false">
                            <defs>
                                <linearGradient id="efStageVoid" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#06080E"/>
                                    <stop offset="46%" stop-color="#0C111C"/>
                                    <stop offset="100%" stop-color="#171912"/>
                                </linearGradient>
                                <radialGradient id="efFloorGoldMain" cx="48%" cy="88%" r="58%">
                                    <stop offset="0%" stop-color="#F5E027" stop-opacity="0.62"/>
                                    <stop offset="34%" stop-color="#D4B51A" stop-opacity="0.28"/>
                                    <stop offset="68%" stop-color="#78630C" stop-opacity="0.10"/>
                                    <stop offset="100%" stop-color="#07090F" stop-opacity="0"/>
                                </radialGradient>
                                <radialGradient id="efFloorGoldLeft" cx="15%" cy="84%" r="44%">
                                    <stop offset="0%" stop-color="#F5E027" stop-opacity="0.44"/>
                                    <stop offset="52%" stop-color="#A18711" stop-opacity="0.15"/>
                                    <stop offset="100%" stop-color="#07090F" stop-opacity="0"/>
                                </radialGradient>
                                <radialGradient id="efBlueMistCore" cx="76%" cy="70%" r="34%">
                                    <stop offset="0%" stop-color="#2563EB" stop-opacity="0.46"/>
                                    <stop offset="48%" stop-color="#1D4ED8" stop-opacity="0.18"/>
                                    <stop offset="100%" stop-color="#07090F" stop-opacity="0"/>
                                </radialGradient>
                                <radialGradient id="efBlueMistBack" cx="46%" cy="44%" r="20%">
                                    <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.30"/>
                                    <stop offset="100%" stop-color="#07090F" stop-opacity="0"/>
                                </radialGradient>
                                <linearGradient id="efDiagonalShaft" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#93C5FD" stop-opacity="0.09"/>
                                    <stop offset="50%" stop-color="#F5E027" stop-opacity="0.045"/>
                                    <stop offset="100%" stop-color="#07090F" stop-opacity="0"/>
                                </linearGradient>
                                <linearGradient id="efBeamCore" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.80"/>
                                    <stop offset="62%" stop-color="#F5E027" stop-opacity="0.92"/>
                                    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="1"/>
                                </linearGradient>
                                <linearGradient id="efBeamHalo" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#F5E027" stop-opacity="0.12"/>
                                    <stop offset="52%" stop-color="#F5E027" stop-opacity="0.32"/>
                                    <stop offset="100%" stop-color="#FEF9C3" stop-opacity="0.60"/>
                                </linearGradient>
                                <radialGradient id="efPedestalBloom" cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stop-color="#FFFBEB" stop-opacity="0.96"/>
                                    <stop offset="36%" stop-color="#F5E027" stop-opacity="0.54"/>
                                    <stop offset="72%" stop-color="#EAB308" stop-opacity="0.16"/>
                                    <stop offset="100%" stop-color="#F5E027" stop-opacity="0"/>
                                </radialGradient>
                                <radialGradient id="efEmblemHalo" cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stop-color="#FEF9C3" stop-opacity="0.38"/>
                                    <stop offset="48%" stop-color="#F5E027" stop-opacity="0.14"/>
                                    <stop offset="100%" stop-color="#F5E027" stop-opacity="0"/>
                                </radialGradient>
                                <linearGradient id="efTileGlass" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.28"/>
                                    <stop offset="48%" stop-color="#D9E2EC" stop-opacity="0.12"/>
                                    <stop offset="100%" stop-color="#F5E027" stop-opacity="0.14"/>
                                </linearGradient>
                                <linearGradient id="efTileGold" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.40"/>
                                    <stop offset="60%" stop-color="#EAB308" stop-opacity="0.20"/>
                                    <stop offset="100%" stop-color="#713F12" stop-opacity="0.18"/>
                                </linearGradient>
                                <linearGradient id="efRockFaceA" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#525B69"/>
                                    <stop offset="45%" stop-color="#282F3B"/>
                                    <stop offset="100%" stop-color="#151922"/>
                                </linearGradient>
                                <linearGradient id="efRockFaceB" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#78808C" stop-opacity="0.86"/>
                                    <stop offset="100%" stop-color="#222732" stop-opacity="0.92"/>
                                </linearGradient>
                                <linearGradient id="efChassisSide" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#1E242E"/>
                                    <stop offset="50%" stop-color="#363B32"/>
                                    <stop offset="100%" stop-color="#141923"/>
                                </linearGradient>
                                <linearGradient id="efEmblemMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#FFFFFF"/>
                                    <stop offset="55%" stop-color="#F3EFE0"/>
                                    <stop offset="100%" stop-color="#FDE047"/>
                                </linearGradient>
                                <linearGradient id="efEmblemRim" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#FFFFFF"/>
                                    <stop offset="100%" stop-color="#F5E027"/>
                                </linearGradient>
                                <pattern id="efVertRibs" width="16" height="16" patternUnits="userSpaceOnUse">
                                    <line x1="0" y1="0" x2="0" y2="16" stroke="#FFFFFF" stroke-opacity="0.036" stroke-width="1"/>
                                    <line x1="8" y1="0" x2="8" y2="16" stroke="#000000" stroke-opacity="0.22" stroke-width="1"/>
                                </pattern>
                                <pattern id="efTechGrid" width="64" height="64" patternUnits="userSpaceOnUse">
                                    <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#93C5FD" stroke-opacity="0.045" stroke-width="0.75"/>
                                    <circle cx="0" cy="0" r="1.1" fill="#EFECE1" fill-opacity="0.09"/>
                                </pattern>
                                <pattern id="efChecker" width="12" height="12" patternUnits="userSpaceOnUse">
                                    <rect x="0" y="0" width="6" height="6" fill="#EFECE1" fill-opacity="0.54"/>
                                    <rect x="6" y="6" width="6" height="6" fill="#EFECE1" fill-opacity="0.54"/>
                                </pattern>
                                <filter id="efSoftGlow" x="-35%" y="-35%" width="170%" height="170%">
                                    <feGaussianBlur stdDeviation="4.5" result="blur"/>
                                    <feMerge>
                                        <feMergeNode in="blur"/>
                                        <feMergeNode in="SourceGraphic"/>
                                    </feMerge>
                                </filter>
                            </defs>

                            <!-- 暗调竖纹建筑幕墙基底、精密测绘暗格与光场 -->
                            <rect width="1280" height="720" fill="url(#efStageVoid)"/>
                            <rect width="1280" height="720" fill="url(#efVertRibs)"/>
                            <rect width="1280" height="720" fill="url(#efTechGrid)"/>
                            <polygon points="180,0 520,0 920,720 480,720" fill="url(#efDiagonalShaft)"/>
                            <rect width="1280" height="720" fill="url(#efFloorGoldMain)"/>
                            <rect width="1280" height="720" fill="url(#efFloorGoldLeft)"/>
                            <rect width="1280" height="720" fill="url(#efBlueMistCore)"/>
                            <rect width="1280" height="720" fill="url(#efBlueMistBack)"/>

                            <!-- 左上建筑排版装饰：CONTINGENCY CONTRACT _（冷钢蓝方锚 + 米白巨字 + 底线锚条） -->
                            <g class="crisis-ef-bg-wordmark" transform="translate(86, 74)" opacity="0.24">
                                <rect x="0" y="0" width="84" height="84" fill="#557183" fill-opacity="0.88"/>
                                <text x="16" y="72" font-family="'Google Sans', 'Roboto', 'Arial Black', sans-serif" font-weight="900" font-size="72" letter-spacing="-1.5" fill="#EFECE1">CONTINGENCY</text>
                                <text x="16" y="136" font-family="'Google Sans', 'Roboto', 'Arial Black', sans-serif" font-weight="900" font-size="72" letter-spacing="-1.5" fill="#EFECE1">CONTRACT</text>
                                <rect x="418" y="114" width="66" height="20" fill="#557183" fill-opacity="0.9"/>
                            </g>

                            <!-- 背景精密遥测标尺、十字校准与斜向工程装饰线 -->
                            <g stroke="#EFECE1" stroke-opacity="0.14" fill="none" stroke-width="1">
                                <!-- 右中横向工程标尺线 -->
                                <line x1="948" y1="264" x2="1224" y2="264"/>
                                <line x1="980" y1="272" x2="1224" y2="272" stroke-dasharray="4 6" stroke-opacity="0.10"/>
                                <rect x="948" y="258" width="12" height="12" fill="#557183" fill-opacity="0.55" stroke="none"/>
                                <!-- 左中纵向标尺刻度 -->
                                <line x1="56" y1="190" x2="56" y2="395" stroke-opacity="0.12"/>
                                <path d="M50,210 H62 M53,240 H59 M53,270 H59 M50,300 H62 M53,330 H59 M50,360 H62" stroke-opacity="0.18"/>
                                <!-- 右侧十字校准点 -->
                                <path d="M1146,340 h14 M1153,333 v14" stroke="#F5E027" stroke-opacity="0.34"/>
                                <path d="M312,172 h12 M318,166 v12" stroke="#93C5FD" stroke-opacity="0.32"/>
                                <path d="M982,534 h12 M988,528 v12" stroke="#EFECE1" stroke-opacity="0.22"/>
                                <!-- 建筑外轨双弧 -->
                                <circle cx="642" cy="370" r="415" stroke-opacity="0.065" stroke-dasharray="220 42 78 36"/>
                                <circle cx="642" cy="370" r="520" stroke-opacity="0.055" stroke-dasharray="6 14"/>
                            </g>

                            <!-- 背景右上角冷钢蓝微装饰条码与编号 -->
                            <g transform="translate(1038, 282)" opacity="0.26" fill="#EFECE1">
                                <rect x="0" y="0" width="3" height="12"/>
                                <rect x="6" y="0" width="1.5" height="12"/>
                                <rect x="11" y="0" width="5" height="12"/>
                                <rect x="19" y="0" width="2" height="12"/>
                                <rect x="24" y="0" width="4" height="12" fill="#F5E027"/>
                                <rect x="31" y="0" width="1.5" height="12"/>
                                <text x="42" y="10" font-family="'Google Sans', 'Roboto', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-weight="700" font-size="10" letter-spacing="2.2">CC-01 // TRACEBACK</text>
                            </g>

                            <!-- 底层金色地面斜向折射与等轴测测绘地格 -->
                            <polygon points="0,350 470,475 760,720 0,720" fill="#D4BE1E" fill-opacity="0.16"/>
                            <polygon points="0,415 390,520 560,720 0,720" fill="#F5E027" fill-opacity="0.12"/>
                            <g stroke="#F5E027" stroke-opacity="0.26" fill="none" stroke-width="1.15">
                                <line x1="0" y1="248" x2="540" y2="412" stroke-width="2" stroke-opacity="0.48"/>
                                <line x1="0" y1="264" x2="510" y2="420" stroke-dasharray="10 8" stroke-opacity="0.28"/>
                                <!-- 左上延伸等轴测菱格阵 -->
                                <polygon points="150,224 202,240 162,256 110,240"/>
                                <polygon points="212,243 264,259 224,275 172,259"/>
                                <polygon points="274,262 326,278 286,294 234,278"/>
                                <polygon points="104,250 156,266 116,282 64,266"/>
                                <polygon points="166,269 218,285 178,301 126,285"/>
                                <polygon points="228,288 280,304 240,320 188,304"/>
                                <polygon points="290,307 342,323 302,339 250,323"/>
                                <polygon points="180,310 232,326 192,342 140,326"/>
                                <polygon points="242,329 294,345 254,361 202,345"/>
                            </g>

                            <!-- 左侧多面切石孤岩剪影 -->
                            <g opacity="0.92">
                                <polygon points="0,122 66,184 94,316 142,468 0,492" fill="#232833"/>
                                <polygon points="0,122 66,184 52,326 0,348" fill="#3A414E" opacity="0.72"/>
                                <polygon points="66,184 94,316 74,458 46,326" fill="#141820" opacity="0.88"/>
                                <!-- 中景孤立巨岩 -->
                                <polygon points="362,336 392,192 468,162 544,174 584,264 568,356 436,368" fill="url(#efRockFaceA)"/>
                                <polygon points="392,192 468,162 544,174 510,248 422,256" fill="url(#efRockFaceB)"/>
                                <polygon points="544,174 584,264 568,356 510,248" fill="#171C26" opacity="0.88"/>
                                <polygon points="362,336 422,256 494,282 436,368" fill="#202633" opacity="0.82"/>
                                <polyline points="392,192 468,162 544,174" fill="none" stroke="#FEF08A" stroke-opacity="0.30" stroke-width="1.4"/>
                            </g>

                            <!-- 左下光晕脉冲草束与漂浮微尘粒子 -->
                            <g stroke="#F5E027" stroke-linecap="round" opacity="0.50" fill="none">
                                <path d="M18,680 Q32,575 48,470" stroke-width="2.2"/>
                                <path d="M36,690 Q54,590 66,492" stroke-width="1.6"/>
                                <path d="M58,700 Q72,608 88,520" stroke-width="1.4"/>
                                <path d="M84,705 Q96,622 108,545" stroke-width="1.2"/>
                                <path d="M112,708 Q128,635 142,566" stroke-width="1.1" stroke-opacity="0.72"/>
                                <path d="M148,712 Q160,648 176,588" stroke-width="1" stroke-opacity="0.52"/>
                            </g>
                            <g opacity="0.75">
                                <polygon points="296,496 302,502 296,508 290,502" fill="#F5E027" opacity="0.55"/>
                                <polygon points="972,382 978,388 972,394 966,388" fill="#60A5FA" opacity="0.55"/>
                                <polygon points="1064,458 1068,462 1064,466 1060,462" fill="#EFECE1" opacity="0.45"/>
                                <circle cx="486" cy="236" r="2" fill="#FEF08A" opacity="0.65"/>
                                <circle cx="798" cy="296" r="1.8" fill="#93C5FD" opacity="0.7"/>
                                <circle cx="574" cy="186" r="1.6" fill="#FFFFFF" opacity="0.55"/>
                                <circle cx="722" cy="166" r="2.2" fill="#F5E027" opacity="0.5"/>
                            </g>

                            <!-- 右上全息透视测绘墙（棋盘格 + 4枚协议徽标方阵） -->
                            <g transform="translate(715, 198) skewY(14)" opacity="0.88">
                                <line x1="-18" y1="0" x2="188" y2="0" stroke="#EFECE1" stroke-opacity="0.45" stroke-width="1.4"/>
                                <line x1="0" y1="12" x2="152" y2="12" stroke="#EFECE1" stroke-opacity="0.26" stroke-width="1" stroke-dasharray="6 5"/>
                                <polygon points="-14,-8 -6,-8 -10,0" fill="#EFECE1" opacity="0.7"/>
                                <rect x="110" y="16" width="60" height="36" fill="url(#efChecker)" stroke="#EFECE1" stroke-opacity="0.32" stroke-width="0.9"/>
                                <g stroke="#EFECE1" stroke-opacity="0.62" stroke-width="1.35" fill="rgba(15, 23, 42, 0.36)">
                                    <rect x="40" y="58" width="28" height="30" rx="2"/>
                                    <rect x="74" y="58" width="28" height="30" rx="2"/>
                                    <rect x="108" y="58" width="28" height="30" rx="2"/>
                                    <rect x="142" y="58" width="28" height="30" rx="2"/>
                                </g>
                                <g stroke="#EFECE1" stroke-opacity="0.82" stroke-width="1.2" fill="none">
                                    <polygon points="54,65 62,73 54,81 46,73"/>
                                    <path d="M81,68 L95,68 M81,73 L92,73 M81,78 L95,78"/>
                                    <circle cx="122" cy="73" r="6"/><circle cx="122" cy="73" r="2" fill="#F5E027" stroke="none"/>
                                    <path d="M150,79 L156,66 L162,79 M152,75 L160,75"/>
                                </g>
                                <rect x="180" y="52" width="12" height="44" rx="6" fill="none" stroke="#EFECE1" stroke-opacity="0.45" stroke-width="1.2"/>
                                <circle cx="186" cy="64" r="2.2" fill="#F5E027"/>
                                <line x1="186" y1="70" x2="186" y2="88" stroke="#EFECE1" stroke-opacity="0.4" stroke-width="1.2"/>
                            </g>

                            <!-- 核心 3D 等轴测悬浮战术矩阵平台 -->
                            <g transform="translate(0, 12)">
                                <polygon points="642,272 1034,426 642,592 250,426" fill="#090D15" fill-opacity="0.84" stroke="#F5E027" stroke-opacity="0.46" stroke-width="1.6"/>
                                <polygon points="250,426 642,592 642,612 250,444" fill="url(#efChassisSide)" stroke="#F5E027" stroke-opacity="0.30" stroke-width="1"/>
                                <polygon points="642,592 1034,426 1034,444 642,612" fill="#101521" stroke="#38BDF8" stroke-opacity="0.34" stroke-width="1"/>

                                <!-- 蓝色畸变协议晶簇氛围 -->
                                <g stroke="#3B82F6" stroke-width="1.5" fill="none" opacity="0.68">
                                    <path d="M510,334 L504,306 M520,330 L524,300 M534,324 L538,298 M546,320 L554,296"/>
                                    <path d="M844,480 L852,448 M858,476 L868,442 M872,468 L884,438 M886,464 L896,436" stroke="#60A5FA"/>
                                    <path d="M1110,552 L1120,518 M1124,548 L1138,512 M1140,544 L1154,508" stroke="#3B82F6" opacity="0.5"/>
                                </g>

                                <!-- 4×4 透视玻璃阵列格 -->
                                <g stroke="#E2E8F0" stroke-opacity="0.38" stroke-width="1.25" fill="url(#efTileGlass)">
                                    <polygon points="642,288 730,324 642,360 554,324"/>
                                    <polygon points="548,327 636,363 548,399 460,363"/>
                                    <polygon points="736,327 824,363 736,399 648,363"/>
                                    <polygon points="454,366 542,402 454,438 366,402"/>
                                    <polygon points="830,366 918,402 830,438 742,402"/>
                                    <polygon points="360,405 448,441 360,477 272,441" fill="url(#efTileGold)"/>
                                    <polygon points="548,405 636,441 548,477 460,441" fill="url(#efTileGold)"/>
                                    <polygon points="736,405 824,441 736,477 648,441"/>
                                    <polygon points="924,405 1012,441 924,477 836,441"/>
                                    <polygon points="454,444 542,480 454,516 366,480" fill="url(#efTileGold)"/>
                                    <polygon points="642,444 730,480 642,516 554,480" fill="url(#efTileGold)"/>
                                    <polygon points="830,444 918,480 830,516 742,480"/>
                                    <polygon points="548,483 636,519 548,555 460,519"/>
                                    <polygon points="736,483 824,519 736,555 648,519" fill="url(#efTileGold)"/>
                                    <polygon points="642,522 730,558 642,590 554,558"/>
                                </g>

                                <!-- 格内微缩全息环与等轴测信号连线 -->
                                <g fill="none" stroke="#EFECE1" stroke-opacity="0.74" stroke-width="1.6">
                                    <ellipse cx="454" cy="402" rx="34" ry="13"/>
                                    <ellipse cx="360" cy="441" rx="30" ry="11.5" stroke="#FEF08A"/>
                                    <ellipse cx="736" cy="441" rx="34" ry="13"/>
                                    <ellipse cx="830" cy="402" rx="32" ry="12.5"/>
                                    <ellipse cx="924" cy="441" rx="28" ry="11" stroke="#93C5FD"/>
                                    <ellipse cx="642" cy="480" rx="36" ry="14" stroke="#FEF08A"/>
                                    <polyline points="384,432 454,402 548,441 642,402" stroke="#FEF9C3" stroke-opacity="0.58" stroke-width="1.35"/>
                                    <polyline points="642,402 736,441 830,402 924,441" stroke="#EFECE1" stroke-opacity="0.58" stroke-width="1.35"/>
                                    <line x1="642" y1="402" x2="642" y2="480" stroke="#F5E027" stroke-opacity="0.75" stroke-width="1.5"/>
                                </g>

                                <!-- 平台外缘金色警示折角标 -->
                                <g fill="#F5E027" opacity="0.88">
                                    <polygon points="484,536 498,542 486,548"/>
                                    <polygon points="504,545 518,551 506,557"/>
                                    <polygon points="790,545 776,551 788,557"/>
                                </g>

                                <!-- 中央核心高能发光底座与双层校准环 -->
                                <ellipse cx="642" cy="402" rx="110" ry="44" fill="url(#efPedestalBloom)"/>
                                <polygon points="642,366 724,400 642,434 560,400" fill="#F5E027" fill-opacity="0.44" stroke="#FEF9C3" stroke-width="2.2"/>
                                <polygon points="642,378 696,400 642,422 588,400" fill="#FFFBEB" fill-opacity="0.92"/>

                                <!-- 外圈动态轨道校准环 -->
                                <g class="crisis-ef-orbit-ring">
                                    <ellipse cx="642" cy="400" rx="176" ry="68" fill="none" stroke="#FFFBEB" stroke-opacity="0.88" stroke-width="2.6" stroke-dasharray="210 30 68 24"/>
                                    <ellipse cx="642" cy="400" rx="236" ry="92" fill="none" stroke="#F5E027" stroke-opacity="0.34" stroke-width="1.3" stroke-dasharray="8 12"/>
                                    <circle cx="818" cy="400" r="5" fill="#FFFFFF"/>
                                    <circle cx="466" cy="400" r="4.5" fill="#FFE11A"/>
                                    <circle cx="642" cy="332" r="3.5" fill="#FEF08A"/>
                                </g>
                            </g>

                            <!-- 垂直通天光柱与全新精绘「溯迹行动」悬浮雕塑活动图标（已移除六芒星） -->
                            <g class="crisis-ef-beam-group">
                                <line x1="642" y1="0" x2="642" y2="412" stroke="url(#efBeamHalo)" stroke-width="24"/>
                                <line x1="642" y1="0" x2="642" y2="412" stroke="url(#efBeamCore)" stroke-width="3.4"/>
                                <line x1="642" y1="0" x2="642" y2="412" stroke="#FFFFFF" stroke-opacity="0.86" stroke-width="1.2"/>

                                <!-- 居中悬浮：精绘「溯迹行动」双层切面六边形斜斩徽章 -->
                                <g class="crisis-ef-hero-emblem" transform="translate(642, 246)">
                                    <!-- 柔和光晕底盘与微米校准弧 -->
                                    <circle cx="0" cy="0" r="78" fill="url(#efEmblemHalo)"/>
                                    <circle cx="0" cy="0" r="64" fill="none" stroke="#FEF08A" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="18 10 4 10"/>
                                    <!-- 上下极简定位锚刻 -->
                                    <polygon points="0,-78 4,-71 -4,-71" fill="#FEF08A" opacity="0.72"/>
                                    <polygon points="0,78 4,71 -4,71" fill="#FEF08A" opacity="0.72"/>

                                    <!-- 精绘主体：Sculpted Hexagonal Traceback Crest -->
                                    <g transform="scale(1.38)" filter="url(#efSoftGlow)">
                                        <!-- 外层暗透盾芯衬底，增强层次与对比 -->
                                        <polygon points="0,-42 36,-21 36,21 0,42 -36,21 -36,-21" fill="#0B101B" fill-opacity="0.76" stroke="url(#efEmblemRim)" stroke-opacity="0.34" stroke-width="1.1"/>
                                        <!-- 外护盾左上半切框 -->
                                        <polygon points="-36,-21 0,-42 15,-33.4 11,-28.2 0,-34.6 -30,-17.3 -30,11.5 -36,15.2" fill="url(#efEmblemMetal)"/>
                                        <!-- 外护盾右下半切框 -->
                                        <polygon points="22,-29.2 36,-21 36,21 0,42 -19,31 -14.2,26.6 0,34.8 30,17.3 30,-17.3 18.5,-24" fill="url(#efEmblemMetal)"/>
                                        <!-- 左上精密词库地层四道刻度纹 -->
                                        <g fill="#EFECE1" opacity="0.78">
                                            <polygon points="-24.5,-16 -5.5,-16 -8,-13.4 -24.5,-13.4"/>
                                            <polygon points="-24.5,-10.5 -9.5,-10.5 -12,-7.9 -24.5,-7.9"/>
                                            <polygon points="-24.5,-5 -13.5,-5 -16,-2.4 -24.5,-2.4"/>
                                            <polygon points="-24.5,0.5 -17.5,0.5 -20,3.1 -24.5,3.1"/>
                                        </g>
                                        <!-- 核心溯迹斜跃 T/Z 几何主锋 -->
                                        <polygon points="-20,-10 26,-35 23.2,-24.6 -16,-3.4" fill="url(#efEmblemMetal)"/>
                                        <polygon points="2.5,-19.8 14,-26.4 -9.5,21.5 -22.5,21.5" fill="url(#efEmblemMetal)"/>
                                        <!-- 锐利高亮斜斩轨迹与残影 -->
                                        <polygon points="-44,23.5 48,-22.5 44.5,-16.8 -36.5,27.5" fill="#FFFFFF"/>
                                        <polygon points="-16,22.5 32,-1.5 29.5,3 -13,26" fill="#F5E027" opacity="0.92"/>
                                        <polygon points="-1,27.2 26.5,13 24.5,16.5 1.5,29.5" fill="#EFECE1" opacity="0.82"/>
                                        <!-- 右上高能菱形锋点 -->
                                        <polygon points="34,-21 39,-16 34,-11 29,-16" fill="#F5E027"/>
                                    </g>
                                </g>
                            </g>
                        </svg>
                        <div class="crisis-ef-vignette"></div>
                    </div>

                    <!-- 居中黄金视觉框：PC 端不再贴死四角，与中央等轴测舞台形成紧凑统一构图 -->
                    <div class="crisis-ef-hud-frame">
                        <!-- 顶部行：左「返回」按钮 + 右「非对称标题簇」 -->
                        <div class="crisis-ef-top-bar">
                            <div class="crisis-ef-top-left">
                                <button type="button" class="crisis-ef-back-btn" onclick="exitActivityDetailView()" aria-label="返回活动中心" title="返回活动中心">
                                    <span class="material-symbols-rounded" aria-hidden="true">arrow_back</span>
                                    <span>返回</span>
                                </button>
                            </div>

                            <div class="crisis-ef-title-cluster">
                                <div class="crisis-ef-eyebrow-row">
                                    <span class="crisis-ef-eyebrow-code">CONTINGENCY CONTRACT</span>
                                    <span class="crisis-ef-eyebrow-num">#01</span>
                                    <span class="crisis-ef-eyebrow-red-tick" aria-hidden="true"></span>
                                    <span class="crisis-ef-eyebrow-op">TRACEBACK</span>
                                </div>

                                <div class="crisis-ef-title-row">
                                    <h3 class="crisis-ef-main-title">危机合约 <span>溯迹行动</span></h3>
                                    <span class="crisis-ef-title-rule" aria-hidden="true"></span>
                                </div>

                                <div class="crisis-ef-warning-line">此活动为高难挑战活动</div>
                                <p class="crisis-ef-tagline">协议空间发生畸变……自由组合危机指标，突破边界</p>
                            </div>
                        </div>

                        <!-- 底部行：左下「合约任务 / 排行榜」重绘战术卡 + 右下「最高纪录 / 维度 / 前往」 -->
                        <div class="crisis-ef-bottom-stage">
                            <div class="crisis-ef-left-cluster">
                                <button type="button" class="crisis-ef-float-tile is-volt is-clickable" onclick="ActivityManager.openCrisisTasksModal()">
                                    <span class="crisis-ef-tile-emblem is-missions-icon" aria-hidden="true">
                                        <svg viewBox="0 0 48 48" fill="none" focusable="false">
                                            <!-- 工业斜切合约档案板 + 阶梯协议杠 + 契约菱形印 -->
                                            <path d="M9 6H31.5L39 13.5V42H9V6Z" stroke="currentColor" stroke-width="2.8" stroke-linejoin="miter"/>
                                            <path d="M31 6V14H39" stroke="currentColor" stroke-width="2.6" stroke-linejoin="miter"/>
                                            <rect x="14.5" y="15.5" width="13" height="3.2" fill="currentColor"/>
                                            <rect x="14.5" y="22.5" width="18" height="3.2" fill="currentColor"/>
                                            <rect x="14.5" y="29.5" width="10" height="3.2" fill="currentColor"/>
                                            <polygon points="31.5,28 36,32.5 31.5,37 27,32.5" fill="currentColor"/>
                                        </svg>
                                    </span>
                                    <span class="crisis-ef-tile-body">
                                        <span class="crisis-ef-tile-label">合约任务</span>
                                        <span class="crisis-ef-tile-val" id="crisis-ef-tasks-val">${tasksValHtml}</span>
                                    </span>
                                    <span id="crisis-ef-tasks-dot" class="crisis-ef-tile-dot" ${showTaskDot ? '' : 'hidden'} aria-hidden="true"></span>
                                </button>

                                <button type="button" class="crisis-ef-float-tile is-light is-clickable" onclick="ActivityManager.openCrisisLeaderboardModal()">
                                    <span class="crisis-ef-tile-emblem is-rank-icon" aria-hidden="true">
                                        <svg viewBox="0 0 48 48" fill="none" focusable="false">
                                            <!-- 几何阶梯领奖台 + 顶端钻石峰标 -->
                                            <polygon points="24,5 29,10.5 24,14.5 19,10.5" fill="currentColor"/>
                                            <path d="M18.5 18H29.5V39H18.5V18Z" fill="currentColor"/>
                                            <path d="M7 27H16V39H7V27Z" fill="currentColor" opacity="0.72"/>
                                            <path d="M32 23H41V39H32V23Z" fill="currentColor" opacity="0.86"/>
                                            <rect x="5" y="39" width="38" height="2.8" fill="currentColor"/>
                                        </svg>
                                    </span>
                                    <span class="crisis-ef-tile-body">
                                        <span class="crisis-ef-tile-label">排行榜</span>
                                        <span class="crisis-ef-tile-pill" id="crisis-ef-lb-val">${safeEscapeHtml(lbValText)}</span>
                                    </span>
                                </button>
                            </div>

                            <div class="crisis-ef-right-cluster">
                                <div class="crisis-ef-record-block">
                                    <span class="crisis-ef-record-tag">最高纪录</span>
                                    <span class="crisis-ef-record-score" id="crisis-ef-live-score">${bestScore}</span>
                                    <span class="crisis-ef-record-max" id="crisis-ef-live-max">/${maxCap}</span>
                                </div>

                                <div class="crisis-ef-progress-rail" aria-hidden="true">
                                    <div class="crisis-ef-progress-fill" id="crisis-ef-live-fill" style="width:${pct}%;"></div>
                                </div>

                                <div class="crisis-ef-emblems-row" aria-label="核心挑战维度">
                                    <span class="crisis-ef-emblem-chip is-cyan" title="词典地层">
                                        <span class="crisis-ef-chip-icon" aria-hidden="true">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                                                <polygon points="12,3 19.5,7 12,11 4.5,7" fill="currentColor" fill-opacity="0.22"/>
                                                <path d="M4.5 12l7.5 4 7.5-4"/>
                                                <path d="M4.5 16.5l7.5 4 7.5-4"/>
                                            </svg>
                                        </span>
                                        <span class="crisis-ef-chip-label">词典</span>
                                    </span>
                                    <span class="crisis-ef-emblem-chip is-violet" title="题型改写">
                                        <span class="crisis-ef-chip-icon" aria-hidden="true">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                                                <path d="M4 8h14l-3.5-3.5"/>
                                                <path d="M20 16H6l3.5 3.5"/>
                                            </svg>
                                        </span>
                                        <span class="crisis-ef-chip-label">改写</span>
                                    </span>
                                    <span class="crisis-ef-emblem-chip is-crimson" title="神经封锁">
                                        <span class="crisis-ef-chip-icon" aria-hidden="true">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                                                <rect x="4" y="10" width="16" height="10" rx="2" fill="currentColor" fill-opacity="0.18"/>
                                                <path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>
                                                <circle cx="12" cy="15" r="1.5" fill="currentColor" stroke="none"/>
                                            </svg>
                                        </span>
                                        <span class="crisis-ef-chip-label">封锁</span>
                                    </span>
                                    <span class="crisis-ef-emblem-chip is-volt" title="双刃协议">
                                        <span class="crisis-ef-chip-icon" aria-hidden="true">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                                                <polygon points="13,2.5 5.5,13 11.5,13 10.5,21.5 18.5,11 12.5,11" fill="currentColor" fill-opacity="0.24"/>
                                            </svg>
                                        </span>
                                        <span class="crisis-ef-chip-label">协议</span>
                                    </span>
                                </div>

                                <button type="button" class="crisis-ef-go-btn" onclick="ActivityManager.launchCrisisContract()">
                                    <span class="crisis-ef-go-track" aria-hidden="true"><i></i></span>
                                    <span class="crisis-ef-go-label">前往</span>
                                    <span class="crisis-ef-go-circle" aria-hidden="true">
                                        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                                            <path d="M5 10h9M10 6l4 4-4 4"/>
                                        </svg>
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- 非 Toy 环境移动端竖屏提醒浮层 -->
                    <div id="crisis-portrait-tip" class="crisis-portrait-tip" ${showPortraitTip ? '' : 'hidden'} role="status">
                        <div class="crisis-portrait-tip-card">
                            <span class="material-symbols-rounded crisis-portrait-tip-icon" aria-hidden="true">rotate_right</span>
                            <div class="crisis-portrait-tip-title">建议横屏查看</div>
                            <p class="crisis-portrait-tip-desc">「危机合约：溯迹行动」为横屏战术视觉舞台，请将设备旋转至横屏获得完整体验。</p>
                            <div class="crisis-portrait-tip-actions">
                                <button type="button" class="crisis-dlg-btn is-primary" onclick="ActivityManager.tryCrisisNativeLandscape()">尝试横屏</button>
                                <button type="button" class="crisis-dlg-btn is-outline" onclick="ActivityManager.dismissCrisisPortraitTip()">继续竖屏查看</button>
                            </div>
                        </div>
                    </div>
                </section>
            `;
        },

        async detectAndRefresh(activityId = null) {
            const targetId = activityId || this._activeDetailId;
            if (!targetId) return;

            if (targetId === 'act_crisis_contract') {
                await this.syncCrisisContractFromCloud({ force: true });
                this.renderActivitiesView();
                if (typeof showToast === 'function') showToast('已刷新「危机合约：溯迹行动」云端战绩');
                return;
            }

            if (targetId === 'act_daily_tasks') {
                if (typeof showToast === 'function') showToast('正在同步日常活动与词币状态...');
                if (typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
                    await CoinManager.syncFromCloud({ force: true }).catch(() => { });
                }
                this.renderActivityDetail(targetId);
                this.renderActivitiesView();
                this.updateBadge();
                if (typeof showToast === 'function') showToast('日常活动状态已更新');
                return;
            }

            if (!this.isToyPlatform()) {
                if (typeof showToast === 'function') showToast('非 Toy 环境仅支持查看活动内容，无法参与核验');
                return;
            }

            if (targetId === 'act_bili_video_interaction') {
                if (typeof showToast === 'function') showToast('正在同步视频与互动状态...');
                await Promise.allSettled([
                    this.syncClaimsFromCloud({ force: true }),
                    this.fetchRelatedAuthorVideos(true)
                ]);
                if (this.canDetectTasks()) {
                    await this.detectVideoInteractionTasks(null, true, false);
                } else if (this.isGuest() && typeof showToast === 'function') {
                    showToast('已刷新视频列表，登录账号后可核验互动奖励');
                }
                this.renderActivityDetail(targetId);
                this.renderActivitiesView();
                this.updateBadge();
                return;
            }

            if (!this.canDetectTasks()) {
                if (typeof showToast === 'function') {
                    if (this.isGuest()) showToast('游客模式无法核验任务');
                    else showToast('当前环境不支持任务自动核验');
                }
                return;
            }
            if (typeof showToast === 'function') showToast('正在核验任务完成状态...');
            await this.syncClaimsFromCloud({ force: true }).catch(() => { });
            if (targetId === 'act_bili_follow') {
                await this.detectFollowTask();
            }
            this.renderActivityDetail(targetId);
            this.renderActivitiesView();
            this.updateBadge();
        }
    };

    window.ActivityManager = ActivityManager;
    window.openActivityView = openActivityView;
    window.exitActivityView = exitActivityView;
    window.openActivityDetailView = openActivityDetailView;
    window.exitActivityDetailView = exitActivityDetailView;
    window.openActivityModal = openActivityModal;
    ActivityManager.openActivityModal = openActivityView;

    try {
        const handleAutoDetect = () => {
            const actView = document.getElementById('view-activity');
            if (actView && actView.classList.contains('active')) {
                ActivityManager.syncCrisisContractFromCloud({ force: true }).catch(() => { });
            }
            const detailView = document.getElementById('view-activity-detail');
            if (detailView && detailView.classList.contains('active') && ActivityManager._activeDetailId) {
                const actId = ActivityManager._activeDetailId;
                if (actId === 'act_crisis_contract') {
                    if (typeof window.refreshToySafeArea === 'function') {
                        window.refreshToySafeArea().then(() => {
                            ActivityManager._syncCrisisDetailForceLandscape();
                        }).catch(() => {
                            ActivityManager._syncCrisisDetailForceLandscape();
                        });
                    } else {
                        ActivityManager._syncCrisisDetailForceLandscape();
                    }
                    ActivityManager.syncCrisisContractFromCloud({ force: true }).catch(() => { });
                    ActivityManager.prepareCrisisHandoffToken().catch(() => { });
                    return;
                }
                if (ActivityManager.canDetectTasks()) {
                    if (actId === 'act_bili_follow') {
                        ActivityManager.detectFollowTask().then(() => ActivityManager._rerenderIfDetailActive(actId));
                    } else if (actId === 'act_bili_video_interaction') {
                        ActivityManager.detectVideoInteractionTasks(null, true, false).then(() => ActivityManager._rerenderIfDetailActive(actId));
                    }
                }
            }
        };

        window.addEventListener('focus', handleAutoDetect);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                handleAutoDetect();
            }
        });
    } catch (e) { }

})(window);
