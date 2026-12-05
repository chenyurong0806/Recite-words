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
  // 主站官方榜单占用 board 1/3/4/5，危机合约专属使用 board 2 避免冲突
  const CRISIS_BOARD_ID = 2;
  const RANK_CACHE_TTL_MS = 60 * 1000;

  const DEFAULT_RECORD = {
    bestScore: 0,
    bestRank: 'STD',
    bestActiveIds: [],
    bestAt: 0,
    clearedCount: 0,
    totalRuns: 0,
    history: []
  };

  let _isToyReady = false;
  let _toyUser = null;
  let _toyContainerState = null;
  let _toyContainerListenerBound = false;
  let _toyLandscapeRequested = false;
  let _cachedRecord = null;
  let _cachedRankList = null;
  let _cachedMyRank = null;
  let _rankFetchedAt = 0;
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
      bestRank: String(rec.bestRank || 'STD').slice(0, 8),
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
      bestRank: useCloudBest ? (cloudRec.bestRank || 'STD') : localRec.bestRank,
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
    return (isCoarse || isMobileUa) && minSide > 0 && minSide <= 600;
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
      root.style.setProperty('--toy-top-capsule-gap', isLandscape ? '0px' : '44px');
      root.style.setProperty('--toy-top-right-capsule-gap', isLandscape ? '104px' : '0px');
    } else {
      root.style.setProperty('--toy-top-capsule-gap', '0px');
      root.style.setProperty('--toy-top-right-capsule-gap', '0px');
    }

    syncViewportOrientation();
  }

  async function requestToyLandscapeMode() {
    if (_toyLandscapeRequested) return;
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.setContainerMode !== 'function') return;
    try {
      let supMode = true;
      if (typeof window.toy.isSupport === 'function') {
        supMode = await window.toy.isSupport('setContainerMode').catch(() => false);
      }
      if (!supMode) return;

      if (!_toyContainerListenerBound && typeof window.toy.onContainerChange === 'function') {
        const canListen = typeof window.toy.isSupport === 'function'
          ? await window.toy.isSupport('onContainerChange').catch(() => false)
          : true;
        if (canListen) {
          _toyContainerListenerBound = true;
          window.toy.onContainerChange((st) => applySafeArea(st));
        }
      }

      if (typeof window.toy.getContainerState === 'function') {
        const canGet = typeof window.toy.isSupport === 'function'
          ? await window.toy.isSupport('getContainerState').catch(() => false)
          : true;
        if (canGet) {
          const st = await window.toy.getContainerState().catch(() => null);
          if (st) applySafeArea(st);
        }
      }

      if (_toyContainerState && _toyContainerState.deviceType === 'desktop') return;
      if (!isMobileDevice() && (!_toyContainerState || _toyContainerState.deviceType !== 'phone')) return;

      _toyLandscapeRequested = true;
      await window.toy.setContainerMode({ orientation: 'landscape', immersive: true }).catch(() => {});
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
    });
  }

  async function init() {
    _cachedRecord = loadLocalRecord();
    const localLb = loadLocalRankCache();
    if (localLb) {
      _cachedRankList = localLb.list;
      _cachedMyRank = localLb.myRank;
    }
    setupOrientationWatchers();

    if (isMobileDevice()) {
      tryNativeWebLandscape(false).catch(() => {});
    }

    if (typeof window === 'undefined' || !window.toy) {
      return { isToy: false, record: _cachedRecord };
    }

    try {
      await requestToyLandscapeMode();

      if (typeof window.toy.isSupport === 'function') {
        const canCloud = await window.toy.isSupport('getCloudStorage').catch(() => false);
        if (canCloud && typeof window.toy.getCloudStorage === 'function') {
          _isToyReady = true;
          const cloudData = await window.toy.getCloudStorage([CLOUD_PROFILE_KEY, CLOUD_RANK_CACHE_KEY]).catch(() => null);
          if (cloudData && cloudData[CLOUD_PROFILE_KEY]) {
            const parsed = typeof cloudData[CLOUD_PROFILE_KEY] === 'string'
              ? JSON.parse(cloudData[CLOUD_PROFILE_KEY])
              : cloudData[CLOUD_PROFILE_KEY];
            const merged = mergeRecords(_cachedRecord, parsed);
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
        }
        const canUser = await window.toy.isSupport('getUserProfile').catch(() => false);
        if (canUser && typeof window.toy.getUserProfile === 'function') {
          _toyUser = await window.toy.getUserProfile().catch(() => null);
        }
      }
    } catch (_) {
      // 独立 Web / 本地打开时静默降级
    }
    return { isToy: _isToyReady, user: _toyUser, record: _cachedRecord };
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

    // 仅在结算节点批量同步 Toy 云存储与危机合约专属榜 (board: 2)
    let rankSubmitted = false;
    if (typeof window !== 'undefined' && window.toy && Date.now() >= _rateLimitUntil) {
      try {
        const canSetCloud = typeof window.toy.isSupport === 'function'
          ? await window.toy.isSupport('setCloudStorage').catch(() => false)
          : false;
        if (canSetCloud && typeof window.toy.setCloudStorage === 'function') {
          const compactProfile = buildCompactCloudProfile(rec);
          await window.toy.setCloudStorage({ [CLOUD_PROFILE_KEY]: compactProfile }).catch((err) => {
            handleToyRateLimit(err);
          });
        }
        if (summary.victory && summary.crisisScore > 0) {
          let lastSent = 0;
          try { lastSent = Number(localStorage.getItem(SENT_SCORE_KEY)) || 0; } catch (_) {}
          if (summary.crisisScore > lastSent) {
            const canRank = typeof window.toy.isSupport === 'function'
              ? await window.toy.isSupport('submitScore').catch(() => false)
              : false;
            if (canRank && typeof window.toy.submitScore === 'function') {
              await window.toy.submitScore({ board: CRISIS_BOARD_ID, score: summary.crisisScore });
              _backoffStep = 0;
              rankSubmitted = true;
              _rankFetchedAt = 0;
              try { localStorage.setItem(SENT_SCORE_KEY, String(summary.crisisScore)); } catch (_) {}
            }
          }
        }
      } catch (err) {
        handleToyRateLimit(err);
      }
    }

    return { record: rec, isNewBest, rankSubmitted };
  }

  async function fetchLeaderboard(force = false) {
    const now = Date.now();
    if (!force && _cachedRankList && _rankFetchedAt > 0 && (now - _rankFetchedAt) < RANK_CACHE_TTL_MS) {
      return { supported: true, source: 'toy_cloud', list: _cachedRankList, myRank: _cachedMyRank };
    }

    if (typeof window !== 'undefined' && window.toy && typeof window.toy.getRankList === 'function') {
      if (now < _rateLimitUntil) {
        return {
          supported: true,
          source: 'toy_cloud_cache',
          rateLimited: true,
          list: _cachedRankList || [],
          myRank: _cachedMyRank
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
            (typeof window.toy.getMyRank === 'function')
              ? window.toy.getMyRank({ board: CRISIS_BOARD_ID, period: 'all' }).catch(() => null)
              : Promise.resolve(null)
          ]);
          if (Array.isArray(list)) {
            _backoffStep = 0;
            _cachedRankList = list;
            _cachedMyRank = myRank;
            _rankFetchedAt = Date.now();
            saveLocalRankCache(list, myRank);

            // 同步紧凑排行榜快照写入 Toy 云存储
            const canSetCloud = typeof window.toy.isSupport === 'function'
              ? await window.toy.isSupport('setCloudStorage').catch(() => false)
              : false;
            if (canSetCloud && typeof window.toy.setCloudStorage === 'function' && list.length > 0) {
              const snapStr = buildCompactCloudRankSnapshot(list, myRank);
              window.toy.setCloudStorage({ [CLOUD_RANK_CACHE_KEY]: snapStr }).catch(() => {});
            }

            return { supported: true, source: 'toy_cloud', list: _cachedRankList, myRank: _cachedMyRank };
          }
        }
      } catch (err) {
        handleToyRateLimit(err);
      }
    }

    // 离线 / 非 Toy 宿主：优先返回已缓存的云端快照，否则返回本地个人最佳记录用于展示
    if (_cachedRankList && _cachedRankList.length > 0) {
      return { supported: false, source: 'cached_snapshot', list: _cachedRankList, myRank: _cachedMyRank };
    }

    const rec = getRecord();
    const localList = rec.bestScore > 0 ? [{
      rank: 1,
      nickname: (_toyUser && (_toyUser.nickname || _toyUser.uname)) || '本地指挥官（我）',
      score: rec.bestScore,
      isLocalSelf: true
    }] : [];
    const localMyRank = rec.bestScore > 0 ? { ranked: true, rank: 1, score: rec.bestScore, isLocal: true } : null;
    return { supported: false, source: 'local_only', list: localList, myRank: localMyRank };
  }

  function canReturnToReciteWords() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('from') === 'recite') return true;
      if (document.referrer && document.referrer.includes('index.html')) return true;
      if (window.location.pathname.includes('/crisis-contract/')) return true;
    } catch (_) {}
    return false;
  }

  async function returnToReciteWords() {
    await restoreOrientationBeforeExit();
    try {
      const params = new URLSearchParams(window.location.search || '');
      const returnUrl = params.get('return');
      if (returnUrl && (returnUrl.startsWith('../') || returnUrl.startsWith('./') || returnUrl.startsWith('/'))) {
        window.location.href = returnUrl;
        return;
      }
      if (window.history.length > 1 && document.referrer && document.referrer.includes('index.html')) {
        window.history.back();
        return;
      }
      window.location.href = '../index.html';
    } catch (_) {
      window.location.href = '../index.html';
    }
  }

  global.CrisisBridge = {
    RECORD_KEY,
    CRISIS_BOARD_ID,
    init,
    getRecord,
    recordRun,
    saveLastLoadout,
    loadLastLoadout,
    fetchLeaderboard,
    canReturnToReciteWords,
    returnToReciteWords,
    isMobileDevice,
    isForceLandscape,
    requestFullscreenLandscape: () => tryNativeWebLandscape(true),
    isToy: () => _isToyReady,
    getUser: () => _toyUser
  };
})(typeof window !== 'undefined' ? window : globalThis);
