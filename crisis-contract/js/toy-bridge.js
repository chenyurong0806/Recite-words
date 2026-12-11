/**
 * 危机合约：溯迹行动 - B站 Toy SDK、云端排行榜、手机端自动横屏与本地持久化桥接层
 * 兼容：B站 App / Web Toy、词迹 Electron 桌面端、手机浏览器 / PWA、静态 Web 站点、本地 file:// 打开。
 */
(function (global) {
  'use strict';

  const RECORD_KEY = 'crisis_trace_records_v1';
  const LOADOUT_KEY = 'crisis_trace_last_loadout_v1';
  const CLOUD_PROFILE_KEY = 'crisis_trace_profile_v1';
  const CLOUD_RANK_CACHE_KEY = 'crisis_trace_rank_cache_v1';
  const SENT_SCORE_KEY = 'crisis_trace_submitted_score_v1';
  const LOCAL_RANK_CACHE_KEY = 'crisis_trace_lb_cache_v1';
  const LOCAL_THIRD_RANK_CACHE_KEY = 'crisis_trace_lb_third_cache_v1';
  const BILI_LINK_KEY = 'crisis_trace_bili_link_v1';
  const RECITE_SESSION_KEY = 'crisis_trace_recite_session_v1';
  const PENDING_SYNC_KEY = 'crisis_trace_pending_sync_v1';

  // 词迹主站 Supabase 连接配置（用于跨 Toy 账号同步、第三方全端排行榜与活动中心实时战绩）
  const SUPABASE_URL = 'https://mamubvgmcetepllznifl.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_HEeNPSqD75cWlnmZjcVHKA_Pw-OdL_A';
  const RECITE_PASSWORD_SALT = '_vocab_pk_salt_2026';

  // 词迹主站 Toy slug（用于独立 Toy 部署后通过 toy.navigate 跳回词迹主站）
  const RECITE_WORDS_TOY_SLUG = 'cyr';
  // 危机合约作为独立 Toy 运行时拥有独立榜单；同时保留 board 2 兼容主站同包模式
  const CRISIS_BOARD_ID = 2;
  const MAX_SCORE_CAP = 940;
  const RANK_CACHE_TTL_MS = 60 * 1000;

  const DEFAULT_RECORD = {
    bestScore: 0,
    bestRank: 'F',
    bestActiveIds: [],
    bestAt: 0,
    clearedCount: 0,
    totalRuns: 0,
    history: []
  };

  let _isToyReady = false;
  let _toyUser = null;
  let _biliLinked = false;
  let _reciteSession = null; // { username, avatarUrl, sessionToken, linkedAt }
  let _pendingSync = false;
  let _toyContainerState = null;
  let _toyContainerListenerBound = false;
  let _toyLandscapeRequested = false;
  let _canToyNavigate = null;
  let _canCloseBrowser = null;
  let _launchExtra = null;
  let _cachedRecord = null;
  let _cachedRankList = null;
  let _cachedMyRank = null;
  let _rankFetchedAt = 0;
  let _cachedThirdRankList = null;
  let _cachedThirdMyRank = null;
  let _thirdRankTotal = 0;
  let _thirdRankFetchedAt = 0;
  let _rateLimitUntil = 0;
  let _backoffStep = 0;
  let _layoutDebounce = null;

  function utf8Bytes(str) {
    const s = String(str == null ? '' : str);
    try {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
    } catch (_) {}
    return unescape(encodeURIComponent(s)).length;
  }

  function loadLocalRecord() {
    try {
      const raw = localStorage.getItem(RECORD_KEY);
      if (!raw) return { ...DEFAULT_RECORD, history: [], bestActiveIds: [] };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_RECORD,
        ...parsed,
        bestActiveIds: Array.isArray(parsed.bestActiveIds) ? parsed.bestActiveIds : [],
        history: Array.isArray(parsed.history) ? parsed.history : []
      };
    } catch (_) {
      return { ...DEFAULT_RECORD, history: [], bestActiveIds: [] };
    }
  }

  function saveLocalRecord(rec) {
    _cachedRecord = rec;
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(rec));
    } catch (_) {}
  }

  function saveLastLoadout(ids) {
    try {
      localStorage.setItem(LOADOUT_KEY, JSON.stringify(Array.isArray(ids) ? ids : []));
    } catch (_) {}
  }

  function loadLastLoadout() {
    try {
      const raw = localStorage.getItem(LOADOUT_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function loadLocalRankCache() {
    try {
      const raw = localStorage.getItem(LOCAL_RANK_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.list)) return parsed;
    } catch (_) {}
    return null;
  }

  function saveLocalRankCache(list, myRank) {
    try {
      localStorage.setItem(LOCAL_RANK_CACHE_KEY, JSON.stringify({
        list: Array.isArray(list) ? list.slice(0, 30) : [],
        myRank: myRank || null,
        updatedAt: Date.now()
      }));
    } catch (_) {}
  }

  function buildCompactCloudProfile(rec) {
    // 严格遵守 Toy 云存储单 key 值 <= 1024 UTF-8 字节限制
    const base = {
      v: 2,
      bestScore: Number(rec.bestScore) || 0,
      bestRank: String(rec.bestRank || 'F').slice(0, 8),
      bestAt: Number(rec.bestAt) || 0,
      clearedCount: Number(rec.clearedCount) || 0,
      totalRuns: Number(rec.totalRuns) || 0,
      bestActiveIds: Array.isArray(rec.bestActiveIds) ? rec.bestActiveIds.slice(0, 40) : []
    };
    let str = JSON.stringify(base);
    if (utf8Bytes(str) > 1000) {
      delete base.bestActiveIds;
      str = JSON.stringify(base);
    }
    return str;
  }

  function buildCompactCloudRankSnapshot(list, myRank) {
    // 将前 10 名排行榜快照压缩后存入 Toy 云存储（<= 1024B）作为兜底缓存
    const compactList = (Array.isArray(list) ? list : []).slice(0, 10).map((item, idx) => ({
      r: Number(item.rank) || (idx + 1),
      n: String(item.nickname || '指挥官').slice(0, 14),
      s: Number(item.score) || 0
    }));
    const payload = {
      t: Date.now(),
      m: myRank ? { r: Number(myRank.rank) || 0, s: Number(myRank.score) || 0, k: Boolean(myRank.ranked) } : null,
      l: compactList
    };
    let str = JSON.stringify(payload);
    while (utf8Bytes(str) > 1000 && payload.l.length > 0) {
      payload.l.pop();
      str = JSON.stringify(payload);
    }
    return str;
  }

  function parseCloudRankSnapshot(raw) {
    try {
      const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!obj || !Array.isArray(obj.l)) return null;
      const list = obj.l.map((item, idx) => ({
        rank: Number(item.r) || (idx + 1),
        nickname: String(item.n || '指挥官'),
        score: Number(item.s) || 0
      }));
      const myRank = obj.m ? {
        ranked: Boolean(obj.m.k),
        rank: Number(obj.m.r) || 0,
        score: Number(obj.m.s) || 0
      } : null;
      return { list, myRank, updatedAt: Number(obj.t) || 0 };
    } catch (_) {
      return null;
    }
  }

  function mergeRecords(localRec, cloudRec) {
    if (!cloudRec || typeof cloudRec !== 'object') return localRec;
    const useCloudBest = (Number(cloudRec.bestScore) || 0) > (Number(localRec.bestScore) || 0);
    const mergedHistoryMap = new Map();
    [...(localRec.history || []), ...(Array.isArray(cloudRec.history) ? cloudRec.history : [])].forEach(item => {
      if (item && item.finishedAt) {
        mergedHistoryMap.set(item.finishedAt, item);
      }
    });
    const history = Array.from(mergedHistoryMap.values())
      .sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0))
      .slice(0, 20);

    return {
      bestScore: useCloudBest ? (Number(cloudRec.bestScore) || 0) : (Number(localRec.bestScore) || 0),
      bestRank: useCloudBest ? (cloudRec.bestRank || 'F') : localRec.bestRank,
      bestActiveIds: useCloudBest
        ? (Array.isArray(cloudRec.bestActiveIds) ? cloudRec.bestActiveIds : localRec.bestActiveIds)
        : localRec.bestActiveIds,
      bestAt: useCloudBest ? (Number(cloudRec.bestAt) || 0) : (Number(localRec.bestAt) || 0),
      clearedCount: Math.max(Number(localRec.clearedCount) || 0, Number(cloudRec.clearedCount) || 0),
      totalRuns: Math.max(Number(localRec.totalRuns) || 0, Number(cloudRec.totalRuns) || 0),
      history
    };
  }

  function handleToyRateLimit(err) {
    const isRL = Boolean(err && err.type === 'http_error' && Number(err.code) === 307044);
    if (isRL) {
      const delay = Math.min(30000, 3000 * Math.pow(2, _backoffStep));
      _backoffStep = Math.min(4, _backoffStep + 1);
      _rateLimitUntil = Date.now() + delay;
    }
    return isRL;
  }

  /* ==========================================================================
     手机端自动横屏引擎（三层渐进式：Toy 容器原生横屏 → Screen Orientation → CSS 90° 横屏）
     ========================================================================== */
  function isMobileDevice() {
    if (typeof window === 'undefined') return false;
    if (_toyContainerState && _toyContainerState.deviceType) {
      if (_toyContainerState.deviceType === 'desktop') return false;
      if (_toyContainerState.deviceType === 'phone') return true;
    }
    const ua = navigator.userAgent || '';
    const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const isMobileUa = /Android|iPhone|iPod|Mobile|HarmonyOS|MicroMessenger|BiliApp/i.test(ua);
    const minSide = Math.min(window.innerWidth || 0, window.innerHeight || 0);
    return (isCoarse || isMobileUa) && minSide > 0 && minSide <= 640;
  }

  function isForceLandscape() {
    return typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-force-landscape') === 'true';
  }

  function emitLayoutChange() {
    if (typeof window === 'undefined') return;
    if (_layoutDebounce) clearTimeout(_layoutDebounce);
    _layoutDebounce = setTimeout(() => {
      _layoutDebounce = null;
      try {
        window.dispatchEvent(new CustomEvent('crisis-layout-change', {
          detail: {
            mobile: isMobileDevice(),
            forceLandscape: isForceLandscape(),
            width: window.innerWidth,
            height: window.innerHeight
          }
        }));
      } catch (_) {}
    }, 60);
  }

  function syncViewportOrientation() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const root = document.documentElement;
    const mobile = isMobileDevice();
    const isPortrait = window.innerWidth < window.innerHeight;
    const shouldForce = mobile && isPortrait;

    root.classList.toggle('is-mobile-device', mobile);
    if (shouldForce) {
      root.setAttribute('data-force-landscape', 'true');
    } else {
      root.removeAttribute('data-force-landscape');
    }

    const rotateBtn = document.getElementById('btn-request-fullscreen-landscape');
    if (rotateBtn) {
      const canTryNative = Boolean(
        (document.documentElement && typeof document.documentElement.requestFullscreen === 'function') ||
        (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.lock === 'function')
      );
      rotateBtn.hidden = !(shouldForce && canTryNative && !root.classList.contains('toy-app-container'));
    }

    emitLayoutChange();
  }

  async function tryNativeWebLandscape(withFullscreen = false) {
    if (!isMobileDevice()) return false;
    let locked = false;
    try {
      if (withFullscreen && document.documentElement && typeof document.documentElement.requestFullscreen === 'function') {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        }
      }
      if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
        locked = true;
      }
    } catch (_) {
      locked = false;
    }
    syncViewportOrientation();
    return locked;
  }

  function applySafeArea(state) {
    if (!state || typeof state !== 'object' || typeof document === 'undefined') return;
    const root = document.documentElement;
    const sa = state.safeArea || {};
    const top = Math.max(0, Math.round(Number(sa.top) || 0));
    const right = Math.max(0, Math.round(Number(sa.right) || 0));
    const bottom = Math.max(0, Math.round(Number(sa.bottom) || 0));
    const left = Math.max(0, Math.round(Number(sa.left) || 0));

    const vp = state.viewport || null;
    const isImmersive = Boolean(state.immersive) || top > 0 || bottom > 0;
    const isLandscape = state.orientation === 'landscape' ||
      Boolean(vp && Number(vp.width) > 0 && Number(vp.height) > 0 && Number(vp.width) > Number(vp.height));

    _toyContainerState = {
      deviceType: state.deviceType || 'unknown',
      orientation: state.orientation || (isLandscape ? 'landscape' : 'portrait'),
      immersive: isImmersive,
      viewport: vp,
      safeArea: { top, right, bottom, left }
    };

    root.classList.add('toy-app-container');
    root.classList.toggle('toy-app-immersive', isImmersive);
    root.classList.toggle('toy-app-landscape', isLandscape);

    root.style.setProperty('--toy-safe-top', `${top}px`);
    root.style.setProperty('--toy-safe-bottom', `${bottom}px`);
    root.style.setProperty('--toy-safe-left', `${left}px`);
    root.style.setProperty('--toy-safe-right', `${right}px`);

    if (isImmersive) {
      // 横屏沉浸态下 B 站胶囊按钮位于右上角，已通过右侧预留宽度避让，顶栏不再叠加整条安全区顶边距以免浪费 ~48px 纵深
      root.style.setProperty('--toy-header-safe-top', isLandscape ? '0px' : `${top}px`);
      root.style.setProperty('--toy-top-capsule-gap', isLandscape ? '0px' : '44px');
      root.style.setProperty('--toy-top-right-capsule-gap', isLandscape ? '108px' : '0px');
    } else {
      root.style.setProperty('--toy-header-safe-top', `${top}px`);
      root.style.setProperty('--toy-top-capsule-gap', '0px');
      root.style.setProperty('--toy-top-right-capsule-gap', '0px');
    }

    syncViewportOrientation();
  }

  async function requestToyLandscapeMode() {
    if (_toyLandscapeRequested) return;
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.setContainerMode !== 'function') return;
    try {
      const hasIsSupport = typeof window.toy.isSupport === 'function';
      const [supMode, canListen, canGet] = await Promise.all([
        hasIsSupport ? window.toy.isSupport('setContainerMode').catch(() => false) : Promise.resolve(true),
        typeof window.toy.onContainerChange === 'function'
          ? (hasIsSupport ? window.toy.isSupport('onContainerChange').catch(() => false) : Promise.resolve(true))
          : Promise.resolve(false),
        typeof window.toy.getContainerState === 'function'
          ? (hasIsSupport ? window.toy.isSupport('getContainerState').catch(() => false) : Promise.resolve(true))
          : Promise.resolve(false)
      ]);
      if (!supMode) return;

      if (!_toyContainerListenerBound && canListen) {
        _toyContainerListenerBound = true;
        window.toy.onContainerChange((st) => applySafeArea(st));
      }

      if (canGet) {
        const st = await Promise.race([
          window.toy.getContainerState().catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 260))
        ]);
        if (st) applySafeArea(st);
      }

      if (_toyContainerState && _toyContainerState.deviceType === 'desktop') return;
      if (!isMobileDevice() && (!_toyContainerState || _toyContainerState.deviceType !== 'phone')) return;

      _toyLandscapeRequested = true;
      await Promise.race([
        window.toy.setContainerMode({ orientation: 'landscape', immersive: true }).catch(() => {}),
        new Promise((r) => setTimeout(r, 320))
      ]);
    } catch (_) {}
  }

  async function restoreOrientationBeforeExit() {
    if (typeof window !== 'undefined' && window.toy && typeof window.toy.setContainerMode === 'function') {
      try {
        if (!_toyContainerState || _toyContainerState.deviceType !== 'desktop') {
          const sup = typeof window.toy.isSupport === 'function'
            ? await window.toy.isSupport('setContainerMode').catch(() => false)
            : true;
          if (sup) {
            await window.toy.setContainerMode({ orientation: 'portrait', immersive: false }).catch(() => {});
          }
        }
      } catch (_) {}
    }
    try {
      if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.unlock === 'function') {
        screen.orientation.unlock();
      }
      if (typeof document !== 'undefined' && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen().catch(() => {});
      }
    } catch (_) {}
  }

  function setupOrientationWatchers() {
    if (typeof window === 'undefined') return;
    syncViewportOrientation();
    window.addEventListener('resize', syncViewportOrientation, { passive: true });
    window.addEventListener('orientationchange', () => {
      setTimeout(syncViewportOrientation, 80);
    }, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewportOrientation, { passive: true });
    }
    window.addEventListener('toy-sdk-ready', () => {
      requestToyLandscapeMode();
      refreshToyNavigationSupport();
    });
  }

  async function refreshToyNavigationSupport() {
    if (typeof window === 'undefined' || !window.toy) return;
    if (typeof window.toy.isSupport === 'function') {
      try {
        const [canNav, canClose] = await Promise.all([
          window.toy.isSupport('navigate').catch(() => false),
          window.toy.isSupport('closeBrowser').catch(() => false)
        ]);
        _canToyNavigate = Boolean(canNav);
        _canCloseBrowser = Boolean(canClose);
      } catch (_) {}
    } else {
      _canToyNavigate = typeof window.toy.navigate === 'function';
      _canCloseBrowser = typeof window.toy.closeBrowser === 'function';
    }
  }

  /* ==========================================================================
     Supabase PostgREST RPC 客户端 & 双轨账号状态管理（B站账号 + 词迹账号）
     ========================================================================== */
  async function hashRecitePassword(str) {
    if (!str) return '';
    try {
      if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        const enc = new TextEncoder();
        const data = enc.encode(String(str) + RECITE_PASSWORD_SALT);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    try {
      return 'h_' + btoa(encodeURIComponent(String(str)));
    } catch (_) {
      return '';
    }
  }

  async function supabaseRpc(fnName, params = {}, timeoutMs = 8000) {
    if (typeof fetch !== 'function') {
      throw new Error('当前环境不支持网络请求');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('当前处于离线状态');
    }
    const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(params || {}),
        signal: controller ? controller.signal : undefined
      });
      const text = await resp.text();
      let payload = null;
      try { payload = text ? JSON.parse(text) : null; } catch (_) { payload = text; }
      if (!resp.ok) {
        const msg = (payload && typeof payload === 'object' && (payload.message || payload.error || payload.hint))
          ? (payload.message || payload.error || payload.hint)
          : `云端服务异常 (${resp.status})`;
        const err = new Error(msg);
        err.status = resp.status;
        throw err;
      }
      return payload;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('网络请求超时，请稍后重试');
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function loadBiliLinkState() {
    try {
      const raw = localStorage.getItem(BILI_LINK_KEY);
      if (!raw) return { linked: false, profile: null };
      const obj = JSON.parse(raw);
      return {
        linked: Boolean(obj && obj.linked),
        profile: (obj && obj.profile && typeof obj.profile === 'object') ? obj.profile : null
      };
    } catch (_) {
      return { linked: false, profile: null };
    }
  }

  function saveBiliLinkState(linked, profile) {
    _biliLinked = Boolean(linked);
    _toyUser = linked ? (profile || _toyUser) : null;
    try {
      if (linked) {
        localStorage.setItem(BILI_LINK_KEY, JSON.stringify({
          linked: true,
          profile: _toyUser ? {
            nickname: _toyUser.nickname || _toyUser.uname || 'B站指挥官',
            avatar: _toyUser.avatar || ''
          } : null,
          linkedAt: Date.now()
        }));
      } else {
        localStorage.removeItem(BILI_LINK_KEY);
      }
    } catch (_) {}
  }

  function loadReciteSession() {
    try {
      const raw = localStorage.getItem(RECITE_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.username && parsed.sessionToken) return parsed;
    } catch (_) {}
    return null;
  }

  function saveReciteSession(session) {
    _reciteSession = session || null;
    try {
      if (session && session.username && session.sessionToken) {
        localStorage.setItem(RECITE_SESSION_KEY, JSON.stringify({
          username: session.username,
          avatarUrl: session.avatarUrl || '',
          sessionToken: session.sessionToken,
          linkedAt: session.linkedAt || Date.now()
        }));
      } else {
        localStorage.removeItem(RECITE_SESSION_KEY);
      }
    } catch (_) {}
  }

  function loadPendingSyncFlag() {
    try {
      return localStorage.getItem(PENDING_SYNC_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setPendingSyncFlag(flag) {
    _pendingSync = Boolean(flag);
    try {
      if (_pendingSync) localStorage.setItem(PENDING_SYNC_KEY, '1');
      else localStorage.removeItem(PENDING_SYNC_KEY);
    } catch (_) {}
  }

  function loadThirdRankCache() {
    try {
      const raw = localStorage.getItem(LOCAL_THIRD_RANK_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.list)) return parsed;
    } catch (_) {}
    return null;
  }

  function saveThirdRankCache(list, myRank, total) {
    try {
      localStorage.setItem(LOCAL_THIRD_RANK_CACHE_KEY, JSON.stringify({
        list: Array.isArray(list) ? list.slice(0, 50) : [],
        myRank: myRank || null,
        total: Number(total) || 0,
        updatedAt: Date.now()
      }));
    } catch (_) {}
  }

  function emitAuthChange() {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new CustomEvent('crisis-auth-change', {
        detail: getAuthState()
      }));
    } catch (_) {}
  }

  function hasBiliAccount() {
    return Boolean(_biliLinked && _toyUser);
  }

  function hasReciteAccount() {
    return Boolean(_reciteSession && _reciteSession.username && _reciteSession.sessionToken);
  }

  function isGuest() {
    return !hasBiliAccount() && !hasReciteAccount();
  }

  function getAuthState() {
    const hasBili = hasBiliAccount();
    const hasRecite = hasReciteAccount();
    const biliName = hasBili ? (_toyUser.nickname || _toyUser.uname || 'B站指挥官') : '';
    const reciteName = hasRecite ? _reciteSession.username : '';
    let displayName = '游客';
    if (hasRecite && hasBili) displayName = reciteName;
    else if (hasRecite) displayName = reciteName;
    else if (hasBili) displayName = biliName;

    return {
      isGuest: !hasBili && !hasRecite,
      hasBili,
      hasRecite,
      bili: hasBili ? { nickname: biliName, avatar: _toyUser.avatar || '' } : null,
      recite: hasRecite ? { username: reciteName, avatarUrl: _reciteSession.avatarUrl || '' } : null,
      displayName,
      pendingSync: _pendingSync,
      canSyncOfficial: hasBili,
      canSyncThirdParty: hasRecite,
      isToyEnv: _isToyReady || isToyHostEnvironment()
    };
  }

  function stripSyncTokenFromUrl() {
    try {
      if (typeof window === 'undefined' || !window.history || typeof window.history.replaceState !== 'function') return;
      const url = new URL(window.location.href);
      if (url.searchParams.has('syncToken')) {
        url.searchParams.delete('syncToken');
        window.history.replaceState({}, '', url.toString());
      }
    } catch (_) {}
  }

  async function pullToyCloudProfileIfLinked() {
    if (!hasBiliAccount() || typeof window === 'undefined' || !window.toy) return;
    try {
      const canCloud = typeof window.toy.isSupport === 'function'
        ? await window.toy.isSupport('getCloudStorage').catch(() => false)
        : false;
      if (!canCloud || typeof window.toy.getCloudStorage !== 'function') return;
      _isToyReady = true;
      const cloudData = await window.toy.getCloudStorage([CLOUD_PROFILE_KEY, CLOUD_RANK_CACHE_KEY]).catch(() => null);
      if (cloudData && cloudData[CLOUD_PROFILE_KEY]) {
        const parsed = typeof cloudData[CLOUD_PROFILE_KEY] === 'string'
          ? JSON.parse(cloudData[CLOUD_PROFILE_KEY])
          : cloudData[CLOUD_PROFILE_KEY];
        const merged = mergeRecords(getRecord(), parsed);
        saveLocalRecord(merged);
      }
      if (cloudData && cloudData[CLOUD_RANK_CACHE_KEY]) {
        const snap = parseCloudRankSnapshot(cloudData[CLOUD_RANK_CACHE_KEY]);
        if (snap && snap.list.length > 0 && (!_cachedRankList || _cachedRankList.length === 0)) {
          _cachedRankList = snap.list;
          _cachedMyRank = snap.myRank;
          saveLocalRankCache(snap.list, snap.myRank);
        }
      }
    } catch (_) {}
  }

  async function syncToOfficialChannel(rec, scoreToSubmit = 0) {
    if (!hasBiliAccount()) return { cloudSynced: false, rankSubmitted: false };
    if (typeof window === 'undefined' || !window.toy || Date.now() < _rateLimitUntil) {
      return { cloudSynced: false, rankSubmitted: false };
    }
    let cloudSynced = false;
    let rankSubmitted = false;
    try {
      const canSetCloud = typeof window.toy.isSupport === 'function'
        ? await window.toy.isSupport('setCloudStorage').catch(() => false)
        : false;
      if (canSetCloud && typeof window.toy.setCloudStorage === 'function') {
        const compactProfile = buildCompactCloudProfile(rec);
        await window.toy.setCloudStorage({ [CLOUD_PROFILE_KEY]: compactProfile }).then(() => {
          cloudSynced = true;
        }).catch((err) => {
          handleToyRateLimit(err);
        });
      }
      const targetScore = Math.max(Number(scoreToSubmit) || 0, Number(rec.bestScore) || 0);
      if (targetScore > 0) {
        let lastSent = 0;
        try { lastSent = Number(localStorage.getItem(SENT_SCORE_KEY)) || 0; } catch (_) {}
        if (targetScore > lastSent) {
          const canRank = typeof window.toy.isSupport === 'function'
            ? await window.toy.isSupport('submitScore').catch(() => false)
            : false;
          if (canRank && typeof window.toy.submitScore === 'function') {
            await window.toy.submitScore({ board: CRISIS_BOARD_ID, score: targetScore });
            _backoffStep = 0;
            rankSubmitted = true;
            _rankFetchedAt = 0;
            try { localStorage.setItem(SENT_SCORE_KEY, String(targetScore)); } catch (_) {}
          }
        }
      }
    } catch (err) {
      handleToyRateLimit(err);
    }
    return { cloudSynced, rankSubmitted };
  }

  async function syncToReciteCloud(rec, opts = {}) {
    if (!hasReciteAccount()) return { synced: false, rankSubmitted: false };
    try {
      const victory = opts.victory != null ? Boolean(opts.victory) : (Number(rec.bestScore) > 0 || Number(rec.clearedCount) > 0);
      const score = opts.score != null ? Number(opts.score) : (Number(rec.bestScore) || 0);
      const rankCode = opts.rankCode || rec.bestRank || 'F';
      const activeIds = Array.isArray(opts.activeIds) ? opts.activeIds : (Array.isArray(rec.bestActiveIds) ? rec.bestActiveIds : []);
      const res = await supabaseRpc('submit_crisis_contract_run', {
        p_session_token: _reciteSession.sessionToken,
        p_victory: victory,
        p_crisis_score: Math.max(0, Math.round(score)),
        p_best_rank: String(rankCode).slice(0, 8),
        p_active_ids: activeIds.slice(0, 40),
        p_max_score_cap: MAX_SCORE_CAP,
        p_cleared_count: Number(rec.clearedCount) || 0,
        p_total_runs: Number(rec.totalRuns) || 0
      });
      if (res && res.status === 'expired') {
        saveReciteSession(null);
        emitAuthChange();
        return { synced: false, expired: true, message: res.message || '词迹登录态已过期，请重新关联' };
      }
      if (res && res.status === 'ok') {
        if (res.record) {
          const merged = mergeRecords(getRecord(), res.record);
          saveLocalRecord(merged);
        }
        _thirdRankFetchedAt = 0;
        return {
          synced: true,
          rankSubmitted: Boolean(victory && score > 0),
          myRank: Number(res.my_rank) || 0,
          isNewBest: Boolean(res.is_new_best)
        };
      }
      return { synced: false, message: (res && res.message) || '云端同步未完成' };
    } catch (err) {
      console.warn('[CrisisBridge] syncToReciteCloud error:', err);
      return { synced: false, message: (err && err.message) || '网络异常' };
    }
  }

  async function syncPendingRecordsAfterAuth() {
    if (isGuest()) return { synced: false };
    const rec = getRecord();
    const shouldPush = _pendingSync || rec.bestScore > 0 || rec.totalRuns > 0;
    if (!shouldPush) return { synced: false };

    const [offRes, thirdRes] = await Promise.all([
      hasBiliAccount() ? syncToOfficialChannel(rec, rec.bestScore) : Promise.resolve({ cloudSynced: false, rankSubmitted: false }),
      hasReciteAccount() ? syncToReciteCloud(rec, {
        victory: rec.bestScore > 0 || rec.clearedCount > 0,
        score: rec.bestScore,
        rankCode: rec.bestRank,
        activeIds: rec.bestActiveIds
      }) : Promise.resolve({ synced: false, rankSubmitted: false })
    ]);

    const anySynced = Boolean(offRes.cloudSynced || offRes.rankSubmitted || thirdRes.synced);
    if (anySynced) {
      setPendingSyncFlag(false);
    }
    emitAuthChange();
    return {
      synced: anySynced,
      official: offRes,
      thirdParty: thirdRes
    };
  }

  async function linkBiliAccount() {
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.getUserProfile !== 'function') {
      return { ok: false, message: '请在 B 站 App 或 B 站 Toy 网页中关联 B 站账号' };
    }
    try {
      if (typeof window.toy.isSupport === 'function') {
        const sup = await window.toy.isSupport('getUserProfile').catch(() => false);
        if (!sup) {
          return { ok: false, message: '当前环境暂不支持读取 B 站账号资料' };
        }
      }
      const profile = await window.toy.getUserProfile();
      if (!profile || (!profile.nickname && !profile.uname)) {
        return { ok: false, message: '未获取到 B 站用户资料或已取消授权' };
      }
      _isToyReady = true;
      saveBiliLinkState(true, profile);
      await pullToyCloudProfileIfLinked();
      const syncRes = await syncPendingRecordsAfterAuth();
      emitAuthChange();
      return { ok: true, profile: getAuthState().bili, syncRes };
    } catch (err) {
      const msg = (err && err.message) ? err.message : '关联 B 站账号失败，请确认已在 B 站登录';
      return { ok: false, message: msg };
    }
  }

  function unlinkBiliAccount() {
    saveBiliLinkState(false, null);
    emitAuthChange();
  }

  async function loginReciteAccount(username, password) {
    const cleanName = String(username || '').trim();
    const cleanPwd = String(password || '').trim();
    if (!cleanName) return { ok: false, message: '请输入词迹用户名' };
    if (!cleanPwd) return { ok: false, message: '请输入词迹账号密码' };
    try {
      const pwdHash = await hashRecitePassword(cleanPwd);
      const res = await supabaseRpc('crisis_login_recite_account', {
        p_username: cleanName,
        p_password_hash: pwdHash
      });
      if (!res || res.status !== 'ok' || !res.session_token) {
        return { ok: false, message: (res && res.message) || '词迹用户名或密码错误' };
      }
      saveReciteSession({
        username: res.username,
        avatarUrl: res.avatar_url || '',
        sessionToken: res.session_token,
        linkedAt: Date.now()
      });
      if (res.record) {
        const merged = mergeRecords(getRecord(), res.record);
        saveLocalRecord(merged);
      }
      const syncRes = await syncPendingRecordsAfterAuth();
      emitAuthChange();
      return { ok: true, account: getAuthState().recite, syncRes };
    } catch (err) {
      return { ok: false, message: (err && err.message) || '登录失败，请检查网络连接' };
    }
  }

  function unlinkReciteAccount() {
    saveReciteSession(null);
    _thirdRankFetchedAt = 0;
    emitAuthChange();
  }

  async function init() {
    _cachedRecord = loadLocalRecord();
    _pendingSync = loadPendingSyncFlag();

    const localLb = loadLocalRankCache();
    if (localLb) {
      _cachedRankList = localLb.list;
      _cachedMyRank = localLb.myRank;
    }
    const localThirdLb = loadThirdRankCache();
    if (localThirdLb) {
      _cachedThirdRankList = localThirdLb.list;
      _cachedThirdMyRank = localThirdLb.myRank;
      _thirdRankTotal = localThirdLb.total || 0;
    }

    const savedBili = loadBiliLinkState();
    _biliLinked = savedBili.linked;
    if (savedBili.linked && savedBili.profile) {
      _toyUser = savedBili.profile;
    }
    _reciteSession = loadReciteSession();

    setupOrientationWatchers();

    if (isMobileDevice()) {
      tryNativeWebLandscape(false).catch(() => {});
    }

    // 1. 检查主站跨 Toy 透传的一次性 syncToken（同时兼容 URL query 与 Toy getLaunchOptions().extra）
    let handoffToken = '';
    try {
      const params = new URLSearchParams(window.location.search || '');
      handoffToken = String(params.get('syncToken') || '').trim();
    } catch (_) {}

    const launchOptsPromise = (typeof window !== 'undefined' && window.toy && typeof window.toy.getLaunchOptions === 'function')
      ? Promise.race([
          Promise.resolve(window.toy.getLaunchOptions()).catch(() => null),
          new Promise(resolve => setTimeout(() => resolve(null), 260))
        ])
      : Promise.resolve(null);

    // 关键路径：与 launchOptions 并行完成容器横屏/安全区与基础能力探测，不阻塞首屏等待远端 RPC
    const criticalToyLayoutPromise = (typeof window !== 'undefined' && window.toy)
      ? Promise.allSettled([
          requestToyLandscapeMode(),
          refreshToyNavigationSupport()
        ])
      : Promise.resolve();

    const [launchOpts] = await Promise.all([launchOptsPromise, criticalToyLayoutPromise]);
    const extra = (launchOpts && (launchOpts.extra || launchOpts.query || launchOpts)) || null;
    if (extra && typeof extra === 'object') {
      _launchExtra = extra;
      if (!handoffToken && extra.syncToken) {
        handoffToken = String(extra.syncToken).trim();
      }
    }

    // 2. 后台非阻塞同步：词迹账号 handoff/session 校验 与 Toy 云端档案拉取在首屏放行后静默完成并触发 crisis-auth-change
    const reciteBgSync = (async () => {
      try {
        if (handoffToken) {
          stripSyncTokenFromUrl();
          const res = await supabaseRpc('exchange_crisis_handoff_token', { p_token: handoffToken });
          if (res && res.status === 'ok' && res.session_token) {
            saveReciteSession({
              username: res.username,
              avatarUrl: res.avatar_url || '',
              sessionToken: res.session_token,
              linkedAt: Date.now()
            });
            if (res.record) {
              saveLocalRecord(mergeRecords(getRecord(), res.record));
            }
            if (_pendingSync || getRecord().bestScore > 0) {
              syncPendingRecordsAfterAuth().catch(() => {});
            }
            emitAuthChange();
            return;
          }
        }
        if (_reciteSession && _reciteSession.sessionToken) {
          const ver = await supabaseRpc('crisis_verify_session', { p_session_token: _reciteSession.sessionToken });
          if (ver && ver.status === 'ok') {
            saveReciteSession({
              username: ver.username,
              avatarUrl: ver.avatar_url || _reciteSession.avatarUrl || '',
              sessionToken: _reciteSession.sessionToken,
              linkedAt: _reciteSession.linkedAt || Date.now()
            });
            if (ver.record) {
              saveLocalRecord(mergeRecords(getRecord(), ver.record));
            }
            emitAuthChange();
          } else if (ver && (ver.status === 'expired' || ver.status === 'invalid_session' || ver.status === 'invalid_user')) {
            saveReciteSession(null);
            emitAuthChange();
          }
        }
      } catch (_) {
        // 离线或弱网时保留本地缓存会话
      }
    })();

    const toyBgSync = (async () => {
      if (typeof window === 'undefined' || !window.toy || typeof window.toy.isSupport !== 'function') return;
      try {
        const [canCloud, canUser] = await Promise.all([
          window.toy.isSupport('getCloudStorage').catch(() => false),
          _biliLinked ? window.toy.isSupport('getUserProfile').catch(() => false) : Promise.resolve(false)
        ]);
        if (canCloud) _isToyReady = true;
        if (_biliLinked && canUser && typeof window.toy.getUserProfile === 'function') {
          const profile = await window.toy.getUserProfile().catch(() => null);
          if (profile && (profile.nickname || profile.uname)) {
            saveBiliLinkState(true, profile);
            await pullToyCloudProfileIfLinked();
            emitAuthChange();
          }
        }
      } catch (_) {
        // 独立 Web / 本地打开时静默降级
      }
    })();

    // 不阻塞首屏进入：后台同步完成后自动刷新顶栏/榜单状态
    Promise.allSettled([reciteBgSync, toyBgSync]).catch(() => {});

    emitAuthChange();
    return {
      isToy: _isToyReady || isToyHostEnvironment(),
      user: _toyUser,
      auth: getAuthState(),
      record: getRecord()
    };
  }

  function getRecord() {
    if (!_cachedRecord) _cachedRecord = loadLocalRecord();
    return _cachedRecord;
  }

  async function recordRun(summary) {
    const rec = getRecord();
    const isNewBest = summary.victory && summary.crisisScore > rec.bestScore;
    rec.totalRuns = (Number(rec.totalRuns) || 0) + 1;
    if (summary.victory) {
      rec.clearedCount = (Number(rec.clearedCount) || 0) + 1;
    }
    if (isNewBest) {
      rec.bestScore = summary.crisisScore;
      rec.bestRank = summary.rank.code;
      rec.bestActiveIds = summary.activeIds.slice();
      rec.bestAt = summary.finishedAt;
    }

    rec.history.unshift({
      victory: summary.victory,
      crisisScore: summary.crisisScore,
      attemptedScore: summary.attemptedScore,
      rankCode: summary.rank.code,
      domainLabel: summary.domainLabel,
      contractCount: summary.activeIds.length,
      activeIds: summary.activeIds.slice(),
      accuracy: summary.accuracy,
      maxCombo: summary.maxCombo,
      elapsedMs: summary.elapsedMs,
      hp: summary.hp,
      maxHp: summary.maxHp,
      endReason: summary.endReason,
      finishedAt: summary.finishedAt
    });
    rec.history = rec.history.slice(0, 20);
    saveLocalRecord(rec);

    // 游客状态可完整游玩并暂存本机，但结算后必须关联 B站账号或词迹账号才能同步云端与上榜
    if (isGuest()) {
      if (summary.victory && summary.crisisScore > 0) {
        setPendingSyncFlag(true);
      }
      emitAuthChange();
      return {
        record: rec,
        isNewBest,
        rankSubmitted: false,
        officialSubmitted: false,
        thirdPartySubmitted: false,
        skippedForGuest: true
      };
    }

    const [offRes, thirdRes] = await Promise.all([
      hasBiliAccount()
        ? syncToOfficialChannel(rec, summary.victory ? summary.crisisScore : 0)
        : Promise.resolve({ cloudSynced: false, rankSubmitted: false }),
      hasReciteAccount()
        ? syncToReciteCloud(rec, {
          victory: summary.victory,
          score: summary.victory ? summary.crisisScore : 0,
          rankCode: summary.rank ? summary.rank.code : 'F',
          activeIds: summary.activeIds
        })
        : Promise.resolve({ synced: false, rankSubmitted: false })
    ]);

    if (offRes.cloudSynced || offRes.rankSubmitted || thirdRes.synced) {
      setPendingSyncFlag(false);
    }
    emitAuthChange();

    return {
      record: getRecord(),
      isNewBest,
      rankSubmitted: Boolean(offRes.rankSubmitted || thirdRes.rankSubmitted),
      officialSubmitted: Boolean(offRes.rankSubmitted),
      thirdPartySubmitted: Boolean(thirdRes.rankSubmitted),
      skippedForGuest: false
    };
  }

  async function fetchOfficialLeaderboard(force = false) {
    const now = Date.now();
    if (!force && _cachedRankList && _rankFetchedAt > 0 && (now - _rankFetchedAt) < RANK_CACHE_TTL_MS) {
      return {
        boardType: 'official',
        supported: true,
        linked: hasBiliAccount(),
        source: 'toy_cloud',
        list: _cachedRankList,
        myRank: hasBiliAccount() ? _cachedMyRank : null
      };
    }

    if (typeof window !== 'undefined' && window.toy && typeof window.toy.getRankList === 'function') {
      if (now < _rateLimitUntil) {
        return {
          boardType: 'official',
          supported: true,
          linked: hasBiliAccount(),
          source: 'toy_cloud_cache',
          rateLimited: true,
          list: _cachedRankList || [],
          myRank: hasBiliAccount() ? _cachedMyRank : null
        };
      }

      try {
        const ok = typeof window.toy.isSupport === 'function'
          ? await window.toy.isSupport('getRankList').catch(() => false)
          : false;
        if (ok) {
          const [list, myRank] = await Promise.all([
            window.toy.getRankList({ board: CRISIS_BOARD_ID, period: 'all', limit: 30 }).catch((err) => {
              handleToyRateLimit(err);
              return null;
            }),
            (hasBiliAccount() && typeof window.toy.getMyRank === 'function')
              ? window.toy.getMyRank({ board: CRISIS_BOARD_ID, period: 'all' }).catch(() => null)
              : Promise.resolve(null)
          ]);
          if (Array.isArray(list)) {
            _backoffStep = 0;
            _cachedRankList = list;
            _cachedMyRank = myRank;
            _rankFetchedAt = Date.now();
            saveLocalRankCache(list, myRank);

            if (hasBiliAccount()) {
              const canSetCloud = typeof window.toy.isSupport === 'function'
                ? await window.toy.isSupport('setCloudStorage').catch(() => false)
                : false;
              if (canSetCloud && typeof window.toy.setCloudStorage === 'function' && list.length > 0) {
                const snapStr = buildCompactCloudRankSnapshot(list, myRank);
                window.toy.setCloudStorage({ [CLOUD_RANK_CACHE_KEY]: snapStr }).catch(() => {});
              }
            }

            return {
              boardType: 'official',
              supported: true,
              linked: hasBiliAccount(),
              source: 'toy_cloud',
              list: _cachedRankList,
              myRank: hasBiliAccount() ? _cachedMyRank : null
            };
          }
        }
      } catch (err) {
        handleToyRateLimit(err);
      }
    }

    if (_cachedRankList && _cachedRankList.length > 0) {
      return {
        boardType: 'official',
        supported: false,
        linked: hasBiliAccount(),
        source: 'cached_snapshot',
        list: _cachedRankList,
        myRank: hasBiliAccount() ? _cachedMyRank : null
      };
    }

    return {
      boardType: 'official',
      supported: false,
      linked: hasBiliAccount(),
      source: 'unavailable',
      list: [],
      myRank: null
    };
  }

  async function fetchThirdPartyLeaderboard(force = false) {
    const now = Date.now();
    if (!force && _cachedThirdRankList && _thirdRankFetchedAt > 0 && (now - _thirdRankFetchedAt) < RANK_CACHE_TTL_MS) {
      return {
        boardType: 'third_party',
        supported: true,
        linked: hasReciteAccount(),
        source: 'supabase',
        total: _thirdRankTotal,
        list: _cachedThirdRankList,
        myRank: _cachedThirdMyRank
      };
    }

    try {
      const res = await supabaseRpc('get_crisis_contract_leaderboard', {
        p_limit: 50,
        p_username: hasReciteAccount() ? _reciteSession.username : null
      });
      if (res && res.status === 'ok' && Array.isArray(res.list)) {
        _cachedThirdRankList = res.list;
        _cachedThirdMyRank = res.myRank || null;
        _thirdRankTotal = Number(res.total) || res.list.length;
        _thirdRankFetchedAt = Date.now();
        saveThirdRankCache(_cachedThirdRankList, _cachedThirdMyRank, _thirdRankTotal);
        return {
          boardType: 'third_party',
          supported: true,
          linked: hasReciteAccount(),
          source: 'supabase',
          total: _thirdRankTotal,
          list: _cachedThirdRankList,
          myRank: _cachedThirdMyRank
        };
      }
    } catch (err) {
      console.warn('[CrisisBridge] fetchThirdPartyLeaderboard error:', err);
    }

    if (_cachedThirdRankList && _cachedThirdRankList.length > 0) {
      return {
        boardType: 'third_party',
        supported: true,
        linked: hasReciteAccount(),
        source: 'cached_snapshot',
        total: _thirdRankTotal,
        list: _cachedThirdRankList,
        myRank: _cachedThirdMyRank
      };
    }

    return {
      boardType: 'third_party',
      supported: false,
      linked: hasReciteAccount(),
      source: 'offline',
      total: 0,
      list: [],
      myRank: null
    };
  }

  async function fetchLeaderboard(boardTypeOrForce = 'official', force = false) {
    let boardType = 'official';
    let shouldForce = Boolean(force);
    if (typeof boardTypeOrForce === 'boolean') {
      shouldForce = boardTypeOrForce;
      boardType = isToyHostEnvironment() ? 'official' : 'third_party';
    } else if (boardTypeOrForce === 'third_party' || boardTypeOrForce === 'official') {
      boardType = boardTypeOrForce;
    }
    if (boardType === 'third_party') {
      return fetchThirdPartyLeaderboard(shouldForce);
    }
    return fetchOfficialLeaderboard(shouldForce);
  }

  function isToyHostEnvironment() {
    try {
      if (_isToyReady || _toyContainerState || _toyUser) return true;
      const params = new URLSearchParams(window.location.search || '');
      if (params.has('bilibili') || params.has('bili_toy') || params.has('toy')) return true;
      const host = (window.location && window.location.hostname) ? window.location.hostname.toLowerCase() : '';
      if (host.includes('bilibili.com') || host.includes('bilibilitoy.com') || host.includes('hdslb.com')) return true;
      const pathname = (window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : '';
      if (pathname.includes('/toy/')) return true;
      if (document.referrer && (document.referrer.includes('bilibili.com') || document.referrer.includes('bili'))) return true;
      if (typeof navigator !== 'undefined' && navigator.userAgent && /bili/i.test(navigator.userAgent)) return true;
    } catch (_) {}
    return false;
  }

  function isSubfolderDeployment() {
    try {
      const pathname = (window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : '';
      if (!pathname.includes('/crisis-contract/')) return false;
      // 独立部署在 B站 Toy 下的路径通常包含 /toy/crisis-contract/，不能当作主站子目录跳转 ../index.html；
      // 仅当位于主站 Toy 目录下 (/toy/<reciteSlug>/crisis-contract/) 才视为子目录部署。
      if (isToyHostEnvironment()) {
        const slug = String(RECITE_WORDS_TOY_SLUG || 'cyr').toLowerCase();
        return pathname.includes(`/toy/${slug}/crisis-contract/`);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function getReciteWordsToySlug() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const qSlug = String(params.get('returnToy') || '').trim();
      if (qSlug && /^[A-Za-z0-9_-]{1,64}$/.test(qSlug)) return qSlug;
      if (_launchExtra && _launchExtra.returnToy) {
        const lSlug = String(_launchExtra.returnToy).trim();
        if (lSlug && /^[A-Za-z0-9_-]{1,64}$/.test(lSlug)) return lSlug;
      }
      if (typeof window !== 'undefined' && window.RECITE_WORDS_TOY_SLUG) {
        const wSlug = String(window.RECITE_WORDS_TOY_SLUG).trim();
        if (wSlug && /^[A-Za-z0-9_-]{1,64}$/.test(wSlug)) return wSlug;
      }
    } catch (_) {}
    return RECITE_WORDS_TOY_SLUG;
  }

  function buildToyPageUrl(slug, query = '') {
    const cleanSlug = encodeURIComponent(String(slug || '').trim());
    const suffix = query ? (query.startsWith('?') ? query : `?${query}`) : '';
    return `https://www.bilibili.com/toy/${cleanSlug}/index.html${suffix}`;
  }

  function isBiliAppHost() {
    try {
      if (_toyContainerState) return true;
      if (_canCloseBrowser === true) return true;
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      if (/BiliApp/i.test(ua)) return true;
    } catch (_) {}
    return false;
  }

  function navigateToExternalUrl(url) {
    try {
      if (window.top && window.top !== window) {
        try {
          window.top.location.href = url;
          return;
        } catch (_) {}
      }
    } catch (_) {}
    try {
      window.location.href = url;
    } catch (_) {
      window.open(url, '_self');
    }
  }

  function fallbackToReciteUrl(slug) {
    if (isSubfolderDeployment()) {
      window.location.href = '../index.html?from=crisis&activity=act_crisis_contract';
      return;
    }
    if (slug) {
      navigateToExternalUrl(buildToyPageUrl(slug, 'from=crisis&activity=act_crisis_contract'));
      return;
    }
    window.location.href = '../index.html?from=crisis&activity=act_crisis_contract';
  }

  function shouldUseToyNavigateToRecite() {
    const slug = getReciteWordsToySlug();
    if (!slug || !isToyHostEnvironment()) return false;
    // 独立 Toy 部署（非主站子目录）必须通过 Toy 跳转返回词迹主站
    if (!isSubfolderDeployment()) return true;
    // 同包调试或显式携带 returnToy 参数时也允许走 Toy 跳转
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('returnToy') || (_launchExtra && _launchExtra.returnToy)) return true;
    } catch (_) {}
    return false;
  }

  function canReturnToReciteWords() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('from') === 'recite') return true;
      if (params.get('returnToy')) return true;
      if (_launchExtra && (_launchExtra.from === 'recite' || _launchExtra.returnToy)) return true;
      if (document.referrer && document.referrer.includes('index.html')) return true;
      if (isSubfolderDeployment()) return true;
      if (isToyHostEnvironment() && Boolean(getReciteWordsToySlug())) return true;
    } catch (_) {}
    return false;
  }

  function returnToReciteViaToySync() {
    const slug = getReciteWordsToySlug();
    if (!slug) return false;

    const handleNavigateFailure = (err) => {
      console.warn('[CrisisBridge] toy.navigate back to recite-words failed:', err);
      if (window.toy && typeof window.toy.closeBrowser === 'function' && _canCloseBrowser === true) {
        window.toy.closeBrowser().catch(() => fallbackToReciteUrl(slug));
        return;
      }
      fallbackToReciteUrl(slug);
    };

    // 仅在 B 站原生 App 内调用 window.toy.navigate（Web 端 toy.navigate 会打开新标签页，改用当前标签页同页跳转）
    if (isBiliAppHost() && typeof window !== 'undefined' && window.toy && typeof window.toy.navigate === 'function' && _canToyNavigate !== false) {
      try {
        const navPromise = window.toy.navigate({
          type: 'toy',
          id: slug,
          extra: { from: 'crisis', activity: 'act_crisis_contract' }
        });
        restoreOrientationBeforeExit().catch(() => {});
        if (navPromise && typeof navPromise.then === 'function') {
          navPromise.catch((err) => {
            // 兼容旧版客户端不支持 extra 字段时的降级重试
            if (err && (err.type === 'invalid_param' || String(err.message || '').includes('extra'))) {
              try {
                const retry = window.toy.navigate({ type: 'toy', id: slug });
                if (retry && typeof retry.then === 'function') {
                  retry.catch(handleNavigateFailure);
                }
                return;
              } catch (retryErr) {
                handleNavigateFailure(retryErr);
                return;
              }
            }
            handleNavigateFailure(err);
          });
        }
        return true;
      } catch (err) {
        console.warn('[CrisisBridge] toy.navigate back to recite-words threw:', err);
      }
    }

    // 非 App（Web 端）或 SDK 不支持 navigate：在当前标签页直接跳转到词迹主站 Toy URL，不打开新标签页
    if (!isSubfolderDeployment() && isToyHostEnvironment()) {
      restoreOrientationBeforeExit().catch(() => {});
      fallbackToReciteUrl(slug);
      return true;
    }
    return false;
  }

  async function returnToReciteWords() {
    if (shouldUseToyNavigateToRecite() && returnToReciteViaToySync()) {
      return;
    }

    await restoreOrientationBeforeExit();
    try {
      const params = new URLSearchParams(window.location.search || '');
      const returnUrl = params.get('return');
      if (returnUrl && (returnUrl.startsWith('../') || returnUrl.startsWith('./') || returnUrl.startsWith('/'))) {
        const sep = returnUrl.includes('?') ? '&' : '?';
        window.location.href = returnUrl.includes('activity=')
          ? returnUrl
          : `${returnUrl}${sep}from=crisis&activity=act_crisis_contract`;
        return;
      }
      fallbackToReciteUrl(getReciteWordsToySlug());
    } catch (_) {
      fallbackToReciteUrl(getReciteWordsToySlug());
    }
  }

  global.CrisisBridge = {
    RECORD_KEY,
    CRISIS_BOARD_ID,
    MAX_SCORE_CAP,
    RECITE_WORDS_TOY_SLUG,
    init,
    getRecord,
    recordRun,
    saveLastLoadout,
    loadLastLoadout,
    fetchLeaderboard,
    fetchOfficialLeaderboard,
    fetchThirdPartyLeaderboard,
    getAuthState,
    isGuest,
    hasBiliAccount,
    hasReciteAccount,
    linkBiliAccount,
    unlinkBiliAccount,
    loginReciteAccount,
    unlinkReciteAccount,
    syncPendingRecordsAfterAuth,
    canReturnToReciteWords,
    shouldUseToyNavigateToRecite,
    returnToReciteViaToySync,
    returnToReciteWords,
    isMobileDevice,
    isForceLandscape,
    requestFullscreenLandscape: () => tryNativeWebLandscape(true),
    isToy: () => _isToyReady || isToyHostEnvironment(),
    getUser: () => _toyUser
  };
})(typeof window !== 'undefined' ? window : globalThis);
