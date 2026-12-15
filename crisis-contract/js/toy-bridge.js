/**
 * 危机合约：溯迹行动 - 单轨账号同步（Supabase × 词迹）、B站 Toy 云存储、排行榜与本地持久化桥接层
 * 规则：
 * 1. 仅允许单种登录方式（B站账号 或 词迹账号，互斥，无双端登录）；
 * 2. 两种登录方式均通过 Supabase 与词迹账号数据同步，云端仅保存用户最高成绩（用于排行榜与活动奖励）；
 * 3. 仅 B站账号用户支持 B站官方排行榜，并启用 Toy 云存储保存官方榜最高成绩与榜单快照；
 * 4. 对局历史记录仅保存在本机，支持用户一键清空。
 */
(function (global) {
  'use strict';

  const RECORD_KEY = 'crisis_trace_records_v1';
  const MISTAKE_BOOK_KEY = 'crisis_trace_mistake_book_v1';
  const LOADOUT_KEY = 'crisis_trace_last_loadout_v1';
  const CLOUD_PROFILE_KEY = 'crisis_trace_profile_v1';
  const CLOUD_RANK_CACHE_KEY = 'crisis_trace_rank_cache_v1';
  const SENT_SCORE_KEY = 'crisis_trace_submitted_score_v1';
  const SENT_CLOUD_BEST_KEY = 'crisis_trace_toy_cloud_best_v1';
  const LOCAL_RANK_CACHE_KEY = 'crisis_trace_lb_cache_v1';
  const LOCAL_THIRD_RANK_CACHE_KEY = 'crisis_trace_lb_third_cache_v1';
  const AUTH_SESSION_KEY = 'crisis_trace_auth_session_v2';
  const LEGACY_BILI_LINK_KEY = 'crisis_trace_bili_link_v1';
  const LEGACY_RECITE_SESSION_KEY = 'crisis_trace_recite_session_v1';
  const PENDING_SYNC_KEY = 'crisis_trace_pending_sync_v1';

  // 词迹主站 Supabase 连接配置（仅用于链接词迹账号与排行榜同步）
  const SUPABASE_URL = 'https://mamubvgmcetepllznifl.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_HEeNPSqD75cWlnmZjcVHKA_Pw-OdL_A';
  const RECITE_PASSWORD_SALT = '_vocab_pk_salt_2026';

  // 词迹主站 Toy slug（用于独立 Toy 部署后通过 toy.navigate 跳回词迹主站）
  const RECITE_WORDS_TOY_SLUG = 'cyr';
  // 危机合约 B站官方排行榜 board ID
  const CRISIS_BOARD_ID = 2;
  const MAX_SCORE_CAP = 1000;
  const MAX_SAFETY_TEXT_BYTES = 16384;
  const RANK_CACHE_TTL_MS = 60 * 1000;

  const DEFAULT_RECORD = {
    schemaVersion: 2,
    bestScore: 0,
    bestRank: 'F',
    bestRankTier: 'f',
    bestActiveIds: [],
    bestAt: 0,
    clearedCount: 0,
    totalRuns: 0,
    history: []
  };

  function resolveModernRankCode(score, fallbackRank) {
    const s = Math.max(0, Math.round(Number(score) || 0));
    if (s <= 0) return 'F';
    if (typeof window !== 'undefined' && window.CrisisEngine && typeof window.CrisisEngine.getCrisisRank === 'function') {
      return window.CrisisEngine.getCrisisRank(s, MAX_SCORE_CAP, true, false).code;
    }
    if (s >= MAX_SCORE_CAP) return 'φ';
    if (s >= 880) return 'V';
    if (s >= 560) return 'S';
    if (s >= 340) return 'A';
    if (s >= 240) return 'B';
    if (s >= 80) return 'C';
    return 'F';
  }

  let _isToyReady = false;
  let _authSession = null; // { authType: 'bilibili'|'recite', username, displayName, avatarUrl, sessionToken, toyOpenId, linkedAt }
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
  let _rankSource = 'toy_cloud';
  let _cachedThirdRankList = null;
  let _cachedThirdMyRank = null;
  let _thirdRankTotal = 0;
  let _thirdRankFetchedAt = 0;
  let _rateLimitUntil = 0;
  let _backoffStep = 0;
  let _layoutDebounce = null;

  /* ==========================================================================
     本机记录持久化（历史战绩仅保存在本机，不上传云端）
     ========================================================================== */
  function loadLocalRecord() {
    try {
      const raw = localStorage.getItem(RECORD_KEY);
      if (!raw) return { ...DEFAULT_RECORD, history: [], bestActiveIds: [] };
      const parsed = JSON.parse(raw);
      const history = Array.isArray(parsed.history) ? parsed.history : [];
      const isLegacyRecord = Number(parsed.schemaVersion) < 2 || !/^(F|C|B|A|S|V|φ)$/i.test(String(parsed.bestRank || 'F'));
      if (isLegacyRecord) {
        // 清理旧版评级体系留存的本地老成绩，仅依据当前本机有效通关记录重算
        let bestScore = 0;
        let bestAt = 0;
        let bestActiveIds = [];
        for (const h of history) {
          if (h && h.victory && Number(h.crisisScore) > bestScore) {
            bestScore = Number(h.crisisScore) || 0;
            bestAt = Number(h.finishedAt) || 0;
            bestActiveIds = Array.isArray(h.activeIds) ? h.activeIds.slice() : [];
          }
        }
        const migrated = {
          ...DEFAULT_RECORD,
          schemaVersion: 2,
          bestScore,
          bestRank: resolveModernRankCode(bestScore),
          bestActiveIds,
          bestAt,
          clearedCount: history.filter(h => h && h.victory).length,
          totalRuns: history.length,
          history
        };
        try {
          localStorage.setItem(RECORD_KEY, JSON.stringify(migrated));
        } catch (_) {}
        return migrated;
      }
      return {
        ...DEFAULT_RECORD,
        ...parsed,
        schemaVersion: 2,
        bestRank: resolveModernRankCode(parsed.bestScore, parsed.bestRank),
        bestActiveIds: Array.isArray(parsed.bestActiveIds) ? parsed.bestActiveIds : [],
        history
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

  function utf8Bytes(str) {
    const s = String(str == null ? '' : str);
    try {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
    } catch (_) {}
    return unescape(encodeURIComponent(s)).length;
  }

  function buildCompactCloudBest(bestScore, bestRank, bestAt) {
    // Toy 云存储仅保存用户最高成绩（严格 <= 1024 UTF-8 字节），不保存任何历史战绩
    return JSON.stringify({
      v: 3,
      bestScore: Math.max(0, Math.round(Number(bestScore) || 0)),
      bestRank: String(bestRank || 'F').slice(0, 8),
      bestAt: Number(bestAt) || 0
    });
  }

  function buildCompactCloudRankSnapshot(list, myRank) {
    // 将官方榜前 10 名快照压缩存入 Toy 云存储（<= 1024B）作为兜底缓存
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

  function syncBestScoreToLocal(bestScore, bestRank, bestAt = 0) {
    const score = Math.max(0, Math.round(Number(bestScore) || 0));
    if (score <= 0) return false;
    const rec = getRecord();
    if (score > (Number(rec.bestScore) || 0)) {
      rec.bestScore = score;
      rec.bestRank = resolveModernRankCode(score, bestRank);
      if (Number(bestAt) > 0) rec.bestAt = Number(bestAt);
      saveLocalRecord(rec);
      return true;
    }
    return false;
  }

  function clearLocalHistory() {
    const rec = getRecord();
    rec.history = [];
    rec.totalRuns = 0;
    rec.clearedCount = 0;
    rec.bestActiveIds = [];
    saveLocalRecord(rec);
    return rec;
  }

  /* ==========================================================================
     本地错题本持久化（本机存储，支持增删、去重、统计与复习状态记录）
     ========================================================================== */
  function buildMistakeId(item) {
    if (!item) return '';
    if (item.id && typeof item.id === 'string' && item.id.includes('::')) return item.id;
    const rawWord = String(item.word || '').trim().toLowerCase();
    if (!rawWord) return '';
    const isPhrase = item.type === 'phrase' || item.type === 'phrase_spell';
    return `${isPhrase ? 'phrase' : 'word'}::${rawWord}`;
  }

  function normalizeMistakeEntry(item) {
    if (!item || !item.word) return null;
    const word = String(item.word).trim();
    if (!word) return null;
    const allowedTypes = new Set(['word_mcq', 'word_mcq_rev', 'context_mcq', 'exam', 'phrase', 'spell', 'phrase_spell']);
    const type = allowedTypes.has(item.type) ? item.type : 'word_mcq';
    const id = buildMistakeId({ id: item.id, word, type });
    const now = Date.now();
    const compactEntry = (item.entry && item.entry.w)
      ? {
          w: String(item.entry.w),
          p: String(item.entry.p || item.phone || ''),
          s: Array.isArray(item.entry.s) ? item.entry.s.slice(0, 8) : []
        }
      : null;

    return {
      id,
      word,
      meaning: String(item.meaning || item.fullMeaning || '').trim() || '---',
      phone: String(item.phone || (compactEntry && compactEntry.p) || '').trim(),
      type,
      domainId: String(item.domainId || 'dom_1'),
      domainLabel: String(item.domainLabel || ''),
      entry: compactEntry,
      wrongCount: Math.max(1, Number(item.wrongCount) || 1),
      lastWrongAnswer: String(item.lastWrongAnswer || item.userAnswer || '').trim(),
      savedAt: Number(item.savedAt) || now,
      updatedAt: Number(item.updatedAt) || now,
      reviewedCount: Math.max(0, Number(item.reviewedCount) || 0),
      masteredCount: Math.max(0, Number(item.masteredCount) || 0)
    };
  }

  function getMistakeBook() {
    try {
      const raw = localStorage.getItem(MISTAKE_BOOK_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const dedup = [];
      const seen = new Set();
      for (const row of parsed) {
        const norm = normalizeMistakeEntry(row);
        if (norm && !seen.has(norm.id)) {
          seen.add(norm.id);
          dedup.push(norm);
        }
      }
      dedup.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      return dedup;
    } catch (_) {
      return [];
    }
  }

  function saveMistakeBookRaw(list) {
    const safe = Array.isArray(list) ? list.slice(0, 500) : [];
    try {
      localStorage.setItem(MISTAKE_BOOK_KEY, JSON.stringify(safe));
    } catch (_) {}
    return safe;
  }

  function hasMistakeItem(itemOrId) {
    const targetId = typeof itemOrId === 'string' ? itemOrId : buildMistakeId(itemOrId);
    if (!targetId) return false;
    return getMistakeBook().some(x => x.id === targetId);
  }

  function saveMistakeItems(items) {
    const arr = Array.isArray(items) ? items : [items];
    const book = getMistakeBook();
    const byId = new Map(book.map(item => [item.id, item]));
    let addedCount = 0;
    let updatedCount = 0;
    const now = Date.now();

    for (const raw of arr) {
      const norm = normalizeMistakeEntry(raw);
      if (!norm) continue;
      const existing = byId.get(norm.id);
      if (existing) {
        existing.wrongCount = Math.min(999, (Number(existing.wrongCount) || 1) + 1);
        existing.updatedAt = now;
        if (norm.type) existing.type = norm.type;
        if (norm.meaning && norm.meaning !== '---') existing.meaning = norm.meaning;
        if (norm.phone) existing.phone = norm.phone;
        if (norm.entry) existing.entry = norm.entry;
        if (norm.domainId) existing.domainId = norm.domainId;
        if (norm.domainLabel) existing.domainLabel = norm.domainLabel;
        if (norm.lastWrongAnswer) existing.lastWrongAnswer = norm.lastWrongAnswer;
        updatedCount++;
      } else {
        norm.savedAt = now;
        norm.updatedAt = now;
        byId.set(norm.id, norm);
        addedCount++;
      }
    }

    const next = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    saveMistakeBookRaw(next);
    return { total: next.length, addedCount, updatedCount, items: next };
  }

  function removeMistakeItem(itemOrId) {
    const targetId = typeof itemOrId === 'string' ? itemOrId : buildMistakeId(itemOrId);
    if (!targetId) return getMistakeBook();
    const next = getMistakeBook().filter(x => x.id !== targetId);
    return saveMistakeBookRaw(next);
  }

  function removeMistakeItems(ids) {
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    if (idSet.size === 0) return getMistakeBook();
    const next = getMistakeBook().filter(x => !idSet.has(x.id));
    return saveMistakeBookRaw(next);
  }

  function clearMistakeBook() {
    return saveMistakeBookRaw([]);
  }

  function recordMistakeReviewResult(reviewLog) {
    if (!Array.isArray(reviewLog) || reviewLog.length === 0) return getMistakeBook();
    const book = getMistakeBook();
    const byId = new Map(book.map(item => [item.id, item]));
    const now = Date.now();
    for (const row of reviewLog) {
      const id = row.mistakeId || buildMistakeId(row);
      const target = byId.get(id);
      if (!target) continue;
      target.reviewedCount = (Number(target.reviewedCount) || 0) + 1;
      if (row.correct && row.firstTryCorrect) {
        target.masteredCount = (Number(target.masteredCount) || 0) + 1;
      } else if (!row.correct) {
        target.wrongCount = Math.min(999, (Number(target.wrongCount) || 1) + 1);
        target.lastWrongAnswer = String(row.userAnswer || '').trim() || target.lastWrongAnswer;
      }
      target.updatedAt = now;
    }
    const next = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return saveMistakeBookRaw(next);
  }

  /* ==========================================================================
     Toy 环境玩家输入安全内容检测（toy.checkInputSafety）
     ========================================================================== */
  function sanitizeSafetyScene(scene) {
    const clean = String(scene || 'crisis_input')
      .trim()
      .replace(/[^A-Za-z0-9_.:-]/g, '_')
      .slice(0, 64);
    return clean || 'crisis_input';
  }

  async function checkInputSafety(text, options = {}) {
    const cleanText = String(text == null ? '' : text).trim();
    if (!cleanText) {
      return { passed: true, status: 'skipped', skipped: true, message: '' };
    }

    const inToyEnv = _isToyReady || isToyHostEnvironment();
    const hasToyApi = typeof window !== 'undefined' && window.toy && typeof window.toy.checkInputSafety === 'function';

    let shouldCheck = inToyEnv;
    if (!shouldCheck && hasToyApi && typeof window.toy.isSupport === 'function') {
      const supportedOutside = await window.toy.isSupport('checkInputSafety').catch(() => false);
      if (supportedOutside) {
        _isToyReady = true;
        shouldCheck = true;
      }
    }

    if (!shouldCheck) {
      return { passed: true, status: 'skipped', skipped: true, message: '' };
    }

    if (utf8Bytes(cleanText) > MAX_SAFETY_TEXT_BYTES) {
      return {
        passed: false,
        status: 'invalid_param',
        message: '输入内容过长，请精简后再试'
      };
    }

    if (Date.now() < _rateLimitUntil) {
      return {
        passed: false,
        status: 'rate_limited',
        message: '安全检测请求过于频繁，请稍后再试'
      };
    }

    if (!hasToyApi) {
      return {
        passed: false,
        status: 'unavailable',
        message: '安全内容检测服务暂未就绪，请稍后再试'
      };
    }

    if (typeof window.toy.isSupport === 'function') {
      const supported = await window.toy.isSupport('checkInputSafety').catch(() => false);
      if (!supported) {
        return {
          passed: false,
          status: 'unavailable',
          message: '当前环境暂不支持安全内容检测，请稍后再试'
        };
      }
    }

    const scene = sanitizeSafetyScene(options.scene);
    const rejectedMsg = options.rejectedMessage || '输入内容包含不适宜内容，请修改后重试';

    try {
      const res = await window.toy.checkInputSafety({
        text: cleanText,
        scene
      });
      _isToyReady = true;

      if (res && res.passed === true && (!res.status || res.status === 'ok')) {
        _backoffStep = 0;
        return { passed: true, status: 'ok', message: '' };
      }
      if (res && res.status === 'rejected') {
        return { passed: false, status: 'rejected', message: rejectedMsg };
      }
      // unavailable 或非明确通过状态：绝不放行
      return {
        passed: false,
        status: (res && res.status) || 'unavailable',
        message: '安全内容检测暂时不可用，请稍后再试'
      };
    } catch (err) {
      if (handleToyRateLimit(err)) {
        return {
          passed: false,
          status: 'rate_limited',
          message: '安全检测请求过于频繁，请稍后再试'
        };
      }
      const errType = String((err && err.type) || '').toLowerCase();
      const errMsg = String((err && err.message) || '');
      if (errType === 'not_logged_in' || Number(err && err.code) === -101 || /not_logged_in|未登录/i.test(errMsg)) {
        return {
          passed: false,
          status: 'not_logged_in',
          message: '请先登录 B站账号后再提交内容'
        };
      }
      if (errType === 'invalid_param') {
        return {
          passed: false,
          status: 'invalid_param',
          message: '输入内容格式不符合安全检测要求，请修改后重试'
        };
      }
      return {
        passed: false,
        status: 'unavailable',
        message: '安全内容检测暂时不可用，请稍后再试'
      };
    }
  }

  /* ==========================================================================
     用户意见反馈（发至 Supabase 统一反馈意见表 public.user_feedback）
     ========================================================================== */
  async function submitFeedback({ category, content, username = '', contextMeta = {} }) {
    const cleanCat = String(category || 'other').trim();
    const cleanContent = String(content || '').trim();
    const cleanUser = String(username || '').trim();
    if (!cleanContent || cleanContent.length < 5) {
      return { ok: false, message: '请至少输入 5 个字的反馈内容' };
    }

    const auth = getAuthState();
    const sessionToken = isLoggedIn() && _authSession ? _authSession.sessionToken : null;
    const effectiveUsername = !auth.isGuest && auth.user ? auth.user.username : (cleanUser || '游客');
    const authType = !auth.isGuest ? auth.authType : 'guest';

    // Toy 环境下接入官方安全内容检测（合并游客自填用户名与反馈正文一次检测，节省配额）
    const textToCheck = (auth.isGuest && cleanUser)
      ? `${cleanUser}\n${cleanContent}`
      : cleanContent;
    const safety = await checkInputSafety(textToCheck, {
      scene: 'crisis_feedback',
      rejectedMessage: (auth.isGuest && cleanUser)
        ? '反馈内容或用户名包含不适宜内容，请修改后重试'
        : '反馈内容包含不适宜内容，请修改后重试'
    });
    if (!safety.passed) {
      return {
        ok: false,
        safetyStatus: safety.status,
        message: safety.message
      };
    }

    try {
      const res = await supabaseRpc('submit_user_feedback', {
        p_project: 'crisis_contract',
        p_category: cleanCat,
        p_content: cleanContent,
        p_username: effectiveUsername,
        p_session_token: sessionToken,
        p_auth_type: authType,
        p_context_meta: contextMeta || {}
      }, 10000);

      if (res && res.status === 'ok') {
        return {
          ok: true,
          id: res.id,
          username: res.username || effectiveUsername,
          replyStatus: res.reply_status || 'pending',
          message: res.message || '反馈已提交，感谢您的建议！'
        };
      }
      return {
        ok: false,
        message: (res && res.message) || '反馈提交失败，请稍后重试'
      };
    } catch (err) {
      const missingRpc = err && (err.status === 404 || err.code === 'PGRST202' || /could not find the function/i.test(String(err.message || '')));
      if (missingRpc) {
        return { ok: false, message: '反馈服务尚未在云端初始化，请联系开发者部署反馈 SQL 脚本' };
      }
      return { ok: false, message: (err && err.message) || '网络异常，反馈提交失败' };
    }
  }

  async function fetchMyFeedbackList(limit = 20) {
    if (!isLoggedIn() || !_authSession || !_authSession.sessionToken) {
      return { ok: false, list: [] };
    }
    try {
      const res = await supabaseRpc('get_my_user_feedback', {
        p_session_token: _authSession.sessionToken,
        p_project: 'crisis_contract',
        p_limit: limit
      }, 8000);
      if (res && res.status === 'ok' && Array.isArray(res.list)) {
        return { ok: true, list: res.list };
      }
      return { ok: false, list: [] };
    } catch (_) {
      return { ok: false, list: [] };
    }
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
     Supabase PostgREST 客户端 & 单轨账号会话管理（B站账号 或 词迹账号，互斥）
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

  async function supabaseRequest(path, { method = 'GET', body = undefined, headers = {} } = {}, timeoutMs = 8000) {
    if (typeof fetch !== 'function') {
      throw new Error('当前环境不支持网络请求');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('当前处于离线状态');
    }
    const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(`${SUPABASE_URL}${path}`, {
        method,
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          ...headers
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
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
        err.code = payload && typeof payload === 'object' ? payload.code : undefined;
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

  function supabaseRpc(fnName, params = {}, timeoutMs = 8000) {
    return supabaseRequest(`/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
      method: 'POST',
      body: params || {}
    }, timeoutMs);
  }

  function normalizeAvatarUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    return s.startsWith('//') ? `https:${s}` : s;
  }

  function clearLegacyAuthKeys() {
    try {
      localStorage.removeItem(LEGACY_BILI_LINK_KEY);
      localStorage.removeItem(LEGACY_RECITE_SESSION_KEY);
    } catch (_) {}
  }

  function loadAuthSession() {
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.authType === 'bilibili' || parsed.authType === 'recite') && parsed.username && parsed.sessionToken) {
          clearLegacyAuthKeys();
          return {
            authType: parsed.authType,
            username: String(parsed.username),
            displayName: String(parsed.displayName || parsed.username),
            avatarUrl: normalizeAvatarUrl(parsed.avatarUrl),
            sessionToken: String(parsed.sessionToken),
            toyOpenId: String(parsed.toyOpenId || ''),
            linkedAt: Number(parsed.linkedAt) || Date.now()
          };
        }
      }

      // 一次性从旧双端缓存迁移到单轨会话（仅保留其一，杜绝双端并存）
      const legacyReciteRaw = localStorage.getItem(LEGACY_RECITE_SESSION_KEY);
      clearLegacyAuthKeys();
      if (legacyReciteRaw) {
        const lr = JSON.parse(legacyReciteRaw);
        if (lr && lr.username && lr.sessionToken) {
          const migrated = {
            authType: 'recite',
            username: String(lr.username),
            displayName: String(lr.username),
            avatarUrl: normalizeAvatarUrl(lr.avatarUrl),
            sessionToken: String(lr.sessionToken),
            toyOpenId: '',
            linkedAt: Number(lr.linkedAt) || Date.now()
          };
          localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch (_) {}
    return null;
  }

  function saveAuthSession(session) {
    if (session && (session.authType === 'bilibili' || session.authType === 'recite') && session.username && session.sessionToken) {
      _authSession = {
        authType: session.authType,
        username: String(session.username),
        displayName: String(session.displayName || session.username),
        avatarUrl: normalizeAvatarUrl(session.avatarUrl),
        sessionToken: String(session.sessionToken),
        toyOpenId: String(session.toyOpenId || ''),
        linkedAt: Number(session.linkedAt) || Date.now()
      };
      try {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(_authSession));
      } catch (_) {}
    } else {
      _authSession = null;
      try {
        localStorage.removeItem(AUTH_SESSION_KEY);
      } catch (_) {}
    }
    clearLegacyAuthKeys();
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

  function emitAuthChange() {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new CustomEvent('crisis-auth-change', {
        detail: getAuthState()
      }));
    } catch (_) {}
  }

  function isLoggedIn() {
    return Boolean(_authSession && _authSession.username && _authSession.sessionToken);
  }

  function hasBiliAccount() {
    return Boolean(isLoggedIn() && _authSession.authType === 'bilibili');
  }

  function hasReciteAccount() {
    return Boolean(isLoggedIn() && _authSession.authType === 'recite');
  }

  function isGuest() {
    return !isLoggedIn();
  }

  function getAuthState() {
    const loggedIn = isLoggedIn();
    const isBili = hasBiliAccount();
    const isRecite = hasReciteAccount();
    const isToyEnv = _isToyReady || isToyHostEnvironment();
    const displayName = loggedIn ? (_authSession.displayName || _authSession.username) : '游客';

    return {
      isGuest: !loggedIn,
      authType: loggedIn ? _authSession.authType : 'guest',
      hasBili: isBili,
      hasRecite: isRecite,
      user: loggedIn ? {
        authType: _authSession.authType,
        username: _authSession.username,
        displayName,
        avatarUrl: _authSession.avatarUrl || ''
      } : null,
      bili: isBili ? { nickname: displayName, avatar: _authSession.avatarUrl || '' } : null,
      recite: isRecite ? { username: _authSession.username, avatarUrl: _authSession.avatarUrl || '' } : null,
      displayName,
      pendingSync: _pendingSync,
      canSyncSupabase: loggedIn,
      canSyncOfficial: isBili && isToyEnv,
      isToyEnv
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

  async function detectAccountTypeFromSupabase(username) {
    const u = String(username || '').trim();
    if (!u) return 'recite';
    try {
      const rows = await supabaseRequest(
        `/rest/v1/user_accounts?username=eq.${encodeURIComponent(u)}&select=user_data&limit=1`,
        { method: 'GET' },
        5000
      );
      const row = Array.isArray(rows) ? rows[0] : null;
      const ud = row && row.user_data;
      if (ud && (ud.account_type === 'bilibili' || ud.isBili === true)) {
        return 'bilibili';
      }
    } catch (_) {}
    return 'recite';
  }

  /**
   * 将 B站用户链接至词迹 Supabase 账号并签发同步会话（优先使用原子 RPC，旧库自动降级兼容）
   */
  async function linkBiliAccountWithSupabase(nickname, avatarUrl, openId) {
    const cleanName = String(nickname || '').trim();
    const cleanAvatar = normalizeAvatarUrl(avatarUrl);
    const cleanOpenId = String(openId || '').trim();
    if (!cleanName) {
      return { ok: false, message: '未获取到 B站昵称' };
    }

    try {
      const rpcRes = await supabaseRpc('crisis_login_bili_account', {
        p_username: cleanName,
        p_avatar_url: cleanAvatar,
        p_open_id: cleanOpenId
      });
      if (rpcRes && rpcRes.status === 'ok' && rpcRes.session_token) {
        return {
          ok: true,
          username: rpcRes.username || cleanName,
          avatarUrl: normalizeAvatarUrl(rpcRes.avatar_url || cleanAvatar),
          sessionToken: rpcRes.session_token,
          bestScore: Number(rpcRes.best_score) || 0,
          bestRank: rpcRes.best_rank || ''
        };
      }
      if (rpcRes && rpcRes.status) {
        return { ok: false, message: rpcRes.message || 'B站账号链接词迹失败' };
      }
    } catch (err) {
      // 若 Supabase 尚未部署新 RPC (404 / PGRST202)，降级走与词迹主站一致的 user_accounts + handoff 建连流程
      const missingRpc = err && (err.status === 404 || err.code === 'PGRST202' || /could not find the function/i.test(String(err.message || '')));
      if (!missingRpc) {
        return { ok: false, message: (err && err.message) || '连接词迹云端失败，请检查网络' };
      }
    }

    try {
      const rows = await supabaseRequest(
        `/rest/v1/user_accounts?username=eq.${encodeURIComponent(cleanName)}&select=username,avatar_url,is_banned,user_data&limit=1`,
        { method: 'GET' }
      );
      const existing = Array.isArray(rows) ? rows[0] : null;
      if (existing) {
        if (existing.is_banned) {
          return { ok: false, message: '该词迹账号已被封禁，无法登录' };
        }
        const ud = (existing.user_data && typeof existing.user_data === 'object') ? { ...existing.user_data } : {};
        ud.account_type = 'bilibili';
        ud.isBili = true;
        if (cleanOpenId) ud.open_id = cleanOpenId;
        supabaseRequest(`/rest/v1/user_accounts?username=eq.${encodeURIComponent(cleanName)}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=minimal' },
          body: {
            avatar_url: cleanAvatar || existing.avatar_url || '',
            user_data: ud,
            updated_at: new Date().toISOString()
          }
        }).catch(() => {});
      } else {
        const nowIso = new Date().toISOString();
        const newUserData = {
          account_type: 'bilibili',
          isBili: true,
          open_id: cleanOpenId,
          show_on_leaderboard: false,
          leaderboard_opt_in_prompted: false,
          rank_data: { rank: 1, rating: 0, isPromotionReady: false, battles: { total: 0, wins: 0, losses: 0, draws: 0 } },
          stats: { total: 0, correct: 0, mistakes: {} }
        };
        const insertRow = {
          username: cleanName,
          password: '',
          avatar_url: cleanAvatar,
          level: 1,
          show_on_leaderboard: false,
          user_data: newUserData,
          created_at: nowIso,
          updated_at: nowIso
        };
        try {
          await supabaseRequest('/rest/v1/user_accounts', {
            method: 'POST',
            headers: { 'Prefer': 'return=minimal' },
            body: [insertRow]
          });
        } catch (insErr) {
          if (insErr && String(insErr.message || '').includes('show_on_leaderboard')) {
            const fallbackRow = { ...insertRow };
            delete fallbackRow.show_on_leaderboard;
            await supabaseRequest('/rest/v1/user_accounts', {
              method: 'POST',
              headers: { 'Prefer': 'return=minimal' },
              body: [fallbackRow]
            });
          } else {
            throw insErr;
          }
        }
      }

      const handoff = await supabaseRpc('create_crisis_handoff_token', { p_username: cleanName });
      if (!handoff || handoff.status !== 'ok' || !handoff.token) {
        return { ok: false, message: (handoff && handoff.message) || '生成词迹同步令牌失败' };
      }
      const exchanged = await supabaseRpc('exchange_crisis_handoff_token', { p_token: handoff.token });
      if (!exchanged || exchanged.status !== 'ok' || !exchanged.session_token) {
        return { ok: false, message: (exchanged && exchanged.message) || '建立词迹同步会话失败' };
      }
      return {
        ok: true,
        username: exchanged.username || cleanName,
        avatarUrl: normalizeAvatarUrl(exchanged.avatar_url || cleanAvatar),
        sessionToken: exchanged.session_token,
        bestScore: Number(exchanged.best_score || (exchanged.record && exchanged.record.bestScore)) || 0,
        bestRank: exchanged.best_rank || (exchanged.record && exchanged.record.bestRank) || ''
      };
    } catch (fallbackErr) {
      return { ok: false, message: (fallbackErr && fallbackErr.message) || '链接词迹账号失败，请稍后重试' };
    }
  }

  /* ==========================================================================
     Toy 云存储（仅 B站账号使用，用于官方排行榜最高成绩与榜单快照）
     ========================================================================== */
  async function pullToyCloudOfficialIfBili() {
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
        if (parsed && Number(parsed.bestScore) > 0) {
          syncBestScoreToLocal(parsed.bestScore, parsed.bestRank || 'C', parsed.bestAt || 0);
        }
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

  /* ==========================================================================
     云端最高成绩与排行榜提交（仅保存用户最高成绩，不保存历史战绩与对局明细）
     ========================================================================== */
  async function submitToOfficialLeaderboard(score, rankCode = 'C', bestAt = 0) {
    // 仅 B站账号用户支持官方排行榜及 Toy 云存储
    if (!hasBiliAccount()) return { cloudSynced: false, rankSubmitted: false };
    const targetScore = Math.max(0, Math.round(Number(score) || 0));
    if (targetScore <= 0) return { cloudSynced: false, rankSubmitted: false };
    if (typeof window === 'undefined' || !window.toy || Date.now() < _rateLimitUntil) {
      return { cloudSynced: false, rankSubmitted: false };
    }

    let cloudSynced = false;
    let rankSubmitted = false;
    try {
      const userKey = _authSession.username;
      const cloudBestKey = `${SENT_CLOUD_BEST_KEY}_${userKey}`;
      let lastCloudBest = 0;
      try { lastCloudBest = Number(localStorage.getItem(cloudBestKey)) || 0; } catch (_) {}

      // 1. 仅在刷新最高分时将最高成绩写入 Toy 云存储（用于官方排行榜跨端兜底）
      if (targetScore > lastCloudBest) {
        const canSetCloud = typeof window.toy.isSupport === 'function'
          ? await window.toy.isSupport('setCloudStorage').catch(() => false)
          : false;
        if (canSetCloud && typeof window.toy.setCloudStorage === 'function') {
          const compactBest = buildCompactCloudBest(targetScore, rankCode, bestAt || Date.now());
          await window.toy.setCloudStorage({ [CLOUD_PROFILE_KEY]: compactBest }).then(() => {
            cloudSynced = true;
            try { localStorage.setItem(cloudBestKey, String(targetScore)); } catch (_) {}
          }).catch((err) => {
            handleToyRateLimit(err);
          });
        }
      }

      // 2. 提交至 B站官方排行榜
      const sentKey = `${SENT_SCORE_KEY}_${userKey}`;
      let lastSent = 0;
      try { lastSent = Number(localStorage.getItem(sentKey)) || 0; } catch (_) {}
      if (targetScore > lastSent) {
        const canRank = typeof window.toy.isSupport === 'function'
          ? await window.toy.isSupport('submitScore').catch(() => false)
          : false;
        if (canRank && typeof window.toy.submitScore === 'function') {
          await window.toy.submitScore({ board: CRISIS_BOARD_ID, score: targetScore });
          _backoffStep = 0;
          rankSubmitted = true;
          _rankFetchedAt = 0;
          try { localStorage.setItem(sentKey, String(targetScore)); } catch (_) {}
        }
      }
    } catch (err) {
      handleToyRateLimit(err);
    }
    return { cloudSynced, rankSubmitted };
  }

  async function submitToSupabaseLeaderboard(score, rankCode) {
    if (!isLoggedIn()) return { synced: false, rankSubmitted: false };
    const targetScore = Math.max(0, Math.round(Number(score) || 0));
    if (targetScore <= 0) return { synced: false, rankSubmitted: false };
    try {
      // 仅提交排行榜成绩，不上传历史战绩、局数或词条明细
      const res = await supabaseRpc('submit_crisis_contract_run', {
        p_session_token: _authSession.sessionToken,
        p_victory: true,
        p_crisis_score: targetScore,
        p_best_rank: String(rankCode || 'C').slice(0, 8),
        p_active_ids: [],
        p_max_score_cap: MAX_SCORE_CAP
      });
      if (res && (res.status === 'expired' || res.status === 'unauthorized')) {
        saveAuthSession(null);
        emitAuthChange();
        return { synced: false, expired: true, message: res.message || '登录态已过期，请重新登录' };
      }
      if (res && res.status === 'ok') {
        _thirdRankFetchedAt = 0;
        return {
          synced: true,
          rankSubmitted: true,
          myRank: Number(res.my_rank) || 0,
          isNewBest: Boolean(res.is_new_best)
        };
      }
      return { synced: false, rankSubmitted: false, message: (res && res.message) || '排行榜提交未完成' };
    } catch (err) {
      console.warn('[CrisisBridge] submitToSupabaseLeaderboard error:', err);
      return { synced: false, rankSubmitted: false, message: (err && err.message) || '网络异常' };
    }
  }

  async function syncPendingRecordsAfterAuth() {
    if (isGuest()) return { synced: false };
    const rec = getRecord();
    const scoreToUpload = Math.max(0, Math.round(Number(rec.bestScore) || 0));
    if (scoreToUpload <= 0) {
      setPendingSyncFlag(false);
      return { synced: false };
    }

    const [thirdRes, offRes] = await Promise.all([
      submitToSupabaseLeaderboard(scoreToUpload, rec.bestRank || 'C'),
      hasBiliAccount()
        ? submitToOfficialLeaderboard(scoreToUpload, rec.bestRank || 'C', rec.bestAt || 0)
        : Promise.resolve({ cloudSynced: false, rankSubmitted: false })
    ]);

    const anySynced = Boolean(thirdRes.synced || offRes.cloudSynced || offRes.rankSubmitted);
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

  /* ==========================================================================
     单轨登录 / 登出接口（B站账号 或 词迹账号，互斥）
     ========================================================================== */
  async function linkBiliAccount() {
    if (typeof window === 'undefined' || !window.toy || typeof window.toy.getUserProfile !== 'function') {
      return { ok: false, message: '请在 B站 App 或 B站 Toy 网页中使用 B站账号登录' };
    }
    try {
      if (typeof window.toy.isSupport === 'function') {
        const sup = await window.toy.isSupport('getUserProfile').catch(() => false);
        if (!sup) {
          return { ok: false, message: '当前环境暂不支持读取 B站账号资料' };
        }
      }
      const profile = await window.toy.getUserProfile();
      const nickname = String((profile && (profile.nickname || profile.uname)) || '').trim();
      if (!nickname) {
        return { ok: false, message: '未获取到 B站用户资料或已取消授权' };
      }
      _isToyReady = true;
      const avatarUrl = normalizeAvatarUrl(profile.avatar || '');
      const openId = String(profile.toyOpenId || '').trim();

      // B站账号同样通过 Supabase 链接词迹账号数据
      const sbRes = await linkBiliAccountWithSupabase(nickname, avatarUrl, openId);
      if (!sbRes.ok || !sbRes.sessionToken) {
        return { ok: false, message: sbRes.message || 'B站账号同步词迹失败，请稍后重试' };
      }

      saveAuthSession({
        authType: 'bilibili',
        username: sbRes.username || nickname,
        displayName: sbRes.username || nickname,
        avatarUrl: sbRes.avatarUrl || avatarUrl,
        sessionToken: sbRes.sessionToken,
        toyOpenId: openId,
        linkedAt: Date.now()
      });
      if (sbRes.bestScore > 0) {
        syncBestScoreToLocal(sbRes.bestScore, sbRes.bestRank || 'C');
      }
      await pullToyCloudOfficialIfBili();
      _rankFetchedAt = 0;
      _thirdRankFetchedAt = 0;

      const syncRes = await syncPendingRecordsAfterAuth();
      emitAuthChange();
      return { ok: true, user: getAuthState().user, profile: getAuthState().bili, syncRes };
    } catch (err) {
      const msg = (err && err.message) ? err.message : 'B站账号登录失败，请确认已在 B站登录';
      return { ok: false, message: msg };
    }
  }

  async function loginReciteAccount(username, password) {
    const cleanName = String(username || '').trim();
    const cleanPwd = String(password || '').trim();
    if (!cleanName) return { ok: false, message: '请输入词迹用户名' };
    if (!cleanPwd) return { ok: false, message: '请输入词迹账号密码' };

    // Toy 环境下仅对用户名进行安全内容检测（绝不上传密码）
    const safety = await checkInputSafety(cleanName, {
      scene: 'crisis_recite_login',
      rejectedMessage: '该用户名包含不适宜内容，无法提交'
    });
    if (!safety.passed) {
      return {
        ok: false,
        safetyStatus: safety.status,
        message: safety.message
      };
    }
    try {
      const pwdHash = await hashRecitePassword(cleanPwd);
      const res = await supabaseRpc('crisis_login_recite_account', {
        p_username: cleanName,
        p_password_hash: pwdHash
      });
      if (!res || res.status !== 'ok' || !res.session_token) {
        return { ok: false, message: (res && res.message) || '词迹用户名或密码错误' };
      }

      saveAuthSession({
        authType: 'recite',
        username: res.username,
        displayName: res.username,
        avatarUrl: res.avatar_url || '',
        sessionToken: res.session_token,
        toyOpenId: '',
        linkedAt: Date.now()
      });
      const cloudBest = Number(res.best_score || (res.record && res.record.bestScore)) || 0;
      const cloudRank = res.best_rank || (res.record && res.record.bestRank) || '';
      if (cloudBest > 0) {
        syncBestScoreToLocal(cloudBest, cloudRank);
      }
      _rankFetchedAt = 0;
      _thirdRankFetchedAt = 0;

      const syncRes = await syncPendingRecordsAfterAuth();
      emitAuthChange();
      return { ok: true, user: getAuthState().user, account: getAuthState().recite, syncRes };
    } catch (err) {
      return { ok: false, message: (err && err.message) || '登录失败，请检查网络连接' };
    }
  }

  function logoutAccount() {
    saveAuthSession(null);
    _rankFetchedAt = 0;
    _thirdRankFetchedAt = 0;
    _cachedMyRank = null;
    _cachedThirdMyRank = null;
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

    _authSession = loadAuthSession();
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

    // 2. 后台静默校验 Supabase 词迹同步会话（仅校验身份，不拉取/覆盖本地历史战绩）
    const authBgSync = (async () => {
      try {
        if (typeof window !== 'undefined' && window.toy && typeof window.toy.isSupport === 'function') {
          const canRank = await window.toy.isSupport('getRankList').catch(() => false);
          if (canRank) _isToyReady = true;
        }

        if (handoffToken) {
          stripSyncTokenFromUrl();
          const res = await supabaseRpc('exchange_crisis_handoff_token', { p_token: handoffToken });
          if (res && res.status === 'ok' && res.session_token) {
            let accType = res.account_type === 'bilibili' ? 'bilibili' : 'recite';
            if (!res.account_type && (_isToyReady || isToyHostEnvironment())) {
              accType = await detectAccountTypeFromSupabase(res.username);
            }
            if (accType === 'bilibili' && !(_isToyReady || isToyHostEnvironment())) {
              accType = 'recite';
            }
            saveAuthSession({
              authType: accType,
              username: res.username,
              displayName: res.username,
              avatarUrl: res.avatar_url || '',
              sessionToken: res.session_token,
              toyOpenId: '',
              linkedAt: Date.now()
            });
            const handoffBest = Number(res.best_score || (res.record && res.record.bestScore)) || 0;
            const handoffRank = res.best_rank || (res.record && res.record.bestRank) || '';
            if (handoffBest > 0) {
              syncBestScoreToLocal(handoffBest, handoffRank);
            }
            if (accType === 'bilibili') {
              await pullToyCloudOfficialIfBili();
            }
            if (_pendingSync && getRecord().bestScore > 0) {
              syncPendingRecordsAfterAuth().catch(() => {});
            }
            emitAuthChange();
            return;
          }
        }

        if (_authSession && _authSession.sessionToken) {
          const ver = await supabaseRpc('crisis_verify_session', { p_session_token: _authSession.sessionToken });
          if (ver && ver.status === 'ok') {
            let nextType = _authSession.authType;
            if (ver.account_type === 'bilibili' && (_isToyReady || isToyHostEnvironment())) {
              nextType = 'bilibili';
            } else if (nextType === 'bilibili' && !(_isToyReady || isToyHostEnvironment())) {
              nextType = 'recite';
            }
            saveAuthSession({
              authType: nextType,
              username: ver.username || _authSession.username,
              displayName: ver.username || _authSession.displayName,
              avatarUrl: ver.avatar_url || _authSession.avatarUrl || '',
              sessionToken: _authSession.sessionToken,
              toyOpenId: _authSession.toyOpenId || '',
              linkedAt: _authSession.linkedAt || Date.now()
            });
            const verBest = Number(ver.best_score || (ver.record && ver.record.bestScore)) || 0;
            const verRank = ver.best_rank || (ver.record && ver.record.bestRank) || '';
            if (verBest > 0) {
              syncBestScoreToLocal(verBest, verRank);
            }
            if (nextType === 'bilibili') {
              await pullToyCloudOfficialIfBili();
            }
            emitAuthChange();
          } else if (ver && (ver.status === 'expired' || ver.status === 'invalid_session' || ver.status === 'invalid_user')) {
            saveAuthSession(null);
            emitAuthChange();
          }
        }
      } catch (_) {
        // 离线或弱网时保留本机缓存会话
      }
    })();

    Promise.allSettled([authBgSync]).catch(() => {});

    emitAuthChange();
    return {
      isToy: _isToyReady || isToyHostEnvironment(),
      user: getAuthState().user,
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
    const isSameScoreBlueVUpgrade = summary.victory && summary.crisisScore > 0 && summary.crisisScore === rec.bestScore && summary.rank && summary.rank.tier === 'v_fc' && rec.bestRankTier !== 'v_fc' && rec.bestRankTier !== 'phi';
    rec.totalRuns = (Number(rec.totalRuns) || 0) + 1;
    if (summary.victory) {
      rec.clearedCount = (Number(rec.clearedCount) || 0) + 1;
    }
    if (isNewBest || isSameScoreBlueVUpgrade) {
      rec.bestScore = summary.crisisScore;
      rec.bestRank = summary.rank.code;
      rec.bestRankTier = summary.rank.tier || 'f';
      rec.bestActiveIds = summary.activeIds.slice();
      rec.bestAt = summary.finishedAt;
    }

    // 历史战绩仅保存在本机 localStorage，绝不上传至云端
    rec.history.unshift({
      victory: summary.victory,
      isFullCombo: Boolean(summary.isFullCombo),
      crisisScore: summary.crisisScore,
      attemptedScore: summary.attemptedScore,
      rankCode: summary.rank.code,
      rankTier: summary.rank.tier || 'f',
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

    // 失败对局不上报云端
    if (!summary.victory || !(summary.crisisScore > 0)) {
      return {
        record: rec,
        isNewBest: false,
        rankSubmitted: false,
        officialSubmitted: false,
        thirdPartySubmitted: false,
        skippedForGuest: isGuest()
      };
    }

    if (isGuest()) {
      setPendingSyncFlag(true);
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

    const rankCode = summary.rank ? summary.rank.code : 'C';
    const bestScore = Math.max(Number(rec.bestScore) || 0, summary.crisisScore);
    const bestRank = isNewBest ? rankCode : (rec.bestRank || rankCode);
    const [thirdRes, offRes] = await Promise.all([
      submitToSupabaseLeaderboard(bestScore, bestRank),
      hasBiliAccount()
        ? submitToOfficialLeaderboard(bestScore, bestRank, rec.bestAt || summary.finishedAt)
        : Promise.resolve({ cloudSynced: false, rankSubmitted: false })
    ]);

    if (thirdRes.synced || offRes.cloudSynced || offRes.rankSubmitted) {
      setPendingSyncFlag(false);
    }
    emitAuthChange();

    return {
      record: getRecord(),
      isNewBest,
      rankSubmitted: Boolean(thirdRes.rankSubmitted || offRes.rankSubmitted),
      officialSubmitted: Boolean(offRes.rankSubmitted),
      thirdPartySubmitted: Boolean(thirdRes.rankSubmitted),
      skippedForGuest: false
    };
  }

  /* ==========================================================================
     排行榜读取（官方榜：Toy 内游客/全账号可读，非 Toy 环境经 Supabase 官方镜像可读；
     第三方榜：基于 Supabase 全端互通）
     ========================================================================== */
  function normalizeOfficialRankList(list) {
    if (!Array.isArray(list)) return [];
    return list.map((item, idx) => {
      const score = Math.max(0, Math.round(Number(item && item.score) || 0));
      return {
        rank: Number(item && item.rank) || (idx + 1),
        username: item && item.username ? String(item.username) : '',
        nickname: String((item && (item.nickname || item.username)) || '匿名指挥官'),
        avatar: normalizeAvatarUrl(item && item.avatar),
        score,
        rankCode: resolveModernRankCode(score, item && item.rankCode)
      };
    });
  }

  async function fetchOfficialLeaderboardFromSupabase() {
    try {
      const [recordsRes, biliUsersRes] = await Promise.all([
        supabaseRequest(
          '/rest/v1/crisis_contract_records?select=username,best_score,best_rank,best_at,updated_at&best_score=gt.0&order=best_score.desc,best_at.asc.nullslast,updated_at.asc&limit=100',
          { method: 'GET' },
          8000
        ),
        supabaseRequest(
          '/rest/v1/user_accounts?select=username,avatar_url,is_banned&user_data->>account_type=eq.bilibili&limit=200',
          { method: 'GET' },
          8000
        )
      ]);

      if (!Array.isArray(recordsRes) || !Array.isArray(biliUsersRes)) {
        return null;
      }

      const biliMap = new Map();
      for (const u of biliUsersRes) {
        if (!u || !u.username || u.is_banned) continue;
        biliMap.set(String(u.username), normalizeAvatarUrl(u.avatar_url));
      }

      const filtered = [];
      let myRank = null;
      const myUsername = hasBiliAccount() && _authSession ? _authSession.username : '';

      for (const row of recordsRes) {
        const uname = row && row.username ? String(row.username) : '';
        if (!uname || !biliMap.has(uname)) continue;
        const score = Math.max(0, Math.round(Number(row.best_score) || 0));
        if (score <= 0) continue;
        const rank = filtered.length + 1;
        const rankCode = resolveModernRankCode(score, row.best_rank);
        const entry = {
          rank,
          username: uname,
          nickname: uname,
          avatar: biliMap.get(uname) || '',
          score,
          rankCode
        };
        if (filtered.length < 30) {
          filtered.push(entry);
        }
        if (myUsername && uname === myUsername) {
          myRank = { ranked: true, rank, score, rankCode };
        }
      }

      return { list: filtered, myRank };
    } catch (err) {
      console.warn('[CrisisBridge] fetchOfficialLeaderboardFromSupabase error:', err);
      return null;
    }
  }

  async function fetchOfficialLeaderboard(force = false) {
    const isBili = hasBiliAccount();
    const now = Date.now();
    if (!force && _cachedRankList && _rankFetchedAt > 0 && (now - _rankFetchedAt) < RANK_CACHE_TTL_MS) {
      return {
        boardType: 'official',
        supported: true,
        linked: isBili,
        source: _rankSource || 'toy_cloud',
        list: normalizeOfficialRankList(_cachedRankList),
        myRank: isBili ? _cachedMyRank : null
      };
    }

    // 1. 优先尝试 Toy SDK 官方排行榜（游客与非 B站账号均可调用 getRankList 读取榜单）
    if (typeof window !== 'undefined' && window.toy && typeof window.toy.getRankList === 'function') {
      if (now < _rateLimitUntil) {
        return {
          boardType: 'official',
          supported: true,
          linked: isBili,
          source: 'toy_cloud_cache',
          rateLimited: true,
          list: normalizeOfficialRankList(_cachedRankList || []),
          myRank: isBili ? _cachedMyRank : null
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
            (isBili && typeof window.toy.getMyRank === 'function')
              ? window.toy.getMyRank({ board: CRISIS_BOARD_ID, period: 'all' }).catch(() => null)
              : Promise.resolve(null)
          ]);
          if (Array.isArray(list)) {
            const normalizedList = normalizeOfficialRankList(list);
            _backoffStep = 0;
            _cachedRankList = normalizedList;
            _cachedMyRank = isBili ? myRank : null;
            _rankFetchedAt = Date.now();
            _rankSource = 'toy_cloud';
            saveLocalRankCache(normalizedList, _cachedMyRank);

            // 仅 B站账号将官方榜前 10 快照写入 Toy 云存储作为兜底缓存
            if (isBili && normalizedList.length > 0) {
              const canSetCloud = typeof window.toy.isSupport === 'function'
                ? await window.toy.isSupport('setCloudStorage').catch(() => false)
                : false;
              if (canSetCloud && typeof window.toy.setCloudStorage === 'function') {
                const snapStr = buildCompactCloudRankSnapshot(normalizedList, myRank);
                window.toy.setCloudStorage({ [CLOUD_RANK_CACHE_KEY]: snapStr }).catch((err) => {
                  handleToyRateLimit(err);
                });
              }
            }

            return {
              boardType: 'official',
              supported: true,
              linked: isBili,
              source: 'toy_cloud',
              list: normalizedList,
              myRank: _cachedMyRank
            };
          }
        }
      } catch (err) {
        handleToyRateLimit(err);
      }
    }

    // 2. 非 Toy 环境或 Toy SDK 不可用时，回退至 Supabase 官方 B站用户榜单镜像
    const mirror = await fetchOfficialLeaderboardFromSupabase();
    if (mirror && Array.isArray(mirror.list)) {
      _cachedRankList = mirror.list;
      _cachedMyRank = isBili ? mirror.myRank : null;
      _rankFetchedAt = Date.now();
      _rankSource = 'official_mirror';
      saveLocalRankCache(mirror.list, _cachedMyRank);
      return {
        boardType: 'official',
        supported: true,
        linked: isBili,
        source: 'official_mirror',
        list: mirror.list,
        myRank: _cachedMyRank
      };
    }

    if (_cachedRankList && _cachedRankList.length > 0) {
      return {
        boardType: 'official',
        supported: true,
        linked: isBili,
        source: 'cached_snapshot',
        list: normalizeOfficialRankList(_cachedRankList),
        myRank: isBili ? _cachedMyRank : null
      };
    }

    return {
      boardType: 'official',
      supported: false,
      linked: isBili,
      source: 'unavailable',
      list: [],
      myRank: null
    };
  }

  async function fetchThirdPartyLeaderboard(force = false) {
    const now = Date.now();
    const linked = isLoggedIn();
    if (!force && _cachedThirdRankList && _thirdRankFetchedAt > 0 && (now - _thirdRankFetchedAt) < RANK_CACHE_TTL_MS) {
      return {
        boardType: 'third_party',
        supported: true,
        linked,
        source: 'supabase',
        total: _thirdRankTotal,
        list: _cachedThirdRankList,
        myRank: linked ? _cachedThirdMyRank : null
      };
    }

    try {
      const res = await supabaseRpc('get_crisis_contract_leaderboard', {
        p_limit: 50,
        p_username: linked ? _authSession.username : null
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
          linked,
          source: 'supabase',
          total: _thirdRankTotal,
          list: _cachedThirdRankList,
          myRank: linked ? _cachedThirdMyRank : null
        };
      }
    } catch (err) {
      console.warn('[CrisisBridge] fetchThirdPartyLeaderboard error:', err);
    }

    if (_cachedThirdRankList && _cachedThirdRankList.length > 0) {
      return {
        boardType: 'third_party',
        supported: true,
        linked,
        source: 'cached_snapshot',
        total: _thirdRankTotal,
        list: _cachedThirdRankList,
        myRank: linked ? _cachedThirdMyRank : null
      };
    }

    return {
      boardType: 'third_party',
      supported: false,
      linked,
      source: 'offline',
      total: 0,
      list: [],
      myRank: null
    };
  }

  async function fetchLeaderboard(boardTypeOrForce = 'third_party', force = false) {
    let boardType = 'third_party';
    let shouldForce = Boolean(force);
    if (typeof boardTypeOrForce === 'boolean') {
      shouldForce = boardTypeOrForce;
      boardType = hasBiliAccount() ? 'official' : 'third_party';
    } else if (boardTypeOrForce === 'third_party' || boardTypeOrForce === 'official') {
      boardType = boardTypeOrForce;
    }
    if (boardType === 'official') {
      return fetchOfficialLeaderboard(shouldForce);
    }
    return fetchThirdPartyLeaderboard(shouldForce);
  }

  /* ==========================================================================
     运行环境检测与返回词迹主站路由
     ========================================================================== */
  function isToyHostEnvironment() {
    try {
      if (_isToyReady || _toyContainerState) return true;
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
          window.top.location.replace(url);
          return;
        } catch (_) {}
        try {
          window.top.location.href = url;
          return;
        } catch (_) {}
      }
    } catch (_) {}
    try {
      window.location.replace(url);
    } catch (_) {
      try {
        window.location.href = url;
      } catch (__) {
        window.open(url, '_self');
      }
    }
  }

  function fallbackToReciteUrl(slug) {
    if (isSubfolderDeployment()) {
      navigateToExternalUrl('../index.html?from=crisis&activity=act_crisis_contract');
      return;
    }
    if (slug) {
      navigateToExternalUrl(buildToyPageUrl(slug, 'from=crisis&activity=act_crisis_contract'));
      return;
    }
    navigateToExternalUrl('../index.html?from=crisis&activity=act_crisis_contract');
  }

  function cameFromReciteWords() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('from') === 'recite' || Boolean(params.get('returnToy'))) return true;
      if (_launchExtra && (_launchExtra.from === 'recite' || _launchExtra.returnToy)) return true;
      const ref = String(document.referrer || '');
      if (ref) {
        const slug = getReciteWordsToySlug();
        if (slug && ref.toLowerCase().includes(`/toy/${slug.toLowerCase()}`)) return true;
        if (isSubfolderDeployment() && ref.includes('index.html')) return true;
      }
    } catch (_) {}
    return false;
  }

  function willCloseToyToRecite() {
    return Boolean(
      isBiliAppHost() &&
      cameFromReciteWords() &&
      typeof window !== 'undefined' &&
      window.toy &&
      typeof window.toy.closeBrowser === 'function' &&
      _canCloseBrowser !== false
    );
  }

  function shouldUseToyNavigateToRecite() {
    const slug = getReciteWordsToySlug();
    if (!slug || !isToyHostEnvironment()) return false;
    if (!isSubfolderDeployment()) return true;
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

    const navigateViaToyFallback = () => {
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
              if (err && (err.type === 'invalid_param' || String(err.message || '').includes('extra'))) {
                try {
                  const retry = window.toy.navigate({ type: 'toy', id: slug });
                  if (retry && typeof retry.then === 'function') {
                    retry.catch(() => fallbackToReciteUrl(slug));
                  }
                  return;
                } catch (_) {
                  fallbackToReciteUrl(slug);
                  return;
                }
              }
              fallbackToReciteUrl(slug);
            });
          }
          return true;
        } catch (err) {
          console.warn('[CrisisBridge] toy.navigate back to recite-words threw:', err);
        }
      }
      if (!isSubfolderDeployment() && isToyHostEnvironment()) {
        restoreOrientationBeforeExit().catch(() => {});
        fallbackToReciteUrl(slug);
        return true;
      }
      return false;
    };

    // B站 App 内从词迹主站跳转进入时，主站 WebView 仍在栈底：直接 closeBrowser() 退回，避免无限堆叠新页面
    if (willCloseToyToRecite()) {
      try {
        const closePromise = window.toy.closeBrowser();
        if (closePromise && typeof closePromise.then === 'function') {
          closePromise.catch((err) => {
            console.warn('[CrisisBridge] toy.closeBrowser failed, falling back to navigate:', err);
            _canCloseBrowser = false;
            navigateViaToyFallback();
          });
        }
        return true;
      } catch (err) {
        console.warn('[CrisisBridge] toy.closeBrowser threw, falling back to navigate:', err);
        _canCloseBrowser = false;
      }
    }

    return navigateViaToyFallback();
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
        const target = returnUrl.includes('activity=')
          ? returnUrl
          : `${returnUrl}${sep}from=crisis&activity=act_crisis_contract`;
        navigateToExternalUrl(target);
        return;
      }
      fallbackToReciteUrl(getReciteWordsToySlug());
    } catch (_) {
      fallbackToReciteUrl(getReciteWordsToySlug());
    }
  }

  global.CrisisBridge = {
    RECORD_KEY,
    MISTAKE_BOOK_KEY,
    CRISIS_BOARD_ID,
    MAX_SCORE_CAP,
    RECITE_WORDS_TOY_SLUG,
    init,
    getRecord,
    recordRun,
    clearLocalHistory,
    buildMistakeId,
    getMistakeBook,
    hasMistakeItem,
    saveMistakeItems,
    removeMistakeItem,
    removeMistakeItems,
    clearMistakeBook,
    recordMistakeReviewResult,
    checkInputSafety,
    submitFeedback,
    fetchMyFeedbackList,
    saveLastLoadout,
    loadLastLoadout,
    fetchLeaderboard,
    fetchOfficialLeaderboard,
    fetchThirdPartyLeaderboard,
    getAuthState,
    isLoggedIn,
    isGuest,
    hasBiliAccount,
    hasReciteAccount,
    linkBiliAccount,
    loginBiliAccount: linkBiliAccount,
    loginReciteAccount,
    logoutAccount,
    unlinkBiliAccount: logoutAccount,
    unlinkReciteAccount: logoutAccount,
    syncPendingRecordsAfterAuth,
    canReturnToReciteWords,
    cameFromReciteWords,
    willCloseToyToRecite,
    shouldUseToyNavigateToRecite,
    returnToReciteViaToySync,
    returnToReciteWords,
    isMobileDevice,
    isForceLandscape,
    requestFullscreenLandscape: () => tryNativeWebLandscape(true),
    isToy: () => _isToyReady || isToyHostEnvironment(),
    getUser: () => getAuthState().user
  };
})(typeof window !== 'undefined' ? window : globalThis);
