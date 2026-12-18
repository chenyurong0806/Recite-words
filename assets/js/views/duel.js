/**
 * 联机大厅与实时对战引擎 (XMETA 国内专线 × Supabase Realtime 双引擎融合)
 * Module: assets/js/views/duel.js
 */

/* ==========================================================================
   6. 联机大厅与房间设置 (专属房间、房间预设、双通道实时对战与高并发保护)
   ========================================================================== */
let userExclusiveRoomPreset = null;
let userExclusiveRoomPresetOwner = '';
let activeEditingPreset = null;
let activeInviteRules = null;
let activeInviteTarget = null;
let pendingSentInvite = null;
let cachedDbRooms = [];
let cachedDbRoomsTime = 0;
let fetchRoomsDebounceTimer = null;
let guestReady = false;
let hostRank = 1, hostRating = 0;
let guestRank = 1, guestRating = 0;
let currentMatchOppoRank = 1, currentMatchOppoRating = 50;
let isPlayingMatch = false;
let activeRoomHostUid = '';
let activeRoomPeerUid = '';
let _activeMatchStartKey = '';
let _isStartingRemoteMatch = false;
const _recentRoomChatDedup = new Map();

/* ==========================================================================
   6.1 XMETA 授权状态条与用户手势交互控制
   ========================================================================== */
function handleXMetaLoginClick() {
    // 严格遵守 XMETA SDK 规范：同步直调，绝不跨 await
    if (typeof XMetaManager !== 'undefined' && typeof XMetaManager.startLogin === 'function') {
        XMetaManager.startLogin();
    } else if (typeof showToast === 'function') {
        showToast('XMETA 模块尚未就绪，请稍后再试');
    }
}
window.handleXMetaLoginClick = handleXMetaLoginClick;

async function handleXMetaCompleteLoginClick() {
    if (typeof XMetaManager === 'undefined') return;
    const btn = document.getElementById('btn-xmeta-complete-code');
    const origText = btn ? btn.textContent : '完成联机授权';
    if (btn) {
        btn.disabled = true;
        btn.textContent = '兑换凭证中...';
    }
    try {
        const sess = await XMetaManager.completeLogin();
        if (sess) {
            if (typeof showToast === 'function') {
                showToast(`XMETA 国内联机专线已开启（有效期约 ${XMetaManager.formatRemainingText(XMetaManager.getRemainingMs())}）`);
            }
            renderXMetaAuthBanner();
            if (typeof updateMyLobbyPresence === 'function') updateMyLobbyPresence(true);
            if (typeof syncGlobalPresenceState === 'function') syncGlobalPresenceState();
            if (typeof fetchOnlineRoomsList === 'function') fetchOnlineRoomsList();
        }
    } catch (err) {
        if (typeof showToast === 'function') {
            showToast(err && err.message ? err.message : '授权兑换失败，请重新点击开启专线', 4000);
        }
        renderXMetaAuthBanner();
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
        }
    }
}
window.handleXMetaCompleteLoginClick = handleXMetaCompleteLoginClick;

function handleXMetaDismissCodeClick() {
    if (typeof XMetaManager !== 'undefined') {
        XMetaManager.dismissPendingCode();
    }
    renderXMetaAuthBanner();
}
window.handleXMetaDismissCodeClick = handleXMetaDismissCodeClick;

async function handleXMetaLogoutClick() {
    if (typeof XMetaManager === 'undefined') return;
    await XMetaManager.logout(true);
    if (typeof showToast === 'function') {
        showToast('已断开 XMETA 联机专线，当前使用兼容通道');
    }
    renderXMetaAuthBanner();
    if (typeof MultiplayerTransport !== 'undefined') {
        MultiplayerTransport.notifyModeChange();
    }
}
window.handleXMetaLogoutClick = handleXMetaLogoutClick;

function renderXMetaAuthBanner() {
    const xm = (typeof XMetaManager !== 'undefined') ? XMetaManager : null;
    const mp = (typeof MultiplayerTransport !== 'undefined') ? MultiplayerTransport : null;
    const offline = (typeof isOfflineMode === 'function' && isOfflineMode());

    // 1. 顶部非阻塞「完成联机授权」确认条（仅检测到授权码时显示）
    const codeBar = document.getElementById('xmeta-code-ready-bar');
    const pendingCode = (!offline && xm) ? xm.getPendingCode() : null;
    if (codeBar) {
        codeBar.hidden = !pendingCode;
    }

    // 2. 联机大厅顶部通道状态条 & 首页紧凑状态条（仅在 B站 Toy 环境或已授权 XMETA 时显示）
    const shouldShowStrip = !offline && Boolean(xm && (xm.isToyEnv() || xm.isAuthorized() || pendingCode));
    const onlineBanner = document.getElementById('online-xmeta-banner');
    const hubBar = document.getElementById('hub-xmeta-status-bar');

    if (!shouldShowStrip) {
        if (onlineBanner) onlineBanner.hidden = true;
        if (hubBar) hubBar.hidden = true;
        return;
    }

    const isAuthed = xm.isAuthorized();
    const mode = mp ? mp.getMode() : (isAuthed ? 'xmeta' : 'supabase');
    const modeText = mp ? mp.getModeLabel(mode) : '在线';
    const remText = isAuthed ? xm.formatRemainingText(xm.getRemainingMs()) : '';

    if (onlineBanner) {
        onlineBanner.hidden = false;
        onlineBanner.className = 'xmeta-channel-banner ' + (isAuthed ? 'is-connected' : (pendingCode ? 'is-pending' : 'is-unauthed'));
        if (pendingCode) {
            onlineBanner.innerHTML = `
                <div class="xmeta-banner-main">
                    <span class="material-symbols-rounded xmeta-banner-icon" aria-hidden="true">verified_user</span>
                    <div class="xmeta-banner-text">
                        <strong>已从 XMETA 返回授权码</strong>
                        <span>点击右侧按钮完成兑换，开启低延迟国内联机专线</span>
                    </div>
                </div>
                <div class="xmeta-banner-actions">
                    <button type="button" class="btn btn-filled btn-sm" onclick="handleXMetaCompleteLoginClick()">完成联机授权</button>
                </div>
            `;
        } else if (isAuthed) {
            const subDesc = mode === 'dual'
                ? `双引擎加速中 · 剩余 ${remText}`
                : (mode === 'xmeta' ? `Supabase 波动已自动切换纯 XMETA 专线 · 剩余 ${remText}` : `凭证有效 · 剩余 ${remText}`);
            onlineBanner.innerHTML = `
                <div class="xmeta-banner-main">
                    <span class="material-symbols-rounded xmeta-banner-icon" aria-hidden="true">bolt</span>
                    <div class="xmeta-banner-text">
                        <strong>XMETA 联机专线（${escapeHtml(modeText)}）</strong>
                        <span>${escapeHtml(subDesc)}</span>
                    </div>
                </div>
                <div class="xmeta-banner-actions">
                    <button type="button" class="btn btn-outlined btn-sm" onclick="handleXMetaLoginClick()">续期</button>
                    <button type="button" class="btn btn-text btn-sm" onclick="handleXMetaLogoutClick()">断开</button>
                </div>
            `;
        } else {
            onlineBanner.innerHTML = `
                <div class="xmeta-banner-main">
                    <span class="material-symbols-rounded xmeta-banner-icon" aria-hidden="true">rocket_launch</span>
                    <div class="xmeta-banner-text">
                        <strong>开启 XMETA 国内联机专线</strong>
                        <span>降低 B 站 App 联机延迟、防止弱网掉线与邀请丢失（不强制）</span>
                    </div>
                </div>
                <div class="xmeta-banner-actions">
                    <button type="button" class="btn btn-filled btn-sm" onclick="handleXMetaLoginClick()">一键开启</button>
                </div>
            `;
        }
    }

    if (hubBar) {
        hubBar.hidden = false;
        if (pendingCode) {
            hubBar.innerHTML = `
                <span class="xmeta-mini-label">已收到 XMETA 授权码</span>
                <button type="button" class="btn btn-filled btn-sm xmeta-mini-btn" onclick="handleXMetaCompleteLoginClick()">点击完成授权</button>
            `;
        } else if (isAuthed) {
            hubBar.innerHTML = `
                <span class="xmeta-mini-label is-ok"><span class="xmeta-mini-dot" aria-hidden="true"></span>${escapeHtml(modeText)} · 剩 ${escapeHtml(remText)}</span>
                <button type="button" class="btn btn-text btn-sm xmeta-mini-btn" onclick="handleXMetaLoginClick()">续期</button>
            `;
        } else {
            hubBar.innerHTML = `
                <span class="xmeta-mini-label">开启 XMETA 国内专线，联机更稳不掉线</span>
                <button type="button" class="btn btn-tonal btn-sm xmeta-mini-btn" onclick="handleXMetaLoginClick()">开启专线</button>
            `;
        }
    }
}
window.renderXMetaAuthBanner = renderXMetaAuthBanner;

if (typeof XMetaManager !== 'undefined') {
    XMetaManager.onCodeReady(() => renderXMetaAuthBanner());
    XMetaManager.onSessionChange(() => renderXMetaAuthBanner());
    XMetaManager.onStatus(() => renderXMetaAuthBanner());
}

function pushMyXMetaDuelState(stateCode, extraOpts = {}, immediate = false) {
    if (typeof MultiplayerTransport === 'undefined' || !MultiplayerTransport.isXMetaReady()) return;
    if (!roomCode) return;
    const myRankData = (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客'))
        ? LevelManager.getUserRankData(currentUser)
        : { rank: isHost ? hostRank : guestRank, rating: isHost ? hostRating : guestRating };
    MultiplayerTransport.pushDuelState(Object.assign({
        roomCode: roomCode,
        role: isHost ? 'host' : 'guest',
        peerUid: activeRoomPeerUid || (isHost ? MultiplayerTransport.getUidByUsername(guestName) : (activeRoomHostUid || MultiplayerTransport.getUidByUsername(hostName))),
        stateCode: stateCode,
        score: (p1State && p1State.score) || 0,
        total: (p1State && p1State.total) || 0,
        seq: (p1State && p1State.total) || 0,
        name: currentUser,
        rank: myRankData.rank || 1,
        rating: myRankData.rating || 0
    }, extraOpts || {}), immediate);
}

function syncHostXMetaRoomSnapshot(overrides = {}) {
    if (!isHost || !roomCode) return;
    if (typeof MultiplayerTransport === 'undefined' || !MultiplayerTransport.isXMetaReady()) return;
    const myRankData = (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客'))
        ? LevelManager.getUserRankData(currentUser)
        : { rank: hostRank || 1, rating: hostRating || 0 };
    MultiplayerTransport.publishHostRoom(Object.assign({
        roomCode: roomCode,
        roomName: customRoomName || `${currentUser}的房间`,
        hostName: currentUser,
        hostRank: myRankData.rank || 1,
        hostRating: myRankData.rating || 0,
        status: isPlayingMatch ? 'playing' : 'waiting',
        config: roomConfig || {},
        guestUid: activeRoomPeerUid || MultiplayerTransport.getUidByUsername(guestName) || '',
        guestName: guestName || ''
    }, overrides || {}));
}

function safeBroadcast(channel, event, payload) {
    if (!channel) return;
    const msg = { type: 'broadcast', event: event, payload: payload };
    try {
        if (typeof channel.send === 'function') {
            const res = channel.send(msg);
            if (res && typeof res.catch === 'function') {
                res.catch(err => {
                    console.warn(`[safeBroadcast] Broadcast ${event} error:`, err);
                });
            }
        }
    } catch (e) {
        console.warn(`[safeBroadcast] Broadcast ${event} exception:`, e);
    }
}
window.safeBroadcast = safeBroadcast;

/* ==========================================================================
   对决比分同步节流器 (Supabase 200ms 极速推送 + XMETA 双引擎自适应同步)
   ========================================================================== */
let lastScoreSyncTimestamp = 0;
let pendingScoreSyncPayload = null;
let scoreSyncThrottleTimer = null;

function sendThrottledScoreSync(channel, scorePayload) {
    // 同步推送至 XMETA 专线槽位（内部自带 1.4s / 2.2s 自适应节流）
    if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
        pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.PLAYING, {
            score: scorePayload && scorePayload.score !== undefined ? scorePayload.score : ((p1State && p1State.score) || 0),
            total: (p1State && p1State.total) || 0
        }, false);
    }

    if (!channel) return;
    pendingScoreSyncPayload = scorePayload;
    const now = Date.now();
    const elapsed = now - lastScoreSyncTimestamp;

    if (elapsed >= 200) {
        lastScoreSyncTimestamp = now;
        try {
            if (typeof channel.send === 'function') {
                channel.send({
                    type: 'broadcast',
                    event: 'score_sync',
                    payload: scorePayload
                }).catch(() => {});
            }
        } catch (e) {}
    } else {
        if (!scoreSyncThrottleTimer) {
            scoreSyncThrottleTimer = setTimeout(() => {
                scoreSyncThrottleTimer = null;
                lastScoreSyncTimestamp = Date.now();
                if (channel && pendingScoreSyncPayload) {
                    try {
                        if (typeof channel.send === 'function') {
                            channel.send({
                                type: 'broadcast',
                                event: 'score_sync',
                                payload: pendingScoreSyncPayload
                            }).catch(() => {});
                        }
                    } catch (e) {}
                }
            }, 200 - elapsed);
        }
    }
}
window.sendThrottledScoreSync = sendThrottledScoreSync;

function flushPendingScoreSync(channel) {
    if (scoreSyncThrottleTimer) {
        clearTimeout(scoreSyncThrottleTimer);
        scoreSyncThrottleTimer = null;
    }
    if (channel && pendingScoreSyncPayload) {
        try {
            if (typeof channel.send === 'function') {
                channel.send({
                    type: 'broadcast',
                    event: 'score_sync',
                    payload: pendingScoreSyncPayload
                }).catch(() => {});
            }
        } catch (e) {}
    }
}
window.flushPendingScoreSync = flushPendingScoreSync;

function toggleGuestReady(ready) {
    if (isHost) return;
    if (roomConfig && roomConfig.matchType === 'ranked') {
        const isMeGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
        if (isMeGuest) {
            showToast('游客禁止参与排位赛，请提醒房主切换为友谊赛或登录账号');
            return;
        }
    }
    guestReady = (ready !== undefined) ? Boolean(ready) : !guestReady;
    if (realtimeChannel) {
        safeBroadcast(realtimeChannel, 'player_ready_state', {
            isReady: guestReady,
            username: currentUser
        });
    }
    if (typeof MultiplayerTransport !== 'undefined') {
        pushMyXMetaDuelState(
            guestReady ? MultiplayerTransport.STATE_CODE.READY : MultiplayerTransport.STATE_CODE.NOT_READY,
            {},
            true
        );
    }
    refreshRoomPlayerCards();
}
window.toggleGuestReady = toggleGuestReady;

function isCurrentUserLoggedIn() {
    if (typeof currentUserProfile === 'undefined' || !currentUserProfile) return false;
    if (!currentUserProfile.isLoggedIn) return false;
    if (currentUserProfile.type === 'guest') return false;
    if (!currentUser || currentUser === '游客' || currentUser.startsWith('游客_')) return false;
    return true;
}

function getUserRoomCode(username) {
    if (!username) return 'EXCL01';
    let hash = 5381;
    for (let i = 0; i < username.length; i++) {
        hash = ((hash << 5) + hash) + username.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash).toString(36).toUpperCase().padStart(6, '0').slice(-6);
}

function getExistingDuelBookIdSet(options = {}) {
    const excludeLocal = Boolean(options && options.excludeLocal);
    const idSet = new Set();
    const hasAvailable = typeof BookManager !== 'undefined' && Array.isArray(BookManager.availableBooks) && BookManager.availableBooks.length > 0;
    const baseList = hasAvailable
        ? BookManager.availableBooks
        : ((typeof BookManager !== 'undefined' && Array.isArray(BookManager.fallbackBooks)) ? BookManager.fallbackBooks : []);

    const isStarred = (b) => {
        if (!b || !b.id) return false;
        if (typeof BookManager !== 'undefined' && typeof BookManager.hasBookStarRating === 'function') {
            return BookManager.hasBookStarRating(b);
        }
        const s = String(b.id);
        return !s.startsWith('custom_') && s !== 'builtin_default' && !s.startsWith('doris_') && !s.includes('/Doris/');
    };

    baseList.forEach(b => {
        if (!b || !b.id) return;
        if (excludeLocal && !isStarred(b)) return;
        idSet.add(b.id);
        if (b.path) idSet.add(b.path);
    });

    if (typeof BookManager !== 'undefined' && Array.isArray(BookManager.dorisBooks)) {
        BookManager.dorisBooks.forEach(b => {
            if (!b || !b.id) return;
            if (excludeLocal && !isStarred(b)) return;
            idSet.add(b.id);
            if (b.path) idSet.add(b.path);
        });
    }

    if (!excludeLocal && Array.isArray(window.customBooks)) {
        window.customBooks.forEach(b => {
            if (!b || !b.id) return;
            idSet.add(b.id);
        });
    }

    return idSet;
}

function getRoomOpponentContextForMultiplier() {
    const hostMode = Boolean(isHost);
    if (hostMode) {
        const hasGuest = Boolean(guestName);
        const gRank = parseInt(guestRank, 10);
        return {
            oppoRank: (hasGuest && !isNaN(gRank)) ? Math.max(1, Math.min(9, gRank)) : null,
            isAi: false,
            oppoKnown: Boolean(hasGuest && !isNaN(gRank))
        };
    } else {
        const hasHost = Boolean(hostName);
        const hRank = parseInt(hostRank, 10);
        return {
            oppoRank: (hasHost && !isNaN(hRank)) ? Math.max(1, Math.min(9, hRank)) : null,
            isAi: false,
            oppoKnown: Boolean(hasHost && !isNaN(hRank))
        };
    }
}

function getInviteOpponentContextForMultiplier() {
    if (activeInviteTarget && globalLobbyChannel && typeof globalLobbyChannel.presenceState === 'function') {
        try {
            const state = globalLobbyChannel.presenceState() || {};
            const pres = state[activeInviteTarget] && state[activeInviteTarget][0];
            const tRank = pres ? parseInt(pres.rank || pres.level, 10) : NaN;
            if (!isNaN(tRank) && tRank >= 1 && tRank <= 9) {
                return { oppoRank: tRank, isAi: false, oppoKnown: true };
            }
        } catch (e) { }
    }
    return { oppoRank: null, isAi: false, oppoKnown: false };
}

function formatDuelBookSummaryWithDifficulty(books, isRanked, prefix = '已选', oppoContext = null) {
    const list = Array.isArray(books) ? books : [];
    const count = list.length;
    if (count === 0) {
        return isRanked ? '未选择词书 (仅限已评星词书)' : '未选择词书';
    }
    return `${prefix} ${count} 本词书`;
}

function getFallbackExistingDuelBookId(existingIds) {
    const defaultId = 'books/高中/高中考纲.json';
    if (existingIds.has(defaultId)) return defaultId;
    const hasAvailable = typeof BookManager !== 'undefined' && Array.isArray(BookManager.availableBooks) && BookManager.availableBooks.length > 0;
    const baseList = hasAvailable
        ? BookManager.availableBooks
        : ((typeof BookManager !== 'undefined' && Array.isArray(BookManager.fallbackBooks)) ? BookManager.fallbackBooks : []);
    const firstCloud = baseList.find(b => b && b.id && b.id !== 'builtin_default' && existingIds.has(b.id));
    if (firstCloud) return firstCloud.id;
    const firstAny = existingIds.values().next().value;
    return firstAny || defaultId;
}

function sanitizeDuelPresetBooks(bookIds, options = {}) {
    const fallbackIfEmpty = options.fallbackIfEmpty !== false;
    const input = Array.isArray(bookIds) ? bookIds : [];
    const existingIds = getExistingDuelBookIdSet(options);
    const legacyMap = (typeof BookManager !== 'undefined' && BookManager.legacyBookMap) ? BookManager.legacyBookMap : {};
    const cleaned = [];
    const seen = new Set();
    let removedCount = 0;

    input.forEach(rawId => {
        if (!rawId || typeof rawId !== 'string') {
            removedCount++;
            return;
        }
        const mappedId = legacyMap[rawId] || rawId;
        const resolvedId = existingIds.has(rawId)
            ? rawId
            : (existingIds.has(mappedId) ? mappedId : null);

        if (!resolvedId) {
            removedCount++;
            return;
        }
        if (!seen.has(resolvedId)) {
            seen.add(resolvedId);
            cleaned.push(resolvedId);
        }
    });

    if (cleaned.length === 0 && fallbackIfEmpty) {
        const fb = getFallbackExistingDuelBookId(existingIds);
        if (fb) cleaned.push(fb);
    }

    const changed = removedCount > 0 ||
        cleaned.length !== input.length ||
        cleaned.some((id, idx) => id !== input[idx]);

    return { books: cleaned, removedCount, changed };
}
window.sanitizeDuelPresetBooks = sanitizeDuelPresetBooks;

function getDefaultRoomPreset(user) {
    const isGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(user) : (!user || user.startsWith('游客'));
    const name = user ? `${user}的房间` : '对战房间';
    const rawBooks = (typeof singleSelectedBookIds !== 'undefined' && Array.isArray(singleSelectedBookIds) && singleSelectedBookIds.length > 0)
        ? [...singleSelectedBookIds]
        : ['books/高中/高中考纲.json'];
    const matchType = isGuest ? 'friendly' : 'ranked';
    const { books } = sanitizeDuelPresetBooks(rawBooks, { excludeLocal: matchType === 'ranked' });
    return {
        name: name,
        capacity: 2,
        mode: 'lead',
        duration: 120,
        winLead: 6,
        matchType: matchType,
        meaningMode: 'all',
        selectedBooks: books
    };
}

function getUserExclusivePreset() {
    const owner = currentUser || '';
    if (!userExclusiveRoomPreset || userExclusiveRoomPresetOwner !== owner) {
        userExclusiveRoomPreset = null;
        userExclusiveRoomPresetOwner = owner;
        try {
            const saved = localStorage.getItem('vocab_room_preset_' + owner);
            if (saved) {
                userExclusiveRoomPreset = JSON.parse(saved);
            }
        } catch (e) { }
        if (!userExclusiveRoomPreset && currentUserProfile && currentUserProfile.user_data && currentUserProfile.user_data.room_preset) {
            userExclusiveRoomPreset = JSON.parse(JSON.stringify(currentUserProfile.user_data.room_preset));
        }
        if (!userExclusiveRoomPreset) {
            userExclusiveRoomPreset = getDefaultRoomPreset(owner);
        }
    }

    if (userExclusiveRoomPreset && Array.isArray(userExclusiveRoomPreset.selectedBooks)) {
        const sanitized = sanitizeDuelPresetBooks(userExclusiveRoomPreset.selectedBooks, {
            excludeLocal: userExclusiveRoomPreset.matchType === 'ranked'
        });
        if (sanitized.changed) {
            userExclusiveRoomPreset.selectedBooks = sanitized.books;
            try {
                if (owner) {
                    localStorage.setItem('vocab_room_preset_' + owner, JSON.stringify(userExclusiveRoomPreset));
                }
            } catch (e) { }
            if (currentUserProfile && currentUserProfile.user_data && currentUserProfile.user_data.room_preset) {
                currentUserProfile.user_data.room_preset = JSON.parse(JSON.stringify(userExclusiveRoomPreset));
            }
        }
    }

    return userExclusiveRoomPreset;
}

function openRoomPresetModal() {
    if (!isCurrentUserLoggedIn()) {
        showToast('只有已登录账号拥有专属房间');
        return;
    }
    activeEditingPreset = JSON.parse(JSON.stringify(getUserExclusivePreset()));
    const sanitized = sanitizeDuelPresetBooks(activeEditingPreset.selectedBooks, {
        excludeLocal: activeEditingPreset.matchType === 'ranked'
    });
    activeEditingPreset.selectedBooks = sanitized.books;
    
    const nameInput = document.getElementById('preset-room-name-input');
    if (nameInput) nameInput.value = activeEditingPreset.name || `${currentUser}的房间`;

    renderPresetChips();
    updatePresetBookSummaryUI();

    const modal = document.getElementById('modal-room-preset');
    if (modal) modal.classList.add('active');
}

function closeRoomPresetModal() {
    const modal = document.getElementById('modal-room-preset');
    if (modal) modal.classList.remove('active');
}

function renderPresetChips() {
    if (!activeEditingPreset) return;
    const isGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
    if (isGuest && activeEditingPreset.matchType === 'ranked') {
        activeEditingPreset.matchType = 'friendly';
    }
    const isRanked = (activeEditingPreset.matchType === 'ranked');
    if (isRanked) {
        activeEditingPreset.mode = 'lead';
        activeEditingPreset.winLead = 6;
    }

    document.querySelectorAll('#preset-chips-match-type .md3-chip').forEach(el => {
        const val = el.getAttribute('data-type');
        const isSel = (val === (activeEditingPreset.matchType || 'ranked'));
        el.classList.toggle('selected', isSel);
        if (isGuest && val === 'ranked') {
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
            el.style.opacity = '0.4';
            el.title = '游客无法参与排位赛';
        } else if (val === 'ranked') {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.opacity = '1';
            el.title = '';
        }
    });

    document.querySelectorAll('#preset-chips-rule .md3-chip').forEach(el => {
        const val = el.getAttribute('data-rule');
        el.classList.toggle('selected', val === (activeEditingPreset.mode || 'lead'));
        if (isRanked) {
            const isLead = (val === 'lead');
            el.classList.toggle('disabled', !isLead);
            el.style.pointerEvents = isLead ? 'auto' : 'none';
            el.style.opacity = isLead ? '1' : '0.4';
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.opacity = '1';
        }
    });

    const groupLead = document.getElementById('preset-group-lead');
    const groupTimed = document.getElementById('preset-group-timed');
    if (groupLead) groupLead.style.display = (activeEditingPreset.mode === 'timed') ? 'none' : 'block';
    if (groupTimed) groupTimed.style.display = (activeEditingPreset.mode === 'timed') ? 'block' : 'none';

    document.querySelectorAll('#preset-chips-time .md3-chip').forEach(el => {
        const val = parseInt(el.getAttribute('data-time'));
        el.classList.toggle('selected', val === (activeEditingPreset.duration || 120));
    });

    document.querySelectorAll('#preset-chips-lead .md3-chip').forEach(el => {
        const val = parseInt(el.getAttribute('data-lead'));
        el.classList.toggle('selected', val === (activeEditingPreset.winLead || 6));
        if (isRanked) {
            const isFixed6 = (val === 6);
            el.classList.toggle('disabled', !isFixed6);
            el.style.pointerEvents = isFixed6 ? 'auto' : 'none';
            el.style.opacity = isFixed6 ? '1' : '0.4';
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.opacity = '1';
        }
    });

    document.querySelectorAll('#preset-chips-meaning-mode .md3-chip').forEach(el => {
        const val = el.getAttribute('data-meaning-mode');
        el.classList.toggle('selected', val === (activeEditingPreset.meaningMode || 'all'));
    });
}

function selectPresetRule(val) {
    if (!activeEditingPreset) return;
    if (activeEditingPreset.matchType === 'ranked' && val !== 'lead') {
        showToast('排位模式下规则固定为不限时');
        return;
    }
    activeEditingPreset.mode = val;
    renderPresetChips();
}
window.selectPresetRule = selectPresetRule;

function selectPresetMatchType(val) {
    if (!activeEditingPreset) return;
    if (val === 'ranked') {
        const isGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
        if (isGuest) {
            showToast('游客禁止参与排位赛，请先登录账号');
            return;
        }
    }
    activeEditingPreset.matchType = val;
    if (val === 'ranked') {
        activeEditingPreset.mode = 'lead';
        activeEditingPreset.winLead = 6;
        if (Array.isArray(activeEditingPreset.selectedBooks)) {
            const beforeCount = activeEditingPreset.selectedBooks.length;
            const sanitized = sanitizeDuelPresetBooks(activeEditingPreset.selectedBooks, { excludeLocal: true });
            activeEditingPreset.selectedBooks = sanitized.books;
            if (sanitized.removedCount > 0 || activeEditingPreset.selectedBooks.length !== beforeCount) {
                showToast('排位赛仅支持已评星词书，已自动移除未评星词书');
            }
        }
    }
    updatePresetBookSummaryUI();
    renderPresetChips();
}
window.selectPresetMatchType = selectPresetMatchType;

function selectPresetTime(val) {
    if (!activeEditingPreset) return;
    activeEditingPreset.duration = parseInt(val);
    renderPresetChips();
}
window.selectPresetTime = selectPresetTime;

function selectPresetLead(val) {
    if (!activeEditingPreset) return;
    if (activeEditingPreset.matchType === 'ranked' && parseInt(val) !== 6) {
        showToast('排位模式下获胜条件固定为领先6题');
        return;
    }
    activeEditingPreset.winLead = parseInt(val);
    renderPresetChips();
}
window.selectPresetLead = selectPresetLead;

function selectPresetMeaningMode(val) {
    if (!activeEditingPreset) return;
    activeEditingPreset.meaningMode = val === 'random' ? 'random' : 'all';
    renderPresetChips();
}
window.selectPresetMeaningMode = selectPresetMeaningMode;

function updatePresetBookSummaryUI() {
    if (!activeEditingPreset) return;
    const books = activeEditingPreset.selectedBooks || [];
    const isRanked = activeEditingPreset.matchType === 'ranked';
    const titleEl = document.getElementById('preset-selected-book-title');
    const summaryEl = document.getElementById('preset-selected-book-summary');
    if (titleEl) titleEl.innerText = getBookNamesSummary(books);
    if (summaryEl) summaryEl.innerText = formatDuelBookSummaryWithDifficulty(books, isRanked, '已选');
    if (typeof BookManager !== 'undefined' && typeof BookManager.renderRankedMultiplierRow === 'function') {
        BookManager.renderRankedMultiplierRow('preset-ranked-multiplier-row', books, isRanked, {
            isAi: false,
            oppoKnown: false,
            compact: true
        });
    }
}

async function saveRoomPreset() {
    if (!activeEditingPreset) return;
    const nameInput = document.getElementById('preset-room-name-input');
    const nameVal = (nameInput ? nameInput.value : '').trim();
    if (nameVal && typeof window.checkToyInputSafety === 'function') {
        const safety = await window.checkToyInputSafety(nameVal, {
            scene: 'room_name',
            rejectedMessage: '房间名称包含不适宜内容，请修改后重试'
        });
        if (!safety.passed) {
            if (nameInput) nameInput.focus();
            return;
        }
    }
    activeEditingPreset.name = nameVal || `${currentUser}的房间`;
    activeEditingPreset.capacity = 2;
    const sanitized = sanitizeDuelPresetBooks(activeEditingPreset.selectedBooks, {
        excludeLocal: activeEditingPreset.matchType === 'ranked'
    });
    activeEditingPreset.selectedBooks = sanitized.books;

    userExclusiveRoomPreset = JSON.parse(JSON.stringify(activeEditingPreset));
    userExclusiveRoomPresetOwner = currentUser || '';
    try {
        localStorage.setItem('vocab_room_preset_' + currentUser, JSON.stringify(userExclusiveRoomPreset));
    } catch (e) { }

    if (currentUserProfile && currentUserProfile.isLoggedIn) {
        if (currentUserProfile.type === 'cloud' && typeof supabaseSyncUserData === 'function') {
            const currentData = (currentUserProfile.user_data || {});
            currentData.room_preset = userExclusiveRoomPreset;
            currentUserProfile.user_data = currentData;
            supabaseSyncUserData(currentUser, currentData);
        } else if (currentUserProfile.type === 'bilibili' && typeof biliSaveCloudData === 'function') {
            biliSaveCloudData({ room_preset: userExclusiveRoomPreset });
        }
    }

    const myCode = getUserRoomCode(currentUser);
    try {
        await sbClient.from('rooms').upsert({
            code: myCode,
            name: userExclusiveRoomPreset.name,
            host: currentUser,
            capacity: 2,
            player_count: (isHost && roomCode === myCode) ? 1 : 0,
            status: (isHost && roomCode === myCode) ? 'waiting' : 'closed',
            is_temporary: false,
            config: userExclusiveRoomPreset,
            updated_at: new Date().toISOString()
        }, { onConflict: 'code' });
    } catch (e) { }

    closeRoomPresetModal();
    showToast('专属房间预设已保存至云端');
    fetchOnlineRoomsList();
}

async function enterMyExclusiveRoom() {
    if (!isCurrentUserLoggedIn()) {
        showToast('请先登录云端账号');
        return;
    }
    const myPreset = getUserExclusivePreset();
    roomCode = getUserRoomCode(currentUser);
    isHost = true;
    hostName = currentUser;
    guestName = '';
    activeRoomHostUid = (typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) ? XMetaManager.getUid() : '';
    activeRoomPeerUid = '';
    customRoomName = myPreset.name || `${currentUser}的房间`;
    roomConfig = { ...myPreset };

    setupRoomLobbyUI(roomCode, customRoomName);
    syncHostXMetaRoomSnapshot({ status: 'waiting', forcePut: true, clearHandshake: true, guestUid: '', guestName: '' });
    connectSupabaseChannel(roomCode, activeRoomHostUid);

    try {
        await sbClient.from('rooms').upsert({
            code: roomCode,
            name: customRoomName,
            host: currentUser,
            capacity: 2,
            player_count: 1,
            status: 'waiting',
            is_temporary: false,
            config: roomConfig,
            updated_at: new Date().toISOString()
        }, { onConflict: 'code' });
    } catch (e) { }

    if (globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, 'room_state_change', {
            action: 'ready',
            room: {
                code: roomCode,
                name: customRoomName,
                host: currentUser,
                capacity: 2,
                playerCount: 1,
                status: 'waiting'
            }
        });
    }

    switchView('view-online');
    showToast(`已进入专属房间：${customRoomName}`);
}

function handleP2AvatarClick() {
    if (!isHost) return;
    if (guestName) {
        if (confirm(`确定要将玩家【${guestName}】移出房间吗？`)) {
            kickPlayerFromRoom(guestName);
        }
    } else {
        openRoomInvitePlayersModal();
    }
}

function openRoomInvitePlayersModal() {
    const modal = document.getElementById('modal-room-invite-players');
    if (!modal) return;
    modal.classList.add('active');
    renderRoomInvitePlayersList();
}

function closeRoomInvitePlayersModal() {
    const modal = document.getElementById('modal-room-invite-players');
    if (modal) modal.classList.remove('active');
}

function renderRoomInvitePlayersList() {
    const container = document.getElementById('room-invite-players-list');
    if (!container) return;

    let onlineUsers = Array.isArray(window.lastFusedOnlineUsers) && window.lastFusedOnlineUsers.length > 0
        ? window.lastFusedOnlineUsers
        : [];

    if (onlineUsers.length === 0 && globalLobbyChannel) {
        const state = globalLobbyChannel.presenceState();
        Object.keys(state).forEach(k => {
            const presList = state[k] || [];
            const pres = presList[0] || {};
            const pUsername = pres.username || k;
            if (pUsername === currentUser) return;
            if (pres.sessionId && pres.sessionId === CLIENT_SESSION_ID) return;
            if (recentlySwitchedAccounts.has(k) || recentlySwitchedAccounts.has(pUsername)) return;
            if (pres.status === 'invisible' || pres.invisible === true) return;
            let avatar = pres.avatar || (typeof getUserAvatar === 'function' ? getUserAvatar(pUsername) : '');
            if (avatar && avatar.startsWith('//')) avatar = 'https:' + avatar;
            onlineUsers.push({
                username: pUsername,
                avatar: avatar,
                status: pres.status || 'idle',
                rank: pres.rank || pres.level || 1,
                isBili: Boolean(pres.isBili)
            });
        });
    }

    const filtered = onlineUsers.filter(u => u.username !== currentUser && u.status !== 'invisible' && !u.invisible);

    if (filtered.length === 0) {
        container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:24px 10px; color:var(--md-sys-color-outline); font-size:0.88rem;">当前暂无其他在线玩家</div>`;
        return;
    }

    container.innerHTML = filtered.map(u => `
        <div class="online-player-card">
            <div class="online-player-left">
                <div class="online-player-avatar">
                    <span class="material-symbols-rounded" style="font-size:20px; color:var(--md-sys-color-primary, #0061a4);">person</span>
                    ${u.avatar ? `<img src="${escapeHtml(u.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';">` : ''}
                </div>
                <div class="online-player-meta">
                    <div class="online-player-user-row">
                        <span class="online-player-name" title="${escapeHtml(u.username)}">${escapeHtml(u.username)}</span>
                        ${u.isBili ? `<span class="bili-badge" style="display:inline-flex; align-items:center; gap:2px; font-size:0.68rem; font-weight:700; color:#fff; background:linear-gradient(135deg, #fb7299, #ff85ad); padding:1px 5px; border-radius:8px; line-height:1.2; flex-shrink:0;"><svg style="width:10px; height:10px; fill:currentColor;" viewBox="0 0 24 24"><path d="M17.813 4.653h.854c1.51 0 2.733 1.224 2.733 2.734v10.36c0 1.51-1.223 2.734-2.733 2.734H5.333C3.823 20.48 2.6 19.257 2.6 17.747V7.387c0-1.51 1.223-2.734 2.733-2.734h.854L4.35 2.816a.8.8 0 1 1 1.132-1.132L8.27 4.47h7.46l2.788-2.786a.8.8 0 1 1 1.132 1.132l-1.837 1.837zM5.333 6.253a1.133 1.133 0 0 0-1.133 1.134v10.36c0 .626.507 1.134 1.133 1.134h13.334c.626 0 1.133-.508 1.133-1.134V7.387c0-.626-.507-1.134-1.133-1.134H5.333zm3.2 4.267c.59 0 1.067.477 1.067 1.067v2.133a1.067 1.067 0 1 1-2.134 0v-2.133c0-.59.478-1.067 1.067-1.067zm6.934 0c.59 0 1.066.477 1.066 1.067v2.133a1.067 1.067 0 1 1-2.133 0v-2.133c0-.59.477-1.067 1.067-1.067z"/></svg>B站</span>` : ''}
                        <span class="online-player-rank">${u.rank || u.level || 1}段</span>
                    </div>
                    <div class="online-player-status" ${u.status === 'playing' ? 'style="color: #ea580c; font-weight:600;"' : ''}>
                        <span class="online-status-dot" ${u.status === 'playing' ? 'style="background: #ea580c;"' : ''}></span>
                        ${u.status === 'playing' ? '对局中' : '在线空闲'}
                    </div>
                </div>
            </div>
            <button type="button" class="btn online-player-action-btn" onclick="invitePlayerFromRoom('${escapeHtml(u.username)}')">
                <span class="material-symbols-rounded">send</span>
                <span>邀请</span>
            </button>
        </div>
    `).join('');
}

function invitePlayerFromRoom(targetUser) {
    const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
    if (!targetUser || (!globalLobbyChannel && !hasXMeta) || !roomCode) return;
    if (!checkInviteSendCooldown()) return;
    const now = Date.now();
    lastGlobalInviteSentTime = now;
    lastInviteSentTimes[targetUser] = now;
    const allBooks = (BookManager.availableBooks && BookManager.availableBooks.length > 0)
        ? BookManager.availableBooks
        : BookManager.fallbackBooks;
    const bookMap = {};
    allBooks.forEach(b => bookMap[b.id] = (b.rawName || b.name || '').replace(/^[📂📁\s]+/, ''));
    (window.customBooks || []).forEach(b => bookMap[b.id] = (b.rawName || b.name || '').replace(/^[📂📁\s]+/, ''));
    const selected = roomConfig.selectedBooks || [];
    const bookNames = selected.map(id => bookMap[id] || (String(id).startsWith('custom_') ? '自定义词书' : id));

    const inviteId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : ('inv_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8));
    const payload = {
        inviteId: inviteId,
        msgId: inviteId,
        from: currentUser,
        fromAvatar: getUserAvatar(currentUser),
        to: targetUser,
        roomCode: roomCode,
        roomName: customRoomName || `${currentUser}的房间`,
        config: roomConfig,
        bookNames: bookNames.join(', ') || '未选词书'
    };

    if (globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, 'invite_match', payload);
    }
    if (hasXMeta) {
        syncHostXMetaRoomSnapshot({ status: 'waiting' });
        MultiplayerTransport.sendXMetaInvite(targetUser, payload).catch(() => { });
    }

    closeRoomInvitePlayersModal();
    showToast(`已向【${targetUser}】发送对决邀请，等待对方接受...`);
}

function kickPlayerFromRoom(targetUser) {
    const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
    if (!isHost || (!realtimeChannel && !hasXMeta) || !targetUser) return;
    if (realtimeChannel) {
        safeBroadcast(realtimeChannel, 'kick_player', { target: targetUser, reason: '您已被房主移出房间' });
    }
    const kickedUid = activeRoomPeerUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(targetUser) : '');
    if (hasXMeta && kickedUid) {
        syncHostXMetaRoomSnapshot({ kickUid: kickedUid, guestUid: '', guestName: '', clearHandshake: true });
    }
    guestName = '';
    guestAvatar = '';
    activeRoomPeerUid = '';
    refreshRoomPlayerCards();
    updateRoomBookSummaryUI();
    showToast(`已将玩家【${targetUser}】移出房间`);
    if (roomCode) {
        sbClient.from('rooms').update({ player_count: 1, status: 'waiting' }).eq('code', roomCode).then(() => {}).catch(() => {});
    }
}

function getBookNamesSummary(bookIds) {
    if (!bookIds || bookIds.length === 0) return '未选词书';
    const allBooks = (typeof BookManager !== 'undefined' && BookManager.availableBooks && BookManager.availableBooks.length > 0)
        ? BookManager.availableBooks
        : (typeof BookManager !== 'undefined' && BookManager.fallbackBooks ? BookManager.fallbackBooks : []);
    const bookMap = {};
    allBooks.forEach(b => {
        bookMap[b.id] = (b.rawName || b.name || '').replace(/^[📂📁\s]+/, '');
    });
    (window.customBooks || []).forEach(b => {
        bookMap[b.id] = (b.rawName || b.name || '').replace(/^[📂📁\s]+/, '');
    });
    const cleanId = (id) => {
        if (!id) return '';
        if (bookMap[id]) return bookMap[id];
        if (String(id).startsWith('custom_')) return '自定义词书';
        const stripped = String(id).replace(/^books\//, '').replace(/\.json$/i, '');
        const segs = stripped.split('/');
        return (typeof cleanBookName === 'function') ? cleanBookName(segs[segs.length - 1]) : segs[segs.length - 1];
    };
    const names = bookIds.map(cleanId);
    if (names.length === 1) return names[0];
    return `${names[0]} 等 ${names.length} 本`;
}

function changeRuleMode(mode) {
    if (!isHost) return;
    if (roomConfig.matchType === 'ranked' && mode !== 'lead') {
        showToast('排位模式下规则固定为不限时');
        return;
    }
    roomConfig.mode = mode;
    guestReady = false;
    renderRuleChips();
    refreshRoomPlayerCards();
    broadcastRuleChange();
}
window.changeRuleMode = changeRuleMode;

function changeRuleTime(seconds) {
    if (!isHost) return;
    if (roomConfig.matchType === 'ranked') {
        showToast('排位模式下规则固定为不限时');
        return;
    }
    roomConfig.duration = seconds;
    guestReady = false;
    renderRuleChips();
    refreshRoomPlayerCards();
    broadcastRuleChange();
}
window.changeRuleTime = changeRuleTime;

function changeRuleLead(leads) {
    if (!isHost) return;
    if (roomConfig.matchType === 'ranked' && leads !== 6) {
        showToast('排位模式下获胜条件固定为领先6题');
        return;
    }
    roomConfig.winLead = leads;
    guestReady = false;
    renderRuleChips();
    refreshRoomPlayerCards();
    broadcastRuleChange();
}
window.changeRuleLead = changeRuleLead;

function changeRuleMeaningMode(mode) {
    if (!isHost) return;
    roomConfig.meaningMode = mode === 'random' ? 'random' : 'all';
    guestReady = false;
    renderRuleChips();
    refreshRoomPlayerCards();
    broadcastRuleChange();
}
window.changeRuleMeaningMode = changeRuleMeaningMode;

function toggleRoomBook(bookId) {
    if (!isHost) return;
    if (!roomConfig.selectedBooks) roomConfig.selectedBooks = [];

    const hasIt = isBookIdSelected(roomConfig.selectedBooks, bookId);
    if (hasIt) {
        roomConfig.selectedBooks = toggleBookIdInList(roomConfig.selectedBooks, bookId);
    } else {
        roomConfig.selectedBooks.push(bookId);
    }
    renderRoomBookChips();
    broadcastRuleChange();
}

let currentRoomBookCategory = 'english';

function switchRoomBookCategory(cat) {
    currentRoomBookCategory = cat;
    roomConfig.category = cat;
    document.querySelectorAll('#room-book-category-tabs .settings-cat-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-cat') === cat);
    });
    const importLabel = document.getElementById('room-import-label');
    if (importLabel) importLabel.innerText = cat === 'shici' ? '导入文言' : '导入词书';

    renderRoomBookChips();
    broadcastRuleChange();
}

function triggerRoomBookImport() {
    showToast('远程联机禁止选择本地词书');
}

async function handleRoomCustomBookUpload(e) {
    showToast('远程联机禁止选择本地词书');
}

function selectAllRoomBooks(selectAll = true) {
    if (!isHost) {
        showToast('仅房主可选择词书');
        return;
    }
    const allBooks = (BookManager.availableBooks && BookManager.availableBooks.length > 0)
        ? BookManager.availableBooks
        : BookManager.fallbackBooks;
    const isRanked = roomConfig && roomConfig.matchType === 'ranked';
    let targetBooks = allBooks.filter(b => (!BookManager.cloudFetchSuccess || b.id !== 'builtin_default') && (isRanked ? (typeof BookManager.hasBookStarRating === 'function' ? BookManager.hasBookStarRating(b) : !String(b.id).startsWith('custom_')) : true) && (currentRoomBookCategory === 'shici' ? isShiCiBook(b) : isEnglishBook(b)));
    if (!isRanked && window.customBooks) {
        const localMatched = window.customBooks.filter(b => (currentRoomBookCategory === 'shici' ? isShiCiBook(b) : isEnglishBook(b)));
        localMatched.forEach(lb => {
            if (!targetBooks.some(tb => tb.id === lb.id)) targetBooks.push(lb);
        });
    }

    if (selectAll) {
        targetBooks.forEach(b => {
            if (!roomConfig.selectedBooks.includes(b.id)) {
                roomConfig.selectedBooks.push(b.id);
            }
        });
    } else {
        const targetIds = new Set(targetBooks.map(b => b.id));
        roomConfig.selectedBooks = (roomConfig.selectedBooks || []).filter(id => !targetIds.has(id));
    }
    renderRoomBookChips();
    broadcastRuleChange();
}

function updateRoomBookSummaryUI() {
    const books = roomConfig.selectedBooks || [];
    const titleEl = document.getElementById('room-selected-books-title');
    const summaryEl = document.getElementById('room-selected-books-summary');
    const selectBtn = document.getElementById('btn-room-select-books');
    const isRanked = roomConfig && roomConfig.matchType === 'ranked';
    const roomOppoCtx = getRoomOpponentContextForMultiplier();

    if (!isHost) {
        const names = roomConfig.selectedBookNames || [];
        if (names.length > 0) {
            if (titleEl) titleEl.innerText = names.join(', ');
            if (summaryEl) summaryEl.innerText = books.length > 0 ? formatDuelBookSummaryWithDifficulty(books, isRanked, '房主已选', roomOppoCtx) : `房主已选 ${names.length} 本词书`;
        } else if (books.length > 0) {
            if (titleEl) titleEl.innerText = getBookNamesSummary(books);
            if (summaryEl) summaryEl.innerText = formatDuelBookSummaryWithDifficulty(books, isRanked, '房主已选', roomOppoCtx);
        } else {
            if (titleEl) titleEl.innerText = '等待房主选定词书...';
            if (summaryEl) summaryEl.innerText = '房主尚未选书';
        }
        if (selectBtn) selectBtn.style.display = 'none';
    } else {
        if (selectBtn) selectBtn.style.display = 'inline-flex';
        if (titleEl) titleEl.innerText = getBookNamesSummary(books);
        if (summaryEl) summaryEl.innerText = formatDuelBookSummaryWithDifficulty(books, isRanked, '已选', roomOppoCtx);
    }

    if (typeof BookManager !== 'undefined' && typeof BookManager.renderRankedMultiplierRow === 'function') {
        BookManager.renderRankedMultiplierRow('room-ranked-multiplier-row', books, isRanked, roomOppoCtx);
    }
}

function renderRoomBookChips() {
    updateRoomBookSummaryUI();
    refreshRoomPlayerCards();
}

function changeRuleMatchType(type) {
    if (!isHost) return;
    if (type === 'ranked') {
        const isHostGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
        if (isHostGuest) {
            showToast('游客禁止参与排位赛，请先登录账号');
            return;
        }
        if (guestName) {
            const isGuestUser = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(guestName) : (guestName.startsWith('游客'));
            if (isGuestUser) {
                showToast('对手为游客，不可选择排位赛（游客禁止参与排位赛）');
                return;
            }
        }
    }
    roomConfig.matchType = type;
    if (type === 'ranked') {
        roomConfig.mode = 'lead';
        roomConfig.winLead = 6;
        if (Array.isArray(roomConfig.selectedBooks)) {
            const beforeCount = roomConfig.selectedBooks.length;
            const sanitized = sanitizeDuelPresetBooks(roomConfig.selectedBooks, { excludeLocal: true });
            roomConfig.selectedBooks = sanitized.books;
            if (sanitized.removedCount > 0 || roomConfig.selectedBooks.length !== beforeCount) {
                showToast('排位赛仅支持已评星词书，已自动移除未评星词书');
            }
        }
    }
    guestReady = false;
    renderRuleChips();
    refreshRoomPlayerCards();
    broadcastRuleChange();
}
window.changeRuleMatchType = changeRuleMatchType;

function renderRuleChips() {
    const hasGuestInRoom = (typeof LevelManager !== 'undefined')
        ? (LevelManager.isGuestUser(currentUser) || (guestName && LevelManager.isGuestUser(guestName)))
        : (!currentUser || currentUser.startsWith('游客') || (guestName && guestName.startsWith('游客')));

    if (hasGuestInRoom && roomConfig.matchType === 'ranked') {
        roomConfig.matchType = 'friendly';
        if (isHost) broadcastRuleChange();
    }

    const isRanked = (roomConfig.matchType === 'ranked');
    if (isRanked) {
        roomConfig.mode = 'lead';
        roomConfig.winLead = 6;
    }

    document.querySelectorAll('#chips-match-type .md3-chip').forEach(el => {
        const val = el.getAttribute('data-match-type') || el.getAttribute('data-type');
        const isSel = (val === (roomConfig.matchType || 'ranked'));
        el.classList.toggle('selected', isSel);
        if (!isHost || (val === 'ranked' && hasGuestInRoom)) {
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
            el.style.cursor = 'default';
            el.style.opacity = isSel ? '1' : '0.4';
            if (val === 'ranked' && hasGuestInRoom) {
                el.title = '游客禁止参与排位赛';
            }
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.cursor = 'pointer';
            el.style.opacity = '1';
            el.title = '';
        }
    });

    document.querySelectorAll('#chips-duel-rule .md3-chip').forEach(el => {
        const val = el.getAttribute('data-rule');
        const isLead = (val === 'lead');
        el.classList.toggle('selected', val === (roomConfig.mode || 'lead'));
        if (isRanked) {
            el.classList.toggle('disabled', !isLead);
            el.style.pointerEvents = (isHost && isLead) ? 'auto' : 'none';
            el.style.cursor = (isHost && isLead) ? 'pointer' : 'default';
            el.style.opacity = isLead ? '1' : '0.35';
        } else {
            if (!isHost) {
                el.classList.add('disabled');
                el.style.pointerEvents = 'none';
                el.style.cursor = 'default';
                el.style.opacity = '1';
            } else {
                el.classList.remove('disabled');
                el.style.pointerEvents = 'auto';
                el.style.cursor = 'pointer';
                el.style.opacity = '1';
            }
        }
    });

    const groupLead = document.getElementById('group-duel-lead');
    const groupTimed = document.getElementById('group-duel-timed');
    if (groupLead) groupLead.style.display = (roomConfig.mode === 'timed') ? 'none' : 'block';
    if (groupTimed) groupTimed.style.display = (roomConfig.mode === 'timed') ? 'block' : 'none';

    document.querySelectorAll('#chips-time .md3-chip').forEach(el => {
        const val = parseInt(el.getAttribute('data-time'));
        const isSel = (val === (roomConfig.duration || 120));
        el.classList.toggle('selected', isSel);
        if (!isHost) {
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
            el.style.cursor = 'default';
            el.style.opacity = isSel ? '1' : '0.4';
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.cursor = 'pointer';
            el.style.opacity = '1';
        }
    });

    document.querySelectorAll('#chips-lead .md3-chip').forEach(el => {
        const val = parseInt(el.getAttribute('data-lead'));
        const isFixed6 = (val === 6);
        el.classList.toggle('selected', val === (roomConfig.winLead || 6));
        if (isRanked) {
            el.classList.toggle('disabled', !isFixed6);
            el.style.pointerEvents = (isHost && isFixed6) ? 'auto' : 'none';
            el.style.cursor = (isHost && isFixed6) ? 'pointer' : 'default';
            el.style.opacity = isFixed6 ? '1' : '0.35';
        } else {
            if (!isHost) {
                el.classList.add('disabled');
                el.style.pointerEvents = 'none';
                el.style.cursor = 'default';
                el.style.opacity = '1';
            } else {
                el.classList.remove('disabled');
                el.style.pointerEvents = 'auto';
                el.style.cursor = 'pointer';
                el.style.opacity = '1';
            }
        }
    });

    document.querySelectorAll('#chips-meaning-mode .md3-chip').forEach(el => {
        const val = el.getAttribute('data-meaning-mode');
        const isSel = (val === (roomConfig.meaningMode || 'all'));
        el.classList.toggle('selected', isSel);
        if (!isHost) {
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
            el.style.cursor = 'default';
            el.style.opacity = isSel ? '1' : '0.4';
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.cursor = 'pointer';
            el.style.opacity = '1';
        }
    });

    renderRoomBookChips();
}

function broadcastRuleChange() {
    const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
    if (!isHost || (!realtimeChannel && !hasXMeta)) return;
    const allBooks = (BookManager.availableBooks && BookManager.availableBooks.length > 0)
        ? BookManager.availableBooks
        : BookManager.fallbackBooks;
    const bookMap = {};
    allBooks.forEach(b => bookMap[b.id] = (b.rawName || b.name || '').replace(/^[📂📁\s]+/, ''));
    (window.customBooks || []).forEach(b => bookMap[b.id] = (b.rawName || b.name || '').replace(/^[📂📁\s]+/, ''));

    const selected = roomConfig.selectedBooks || [];
    // 将每一个选中的 ID 转为清晰的书名，杜绝传递 custom_xxx 给对方
    const bookNames = selected.map(id => {
        return bookMap[id] || (String(id).startsWith('custom_') ? '自定义词书' : id);
    });
    roomConfig.selectedBookNames = bookNames;

    if (realtimeChannel) {
        safeBroadcast(realtimeChannel, 'rule_update', { config: roomConfig });
    }
    if (hasXMeta) {
        const nextVer = MultiplayerTransport.bumpRuleVersion();
        syncHostXMetaRoomSnapshot({ ruleVer: nextVer });
    }
    refreshRoomPlayerCards();
}

async function createOnlineRoom() {
    if (isCurrentUserLoggedIn()) {
        enterMyExclusiveRoom();
    } else {
        showToast('游客无专属房间，请通过在线玩家列表发起对战');
    }
}

async function joinOnlineRoom(explicitCode, explicitHostUid) {
    const btnJoin = document.getElementById('btn-join-room');
    const codeInputEl = document.getElementById('join-room-code');
    const codeInput = String(explicitCode || (codeInputEl ? codeInputEl.value : '') || '').trim().toUpperCase();
    if (codeInput.length !== 6) return alert('请输入正确6位房间码！');

    if (btnJoin) {
        btnJoin.disabled = true;
        btnJoin.innerText = '正在验证房间...';
    }

    const enterVerifiedRoom = async (info) => {
        isHost = false;
        roomCode = codeInput;
        hostName = info.hostName || info.host || '房主';
        guestName = currentUser;
        activeRoomHostUid = info.hostUid || explicitHostUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(hostName) : '') || '';
        activeRoomPeerUid = activeRoomHostUid;
        if (info.hostRank) hostRank = info.hostRank;
        if (info.hostRating !== undefined) hostRating = info.hostRating;
        if (info.roomName || info.name) customRoomName = info.roomName || info.name;
        if (info.config) roomConfig = info.config;

        if (btnJoin) {
            btnJoin.disabled = false;
            btnJoin.innerText = '加入房间';
        }

        // 若目标房间支持 XMETA，立即执行握手写入并初始化访客 duel 行
        if (activeRoomHostUid && typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
            const myRankData = (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客'))
                ? LevelManager.getUserRankData(currentUser)
                : { rank: 1, rating: 0 };
            guestRank = myRankData.rank;
            guestRating = myRankData.rating;
            await MultiplayerTransport.guestHandshakeJoin(activeRoomHostUid, {
                roomCode: roomCode,
                guestName: currentUser,
                guestRank: guestRank,
                guestRating: guestRating
            });
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.NOT_READY, { forcePut: true }, true);
        }

        setupRoomLobbyUI(roomCode, customRoomName);
        connectSupabaseChannel(roomCode, activeRoomHostUid);
    };

    // 1. 双引擎并行快速查房：XMETA 国内专线 + Supabase rooms 表（无需依赖 2.6s WS 赌博式 Ping）
    try {
        const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
        const xmetaLookup = hasXMeta
            ? MultiplayerTransport.findXMetaRoomByCode(codeInput).catch(() => null)
            : Promise.resolve(null);
        const sbLookup = (typeof sbClient !== 'undefined' && sbClient)
            ? sbClient.from('rooms').select('*').eq('code', codeInput).eq('status', 'waiting').maybeSingle().then(r => r && r.data ? r.data : null).catch(() => null)
            : Promise.resolve(null);

        const [xRoom, sbRoom] = await Promise.all([xmetaLookup, sbLookup]);

        if (xRoom) {
            await enterVerifiedRoom(xRoom);
            return;
        }
        if (sbRoom && sbRoom.host) {
            const ageMs = Date.now() - new Date(sbRoom.updated_at || sbRoom.created_at || Date.now()).getTime();
            if (ageMs < 150000) {
                await enterVerifiedRoom({
                    hostName: sbRoom.host,
                    hostUid: explicitHostUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(sbRoom.host) : ''),
                    roomName: sbRoom.name,
                    config: sbRoom.config || {}
                });
                return;
            }
        }
    } catch (e) { }

    // 2. 兜底：若数据库与 XMETA 列表缓存均未命中，回落至 Supabase Realtime Ping 探测
    if (typeof sbClient === 'undefined' || !sbClient) {
        if (btnJoin) {
            btnJoin.disabled = false;
            btnJoin.innerText = '加入房间';
        }
        alert(`房间 ${codeInput} 不存在或房主已离线！`);
        return;
    }

    const testChannel = sbClient.channel(`game-room:${codeInput}`, {
        config: { presence: { key: currentUser } }
    });

    let verified = false;
    const timeoutTimer = setTimeout(() => {
        if (!verified) {
            try {
                testChannel.unsubscribe();
                sbClient.removeChannel(testChannel);
            } catch (e) {}
            if (btnJoin) {
                btnJoin.disabled = false;
                btnJoin.innerText = '加入房间';
            }
            alert(`房间 ${codeInput} 不存在或房主已离线！`);
        }
    }, 2600);

    testChannel
        .on('broadcast', { event: 'room_ack' }, async ({ payload }) => {
            if (payload && payload.isHost) {
                verified = true;
                clearTimeout(timeoutTimer);
                try {
                    testChannel.unsubscribe();
                    sbClient.removeChannel(testChannel);
                } catch (e) {}

                await enterVerifiedRoom({
                    hostName: payload.hostName,
                    hostUid: payload.hostUid || explicitHostUid || '',
                    config: payload.config
                });
            }
        })
        .subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
                safeBroadcast(testChannel, 'room_ping', { from: currentUser });
            }
        });
}

let guestRoomPollTimer = null;

function setupRoomLobbyUI(code, customName) {
    guestReady = false;
    document.getElementById('online-pre-join').style.display = 'none';
    document.getElementById('online-in-room').style.display = 'block';
    document.getElementById('display-room-code').innerText = code;
    document.getElementById('display-room-code').onclick = () => {
        const copyText = (text) => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
            }
            return fallbackCopy(text);
        };

        const fallbackCopy = (text) => {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                return Promise.resolve();
            } catch (err) {
                return Promise.reject(err);
            }
        };

        copyText(code).then(() => {
            showToast(`已复制房间码: ${code}`);
        }).catch(() => {
            showToast(`房间码: ${code} (请手动长按复制)`);
        });
    };

    const titleEl = document.getElementById('display-room-name');
    if (titleEl) {
        titleEl.innerText = customName || (typeof customRoomName !== 'undefined' && customRoomName ? customRoomName : '对战房间');
    }

    const delBtn = document.getElementById('btn-host-delete-room');
    if (delBtn) {
        const isLogged = isCurrentUserLoggedIn();
        const myExclusiveCode = isLogged ? getUserRoomCode(currentUser) : null;
        const isExclusiveRoom = isLogged && (code === myExclusiveCode);
        delBtn.style.display = (isHost && !isExclusiveRoom) ? 'inline-flex' : 'none';
    }

    // 彻底清空房间聊天记录，防止残留上一房间的消息
    const chatMessages = document.getElementById('room-chat-messages');
    if (chatMessages) {
        chatMessages.innerHTML = `<div style="text-align:center; font-size:0.75rem; color:var(--md-sys-color-outline); margin:auto;">房间已创建，欢迎和对手交流！</div>`;
    }

    // 核心兜底：P2 处于等待状态时，通过轻量轮询云端 rooms 表，确保即使跨网络环境下 WebSocket 丢弃了 game_start，也能立即感知开局并进入游戏
    if (guestRoomPollTimer) {
        clearInterval(guestRoomPollTimer);
        guestRoomPollTimer = null;
    }
    if (!isHost) {
        guestRoomPollTimer = setInterval(async () => {
            if (isPlayingMatch || !roomCode || isHost) {
                if (guestRoomPollTimer) {
                    clearInterval(guestRoomPollTimer);
                    guestRoomPollTimer = null;
                }
                return;
            }
            try {
                const { data } = await sbClient
                    .from('rooms')
                    .select('status, config')
                    .eq('code', roomCode)
                    .maybeSingle();
                if (data && data.status === 'playing' && data.config && (data.config.matchSeed || data.config.pool) && !isPlayingMatch) {
                    console.log('[Duel] P2 detected host started game via DB poll fallback');
                    if (guestRoomPollTimer) {
                        clearInterval(guestRoomPollTimer);
                        guestRoomPollTimer = null;
                    }
                    handleRemoteGameStart({
                        matchSeed: data.config.matchSeed || 0,
                        poolDigest: data.config.poolDigest || '',
                        poolCount: data.config.poolCount || 80,
                        pool: data.config.pool || null,
                        hostName: hostName,
                        hostAvatar: hostAvatar,
                        hostRank: data.config.hostRank || hostRank || 1,
                        hostRating: (data.config.hostRating !== undefined) ? data.config.hostRating : (hostRating || 0),
                        guestName: currentUser,
                        guestAvatar: guestAvatar || (currentUser ? getUserAvatar(currentUser) : ''),
                        guestRank: guestRank || 1,
                        guestRating: (guestRating !== undefined) ? guestRating : 0,
                        config: data.config,
                        startSeq: data.config.startSeq || data.config.gameStartedAt || 0
                    });
                }
            } catch (e) { }
        }, 1200);
    }

    renderRuleChips();
    refreshRoomPlayerCards();
}

function refreshRoomPlayerCards() {
    const p1NameEl = document.getElementById('room-p1-name');
    const p2NameEl = document.getElementById('room-p2-name');
    if (p1NameEl) p1NameEl.innerText = hostName || '等待房主...';

    const p1Img = document.getElementById('room-p1-avatar-img');
    const p1Icon = document.getElementById('room-p1-avatar-icon');
    let p1Avatar = hostAvatar || (hostName ? getUserAvatar(hostName) : '');
    if (p1Avatar && p1Avatar.startsWith('//')) p1Avatar = 'https:' + p1Avatar;
    if (p1Avatar && p1Img && p1Icon) {
        p1Img.src = p1Avatar;
        p1Img.style.display = 'block';
        p1Icon.style.display = 'none';
    } else if (p1Img && p1Icon) {
        p1Img.style.display = 'none';
        p1Icon.style.display = 'inline-flex';
    }

    const p2Img = document.getElementById('room-p2-avatar-img');
    const p2Icon = document.getElementById('room-p2-avatar-icon');
    const p2Badge = document.getElementById('room-p2-badge');

    if (guestName) {
        if (p2NameEl) p2NameEl.innerText = guestName;
        if (p2Badge) {
            if (guestReady) {
                p2Badge.innerText = '● 已准备';
                p2Badge.style.color = 'var(--md-sys-color-primary, #007aff)';
                p2Badge.style.fontWeight = 'bold';
            } else {
                p2Badge.innerText = '○ 未准备';
                p2Badge.style.color = 'var(--md-sys-color-outline, #888)';
                p2Badge.style.fontWeight = 'normal';
            }
        }
        let p2Avatar = guestAvatar || (guestName ? getUserAvatar(guestName) : '');
        if (p2Avatar && p2Avatar.startsWith('//')) p2Avatar = 'https:' + p2Avatar;
        if (p2Avatar && p2Img && p2Icon) {
            p2Img.src = p2Avatar;
            p2Img.style.display = 'block';
            p2Icon.style.display = 'none';
        } else if (p2Img && p2Icon) {
            p2Img.style.display = 'none';
            p2Icon.style.display = 'inline-flex';
            p2Icon.innerText = 'person';
        }
    } else {
        if (p2NameEl) p2NameEl.innerText = isHost ? '点击邀请玩家' : '等待对手加入...';
        if (p2Badge) {
            p2Badge.innerText = isHost ? '邀请对手' : '等待加入';
            p2Badge.style.color = '';
            p2Badge.style.fontWeight = 'normal';
        }
        if (p2Img) p2Img.style.display = 'none';
        if (p2Icon) {
            p2Icon.style.display = 'inline-flex';
            p2Icon.innerText = isHost ? 'person_add' : 'person';
        }
    }

    const startBtn = document.getElementById('online-start-btn');
    if (!startBtn) return;
    const totalBooks = (roomConfig.selectedBooks || []).length;
    if (isHost) {
        startBtn.classList.remove('btn-tonal');
        startBtn.classList.add('btn-filled');
        if (!guestName) {
            startBtn.disabled = true;
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">hourglass_empty</span><span class="btn-label-text">等待对手加入...</span>';
        } else if (!guestReady) {
            startBtn.disabled = true;
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">hourglass_top</span><span class="btn-label-text">等待对手准备...</span>';
        } else if (totalBooks === 0) {
            startBtn.disabled = true;
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">menu_book</span><span class="btn-label-text">请至少选择一本词书</span>';
        } else {
            startBtn.disabled = false;
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">play_arrow</span><span class="btn-label-text">开始对局</span>';
        }
    } else {
        if (!guestName) {
            startBtn.disabled = true;
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">sync</span><span class="btn-label-text">正在连接房间...</span>';
        } else if (guestReady) {
            startBtn.disabled = false;
            startBtn.classList.remove('btn-filled');
            startBtn.classList.add('btn-tonal');
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">check_circle</span><span class="btn-label-text">已准备 (点击取消)</span>';
        } else {
            startBtn.disabled = false;
            startBtn.classList.remove('btn-tonal');
            startBtn.classList.add('btn-filled');
            startBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px;">done</span><span class="btn-label-text">准备</span>';
        }
    }
}

// 修复：发送聊天消息时严格附带 roomCode，接入 Toy 文本安全合规拦截并双通道投递
let _isSendingRoomChat = false;
async function sendRoomChatMessage() {
    if (_isSendingRoomChat) return;
    const input = document.getElementById('room-chat-input');
    if (!input) return;
    const text = (input.value || '').trim();
    if (!text) return;
    const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
    if ((!realtimeChannel && !hasXMeta) || !roomCode) {
        showToast('未连接到房间');
        return;
    }
    _isSendingRoomChat = true;
    try {
        if (typeof window.checkToyInputSafety === 'function') {
            const safety = await window.checkToyInputSafety(text, {
                scene: 'room_chat',
                rejectedMessage: '消息包含不适宜内容，请修改后重试'
            });
            if (!safety.passed) {
                return;
            }
        }
        const msgPayload = {
            roomCode: roomCode, // 携带当前房间码
            sender: currentUser || (isHost ? '房主' : '挑战者'),
            text: text,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isHost: isHost
        };
        if (realtimeChannel) {
            safeBroadcast(realtimeChannel, 'room_chat', msgPayload);
        }
        if (hasXMeta) {
            MultiplayerTransport.sendXMetaChatMessage(roomCode, text).catch(() => { });
        }
        appendRoomChatMessage(msgPayload, true);
        input.value = '';
    } finally {
        _isSendingRoomChat = false;
    }
}

// 修复：接收聊天时严格校验 roomCode，并对双通道重复送达做 8 秒窗口去重
function handleReceiveRoomChatMessage(payload) {
    if (!payload || !payload.text) return;
    if (payload.roomCode && payload.roomCode !== roomCode) return; // 拦截非当前房间消息
    const now = Date.now();
    const dedupKey = `${payload.roomCode || roomCode}|${payload.sender || ''}|${payload.text}`;
    const lastTs = _recentRoomChatDedup.get(dedupKey) || 0;
    if (now - lastTs < 8000) return;
    _recentRoomChatDedup.set(dedupKey, now);
    if (_recentRoomChatDedup.size > 60) {
        for (const [k, t] of _recentRoomChatDedup.entries()) {
            if (now - t > 15000) _recentRoomChatDedup.delete(k);
        }
    }
    appendRoomChatMessage(payload, false);
}

function appendRoomChatMessage(data, isMine) {
    const container = document.getElementById('room-chat-messages');
    if (!container) return;
    const emptyNotice = container.querySelector('div[style*="margin:auto"]');
    if (emptyNotice) emptyNotice.remove();

    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${isMine ? 'mine' : 'theirs'}`;

    const metaSpan = document.createElement('div');
    metaSpan.className = 'chat-bubble-meta';
    metaSpan.innerHTML = `<strong>${isMine ? '我' : escapeHtml(data.sender || '对手')}</strong><span>${data.time || ''}</span>`;

    const textSpan = document.createElement('div');
    textSpan.className = 'chat-bubble-text';
    textSpan.innerText = data.text;

    bubble.appendChild(metaSpan);
    bubble.appendChild(textSpan);
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
}

function connectSupabaseChannel(code, hostUidOpt) {
    // 双方接受邀请后离开大厅 presence，加入独立的对战频道
    if (globalLobbyChannel) {
        try {
            globalLobbyChannel.untrack().catch(() => {});
        } catch (e) {}
    }

    if (hostUidOpt) {
        activeRoomHostUid = String(hostUidOpt);
        if (!isHost) activeRoomPeerUid = activeRoomHostUid;
    } else if (isHost && typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) {
        activeRoomHostUid = XMetaManager.getUid();
    } else if (!isHost && !activeRoomHostUid && hostName && typeof MultiplayerTransport !== 'undefined') {
        activeRoomHostUid = MultiplayerTransport.getUidByUsername(hostName) || '';
        activeRoomPeerUid = activeRoomHostUid;
    }

    // 启动 XMETA 对称双行房间/对局同步（国内专线高可靠同步 + 容灾）
    if (typeof MultiplayerTransport !== 'undefined') {
        const initialPeerUid = isHost
            ? (activeRoomPeerUid || MultiplayerTransport.getUidByUsername(guestName) || '')
            : (activeRoomHostUid || MultiplayerTransport.getUidByUsername(hostName) || '');
        if (initialPeerUid) activeRoomPeerUid = initialPeerUid;

        MultiplayerTransport.startRoomSync({
            isHost: isHost,
            roomCode: code,
            roomName: customRoomName || `${hostName || currentUser}的房间`,
            hostUid: activeRoomHostUid,
            peerUid: activeRoomPeerUid,
            callbacks: {
                onGuestJoined: (g) => {
                    if (!isHost || !g || !g.name) return;
                    const isNewGuest = (guestName !== g.name);
                    guestName = g.name;
                    guestAvatar = getUserAvatar(guestName);
                    if (g.uid) {
                        activeRoomPeerUid = String(g.uid);
                        MultiplayerTransport.updateRoomPeerUid(activeRoomPeerUid);
                    }
                    if (g.rank) guestRank = g.rank;
                    if (g.rating !== undefined) guestRating = g.rating;
                    if (isNewGuest) {
                        guestReady = false;
                        showToast(`玩家${guestName}已就位！`);
                    }
                    syncHostXMetaRoomSnapshot({ guestUid: activeRoomPeerUid, guestName: guestName });
                    refreshRoomPlayerCards();
                    updateRoomBookSummaryUI();
                },
                onGuestReady: ({ isReady, username }) => {
                    if (!isHost) return;
                    if (guestReady !== Boolean(isReady)) {
                        guestReady = Boolean(isReady);
                        refreshRoomPlayerCards();
                        showToast(guestReady ? `对手 [${username || guestName}] 已准备！` : `对手取消了准备`);
                    }
                },
                onGuestLeft: ({ name }) => {
                    if (!isHost || !guestName) return;
                    showToast(`玩家${name || guestName}已退出房间`);
                    guestName = '';
                    guestReady = false;
                    activeRoomPeerUid = '';
                    syncHostXMetaRoomSnapshot({ guestUid: '', guestName: '', clearHandshake: true });
                    refreshRoomPlayerCards();
                    updateRoomBookSummaryUI();
                },
                onRuleUpdate: (cfg, ex) => {
                    if (isHost || !cfg) return;
                    roomConfig = cfg;
                    if (ex && ex.name) {
                        customRoomName = ex.name;
                        const titleEl = document.getElementById('display-room-name');
                        if (titleEl) titleEl.innerText = customRoomName;
                    }
                    if (ex && ex.hostRank) hostRank = ex.hostRank;
                    if (ex && ex.hostRating !== undefined) hostRating = ex.hostRating;
                    if (guestReady) {
                        toggleGuestReady(false);
                        showToast('房主更新了规则，已重置准备状态');
                    } else {
                        showToast('规则已更新');
                    }
                    renderRuleChips();
                    refreshRoomPlayerCards();
                    updateRoomBookSummaryUI();
                },
                onChat: (chatPayload) => {
                    handleReceiveRoomChatMessage(chatPayload);
                },
                onSeedGameStart: (payload) => {
                    handleRemoteGameStart(payload);
                },
                onPeerScore: (payload) => {
                    handleRemoteScoreUpdate(Object.assign({ source: 'xmeta' }, payload));
                },
                onPeerGameOver: (payload) => {
                    if (isPlayingMatch && payload && payload.msg) {
                        endGame(payload.msg, false);
                    }
                },
                onKicked: (payload) => {
                    if (!isHost) {
                        alert((payload && payload.reason) || '您已被房主移出房间');
                        cleanUpAndBackToHub();
                    }
                },
                onRoomClosed: () => {
                    if (!isHost && !isPlayingMatch) {
                        alert('房主已离开房间，房间已解散。');
                        cleanUpAndBackToHub();
                    }
                },
                onBackToRoom: () => {
                    if (!isHost && !isPlayingMatch) {
                        setupRoomLobbyUI(roomCode, customRoomName);
                        switchView('view-online');
                        showToast('已返回房间');
                    }
                }
            }
        });

        // 访客加入房间后，立刻在 XMETA 写入自己的初始 duel 行与握手包
        if (!isHost && MultiplayerTransport.isXMetaReady()) {
            const myRankData = (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客'))
                ? LevelManager.getUserRankData(currentUser)
                : { rank: 1, rating: 0 };
            guestRank = myRankData.rank;
            guestRating = myRankData.rating;
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.NOT_READY, { forcePut: true }, true);
            if (activeRoomHostUid) {
                MultiplayerTransport.guestHandshakeJoin(activeRoomHostUid, {
                    roomCode: code,
                    guestName: currentUser,
                    guestRank: guestRank,
                    guestRating: guestRating
                }).catch(() => { });
            }
        }
    }

    if (realtimeChannel) {
        try {
            realtimeChannel.unsubscribe();
            sbClient.removeChannel(realtimeChannel);
        } catch (e) { }
        realtimeChannel = null;
    }

    realtimeChannel = sbClient.channel(`game-room:${code}`, {
        config: {
            broadcast: { ack: true, self: false },
            presence: { key: currentUser }
        }
    });

    realtimeChannel
        .on('broadcast', { event: 'room_ping' }, () => {
            if (isHost) {
                safeBroadcast(realtimeChannel, 'room_ack', {
                    isHost: true,
                    hostName: currentUser,
                    hostUid: activeRoomHostUid || '',
                    config: roomConfig
                });
            }
        })
        .on('broadcast', { event: 'player_ready_state' }, ({ payload }) => {
            if (typeof MultiplayerTransport !== 'undefined') MultiplayerTransport.markPeerAlive('supabase');
            if (isHost && payload) {
                guestReady = Boolean(payload.isReady);
                refreshRoomPlayerCards();
                showToast(guestReady ? `对手 [${payload.username || guestName}] 已准备！` : `对手取消了准备`);
            }
        })
        .on('broadcast', { event: 'player_joined' }, ({ payload }) => {
            if (typeof MultiplayerTransport !== 'undefined') MultiplayerTransport.markPeerAlive('supabase');
            if (payload.role === 'guest') {
                const isNewGuest = (guestName !== payload.name);
                guestName = payload.name;
                guestAvatar = payload.avatar || (guestName ? getUserAvatar(guestName) : '');
                if (payload.xmetaUid && typeof MultiplayerTransport !== 'undefined') {
                    activeRoomPeerUid = String(payload.xmetaUid);
                    MultiplayerTransport.registerUserUidMapping(guestName, activeRoomPeerUid);
                    MultiplayerTransport.updateRoomPeerUid(activeRoomPeerUid);
                }
                if (payload.rank) guestRank = payload.rank;
                if (payload.rating !== undefined) guestRating = payload.rating;
                if (isNewGuest) {
                    guestReady = false;
                    showToast(`玩家${guestName}已就位！`);
                }
                refreshRoomPlayerCards();
                updateRoomBookSummaryUI();
                if (isHost) {
                    const myRankData = (typeof LevelManager !== 'undefined') ? LevelManager.getUserRankData(currentUser) : { rank: 1, rating: 0 };
                    hostRank = myRankData.rank;
                    hostRating = myRankData.rating;
                    syncHostXMetaRoomSnapshot({ guestUid: activeRoomPeerUid, guestName: guestName });
                    safeBroadcast(realtimeChannel, 'room_sync', {
                        hostName: currentUser,
                        hostUid: activeRoomHostUid || '',
                        hostAvatar: getUserAvatar(currentUser),
                        hostRank: hostRank,
                        hostRating: hostRating,
                        guestName: guestName,
                        guestAvatar: guestAvatar,
                        guestRank: guestRank,
                        guestRating: guestRating,
                        config: roomConfig
                    });
                }
            }
        })
        .on('broadcast', { event: 'room_sync' }, ({ payload }) => {
            if (typeof MultiplayerTransport !== 'undefined') MultiplayerTransport.markPeerAlive('supabase');
            hostName = payload.hostName;
            guestName = payload.guestName;
            if (payload.hostUid && typeof MultiplayerTransport !== 'undefined') {
                activeRoomHostUid = String(payload.hostUid);
                activeRoomPeerUid = activeRoomHostUid;
                MultiplayerTransport.registerUserUidMapping(hostName, activeRoomHostUid);
                MultiplayerTransport.updateRoomPeerUid(activeRoomHostUid);
            }
            if (payload.hostAvatar) hostAvatar = payload.hostAvatar;
            if (payload.guestAvatar) guestAvatar = payload.guestAvatar;
            if (payload.hostRank) hostRank = payload.hostRank;
            if (payload.hostRating !== undefined) hostRating = payload.hostRating;
            if (payload.guestRank) guestRank = payload.guestRank;
            if (payload.guestRating !== undefined) guestRating = payload.guestRating;
            if (payload.roomName) {
                customRoomName = payload.roomName;
                const titleEl = document.getElementById('display-room-name');
                if (titleEl) titleEl.innerText = customRoomName;
            }
            if (payload.config) roomConfig = payload.config;
            renderRuleChips();
            refreshRoomPlayerCards();
            updateRoomBookSummaryUI();
        })
        .on('broadcast', { event: 'rule_update' }, ({ payload }) => {
            if (typeof MultiplayerTransport !== 'undefined') MultiplayerTransport.markPeerAlive('supabase');
            if (!isHost && payload.config) {
                roomConfig = payload.config;
                if (guestReady) {
                    toggleGuestReady(false);
                    showToast('房主更新了规则，已重置准备状态');
                } else {
                    showToast(`规则已更新`);
                }
                renderRuleChips();
                refreshRoomPlayerCards();
            }
        })
        .on('broadcast', { event: 'sync_back_to_room' }, () => {
            if (!isHost) {
                setupRoomLobbyUI(roomCode, customRoomName);
                switchView('view-online');
                showToast('已返回房间');
            }
        })
        .on('broadcast', { event: 'player_left' }, ({ payload }) => {
            if (payload.role === 'guest') {
                showToast(`玩家${guestName}已退出房间`);
                guestName = '';
                guestReady = false;
                activeRoomPeerUid = '';
                syncHostXMetaRoomSnapshot({ guestUid: '', guestName: '', clearHandshake: true });
                refreshRoomPlayerCards();
                updateRoomBookSummaryUI();
            }
        })
        .on('broadcast', { event: 'host_closed_and_kick' }, () => {
            if (!isHost) {
                alert('房主已关闭页面或离开房间，您已被移出房间。');
                cleanUpAndBackToHub();
            }
        })
        .on('broadcast', { event: 'kick_player' }, ({ payload }) => {
            if (!isHost && payload && payload.target === currentUser) {
                alert(payload.reason || '您已被房主移出房间');
                cleanUpAndBackToHub();
            }
        })
        .on('broadcast', { event: 'room_closed' }, () => {
            if (!isHost) {
                alert('房间已解散。');
                cleanUpAndBackToHub();
            }
        })
        .on('broadcast', { event: 'room_disbanded' }, ({ payload }) => {
            if (!isHost) {
                alert(payload?.message || '房间已被删除');
                cleanUpAndBackToHub();
            }
        })
        .on('broadcast', { event: 'room_chat' }, ({ payload }) => {
            if (typeof MultiplayerTransport !== 'undefined') MultiplayerTransport.markPeerAlive('supabase');
            handleReceiveRoomChatMessage(payload);
        })
        .on('broadcast', { event: 'game_start' }, ({ payload }) => {
            if (typeof MultiplayerTransport !== 'undefined') MultiplayerTransport.markPeerAlive('supabase');
            // 接收方收到开局与词库种子广播，立即回传 ACK
            if (payload && payload.msgId && realtimeChannel) {
                safeBroadcast(realtimeChannel, `ack_${payload.msgId}`, {
                    msgId: payload.msgId,
                    from: currentUser,
                    to: payload.hostName
                });
            }
            handleRemoteGameStart(payload);
        })
        .on('broadcast', { event: 'score_sync' }, ({ payload }) => {
            handleRemoteScoreUpdate(Object.assign({ source: 'supabase' }, payload));
        })
        .on('broadcast', { event: 'score_update' }, ({ payload }) => {
            handleRemoteScoreUpdate(Object.assign({ source: 'supabase' }, payload));
        })
        .on('broadcast', { event: 'game_over' }, ({ payload }) => {
            endGame(payload.msg, false);
        })
        // === 防瞬断判负：对局中采用 15 秒断线重连宽限 + XMETA 专线存活兜底 ===
        .on('presence', { event: 'leave' }, ({ leftPresences }) => {
            leftPresences.forEach(p => {
                const isRelevantPeer = (isHost && p.key === guestName) || (!isHost && p.key === hostName);
                if (!isRelevantPeer) return;

                if (typeof MultiplayerTransport !== 'undefined') {
                    MultiplayerTransport.triggerPeerDisconnectGrace({
                        source: 'supabase',
                        onImmediateLobbyLeave: () => {
                            if (isHost && p.key === guestName) {
                                showToast(`玩家${guestName}已断开连接`);
                                guestName = '';
                                guestReady = false;
                                activeRoomPeerUid = '';
                                syncHostXMetaRoomSnapshot({ guestUid: '', guestName: '', clearHandshake: true });
                                refreshRoomPlayerCards();
                                updateRoomBookSummaryUI();
                            } else if (!isHost && p.key === hostName) {
                                alert('房主已断开连接并离开房间，您已被移出房间。');
                                cleanUpAndBackToHub();
                            }
                        },
                        onGraceExpired: () => {
                            if (isPlayingMatch) {
                                const winText = isHost
                                    ? '🎉 对手断开连接超时退出，你获得了胜利！'
                                    : '🎉 房主断开连接超时退出，你获得了胜利！';
                                endGame(winText, false);
                            }
                        }
                    });
                } else if (isPlayingMatch) {
                    if (isHost && p.key === guestName) {
                        endGame('🎉 对手断开连接退出房间，你获得了胜利！', false);
                    } else if (!isHost && p.key === hostName) {
                        endGame('🎉 房主断开连接退出房间，你获得了胜利！', false);
                    }
                }
            });
        })
        .on('presence', { event: 'join' }, ({ newPresences }) => {
            if (typeof MultiplayerTransport !== 'undefined' && Array.isArray(newPresences)) {
                newPresences.forEach(p => {
                    if ((isHost && p.key === guestName) || (!isHost && p.key === hostName)) {
                        MultiplayerTransport.markPeerAlive('supabase');
                    }
                });
            }
        })
        .subscribe(async (status) => {
            if (typeof MultiplayerTransport !== 'undefined') {
                MultiplayerTransport.setSupabaseRoomStatus(status);
            }
            if (status === 'SUBSCRIBED') {
                await realtimeChannel.track({ name: currentUser, isHost });
                if (!isHost) {
                    const myRankData = (typeof LevelManager !== 'undefined') ? LevelManager.getUserRankData(currentUser) : { rank: 1, rating: 0 };
                    guestRank = myRankData.rank;
                    guestRating = myRankData.rating;
                    const myXMetaUid = (typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) ? XMetaManager.getUid() : '';
                    safeBroadcast(realtimeChannel, 'player_joined', {
                        name: currentUser,
                        avatar: getUserAvatar(currentUser),
                        role: 'guest',
                        xmetaUid: myXMetaUid,
                        rank: myRankData.rank,
                        rating: myRankData.rating
                    });
                }
            }
        });
}

async function leaveOnlineLobby(confirmNeeded = false) {
    if (confirmNeeded && !confirm('确认退出当前房间吗？')) return;

    if (isPlayingMatch) {
        applyForfeitPenalty();
        isPlayingMatch = false;
    }

    const codeToLeave = roomCode;
    const wasHost = isHost;

    if (realtimeChannel) {
        if (wasHost) {
            safeBroadcast(realtimeChannel, 'room_closed', {});
        } else {
            safeBroadcast(realtimeChannel, 'player_left', { name: currentUser, role: 'guest' });
        }
    }

    if (typeof MultiplayerTransport !== 'undefined') {
        if (wasHost) {
            MultiplayerTransport.closeHostRoom();
        } else {
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.IDLE, {}, true);
        }
        MultiplayerTransport.stopRoomSync();
    }

    // 如果是房主退出具体房间：
    if (wasHost && codeToLeave) {
        const isLogged = isCurrentUserLoggedIn();
        const myExclusiveCode = isLogged ? getUserRoomCode(currentUser) : null;
        const isTemp = (codeToLeave !== myExclusiveCode);

        try {
            if (isTemp) {
                await sbClient.from('rooms').delete().eq('code', codeToLeave);
            } else {
                await sbClient.from('rooms').update({ status: 'closed', player_count: 0 }).eq('code', codeToLeave);
            }
        } catch (e) { }

        // 2. 广播通知他人立刻移除该房间
        if (globalLobbyChannel) {
            safeBroadcast(globalLobbyChannel, 'room_state_change', { action: 'hide', code: codeToLeave });
        }
    }

    cleanUpAndBackToHub();

    if (typeof fetchOnlineRoomsList === 'function') {
        fetchOnlineRoomsList();
    }
}

function cleanUpAndBackToHub() {
    if (guestRoomPollTimer) {
        clearInterval(guestRoomPollTimer);
        guestRoomPollTimer = null;
    }
    if (gameTimer) clearInterval(gameTimer);
    if (p1State && p1State.timerId) clearInterval(p1State.timerId);
    resetAllGameAlertsAndFeedback();

    if (realtimeChannel) {
        try {
            realtimeChannel.unsubscribe();
            sbClient.removeChannel(realtimeChannel);
        } catch (e) { }
        realtimeChannel = null;
    }
    if (typeof MultiplayerTransport !== 'undefined') {
        MultiplayerTransport.stopRoomSync();
        MultiplayerTransport.setSupabaseRoomStatus('CLOSED');
    }
    roomCode = null;
    isHost = false;
    hostName = '';
    guestName = '';
    activeRoomHostUid = '';
    activeRoomPeerUid = '';
    _activeMatchStartKey = '';
    _isStartingRemoteMatch = false;
    isPlayingMatch = false;
    if (typeof updateMyLobbyPresence === 'function') updateMyLobbyPresence();

    document.getElementById('online-pre-join').style.display = 'flex';
    document.getElementById('online-in-room').style.display = 'none';
    const btnJoin = document.getElementById('btn-join-room');
    if (btnJoin) {
        btnJoin.disabled = false;
        btnJoin.innerText = '加入房间';
    }
    switchView('view-hub', { direction: 'back' });
}

async function startOnlineGame() {
    if (!isHost) {
        toggleGuestReady();
        return;
    }
    if (!guestName) {
        showToast('等待对手加入...');
        return;
    }
    if (!guestReady) {
        showToast('请等待对手准备完成！');
        return;
    }
    if (roomConfig.matchType === 'ranked') {
        const hostIsGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
        const guestIsGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(guestName) : (!guestName || guestName.startsWith('游客'));
        if (hostIsGuest || guestIsGuest) {
            showToast('检测到游客玩家，游客禁止参与排位赛！请切换为友谊赛');
            return;
        }
    }
    if (!roomConfig.selectedBooks || roomConfig.selectedBooks.length === 0) {
        showToast('请至少选择一本词书！');
        refreshRoomPlayerCards();
        return;
    }
    const startBtn = document.getElementById('online-start-btn');
    if (startBtn) {
        startBtn.disabled = true;
        startBtn.innerText = '正在准备词库...';
    }

    try {
        const isRankedRoom = (roomConfig.matchType === 'ranked');
        if (isRankedRoom) {
            const sanitized = sanitizeDuelPresetBooks(roomConfig.selectedBooks, { excludeLocal: true });
            roomConfig.selectedBooks = sanitized.books;
        }
        // 排位赛严格禁用词书分类/类型筛选，始终加载所选词书完整词库
        const words = await BookManager.loadMultipleBooks(roomConfig.selectedBooks, !isRankedRoom);
        const matchSeed = ((Math.floor(Math.random() * 0x7fffffff) ^ Date.now()) >>> 0) || 13579;
        const poolCount = 80;
        const meaningMode = roomConfig.meaningMode || 'all';
        const sharedPool = (typeof generateDeterministicDuelPool === 'function')
            ? generateDeterministicDuelPool(words, poolCount, meaningMode, matchSeed)
            : generateShuffledPoolFromWords(words, poolCount, meaningMode);
        const poolDigest = (typeof computeDuelPoolDigest === 'function') ? computeDuelPoolDigest(sharedPool) : '';
        const hasCustomLocalBook = (roomConfig.selectedBooks || []).some(id => String(id).startsWith('custom_'));
        const startSeq = (typeof MultiplayerTransport !== 'undefined') ? MultiplayerTransport.bumpStartSeq() : Date.now();
        const myRankData = (typeof LevelManager !== 'undefined') ? LevelManager.getUserRankData(currentUser) : { rank: 1, rating: 0 };
        hostRank = myRankData.rank;
        hostRating = myRankData.rating;

        // 轻量极速开局信令（仅 ~300 字节，含 matchSeed；仅当存在非云端本地词书时附带完整 pool 兜底）
        const compactStartPayload = {
            matchSeed: matchSeed,
            poolDigest: poolDigest,
            poolCount: poolCount,
            startSeq: startSeq,
            selectedBooks: roomConfig.selectedBooks,
            meaningMode: meaningMode,
            hostName: currentUser,
            hostUid: activeRoomHostUid || '',
            hostAvatar: getUserAvatar(currentUser),
            hostRank: hostRank,
            hostRating: hostRating,
            guestName: guestName,
            guestAvatar: guestAvatar || (guestName ? getUserAvatar(guestName) : ''),
            guestRank: guestRank || 1,
            guestRating: (guestRating !== undefined) ? guestRating : 0,
            config: roomConfig
        };
        if (hasCustomLocalBook) {
            compactStartPayload.pool = sharedPool;
        }

        // 1. XMETA 国内专线开局同步（写入房主 room 行与初始 duel 行，2048B 内极速送达）
        if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
            syncHostXMetaRoomSnapshot({
                status: 'playing',
                matchSeed: matchSeed,
                poolDigest: poolDigest,
                startSeq: startSeq,
                gameStartTs: Date.now()
            });
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.PLAYING, { score: 0, total: 0, forcePut: true }, true);
        }

        // 2. Supabase Realtime ACK 广播（约 300B，不再发送 25KB 大包）
        if (realtimeChannel) {
            if (typeof sendReliableBroadcast === 'function') {
                sendReliableBroadcast(realtimeChannel, 'game_start', compactStartPayload, 3000, 3)
                    .then(() => {
                        console.log('[Duel] 对手已确认接收种子开局信号');
                    })
                    .catch(err => {
                        console.warn('[Duel] game_start ACK 等待超时:', err);
                    });
            }
            safeBroadcast(realtimeChannel, 'game_start', compactStartPayload);
        }

        // 3. 双保险：在云端 rooms 表写入 playing 状态与 matchSeed（大幅缩减 DB 带宽占用）
        if (sbClient && roomCode) {
            const dbConfig = {
                ...roomConfig,
                matchSeed: matchSeed,
                poolDigest: poolDigest,
                poolCount: poolCount,
                startSeq: startSeq,
                gameStartedAt: Date.now(),
                hostRank: hostRank,
                hostRating: hostRating,
                guestRank: compactStartPayload.guestRank,
                guestRating: compactStartPayload.guestRating
            };
            if (hasCustomLocalBook) {
                dbConfig.pool = sharedPool;
            }
            sbClient.from('rooms').update({
                status: 'playing',
                config: dbConfig,
                updated_at: new Date().toISOString()
            }).eq('code', roomCode).then(() => { }).catch(() => { });
        }

        await handleRemoteGameStart(Object.assign({}, compactStartPayload, { pool: sharedPool }));
    } catch (err) {
        alert('准备词库失败：' + err.message);
        refreshRoomPlayerCards();
    }
}

function renderArenaPlayersUI(myName, myAvatar, oppoName, oppoAvatar) {
    const myNameEl = document.getElementById('arena-my-name');
    const oppoNameEl = document.getElementById('arena-oppo-name');
    if (myNameEl) myNameEl.innerText = myName || '我方';
    if (oppoNameEl) oppoNameEl.innerText = oppoName || '对手';

    if (myAvatar && typeof myAvatar === 'string' && myAvatar.startsWith('//')) myAvatar = 'https:' + myAvatar;
    if (oppoAvatar && typeof oppoAvatar === 'string' && oppoAvatar.startsWith('//')) oppoAvatar = 'https:' + oppoAvatar;

    // 绑定我方头像
    const myImg = document.getElementById('arena-my-avatar-img');
    const myIcon = document.getElementById('arena-my-avatar-icon');
    if (myAvatar && myImg && myIcon) {
        myImg.src = myAvatar;
        myImg.style.display = 'block';
        myIcon.style.display = 'none';
    } else if (myImg && myIcon) {
        myImg.style.display = 'none';
        myIcon.style.display = 'inline-flex';
    }

    // 绑定对手头像（完全独立，不混淆）
    const oppoImg = document.getElementById('arena-oppo-avatar-img');
    const oppoIcon = document.getElementById('arena-oppo-avatar-icon');
    if (oppoAvatar === 'robot' || (oppoName && oppoName.includes('系统AI'))) {
        if (oppoImg) oppoImg.style.display = 'none';
        if (oppoIcon) {
            oppoIcon.style.display = 'inline-flex';
            oppoIcon.innerText = 'smart_toy';
        }
    } else if (oppoAvatar && oppoImg && oppoIcon) {
        oppoImg.src = oppoAvatar;
        oppoImg.style.display = 'block';
        oppoIcon.style.display = 'none';
        oppoIcon.innerText = 'person';
    } else if (oppoImg && oppoIcon) {
        oppoImg.style.display = 'none';
        oppoIcon.style.display = 'inline-flex';
        oppoIcon.innerText = 'person';
    }
}

async function handleRemoteGameStart(payload) {
    if (!payload) return;
    const startKey = `${roomCode || ''}:${payload.matchSeed || ''}:${payload.startSeq || ''}`;
    if (isPlayingMatch || (_isStartingRemoteMatch && startKey && _activeMatchStartKey === startKey)) {
        return;
    }
    if (startKey && startKey !== '::' && _activeMatchStartKey === startKey) {
        return;
    }
    _isStartingRemoteMatch = true;
    _activeMatchStartKey = startKey;

    try {
        if (payload.config) roomConfig = payload.config;
        let poolData = Array.isArray(payload.pool) && payload.pool.length > 0 ? payload.pool : [];

        // 确定性种子极速建池：无须等待 25KB 题库网络传输，双方本地按相同 matchSeed 生成 100% 一致的 80 题
        if (poolData.length === 0 && payload.matchSeed) {
            const targetBooks = Array.isArray(payload.selectedBooks) && payload.selectedBooks.length > 0
                ? payload.selectedBooks
                : ((roomConfig && Array.isArray(roomConfig.selectedBooks) && roomConfig.selectedBooks.length > 0)
                    ? roomConfig.selectedBooks
                    : ['books/高中/高中考纲.json']);
            const isRankedRoom = (roomConfig && roomConfig.matchType === 'ranked');
            const words = await BookManager.loadMultipleBooks(targetBooks, !isRankedRoom);
            const meaningMode = payload.meaningMode || (roomConfig && roomConfig.meaningMode) || 'all';
            const count = Number(payload.poolCount || 80);
            poolData = (typeof generateDeterministicDuelPool === 'function')
                ? generateDeterministicDuelPool(words, count, meaningMode, payload.matchSeed)
                : generateShuffledPoolFromWords(words, count, meaningMode);
        }

        gameMode = 'online';
        isPlayingMatch = true;
        if (currentIncomingInvite) {
            declineMatchInvite(false, { isBusy: true, silent: true });
        }
        if (guestRoomPollTimer) {
            clearInterval(guestRoomPollTimer);
            guestRoomPollTimer = null;
        }
        if (typeof MultiplayerTransport !== 'undefined') {
            MultiplayerTransport.resetBattleSyncCounters();
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.PLAYING, { score: 0, total: 0 }, true);
        }
        if (typeof updateMyLobbyPresence === 'function') updateMyLobbyPresence();

        if (payload.hostAvatar) hostAvatar = payload.hostAvatar;
        if (payload.guestAvatar) guestAvatar = payload.guestAvatar;
        if (payload.hostRank) hostRank = payload.hostRank;
        if (payload.hostRating !== undefined) hostRating = payload.hostRating;
        if (payload.guestRank) guestRank = payload.guestRank;
        if (payload.guestRating !== undefined) guestRating = payload.guestRating;

        if (isHost) {
            currentMatchOppoRank = payload.guestRank || guestRank || 1;
            currentMatchOppoRating = (payload.guestRating !== undefined) ? payload.guestRating : (guestRating || 0);
        } else {
            currentMatchOppoRank = payload.hostRank || hostRank || 1;
            currentMatchOppoRating = (payload.hostRating !== undefined) ? payload.hostRating : (hostRating || 0);
        }

        const oppoName = isHost ? payload.guestName : payload.hostName;
        const oppoAvatar = isHost ? (guestAvatar || getUserAvatar(oppoName)) : (hostAvatar || getUserAvatar(oppoName));
        const myAvatar = getUserAvatar(currentUser);

        renderArenaPlayersUI(currentUser, myAvatar, oppoName, oppoAvatar);

        const myScoreEl = document.getElementById('arena-my-score');
        const oppoScoreEl = document.getElementById('arena-oppo-score');
        if (myScoreEl) myScoreEl.innerText = '0';
        if (oppoScoreEl) oppoScoreEl.innerText = '0';

        const isTimed = (roomConfig.mode === 'timed');
        const modeBadgeTxt = (roomConfig.matchType === 'friendly') ? '【友谊赛】' : '【排位赛】';
        const ruleSummaryText = isTimed ? `${modeBadgeTxt} 限时抢分 (${Math.round((roomConfig.duration || 120) / 60)}分钟)` : `${modeBadgeTxt} 领先 ${roomConfig.winLead || 6} 题胜出`;

        const tugWrap = document.getElementById('arena-gauge-tug-wrap');
        if (tugWrap) tugWrap.style.display = 'flex';
        const ruleSum = document.getElementById('arena-tug-rule-summary');
        if (ruleSum) ruleSum.innerText = ruleSummaryText;
        const timerEl = document.getElementById('arena-tug-timer');
        if (timerEl) timerEl.style.display = isTimed ? 'inline-block' : 'none';

        const playerPool = [...poolData];
        resetPlayerState(p1State, playerPool);
        p2State.score = 0;
        p2State.total = 0;

        renderQuestion(p1State);

        timeLeft = roomConfig.duration || 120;
        renderArenaGauge();
        clearInterval(gameTimer);
        if (isTimed) {
            gameTimer = setInterval(() => {
                timeLeft--;
                renderArenaGauge();
                if (timeLeft <= 0) {
                    clearInterval(gameTimer);
                    const diff = p1State.score - p2State.score;
                    let myMsg = "🤝 势均力敌，握手言和！";
                    let peerMsg = "🤝 势均力敌，握手言和！";
                    if (diff > 0) {
                        myMsg = "🎉 恭喜获胜！";
                        peerMsg = "💔 遗憾战败！";
                    } else if (diff < 0) {
                        myMsg = "💔 遗憾战败！";
                        peerMsg = "🎉 恭喜获胜！";
                    }
                    safeBroadcast(realtimeChannel, 'game_over', { msg: peerMsg });
                    if (typeof MultiplayerTransport !== 'undefined') {
                        pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.FINISHED, { gameOverMsg: peerMsg, finishTs: Date.now() }, true);
                    }
                    endGame(myMsg, false);
                }
            }, 1000);
        }

        switchView('view-game');
    } catch (err) {
        console.error('[handleRemoteGameStart] Start game error:', err);
        switchView('view-game');
    } finally {
        _isStartingRemoteMatch = false;
    }
}

function handleRemoteScoreUpdate(payload) {
    if (!payload) return;
    if (typeof MultiplayerTransport !== 'undefined') {
        MultiplayerTransport.markPeerAlive(payload.source || 'supabase');
    }
    const nextScore = Number(payload.score);
    if (isNaN(nextScore) || nextScore < p2State.score) return;
    p2State.score = nextScore;
    if (payload.total !== undefined && !isNaN(Number(payload.total))) {
        p2State.total = Math.max(p2State.total || 0, Number(payload.total));
    }
    const oppoScoreEl = document.getElementById('arena-oppo-score');
    if (oppoScoreEl) oppoScoreEl.innerText = `${p2State.score}`;
    renderArenaGauge();
    checkOnlineWinCondition();
}

function resetAllGameAlertsAndFeedback() {
    // 1. Arena / Online / AI 对决提示框、遮罩与计时器清理
    const p1Cooldown = document.getElementById('p1-cooldown');
    if (p1Cooldown) p1Cooldown.classList.remove('active');
    const p1RevEl = document.getElementById('p1-cooldown-reveal');
    if (p1RevEl) p1RevEl.style.display = 'none';
    const p1BarWrap = document.getElementById('p1-cooldown-bar-wrap');
    if (p1BarWrap) p1BarWrap.style.display = 'none';
    const arenaComp = document.getElementById('arena-phrase-compare');
    if (arenaComp) arenaComp.style.display = 'none';
    const arenaTip = document.getElementById('arena-penalty-tip');
    if (arenaTip) arenaTip.innerText = '';
    if (typeof p1State !== 'undefined' && p1State && p1State.timerId) {
        clearInterval(p1State.timerId);
        p1State.timerId = null;
    }
    if (typeof p1State !== 'undefined' && p1State) {
        p1State.frozen = false;
        p1State.answeringLock = false;
    }

    // 2. Wordle (单词解谜) 提示框与结果框彻底重置
    const riddleHintBox = document.getElementById('riddle-hint-box');
    if (riddleHintBox) riddleHintBox.style.display = 'none';
    const riddleHintTitle = document.getElementById('riddle-hint-title');
    if (riddleHintTitle) riddleHintTitle.innerText = '提示 (1/4)';
    const riddleHintStepTip = document.getElementById('riddle-hint-step-tip');
    if (riddleHintStepTip) riddleHintStepTip.innerText = '点击下方【提示】可继续解锁';
    const riddleHintContent = document.getElementById('riddle-hint-content');
    if (riddleHintContent) riddleHintContent.innerHTML = '';
    const riddleResBox = document.getElementById('riddle-result-box');
    if (riddleResBox) riddleResBox.style.display = 'none';
    const riddleHintCount = document.getElementById('riddle-hint-count');
    if (riddleHintCount) riddleHintCount.innerText = '0/4';

    // 3. 希沃本地对决红蓝双方惩罚遮罩与反馈清理
    ['p1', 'p2'].forEach(player => {
        const freezeOverlay = document.getElementById(`local-freeze-${player}`);
        if (freezeOverlay) freezeOverlay.style.display = 'none';
        const freezeInfo = document.getElementById(`local-freeze-info-${player}`);
        if (freezeInfo) freezeInfo.style.display = 'none';
        const freezeBar = document.getElementById(`local-freeze-bar-${player}`);
        if (freezeBar) freezeBar.style.width = '0%';
        const tipEl = document.getElementById(`local-penalty-tip-${player}`);
        if (tipEl) tipEl.style.display = 'none';
        const phraseComp = document.getElementById(`local-phrase-compare-${player}`);
        if (phraseComp) phraseComp.style.display = 'none';
    });

    // 4. 默写模式结果反馈卡片清理（若处于已答题状态，保留答案卡展示）
    const dictFeedback = document.getElementById('dictation-feedback-card');
    if (dictFeedback) {
        if (!(typeof dictationState !== 'undefined' && dictationState && dictationState.answered && dictationState.currentQ)) {
            dictFeedback.style.display = 'none';
        }
    }

    // 5. 单人练习词组比对卡片清理
    const singleComp = document.getElementById('single-phrase-compare');
    if (singleComp) singleComp.style.display = 'none';
}

// 确定性伪随机重排算法 (Mulberry32)：第一轮抽取的题组完成后，无缝衔接下一组，确保双方题目与顺序100%一致
function generateDeterministicNextBatch(basePool, roundIndex) {
    if (!basePool || basePool.length === 0) return [];
    let seed = 0;
    for (let i = 0; i < basePool.length; i++) {
        const str = basePool[i].word || '';
        for (let j = 0; j < str.length; j++) {
            seed = (seed * 31 + str.charCodeAt(j)) | 0;
        }
    }
    seed = (seed ^ (roundIndex * 1000003 + 0x9e3779b9)) | 0;

    function prng() {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    const nextBatch = basePool.map(q => {
        try {
            return JSON.parse(JSON.stringify(q));
        } catch (e) {
            return Object.assign({}, q);
        }
    });

    for (let i = nextBatch.length - 1; i > 0; i--) {
        const j = Math.floor(prng() * (i + 1));
        const temp = nextBatch[i];
        nextBatch[i] = nextBatch[j];
        nextBatch[j] = temp;
    }
    return nextBatch;
}
window.generateDeterministicNextBatch = generateDeterministicNextBatch;

function ensurePoolCapacity(state, targetIdx) {
    if (!state) return;
    if (!state.basePool || state.basePool.length === 0) {
        if (state.pool && state.pool.length > 0) {
            state.basePool = state.pool.map(q => {
                try { return JSON.parse(JSON.stringify(q)); } catch (e) { return Object.assign({}, q); }
            });
        } else {
            return;
        }
    }
    if (!state.basePool || state.basePool.length === 0) return;

    while (state.pool.length <= targetIdx) {
        const roundNum = Math.floor(state.pool.length / state.basePool.length) + 1;
        const nextBatch = generateDeterministicNextBatch(state.basePool, roundNum);
        if (!nextBatch || nextBatch.length === 0) break;
        state.pool.push(...nextBatch);
    }
}
window.ensurePoolCapacity = ensurePoolCapacity;

function resetPlayerState(state, pool) {
    resetAllGameAlertsAndFeedback();
    if (state.timerId) clearInterval(state.timerId);
    state.score = 0;
    state.total = 0;
    state.currentIdx = 0;
    state.frozen = false;
    state.answeringLock = false;
    const safeList = Array.isArray(pool) ? [...pool] : [];
    state.basePool = safeList.map(q => {
        try { return JSON.parse(JSON.stringify(q)); } catch (e) { return Object.assign({}, q); }
    });
    state.pool = [...safeList];
    state.mistakes = [];
    state.timerId = null;
}

let arenaPhraseState = {
    targetWords: [],
    placed: [],
    chips: [],
    q: null
};

function isArenaMasteryDuelMode() {
    return gameMode === 'ai_duel' || gameMode === 'online';
}

function renderArenaMasteryDiamonds(q, animType = null) {
    const bar = document.getElementById('arena-mastery-stars');
    if (!bar) return;

    if (!isArenaMasteryDuelMode() || !q || !q.word) {
        bar.style.display = 'none';
        return;
    }

    bar.style.display = 'inline-flex';
    const isShiCi = Boolean(q.isShiCi || q.highlightedSentence || (q.senses && !/[a-zA-Z]/.test(q.word || '')));
    let targetStage = 0;

    if (isShiCi && typeof ShiCiEbbinghausEngine !== 'undefined') {
        if (typeof ShiCiEbbinghausEngine.isWordMastered === 'function' && ShiCiEbbinghausEngine.isWordMastered(q.word)) {
            targetStage = 5;
        } else if (typeof ShiCiEbbinghausEngine.getRecords === 'function') {
            const records = ShiCiEbbinghausEngine.getRecords() || {};
            const rec = records[String(q.word).trim()];
            if (rec && typeof rec.stage === 'number') {
                targetStage = rec.stage;
            }
        }
    } else if (typeof EbbinghausEngine !== 'undefined') {
        if (typeof isWordMastered === 'function' && isWordMastered(q.word)) {
            targetStage = 5;
        } else if (typeof EbbinghausEngine.getRecords === 'function') {
            const records = EbbinghausEngine.getRecords() || {};
            const rec = (typeof getEbbinghausRecordByWord === 'function')
                ? getEbbinghausRecordByWord(records, q.word)
                : records[String(q.word).replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()];
            if (rec && typeof rec.stage === 'number') {
                targetStage = rec.stage;
            }
        }
    }

    for (let i = 1; i <= 5; i++) {
        const star = document.getElementById(`arena-mastery-star-${i}`);
        if (star) {
            star.classList.remove('anim-gain', 'anim-loss');
            star.style.animation = 'none';
        }
    }
    void bar.offsetWidth;

    for (let i = 1; i <= 5; i++) {
        const star = document.getElementById(`arena-mastery-star-${i}`);
        if (!star) continue;
        star.style.animation = '';

        const wasFilled = star.classList.contains('filled');
        const willFill = i <= targetStage;

        if (willFill) {
            star.innerText = '◆';
            star.classList.add('filled');
        } else {
            star.innerText = '◇';
            star.classList.remove('filled');
        }

        if (animType === 'gain' && willFill && !wasFilled) {
            star.style.animationDelay = `${(i - 1) * 80}ms`;
            star.classList.add('anim-gain');
        } else if (animType === 'loss' && !willFill && wasFilled) {
            star.style.animationDelay = `${(5 - i) * 60}ms`;
            star.classList.add('anim-loss');
        } else {
            star.style.animationDelay = '0ms';
        }
    }
}

function recordArenaDuelWordReview(q, isSuccess) {
    if (!isArenaMasteryDuelMode() || !q || !q.word) return;
    const isShiCi = Boolean(q.isShiCi || q.highlightedSentence || (q.senses && !/[a-zA-Z]/.test(q.word || '')));
    let res = null;

    if (isShiCi) {
        if (typeof ShiCiEbbinghausEngine !== 'undefined' && typeof ShiCiEbbinghausEngine.recordWord === 'function') {
            const fullMeaning = q.sense
                ? `[${q.sense.part_of_speech || ''}] ${(q.sense.meaning || '').replace(/★/g, '')}`
                : (q.options && q.correctIdx !== undefined && q.options[q.correctIdx]
                    ? (q.options[q.correctIdx].rawMeaning || q.options[q.correctIdx].meaning || '')
                    : (q.meaning || ''));
            res = ShiCiEbbinghausEngine.recordWord(q.word, fullMeaning, q.pinyin || q.phone || '', !!isSuccess, false, 'duel');
        }
    } else if (typeof EbbinghausEngine !== 'undefined' && typeof EbbinghausEngine.recordWord === 'function') {
        const wordMeaning = (q.options && q.correctIdx !== undefined && q.options[q.correctIdx])
            ? (q.options[q.correctIdx].meaning || q.meaning || '')
            : (q.meaning || '');
        res = EbbinghausEngine.recordWord(q.word, wordMeaning, q.phone || '', !!isSuccess, q.bookId || null, 'duel');
    }

    if (isSuccess && window.DailyStudyTracker && typeof DailyStudyTracker.record === 'function') {
        DailyStudyTracker.record('reviewed', 1);
    }

    const animType = isSuccess ? ((res && res.delta > 0) ? 'gain' : null) : 'loss';
    renderArenaMasteryDiamonds(q, animType);
}

function renderQuestion(state) {
    if (state.pool && state.pool.length > 0) {
        ensurePoolCapacity(state, state.currentIdx);
    }

    if (state.currentIdx >= state.pool.length) {
        document.getElementById(`p1-word`).innerText = "练习完成！";
        document.getElementById(`p1-phone`).innerText = "";
        document.getElementById(`p1-options`).innerHTML = "";
        return;
    }

    const q = state.pool[state.currentIdx];
    const roundTag = document.getElementById('arena-index-tag');
    if (roundTag) roundTag.innerText = `第 ${state.currentIdx + 1} 题`;

    const arenaBookBadge = document.getElementById('arena-book-badge');
    if (arenaBookBadge) {
        arenaBookBadge.innerText = q.bookName || '对决词库';
    }

    renderArenaMasteryDiamonds(q);

    const isShiCi = Boolean(q.isShiCi || q.highlightedSentence || (q.senses && !/[a-zA-Z]/.test(q.word || '')));
    const isPhrase = Boolean(!isShiCi && (q.isPhrase !== undefined ? q.isPhrase : (q.word && q.word.trim().includes(' ') && (!q.senses || q.senses.length === 0))));
    if (isPhrase) {
        const shiciBadge = document.getElementById('arena-shici-badge');
        const shiciBox = document.getElementById('p1-shici-box');
        const shiciCooldown = document.getElementById('p1-shici-cooldown-reveal');
        if (shiciBadge) shiciBadge.style.display = 'none';
        if (shiciBox) shiciBox.style.display = 'none';
        if (shiciCooldown) shiciCooldown.style.display = 'none';
        renderArenaPhraseQuestion(state, q);
        return;
    }

    const wordEl = document.getElementById(`p1-word`);
    const phoneEl = document.getElementById(`p1-phone`);
    const shiciBadge = document.getElementById('arena-shici-badge');
    const shiciBox = document.getElementById('p1-shici-box');
    const shiciSentence = document.getElementById('p1-shici-sentence');
    const shiciSource = document.getElementById('p1-shici-source');
    const shiciCooldown = document.getElementById('p1-shici-cooldown-reveal');
    if (shiciCooldown) shiciCooldown.style.display = 'none';

    const optContainer = document.getElementById(`p1-options`);

    if (isShiCi) {
        if (wordEl) wordEl.style.display = 'none';
        if (phoneEl) phoneEl.style.display = 'none';
        if (shiciBadge) {
            shiciBadge.style.display = 'inline-flex';
            shiciBadge.innerText = `${q.word} ${q.pinyin || ''}`.trim();
        }
        if (shiciBox) {
            shiciBox.style.display = 'block';
            if (shiciSentence) shiciSentence.innerHTML = q.highlightedSentence || escapeHtml(q.sentence || q.word);
            if (shiciSource) shiciSource.innerText = `—— ${q.source || '《古文》'}`;
        }

        if (optContainer) {
            optContainer.className = 'shici-options-grid';
            const letters = ['A', 'B', 'C', 'D'];
            optContainer.innerHTML = q.options.map((opt, idx) => `
                        <button class="shici-opt-btn" id="opt-btn-${idx}">
                            <span class="opt-prefix">${letters[idx]}</span>
                            ${opt.pos ? `<span class="opt-pos-tag">${escapeHtml(opt.pos)}</span>` : ''}
                            <span class="opt-meaning-text">${escapeHtml(opt.rawMeaning || (opt.meaning || '').replace(/^\[.*?\]\s*/, ''))}</span>
                        </button>
                    `).join('');
        }
    } else {
        if (shiciBadge) shiciBadge.style.display = 'none';
        if (shiciBox) shiciBox.style.display = 'none';
        if (wordEl) {
            wordEl.style.display = 'block';
            wordEl.innerText = q.word;
        }
        if (phoneEl) {
            if (q.phone) {
                phoneEl.innerText = q.phone.startsWith('/') ? q.phone : `/${q.phone}/`;
                phoneEl.style.display = 'block';
            } else {
                phoneEl.style.display = 'none';
            }
        }

        if (optContainer) {
            optContainer.className = 'single-options-list';
            optContainer.innerHTML = q.options.map((opt, idx) => {
                const rawText = opt.meaning || opt.word;
                const displayHtml = (!q.isShiCi && typeof formatOptionMeaningWithPosHtml === 'function')
                    ? formatOptionMeaningWithPosHtml(rawText)
                    : escapeHtml(rawText);
                return `
                        <button class="single-opt-btn" id="opt-btn-${idx}">
                            <span class="opt-trans">${displayHtml}</span>
                        </button>
                    `;
            }).join('');
        }
    }

    q.options.forEach((_, idx) => {
        const btn = document.getElementById(`opt-btn-${idx}`);
        if (!btn) return;
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            handleAnswer(idx, e.clientX, e.clientY);
        });
    });
}

function renderArenaPhraseQuestion(state, q) {
    const resolved = (typeof resolvePhraseQuestionData === 'function')
        ? resolvePhraseQuestionData(q, state.pool)
        : {
            targetWords: extractPhraseTargetWords(q.word),
            chips: (q.phraseChips && q.phraseChips.length > 0) ? q.phraseChips : generatePhraseDistractors(extractPhraseTargetWords(q.word), state.pool, q)
        };
    const targetWords = resolved.targetWords;
    const placed = new Array(targetWords.length).fill(null);
    targetWords.forEach((tw, idx) => {
        if (isFixedPhraseToken(tw)) {
            placed[idx] = `__fixed__${idx}`;
        }
    });

    arenaPhraseState = {
        targetWords: targetWords,
        placed: placed,
        chips: resolved.chips,
        q: q
    };

    const wordEl = document.getElementById('p1-word');
    const phoneEl = document.getElementById('p1-phone');
    const optionsContainer = document.getElementById('p1-options');
    const shiciBadge = document.getElementById('arena-shici-badge');
    const shiciBox = document.getElementById('p1-shici-box');
    const shiciCooldown = document.getElementById('p1-shici-cooldown-reveal');

    if (shiciBadge) shiciBadge.style.display = 'none';
    if (shiciBox) shiciBox.style.display = 'none';
    if (shiciCooldown) shiciCooldown.style.display = 'none';

    const correctMeaning = (q.options && q.correctIdx !== undefined && q.options[q.correctIdx]) ? q.options[q.correctIdx].meaning : (q.meaning || '');
    if (wordEl) {
        wordEl.style.display = 'block';
        wordEl.innerText = correctMeaning || '请拼出对应英文词组';
    }
    if (phoneEl) {
        phoneEl.innerText = '';
        phoneEl.style.display = 'none';
    }

    if (!optionsContainer) return;

    optionsContainer.className = 'options-grid arena-phrase-mode';
    optionsContainer.innerHTML = `
            <div class="phrase-container">
                <div class="phrase-slots-row" id="arena-phrase-slots">
                    ${targetWords.map((tw, i) => {
        if (isFixedPhraseToken(tw)) {
            return `<div class="phrase-slot filled fixed" id="arena-slot-${i}">${escapeHtml(tw)}</div>`;
        }
        return `<div class="phrase-slot empty" id="arena-slot-${i}" onclick="handleArenaPhraseSlotClick(${i})"></div>`;
    }).join('')}
                </div>
                <div id="arena-phrase-compare" class="phrase-comparison-card" style="display: none;"></div>
                <div class="phrase-bank-card">
                    <div class="phrase-bank-header">
                        <span>备选词框：</span>
                        <button type="button" class="btn-clear-phrase" id="btn-clear-arena-phrase" onclick="clearArenaPhraseSlots()">
                            清空已选
                        </button>
                    </div>
                    <div class="phrase-chips-grid" id="arena-phrase-bank">
                        ${arenaPhraseState.chips.map(c => `
                            <button class="phrase-word-chip" id="arena-chip-${c.id}" onclick="handleArenaPhraseChipClick('${c.id}')">
                                ${c.text}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
}

function clearArenaPhraseSlots() {
    const state = p1State;
    if (state.frozen || state.answeringLock) return;
    arenaPhraseState.placed.forEach((chipId, idx) => {
        if (chipId && !String(chipId).startsWith('__fixed__')) {
            const slotEl = document.getElementById(`arena-slot-${idx}`);
            if (slotEl) {
                slotEl.classList.remove('filled', 'correct', 'wrong');
                slotEl.classList.add('empty');
                slotEl.innerText = '';
            }
            const chipEl = document.getElementById(`arena-chip-${chipId}`);
            if (chipEl) {
                chipEl.classList.remove('used');
                chipEl.disabled = false;
            }
            arenaPhraseState.placed[idx] = null;
        }
    });
    const comp = document.getElementById('arena-phrase-compare');
    if (comp) comp.style.display = 'none';
}

function handleArenaPhraseChipClick(chipId) {
    const state = p1State;
    if (state.frozen || state.answeringLock) return;

    const emptyIdx = arenaPhraseState.placed.findIndex(p => p === null);
    if (emptyIdx === -1) return;

    const chip = arenaPhraseState.chips.find(c => c.id === chipId);
    if (!chip) return;

    arenaPhraseState.placed[emptyIdx] = chipId;

    const slotEl = document.getElementById(`arena-slot-${emptyIdx}`);
    if (slotEl) {
        slotEl.classList.remove('empty');
        slotEl.classList.add('filled');
        slotEl.innerText = chip.text;
    }

    const chipEl = document.getElementById(`arena-chip-${chipId}`);
    if (chipEl) chipEl.classList.add('used');

    const comp = document.getElementById('arena-phrase-compare');
    if (comp) comp.style.display = 'none';

    if (!arenaPhraseState.placed.includes(null)) {
        checkArenaPhraseAnswer();
    }
}

function handleArenaPhraseSlotClick(slotIdx) {
    const state = p1State;
    if (state.frozen || state.answeringLock) return;

    const chipId = arenaPhraseState.placed[slotIdx];
    if (!chipId || String(chipId).startsWith('__fixed__')) return;

    arenaPhraseState.placed[slotIdx] = null;

    const slotEl = document.getElementById(`arena-slot-${slotIdx}`);
    if (slotEl) {
        slotEl.classList.remove('filled', 'correct', 'wrong');
        slotEl.classList.add('empty');
        slotEl.innerText = '';
    }

    const chipEl = document.getElementById(`arena-chip-${chipId}`);
    if (chipEl) chipEl.classList.remove('used');

    const comp = document.getElementById('arena-phrase-compare');
    if (comp) comp.style.display = 'none';
}

function checkArenaPhraseAnswer() {
    const state = p1State;
    if (state.frozen || state.answeringLock) return;

    const placedWords = arenaPhraseState.placed.map((cid, i) => {
        if (String(cid).startsWith('__fixed__')) {
            return arenaPhraseState.targetWords[i].toLowerCase();
        }
        const c = arenaPhraseState.chips.find(item => item.id === cid);
        return c ? c.text.toLowerCase() : '';
    });
    const isRight = (typeof isPhraseAnswerMatching === 'function')
        ? isPhraseAnswerMatching(placedWords, arenaPhraseState.targetWords, arenaPhraseState.q ? arenaPhraseState.q.word : null)
        : (placedWords.join(' ') === arenaPhraseState.targetWords.map(w => w.toLowerCase()).join(' '));

    const q = arenaPhraseState.q;
    userStats.total++;
    state.total++;
    if (q) q.answered = true;

    if (isRight) {
        if (q && q.isCorrect !== false) q.isCorrect = true;
        userStats.correct++;
        state.score++;
        if (userStats.mistakes && userStats.mistakes[q.word]) {
            delete userStats.mistakes[q.word];
        }
        if (isArenaMasteryDuelMode()) {
            recordArenaDuelWordReview(q, true);
        }
        saveCurrentUserData();

        arenaPhraseState.placed.forEach((cid, i) => {
            const slotEl = document.getElementById(`arena-slot-${i}`);
            if (slotEl && !String(cid).startsWith('__fixed__')) slotEl.classList.add('correct');
        });

        const comp = document.getElementById('arena-phrase-compare');
        if (comp) comp.style.display = 'none';
        const clearBtn = document.getElementById('btn-clear-arena-phrase');
        if (clearBtn) clearBtn.disabled = true;

        document.getElementById('arena-my-score').innerText = `${state.score}`;
        spawnParticles(window.innerWidth / 2, window.innerHeight / 2, '#146C2E');

        if (gameMode === 'online') {
            renderArenaGauge();
            sendThrottledScoreSync(realtimeChannel, { score: p1State.score, user: currentUser });
            if (checkOnlineWinCondition()) return;
        } else if (gameMode === 'ai_duel') {
            renderArenaGauge();
            if (checkAiDuelWinCondition()) return;
        }

        state.answeringLock = true;
        setTimeout(() => {
            state.answeringLock = false;
            state.currentIdx++;
            renderQuestion(state);
        }, 300);
    } else {
        if (q) {
            q.isCorrect = false;
            q.isPhrase = true;
            const attemptTokens = arenaPhraseState.placed.map((cid, i) => {
                if (String(cid).startsWith('__fixed__')) return arenaPhraseState.targetWords[i];
                const c = arenaPhraseState.chips.find(item => item.id === cid);
                return c ? c.text : '';
            });
            const attemptFixedMask = arenaPhraseState.targetWords.map(tw => isFixedPhraseToken(tw));
            const attemptWrongSlots = arenaPhraseState.targetWords.map((tw, i) => {
                if (isFixedPhraseToken(tw)) return -1;
                const cid = arenaPhraseState.placed[i];
                const chip = cid ? arenaPhraseState.chips.find(c => c.id === cid) : null;
                const uWord = chip ? chip.text : '';
                return isPhraseSlotMatch(uWord, tw) ? -1 : i;
            }).filter(idx => idx !== -1);
            if (!Array.isArray(q.wrongPhraseAttempts)) q.wrongPhraseAttempts = [];
            q.wrongPhraseAttempts.push({
                tokens: attemptTokens,
                wrongSlotIndices: attemptWrongSlots,
                fixedMask: attemptFixedMask
            });
            if (!Array.isArray(state.mistakes)) state.mistakes = [];
            if (q.word && !state.mistakes.includes(q.word)) state.mistakes.push(q.word);
        }
        if (isArenaMasteryDuelMode()) {
            if (q) q._duelWrongRecorded = true;
            recordArenaDuelWordReview(q, false);
        } else {
            recordUserMistake(currentUser, q.word, q.meaning, '');
        }

        arenaPhraseState.targetWords.forEach((tw, i) => {
            const slotEl = document.getElementById(`arena-slot-${i}`);
            if (!slotEl || isFixedPhraseToken(tw)) return;
            const chipId = arenaPhraseState.placed[i];
            const chip = chipId ? arenaPhraseState.chips.find(c => c.id === chipId) : null;
            const userWord = chip ? chip.text : '';
            const isSlotRight = isPhraseSlotMatch(userWord, tw);
            if (isSlotRight) {
                slotEl.classList.remove('wrong');
                slotEl.classList.add('correct');
            } else {
                slotEl.classList.remove('correct');
                slotEl.classList.add('wrong');
            }
        });

        const comp = document.getElementById('arena-phrase-compare');
        if (comp) {
            comp.className = 'phrase-comparison-card wrong-state';
            comp.style.display = 'block';
            comp.innerHTML = `
                    <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                        <div class="phrase-compare-row">
                            <span class="phrase-compare-badge wrong">✕ 搭配有误</span>
                            <span id="arena-penalty-tip" style="font-size:0.85rem; color:var(--md-sys-color-error); font-weight:600;">冷却 3 秒后可修改槽位重试</span>
                        </div>
                        <button type="button" class="btn-reveal-ten-sec" id="btn-arena-reveal-10s" onclick="revealArenaPhraseAnswerWithPenalty()">
                            跳过，惩罚 10 秒
                        </button>
                    </div>
                `;
        }

        const clearBtn = document.getElementById('btn-clear-arena-phrase');
        if (clearBtn) clearBtn.disabled = true;

        triggerArenaPhrase3sPenalty(state);
    }
}

function triggerArenaPhrase3sPenalty(state) {
    state.frozen = true;
    state.answeringLock = true;
    const banner = document.getElementById('p1-cooldown');
    const revEl = document.getElementById('p1-cooldown-reveal');
    const barWrap = document.getElementById('p1-cooldown-bar-wrap');
    const msgEl = document.getElementById('p1-cooldown-msg');

    if (revEl) revEl.style.display = 'none';
    if (barWrap) barWrap.style.display = 'none';
    if (banner) {
        banner.classList.add('active');
        if (msgEl) msgEl.innerHTML = `回答错误，请等待 <strong id="p1-timer">3</strong> 秒...`;
    }

    let sec = 3;
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(() => {
        sec--;
        const timerEl = document.getElementById('p1-timer');
        if (timerEl) timerEl.innerText = sec;
        if (sec <= 0) {
            clearInterval(state.timerId);
            state.timerId = null;
            if (banner) banner.classList.remove('active');
            state.frozen = false;
            state.answeringLock = false;

            const clearBtn = document.getElementById('btn-clear-arena-phrase');
            if (clearBtn) clearBtn.disabled = false;

            // 惩罚结束，自动放回错误的词块
            if (typeof arenaPhraseState !== 'undefined' && arenaPhraseState && arenaPhraseState.targetWords) {
                arenaPhraseState.targetWords.forEach((tw, i) => {
                    if (isFixedPhraseToken(tw)) return;
                    const chipId = arenaPhraseState.placed[i];
                    if (!chipId) return;
                    const chip = arenaPhraseState.chips ? arenaPhraseState.chips.find(c => c.id === chipId) : null;
                    const userWord = chip ? chip.text : '';
                    const isSlotRight = isPhraseSlotMatch(userWord, tw);
                    if (!isSlotRight) {
                        arenaPhraseState.placed[i] = null;
                        const slotEl = document.getElementById(`arena-slot-${i}`);
                        if (slotEl) {
                            slotEl.className = 'phrase-slot empty';
                            slotEl.innerText = '';
                            delete slotEl.dataset.chipId;
                        }
                        const chipEl = document.getElementById(`arena-chip-${chipId}`);
                        if (chipEl) {
                            chipEl.classList.remove('used');
                            chipEl.disabled = false;
                            chipEl.style.pointerEvents = 'auto';
                            chipEl.style.opacity = '1';
                        }
                    }
                });
            }

            const tipEl = document.getElementById('arena-penalty-tip');
            if (tipEl) {
                tipEl.style.color = 'var(--md-sys-color-primary)';
                tipEl.innerText = '已自动移出错误词块，请重新搭配或点击【跳过】';
            }
        }
    }, 1000);
}

function revealArenaPhraseAnswerWithPenalty() {
    const state = p1State;
    if (state.timerId) clearInterval(state.timerId);

    state.frozen = true;
    state.answeringLock = true;
    const q = arenaPhraseState.q;
    if (q) {
        q.answered = true;
        q.isCorrect = false;
        if (!Array.isArray(state.mistakes)) state.mistakes = [];
        if (q.word && !state.mistakes.includes(q.word)) state.mistakes.push(q.word);
    }
    if (isArenaMasteryDuelMode()) {
        if (q && !q._duelWrongRecorded) {
            q._duelWrongRecorded = true;
            recordArenaDuelWordReview(q, false);
        }
    } else {
        recordUserMistake(currentUser, q.word, q.meaning, '');
    }

    arenaPhraseState.targetWords.forEach((tw, i) => {
        const slotEl = document.getElementById(`arena-slot-${i}`);
        if (slotEl && !isFixedPhraseToken(tw)) {
            slotEl.classList.remove('empty', 'wrong');
            slotEl.classList.add('filled', 'correct');
            slotEl.innerText = tw;
        }
    });

    const comp = document.getElementById('arena-phrase-compare');
    if (comp) {
        comp.className = 'phrase-comparison-card';
        comp.style.display = 'block';
        comp.innerHTML = `
                <div class="phrase-compare-row">
                    <span class="phrase-compare-badge correct">✓ 正确词组</span>
                    <span class="phrase-compare-text correct">${q.word}</span>
                </div>
                <div style="font-size:0.8rem; color:var(--md-sys-color-error); text-align:center; margin-top:6px; font-weight:600;">
                    已跳过本题，惩罚 10 秒
                </div>
            `;
    }

    arenaPhraseState.chips.forEach(c => {
        const chipEl = document.getElementById(`arena-chip-${c.id}`);
        if (chipEl) {
            chipEl.classList.add('used');
            chipEl.disabled = true;
        }
    });
    const clearBtn = document.getElementById('btn-clear-arena-phrase');
    if (clearBtn) clearBtn.disabled = true;

    const banner = document.getElementById('p1-cooldown');
    const revEl = document.getElementById('p1-cooldown-reveal');
    const pEl = document.getElementById('p1-cooldown-phrase');
    const mEl = document.getElementById('p1-cooldown-meaning');
    const barWrap = document.getElementById('p1-cooldown-bar-wrap');
    const barInner = document.getElementById('p1-cooldown-bar-inner');
    const msgEl = document.getElementById('p1-cooldown-msg');

    if (pEl) pEl.innerText = q.word;
    if (mEl) mEl.innerText = q.meaning || '';
    if (revEl) revEl.style.display = 'block';
    if (barWrap) barWrap.style.display = 'block';
    if (barInner) barInner.style.width = '100%';

    if (banner) {
        banner.classList.add('active');
        if (msgEl) msgEl.innerHTML = `已跳过，请等待 <strong id="p1-timer">10</strong> 秒...`;
    }

    let sec = 10;
    if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
    }
    state.timerId = setInterval(() => {
        sec--;
        const timerEl = document.getElementById('p1-timer');
        if (timerEl) timerEl.innerText = sec;
        if (barInner) barInner.style.width = `${(sec / 10) * 100}%`;
        if (sec <= 0) {
            clearInterval(state.timerId);
            state.timerId = null;
            if (banner) banner.classList.remove('active');
            if (revEl) revEl.style.display = 'none';
            if (barWrap) barWrap.style.display = 'none';
            state.frozen = false;
            state.answeringLock = false;
            state.currentIdx++;
            renderQuestion(state);
        }
    }, 1000);
}

function handleAnswer(idx, clickX, clickY) {
    const state = p1State;
    if (state.frozen || state.answeringLock) return;

    state.answeringLock = true;
    const q = state.pool[state.currentIdx];
    const isRight = (idx === q.correctIdx);

    userStats.total++;
    state.total++;
    if (q) q.answered = true;

    if (isRight) {
        if (q && q.isCorrect !== false) q.isCorrect = true;
        userStats.correct++;
        state.score++;
        if (userStats.mistakes && userStats.mistakes[q.word]) {
            delete userStats.mistakes[q.word];
        }
        if (isArenaMasteryDuelMode()) {
            recordArenaDuelWordReview(q, true);
        }
    } else {
        if (q) {
            q.isCorrect = false;
            if (!Array.isArray(state.mistakes)) state.mistakes = [];
            if (q.word && !state.mistakes.includes(q.word)) state.mistakes.push(q.word);
        }
        if (isArenaMasteryDuelMode()) {
            recordArenaDuelWordReview(q, false);
        } else if (q.isShiCi) {
            recordShiCiUserMistake(currentUser, {
                word: q.word,
                meaning: q.sense ? `[${q.sense.part_of_speech || ''}] ${(q.sense.meaning || '').replace(/★/g, '')}` : (q.options[q.correctIdx]?.rawMeaning || q.options[q.correctIdx]?.meaning || q.meaning),
                pinyin: q.pinyin || q.phone || '',
                sentence: q.sentence || q.example?.sentence || '',
                highlightedSentence: q.highlightedSentence || '',
                source: q.source || q.example?.source || '',
                pos: q.pos || q.sense?.part_of_speech || q.options[q.correctIdx]?.pos || '',
                isShiCi: true
            });
        } else {
            recordUserMistake(currentUser, q.word, q.options[q.correctIdx]?.meaning || q.meaning, q.phone);
        }
    }
    saveCurrentUserData();

    for (let i = 0; i < q.options.length; i++) {
        const btn = document.getElementById(`opt-btn-${i}`);
        if (!btn) continue;
        btn.disabled = true;
        if (i === q.correctIdx) btn.classList.add('correct');
    }

    if (!isRight) {
        const wrongBtn = document.getElementById(`opt-btn-${idx}`);
        if (wrongBtn) wrongBtn.classList.add('wrong');
    }

    if (clickX && clickY) {
        spawnParticles(clickX, clickY, isRight ? '#146C2E' : '#BA1A1A');
    }

    document.getElementById('arena-my-score').innerText = `${state.score}`;

    if (gameMode === 'online') {
        renderArenaGauge();
        sendThrottledScoreSync(realtimeChannel, { score: p1State.score, user: currentUser });
        if (checkOnlineWinCondition()) return;
    } else if (gameMode === 'ai_duel') {
        renderArenaGauge();
        if (checkAiDuelWinCondition()) return;
    }

    if (isRight) {
        setTimeout(() => {
            state.answeringLock = false;
            state.currentIdx++;
            renderQuestion(state);
        }, 200);
    } else {
        triggerPenalty(state);
    }
}

function triggerPenalty(state) {
    state.frozen = true;
    const banner = document.getElementById('p1-cooldown');
    if (banner) banner.classList.add('active');

    const q = state.pool ? state.pool[state.currentIdx] : null;
    const isShiCi = q && (q.isShiCi || q.highlightedSentence || q.sentence);

    const revEl = document.getElementById('p1-cooldown-reveal');
    const shiciRevEl = document.getElementById('p1-shici-cooldown-reveal');
    const barWrap = document.getElementById('p1-cooldown-bar-wrap');
    if (barWrap) barWrap.style.display = 'none';

    if (isShiCi) {
        if (revEl) revEl.style.display = 'none';
        if (shiciRevEl) {
            shiciRevEl.style.display = 'block';
            const senseEl = document.getElementById('p1-shici-cooldown-sense');
            const annotEl = document.getElementById('p1-shici-cooldown-annot');
            const correctOpt = q.options ? q.options[q.correctIdx] : null;
            const posStr = (q.sense?.part_of_speech || q.pos || correctOpt?.pos) ? `[${q.sense?.part_of_speech || q.pos || correctOpt?.pos}] ` : '';
            const meaningStr = (q.sense?.meaning || correctOpt?.rawMeaning || correctOpt?.meaning || q.meaning || '').replace(/★/g, '').trim();
            if (senseEl) senseEl.innerText = `${posStr}${meaningStr}`;

            let annotText = q.example?.annotation || q.annotation || '';
            if (!annotText && q.source && meaningStr) {
                annotText = `在《${q.source.replace(/[《》]/g, '')}》中${posStr ? `作${posStr.replace(/[\[\]\s]/g, '')}，` : ''}意为“${meaningStr}”。`;
            } else if (!annotText) {
                annotText = `作${posStr || '释义'}，意为“${meaningStr}”。`;
            }
            if (annotEl) annotEl.innerText = annotText;
        }
    } else {
        if (shiciRevEl) shiciRevEl.style.display = 'none';
        if (revEl) revEl.style.display = 'none';
    }

    let sec = 5;
    const timerEl = document.getElementById('p1-timer');
    if (timerEl) timerEl.innerText = sec;
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(() => {
        sec--;
        if (timerEl) timerEl.innerText = sec;
        if (sec <= 0) {
            clearInterval(state.timerId);
            if (banner) banner.classList.remove('active');
            if (shiciRevEl) shiciRevEl.style.display = 'none';
            state.frozen = false;
            state.answeringLock = false;
            state.currentIdx++;
            renderQuestion(state);
        }
    }, 1000);
}

function spawnParticles(x, y, color) {
    const emojis = ['✨', '⭐', '⚡', '💥'];
    for (let i = 0; i < 5; i++) {
        const p = document.createElement('span');
        p.className = 'particle';
        p.innerText = emojis[Math.floor(Math.random() * emojis.length)];
        p.style.left = `${x}px`;
        p.style.top = `${y}px`;
        p.style.setProperty('--dx', `${(Math.random() - 0.5) * 120}px`);
        p.style.setProperty('--dy', `${(Math.random() - 0.5) * 120 - 20}px`);
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 650);
    }
}

function renderArenaGauge() {
    let m = Math.floor(timeLeft / 60), s = timeLeft % 60;
    const timerStr = `${m}:${s.toString().padStart(2, '0')}`;
    updateArenaTugGauge(timerStr);
}
window.renderArenaGauge = renderArenaGauge;

function updateArenaTugGauge(timerStr) {
    const fillP1 = document.getElementById('arena-tug-p1');
    const fillP2 = document.getElementById('arena-tug-p2');
    const pin = document.getElementById('arena-tug-pin');
    const timerEl = document.getElementById('arena-tug-timer');
    const ruleSummary = document.getElementById('arena-tug-rule-summary');

    const isAi = (gameMode === 'ai_duel');
    const isTimed = isAi ? (aiDuelConfig.mode === 'timed') : (roomConfig.mode === 'timed');
    const winLead = isAi ? (aiDuelConfig.winLead || 6) : (roomConfig.winLead || 6);
    const modeBadge = isAi ? (aiDuelConfig.matchType === 'friendly' ? '【友谊赛】' : '【排位赛】') : (roomConfig.matchType === 'friendly' ? '【友谊赛】' : '【排位赛】');

    if (ruleSummary) {
        ruleSummary.innerText = isTimed ? `${modeBadge} 限时抢分` : `${modeBadge} 领先 ${winLead} 题胜出`;
    }
    if (timerEl) {
        timerEl.style.display = isTimed ? 'inline-block' : 'none';
        if (timerStr) timerEl.innerText = timerStr;
    }

    const diff = p1State.score - p2State.score;
    const ratio = 0.5 + (diff / (winLead * 2));
    const p1Width = Math.max(5, Math.min(95, ratio * 100));
    const p2Width = 100 - p1Width;

    if (fillP1) fillP1.style.width = `${p1Width}%`;
    if (fillP2) fillP2.style.width = `${p2Width}%`;
    if (pin) pin.style.left = `calc(${p1Width}% - 3px)`;
}

function checkOnlineWinCondition() {
    if (roomConfig.mode === 'timed') {
        return false;
    }
    const winLead = roomConfig.winLead || 6;
    const diff = p1State.score - p2State.score;

    if (diff >= winLead) {
        const winMsg = `🎉 恭喜战胜对手！`;
        safeBroadcast(realtimeChannel, 'game_over', { msg: `💔 遗憾战败！` });
        endGame(winMsg, false);
        return true;
    } else if (diff <= -winLead) {
        const loseMsg = `💔 遗憾战败！`;
        endGame(loseMsg, false);
        return true;
    }
    return false;
}

function renderMatchResultBadgeHtml(matchResult) {
    if (!matchResult) return '';
    if (!matchResult.isRanked) {
        return `
            <div style="margin-top:14px; padding:12px; background:var(--md-sys-color-surface-container); border-radius:var(--md-shape-m); text-align:center;">
                <div style="display:inline-flex; align-items:center; gap:6px; font-weight:700; color:var(--md-sys-color-primary);">
                    <span class="material-symbols-rounded" style="font-size:18px;">handshake</span>
                    <span>友谊赛模式</span>
                </div>
                <div style="font-size:0.8rem; color:var(--md-sys-color-outline); margin-top:4px;">不计段位与等级分</div>
            </div>
        `;
    }

    const isPromoted = matchResult.isPromoted;
    const isDemoted = matchResult.isDemoted;
    const delta = matchResult.deltaPoints;
    let badgeColor = 'var(--md-sys-color-primary)';
    let deltaText = delta > 0 ? `+${delta} 分` : (delta < 0 ? `${delta} 分` : `+0 分`);
    let titleText = `${matchResult.newRank}段`;

    if (isPromoted) {
        badgeColor = '#eab308';
        titleText = `🎉 恭喜晋升至 ${matchResult.newRank}段！`;
    } else if (isDemoted) {
        badgeColor = '#ef4444';
        titleText = `💔 掉段至 ${matchResult.newRank}段`;
    }

    let protectionNotice = '';
    if (matchResult.usedProtectionCard === 'rank_protect') {
        protectionNotice = `
            <div style="margin-bottom:8px; padding:6px 12px; background:#fef3c7; color:#b45309; border-radius:99px; font-size:0.8rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">
                <span class="material-symbols-rounded" style="font-size:16px;">shield</span>
                <span>已触发【排位保护卡】，本次战败不扣分！</span>
            </div>
        `;
    } else if (matchResult.usedProtectionCard === 'tier_protect') {
        protectionNotice = `
            <div style="margin-bottom:8px; padding:6px 12px; background:#dbeafe; color:#1d4ed8; border-radius:99px; font-size:0.8rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">
                <span class="material-symbols-rounded" style="font-size:16px;">security</span>
                <span>已触发【段位保护卡】，本次战败不掉段！</span>
            </div>
        `;
    } else if (matchResult.usedProtectionCard === 'rank_double') {
        protectionNotice = `
            <div style="margin-bottom:8px; padding:6px 12px; background:#f3e8ff; color:#7e22ce; border-radius:99px; font-size:0.8rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">
                <span class="material-symbols-rounded" style="font-size:16px;">trending_up</span>
                <span>已触发【排位翻倍卡】，获得的等级分翻倍！(+${matchResult.deltaPoints}分)</span>
            </div>
        `;
    }

    let difficultyBadgeHtml = '';
    if (matchResult.difficultyInfo && matchResult.difficultyInfo.combinedDifficulty !== null) {
        const dInfo = matchResult.difficultyInfo;
        const mVal = Number(dInfo.multiplier || 1).toFixed(2);
        const pillCls = dInfo.tierStatus === 'boost'
            ? 'is-boost'
            : (dInfo.tierStatus === 'penalty' ? 'is-penalty' : 'is-balanced');
        const combStr = Number(dInfo.combinedDifficulty).toFixed(2);
        const expStr = Number(dInfo.expectedDifficulty).toFixed(1);
        const diffDelta = Number(dInfo.combinedDifficulty) - Number(dInfo.expectedDifficulty);
        const diffRelation = diffDelta >= 0.35
            ? `高于 ${dInfo.rank}段基准 ${expStr}`
            : (diffDelta <= -0.35 ? `低于 ${dInfo.rank}段基准 ${expStr}` : `接近 ${dInfo.rank}段基准 ${expStr}`);
        const masteryClause = (dInfo.avgMasteryPercent > 0 && dInfo.combinedBaseDifficulty != null && dInfo.combinedDifficulty < dInfo.combinedBaseDifficulty)
            ? `，已结合 ${Math.round(dInfo.avgMasteryPercent)}% 掌握度从基础 ${Number(dInfo.combinedBaseDifficulty).toFixed(2)} 动态微调`
            : '';
        const diffSummaryHtml = `本局词书难度 <strong>${combStr}</strong>，${diffRelation}${masteryClause}。`;

        const matchupTitle = dInfo.oppoKnown
            ? `${dInfo.rank}段 对战 ${dInfo.oppoRank}段${dInfo.isAi ? ' AI' : ''}`
            : `${dInfo.rank}段排位难度评估`;

        const factorChips = [];
        const bFactor = Number(dInfo.bookFactor ?? 1);
        const bCls = bFactor >= 1.02 ? 'is-up' : (bFactor <= 0.98 ? 'is-down' : '');
        factorChips.push(`<span class="ranked-result-chip ${bCls}">词书难度 ${bFactor.toFixed(2)}×</span>`);

        if (dInfo.oppoKnown) {
            const oFactor = Number(dInfo.opponentFactor ?? 1);
            const oCls = oFactor > 1.0 ? 'is-up' : (oFactor < 1.0 ? 'is-down' : '');
            const oRole = dInfo.isAi ? ' AI' : '对手';
            const oLabel = dInfo.rankDiff > 0
                ? `越级挑战${oRole}`
                : (dInfo.rankDiff < 0 ? `对阵低段${oRole}` : `同段${oRole}`);
            factorChips.push(`<span class="ranked-result-chip ${oCls}">${oLabel} ${oFactor.toFixed(2)}×</span>`);
        }

        if (dInfo.isAi && dInfo.meaningMode === 'random' && Number(dInfo.meaningFactor || 1) > 1.0) {
            factorChips.push(`<span class="ranked-result-chip is-up">随机释义加成 ${Number(dInfo.meaningFactor).toFixed(2)}×</span>`);
        }

        if (Number(dInfo.modeFactor || 1) > 1.0) {
            factorChips.push(`<span class="ranked-result-chip is-up">真人对战加成 ${Number(dInfo.modeFactor).toFixed(2)}×</span>`);
        }

        difficultyBadgeHtml = `
            <div class="ranked-result-factor-card">
                <div class="ranked-result-factor-head">
                    <span class="ranked-result-matchup">${escapeHtml(matchupTitle)}</span>
                    <span class="ranked-multiplier-pill ${pillCls}">等级分倍率 ${mVal}×</span>
                </div>
                <div class="ranked-result-factor-desc">${diffSummaryHtml}</div>
                <div class="ranked-result-factor-chips">${factorChips.join('')}</div>
            </div>
        `;
    }

    let rankUpMailNoticeHtml = '';
    if (isPromoted && matchResult.rankUpRewardText) {
        rankUpMailNoticeHtml = `
            <div class="ranked-result-mail-notice">
                <span class="material-symbols-rounded" aria-hidden="true">mark_email_unread</span>
                <span>升段奖励【${escapeHtml(matchResult.rankUpRewardText)}】已发放至邮箱！</span>
            </div>
        `;
    }

    const tierProgress = Math.min(100, Math.max(0, matchResult.newRating <= 0 ? 0 : (((matchResult.newRating - 1) % 100) + 1)));
    const deltaColor = delta > 0
        ? 'var(--md-sys-color-success, #16a34a)'
        : (delta < 0 ? 'var(--md-sys-color-error, #dc2626)' : 'var(--md-sys-color-outline)');

    return `
        <div class="ranked-result-card">
            ${protectionNotice}
            <div class="ranked-result-header">
                <div class="ranked-result-title-group">
                    <span class="user-level-badge ranked-result-rank-badge" style="background:${badgeColor};">${matchResult.newRank}段</span>
                    <span class="ranked-result-title">${titleText}</span>
                </div>
                <div class="ranked-result-delta" style="color:${deltaColor};">
                    ${deltaText}
                </div>
            </div>
            ${difficultyBadgeHtml}
            ${rankUpMailNoticeHtml}
            <div class="ranked-result-progress">
                <div class="ranked-result-progress-meta">
                    <span>等级分</span>
                    <span><strong>${matchResult.newRating}</strong> 分 · 当前段位 ${tierProgress}/100</span>
                </div>
                <div class="ranked-result-progress-track">
                    <div class="ranked-result-progress-fill" style="width:${tierProgress}%; background:${badgeColor};"></div>
                </div>
            </div>
            ${matchResult.reason ? `<div class="ranked-result-summary">${escapeHtml(matchResult.reason)}</div>` : ''}
        </div>
    `;
}

function endGame(msg, broadcastToPeer) {
    if (!isPlayingMatch) {
        console.warn('[Duel] endGame ignored: match is already finalized or inactive');
        return;
    }
    isPlayingMatch = false;
    clearInterval(gameTimer);
    if (p1State.timerId) clearInterval(p1State.timerId);
    if (typeof aiDuelTimer !== 'undefined' && aiDuelTimer) clearTimeout(aiDuelTimer);
    if (typeof window.aiDuelTimer !== 'undefined' && window.aiDuelTimer) clearTimeout(window.aiDuelTimer);
    flushPendingScoreSync(realtimeChannel);
    if (typeof MultiplayerTransport !== 'undefined') {
        MultiplayerTransport.clearReconnectGrace(false);
    }
    if (typeof updateMyLobbyPresence === 'function') updateMyLobbyPresence();

    if (broadcastToPeer && gameMode === 'online') {
        let peerMsg = msg;
        if (msg === "🎉 恭喜获胜！") {
            peerMsg = "💔 遗憾战败！";
        } else if (msg === "💔 遗憾战败！") {
            peerMsg = "🎉 恭喜获胜！";
        } else {
            const diff = p1State.score - p2State.score;
            if (diff > 0) peerMsg = "💔 遗憾战败！";
            else if (diff < 0) peerMsg = "🎉 恭喜获胜！";
            else peerMsg = "🤝 势均力敌，握手言和！";
        }
        if (realtimeChannel) {
            safeBroadcast(realtimeChannel, 'game_over', { msg: peerMsg });
        }
        if (typeof MultiplayerTransport !== 'undefined') {
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.FINISHED, {
                score: p1State.score,
                total: p1State.total,
                gameOverMsg: peerMsg,
                finishTs: Date.now()
            }, true);
        }
    }

    let matchResult = null;
    if (typeof LevelManager !== 'undefined' && (gameMode === 'online' || gameMode === 'ai_duel')) {
        const isAi = (gameMode === 'ai_duel');
        const isRanked = isAi 
            ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.matchType) ? aiDuelConfig.matchType === 'ranked' : true)
            : ((typeof roomConfig !== 'undefined' && roomConfig.matchType) ? roomConfig.matchType === 'ranked' : true);
        
        let playerWin = false;
        let isDraw = false;
        if (msg && msg.includes('获胜')) {
            playerWin = true;
        } else if (msg && msg.includes('战败')) {
            playerWin = false;
        } else {
            const diff = p1State.score - p2State.score;
            if (diff > 0) playerWin = true;
            else if (diff < 0) playerWin = false;
            else isDraw = true;
        }

        const myRankData = LevelManager.getUserRankData(currentUser);
        const oppoRank = isAi 
            ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.aiRank) ? aiDuelConfig.aiRank : 1)
            : (currentMatchOppoRank || 1);
        const oppoRating = isAi ? ((oppoRank - 1) * 100 + 50) : (currentMatchOppoRating !== undefined ? currentMatchOppoRating : 50);

        const matchSelectedBooks = isAi
            ? ((typeof aiDuelConfig !== 'undefined' && Array.isArray(aiDuelConfig.selectedBooks)) ? aiDuelConfig.selectedBooks : [])
            : ((typeof roomConfig !== 'undefined' && Array.isArray(roomConfig.selectedBooks)) ? roomConfig.selectedBooks : []);
        const matchMeaningMode = isAi
            ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.meaningMode === 'random') ? 'random' : 'all')
            : 'all';

        matchResult = LevelManager.calculateMatchResult({
            isRanked,
            isAi,
            playerWin,
            isDraw,
            userRank: myRankData.rank,
            userRating: myRankData.rating,
            oppoRank,
            oppoRating,
            username: currentUser,
            selectedBooks: matchSelectedBooks,
            meaningMode: matchMeaningMode
        });

        LevelManager.applyMatchResult(currentUser, matchResult);
        if (window.SyncManager) {
            window.SyncManager.flush({ silent: true });
        }
    }

    const matchSummaryPool = (p1State && Array.isArray(p1State.pool))
        ? p1State.pool.filter(q => q && q.answered)
        : [];
    const matchMistakes = (p1State && Array.isArray(p1State.mistakes)) ? p1State.mistakes : [];

    const isAiMode = (gameMode === 'ai_duel');
    const isRankedMatch = isAiMode
        ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.matchType) ? aiDuelConfig.matchType === 'ranked' : true)
        : (gameMode === 'online'
            ? ((typeof roomConfig !== 'undefined' && roomConfig.matchType) ? roomConfig.matchType === 'ranked' : true)
            : false);
    const p1TotalCount = Math.max(p1State.score || 0, p1State.total || 0);
    const p2TotalCount = isAiMode
        ? Math.max(p2State.score || 0, p2State.total || (typeof aiDuelState !== 'undefined' && aiDuelState ? (aiDuelState.aiIdx || 0) : 0))
        : (p2State.total ? Math.max(p2State.score || 0, p2State.total) : 0);

    gameResult = {
        mode: gameMode,
        msg: msg,
        isRanked: isRankedMatch,
        p1Score: p1State.score,
        p2Score: p2State.score,
        p1Total: p1TotalCount,
        p2Total: p2TotalCount,
        matchResult: matchResult,
        pool: matchSummaryPool,
        sessionMistakes: matchMistakes
    };
    renderResult();
    switchView('view-result');
}

function renderResult() {
    if (!gameResult) return;
    const viewResultEl = document.getElementById('view-result');
    const isStudySummary = (gameResult.mode === 'single' || gameResult.mode === 'shici' || gameResult.mode === 'dictation' || gameResult.mode === 'ai_duel' || gameResult.mode === 'online' || gameResult.mode === 'local_duel');
    if (viewResultEl) {
        viewResultEl.classList.toggle('is-study-summary-mode', isStudySummary);
    }
    const msgEl = document.getElementById('result-message');
    if (msgEl) msgEl.innerText = gameResult.msg;
    const details = document.getElementById('result-details');
    const btnBackRoom = document.getElementById('btn-back-room');
    const btnResultHub = document.getElementById('btn-result-hub');
    const btnSharePoster = document.getElementById('btn-result-share-poster');
    const btnSharePosterText = document.getElementById('btn-result-share-poster-text');

    if (btnSharePoster) {
        if (gameResult.mode === 'ai_duel' || gameResult.mode === 'online') {
            btnSharePoster.style.display = 'inline-flex';
            if (btnSharePosterText) btnSharePosterText.innerText = '晒成绩';
        } else if (isStudySummary) {
            btnSharePoster.style.display = 'inline-flex';
            if (btnSharePosterText) btnSharePosterText.innerText = '晒成绩';
        } else {
            btnSharePoster.style.display = 'none';
        }
    }

    const resultCard = document.querySelector('#view-result .card');
    if (resultCard) {
        resultCard.style.maxWidth = isStudySummary ? '680px' : '500px';
    }

    if (gameResult.mode === 'single') {
        const isReview = (gameResult.sessionName === '复习') || (singleState && singleState.sessionName === '复习');
        btnBackRoom.style.display = 'inline-flex';
        btnBackRoom.innerText = isReview ? '继续复习' : '再练一组';
        btnBackRoom.disabled = false;
        btnBackRoom.onclick = () => {
            if (isReview) {
                const targetBookId = gameResult.currentReviewBookId || (typeof currentReviewBookId !== 'undefined' ? currentReviewBookId : null);
                startSingleReview(targetBookId);
            } else {
                startSinglePlayerFromSelectedBooks();
            }
        };
        if (btnResultHub) btnResultHub.innerText = '返回主页';

        const pool = gameResult.pool || singleState.pool || [];
        if (isReview && pool && pool.length > 0 && typeof sessionReviewedWords !== 'undefined') {
            pool.forEach(p => {
                if (p && p.word) {
                    const rk = typeof normalizeWordKey === 'function' ? normalizeWordKey(p.word) : p.word.trim().toLowerCase();
                    sessionReviewedWords.add(rk);
                }
            });
        }
        const sessionMistakeSet = new Set(Array.isArray(gameResult.sessionMistakes) ? gameResult.sessionMistakes : ((singleState && singleState.sessionMistakes) ? Array.from(singleState.sessionMistakes) : []));

        details.innerHTML = renderSingleSummaryHtml(pool, sessionMistakeSet);
    } else if (gameResult.mode === 'shici') {
        btnBackRoom.style.display = 'inline-flex';
        btnBackRoom.innerText = '再练一组';
        btnBackRoom.disabled = false;
        btnBackRoom.onclick = () => startShiCiLearning();
        if (btnResultHub) btnResultHub.innerText = '返回主页';

        const pool = gameResult.pool || [];
        details.innerHTML = renderShiCiSummaryHtml(pool);
    } else if (gameResult.mode === 'dictation') {
        btnBackRoom.style.display = 'inline-flex';
        btnBackRoom.innerText = '再练一组';
        btnBackRoom.disabled = false;
        btnBackRoom.onclick = () => {
            if (typeof startDictationPractice === 'function') {
                startDictationPractice();
            }
        };
        if (btnResultHub) btnResultHub.innerText = '返回主页';

        const pool = gameResult.pool || [];
        const sessionMistakeSet = new Set(
            Array.isArray(gameResult.sessionMistakes) ? gameResult.sessionMistakes :
            (gameResult.sessionMistakes instanceof Set ? Array.from(gameResult.sessionMistakes) : [])
        );

        details.innerHTML = typeof renderDictationSummaryHtml === 'function' ? renderDictationSummaryHtml(pool, sessionMistakeSet) : '';
    } else if (gameResult.mode === 'ai_duel') {
        btnBackRoom.style.display = 'inline-flex';
        btnBackRoom.innerText = '再战人机';
        btnBackRoom.disabled = false;
        btnBackRoom.onclick = () => startAiDuelFromModal();
        if (btnResultHub) btnResultHub.innerText = '返回主页';

        const aiRank = (typeof aiDuelConfig !== 'undefined' && aiDuelConfig.aiRank) ? aiDuelConfig.aiRank : 1;
        const myAvatar = (typeof getUserAvatar === 'function' ? getUserAvatar(currentUser) : '');
        const myAvatarHtml = myAvatar ? `<img src="${escapeHtml(myAvatar)}" style="width:44px; height:44px; border-radius:50%; object-fit:cover;">` : `<div style="width:44px; height:44px; border-radius:50%; background:var(--p1-sys-color, #ba1a1a); color:white; display:flex; align-items:center; justify-content:center;"><span class="material-symbols-rounded">person</span></div>`;
        const aiAvatarHtml = `<div style="width:44px; height:44px; border-radius:50%; background:var(--p2-sys-color, #006874); color:white; display:flex; align-items:center; justify-content:center;"><span class="material-symbols-rounded" style="font-size:26px;">smart_toy</span></div>`;
        const duelScoreboardHtml = `
            <div style="display:flex; justify-content:space-around; align-items:center; background:var(--md-sys-color-surface-container); padding:16px; border-radius:var(--md-shape-l); text-align:center;">
                <div style="display:flex; flex-direction:column; align-items:center; gap:6px;">
                    ${myAvatarHtml}
                    <div style="font-weight:700; color:var(--p1-sys-color);">${escapeHtml(currentUser || '我方')}</div>
                    <div style="font-size:2rem; font-weight:800;">${gameResult.p1Score} 题</div>
                </div>
                <div style="font-weight:700; color:var(--md-sys-color-outline);">VS</div>
                <div style="display:flex; flex-direction:column; align-items:center; gap:6px;">
                    ${aiAvatarHtml}
                    <div style="font-weight:700; color:var(--p2-sys-color);">系统AI (${aiRank}段)</div>
                    <div style="font-size:2rem; font-weight:800;">${gameResult.p2Score} 题</div>
                </div>
            </div>
            ${renderMatchResultBadgeHtml(gameResult.matchResult)}
        `;
        details.innerHTML = (typeof renderSingleSummaryHtml === 'function')
            ? renderSingleSummaryHtml(Array.isArray(gameResult.pool) ? gameResult.pool : [], gameResult.sessionMistakes || [], {
                topContentHtml: duelScoreboardHtml,
                hideExpandAll: true
            })
            : duelScoreboardHtml;
    } else {
        btnBackRoom.style.display = 'inline-flex';
        if (isHost) {
            btnBackRoom.innerText = '返回房间';
            btnBackRoom.disabled = false;
            btnBackRoom.onclick = () => handleBackToRoom();
        } else {
            btnBackRoom.innerText = '等待房主操作...';
            btnBackRoom.disabled = true;
        }
        if (btnResultHub) {
            btnResultHub.innerText = isHost ? '解散房间并返回主页' : '退出对局并返回主页';
        }

        const oppoTitle = isHost ? guestName : hostName;
        const oppoRankDisplay = currentMatchOppoRank ? ` (${currentMatchOppoRank}段)` : '';
        const onlineScoreboardHtml = `
            <div style="display:flex; justify-content:space-around; align-items:center; background:var(--md-sys-color-surface-container); padding:16px; border-radius:var(--md-shape-l); text-align:center;">
                <div>
                    <div style="font-weight:700; color:var(--p1-sys-color);">${escapeHtml(currentUser || '我方')}</div>
                    <div style="font-size:2rem; font-weight:800;">${gameResult.p1Score} 题</div>
                </div>
                <div style="font-weight:700; color:var(--md-sys-color-outline);">VS</div>
                <div>
                    <div style="font-weight:700; color:var(--p2-sys-color);">${escapeHtml(oppoTitle || '对手')}${oppoRankDisplay}</div>
                    <div style="font-size:2rem; font-weight:800;">${gameResult.p2Score} 题</div>
                </div>
            </div>
            ${renderMatchResultBadgeHtml(gameResult.matchResult)}
        `;
        details.innerHTML = (typeof renderSingleSummaryHtml === 'function')
            ? renderSingleSummaryHtml(Array.isArray(gameResult.pool) ? gameResult.pool : [], gameResult.sessionMistakes || [], {
                topContentHtml: onlineScoreboardHtml,
                hideExpandAll: true
            })
            : onlineScoreboardHtml;
    }
}

function handleShareResultPosterClick() {
    if (!gameResult) return;
    if (gameResult.mode === 'ai_duel' || gameResult.mode === 'online') {
        if (typeof handleShareDuelResultPoster === 'function') {
            handleShareDuelResultPoster();
        }
    } else if (gameResult.mode === 'single' || gameResult.mode === 'shici') {
        if (typeof handleShareStudyScorePoster === 'function') {
            handleShareStudyScorePoster();
        }
    }
}
window.handleShareResultPosterClick = handleShareResultPosterClick;

function handleBackToRoom() {
    resetAllGameAlertsAndFeedback();
    if (gameMode === 'online') {
        if (isHost) {
            _activeMatchStartKey = '';
            if (realtimeChannel) {
                safeBroadcast(realtimeChannel, 'sync_back_to_room', {});
            }
            if (typeof MultiplayerTransport !== 'undefined') {
                const backSeq = MultiplayerTransport.bumpBackToRoomSeq();
                syncHostXMetaRoomSnapshot({ status: 'waiting', backToRoomSeq: backSeq });
            }
            setupRoomLobbyUI(roomCode);
            switchView('view-online', { direction: 'back' });
        }
    } else {
        switchView('view-hub', { direction: 'back' });
    }
}

async function handleResultBackToHub() {
    const codeToClean = roomCode;
    const wasHost = isHost;

    if (gameMode === 'online') {
        if (wasHost && realtimeChannel) {
            safeBroadcast(realtimeChannel, 'room_closed', { reason: 'host_left' });
        } else if (!wasHost && realtimeChannel) {
            safeBroadcast(realtimeChannel, 'player_left', { name: currentUser, role: 'guest' });
        }
        if (typeof MultiplayerTransport !== 'undefined') {
            if (wasHost) {
                MultiplayerTransport.closeHostRoom();
            } else {
                pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.IDLE, {}, true);
            }
            MultiplayerTransport.stopRoomSync();
        }

        // 房主从对决结算页面退出，彻底删除房间
        if (wasHost && codeToClean) {
            myCreatedRooms = myCreatedRooms.filter(r => r.code !== codeToClean);
            localStorage.setItem('my_created_rooms', JSON.stringify(myCreatedRooms));
            discoveredLobbyRooms = discoveredLobbyRooms.filter(r => r.code !== codeToClean);

            if (globalLobbyChannel) {
                safeBroadcast(globalLobbyChannel, 'room_state_change', { action: 'delete', code: codeToClean });
            }

            try {
                await sbClient.from('rooms').delete().eq('code', codeToClean);
            } catch (e) { }
        }
    }

    cleanUpAndBackToHub();
}

async function applyForfeitPenalty() {
    if (typeof LevelManager === 'undefined' || !currentUser) return;
    if (LevelManager.isGuestUser(currentUser)) return;

    const isAi = (gameMode === 'ai_duel');

    // 人机对战：看 aiDuelConfig.matchType；多人联机：看 roomConfig.matchType
    // 默认 false —— 只有明确处于排位模式才扣分，友谊赛绝不扣分
    const isRanked = isAi
        ? (typeof aiDuelConfig !== 'undefined' && aiDuelConfig.matchType
            ? aiDuelConfig.matchType === 'ranked'
            : false)
        : (typeof roomConfig !== 'undefined' && roomConfig.matchType
            ? roomConfig.matchType === 'ranked'
            : false);

    if (!isRanked) return;

    const myRankData = LevelManager.getUserRankData(currentUser);

    const oppoRank = isAi
        ? (typeof aiDuelConfig !== 'undefined' && aiDuelConfig.aiRank ? aiDuelConfig.aiRank : 1)
        : (currentMatchOppoRank || 1);

    const oppoRating = isAi
        ? ((oppoRank - 1) * 100 + 50)
        : (typeof currentMatchOppoRating !== 'undefined' ? currentMatchOppoRating : 50);

    const matchSelectedBooks = isAi
        ? ((typeof aiDuelConfig !== 'undefined' && Array.isArray(aiDuelConfig.selectedBooks)) ? aiDuelConfig.selectedBooks : [])
        : ((typeof roomConfig !== 'undefined' && Array.isArray(roomConfig.selectedBooks)) ? roomConfig.selectedBooks : []);
    const matchMeaningMode = isAi
        ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.meaningMode === 'random') ? 'random' : 'all')
        : 'all';

    const matchResult = LevelManager.calculateMatchResult({
        isRanked: true,
        isAi,
        playerWin: false,
        isDraw: false,
        userRank: myRankData.rank,
        userRating: myRankData.rating,
        oppoRank,
        oppoRating,
        username: currentUser,
        selectedBooks: matchSelectedBooks,
        meaningMode: matchMeaningMode
    });

    await LevelManager.applyMatchResult(currentUser, matchResult);

    if (typeof showToast === 'function') {
        if (matchResult.usedProtectionCard === 'rank_protect') {
            showToast(`触发【排位保护卡】，本局不扣分！(${matchResult.newRating}-0)`);
        } else if (matchResult.usedProtectionCard === 'tier_protect') {
            showToast(`触发【段位保护卡】，本局不掉段！(${matchResult.newRank}段 ${matchResult.newRating}-${Math.abs(matchResult.deltaPoints)})`);
        } else {
            const deduct = Math.abs(matchResult.deltaPoints);
            if (deduct > 0) {
                showToast(`中途退出，-${deduct}分 (当前: ${matchResult.newRating}分)`);
            }
        }
    }

    if (!isAi) {
        if (realtimeChannel) {
            safeBroadcast(realtimeChannel, 'game_over', { msg: '🎉 对方中途退出对战，恭喜胜利！' });
        }
        if (typeof MultiplayerTransport !== 'undefined') {
            pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.FORFEIT, {
                gameOverMsg: '🎉 对方中途退出对战，恭喜胜利！',
                finishTs: Date.now()
            }, true);
        }
    }
}
window.applyForfeitPenalty = applyForfeitPenalty;

async function confirmExitGame() {
    if (isPlayingMatch) {
        const isGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
        const isAi = (gameMode === 'ai_duel');
        const isRanked = isAi 
            ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.matchType) ? aiDuelConfig.matchType === 'ranked' : false)
            : ((typeof roomConfig !== 'undefined' && roomConfig.matchType) ? roomConfig.matchType === 'ranked' : false);
        const willDeductPoints = !isGuest && isRanked;

        let ok = true;
        if (typeof showConfirmModal === 'function') {
            ok = await showConfirmModal({
                title: willDeductPoints ? '退出对决' : '退出对战',
                message: willDeductPoints
                    ? '对局正在进行中，中途退出将受到扣分惩罚，确定要退出吗？'
                    : '对局正在进行中，确定要退出吗？',
                confirmText: willDeductPoints ? '退出并扣分' : '退出对战',
                cancelText: '继续对战',
                isDanger: willDeductPoints,
                icon: 'logout'
            });
        } else {
            try {
                ok = window.confirm(willDeductPoints
                    ? '正在对战中，中途退出将受到扣分惩罚，确定要退出吗？'
                    : '对局正在进行中，确定要退出吗？');
            } catch (e) {
                ok = true;
            }
        }
        if (!ok) return;

        isPlayingMatch = false;

        if (willDeductPoints) {
            await applyForfeitPenalty();
        } else if (!isAi) {
            if (realtimeChannel) {
                safeBroadcast(realtimeChannel, 'game_over', { msg: '🎉 对方中途退出对战，恭喜胜利！' });
            }
            if (typeof MultiplayerTransport !== 'undefined') {
                pushMyXMetaDuelState(MultiplayerTransport.STATE_CODE.FORFEIT, {
                    gameOverMsg: '🎉 对方中途退出对战，恭喜胜利！',
                    finishTs: Date.now()
                }, true);
            }
        }
    }

    clearInterval(gameTimer);
    if (p1State && p1State.timerId) clearInterval(p1State.timerId);
    if (typeof aiDuelTimer !== 'undefined' && aiDuelTimer) clearTimeout(aiDuelTimer);
    if (typeof window.aiDuelTimer !== 'undefined' && window.aiDuelTimer) clearTimeout(window.aiDuelTimer);
    window.aiDuelTimer = null;
    isPlayingMatch = false;

    if (gameMode === 'online') {
        leaveOnlineLobby(false);
    } else {
        gameMode = '';
        switchView('view-hub', { direction: 'back' });
    }
}
window.confirmExitGame = confirmExitGame;

/* ==========================================================================
   13. 在线大厅、在线玩家卡片修复与房间1天过期清理
   ========================================================================== */
let globalLobbyChannel = null;
let myCreatedRooms = JSON.parse(localStorage.getItem('my_created_rooms') || '[]');
let discoveredLobbyRooms = [];
let selectedRoomCapacity = 2;
let customRoomName = '';
let matchInviteTimer = null;
let currentIncomingInvite = null;

let CLIENT_SESSION_ID = 'sess_' + Math.random().toString(36).slice(2) + Date.now();
const recentlySwitchedAccounts = new Set();
isPlayingMatch = false;
let lastPresenceRefreshTime = 0;
let lastInviteSentTimes = {};
let lastGlobalInviteSentTime = 0;
const INVITE_SEND_COOLDOWN_MS = 5000;
const PRESENCE_REFRESH_COOLDOWN_MS = 5000;
let presenceRefreshCooldownTimer = null;
let presenceRefreshSpinTimer = null;
let lastManualRoomRefreshTime = 0;

let isConnectingLobby = false;
let intentionalLobbyClose = false;
let lobbyReconnectTimer = null;
let lobbyCurrentChannelUser = '';

function recordSwitchedAccount(username) {
    if (!username) return;
    recentlySwitchedAccounts.add(username);
    setTimeout(() => {
        recentlySwitchedAccounts.delete(username);
    }, 120000);
}
window.recordSwitchedAccount = recordSwitchedAccount;

async function cleanAccountSwitchPresence(oldUser, newUser) {
    if (!oldUser) return;
    recordSwitchedAccount(oldUser);
    cachedRestOnlineUsers = cachedRestOnlineUsers.filter(u => u.username !== oldUser);

    if (globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, 'account_switched', { oldUser: oldUser, newUser: newUser });
        try {
            intentionalLobbyClose = true;
            await globalLobbyChannel.untrack();
            if (sbClient) sbClient.removeChannel(globalLobbyChannel);
        } catch (e) { }
        globalLobbyChannel = null;
    }

    if (sbClient) {
        sbClient.from('user_accounts').update({ updated_at: new Date(0).toISOString() }).eq('username', oldUser).then(() => {}).catch(() => {});
        sbClient.from('rooms').delete().eq('host', oldUser).then(() => {}).catch(() => {});
    }

    CLIENT_SESSION_ID = 'sess_' + Math.random().toString(36).slice(2) + Date.now();
    userExclusiveRoomPreset = null;
    userExclusiveRoomPresetOwner = '';
    lastTrackedPresenceStatus = null;
    lastPresenceRestPushTime = 0;
    syncGlobalPresenceState();
    fetchOnlineRoomsList();
}
window.cleanAccountSwitchPresence = cleanAccountSwitchPresence;

const LEARNING_PRESENCE_VIEWS = new Set([
    'view-single',
    'view-shici',
    'view-dictation',
    'view-riddle'
]);

let lastTrackedPresenceStatus = null;
let lastPresenceRestPushTime = 0;

function isInLearningView(viewId) {
    const v = viewId || (typeof currentView !== 'undefined' ? currentView : 'view-hub');
    return LEARNING_PRESENCE_VIEWS.has(v);
}
window.isInLearningView = isInLearningView;

function getDndStorageKey(username) {
    const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
    return u ? `vocab_dnd_mode_${u}` : 'vocab_dnd_mode';
}

function isDoNotDisturbEnabled() {
    try {
        return localStorage.getItem(getDndStorageKey()) === 'true';
    } catch (e) {
        return false;
    }
}
window.isDoNotDisturbEnabled = isDoNotDisturbEnabled;

function computeMyPresenceStatus(viewId) {
    const v = viewId || (typeof currentView !== 'undefined' ? currentView : 'view-hub');
    if (isDoNotDisturbEnabled()) return 'invisible';
    if (isInLearningView(v)) return 'invisible';
    if (isPlayingMatch || v === 'view-game' || v === 'view-local-duel') return 'playing';
    return 'idle';
}
window.computeMyPresenceStatus = computeMyPresenceStatus;

function pushRestOnlineBeacon(statusVal, force = false) {
    if (!sbClient || !currentUser) return;
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return;
    const nowMs = Date.now();
    if (!force && (nowMs - lastPresenceRestPushTime < 45000)) return;
    lastPresenceRestPushTime = nowMs;

    try {
        const myRankData = (typeof LevelManager !== 'undefined') ? LevelManager.getUserRankData(currentUser) : { rank: 1, rating: 0 };
        const myAvatar = (typeof getUserAvatar === 'function') ? getUserAvatar(currentUser) : '';
        const isBili = (typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili)) || false;
        const effectiveStatus = statusVal || computeMyPresenceStatus();
        const isInvisible = (effectiveStatus === 'invisible');

        sbClient.from('rooms').upsert({
            code: `ONL_${getUserRoomCode(currentUser)}`,
            name: currentUser,
            host: currentUser,
            capacity: 2,
            player_count: isInvisible ? 0 : 1,
            status: effectiveStatus,
            is_temporary: true,
            config: {
                avatar: myAvatar,
                rank: myRankData.rank,
                rating: myRankData.rating,
                isBili: isBili,
                status: effectiveStatus,
                invisible: isInvisible,
                clientSession: CLIENT_SESSION_ID
            },
            updated_at: new Date().toISOString()
        }, { onConflict: 'code' }).then(() => { }).catch(() => { });

        if (!isInvisible && currentUserProfile && currentUserProfile.isLoggedIn) {
            sbClient.from('user_accounts').update({
                updated_at: new Date().toISOString()
            }).eq('username', currentUser).then(() => { }).catch(() => { });
        }
    } catch (e) { }
}

function isInActiveAiDuel() {
    const view = (typeof currentView !== 'undefined') ? currentView : '';
    const mode = (typeof gameMode !== 'undefined') ? gameMode : '';
    return Boolean(isPlayingMatch && mode === 'ai_duel' && view === 'view-game');
}
window.isInActiveAiDuel = isInActiveAiDuel;

function isInHumanDuelOrRoom() {
    const view = (typeof currentView !== 'undefined') ? currentView : '';
    const mode = (typeof gameMode !== 'undefined') ? gameMode : '';
    const inRoomEl = document.getElementById('online-in-room');
    const isInRoomView = Boolean((typeof roomCode !== 'undefined' && roomCode) || (inRoomEl && inRoomEl.style.display !== 'none'));
    const isLocalDuel = (view === 'view-local-duel') || Boolean(typeof localDuelState !== 'undefined' && localDuelState && localDuelState.active);
    const isOnlineDuel = Boolean((isPlayingMatch && mode !== 'ai_duel') || (view === 'view-game' && mode !== 'ai_duel') || view === 'view-duel');
    return isInRoomView || isLocalDuel || isOnlineDuel;
}
window.isInHumanDuelOrRoom = isInHumanDuelOrRoom;

function settleActiveAiDuelForInvite() {
    if (!isInActiveAiDuel()) return null;
    isPlayingMatch = false;
    clearInterval(gameTimer);
    if (p1State && p1State.timerId) clearInterval(p1State.timerId);
    if (typeof aiDuelTimer !== 'undefined' && aiDuelTimer) clearTimeout(aiDuelTimer);
    if (typeof window.aiDuelTimer !== 'undefined' && window.aiDuelTimer) clearTimeout(window.aiDuelTimer);
    window.aiDuelTimer = null;
    if (typeof resetAllGameAlertsAndFeedback === 'function') {
        try { resetAllGameAlertsAndFeedback(); } catch (e) { }
    }

    const myScore = (p1State && typeof p1State.score === 'number') ? p1State.score : 0;
    const aiScore = (p2State && typeof p2State.score === 'number') ? p2State.score : 0;
    const diff = myScore - aiScore;
    const playerWin = diff > 0;
    const isDraw = diff === 0;

    let matchResult = null;
    if (typeof LevelManager !== 'undefined') {
        const isRanked = (typeof aiDuelConfig !== 'undefined' && aiDuelConfig && aiDuelConfig.matchType)
            ? aiDuelConfig.matchType === 'ranked'
            : true;
        const myRankData = LevelManager.getUserRankData(currentUser);
        const oppoRank = (typeof aiDuelConfig !== 'undefined' && aiDuelConfig && aiDuelConfig.aiRank)
            ? aiDuelConfig.aiRank
            : 1;
        const oppoRating = (oppoRank - 1) * 100 + 50;
        const matchSelectedBooks = (typeof aiDuelConfig !== 'undefined' && aiDuelConfig && Array.isArray(aiDuelConfig.selectedBooks))
            ? aiDuelConfig.selectedBooks
            : [];
        const matchMeaningMode = (typeof aiDuelConfig !== 'undefined' && aiDuelConfig && aiDuelConfig.meaningMode === 'random')
            ? 'random'
            : 'all';

        matchResult = LevelManager.calculateMatchResult({
            isRanked,
            isAi: true,
            playerWin,
            isDraw,
            userRank: myRankData.rank,
            userRating: myRankData.rating,
            oppoRank,
            oppoRating,
            username: currentUser,
            selectedBooks: matchSelectedBooks,
            meaningMode: matchMeaningMode
        });
        Promise.resolve(LevelManager.applyMatchResult(currentUser, matchResult)).then(() => {
            if (window.SyncManager) {
                window.SyncManager.flush({ silent: true });
            }
        }).catch(() => { });
    }

    gameMode = '';
    if (typeof updateMyLobbyPresence === 'function') {
        updateMyLobbyPresence();
    }

    let summaryText = `人机对决已自动结算 (${myScore}:${aiScore})`;
    if (matchResult && matchResult.isRanked) {
        if (matchResult.usedProtectionCard === 'rank_protect') {
            summaryText = `人机对决已自动结算 (${myScore}:${aiScore}，触发排位保护卡不扣分)`;
        } else if (matchResult.deltaPoints > 0) {
            summaryText = `人机对决已自动结算 (${myScore}:${aiScore}，+${matchResult.deltaPoints}分)`;
        } else if (matchResult.deltaPoints < 0) {
            summaryText = `人机对决已自动结算 (${myScore}:${aiScore}，${matchResult.deltaPoints}分)`;
        }
    }
    return { myScore, aiScore, matchResult, summaryText };
}
window.settleActiveAiDuelForInvite = settleActiveAiDuelForInvite;

function setDoNotDisturbEnabled(enabled, options = {}) {
    const nextVal = Boolean(enabled);
    try {
        localStorage.setItem(getDndStorageKey(), nextVal ? 'true' : 'false');
    } catch (e) { }

    if (typeof syncHubDndUI === 'function') {
        syncHubDndUI();
    }

    if (nextVal && currentIncomingInvite) {
        const inviteToDecline = currentIncomingInvite;
        _hideMatchInviteToast();
        markInviteHandled(inviteToDecline);
        const dndResp = {
            inviteId: inviteToDecline.inviteId || '',
            from: currentUser,
            to: inviteToDecline.from,
            targetUid: inviteToDecline.fromUid || '',
            accepted: false,
            isDnd: true,
            isInvisible: true,
            roomCode: inviteToDecline.roomCode
        };
        if (globalLobbyChannel) {
            safeBroadcast(globalLobbyChannel, 'invite_response', dndResp);
        }
        if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
            MultiplayerTransport.sendXMetaInviteResponse(inviteToDecline.from, dndResp).catch(() => { });
        }
        currentIncomingInvite = null;
    }

    if (typeof updateMyLobbyPresence === 'function') {
        updateMyLobbyPresence(true);
    }

    if (!options.silent && typeof showToast === 'function') {
        showToast(nextVal ? '已开启免打扰：不再显示在在线玩家中，且不接收邀请' : '已关闭免打扰：恢复在线状态');
    }
}
window.setDoNotDisturbEnabled = setDoNotDisturbEnabled;

function toggleDoNotDisturbMode(event) {
    if (event) event.stopPropagation();
    const nextVal = !isDoNotDisturbEnabled();
    setDoNotDisturbEnabled(nextVal);
}
window.toggleDoNotDisturbMode = toggleDoNotDisturbMode;

async function updateMyLobbyPresence(forceRestSync = false) {
    if (!currentUser) return;
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return;

    let myRank = 1;
    let myRating = 0;
    if (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客')) {
        const rd = LevelManager.getUserRankData(currentUser);
        myRank = rd.rank;
        myRating = rd.rating;
    }
    const isBili = (typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili)) || false;
    const status = computeMyPresenceStatus();
    const isInvisible = (status === 'invisible');
    const statusChanged = (lastTrackedPresenceStatus !== status);
    lastTrackedPresenceStatus = status;

    if (globalLobbyChannel && globalLobbyChannel.state === 'joined') {
        try {
            await globalLobbyChannel.track({
                username: currentUser,
                sessionId: CLIENT_SESSION_ID,
                avatar: (typeof getUserAvatar === 'function' ? getUserAvatar(currentUser) : ''),
                level: myRank,
                rank: myRank,
                rating: myRating,
                isBili: isBili,
                status: status,
                invisible: isInvisible,
                joinedAt: Date.now()
            });
        } catch (e) { }
    } else if (!globalLobbyChannel && !isConnectingLobby) {
        initGlobalPresence();
    }

    if (forceRestSync || statusChanged) {
        pushRestOnlineBeacon(status, true);
    }

    // 同步推送至 XMETA 国内专线 online Scope（状态变化立即写，常规心跳 25s 节流）
    if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
        const xmStatus = (roomCode && status !== 'playing' && status !== 'invisible') ? 'in_room' : status;
        MultiplayerTransport.publishPresence({
            username: currentUser,
            status: xmStatus,
            rank: myRank,
            rating: myRating,
            isBili: isBili,
            roomCode: roomCode || ''
        }, Boolean(forceRestSync || statusChanged)).catch(() => { });
    }
}
window.updateMyLobbyPresence = updateMyLobbyPresence;

function syncPresenceForCurrentView(viewId) {
    if (!currentUser || !sbClient) return;
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return;

    const nextStatus = computeMyPresenceStatus(viewId);
    const statusChanged = (lastTrackedPresenceStatus !== nextStatus);

    if (!globalLobbyChannel || (globalLobbyChannel.state !== 'joined' && globalLobbyChannel.state !== 'subscribing') || lobbyCurrentChannelUser !== currentUser) {
        initGlobalPresence();
        if (statusChanged || nextStatus === 'invisible') {
            lastTrackedPresenceStatus = nextStatus;
            pushRestOnlineBeacon(nextStatus, true);
        }
    } else if (statusChanged) {
        updateMyLobbyPresence(true);
    }
}
window.syncPresenceForCurrentView = syncPresenceForCurrentView;

function initGlobalPresence() {
    if (!currentUser) return;
    if (typeof isOfflineMode === 'function' && isOfflineMode()) return;

    // 无论 Supabase WS 是否就绪，先启动 XMETA 收件箱轮询并刷新授权状态条
    if (typeof renderXMetaAuthBanner === 'function') {
        renderXMetaAuthBanner();
    }
    if (typeof MultiplayerTransport !== 'undefined') {
        MultiplayerTransport.startInboxPolling({
            onInvite: (inv) => handleReceivedMatchInvite(inv),
            onInviteResponse: (resp) => handleMatchInviteResponse(resp),
            onMutualResolve: (res) => handleMutualInviteResolved(res)
        });
    }
    if (!sbClient) {
        startPresenceHeartbeat();
        return;
    }

    let myRank = 1;
    let myRating = 0;
    if (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客')) {
        const rd = LevelManager.getUserRankData(currentUser);
        myRank = rd.rank;
        myRating = rd.rating;
    }
    const isBili = (typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili)) || false;
    const initialStatus = computeMyPresenceStatus();
    const isInvisible = (initialStatus === 'invisible');
    lastTrackedPresenceStatus = initialStatus;

    if (globalLobbyChannel) {
        if ((globalLobbyChannel.state === 'joined' || globalLobbyChannel.state === 'subscribing') && lobbyCurrentChannelUser === currentUser) {
            if (globalLobbyChannel.state === 'joined') {
                try {
                    if (typeof globalLobbyChannel.track === 'function') {
                        globalLobbyChannel.track({
                            username: currentUser,
                            sessionId: CLIENT_SESSION_ID,
                            avatar: (typeof getUserAvatar === 'function' ? getUserAvatar(currentUser) : ''),
                            level: myRank,
                            rank: myRank,
                            rating: myRating,
                            isBili: isBili,
                            status: initialStatus,
                            invisible: isInvisible,
                            joinedAt: Date.now()
                        }).catch(() => {});
                    }
                } catch (e) { }
            }
            return;
        } else {
            try {
                intentionalLobbyClose = true;
                globalLobbyChannel.untrack();
                sbClient.removeChannel(globalLobbyChannel);
            } catch (e) { }
            globalLobbyChannel = null;
        }
    }

    if (isConnectingLobby) return;
    isConnectingLobby = true;
    intentionalLobbyClose = false;
    lobbyCurrentChannelUser = currentUser;

    // 清理任何残留在 Supabase 客户端中的 lobby-room 频道，防止 subscribe() 之后重复绑定 presence 监听抛错
    try {
        const existingChannels = (typeof sbClient.getChannels === 'function') ? sbClient.getChannels() : (sbClient.channels || []);
        existingChannels.slice().forEach(c => {
            if (c && (c.topic === 'realtime:lobby-room' || c.topic === 'lobby-room')) {
                try { c.untrack(); } catch (e) { }
                try { c.unsubscribe(); } catch (e) { }
                try { if (typeof c.teardown === 'function') c.teardown(); } catch (e) { }
                try { sbClient.removeChannel(c); } catch (e) { }
                if (sbClient.channels && Array.isArray(sbClient.channels)) {
                    sbClient.channels = sbClient.channels.filter(ch => ch !== c);
                }
                if (sbClient.realtime && Array.isArray(sbClient.realtime.channels)) {
                    sbClient.realtime.channels = sbClient.realtime.channels.filter(ch => ch !== c);
                }
            }
        });
    } catch (e) { }

    let chan;
    try {
        chan = sbClient.channel('lobby-room', {
            config: {
                broadcast: { ack: true, self: false },
                presence: { key: currentUser }
            }
        });
    } catch (e) {
        console.warn('[Presence] Failed to create lobby-room channel:', e);
        isConnectingLobby = false;
        return;
    }
    globalLobbyChannel = chan;

    // 若频道已被订阅（罕见复用情况），不再重复绑定 presence 回调以防抛错
    if (chan.state === 'joined' || chan.state === 'joining') {
        isConnectingLobby = false;
        if (chan && typeof chan.track === 'function') {
            chan.track({
                username: currentUser,
                sessionId: CLIENT_SESSION_ID,
                avatar: (typeof getUserAvatar === 'function' ? getUserAvatar(currentUser) : ''),
                level: myRank,
                rank: myRank,
                rating: myRating,
                isBili: isBili,
                status: initialStatus,
                invisible: isInvisible,
                joinedAt: Date.now()
            }).catch(() => {});
        }
        return;
    }

    try {
        chan
            .on('presence', { event: 'sync' }, () => {
                syncGlobalPresenceState();
                fetchOnlineRoomsList();
            })
        .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
            if (Array.isArray(leftPresences)) {
                leftPresences.forEach(p => {
                    const leftUser = p.username || key;
                    if (!leftUser) return;
                    discoveredLobbyRooms = discoveredLobbyRooms.filter(r => r.host !== leftUser);
                    sbClient.from('rooms').update({ status: 'closed', player_count: 0 }).eq('host', leftUser).eq('is_temporary', false).then(() => { }).catch(() => { });
                    sbClient.from('rooms').delete().eq('host', leftUser).eq('is_temporary', true).then(() => { }).catch(() => { });
                });
            }
            syncGlobalPresenceState();
            fetchOnlineRoomsList();
        })
        .on('broadcast', { event: 'account_switched' }, ({ payload }) => {
            if (payload && payload.oldUser) {
                recordSwitchedAccount(payload.oldUser);
                cachedRestOnlineUsers = cachedRestOnlineUsers.filter(u => u.username !== payload.oldUser);
                syncGlobalPresenceState();
            }
        })
        .on('broadcast', { event: 'match_invite' }, ({ payload }) => {
            handleReceivedMatchInvite(payload);
        })
        .on('broadcast', { event: 'invite_match' }, ({ payload }) => {
            handleReceivedMatchInvite(payload);
        })
        .on('broadcast', { event: 'invite_accepted' }, ({ payload }) => {
            handleMatchInviteResponse(payload);
        })
        .on('broadcast', { event: 'invite_response' }, ({ payload }) => {
            handleMatchInviteResponse(payload);
        })
        .on('broadcast', { event: 'room_state_change' }, ({ payload }) => {
            handleRoomStateBroadcast(payload);
        })
        .on('broadcast', { event: 'mutual_invite_resolve' }, ({ payload }) => {
            handleMutualInviteResolved(payload);
        })
        .on('broadcast', { event: 'signal_ack' }, ({ payload }) => {
            if (payload && payload.msgId && typeof window.handleSignalAck === 'function') {
                window.handleSignalAck(payload);
            }
        })
        .on('broadcast', { event: '*' }, ({ event: ev, payload }) => {
            if (ev && ev.startsWith('ack_') && payload && payload.msgId && typeof window.handleSignalAck === 'function') {
                window.handleSignalAck(payload);
            }
        })
        .subscribe(async (status) => {
            if (chan !== globalLobbyChannel) return;
            isConnectingLobby = false;
            if (typeof MultiplayerTransport !== 'undefined') {
                MultiplayerTransport.setSupabaseLobbyStatus(status);
            }
            if (typeof updateGlobalNetworkBadge === 'function') {
                updateGlobalNetworkBadge(status);
            }
            if (status === 'SUBSCRIBED') {
                if (lobbyReconnectTimer) {
                    clearTimeout(lobbyReconnectTimer);
                    lobbyReconnectTimer = null;
                }
                const liveStatus = computeMyPresenceStatus();
                const liveInvisible = (liveStatus === 'invisible');
                lastTrackedPresenceStatus = liveStatus;
                if (chan && typeof chan.track === 'function') {
                    try {
                        await chan.track({
                            username: currentUser,
                            sessionId: CLIENT_SESSION_ID,
                            avatar: (typeof getUserAvatar === 'function' ? getUserAvatar(currentUser) : ''),
                            level: myRank,
                            rank: myRank,
                            rating: myRating,
                            isBili: isBili,
                            status: liveStatus,
                            invisible: liveInvisible,
                            joinedAt: Date.now()
                        });
                    } catch (e) {
                        console.warn('[Presence] track error:', e);
                    }
                }
                pushRestOnlineBeacon(liveStatus, true);
                if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
                    MultiplayerTransport.publishPresence({
                        username: currentUser,
                        status: liveStatus,
                        rank: myRank,
                        rating: myRating,
                        isBili: isBili,
                        roomCode: roomCode || ''
                    }, true).catch(() => { });
                }
                fetchOnlineRoomsList();
                syncGlobalPresenceState();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                if (intentionalLobbyClose) {
                    return;
                }
                console.warn('[Presence] Lobby channel disconnected, status:', status, 'scheduling reconnect...');
                const chanToRemove = globalLobbyChannel;
                globalLobbyChannel = null;
                intentionalLobbyClose = true;
                if (chanToRemove) {
                    try {
                        if (typeof chanToRemove.untrack === 'function') chanToRemove.untrack();
                        if (typeof chanToRemove.unsubscribe === 'function') chanToRemove.unsubscribe();
                        sbClient.removeChannel(chanToRemove);
                    } catch (e) { }
                }
                if (!lobbyReconnectTimer) {
                    lobbyReconnectTimer = setTimeout(() => {
                        lobbyReconnectTimer = null;
                        intentionalLobbyClose = false;
                        initGlobalPresence();
                    }, 4000);
                }
            }
        });
    } catch (err) {
        console.warn('[Presence] Setup channel listeners error:', err);
        isConnectingLobby = false;
    }

    startPresenceHeartbeat();
}

let presenceHeartbeatTimer = null;
function unsubscribeGlobalPresence() {
    if (presenceHeartbeatTimer) {
        clearInterval(presenceHeartbeatTimer);
        presenceHeartbeatTimer = null;
    }
    if (typeof lobbyReconnectTimer !== 'undefined' && lobbyReconnectTimer) {
        clearTimeout(lobbyReconnectTimer);
        lobbyReconnectTimer = null;
    }
    if (globalLobbyChannel) {
        const ch = globalLobbyChannel;
        globalLobbyChannel = null;
        intentionalLobbyClose = true;
        try {
            if (typeof ch.untrack === 'function') ch.untrack();
            if (typeof ch.unsubscribe === 'function') ch.unsubscribe();
            if (typeof sbClient !== 'undefined' && sbClient && typeof sbClient.removeChannel === 'function') {
                sbClient.removeChannel(ch);
            }
        } catch (e) { }
    }
    isConnectingLobby = false;
    if (typeof MultiplayerTransport !== 'undefined' && typeof MultiplayerTransport.stopInboxPolling === 'function') {
        MultiplayerTransport.stopInboxPolling();
    }
}
window.unsubscribeGlobalPresence = unsubscribeGlobalPresence;

function startPresenceHeartbeat() {
    if (presenceHeartbeatTimer) return;
    presenceHeartbeatTimer = setInterval(async () => {
        if (!currentUser) return;
        if (typeof isOfflineMode === 'function' && isOfflineMode()) return;

        const currentStatus = computeMyPresenceStatus();
        const isInvisible = (currentStatus === 'invisible');
        lastTrackedPresenceStatus = currentStatus;

        if (globalLobbyChannel && globalLobbyChannel.state === 'joined') {
            try {
                let myRank = 1;
                let myRating = 0;
                if (typeof LevelManager !== 'undefined' && !currentUser.startsWith('游客')) {
                    const rd = LevelManager.getUserRankData(currentUser);
                    myRank = rd.rank;
                    myRating = rd.rating;
                }
                const isBili = (typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili)) || false;
                globalLobbyChannel.track({
                    username: currentUser,
                    sessionId: CLIENT_SESSION_ID,
                    avatar: (typeof getUserAvatar === 'function' ? getUserAvatar(currentUser) : ''),
                    level: myRank,
                    rank: myRank,
                    rating: myRating,
                    isBili: isBili,
                    status: currentStatus,
                    invisible: isInvisible,
                    joinedAt: Date.now()
                });
            } catch (e) { }
        } else if (!isConnectingLobby) {
            // 兜底：任何非 joined 状态（包括 leaving、joining 卡死等）均重连
            if (globalLobbyChannel) {
                try {
                    intentionalLobbyClose = true;
                    globalLobbyChannel.untrack();
                    sbClient.removeChannel(globalLobbyChannel);
                } catch (e) { }
                globalLobbyChannel = null;
            }
            initGlobalPresence();
        }

        // 2. REST & XMETA 在线信标更新（XMETA 心跳 25s 节流，REST 45s 节流，对决中严格跳过）
        if (!isPlayingMatch) {
            pushRestOnlineBeacon(currentStatus, false);
            if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
                let xmRank = 1, xmRating = 0;
                if (typeof LevelManager !== 'undefined' && !currentUser.startsWith('游客')) {
                    const rd = LevelManager.getUserRankData(currentUser);
                    xmRank = rd.rank;
                    xmRating = rd.rating;
                }
                const isBiliFlag = (typeof currentUserProfile !== 'undefined' && currentUserProfile && (currentUserProfile.type === 'bilibili' || currentUserProfile.isBili)) || false;
                MultiplayerTransport.publishPresence({
                    username: currentUser,
                    status: (roomCode && currentStatus !== 'invisible') ? 'in_room' : currentStatus,
                    rank: xmRank,
                    rating: xmRating,
                    isBili: isBiliFlag,
                    roomCode: roomCode || ''
                }, false).catch(() => { });
            }
        }

        // 3. 跨网络对战邀请监听兜底：若已启用 XMETA 收件箱且 Supabase 正常，减少无谓全表扫描
        try {
            const xmetaInboxActive = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
            const canReceiveInviteNow = !isDoNotDisturbEnabled() &&
                !isInLearningView() &&
                !isInHumanDuelOrRoom();
            if (sbClient && !xmetaInboxActive && currentUser && !currentIncomingInvite && canReceiveInviteNow) {
                {
                    const recentInviteThreshold = new Date(Date.now() - 40 * 1000).toISOString();
                    const { data: invRooms } = await sbClient
                        .from('rooms')
                        .select('code, name, host, config, updated_at, created_at')
                        .eq('status', 'waiting')
                        .gt('updated_at', recentInviteThreshold)
                        .order('updated_at', { ascending: false })
                        .limit(10);

                    if (Array.isArray(invRooms)) {
                        const myInvite = invRooms.find(r => r.config && r.config.targetUser === currentUser && r.host !== currentUser);
                        if (myInvite) {
                            const inviteCandidate = {
                                from: myInvite.host,
                                to: currentUser,
                                roomCode: myInvite.code,
                                inviteId: (myInvite.config && myInvite.config.inviteId) || myInvite.code
                            };
                            if (!isInviteAlreadyHandledOrActive(inviteCandidate) && (!currentIncomingInvite || currentIncomingInvite.roomCode !== myInvite.code)) {
                                console.log('[Duel] Detected match invite via cloud DB fallback:', myInvite);
                                handleReceivedMatchInvite({
                                    inviteId: inviteCandidate.inviteId,
                                    from: myInvite.host,
                                    fromAvatar: myInvite.config.fromAvatar || (typeof getUserAvatar === 'function' ? getUserAvatar(myInvite.host) : ''),
                                    to: currentUser,
                                    roomCode: myInvite.code,
                                    roomName: myInvite.name,
                                    config: myInvite.config,
                                    bookNames: getBookNamesSummary(myInvite.config.selectedBooks)
                                });
                            }
                        }
                    }
                }
            }
        } catch (e) { }
    }, 12000);
}

let cachedRestOnlineUsers = [];
let lastRestOnlineFetchTime = 0;
let lastRestInvisibleUsers = new Set();

async function fetchRestOnlineUsers() {
    if (!sbClient) return [];
    const now = Date.now();
    if (now - lastRestOnlineFetchTime < 4000 && cachedRestOnlineUsers.length > 0) {
        return cachedRestOnlineUsers;
    }
    try {
        // 收紧至 90 秒在线窗口并移除旧版 5 分钟 user_accounts 回溯，彻底消灭幽灵在线玩家
        const threshold = new Date(now - 90 * 1000).toISOString();
        const results = [];
        const seen = new Set();
        const invisibleUsers = new Set();

        // 仅获取 rooms 表中 90 秒内活跃的在线信标 (用于 Web / Electron 跨端发现兜底)
        const { data: beaconRooms } = await sbClient
            .from('rooms')
            .select('code, name, host, status, config, updated_at')
            .eq('is_temporary', true)
            .like('code', 'ONL_%')
            .gt('updated_at', threshold)
            .limit(60);

        if (Array.isArray(beaconRooms)) {
            beaconRooms.forEach(br => {
                const uName = br.host || br.name;
                const cfg = br.config || {};
                if (br.status === 'invisible' || cfg.status === 'invisible' || cfg.invisible === true) {
                    if (uName) {
                        invisibleUsers.add(uName);
                        seen.add(uName);
                    }
                    return;
                }
                if (uName && !seen.has(uName)) {
                    seen.add(uName);
                    results.push({
                        username: uName,
                        avatar_url: cfg.avatar || (typeof getUserAvatar === 'function' ? getUserAvatar(uName) : ''),
                        level: cfg.rank || 1,
                        user_data: {
                            rank_data: { rank: cfg.rank || 1, rating: cfg.rating || 0 },
                            isBili: Boolean(cfg.isBili),
                            status: br.status || cfg.status || 'idle'
                        },
                        status: br.status || cfg.status || 'idle',
                        updated_at: br.updated_at
                    });
                }
            });
        }

        lastRestInvisibleUsers = invisibleUsers;
        cachedRestOnlineUsers = results;
        lastRestOnlineFetchTime = now;
        return results;
    } catch (e) { }
    return cachedRestOnlineUsers;
}

// 在线玩家过滤掉自己、当前客户端会话、隐身/免打扰/学习中用户，跨网络融合并展示等级与对局状态
async function syncGlobalPresenceState() {
    const state = globalLobbyChannel ? globalLobbyChannel.presenceState() : {};
    const onlineUsersMap = new Map();
    const invisibleUsers = new Set();
    const isLogged = isCurrentUserLoggedIn();
    const savedGuestName = (typeof SafeStorage !== 'undefined') ? SafeStorage.getItem('vocab_guest_name') : null;

    // 0. 融合 XMETA 国内专线实时在线玩家（含 B站昵称头像与 xmetaUid 映射）
    if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
        try {
            const xUsers = await MultiplayerTransport.fetchXMetaOnlinePlayers(false);
            (xUsers || []).forEach(xu => {
                const uName = xu.username;
                if (!uName || uName === currentUser) return;
                if (recentlySwitchedAccounts.has(uName)) return;
                if (isLogged && savedGuestName && uName === savedGuestName) return;
                if (invisibleUsers.has(uName)) return;
                onlineUsersMap.set(uName, {
                    username: uName,
                    xmetaUid: xu.xmetaUid || '',
                    avatar: xu.avatar || (typeof getUserAvatar === 'function' ? getUserAvatar(uName) : ''),
                    status: xu.status || 'idle',
                    level: xu.rank || xu.level || 1,
                    rank: xu.rank || xu.level || 1,
                    rating: xu.rating || 0,
                    isBili: Boolean(xu.isBili),
                    engine: 'xmeta',
                    joinedAt: xu.joinedAt || Date.now()
                });
            });
        } catch (e) { }
    }

    // 1. WebSocket 实时 Presence 用户
    Object.keys(state).forEach(k => {
        const presList = state[k] || [];
        const pres = presList[0] || {};
        const pUsername = pres.username || k;

        // 1. 过滤当前用户名
        if (k === currentUser || pUsername === currentUser) return;
        // 2. 过滤当前浏览器会话的 presence（防止切换账号时旧 session 未过期）
        if (pres.sessionId && pres.sessionId === CLIENT_SESSION_ID) return;
        // 3. 过滤刚刚切换过的旧账号
        if (recentlySwitchedAccounts.has(k) || recentlySwitchedAccounts.has(pUsername)) return;
        // 4. 已登录用户：彻底过滤本地历史游客账号
        if (isLogged && savedGuestName && (k === savedGuestName || pUsername === savedGuestName)) return;
        // 5. 隐身/免打扰/学习中用户不展示在列表中，并阻止被 REST 兜底重新加入
        if (pres.status === 'invisible' || pres.invisible === true) {
            invisibleUsers.add(pUsername);
            invisibleUsers.add(k);
            onlineUsersMap.delete(pUsername);
            return;
        }

        let avatar = pres.avatar || (typeof getUserAvatar === 'function' ? getUserAvatar(pUsername) : '');
        if (avatar && avatar.startsWith('//')) avatar = 'https:' + avatar;

        const rankVal = pres.rank || pres.level || 1;
        const ratingVal = pres.rating || 0;
        const isBiliVal = Boolean(pres.isBili);
        const existingXm = onlineUsersMap.get(pUsername);

        onlineUsersMap.set(pUsername, {
            username: pUsername,
            xmetaUid: (existingXm && existingXm.xmetaUid) || '',
            avatar: avatar || (existingXm && existingXm.avatar) || '',
            status: pres.status || (existingXm && existingXm.status) || 'idle',
            level: rankVal,
            rank: rankVal,
            rating: ratingVal,
            isBili: isBiliVal || Boolean(existingXm && existingXm.isBili),
            engine: (existingXm && existingXm.engine === 'xmeta') ? 'xmeta' : 'supabase',
            joinedAt: pres.joinedAt || Date.now()
        });
    });

    // 2. 跨网络兜底：融合 REST 活跃用户（即使不同网络环境 WebSocket 连接不畅也能互相发现）
    try {
        const restUsers = await fetchRestOnlineUsers();
        if (lastRestInvisibleUsers && lastRestInvisibleUsers.size > 0) {
            lastRestInvisibleUsers.forEach(u => invisibleUsers.add(u));
        }
        restUsers.forEach(ru => {
            const uName = ru.username;
            if (!uName || uName === currentUser) return;
            if (recentlySwitchedAccounts.has(uName)) return;
            if (isLogged && savedGuestName && uName === savedGuestName) return;
            if (invisibleUsers.has(uName)) return;
            const uData = ru.user_data || {};
            if (ru.status === 'invisible' || uData.status === 'invisible' || ru.invisible === true) {
                invisibleUsers.add(uName);
                return;
            }
            if (!onlineUsersMap.has(uName)) {
                let avatar = ru.avatar_url || (typeof getUserAvatar === 'function' ? getUserAvatar(uName) : '');
                if (avatar && avatar.startsWith('//')) avatar = 'https:' + avatar;
                const rankVal = uData.rank_data?.rank || ru.level || 1;
                const ratingVal = uData.rank_data?.rating || 0;
                const isBiliVal = (uData.account_type === 'bilibili' || uData.isBili === true);
                onlineUsersMap.set(uName, {
                    username: uName,
                    avatar: avatar,
                    status: ru.status || (ru.user_data && ru.user_data.status) || 'idle',
                    level: rankVal,
                    rank: rankVal,
                    rating: ratingVal,
                    isBili: isBiliVal,
                    joinedAt: new Date(ru.updated_at || Date.now()).getTime()
                });
            }
        });
    } catch (e) { }

    // 3. 融合活跃房间房主（房主处于在线等待对战状态，且未开启免打扰/隐身）
    if (cachedDbRooms && cachedDbRooms.length > 0) {
        const now = Date.now();
        cachedDbRooms.forEach(r => {
            if (r.code && r.code.startsWith('ONL_')) return;
            if (r.host && r.host !== currentUser && r.status === 'waiting') {
                if (invisibleUsers.has(r.host)) return;
                if (isLogged && savedGuestName && r.host === savedGuestName) return;
                const roomAge = now - new Date(r.updated_at || r.created_at || now).getTime();
                if (roomAge < 120000 && !onlineUsersMap.has(r.host)) {
                    onlineUsersMap.set(r.host, {
                        username: r.host,
                        avatar: typeof getUserAvatar === 'function' ? getUserAvatar(r.host) : '',
                        status: 'idle',
                        level: 1,
                        rank: 1,
                        rating: 0,
                        isBili: false,
                        joinedAt: now - roomAge
                    });
                }
            }
        });
    }

    const onlineUsers = Array.from(onlineUsersMap.values());
    window.lastFusedOnlineUsers = onlineUsers;

    const cardsHtml = onlineUsers.length === 0 ? `
                <div style="grid-column: 1 / -1; text-align: center; padding: 18px; color: var(--md-sys-color-outline); font-size: 0.85rem;">
                    当前暂无其他在线玩家
                </div>
            ` : onlineUsers.map(u => {
                const isBusy = (u.status === 'playing');
                const statusHtml = isBusy ? `
                    <div class="online-player-status" style="color: #ea580c; font-weight:600;">
                        <span class="online-status-dot" style="background: #ea580c;"></span>
                        对局中
                    </div>
                ` : `
                    <div class="online-player-status">
                        <span class="online-status-dot"></span>
                        在线空闲
                    </div>
                `;
                const actionBtnHtml = `
                    <button type="button" class="btn online-player-action-btn" onclick="openCreateMatchInviteModal('${escapeHtml(u.username)}')">
                        <span class="material-symbols-rounded">swords</span>
                        <span>邀请</span>
                    </button>
                `;

                return `
            <div class="online-player-card">
                <div class="online-player-left">
                    <div class="online-player-avatar">
                        <span class="material-symbols-rounded" style="font-size:20px; color:var(--md-sys-color-primary, #0061a4);">person</span>
                        ${u.avatar ? `<img src="${escapeHtml(u.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none';">` : ''}
                    </div>
                    <div class="online-player-meta">
                        <div class="online-player-user-row">
                            <span class="online-player-name" title="${escapeHtml(u.username)}">${escapeHtml(u.username)}</span>
                            ${u.engine === 'xmeta' ? `<span class="xmeta-line-badge" title="支持 XMETA 国内专线联机">专线</span>` : ''}
                            ${u.isBili ? `<span class="bili-badge" style="display:inline-flex; align-items:center; gap:2px; font-size:0.68rem; font-weight:700; color:#fff; background:linear-gradient(135deg, #fb7299, #ff85ad); padding:1px 5px; border-radius:8px; line-height:1.2; flex-shrink:0;"><svg style="width:10px; height:10px; fill:currentColor;" viewBox="0 0 24 24"><path d="M17.813 4.653h.854c1.51 0 2.733 1.224 2.733 2.734v10.36c0 1.51-1.223 2.734-2.733 2.734H5.333C3.823 20.48 2.6 19.257 2.6 17.747V7.387c0-1.51 1.223-2.734 2.733-2.734h.854L4.35 2.816a.8.8 0 1 1 1.132-1.132L8.27 4.47h7.46l2.788-2.786a.8.8 0 1 1 1.132 1.132l-1.837 1.837zM5.333 6.253a1.133 1.133 0 0 0-1.133 1.134v10.36c0 .626.507 1.134 1.133 1.134h13.334c.626 0 1.133-.508 1.133-1.134V7.387c0-.626-.507-1.134-1.133-1.134H5.333zm3.2 4.267c.59 0 1.067.477 1.067 1.067v2.133a1.067 1.067 0 1 1-2.134 0v-2.133c0-.59.478-1.067 1.067-1.067zm6.934 0c.59 0 1.066.477 1.066 1.067v2.133a1.067 1.067 0 1 1-2.133 0v-2.133c0-.59.477-1.067 1.067-1.067z"/></svg>B站</span>` : ''}
                            <span class="online-player-rank">${u.rank || u.level || 1}段</span>
                        </div>
                        ${statusHtml}
                    </div>
                </div>
                ${actionBtnHtml}
            </div>
            `;
            }).join('');

    const targetSlots = [
        { list: document.getElementById('hub-online-players-list'), badge: document.getElementById('hub-online-players-count') },
        { list: document.getElementById('online-lobby-players-list'), badge: document.getElementById('online-lobby-players-count') }
    ];

    targetSlots.forEach(slot => {
        const badgeText = `${onlineUsers.length} 人在线`;
        if (slot.badge && slot.badge.innerText !== badgeText) slot.badge.innerText = badgeText;
        if (slot.list && slot.list.innerHTML !== cardsHtml) slot.list.innerHTML = cardsHtml;
    });
}

function updatePresenceRefreshButtonsUI() {
    const buttons = document.querySelectorAll('.btn-online-presence-refresh');
    if (!buttons || buttons.length === 0) return;
    const now = Date.now();
    const remainingMs = PRESENCE_REFRESH_COOLDOWN_MS - (now - lastPresenceRefreshTime);

    if (remainingMs > 0) {
        const sec = Math.max(1, Math.ceil(remainingMs / 1000));
        buttons.forEach(btn => {
            btn.disabled = true;
            btn.classList.add('is-cooldown');
            btn.setAttribute('aria-disabled', 'true');
            btn.title = `冷却中，${sec} 秒后可刷新`;
            const label = btn.querySelector('.online-refresh-label');
            if (label) label.textContent = `${sec}s`;
        });
        return;
    }

    if (presenceRefreshCooldownTimer) {
        clearInterval(presenceRefreshCooldownTimer);
        presenceRefreshCooldownTimer = null;
    }
    buttons.forEach(btn => {
        btn.disabled = false;
        btn.classList.remove('is-cooldown');
        btn.removeAttribute('aria-disabled');
        btn.title = '刷新在线玩家列表';
        const label = btn.querySelector('.online-refresh-label');
        if (label) label.textContent = '刷新';
    });
}
window.updatePresenceRefreshButtonsUI = updatePresenceRefreshButtonsUI;

function startPresenceRefreshCooldownUI() {
    const buttons = document.querySelectorAll('.btn-online-presence-refresh');
    buttons.forEach(btn => btn.classList.add('is-refreshing'));
    if (presenceRefreshSpinTimer) clearTimeout(presenceRefreshSpinTimer);
    presenceRefreshSpinTimer = setTimeout(() => {
        presenceRefreshSpinTimer = null;
        document.querySelectorAll('.btn-online-presence-refresh').forEach(btn => btn.classList.remove('is-refreshing'));
    }, 650);

    updatePresenceRefreshButtonsUI();
    if (presenceRefreshCooldownTimer) clearInterval(presenceRefreshCooldownTimer);
    presenceRefreshCooldownTimer = setInterval(updatePresenceRefreshButtonsUI, 250);
}

function syncGlobalPresence() {
    const now = Date.now();
    const remainingMs = PRESENCE_REFRESH_COOLDOWN_MS - (now - lastPresenceRefreshTime);
    if (remainingMs > 0) {
        const diff = Math.max(1, Math.ceil(remainingMs / 1000));
        updatePresenceRefreshButtonsUI();
        showToast(`刷新冷却中，请等待 ${diff} 秒后再试`);
        return;
    }
    lastPresenceRefreshTime = now;
    startPresenceRefreshCooldownUI();

    const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
    if (globalLobbyChannel || hasXMeta) {
        if (hasXMeta) MultiplayerTransport.fetchXMetaOnlinePlayers(true).catch(() => { });
        syncGlobalPresenceState();
        showToast('已刷新在线玩家列表');
    } else {
        initGlobalPresence();
    }
}

let pendingOutgoingInvite = null;
const recentOutgoingInvites = new Map(); // targetUser -> { targetUser, roomCode, roomName, config, inviteId, sentAt, timer }

function clearPendingOutgoingInvite(targetUser) {
    if (targetUser) {
        const rec = recentOutgoingInvites.get(targetUser);
        if (rec && rec.timer) clearTimeout(rec.timer);
        recentOutgoingInvites.delete(targetUser);
        if (pendingOutgoingInvite && pendingOutgoingInvite.targetUser === targetUser) {
            pendingOutgoingInvite = null;
        }
        return;
    }
    if (pendingOutgoingInvite && pendingOutgoingInvite.timer) {
        clearTimeout(pendingOutgoingInvite.timer);
    }
    recentOutgoingInvites.forEach(rec => {
        if (rec && rec.timer) clearTimeout(rec.timer);
    });
    recentOutgoingInvites.clear();
    pendingOutgoingInvite = null;
}
window.clearPendingOutgoingInvite = clearPendingOutgoingInvite;

function checkInviteSendCooldown() {
    const now = Date.now();
    const elapsed = now - lastGlobalInviteSentTime;
    if (elapsed < INVITE_SEND_COOLDOWN_MS) {
        const remaining = Math.max(1, Math.ceil((INVITE_SEND_COOLDOWN_MS - elapsed) / 1000));
        showToast(`邀请发送过于频繁，请 ${remaining} 秒后再试`);
        return false;
    }
    return true;
}

function openCreateMatchInviteModal(targetUser) {
    if (!targetUser || targetUser === currentUser) return;
    if (currentIncomingInvite && currentIncomingInvite.from === targetUser) {
        showToast(`【${targetUser}】已向你发起邀请，已为你直接接受进入房间！`);
        acceptMatchInvite();
        return;
    }
    if (!checkInviteSendCooldown()) return;
    if (!globalLobbyChannel || globalLobbyChannel.state !== 'joined') {
        initGlobalPresence();
    }

    activeInviteTarget = targetUser;

    const modal = document.getElementById('modal-create-match-invite');
    const targetNameEl = document.getElementById('create-invite-target-name');
    const targetAvatarImg = document.getElementById('create-invite-target-avatar-img');
    const targetAvatarIcon = document.getElementById('create-invite-target-avatar-icon');
    const presetView = document.getElementById('create-invite-preset-view');
    const rulesEditor = document.getElementById('create-invite-rules-editor');
    const roomNameField = document.getElementById('create-invite-room-name-field');
    const roomNameInput = document.getElementById('create-invite-room-name');

    if (targetNameEl) targetNameEl.innerText = targetUser;
    let oppoAvatar = getUserAvatar(targetUser);
    if (oppoAvatar && oppoAvatar.startsWith('//')) oppoAvatar = 'https:' + oppoAvatar;
    if (oppoAvatar && targetAvatarImg && targetAvatarIcon) {
        targetAvatarImg.src = oppoAvatar;
        targetAvatarImg.style.display = 'block';
        targetAvatarIcon.style.display = 'none';
    } else if (targetAvatarImg && targetAvatarIcon) {
        targetAvatarImg.style.display = 'none';
        targetAvatarIcon.style.display = 'inline-flex';
    }

    const isLogged = isCurrentUserLoggedIn();
    const isTargetGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(targetUser) : (!targetUser || targetUser.startsWith('游客'));
    const isMeGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));

    if (isLogged) {
        // 使用专属房间预设，并移除不存在的词书
        const preset = getUserExclusivePreset();
        activeInviteRules = JSON.parse(JSON.stringify(preset));
        if (isTargetGuest || isMeGuest) {
            activeInviteRules.matchType = 'friendly';
        }
        const sanitized = sanitizeDuelPresetBooks(activeInviteRules.selectedBooks, {
            excludeLocal: activeInviteRules.matchType === 'ranked'
        });
        activeInviteRules.selectedBooks = sanitized.books;

        if (presetView) {
            presetView.style.display = 'block';
            updateInvitePresetSummaryUI();
        }
        if (rulesEditor) rulesEditor.style.display = 'none';
        const roomNameInput = document.getElementById('create-invite-room-name');
        if (roomNameInput) {
            roomNameInput.value = activeInviteRules.name || `${currentUser}的房间`;
            roomNameInput.oninput = (e) => handleInviteRoomNameChange(e.target.value);
        }
        const toggleBtnText = document.getElementById('text-toggle-invite-rules');
        const toggleBtnIcon = document.getElementById('icon-toggle-invite-rules');
        if (toggleBtnText) toggleBtnText.innerText = '修改规则';
        if (toggleBtnIcon) toggleBtnIcon.innerText = 'edit';
    } else {
        // 游客模式：直接显示规则编辑，并移除不存在的词书
        activeInviteRules = getDefaultRoomPreset(currentUser);
        activeInviteRules.name = `${currentUser}的挑战房`;
        activeInviteRules.matchType = 'friendly';
        const sanitized = sanitizeDuelPresetBooks(activeInviteRules.selectedBooks, { excludeLocal: false });
        activeInviteRules.selectedBooks = sanitized.books;
        if (presetView) presetView.style.display = 'none';
        if (rulesEditor) rulesEditor.style.display = 'flex';
        if (roomNameField) roomNameField.style.display = 'block';
        if (roomNameInput) roomNameInput.value = activeInviteRules.name;
    }

    renderInviteRuleChips();
    updateInviteBookSummaryUI();

    if (modal) modal.classList.add('active');
}

function closeCreateMatchInviteModal() {
    const modal = document.getElementById('modal-create-match-invite');
    if (modal) modal.classList.remove('active');
    activeInviteTarget = null;
    activeInviteRules = null;
}

function toggleEditInviteRules() {
    const rulesEditor = document.getElementById('create-invite-rules-editor');
    const toggleBtnText = document.getElementById('text-toggle-invite-rules');
    const toggleBtnIcon = document.getElementById('icon-toggle-invite-rules');
    if (!rulesEditor) return;
    const isHidden = rulesEditor.style.display === 'none' || !rulesEditor.style.display;
    rulesEditor.style.display = isHidden ? 'flex' : 'none';
    if (toggleBtnText) toggleBtnText.innerText = isHidden ? '收起规则' : '修改规则';
    if (toggleBtnIcon) toggleBtnIcon.innerText = isHidden ? 'expand_less' : 'edit';
    if (isHidden) {
        const roomNameInput = document.getElementById('create-invite-room-name');
        if (roomNameInput) roomNameInput.value = activeInviteRules.name || `${currentUser}的房间`;
        renderInviteRuleChips();
        updateInviteBookSummaryUI();
    }
}

function renderInviteRuleChips() {
    if (!activeInviteRules) return;
    const isMeGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
    const isTargetGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(activeInviteTarget) : (!activeInviteTarget || activeInviteTarget.startsWith('游客'));
    const hasGuest = isMeGuest || isTargetGuest;
    if (hasGuest && activeInviteRules.matchType === 'ranked') {
        activeInviteRules.matchType = 'friendly';
    }

    const isRanked = (activeInviteRules.matchType === 'ranked');
    if (isRanked) {
        activeInviteRules.mode = 'lead';
        activeInviteRules.winLead = 6;
    }

    document.querySelectorAll('#invite-chips-match-type .md3-chip').forEach(el => {
        const val = el.getAttribute('data-type');
        const isSel = (val === (activeInviteRules.matchType || 'ranked'));
        el.classList.toggle('selected', isSel);
        if (val === 'ranked' && hasGuest) {
            el.classList.add('disabled');
            el.style.pointerEvents = 'none';
            el.style.opacity = '0.4';
            el.title = '游客无法参与排位赛';
        } else if (val === 'ranked') {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.opacity = '1';
            el.title = '';
        }
    });

    document.querySelectorAll('#invite-chips-rule .md3-chip').forEach(el => {
        const val = el.getAttribute('data-rule');
        el.classList.toggle('selected', val === (activeInviteRules.mode || 'lead'));
        if (isRanked) {
            const isLead = (val === 'lead');
            el.classList.toggle('disabled', !isLead);
            el.style.pointerEvents = isLead ? 'auto' : 'none';
            el.style.opacity = isLead ? '1' : '0.4';
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.opacity = '1';
        }
    });

    const groupLead = document.getElementById('invite-group-lead');
    const groupTimed = document.getElementById('invite-group-timed');
    if (groupLead) groupLead.style.display = (activeInviteRules.mode === 'timed') ? 'none' : 'block';
    if (groupTimed) groupTimed.style.display = (activeInviteRules.mode === 'timed') ? 'block' : 'none';

    document.querySelectorAll('#invite-chips-time .md3-chip').forEach(el => {
        const val = parseInt(el.getAttribute('data-time'));
        el.classList.toggle('selected', val === (activeInviteRules.duration || 120));
    });

    document.querySelectorAll('#invite-chips-lead .md3-chip').forEach(el => {
        const val = parseInt(el.getAttribute('data-lead'));
        el.classList.toggle('selected', val === (activeInviteRules.winLead || 6));
        if (isRanked) {
            const isFixed6 = (val === 6);
            el.classList.toggle('disabled', !isFixed6);
            el.style.pointerEvents = isFixed6 ? 'auto' : 'none';
            el.style.opacity = isFixed6 ? '1' : '0.4';
        } else {
            el.classList.remove('disabled');
            el.style.pointerEvents = 'auto';
            el.style.opacity = '1';
        }
    });

    document.querySelectorAll('#invite-chips-meaning-mode .md3-chip').forEach(el => {
        const val = el.getAttribute('data-meaning-mode');
        el.classList.toggle('selected', val === (activeInviteRules.meaningMode || 'all'));
    });

    updateInvitePresetSummaryUI();
}

function updateInvitePresetSummaryUI() {
    if (!activeInviteRules) return;
    const roomNameInput = document.getElementById('create-invite-room-name');
    const customName = (roomNameInput && roomNameInput.value.trim()) ? roomNameInput.value.trim() : (activeInviteRules.name || (currentUser ? `${currentUser}的房间` : '对决房间'));

    const presetNameEl = document.getElementById('create-invite-preset-name');
    if (presetNameEl) {
        presetNameEl.innerText = `专属房间预设：《${customName}》`;
    }
    const bookSummary = getBookNamesSummary(activeInviteRules.selectedBooks);
    const isRanked = activeInviteRules.matchType !== 'friendly';
    const modeTxt = isRanked ? '排位赛' : '友谊赛';
    const durSec = activeInviteRules.duration || 120;
    const durTxt = durSec < 60 ? `${durSec} 秒` : `${Math.round(durSec / 60)} 分钟`;
    const ruleTxt = activeInviteRules.mode === 'timed' ? `限时: ${durTxt}` : `领先: ${activeInviteRules.winLead || 6} 题`;

    const elMode = document.getElementById('create-invite-summary-mode');
    const elRule = document.getElementById('create-invite-summary-rule');
    const elBook = document.getElementById('create-invite-summary-book');
    if (elMode) elMode.innerText = modeTxt;
    if (elRule) elRule.innerText = ruleTxt;
    if (elBook) {
        elBook.innerText = bookSummary;
        elBook.title = bookSummary;
    }

    if (typeof BookManager !== 'undefined' && typeof BookManager.renderRankedMultiplierRow === 'function') {
        const oppoCtx = Object.assign({}, getInviteOpponentContextForMultiplier(), { compact: true });
        BookManager.renderRankedMultiplierRow('invite-preset-ranked-multiplier-row', activeInviteRules.selectedBooks || [], isRanked, oppoCtx);
    }
}
window.updateInvitePresetSummaryUI = updateInvitePresetSummaryUI;

function handleInviteRoomNameChange(val) {
    if (activeInviteRules) {
        activeInviteRules.name = (val || '').trim();
        updateInvitePresetSummaryUI();
    }
}
window.handleInviteRoomNameChange = handleInviteRoomNameChange;

function selectInviteRuleMode(val) {
    if (!activeInviteRules) return;
    if (activeInviteRules.matchType === 'ranked' && val !== 'lead') {
        showToast('排位模式下规则固定为不限时');
        return;
    }
    activeInviteRules.mode = val;
    renderInviteRuleChips();
}
window.selectInviteRuleMode = selectInviteRuleMode;

function selectInviteRuleMatchType(val) {
    if (!activeInviteRules) return;
    const isMeGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
    const isTargetGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(activeInviteTarget) : (!activeInviteTarget || activeInviteTarget.startsWith('游客'));
    if (val === 'ranked' && (isMeGuest || isTargetGuest)) {
        showToast('对战双方包含游客，禁止参与排位赛');
        return;
    }
    activeInviteRules.matchType = val;
    if (val === 'ranked') {
        activeInviteRules.mode = 'lead';
        activeInviteRules.winLead = 6;
        if (Array.isArray(activeInviteRules.selectedBooks)) {
            const beforeCount = activeInviteRules.selectedBooks.length;
            activeInviteRules.selectedBooks = activeInviteRules.selectedBooks.filter(id => !String(id).startsWith('custom_') && id !== 'builtin_default');
            if (activeInviteRules.selectedBooks.length === 0) {
                activeInviteRules.selectedBooks = ['books/高中/高中考纲.json'];
            }
            if (activeInviteRules.selectedBooks.length !== beforeCount) {
                showToast('排位赛仅支持云端词书，已自动移除本地词书');
            }
        }
    }
    updateInviteBookSummaryUI();
    renderInviteRuleChips();
}
window.selectInviteRuleMatchType = selectInviteRuleMatchType;

function selectInviteRuleTime(val) {
    if (!activeInviteRules) return;
    activeInviteRules.duration = parseInt(val);
    renderInviteRuleChips();
}
window.selectInviteRuleTime = selectInviteRuleTime;

function selectInviteRuleLead(val) {
    if (!activeInviteRules) return;
    if (activeInviteRules.matchType === 'ranked' && parseInt(val) !== 6) {
        showToast('排位模式下获胜条件固定为领先6题');
        return;
    }
    activeInviteRules.winLead = parseInt(val);
    renderInviteRuleChips();
}
window.selectInviteRuleLead = selectInviteRuleLead;

function selectInviteRuleMeaningMode(val) {
    if (!activeInviteRules) return;
    activeInviteRules.meaningMode = val === 'random' ? 'random' : 'all';
    renderInviteRuleChips();
}
window.selectInviteRuleMeaningMode = selectInviteRuleMeaningMode;

function updateInviteBookSummaryUI() {
    if (!activeInviteRules) return;
    const books = activeInviteRules.selectedBooks || [];
    const isRanked = activeInviteRules.matchType === 'ranked';
    const titleEl = document.getElementById('invite-selected-book-title');
    const summaryEl = document.getElementById('invite-selected-book-summary');
    const oppoCtx = getInviteOpponentContextForMultiplier();
    if (titleEl) titleEl.innerText = getBookNamesSummary(books);
    if (summaryEl) summaryEl.innerText = formatDuelBookSummaryWithDifficulty(books, isRanked, '已选', oppoCtx);
    if (typeof BookManager !== 'undefined' && typeof BookManager.renderRankedMultiplierRow === 'function') {
        BookManager.renderRankedMultiplierRow('invite-ranked-multiplier-row', books, isRanked, Object.assign({}, oppoCtx, { compact: true }));
    }
    updateInvitePresetSummaryUI();
}

async function confirmAndSendMatchInvite() {
    const hasXMeta = typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady();
    if (!activeInviteTarget || (!globalLobbyChannel && !hasXMeta)) return;

    if (currentIncomingInvite && currentIncomingInvite.from === activeInviteTarget) {
        closeCreateMatchInviteModal();
        showToast(`【${activeInviteTarget}】此前已向你发起邀请，已为你直接接受进入房间！`);
        acceptMatchInvite();
        return;
    }

    if (!checkInviteSendCooldown()) return;

    const roomNameInput = document.getElementById('create-invite-room-name');
    const customName = (roomNameInput ? roomNameInput.value : '').trim();
    if (customName && typeof window.checkToyInputSafety === 'function') {
        const safety = await window.checkToyInputSafety(customName, {
            scene: 'invite_room_name',
            rejectedMessage: '房间名称包含不适宜内容，请修改后重试'
        });
        if (!safety.passed) {
            if (roomNameInput) roomNameInput.focus();
            return;
        }
    }

    const now = Date.now();
    lastGlobalInviteSentTime = now;
    lastInviteSentTimes[activeInviteTarget] = now;

    if (customName) {
        activeInviteRules.name = customName;
    }

    const isLogged = isCurrentUserLoggedIn();
    let finalRoomCode = '';
    let isTemp = false;

    if (isLogged) {
        finalRoomCode = getUserRoomCode(currentUser);
        isTemp = false;
    } else {
        finalRoomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        isTemp = true;
    }

    const finalRoomName = activeInviteRules.name || (isLogged ? `${currentUser}的专属房间` : `${currentUser}的挑战房`);
    const isMeGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
    const isTargetGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(activeInviteTarget) : (!activeInviteTarget || activeInviteTarget.startsWith('游客'));
    let effectiveMatchType = activeInviteRules.matchType || 'ranked';
    if (isMeGuest || isTargetGuest) {
        effectiveMatchType = 'friendly';
    }

    const sanitizedBooks = sanitizeDuelPresetBooks(activeInviteRules.selectedBooks, {
        excludeLocal: effectiveMatchType === 'ranked'
    });
    activeInviteRules.selectedBooks = sanitizedBooks.books;

    const inviteId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : ('inv_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8));

    const matchConfig = {
        inviteId: inviteId,
        name: finalRoomName,
        capacity: 2,
        duration: activeInviteRules.duration || 60,
        winLead: activeInviteRules.winLead || 6,
        matchType: effectiveMatchType,
        meaningMode: activeInviteRules.meaningMode || 'all',
        targetUser: activeInviteTarget,
        selectedBooks: activeInviteRules.selectedBooks
    };

    // 保存到 Supabase 房间表
    try {
        await sbClient.from('rooms').upsert({
            code: finalRoomCode,
            name: finalRoomName,
            host: currentUser,
            capacity: 2,
            player_count: 1,
            status: 'waiting',
            is_temporary: isTemp,
            config: matchConfig,
            updated_at: new Date().toISOString()
        }, { onConflict: 'code' });
    } catch (e) { }

    const invitePayload = {
        inviteId: inviteId,
        msgId: inviteId,
        from: currentUser,
        fromUid: (typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) ? XMetaManager.getUid() : '',
        fromAvatar: getUserAvatar(currentUser),
        to: activeInviteTarget,
        roomCode: finalRoomCode,
        roomName: finalRoomName,
        config: matchConfig,
        bookNames: getBookNamesSummary(matchConfig.selectedBooks)
    };

    // 双通道可靠邀请投递：XMETA 收件箱（国内必达）+ Supabase Realtime ACK 广播（毫秒直达）
    if (hasXMeta) {
        const myRankData = (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客'))
            ? LevelManager.getUserRankData(currentUser)
            : { rank: 1, rating: 0 };
        MultiplayerTransport.publishHostRoom({
            roomCode: finalRoomCode,
            roomName: finalRoomName,
            hostName: currentUser,
            hostRank: myRankData.rank || 1,
            hostRating: myRankData.rating || 0,
            status: 'waiting',
            config: matchConfig,
            forcePut: true,
            clearHandshake: true
        }).catch(() => { });
        MultiplayerTransport.sendXMetaInvite(activeInviteTarget, invitePayload).catch(() => { });
    }

    if (globalLobbyChannel) {
        if (typeof sendReliableBroadcast === 'function') {
            sendReliableBroadcast(globalLobbyChannel, 'match_invite', invitePayload, 3000, 3)
                .then(() => {
                    console.log(`[Duel] 收到【${activeInviteTarget}】对邀请的 ACK 确认`);
                })
                .catch(err => {
                    console.warn(`[Duel] 对战邀请重试耗尽:`, err);
                });
        } else {
            safeBroadcast(globalLobbyChannel, 'match_invite', invitePayload);
        }
    }

    const target = activeInviteTarget;
    clearPendingOutgoingInvite(target);
    const inviteTimer = setTimeout(() => {
        const rec = recentOutgoingInvites.get(target);
        if (rec && rec.inviteId === inviteId) {
            clearPendingOutgoingInvite(target);
        }
    }, 20000);

    const outgoingRecord = {
        targetUser: target,
        roomCode: finalRoomCode,
        roomName: finalRoomName,
        config: matchConfig,
        inviteId: inviteId,
        sentAt: Date.now(),
        timer: inviteTimer
    };
    recentOutgoingInvites.set(target, outgoingRecord);
    pendingOutgoingInvite = outgoingRecord;

    closeCreateMatchInviteModal();
    showToast(`已向【${target}】发起对战邀请，等待对方接受...`);
}

// 全局邀请去重与防抖记录：记录已处理或展示过的邀请，防止因广播重试、双重事件名、云端兜底轮询重复弹窗
const handledInviteKeys = new Map(); // key -> timestamp

function isInviteAlreadyHandledOrActive(payload) {
    if (!payload) return true;
    const now = Date.now();
    // 清理超过 120 秒的历史记录
    for (const [k, time] of handledInviteKeys.entries()) {
        if (now - time > 120000) {
            handledInviteKeys.delete(k);
        }
    }

    // 1. 如果当前正在展示邀请通知，且是同一邀请或同一发起者同一房间
    if (currentIncomingInvite) {
        if (payload.inviteId && currentIncomingInvite.inviteId && currentIncomingInvite.inviteId === payload.inviteId) {
            return true;
        }
        if (payload.msgId && currentIncomingInvite.msgId && currentIncomingInvite.msgId === payload.msgId) {
            return true;
        }
        if (payload.from && currentIncomingInvite.from === payload.from && payload.roomCode && currentIncomingInvite.roomCode === payload.roomCode) {
            return true;
        }
    }

    // 2. 优先按 inviteId / msgId 去重（允许 5 秒后向同一玩家重新发起新邀请）
    const explicitIds = [payload.inviteId, payload.msgId].filter(Boolean);
    if (explicitIds.length > 0) {
        for (const k of explicitIds) {
            if (handledInviteKeys.has(k)) {
                return true;
            }
        }
        return false;
    }

    // 3. 无显式 inviteId 时回退到 roomCode 维度去重
    const fallbackKeys = [
        payload.roomCode,
        (payload.from && payload.roomCode) ? `${payload.from}_${payload.roomCode}` : null
    ].filter(Boolean);

    for (const k of fallbackKeys) {
        if (handledInviteKeys.has(k)) {
            return true;
        }
    }
    return false;
}

function markInviteHandled(payload) {
    if (!payload) return;
    const now = Date.now();
    const explicitIds = [payload.inviteId, payload.msgId].filter(Boolean);
    const candidateKeys = explicitIds.length > 0
        ? explicitIds
        : [
            payload.roomCode,
            (payload.from && payload.roomCode) ? `${payload.from}_${payload.roomCode}` : null
        ].filter(Boolean);

    for (const k of candidateKeys) {
        handledInviteKeys.set(k, now);
    }
}

const MATCH_INVITE_DURATION_MS = 15000;
let _matchInvitePriorFocus = null;
let _matchInviteProgressRaf = null;

function _isMobileToastViewport() {
    try {
        return window.matchMedia('(max-width: 768px)').matches;
    } catch (e) {
        return window.innerWidth <= 768;
    }
}

function _isPopoverToastOpen(el) {
    if (!el) return false;
    try {
        if (el.matches(':popover-open')) return true;
    } catch (e) { }
    return el.classList.contains(':popover-open');
}

function _syncSystemToastsStacking() {
    const updateEl = document.getElementById('version-update-toast');
    const inviteEl = document.getElementById('match-invite-toast');
    if (!updateEl || !inviteEl) return;

    const updateOpen = _isPopoverToastOpen(updateEl);
    const inviteOpen = _isPopoverToastOpen(inviteEl);

    if (!updateOpen || !inviteOpen) {
        updateEl.style.setProperty('--toast-stack-offset', '0px');
        inviteEl.style.setProperty('--toast-stack-offset', '0px');
        return;
    }

    if (_isMobileToastViewport()) {
        // 手机端都在顶部弹出：邀请通知避让更新通知高度，避免重叠
        const h = Math.ceil(updateEl.getBoundingClientRect().height || 66);
        updateEl.style.setProperty('--toast-stack-offset', '0px');
        inviteEl.style.setProperty('--toast-stack-offset', `${h + 10}px`);
    } else {
        // 电脑端都在右下角：更新通知自动向上让位，邀请通知与更新通知右缘严格对齐
        const h = Math.ceil(inviteEl.getBoundingClientRect().height || 176);
        inviteEl.style.setProperty('--toast-stack-offset', '0px');
        updateEl.style.setProperty('--toast-stack-offset', `${h + 12}px`);
    }
}

function _attachMobileSwipeUpDismiss(toastEl, options = {}) {
    if (!toastEl || toastEl.dataset.swipeBound === '1') return;
    toastEl.dataset.swipeBound = '1';

    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let currentDy = 0;
    let isDragging = false;
    let decidedAxis = false;

    const resetVisualState = () => {
        toastEl.classList.remove('is-swiping');
        toastEl.style.transform = '';
        toastEl.style.opacity = '';
    };

    toastEl.addEventListener('pointerdown', (e) => {
        if (!_isMobileToastViewport()) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (pointerId !== null) return;
        pointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        startTime = Date.now();
        currentDy = 0;
        isDragging = false;
        decidedAxis = false;
    });

    toastEl.addEventListener('pointermove', (e) => {
        if (pointerId === null || e.pointerId !== pointerId) return;
        if (!_isMobileToastViewport()) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (!decidedAxis) {
            if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
            decidedAxis = true;
            if (Math.abs(dy) >= Math.abs(dx) && dy < 0) {
                isDragging = true;
                toastEl.dataset.justSwiped = '1';
                toastEl.classList.add('is-swiping');
                try { toastEl.setPointerCapture(pointerId); } catch (_) { }
                if (typeof options.onDragStart === 'function') options.onDragStart();
            } else {
                pointerId = null;
                return;
            }
        }

        if (!isDragging) return;
        currentDy = dy;
        const clampedY = dy < 0 ? dy : Math.min(18, dy * 0.22);
        const opacityVal = dy < 0 ? Math.max(0.25, 1 - Math.abs(dy) / 140) : 1;
        toastEl.style.transform = `translateY(${clampedY}px)`;
        toastEl.style.opacity = String(opacityVal);
    });

    const finishPointer = (e) => {
        if (pointerId === null || e.pointerId !== pointerId) return;
        const activePointer = pointerId;
        pointerId = null;
        try {
            if (toastEl.hasPointerCapture && toastEl.hasPointerCapture(activePointer)) {
                toastEl.releasePointerCapture(activePointer);
            }
        } catch (_) { }

        if (!isDragging) return;
        isDragging = false;

        const elapsed = Math.max(1, Date.now() - startTime);
        const velocity = Math.abs(currentDy) / elapsed;
        const shouldDismiss = (currentDy < -36) || (currentDy < -18 && velocity > 0.35);

        if (shouldDismiss) {
            toastEl.classList.remove('is-swiping');
            toastEl.style.transform = '';
            toastEl.style.opacity = '';
            toastEl.classList.add('is-swipe-dismissing');
            setTimeout(() => {
                toastEl.classList.remove('is-swipe-dismissing');
                if (typeof options.onDismiss === 'function') {
                    options.onDismiss();
                }
            }, 190);
        } else {
            resetVisualState();
            if (typeof options.onDragEnd === 'function') {
                options.onDragEnd();
            }
        }

        setTimeout(() => {
            delete toastEl.dataset.justSwiped;
        }, 80);
    };

    toastEl.addEventListener('pointerup', finishPointer);
    toastEl.addEventListener('pointercancel', finishPointer);
}

function _setMatchInviteExpanded(expanded) {
    const toastEl = document.getElementById('match-invite-toast');
    const summaryBtn = document.getElementById('btn-match-invite-expand');
    const hintText = document.getElementById('invite-expand-hint-text');
    if (!toastEl) return;
    const isExp = Boolean(expanded);
    toastEl.classList.toggle('is-expanded', isExp);
    if (summaryBtn) summaryBtn.setAttribute('aria-expanded', isExp ? 'true' : 'false');
    if (hintText) hintText.textContent = isExp ? '收起详情' : '展开详情';
}

function toggleMatchInviteDetails(event) {
    if (event) event.stopPropagation();
    if (!_isMobileToastViewport()) return;
    const toastEl = document.getElementById('match-invite-toast');
    if (!toastEl || toastEl.dataset.justSwiped === '1') return;
    _setMatchInviteExpanded(!toastEl.classList.contains('is-expanded'));
}
window.toggleMatchInviteDetails = toggleMatchInviteDetails;

function enableDndFromInviteToast(event) {
    if (event) event.stopPropagation();
    setDoNotDisturbEnabled(true);
}
window.enableDndFromInviteToast = enableDndFromInviteToast;

function _startMatchInviteProgressBar(durationMs) {
    const fillEl = document.getElementById('match-invite-progress-fill');
    if (!fillEl) return;
    if (_matchInviteProgressRaf) {
        cancelAnimationFrame(_matchInviteProgressRaf);
        _matchInviteProgressRaf = null;
    }
    const reducedMotion = (() => {
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    })();

    fillEl.style.transition = 'none';
    fillEl.style.transform = 'scaleX(1)';
    if (reducedMotion) return;

    void fillEl.offsetWidth;
    _matchInviteProgressRaf = requestAnimationFrame(() => {
        _matchInviteProgressRaf = null;
        fillEl.style.transition = `transform ${durationMs}ms linear`;
        fillEl.style.transform = 'scaleX(0)';
    });
}

function _hideMatchInviteToast() {
    if (matchInviteTimer) {
        clearInterval(matchInviteTimer);
        matchInviteTimer = null;
    }
    if (_matchInviteProgressRaf) {
        cancelAnimationFrame(_matchInviteProgressRaf);
        _matchInviteProgressRaf = null;
    }
    const toastEl = document.getElementById('match-invite-toast');
    const hadFocus = Boolean(toastEl && document.activeElement && toastEl.contains(document.activeElement));

    if (toastEl) {
        toastEl.classList.remove('is-expanded', 'is-countdown-urgent', 'is-swiping', 'is-swipe-dismissing');
        toastEl.style.transform = '';
        toastEl.style.opacity = '';
        try {
            if (typeof toastEl.hidePopover === 'function' && toastEl.matches(':popover-open')) {
                toastEl.hidePopover();
            }
        } catch (e) { }
        toastEl.classList.remove(':popover-open');
    }

    const fillEl = document.getElementById('match-invite-progress-fill');
    if (fillEl) {
        fillEl.style.transition = 'none';
        fillEl.style.transform = 'scaleX(1)';
    }

    if (hadFocus && _matchInvitePriorFocus && typeof _matchInvitePriorFocus.focus === 'function' && document.contains(_matchInvitePriorFocus)) {
        try { _matchInvitePriorFocus.focus(); } catch (e) { }
    }
    _matchInvitePriorFocus = null;
    _syncSystemToastsStacking();
}

function _sendAutoRejectResponse(payload, extraFlags) {
    if (!payload || !payload.from) return;
    const resp = Object.assign({
        inviteId: payload.inviteId || '',
        from: currentUser,
        to: payload.from,
        targetUid: payload.fromUid || '',
        accepted: false,
        roomCode: payload.roomCode
    }, extraFlags || {});
    if (globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, 'invite_response', resp);
    }
    if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
        MultiplayerTransport.sendXMetaInviteResponse(payload.from, resp).catch(() => { });
    }
}

function handleReceivedMatchInvite(payload) {
    if (!payload || payload.to !== currentUser) return;

    // 关键信令 ACK：接收方收到 match_invite 或 invite_match，必须立即向对方回传 ack_${msgId} 与 signal_ack 阻止重发
    if (payload.msgId && globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, `ack_${payload.msgId}`, {
            msgId: payload.msgId,
            from: currentUser,
            to: payload.from,
            receivedAt: Date.now()
        });
        safeBroadcast(globalLobbyChannel, 'signal_ack', {
            msgId: payload.msgId,
            from: currentUser,
            to: payload.from,
            receivedAt: Date.now()
        });
    }

    // 0. 免打扰模式下不接收任何邀请
    if (isDoNotDisturbEnabled()) {
        markInviteHandled(payload);
        _sendAutoRejectResponse(payload, { isDnd: true, isInvisible: true });
        return;
    }

    // 1. 学习页面中不视为在线，不弹出邀请打扰学习
    if (isInLearningView()) {
        markInviteHandled(payload);
        _sendAutoRejectResponse(payload, { isLearning: true, isInvisible: true });
        return;
    }

    // 2. 与真人对战过程中或已在联机房间内：自动拒绝邀请；和人机对战时允许接收与接受邀请
    if (isInHumanDuelOrRoom()) {
        markInviteHandled(payload);
        _sendAutoRejectResponse(payload, { isBusy: true });
        return;
    }

    // 3. 核心：双方互相邀请冲突检测与自动撮合仲裁 (Mutual Invitation Conflict Resolution)
    const matchingOutgoing = recentOutgoingInvites.get(payload.from)
        || ((pendingOutgoingInvite && pendingOutgoingInvite.targetUser === payload.from) ? pendingOutgoingInvite : null);
    if (matchingOutgoing) {
        console.log(`[Duel Conflict] 检测到双方互相邀请冲突: 我方(${currentUser}) <-> 对方(${payload.from})`);

        markInviteHandled(payload);
        markInviteHandled(matchingOutgoing);

        const aiSettled = settleActiveAiDuelForInvite();

        // 确定性选举仲裁：按用户名字典序决出谁作为房主（字典序较小者为主，两端得出完全一致的结果）
        const isMyRoomChosen = currentUser.localeCompare(payload.from) < 0;

        if (isMyRoomChosen) {
            // 我方胜选为房主：使用我方创建的房间，通知对方直接以访客身份接入
            const myRoomCode = matchingOutgoing.roomCode;
            const myRoomName = matchingOutgoing.roomName || `${currentUser}的专属房间`;
            const myConfig = matchingOutgoing.config || payload.config || {};

            clearPendingOutgoingInvite(payload.from);
            closeCreateMatchInviteModal();
            _hideMatchInviteToast();
            currentIncomingInvite = null;

            // 广播仲裁结果，通知对方接入我方房间（双通道投递）
            const resolvePayload = {
                host: currentUser,
                hostUid: (typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) ? XMetaManager.getUid() : '',
                guest: payload.from,
                roomCode: myRoomCode,
                roomName: myRoomName,
                config: myConfig
            };
            if (globalLobbyChannel) {
                safeBroadcast(globalLobbyChannel, 'mutual_invite_resolve', resolvePayload);
            }
            if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
                MultiplayerTransport.sendXMetaMutualResolve(payload.from, Object.assign({ targetUid: payload.fromUid || '' }, resolvePayload)).catch(() => { });
            }

            // 我方作为房主进入对战大厅
            isHost = true;
            roomCode = myRoomCode;
            hostName = currentUser;
            hostAvatar = getUserAvatar(currentUser);
            guestName = payload.from;
            guestAvatar = payload.fromAvatar || getUserAvatar(payload.from);
            activeRoomHostUid = resolvePayload.hostUid || '';
            activeRoomPeerUid = payload.fromUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(payload.from) : '') || '';
            customRoomName = myRoomName;
            roomConfig = myConfig;

            setupRoomLobbyUI(roomCode, myRoomName);
            syncHostXMetaRoomSnapshot({ status: 'waiting', guestUid: activeRoomPeerUid, guestName: guestName });
            connectSupabaseChannel(roomCode, activeRoomHostUid);
            switchView('view-online');
            showToast(aiSettled ? `${aiSettled.summaryText}，已自动撮合由你主持开局！` : `检测到双方互相邀请，已自动撮合由你主持开局！`);
            return;
        } else {
            // 对方胜选为房主：我方作为访客加入对方房间，清理我方创建的临时房间
            const peerRoomCode = payload.roomCode;
            const peerRoomName = payload.roomName || `${payload.from}的房间`;
            const peerConfig = payload.config || {};
            const myTempRoomCode = matchingOutgoing.roomCode;

            clearPendingOutgoingInvite(payload.from);
            closeCreateMatchInviteModal();
            _hideMatchInviteToast();
            currentIncomingInvite = null;

            // 清理我方曾创建的临时房间（如果是临时房间）
            if (sbClient && myTempRoomCode && myTempRoomCode !== getUserRoomCode(currentUser)) {
                sbClient.from('rooms').delete().eq('code', myTempRoomCode).then(() => {}).catch(() => {});
            }

            // 发送接受对方邀请的回执
            const acceptPayload = {
                from: currentUser,
                fromAvatar: getUserAvatar(currentUser),
                to: payload.from,
                accepted: true,
                roomCode: peerRoomCode,
                roomName: peerRoomName,
                config: peerConfig
            };
            if (globalLobbyChannel) {
                safeBroadcast(globalLobbyChannel, 'invite_response', acceptPayload);
            }
            if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
                MultiplayerTransport.sendXMetaInviteResponse(payload.from, Object.assign({ targetUid: payload.fromUid || '' }, acceptPayload)).catch(() => { });
            }

            // 更新云端状态并作为访客接入
            try {
                if (sbClient && peerRoomCode) {
                    sbClient.from('rooms').update({ player_count: 2 }).eq('code', peerRoomCode).then(() => {}).catch(() => {});
                }
            } catch (e) {}

            isHost = false;
            roomCode = peerRoomCode;
            hostName = payload.from;
            hostAvatar = payload.fromAvatar || getUserAvatar(payload.from);
            guestName = currentUser;
            guestAvatar = getUserAvatar(currentUser);
            customRoomName = peerRoomName;
            roomConfig = peerConfig;

            setupRoomLobbyUI(roomCode, peerRoomName);
            connectSupabaseChannel(roomCode);
            switchView('view-online');
            showToast(aiSettled ? `${aiSettled.summaryText}，已自动加入【${payload.from}】的房间！` : `检测到双方互相邀请，已自动撮合加入【${payload.from}】的房间！`);
            return;
        }
    }

    // 4. 幂等去重检查：防止重传、双重广播或云端兜底轮询重复弹出
    if (isInviteAlreadyHandledOrActive(payload)) {
        return;
    }

    // 5. 展示邀请通知（电脑端右下角 Toast / 手机端顶部弹出通知）
    currentIncomingInvite = payload;
    markInviteHandled(payload);

    const toastEl = document.getElementById('match-invite-toast');
    const fromEl = document.getElementById('invite-from-name');
    const roomEl = document.getElementById('invite-room-name-display');
    const timeEl = document.getElementById('invite-rule-time');
    const leadEl = document.getElementById('invite-rule-lead');
    const bookEl = document.getElementById('invite-rule-book');
    const countdownEl = document.getElementById('invite-countdown');
    const countdownMobileEl = document.getElementById('invite-countdown-mobile');
    const avatarImg = document.getElementById('invite-from-avatar-img');
    const avatarIcon = document.getElementById('invite-from-avatar-icon');
    if (!toastEl) return;

    if (fromEl) fromEl.textContent = `${payload.from} 发起对决邀请`;
    if (roomEl) roomEl.textContent = payload.roomName || '对决房间';

    const cfg = payload.config || {};
    const matchTypeEl = document.getElementById('invite-rule-match-type');
    const rowTime = document.getElementById('invite-rule-row-time');
    const rowLead = document.getElementById('invite-rule-row-lead');
    if (matchTypeEl) matchTypeEl.textContent = (cfg.matchType === 'friendly') ? '友谊赛' : '排位赛';
    if (rowTime) rowTime.style.display = (cfg.mode === 'timed') ? 'flex' : 'none';
    if (rowLead) rowLead.style.display = (cfg.mode === 'timed') ? 'none' : 'flex';
    const durSec = Number(cfg.duration || 120);
    if (timeEl) timeEl.textContent = durSec < 60 ? `${durSec} 秒` : `${Math.round(durSec / 60)} 分钟`;
    if (leadEl) leadEl.textContent = `领先 ${cfg.winLead || 6} 题`;
    if (bookEl) {
        const bookText = payload.bookNames || getBookNamesSummary(cfg.selectedBooks);
        bookEl.textContent = bookText;
        bookEl.title = bookText;
    }

    let avatarUrl = payload.fromAvatar || (payload.from ? getUserAvatar(payload.from) : '');
    if (avatarUrl && typeof avatarUrl === 'string' && avatarUrl.startsWith('//')) avatarUrl = 'https:' + avatarUrl;
    if (avatarUrl && avatarImg && avatarIcon) {
        avatarImg.src = avatarUrl;
        avatarImg.style.display = 'block';
        avatarIcon.style.display = 'none';
    } else if (avatarImg && avatarIcon) {
        avatarImg.style.display = 'none';
        avatarIcon.style.display = 'inline-flex';
    }

    _attachMobileSwipeUpDismiss(toastEl, {
        onDismiss: () => {
            declineMatchInvite(false, { fromSwipe: true });
        }
    });

    _setMatchInviteExpanded(false);
    toastEl.classList.remove('is-countdown-urgent', 'is-swiping', 'is-swipe-dismissing');
    toastEl.style.transform = '';
    toastEl.style.opacity = '';
    _matchInvitePriorFocus = document.activeElement || null;

    let countdown = Math.round(MATCH_INVITE_DURATION_MS / 1000);
    if (countdownEl) countdownEl.textContent = String(countdown);
    if (countdownMobileEl) countdownMobileEl.textContent = String(countdown);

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

    _syncSystemToastsStacking();
    _startMatchInviteProgressBar(MATCH_INVITE_DURATION_MS);

    const announcement = `${payload.from} 向你发起对决邀请，${payload.roomName || '对决房间'}。Actions available`;
    try {
        if (typeof document.ariaNotify === 'function') {
            document.ariaNotify(announcement, { priority: 'high' });
        } else {
            const liveEl = document.getElementById('update-toast-live-region');
            if (liveEl) {
                liveEl.textContent = '';
                setTimeout(() => { liveEl.textContent = announcement; }, 30);
            }
        }
    } catch (e) { }

    const reducedMotion = (() => {
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    })();

    if (matchInviteTimer) clearInterval(matchInviteTimer);
    matchInviteTimer = setInterval(() => {
        countdown--;
        const safeCount = Math.max(0, countdown);
        if (countdownEl) countdownEl.textContent = String(safeCount);
        if (countdownMobileEl) countdownMobileEl.textContent = String(safeCount);
        if (safeCount <= 5) {
            toastEl.classList.add('is-countdown-urgent');
        }
        if (reducedMotion) {
            const fillEl = document.getElementById('match-invite-progress-fill');
            if (fillEl) fillEl.style.transform = `scaleX(${Math.max(0, safeCount / (MATCH_INVITE_DURATION_MS / 1000))})`;
        }
        if (countdown <= 0) {
            declineMatchInvite(true);
        }
    }, 1000);
}

function handleMutualInviteResolved(payload) {
    if (!payload || payload.guest !== currentUser) return;

    console.log(`[Duel Conflict] 收到互相邀请仲裁结果，接入房间:`, payload);

    const aiSettled = settleActiveAiDuelForInvite();

    const matchedOut = recentOutgoingInvites.get(payload.host) || pendingOutgoingInvite;
    if (matchedOut) {
        const myTempRoomCode = matchedOut.roomCode;
        clearPendingOutgoingInvite(payload.host);
        if (sbClient && myTempRoomCode && myTempRoomCode !== getUserRoomCode(currentUser)) {
            sbClient.from('rooms').delete().eq('code', myTempRoomCode).then(() => {}).catch(() => {});
        }
    }

    closeCreateMatchInviteModal();
    _hideMatchInviteToast();
    currentIncomingInvite = null;

    markInviteHandled(payload);

    isHost = false;
    roomCode = payload.roomCode;
    hostName = payload.host;
    hostAvatar = payload.hostAvatar || getUserAvatar(payload.host);
    guestName = currentUser;
    guestAvatar = getUserAvatar(currentUser);
    activeRoomHostUid = payload.hostUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(payload.host) : '') || '';
    activeRoomPeerUid = activeRoomHostUid;
    customRoomName = payload.roomName;
    roomConfig = payload.config || {};

    try {
        if (sbClient && payload.roomCode) {
            sbClient.from('rooms').update({ player_count: 2 }).eq('code', payload.roomCode).then(() => {}).catch(() => {});
        }
    } catch (e) { }

    setupRoomLobbyUI(roomCode, payload.roomName);
    connectSupabaseChannel(roomCode, activeRoomHostUid);
    switchView('view-online');
    showToast(aiSettled ? `${aiSettled.summaryText}，已自动进入【${payload.host}】的房间！` : `双方互邀成功，已自动进入【${payload.host}】的房间！`);
}

function acceptMatchInvite(event) {
    if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
    if (!currentIncomingInvite) return;
    _hideMatchInviteToast();

    const invite = currentIncomingInvite;
    markInviteHandled(invite);
    currentIncomingInvite = null;

    // 若当前正在进行人机对战，接受邀请后自动按当前比分结算人机对局
    const aiSettled = settleActiveAiDuelForInvite();

    // 如果之前我方也有向该用户的未完成发出邀请，清理掉并删除我方临时房间
    const matchedOut = recentOutgoingInvites.get(invite.from) || pendingOutgoingInvite;
    if (matchedOut) {
        const myTempRoom = matchedOut.roomCode;
        clearPendingOutgoingInvite(invite.from);
        if (sbClient && myTempRoom && myTempRoom !== getUserRoomCode(currentUser)) {
            sbClient.from('rooms').delete().eq('code', myTempRoom).then(() => {}).catch(() => {});
        }
    }

    const acceptPayload = {
        inviteId: invite.inviteId || invite.msgId || '',
        from: currentUser,
        fromUid: (typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) ? XMetaManager.getUid() : '',
        fromAvatar: getUserAvatar(currentUser),
        to: invite.from,
        targetUid: invite.fromUid || '',
        accepted: true,
        roomCode: invite.roomCode,
        roomName: invite.roomName,
        config: invite.config
    };

    if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
        MultiplayerTransport.sendXMetaInviteResponse(invite.from, acceptPayload).catch(() => { });
    }
    if (globalLobbyChannel) {
        if (typeof sendReliableBroadcast === 'function') {
            sendReliableBroadcast(globalLobbyChannel, 'invite_accepted', acceptPayload, 3000, 3)
                .then(() => {
                    console.log(`[Duel] 房主已确认收到接受邀请 ACK`);
                })
                .catch(err => {
                    console.warn(`[Duel] 接受邀请发送 ACK 超时:`, err);
                });
        }
        safeBroadcast(globalLobbyChannel, 'invite_response', acceptPayload);
    }

    // 更新云端房间状态，支持跨网直达
    try {
        if (sbClient && invite.roomCode) {
            sbClient.from('rooms').update({ player_count: 2 }).eq('code', invite.roomCode).then(() => {}).catch(() => {});
        }
    } catch (e) { }

    isHost = false;
    roomCode = invite.roomCode;
    hostName = invite.from;
    hostAvatar = invite.fromAvatar || (invite.from ? getUserAvatar(invite.from) : '');
    guestName = currentUser;
    guestAvatar = getUserAvatar(currentUser);
    activeRoomHostUid = invite.fromUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(invite.from) : '') || '';
    activeRoomPeerUid = activeRoomHostUid;
    customRoomName = invite.roomName;
    if (invite.config) roomConfig = invite.config;
    const isMeGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
    const isHostGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(invite.from) : (!invite.from || invite.from.startsWith('游客'));
    if (isMeGuest || isHostGuest) {
        if (!roomConfig) roomConfig = {};
        roomConfig.matchType = 'friendly';
    }

    setupRoomLobbyUI(roomCode, invite.roomName);
    connectSupabaseChannel(roomCode, activeRoomHostUid);
    switchView('view-online');
    showToast(aiSettled ? `${aiSettled.summaryText}，正在进入房间...` : `已接受对战邀请，正在进入房间...`);
}

function declineMatchInvite(isTimeout = false, options = {}) {
    if (options && options.event && typeof options.event.stopPropagation === 'function') {
        options.event.stopPropagation();
    }
    _hideMatchInviteToast();

    if (currentIncomingInvite) {
        markInviteHandled(currentIncomingInvite);
        const declineFrom = currentIncomingInvite.from;
        const declineRoomCode = currentIncomingInvite.roomCode;
        const declineResp = {
            inviteId: currentIncomingInvite.inviteId || '',
            from: currentUser,
            to: declineFrom,
            targetUid: currentIncomingInvite.fromUid || '',
            accepted: false,
            isTimeout: Boolean(isTimeout),
            isBusy: Boolean(options && options.isBusy),
            roomCode: declineRoomCode
        };
        if (globalLobbyChannel) {
            safeBroadcast(globalLobbyChannel, 'invite_response', declineResp);
        }
        if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
            MultiplayerTransport.sendXMetaInviteResponse(declineFrom, declineResp).catch(() => { });
        }
        // 如果是临时房间，接收方拒绝后也协助清理云端残留，防止被兜底轮询重复扫描
        if (sbClient && declineRoomCode && !declineRoomCode.startsWith('USR_')) {
            sbClient.from('rooms').delete().eq('code', declineRoomCode).then(() => {}).catch(() => {});
        }
    }
    currentIncomingInvite = null;
    if (options && options.silent) return;
    if (isTimeout) showToast('对战邀请已超时关闭');
    else showToast('已拒绝该对战邀请');
}

function handleMatchInviteResponse(payload) {
    if (!payload || payload.to !== currentUser) return;

    if (payload.from) {
        clearPendingOutgoingInvite(payload.from);
    }
    if (pendingOutgoingInvite && (pendingOutgoingInvite.targetUser === payload.from || pendingOutgoingInvite.roomCode === payload.roomCode)) {
        clearPendingOutgoingInvite(pendingOutgoingInvite.targetUser);
    }

    // 关键信令 ACK 确认：房主收到接受邀请后立即向对方回传 ACK
    if (payload.accepted && payload.msgId && globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, `ack_${payload.msgId}`, {
            msgId: payload.msgId,
            from: currentUser,
            to: payload.from,
            receivedAt: Date.now()
        });
    }

    if (payload.accepted) {
        // 防止双通道重复收到同一房间的接受响应
        if (isHost && roomCode === payload.roomCode && guestName === payload.from && document.getElementById('online-in-room')?.style.display !== 'none') {
            if (payload.fromUid && typeof MultiplayerTransport !== 'undefined') {
                activeRoomPeerUid = String(payload.fromUid);
                MultiplayerTransport.updateRoomPeerUid(activeRoomPeerUid);
            }
            return;
        }
        markInviteHandled(payload);
        showToast(`玩家【${payload.from}】接受了对战邀请！正在进入房间...`);
        isHost = true;
        roomCode = payload.roomCode;
        hostName = currentUser;
        hostAvatar = getUserAvatar(currentUser);
        guestName = payload.from;
        guestAvatar = payload.fromAvatar || (payload.from ? getUserAvatar(payload.from) : '');
        activeRoomHostUid = (typeof XMetaManager !== 'undefined' && XMetaManager.isAuthorized()) ? XMetaManager.getUid() : '';
        activeRoomPeerUid = payload.fromUid || (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(payload.from) : '') || '';
        customRoomName = payload.roomName;
        if (payload.config) roomConfig = payload.config;
        const isMeGuestResp = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(currentUser) : (!currentUser || currentUser.startsWith('游客'));
        const isPeerGuest = (typeof LevelManager !== 'undefined') ? LevelManager.isGuestUser(payload.from) : (!payload.from || payload.from.startsWith('游客'));
        if (isMeGuestResp || isPeerGuest) {
            if (!roomConfig) roomConfig = {};
            roomConfig.matchType = 'friendly';
        }

        setupRoomLobbyUI(roomCode, payload.roomName);
        syncHostXMetaRoomSnapshot({ status: 'waiting', guestUid: activeRoomPeerUid, guestName: guestName });
        connectSupabaseChannel(roomCode, activeRoomHostUid);
        switchView('view-online');
    } else {
        const reason = payload.isDnd
            ? '已开启免打扰，暂不接收对战邀请'
            : (payload.isLearning
                ? '正在学习中，暂不接收对战邀请'
                : (payload.isInvisible
                    ? '当前处于隐身状态，已自动拒绝对决'
                    : (payload.isBusy ? '当前正在对局中，无法接受邀请' : (payload.isTimeout ? '超时未应答' : '谢绝了对战邀请'))));
        showToast(`玩家【${payload.from}】${reason}`);
        if (payload.roomCode && payload.roomCode !== getUserRoomCode(currentUser)) {
            sbClient.from('rooms').delete().eq('code', payload.roomCode).then(() => {}).catch(() => {});
        }
    }
}

async function handleHostDeleteRoom(targetCode) {
    const codeToDelete = targetCode || roomCode;
    if (!codeToDelete) return;

    const isLogged = isCurrentUserLoggedIn();
    const myExclusiveCode = isLogged ? getUserRoomCode(currentUser) : null;
    if (isLogged && codeToDelete === myExclusiveCode) {
        showToast('专属房间无法删除，若要离开请直接点击“退出房间”');
        return;
    }

    if (!confirm(`确定解散并删除房间 ${codeToDelete} 吗？`)) return;

    if (roomCode === codeToDelete) {
        if (realtimeChannel) {
            const oldRtChan = realtimeChannel;
            realtimeChannel = null;
            safeBroadcast(oldRtChan, 'room_disbanded', { code: codeToDelete, message: '房主已解散并删除该房间' });
            try {
                if (typeof oldRtChan.unsubscribe === 'function') oldRtChan.unsubscribe();
                if (typeof sbClient !== 'undefined' && sbClient && typeof sbClient.removeChannel === 'function') {
                    sbClient.removeChannel(oldRtChan);
                }
            } catch (e) { }
        }
        if (typeof MultiplayerTransport !== 'undefined') {
            MultiplayerTransport.closeHostRoom();
            MultiplayerTransport.stopRoomSync();
        }
        roomCode = null;
        isHost = false;
        hostName = '';
        guestName = '';
        activeRoomHostUid = '';
        activeRoomPeerUid = '';
        document.getElementById('online-pre-join').style.display = 'flex';
        document.getElementById('online-in-room').style.display = 'none';
    }

    if (globalLobbyChannel) {
        safeBroadcast(globalLobbyChannel, 'room_state_change', { action: 'delete', code: codeToDelete });
    }

    try {
        await sbClient.from('rooms').delete().eq('code', codeToDelete);
    } catch (e) { }

    fetchOnlineRoomsList();
    showToast('房间已解散并删除');
}

function handleRoomStateBroadcast(payload) {
    if (!payload) return;
    if ((payload.action === 'ready' || payload.action === 'create') && payload.room) {
        const room = payload.room;
        const idx = discoveredLobbyRooms.findIndex(r => r.code === room.code);
        if (idx >= 0) {
            discoveredLobbyRooms[idx] = { ...discoveredLobbyRooms[idx], ...room, status: 'waiting' };
        } else {
            discoveredLobbyRooms.unshift({ ...room, status: 'waiting' });
        }
    } else if ((payload.action === 'hide' || payload.action === 'delete') && payload.code) {
        discoveredLobbyRooms = discoveredLobbyRooms.filter(r => r.code !== payload.code);
    }
    fetchOnlineRoomsList();
}

async function fetchOnlineRoomsList(manual = false) {
    const container = document.getElementById('online-rooms-container');
    if (!container) return;

    // 1. 获取大厅当前在线用户
    const presenceState = globalLobbyChannel ? globalLobbyChannel.presenceState() : {};
    const onlineUserSet = new Set(Object.keys(presenceState));
    if (currentUser) onlineUserSet.add(currentUser);

    // 2. 带防抖与缓存获取云端房间列表 (防止高并发击垮 Supabase)
    const now = Date.now();
    if (manual) {
        const diff = Math.ceil((5000 - (now - lastManualRoomRefreshTime)) / 1000);
        if (now - lastManualRoomRefreshTime < 5000) {
            showToast(`刷新过于频繁，请等待 ${diff} 秒后再试`);
            return;
        }
        lastManualRoomRefreshTime = now;
    }
    let dbRooms = cachedDbRooms;
    if (manual || (now - cachedDbRoomsTime > 4000) || !dbRooms || dbRooms.length === 0) {
        try {
            const { data, error } = await sbClient
                .from('rooms')
                .select('*')
                .order('updated_at', { ascending: false })
                .limit(40);
            if (!error && Array.isArray(data)) {
                cachedDbRooms = data;
                cachedDbRoomsTime = now;
                dbRooms = data;
            }
        } catch (e) { }
    }

    const roomMap = new Map();
    (dbRooms || []).forEach(r => {
        if (!r.code || r.code.startsWith('ONL_')) return;
        roomMap.set(r.code, {
            code: r.code,
            name: r.name || `${r.host}的房间`,
            host: r.host,
            hostUid: (typeof MultiplayerTransport !== 'undefined' ? MultiplayerTransport.getUidByUsername(r.host) : '') || '',
            capacity: r.capacity || 2,
            playerCount: r.player_count || 1,
            status: r.status || 'closed',
            is_temporary: r.is_temporary || false,
            config: r.config || {},
            engine: 'supabase',
            createdAt: new Date(r.created_at || r.updated_at || Date.now()).getTime()
        });
    });

    // 融合 XMETA 国内专线房间列表（优先覆盖，并携带 hostUid 支持秒速握手进房）
    if (typeof MultiplayerTransport !== 'undefined' && MultiplayerTransport.isXMetaReady()) {
        try {
            const xRooms = await MultiplayerTransport.fetchXMetaRooms(manual);
            (xRooms || []).forEach(xr => {
                if (!xr || !xr.code) return;
                roomMap.set(xr.code, Object.assign({}, roomMap.get(xr.code) || {}, xr, { engine: 'xmeta' }));
            });
        } catch (e) { }
    }

    discoveredLobbyRooms.forEach(r => {
        if (!r.code || r.code.startsWith('ONL_')) return;
        if (r.status === 'waiting') {
            roomMap.set(r.code, { ...roomMap.get(r.code), ...r });
        }
    });

    const isLogged = isCurrentUserLoggedIn();
    const myCode = isLogged ? getUserRoomCode(currentUser) : null;
    const isCurrentlyInMyRoom = (isHost && roomCode === myCode && document.getElementById('online-in-room')?.style.display !== 'none');

    const resultRooms = [];

    // 核心要求：在线房间列表中，将自己的房间放在第一个，可以编辑房间预设。
    if (isLogged) {
        const myPreset = getUserExclusivePreset();
        const myRoom = {
            code: myCode,
            name: myPreset.name || `${currentUser}的房间`,
            host: currentUser,
            capacity: 2,
            playerCount: isCurrentlyInMyRoom ? (guestName ? 2 : 1) : 0,
            status: isCurrentlyInMyRoom ? 'waiting' : 'closed',
            isMine: true,
            isExclusive: true,
            config: myPreset
        };
        resultRooms.push(myRoom);
    }

    // 其他在线房间：房主必须在线，且状态为 waiting，且不是自己的专属房间
    // 其他在线房间：房主处于在线状态、或最近在云端活跃且状态为 waiting，且不是自己的专属房间
    roomMap.forEach(r => {
        if (isLogged && r.code === myCode) return;
        if (r.host === currentUser) return;
        const isHostOnline = onlineUserSet.has(r.host);
        const isHostInRest = (cachedRestOnlineUsers || []).some(u => u.username === r.host);
        const isRecentlyActive = (now - (r.createdAt || now)) < 120000;
        if ((isHostOnline || isHostInRest || isRecentlyActive) && r.status === 'waiting') {
            resultRooms.push(r);
        }
    });

    // 跨网络邀请兜底：如果云端发现以自己为目标的活跃等待房间，且当前未开启免打扰、未在学习中、未在与真人对局或房间内，自动调出邀请通知
    const canAcceptDbFallbackInvite = !isDoNotDisturbEnabled() &&
        !isInLearningView() &&
        !isInHumanDuelOrRoom();
    const myInviteRoom = canAcceptDbFallbackInvite ? (dbRooms || []).find(r => {
        if (!r.code || r.code.startsWith('ONL_')) return false;
        if (r.status !== 'waiting' || r.host === currentUser) return false;
        const cfg = r.config || {};
        if (cfg.targetUser !== currentUser) return false;
        const age = now - new Date(r.updated_at || r.created_at || now).getTime();
        return age < 25000;
    }) : null;
    if (myInviteRoom) {
        const inviteCandidate = {
            from: myInviteRoom.host,
            to: currentUser,
            roomCode: myInviteRoom.code,
            inviteId: (myInviteRoom.config && myInviteRoom.config.inviteId) || myInviteRoom.code
        };
        if (!isInviteAlreadyHandledOrActive(inviteCandidate) && (!currentIncomingInvite || currentIncomingInvite.roomCode !== myInviteRoom.code)) {
            handleReceivedMatchInvite({
                inviteId: inviteCandidate.inviteId,
                from: myInviteRoom.host,
                fromAvatar: getUserAvatar(myInviteRoom.host),
                to: currentUser,
                roomCode: myInviteRoom.code,
                roomName: myInviteRoom.name,
                config: myInviteRoom.config,
                bookNames: getBookNamesSummary(myInviteRoom.config?.selectedBooks || [])
            });
        }
    }

    if (resultRooms.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:28px 12px; color:var(--md-sys-color-outline); width:100%; grid-column:1/-1;">
                <span class="material-symbols-rounded" style="font-size:40px; opacity:0.6;">meeting_room</span>
                <p style="margin-top:8px; font-size:0.9rem;">暂无在线房间</p>
            </div>
        `;
        if (manual) showToast('已刷新房间列表');
        return;
    }

    container.innerHTML = resultRooms.map((r) => {
        const isMine = r.isMine || (r.host === currentUser);
        const isFull = (r.playerCount || 1) >= (r.capacity || 2);
        const isHostInRoom = isMine ? isCurrentlyInMyRoom : (r.status === 'waiting');

        const cfg = r.config || {};
        const modeTxt = (cfg.matchType === 'friendly') ? '友谊赛' : '排位赛';
        const ruleTxt = (cfg.mode === 'timed') ? `${Math.round((cfg.duration || 120) / 60)}分钟` : `领先${cfg.winLead || 6}题`;
        const bookText = getBookNamesSummary(cfg.selectedBooks || ['books/高中/高中考纲.json']);

        return `
            <div class="online-room-card ${isMine ? 'my-exclusive-room-card' : ''}" style="${isMine ? 'border: 2px solid var(--md-sys-color-primary); background: var(--md-sys-color-surface-container-low);' : ''}">
                <div class="online-room-header" style="display:flex; justify-content:space-between; align-items:center;">
                    <div style="display:flex; align-items:center; gap:6px; max-width:180px; overflow:hidden;">
                        ${isMine ? `<span class="material-symbols-rounded" style="color:var(--md-sys-color-primary); font-size:18px;">star</span>` : ''}
                        <div style="font-weight:700; font-size:0.96rem; color:var(--md-sys-color-on-surface); text-overflow:ellipsis; white-space:nowrap; overflow:hidden;" title="${escapeHtml(r.name)}">${escapeHtml(r.name)}</div>
                        ${(!isMine && r.engine === 'xmeta') ? `<span class="xmeta-line-badge" title="XMETA 国内专线房间">专线</span>` : ''}
                    </div>
                    <span class="badge ${isMine ? (isHostInRoom ? 'badge-online' : '') : (isFull ? 'badge-p1' : 'badge-online')}" 
                          style="font-size:0.75rem; ${isMine && !isHostInRoom ? 'background:var(--md-sys-color-surface-container-high); color:var(--md-sys-color-outline);' : ''}">
                        ${isMine ? (isHostInRoom ? '我在房内' : '我的房间') : (isFull ? '已满员' : `${r.playerCount} / ${r.capacity || 2} 人`)}
                    </span>
                </div>
                <div class="online-room-body" style="display:flex; flex-direction:column; gap:4px; font-size:0.82rem; color:var(--md-sys-color-on-surface-variant); margin: 6px 0;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="display:flex; align-items:center; gap:4px;">
                            <span class="material-symbols-rounded" style="font-size:15px; color:var(--md-sys-color-primary);">badge</span>
                            <span>房主：<strong>${escapeHtml(r.host)}</strong></span>
                        </span>
                        <span style="color:var(--md-sys-color-outline); font-size:0.78rem;">${modeTxt} · ${ruleTxt}</span>
                    </div>
                    <div style="font-size:0.78rem; color:var(--md-sys-color-outline); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        词书：${escapeHtml(bookText)}
                    </div>
                </div>
                <div class="online-room-actions" style="display:flex; gap:8px; margin-top:4px;">
                    ${isMine ? `
                        <button type="button" class="btn btn-filled btn-sm" style="flex:2;" onclick="enterMyExclusiveRoom()">
                            <span class="material-symbols-rounded" style="font-size:16px;">meeting_room</span>
                            <span>${isHostInRoom ? '返回房间' : '进入房间'}</span>
                        </button>
                        <button type="button" class="btn btn-outlined btn-sm" style="flex:1;" onclick="openRoomPresetModal()" title="编辑房间预设">
                            <span class="material-symbols-rounded" style="font-size:16px;">tune</span>
                            <span>编辑预设</span>
                        </button>
                    ` : `
                        <button type="button" class="btn btn-filled btn-sm" style="flex:1;" ${isFull ? 'disabled' : ''} onclick="quickJoinLobbyRoom('${escapeHtml(r.code)}', '${escapeHtml(r.hostUid || '')}')">
                            <span class="material-symbols-rounded" style="font-size:16px;">login</span>
                            <span>${isFull ? '房间已满' : '加入对战'}</span>
                        </button>
                    `}
                </div>
            </div>
        `;
    }).join('');

    if (manual) showToast('已刷新房间列表');
}

function quickJoinLobbyRoom(code, hostUid) {
    const codeInput = document.getElementById('join-room-code');
    if (codeInput) codeInput.value = code;
    joinOnlineRoom(code, hostUid);
}

let _versionUpdateToastTimer = null;
let _versionUpdateToastPriorFocus = null;

function _isVersionToastOpen(toastEl) {
    if (!toastEl) return false;
    try {
        if (toastEl.matches(':popover-open')) return true;
    } catch (e) { }
    return toastEl.classList.contains(':popover-open');
}

function _clearVersionUpdateToastTimer() {
    if (_versionUpdateToastTimer) {
        clearTimeout(_versionUpdateToastTimer);
        _versionUpdateToastTimer = null;
    }
}

function _scheduleVersionUpdateToastAutoHide(toastEl, delayMs = 9000) {
    _clearVersionUpdateToastTimer();
    if (!toastEl) return;
    _versionUpdateToastTimer = setTimeout(() => {
        _versionUpdateToastTimer = null;
        if (!_isVersionToastOpen(toastEl)) return;
        // 若键盘焦点位于 Toast 内部，暂不自动关闭，等待焦点离开后再关闭
        if (document.activeElement && toastEl.contains(document.activeElement)) {
            return;
        }
        closeWelcomeUpdateToast();
    }, delayMs);
}

function showWelcomeUpdateToast(log) {
    const toastEl = document.getElementById('version-update-toast');
    if (!toastEl) return;

    // 避免在存在打开的 Modal 弹窗时弹出 Toast（此时背景为 inert）
    if (document.querySelector('.modal-overlay.active')) {
        return;
    }

    const titleEl = document.getElementById('version-update-toast-title');
    const descEl = document.getElementById('version-update-toast-desc');
    const currentLog = log || (typeof APP_CHANGELOG !== 'undefined'
        ? (APP_CHANGELOG.find(c => c.version === `v${APP_VERSION}`) || APP_CHANGELOG[0])
        : null);

    const verStr = currentLog && currentLog.version ? currentLog.version : `v${APP_VERSION}`;

    const titleText = `已更新至 ${verStr}`;
    const descText = '点击查看更新日志';

    if (titleEl) titleEl.textContent = titleText;
    if (descEl) descEl.textContent = descText;

    _versionUpdateToastPriorFocus = document.activeElement || null;

    if (!toastEl.dataset.listenersBound) {
        toastEl.dataset.listenersBound = '1';
        toastEl.addEventListener('pointerenter', (e) => {
            if (e && e.pointerType && e.pointerType !== 'mouse') return;
            _clearVersionUpdateToastTimer();
        });
        toastEl.addEventListener('pointerleave', (e) => {
            if (e && e.pointerType && e.pointerType !== 'mouse') return;
            if (_isVersionToastOpen(toastEl) && !(document.activeElement && toastEl.contains(document.activeElement))) {
                _scheduleVersionUpdateToastAutoHide(toastEl, 5000);
            }
        });
        toastEl.addEventListener('focusin', () => _clearVersionUpdateToastTimer());
        toastEl.addEventListener('focusout', () => {
            setTimeout(() => {
                if (_isVersionToastOpen(toastEl) && !(document.activeElement && toastEl.contains(document.activeElement))) {
                    _scheduleVersionUpdateToastAutoHide(toastEl, 5000);
                }
            }, 0);
        });
    }

    _attachMobileSwipeUpDismiss(toastEl, {
        onDragStart: () => _clearVersionUpdateToastTimer(),
        onDragEnd: () => {
            if (_isVersionToastOpen(toastEl) && !(document.activeElement && toastEl.contains(document.activeElement))) {
                _scheduleVersionUpdateToastAutoHide(toastEl, 5000);
            }
        },
        onDismiss: () => closeWelcomeUpdateToast()
    });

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

    _syncSystemToastsStacking();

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

    _scheduleVersionUpdateToastAutoHide(toastEl, 5000);
}
window.showWelcomeUpdateToast = showWelcomeUpdateToast;
window.showWelcomeUpdateModal = showWelcomeUpdateToast;

function closeWelcomeUpdateToast(event) {
    if (event) event.stopPropagation();
    _clearVersionUpdateToastTimer();
    const toastEl = document.getElementById('version-update-toast');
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

    if (hadFocus && _versionUpdateToastPriorFocus && typeof _versionUpdateToastPriorFocus.focus === 'function' && document.contains(_versionUpdateToastPriorFocus)) {
        try { _versionUpdateToastPriorFocus.focus(); } catch (e) { }
    }
    _versionUpdateToastPriorFocus = null;
    _syncSystemToastsStacking();

    try {
        if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
            SafeStorage.setItem('vocab_last_seen_version', APP_VERSION);
        }
        localStorage.setItem('vocab_last_seen_version', APP_VERSION);
    } catch (e) { }
}
window.closeWelcomeUpdateToast = closeWelcomeUpdateToast;
window.closeWelcomeUpdateModal = closeWelcomeUpdateToast;

function openChangelogFromUpdateToast() {
    const toastEl = document.getElementById('version-update-toast');
    if (toastEl && toastEl.dataset.justSwiped === '1') return;
    closeWelcomeUpdateToast();
    window.__targetSettingsSubview = 'changelog';
    if (typeof switchView === 'function') {
        switchView('view-settings');
    } else if (typeof switchSettingsSubview === 'function') {
        switchSettingsSubview('changelog');
    }
}
window.openChangelogFromUpdateToast = openChangelogFromUpdateToast;

window.addEventListener('resize', () => {
    _syncSystemToastsStacking();
}, { passive: true });

function checkFirstOpenWelcome() {
    const lastSeen = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
        ? (SafeStorage.getItem('vocab_last_seen_version') || localStorage.getItem('vocab_last_seen_version'))
        : localStorage.getItem('vocab_last_seen_version');
    if (lastSeen !== APP_VERSION) {
        try {
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_last_seen_version', APP_VERSION);
            }
            localStorage.setItem('vocab_last_seen_version', APP_VERSION);
        } catch (e) { }
        showWelcomeUpdateToast();
    }
}

window.addEventListener('beforeunload', () => {
    if (isPlayingMatch) {
        try {
            applyForfeitPenalty();
        } catch (e) { }
    }

    if (isHost && roomCode) {
        // 1. 立即向房间内的对手发送强制踢人广播
        if (realtimeChannel) {
            try {
                safeBroadcast(realtimeChannel, 'host_closed_and_kick', { roomCode: roomCode });
            } catch (e) { }
        }

        // 2. 广播通知大厅其他人隐藏该房间
        if (globalLobbyChannel) {
            try {
                safeBroadcast(globalLobbyChannel, 'room_state_change', { action: 'hide', code: roomCode });
            } catch (e) { }
        }

        // 3. 将云端数据库房间状态设为 'closed'（关闭）；如果是临时房间则直接删除
        const isLogged = isCurrentUserLoggedIn();
        const myExclusiveCode = isLogged ? getUserRoomCode(currentUser) : null;
        const isTemp = (roomCode !== myExclusiveCode);
        const updateUrl = `${SUPABASE_URL}/rest/v1/rooms?code=eq.${roomCode}`;
        const headers = {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
        };
        try {
            fetch(updateUrl, {
                method: isTemp ? 'DELETE' : 'PATCH',
                headers: headers,
                body: isTemp ? null : JSON.stringify({ status: 'closed', player_count: 0 }),
                keepalive: true // 保证网页关闭后请求依然能发出
            });
        } catch (e) { }
    }
});



