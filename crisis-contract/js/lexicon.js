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

  function isFixedPhraseToken(token) {
    if (!token || typeof token !== 'string') return false;
    const clean = token.toLowerCase().trim();
    if (clean === '=' || clean === '/') return true;
    if (clean.includes('/')) return false;
    if (/^[（(].*[）)]$/.test(clean) || clean === '()' || clean === '（）') return true;
    if (/^[=,，~….\-/]+$/.test(clean)) return true;
    const fixedSet = new Set([
      '...', '…', '……',
      'sb.', 'sb', "sb's", 'sbs',
      'sth.', 'sth',
      "one's", 'one’s', 'ones',
      '=', ',', '/'
    ]);
    return fixedSet.has(clean) || clean.startsWith('...');
  }

  function extractPhraseTargetWords(rawWord) {
    if (!rawWord) return [];
    let str = String(rawWord).trim();
    str = str.replace(/\s*\/\s*/g, '/');
    str = str.replace(/\.\.\./g, ' ... ');
    str = str.replace(/…/g, ' … ');
    str = str.replace(/([=,，])/g, ' $1 ');
    str = str.replace(/（/g, ' (').replace(/）/g, ') ');
    const tokens = [];
    const regex = /(\([^)]*\)|[^\s()]+)/g;
    let m;
    while ((m = regex.exec(str)) !== null) {
      const item = m[1].trim();
      if (item) tokens.push(item);
    }
    return tokens.length > 0 ? tokens : str.split(/\s+/).filter(Boolean);
  }

  function isPhraseSlotMatch(userWord, targetToken) {
    if (!userWord || !targetToken) return false;
    const u = String(userWord).trim().toLowerCase();
    const candidates = String(targetToken).toLowerCase().split('/').map(s => s.trim());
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
    const targetWords = extractPhraseTargetWords(phraseEntry.w);
    const nonFixed = targetWords.filter(w => !isFixedPhraseToken(w));
    const rawTargetSet = new Set(targetWords.map(w => w.toLowerCase()));
    const distractors = new Set();

    const targetTotal = Math.min(8, Math.max(nonFixed.length + 3, 5));
    const hasCustomMistakes = Array.isArray(phraseEntry.k) && phraseEntry.k.length > 0;

    const tryAdd = (w) => {
      if (!w || typeof w !== 'string') return false;
      const clean = w.trim().toLowerCase();
      if (!clean || isFixedPhraseToken(clean) || rawTargetSet.has(clean) || distractors.has(clean)) return false;
      distractors.add(clean);
      return true;
    };

    if (hasCustomMistakes) {
      phraseEntry.k.forEach(m => tryAdd(m));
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
      if (w.includes('/')) {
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
     释义格式化（支持 dom_rare / sig_single / sig_nopos 精准叠加）
     - 普通模式 (single=false)：优先按多词性轮询展示（最多 3 条释义），与孤义孤岛拉开差距
     - 孤义孤岛 (single=true)：仅保留 1 个词性下的释义（最多 3 条，隐藏其余词性）
     ========================================================================== */
  function formatWordMeaning(entry, opts = {}) {
    const rare = Boolean(opts.rare);
    const single = Boolean(opts.single);
    const noPos = Boolean(opts.noPos);
    const senses = Array.isArray(entry && entry.s) ? entry.s : [];
    if (senses.length === 0) return '---';

    let ordered = senses;
    if (rare && senses.length >= 2) {
      // 跳过第一顺位常见释义，优先使用后端生僻释义
      const primaryText = senses[0][1];
      const nonPrimary = senses.slice(1).filter(pair => pair[1] !== primaryText);
      const rareFirst = nonPrimary.length > 0 ? nonPrimary.slice().reverse() : senses.slice(1).reverse();
      ordered = rareFirst;
    }

    const maxGlosses = 3;
    let picked = [];

    if (single) {
      // 孤义孤岛：仅保留 1 个词性下的释义（最多 3 条，隐藏其余词性）
      const targetPos = ordered[0][0] || '';
      const seenGloss = new Set();
      for (const [pos, g] of ordered) {
        if ((pos || '') !== targetPos) continue;
        if (!g || seenGloss.has(g)) continue;
        seenGloss.add(g);
        picked.push([pos || '', g]);
        if (picked.length >= maxGlosses) break;
      }
      if (picked.length === 0) {
        picked.push([ordered[0][0] || '', ordered[0][1]]);
      }
    } else {
      // 普通模式：优先展示多个词性的释义（轮询各词性最多取 3 条）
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
        while (picked.length < maxGlosses) {
          let progressed = false;
          for (const k of posOrder) {
            const bucket = posBuckets.get(k);
            if (depth < bucket.length) {
              progressed = true;
              const g = bucket[depth];
              if (!seenGlobal.has(`${k}|${g}`)) {
                seenGlobal.add(`${k}|${g}`);
                picked.push([k, g]);
                if (picked.length >= maxGlosses) break;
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
          if (picked.length >= maxGlosses) break;
        }
      }
    }

    if (noPos) {
      const uniqueGlosses = [];
      for (const [, g] of picked) {
        if (!uniqueGlosses.includes(g)) uniqueGlosses.push(g);
      }
      return uniqueGlosses.join('；');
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
    return parts.join('；');
  }

  function formatFullMeaning(entry) {
    return formatWordMeaning(entry, { rare: false, single: false, noPos: false });
  }

  /* ==========================================================================
     形近词 / 同词根混淆项挖掘（用于 sig_confuse 畸变：同源镜像）
     ========================================================================== */
  function hasMeaningOverlap(entryA, entryB) {
    if (!entryA || !entryB) return false;
    const setA = new Set((entryA.s || []).map(x => x[1]));
    for (const pair of (entryB.s || [])) {
      if (setA.has(pair[1])) return true;
    }
    return false;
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
     题目构造器（选择题 / 逆转选择题 / 词组搭配 / 单词默写 / 追击题）
     ========================================================================== */
  function buildWordMcqQuestion(targetEntry, fullWordPool, opts = {}) {
    const optionCount = opts.opt6 ? 6 : 4;
    const isReversed = Boolean(opts.reversed);
    const useConfuse = Boolean(opts.confuse);
    const fmtOpts = {
      rare: Boolean(opts.rare),
      single: Boolean(opts.single),
      noPos: Boolean(opts.noPos)
    };

    const targetDisplayMeaning = formatWordMeaning(targetEntry, fmtOpts);
    const usedWords = new Set([targetEntry.w.toLowerCase()]);
    const usedDisplayText = new Set([isReversed ? targetEntry.w.toLowerCase() : targetDisplayMeaning]);
    const distractorEntries = [];

    // 若激活畸变：同源镜像，优先注入形近词/同词根干扰项
    if (useConfuse) {
      const wantedConfuse = Math.min(optionCount - 1, Math.max(2, Math.floor((optionCount - 1) * 0.75)));
      const confusables = findConfusableEntries(targetEntry, fullWordPool, wantedConfuse + 3);
      for (const c of confusables) {
        if (distractorEntries.length >= wantedConfuse) break;
        const cw = c.w.toLowerCase();
        const cm = formatWordMeaning(c, fmtOpts);
        const key = isReversed ? cw : cm;
        if (!usedWords.has(cw) && !usedDisplayText.has(key)) {
          usedWords.add(cw);
          usedDisplayText.add(key);
          distractorEntries.push({ entry: c, meaning: cm, isConfusable: true });
        }
      }
    }

    // 随机补足剩余干扰项
    let guard = 0;
    const poolLen = fullWordPool.length;
    while (distractorEntries.length < optionCount - 1 && guard < 400 && poolLen > 0) {
      guard++;
      const cand = fullWordPool[Math.floor(Math.random() * poolLen)];
      if (!cand) continue;
      const cw = cand.w.toLowerCase();
      if (usedWords.has(cw) || hasMeaningOverlap(targetEntry, cand)) continue;
      const cm = formatWordMeaning(cand, fmtOpts);
      const key = isReversed ? cw : cm;
      if (usedDisplayText.has(key)) continue;
      usedWords.add(cw);
      usedDisplayText.add(key);
      distractorEntries.push({ entry: cand, meaning: cm, isConfusable: false });
    }

    const rawOptions = [
      {
        word: targetEntry.w,
        phone: targetEntry.p || '',
        meaning: targetDisplayMeaning,
        fullMeaning: formatFullMeaning(targetEntry),
        entry: targetEntry,
        isCorrect: true,
        isConfusable: false
      },
      ...distractorEntries.map(d => ({
        word: d.entry.w,
        phone: d.entry.p || '',
        meaning: d.meaning,
        fullMeaning: formatFullMeaning(d.entry),
        entry: d.entry,
        isCorrect: false,
        isConfusable: d.isConfusable
      }))
    ];

    const options = shuffle(rawOptions);
    const correctIdx = options.findIndex(o => o.isCorrect);

    return {
      id: `q_mcq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: isReversed ? 'word_mcq_rev' : 'word_mcq',
      prompt: isReversed ? targetDisplayMeaning : targetEntry.w,
      promptSub: isReversed ? '' : (targetEntry.p || ''),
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
    const meaning = opts.overrideMeaning || formatFullMeaning(targetEntry);
    return {
      id: `q_spell_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'spell',
      prompt: meaning,
      word: targetEntry.w,
      phone: targetEntry.p || '',
      meaning,
      fullMeaning: formatFullMeaning(targetEntry),
      entry: targetEntry,
      isChase: Boolean(opts.isChase),
      chaseLabel: opts.chaseLabel || '',
      chaseSourceWord: opts.chaseSourceWord || ''
    };
  }

  function buildPhraseQuestion(phraseEntry, fullWordPool) {
    const { targetWords, chips } = generatePhraseChips(phraseEntry, fullWordPool);
    return {
      id: `q_phr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'phrase',
      prompt: phraseEntry.m,
      word: phraseEntry.w,
      meaning: phraseEntry.m,
      fullMeaning: phraseEntry.m,
      targetWords,
      chips,
      isChase: false,
      chaseLabel: ''
    };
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
    const isRare = activeSet.has('dom_rare') && Math.random() < 0.5;
    const isSingle = activeSet.has('sig_single');
    const isNoPos = activeSet.has('sig_nopos');

    if (chaseMode === 'haz_chase3') {
      return buildSpellQuestion(targetEntry, {
        overrideMeaning: wrongOption.meaning || wrongOption.fullMeaning,
        isChase: true,
        chaseLabel: '追击：铭刻',
        chaseSourceWord: sourceWord || ''
      });
    }

    // haz_chase2: 错义反噬 -> 选出错误释义对应的单词
    const q = buildWordMcqQuestion(targetEntry, fullWordPool, {
      reversed: true,
      opt6: isOpt6,
      confuse: isConfuse,
      rare: isRare,
      single: isSingle,
      noPos: isNoPos,
      isChase: true,
      chaseLabel: '追击：错义反噬',
      chaseSourceWord: sourceWord || ''
    });
    if (wrongOption.meaning) {
      q.prompt = wrongOption.meaning;
      q.meaning = wrongOption.meaning;
    }
    return q;
  }

  /**
   * 生成开局完整题列（遵循全部词库、过滤与题型配比规则）
   */
  function generateSessionQueue(domainData, activeSet, config) {
    const allWords = Array.isArray(domainData && domainData.words) ? domainData.words : [];
    const allPhrases = Array.isArray(domainData && domainData.phrases) ? domainData.phrases : [];

    // 1. 单词选择题候选池（应用短词过滤 + 僻义沉降优先多义词）
    let minMcqLen = 0;
    if (activeSet.has('dom_short2')) minMcqLen = 5;
    else if (activeSet.has('dom_short1')) minMcqLen = 4;

    const cleanAlphaLen = (w) => String(w || '').replace(/[^a-zA-Z]/g, '').length;
    let mcqCandidates = allWords.filter(item => cleanAlphaLen(item.w) >= minMcqLen);
    if (mcqCandidates.length < config.mcqCount + 8) {
      mcqCandidates = allWords.slice();
    }

    const isRareActive = activeSet.has('dom_rare');
    const rareQuota = (isRareActive && config.mcqCount > 0)
      ? Math.max(1, Math.round(config.mcqCount * 0.5))
      : 0;

    const usedWords = new Set();
    const pickedMcqItems = [];

    if (rareQuota > 0) {
      // 僻义沉降：仅部分（约半数）单词选择题优先抽取多义词并启用非第一顺位释义
      const multiSense = shuffle(mcqCandidates.filter(item => Array.isArray(item.s) && item.s.length >= 2));
      const remainingPool = shuffle(mcqCandidates);

      for (const item of multiSense) {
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
          pickedMcqItems.push({ entry: item, useRare: pickedMcqItems.length < rareQuota });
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

    // 2. 默写题候选池（过滤含连字符/撇号过怪异的词，优先纯字母 >=3 字母单词）
    const spellPool = shuffle(
      allWords.filter(item => /^[a-zA-Z]{3,14}$/.test(item.w) && !usedWords.has(item.w.toLowerCase()))
    );
    const pickedSpellWords = spellPool.slice(0, config.spellCount);
    pickedSpellWords.forEach(item => usedWords.add(item.w.toLowerCase()));

    // 3. 词组搭配候选池（至少包含 1 个非固定词元）
    const validPhrases = shuffle(
      allPhrases.filter(p => {
        const toks = extractPhraseTargetWords(p.w);
        const fillable = toks.filter(t => !isFixedPhraseToken(t));
        return fillable.length >= 1 && fillable.length <= 6;
      })
    );
    const pickedPhrases = validPhrases.slice(0, config.phraseCount);

    // 4. 构造各类题目
    const mcqOptsBase = {
      opt6: activeSet.has('sig_opt6'),
      confuse: activeSet.has('sig_confuse'),
      single: activeSet.has('sig_single'),
      noPos: activeSet.has('sig_nopos')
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

    pickedPhrases.forEach(pEntry => {
      queue.push(buildPhraseQuestion(pEntry, allWords));
    });

    pickedSpellWords.forEach(entry => {
      queue.push(buildSpellQuestion(entry));
    });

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
    formatFullMeaning,
    findConfusableEntries,
    extractPhraseTargetWords,
    isFixedPhraseToken,
    isPhraseSlotMatch,
    evaluatePhraseSlots,
    isPhraseAnswerMatching,
    generatePhraseChips,
    buildWordMcqQuestion,
    buildSpellQuestion,
    buildPhraseQuestion,
    buildChaseQuestion,
    generateSessionQueue
  };

  global.CrisisLexicon = CrisisLexicon;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CrisisLexicon;
  }
})(typeof window !== 'undefined' ? window : globalThis);
