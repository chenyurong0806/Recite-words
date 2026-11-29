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
        _hasNotifiedCompleted: {},
        _activeDetailId: null,
        _relatedVideos: [],
        _videosLoadedAt: 0,
        _isLoadingVideos: false,
        _videosLoadError: '',
        _isRefreshing: false,

        isAvailable() {
            if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
            return true;
        },

        isToyPlatform() {
            return Boolean(
                (typeof isBilibiliToy !== 'undefined' && isBilibiliToy) ||
                (typeof window !== 'undefined' && (window.isBilibiliToy || window.toy || window.__cachedToyGuestId))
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

        canDetectTasks() {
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

        async init() {
            this.loadState();
            this.initActivitiesList();
            this.updateBadge();
        },

        loadState() {
            const u = this.getCurrentUsername() || 'guest';
            try {
                const raw = localStorage.getItem(`vocab_activity_records_${u}`);
                this._records = raw ? JSON.parse(raw) : {};
            } catch (e) {
                this._records = {};
            }

            try {
                const rawRead = localStorage.getItem(`vocab_read_activities_${u}`);
                this._readActivityIds = rawRead ? new Set(JSON.parse(rawRead)) : new Set();
            } catch (e) {
                this._readActivityIds = new Set();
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
                localStorage.setItem(`vocab_activity_records_${u}`, JSON.stringify(this._records));
                localStorage.setItem(`vocab_read_activities_${u}`, JSON.stringify(Array.from(this._readActivityIds)));
            } catch (e) { }
        },

        saveRelatedVideosCache() {
            try {
                localStorage.setItem('vocab_activity_related_videos_v2', JSON.stringify(this._relatedVideos || []));
            } catch (e) { }
        },

        initActivitiesList() {
            this._activities = [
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
            if (!act) return false;
            const isToy = this.isToyPlatform();
            const p = act.platform || act.targetPlatform;
            if (!p || p === 'all') return true;
            if (p === 'toy' || p === 'bilibili_toy') return isToy;
            if (p === 'web') return !isToy;
            return true;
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

                r.claimed = true;
                this._records.act_bili_follow = r;
                this.saveState();

                if (typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                    await ItemManager.grantItem(u, 'tier_protect', 30);
                }

                this.renderActivityDetail(activityId);
                this.renderActivitiesView();
                this.updateBadge();
                if (typeof showToast === 'function') showToast('领取成功！已发放【段位保护卡 ×1】', 3600);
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
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('登录账号才可以参与活动！');
                return;
            }
            const u = this.getCurrentUsername();
            if (!u) {
                if (typeof showToast === 'function') showToast('登录账号才可以领取奖励！');
                return;
            }

            const vt = this._ensureVideoRecord(bvid);
            const metaMap = {
                like: { completedKey: 'likeCompleted', claimedKey: 'likeClaimed', flagCheck: () => Boolean(vt.likeCompleted || vt.isLiked), tip: '请给该视频点赞后重试', label: '点赞' },
                fav: { completedKey: 'favCompleted', claimedKey: 'favClaimed', flagCheck: () => Boolean(vt.favCompleted || vt.isFavorited), tip: '请收藏该视频后重试', label: '收藏' },
                coin: { completedKey: 'coinCompleted', claimedKey: 'coinClaimed', flagCheck: () => Boolean(vt.coinCompleted || vt.coinCount > 0), tip: '请给该视频投币后重试', label: '投币' }
            };
            const meta = metaMap[actionKey];
            if (!meta) return;

            if (vt[meta.claimedKey]) {
                if (typeof showToast === 'function') showToast('该视频此项奖励已领取');
                return;
            }

            if (!meta.flagCheck()) {
                if (!this.isBiliAppEnv()) {
                    if (typeof showToast === 'function') showToast('请在 B 站 Toy 环境内核验');
                    return;
                }
                await this.detectVideoInteractionTasks([bvid], false, false);
                if (!meta.flagCheck()) {
                    if (typeof showToast === 'function') showToast(meta.tip);
                    return;
                }
            }

            vt[meta.completedKey] = true;
            vt[meta.claimedKey] = true;
            this.saveState();

            if (typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                await ItemManager.grantItem(u, 'rank_double', 30);
            }

            this.renderActivityDetail('act_bili_video_interaction');
            this.renderActivitiesView();
            this.updateBadge();

            if (typeof showToast === 'function') {
                showToast(`领取成功！已发放【排位翻倍卡 ×1】`, 3500);
            }
        },

        async claimAllReadyVideoRewards() {
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('登录账号才可以领取奖励！');
                return;
            }
            const u = this.getCurrentUsername();
            if (!u) return;

            let claimedCount = 0;
            for (const v of (this._relatedVideos || [])) {
                const vt = this._ensureVideoRecord(v.bvid);
                const actions = [
                    { ready: Boolean(vt.likeCompleted || vt.isLiked), claimedKey: 'likeClaimed', compKey: 'likeCompleted' },
                    { ready: Boolean(vt.favCompleted || vt.isFavorited), claimedKey: 'favClaimed', compKey: 'favCompleted' },
                    { ready: Boolean(vt.coinCompleted || vt.coinCount > 0), claimedKey: 'coinClaimed', compKey: 'coinCompleted' }
                ];
                for (const a of actions) {
                    if (a.ready && !vt[a.claimedKey]) {
                        vt[a.compKey] = true;
                        vt[a.claimedKey] = true;
                        claimedCount++;
                        if (typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                            await ItemManager.grantItem(u, 'rank_double', 30);
                        }
                    }
                }
            }

            if (claimedCount === 0) {
                if (typeof showToast === 'function') showToast('当前暂无可领取的视频互动奖励');
                return;
            }

            this.saveState();
            this.renderActivityDetail('act_bili_video_interaction');
            this.renderActivitiesView();
            this.updateBadge();
            if (typeof showToast === 'function') {
                showToast(`一键领取成功！共获得【排位翻倍卡 ×${claimedCount}】`, 4000);
            }
        },

        openVideo(bvid) {
            if (!bvid) return;
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('请登录账号后参与活动！');
                return;
            }
            const cleanBvid = String(bvid).trim();
            if (typeof window.toy !== 'undefined' && typeof window.toy.navigate === 'function') {
                try {
                    window.toy.navigate({
                        type: 'video',
                        id: cleanBvid
                    });
                    return;
                } catch (e) {
                    console.warn('[Toy] navigate to video failed:', e);
                }
            }
            window.open(`https://www.bilibili.com/video/${encodeURIComponent(cleanBvid)}/`, '_blank');
        },

        doActivityAction(action, payload = null) {
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('请登录账号后参与活动！');
                return;
            }

            if (action === 'follow_author') {
                if (typeof window.toy !== 'undefined' && typeof window.toy.navigate === 'function') {
                    try {
                        window.toy.navigate({
                            type: 'space',
                            id: String(AUTHOR_MID)
                        });
                        return;
                    } catch (e) {
                        console.warn('[Toy] navigate to space failed:', e);
                    }
                }
                window.open(`https://space.bilibili.com/${AUTHOR_MID}`, '_blank');
                return;
            }

            if (action === 'open_video' && payload) {
                this.openVideo(payload);
            }
        },

        getUnreadAndPendingCount() {
            if (!this.isAvailable()) return 0;
            let count = 0;
            const availActivities = this.getAvailableActivities();

            availActivities.forEach(act => {
                if (!this._readActivityIds.has(act.id)) {
                    count++;
                }

                if (act.id === 'act_bili_follow') {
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
                    this.renderActivityDetail(this._activeDetailId);
                }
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
                if (act.id === 'act_bili_follow') {
                    const r = this._records.act_bili_follow || {};
                    if (r.completed && !r.claimed) totalClaimable++;
                } else if (act.id === 'act_bili_video_interaction') {
                    totalClaimable += this._getVideoStatsSummary().claimableTasks;
                }
            });

            const bannerHtml = `
                <section class="activity-center-banner">
                    <div class="activity-center-banner-content">
                        <h4>完成任务，赢取排位道具</h4>
                        <p>奖励领取后将自动存放到「我 → 我的道具」中。</p>
                    </div>
                    ${totalClaimable > 0 ? `
                        <div class="activity-center-banner-pill is-ready">
                            <span class="material-symbols-rounded" aria-hidden="true">redeem</span>
                            <span>${totalClaimable} 项奖励可领</span>
                        </div>
                    ` : `
                        <div class="activity-center-banner-pill">
                            <span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span>
                            <span>${availActivities.length} 个活动进行中</span>
                        </div>
                    `}
                </section>
            `;

            const cardsHtml = availActivities.map(act => {
                let statusBadge = '';
                let claimableNotice = false;
                let metaHint = '';
                let progressBarHtml = '';

                if (act.id === 'act_bili_follow') {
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

                return `
                    <article class="activity-item-card ${claimableNotice ? 'has-claimable' : ''}">
                        <div class="activity-item-icon-box">
                            <span class="material-symbols-rounded" aria-hidden="true">${act.icon}</span>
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
        openDetailView(activityId) {
            const act = this._activities.find(a => a.id === activityId);
            if (!act || !this.isActivitySupported(act)) return;

            this._activeDetailId = activityId;
            this.markActivityAsRead(activityId);

            const titleEl = document.getElementById('activity-detail-page-title');
            if (titleEl) titleEl.textContent = act.title || '活动详情';

            this.renderActivityDetail(activityId);

            if (typeof switchView === 'function') {
                switchView('view-activity-detail', { direction: 'forward' });
            }

            if (activityId === 'act_bili_follow') {
                if (this.canDetectTasks()) {
                    this.detectFollowTask().then(() => this._rerenderIfDetailActive(activityId));
                }
            } else if (activityId === 'act_bili_video_interaction') {
                this.fetchRelatedAuthorVideos(false).then(() => {
                    if (this.canDetectTasks()) {
                        return this.detectVideoInteractionTasks(null, false, false);
                    }
                }).then(() => {
                    this._rerenderIfDetailActive(activityId);
                }).catch(() => { });
            }
        },

        closeDetailView() {
            this._activeDetailId = null;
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

            const isGuestUser = this.isGuest();

            let guestNoticeHtml = '';
            if (isGuestUser) {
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
                        ${stats.claimableTasks > 0 ? `
                            <button type="button" class="activity-claim-all-btn" onclick="ActivityManager.claimAllReadyVideoRewards()">
                                <span class="material-symbols-rounded" aria-hidden="true">done_all</span>
                                <span>一键领取 (${stats.claimableTasks})</span>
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
                            <span class="material-symbols-rounded" aria-hidden="true">${act.icon}</span>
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
            onClaimCode,
            onActionCode,
            actionLabel
        }) {
            let statusTag = '';
            let hintText = '';
            let btnHtml = '';

            if (isClaimed) {
                statusTag = `<span class="activity-status-pill is-done">已领取</span>`;
                hintText = '奖励已发放至「我 → 我的道具」';
                btnHtml = `
                    <button type="button" class="btn btn-tonal btn-sm activity-btn-claimed" disabled>
                        <span class="material-symbols-rounded" aria-hidden="true">check</span>
                        <span>已领取</span>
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
                let stateClass = 'is-pending';
                let btnHtml = '';

                if (isClaimed) {
                    stateClass = 'is-claimed';
                    btnHtml = `
                        <button type="button" class="activity-slot-btn is-claimed" disabled>
                            <span class="material-symbols-rounded" aria-hidden="true">check_circle</span>
                            <span>已领取</span>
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

        async detectAndRefresh(activityId = null) {
            const targetId = activityId || this._activeDetailId;
            if (!targetId) return;

            if (targetId === 'act_bili_video_interaction') {
                if (typeof showToast === 'function') showToast('正在同步视频与互动状态...');
                await this.fetchRelatedAuthorVideos(true);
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
            const detailView = document.getElementById('view-activity-detail');
            if (detailView && detailView.classList.contains('active') && ActivityManager._activeDetailId) {
                const actId = ActivityManager._activeDetailId;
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
