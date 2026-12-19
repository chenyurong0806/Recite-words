/**
 * 风云排行榜视图（官方排行榜 & 第三方排行榜完全独立）
 * Module: assets/js/views/leaderboard.js
 */

let leaderboardSource = 'thirdparty'; // 'official' | 'thirdparty'
let leaderboardActiveTab = 'level'; // 第三方排行榜子 Tab: 'level' | 'wordle'
let officialLeaderboardSubTab = 'words'; // 官方排行榜子 Tab: 'words' (最左) | 'rank'
let officialLeaderboardPeriodMap = {
    words: 'week', // 'week' -> board 4 (刷词周榜), 'month' -> board 3 (刷词月榜), 'all' -> board 5 (刷词总榜)
    rank: 'all'
};
let leaderboardPreviousView = 'view-hub';
let wordleLeaderboardDate = (new Date()).toISOString().slice(0, 10);
let wordleLeaderboardSort = 'time'; // 'time' | 'attempts'
let _leaderboardPromptInFlight = false;
let _leaderboardVisibilityUpdating = false;
let _leaderboardVisibilityPendingTarget = null;

function isInToyLeaderboardEnv() {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
    if (typeof isToyEnvironment === 'function') return isToyEnvironment();
    return Boolean((typeof isBilibiliToy !== 'undefined' && isBilibiliToy) || (typeof window !== 'undefined' && window.isBilibiliToy));
}
window.isInToyLeaderboardEnv = isInToyLeaderboardEnv;

function isBiliAuthorizedLeaderboardUser() {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
    const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
        ? currentUserProfile
        : (typeof window !== 'undefined' ? window.currentUserProfile : null);
    return Boolean(profile && profile.isLoggedIn && profile.type === 'bilibili');
}
window.isBiliAuthorizedLeaderboardUser = isBiliAuthorizedLeaderboardUser;

function isOnlineLoggedInLeaderboardUser(username = null) {
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
    const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
    if (!u || u.startsWith('游客')) return false;
    if (typeof currentUserProfile !== 'undefined' && currentUserProfile) {
        if (!currentUserProfile.isLoggedIn) return false;
        if (currentUserProfile.type === 'local' || currentUserProfile.type === 'guest') return false;
    }
    return true;
}

function getLeaderboardVisibilityPref(username = null) {
    const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
    if (!u || u.startsWith('游客')) {
        return { showOnLeaderboard: false, prompted: true, isDefaultLegacy: false };
    }
    const key = `vocab_leaderboard_pref_${u}`;
    try {
        const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem ? SafeStorage.getItem(key) : null) || localStorage.getItem(key);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    showOnLeaderboard: parsed.showOnLeaderboard !== false,
                    prompted: parsed.prompted === true,
                    updatedAt: parsed.updatedAt || 0,
                    isDefaultLegacy: false
                };
            }
        }
    } catch (e) { }
    // 老账号未显式设置过字段时默认保持上榜
    return { showOnLeaderboard: true, prompted: true, updatedAt: 0, isDefaultLegacy: true };
}
window.getLeaderboardVisibilityPref = getLeaderboardVisibilityPref;

function saveLeaderboardVisibilityPref(username, pref) {
    const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
    if (!u || u.startsWith('游客')) return;
    const payload = {
        showOnLeaderboard: Boolean(pref && pref.showOnLeaderboard),
        prompted: Boolean(pref && pref.prompted),
        updatedAt: Date.now()
    };
    const key = `vocab_leaderboard_pref_${u}`;
    const str = JSON.stringify(payload);
    try { localStorage.setItem(key, str); } catch (e) { }
    try {
        if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
            SafeStorage.setItem(key, str);
        }
    } catch (e) { }
}
window.saveLeaderboardVisibilityPref = saveLeaderboardVisibilityPref;

function isAccountVisibleOnLeaderboard(acc, currUser = '') {
    if (!acc) return false;
    if (currUser && acc.username === currUser) {
        return getLeaderboardVisibilityPref(currUser).showOnLeaderboard !== false;
    }
    if (typeof acc.show_on_leaderboard === 'boolean') {
        return acc.show_on_leaderboard;
    }
    if (acc.user_data && typeof acc.user_data.show_on_leaderboard === 'boolean') {
        return acc.user_data.show_on_leaderboard;
    }
    // 未设置过该字段的老用户默认显示在排行榜中
    return true;
}

async function setUserLeaderboardVisibility(showOnLeaderboard, options = {}) {
    const u = (typeof currentUser !== 'undefined' ? currentUser : '');
    if (!isOnlineLoggedInLeaderboardUser(u)) return false;
    if (_leaderboardVisibilityUpdating) return false;
    if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
        saveLeaderboardVisibilityPref(u, {
            showOnLeaderboard: Boolean(showOnLeaderboard),
            prompted: true
        });
        updateLeaderboardVisibilityToggleUI();
        return true;
    }

    const nextVisible = Boolean(showOnLeaderboard);
    const prevPref = getLeaderboardVisibilityPref(u);

    // 点击后先立即改变按钮状态并锁定等待响应，避免重复点击与延迟无反馈
    _leaderboardVisibilityUpdating = true;
    _leaderboardVisibilityPendingTarget = nextVisible;
    updateLeaderboardVisibilityToggleUI();

    let remoteFailed = false;
    try {
        if (typeof sbClient !== 'undefined' && sbClient) {
            try {
                const { data: existingRow, error: fetchErr } = await sbClient
                    .from('user_accounts')
                    .select('user_data')
                    .eq('username', u)
                    .maybeSingle();
                if (fetchErr) throw fetchErr;
                const mergedUserData = {
                    ...((existingRow && existingRow.user_data && typeof existingRow.user_data === 'object') ? existingRow.user_data : {}),
                    show_on_leaderboard: nextVisible,
                    leaderboard_opt_in_prompted: true
                };
                const nowIso = new Date().toISOString();
                const { error } = await sbClient
                    .from('user_accounts')
                    .update({
                        show_on_leaderboard: nextVisible,
                        user_data: mergedUserData,
                        updated_at: nowIso
                    })
                    .eq('username', u);
                if (error && error.message && error.message.includes('show_on_leaderboard')) {
                    const { error: fallbackErr } = await sbClient
                        .from('user_accounts')
                        .update({
                            user_data: mergedUserData,
                            updated_at: nowIso
                        })
                        .eq('username', u);
                    if (fallbackErr) throw fallbackErr;
                } else if (error) {
                    throw error;
                }
            } catch (e) {
                remoteFailed = true;
                console.warn('[Leaderboard] Failed to persist visibility to Supabase:', e);
            }
        }

        if (remoteFailed) {
            saveLeaderboardVisibilityPref(u, prevPref);
            if (!options.silent && typeof showToast === 'function') {
                showToast('切换失败，请检查网络后重试');
            }
            return false;
        }

        saveLeaderboardVisibilityPref(u, {
            showOnLeaderboard: nextVisible,
            prompted: true
        });

        if (!options.silent && typeof showToast === 'function') {
            showToast(nextVisible ? '已在排行榜中显示自己' : '已在排行榜中隐藏自己');
        }

        if (typeof currentView !== 'undefined' && currentView === 'view-leaderboard') {
            if (leaderboardActiveTab === 'level') {
                await renderLevelLeaderboard();
            } else {
                await renderWordleLeaderboard();
            }
        }
        return true;
    } finally {
        _leaderboardVisibilityUpdating = false;
        _leaderboardVisibilityPendingTarget = null;
        updateLeaderboardVisibilityToggleUI();
    }
}
window.setUserLeaderboardVisibility = setUserLeaderboardVisibility;

function updateLeaderboardVisibilityToggleUI() {
    const isPending = Boolean(_leaderboardVisibilityUpdating && typeof _leaderboardVisibilityPendingTarget === 'boolean');
    const actionBtns = document.querySelectorAll('#view-leaderboard .lb-visibility-action-btn');
    actionBtns.forEach(btn => {
        const target = btn.getAttribute('data-visibility-target'); // 'show' | 'hide'
        const isShowAction = target === 'show';
        btn.disabled = isPending;
        btn.classList.toggle('is-loading', isPending);
        if (isPending) {
            btn.setAttribute('aria-busy', 'true');
        } else {
            btn.removeAttribute('aria-busy');
        }
        const textEl = btn.querySelector('.lb-vis-btn-text');
        if (textEl) {
            textEl.innerText = isPending
                ? (_leaderboardVisibilityPendingTarget ? '显示中...' : '隐藏中...')
                : (isShowAction ? '显示自己' : '隐藏自己');
        }
        const iconEl = btn.querySelector('.material-symbols-rounded');
        if (iconEl) {
            iconEl.innerText = isPending ? 'sync' : (isShowAction ? 'visibility' : 'visibility_off');
            iconEl.classList.toggle('rotating', isPending);
        }
    });
}
window.updateLeaderboardVisibilityToggleUI = updateLeaderboardVisibilityToggleUI;

async function toggleMyLeaderboardVisibility() {
    const u = typeof currentUser !== 'undefined' ? currentUser : '';
    if (!isOnlineLoggedInLeaderboardUser(u)) return;
    if (_leaderboardVisibilityUpdating) return;
    const pref = getLeaderboardVisibilityPref(u);
    await setUserLeaderboardVisibility(!(pref.showOnLeaderboard !== false));
}
window.toggleMyLeaderboardVisibility = toggleMyLeaderboardVisibility;

async function maybePromptLeaderboardOptIn(reason = 'first_open') {
    if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) return;
    if (_leaderboardPromptInFlight) return;
    const u = typeof currentUser !== 'undefined' ? currentUser : '';
    if (!isOnlineLoggedInLeaderboardUser(u)) return;

    const pref = getLeaderboardVisibilityPref(u);
    if (pref.showOnLeaderboard || pref.prompted) return;

    _leaderboardPromptInFlight = true;
    try {
        const msg = reason === 'rating_change'
            ? '你的排位等级分已更新！是否希望在排行榜中显示你的成绩？（之后可随时切换显示或隐藏）'
            : '欢迎来到排行榜！是否希望在排行榜中显示自己？（之后可随时切换显示或隐藏）';

        let confirmed = false;
        if (typeof showAppConfirm === 'function') {
            confirmed = await showAppConfirm({
                title: '是否在排行榜中显示自己？',
                message: msg,
                confirmText: '显示在排行榜',
                cancelText: '暂不显示'
            });
        } else {
            confirmed = confirm(msg);
        }
        await setUserLeaderboardVisibility(Boolean(confirmed), { silent: false });
    } finally {
        _leaderboardPromptInFlight = false;
    }
}
window.maybePromptLeaderboardOptIn = maybePromptLeaderboardOptIn;

function updateLeaderboardSourceHeaderUI() {
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
    const canViewOfficial = !isOffline && (toyNoSb || isInToyLeaderboardEnv());
    const canShowSourceTabs = canViewOfficial && !toyNoSb;
    const sourceTabsRow = document.getElementById('lb-source-tabs') || document.querySelector('#view-leaderboard .lb-source-tabs');
    const offTab = document.getElementById('tab-lb-source-official');
    const tpTab = document.getElementById('tab-lb-source-thirdparty');
    const offPanel = document.getElementById('lb-source-official-panel');
    const tpPanel = document.getElementById('lb-source-thirdparty-panel');

    if (toyNoSb) {
        leaderboardSource = 'official';
    } else if (!canShowSourceTabs && leaderboardSource !== 'thirdparty') {
        leaderboardSource = 'thirdparty';
    }

    if (sourceTabsRow) {
        sourceTabsRow.hidden = !canShowSourceTabs;
        sourceTabsRow.style.display = canShowSourceTabs ? 'inline-flex' : 'none';
    }

    if (offTab) {
        offTab.style.display = canShowSourceTabs ? 'inline-flex' : 'none';
        offTab.classList.add('is-official');
        offTab.classList.remove('is-locked');
        offTab.classList.toggle('active', leaderboardSource === 'official');
        offTab.setAttribute('aria-selected', leaderboardSource === 'official' ? 'true' : 'false');
    }
    if (tpTab) {
        tpTab.style.display = toyNoSb ? 'none' : '';
        tpTab.classList.toggle('active', leaderboardSource === 'thirdparty');
        tpTab.setAttribute('aria-selected', leaderboardSource === 'thirdparty' ? 'true' : 'false');
    }
    if (offPanel) {
        offPanel.hidden = toyNoSb ? false : (!canShowSourceTabs || leaderboardSource !== 'official');
    }
    if (tpPanel) {
        tpPanel.hidden = toyNoSb ? true : (canShowSourceTabs && leaderboardSource !== 'thirdparty');
    }
    updateLeaderboardVisibilityToggleUI();
}

function switchLeaderboardSource(source) {
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
    const canViewOfficial = !isOffline && (toyNoSb || isInToyLeaderboardEnv());
    const target = toyNoSb
        ? 'official'
        : ((isOffline || !canViewOfficial || source !== 'official') ? 'thirdparty' : 'official');
    leaderboardSource = target;
    updateLeaderboardSourceHeaderUI();

    if (target === 'official') {
        renderOfficialLeaderboardView();
    } else {
        switchLeaderboardTab(leaderboardActiveTab);
    }
}

function goBiliAuthFromLeaderboard() {
    if (typeof switchView === 'function') {
        switchView('view-auth');
    }
}

function openLeaderboardView(tab = 'level') {
    leaderboardPreviousView = (typeof currentView !== 'undefined' && currentView !== 'view-leaderboard') ? currentView : 'view-hub';
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    if (isOffline) {
        tab = 'level';
    }
    leaderboardActiveTab = (tab === 'wordle') ? 'wordle' : 'level';
    wordleLeaderboardDate = (new Date()).toISOString().slice(0, 10);

    // 在今日wordle中打开排行榜时暂停计时
    if (typeof stopDailyTimer === 'function' && typeof isDailyWordleMode !== 'undefined' && isDailyWordleMode) {
        stopDailyTimer();
    }

    // 只要在 Toy 环境内都可以查看官方排行榜（非官方授权用户不计入榜中，仅可查看榜单）；Toy 端移除 Supabase 第三方榜后强制展示官方榜
    const toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
    const canViewOfficial = !isOffline && (toyNoSb || isInToyLeaderboardEnv());

    if (toyNoSb || (canViewOfficial && tab !== 'wordle')) {
        leaderboardSource = 'official';
        officialLeaderboardSubTab = 'words';
    } else {
        leaderboardSource = 'thirdparty';
    }

    updateLeaderboardSourceHeaderUI();
    if (leaderboardSource === 'official') {
        renderOfficialLeaderboardView();
    } else {
        switchLeaderboardTab(leaderboardActiveTab);
    }

    if (typeof switchView === 'function') {
        switchView('view-leaderboard');
    }

    if (leaderboardSource === 'thirdparty') {
        setTimeout(() => {
            maybePromptLeaderboardOptIn('first_open');
        }, 320);
    }
}

function exitLeaderboardView() {
    if (typeof switchView === 'function') {
        switchView(leaderboardPreviousView || 'view-hub', { direction: 'back' });
    }
    // 退出排行榜返回正在进行的今日wordle时，恢复计时（若仍在等待点击开始/继续挑战则保持暂停）
    if (leaderboardPreviousView === 'view-riddle' && typeof isDailyWordleMode !== 'undefined' && isDailyWordleMode && typeof riddleState !== 'undefined' && !riddleState.gameOver && !(typeof isDailyWordleWaitingStart !== 'undefined' && isDailyWordleWaitingStart)) {
        if (typeof startDailyTimer === 'function') {
            startDailyTimer();
        }
    }
}

function switchLeaderboardTab(tab) {
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    if (isOffline) {
        tab = 'level';
    }
    leaderboardActiveTab = tab;
    const tabLevelBtn = document.getElementById('tab-lb-level');
    const tabWordleBtn = document.getElementById('tab-lb-wordle');
    const levelSection = document.getElementById('lb-level-section');
    const wordleSection = document.getElementById('lb-wordle-section');

    if (isOffline) {
        if (tabWordleBtn) tabWordleBtn.style.display = 'none';
        if (wordleSection) wordleSection.style.display = 'none';
    } else if (tabWordleBtn) {
        tabWordleBtn.style.display = '';
    }

    if (tabLevelBtn) {
        tabLevelBtn.classList.toggle('active', tab === 'level');
        tabLevelBtn.setAttribute('aria-selected', tab === 'level' ? 'true' : 'false');
    }
    if (tabWordleBtn) {
        tabWordleBtn.classList.toggle('active', tab === 'wordle');
        tabWordleBtn.setAttribute('aria-selected', tab === 'wordle' ? 'true' : 'false');
    }

    if (levelSection) levelSection.style.display = (tab === 'level') ? 'block' : 'none';
    if (wordleSection && !isOffline) wordleSection.style.display = (tab === 'wordle') ? 'block' : 'none';

    if (tab === 'level') {
        renderLevelLeaderboard();
    } else {
        renderWordleLeaderboard();
    }
}

const LEADERBOARD_BILI_BADGE_HTML = `<span class="bili-badge" style="display:inline-flex; align-items:center; gap:2px; font-size:0.68rem; font-weight:700; color:#fff; background:linear-gradient(135deg, #fb7299, #ff85ad); padding:1px 5px; border-radius:8px; line-height:1.2; flex-shrink:0;"><svg style="width:10px; height:10px; fill:currentColor;" viewBox="0 0 24 24"><path d="M17.813 4.653h.854c1.51 0 2.733 1.224 2.733 2.734v10.36c0 1.51-1.223 2.734-2.733 2.734H5.333C3.823 20.48 2.6 19.257 2.6 17.747V7.387c0-1.51 1.223-2.734 2.733-2.734h.854L4.35 2.816a.8.8 0 1 1 1.132-1.132L8.27 4.47h7.46l2.788-2.786a.8.8 0 1 1 1.132 1.132l-1.837 1.837zM5.333 6.253a1.133 1.133 0 0 0-1.133 1.134v10.36c0 .626.507 1.134 1.133 1.134h13.334c.626 0 1.133-.508 1.133-1.134V7.387c0-.626-.507-1.134-1.133-1.134H5.333zm3.2 4.267c.59 0 1.067.477 1.067 1.067v2.133a1.067 1.067 0 1 1-2.134 0v-2.133c0-.59.478-1.067 1.067-1.067zm6.934 0c.59 0 1.066.477 1.066 1.067v2.133a1.067 1.067 0 1 1-2.133 0v-2.133c0-.59.477-1.067 1.067-1.067z"/></svg>B站</span>`;
let cachedBiliUsernamesSet = new Set();

// ----------------- 等级榜控制器 -----------------
async function renderLevelLeaderboard() {
    const listContainer = document.getElementById('lb-level-list');
    const myRankBanner = document.getElementById('lb-level-my-rank');
    if (!listContainer) return;

    // 离线模式专属逻辑：不与服务器通讯，仅读取并展示本地账号排行榜
    if (typeof isOfflineMode === 'function' && isOfflineMode()) {
        const currUser = typeof currentUser !== 'undefined' ? currentUser : '';
        let localAccounts = typeof getLocalAccounts === 'function' ? getLocalAccounts() : [];
        if (localAccounts.length === 0 && currUser) {
            localAccounts.push({
                username: currUser,
                displayName: typeof getCurrentAccountDisplayName === 'function' ? getCurrentAccountDisplayName() : currUser,
                initialRank: 1,
                createdAt: Date.now()
            });
        }

        const userScores = localAccounts.map(acc => {
            const username = acc.username || acc.id || '本地玩家';
            const displayName = acc.displayName || username;
            let rank = acc.initialRank || 1;
            let rating = (rank - 1) * 100;
            if (typeof LevelManager !== 'undefined') {
                const rData = LevelManager.getUserRankData(username);
                if (rData && (rData.rating > 0 || rData.rank > 1)) {
                    rating = rData.rating || 0;
                    rank = LevelManager.getRankFromRating(rating);
                } else if (acc.initialRank) {
                    rank = acc.initialRank;
                    rating = (rank - 1) * 100;
                }
            }
            return {
                username: username,
                displayName: displayName,
                avatar: acc.avatar || '',
                rank: rank,
                rating: rating,
                isBili: false,
                isLocal: true,
                isMe: (username === currUser)
            };
        });

        userScores.sort((a, b) => {
            if (b.rating !== a.rating) return b.rating - a.rating;
            return b.rank - a.rank;
        });

        if (userScores.length === 0) {
            listContainer.innerHTML = `
                <div style="text-align:center; padding:36px; color:var(--md-sys-color-outline);">
                    <span class="material-symbols-rounded" style="font-size:36px; opacity:0.4;">military_tech</span>
                    <p style="margin-top:8px;">暂无本地账号数据</p>
                </div>
            `;
            if (myRankBanner) myRankBanner.style.display = 'none';
            return;
        }

        // 渲染“我的排名”横幅（本地模式）
        const myIndex = userScores.findIndex(u => u.isMe);
        if (myRankBanner) {
            myRankBanner.className = '';
            if (myIndex >= 0) {
                const myData = userScores[myIndex];
                myRankBanner.style.display = 'flex';
                myRankBanner.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-radius:18px; background:#e0f2fe; color:#0369a1; margin-bottom:14px;';
                myRankBanner.innerHTML = `
                    <div style="display:flex; align-items:center; gap:14px;">
                        <div style="width:38px; height:38px; border-radius:50%; background:#0284c7; color:white; font-weight:800; display:flex; align-items:center; justify-content:center; font-size:1.05rem; flex-shrink:0;">
                            #${myIndex + 1}
                        </div>
                        <div>
                            <div style="font-weight:700; font-size:1rem; color:#0f172a;">本地段位排行</div>
                            <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">
                                <span>${escapeHtml(myData.displayName || myData.username)}</span>
                                <span style="font-size:0.72rem; background:#dbeafe; color:#0284c7; padding:1px 6px; border-radius:4px; margin-left:4px;">本地账号</span>
                            </div>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                        <span style="font-size:1.05rem; font-weight:800; color:#0369a1;">${myData.rank}段   ${myData.rating}分</span>
                    </div>
                `;
            } else {
                myRankBanner.style.display = 'none';
            }
        }

        // 渲染本地账号列表
        listContainer.innerHTML = userScores.map((u, idx) => {
            const rank = idx + 1;
            let rankBadge = '';
            if (rank === 1) {
                rankBadge = `<span class="material-symbols-rounded" style="color:#eab308; font-size:26px;">workspace_premium</span>`;
            } else if (rank === 2) {
                rankBadge = `<span class="material-symbols-rounded" style="color:#94a3b8; font-size:26px;">workspace_premium</span>`;
            } else if (rank === 3) {
                rankBadge = `<span class="material-symbols-rounded" style="color:#d97706; font-size:26px;">workspace_premium</span>`;
            } else {
                rankBadge = `<span style="font-weight:800; font-size:0.95rem; color:#64748b; width:26px; text-align:center;">${rank}</span>`;
            }

            return `
                <div class="lb-user-row ${u.isMe ? 'is-me' : ''}" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 18px; border-radius:16px; margin-bottom:10px; background:#f8fafc; border:${u.isMe ? '1.5px solid #0284c7' : '1px solid #e2e8f0'}; transition:all 0.2s ease;">
                    <div style="display:flex; align-items:center; gap:14px; min-width:0; flex:1;">
                        <div style="width:28px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                            ${rankBadge}
                        </div>
                        <div style="position:relative; width:42px; height:42px; border-radius:50%; overflow:hidden; background:#e2e8f0; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                            <span class="material-symbols-rounded" style="font-size:24px; color:#94a3b8;">person</span>
                        </div>
                        <div style="min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; gap:6px;">
                                <span style="font-weight:700; font-size:1.02rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a;">${escapeHtml(u.displayName || u.username)}</span>
                                <span style="font-size:0.7rem; background:#f1f5f9; color:#64748b; padding:1px 5px; border-radius:4px;">本地</span>
                                ${u.isMe ? `<span style="font-size:0.72rem; background:#dbeafe; color:#0284c7; padding:1px 7px; border-radius:9999px; font-weight:700;">我</span>` : ''}
                            </div>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; flex-shrink:0;">
                        <span style="font-size:1.05rem; font-weight:800; color:#0f172a;">${u.rank}段   ${u.rating}分</span>
                    </div>
                </div>
            `;
        }).join('');
        return;
    }

    updateLeaderboardVisibilityToggleUI();

    listContainer.innerHTML = `
        <div style="text-align:center; padding:36px 12px; color:var(--md-sys-color-outline);">
            <span class="material-symbols-rounded rotating" style="font-size:32px;">sync</span>
            <p style="margin-top:8px; font-size:0.9rem;">正在获取榜单...</p>
        </div>
    `;

    let accounts = [];

    // 1. 从 Supabase 拉取已注册云端账号
    try {
        if (!(typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) && typeof sbClient !== 'undefined' && sbClient) {
            let queryRes = await sbClient
                .from('user_accounts')
                .select('username, avatar_url, level, user_data, updated_at, show_on_leaderboard')
                .limit(100);
            if (queryRes.error && queryRes.error.message && queryRes.error.message.includes('show_on_leaderboard')) {
                queryRes = await sbClient
                    .from('user_accounts')
                    .select('username, avatar_url, level, user_data, updated_at')
                    .limit(100);
            }
            if (!queryRes.error && Array.isArray(queryRes.data)) {
                accounts = queryRes.data;
                queryRes.data.forEach(acc => {
                    const ud = acc.user_data || {};
                    if (ud.account_type === 'bilibili' || ud.isBili === true || acc.account_type === 'bilibili') {
                        cachedBiliUsernamesSet.add(acc.username);
                    }
                });
            }
        }
    } catch (e) {
        console.warn('[Leaderboard] Failed to fetch accounts from Supabase:', e);
    }

    // 2. 过滤隐藏不上榜账号，并在允许上榜时补充本地当前用户
    const currUser = typeof currentUser !== 'undefined' ? currentUser : '';
    const isCurrBili = (typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili)) || false;
    if (isCurrBili && currUser) {
        cachedBiliUsernamesSet.add(currUser);
    }
    const isCurrOnline = isOnlineLoggedInLeaderboardUser(currUser);
    const isCurrVisible = !isCurrOnline || (getLeaderboardVisibilityPref(currUser).showOnLeaderboard !== false);

    accounts = accounts.filter(acc => isAccountVisibleOnLeaderboard(acc, currUser));

    const hasCurrent = accounts.some(a => a.username === currUser);
    if (isCurrVisible && !hasCurrent && currUser && !currUser.startsWith('游客')) {
        let currAvatar = (typeof getUserAvatar === 'function') ? getUserAvatar(currUser) : '';
        let currLevelData = (typeof LevelManager !== 'undefined') ? LevelManager.getLevelData(currUser) : null;
        accounts.push({
            username: currUser,
            avatar_url: currAvatar,
            level: currLevelData ? currLevelData.level : 1,
            show_on_leaderboard: true,
            user_data: {
                levelData: currLevelData ? { level: currLevelData.level, score: currLevelData.score } : null,
                account_type: isCurrBili ? 'bilibili' : 'cloud',
                isBili: isCurrBili,
                show_on_leaderboard: true
            }
        });
    }

    // 3. 计算所有玩家段位和等级分数据并排序
    const userScores = accounts.map(acc => {
        let rank = 1;
        let rating = 0;

        if (acc.username === currUser && typeof LevelManager !== 'undefined') {
            const rData = LevelManager.getUserRankData(currUser);
            rank = rData.rank || 1;
            rating = rData.rating || 0;
        } else if (acc.user_data && acc.user_data.rank_data) {
            rank = acc.user_data.rank_data.rank || acc.level || 1;
            rating = acc.user_data.rank_data.rating || 0;
        } else if (acc.user_data && acc.user_data.levelData) {
            rank = acc.user_data.levelData.level || acc.level || 1;
            rating = acc.user_data.levelData.score || 0;
        } else if (acc.level) {
            rank = acc.level || 1;
            if (acc.user_data && typeof acc.user_data.score === 'number') {
                rating = acc.user_data.score;
            }
        }

        rating = Math.max(0, parseInt(rating) || 0);
        // 如果旧数据中 rank > 1 但 rating <= 100，自动平滑迁移为连续等级分
        if (rank > 1 && rating <= 100) {
            rating = (rank - 1) * 100 + rating;
        }
        // 等级分无上限，达到9段后继续增加
        if (typeof LevelManager !== 'undefined') {
            rank = LevelManager.getRankFromRating(rating);
        } else {
            rank = Math.min(9, Math.max(1, Math.ceil(rating / 100)));
        }

        const uData = acc.user_data || {};
        const isBili = Boolean(
            acc.isBili ||
            uData.account_type === 'bilibili' ||
            uData.isBili === true ||
            acc.account_type === 'bilibili' ||
            cachedBiliUsernamesSet.has(acc.username) ||
            (acc.username === currUser && isCurrBili)
        );

        return {
            username: acc.username,
            avatar: acc.avatar_url || '',
            rank,
            rating,
            isBili,
            isMe: acc.username === currUser
        };
    });

    // 降序排序：按总等级分排序 (到达9段后无上限，越高排名越前)
    userScores.sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.rank - a.rank;
    });

    // 渲染“我的排名”横幅（展示段位与当前账号状态）
    const myIndex = userScores.findIndex(u => u.isMe);
    if (myRankBanner) {
        if (isCurrOnline && !isCurrVisible) {
            const myRankData = (typeof LevelManager !== 'undefined') ? LevelManager.getUserRankData(currUser) : { rank: 1, rating: 0 };
            const myRating = Math.max(0, parseInt(myRankData.rating) || 0);
            const myRank = (typeof LevelManager !== 'undefined') ? LevelManager.getRankFromRating(myRating) : (myRankData.rank || 1);
            myRankBanner.className = 'lb-visibility-banner';
            myRankBanner.style.cssText = '';
            myRankBanner.style.display = 'flex';
            myRankBanner.innerHTML = `
                <div class="lb-visibility-banner-info">
                    <span class="material-symbols-rounded" style="font-size:22px; color:#64748b; flex-shrink:0;" aria-hidden="true">visibility_off</span>
                    <div class="lb-visibility-banner-text">
                        <div class="lb-visibility-banner-title">当前未在排行榜中显示</div>
                        <div class="lb-visibility-banner-sub">${escapeHtml(currUser)} · ${myRank}段 ${myRating}分</div>
                    </div>
                </div>
                <button type="button" class="btn btn-filled btn-sm lb-visibility-show-btn lb-visibility-action-btn" data-visibility-target="show" onclick="setUserLeaderboardVisibility(true)">
                    <span class="lb-vis-btn-text">显示自己</span>
                </button>
            `;
        } else if (myIndex >= 0 && !currUser.startsWith('游客')) {
            const myData = userScores[myIndex];
            myRankBanner.className = '';
            myRankBanner.style.display = 'flex';
            myRankBanner.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:12px; padding:14px 18px; border-radius:18px; background:#e0f2fe; color:#0369a1; margin-bottom:14px;';
            myRankBanner.innerHTML = `
                <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
                    <div style="width:38px; height:38px; border-radius:50%; background:#0284c7; color:white; font-weight:800; display:flex; align-items:center; justify-content:center; font-size:1.05rem; flex-shrink:0;">
                        #${myIndex + 1}
                    </div>
                    <div style="min-width:0;">
                        <div style="font-weight:700; font-size:1rem; color:#0f172a;">我的当前排名</div>
                        <div style="display:flex; align-items:center; gap:6px; font-size:0.82rem; color:#64748b; margin-top:2px; min-width:0;">
                            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(currUser)}</span>
                            ${myData.isBili ? LEADERBOARD_BILI_BADGE_HTML : ''}
                        </div>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:5px; flex-shrink:0;">
                    <span style="font-size:1.02rem; font-weight:800; color:#0369a1; white-space:nowrap;">${myData.rank}段   ${myData.rating}分</span>
                    ${isCurrOnline ? `
                        <button type="button" class="lb-visibility-inline-hide-btn lb-visibility-action-btn" data-visibility-target="hide" onclick="setUserLeaderboardVisibility(false)" title="点击在排行榜中隐藏自己">
                            <span class="material-symbols-rounded" style="font-size:13px;" aria-hidden="true">visibility_off</span>
                            <span class="lb-vis-btn-text">隐藏自己</span>
                        </button>
                    ` : ''}
                </div>
            `;
        } else {
            myRankBanner.className = '';
            myRankBanner.style.display = 'flex';
            myRankBanner.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-radius:18px; background:#f1f5f9; color:#475569; margin-bottom:14px;';
            myRankBanner.innerHTML = `
                <div style="display:flex; align-items:center; gap:8px; font-size:0.88rem;">
                    <span class="material-symbols-rounded" style="font-size:20px; color:#0284c7;">info</span>
                    <span>当前为游客模式，请先登录</span>
                </div>
                <button type="button" class="btn btn-filled btn-sm" onclick="switchView('view-auth')" style="border-radius:9999px;">去登录</button>
            `;
        }
        updateLeaderboardVisibilityToggleUI();
    }

    if (userScores.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align:center; padding:36px; color:var(--md-sys-color-outline);">
                <span class="material-symbols-rounded" style="font-size:36px; opacity:0.4;">military_tech</span>
                <p style="margin-top:8px;">暂无等级排行数据</p>
            </div>
        `;
        return;
    }

    // 仅列出全服前 10 名
    const top10 = userScores.slice(0, 10);

    // 渲染排行榜列表（展示段位和实际等级分，无100分上限）
    listContainer.innerHTML = top10.map((u, idx) => {
        const rank = idx + 1;
        let rankBadge = '';
        if (rank === 1) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#eab308; font-size:26px;">workspace_premium</span>`;
        } else if (rank === 2) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#94a3b8; font-size:26px;">workspace_premium</span>`;
        } else if (rank === 3) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#d97706; font-size:26px;">workspace_premium</span>`;
        } else {
            rankBadge = `<span style="font-weight:800; font-size:0.95rem; color:#64748b; width:26px; text-align:center;">${rank}</span>`;
        }

        let avatarSrc = u.avatar || (typeof getUserAvatar === 'function' ? getUserAvatar(u.username) : '');
        if (avatarSrc && avatarSrc.startsWith('//')) avatarSrc = 'https:' + avatarSrc;

        return `
            <div class="lb-user-row ${u.isMe ? 'is-me' : ''}" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 18px; border-radius:16px; margin-bottom:10px; background:#f8fafc; border:${u.isMe ? '1.5px solid #0284c7' : '1px solid #e2e8f0'}; transition:all 0.2s ease;">
                <div style="display:flex; align-items:center; gap:14px; min-width:0; flex:1;">
                    <div style="width:28px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                        ${rankBadge}
                    </div>
                    <div style="position:relative; width:42px; height:42px; border-radius:50%; overflow:hidden; background:#e2e8f0; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                        <span class="material-symbols-rounded" style="font-size:24px; color:#94a3b8;">person</span>
                        ${avatarSrc ? `<img src="${escapeHtml(avatarSrc)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';" style="position:absolute; width:100%; height:100%; object-fit:cover;">` : ''}
                    </div>
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-weight:700; font-size:1.02rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a;">${escapeHtml(u.username)}</span>
                            ${u.isBili ? LEADERBOARD_BILI_BADGE_HTML : ''}
                            ${u.isMe ? `<span style="font-size:0.72rem; background:#dbeafe; color:#0284c7; padding:1px 7px; border-radius:9999px; font-weight:700;">我</span>` : ''}
                        </div>
                    </div>
                </div>
                <div style="display:flex; align-items:center; flex-shrink:0;">
                    <span style="font-size:1.05rem; font-weight:800; color:#0f172a;">${u.rank}段   ${u.rating}分</span>
                </div>
            </div>
        `;
    }).join('');
}

// ----------------- Wordle 榜控制器 -----------------
function renderWordleSevenDaysPicker() {
    const container = document.getElementById('lb-wordle-days-chips');
    if (!container) return;

    const days = [];
    const today = new Date();
    // 过去 6 天至今天，共 7 天
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(today.getDate() - i);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}-${mm}-${dd}`;
        const dayNumber = d.getDate();
        days.push({ dateStr, dayNumber, isToday: i === 0 });
    }

    container.innerHTML = days.map(item => {
        const isSelected = (item.dateStr === wordleLeaderboardDate);
        return `<button type="button" class="lb-day-circle-btn ${isSelected ? 'active' : ''}" onclick="selectWordleLeaderboardDate('${item.dateStr}')" title="${item.dateStr}${item.isToday ? ' (今日)' : ''}"><span class="lb-day-label">${item.isToday ? '今' : item.dayNumber}</span></button>`;
    }).join('');
}

function selectWordleLeaderboardDate(dateStr) {
    const todayStr = (new Date()).toISOString().slice(0, 10);
    if (dateStr > todayStr) return;
    wordleLeaderboardDate = dateStr;
    renderWordleLeaderboard();
}
window.selectWordleLeaderboardDate = selectWordleLeaderboardDate;

function shiftWordleLeaderboardDate(delta) {
    const todayStr = (new Date()).toISOString().slice(0, 10);
    const cur = new Date(wordleLeaderboardDate);
    cur.setDate(cur.getDate() + delta);
    const targetDate = cur.toISOString().slice(0, 10);

    // 禁止查看未来的榜单和单词
    if (targetDate > todayStr) {
        if (typeof showToast === 'function') {
            showToast('未来日期的挑战尚未开启，无法查看');
        }
        return;
    }
    wordleLeaderboardDate = targetDate;
    renderWordleLeaderboard();
}

function resetWordleLeaderboardDate() {
    wordleLeaderboardDate = (new Date()).toISOString().slice(0, 10);
    renderWordleLeaderboard();
}

function toggleWordleSortDropdown(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('menu-lb-wordle-sort');
    if (!menu) return;
    const isHidden = menu.style.display === 'none' || !menu.style.display;
    if (isHidden) {
        updateWordleSortDropdownUI();
        menu.style.display = 'flex';
        menu.classList.add('open');
    } else {
        menu.style.display = 'none';
        menu.classList.remove('open');
    }
}

function chooseWordleLeaderboardSort(sortType) {
    const menu = document.getElementById('menu-lb-wordle-sort');
    if (menu) {
        menu.style.display = 'none';
        menu.classList.remove('open');
    }
    setWordleLeaderboardSort(sortType);
}

function updateWordleSortDropdownUI() {
    const labelEl = document.getElementById('lb-wordle-sort-label');
    if (labelEl) {
        labelEl.innerText = wordleLeaderboardSort === 'attempts' ? '按次数最少' : '按用时最快';
    }
    const optTime = document.getElementById('opt-wordle-sort-time');
    const optAttempts = document.getElementById('opt-wordle-sort-attempts');
    if (optTime) {
        const isTime = wordleLeaderboardSort === 'time';
        optTime.className = `md3-custom-select-option ${isTime ? 'selected' : ''}`;
        optTime.innerHTML = `<span>按用时最快</span>${isTime ? '<span class="material-symbols-rounded" style="font-size:16px;">check</span>' : ''}`;
    }
    if (optAttempts) {
        const isAtt = wordleLeaderboardSort === 'attempts';
        optAttempts.className = `md3-custom-select-option ${isAtt ? 'selected' : ''}`;
        optAttempts.innerHTML = `<span>按次数最少</span>${isAtt ? '<span class="material-symbols-rounded" style="font-size:16px;">check</span>' : ''}`;
    }
}

function setWordleLeaderboardSort(sortType) {
    wordleLeaderboardSort = sortType;
    const sortSelect = document.getElementById('select-lb-wordle-sort');
    if (sortSelect && sortSelect.value !== sortType) {
        sortSelect.value = sortType;
    }
    updateWordleSortDropdownUI();
    renderWordleLeaderboard();
}

function checkUserFinishedWordleForDate(dateStr, currUser) {
    if (!currUser) return false;
    // 1. 本地当日专属进度
    try {
        const k = `vocab_daily_wordle_${currUser}_${dateStr}`;
        const raw = SafeStorage.getItem(k) || localStorage.getItem(k);
        if (raw) {
            const p = JSON.parse(raw);
            if (p && (p.gameOver || p.isWon)) return true;
        }
    } catch (e) { }

    // 2. 本地历史记录
    try {
        const histKey = `vocab_wordle_history_${currUser}`;
        const rawHist = SafeStorage.getItem(histKey) || localStorage.getItem(histKey);
        if (rawHist) {
            const h = JSON.parse(rawHist);
            if (h && h[dateStr]) return true;
        }
    } catch (e) { }

    // 3. 当前运行中的 riddleState 判定
    if (typeof isDailyWordleMode !== 'undefined' && isDailyWordleMode && typeof riddleState !== 'undefined' && riddleState) {
        const todayStr = (new Date()).toISOString().slice(0, 10);
        if (dateStr === todayStr && riddleState.gameOver) return true;
    }

    return false;
}

async function renderWordleLeaderboard() {
    const listContainer = document.getElementById('lb-wordle-list');
    const wordCard = document.getElementById('lb-wordle-word-card');

    const todayStr = (new Date()).toISOString().slice(0, 10);
    // 强制限制无法超过今天
    if (wordleLeaderboardDate > todayStr) {
        wordleLeaderboardDate = todayStr;
    }
    const isToday = wordleLeaderboardDate === todayStr;

    // 渲染最近 7 天快捷圆圈选择器
    renderWordleSevenDaysPicker();
    updateWordleSortDropdownUI();
    const sortSelect = document.getElementById('select-lb-wordle-sort');
    if (sortSelect) sortSelect.value = wordleLeaderboardSort;

    const currUser = typeof currentUser !== 'undefined' ? currentUser : '';
    const isCurrOnline = isOnlineLoggedInLeaderboardUser(currUser);
    const isCurrVisible = !isCurrOnline || (getLeaderboardVisibilityPref(currUser).showOnLeaderboard !== false);
    const wordleVisBanner = document.getElementById('lb-wordle-visibility-banner');
    if (wordleVisBanner) {
        if (isCurrOnline && !isCurrVisible) {
            wordleVisBanner.className = 'lb-visibility-banner';
            wordleVisBanner.style.display = 'flex';
            wordleVisBanner.innerHTML = `
                <div class="lb-visibility-banner-info">
                    <span class="material-symbols-rounded" style="font-size:22px; color:#64748b; flex-shrink:0;" aria-hidden="true">visibility_off</span>
                    <div class="lb-visibility-banner-text">
                        <div class="lb-visibility-banner-title">当前未在排行榜中显示</div>
                        <div class="lb-visibility-banner-sub">${escapeHtml(currUser)}</div>
                    </div>
                </div>
                <button type="button" class="btn btn-filled btn-sm lb-visibility-show-btn lb-visibility-action-btn" data-visibility-target="show" onclick="setUserLeaderboardVisibility(true)">
                    <span class="lb-vis-btn-text">显示自己</span>
                </button>
            `;
        } else {
            wordleVisBanner.style.display = 'none';
            wordleVisBanner.innerHTML = '';
        }
    }
    updateLeaderboardVisibilityToggleUI();
    const hasCompletedWordle = !isToday || checkUserFinishedWordleForDate(todayStr, currUser);

    // 1. 渲染今日/历史单词卡片 (通关后或历史日期直接展示该词及释义)
    if (wordCard) {
        if (!hasCompletedWordle) {
            wordCard.innerHTML = `
                <div style="background:var(--md-sys-color-surface-container-low, #f8fafc); border:1px solid var(--md-sys-color-outline-variant, #e2e8f0); border-radius:16px; padding:12px 18px; display:flex; align-items:center; gap:10px; font-size:0.86rem; color:var(--md-sys-color-outline, #64748b);">
                    <span class="material-symbols-rounded" style="font-size:20px; color:var(--md-sys-color-primary, #0284c7);">lock</span>
                    <span>通关或挑战结束后可查看今日词汇</span>
                </div>
            `;
        } else {
            wordCard.innerHTML = `
                <div style="background:var(--md-sys-color-surface-container-low, #f8fafc); border:1px solid var(--md-sys-color-outline-variant, #e2e8f0); border-radius:16px; padding:12px 18px; display:flex; align-items:center; gap:8px; color:var(--md-sys-color-outline);">
                    <span class="material-symbols-rounded rotating" style="font-size:18px;">sync</span>
                    <span style="font-size:0.85rem;">正在查询词汇...</span>
                </div>
            `;
            try {
                const targetWordObj = (typeof getDailyWordForDate === 'function') 
                    ? await getDailyWordForDate(wordleLeaderboardDate) 
                    : null;
                if (targetWordObj && targetWordObj.word) {
                    const lowerWord = targetWordObj.word.toLowerCase();
                    const badgeText = '已揭晓';
                    wordCard.innerHTML = `
                        <div style="background:var(--md-sys-color-surface-container-low, #f8fafc); border:1px solid var(--md-sys-color-outline-variant, #e2e8f0); border-radius:16px; padding:14px 18px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
                            <div style="min-width:0; flex:1;">
                                <div style="font-size:0.75rem; font-weight:700; color:var(--md-sys-color-outline, #64748b); letter-spacing:0.5px; margin-bottom:4px;">${isToday ? '今日挑战单词' : '该日挑战单词'}</div>
                                <div style="display:flex; align-items:baseline; flex-wrap:wrap; gap:10px;">
                                    <span style="font-size:1.25rem; font-weight:800; color:var(--md-sys-color-primary, #0284c7); letter-spacing:0.5px; text-transform:lowercase; font-family:var(--md-sys-typescale-body-font, inherit);">${escapeHtml(lowerWord)}</span>
                                    <span style="font-size:0.86rem; color:var(--md-sys-color-on-surface-variant, #475569);">${escapeHtml(targetWordObj.meaning || '')}</span>
                                </div>
                            </div>
                            <span class="badge" style="background:#e0f2fe; color:#0369a1; font-size:0.75rem; font-weight:700; padding:4px 12px; border-radius:9999px; flex-shrink:0;">${badgeText}</span>
                        </div>
                    `;
                } else {
                    wordCard.innerHTML = '';
                }
            } catch (e) {
                wordCard.innerHTML = '';
            }
        }
    }

    if (!listContainer) return;

    listContainer.innerHTML = `
        <div style="text-align:center; padding:36px 12px; color:var(--md-sys-color-outline);">
            <span class="material-symbols-rounded rotating" style="font-size:32px;">sync</span>
            <p style="margin-top:8px; font-size:0.9rem;">正在加载 ${wordleLeaderboardDate} 榜单...</p>
        </div>
    `;

    const records = [];

    // 2. 优先从 Supabase 专用表 daily_wordle_records 查询
    try {
        if (!(typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) && typeof sbClient !== 'undefined' && sbClient) {
            let cloudRecs = null;
            let recErr = null;

            // 优先尝试查询包含 avatar_url，若表尚未新增该列则回退基础字段
            const resWithAvatar = await sbClient
                .from('daily_wordle_records')
                .select('username, avatar_url, is_won, attempts, time_spent, created_at')
                .eq('date', wordleLeaderboardDate)
                .eq('is_won', true);

            if (!resWithAvatar.error) {
                cloudRecs = resWithAvatar.data;
            } else {
                const resBasic = await sbClient
                    .from('daily_wordle_records')
                    .select('username, is_won, attempts, time_spent, created_at')
                    .eq('date', wordleLeaderboardDate)
                    .eq('is_won', true);
                cloudRecs = resBasic.data;
                recErr = resBasic.error;
            }

            if (!recErr && Array.isArray(cloudRecs) && cloudRecs.length > 0) {
                // 批量从 user_accounts 表查询用户头像及上榜设置
                const usernamesNeeded = [...new Set(cloudRecs.map(r => r.username).filter(Boolean))];
                const avatarMap = {};
                const visibilityMap = {};
                if (usernamesNeeded.length > 0) {
                    try {
                        let userRowsRes = await sbClient
                            .from('user_accounts')
                            .select('username, avatar_url, show_on_leaderboard, user_data')
                            .in('username', usernamesNeeded);
                        if (userRowsRes.error && userRowsRes.error.message && userRowsRes.error.message.includes('show_on_leaderboard')) {
                            userRowsRes = await sbClient
                                .from('user_accounts')
                                .select('username, avatar_url, user_data')
                                .in('username', usernamesNeeded);
                        }
                        if (Array.isArray(userRowsRes.data)) {
                            userRowsRes.data.forEach(u => {
                                if (u && u.username) {
                                    if (u.avatar_url) avatarMap[u.username] = u.avatar_url;
                                    visibilityMap[u.username] = isAccountVisibleOnLeaderboard(u, currUser);
                                }
                            });
                        }
                    } catch (e) {
                        console.warn('[Leaderboard] Failed to fetch user_accounts avatars:', e);
                    }
                }

                cloudRecs.forEach(r => {
                    if (visibilityMap[r.username] === false) return;
                    if (r.username === currUser && !isCurrVisible) return;
                    const avatarVal = r.avatar_url || avatarMap[r.username] || (typeof getUserAvatar === 'function' ? getUserAvatar(r.username) : '');
                    records.push({
                        username: r.username,
                        avatar: avatarVal,
                        attempts: r.attempts || 6,
                        timeSpent: r.time_spent || 60,
                        completedAt: r.created_at ? new Date(r.created_at).getTime() : 0,
                        isMe: r.username === currUser
                    });
                });
            } else {
                // 兼容：查询 user_accounts 中的 user_data.wordle
                let uRes = await sbClient
                    .from('user_accounts')
                    .select('username, avatar_url, show_on_leaderboard, user_data')
                    .limit(100);
                if (uRes.error && uRes.error.message && uRes.error.message.includes('show_on_leaderboard')) {
                    uRes = await sbClient
                        .from('user_accounts')
                        .select('username, avatar_url, user_data')
                        .limit(100);
                }
                if (!uRes.error && Array.isArray(uRes.data)) {
                    uRes.data.forEach(acc => {
                        if (!isAccountVisibleOnLeaderboard(acc, currUser)) return;
                        if (acc.user_data && acc.user_data.wordle && acc.user_data.wordle[wordleLeaderboardDate]) {
                            const rec = acc.user_data.wordle[wordleLeaderboardDate];
                            if (rec && rec.isWon) {
                                records.push({
                                    username: acc.username,
                                    avatar: acc.avatar_url || (typeof getUserAvatar === 'function' ? getUserAvatar(acc.username) : ''),
                                    attempts: rec.attempts || 6,
                                    timeSpent: rec.timeSpent || 60,
                                    completedAt: rec.timestamp || 0,
                                    isMe: acc.username === currUser
                                });
                            }
                        }
                    });
                }
            }
        }
    } catch (e) {
        console.warn('[Leaderboard] Wordle fetch failed:', e);
    }

    // 3. 本地用户记录合并（若本地已通关、允许上榜且列表未包含）
    if (isCurrVisible) {
        try {
            const rawLocal = localStorage.getItem(`vocab_wordle_history_${currUser}`);
            if (rawLocal) {
                const localHist = JSON.parse(rawLocal);
                const myDayRec = localHist[wordleLeaderboardDate];
                if (myDayRec && myDayRec.isWon) {
                    const existingIdx = records.findIndex(r => r.username === currUser);
                    const myAvatar = (typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.avatar)
                        ? currentUserProfile.avatar
                        : (typeof getUserAvatar === 'function' ? getUserAvatar(currUser) : '');
                    const item = {
                        username: currUser,
                        avatar: myAvatar,
                        attempts: myDayRec.attempts || 6,
                        timeSpent: myDayRec.timeSpent || 60,
                        completedAt: myDayRec.timestamp || 0,
                        isMe: true
                    };
                    if (existingIdx >= 0) {
                        records[existingIdx] = item;
                    } else {
                        records.push(item);
                    }
                }
            }
        } catch (e) { }
    }

    if (records.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align:center; padding:48px 16px; color:var(--md-sys-color-outline);">
                <span class="material-symbols-rounded" style="font-size:42px; opacity:0.35;">grid_view</span>
                <p style="margin-top:10px; font-size:0.95rem;">${wordleLeaderboardDate} 无玩家上榜</p>
                ${isToday ? `
                <button type="button" class="btn btn-filled btn-sm" onclick="startDailyWordleGame()" style="margin-top:12px; border-radius:9999px;">
                    <span class="material-symbols-rounded" style="font-size:16px;">play_arrow</span>
                    <span>立即挑战今日 Wordle</span>
                </button>
                ` : ''}
            </div>
        `;
        return;
    }

    // 4. 排序
    records.sort((a, b) => {
        if (wordleLeaderboardSort === 'time') {
            if (a.timeSpent !== b.timeSpent) return a.timeSpent - b.timeSpent;
            return a.attempts - b.attempts;
        } else {
            if (a.attempts !== b.attempts) return a.attempts - b.attempts;
            return a.timeSpent - b.timeSpent;
        }
    });

    // 5. 渲染排行榜用户行（完全去除“目标词”文字，显示名次、头像、用户名、X/6猜出、用时）
    listContainer.innerHTML = records.map((r, idx) => {
        const rank = idx + 1;
        let rankBadge = '';
        if (rank === 1) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#eab308; font-size:26px;">workspace_premium</span>`;
        } else if (rank === 2) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#94a3b8; font-size:26px;">workspace_premium</span>`;
        } else if (rank === 3) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#d97706; font-size:26px;">workspace_premium</span>`;
        } else {
            rankBadge = `<span style="font-weight:800; font-size:0.95rem; color:#64748b; width:26px; text-align:center;">${rank}</span>`;
        }

        const mins = Math.floor(r.timeSpent / 60);
        const secs = r.timeSpent % 60;
        const timeFormatted = mins > 0 ? `${mins}分${String(secs).padStart(2, '0')}秒` : `${secs}秒`;

        let avatarSrc = r.avatar || (typeof getUserAvatar === 'function' ? getUserAvatar(r.username) : '');
        if (avatarSrc && avatarSrc.startsWith('//')) avatarSrc = 'https:' + avatarSrc;

        const isBili = Boolean(
            r.isBili ||
            cachedBiliUsernamesSet.has(r.username) ||
            (r.username === currUser && typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili))
        );

        return `
            <div class="lb-user-row ${r.isMe ? 'is-me' : ''}" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 18px; border-radius:16px; margin-bottom:10px; background:#f8fafc; border:${r.isMe ? '1.5px solid #0284c7' : '1px solid #e2e8f0'}; transition:all 0.2s ease;">
                <div style="display:flex; align-items:center; gap:14px; min-width:0; flex:1;">
                    <div style="width:28px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                        ${rankBadge}
                    </div>
                    <div style="position:relative; width:42px; height:42px; border-radius:50%; overflow:hidden; background:#e2e8f0; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                        <span class="material-symbols-rounded" style="font-size:24px; color:#94a3b8;">person</span>
                        ${avatarSrc ? `<img src="${escapeHtml(avatarSrc)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';" style="position:absolute; width:100%; height:100%; object-fit:cover;">` : ''}
                    </div>
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-weight:700; font-size:1.02rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a;">${escapeHtml(r.username)}</span>
                            ${isBili ? LEADERBOARD_BILI_BADGE_HTML : ''}
                            ${r.isMe ? `<span style="font-size:0.72rem; background:#dbeafe; color:#0284c7; padding:1px 7px; border-radius:9999px; font-weight:700;">我</span>` : ''}
                        </div>
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                    <span class="badge" style="background:#e0f2fe; color:#0369a1; font-size:0.8rem; font-weight:700; padding:4px 10px; border-radius:9999px;">${r.attempts}次猜出</span>
                    <span style="font-size:0.9rem; font-weight:800; color:#0284c7;">${timeFormatted}</span>
                </div>
            </div>
        `;
    }).join('');
}

/* ==========================================================================
   B站官方排行榜管理器（Toy JS SDK 原生排行榜）
   - 查看权限：只要在 Toy 环境内均可查看官方排行榜
   - 上榜权限：仅 B站官方授权用户计入榜中并可同步成绩，非官方授权用户仅支持查看榜单
   - 榜位分配（1~5）：
       board 1: 排位段位总分榜（all / month / week）
       board 3: 刷词月榜（month，本月累计刷词数）
       board 4: 刷词周榜（week，本周累计刷词数）
       board 5: 刷词总榜（all，累计刷词总数）
   - 遵循频率限制最佳实践：结算时事件上报、去重防重复提交、本地缓存列表、手动刷新、307044 退避
   ========================================================================== */
const OFFICIAL_LEADERBOARD_BOARDS = {
    RANK: 1,
    MONTHLY_WORDS: 3,
    WEEKLY_WORDS: 4,
    TOTAL_WORDS: 5
};

const OFFICIAL_PERIOD_OPTIONS = {
    words: [
        { key: 'week', label: '周榜' },
        { key: 'month', label: '月榜' },
        { key: 'all', label: '总榜' }
    ],
    rank: [
        { key: 'all', label: '总榜' },
        { key: 'month', label: '月榜' },
        { key: 'week', label: '周榜' }
    ]
};

const OfficialLeaderboardManager = {
    BOARDS: OFFICIAL_LEADERBOARD_BOARDS,
    CACHE_TTL_MS: 60 * 1000,
    _readCache: {}, // `${board}:${period}` -> { list, mine, fetchedAt }
    _rateLimitUntil: 0,
    _backoffStep: 0,
    _isLoading: false,
    _isSyncing: false,
    _supportCache: {},

    canViewInEnv() {
        return isInToyLeaderboardEnv();
    },

    isBiliAuthorizedUser() {
        return isBiliAuthorizedLeaderboardUser();
    },

    async isAbilitySupported(name) {
        if (typeof window === 'undefined' || !window.toy || typeof window.toy[name] !== 'function') return false;
        if (Object.prototype.hasOwnProperty.call(this._supportCache, name)) {
            return this._supportCache[name];
        }
        try {
            if (typeof window.toy.isSupport === 'function') {
                const ok = Boolean(await window.toy.isSupport(name).catch(() => false));
                this._supportCache[name] = ok;
                return ok;
            }
            this._supportCache[name] = true;
            return true;
        } catch (e) {
            return false;
        }
    },

    _getDateKey() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    _getWeekKey() {
        const now = new Date();
        const day = now.getDay();
        const diff = day === 0 ? 6 : (day - 1);
        const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
        return `W_${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
    },

    _getMonthKey() {
        const now = new Date();
        return `M_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    },

    _getSubmittedMap() {
        const u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '';
        if (!u) return {};
        try {
            const raw = localStorage.getItem(`vocab_off_lb_sent_${u}`);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    },

    _saveSubmittedMap(map) {
        const u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '';
        if (!u) return;
        try {
            localStorage.setItem(`vocab_off_lb_sent_${u}`, JSON.stringify(map));
        } catch (e) { }
    },

    _invalidateBoardCache(board) {
        Object.keys(this._readCache).forEach(k => {
            if (k.startsWith(`${board}:`)) {
                delete this._readCache[k];
            }
        });
    },

    _handleRateLimit(err) {
        const isRL = Boolean(err && err.type === 'http_error' && Number(err.code) === 307044);
        if (isRL) {
            const delay = Math.min(30000, 3000 * Math.pow(2, this._backoffStep));
            this._backoffStep = Math.min(4, this._backoffStep + 1);
            this._rateLimitUntil = Date.now() + delay;
        }
        return isRL;
    },

    async submitScoreSafe(board, rawScore, dedupKey, options = {}) {
        // 严格门禁：只收集 B站授权用户的数据
        if (!this.isBiliAuthorizedUser()) {
            return { skipped: true, reason: 'not_bili_user' };
        }
        if (Date.now() < this._rateLimitUntil && !options.ignoreCooldown) {
            return { skipped: true, reason: 'rate_limit_cooldown' };
        }
        const ok = await this.isAbilitySupported('submitScore');
        if (!ok) {
            return { skipped: true, reason: 'unsupported' };
        }

        const score = Math.max(-16777216, Math.min(16777215, Math.round(Number(rawScore))));
        if (!Number.isFinite(score)) {
            return { skipped: true, reason: 'invalid_score' };
        }

        const sentMap = this._getSubmittedMap();
        if (!options.force && dedupKey && Object.prototype.hasOwnProperty.call(sentMap, dedupKey)) {
            const prevScore = Number(sentMap[dedupKey]);
            // SDK submitScore 只保留历史最高分：若未超过上次已上报值，跳过以节省全站共享配额
            if (Number.isFinite(prevScore) && score <= prevScore) {
                return { skipped: true, reason: 'not_improved', score: prevScore };
            }
        }

        try {
            const res = await window.toy.submitScore({ board, score });
            this._backoffStep = 0;
            if (dedupKey) {
                sentMap[dedupKey] = score;
                this._saveSubmittedMap(sentMap);
            }
            this._invalidateBoardCache(board);
            return { ok: true, score: (res && typeof res.score === 'number') ? res.score : score };
        } catch (err) {
            const isRL = this._handleRateLimit(err);
            console.warn(`[OfficialLeaderboard] submitScore(board=${board}) failed:`, err);
            return { ok: false, rateLimited: isRL, error: err };
        }
    },

    async submitRankRating(rating, options = {}) {
        if (!this.isBiliAuthorizedUser()) return { skipped: true };
        const val = Math.max(0, Math.round(Number(rating) || 0));
        if (val <= 0 && !options.allowZero) return { skipped: true };
        return this.submitScoreSafe(this.BOARDS.RANK, val, 'rank_all', options);
    },

    async syncStudyWordCounts(options = {}) {
        if (!this.isBiliAuthorizedUser()) return { skipped: true };
        if (typeof DailyStudyTracker === 'undefined') return { skipped: true };
        const weekCount = (typeof DailyStudyTracker.getCurrentWeekWordCount === 'function')
            ? DailyStudyTracker.getCurrentWeekWordCount()
            : 0;
        const monthCount = (typeof DailyStudyTracker.getCurrentMonthWordCount === 'function')
            ? DailyStudyTracker.getCurrentMonthWordCount()
            : 0;
        const totalCount = (typeof DailyStudyTracker.getTotalWordCount === 'function')
            ? DailyStudyTracker.getTotalWordCount()
            : 0;

        const results = {};
        if (weekCount > 0) {
            results.weekly = await this.submitScoreSafe(
                this.BOARDS.WEEKLY_WORDS,
                weekCount,
                `words_week_${this._getWeekKey()}`,
                options
            );
        }
        if (monthCount > 0 && !(results.weekly && results.weekly.rateLimited)) {
            results.monthly = await this.submitScoreSafe(
                this.BOARDS.MONTHLY_WORDS,
                monthCount,
                `words_month_${this._getMonthKey()}`,
                options
            );
        }
        if (totalCount > 0 && !(results.weekly && results.weekly.rateLimited) && !(results.monthly && results.monthly.rateLimited)) {
            results.total = await this.submitScoreSafe(
                this.BOARDS.TOTAL_WORDS,
                totalCount,
                'words_total_all',
                options
            );
        }
        return results;
    },

    async syncAllMyScores(showFeedback = false) {
        if (!this.isBiliAuthorizedUser()) {
            if (showFeedback && typeof showToast === 'function') {
                showToast('仅 B站官方授权用户可同步成绩上榜');
            }
            return false;
        }
        if (this._isSyncing) return false;
        this._isSyncing = true;

        const syncBtn = document.getElementById('btn-lb-official-sync');
        if (syncBtn) syncBtn.disabled = true;

        try {
            const u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '';
            let submittedAny = false;
            let hitRateLimit = false;

            // 1. 刷词周榜 / 月榜 / 总榜
            const rWords = await this.syncStudyWordCounts({ force: showFeedback });
            if (rWords) {
                if ((rWords.weekly && rWords.weekly.ok) || (rWords.monthly && rWords.monthly.ok) || (rWords.total && rWords.total.ok)) {
                    submittedAny = true;
                }
                if ((rWords.weekly && rWords.weekly.rateLimited) || (rWords.monthly && rWords.monthly.rateLimited) || (rWords.total && rWords.total.rateLimited)) {
                    hitRateLimit = true;
                }
            }

            // 2. 排位段位总分
            if (!hitRateLimit && typeof LevelManager !== 'undefined' && u) {
                const rankData = LevelManager.getUserRankData(u);
                if (rankData && rankData.rating > 0) {
                    const r1 = await this.submitRankRating(rankData.rating, { force: showFeedback });
                    if (r1 && r1.ok) submittedAny = true;
                    if (r1 && r1.rateLimited) hitRateLimit = true;
                }
            }

            if (showFeedback && typeof showToast === 'function') {
                if (hitRateLimit) {
                    showToast('同步请求较频繁，请稍后再试');
                } else if (submittedAny) {
                    showToast('已将最新成绩同步至官方排行榜！');
                    renderOfficialLeaderboardView(true);
                } else {
                    showToast('暂无新的更高成绩需要同步');
                }
            }
            return submittedAny;
        } finally {
            this._isSyncing = false;
            if (syncBtn) syncBtn.disabled = false;
        }
    },

    resolveActiveBoardAndPeriod() {
        const sub = (officialLeaderboardSubTab === 'rank') ? 'rank' : 'words';
        const period = officialLeaderboardPeriodMap[sub] || (sub === 'rank' ? 'all' : 'week');
        if (sub === 'rank') {
            return { board: this.BOARDS.RANK, period, subTab: 'rank' };
        }
        // 刷词周榜 -> board 4 (week)；刷词月榜 -> board 3 (month)；刷词总榜 -> board 5 (all)
        if (period === 'month') {
            return { board: this.BOARDS.MONTHLY_WORDS, period: 'month', subTab: 'words' };
        }
        if (period === 'all') {
            return { board: this.BOARDS.TOTAL_WORDS, period: 'all', subTab: 'words' };
        }
        return { board: this.BOARDS.WEEKLY_WORDS, period: 'week', subTab: 'words' };
    },

    async fetchBoardData(board, period, forceRefresh = false) {
        if (!this.canViewInEnv()) {
            return { blocked: true };
        }
        const isBiliAuth = this.isBiliAuthorizedUser();
        const cacheKey = `${board}:${period}:${isBiliAuth ? 'bili' : 'view'}`;
        const cached = this._readCache[cacheKey];
        if (!forceRefresh && cached && (Date.now() - cached.fetchedAt < this.CACHE_TTL_MS)) {
            return cached;
        }
        if (Date.now() < this._rateLimitUntil) {
            return { error: 'rate_limited', list: cached ? cached.list : [], mine: cached ? cached.mine : null };
        }

        const [canList, canMine] = await Promise.all([
            this.isAbilitySupported('getRankList'),
            isBiliAuth ? this.isAbilitySupported('getMyRank') : Promise.resolve(false)
        ]);
        if (!canList) {
            return { unsupported: true };
        }

        try {
            const [listRes, mineRes] = await Promise.all([
                window.toy.getRankList({ board, period, limit: 50 }),
                (isBiliAuth && canMine)
                    ? window.toy.getMyRank({ board, period }).catch(() => ({ ranked: false, rank: 0, score: 0 }))
                    : Promise.resolve({ ranked: false, rank: 0, score: 0 })
            ]);
            this._backoffStep = 0;
            const entry = {
                list: Array.isArray(listRes) ? listRes : [],
                mine: mineRes || { ranked: false, rank: 0, score: 0 },
                fetchedAt: Date.now()
            };
            this._readCache[cacheKey] = entry;
            return entry;
        } catch (err) {
            const isRL = this._handleRateLimit(err);
            return {
                error: isRL ? 'rate_limited' : 'fetch_failed',
                message: (err && err.message) ? err.message : '',
                list: cached ? cached.list : [],
                mine: cached ? cached.mine : null
            };
        }
    }
};

function formatOfficialScoreDisplay(subTab, period, score) {
    const num = Number(score) || 0;
    if (subTab === 'rank') {
        const tier = (typeof LevelManager !== 'undefined' && typeof LevelManager.getRankFromRating === 'function')
            ? LevelManager.getRankFromRating(num)
            : Math.min(9, Math.max(1, Math.ceil(num / 100) || 1));
        return `${tier}段 · ${num}分`;
    }
    return `${Math.max(0, Math.round(num))} 词`;
}

function renderOfficialPeriodChips() {
    const bar = document.getElementById('lb-official-period-bar');
    if (!bar) return;
    const opts = OFFICIAL_PERIOD_OPTIONS[officialLeaderboardSubTab] || [];
    const activePeriod = officialLeaderboardPeriodMap[officialLeaderboardSubTab] || (opts[0] && opts[0].key) || 'week';
    const buttonsHtml = opts.map(opt => {
        const isActive = opt.key === activePeriod;
        return `
            <button type="button" role="tab" class="settings-cat-tab ${isActive ? 'active' : ''}" aria-selected="${isActive ? 'true' : 'false'}" onclick="switchOfficialLeaderboardPeriod('${opt.key}')">
                ${escapeHtml(opt.label)}
            </button>
        `;
    }).join('');
    bar.innerHTML = `<div class="bc-type-tabs lb-official-period-tabs" role="tablist" aria-label="榜单周期">${buttonsHtml}</div>`;
}

function updateOfficialSubTabsUI() {
    if (!['words', 'rank'].includes(officialLeaderboardSubTab)) {
        officialLeaderboardSubTab = 'words';
    }
    const map = {
        words: document.getElementById('tab-lb-off-words'),
        rank: document.getElementById('tab-lb-off-rank')
    };
    Object.keys(map).forEach(k => {
        const btn = map[k];
        if (!btn) return;
        const active = (k === officialLeaderboardSubTab);
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const syncBtn = document.getElementById('btn-lb-official-sync');
    if (syncBtn) {
        syncBtn.style.display = OfficialLeaderboardManager.isBiliAuthorizedUser() ? 'inline-flex' : 'none';
    }
    renderOfficialPeriodChips();
}

function switchOfficialLeaderboardSubTab(subTab) {
    if (!['words', 'rank'].includes(subTab)) return;
    officialLeaderboardSubTab = subTab;
    updateOfficialSubTabsUI();
    renderOfficialLeaderboardView(false);
}

function switchOfficialLeaderboardPeriod(period) {
    officialLeaderboardPeriodMap[officialLeaderboardSubTab] = period;
    renderOfficialPeriodChips();
    renderOfficialLeaderboardView(false);
}

async function refreshOfficialLeaderboardManual() {
    await renderOfficialLeaderboardView(true);
}

async function syncMyOfficialLeaderboardScores(showFeedback = true) {
    return OfficialLeaderboardManager.syncAllMyScores(showFeedback);
}

async function renderOfficialLeaderboardView(forceRefresh = false) {
    const contentEl = document.getElementById('lb-official-content');
    const myRankEl = document.getElementById('lb-official-my-rank');
    const listEl = document.getElementById('lb-official-list');

    if (!OfficialLeaderboardManager.canViewInEnv()) {
        if (contentEl) contentEl.style.display = 'none';
        leaderboardSource = 'thirdparty';
        updateLeaderboardSourceHeaderUI();
        switchLeaderboardTab(leaderboardActiveTab);
        return;
    }

    const isBiliAuth = OfficialLeaderboardManager.isBiliAuthorizedUser();
    if (contentEl) contentEl.style.display = 'block';
    updateOfficialSubTabsUI();

    if (!listEl) return;
    const { board, period, subTab } = OfficialLeaderboardManager.resolveActiveBoardAndPeriod();

    listEl.innerHTML = `
        <div style="text-align:center; padding:36px; color:var(--md-sys-color-outline);">
            <span class="material-symbols-rounded rotating" style="font-size:32px; color:#fb7299;">sync</span>
            <p style="margin-top:8px; font-size:0.9rem;">正在加载 B站官方排行榜...</p>
        </div>
    `;
    if (myRankEl) myRankEl.style.display = 'none';

    const data = await OfficialLeaderboardManager.fetchBoardData(board, period, forceRefresh);

    // 异步返回后若用户已切走面板或切走子榜单，避免脏写
    const currentResolved = OfficialLeaderboardManager.resolveActiveBoardAndPeriod();
    if (leaderboardSource !== 'official' || currentResolved.board !== board || currentResolved.period !== period) {
        return;
    }

    if (data.unsupported) {
        listEl.innerHTML = `
            <div style="text-align:center; padding:36px 20px; color:var(--md-sys-color-outline);">
                <span class="material-symbols-rounded" style="font-size:40px; opacity:0.45;">cloud_off</span>
                <p style="margin-top:8px; font-weight:600;">当前环境暂不支持 B站官方排行榜接口</p>
                <p style="margin-top:4px; font-size:0.82rem;">请在 B站 App 或 B站 Toy 正式页面打开查看，或切换至第三方排行榜</p>
            </div>
        `;
        return;
    }

    if (data.error === 'rate_limited' && (!data.list || data.list.length === 0)) {
        listEl.innerHTML = `
            <div style="text-align:center; padding:36px 20px; color:var(--md-sys-color-outline);">
                <span class="material-symbols-rounded" style="font-size:40px; color:#f59e0b;">hourglass_top</span>
                <p style="margin-top:8px; font-weight:600;">官方榜单请求较频繁，请稍后再试</p>
            </div>
        `;
        return;
    }

    if (data.error && (!data.list || data.list.length === 0)) {
        listEl.innerHTML = `
            <div style="text-align:center; padding:36px 20px; color:var(--md-sys-color-outline);">
                <span class="material-symbols-rounded" style="font-size:40px; opacity:0.45;">error_outline</span>
                <p style="margin-top:8px; font-weight:600;">官方排行榜加载失败，请稍后重试</p>
            </div>
        `;
        return;
    }

    // 渲染“我的官方排名”横幅（非 B站官方授权用户不计入榜中，仅提示查看状态并引导授权登录）
    if (myRankEl) {
        myRankEl.style.display = 'flex';
        myRankEl.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px 16px; border-radius:16px; background:linear-gradient(135deg, #fdf2f8, #fce7f3); color:#9d174d; margin-bottom:14px; border:1px solid rgba(251, 114, 153, 0.28);';

        if (!isBiliAuth) {
            myRankEl.innerHTML = `
                <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                    <span class="lb-official-rank-pill is-unranked">仅查看</span>
                    <span style="font-size:0.84rem; font-weight:600; color:#9d174d; line-height:1.35;">非 B站官方授权用户不计入榜中，仅可查看榜单</span>
                </div>
                <button type="button" class="btn btn-filled btn-sm" onclick="goBiliAuthFromLeaderboard()" style="border-radius:9999px; background:#fb7299; color:#ffffff; flex-shrink:0;">去授权</button>
            `;
        } else {
            const mine = data.mine || { ranked: false, rank: 0, score: 0 };
            const myName = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '我';

            if (mine.ranked) {
                myRankEl.innerHTML = `
                    <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                        <span class="lb-official-rank-pill is-ranked">#${mine.rank}</span>
                        <div style="min-width:0;">
                            <div style="font-weight:800; font-size:0.92rem; color:#831843; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                                <span>${escapeHtml(myName)}</span>
                                ${LEADERBOARD_BILI_BADGE_HTML}
                            </div>
                        </div>
                    </div>
                    <div style="font-size:1rem; font-weight:800; color:#be185d; flex-shrink:0; white-space:nowrap;">
                        ${escapeHtml(formatOfficialScoreDisplay(subTab, period, mine.score))}
                    </div>
                `;
            } else {
                const hintText = subTab === 'rank'
                    ? '完成排位或同步成绩即可上榜'
                    : '完成背词、复习或同步成绩即可上榜';
                myRankEl.innerHTML = `
                    <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                        <span class="lb-official-rank-pill is-unranked">未上榜</span>
                        <span style="font-size:0.84rem; font-weight:600; color:#9d174d; line-height:1.35;">${hintText}</span>
                    </div>
                `;
            }
        }
    }

    const list = Array.isArray(data.list) ? data.list : [];
    if (list.length === 0) {
        listEl.innerHTML = `
            <div style="text-align:center; padding:42px 20px; color:var(--md-sys-color-outline);">
                <span class="material-symbols-rounded" style="font-size:40px; opacity:0.4; color:#fb7299;">emoji_events</span>
                <p style="margin-top:8px; font-weight:600;">本周期官方榜单虚位以待</p>
            </div>
        `;
        return;
    }

    const myNick = (isBiliAuth && typeof currentUser !== 'undefined' && currentUser) ? currentUser : '';
    const mineObj = isBiliAuth ? (data.mine || {}) : {};

    listEl.innerHTML = list.map((item) => {
        const rank = Number(item.rank) || 0;
        let rankBadge = '';
        if (rank === 1) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#eab308; font-size:26px;" aria-hidden="true">workspace_premium</span>`;
        } else if (rank === 2) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#94a3b8; font-size:26px;" aria-hidden="true">workspace_premium</span>`;
        } else if (rank === 3) {
            rankBadge = `<span class="material-symbols-rounded" style="color:#d97706; font-size:26px;" aria-hidden="true">workspace_premium</span>`;
        } else {
            rankBadge = `<span style="font-weight:800; font-size:0.95rem; color:#64748b; width:26px; text-align:center;">${rank}</span>`;
        }

        let avatarSrc = (item.avatar && typeof item.avatar === 'string') ? item.avatar.trim() : '';
        if (avatarSrc.startsWith('//')) avatarSrc = 'https:' + avatarSrc;

        const isMe = isBiliAuth && (Boolean(mineObj.ranked && mineObj.rank === rank) || Boolean(myNick && item.nickname === myNick));
        const scoreStr = formatOfficialScoreDisplay(subTab, period, item.score);

        return `
            <div class="lb-user-row ${isMe ? 'is-me' : ''}" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 18px; border-radius:16px; margin-bottom:10px; background:${isMe ? '#fff5f8' : '#f8fafc'}; border:${isMe ? '1.5px solid #fb7299' : '1px solid #e2e8f0'}; transition:all 0.2s ease;">
                <div style="display:flex; align-items:center; gap:14px; min-width:0; flex:1;">
                    <div style="width:28px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                        ${rankBadge}
                    </div>
                    <div style="position:relative; width:42px; height:42px; border-radius:50%; overflow:hidden; background:#e2e8f0; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                        <span class="material-symbols-rounded" style="font-size:24px; color:#94a3b8;" aria-hidden="true">person</span>
                        ${avatarSrc ? `<img src="${escapeHtml(avatarSrc)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';" style="position:absolute; width:100%; height:100%; object-fit:cover;">` : ''}
                    </div>
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                            <span style="font-weight:700; font-size:1.02rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a;">${escapeHtml(item.nickname || 'B站用户')}</span>
                        </div>
                    </div>
                </div>
                <div style="display:flex; align-items:center; flex-shrink:0;">
                    <span style="font-size:1.02rem; font-weight:800; color:#0f172a;">${escapeHtml(scoreStr)}</span>
                </div>
            </div>
        `;
    }).join('');
}

window.OfficialLeaderboardManager = OfficialLeaderboardManager;
window.switchLeaderboardSource = switchLeaderboardSource;
window.switchOfficialLeaderboardSubTab = switchOfficialLeaderboardSubTab;
window.switchOfficialLeaderboardPeriod = switchOfficialLeaderboardPeriod;
window.refreshOfficialLeaderboardManual = refreshOfficialLeaderboardManual;
window.syncMyOfficialLeaderboardScores = syncMyOfficialLeaderboardScores;
window.renderOfficialLeaderboardView = renderOfficialLeaderboardView;
window.goBiliAuthFromLeaderboard = goBiliAuthFromLeaderboard;

window.openLeaderboardView = openLeaderboardView;
window.exitLeaderboardView = exitLeaderboardView;
window.switchLeaderboardTab = switchLeaderboardTab;
window.shiftWordleLeaderboardDate = shiftWordleLeaderboardDate;
window.resetWordleLeaderboardDate = resetWordleLeaderboardDate;
window.setWordleLeaderboardSort = setWordleLeaderboardSort;
window.toggleWordleSortDropdown = toggleWordleSortDropdown;
window.chooseWordleLeaderboardSort = chooseWordleLeaderboardSort;
window.renderLevelLeaderboard = renderLevelLeaderboard;
window.renderWordleLeaderboard = renderWordleLeaderboard;
