/**
 * 词币虚拟货币、日常活动、商店系统与签到日历管理器 (CoinManager)
 * Module: assets/js/managers/coin-manager.js
 *
 * 核心功能：
 * 1. 词币虚拟货币余额、累计收入/支出与云端流水同步 (Supabase RPC + 离线/未建表安全兜底)
 * 2. 日常活动任务系统：
 *    - 每日签到：+5 词币（连续签到第 7 天 +30 词币）
 *    - 每日完成首组学习：+10 词币
 *    - 每日完成首组复习：+10 词币
 *    - 每日排位首胜：+10 词币
 *    - 每日首次晒成绩：+5 词币
 * 3. 词币商店系统 (#view-shop) 与原生 <dialog> 购买确认弹窗
 * 4. 词币介绍与规则说明页 (#view-coin-rules)
 * 5. 详细数据页签到日历组件 (周一开始的月历视图 + 7日连签大奖高亮 + 当日快捷签到)
 */

(function (window) {
    'use strict';

    const COIN_ICON_SVG = '<svg class="coin-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.75 15.1v.9a.75.75 0 0 1-1.5 0v-.92c-1.15-.16-2.06-.78-2.42-1.7a.75.75 0 1 1 1.4-.53c.24.64.89.95 1.82.95 1.07 0 1.65-.45 1.65-1.1 0-.62-.42-.97-1.7-1.26l-.52-.12c-1.58-.36-2.46-1.08-2.46-2.4 0-1.23.85-2.16 2.23-2.43V7.5a.75.75 0 0 1 1.5 0v.9c.96.17 1.72.7 2.08 1.46a.75.75 0 1 1-1.36.64c-.25-.53-.75-.8-1.47-.8-.92 0-1.5.42-1.5 1.03 0 .58.42.9 1.66 1.18l.53.12c1.73.39 2.51 1.15 2.51 2.48 0 1.32-.93 2.3-2.45 2.59Z"/></svg>';

    const DAILY_TASK_DEFINITIONS = [
        {
            id: 'daily_checkin',
            title: '每日签到',
            shortDesc: '每日打卡领词币，连续第 7 天 +30',
            icon: 'event_available',
            rewardCoins: 5,
            seventhDayCoins: 30,
            actionLabel: '立即签到',
            isCheckin: true
        },
        {
            id: 'daily_first_learn',
            title: '每日首组学习',
            shortDesc: '完成当日首组新词学习',
            icon: 'menu_book',
            rewardCoins: 10,
            actionLabel: '去学习'
        },
        {
            id: 'daily_first_review',
            title: '每日首组复习',
            shortDesc: '完成当日首组复习巩固',
            icon: 'replay',
            rewardCoins: 10,
            actionLabel: '去复习'
        },
        {
            id: 'daily_ranked_first_win',
            title: '每日排位首胜',
            shortDesc: '人机或联机排位赛赢得首胜',
            icon: 'emoji_events',
            rewardCoins: 10,
            actionLabel: '去排位'
        },
        {
            id: 'daily_first_share',
            title: '每日首次晒成绩',
            shortDesc: '保存或分享今日成绩海报',
            icon: 'share',
            rewardCoins: 5,
            actionLabel: '去晒成绩'
        }
    ];

    const NON_SALE_ITEM_TYPES = new Set(['tier_protect']);
    const NON_SALE_ITEM_CODES = new Set(['shop_tier_protect']);

    const DEFAULT_SHOP_ITEMS = [
        {
            item_code: 'shop_rank_double',
            item_type: 'rank_double',
            name: '排位翻倍卡',
            subtitle: '一次性',
            description: '使用后，下一次排位赛获取的等级分翻倍。一次性使用，战败不消耗。',
            price_coins: 150,
            duration_days: 30,
            daily_limit: 0,
            sort_order: 10
        },
        {
            item_code: 'shop_rank_protect',
            item_type: 'rank_protect',
            name: '排位保护卡',
            subtitle: '一次性',
            description: '使用后，下一次排位赛战败免受扣分惩罚。一次性使用。',
            price_coins: 200,
            duration_days: 30,
            daily_limit: 0,
            sort_order: 20
        }
    ];

    function safeEscapeHtml(str) {
        if (typeof escapeHtml === 'function') return escapeHtml(str);
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    // 获取北京时间 (Asia/Shanghai) 今日日期 YYYY-MM-DD（优先使用 Temporal，避免本地时区偏移）
    function getBeijingTodayKey() {
        try {
            if (typeof Temporal !== 'undefined' && Temporal.Now && typeof Temporal.Now.plainDateISO === 'function') {
                return Temporal.Now.plainDateISO('Asia/Shanghai').toString();
            }
        } catch (e) { }
        try {
            const now = new Date();
            const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
            const bj = new Date(utcMs + 8 * 3600000);
            return `${bj.getFullYear()}-${pad2(bj.getMonth() + 1)}-${pad2(bj.getDate())}`;
        } catch (e) {
            const d = new Date();
            return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        }
    }

    function parseYearMonthDay(dateKey) {
        const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return null;
        return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
    }

    function addDaysToDateKey(dateKey, deltaDays) {
        try {
            if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
                return Temporal.PlainDate.from(dateKey).add({ days: deltaDays }).toString();
            }
        } catch (e) { }
        const p = parseYearMonthDay(dateKey);
        if (!p) return dateKey;
        const d = new Date(Date.UTC(p.year, p.month - 1, p.day + deltaDays, 12, 0, 0));
        return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    }

    // 获取某年某月的总天数与 1 号的星期（1=周一 ... 7=周日）
    function getMonthCalendarMeta(year, month) {
        try {
            if (typeof Temporal !== 'undefined' && Temporal.PlainYearMonth && Temporal.PlainDate) {
                const ym = Temporal.PlainYearMonth.from({ year, month, calendar: 'iso8601' });
                const firstDay = Temporal.PlainDate.from({ year, month, day: 1, calendar: 'iso8601' });
                return {
                    daysInMonth: ym.daysInMonth,
                    firstWeekdayMon1: firstDay.dayOfWeek // ISO 1=Mon .. 7=Sun
                };
            }
        } catch (e) { }
        const daysInMonth = new Date(Date.UTC(year, month, 0, 12, 0, 0)).getUTCDate();
        const jsDay = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)).getUTCDay(); // 0=Sun..6=Sat
        return {
            daysInMonth,
            firstWeekdayMon1: jsDay === 0 ? 7 : jsDay
        };
    }

    function shiftYearMonth(year, month, deltaMonths) {
        try {
            if (typeof Temporal !== 'undefined' && Temporal.PlainYearMonth) {
                const shifted = Temporal.PlainYearMonth.from({ year, month, calendar: 'iso8601' }).add({ months: deltaMonths });
                return { year: shifted.year, month: shifted.month };
            }
        } catch (e) { }
        const total = (year * 12 + (month - 1)) + deltaMonths;
        const nextY = Math.floor(total / 12);
        const nextM = ((total % 12) + 12) % 12 + 1;
        return { year: nextY, month: nextM };
    }

    function formatLedgerTime(isoStr) {
        if (!isoStr) return '';
        try {
            const d = new Date(isoStr);
            if (isNaN(d.getTime())) return '';
            const now = new Date();
            const sameYear = d.getFullYear() === now.getFullYear();
            const datePart = sameYear
                ? `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
                : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
            return `${datePart} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
        } catch (e) {
            return '';
        }
    }

    function createEmptyWalletState() {
        return {
            balance: 0,
            totalEarned: 0,
            totalSpent: 0,
            streak: 0,
            effectiveStreak: 0,
            lastCheckinDate: null,
            checkedInToday: false,
            nextCycleDay: 1,
            nextCheckinReward: 5,
            serverToday: getBeijingTodayKey(),
            todayClaimedTasks: [],
            checkins: [], // [{ date, streak_day, cycle_day, coins }]
            ledger: [],
            syncedAt: 0
        };
    }

    const CoinManager = {
        DAILY_TASKS: DAILY_TASK_DEFINITIONS,
        DEFAULT_SHOP_ITEMS: DEFAULT_SHOP_ITEMS,

        _currentUsername: '',
        _wallet: createEmptyWalletState(),
        _shopItems: [...DEFAULT_SHOP_ITEMS],
        _dailyProgress: {}, // { 'YYYY-MM-DD': { daily_first_learn: { completed: true, completedAt: ... }, ... } }
        _syncPromise: null,
        _syncedUser: '',
        _isCheckingIn: false,
        _claimingTaskIds: new Set(),
        _isClaimingAllDaily: false,
        _isPurchasing: false,
        _rpcUnavailableWarned: false,

        // 商店与规则页状态
        _activeShopTab: 'catalog', // 'catalog' | 'ledger'
        _shopReturnView: 'view-hub',
        _rulesReturnView: 'view-shop',
        _pendingPurchaseItem: null,
        _pendingPurchaseQty: 1,
        _dialogInitialized: false,

        // 签到日历状态（供详细数据页使用）
        _calYear: null,
        _calMonth: null,
        _calSelectedDate: null,

        isAvailable() {
            if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
            return true;
        },

        getCurrentUsername() {
            const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
                ? currentUserProfile
                : (window.currentUserProfile || null);
            if (profile && profile.isLoggedIn && profile.username && !profile.username.startsWith('游客')) {
                return profile.username;
            }
            if (typeof currentUser !== 'undefined' && currentUser && !currentUser.startsWith('游客')) {
                return currentUser;
            }
            return '';
        },

        isLoggedInOnlineAccount() {
            if (!this.isAvailable()) return false;
            const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
                ? currentUserProfile
                : (window.currentUserProfile || null);
            if (profile && profile.isLoggedIn && (profile.type === 'cloud' || profile.type === 'bilibili')) {
                return Boolean(this.getCurrentUsername());
            }
            return false;
        },

        isGuest() {
            return !this.isLoggedInOnlineAccount();
        },

        getTodayKey() {
            const bjNow = getBeijingTodayKey();
            if (this._wallet && this._wallet.serverToday && this._wallet.serverToday > bjNow) {
                return this._wallet.serverToday;
            }
            return bjNow;
        },

        getBalance() {
            if (this.isGuest()) return 0;
            return Math.max(0, Number(this._wallet && this._wallet.balance) || 0);
        },

        getWalletSnapshot() {
            return { ...this._wallet };
        },

        _isRpcMissingError(error) {
            if (!error) return false;
            const code = String(error.code || '');
            const msg = String(error.message || error.details || error.hint || '');
            return code === 'PGRST202' ||
                code === '42883' ||
                code === '42P01' ||
                msg.includes('Could not find the function') ||
                msg.includes('does not exist');
        },

        async init() {
            const u = this.getCurrentUsername();
            this._currentUsername = u || '';
            this._initCalendarToToday();
            this._loadLocalState(u);
            this._initPurchaseDialog();
            this.updateAllBadges();

            if (this.isAvailable()) {
                this.syncFromCloud({ force: false }).catch(() => { });
            }
            if (typeof refreshUserAiTranslateAccess === 'function') {
                refreshUserAiTranslateAccess({ force: false }).catch(() => { });
            }
        },

        resetForUser(username) {
            const u = (username && !String(username).startsWith('游客')) ? String(username).trim() : '';
            this._currentUsername = u;
            this._syncedUser = '';
            this._syncPromise = null;
            this._isCheckingIn = false;
            this._claimingTaskIds = new Set();
            this._isClaimingAllDaily = false;
            this._isPurchasing = false;
            this._wallet = createEmptyWalletState();
            this._dailyProgress = {};
            this._calSelectedDate = null;
            this._initCalendarToToday();

            if (u) {
                this._loadLocalState(u);
                this.updateAllBadges();
                if (this.isAvailable()) {
                    this.syncFromCloud({ force: true, username: u }).catch(() => { });
                }
                if (typeof refreshUserAiTranslateAccess === 'function') {
                    refreshUserAiTranslateAccess({ force: true, username: u }).catch(() => { });
                }
            } else {
                if (typeof setUserAiTranslateAccess === 'function') {
                    setUserAiTranslateAccess('', false);
                }
                this.updateAllBadges();
                this._rerenderActiveViews();
            }
        },

        _initCalendarToToday() {
            const p = parseYearMonthDay(this.getTodayKey());
            if (p) {
                this._calYear = p.year;
                this._calMonth = p.month;
            }
        },

        _storageKeyWallet(u) {
            return `vocab_coin_wallet_${u || 'guest'}`;
        },

        _storageKeyDailyProgress(u) {
            return `vocab_daily_tasks_progress_${u || 'guest'}`;
        },

        _loadLocalState(targetUser = null) {
            const u = targetUser || this.getCurrentUsername() || '';
            if (!u) {
                this._wallet = createEmptyWalletState();
                this._dailyProgress = {};
                return;
            }
            try {
                const rawW = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                    ? (SafeStorage.getItem(this._storageKeyWallet(u)) || localStorage.getItem(this._storageKeyWallet(u)))
                    : localStorage.getItem(this._storageKeyWallet(u));
                if (rawW) {
                    const parsed = JSON.parse(rawW);
                    if (parsed && typeof parsed === 'object') {
                        this._wallet = { ...createEmptyWalletState(), ...parsed };
                    }
                }
            } catch (e) {
                this._wallet = createEmptyWalletState();
            }

            try {
                const rawP = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                    ? (SafeStorage.getItem(this._storageKeyDailyProgress(u)) || localStorage.getItem(this._storageKeyDailyProgress(u)))
                    : localStorage.getItem(this._storageKeyDailyProgress(u));
                this._dailyProgress = rawP ? JSON.parse(rawP) : {};
                if (!this._dailyProgress || typeof this._dailyProgress !== 'object') {
                    this._dailyProgress = {};
                }
            } catch (e) {
                this._dailyProgress = {};
            }

            this._recomputeCheckinDerivedFields();
            this._pruneOldDailyProgress();
        },

        _saveLocalState(targetUser = null) {
            const u = targetUser || this.getCurrentUsername() || '';
            if (!u) return;
            try {
                const wStr = JSON.stringify(this._wallet);
                const pStr = JSON.stringify(this._dailyProgress);
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                    SafeStorage.setItem(this._storageKeyWallet(u), wStr);
                    SafeStorage.setItem(this._storageKeyDailyProgress(u), pStr);
                }
                localStorage.setItem(this._storageKeyWallet(u), wStr);
                localStorage.setItem(this._storageKeyDailyProgress(u), pStr);
            } catch (e) { }
        },

        _pruneOldDailyProgress() {
            const today = this.getTodayKey();
            const cutoff = addDaysToDateKey(today, -14);
            Object.keys(this._dailyProgress).forEach(k => {
                if (k < cutoff) {
                    delete this._dailyProgress[k];
                }
            });
        },

        _recomputeCheckinDerivedFields() {
            const today = this.getTodayKey();
            const yesterday = addDaysToDateKey(today, -1);
            const last = this._wallet.lastCheckinDate || null;
            const checkedInToday = Boolean(last === today);
            let effStreak = 0;
            if (last === today || last === yesterday) {
                effStreak = Math.max(0, parseInt(this._wallet.streak, 10) || 0);
            }
            let nextCycleDay = 1;
            let nextReward = 5;
            if (checkedInToday) {
                nextCycleDay = ((Math.max(1, effStreak) - 1) % 7) + 1;
                const tomorrowCycle = (effStreak % 7) + 1;
                nextReward = tomorrowCycle === 7 ? 30 : 5;
            } else {
                nextCycleDay = (effStreak % 7) + 1;
                nextReward = nextCycleDay === 7 ? 30 : 5;
            }
            this._wallet.checkedInToday = checkedInToday;
            this._wallet.effectiveStreak = effStreak;
            this._wallet.nextCycleDay = nextCycleDay;
            this._wallet.nextCheckinReward = nextReward;
        },

        // =========================================================================
        // 云端同步 (Supabase RPC get_user_economy_state + 兜底方案)
        // =========================================================================
        async syncFromCloud({ force = false, username = null } = {}) {
            if (!this.isAvailable()) return false;
            const u = (username && !String(username).startsWith('游客'))
                ? String(username).trim()
                : this.getCurrentUsername();
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
                if (u) {
                    this._loadLocalState(u);
                    this._syncedUser = u;
                }
                this._recomputeCheckinDerivedFields();
                this.updateAllBadges();
                this._rerenderActiveViews();
                return true;
            }
            if (typeof sbClient === 'undefined' || !sbClient) return false;
            if (!force && u && this._syncedUser === u && (Date.now() - (this._wallet.syncedAt || 0)) < 15000) {
                return true;
            }
            if (this._syncPromise) return this._syncPromise;

            const job = (async () => {
                try {
                    if (typeof sbClient.rpc === 'function') {
                        const { data, error } = await sbClient.rpc('get_user_economy_state', {
                            p_username: u || ''
                        });

                        if (!error && data && typeof data === 'object') {
                            if (Array.isArray(data.shop_items) && data.shop_items.length > 0) {
                                const saleItems = this._filterSaleShopItems(data.shop_items);
                                if (saleItems.length > 0) {
                                    this._shopItems = saleItems;
                                }
                            }
                            if (u && data.status === 'ok') {
                                const todayStr = data.server_today || getBeijingTodayKey();
                                this._wallet = {
                                    balance: Math.max(0, Number(data.balance) || 0),
                                    totalEarned: Math.max(0, Number(data.total_earned) || 0),
                                    totalSpent: Math.max(0, Number(data.total_spent) || 0),
                                    streak: Math.max(0, Number(data.checkin_streak) || 0),
                                    effectiveStreak: Math.max(0, Number(data.effective_streak) || 0),
                                    lastCheckinDate: data.last_checkin_date || null,
                                    checkedInToday: Boolean(data.checked_in_today),
                                    nextCycleDay: Math.max(1, Number(data.next_cycle_day) || 1),
                                    nextCheckinReward: Number(data.next_checkin_reward) === 30 ? 30 : 5,
                                    serverToday: todayStr,
                                    todayClaimedTasks: Array.isArray(data.today_claimed_tasks) ? data.today_claimed_tasks : [],
                                    checkins: Array.isArray(data.checkins) ? data.checkins : [],
                                    ledger: Array.isArray(data.ledger) ? data.ledger : [],
                                    syncedAt: Date.now()
                                };
                                this._syncClaimedIntoLocalDailyProgress(todayStr, this._wallet.todayClaimedTasks);
                                this._saveLocalState(u);
                                this._syncedUser = u;
                            }
                            this.updateAllBadges();
                            this._rerenderActiveViews();
                            return true;
                        }

                        if (error && this._isRpcMissingError(error)) {
                            if (!this._rpcUnavailableWarned) {
                                this._rpcUnavailableWarned = true;
                                console.warn('[CoinManager] 未检测到 Supabase 词币/商店 RPC，已启用 user_accounts.user_data 兜底模式。请在 Supabase SQL Editor 执行 scripts/supabase_coins_shop_daily.sql。');
                            }
                            return await this._syncFromUserDataFallback(u);
                        }
                    }
                    return false;
                } catch (e) {
                    console.warn('[CoinManager] syncFromCloud error:', e);
                    return false;
                } finally {
                    this._syncPromise = null;
                }
            })();

            this._syncPromise = job;
            return job;
        },

        async _syncFromUserDataFallback(u) {
            if (!u || typeof sbClient === 'undefined' || !sbClient || typeof sbClient.from !== 'function') return false;
            try {
                const { data, error } = await sbClient
                    .from('user_accounts')
                    .select('user_data')
                    .eq('username', u)
                    .maybeSingle();
                if (!error && data && data.user_data && data.user_data.coin_economy) {
                    const eco = data.user_data.coin_economy;
                    const today = getBeijingTodayKey();
                    const claimedByDate = (eco.daily_claims && eco.daily_claims[today]) ? eco.daily_claims[today] : [];
                    this._wallet = {
                        ...createEmptyWalletState(),
                        balance: Math.max(0, Number(eco.balance) || 0),
                        totalEarned: Math.max(0, Number(eco.totalEarned) || 0),
                        totalSpent: Math.max(0, Number(eco.totalSpent) || 0),
                        streak: Math.max(0, Number(eco.streak) || 0),
                        lastCheckinDate: eco.lastCheckinDate || null,
                        serverToday: today,
                        todayClaimedTasks: Array.isArray(claimedByDate) ? claimedByDate : [],
                        checkins: Array.isArray(eco.checkins) ? eco.checkins : [],
                        ledger: Array.isArray(eco.ledger) ? eco.ledger.slice(0, 40) : [],
                        syncedAt: Date.now()
                    };
                    this._recomputeCheckinDerivedFields();
                    this._syncClaimedIntoLocalDailyProgress(today, this._wallet.todayClaimedTasks);
                    this._saveLocalState(u);
                    this._syncedUser = u;
                    this.updateAllBadges();
                    this._rerenderActiveViews();
                    return true;
                }
            } catch (e) { }
            return false;
        },

        async _persistUserDataFallback(u, mutatorFn) {
            if (!u || typeof sbClient === 'undefined' || !sbClient || typeof sbClient.from !== 'function') {
                return { status: 'error', message: '云端连接未就绪，请稍后重试' };
            }
            const { data: userRow, error: fetchErr } = await sbClient
                .from('user_accounts')
                .select('user_data')
                .eq('username', u)
                .maybeSingle();
            if (fetchErr || !userRow) {
                return { status: 'error', message: '读取云端账号信息失败，请稍后重试' };
            }
            const ud = (userRow.user_data && typeof userRow.user_data === 'object')
                ? JSON.parse(JSON.stringify(userRow.user_data))
                : {};
            const eco = (ud.coin_economy && typeof ud.coin_economy === 'object')
                ? ud.coin_economy
                : { balance: 0, totalEarned: 0, totalSpent: 0, streak: 0, lastCheckinDate: null, checkins: [], daily_claims: {}, ledger: [] };

            const result = mutatorFn(eco);
            if (!result || result._abort) {
                return result || { status: 'error', message: '操作失败' };
            }
            ud.coin_economy = eco;
            const nowIso = new Date().toISOString();
            ud.updated_at = nowIso;

            const { error: updErr } = await sbClient
                .from('user_accounts')
                .update({ user_data: ud, updated_at: nowIso })
                .eq('username', u);
            if (updErr) {
                return { status: 'error', message: '云端保存失败，请稍后重试' };
            }
            return result;
        },

        _persistToyLocalEconomy(u, mutatorFn) {
            if (u) this._loadLocalState(u);
            const eco = {
                balance: Math.max(0, Number(this._wallet.balance) || 0),
                totalEarned: Math.max(0, Number(this._wallet.totalEarned) || 0),
                totalSpent: Math.max(0, Number(this._wallet.totalSpent) || 0),
                streak: Math.max(0, Number(this._wallet.streak) || 0),
                lastCheckinDate: this._wallet.lastCheckinDate || null,
                checkins: Array.isArray(this._wallet.checkins) ? [...this._wallet.checkins] : [],
                daily_claims: {},
                ledger: Array.isArray(this._wallet.ledger) ? [...this._wallet.ledger] : []
            };
            const today = getBeijingTodayKey();
            eco.daily_claims[today] = Array.isArray(this._wallet.todayClaimedTasks) ? [...this._wallet.todayClaimedTasks] : [];
            const result = mutatorFn(eco);
            if (!result || result._abort) {
                return result || { status: 'error', message: '操作失败' };
            }
            this._wallet = {
                ...this._wallet,
                balance: Math.max(0, Number(eco.balance) || 0),
                totalEarned: Math.max(0, Number(eco.totalEarned) || 0),
                totalSpent: Math.max(0, Number(eco.totalSpent) || 0),
                streak: Math.max(0, Number(eco.streak) || 0),
                lastCheckinDate: eco.lastCheckinDate || null,
                serverToday: today,
                todayClaimedTasks: Array.isArray(eco.daily_claims[today]) ? eco.daily_claims[today] : [],
                checkins: Array.isArray(eco.checkins) ? eco.checkins : [],
                ledger: Array.isArray(eco.ledger) ? eco.ledger.slice(0, 40) : [],
                syncedAt: Date.now()
            };
            this._recomputeCheckinDerivedFields();
            this._syncClaimedIntoLocalDailyProgress(today, this._wallet.todayClaimedTasks);
            this._saveLocalState(u);
            this.updateAllBadges();
            this._rerenderActiveViews();
            if (typeof window !== 'undefined' && window.SyncManager && typeof window.SyncManager.enqueue === 'function') {
                window.SyncManager.enqueue('coin_update', { ts: Date.now() }, false);
            }
            return result;
        },

        grantCoinsLocally(username, amount, title = '活动奖励', sourceType = 'activity_reward') {
            const u = username || this.getCurrentUsername();
            const delta = Math.max(0, Math.round(Number(amount) || 0));
            if (!u || this.isGuest() || delta <= 0) return null;
            return this._persistToyLocalEconomy(u, (eco) => {
                eco.balance = (Number(eco.balance) || 0) + delta;
                eco.totalEarned = (Number(eco.totalEarned) || 0) + delta;
                if (!Array.isArray(eco.ledger)) eco.ledger = [];
                eco.ledger.unshift({
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    delta,
                    balance_after: eco.balance,
                    source_type: sourceType,
                    title,
                    created_at: new Date().toISOString()
                });
                eco.ledger = eco.ledger.slice(0, 40);
                return { status: 'ok', coins_rewarded: delta, balance: eco.balance };
            });
        },

        _syncClaimedIntoLocalDailyProgress(todayStr, claimedIds) {
            if (!todayStr || !Array.isArray(claimedIds)) return;
            if (!this._dailyProgress[todayStr]) this._dailyProgress[todayStr] = {};
            claimedIds.forEach(tid => {
                if (!tid) return;
                const prev = this._dailyProgress[todayStr][tid] || {};
                this._dailyProgress[todayStr][tid] = {
                    ...prev,
                    completed: true,
                    claimed: true
                };
            });
        },

        // =========================================================================
        // 日常活动任务进度追踪与领取
        // =========================================================================
        _getTodayProgressBucket() {
            const today = this.getTodayKey();
            if (!this._dailyProgress[today]) {
                this._dailyProgress[today] = {};
            }
            return this._dailyProgress[today];
        },

        isTaskClaimedToday(taskId) {
            if (taskId === 'daily_checkin') {
                return Boolean(this._wallet && this._wallet.checkedInToday);
            }
            const today = this.getTodayKey();
            const bucket = this._dailyProgress[today] || {};
            if (bucket[taskId] && bucket[taskId].claimed) return true;
            if (this._wallet && this._wallet.serverToday === today && Array.isArray(this._wallet.todayClaimedTasks)) {
                return this._wallet.todayClaimedTasks.includes(taskId);
            }
            return false;
        },

        isTaskCompletedToday(taskId) {
            if (taskId === 'daily_checkin') {
                return Boolean(this._wallet && this._wallet.checkedInToday);
            }
            if (this.isTaskClaimedToday(taskId)) return true;
            const today = this.getTodayKey();
            const bucket = this._dailyProgress[today] || {};
            return Boolean(bucket[taskId] && bucket[taskId].completed);
        },

        /**
         * 业务模块完成对应操作时调用：标记今日日常任务为“已完成、待领取”
         * taskId: 'daily_first_learn' | 'daily_first_review' | 'daily_ranked_first_win' | 'daily_first_share'
         */
        recordDailyTaskComplete(taskId) {
            if (!taskId || taskId === 'daily_checkin') return false;
            if (!this.isAvailable() || this.isGuest()) return false;
            const def = DAILY_TASK_DEFINITIONS.find(t => t.id === taskId);
            if (!def) return false;

            const u = this.getCurrentUsername();
            if (!u) return false;
            if (this._currentUsername !== u) {
                this._currentUsername = u;
                this._loadLocalState(u);
            }

            if (this.isTaskCompletedToday(taskId)) {
                return false;
            }

            const bucket = this._getTodayProgressBucket();
            bucket[taskId] = {
                completed: true,
                claimed: false,
                completedAt: Date.now()
            };
            this._saveLocalState(u);
            this.updateAllBadges();
            this._rerenderActiveViews();

            if (typeof ActivityManager !== 'undefined' && typeof ActivityManager.updateBadge === 'function') {
                ActivityManager.updateBadge();
            }

            if (typeof showToast === 'function') {
                showToast(`日常任务【${def.title}】已完成！`, 3800);
            }
            return true;
        },

        getDailyTasksSummary() {
            this._recomputeCheckinDerivedFields();
            const today = this.getTodayKey();
            const isGuestUser = this.isGuest();
            const checkedInToday = !isGuestUser && Boolean(this._wallet.checkedInToday);
            const effectiveStreak = !isGuestUser ? (this._wallet.effectiveStreak || 0) : 0;
            const cycleDay = !isGuestUser ? (this._wallet.nextCycleDay || 1) : 1;
            const todayCheckinCoins = checkedInToday
                ? (this._getCheckinRecord(today)?.coins || 5)
                : (cycleDay === 7 ? 30 : 5);

            const tasks = DAILY_TASK_DEFINITIONS.map(def => {
                if (def.isCheckin) {
                    return {
                        ...def,
                        displayRewardCoins: todayCheckinCoins,
                        completed: checkedInToday,
                        claimed: checkedInToday,
                        claimable: !isGuestUser && !checkedInToday
                    };
                }
                const claimed = !isGuestUser && this.isTaskClaimedToday(def.id);
                const completed = !isGuestUser && this.isTaskCompletedToday(def.id);
                return {
                    ...def,
                    displayRewardCoins: def.rewardCoins,
                    completed,
                    claimed,
                    claimable: !isGuestUser && completed && !claimed
                };
            });

            const claimedCount = tasks.filter(t => t.claimed).length;
            const completedCount = tasks.filter(t => t.completed).length;
            const claimableCount = tasks.filter(t => t.claimable).length;
            const claimableTaskOnlyCount = tasks.filter(t => !t.isCheckin && t.claimable).length;
            const earnedTodayCoins = tasks.reduce((sum, t) => sum + (t.claimed ? t.displayRewardCoins : 0), 0);
            const totalTodayCoins = tasks.reduce((sum, t) => sum + t.displayRewardCoins, 0);

            return {
                today,
                isGuest: isGuestUser,
                checkedInToday,
                streak: effectiveStreak,
                cycleDay,
                todayCheckinCoins,
                tasks,
                claimedCount,
                completedCount,
                claimableCount,
                claimableTaskOnlyCount,
                totalCount: tasks.length,
                earnedTodayCoins,
                totalTodayCoins
            };
        },

        _getCheckinRecord(dateKey) {
            if (!dateKey || !Array.isArray(this._wallet.checkins)) return null;
            return this._wallet.checkins.find(c => c && c.date === dateKey) || null;
        },

        /**
         * 执行每日签到（+5 词币；连续第 7 天 +30 词币）
         */
        async performCheckin() {
            if (!this.isAvailable()) {
                if (typeof showToast === 'function') showToast('离线模式下无法签到领词币');
                return { status: 'offline' };
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') {
                    showToast((typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) ? '请先使用 B 站快捷授权登录！' : '请先登录云端账号后再签到！');
                }
                return { status: 'guest' };
            }
            const u = this.getCurrentUsername();
            if (!u) return { status: 'invalid_user' };

            if (this._isCheckingIn) return { status: 'busy' };
            this._isCheckingIn = true;
            this._rerenderActiveViews();

            try {
                let res = null;
                let useFallback = false;

                const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
                if (!toyNoSb && typeof sbClient !== 'undefined' && sbClient && typeof sbClient.rpc === 'function') {
                    const { data, error } = await sbClient.rpc('perform_daily_checkin', { p_username: u });
                    if (!error && data && typeof data === 'object') {
                        res = data;
                    } else if (error && this._isRpcMissingError(error)) {
                        useFallback = true;
                    } else if (error) {
                        console.warn('[CoinManager] perform_daily_checkin rpc error:', error);
                        if (typeof showToast === 'function') showToast('签到失败，请检查网络后重试');
                        return { status: 'error' };
                    }
                } else {
                    useFallback = true;
                }

                if (useFallback) {
                    const today = getBeijingTodayKey();
                    const yesterday = addDaysToDateKey(today, -1);
                    const checkinMutator = (eco) => {
                        if (eco.lastCheckinDate === today) {
                            return { _abort: true, status: 'already_checked_in', message: '今日已完成签到，明天再来吧！' };
                        }
                        const newStreak = (eco.lastCheckinDate === yesterday) ? (Math.max(1, Number(eco.streak) || 0) + 1) : 1;
                        const cycleDay = ((newStreak - 1) % 7) + 1;
                        const reward = cycleDay === 7 ? 30 : 5;
                        eco.balance = (Number(eco.balance) || 0) + reward;
                        eco.totalEarned = (Number(eco.totalEarned) || 0) + reward;
                        eco.streak = newStreak;
                        eco.lastCheckinDate = today;
                        if (!Array.isArray(eco.checkins)) eco.checkins = [];
                        eco.checkins = eco.checkins.filter(c => c && c.date !== today);
                        eco.checkins.unshift({ date: today, streak_day: newStreak, cycle_day: cycleDay, coins: reward });
                        eco.checkins = eco.checkins.slice(0, 400);
                        if (!eco.daily_claims || typeof eco.daily_claims !== 'object') eco.daily_claims = {};
                        if (!Array.isArray(eco.daily_claims[today])) eco.daily_claims[today] = [];
                        if (!eco.daily_claims[today].includes('daily_checkin')) eco.daily_claims[today].push('daily_checkin');
                        if (!Array.isArray(eco.ledger)) eco.ledger = [];
                        eco.ledger.unshift({
                            id: Date.now(),
                            delta: reward,
                            balance_after: eco.balance,
                            source_type: 'daily_checkin',
                            title: cycleDay === 7 ? `连续签到第 ${newStreak} 天` : `每日签到（连续第 ${newStreak} 天）`,
                            created_at: new Date().toISOString()
                        });
                        eco.ledger = eco.ledger.slice(0, 40);
                        return {
                            status: 'checked_in',
                            checkin_date: today,
                            streak: newStreak,
                            cycle_day: cycleDay,
                            coins_rewarded: reward,
                            balance: eco.balance,
                            message: cycleDay === 7
                                ? '连续签到满 7 天！恭喜获得 30 枚词币超级奖励！'
                                : `签到成功！获得 5 枚词币（已连续签到 ${newStreak} 天）`
                        };
                    };
                    res = toyNoSb
                        ? this._persistToyLocalEconomy(u, checkinMutator)
                        : await this._persistUserDataFallback(u, checkinMutator);
                }

                if (!res) {
                    if (typeof showToast === 'function') showToast('签到失败，请稍后重试');
                    return { status: 'error' };
                }

                if (res.status === 'checked_in') {
                    const today = res.checkin_date || getBeijingTodayKey();
                    const reward = Number(res.coins_rewarded) || 5;
                    const streak = Number(res.streak) || 1;
                    const cycleDay = Number(res.cycle_day) || (((streak - 1) % 7) + 1);
                    this._wallet.balance = Number(res.balance) ?? (this._wallet.balance + reward);
                    this._wallet.totalEarned = (this._wallet.totalEarned || 0) + reward;
                    this._wallet.streak = streak;
                    this._wallet.lastCheckinDate = today;
                    this._wallet.serverToday = today;
                    if (!Array.isArray(this._wallet.todayClaimedTasks)) this._wallet.todayClaimedTasks = [];
                    if (!this._wallet.todayClaimedTasks.includes('daily_checkin')) {
                        this._wallet.todayClaimedTasks.push('daily_checkin');
                    }
                    if (!Array.isArray(this._wallet.checkins)) this._wallet.checkins = [];
                    this._wallet.checkins = this._wallet.checkins.filter(c => c && c.date !== today);
                    this._wallet.checkins.unshift({ date: today, streak_day: streak, cycle_day: cycleDay, coins: reward });
                    this._wallet.ledger = [
                        {
                            id: Date.now(),
                            delta: reward,
                            balance_after: this._wallet.balance,
                            source_type: 'daily_checkin',
                            title: cycleDay === 7 ? `连续签到第 ${streak} 天` : `每日签到（连续第 ${streak} 天）`,
                            created_at: new Date().toISOString()
                        },
                        ...(this._wallet.ledger || [])
                    ].slice(0, 40);
                    this._recomputeCheckinDerivedFields();
                    this._calSelectedDate = today;
                    this._saveLocalState(u);

                    if (typeof showToast === 'function') {
                        showToast(res.message || `签到成功！获得 ${reward} 枚词币`, 3800);
                    }
                    // 后台再静默校准一次完整云端状态
                    this.syncFromCloud({ force: true }).catch(() => { });
                    return res;
                }

                if (res.status === 'already_checked_in') {
                    this._wallet.lastCheckinDate = res.checkin_date || getBeijingTodayKey();
                    this._recomputeCheckinDerivedFields();
                    this._saveLocalState(u);
                    if (typeof showToast === 'function') showToast(res.message || '今日已完成签到');
                    return res;
                }

                if (typeof showToast === 'function') showToast(res.message || '签到失败，请稍后重试');
                return res;
            } catch (e) {
                console.warn('[CoinManager] performCheckin error:', e);
                if (typeof showToast === 'function') showToast('网络异常，签到失败');
                return { status: 'error' };
            } finally {
                this._isCheckingIn = false;
                this.updateAllBadges();
                this._rerenderActiveViews();
            }
        },

        /**
         * 领取单个日常活动奖励
         */
        async claimDailyTask(taskId) {
            if (taskId === 'daily_checkin') {
                return this.performCheckin();
            }
            if (!this.isAvailable()) {
                if (typeof showToast === 'function') showToast('离线模式下无法领取词币');
                return { status: 'offline' };
            }
            if (this.isGuest()) {
                if (typeof showToast === 'function') {
                    showToast((typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) ? '请先使用 B 站快捷授权登录！' : '请先登录云端账号后再领取词币！');
                }
                return { status: 'guest' };
            }
            const u = this.getCurrentUsername();
            if (!u) return { status: 'invalid_user' };

            const def = DAILY_TASK_DEFINITIONS.find(t => t.id === taskId);
            if (!def) return { status: 'invalid_task' };

            if (this._claimingTaskIds.has(taskId)) return { status: 'busy' };
            if (this.isTaskClaimedToday(taskId)) {
                if (typeof showToast === 'function') showToast('今日该奖励已经领取过了');
                return { status: 'already_claimed' };
            }
            if (!this.isTaskCompletedToday(taskId)) {
                if (typeof showToast === 'function') showToast(`请先完成【${def.title}】再来领取`);
                return { status: 'not_completed' };
            }

            this._claimingTaskIds.add(taskId);
            this._rerenderActiveViews();

            try {
                let res = null;
                let useFallback = false;

                const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
                if (!toyNoSb && typeof sbClient !== 'undefined' && sbClient && typeof sbClient.rpc === 'function') {
                    const { data, error } = await sbClient.rpc('claim_daily_task_reward', {
                        p_username: u,
                        p_task_id: taskId
                    });
                    if (!error && data && typeof data === 'object') {
                        res = data;
                    } else if (error && this._isRpcMissingError(error)) {
                        useFallback = true;
                    } else if (error) {
                        console.warn('[CoinManager] claim_daily_task_reward rpc error:', error);
                        if (typeof showToast === 'function') showToast('领取失败，请检查网络后重试');
                        return { status: 'error' };
                    }
                } else {
                    useFallback = true;
                }

                if (useFallback) {
                    const today = getBeijingTodayKey();
                    const taskMutator = (eco) => {
                        if (!eco.daily_claims || typeof eco.daily_claims !== 'object') eco.daily_claims = {};
                        if (!Array.isArray(eco.daily_claims[today])) eco.daily_claims[today] = [];
                        if (eco.daily_claims[today].includes(taskId)) {
                            return { _abort: true, status: 'already_claimed', message: '今日该任务奖励已经领取过了' };
                        }
                        eco.daily_claims[today].push(taskId);
                        eco.balance = (Number(eco.balance) || 0) + def.rewardCoins;
                        eco.totalEarned = (Number(eco.totalEarned) || 0) + def.rewardCoins;
                        if (!Array.isArray(eco.ledger)) eco.ledger = [];
                        eco.ledger.unshift({
                            id: Date.now(),
                            delta: def.rewardCoins,
                            balance_after: eco.balance,
                            source_type: 'daily_task',
                            title: `日常活动：${def.title}`,
                            created_at: new Date().toISOString()
                        });
                        eco.ledger = eco.ledger.slice(0, 40);
                        return {
                            status: 'claimed',
                            task_id: taskId,
                            task_date: today,
                            coins_rewarded: def.rewardCoins,
                            balance: eco.balance,
                            message: `领取成功！获得 ${def.rewardCoins} 枚词币`
                        };
                    };
                    res = toyNoSb
                        ? this._persistToyLocalEconomy(u, taskMutator)
                        : await this._persistUserDataFallback(u, taskMutator);
                }

                if (!res) {
                    if (typeof showToast === 'function') showToast('领取失败，请稍后重试');
                    return { status: 'error' };
                }

                const today = res.task_date || this.getTodayKey();
                if (res.status === 'claimed') {
                    const reward = Number(res.coins_rewarded) || def.rewardCoins;
                    this._wallet.balance = Number(res.balance) ?? (this._wallet.balance + reward);
                    this._wallet.totalEarned = (this._wallet.totalEarned || 0) + reward;
                    this._wallet.serverToday = today;
                    if (!Array.isArray(this._wallet.todayClaimedTasks)) this._wallet.todayClaimedTasks = [];
                    if (!this._wallet.todayClaimedTasks.includes(taskId)) {
                        this._wallet.todayClaimedTasks.push(taskId);
                    }
                    this._syncClaimedIntoLocalDailyProgress(today, [taskId]);
                    this._wallet.ledger = [
                        {
                            id: Date.now(),
                            delta: reward,
                            balance_after: this._wallet.balance,
                            source_type: 'daily_task',
                            title: `日常活动：${def.title}`,
                            created_at: new Date().toISOString()
                        },
                        ...(this._wallet.ledger || [])
                    ].slice(0, 40);
                    this._saveLocalState(u);
                    if (typeof showToast === 'function') {
                        showToast(`领取成功！获得 +${reward} 枚词币`, 3400);
                    }
                    return res;
                }

                if (res.status === 'already_claimed') {
                    this._syncClaimedIntoLocalDailyProgress(today, [taskId]);
                    if (!Array.isArray(this._wallet.todayClaimedTasks)) this._wallet.todayClaimedTasks = [];
                    if (!this._wallet.todayClaimedTasks.includes(taskId)) {
                        this._wallet.todayClaimedTasks.push(taskId);
                    }
                    this._saveLocalState(u);
                    if (typeof showToast === 'function') showToast(res.message || '今日该奖励已经领取过了');
                    return res;
                }

                if (typeof showToast === 'function') showToast(res.message || '领取失败，请稍后重试');
                return res;
            } catch (e) {
                console.warn('[CoinManager] claimDailyTask error:', e);
                if (typeof showToast === 'function') showToast('网络异常，领取失败');
                return { status: 'error' };
            } finally {
                this._claimingTaskIds.delete(taskId);
                this.updateAllBadges();
                this._rerenderActiveViews();
            }
        },

        async claimAllReadyDailyTasks() {
            if (!this.isAvailable() || this.isGuest()) {
                if (typeof showToast === 'function') showToast('请先登录云端账号后再领取！');
                return;
            }
            if (this._isClaimingAllDaily) return;
            this._isClaimingAllDaily = true;
            this._rerenderActiveViews();

            let totalCoins = 0;
            let count = 0;
            try {
                const summary = this.getDailyTasksSummary();
                for (const t of summary.tasks) {
                    if (!t.claimable) continue;
                    const r = t.isCheckin ? await this.performCheckin() : await this.claimDailyTask(t.id);
                    if (r && (r.status === 'claimed' || r.status === 'checked_in')) {
                        totalCoins += Number(r.coins_rewarded) || t.displayRewardCoins;
                        count++;
                    }
                }
                if (count > 0 && typeof showToast === 'function') {
                    showToast(`一键领取成功！共获得 +${totalCoins} 枚词币`, 3800);
                } else if (typeof showToast === 'function') {
                    showToast('当前暂无可领取的日常奖励');
                }
            } finally {
                this._isClaimingAllDaily = false;
                this.updateAllBadges();
                this._rerenderActiveViews();
            }
        },

        goToDailyTaskAction(taskId) {
            if (taskId === 'daily_checkin') {
                this.performCheckin();
                return;
            }
            if (taskId === 'daily_first_learn') {
                if (typeof startSingleLearning === 'function') {
                    startSingleLearning();
                } else if (typeof switchView === 'function') {
                    switchView('view-hub', { direction: 'back' });
                }
                return;
            }
            if (taskId === 'daily_first_review') {
                if (typeof handleReviewMainClick === 'function') {
                    handleReviewMainClick();
                } else if (typeof switchView === 'function') {
                    switchView('view-hub', { direction: 'back' });
                }
                return;
            }
            if (taskId === 'daily_ranked_first_win') {
                if (typeof switchView === 'function') {
                    switchView('view-hub', { direction: 'back' });
                }
                setTimeout(() => {
                    if (typeof openAiDuelSettings === 'function') {
                        openAiDuelSettings();
                    }
                }, 180);
                return;
            }
            if (taskId === 'daily_first_share') {
                if (typeof handleShareMeStudyPoster === 'function') {
                    handleShareMeStudyPoster();
                } else if (typeof switchView === 'function') {
                    switchView('view-me');
                }
            }
        },

        // =========================================================================
        // 词币商店页面 (#view-shop) 与原生 <dialog> 购买确认
        // =========================================================================
        openShopView(fromView = null) {
            if (!this.isAvailable()) {
                if (typeof showToast === 'function') showToast('离线模式下无法访问词币商店');
                return;
            }
            const cur = fromView || (typeof window.currentView === 'string' ? window.currentView : 'view-hub');
            if (cur && cur !== 'view-shop' && cur !== 'view-coin-rules') {
                this._shopReturnView = cur;
            }
            this.renderShopView();
            if (typeof switchView === 'function') {
                switchView('view-shop', { direction: 'forward' });
            }
            this.syncFromCloud({ force: true }).catch(() => { });
            if (typeof ItemManager !== 'undefined' && typeof ItemManager.fetchUserItems === 'function') {
                ItemManager.fetchUserItems(true).then(() => {
                    this._rerenderIfShopActive();
                }).catch(() => { });
            }
        },

        exitShopView() {
            const target = (this._shopReturnView && this._shopReturnView !== 'view-shop')
                ? this._shopReturnView
                : 'view-hub';
            if (typeof switchView === 'function') {
                switchView(target, { direction: 'back' });
            }
            this.updateAllBadges();
        },

        switchShopTab(tab) {
            this._activeShopTab = tab === 'ledger' ? 'ledger' : 'catalog';
            this.renderShopView();
        },

        _getOwnedUnusedOrActiveCount(itemType) {
            if (typeof ItemManager === 'undefined' || typeof ItemManager.getUserItems !== 'function') return 0;
            const items = ItemManager.getUserItems();
            const now = Date.now();
            return items.filter(it => {
                if (!it || it.item_type !== itemType) return false;
                if (it.status === 'used' || it.status === 'expired') return false;
                if (it.expire_at && new Date(it.expire_at).getTime() <= now) return false;
                return true;
            }).length;
        },

        renderShopView() {
            const container = document.getElementById('shop-view-content');
            if (!container) return;

            if (!this.isAvailable()) {
                container.innerHTML = `
                    <div class="coin-empty-card">
                        <div class="coin-empty-icon"><span class="material-symbols-rounded" aria-hidden="true">cloud_off</span></div>
                        <h4>离线模式已禁用词币商店</h4>
                        <p>请在设置中退出离线模式并登录云端账号后访问词币商店。</p>
                    </div>
                `;
                return;
            }

            const isGuestUser = this.isGuest();
            const balance = this.getBalance();
            const totalEarned = isGuestUser ? 0 : (Number(this._wallet.totalEarned) || 0);
            const totalSpent = isGuestUser ? 0 : (Number(this._wallet.totalSpent) || 0);
            const summary = this.getDailyTasksSummary();

            const summaryBarHtml = `
                <section class="shop-summary-bar" aria-label="词币余额">
                    <div class="shop-summary-main">
                        <div class="shop-summary-balance">
                            ${COIN_ICON_SVG}
                            <strong class="coin-num-tabular">${isGuestUser ? '--' : balance}</strong>
                            <span>词币</span>
                        </div>
                    </div>
                    <div class="shop-summary-actions">
                        ${!isGuestUser && !summary.checkedInToday ? `
                            <button type="button" class="btn btn-filled btn-sm shop-action-pill" ${this._isCheckingIn ? 'disabled' : 'onclick="CoinManager.performCheckin()"'}>
                                <span class="material-symbols-rounded" aria-hidden="true">event_available</span>
                                <span>${this._isCheckingIn ? '签到中...' : `签到 +${summary.todayCheckinCoins}`}</span>
                            </button>
                        ` : ''}
                        <button type="button" class="btn ${(!isGuestUser && summary.claimableCount > 0 && summary.checkedInToday) ? 'btn-filled' : 'btn-tonal'} btn-sm shop-action-pill" onclick="CoinManager.openDailyActivitiesFromAnywhere()">
                            <span class="material-symbols-rounded" aria-hidden="true">celebration</span>
                            <span>${summary.claimableCount > 0 ? `每日任务 (${summary.claimableCount})` : '每日任务'}</span>
                        </button>
                        ${!isGuestUser ? `
                            <button type="button" class="btn btn-outlined btn-sm shop-action-pill" onclick="openMyItemsPage()">
                                <span class="material-symbols-rounded" aria-hidden="true">backpack</span>
                                <span>我的道具</span>
                            </button>
                        ` : `
                            <button type="button" class="btn btn-filled btn-sm shop-action-pill" onclick="switchView('view-auth')">
                                <span>去登录</span>
                            </button>
                        `}
                    </div>
                </section>
            `;

            const tabsHtml = `
                <div class="shop-tabs-bar">
                    <div class="settings-category-tabs" role="tablist" aria-label="词币商店选项卡" style="margin:0;">
                        <button type="button" role="tab" aria-selected="${this._activeShopTab === 'catalog' ? 'true' : 'false'}" class="settings-cat-tab ${this._activeShopTab === 'catalog' ? 'active' : ''}" onclick="CoinManager.switchShopTab('catalog')">
                            <span class="material-symbols-rounded" aria-hidden="true" style="font-size:18px;">storefront</span>
                            <span>道具商城</span>
                        </button>
                        <button type="button" role="tab" aria-selected="${this._activeShopTab === 'ledger' ? 'true' : 'false'}" class="settings-cat-tab ${this._activeShopTab === 'ledger' ? 'active' : ''}" onclick="CoinManager.switchShopTab('ledger')">
                            <span class="material-symbols-rounded" aria-hidden="true" style="font-size:18px;">list_alt</span>
                            <span>词币明细</span>
                        </button>
                    </div>
                </div>
            `;

            const bodyHtml = this._activeShopTab === 'ledger'
                ? this._renderLedgerHtml(isGuestUser)
                : this._renderShopCatalogHtml(isGuestUser, balance);

            container.innerHTML = summaryBarHtml + tabsHtml + bodyHtml;
        },

        _filterSaleShopItems(items) {
            if (!Array.isArray(items)) return [];
            return items.filter(it => it && !NON_SALE_ITEM_TYPES.has(it.item_type) && !NON_SALE_ITEM_CODES.has(it.item_code));
        },

        _getSaleShopItems() {
            const filtered = this._filterSaleShopItems(this._shopItems);
            return filtered.length > 0 ? filtered : DEFAULT_SHOP_ITEMS;
        },

        _getCanonicalItemDesc(item, def) {
            if (def && (def.handbookDesc || def.detailDesc)) {
                return def.handbookDesc || def.detailDesc;
            }
            return (item && item.description) || (def && def.shortDesc) || '';
        },

        _renderShopCatalogHtml(isGuestUser, balance) {
            const items = this._getSaleShopItems();

            const itemDefs = (typeof ItemManager !== 'undefined' && ItemManager.DEFINITIONS) ? ItemManager.DEFINITIONS : {};

            const cardsHtml = items.map(item => {
                const def = itemDefs[item.item_type] || {};
                const icon = def.icon || 'redeem';
                const color = def.color || '#0061a4';
                const bgColor = def.bgColor || '#e0f2fe';
                const price = Number(item.price_coins) || 0;
                const durationDays = Number(item.duration_days) || 30;
                const owned = isGuestUser ? 0 : this._getOwnedUnusedOrActiveCount(item.item_type);
                const canAfford = !isGuestUser && balance >= price;
                const deficit = Math.max(0, price - balance);
                const descText = this._getCanonicalItemDesc(item, def);

                const metaParts = [def.badgeText || '一次性', `${durationDays}天有效`];
                if (!isGuestUser && owned > 0) metaParts.push(`已有 ${owned}`);
                if (item.daily_limit > 0) metaParts.push(`日限 ${item.daily_limit}`);

                let btnHtml = '';
                if (isGuestUser) {
                    btnHtml = `
                        <button type="button" class="btn btn-tonal btn-sm shop-buy-btn" onclick="switchView('view-auth')">
                            <span>去登录</span>
                        </button>
                    `;
                } else if (canAfford) {
                    btnHtml = `
                        <button type="button" class="btn btn-filled btn-sm shop-buy-btn" onclick="CoinManager.openPurchaseDialog('${safeEscapeHtml(item.item_code)}')">
                            <span>兑换</span>
                        </button>
                    `;
                } else {
                    btnHtml = `
                        <button type="button" class="btn btn-outlined btn-sm shop-buy-btn is-insufficient" onclick="CoinManager.openPurchaseDialog('${safeEscapeHtml(item.item_code)}')">
                            <span>差 ${deficit} 词币</span>
                        </button>
                    `;
                }

                return `
                    <article class="shop-item-card">
                        <div class="shop-item-card-top">
                            <div class="shop-item-icon-wrap" style="background:${bgColor}; color:${color};">
                                <span class="material-symbols-rounded" aria-hidden="true">${icon}</span>
                            </div>
                            <div class="shop-item-title-box">
                                <h4>${safeEscapeHtml(item.name || def.name || '道具')}</h4>
                                <div class="shop-item-meta-line">${safeEscapeHtml(metaParts.join(' · '))}</div>
                            </div>
                        </div>
                        <p class="shop-item-desc">${safeEscapeHtml(descText)}</p>
                        <div class="shop-item-card-footer">
                            <div class="shop-item-price">
                                ${COIN_ICON_SVG}
                                <span class="coin-num-tabular">${price}</span>
                                <small>词币</small>
                            </div>
                            ${btnHtml}
                        </div>
                    </article>
                `;
            }).join('');

            return `
                <div class="shop-catalog-grid">
                    ${cardsHtml}
                </div>
                <p class="shop-footnote">兑换后自动发放至「我的道具」，同类道具不可叠加生效。</p>
            `;
        },

        _renderLedgerHtml(isGuestUser) {
            if (isGuestUser) {
                return `
                    <div class="coin-empty-card">
                        <div class="coin-empty-icon"><span class="material-symbols-rounded" aria-hidden="true">list_alt</span></div>
                        <h4>登录后查看词币明细</h4>
                        <p>词币获取与消费记录将保存在云端。</p>
                    </div>
                `;
            }

            const ledger = Array.isArray(this._wallet.ledger) ? this._wallet.ledger : [];
            if (ledger.length === 0) {
                return `
                    <div class="coin-empty-card">
                        <div class="coin-empty-icon"><span class="material-symbols-rounded" aria-hidden="true">history</span></div>
                        <h4>暂无词币收支记录</h4>
                        <p>完成每日签到或日常活动即可获得词币。</p>
                        <button type="button" class="btn btn-filled btn-sm" onclick="CoinManager.openDailyActivitiesFromAnywhere()" style="border-radius:999px; margin-top:8px;">
                            <span class="material-symbols-rounded" aria-hidden="true">celebration</span>
                            <span>前往日常活动</span>
                        </button>
                    </div>
                `;
            }

            const rows = ledger.map(entry => {
                const delta = Number(entry.delta) || 0;
                const isGain = delta >= 0;
                const icon = entry.source_type === 'daily_checkin'
                    ? 'event_available'
                    : (entry.source_type === 'shop_purchase'
                        ? 'storefront'
                        : (entry.source_type === 'ai_translate'
                            ? 'auto_awesome'
                            : (entry.source_type === 'ai_translate_refund'
                                ? 'replay'
                                : (['mail_reward', 'admin_reward', 'feedback_reward', 'bug_feedback_reward'].includes(entry.source_type)
                                    ? 'mail'
                                    : 'celebration'))));
                return `
                    <div class="coin-ledger-row">
                        <div class="coin-ledger-icon ${isGain ? 'is-gain' : 'is-spend'}">
                            <span class="material-symbols-rounded" aria-hidden="true">${icon}</span>
                        </div>
                        <div class="coin-ledger-info">
                            <div class="coin-ledger-title">${safeEscapeHtml(entry.title || (isGain ? '获得词币' : '消费词币'))}</div>
                            <div class="coin-ledger-sub">
                                <span>${safeEscapeHtml(formatLedgerTime(entry.created_at))}</span>
                                <span>· 余额 ${Number(entry.balance_after) || 0}</span>
                            </div>
                        </div>
                        <div class="coin-ledger-delta ${isGain ? 'is-gain' : 'is-spend'} coin-num-tabular">
                            ${isGain ? `+${delta}` : `${delta}`}
                        </div>
                    </div>
                `;
            }).join('');

            return `
                <div class="coin-ledger-card">
                    ${rows}
                </div>
            `;
        },

        // 初始化原生 <dialog id="dialog-shop-purchase"> 事件与轻触关闭回退
        _initPurchaseDialog() {
            if (this._dialogInitialized || typeof document === 'undefined') return;
            const dlg = document.getElementById('dialog-shop-purchase');
            if (!dlg) return;
            this._dialogInitialized = true;

            dlg.addEventListener('close', () => {
                dlg.returnValue = '';
            });

            // 针对尚未原生支持 closedby="any" 的浏览器提供指针坐标检测回退
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => {
                    pressedOutside = isOutside(e, dlg);
                });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) {
                        dlg.close();
                    }
                    pressedOutside = false;
                });
            }
        },

        openPurchaseDialog(itemCode) {
            if (this.isGuest()) {
                if (typeof showToast === 'function') showToast('请先登录云端账号后再兑换道具');
                return;
            }
            if (NON_SALE_ITEM_CODES.has(itemCode)) {
                if (typeof showToast === 'function') showToast('段位保护卡为非卖品，暂不支持商店兑换');
                return;
            }
            const items = this._getSaleShopItems();
            const item = items.find(it => it.item_code === itemCode);
            if (!item) return;

            this._initPurchaseDialog();
            this._pendingPurchaseItem = item;
            this._pendingPurchaseQty = 1;
            this._renderPurchaseDialogBody();

            const dlg = document.getElementById('dialog-shop-purchase');
            if (dlg && typeof dlg.showModal === 'function') {
                if (!dlg.open) dlg.showModal();
                const focusTarget = dlg.querySelector('[data-dialog-focus]');
                if (focusTarget && typeof focusTarget.focus === 'function') {
                    try { focusTarget.focus({ preventScroll: true }); } catch (e) { }
                }
            }
        },

        closePurchaseDialog() {
            const dlg = document.getElementById('dialog-shop-purchase');
            if (dlg && dlg.open) {
                dlg.close();
            }
        },

        adjustPurchaseQty(delta) {
            const next = Math.max(1, Math.min(20, (this._pendingPurchaseQty || 1) + delta));
            this._pendingPurchaseQty = next;
            this._renderPurchaseDialogBody();
        },

        _renderPurchaseDialogBody() {
            const body = document.getElementById('dialog-shop-purchase-body');
            const confirmBtn = document.getElementById('dialog-shop-purchase-confirm');
            const titleEl = document.getElementById('dialog-shop-purchase-title');
            const item = this._pendingPurchaseItem;
            if (!body || !item) return;

            const itemDefs = (typeof ItemManager !== 'undefined' && ItemManager.DEFINITIONS) ? ItemManager.DEFINITIONS : {};
            const def = itemDefs[item.item_type] || {};
            const unitPrice = Number(item.price_coins) || 0;
            const qty = this._pendingPurchaseQty || 1;
            const totalCost = unitPrice * qty;
            const balance = this.getBalance();
            const enough = balance >= totalCost;
            const afterBalance = balance - totalCost;

            const descText = this._getCanonicalItemDesc(item, def);
            if (titleEl) titleEl.textContent = `兑换 ${item.name || '道具'}`;

            body.innerHTML = `
                <div class="shop-dialog-item-summary">
                    <div class="shop-item-icon-wrap" style="background:${def.bgColor || '#e0f2fe'}; color:${def.color || '#0061a4'};">
                        <span class="material-symbols-rounded" aria-hidden="true">${def.icon || 'redeem'}</span>
                    </div>
                    <div class="shop-dialog-item-meta">
                        <div class="shop-dialog-item-name">${safeEscapeHtml(item.name || '')}</div>
                        <div class="shop-dialog-item-sub">单价 ${unitPrice} 词币 · ${Number(item.duration_days) || 30}天有效</div>
                    </div>
                </div>
                <p class="shop-dialog-item-desc">${safeEscapeHtml(descText)}</p>
                <div class="shop-dialog-qty-row">
                    <span>兑换数量</span>
                    <div class="shop-qty-stepper">
                        <button type="button" class="shop-qty-btn" onclick="CoinManager.adjustPurchaseQty(-1)" ${qty <= 1 ? 'disabled' : ''} aria-label="减少数量">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </button>
                        <span class="shop-qty-val coin-num-tabular">${qty}</span>
                        <button type="button" class="shop-qty-btn" onclick="CoinManager.adjustPurchaseQty(1)" ${qty >= 20 ? 'disabled' : ''} aria-label="增加数量">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </button>
                    </div>
                </div>
                <div class="shop-dialog-cost-box">
                    <div class="shop-dialog-cost-line">
                        <span>需消耗</span>
                        <strong class="coin-num-tabular" style="color:#d97706;">${totalCost} 词币</strong>
                    </div>
                    <div class="shop-dialog-cost-line">
                        <span>当前余额</span>
                        <span class="coin-num-tabular">${balance} 词币</span>
                    </div>
                    <div class="shop-dialog-cost-line">
                        <span>${enough ? '兑换后余额' : '还差词币'}</span>
                        <span class="coin-num-tabular" style="font-weight:700; color:${enough ? '#15803d' : '#dc2626'};">
                            ${enough ? `${afterBalance} 词币` : `${totalCost - balance} 词币`}
                        </span>
                    </div>
                </div>
            `;

            if (confirmBtn) {
                confirmBtn.disabled = !enough || this._isPurchasing;
                confirmBtn.textContent = this._isPurchasing
                    ? '兑换中...'
                    : (enough ? `确认兑换 (${totalCost} 词币)` : '词币余额不足');
            }
        },

        async confirmPendingPurchase() {
            const item = this._pendingPurchaseItem;
            const qty = this._pendingPurchaseQty || 1;
            if (!item || this._isPurchasing) return;
            await this.purchaseShopItem(item.item_code, qty);
        },

        async purchaseShopItem(itemCode, quantity = 1) {
            if (!this.isAvailable() || this.isGuest()) {
                if (typeof showToast === 'function') {
                    showToast((typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) ? '请先使用 B 站快捷授权登录！' : '请先登录云端账号后再兑换道具');
                }
                return { status: 'guest' };
            }
            const u = this.getCurrentUsername();
            if (!u || this._isPurchasing) return { status: 'busy' };

            if (NON_SALE_ITEM_CODES.has(itemCode)) {
                if (typeof showToast === 'function') showToast('段位保护卡为非卖品，暂不支持商店兑换');
                return { status: 'item_not_found' };
            }
            const itemsCatalog = this._getSaleShopItems();
            const targetItem = itemsCatalog.find(it => it.item_code === itemCode);
            if (!targetItem) {
                if (typeof showToast === 'function') showToast('商品不存在或已下架');
                return { status: 'item_not_found' };
            }

            const qty = Math.max(1, Math.min(20, parseInt(quantity, 10) || 1));
            this._isPurchasing = true;
            this._renderPurchaseDialogBody();

            try {
                let res = null;
                let useFallback = false;

                const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
                if (!toyNoSb && typeof sbClient !== 'undefined' && sbClient && typeof sbClient.rpc === 'function') {
                    const { data, error } = await sbClient.rpc('purchase_shop_item', {
                        p_username: u,
                        p_item_code: itemCode,
                        p_quantity: qty
                    });
                    if (!error && data && typeof data === 'object') {
                        res = data;
                    } else if (error && this._isRpcMissingError(error)) {
                        useFallback = true;
                    } else if (error) {
                        console.warn('[CoinManager] purchase_shop_item rpc error:', error);
                        if (typeof showToast === 'function') showToast('兑换失败，请检查网络后重试');
                        return { status: 'error' };
                    }
                } else {
                    useFallback = true;
                }

                if (useFallback) {
                    const totalCost = (Number(targetItem.price_coins) || 0) * qty;
                    const shopMutator = (eco) => {
                        const bal = Number(eco.balance) || 0;
                        if (bal < totalCost) {
                            return { _abort: true, status: 'insufficient_coins', balance: bal, required: totalCost, message: '词币余额不足' };
                        }
                        eco.balance = bal - totalCost;
                        eco.totalSpent = (Number(eco.totalSpent) || 0) + totalCost;
                        if (!Array.isArray(eco.ledger)) eco.ledger = [];
                        eco.ledger.unshift({
                            id: Date.now(),
                            delta: -totalCost,
                            balance_after: eco.balance,
                            source_type: 'shop_purchase',
                            title: `商店兑换：${targetItem.name} ×${qty}`,
                            created_at: new Date().toISOString()
                        });
                        eco.ledger = eco.ledger.slice(0, 40);
                        return {
                            status: 'purchased',
                            item_code: targetItem.item_code,
                            item_type: targetItem.item_type,
                            item_name: targetItem.name,
                            quantity: qty,
                            total_cost: totalCost,
                            balance: eco.balance,
                            items: [],
                            _fallbackGrantNeeded: true,
                            message: `兑换成功！已发放【${targetItem.name} ×${qty}】至我的道具`
                        };
                    };
                    res = toyNoSb
                        ? this._persistToyLocalEconomy(u, shopMutator)
                        : await this._persistUserDataFallback(u, shopMutator);

                    if (res && res.status === 'purchased' && res._fallbackGrantNeeded && typeof ItemManager !== 'undefined' && typeof ItemManager.grantItem === 'function') {
                        const granted = [];
                        for (let i = 0; i < qty; i++) {
                            const one = await ItemManager.grantItem(u, targetItem.item_type, Number(targetItem.duration_days) || 30);
                            if (one) granted.push(one);
                        }
                        res.items = granted;
                    }
                }

                if (!res) {
                    if (typeof showToast === 'function') showToast('兑换失败，请稍后重试');
                    return { status: 'error' };
                }

                if (res.status === 'purchased') {
                    const cost = Number(res.total_cost) || ((Number(targetItem.price_coins) || 0) * qty);
                    this._wallet.balance = Math.max(0, Number(res.balance) ?? (this._wallet.balance - cost));
                    this._wallet.totalSpent = (this._wallet.totalSpent || 0) + cost;
                    this._wallet.ledger = [
                        {
                            id: Date.now(),
                            delta: -cost,
                            balance_after: this._wallet.balance,
                            source_type: 'shop_purchase',
                            title: `商店兑换：${res.item_name || targetItem.name} ×${qty}`,
                            created_at: new Date().toISOString()
                        },
                        ...(this._wallet.ledger || [])
                    ].slice(0, 40);
                    this._saveLocalState(u);

                    if (typeof ItemManager !== 'undefined') {
                        if (Array.isArray(res.items) && res.items.length > 0 && typeof ItemManager.addClaimedItemToCache === 'function') {
                            res.items.forEach(it => ItemManager.addClaimedItemToCache(u, it));
                        } else if (typeof ItemManager.fetchUserItems === 'function') {
                            ItemManager.fetchUserItems(true).catch(() => { });
                        }
                    }

                    this.closePurchaseDialog();
                    if (typeof showToast === 'function') {
                        showToast(res.message || `兑换成功！获得【${targetItem.name} ×${qty}】`, 3800);
                    }
                    this.syncFromCloud({ force: true }).catch(() => { });
                    return res;
                }

                if (typeof showToast === 'function') {
                    showToast(res.message || '兑换失败，请稍后重试');
                }
                return res;
            } catch (e) {
                console.warn('[CoinManager] purchaseShopItem error:', e);
                if (typeof showToast === 'function') showToast('网络异常，兑换失败');
                return { status: 'error' };
            } finally {
                this._isPurchasing = false;
                this.updateAllBadges();
                this._rerenderActiveViews();
            }
        },

        // =========================================================================
        // 词币介绍与规则说明页 (#view-coin-rules)
        // =========================================================================
        openCoinRulesView(fromView = null) {
            const cur = fromView || (typeof window.currentView === 'string' ? window.currentView : 'view-shop');
            if (cur && cur !== 'view-coin-rules') {
                this._rulesReturnView = cur;
            }
            this.renderCoinRulesView();
            if (typeof switchView === 'function') {
                switchView('view-coin-rules', { direction: 'forward' });
            }
        },

        exitCoinRulesView() {
            const target = (this._rulesReturnView && this._rulesReturnView !== 'view-coin-rules')
                ? this._rulesReturnView
                : 'view-shop';
            if (typeof switchView === 'function') {
                switchView(target, { direction: 'back' });
            }
        },

        renderCoinRulesView() {
            const container = document.getElementById('coin-rules-content');
            if (!container) return;

            const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
            const balance = this.getBalance();
            const isGuestUser = this.isGuest();
            const shopItems = this._getSaleShopItems();

            const shopRowsHtml = shopItems.map(it => `
                <div class="coin-rules-kv-row">
                    <span class="coin-rules-kv-label">${safeEscapeHtml(it.name || '道具')}</span>
                    <span class="coin-rules-kv-val coin-num-tabular">${Number(it.price_coins) || 0} 词币</span>
                </div>
            `).join('');

            container.innerHTML = `
                <section class="coin-rules-intro">
                    <p class="coin-rules-intro-text">
                        <strong>词币</strong>是词迹app内通行的虚拟货币，通过活动任务或邮箱奖励获取，可在词币商店兑换道具。
                    </p>
                    ${!isOffline ? `
                        <div class="coin-rules-intro-bar">
                            <span class="coin-rules-balance-inline">
                                ${COIN_ICON_SVG}
                                <span>当前余额</span>
                                <strong class="coin-num-tabular">${isGuestUser ? '0 词币' : `${balance} 词币`}</strong>
                            </span>
                            <div class="coin-rules-intro-actions">
                                <button type="button" class="btn btn-filled btn-sm shop-action-pill" onclick="CoinManager.openDailyActivitiesFromAnywhere()">每日任务</button>
                                <button type="button" class="btn btn-tonal btn-sm shop-action-pill" onclick="openShopView('view-coin-rules')">词币商店</button>
                            </div>
                        </div>
                    ` : ''}
                </section>

                <section class="coin-rules-section">
                    <div class="coin-rules-section-head">
                        <h4>获取途径</h4>
                    </div>
                    <div class="coin-rules-kv-grid">
                        <div class="coin-rules-kv-row">
                            <span class="coin-rules-kv-label">每日签到</span>
                            <span class="coin-rules-kv-val coin-num-tabular">+5 词币</span>
                        </div>
                        <div class="coin-rules-kv-row is-highlight">
                            <span class="coin-rules-kv-label">连续签到第 7 天</span>
                            <span class="coin-rules-kv-val is-gold coin-num-tabular">+30 词币</span>
                        </div>
                        <div class="coin-rules-kv-row">
                            <span class="coin-rules-kv-label">每日首组学习</span>
                            <span class="coin-rules-kv-val coin-num-tabular">+10 词币</span>
                        </div>
                        <div class="coin-rules-kv-row">
                            <span class="coin-rules-kv-label">每日首组复习</span>
                            <span class="coin-rules-kv-val coin-num-tabular">+10 词币</span>
                        </div>
                        <div class="coin-rules-kv-row">
                            <span class="coin-rules-kv-label">每日排位首胜</span>
                            <span class="coin-rules-kv-val coin-num-tabular">+10 词币</span>
                        </div>
                        <div class="coin-rules-kv-row">
                            <span class="coin-rules-kv-label">每日首次晒成绩</span>
                            <span class="coin-rules-kv-val coin-num-tabular">+5 词币</span>
                        </div>
                    </div>
                </section>

                <section class="coin-rules-section">
                    <div class="coin-rules-section-head">
                        <h4>${(typeof isUserAuthorizedForAiTranslate === 'function' && isUserAuthorizedForAiTranslate()) ? '商店兑换与消费' : '商店兑换'}</h4>
                    </div>
                    <div class="coin-rules-kv-grid">
                        ${shopRowsHtml}
                        ${(typeof isUserAuthorizedForAiTranslate === 'function' && isUserAuthorizedForAiTranslate()) ? `
                            <div class="coin-rules-kv-row">
                                <span class="coin-rules-kv-label">AI 对话 / 批量翻译 / 听写 / 实时 / 朗读</span>
                                <span class="coin-rules-kv-val coin-num-tabular">按模型分级计费（2 词币起）</span>
                            </div>
                        ` : ''}
                    </div>
                </section>

                <section class="coin-rules-section">
                    <div class="coin-rules-section-head">
                        <h4>规则说明</h4>
                    </div>
                    <ul class="coin-rules-list">
                        <li><strong>账号要求</strong>：需登录云端或B站账号并保持联网，游客与离线模式暂不支持。</li>
                        <li><strong>每日重置</strong>：按北京时间（UTC+8）00:00 重置，已完成任务请在当日领取。</li>
                        <li><strong>有效期与明细</strong>：词币长期有效，兑换的道具请在有效期限内使用；收支记录可在「词币商店 → 词币明细」查看。</li>
                        <li><strong>公平使用</strong>：仅限本账号使用，异常刷取将被回收。</li>
                    </ul>
                </section>
            `;
        },

        openDailyActivitiesFromAnywhere() {
            if (!this.isAvailable()) {
                if (typeof showToast === 'function') showToast('离线模式下无法查看活动');
                return;
            }
            if (typeof ActivityManager !== 'undefined' && typeof ActivityManager.openDetailView === 'function') {
                ActivityManager.openDetailView('act_daily_tasks');
            } else if (typeof openActivityView === 'function') {
                openActivityView();
            }
        },

        // =========================================================================
        // 详细数据页：签到日历渲染与交互
        // =========================================================================
        prevCheckinCalendarMonth() {
            if (!this._calYear || !this._calMonth) this._initCalendarToToday();
            const shifted = shiftYearMonth(this._calYear, this._calMonth, -1);
            this._calYear = shifted.year;
            this._calMonth = shifted.month;
            this._calSelectedDate = null;
            this._rerenderDetailedStatsIfActive();
        },

        nextCheckinCalendarMonth() {
            if (!this._calYear || !this._calMonth) this._initCalendarToToday();
            const todayP = parseYearMonthDay(this.getTodayKey());
            if (todayP && (this._calYear > todayP.year || (this._calYear === todayP.year && this._calMonth >= todayP.month))) {
                return;
            }
            const shifted = shiftYearMonth(this._calYear, this._calMonth, 1);
            this._calYear = shifted.year;
            this._calMonth = shifted.month;
            this._calSelectedDate = null;
            this._rerenderDetailedStatsIfActive();
        },

        selectCheckinCalendarDate(dateKey) {
            if (!dateKey) return;
            this._calSelectedDate = (this._calSelectedDate === dateKey) ? null : dateKey;
            this._rerenderDetailedStatsIfActive();
        },

        renderCheckinCalendarHtml() {
            const todayStr = this.getTodayKey();
            const todayP = parseYearMonthDay(todayStr) || { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() };
            if (!this._calYear || !this._calMonth) {
                this._calYear = todayP.year;
                this._calMonth = todayP.month;
            }

            const year = this._calYear;
            const month = this._calMonth;
            const isCurrentMonth = (year === todayP.year && month === todayP.month);
            const isOffline = !this.isAvailable();
            const isGuestUser = this.isGuest();
            const summary = this.getDailyTasksSummary();

            const checkinsList = (!isGuestUser && Array.isArray(this._wallet.checkins)) ? this._wallet.checkins : [];
            const checkinMap = new Map();
            checkinsList.forEach(c => {
                if (c && c.date) checkinMap.set(c.date, c);
            });

            const monthPrefix = `${year}-${pad2(month)}-`;
            const monthCheckinCount = checkinsList.filter(c => c && c.date && c.date.startsWith(monthPrefix)).length;
            const totalCheckinCount = checkinsList.length;

            const { daysInMonth, firstWeekdayMon1 } = getMonthCalendarMeta(year, month);
            const leadingEmpty = firstWeekdayMon1 - 1; // 周一为第 1 列

            const weekdayHeaders = ['一', '二', '三', '四', '五', '六', '日']
                .map(w => `<div class="checkin-cal-weekday" aria-hidden="true">${w}</div>`)
                .join('');

            const cells = [];
            for (let i = 0; i < leadingEmpty; i++) {
                cells.push(`<div class="checkin-cal-cell is-empty" aria-hidden="true"></div>`);
            }

            for (let day = 1; day <= daysInMonth; day++) {
                const dateKey = `${year}-${pad2(month)}-${pad2(day)}`;
                const rec = checkinMap.get(dateKey) || null;
                const isToday = dateKey === todayStr;
                const isFuture = dateKey > todayStr;
                const isBonusDay = Boolean(rec && (Number(rec.coins) >= 30 || Number(rec.cycle_day) === 7));
                const isSelected = this._calSelectedDate === dateKey;

                const classes = [
                    'checkin-cal-cell',
                    rec ? 'is-checked' : '',
                    isBonusDay ? 'is-bonus' : '',
                    isToday ? 'is-today' : '',
                    isFuture ? 'is-future' : '',
                    isSelected ? 'is-selected' : ''
                ].filter(Boolean).join(' ');

                const ariaLabel = `${dateKey}${isToday ? ' 今天' : ''}${rec ? ` 已签到 获得${rec.coins}词币` : (isFuture ? ' 未来日期' : ' 未签到')}`;

                cells.push(`
                    <button type="button" class="${classes}" onclick="CoinManager.selectCheckinCalendarDate('${dateKey}')" aria-label="${safeEscapeHtml(ariaLabel)}" ${isFuture ? 'disabled' : ''}>
                        <span class="checkin-cal-day-num">${day}</span>
                        ${rec ? `<span class="material-symbols-rounded filled checkin-cal-day-badge" aria-hidden="true">${isBonusDay ? 'workspace_premium' : 'check'}</span>` : ''}
                    </button>
                `);
            }

            let selectedDetailHtml = '';
            if (this._calSelectedDate) {
                const selRec = checkinMap.get(this._calSelectedDate);
                const isSelToday = this._calSelectedDate === todayStr;
                if (selRec) {
                    const isBonus = Number(selRec.coins) >= 30 || Number(selRec.cycle_day) === 7;
                    selectedDetailHtml = `
                        <div class="checkin-cal-detail-bar is-checked">
                            <span class="material-symbols-rounded filled" aria-hidden="true">${isBonus ? 'workspace_premium' : 'check_circle'}</span>
                            <span><strong>${this._calSelectedDate}</strong> · 连续第 ${selRec.streak_day || 1} 天 · <strong>+${selRec.coins || 5} 词币</strong>${isBonus ? '（7日大奖）' : ''}</span>
                        </div>
                    `;
                } else {
                    selectedDetailHtml = `
                        <div class="checkin-cal-detail-bar">
                            <span class="material-symbols-rounded" aria-hidden="true">today</span>
                            <span><strong>${this._calSelectedDate}</strong> · ${isSelToday ? '今日尚未签到' : '未签到'}</span>
                            ${isSelToday && !isGuestUser && !isOffline ? `
                                <button type="button" class="btn btn-filled btn-sm" onclick="CoinManager.performCheckin()" style="border-radius:999px; margin-inline-start:auto; height:26px; min-height:26px; padding:0 12px; font-size:0.76rem;">立即签到</button>
                            ` : ''}
                        </div>
                    `;
                }
            }

            let actionBtnHtml = '';
            if (isOffline) {
                actionBtnHtml = `<span class="checkin-cal-status-pill is-muted">离线模式</span>`;
            } else if (isGuestUser) {
                actionBtnHtml = `
                    <button type="button" class="btn btn-tonal btn-sm" onclick="switchView('view-auth')" style="border-radius:999px; height:30px; min-height:30px; padding:0 12px; font-size:0.78rem;">
                        <span>登录后签到</span>
                    </button>
                `;
            } else if (summary.checkedInToday) {
                actionBtnHtml = `
                    <span class="checkin-cal-status-pill is-done">
                        <span class="material-symbols-rounded filled" aria-hidden="true">check_circle</span>
                        <span>已签到</span>
                    </span>
                `;
            } else {
                actionBtnHtml = `
                    <button type="button" class="btn btn-filled btn-sm" ${this._isCheckingIn ? 'disabled' : 'onclick="CoinManager.performCheckin()"'} style="border-radius:999px; height:30px; min-height:30px; padding:0 12px; font-size:0.78rem;">
                        <span>${this._isCheckingIn ? '签到中...' : `签到 +${summary.todayCheckinCoins}`}</span>
                    </button>
                `;
            }

            return `
                <section class="detailed-chart-card checkin-calendar-card" aria-label="签到日历">
                    <div class="checkin-cal-header">
                        <div class="checkin-cal-header-left">
                            <div class="detailed-chart-title">签到日历</div>
                        </div>
                        <div class="checkin-cal-header-right">
                            <div class="checkin-cal-month-nav">
                                <button type="button" class="checkin-cal-nav-btn" onclick="CoinManager.prevCheckinCalendarMonth()" title="上个月" aria-label="上个月">
                                    <span class="material-symbols-rounded" aria-hidden="true">chevron_left</span>
                                </button>
                                <span class="checkin-cal-month-label">${year}年${month}月</span>
                                <button type="button" class="checkin-cal-nav-btn" onclick="CoinManager.nextCheckinCalendarMonth()" ${isCurrentMonth ? 'disabled' : ''} title="下个月" aria-label="下个月">
                                    <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
                                </button>
                            </div>
                            ${actionBtnHtml}
                        </div>
                    </div>

                    <div class="checkin-cal-grid">
                        ${weekdayHeaders}
                        ${cells.join('')}
                    </div>

                    ${selectedDetailHtml}

                    <div class="checkin-cal-legend-row">
                        <div class="checkin-cal-legend-items">
                            <span><i class="legend-dot is-checked"></i>已签到</span>
                        </div>
                        ${!isOffline ? `
                            <button type="button" class="checkin-cal-link-btn" onclick="CoinManager.openDailyActivitiesFromAnywhere()">
                                <span>去日常活动</span>
                                <span class="material-symbols-rounded" aria-hidden="true" style="font-size:15px;">arrow_forward</span>
                            </button>
                        ` : ''}
                    </div>
                </section>
            `;
        },

        // =========================================================================
        // 统一更新全站词币显示与关联视图
        // =========================================================================
        updateAllBadges() {
            const isOffline = !this.isAvailable();
            const isGuestUser = this.isGuest();
            const balance = this.getBalance();

            // 1. 个人中心词币钱包条 & 商店入口
            const meCoinWalletBar = document.getElementById('me-coin-wallet-bar');
            const meCoinBalanceVal = document.getElementById('me-coin-balance-val');
            const meShopRow = document.getElementById('me-row-coin-shop');

            if (meCoinWalletBar) {
                meCoinWalletBar.style.display = (!isOffline && !isGuestUser) ? 'flex' : 'none';
            }
            if (meCoinBalanceVal) {
                meCoinBalanceVal.textContent = String(balance);
            }
            if (meShopRow) {
                meShopRow.style.display = (!isOffline && !isGuestUser) ? 'flex' : 'none';
            }

            // 2. 活动中心刷新红点
            if (typeof ActivityManager !== 'undefined' && typeof ActivityManager.updateBadge === 'function') {
                ActivityManager.updateBadge();
            }

            // 3. 刷新首页 AI 对话栏词币状态
            if (typeof window !== 'undefined' && typeof window.syncHubAiChatAccessUI === 'function') {
                try { window.syncHubAiChatAccessUI(); } catch (e) { }
            }
        },

        applyMailCoinReward({ balance = null, totalEarned = null, delta = 0, title = '邮件奖励', sourceType = 'mail_reward', ledgerEntry = null } = {}) {
            const u = this.getCurrentUsername();
            if (!u || this.isGuest()) return;
            const numDelta = Math.max(0, Math.round(Number(delta) || 0));
            const prevBal = Math.max(0, Number(this._wallet.balance) || 0);
            const nextBal = (typeof balance === 'number' && !isNaN(balance))
                ? Math.max(0, Math.round(balance))
                : prevBal + numDelta;
            const prevEarned = Math.max(0, Number(this._wallet.totalEarned) || 0);
            const nextEarned = (typeof totalEarned === 'number' && !isNaN(totalEarned))
                ? Math.max(0, Math.round(totalEarned))
                : prevEarned + numDelta;

            this._wallet.balance = nextBal;
            this._wallet.totalEarned = nextEarned;

            if (numDelta > 0) {
                const entry = (ledgerEntry && typeof ledgerEntry === 'object')
                    ? {
                        id: ledgerEntry.id || (Date.now() + Math.floor(Math.random() * 1000)),
                        delta: Number(ledgerEntry.delta) || numDelta,
                        balance_after: typeof ledgerEntry.balance_after === 'number' ? ledgerEntry.balance_after : nextBal,
                        source_type: ledgerEntry.source_type || sourceType,
                        title: ledgerEntry.title || title,
                        meta: ledgerEntry.meta || null,
                        created_at: ledgerEntry.created_at || new Date().toISOString()
                    }
                    : {
                        id: Date.now() + Math.floor(Math.random() * 1000),
                        delta: numDelta,
                        balance_after: nextBal,
                        source_type: sourceType,
                        title: title || '邮件奖励',
                        created_at: new Date().toISOString()
                    };
                const existing = Array.isArray(this._wallet.ledger) ? this._wallet.ledger : [];
                const filtered = existing.filter(item => !item || String(item.id) !== String(entry.id));
                this._wallet.ledger = [entry, ...filtered].slice(0, 40);
            }

            this._wallet.syncedAt = Date.now();
            this._saveLocalState(u);
            this.updateAllBadges();
            this._rerenderActiveViews();
        },

        applyAiTranslateBalanceUpdate({ balance = null, delta = 0, title = 'AI 翻译', sourceType = 'ai_translate' } = {}) {
            const u = this.getCurrentUsername();
            if (!u || this.isGuest()) return;
            const prevBal = Math.max(0, Number(this._wallet.balance) || 0);
            const nextBal = (typeof balance === 'number' && !isNaN(balance))
                ? Math.max(0, Math.round(balance))
                : Math.max(0, prevBal + Math.round(Number(delta) || 0));
            const numDelta = Math.round(Number(delta) || 0);
            this._wallet.balance = nextBal;
            if (numDelta < 0) {
                this._wallet.totalSpent = (Number(this._wallet.totalSpent) || 0) + Math.abs(numDelta);
            } else if (numDelta > 0 && sourceType === 'ai_translate_refund') {
                this._wallet.totalSpent = Math.max(0, (Number(this._wallet.totalSpent) || 0) - numDelta);
            }
            if (numDelta !== 0) {
                this._wallet.ledger = [
                    {
                        id: Date.now() + Math.floor(Math.random() * 1000),
                        delta: numDelta,
                        balance_after: nextBal,
                        source_type: sourceType,
                        title: title || 'AI 翻译',
                        created_at: new Date().toISOString()
                    },
                    ...(Array.isArray(this._wallet.ledger) ? this._wallet.ledger : [])
                ].slice(0, 40);
            }
            this._wallet.syncedAt = Date.now();
            this._saveLocalState(u);
            this.updateAllBadges();
            this._rerenderActiveViews();
        },

        _rerenderIfShopActive() {
            const viewEl = document.getElementById('view-shop');
            if (viewEl && viewEl.classList.contains('active')) {
                this.renderShopView();
            }
        },

        _rerenderDetailedStatsIfActive() {
            const sub = document.getElementById('settings-subview-detailed-stats');
            if (sub && sub.classList.contains('active') && typeof renderDetailedStatsSubview === 'function') {
                renderDetailedStatsSubview();
            }
        },

        _rerenderActiveViews() {
            this._rerenderIfShopActive();
            const rulesEl = document.getElementById('view-coin-rules');
            if (rulesEl && rulesEl.classList.contains('active')) {
                this.renderCoinRulesView();
            }
            if (typeof ActivityManager !== 'undefined') {
                if (typeof ActivityManager._rerenderIfListActive === 'function') {
                    ActivityManager._rerenderIfListActive();
                }
                if (typeof ActivityManager._rerenderIfDetailActive === 'function') {
                    ActivityManager._rerenderIfDetailActive('act_daily_tasks');
                }
            }
            this._rerenderDetailedStatsIfActive();
        }
    };

    // 暴露全局入口函数，供 HTML 内联事件调用
    window.CoinManager = CoinManager;
    window.openShopView = function (fromView) {
        return CoinManager.openShopView(fromView);
    };
    window.exitShopView = function () {
        return CoinManager.exitShopView();
    };
    window.openCoinRulesView = function (fromView) {
        return CoinManager.openCoinRulesView(fromView);
    };
    window.exitCoinRulesView = function () {
        return CoinManager.exitCoinRulesView();
    };
})(window);
