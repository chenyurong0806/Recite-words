/**
 * 词迹双引擎联机传输层 (XMETA 国内专线 × Supabase Realtime 融合)
 * Module: assets/js/managers/multiplayer-transport.js
 *
 * 架构职责：
 * 1. 自动识别并切换三种联机通道模式：dual (双通道加速) / xmeta (国内专线容灾) / supabase (跨端兼容) / offline
 * 2. 统一管理 XMETA 4 个固定 Scope (online / inbox / room / duel) 的读写与自适应限流轮询
 * 3. 实现对称双行无竞争房间与对决同步 (Host 写 Host 行，Guest 写 Guest 行，仅进房一次握手)
 * 4. 统一管理 15 秒断线重连宽限机制，杜绝单通道抖动或瞬断误判负
 */

(function (global) {
    'use strict';

    const STATE_CODE = Object.freeze({
        IDLE: 0,
        NOT_READY: 1,
        READY: 2,
        PLAYING: 3,
        FINISHED: 4,
        FORFEIT: 5
    });

    const PRESENCE_CODE = Object.freeze({
        INVISIBLE: 0,
        IDLE: 1,
        IN_ROOM: 2,
        PLAYING: 3
    });

    const ONLINE_FRESH_MS = 90 * 1000;
    const ROOM_FRESH_MS = 120 * 1000;
    const LIST_CACHE_MS = 25 * 1000;
    const GRACE_SECONDS = 15;

    let _sbLobbyConnected = false;
    let _sbRoomConnected = false;
    let _lastMode = '';

    // 在线与房间缓存（对齐 XMETA 30s /list 缓存）
    let _cachedXMetaOnline = [];
    let _cachedXMetaOnlineTs = 0;
    let _cachedXMetaRooms = [];
    let _cachedXMetaRoomsTs = 0;

    // username <-> xmetaUid 动态映射表
    const _nameToUid = new Map();
    const _uidToPlayer = new Map();

    // Presence 写入节流
    let _lastOnlinePushTs = 0;
    let _lastOnlineStatus = -1;
    let _onlineInitialized = false;

    // Inbox 轮询状态
    let _inboxPollTimer = null;
    let _inboxPollingActive = false;
    let _inboxCallbacks = null;
    let _lastInboxTagTs = 0;
    const _seenInboxTokens = new Set();
    const MAX_USER_MAP_CACHE = 300;

    // 房间 & 对决同步上下文
    let _roomCtx = null;
    let _roomPollTimer = null;
    let _roomHeartbeatTimer = null;
    let _roomRowInitialized = false;
    let _duelRowInitialized = false;
    let _lastDuelPushTs = 0;
    let _pendingDuelPush = null;
    let _pendingDuelTimer = null;
    let _lastHandledChatSeq = 0;
    let _lastHandledRuleVer = 0;
    let _lastHandledStartSeq = 0;
    let _lastHandledBackSeq = 0;
    let _lastPeerScore = -1;
    let _localChatSeq = 0;
    let _localRuleVer = 0;
    let _localStartSeq = 0;
    let _localBackSeq = 0;

    // 对手存活与 15 秒断线宽限状态
    let _lastPeerAliveTs = 0;
    let _graceInterval = null;
    let _graceSecondsLeft = 0;
    let _graceActive = false;

    const _modeListeners = new Set();

    function xm() {
        return global.XMetaManager || null;
    }

    function isXMetaReady() {
        const m = xm();
        return Boolean(m && m.isAuthorized() && m.isHealthy());
    }

    function isOffline() {
        return (typeof global.isOfflineMode === 'function' && global.isOfflineMode()) ||
            (typeof navigator !== 'undefined' && navigator.onLine === false);
    }

    function isSupabaseHealthy() {
        if (isOffline()) return false;
        return Boolean(_sbLobbyConnected || _sbRoomConnected);
    }

    function getMode() {
        if (isOffline()) return 'offline';
        const xOk = isXMetaReady();
        const sOk = isSupabaseHealthy();
        if (xOk && sOk) return 'dual';
        if (xOk) return 'xmeta';
        if (sOk) return 'supabase';
        return (typeof global.sbClient !== 'undefined' && global.sbClient) ? 'degraded' : 'offline';
    }

    function getModeLabel(mode) {
        const m = mode || getMode();
        switch (m) {
            case 'dual': return '双通道加速';
            case 'xmeta': return 'XMETA专线';
            case 'supabase': return '在线';
            case 'degraded': return '连接中...';
            default: return '离线';
        }
    }

    function notifyModeChange() {
        const mode = getMode();
        if (mode !== _lastMode) {
            _lastMode = mode;
            _modeListeners.forEach(fn => {
                try { fn(mode); } catch (e) { }
            });
        }
        if (typeof global.updateGlobalNetworkBadge === 'function') {
            global.updateGlobalNetworkBadge(mode);
        }
        if (typeof global.renderXMetaAuthBanner === 'function') {
            global.renderXMetaAuthBanner();
        }
    }

    function setSupabaseLobbyStatus(status) {
        _sbLobbyConnected = (status === 'SUBSCRIBED' || status === 'connected' || status === 'online');
        notifyModeChange();
    }

    function setSupabaseRoomStatus(status) {
        _sbRoomConnected = (status === 'SUBSCRIBED' || status === 'connected' || status === 'online');
        notifyModeChange();
    }

    function registerUserUidMapping(username, uid, meta) {
        const cleanName = String(username || '').trim();
        const cleanUid = String(uid || '').trim();
        if (cleanName && cleanUid) {
            if (_nameToUid.has(cleanName)) _nameToUid.delete(cleanName);
            else if (_nameToUid.size >= MAX_USER_MAP_CACHE) {
                const oldestName = _nameToUid.keys().next().value;
                _nameToUid.delete(oldestName);
            }
            _nameToUid.set(cleanName, cleanUid);

            const prevPlayer = _uidToPlayer.get(cleanUid);
            if (_uidToPlayer.has(cleanUid)) _uidToPlayer.delete(cleanUid);
            else if (_uidToPlayer.size >= MAX_USER_MAP_CACHE) {
                const oldestUid = _uidToPlayer.keys().next().value;
                _uidToPlayer.delete(oldestUid);
            }
            _uidToPlayer.set(cleanUid, Object.assign({}, prevPlayer || {}, {
                username: cleanName,
                xmetaUid: cleanUid
            }, meta || {}));
        }
    }

    function getUidByUsername(username) {
        if (!username) return '';
        return _nameToUid.get(String(username).trim()) || '';
    }

    function getPlayerByUid(uid) {
        if (!uid) return null;
        return _uidToPlayer.get(String(uid).trim()) || null;
    }

    function mapPresenceStatusToCode(statusStr) {
        if (statusStr === 'invisible') return PRESENCE_CODE.INVISIBLE;
        if (statusStr === 'playing') return PRESENCE_CODE.PLAYING;
        if (statusStr === 'in_room') return PRESENCE_CODE.IN_ROOM;
        return PRESENCE_CODE.IDLE;
    }

    function mapPresenceCodeToStatus(code) {
        const n = Number(code);
        if (n === PRESENCE_CODE.INVISIBLE) return 'invisible';
        if (n === PRESENCE_CODE.PLAYING) return 'playing';
        if (n === PRESENCE_CODE.IN_ROOM) return 'idle';
        return 'idle';
    }

    /* ==========================================================================
       1. XMETA 在线状态与玩家发现 (Scope: online)
       ========================================================================== */
    async function publishPresence(info, force = false) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return false;
        const statusCode = mapPresenceStatusToCode(info && info.status);
        const now = Date.now();
        if (!force && statusCode === _lastOnlineStatus && (now - _lastOnlinePushTs) < 25000) {
            return true;
        }
        _lastOnlinePushTs = now;
        _lastOnlineStatus = statusCode;

        const payload = {
            ttl: 3600,
            isPublic: true,
            openEdit: [],
            tagTinyint: statusCode,
            tagInt1: Math.max(1, Math.min(9, Number(info.rank || 1))),
            tagInt2: Math.max(0, Math.min(2000000000, Number(info.rating || 0))),
            tagBigint: String(now),
            text1: m.truncateUtf8(info.username || '', 120),
            text2: m.truncateUtf8(info.roomCode || '', 64),
            extra: {
                accountKey: m.truncateUtf8(info.username || '', 80),
                isBili: Boolean(info.isBili),
                engine: 'xmeta',
                roomCode: info.roomCode || '',
                ver: global.APP_VERSION || '2.18.0'
            }
        };

        try {
            if (!_onlineInitialized) {
                await m.putRow(m.SCOPES.ONLINE, payload);
                _onlineInitialized = true;
            } else {
                await m.patchRow(m.SCOPES.ONLINE, payload);
            }
            // 确保收件箱已初始化以供他人投递邀请
            m.ensureInboxInitialized().catch(() => { });
            notifyModeChange();
            return true;
        } catch (e) {
            if (e && e.status === 404) {
                _onlineInitialized = false;
                try {
                    await m.putRow(m.SCOPES.ONLINE, payload);
                    _onlineInitialized = true;
                    return true;
                } catch (e2) { }
            }
            console.warn('[MPTransport] publishPresence error:', e && e.message);
            notifyModeChange();
            return false;
        }
    }

    async function fetchXMetaOnlinePlayers(force = false) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return [];
        const now = Date.now();
        if (!force && (now - _cachedXMetaOnlineTs) < LIST_CACHE_MS && _cachedXMetaOnline.length > 0) {
            return _cachedXMetaOnline;
        }
        try {
            const resp = await m.listScope(m.SCOPES.ONLINE, {
                size: 100,
                sort: 'updatedAt',
                order: 'desc'
            });
            const items = Array.isArray(resp.items) ? resp.items : [];
            const myUid = m.getUid();
            const freshRows = items.filter(it => {
                if (!it || !it.uid) return false;
                if (String(it.uid) === myUid) return false;
                if (Number(it.tagTinyint) === PRESENCE_CODE.INVISIBLE) return false;
                const hbTs = Number(it.tagBigint || 0) || (it.updatedAt ? new Date(it.updatedAt).getTime() : 0);
                if (!hbTs || (now - hbTs) > ONLINE_FRESH_MS) return false;
                return true;
            });

            const uids = freshRows.map(r => String(r.uid));
            const profiles = uids.length > 0 ? await m.fetchProfiles(uids) : {};

            const users = freshRows.map(r => {
                const uid = String(r.uid);
                const prof = profiles[uid] || m.getCachedProfile(uid) || {};
                const extra = (r.extra && typeof r.extra === 'object') ? r.extra : {};
                const displayName = r.text1 || extra.accountKey || prof.nickname || `玩家_${uid}`;
                let avatar = prof.avatar || (typeof global.getUserAvatar === 'function' ? global.getUserAvatar(displayName) : '');
                if (avatar && avatar.startsWith('//')) avatar = 'https:' + avatar;
                const rankVal = Math.max(1, Math.min(9, Number(r.tagInt1 || 1)));
                const ratingVal = Number(r.tagInt2 || 0);
                const statusStr = mapPresenceCodeToStatus(r.tagTinyint);
                const joinedAt = Number(r.tagBigint || 0) || now;

                const userObj = {
                    username: displayName,
                    xmetaUid: uid,
                    avatar: avatar,
                    status: statusStr,
                    level: rankVal,
                    rank: rankVal,
                    rating: ratingVal,
                    isBili: Boolean(extra.isBili || prof.nickname),
                    engine: 'xmeta',
                    joinedAt: joinedAt
                };
                registerUserUidMapping(displayName, uid, userObj);
                return userObj;
            });

            _cachedXMetaOnline = users;
            _cachedXMetaOnlineTs = now;
            return users;
        } catch (e) {
            console.warn('[MPTransport] fetchXMetaOnlinePlayers error:', e && e.message);
            return _cachedXMetaOnline;
        }
    }

    /* ==========================================================================
       2. XMETA 可靠收件箱：邀请、回执与双向互邀仲裁 (Scope: inbox)
       ========================================================================== */
    function compactConfig(cfg) {
        if (!cfg || typeof cfg !== 'object') return {};
        return {
            mt: cfg.matchType || 'ranked',
            md: cfg.mode || 'lead',
            dur: Number(cfg.duration || 120),
            lead: Number(cfg.winLead || 6),
            mm: cfg.meaningMode || 'all',
            books: Array.isArray(cfg.selectedBooks) ? cfg.selectedBooks.slice(0, 12) : []
        };
    }

    function expandConfig(c, roomName) {
        if (!c || typeof c !== 'object') return {};
        return {
            name: roomName || '对决房间',
            capacity: 2,
            matchType: c.mt || c.matchType || 'ranked',
            mode: c.md || c.mode || 'lead',
            duration: Number(c.dur || c.duration || 120),
            winLead: Number(c.lead || c.winLead || 6),
            meaningMode: c.mm || c.meaningMode || 'all',
            selectedBooks: Array.isArray(c.books) ? c.books : (Array.isArray(c.selectedBooks) ? c.selectedBooks : [])
        };
    }

    async function sendXMetaInvite(targetUser, invitePayload) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return false;
        const targetUid = invitePayload.targetUid || getUidByUsername(targetUser);
        if (!targetUid) return false;

        const now = Date.now();
        const compact = {
            id: invitePayload.inviteId || invitePayload.msgId || ('inv_' + now),
            fUid: m.getUid(),
            fName: m.truncateUtf8(invitePayload.from || '', 48),
            rc: invitePayload.roomCode || '',
            rn: m.truncateUtf8(invitePayload.roomName || '', 48),
            cfg: compactConfig(invitePayload.config),
            ts: now
        };
        const textLong = m.fitJsonString(compact, 1020);
        if (!textLong) return false;

        try {
            await m.patchRow(m.SCOPES.INBOX, {
                text1: m.truncateUtf8('inv:' + compact.id, 120),
                textLong: textLong,
                tagBigint: String(now)
            }, targetUid);
            return true;
        } catch (e) {
            console.warn('[MPTransport] sendXMetaInvite error:', e && e.message);
            return false;
        }
    }

    async function sendXMetaInviteResponse(targetUser, respPayload) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return false;
        const targetUid = respPayload.targetUid || getUidByUsername(targetUser);
        if (!targetUid) return false;

        const now = Date.now();
        const compact = {
            t: 'resp',
            id: respPayload.inviteId || respPayload.msgId || ('res_' + now),
            fUid: m.getUid(),
            fName: m.truncateUtf8(respPayload.from || '', 48),
            acc: Boolean(respPayload.accepted),
            rc: respPayload.roomCode || '',
            rn: m.truncateUtf8(respPayload.roomName || '', 48),
            dnd: respPayload.isDnd ? 1 : 0,
            lrn: respPayload.isLearning ? 1 : 0,
            inv: respPayload.isInvisible ? 1 : 0,
            bsy: respPayload.isBusy ? 1 : 0,
            tmo: respPayload.isTimeout ? 1 : 0,
            ts: now
        };
        const text2 = m.fitJsonString(compact, 508);
        if (!text2) return false;

        try {
            await m.patchRow(m.SCOPES.INBOX, {
                text1: m.truncateUtf8('res:' + compact.id, 120),
                text2: text2,
                tagBigint: String(now)
            }, targetUid);
            return true;
        } catch (e) {
            console.warn('[MPTransport] sendXMetaInviteResponse error:', e && e.message);
            return false;
        }
    }

    async function sendXMetaMutualResolve(targetUser, resolvePayload) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return false;
        const targetUid = resolvePayload.targetUid || getUidByUsername(targetUser);
        if (!targetUid) return false;

        const now = Date.now();
        const compact = {
            t: 'mutual',
            hUid: m.getUid(),
            hName: m.truncateUtf8(resolvePayload.host || '', 48),
            gName: m.truncateUtf8(resolvePayload.guest || '', 48),
            rc: resolvePayload.roomCode || '',
            rn: m.truncateUtf8(resolvePayload.roomName || '', 48),
            cfg: compactConfig(resolvePayload.config),
            ts: now
        };
        const text2 = m.fitJsonString(compact, 508);
        if (!text2) return false;

        try {
            await m.patchRow(m.SCOPES.INBOX, {
                text1: m.truncateUtf8('mut:' + compact.rc, 120),
                text2: text2,
                tagBigint: String(now)
            }, targetUid);
            return true;
        } catch (e) {
            console.warn('[MPTransport] sendXMetaMutualResolve error:', e && e.message);
            return false;
        }
    }

    function processInboxPayload(rawTextLong, rawText2) {
        if (!_inboxCallbacks) return;
        const now = Date.now();

        if (rawTextLong && typeof rawTextLong === 'string' && rawTextLong.startsWith('{')) {
            try {
                const inv = JSON.parse(rawTextLong);
                const token = 'inv:' + (inv.id || '') + ':' + (inv.ts || '');
                if (inv && inv.id && inv.rc && (now - Number(inv.ts || 0)) < 40000 && !_seenInboxTokens.has(token)) {
                    _seenInboxTokens.add(token);
                    if (inv.fName && inv.fUid) registerUserUidMapping(inv.fName, inv.fUid);
                    const prof = xm() ? xm().getCachedProfile(inv.fUid) : null;
                    const cfg = expandConfig(inv.cfg, inv.rn);
                    if (typeof _inboxCallbacks.onInvite === 'function') {
                        _inboxCallbacks.onInvite({
                            inviteId: inv.id,
                            msgId: inv.id,
                            from: inv.fName,
                            fromUid: String(inv.fUid || ''),
                            fromAvatar: (prof && prof.avatar) || (typeof global.getUserAvatar === 'function' ? global.getUserAvatar(inv.fName) : ''),
                            to: global.currentUser,
                            roomCode: inv.rc,
                            roomName: inv.rn || `${inv.fName}的房间`,
                            config: cfg,
                            bookNames: (typeof global.getBookNamesSummary === 'function') ? global.getBookNamesSummary(cfg.selectedBooks) : '',
                            source: 'xmeta'
                        });
                    }
                }
            } catch (e) { }
        }

        if (rawText2 && typeof rawText2 === 'string' && rawText2.startsWith('{')) {
            try {
                const msg = JSON.parse(rawText2);
                const token = (msg.t || 'res') + ':' + (msg.id || msg.rc || '') + ':' + (msg.ts || '');
                if (msg && (now - Number(msg.ts || 0)) < 40000 && !_seenInboxTokens.has(token)) {
                    _seenInboxTokens.add(token);
                    if (msg.t === 'mutual') {
                        if (msg.hName && msg.hUid) registerUserUidMapping(msg.hName, msg.hUid);
                        if (typeof _inboxCallbacks.onMutualResolve === 'function') {
                            _inboxCallbacks.onMutualResolve({
                                host: msg.hName,
                                hostUid: String(msg.hUid || ''),
                                guest: msg.gName || global.currentUser,
                                roomCode: msg.rc,
                                roomName: msg.rn,
                                config: expandConfig(msg.cfg, msg.rn),
                                source: 'xmeta'
                            });
                        }
                    } else if (msg.t === 'resp') {
                        if (msg.fName && msg.fUid) registerUserUidMapping(msg.fName, msg.fUid);
                        const prof = xm() ? xm().getCachedProfile(msg.fUid) : null;
                        if (typeof _inboxCallbacks.onInviteResponse === 'function') {
                            _inboxCallbacks.onInviteResponse({
                                inviteId: msg.id,
                                msgId: msg.id,
                                from: msg.fName,
                                fromUid: String(msg.fUid || ''),
                                fromAvatar: (prof && prof.avatar) || (typeof global.getUserAvatar === 'function' ? global.getUserAvatar(msg.fName) : ''),
                                to: global.currentUser,
                                accepted: Boolean(msg.acc),
                                roomCode: msg.rc,
                                roomName: msg.rn,
                                isDnd: Boolean(msg.dnd),
                                isLearning: Boolean(msg.lrn),
                                isInvisible: Boolean(msg.inv),
                                isBusy: Boolean(msg.bsy),
                                isTimeout: Boolean(msg.tmo),
                                source: 'xmeta'
                            });
                        }
                    }
                }
            } catch (e) { }
        }

        // 防止去重集合无限增长
        if (_seenInboxTokens.size > 200) {
            const arr = Array.from(_seenInboxTokens).slice(-100);
            _seenInboxTokens.clear();
            arr.forEach(t => _seenInboxTokens.add(t));
        }
    }

    async function pollInboxOnce() {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (global.isPlayingMatch && !(typeof global.isInActiveAiDuel === 'function' && global.isInActiveAiDuel())) return;

        try {
            const ok = await m.ensureInboxInitialized();
            if (!ok) return;
            const resp = await m.getRow(m.SCOPES.INBOX);
            const row = resp && resp.data;
            if (!row) return;
            const tagTs = Number(row.tagBigint || 0);
            if (tagTs > _lastInboxTagTs) {
                const prevTs = _lastInboxTagTs;
                _lastInboxTagTs = tagTs;
                processInboxPayload(row.textLong, row.text2);
                // 若短时间内可能发生并发投递，补读最近 4 条日志防覆盖漏单
                if (prevTs > 0 && (tagTs - prevTs) < 8000) {
                    m.getRowLog(m.SCOPES.INBOX, m.getUid(), { size: 4 }).then(logResp => {
                        const logs = Array.isArray(logResp && logResp.items) ? logResp.items : [];
                        logs.forEach(lg => {
                            if (lg && lg.after) {
                                processInboxPayload(lg.after.textLong, lg.after.text2);
                            }
                        });
                    }).catch(() => { });
                }
            }
        } catch (e) {
            // 限流或网络抖动静默忽略，由下轮自动重试
        }
    }

    function scheduleNextInboxPoll() {
        if (_inboxPollTimer) {
            clearTimeout(_inboxPollTimer);
            _inboxPollTimer = null;
        }
        if (!_inboxPollingActive || !_inboxCallbacks) return;
        const intervalMs = (getMode() === 'xmeta') ? 4000 : 6000;
        _inboxPollTimer = setTimeout(async () => {
            _inboxPollTimer = null;
            if (!_inboxPollingActive || !_inboxCallbacks) return;
            await pollInboxOnce();
            scheduleNextInboxPoll();
        }, intervalMs);
    }

    function startInboxPolling(callbacks) {
        _inboxCallbacks = callbacks || _inboxCallbacks;
        _inboxPollingActive = true;
        if (!_inboxPollTimer) {
            pollInboxOnce().finally(() => {
                if (_inboxPollingActive) scheduleNextInboxPoll();
            });
        }
    }

    function stopInboxPolling() {
        _inboxPollingActive = false;
        _inboxCallbacks = null;
        if (_inboxPollTimer) {
            clearTimeout(_inboxPollTimer);
            _inboxPollTimer = null;
        }
    }

    /* ==========================================================================
       3. XMETA 房间发布、列表发现与码查房 (Scope: room)
       ========================================================================== */
    async function publishHostRoom(params) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return false;
        const now = Date.now();
        const statusNum = params.status === 'playing' ? 2 : (params.status === 'waiting' ? 1 : 0);
        const cfg = params.config || {};
        const extra = {
            code: params.roomCode || '',
            name: m.truncateUtf8(params.roomName || '', 48),
            hostName: m.truncateUtf8(params.hostName || '', 48),
            hostUid: m.getUid(),
            hostRank: Number(params.hostRank || 1),
            hostRating: Number(params.hostRating || 0),
            guestUid: params.guestUid || '',
            guestName: m.truncateUtf8(params.guestName || '', 48),
            config: {
                name: m.truncateUtf8(cfg.name || params.roomName || '', 48),
                capacity: 2,
                matchType: cfg.matchType || 'ranked',
                mode: cfg.mode || 'lead',
                duration: Number(cfg.duration || 120),
                winLead: Number(cfg.winLead || 6),
                meaningMode: cfg.meaningMode || 'all',
                selectedBooks: Array.isArray(cfg.selectedBooks) ? cfg.selectedBooks.slice(0, 15) : [],
                selectedBookNames: Array.isArray(cfg.selectedBookNames) ? cfg.selectedBookNames.slice(0, 8) : []
            },
            matchSeed: params.matchSeed || 0,
            poolDigest: params.poolDigest || '',
            startSeq: Number(params.startSeq || _localStartSeq || 0),
            gameStartTs: Number(params.gameStartTs || 0),
            kickUid: params.kickUid || '',
            backToRoomSeq: Number(params.backToRoomSeq || _localBackSeq || 0),
            lastChat: params.lastChat || null
        };

        const body = {
            ttl: 7200,
            isPublic: true,
            openEdit: ['text1', 'tagInt1'],
            tagTinyint: statusNum,
            tagInt2: Number(params.ruleVer !== undefined ? params.ruleVer : _localRuleVer),
            tagBigint: String(now),
            text2: m.truncateUtf8(`${params.roomCode || ''} ${params.roomName || ''}`.trim(), 120),
            extra: extra
        };

        if (params.clearHandshake) {
            body.text1 = '';
            body.tagInt1 = 0;
        }

        try {
            if (!_roomRowInitialized || params.forcePut) {
                if (body.text1 === undefined) body.text1 = '';
                if (body.tagInt1 === undefined) body.tagInt1 = 0;
                await m.putRow(m.SCOPES.ROOM, body);
                _roomRowInitialized = true;
            } else {
                await m.patchRow(m.SCOPES.ROOM, body);
            }
            return true;
        } catch (e) {
            if (e && e.status === 404) {
                _roomRowInitialized = false;
                try {
                    body.text1 = body.text1 || '';
                    body.tagInt1 = body.tagInt1 || 0;
                    await m.putRow(m.SCOPES.ROOM, body);
                    _roomRowInitialized = true;
                    return true;
                } catch (e2) { }
            }
            console.warn('[MPTransport] publishHostRoom error:', e && e.message);
            return false;
        }
    }

    async function closeHostRoom() {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return;
        _roomRowInitialized = false;
        try {
            await m.deleteRow(m.SCOPES.ROOM);
        } catch (e) {
            try {
                await m.patchRow(m.SCOPES.ROOM, { tagTinyint: 0, tagBigint: String(Date.now()) });
            } catch (e2) { }
        }
    }

    async function fetchXMetaRooms(force = false) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return [];
        const now = Date.now();
        if (!force && (now - _cachedXMetaRoomsTs) < LIST_CACHE_MS && _cachedXMetaRooms.length > 0) {
            return _cachedXMetaRooms;
        }
        try {
            const resp = await m.listScope(m.SCOPES.ROOM, {
                size: 50,
                tagTinyint: 1,
                sort: 'updatedAt',
                order: 'desc'
            });
            const items = Array.isArray(resp.items) ? resp.items : [];
            const rooms = [];
            items.forEach(it => {
                if (!it || !it.extra || !it.extra.code) return;
                const hb = Number(it.tagBigint || 0) || (it.updatedAt ? new Date(it.updatedAt).getTime() : 0);
                if (!hb || (now - hb) > ROOM_FRESH_MS) return;
                const ex = it.extra;
                const hostUid = String(it.uid || ex.hostUid || '');
                if (ex.hostName && hostUid) registerUserUidMapping(ex.hostName, hostUid);
                rooms.push({
                    code: String(ex.code).toUpperCase(),
                    name: ex.name || `${ex.hostName || '玩家'}的房间`,
                    host: ex.hostName || `玩家_${hostUid}`,
                    hostUid: hostUid,
                    capacity: 2,
                    playerCount: ex.guestName ? 2 : 1,
                    status: Number(it.tagTinyint) === 1 ? 'waiting' : 'playing',
                    is_temporary: false,
                    config: ex.config || {},
                    engine: 'xmeta',
                    createdAt: hb
                });
            });
            _cachedXMetaRooms = rooms;
            _cachedXMetaRoomsTs = now;
            return rooms;
        } catch (e) {
            console.warn('[MPTransport] fetchXMetaRooms error:', e && e.message);
            return _cachedXMetaRooms;
        }
    }

    async function findXMetaRoomByCode(code) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline() || !code) return null;
        const target = String(code).trim().toUpperCase();
        try {
            const resp = await m.listScope(m.SCOPES.ROOM, { q: target, size: 10 });
            const items = Array.isArray(resp.items) ? resp.items : [];
            const now = Date.now();
            const found = items.find(it => {
                if (!it || !it.extra || String(it.extra.code || '').toUpperCase() !== target) return false;
                if (Number(it.tagTinyint) !== 1) return false;
                const hb = Number(it.tagBigint || 0) || (it.updatedAt ? new Date(it.updatedAt).getTime() : 0);
                return hb && (now - hb) <= ROOM_FRESH_MS;
            });
            if (!found) return null;
            const ex = found.extra;
            const hostUid = String(found.uid || ex.hostUid || '');
            if (ex.hostName && hostUid) registerUserUidMapping(ex.hostName, hostUid);
            return {
                code: target,
                name: ex.name || `${ex.hostName}的房间`,
                host: ex.hostName,
                hostUid: hostUid,
                hostRank: ex.hostRank || 1,
                hostRating: ex.hostRating || 0,
                config: ex.config || {}
            };
        } catch (e) {
            console.warn('[MPTransport] findXMetaRoomByCode error:', e && e.message);
            return null;
        }
    }

    /* ==========================================================================
       4. 对称双行房间 & 对决同步 (Scope: duel + room handshake)
       ========================================================================== */
    async function guestHandshakeJoin(hostUid, info) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline() || !hostUid) return false;
        const now = Date.now();
        const hs = m.fitJsonString({
            gUid: m.getUid(),
            gName: m.truncateUtf8(info.guestName || '', 48),
            gRank: Number(info.guestRank || 1),
            gRating: Number(info.guestRating || 0),
            rc: info.roomCode || '',
            ts: now
        }, 126);
        if (!hs) return false;
        try {
            await m.patchRow(m.SCOPES.ROOM, {
                text1: hs,
                inc: { tagInt1: 1 }
            }, hostUid);
            return true;
        } catch (e) {
            console.warn('[MPTransport] guestHandshakeJoin error:', e && e.message);
            return false;
        }
    }

    async function executeDuelWrite(payload) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return false;
        const now = Date.now();
        const body = {
            ttl: 3600,
            isPublic: true,
            openEdit: [],
            tagTinyint: Number(payload.stateCode !== undefined ? payload.stateCode : STATE_CODE.NOT_READY),
            tagInt1: Math.max(0, Math.min(32000, Number(payload.score || 0))),
            tagInt2: Math.max(0, Math.min(2000000000, Number(payload.seq || 0))),
            tagBigint: String(now),
            extra: {
                rc: payload.roomCode || '',
                role: payload.role || 'guest',
                peerUid: payload.peerUid || '',
                name: m.truncateUtf8(payload.name || '', 48),
                rank: Number(payload.rank || 1),
                rating: Number(payload.rating || 0),
                score: Number(payload.score || 0),
                total: Number(payload.total || 0),
                gameOverMsg: payload.gameOverMsg ? m.truncateUtf8(payload.gameOverMsg, 120) : '',
                finishTs: Number(payload.finishTs || 0)
            }
        };
        if (payload.chatPacket) {
            body.text1 = m.truncateUtf8(payload.chatPacket, 126);
        }
        try {
            if (!_duelRowInitialized || payload.forcePut) {
                if (body.text1 === undefined) body.text1 = '';
                await m.putRow(m.SCOPES.DUEL, body);
                _duelRowInitialized = true;
            } else {
                await m.patchRow(m.SCOPES.DUEL, body);
            }
            _lastDuelPushTs = Date.now();
            return true;
        } catch (e) {
            if (e && e.status === 404) {
                _duelRowInitialized = false;
                try {
                    body.text1 = body.text1 || '';
                    await m.putRow(m.SCOPES.DUEL, body);
                    _duelRowInitialized = true;
                    _lastDuelPushTs = Date.now();
                    return true;
                } catch (e2) { }
            }
            console.warn('[MPTransport] executeDuelWrite error:', e && e.message);
            return false;
        }
    }

    function pushDuelState(payload, immediate = false) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline()) return Promise.resolve(false);
        _pendingDuelPush = Object.assign({}, _pendingDuelPush || {}, payload);

        const minGap = (getMode() === 'xmeta') ? 1400 : 2200;
        const elapsed = Date.now() - _lastDuelPushTs;
        if (immediate || elapsed >= minGap) {
            if (_pendingDuelTimer) {
                clearTimeout(_pendingDuelTimer);
                _pendingDuelTimer = null;
            }
            const toSend = _pendingDuelPush;
            _pendingDuelPush = null;
            return executeDuelWrite(toSend);
        }

        if (!_pendingDuelTimer) {
            _pendingDuelTimer = setTimeout(() => {
                _pendingDuelTimer = null;
                if (_pendingDuelPush) {
                    const toSend = _pendingDuelPush;
                    _pendingDuelPush = null;
                    executeDuelWrite(toSend);
                }
            }, minGap - elapsed);
        }
        return Promise.resolve(true);
    }

    async function sendXMetaChatMessage(roomCode, text) {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline() || !_roomCtx) return false;
        _localChatSeq++;
        const packet = `${roomCode}|${_localChatSeq}|${text}`;
        if (_roomCtx.isHost) {
            _roomCtx.lastHostChat = { seq: _localChatSeq, text, sender: global.currentUser, ts: Date.now() };
            publishHostRoom({
                roomCode: _roomCtx.roomCode,
                roomName: _roomCtx.roomName,
                hostName: global.currentUser,
                hostRank: global.hostRank || 1,
                hostRating: global.hostRating || 0,
                status: global.isPlayingMatch ? 'playing' : 'waiting',
                config: global.roomConfig || {},
                guestUid: _roomCtx.peerUid || '',
                guestName: global.guestName || '',
                lastChat: _roomCtx.lastHostChat
            }).catch(() => { });
        }
        return pushDuelState({
            roomCode: roomCode,
            role: _roomCtx.isHost ? 'host' : 'guest',
            peerUid: _roomCtx.peerUid || '',
            stateCode: global.isPlayingMatch ? STATE_CODE.PLAYING : (_roomCtx.isHost ? STATE_CODE.READY : (global.guestReady ? STATE_CODE.READY : STATE_CODE.NOT_READY)),
            score: (global.p1State && global.p1State.score) || 0,
            total: (global.p1State && global.p1State.total) || 0,
            seq: _localChatSeq,
            name: global.currentUser,
            rank: _roomCtx.isHost ? (global.hostRank || 1) : (global.guestRank || 1),
            rating: _roomCtx.isHost ? (global.hostRating || 0) : (global.guestRating || 0),
            chatPacket: packet
        }, true);
    }

    function parseChatPacket(raw, expectedRoomCode, senderName, isHostSender) {
        if (!raw || typeof raw !== 'string') return null;
        const idx1 = raw.indexOf('|');
        if (idx1 <= 0) return null;
        const idx2 = raw.indexOf('|', idx1 + 1);
        if (idx2 <= idx1) return null;
        const rc = raw.slice(0, idx1);
        const seq = Number(raw.slice(idx1 + 1, idx2));
        const text = raw.slice(idx2 + 1);
        if (rc !== expectedRoomCode || !seq || !text) return null;
        return {
            roomCode: rc,
            seq: seq,
            sender: senderName || (isHostSender ? '房主' : '挑战者'),
            text: text,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isHost: Boolean(isHostSender)
        };
    }

    function computeRoomPollInterval() {
        const mode = getMode();
        const playing = Boolean(global.isPlayingMatch);
        if (mode === 'xmeta') {
            return playing ? 1500 : 2200;
        }
        return playing ? 3000 : 4000;
    }

    async function pollRoomSyncOnce() {
        const m = xm();
        if (!m || !m.isAuthorized() || isOffline() || !_roomCtx) return;
        const ctx = _roomCtx;
        const cb = ctx.callbacks || {};
        const myUid = m.getUid();

        try {
            if (ctx.isHost) {
                // 1. 尚无访客 UID 时，读取房主自己的 room 握手槽 text1
                if (!ctx.peerUid) {
                    const roomResp = await m.getRow(m.SCOPES.ROOM);
                    const row = roomResp && roomResp.data;
                    if (row && row.text1 && row.text1.startsWith('{')) {
                        try {
                            const hs = JSON.parse(row.text1);
                            if (hs && hs.gUid && String(hs.gUid) !== myUid && hs.rc === ctx.roomCode && (Date.now() - Number(hs.ts || 0)) < 60000) {
                                ctx.peerUid = String(hs.gUid);
                                registerUserUidMapping(hs.gName, ctx.peerUid);
                                markPeerAlive('xmeta');
                                if (typeof cb.onGuestJoined === 'function') {
                                    cb.onGuestJoined({
                                        name: hs.gName,
                                        uid: ctx.peerUid,
                                        rank: hs.gRank || 1,
                                        rating: hs.gRating || 0
                                    });
                                }
                            }
                        } catch (e) { }
                    }
                    return;
                }

                // 2. 已有访客 UID：直接单行读取访客的 duel 行（无 30s 列表缓存）
                const peerResp = await m.getRow(m.SCOPES.DUEL, ctx.peerUid);
                const pRow = peerResp && peerResp.data;
                if (!pRow) return;
                const ex = pRow.extra || {};
                if (ex.rc && ex.rc !== ctx.roomCode) return;

                const hbTs = Number(pRow.tagBigint || 0);
                if (hbTs && (Date.now() - hbTs) < 20000) {
                    markPeerAlive('xmeta');
                }

                const st = Number(pRow.tagTinyint || 0);

                // 访客聊天消息
                if (pRow.text1) {
                    const chat = parseChatPacket(pRow.text1, ctx.roomCode, ex.name || global.guestName, false);
                    if (chat && chat.seq > _lastHandledChatSeq) {
                        _lastHandledChatSeq = chat.seq;
                        if (typeof cb.onChat === 'function') cb.onChat(chat);
                    }
                }

                if (!global.isPlayingMatch) {
                    if (st === STATE_CODE.READY || st === STATE_CODE.NOT_READY) {
                        const isReady = (st === STATE_CODE.READY);
                        if (typeof cb.onGuestReady === 'function') {
                            cb.onGuestReady({ isReady, username: ex.name || global.guestName });
                        }
                    } else if (st === STATE_CODE.IDLE || st === STATE_CODE.FORFEIT) {
                        if (hbTs && (Date.now() - hbTs) < 15000 && typeof cb.onGuestLeft === 'function') {
                            cb.onGuestLeft({ name: ex.name || global.guestName });
                        }
                    }
                } else {
                    const pScore = Number(pRow.tagInt1 || ex.score || 0);
                    if (pScore !== _lastPeerScore) {
                        _lastPeerScore = pScore;
                        if (typeof cb.onPeerScore === 'function') {
                            cb.onPeerScore({ score: pScore, total: Number(ex.total || 0), user: ex.name || global.guestName });
                        }
                    }
                    if ((st === STATE_CODE.FINISHED || st === STATE_CODE.FORFEIT) && ex.gameOverMsg) {
                        if (typeof cb.onPeerGameOver === 'function') {
                            cb.onPeerGameOver({ msg: ex.gameOverMsg, forfeit: st === STATE_CODE.FORFEIT });
                        }
                    }
                }
            } else {
                // Guest 侧：需要知道 hostUid
                if (!ctx.hostUid) {
                    const resolved = getUidByUsername(global.hostName);
                    if (resolved) {
                        ctx.hostUid = resolved;
                        ctx.peerUid = resolved;
                    } else {
                        return;
                    }
                }

                if (!global.isPlayingMatch) {
                    // 房间等待阶段：单行读取房主 room 行（含规则、聊天、开局种子、踢人、返回房间）
                    const rResp = await m.getRow(m.SCOPES.ROOM, ctx.hostUid);
                    const row = rResp && rResp.data;
                    if (!row || Number(row.tagTinyint) === 0) {
                        if (typeof cb.onRoomClosed === 'function') {
                            cb.onRoomClosed({ reason: 'host_closed' });
                        }
                        return;
                    }
                    const ex = row.extra || {};
                    if (ex.code && ex.code !== ctx.roomCode) return;

                    const hbTs = Number(row.tagBigint || 0);
                    if (hbTs && (Date.now() - hbTs) < 25000) {
                        markPeerAlive('xmeta');
                    }

                    // 检查是否被踢出
                    if (ex.kickUid && String(ex.kickUid) === myUid) {
                        if (typeof cb.onKicked === 'function') cb.onKicked({ reason: '您已被房主移出房间' });
                        return;
                    }

                    // 规则同步
                    const rVer = Number(row.tagInt2 || 0);
                    if (rVer > _lastHandledRuleVer && ex.config) {
                        _lastHandledRuleVer = rVer;
                        if (typeof cb.onRuleUpdate === 'function') cb.onRuleUpdate(ex.config, ex);
                    }

                    // 房主聊天同步
                    if (ex.lastChat && ex.lastChat.seq && ex.lastChat.seq > _lastHandledChatSeq) {
                        _lastHandledChatSeq = ex.lastChat.seq;
                        if (typeof cb.onChat === 'function') {
                            cb.onChat({
                                roomCode: ctx.roomCode,
                                sender: ex.lastChat.sender || ex.hostName || global.hostName,
                                text: ex.lastChat.text,
                                time: new Date(ex.lastChat.ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                isHost: true
                            });
                        }
                    }

                    // 返回房间同步
                    if (ex.backToRoomSeq && Number(ex.backToRoomSeq) > _lastHandledBackSeq) {
                        _lastHandledBackSeq = Number(ex.backToRoomSeq);
                        if (typeof cb.onBackToRoom === 'function') cb.onBackToRoom();
                    }

                    // 开局检测（matchSeed 轻量极速开局）
                    if (Number(row.tagTinyint) === 2 && ex.matchSeed && Number(ex.startSeq || 0) > _lastHandledStartSeq) {
                        _lastHandledStartSeq = Number(ex.startSeq || 1);
                        if (typeof cb.onSeedGameStart === 'function') {
                            cb.onSeedGameStart({
                                matchSeed: ex.matchSeed,
                                poolDigest: ex.poolDigest || '',
                                hostName: ex.hostName || global.hostName,
                                hostRank: ex.hostRank || 1,
                                hostRating: ex.hostRating || 0,
                                guestName: global.currentUser,
                                config: ex.config || global.roomConfig,
                                source: 'xmeta'
                            });
                        }
                    }
                } else {
                    // 对局进行中：单行读取房主 duel 行（比分、心跳、结束）
                    const hResp = await m.getRow(m.SCOPES.DUEL, ctx.hostUid);
                    const hRow = hResp && hResp.data;
                    if (!hRow) return;
                    const ex = hRow.extra || {};
                    if (ex.rc && ex.rc !== ctx.roomCode) return;

                    const hbTs = Number(hRow.tagBigint || 0);
                    if (hbTs && (Date.now() - hbTs) < 20000) {
                        markPeerAlive('xmeta');
                    }

                    const hScore = Number(hRow.tagInt1 || ex.score || 0);
                    if (hScore !== _lastPeerScore) {
                        _lastPeerScore = hScore;
                        if (typeof cb.onPeerScore === 'function') {
                            cb.onPeerScore({ score: hScore, total: Number(ex.total || 0), user: ex.name || global.hostName });
                        }
                    }
                    const st = Number(hRow.tagTinyint || 0);
                    if ((st === STATE_CODE.FINISHED || st === STATE_CODE.FORFEIT) && ex.gameOverMsg) {
                        if (typeof cb.onPeerGameOver === 'function') {
                            cb.onPeerGameOver({ msg: ex.gameOverMsg, forfeit: st === STATE_CODE.FORFEIT });
                        }
                    }
                }
            }
        } catch (e) {
            // 单次轮询错误不中断循环
        }
    }

    function scheduleNextRoomPoll() {
        if (_roomPollTimer) {
            clearTimeout(_roomPollTimer);
            _roomPollTimer = null;
        }
        if (!_roomCtx) return;
        const delay = computeRoomPollInterval();
        _roomPollTimer = setTimeout(async () => {
            _roomPollTimer = null;
            await pollRoomSyncOnce();
            // 检查是否长时间无任何通道心跳（纯 XMETA 模式下断线检测）
            checkPeerHeartbeatTimeout();
            scheduleNextRoomPoll();
        }, delay);
    }

    function startRoomSync(ctx) {
        stopRoomSync();
        _roomCtx = Object.assign({
            isHost: false,
            roomCode: '',
            roomName: '',
            hostUid: '',
            peerUid: '',
            callbacks: {}
        }, ctx || {});
        _lastHandledChatSeq = 0;
        _lastHandledRuleVer = 0;
        _lastHandledStartSeq = 0;
        _lastHandledBackSeq = 0;
        _lastPeerScore = -1;
        _localChatSeq = 0;
        _lastPeerAliveTs = Date.now();
        clearReconnectGrace();

        if (!_roomCtx.isHost && !_roomCtx.hostUid && global.hostName) {
            _roomCtx.hostUid = getUidByUsername(global.hostName);
            _roomCtx.peerUid = _roomCtx.hostUid;
        }
        if (_roomCtx.isHost && !_roomCtx.peerUid && global.guestName) {
            _roomCtx.peerUid = getUidByUsername(global.guestName);
        }

        // 房主等待期间每 18 秒维持一次 room 心跳，防止被大厅列表判超时
        if (_roomCtx.isHost) {
            _roomHeartbeatTimer = setInterval(() => {
                if (!_roomCtx || !_roomCtx.isHost || !isXMetaReady()) return;
                const m = xm();
                if (!global.isPlayingMatch) {
                    m.patchRow(m.SCOPES.ROOM, { tagBigint: String(Date.now()) }).catch(() => { });
                } else {
                    m.patchRow(m.SCOPES.DUEL, { tagBigint: String(Date.now()) }).catch(() => { });
                }
            }, 18000);
        } else {
            // 访客每 12 秒维持自己 duel 行心跳
            _roomHeartbeatTimer = setInterval(() => {
                if (!_roomCtx || _roomCtx.isHost || !isXMetaReady()) return;
                const m = xm();
                m.patchRow(m.SCOPES.DUEL, { tagBigint: String(Date.now()) }).catch(() => { });
            }, 12000);
        }

        pollRoomSyncOnce().finally(() => scheduleNextRoomPoll());
    }

    function updateRoomPeerUid(uid) {
        if (_roomCtx && uid) {
            _roomCtx.peerUid = String(uid);
            if (!_roomCtx.isHost) _roomCtx.hostUid = String(uid);
        }
    }

    function bumpRuleVersion() {
        _localRuleVer++;
        return _localRuleVer;
    }

    function bumpStartSeq() {
        _localStartSeq++;
        return _localStartSeq;
    }

    function bumpBackToRoomSeq() {
        _localBackSeq++;
        return _localBackSeq;
    }

    function resetBattleSyncCounters() {
        _lastPeerScore = -1;
        _lastPeerAliveTs = Date.now();
        clearReconnectGrace();
    }

    function stopRoomSync() {
        if (_roomPollTimer) {
            clearTimeout(_roomPollTimer);
            _roomPollTimer = null;
        }
        if (_roomHeartbeatTimer) {
            clearInterval(_roomHeartbeatTimer);
            _roomHeartbeatTimer = null;
        }
        if (_pendingDuelTimer) {
            clearTimeout(_pendingDuelTimer);
            _pendingDuelTimer = null;
        }
        _pendingDuelPush = null;
        _roomCtx = null;
        clearReconnectGrace();
    }

    /* ==========================================================================
       5. 15 秒断线重连宽限机制（防单通道抖动误判负）
       ========================================================================== */
    function renderReconnectBanner(visible, secondsLeft, customMsg) {
        const banner = document.getElementById('arena-reconnect-banner');
        const textEl = document.getElementById('arena-reconnect-text');
        if (!banner) return;
        if (visible) {
            banner.hidden = false;
            if (textEl) {
                textEl.textContent = customMsg || `对手网络波动，等待重连中 (${secondsLeft}s)...`;
            }
        } else {
            banner.hidden = true;
        }
    }

    function clearReconnectGrace(notifyRecovered = false) {
        const wasActive = _graceActive;
        if (_graceInterval) {
            clearInterval(_graceInterval);
            _graceInterval = null;
        }
        _graceActive = false;
        _graceSecondsLeft = 0;
        renderReconnectBanner(false, 0);
        if (wasActive && notifyRecovered && typeof global.showToast === 'function') {
            global.showToast('对手已恢复连接，继续对决！');
        }
    }

    function markPeerAlive(source) {
        _lastPeerAliveTs = Date.now();
        if (_graceActive) {
            clearReconnectGrace(true);
        }
    }

    function triggerPeerDisconnectGrace(options = {}) {
        // 如果对局尚未开始，按原有逻辑处理（或宽限等待）
        if (!global.isPlayingMatch) {
            if (typeof options.onImmediateLobbyLeave === 'function') {
                options.onImmediateLobbyLeave();
            }
            return;
        }

        // 若另一条通道在 8 秒内仍收到对手存活心跳，则静默忽略单通道抖动！
        if (options.source === 'supabase' && isXMetaReady() && _roomCtx && _roomCtx.peerUid) {
            if ((Date.now() - _lastPeerAliveTs) < 8000) {
                console.log('[MPTransport] Supabase 抖动已被 XMETA 专线平滑接管，忽略误判');
                return;
            }
        }

        if (_graceActive) return;
        _graceActive = true;
        _graceSecondsLeft = GRACE_SECONDS;
        renderReconnectBanner(true, _graceSecondsLeft);

        _graceInterval = setInterval(() => {
            if (!global.isPlayingMatch) {
                clearReconnectGrace(false);
                return;
            }
            // 检查是否已被另一通道的心跳救活
            if ((Date.now() - _lastPeerAliveTs) < 4000) {
                clearReconnectGrace(true);
                return;
            }
            _graceSecondsLeft--;
            if (_graceSecondsLeft <= 0) {
                clearReconnectGrace(false);
                if (typeof options.onGraceExpired === 'function') {
                    options.onGraceExpired();
                }
            } else {
                renderReconnectBanner(true, _graceSecondsLeft);
            }
        }, 1000);
    }

    function checkPeerHeartbeatTimeout() {
        if (!global.isPlayingMatch || !_roomCtx || !_roomCtx.peerUid) return;
        if (getMode() !== 'xmeta') return;
        // 纯 XMETA 模式下超过 12 秒无对手心跳时启动 15 秒宽限倒计时
        if (_lastPeerAliveTs > 0 && (Date.now() - _lastPeerAliveTs) > 12000 && !_graceActive) {
            triggerPeerDisconnectGrace({
                source: 'xmeta',
                onGraceExpired: () => {
                    if (global.isPlayingMatch && typeof global.endGame === 'function') {
                        global.endGame('🎉 对手长时间断开连接，你获得了胜利！', false);
                    }
                }
            });
        }
    }

    function onModeChange(fn) {
        if (typeof fn !== 'function') return () => { };
        _modeListeners.add(fn);
        return () => _modeListeners.delete(fn);
    }

    // 监听 XMETA 状态变化自动刷新通道模式
    if (global.XMetaManager) {
        global.XMetaManager.onStatus((ev) => {
            notifyModeChange();
            if (ev === 'login_success' || ev === 'session_change') {
                if (global.XMetaManager.isAuthorized()) {
                    global.XMetaManager.ensureInboxInitialized().catch(() => { });
                    if (typeof global.updateMyLobbyPresence === 'function') {
                        global.updateMyLobbyPresence(true);
                    }
                    if (typeof global.syncGlobalPresenceState === 'function') {
                        global.syncGlobalPresenceState();
                    }
                    if (typeof global.fetchOnlineRoomsList === 'function') {
                        global.fetchOnlineRoomsList();
                    }
                }
            } else if (ev === 'session_expired') {
                if (typeof global.showToast === 'function') {
                    global.showToast('XMETA 联机凭证已过期，已自动回退至兼容通道，可随时重新授权', 4500);
                }
            }
        });
    }

    const MultiplayerTransport = {
        STATE_CODE,
        PRESENCE_CODE,
        getMode,
        getModeLabel,
        isXMetaReady,
        isSupabaseHealthy,
        setSupabaseLobbyStatus,
        setSupabaseRoomStatus,
        registerUserUidMapping,
        getUidByUsername,
        getPlayerByUid,
        publishPresence,
        fetchXMetaOnlinePlayers,
        sendXMetaInvite,
        sendXMetaInviteResponse,
        sendXMetaMutualResolve,
        startInboxPolling,
        stopInboxPolling,
        publishHostRoom,
        closeHostRoom,
        fetchXMetaRooms,
        findXMetaRoomByCode,
        guestHandshakeJoin,
        pushDuelState,
        sendXMetaChatMessage,
        startRoomSync,
        stopRoomSync,
        updateRoomPeerUid,
        bumpRuleVersion,
        bumpStartSeq,
        bumpBackToRoomSeq,
        resetBattleSyncCounters,
        markPeerAlive,
        triggerPeerDisconnectGrace,
        clearReconnectGrace,
        onModeChange,
        notifyModeChange
    };

    global.MultiplayerTransport = MultiplayerTransport;
})(typeof window !== 'undefined' ? window : globalThis);
