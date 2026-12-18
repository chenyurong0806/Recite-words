/**
 * 危机合约：溯迹行动 - 词库加载、释义变形、同源镜像挖掘与题组生成引擎
 * 支持浏览器与 Node.js (测试) 双环境运行。
 */
(function (global) {
  'use strict';

  const lexiconStore = Object.create(null);
  const loadingPromises = Object.create(null);

  global.__CRISIS_LEXICON_REGISTER__ = function (domainId, payload) {
    if (domainId && payload) {
      lexiconStore[domainId] = payload;
    }
  };

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function calcLevenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      const ai = a.charCodeAt(i - 1);
      for (let j = 1; j <= n; j++) {
        const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
        const del = prev[j] + 1;
        const ins = curr[j - 1] + 1;
        const sub = prev[j - 1] + cost;
        curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
      }
      const swap = prev;
      prev = curr;
      curr = swap;
    }
    return prev[n];
  }

  /* ==========================================================================
     词组搭配辅助（兼容词迹 words-engine.js 的固定词元、'/' 候选、'=' 双向等价）
     ========================================================================== */
  const PREPOSITION_COLLOCATION_MAP = {
    to: ['for', 'with', 'of', 'at', 'in', 'towards', 'into', 'by'],
    on: ['in', 'at', 'upon', 'over', 'off', 'under', 'to', 'with'],
    in: ['on', 'at', 'into', 'within', 'by', 'to', 'for', 'with'],
    at: ['in', 'on', 'by', 'to', 'for', 'near', 'with'],
    for: ['to', 'of', 'with', 'about', 'from', 'in', 'at'],
    of: ['for', 'to', 'with', 'about', 'off', 'from', 'in'],
    with: ['to', 'for', 'by', 'without', 'against', 'in', 'of'],
    by: ['with', 'for', 'through', 'in', 'at', 'from', 'on'],
    from: ['of', 'to', 'away', 'out', 'off', 'since', 'for'],
    up: ['down', 'out', 'off', 'over', 'away', 'in', 'on'],
    down: ['up', 'off', 'away', 'out', 'under', 'in'],
    out: ['in', 'up', 'off', 'away', 'of', 'down', 'over'],
    off: ['on', 'of', 'out', 'away', 'up', 'down', 'in'],
    about: ['for', 'of', 'around', 'on', 'to', 'with'],
    over: ['under', 'above', 'on', 'through', 'across', 'off'],
    into: ['onto', 'in', 'to', 'through', 'inside', 'toward'],
    away: ['back', 'out', 'off', 'up', 'from', 'down'],
    after: ['before', 'for', 'at', 'behind', 'with'],
    before: ['after', 'ago', 'until', 'since'],
    through: ['across', 'over', 'throughout', 'by', 'in'],
    against: ['for', 'with', 'towards', 'to'],
    under: ['over', 'below', 'beneath', 'down', 'in'],
    around: ['about', 'round', 'near', 'over', 'across'],
    behind: ['before', 'after', 'beyond', 'back'],
    between: ['among', 'amid', 'with'],
    among: ['between', 'amid', 'in']
  };

  const PHRASE_LOOKALIKE_MAP = {
    mail: ['male', 'nail', 'sail', 'rail'],
    look: ['book', 'took', 'lock', 'hook'],
    forward: ['foreword', 'toward', 'reward', 'backward'],
    rely: ['relay', 'reply', 'delay', 'rally'],
    break: ['brake', 'bread', 'bleak', 'brick'],
    take: ['make', 'lake', 'bake', 'bring'],
    give: ['live', 'dive', 'gift', 'gain'],
    make: ['take', 'wake', 'mark', 'mask'],
    turn: ['burn', 'tune', 'tour', 'torn'],
    hold: ['cold', 'gold', 'bold', 'hole'],
    stand: ['strand', 'spend', 'start', 'state'],
    fall: ['fill', 'fell', 'ball', 'call'],
    come: ['comb', 'cone', 'calm', 'core'],
    put: ['pot', 'pit', 'pat', 'pull'],
    set: ['sit', 'seat', 'suit', 'sec'],
    get: ['got', 'gut', 'gate', 'net'],
    call: ['calm', 'cell', 'cool', 'coal'],
    hand: ['hard', 'head', 'band', 'land'],
    way: ['day', 'say', 'ray', 'may'],
    time: ['tame', 'tide', 'team', 'item'],
    care: ['cure', 'core', 'case', 'dare'],
    run: ['ran', 'rain', 'ruin', 'ring'],
    point: ['joint', 'paint', 'print', 'plant']
  };

  const STOP_FUNCTION_WORDS = new Set([
    'a', 'an', 'the', 'this', 'that', 'these', 'those', 'it', 'its',
    'he', 'his', 'him', 'she', 'her', 'they', 'them', 'their', 'we', 'us', 'our', 'you', 'your',
    'and', 'or', 'but', 'so', 'if', 'then', 'as', 'than', 'nor', 'yet',
    'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
    'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
    ...Object.keys(PREPOSITION_COLLOCATION_MAP)
  ]);

  const PHRASE_PREP_PARTICLES = new Set([
    'to', 'on', 'in', 'at', 'for', 'of', 'with', 'by', 'from', 'up', 'down',
    'out', 'off', 'about', 'over', 'into', 'onto', 'away', 'after', 'before',
    'through', 'against', 'under', 'around', 'behind', 'between', 'among',
    'upon', 'as', 'across', 'toward', 'towards', 'without', 'within', 'beyond',
    'along', 'back', 'forward', 'apart', 'aside'
  ]);

  const PHRASE_CONJUNCTIONS = new Set(['and', 'or', 'but', 'nor', 'than']);

  function normalizePhraseApostrophe(s) {
    return String(s || '').replace(/[’‘]/g, "'");
  }

  function isSingleFixedPhraseToken(clean) {
    if (!clean) return false;
    if (clean === '=' || clean === '/') return true;
    if (/^[（(].*[）)]$/.test(clean) || clean === '()' || clean === '（）') return true;
    if (/^[=,，~….\-\/?!！；;]+$/.test(clean)) return true;
    const fixedSet = new Set([
      '...', '…', '……',
      'sb.', 'sb', "sb's", "sb.'s", 'sbs',
      'sth.', 'sth', "sth's", "sth.'s",
      "one's", 'ones',
      '=', ',', '/'
    ]);
    return fixedSet.has(clean) || clean.startsWith('...');
  }

  function isFixedPhraseToken(token) {
    if (!token || typeof token !== 'string') return false;
    const clean = normalizePhraseApostrophe(token).toLowerCase().trim();
    if (!clean) return false;
    if (/^[（(].*[）)]$/.test(clean) || clean === '()' || clean === '（）') return true;
    if (clean.includes('/')) {
      const parts = clean.split('/').map(p => p.trim()).filter(Boolean);
      return parts.length > 0 && parts.every(p => isSingleFixedPhraseToken(p));
    }
    return isSingleFixedPhraseToken(clean);
  }

  function tokenizeSimplePhrase(str) {
    if (!str) return [];
    let s = String(str).trim();
    s = s.replace(/（/g, '(').replace(/）/g, ')');
    s = s.replace(/([a-zA-Z]+)\((e?s)\)(?![a-zA-Z])/g, '$1/$1$2');
    s = s.replace(/[\uFF0E]{2,}/g, ' ... ');
    s = s.replace(/\.{2,}/g, ' ... ');
    s = s.replace(/…+\.?/g, ' … ');
    s = s.replace(/\s*\/\s*/g, '/');
    s = s.replace(/([=,，?!])/g, ' $1 ');
    const tokens = [];
    const regex = /(\([^)]*\)|[^\s()]+)/g;
    let m;
    while ((m = regex.exec(s)) !== null) {
      const item = m[1].trim();
      if (item) tokens.push(item);
    }
    return tokens.map(tok => {
      if (!tok.includes('/') || /^\(.*\)$/.test(tok)) return tok;
      const parts = tok.split('/').map(p => p.trim()).filter(Boolean);
      const dedup = [];
      const seen = new Set();
      for (const p of parts) {
        const k = normalizePhraseApostrophe(p).toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          dedup.push(p);
        }
      }
      return dedup.join('/');
    });
  }

  function isPhraseAcronymExpansion(shortTok, longTokens) {
    if (!/^[A-Z]{2,}$/.test(shortTok) || !Array.isArray(longTokens) || longTokens.length < 2) return false;
    const initials = longTokens.map(t => (t[0] || '').toUpperCase()).join('');
    return initials === shortTok || initials.startsWith(shortTok);
  }

  function extractPhraseVariants(rawWord) {
    if (!rawWord) return [];
    const str = String(rawWord).trim().replace(/（/g, '(').replace(/）/g, ')');
    if (!str) return [];

    const placeholders = [];
    let masked = str.replace(/\([^)]*\)/g, (m) => {
      const id = `__PH${placeholders.length}__`;
      placeholders.push(m);
      return ` ${id} `;
    });
    masked = masked.replace(/\b(?:sb\.?|sth\.?|one['’]s)\s*\/\s*(?:sb\.?|sth\.?|one['’]s)\b/gi, (m) => {
      const id = `__PH${placeholders.length}__`;
      placeholders.push(m.replace(/\s*\/\s*/g, '/'));
      return id;
    });
    const unmask = (s) => s.replace(/__PH(\d+)__/g, (_, i) => placeholders[Number(i)]);

    const rawParts = masked.split('/');
    if (rawParts.length === 2) {
      const hasSpaceAroundSlash = /\s\/\s|\s\/|\/\s/.test(masked);
      const leftTokens = tokenizeSimplePhrase(unmask(rawParts[0]));
      const rightTokens = tokenizeSimplePhrase(unmask(rawParts[1]));

      if (leftTokens.length > 0 && rightTokens.length > 0) {
        const nL = leftTokens.length;
        const nR = rightTokens.length;
        const lFirst = normalizePhraseApostrophe(leftTokens[0]).toLowerCase();
        const lLast = normalizePhraseApostrophe(leftTokens[nL - 1]).toLowerCase();
        const rFirst = normalizePhraseApostrophe(rightTokens[0]).toLowerCase();
        const rLast = normalizePhraseApostrophe(rightTokens[nR - 1]).toLowerCase();

        const bothPrepOrConj =
          (PHRASE_PREP_PARTICLES.has(lLast) || PHRASE_CONJUNCTIONS.has(lLast)) &&
          (PHRASE_PREP_PARTICLES.has(rFirst) || PHRASE_CONJUNCTIONS.has(rFirst));

        if (nL >= 2 && nR >= 2 && !bothPrepOrConj && (lLast === rLast || lFirst === rFirst)) {
          return [leftTokens, rightTokens];
        }
        if (nL === 1 && nR >= 2 && (isPhraseAcronymExpansion(leftTokens[0], rightTokens) || (hasSpaceAroundSlash && /^[A-Z]{2,}$/.test(leftTokens[0])))) {
          return [leftTokens, rightTokens];
        }
        if (nR === 1 && nL >= 2 && (isPhraseAcronymExpansion(rightTokens[0], leftTokens) || (hasSpaceAroundSlash && /^[A-Z]{2,}$/.test(rightTokens[0])))) {
          return [leftTokens, rightTokens];
        }
        const rFirstIsGerund = /ing$/.test(rFirst);
        const rFirstIsFixed = isFixedPhraseToken(rightTokens[0]);
        if (nL >= 2 && PHRASE_PREP_PARTICLES.has(lLast) && !PHRASE_PREP_PARTICLES.has(rFirst) && !PHRASE_CONJUNCTIONS.has(rFirst) && !rFirstIsGerund && !rFirstIsFixed) {
          if (nR === 1 || PHRASE_PREP_PARTICLES.has(rLast)) {
            return [leftTokens, rightTokens];
          }
          return [[...leftTokens, ...rightTokens.slice(1)], rightTokens];
        }
      }
    } else if (rawParts.length > 2) {
      const segTokens = rawParts.map(p => tokenizeSimplePhrase(unmask(p)));
      if (segTokens.every(t => t.length >= 2)) {
        const lasts = segTokens.map(t => normalizePhraseApostrophe(t[t.length - 1]).toLowerCase());
        const firsts = segTokens.map(t => normalizePhraseApostrophe(t[0]).toLowerCase());
        if (lasts.every(x => x === lasts[0]) || firsts.every(x => x === firsts[0])) {
          return segTokens;
        }
      }
    }

    const fallbackTokens = tokenizeSimplePhrase(str);
    return [fallbackTokens.length > 0 ? fallbackTokens : str.split(/\s+/).filter(Boolean)];
  }

  function extractPhraseTargetWords(rawWord) {
    const variants = extractPhraseVariants(rawWord);
    return variants.length > 0 ? variants[0] : [];
  }

  function pickPhraseTargetWords(rawWord) {
    const variants = extractPhraseVariants(rawWord);
    if (variants.length === 0) return [];
    if (variants.length === 1) return variants[0];
    return variants[Math.floor(Math.random() * variants.length)];
  }

  function isPhraseSlotMatch(userWord, targetToken) {
    if (!userWord || !targetToken) return false;
    const u = normalizePhraseApostrophe(userWord).trim().toLowerCase();
    const t = normalizePhraseApostrophe(targetToken).trim().toLowerCase();
    if (u === t) return true;
    if (/^[（(].*[）)]$/.test(t)) return false;
    const candidates = t.split('/').map(s => s.trim()).filter(Boolean);
    return candidates.includes(u);
  }

  function evaluatePhraseSlots(placedWords, targetWords) {
    if (!Array.isArray(placedWords) || !Array.isArray(targetWords) || placedWords.length !== targetWords.length) {
      return [];
    }
    const direct = targetWords.map((tw, i) => {
      if (isFixedPhraseToken(tw)) return true;
      return isPhraseSlotMatch(placedWords[i], tw);
    });

    const tLower = targetWords.map(w => String(w || '').trim().toLowerCase());
    if (!tLower.includes('=')) {
      return direct;
    }

    // 处理含 '=' 双向等价词组：取匹配槽位最多的排列
    const eqIndices = [];
    tLower.forEach((w, idx) => { if (w === '=') eqIndices.push(idx); });
    if (eqIndices.length === 1) {
      const eq = eqIndices[0];
      const leftLen = eq;
      const rightLen = targetWords.length - eq - 1;
      if (leftLen === rightLen) {
        const swappedTarget = [
          ...targetWords.slice(eq + 1),
          targetWords[eq],
          ...targetWords.slice(0, eq)
        ];
        const swapped = swappedTarget.map((tw, i) => {
          if (isFixedPhraseToken(tw)) return true;
          return isPhraseSlotMatch(placedWords[i], tw);
        });
        const countDirect = direct.filter((ok, i) => ok && !isFixedPhraseToken(targetWords[i])).length;
        const countSwapped = swapped.filter((ok, i) => ok && !isFixedPhraseToken(swappedTarget[i])).length;
        if (countSwapped > countDirect) return swapped;
      }
    }
    return direct;
  }

  function isPhraseAnswerMatching(placedWords, targetWords) {
    if (!Array.isArray(placedWords) || !Array.isArray(targetWords)) return false;
    if (placedWords.length !== targetWords.length) return false;

    const matchSlice = (pSlice, tSlice) => {
      if (pSlice.length !== tSlice.length) return false;
      for (let i = 0; i < pSlice.length; i++) {
        if (!isPhraseSlotMatch(pSlice[i], tSlice[i])) return false;
      }
      return true;
    };

    if (matchSlice(placedWords, targetWords)) return true;

    const tLower = targetWords.map(w => String(w || '').trim().toLowerCase());
    if (tLower.includes('=')) {
      const splitEq = (arr) => {
        const segs = [];
        let cur = [];
        for (const t of arr) {
          if (String(t || '').trim() === '=') {
            segs.push(cur);
            cur = [];
          } else {
            cur.push(t);
          }
        }
        segs.push(cur);
        return segs;
      };
      const tSegs = splitEq(targetWords);
      const pSegs = splitEq(placedWords);
      if (pSegs.length === tSegs.length) {
        const used = new Array(tSegs.length).fill(false);
        let ok = true;
        for (let i = 0; i < pSegs.length; i++) {
          let found = false;
          for (let j = 0; j < tSegs.length; j++) {
            if (!used[j] && matchSlice(pSegs[i], tSegs[j])) {
              used[j] = true;
              found = true;
              break;
            }
          }
          if (!found) {
            ok = false;
            break;
          }
        }
        if (ok) return true;
      }
    }
    return false;
  }

  function generatePhraseChips(phraseEntry, wordPool) {
    const targetWords = pickPhraseTargetWords(phraseEntry.w);
    const nonFixed = targetWords.filter(w => !isFixedPhraseToken(w));
    const rawTargetSet = new Set();
    const addTargetToSet = (tok) => {
      if (!tok || typeof tok !== 'string') return;
      const clean = normalizePhraseApostrophe(tok).trim().toLowerCase();
      if (!clean) return;
      rawTargetSet.add(clean);
      if (clean.includes('/') && !/^[（(].*[）)]$/.test(clean)) {
        clean.split('/').forEach(part => {
          const p = part.trim();
          if (p) rawTargetSet.add(p);
        });
      }
    };
    targetWords.forEach(addTargetToSet);
    extractPhraseVariants(phraseEntry.w).forEach(variant => variant.forEach(addTargetToSet));
    const distractors = new Set();

    const targetTotal = Math.min(8, Math.max(nonFixed.length + 3, 5));
    const hasCustomMistakes = Array.isArray(phraseEntry.k) && phraseEntry.k.length > 0;

    const tryAdd = (w) => {
      if (!w || typeof w !== 'string') return false;
      const clean = normalizePhraseApostrophe(w).trim().toLowerCase();
      if (!clean || /\s/.test(clean) || isFixedPhraseToken(clean) || rawTargetSet.has(clean) || distractors.has(clean)) return false;
      distractors.add(clean);
      return true;
    };

    if (hasCustomMistakes) {
      const diffBuckets = [];
      for (const m of phraseEntry.k) {
        if (!m || typeof m !== 'string') continue;
        const mTokens = tokenizeSimplePhrase(m);
        if (mTokens.length <= 1) {
          const single = mTokens[0] || m;
          if (single) diffBuckets.push([single]);
          continue;
        }
        const diffs = [];
        for (const tok of mTokens) {
          const clean = normalizePhraseApostrophe(tok).trim().toLowerCase();
          if (!clean || isFixedPhraseToken(clean)) continue;
          if (rawTargetSet.has(clean)) continue;
          if (clean.includes('/') && !/^[（(].*[）)]$/.test(clean)) {
            const parts = clean.split('/').map(p => p.trim()).filter(Boolean);
            const novelParts = parts.filter(p => p && !isFixedPhraseToken(p) && !rawTargetSet.has(p));
            if (novelParts.length === 0) continue;
            diffs.push(...novelParts);
            continue;
          }
          diffs.push(clean);
        }
        if (diffs.length > 0) diffBuckets.push(diffs);
      }

      // 按轮次从每个干扰短语中抽取差异词块，确保各变体均有代表且总数受 targetTotal 约束
      let round = 0;
      let progressed = true;
      while (progressed && distractors.size + nonFixed.length < targetTotal) {
        progressed = false;
        for (const bucket of diffBuckets) {
          if (distractors.size + nonFixed.length >= targetTotal) break;
          if (round < bucket.length) {
            progressed = true;
            tryAdd(bucket[round]);
          }
        }
        round++;
      }
    }

    // 补充介词搭配干扰项与形近词干扰项，确保干扰充分
    nonFixed.forEach(w => {
      const base = (w.includes('/') ? w.split('/')[0] : w).toLowerCase().replace(/[^a-z]/g, '');
      if (PREPOSITION_COLLOCATION_MAP[base]) {
        let added = 0;
        for (const cp of PREPOSITION_COLLOCATION_MAP[base]) {
          if (added >= 2 || distractors.size + nonFixed.length >= targetTotal) break;
          if (tryAdd(cp)) added++;
        }
      }
      if (PHRASE_LOOKALIKE_MAP[base]) {
        for (const lk of PHRASE_LOOKALIKE_MAP[base]) {
          if (distractors.size + nonFixed.length >= targetTotal) break;
          tryAdd(lk);
        }
      }
    });

    // 从词库中检索同形干扰词
    if (distractors.size + nonFixed.length < targetTotal && Array.isArray(wordPool) && wordPool.length > 0) {
      const contentBases = nonFixed
        .map(w => (w.includes('/') ? w.split('/')[0] : w).toLowerCase().replace(/[^a-z]/g, ''))
        .filter(w => w.length >= 3 && !STOP_FUNCTION_WORDS.has(w));
      for (const base of contentBases) {
        if (distractors.size + nonFixed.length >= targetTotal) break;
        const sim = findConfusableEntries({ w: base, s: [] }, wordPool, 2);
        for (const sEntry of sim) {
          if (distractors.size + nonFixed.length >= targetTotal) break;
          tryAdd(sEntry.w);
        }
      }
    }

    const fallback = ['in', 'on', 'to', 'for', 'with', 'out', 'up', 'off', 'make', 'take', 'get', 'set'];
    for (const fw of fallback) {
      if (distractors.size + nonFixed.length >= targetTotal) break;
      tryAdd(fw);
    }

    const targetChips = nonFixed.map((w, idx) => {
      let text = w;
      if (w.includes('/') && !/^[（(].*[）)]$/.test(w.trim())) {
        const parts = w.split('/').map(p => p.trim()).filter(Boolean);
        if (parts.length > 0) text = parts[Math.floor(Math.random() * parts.length)];
      }
      return { id: `tw_${idx}`, text };
    });

    const disChips = Array.from(distractors).map((w, idx) => ({
      id: `dis_${idx}`,
      text: w
    }));

    return {
      targetWords,
      chips: shuffle([...targetChips, ...disChips])
    };
  }

  /* ==========================================================================
     中文近义词与释义重叠检测（避免 MCQ 抽到同义词干扰项，并辅助过滤伪僻义）
     ========================================================================== */
  const SYNONYM_GROUPS = [
    ['高兴', '愉快', '开心', '快乐', '欢乐', '喜悦', '愉悦', '欣喜', '欢喜', '乐意'],
    ['悲伤', '伤心', '难过', '哀伤', '悲痛', '痛苦', '忧伤', '沮丧'],
    ['生气', '愤怒', '发怒', '恼怒', '气愤', '暴怒', '愤慨'],
    ['害怕', '恐惧', '畏惧', '惧怕', '惊恐', '担忧', '担心', '忧虑'],
    ['惊讶', '吃惊', '震惊', '惊奇', '惊愕', '骇然'],
    ['喜欢', '喜爱', '热爱', '钟爱', '偏好', '青睐'],
    ['讨厌', '厌恶', '憎恨', '痛恨', '反感', '嫌弃'],
    ['美丽', '漂亮', '优美', '秀丽', '俊美', '美观', '迷人'],
    ['丑陋', '难看', '丑恶'],
    ['大', '巨大', '庞大', '宏大', '硕大', '宽大', '宽广', '广大', '辽阔'],
    ['小', '微小', '细小', '微弱', '袖珍', '渺小'],
    ['快', '迅速', '快速', '敏捷', '飞快', '急速', '迅捷'],
    ['慢', '缓慢', '迟缓', '慢吞吞'],
    ['好', '优秀', '出色', '卓越', '杰出', '优良', '良好', '极佳'],
    ['坏', '糟糕', '恶劣', '极差', '差劲'],
    ['重要', '重大', '关键', '核心', '首要', '至关重要'],
    ['困难', '艰难', '艰巨', '棘手', '难题', '困境'],
    ['容易', '简单', '轻易', '简便', '简易'],
    ['聪明', '机智', '聪慧', '智慧', '聪颖', '明智', '聪敏'],
    ['愚蠢', '愚笨', '蠢笨', '荒唐'],
    ['正确', '准确', '精确', '确切', '无误'],
    ['错误', '失误', '过错', '谬误', '差错'],
    ['开始', '着手', '启动', '开端', '起始', '发起', '发动'],
    ['结束', '完成', '完毕', '终止', '中止', '停止', '终结', '完结'],
    ['继续', '持续', '延续', '不断'],
    ['放弃', '抛弃', '丢弃', '遗弃', '离弃', '舍弃', '摒弃'],
    ['获得', '得到', '取得', '获取', '赢得', '博得', '收获'],
    ['失去', '丧失', '丢失', '遗失', '损失'],
    ['买', '购买', '采购', '购置'],
    ['卖', '出售', '销售', '贩卖'],
    ['增加', '增长', '增添', '添加', '增多', '扩增'],
    ['减少', '降低', '削减', '缩减', '减弱', '下降', '递减'],
    ['提高', '提升', '改善', '改进', '增进', '增强'],
    ['破坏', '毁坏', '摧毁', '损害', '损坏', '损毁', '毁灭'],
    ['保护', '维护', '守卫', '捍卫', '保卫', '防护'],
    ['帮助', '协助', '援助', '辅助', '帮扶', '资助'],
    ['需要', '需求', '必要', '必需', '须要'],
    ['允许', '准许', '许可', '容许', '批准'],
    ['禁止', '严禁', '阻止', '制止', '妨碍', '阻拦', '防止', '预防'],
    ['避免', '回避', '避开', '躲避', '逃避'],
    ['建议', '劝告', '忠告', '提议', '倡议', '意见'],
    ['回答', '答复', '回复', '应答', '回应'],
    ['询问', '盘问', '质问', '打听', '咨询'],
    ['要求', '请求', '恳求', '祈求', '索求'],
    ['命令', '指示', '指令', '号令', '下令'],
    ['同意', '赞同', '赞成', '应允', '认同'],
    ['反对', '抵制', '抗议', '排斥'],
    ['拒绝', '谢绝', '回绝', '推辞', '否决'],
    ['承认', '认可', '公认', '供认'],
    ['否认', '否定', '抵赖'],
    ['相信', '信任', '信赖', '确信', '深信'],
    ['怀疑', '质疑', '猜疑', '疑惑', '不信'],
    ['思考', '考虑', '思索', '沉思', '斟酌', '推敲'],
    ['发现', '发觉', '察觉', '觉察', '探明'],
    ['知道', '了解', '知晓', '懂得', '熟悉', '认识'],
    ['理解', '明白', '领会', '领悟', '体谅'],
    ['记住', '铭记', '牢记', '回忆', '想起', '记得'],
    ['忘记', '遗忘', '忘却', '淡忘'],
    ['决定', '决心', '判定', '裁定', '决断'],
    ['改变', '变化', '更改', '修改', '转变', '变革', '变换'],
    ['保持', '维持', '保留', '保存', '维系'],
    ['包含', '包括', '含有', '涵盖', '囊括', '容纳'],
    ['组成', '构成', '形成', '组建'],
    ['产生', '引起', '导致', '引发', '招致', '造成', '酿成'],
    ['提供', '供给', '供应', '给予', '授予'],
    ['使用', '运用', '利用', '采用', '应用', '动用'],
    ['创造', '创建', '建立', '创立', '创办', '设立', '构建'],
    ['发展', '开发', '进步', '进展', '演化'],
    ['展示', '显示', '呈现', '表现', '展现', '揭示', '显露'],
    ['说明', '解释', '阐明', '阐述', '表明', '阐释'],
    ['证明', '证实', '论证', '印证', '佐证'],
    ['声称', '宣称', '断言', '宣告', '宣布'],
    ['预测', '预言', '预计', '预料', '推测', '推断'],
    ['比较', '对比', '对照', '比拟'],
    ['区分', '分辨', '辨别', '鉴别', '识别'],
    ['连接', '联系', '结合', '联合', '关联', '衔接'],
    ['分离', '分开', '分割', '拆分', '隔离', '脱离'],
    ['代替', '替代', '取代', '替换', '顶替'],
    ['收集', '搜集', '聚集', '汇集', '采集', '集合'],
    ['分发', '分配', '散发', '散布', '派发'],
    ['花费', '消耗', '耗费', '开销', '消费'],
    ['节省', '节约', '省下', '节俭'],
    ['到达', '抵达', '达到', '赶到'],
    ['离开', '离去', '出发', '动身', '启程'],
    ['寻找', '搜寻', '探寻', '查找', '寻求', '寻觅'],
    ['观看', '观察', '注视', '凝视', '审视', '盯'],
    ['鼓励', '激励', '鼓舞', '勉励', '振奋'],
    ['安慰', '抚慰', '宽慰', '慰藉'],
    ['责备', '指责', '批评', '谴责', '斥责', '埋怨', '抱怨'],
    ['赞扬', '表扬', '称赞', '夸奖', '赞美', '颂扬', '赞赏'],
    ['欺骗', '蒙骗', '哄骗', '诈骗', '欺诈'],
    ['隐藏', '躲藏', '隐瞒', '遮掩', '潜藏', '掩藏'],
    ['揭露', '暴露', '揭发', '曝露', '抖露'],
    ['解决', '处理', '应对', '处置', '化解'],
    ['忍受', '容忍', '忍耐', '承受', '经受'],
    ['期待', '期望', '盼望', '渴望', '热望', '憧憬', '企盼'],
    ['忽略', '忽视', '无视', '漠视', '轻视'],
    ['注意', '留意', '关注', '注重', '留心'],
    ['逃跑', '逃离', '逃脱', '逃逸', '潜逃'],
    ['攻击', '进攻', '袭击', '打击', '猛攻'],
    ['防御', '抵御', '抵抗', '抗拒', '抗击'],
    ['释放', '解放', '放出', '排泄', '散发'],
    ['限制', '约束', '限定', '制约', '局限'],
    ['强迫', '逼迫', '迫使', '胁迫', '强制'],
    ['说服', '劝说', '劝服', '游说'],
    ['能力', '才能', '本领', '才干', '才华'],
    ['目的', '目标', '意图', '打算', '宗旨'],
    ['原因', '理由', '缘故', '起因', '成因'],
    ['结果', '后果', '成果', '结局', '成效'],
    ['方法', '方式', '办法', '途径', '手段', '措施'],
    ['机会', '机遇', '时机', '契机'],
    ['危险', '风险', '危机', '隐患', '险境'],
    ['安全', '平安', '稳妥', '安稳'],
    ['影响', '作用', '效应', '波及'],
    ['著名', '有名', '闻名', '知名', '赫赫有名'],
    ['普通', '常见', '平常', '一般', '寻常', '平凡'],
    ['特殊', '特别', '独特', '奇特', '与众不同'],
    ['丰富', '充足', '充裕', '丰盛', '充沛', '丰裕'],
    ['缺乏', '缺少', '短缺', '不足', '匮乏', '欠缺', '稀缺'],
    ['安静', '宁静', '平静', '寂静', '静谧', '幽静', '沉静'],
    ['明亮', '光亮', '耀眼', '灿烂', '明朗'],
    ['黑暗', '昏暗', '阴暗', '漆黑', '幽暗'],
    ['干净', '洁净', '清洁', '整洁', '纯净'],
    ['肮脏', '污秽', '脏', '邋遢', '污浊'],
    ['富裕', '富有', '富饶', '殷实', '富足'],
    ['贫穷', '贫困', '穷困', '贫乏', '清贫'],
    ['强壮', '强大', '强劲', '坚强', '雄厚', '强健'],
    ['虚弱', '软弱', '脆弱', '薄弱', '衰弱'],
    ['古老', '古代', '陈旧', '老旧', '过时'],
    ['现代', '当代', '近代', '当今'],
    ['立即', '立刻', '马上', '即刻', '顿时', '当即'],
    ['经常', '常常', '频繁', '屡次', '时常', '往常'],
    ['偶尔', '有时', '偶然', '间或'],
    ['几乎', '差不多', '将近', '近乎'],
    ['完全', '彻底', '全部', '绝对', '十足', '全然'],
    ['大概', '大约', '也许', '可能', '或许', '约莫'],
    ['必须', '一定', '务必', '必定', '必然'],
    ['当然', '自然', '无疑', '理所当然'],
    ['但是', '然而', '可是', '不过', '却'],
    ['因为', '由于', '鉴于', '缘于'],
    ['因此', '所以', '因而', '故而'],
    ['尽管', '虽然', '纵然', '即便'],
    ['疼', '痛', '疼痛', '酸痛'],
    ['反常', '异常', '不正常', '畸形'],
    ['娱乐', '消遣', '文娱'],
    ['优势', '优点', '长处', '有利条件'],
    ['思考', '想法', '思想', '思维', '观念', '见解', '看法', '观点'],
    ['全部', '所有', '整体', '全体', '总计', '总共']
  ];

  const SYNONYM_WORD_TO_GROUPS = new Map();
  SYNONYM_GROUPS.forEach((group, gIdx) => {
    for (const w of group) {
      if (!SYNONYM_WORD_TO_GROUPS.has(w)) SYNONYM_WORD_TO_GROUPS.set(w, []);
      SYNONYM_WORD_TO_GROUPS.get(w).push(gIdx);
    }
  });

  function isCleanGloss(rawGloss) {
    const g = String(rawGloss || '').trim();
    if (!g) return false;
    // 过滤原始词典中混入的残缺英文片段（如 "使personified"）
    if (/[a-zA-Z]{3,}/.test(g)) return false;
    return true;
  }

  function normalizeGlossTokens(rawGloss) {
    let str = String(rawGloss || '').trim();
    if (!str) return [];
    // 去除括号及角括号中的语境注释
    str = str
      .replace(/[（(〈\[【][^）)〉\]】]*[）)〉\]】]/g, ' ')
      .replace(/……|\.\.\./g, ' ')
      .replace(/[；;，,、/｜|]/g, ' ');
    const parts = str.split(/\s+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (let tok of parts) {
      tok = tok.replace(/[的地得了着过们]+$/g, '');
      if (tok.length >= 3 && (tok.startsWith('使') || tok.startsWith('令') || tok.startsWith('把'))) {
        tok = tok.slice(1);
      }
      tok = tok.replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, '');
      if (tok) out.push(tok.toLowerCase());
    }
    return out;
  }

  function extractGlossSemanticInfo(rawGloss) {
    const cores = normalizeGlossTokens(rawGloss);
    const coreSet = new Set(cores);
    const groups = new Set();
    const cjkChars = new Set();

    for (const c of cores) {
      const gList = SYNONYM_WORD_TO_GROUPS.get(c);
      if (gList) {
        for (const gi of gList) groups.add(gi);
      }
      // 长度 >= 3 的短语若包含同义词库里的核心双字词，也归入该同义簇
      if (c.length >= 3) {
        for (let i = 0; i <= c.length - 2; i++) {
          const sub = c.slice(i, i + 2);
          const sg = SYNONYM_WORD_TO_GROUPS.get(sub);
          if (sg) {
            for (const gi of sg) groups.add(gi);
          }
        }
      }
      for (const ch of c) {
        if (/[\u4e00-\u9fff]/.test(ch)) cjkChars.add(ch);
      }
    }
    return { cores, coreSet, groups, cjkChars };
  }

  function areSemanticInfosOverlapping(infoA, infoB, strictCharOverlap = false) {
    if (!infoA || !infoB) return false;
    for (const c of infoA.coreSet) {
      if (infoB.coreSet.has(c)) return true;
    }
    for (const g of infoA.groups) {
      if (infoB.groups.has(g)) return true;
    }
    // 2 字及以上规范核心词相互包含（如 "生气" 与 "非常生气"、"愉快" 与 "令人愉快"）
    for (const a of infoA.cores) {
      if (a.length < 2) continue;
      for (const b of infoB.cores) {
        if (b.length < 2) continue;
        if (a.includes(b) || b.includes(a)) return true;
      }
    }
    if (strictCharOverlap) {
      for (const ch of infoA.cjkChars) {
        if (infoB.cjkChars.has(ch)) return true;
      }
    }
    return false;
  }

  const entryProfileCache = new WeakMap();

  function getEntryMeaningProfile(entry) {
    if (!entry || typeof entry !== 'object') {
      return { cores: [], coreSet: new Set(), groups: new Set(), cjkChars: new Set() };
    }
    const cached = entryProfileCache.get(entry);
    if (cached) return cached;

    const cores = [];
    const coreSet = new Set();
    const groups = new Set();
    const cjkChars = new Set();

    for (const pair of (entry.s || [])) {
      if (!Array.isArray(pair) || !pair[1]) continue;
      const info = extractGlossSemanticInfo(pair[1]);
      for (const c of info.cores) {
        if (!coreSet.has(c)) {
          coreSet.add(c);
          cores.push(c);
        }
      }
      for (const g of info.groups) groups.add(g);
      for (const ch of info.cjkChars) cjkChars.add(ch);
    }

    const profile = { cores, coreSet, groups, cjkChars };
    entryProfileCache.set(entry, profile);
    return profile;
  }

  /* ==========================================================================
     真僻义识别与分级（过滤同义重复释义与残缺词条，优先跨词性/后位生僻义）
     ========================================================================== */
  const entryRareCache = new WeakMap();

  function getRareSenses(entry) {
    if (!entry || typeof entry !== 'object') return { rareSenses: [], isGoldRare: false };
    const cached = entryRareCache.get(entry);
    if (cached) return cached;

    const rawSenses = Array.isArray(entry.s) ? entry.s : [];
    const cleanSenses = rawSenses.filter(p => Array.isArray(p) && isCleanGloss(p[1]));
    const senses = cleanSenses.length > 0 ? cleanSenses : rawSenses;

    if (senses.length < 2) {
      const empty = { rareSenses: [], isGoldRare: false };
      entryRareCache.set(entry, empty);
      return empty;
    }

    const primaryPos = String(senses[0][0] || '').trim().toLowerCase();
    const primaryInfo = extractGlossSemanticInfo(senses[0][1]);
    // 将紧随其后且与第一释义近义的条目并入“主释义簇”，避免误把近义词标成僻义
    const primaryClusterInfos = [primaryInfo];

    const candidates = [];
    for (let i = 1; i < senses.length; i++) {
      const pos = String(senses[i][0] || '').trim();
      const gloss = String(senses[i][1] || '').trim();
      if (!gloss || !isCleanGloss(gloss)) continue;
      const info = extractGlossSemanticInfo(gloss);
      const isCloseToPrimary = primaryClusterInfos.some(pInfo => areSemanticInfosOverlapping(pInfo, info, true));
      if (isCloseToPrimary) {
        if (i <= 2) primaryClusterInfos.push(info);
        continue;
      }
      const posLower = pos.toLowerCase();
      const isCrossPos = Boolean(primaryPos && posLower && posLower !== primaryPos);
      // 跨词性僻义优先，其次按词典顺位越靠后越偏僻
      const priority = (isCrossPos ? 100 : 0) + i * 10 + (senses.length >= 3 ? 5 : 0);
      candidates.push({ pos, gloss, isCrossPos, index: i, priority });
    }

    candidates.sort((a, b) => b.priority - a.priority);
    const rareSenses = candidates.map(c => [c.pos, c.gloss]);
    const hasCrossPos = candidates.some(c => c.isCrossPos);
    const isGoldRare = rareSenses.length > 0 && (hasCrossPos || senses.length >= 3);

    const res = { rareSenses, isGoldRare };
    entryRareCache.set(entry, res);
    return res;
  }

  /* ==========================================================================
     释义格式化（支持 dom_rare / sig_trim1 / sig_trim2 独立叠加）
     - 默认：展示词性，最多保留 3 条释义
     - 剥离：词性失真 I (noPos=true)：选择题隐藏词性
     - 截断：孤义孤岛 II (maxGlosses=2)：选择题每词最多保留 2 条释义
     - 畸变：僻义沉降 (rare=true)：仅抽取与第一顺位语义显著不同的真实僻义
     ========================================================================== */
  function formatWordMeaningDetail(entry, opts = {}) {
    const rare = Boolean(opts.rare);
    const noPos = typeof opts.noPos === 'boolean'
      ? opts.noPos
      : (typeof opts.trimLevel === 'number' && opts.trimLevel >= 1);
    const maxGlosses = typeof opts.maxGlosses === 'number'
      ? Math.max(1, opts.maxGlosses)
      : (opts.trim2 ? 2 : (opts.single ? 1 : 3));

    const rawSenses = Array.isArray(entry && entry.s) ? entry.s : [];
    const cleanSenses = rawSenses.filter(p => Array.isArray(p) && isCleanGloss(p[1]));
    const senses = cleanSenses.length > 0 ? cleanSenses : rawSenses;
    if (senses.length === 0) return { text: '---', isNonPrimary: false };

    let ordered = senses;
    let isNonPrimary = false;
    let effectiveMax = maxGlosses;

    if (rare && senses.length >= 2) {
      const { rareSenses } = getRareSenses(entry);
      if (rareSenses.length > 0) {
        ordered = rareSenses;
        isNonPrimary = true;
        // 僻义展示保持精炼（最多 2 条真实僻义，受 sig_trim2 进一步约束）
        effectiveMax = Math.min(maxGlosses, 2);
      }
    }

    const picked = [];
    if (effectiveMax <= 1) {
      for (const [pos, g] of ordered) {
        if (!g) continue;
        picked.push([pos || '', g]);
        break;
      }
      if (picked.length === 0) {
        picked.push([ordered[0][0] || '', ordered[0][1]]);
      }
    } else {
      // 优先展示多个词性的释义（轮询各词性最多取 effectiveMax 条）
      const posOrder = [];
      const posBuckets = new Map();
      for (const [pos, g] of ordered) {
        if (!g) continue;
        const k = pos || '';
        if (!posBuckets.has(k)) {
          posBuckets.set(k, []);
          posOrder.push(k);
        }
        const bucket = posBuckets.get(k);
        if (!bucket.includes(g)) bucket.push(g);
      }

      if (posOrder.length >= 2) {
        const seenGlobal = new Set();
        let depth = 0;
        while (picked.length < effectiveMax) {
          let progressed = false;
          for (const k of posOrder) {
            const bucket = posBuckets.get(k);
            if (depth < bucket.length) {
              progressed = true;
              const g = bucket[depth];
              if (!seenGlobal.has(`${k}|${g}`)) {
                seenGlobal.add(`${k}|${g}`);
                picked.push([k, g]);
                if (picked.length >= effectiveMax) break;
              }
            }
          }
          if (!progressed) break;
          depth++;
        }
      } else {
        const seenGloss = new Set();
        for (const [pos, g] of ordered) {
          if (!g || seenGloss.has(g)) continue;
          seenGloss.add(g);
          picked.push([pos || '', g]);
          if (picked.length >= effectiveMax) break;
        }
      }
    }

    if (noPos) {
      const uniqueGlosses = [];
      for (const [, g] of picked) {
        if (!uniqueGlosses.includes(g)) uniqueGlosses.push(g);
      }
      return { text: uniqueGlosses.join('；'), isNonPrimary };
    }

    const byPos = new Map();
    for (const [pos, g] of picked) {
      const k = pos || '';
      if (!byPos.has(k)) byPos.set(k, []);
      if (!byPos.get(k).includes(g)) byPos.get(k).push(g);
    }
    const parts = [];
    for (const [pos, list] of byPos.entries()) {
      parts.push(pos ? `${pos} ${list.join('，')}` : list.join('，'));
    }
    return { text: parts.join('；'), isNonPrimary };
  }

  function formatWordMeaning(entry, opts = {}) {
    return formatWordMeaningDetail(entry, opts).text;
  }

  function formatAllSenses(entry) {
    const senses = Array.isArray(entry && entry.s) ? entry.s : [];
    if (senses.length === 0) return '---';
    const byPos = new Map();
    for (const pair of senses) {
      if (!Array.isArray(pair)) continue;
      const pos = String(pair[0] || '').trim();
      const g = String(pair[1] || '').trim();
      if (!g) continue;
      if (!byPos.has(pos)) byPos.set(pos, []);
      if (!byPos.get(pos).includes(g)) byPos.get(pos).push(g);
    }
    const parts = [];
    for (const [pos, list] of byPos.entries()) {
      parts.push(pos ? `${pos} ${list.join('，')}` : list.join('，'));
    }
    return parts.length > 0 ? parts.join('；') : '---';
  }

  function formatFullMeaning(entry) {
    return formatAllSenses(entry);
  }

  /* ==========================================================================
     形近词 / 同词根混淆项挖掘（用于 sig_confuse 畸变：同源镜像）
     ========================================================================== */
  function hasMeaningOverlap(entryA, entryB) {
    if (!entryA || !entryB) return false;
    const profA = getEntryMeaningProfile(entryA);
    const profB = getEntryMeaningProfile(entryB);
    return areSemanticInfosOverlapping(profA, profB, false);
  }

  function findConfusableEntries(targetEntry, pool, maxCount = 3) {
    const target = String(targetEntry.w || '').toLowerCase();
    const tClean = target.replace(/[^a-z]/g, '');
    const tLen = tClean.length;
    if (tLen < 2 || !Array.isArray(pool) || pool.length === 0) return [];

    const results = [];
    const usedWords = new Set([target]);

    // 1. 优先匹配词典内置衍生词 / 同词根词 (d)
    if (Array.isArray(targetEntry.d) && targetEntry.d.length > 0) {
      const derivSet = new Set(targetEntry.d.map(x => String(x).toLowerCase()));
      for (const cand of pool) {
        const cw = cand.w.toLowerCase();
        if (derivSet.has(cw) && !usedWords.has(cw) && !hasMeaningOverlap(targetEntry, cand)) {
          usedWords.add(cw);
          results.push(cand);
          if (results.length >= maxCount) return results;
        }
      }
    }

    // 2. 在当前词库中计算形近/同词根得分
    const scored = [];
    const maxLenDiff = tLen >= 7 ? 3 : 2;
    const maxDist = tLen <= 4 ? 2 : (tLen <= 7 ? 3 : 4);
    const tPre3 = tLen >= 3 ? tClean.slice(0, 3) : tClean.slice(0, 2);
    const tPre4 = tLen >= 5 ? tClean.slice(0, 4) : '';
    const tSuf3 = tLen >= 4 ? tClean.slice(-3) : '';

    for (let i = 0; i < pool.length; i++) {
      const cand = pool[i];
      const cw = cand.w.toLowerCase();
      if (usedWords.has(cw)) continue;
      const cClean = cw.replace(/[^a-z]/g, '');
      const cLen = cClean.length;
      if (cLen < 2) continue;

      const lenDiff = Math.abs(cLen - tLen);
      const sharedRoot4 = tPre4 && cClean.startsWith(tPre4);
      if (!sharedRoot4 && lenDiff > maxLenDiff) continue;

      const sameFirst = tClean[0] === cClean[0];
      const sameLast = tClean[tLen - 1] === cClean[cLen - 1];
      if (!sharedRoot4 && !sameFirst && !sameLast && lenDiff > 1) continue;

      const dist = calcLevenshtein(tClean, cClean);
      if (!sharedRoot4 && dist > maxDist) continue;
      if (hasMeaningOverlap(targetEntry, cand)) continue;

      let score = (14 - dist * 2.6) - lenDiff * 0.5;
      if (sharedRoot4) score += 6;
      else if (tLen >= 3 && cClean.startsWith(tPre3)) score += 3.8;
      else if (cClean.slice(0, 2) === tClean.slice(0, 2)) score += 2.2;
      else if (sameFirst) score += 0.9;

      if (tSuf3 && cClean.endsWith(tSuf3)) score += 2.6;
      else if (sameLast) score += 0.6;

      scored.push({ cand, score });
    }

    scored.sort((a, b) => b.score - a.score);
    for (let i = 0; i < scored.length && results.length < maxCount; i++) {
      const cand = scored[i].cand;
      const cw = cand.w.toLowerCase();
      if (!usedWords.has(cw)) {
        usedWords.add(cw);
        results.push(cand);
      }
    }
    return results;
  }

  /* ==========================================================================
     题目构造器（选择题 / 逆转选择题 / 词组搭配 / 单词默写 / 词组默写 / 追击题）
     ========================================================================== */
  function buildWordMcqQuestion(targetEntry, fullWordPool, opts = {}) {
    const optionCount = opts.opt6 ? 6 : 4;
    const isReversed = Boolean(opts.reversed);
    const useConfuse = Boolean(opts.confuse);
    const fmtOpts = {
      rare: Boolean(opts.rare),
      noPos: typeof opts.noPos === 'boolean' ? opts.noPos : Boolean(opts.trimLevel >= 1),
      maxGlosses: typeof opts.maxGlosses === 'number'
        ? opts.maxGlosses
        : (opts.trim2 ? 2 : (opts.single ? 1 : 3))
    };

    const targetDetail = formatWordMeaningDetail(targetEntry, fmtOpts);
    const targetDisplayMeaning = targetDetail.text;
    const targetIsNonPrimary = targetDetail.isNonPrimary;
    const usedWords = new Set([targetEntry.w.toLowerCase()]);
    const usedDisplayText = new Set([isReversed ? targetEntry.w.toLowerCase() : targetDisplayMeaning]);
    const distractorEntries = [];

    const hasAnySynonymConflict = (cand) => {
      if (hasMeaningOverlap(targetEntry, cand)) return true;
      for (const d of distractorEntries) {
        if (hasMeaningOverlap(d.entry, cand)) return true;
      }
      return false;
    };

    // 若激活畸变：同源镜像，优先注入形近词/同词根干扰项（严格排除同义词）
    if (useConfuse) {
      const wantedConfuse = Math.min(optionCount - 1, Math.max(2, Math.floor((optionCount - 1) * 0.75)));
      const confusables = findConfusableEntries(targetEntry, fullWordPool, wantedConfuse + 6);
      for (const c of confusables) {
        if (distractorEntries.length >= wantedConfuse) break;
        const cw = c.w.toLowerCase();
        if (usedWords.has(cw) || hasAnySynonymConflict(c)) continue;
        const cd = formatWordMeaningDetail(c, fmtOpts);
        const cm = cd.text;
        const key = isReversed ? cw : cm;
        if (!usedDisplayText.has(key)) {
          usedWords.add(cw);
          usedDisplayText.add(key);
          distractorEntries.push({ entry: c, meaning: cm, isNonPrimary: cd.isNonPrimary, isConfusable: true });
        }
      }
    }

    // 随机补足剩余干扰项（严格避免同义词；僻义沉降激活时前半轮优先抽取同样具有真实僻义的词，避免“僻义”标注泄露答案）
    let guard = 0;
    const poolLen = fullWordPool.length;
    while (distractorEntries.length < optionCount - 1 && guard < 600 && poolLen > 0) {
      guard++;
      const cand = fullWordPool[Math.floor(Math.random() * poolLen)];
      if (!cand) continue;
      if (fmtOpts.rare && targetIsNonPrimary && guard < 320 && getRareSenses(cand).rareSenses.length === 0) {
        continue;
      }
      const cw = cand.w.toLowerCase();
      if (usedWords.has(cw) || hasAnySynonymConflict(cand)) continue;
      const cd = formatWordMeaningDetail(cand, fmtOpts);
      const cm = cd.text;
      const key = isReversed ? cw : cm;
      if (usedDisplayText.has(key)) continue;
      usedWords.add(cw);
      usedDisplayText.add(key);
      distractorEntries.push({ entry: cand, meaning: cm, isNonPrimary: cd.isNonPrimary, isConfusable: false });
    }

    const rawOptions = [
      {
        word: targetEntry.w,
        phone: targetEntry.p || '',
        meaning: targetDisplayMeaning,
        fullMeaning: formatFullMeaning(targetEntry),
        entry: targetEntry,
        isCorrect: true,
        isConfusable: false,
        isNonPrimary: targetIsNonPrimary
      },
      ...distractorEntries.map(d => ({
        word: d.entry.w,
        phone: d.entry.p || '',
        meaning: d.meaning,
        fullMeaning: formatFullMeaning(d.entry),
        entry: d.entry,
        isCorrect: false,
        isConfusable: d.isConfusable,
        isNonPrimary: Boolean(d.isNonPrimary)
      }))
    ];

    const options = shuffle(rawOptions);
    const correctIdx = options.findIndex(o => o.isCorrect);

    return {
      id: `q_mcq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: isReversed ? 'word_mcq_rev' : 'word_mcq',
      prompt: isReversed ? targetDisplayMeaning : targetEntry.w,
      promptSub: isReversed ? '' : (targetEntry.p || ''),
      isPromptNonPrimary: Boolean(isReversed && targetIsNonPrimary),
      word: targetEntry.w,
      meaning: targetDisplayMeaning,
      fullMeaning: formatFullMeaning(targetEntry),
      entry: targetEntry,
      options,
      correctIdx,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || '',
      hasConfusableTrap: options.some(o => o.isConfusable)
    };
  }

  function buildSpellQuestion(targetEntry, opts = {}) {
    const allMeaning = formatAllSenses(targetEntry);
    const meaning = (opts.forceOverride && opts.overrideMeaning)
      ? String(opts.overrideMeaning).trim()
      : ((allMeaning && allMeaning !== '---') ? allMeaning : (opts.overrideMeaning || '---'));
    return {
      id: `q_spell_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'spell',
      prompt: meaning,
      word: targetEntry.w,
      phone: targetEntry.p || '',
      meaning,
      fullMeaning: (allMeaning && allMeaning !== '---') ? allMeaning : meaning,
      entry: targetEntry,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || ''
    };
  }

  function buildPhraseQuestion(phraseEntry, fullWordPool, opts = {}) {
    const { targetWords, chips } = generatePhraseChips(phraseEntry, fullWordPool);
    const promptMeaning = (opts.overrideMeaning && String(opts.overrideMeaning).trim()) || phraseEntry.m;
    return {
      id: `q_phr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'phrase',
      prompt: promptMeaning,
      word: phraseEntry.w,
      coreWord: phraseEntry.pw || '',
      meaning: promptMeaning,
      fullMeaning: phraseEntry.m,
      phraseEntry,
      targetWords,
      chips,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || ''
    };
  }

  function buildPhraseSpellQuestion(phraseEntry, opts = {}) {
    const targetWords = pickPhraseTargetWords(phraseEntry.w);
    const tokens = [];
    const fillableWords = [];
    const chunkStarts = [];
    let offset = 0;

    for (const tw of targetWords) {
      if (isFixedPhraseToken(tw)) {
        tokens.push({ text: tw, fixed: true });
      } else {
        let clean = String(tw).trim();
        if (clean.includes('/') && !/^[（(].*[）)]$/.test(clean)) {
          const parts = clean.split('/').map(p => p.trim()).filter(Boolean);
          if (parts.length > 0) clean = parts[Math.floor(Math.random() * parts.length)];
        }
        tokens.push({
          text: clean,
          fixed: false,
          chunkIdx: fillableWords.length,
          start: offset,
          length: clean.length
        });
        chunkStarts.push(offset);
        fillableWords.push(clean);
        offset += clean.length;
      }
    }

    const promptMeaning = (opts.overrideMeaning && String(opts.overrideMeaning).trim()) || phraseEntry.m;
    return {
      id: `q_phrspl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'phrase_spell',
      prompt: promptMeaning,
      word: phraseEntry.w,
      coreWord: phraseEntry.pw || '',
      meaning: promptMeaning,
      fullMeaning: phraseEntry.m,
      phraseEntry,
      targetWords,
      tokens,
      fillableWords,
      chunkStarts,
      totalLetters: offset,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || ''
    };
  }

  /**
   * 构造语境选择题（给出一句例句，高亮目标词，在 4 个选项中选出该词在此语境中的正确释义）
   * - 所有选项统一显示单条完整释义（不将多个不同词性以「；」拼在同一选项内）
   * - 干扰项优先抽取目标词以「；」隔开的其他释义或不同词性的释义，再从词库抽取单条完整释义补足
   */
  function pickSingleSenseForContext(entry, noPos) {
    const rawSenses = Array.isArray(entry && entry.s) ? entry.s : [];
    const cleanSenses = rawSenses.filter(p => Array.isArray(p) && isCleanGloss(p[1]));
    const senses = cleanSenses.length > 0 ? cleanSenses : rawSenses;
    if (senses.length === 0) return '---';

    const byPos = new Map();
    const posOrder = [];
    for (const pair of senses) {
      if (!Array.isArray(pair)) continue;
      const pos = String(pair[0] || '').trim();
      const g = String(pair[1] || '').trim();
      if (!g) continue;
      if (!byPos.has(pos)) {
        byPos.set(pos, []);
        posOrder.push(pos);
      }
      if (!byPos.get(pos).includes(g)) {
        byPos.get(pos).push(g);
      }
    }
    if (posOrder.length === 0) return '---';

    const chosenPos = posOrder[Math.floor(Math.random() * posOrder.length)];
    const glossList = byPos.get(chosenPos) || [];
    const glossText = glossList.slice(0, 3).join('，');
    if (!glossText) return '---';
    return (!noPos && chosenPos) ? `${chosenPos} ${glossText}` : glossText;
  }

  function buildContextMcqQuestion(ctxItem, wordEntry, fullWordPool, opts = {}) {
    const noPos = Boolean(opts.noPos);
    const useConfuse = Boolean(opts.confuse);
    const formatCtxSense = (pos, gloss) => {
      const g = String(gloss || '').trim();
      const p = String(pos || '').trim();
      if (!g) return '---';
      return (!noPos && p) ? `${p} ${g}` : g;
    };

    const targetPos = String(ctxItem.pos || '').trim();
    const targetDisplay = formatCtxSense(targetPos, ctxItem.m);
    const targetInfo = extractGlossSemanticInfo(ctxItem.m);
    const targetWord = ctxItem.w;
    const targetKey = String(targetWord || '').toLowerCase();
    const targetFullMeaning = wordEntry ? formatFullMeaning(wordEntry) : targetDisplay;

    const usedDisplay = new Set([targetDisplay]);
    const distractorInfos = [targetInfo];
    const distractors = [];

    const overlapsExisting = (info) => distractorInfos.some(existing => areSemanticInfosOverlapping(existing, info, false));

    // 1. 优先从该词其他释义与不同词性中抽取 1-2 个高辨析度同词干扰项
    const altCandidates = [];
    const seenAltKey = new Set();
    if (Array.isArray(ctxItem.alt) && ctxItem.alt.length > 0) {
      for (const pair of ctxItem.alt) {
        if (!Array.isArray(pair) || !pair[1]) continue;
        const p = String(pair[0] || '').trim();
        const g = String(pair[1] || '').trim();
        if (!g) continue;
        const k = `${p}|${g}`;
        if (!seenAltKey.has(k)) {
          seenAltKey.add(k);
          altCandidates.push([p, g]);
        }
      }
    }
    if (wordEntry && Array.isArray(wordEntry.s) && wordEntry.s.length > 0) {
      const byPos = new Map();
      for (const pair of wordEntry.s) {
        if (!Array.isArray(pair) || !pair[1] || !isCleanGloss(pair[1])) continue;
        const p = String(pair[0] || '').trim();
        const g = String(pair[1] || '').trim();
        if (!byPos.has(p)) byPos.set(p, []);
        if (!byPos.get(p).includes(g)) byPos.get(p).push(g);
      }
      for (const [p, list] of byPos.entries()) {
        const g = list.slice(0, 3).join('，');
        const k = `${p}|${g}`;
        if (g && !seenAltKey.has(k)) {
          seenAltKey.add(k);
          altCandidates.push([p, g]);
        }
      }
    }

    if (altCandidates.length > 0) {
      const crossPos = shuffle(altCandidates.filter(([p]) => Boolean(targetPos && p && p !== targetPos)));
      const samePos = shuffle(altCandidates.filter(([p]) => !targetPos || !p || p === targetPos));
      const orderedAlt = [...crossPos, ...samePos];
      for (const pair of orderedAlt) {
        if (distractors.length >= 2) break;
        const altPos = String(pair[0] || '').trim();
        const altGloss = String(pair[1] || '').trim();
        if (!altGloss) continue;
        const text = formatCtxSense(altPos, altGloss);
        if (usedDisplay.has(text)) continue;
        const altInfo = extractGlossSemanticInfo(altGloss);
        const isDifferentPosVisible = Boolean(!noPos && targetPos && altPos && altPos !== targetPos);
        if (!isDifferentPosVisible && overlapsExisting(altInfo)) continue;
        if (isDifferentPosVisible && altGloss === String(ctxItem.m || '').trim()) continue;
        usedDisplay.add(text);
        distractorInfos.push(altInfo);
        distractors.push({
          word: targetWord,
          phone: (wordEntry && wordEntry.p) || '',
          meaning: text,
          fullMeaning: targetFullMeaning,
          entry: wordEntry || null,
          isCorrect: false,
          isSameWordSense: true,
          isConfusable: false,
          isNonPrimary: false
        });
      }
    }

    // 2. 若启用同源镜像，优先混入形近词单条释义作为干扰项
    const usedWords = new Set([targetKey]);
    if (useConfuse && wordEntry && Array.isArray(fullWordPool) && fullWordPool.length > 0) {
      const confusables = findConfusableEntries(wordEntry, fullWordPool, 5);
      for (const cand of confusables) {
        if (distractors.length >= 3) break;
        const cw = cand.w.toLowerCase();
        if (usedWords.has(cw)) continue;
        const cm = pickSingleSenseForContext(cand, noPos);
        if (!cm || cm === '---' || usedDisplay.has(cm)) continue;
        const cInfo = extractGlossSemanticInfo(cm);
        if (overlapsExisting(cInfo)) continue;
        usedWords.add(cw);
        usedDisplay.add(cm);
        distractorInfos.push(cInfo);
        distractors.push({
          word: cand.w,
          phone: cand.p || '',
          meaning: cm,
          fullMeaning: formatFullMeaning(cand),
          entry: cand,
          isCorrect: false,
          isSameWordSense: false,
          isConfusable: true,
          isNonPrimary: false
        });
      }
    }

    // 3. 从词库随机补足至 4 个选项（每项仅展示单条完整释义，严格排除语义重叠）
    let guard = 0;
    const poolLen = Array.isArray(fullWordPool) ? fullWordPool.length : 0;
    while (distractors.length < 3 && guard < 500 && poolLen > 0) {
      guard++;
      const cand = fullWordPool[Math.floor(Math.random() * poolLen)];
      if (!cand) continue;
      const cw = cand.w.toLowerCase();
      if (usedWords.has(cw)) continue;
      const cm = pickSingleSenseForContext(cand, noPos);
      if (!cm || cm === '---' || usedDisplay.has(cm)) continue;
      const cInfo = extractGlossSemanticInfo(cm);
      if (overlapsExisting(cInfo)) continue;
      usedWords.add(cw);
      usedDisplay.add(cm);
      distractorInfos.push(cInfo);
      distractors.push({
        word: cand.w,
        phone: cand.p || '',
        meaning: cm,
        fullMeaning: formatFullMeaning(cand),
        entry: cand,
        isCorrect: false,
        isSameWordSense: false,
        isConfusable: false,
        isNonPrimary: false
      });
    }

    const rawOptions = [
      {
        word: targetWord,
        phone: (wordEntry && wordEntry.p) || '',
        meaning: targetDisplay,
        fullMeaning: targetFullMeaning,
        entry: wordEntry || null,
        isCorrect: true,
        isSameWordSense: true,
        isConfusable: false,
        isNonPrimary: false
      },
      ...distractors
    ];

    const options = shuffle(rawOptions);
    const correctIdx = options.findIndex(o => o.isCorrect);

    return {
      id: `q_ctx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'context_mcq',
      prompt: ctxItem.en,
      promptSub: '',
      highlightWord: ctxItem.hit || targetWord,
      sentenceZh: ctxItem.zh || '',
      word: targetWord,
      coreWord: targetWord,
      phone: (wordEntry && wordEntry.p) || '',
      meaning: targetDisplay,
      fullMeaning: targetFullMeaning,
      entry: wordEntry || null,
      ctxItem,
      options,
      correctIdx,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || ''
    };
  }

  /**
   * 构造考研真题考题（源自红宝书(2027) itemType === 'exam'）
   */
  function buildExamQuestion(examItem, wordMap, opts = {}) {
    const coreWord = String(examItem.pw || '').trim();
    const coreEntry = (coreWord && wordMap && wordMap.get(coreWord.toLowerCase())) || null;
    const ansIdx = Number(examItem.a) || 0;
    const optLetters = ['A', 'B', 'C', 'D'];
    const rawOpts = Array.isArray(examItem.o) ? examItem.o : [];
    const options = rawOpts.map((text, idx) => ({
      word: text,
      meaning: text,
      fullMeaning: text,
      isCorrect: idx === ansIdx
    }));
    const correctText = rawOpts[ansIdx] || '';
    const answerTag = `${optLetters[ansIdx] || (ansIdx + 1)}. ${correctText}`;
    const summaryMeaning = examItem.t
      ? `答案 ${answerTag} · ${examItem.t}`
      : `答案 ${answerTag}`;

    return {
      id: `q_exam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'exam',
      prompt: examItem.q,
      promptSub: '',
      word: coreWord || correctText,
      coreWord: coreWord || '',
      phone: (coreEntry && coreEntry.p) || '',
      meaning: summaryMeaning,
      fullMeaning: examItem.n ? `${summaryMeaning}｜${examItem.n}` : summaryMeaning,
      examAnswerText: answerTag,
      examTranslation: examItem.t || '',
      examAnalysis: examItem.n || '',
      entry: coreEntry,
      examItem,
      options,
      correctIdx: ansIdx,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || ''
    };
  }

  /**
   * 在当前词库及已加载词库中查找与错误作答一致的词条（供小结页展示词条对照）
   */
  function lookupLexiconMatch(rawAnswer, qType, domainData) {
    const raw = String(rawAnswer || '').trim();
    if (!raw || raw === '已跳过') return null;

    const clean = raw
      .replace(/^[A-Fa-f]\s*[.．、:：)]\s*/, '')
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (!clean) return null;

    const domains = [];
    if (domainData) domains.push(domainData);
    for (const d of Object.values(lexiconStore)) {
      if (d && d !== domainData) domains.push(d);
    }

    const searchWordExact = (token) => {
      const t = String(token || '').trim().toLowerCase();
      if (!t || !/^[a-zA-Z'-]{2,26}$/.test(t)) return null;
      for (const d of domains) {
        if (!Array.isArray(d.words)) continue;
        const hit = d.words.find(x => x && String(x.w || '').toLowerCase() === t);
        if (hit) {
          return {
            word: hit.w,
            phone: hit.p || '',
            meaning: formatFullMeaning(hit),
            kind: 'word'
          };
        }
      }
      return null;
    };

    const searchPhraseExact = (phraseStr) => {
      const p = String(phraseStr || '').trim().toLowerCase();
      if (!p || !p.includes(' ')) return null;
      for (const d of domains) {
        if (!Array.isArray(d.phrases)) continue;
        const hit = d.phrases.find(x => x && normalizePhraseApostrophe(x.w).replace(/\s+/g, ' ').trim().toLowerCase() === p);
        if (hit) {
          return {
            word: hit.w,
            phone: '',
            meaning: hit.m || '',
            kind: 'phrase'
          };
        }
      }
      return null;
    };

    if (qType === 'phrase' || qType === 'phrase_spell') {
      const pHit = searchPhraseExact(clean);
      if (pHit) return pHit;
      if (!clean.includes(' ')) return searchWordExact(clean);
      return null;
    }

    // 单词默写 / 考题选项等：先查精确词组或单词，再对单词屈折形式做轻量词干回退
    if (clean.includes(' ')) {
      const pHit = searchPhraseExact(clean);
      if (pHit) return pHit;
      const tokens = clean.split(/\s+/).filter(tok => /^[a-z'-]{3,}$/.test(tok) && !STOP_FUNCTION_WORDS.has(tok));
      for (const tok of tokens) {
        const hit = searchWordExact(tok);
        if (hit) return hit;
      }
      return null;
    }

    const exactWord = searchWordExact(clean);
    if (exactWord) return exactWord;

    // 对考题中出现的词形变化（如 kept / maintained / hiring）尝试轻量还原查词
    if (qType === 'exam') {
      const candidates = [];
      if (clean.endsWith('ing') && clean.length > 5) {
        candidates.push(clean.slice(0, -3), clean.slice(0, -3) + 'e');
      }
      if (clean.endsWith('ed') && clean.length > 4) {
        candidates.push(clean.slice(0, -2), clean.slice(0, -1));
      }
      if (clean.endsWith('ies') && clean.length > 4) {
        candidates.push(clean.slice(0, -3) + 'y');
      } else if (clean.endsWith('es') && clean.length > 4) {
        candidates.push(clean.slice(0, -2), clean.slice(0, -1));
      } else if (clean.endsWith('s') && clean.length > 3) {
        candidates.push(clean.slice(0, -1));
      }
      for (const c of candidates) {
        const hit = searchWordExact(c);
        if (hit) return hit;
      }
    }

    return null;
  }

  /**
   * 构造追击追加题：
   *  - haz_chase2: 追击：错义反噬 -> 看刚才误选释义，选出其对应的正确英文单词 (ZH->EN MCQ)
   *  - haz_chase3: 追击：铭刻     -> 看刚才误选释义，默写出其对应的正确英文单词 (Spelling)
   */
  function buildChaseQuestion(wrongOption, chaseMode, fullWordPool, activeSet, sourceWord) {
    const targetEntry = wrongOption.entry || {
      w: wrongOption.word,
      p: wrongOption.phone || '',
      s: [['', wrongOption.meaning || wrongOption.fullMeaning || '']]
    };
    const isOpt6 = activeSet.has('sig_opt6');
    const isConfuse = activeSet.has('sig_confuse');
    const isRare = activeSet.has('dom_rare') && Math.random() < 0.7;
    const noPos = activeSet.has('sig_trim1');
    const maxGlosses = activeSet.has('sig_trim2') ? 2 : 3;

    // 追击：铭刻仅对纯字母单词生成默写追击（避免带连字符/撇号词在移动端软键盘无法输入）
    if (chaseMode === 'haz_chase3' && /^[a-zA-Z]{2,16}$/.test(String(targetEntry.w || ''))) {
      return buildSpellQuestion(targetEntry, {
        overrideMeaning: wrongOption.meaning || wrongOption.fullMeaning,
        isChase: true,
        chaseLabel: '追击：铭刻',
        chaseSourceWord: sourceWord || ''
      });
    }

    // haz_chase2: 错义反噬（或特殊词形追击降级）-> 选出错误释义对应的单词
    const q = buildWordMcqQuestion(targetEntry, fullWordPool, {
      reversed: true,
      opt6: isOpt6,
      confuse: isConfuse,
      rare: isRare,
      noPos,
      maxGlosses,
      isChase: true,
      chaseLabel: chaseMode === 'haz_chase3' ? '追击：铭刻' : (chaseMode === 'haz_chase_all' ? '追击：全域反噬' : '追击：错义反噬'),
      chaseSourceWord: sourceWord || ''
    });
    if (wrongOption.meaning) {
      q.prompt = wrongOption.meaning;
      q.meaning = wrongOption.meaning;
      q.isPromptNonPrimary = Boolean(wrongOption.isNonPrimary);
    }
    return q;
  }

  /**
   * 提取某词条的「其他释义」（优先非首位的独立释义，供全域追击用于词组/默写题）
   */
  function pickAlternateWordSenseText(entry, currentMeaning = '') {
    if (!entry || !Array.isArray(entry.s) || entry.s.length === 0) return '';
    const { rareSenses } = getRareSenses(entry);
    if (rareSenses.length > 0) {
      const [pos, g] = rareSenses[Math.floor(Math.random() * Math.min(2, rareSenses.length))];
      return pos ? `${pos} ${g}` : g;
    }
    if (entry.s.length >= 2) {
      const curLow = String(currentMeaning || '').toLowerCase();
      for (let i = entry.s.length - 1; i >= 1; i--) {
        const [pos, g] = entry.s[i];
        if (!g || !isCleanGloss(g)) continue;
        if (!curLow || !curLow.includes(g.toLowerCase())) {
          return pos ? `${pos} ${g}` : g;
        }
      }
      const [pos, g] = entry.s[entry.s.length - 1];
      return pos ? `${pos} ${g}` : g;
    }
    return '';
  }

  /**
   * 构造全域追击题（haz_chase_all）：
   * - word_mcq / word_mcq_rev：沿用错义反噬/铭刻追击
   * - exam / context_mcq：改为单词选择题（考察题目核心单词）
   * - spell：改为该词的其他释义继续追击
   * - phrase / phrase_spell：改为该词组/核心词的其他释义进行追击
   */
  function buildUniversalChaseQuestion(q, wrongOption, domainData, activeSet) {
    const allWords = Array.isArray(domainData && domainData.words) ? domainData.words : [];
    const wordMap = new Map(allWords.map(w => [String(w.w || '').toLowerCase(), w]));
    const mcqOpts = {
      opt6: activeSet.has('sig_opt6'),
      confuse: activeSet.has('sig_confuse'),
      rare: activeSet.has('dom_rare'),
      noPos: activeSet.has('sig_trim1'),
      maxGlosses: activeSet.has('sig_trim2') ? 2 : 3
    };

    // 1. 单词选择题：优先使用已选的追击模式，否则使用全域反噬（错义逆向选词）
    if (q.type === 'word_mcq' || q.type === 'word_mcq_rev') {
      const chaseMode = activeSet.has('haz_chase3')
        ? 'haz_chase3'
        : (activeSet.has('haz_chase2') ? 'haz_chase2' : 'haz_chase_all');
      const targetOpt = wrongOption || (q.options && q.options[q.correctIdx]) || {
        word: q.word,
        phone: q.promptSub || '',
        meaning: q.meaning,
        fullMeaning: q.fullMeaning || q.meaning,
        entry: q.entry
      };
      return buildChaseQuestion(targetOpt, chaseMode, allWords, activeSet, q.word);
    }

    // 2. 考题 & 语境选择题：改为单词选择题（考察题目核心单词）
    if (q.type === 'exam' || q.type === 'context_mcq') {
      const coreKey = String(q.coreWord || q.word || '').trim().toLowerCase();
      const coreEntry = wordMap.get(coreKey) || q.entry || {
        w: q.coreWord || q.word,
        p: q.phone || '',
        s: [['', q.meaning || '---']]
      };
      return buildWordMcqQuestion(coreEntry, allWords, {
        ...mcqOpts,
        reversed: false,
        isChase: true,
        chaseLabel: '追击：核心词反噬',
        chaseSourceWord: coreEntry.w
      });
    }

    // 3. 单词默写：改成该词的其他释义进行追击
    if (q.type === 'spell') {
      const entry = wordMap.get(String(q.word || '').toLowerCase()) || q.entry || {
        w: q.word,
        p: q.phone || '',
        s: [['', q.meaning || '---']]
      };
      const altSense = pickAlternateWordSenseText(entry, '');
      return buildSpellQuestion(entry, {
        overrideMeaning: altSense || q.meaning,
        forceOverride: Boolean(altSense),
        isChase: true,
        chaseLabel: altSense ? '追击：别义铭刻' : '追击：全域铭刻',
        chaseSourceWord: entry.w
      });
    }

    // 4. 词组搭配 / 词组默写：优先抽取该词组的其他释义，其次抽取核心词的其他释义
    if (q.type === 'phrase' || q.type === 'phrase_spell') {
      const fullM = String(q.fullMeaning || q.meaning || '');
      const segments = fullM.split(/[；;，,]/).map(s => s.trim()).filter(Boolean);
      const uniqueSegs = Array.from(new Set(segments));
      const pEntry = q.phraseEntry || { w: q.word, m: fullM, pw: q.coreWord || '' };

      if (uniqueSegs.length >= 2) {
        const altMeaning = uniqueSegs[uniqueSegs.length - 1];
        if (q.type === 'phrase_spell' && q.totalLetters) {
          return buildPhraseSpellQuestion(pEntry, {
            overrideMeaning: altMeaning,
            isChase: true,
            chaseLabel: '追击：别义词组',
            chaseSourceWord: q.word
          });
        }
        return buildPhraseQuestion(pEntry, allWords, {
          overrideMeaning: altMeaning,
          isChase: true,
          chaseLabel: '追击：别义词组',
          chaseSourceWord: q.word
        });
      }

      // 尝试关联词组的核心单词并考察其其他释义
      let coreEntry = q.coreWord ? wordMap.get(String(q.coreWord).toLowerCase()) : null;
      if (!coreEntry) {
        const tokens = extractPhraseTargetWords(q.word)
          .map(t => String(t || '').toLowerCase().replace(/[^a-z]/g, ''))
          .filter(t => t.length >= 3 && !STOP_FUNCTION_WORDS.has(t));
        for (const tok of tokens) {
          const found = wordMap.get(tok);
          if (found) {
            coreEntry = found;
            break;
          }
        }
      }

      if (coreEntry) {
        const altSense = pickAlternateWordSenseText(coreEntry, fullM);
        if (q.type === 'phrase_spell' && /^[a-zA-Z]{2,16}$/.test(coreEntry.w)) {
          return buildSpellQuestion(coreEntry, {
            overrideMeaning: altSense || formatFullMeaning(coreEntry),
            forceOverride: Boolean(altSense),
            isChase: true,
            chaseLabel: '追击：核心别义',
            chaseSourceWord: q.word
          });
        }
        const chaseMcq = buildWordMcqQuestion(coreEntry, allWords, {
          ...mcqOpts,
          rare: true,
          reversed: false,
          isChase: true,
          chaseLabel: '追击：核心别义',
          chaseSourceWord: q.word
        });
        return chaseMcq;
      }

      // 兜底：同词组追击
      if (q.type === 'phrase_spell' && q.totalLetters) {
        return buildPhraseSpellQuestion(pEntry, {
          isChase: true,
          chaseLabel: '追击：全域反噬',
          chaseSourceWord: q.word
        });
      }
      return buildPhraseQuestion(pEntry, allWords, {
        isChase: true,
        chaseLabel: '追击：全域反噬',
        chaseSourceWord: q.word
      });
    }

    return null;
  }

  /**
   * 生成开局完整题列（遵循全部词库、过滤与题型配比规则）
   */
  function generateSessionQueue(domainData, activeSet, config) {
    const allWords = Array.isArray(domainData && domainData.words) ? domainData.words : [];
    const allPhrases = Array.isArray(domainData && domainData.phrases) ? domainData.phrases : [];
    const allContexts = Array.isArray(domainData && domainData.contexts) ? domainData.contexts : [];
    const allExams = Array.isArray(domainData && domainData.exams) ? domainData.exams : [];
    const wordMap = new Map(allWords.map(item => [String(item.w || '').toLowerCase(), item]));

    // 1. 单词选择题候选池（应用筛滤：长词纵深 + 僻义沉降优先多义词）
    const minWordLen = activeSet.has('dom_long') ? 6 : 0;

    const cleanAlphaLen = (w) => String(w || '').replace(/[^a-zA-Z]/g, '').length;
    let mcqCandidates = allWords.filter(item => cleanAlphaLen(item.w) >= minWordLen);
    if (mcqCandidates.length < config.mcqCount + 8) {
      mcqCandidates = allWords.slice();
    }

    const isRareActive = activeSet.has('dom_rare');
    const rareQuota = (isRareActive && config.mcqCount > 0)
      ? Math.max(1, Math.round(config.mcqCount * 0.7))
      : 0;

    const usedWords = new Set();
    const pickedMcqItems = [];

    if (rareQuota > 0) {
      // 僻义沉降：优先抽取拥有跨词性或后位真实僻义的优质多义词，排除仅同义重复的词条
      const goldRare = [];
      const silverRare = [];
      for (const item of mcqCandidates) {
        const info = getRareSenses(item);
        if (info.isGoldRare) goldRare.push(item);
        else if (info.rareSenses.length > 0) silverRare.push(item);
      }
      const rareOrdered = [...shuffle(goldRare), ...shuffle(silverRare)];
      const remainingPool = shuffle(mcqCandidates);

      for (const item of rareOrdered) {
        if (pickedMcqItems.length >= rareQuota) break;
        const key = item.w.toLowerCase();
        if (!usedWords.has(key)) {
          usedWords.add(key);
          pickedMcqItems.push({ entry: item, useRare: true });
        }
      }
      for (const item of remainingPool) {
        if (pickedMcqItems.length >= config.mcqCount) break;
        const key = item.w.toLowerCase();
        if (!usedWords.has(key)) {
          usedWords.add(key);
          pickedMcqItems.push({ entry: item, useRare: false });
        }
      }
    } else {
      const shuffledMcq = shuffle(mcqCandidates);
      for (const item of shuffledMcq) {
        if (pickedMcqItems.length >= config.mcqCount) break;
        const key = item.w.toLowerCase();
        if (!usedWords.has(key)) {
          usedWords.add(key);
          pickedMcqItems.push({ entry: item, useRare: false });
        }
      }
    }

    const orderedMcqItems = shuffle(pickedMcqItems);

    // 1.5 考研真题考题候选池（dom_3 专属，优先避免核心词重复）
    const examCount = Math.max(0, Number(config.examCount) || 0);
    const pickedExams = [];
    if (examCount > 0 && allExams.length > 0) {
      const shuffledExams = shuffle(allExams);
      const usedExamCore = new Set();
      for (const ex of shuffledExams) {
        if (pickedExams.length >= examCount) break;
        const pwKey = String(ex.pw || '').toLowerCase();
        if (pwKey && usedExamCore.has(pwKey)) continue;
        if (pwKey) {
          usedExamCore.add(pwKey);
          usedWords.add(pwKey);
        }
        pickedExams.push(ex);
      }
      if (pickedExams.length < examCount) {
        for (const ex of shuffledExams) {
          if (pickedExams.length >= examCount) break;
          if (!pickedExams.includes(ex)) pickedExams.push(ex);
        }
      }
    }

    // 1.6 语境选择题候选池（dom_2 / dom_3，优先多义词例句，不与已有单词重复）
    const contextCount = Math.max(0, Number(config.contextCount) || 0);
    const pickedContexts = [];
    if (contextCount > 0 && allContexts.length > 0) {
      let ctxPool = allContexts.filter(c => c && c.w && c.en && cleanAlphaLen(c.w) >= minWordLen);
      if (ctxPool.length < contextCount + 6) {
        ctxPool = allContexts.filter(c => c && c.w && c.en);
      }
      const multiSenseCtx = shuffle(ctxPool.filter(c => c.ms === 1));
      const singleSenseCtx = shuffle(ctxPool.filter(c => c.ms !== 1));
      const orderedCtx = [...multiSenseCtx, ...singleSenseCtx];

      for (const c of orderedCtx) {
        if (pickedContexts.length >= contextCount) break;
        const key = String(c.w).toLowerCase();
        if (usedWords.has(key)) continue;
        usedWords.add(key);
        pickedContexts.push(c);
      }
      if (pickedContexts.length < contextCount) {
        for (const c of orderedCtx) {
          if (pickedContexts.length >= contextCount) break;
          if (!pickedContexts.includes(c)) pickedContexts.push(c);
        }
      }
    }

    // 2. 单词默写与词组默写候选池
    const phraseSpellCount = typeof config.phraseSpellCount === 'number'
      ? Math.max(0, config.phraseSpellCount)
      : (activeSet.has('mode_phr_spell') ? Math.min(2, config.spellCount || 0) : 0);
    const wordSpellCount = typeof config.wordSpellCount === 'number'
      ? Math.max(0, config.wordSpellCount)
      : Math.max(0, (config.spellCount || 0) - phraseSpellCount);

    const spellMinLen = Math.max(3, minWordLen);
    const spellMaxLen = minWordLen >= 6 ? 16 : 14;
    let spellPool = shuffle(
      allWords.filter(item => {
        if (usedWords.has(item.w.toLowerCase())) return false;
        return /^[a-zA-Z]+$/.test(item.w) && item.w.length >= spellMinLen && item.w.length <= spellMaxLen;
      })
    );
    if (spellPool.length < wordSpellCount) {
      spellPool = shuffle(
        allWords.filter(item => /^[a-zA-Z]{3,16}$/.test(item.w) && !usedWords.has(item.w.toLowerCase()))
      );
    }
    const pickedSpellWords = spellPool.slice(0, wordSpellCount);
    pickedSpellWords.forEach(item => usedWords.add(item.w.toLowerCase()));

    // 3. 词组默写候选池（优先抽取纯英文 2–4 词块、无 '/' 或 '=' 歧义的清晰词组）
    const usedPhraseKeys = new Set();
    const pickedPhraseSpells = [];
    if (phraseSpellCount > 0) {
      const pureSpellPhrases = [];
      const fixedSpellPhrases = [];
      for (const p of allPhrases) {
        if (!p || !p.w || p.w.includes('/') || p.w.includes('=')) continue;
        const toks = extractPhraseTargetWords(p.w);
        const fillable = toks.filter(t => !isFixedPhraseToken(t));
        if (fillable.length < 2 || fillable.length > 5) continue;
        if (!fillable.every(t => /^[a-zA-Z]+$/.test(t))) continue;
        const totalLetters = fillable.reduce((sum, t) => sum + t.length, 0);
        if (totalLetters < 4 || totalLetters > 24) continue;
        if (toks.length === fillable.length && fillable.length <= 4) {
          pureSpellPhrases.push(p);
        } else {
          fixedSpellPhrases.push(p);
        }
      }
      const spellPhrasePool = [...shuffle(pureSpellPhrases), ...shuffle(fixedSpellPhrases)];
      for (const p of spellPhrasePool) {
        if (pickedPhraseSpells.length >= phraseSpellCount) break;
        const pKey = String(p.w).trim().toLowerCase();
        if (!usedPhraseKeys.has(pKey)) {
          usedPhraseKeys.add(pKey);
          pickedPhraseSpells.push(p);
        }
      }
    }

    // 4. 词组搭配候选池（至少包含 1 个非固定词元，且不与词组默写重复）
    const validPhrases = shuffle(
      allPhrases.filter(p => {
        if (!p || !p.w) return false;
        const pKey = String(p.w).trim().toLowerCase();
        if (usedPhraseKeys.has(pKey)) return false;
        const toks = extractPhraseTargetWords(p.w);
        const fillable = toks.filter(t => !isFixedPhraseToken(t));
        return fillable.length >= 1 && fillable.length <= 6;
      })
    );
    const pickedPhrases = validPhrases.slice(0, config.phraseCount);

    // 5. 构造各类题目
    const mcqOptsBase = {
      opt6: activeSet.has('sig_opt6'),
      confuse: activeSet.has('sig_confuse'),
      noPos: activeSet.has('sig_trim1'),
      maxGlosses: activeSet.has('sig_trim2') ? 2 : 3
    };

    const queue = [];
    orderedMcqItems.forEach(({ entry, useRare }, idx) => {
      const isReversed = idx < config.revMcqCount;
      queue.push(buildWordMcqQuestion(entry, allWords, {
        ...mcqOptsBase,
        rare: useRare,
        reversed: isReversed
      }));
    });

    pickedContexts.forEach(ctxItem => {
      const wEntry = wordMap.get(String(ctxItem.w || '').toLowerCase()) || null;
      queue.push(buildContextMcqQuestion(ctxItem, wEntry, allWords, {
        noPos: activeSet.has('sig_trim1'),
        confuse: activeSet.has('sig_confuse')
      }));
    });

    pickedExams.forEach(exItem => {
      queue.push(buildExamQuestion(exItem, wordMap));
    });

    pickedPhrases.forEach(pEntry => {
      queue.push(buildPhraseQuestion(pEntry, allWords));
    });

    pickedSpellWords.forEach(entry => {
      queue.push(buildSpellQuestion(entry));
    });

    pickedPhraseSpells.forEach(pEntry => {
      queue.push(buildPhraseSpellQuestion(pEntry));
    });

    return shuffle(queue);
  }

  /**
   * 依据本地错题本条目构造统一复习题列（无危机干扰，支持原题型/全默写/全选义复习）
   */
  function buildReviewQueueFromMistakes(mistakes, lexiconsByDomain = {}, reviewTypeMode = 'original') {
    if (!Array.isArray(mistakes) || mistakes.length === 0) return [];
    const fallbackWords = [];
    const domainList = Object.values(lexiconsByDomain || {});
    for (const d of domainList) {
      if (d && Array.isArray(d.words)) {
        for (const w of d.words) fallbackWords.push(w);
      }
    }

    const findWordEntry = (word, domainData) => {
      const target = String(word || '').trim().toLowerCase();
      if (!target) return null;
      if (domainData && Array.isArray(domainData.words)) {
        const hit = domainData.words.find(x => x && String(x.w || '').toLowerCase() === target);
        if (hit) return hit;
      }
      if (fallbackWords.length > 0) {
        const hit = fallbackWords.find(x => x && String(x.w || '').toLowerCase() === target);
        if (hit) return hit;
      }
      return null;
    };

    const findPhraseEntry = (word, domainData) => {
      const target = String(word || '').trim().toLowerCase();
      if (!target) return null;
      if (domainData && Array.isArray(domainData.phrases)) {
        const hit = domainData.phrases.find(x => x && String(x.w || '').toLowerCase() === target);
        if (hit) return hit;
      }
      for (const d of domainList) {
        if (d && Array.isArray(d.phrases)) {
          const hit = d.phrases.find(x => x && String(x.w || '').toLowerCase() === target);
          if (hit) return hit;
        }
      }
      return null;
    };

    const queue = [];
    for (const m of mistakes) {
      if (!m || !m.word) continue;
      const domainData = (lexiconsByDomain && lexiconsByDomain[m.domainId]) || domainList[0] || null;
      const wordPool = (domainData && Array.isArray(domainData.words) && domainData.words.length >= 6)
        ? domainData.words
        : fallbackWords;

      const isPhraseOrig = m.type === 'phrase' || m.type === 'phrase_spell';
      let targetType = m.type || 'word_mcq';
      if (reviewTypeMode === 'spell') {
        if (isPhraseOrig) {
          const toks = extractPhraseTargetWords(m.word);
          const fillable = toks.filter(t => !isFixedPhraseToken(t));
          const canPhraseSpell = !m.word.includes('/') && !m.word.includes('=') &&
            fillable.length >= 1 && fillable.every(t => /^[a-zA-Z]+$/.test(t));
          targetType = canPhraseSpell ? 'phrase_spell' : 'phrase';
        } else if (/^[a-zA-Z'-]{2,20}$/.test(String(m.word).trim())) {
          targetType = 'spell';
        }
      } else if (reviewTypeMode === 'mcq') {
        targetType = isPhraseOrig ? 'phrase' : 'word_mcq';
      }

      let q = null;
      if (targetType === 'phrase') {
        const pEntry = findPhraseEntry(m.word, domainData) || { w: m.word, m: m.meaning || '---' };
        q = buildPhraseQuestion(pEntry, wordPool);
      } else if (targetType === 'phrase_spell') {
        const pEntry = findPhraseEntry(m.word, domainData) || { w: m.word, m: m.meaning || '---' };
        q = buildPhraseSpellQuestion(pEntry);
        if (!q || !q.totalLetters) {
          q = buildPhraseQuestion(pEntry, wordPool);
        }
      } else if (targetType === 'spell') {
        const wEntry = findWordEntry(m.word, domainData) || m.entry || {
          w: m.word,
          p: m.phone || '',
          s: [['', m.meaning || '---']]
        };
        q = buildSpellQuestion(wEntry, { overrideMeaning: m.meaning });
      } else {
        const wEntry = findWordEntry(m.word, domainData) || m.entry || {
          w: m.word,
          p: m.phone || '',
          s: [['', m.meaning || '---']]
        };
        if (wordPool.length >= 4) {
          q = buildWordMcqQuestion(wEntry, wordPool, {
            reversed: targetType === 'word_mcq_rev',
            opt6: false,
            confuse: false,
            rare: false,
            noPos: false,
            maxGlosses: 3
          });
        } else {
          q = buildSpellQuestion(wEntry, { overrideMeaning: m.meaning });
        }
      }

      if (q) {
        q.mistakeId = m.id;
        q.domainId = m.domainId || 'dom_1';
        q.domainLabel = m.domainLabel || '';
        queue.push(q);
      }
    }

    return shuffle(queue);
  }

  /* ==========================================================================
     动态加载词库分片（支持浏览器 <script> 加载与缓存）
     ========================================================================== */
  function loadDomainLexicon(domainId) {
    const id = domainId || 'base';
    if (lexiconStore[id]) {
      return Promise.resolve(lexiconStore[id]);
    }
    if (loadingPromises[id]) {
      return loadingPromises[id];
    }
    if (typeof document === 'undefined') {
      return Promise.reject(new Error(`Domain lexicon "${id}" is not registered.`));
    }

    loadingPromises[id] = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `./data/domain_${encodeURIComponent(id)}.js`;
      script.async = true;
      script.onload = () => {
        if (lexiconStore[id]) {
          resolve(lexiconStore[id]);
        } else {
          delete loadingPromises[id];
          reject(new Error(`Domain lexicon "${id}" loaded without registering data.`));
        }
      };
      script.onerror = () => {
        delete loadingPromises[id];
        reject(new Error(`Failed to load lexicon script: domain_${id}.js`));
      };
      document.head.appendChild(script);
    });
    return loadingPromises[id];
  }

  const CrisisLexicon = {
    store: lexiconStore,
    loadDomainLexicon,
    formatWordMeaning,
    formatWordMeaningDetail,
    formatAllSenses,
    formatFullMeaning,
    hasMeaningOverlap,
    getRareSenses,
    findConfusableEntries,
    extractPhraseTargetWords,
    isFixedPhraseToken,
    isPhraseSlotMatch,
    evaluatePhraseSlots,
    isPhraseAnswerMatching,
    generatePhraseChips,
    buildWordMcqQuestion,
    buildContextMcqQuestion,
    buildExamQuestion,
    buildSpellQuestion,
    buildPhraseQuestion,
    buildPhraseSpellQuestion,
    buildChaseQuestion,
    buildUniversalChaseQuestion,
    lookupLexiconMatch,
    generateSessionQueue,
    buildReviewQueueFromMistakes
  };

  global.CrisisLexicon = CrisisLexicon;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CrisisLexicon;
  }
})(typeof window !== 'undefined' ? window : globalThis);
