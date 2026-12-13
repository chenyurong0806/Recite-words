/**
 * 形近词挖掘与固定搭配词组拼装引擎
 * Module: assets/js/views/words-engine.js
 */

/* ==========================================================================
   形近词挖掘与词组拼装引擎
   ========================================================================== */
function calcLevenshteinDist(s1, s2) {
    const m = s1.length, n = s2.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        }
    }
    return dp[m][n];
}

let _allDbWordsCache = null;
let _allDbWordsCacheTime = 0;

function getAllDatabaseWords() {
    const now = Date.now();
    if (_allDbWordsCache && (now - _allDbWordsCacheTime < 10000)) {
        return _allDbWordsCache;
    }

    const wordSet = new Set();
    const addWord = (w) => {
        if (!w || typeof w !== 'string') return;
        const clean = w.trim().toLowerCase();
        if (clean.length >= 2 && clean.length <= 18 && !clean.includes(' ') && /^[a-z'-]+$/.test(clean)) {
            wordSet.add(clean);
        }
    };

    if (typeof BookManager !== 'undefined' && BookManager.bookCache) {
        Object.values(BookManager.bookCache).forEach(bookWords => {
            if (Array.isArray(bookWords)) {
                bookWords.forEach(item => {
                    if (item && item.word) addWord(item.word);
                });
            }
        });
    }

    if (typeof BookManager !== 'undefined' && Array.isArray(BookManager.fallbackBooks)) {
        BookManager.fallbackBooks.forEach(b => {
            if (Array.isArray(b.words)) {
                b.words.forEach(item => {
                    if (item && (item.word || item.name)) addWord(item.word || item.name);
                });
            }
        });
    }

    if (Array.isArray(window.customBooks)) {
        window.customBooks.forEach(b => {
            if (Array.isArray(b.words)) {
                b.words.forEach(item => {
                    if (item && (item.word || item.name)) addWord(item.word || item.name);
                });
            }
        });
    }

    if (typeof dictionary !== 'undefined' && Array.isArray(dictionary)) {
        dictionary.forEach(item => {
            if (item && item.word) addWord(item.word);
        });
    }
    if (typeof DEFAULT_WORDS !== 'undefined' && Array.isArray(DEFAULT_WORDS)) {
        DEFAULT_WORDS.forEach(item => {
            if (item && item.word) addWord(item.word);
        });
    }

    _allDbWordsCache = Array.from(wordSet);
    _allDbWordsCacheTime = now;
    return _allDbWordsCache;
}

const PREPOSITION_COLLOCATION_MAP = {
    'to': ['for', 'with', 'of', 'at', 'in', 'towards', 'into', 'by'],
    'on': ['in', 'at', 'upon', 'over', 'off', 'under', 'to', 'with'],
    'in': ['on', 'at', 'into', 'within', 'by', 'to', 'for', 'with'],
    'at': ['in', 'on', 'by', 'to', 'for', 'near', 'with'],
    'for': ['to', 'of', 'with', 'about', 'from', 'in', 'at'],
    'of': ['for', 'to', 'with', 'about', 'off', 'from', 'in'],
    'with': ['to', 'for', 'by', 'without', 'against', 'in', 'of'],
    'by': ['with', 'for', 'through', 'in', 'at', 'from', 'on'],
    'from': ['of', 'to', 'away', 'out', 'off', 'since', 'for'],
    'up': ['down', 'out', 'off', 'over', 'away', 'in', 'on'],
    'down': ['up', 'off', 'away', 'out', 'under', 'in'],
    'out': ['in', 'up', 'off', 'away', 'of', 'down', 'over'],
    'off': ['on', 'of', 'out', 'away', 'up', 'down', 'in'],
    'about': ['for', 'of', 'around', 'on', 'to', 'with'],
    'over': ['under', 'above', 'on', 'through', 'across', 'off'],
    'into': ['onto', 'in', 'to', 'through', 'inside', 'toward'],
    'away': ['back', 'out', 'off', 'up', 'from', 'down'],
    'after': ['before', 'for', 'at', 'behind', 'with'],
    'before': ['after', 'ago', 'until', 'since'],
    'through': ['across', 'over', 'throughout', 'by', 'in'],
    'against': ['for', 'with', 'towards', 'to'],
    'under': ['over', 'below', 'beneath', 'down', 'in'],
    'around': ['about', 'round', 'near', 'over', 'across'],
    'behind': ['before', 'after', 'beyond', 'back'],
    'between': ['among', 'amid', 'with'],
    'among': ['between', 'amid', 'in']
};

const PHRASE_LOOKALIKE_MAP = {
    'mail': ['male', 'nail', 'sail', 'rail', 'post'],
    'junk': ['trunk', 'pack', 'bunk', 'punk'],
    'look': ['book', 'took', 'lock', 'hook', 'loop'],
    'forward': ['foreword', 'toward', 'reward', 'backward'],
    'rely': ['relay', 'reply', 'delay', 'rally'],
    'break': ['brake', 'bread', 'bleak', 'brick'],
    'take': ['make', 'lake', 'bake', 'bring'],
    'give': ['live', 'dive', 'gift', 'gain'],
    'make': ['take', 'wake', 'mark', 'mask'],
    'turn': ['burn', 'tune', 'tour', 'torn'],
    'hold': ['cold', 'gold', 'bold', 'hole'],
    'stand': ['strand', 'spend', 'standard', 'start'],
    'fall': ['fill', 'fell', 'ball', 'call'],
    'come': ['comb', 'cone', 'calm', 'core'],
    'put': ['pot', 'pit', 'pat', 'pull'],
    'set': ['sit', 'seat', 'suit', 'sec'],
    'get': ['got', 'gut', 'gate', 'net'],
    'call': ['calm', 'cell', 'cool', 'coal'],
    'hand': ['hard', 'head', 'band', 'land'],
    'way': ['day', 'say', 'ray', 'may'],
    'time': ['tame', 'tide', 'team', 'item'],
    'care': ['cure', 'core', 'case', 'dare'],
    'run': ['ran', 'rain', 'ruin', 'ring'],
    'point': ['joint', 'paint', 'print', 'plant']
};

const STOP_FUNCTION_WORDS = new Set([
    'a', 'an', 'the', 'this', 'that', 'these', 'those', 'it', 'its',
    'he', 'his', 'him', 'she', 'her', 'they', 'them', 'their', 'we', 'us', 'our', 'you', 'your',
    'and', 'or', 'but', 'so', 'if', 'then', 'as', 'than', 'nor', 'yet',
    'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
    'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
    ...Object.keys(PREPOSITION_COLLOCATION_MAP)
]);

function findLookalikesFromDatabase(targetWord, maxCount = 2) {
    const allWords = getAllDatabaseWords();
    const target = targetWord.toLowerCase().replace(/[^a-z]/g, '');
    const tLen = target.length;
    if (tLen < 2) return [];

    const scored = [];
    const maxAllowedLenDiff = tLen >= 7 ? 3 : 2;
    const maxAllowedDist = tLen <= 4 ? 2 : (tLen <= 7 ? 3 : 4);

    for (const cand of allWords) {
        if (cand === target) continue;
        const cLen = cand.length;
        const lenDiff = Math.abs(cLen - tLen);
        if (lenDiff > maxAllowedLenDiff) continue;

        const sameFirst = target[0] === cand[0];
        const sameLast = target[tLen - 1] === cand[cLen - 1];
        if (!sameFirst && !sameLast && lenDiff > 1) continue;

        const dist = calcLevenshteinDist(target, cand);
        if (dist > maxAllowedDist) continue;

        let prefixBonus = 0;
        if (tLen >= 3 && cand.slice(0, 3) === target.slice(0, 3)) prefixBonus = 4;
        else if (cand.slice(0, 2) === target.slice(0, 2)) prefixBonus = 2.5;
        else if (sameFirst) prefixBonus = 1;

        let suffixBonus = 0;
        if (tLen >= 3 && cand.slice(-3) === target.slice(-3)) suffixBonus = 3;
        else if (cand.slice(-2) === target.slice(-2)) suffixBonus = 1.5;
        else if (sameLast) suffixBonus = 0.5;

        const score = (12 - dist * 2.5) + prefixBonus + suffixBonus - (lenDiff * 0.6);
        scored.push({ word: cand, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxCount).map(s => s.word);
}

const PHRASE_PREP_PARTICLES = new Set([
    'to', 'on', 'in', 'at', 'for', 'of', 'with', 'by', 'from', 'up', 'down',
    'out', 'off', 'about', 'over', 'into', 'onto', 'away', 'after', 'before',
    'through', 'against', 'under', 'around', 'behind', 'between', 'among',
    'upon', 'as', 'across', 'toward', 'towards', 'without', 'within', 'beyond',
    'along', 'back', 'forward', 'apart', 'aside'
]);

const PHRASE_CONJUNCTIONS = new Set(['and', 'or', 'but', 'nor', 'than']);

function normalizePhraseApostrophe(str) {
    return String(str || '').replace(/[’‘]/g, "'");
}

function isSingleFixedPhraseToken(clean) {
    if (!clean) return false;
    if (clean === '=' || clean === '/') return true;
    // 带有括号、以括号开头结尾的说明词（如 (someone)、(sb.)、(sth.)、(...)、(in/on/at)、( ) 等）
    if (/^[（(].*[）)]$/.test(clean) || clean === '()' || clean === '（）') return true;
    // 纯符号或常见连接符（等号、斜杠、逗号、波浪号、省略号、问号等）
    if (/^[=,，~…\.\-\/?!！；;]+$/.test(clean)) return true;
    // 常见语法占位固定项自动预填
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
    // 括号包裹的说明词无论内部是否含 /（如 (in/on/at)），均视为固定词块
    if (/^[（(].*[）)]$/.test(clean) || clean === '()' || clean === '（）') return true;
    // 含有 / 的词块：仅当所有候选项本身都是固定占位词（如 sb./sth.、sth./sb.）时才视为固定词块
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
    // 展开紧贴单词后的复数括号（如 cinema/movie(s) -> cinema/movie/movies，effort(s) -> effort/efforts）
    s = s.replace(/([a-zA-Z]+)\((e?s)\)(?![a-zA-Z])/g, '$1/$1$2');
    // 将紧贴单词的省略号/全角省略号独立成 token（不影响 sb. / sth. 单个句点）
    s = s.replace(/[\uFF0E]{2,}/g, ' ... ');
    s = s.replace(/\.{2,}/g, ' ... ');
    s = s.replace(/…+\.?/g, ' … ');
    // 带有 / 的单槽多候选项保持为单个词块，例如 "about/over"，去除斜杠两侧多余空格
    s = s.replace(/\s*\/\s*/g, '/');
    // 将等号、逗号、句末问号/感叹号隔开独立成 token
    s = s.replace(/([=,，?!])/g, ' $1 ');

    const tokens = [];
    const regex = /(\([^)]*\)|[^\s()]+)/g;
    let match;
    while ((match = regex.exec(s)) !== null) {
        const item = match[1].trim();
        if (item) tokens.push(item);
    }

    // 去除单个 / 词块内的重复候选项（如 "on/on" -> "on"）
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

/**
 * 解析词组的所有合法短语变体：
 * - 单槽同义替换（如 "arrive at/in a place"）保持单变体、槽位内含 /；
 * - 整组多词替换（如 "a lot of/lots of"、"no longer/not ... any longer"、
 *   "recover from/overcome illness"、"AI / artificial intelligence"）拆分为多个独立合法变体，
 *   避免误拼成 "a lot of of"、"no longer ... any longer" 等错误句子。
 */
function extractPhraseVariants(rawWord) {
    if (!rawWord) return [];
    const str = String(rawWord).trim().replace(/（/g, '(').replace(/）/g, ')');
    if (!str) return [];

    // 临时屏蔽括号内容与纯固定占位斜杠（如 (in/on/at)、sb./sth.），避免触发整组拆分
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

            // 1. 两侧均为多词短语且共享首词或尾词（如 "a lot of/lots of"、"no longer/not ... any longer"、"in order to/so as to"）
            if (nL >= 2 && nR >= 2 && !bothPrepOrConj && (lLast === rLast || lFirst === rFirst)) {
                return [leftTokens, rightTokens];
            }

            // 2. 全大写缩写 / 多词全称（如 "AI / artificial intelligence"、"ATM / Automatic Teller Machine"）
            if (nL === 1 && nR >= 2 && (isPhraseAcronymExpansion(leftTokens[0], rightTokens) || (hasSpaceAroundSlash && /^[A-Z]{2,}$/.test(leftTokens[0])))) {
                return [leftTokens, rightTokens];
            }
            if (nR === 1 && nL >= 2 && (isPhraseAcronymExpansion(rightTokens[0], leftTokens) || (hasSpaceAroundSlash && /^[A-Z]{2,}$/.test(rightTokens[0])))) {
                return [leftTokens, rightTokens];
            }

            // 3. 左侧以介词/小品词结尾，右侧以非介词/非连词/非动名词的实词开头
            //    如 "take care of/look after"、"put on/take off"、"recover from/overcome illness"
            const rFirstIsGerund = /ing$/.test(rFirst);
            const rFirstIsFixed = isFixedPhraseToken(rightTokens[0]);
            if (nL >= 2 && PHRASE_PREP_PARTICLES.has(lLast) && !PHRASE_PREP_PARTICLES.has(rFirst) && !PHRASE_CONJUNCTIONS.has(rFirst) && !rFirstIsGerund && !rFirstIsFixed) {
                if (nR === 1 || PHRASE_PREP_PARTICLES.has(rLast)) {
                    return [leftTokens, rightTokens];
                }
                // 右侧带有共享宾语/补语（如 "recover from/overcome illness" -> "recover from illness" | "overcome illness"）
                return [[...leftTokens, ...rightTokens.slice(1)], rightTokens];
            }
        }
    } else if (rawParts.length > 2) {
        // 多组并列多词短语且共享首词或尾词（如 "a lot of / lots of / plenty of"）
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

// 校验已缓存的 phraseChips 是否与当前 targetWords 槽位一致（兼容历史本地进度自动修复）
function arePhraseChipsCompatible(chips, targetWords) {
    if (!Array.isArray(chips) || chips.length === 0 || !Array.isArray(targetWords)) return false;
    const nonFixed = targetWords.filter(w => !isFixedPhraseToken(w));
    const twChips = chips.filter(c => c && typeof c.id === 'string' && c.id.startsWith('tw_'));
    if (twChips.length > 0) {
        if (twChips.length !== nonFixed.length) return false;
        const used = new Array(twChips.length).fill(false);
        for (const targetTok of nonFixed) {
            let matched = false;
            for (let i = 0; i < twChips.length; i++) {
                if (!used[i] && isPhraseSlotMatch(twChips[i].text, targetTok)) {
                    used[i] = true;
                    matched = true;
                    break;
                }
            }
            if (!matched) return false;
        }
        return true;
    }
    const used = new Array(chips.length).fill(false);
    for (const targetTok of nonFixed) {
        let matched = false;
        for (let i = 0; i < chips.length; i++) {
            if (!used[i] && chips[i] && isPhraseSlotMatch(chips[i].text, targetTok)) {
                used[i] = true;
                matched = true;
                break;
            }
        }
        if (!matched) return false;
    }
    return true;
}

// 统一解析词组题目的目标槽位与备选词块（保证变体一致并自动修复历史缓存中的旧格式词块）
function resolvePhraseQuestionData(q, fallbackPool = []) {
    const rawWord = q && q.word ? q.word : '';
    const variants = extractPhraseVariants(rawWord);
    const sameTokenList = (a, b) =>
        Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
        a.every((tok, idx) => String(tok) === String(b[idx]));

    let targetWords = null;
    if (q && Array.isArray(q.phraseTargetWords) && q.phraseTargetWords.length > 0) {
        if (variants.some(v => sameTokenList(v, q.phraseTargetWords))) {
            targetWords = q.phraseTargetWords;
        }
    }

    if (!targetWords && q && Array.isArray(q.phraseChips) && q.phraseChips.length > 0) {
        const compatVariant = variants.find(v => arePhraseChipsCompatible(q.phraseChips, v));
        if (compatVariant) {
            targetWords = compatVariant;
        }
    }

    if (!targetWords) {
        targetWords = pickPhraseTargetWords(rawWord);
    }

    let chips;
    if (q && Array.isArray(q.phraseChips) && arePhraseChipsCompatible(q.phraseChips, targetWords)) {
        chips = q.phraseChips;
    } else {
        chips = generatePhraseDistractors(targetWords, fallbackPool, q);
    }

    if (q) {
        q.phraseTargetWords = targetWords;
        q.phraseChips = chips;
    }
    return { targetWords, chips };
}

function isPhraseAnswerMatchingSingleTarget(placedWords, targetWords) {
    if (!Array.isArray(placedWords) || !Array.isArray(targetWords)) return false;
    if (placedWords.length !== targetWords.length) return false;

    const matchSlice = (pSlice, tSlice) => {
        if (pSlice.length !== tSlice.length) return false;
        for (let i = 0; i < pSlice.length; i++) {
            if (!isPhraseSlotMatch(pSlice[i], tSlice[i])) {
                return false;
            }
        }
        return true;
    };

    // 1. 直线顺序匹配（完全一致或 / 候选匹配）
    if (matchSlice(placedWords, targetWords)) {
        return true;
    }

    // 2. 带有 '=' 的词组，左右两边调换都算对
    const tLower = targetWords.map(w => (w || '').trim().toLowerCase());
    if (tLower.includes('=')) {
        const targetSegments = [];
        let cur = [];
        for (const token of targetWords) {
            if (token.trim() === '=') {
                targetSegments.push(cur);
                cur = [];
            } else {
                cur.push(token);
            }
        }
        targetSegments.push(cur);

        const placedSegments = [];
        cur = [];
        for (const token of placedWords) {
            if ((token || '').trim() === '=') {
                placedSegments.push(cur);
                cur = [];
            } else {
                cur.push(token);
            }
        }
        placedSegments.push(cur);

        if (placedSegments.length === targetSegments.length) {
            if (targetSegments.length === 2) {
                if (matchSlice(placedSegments[0], targetSegments[1]) &&
                    matchSlice(placedSegments[1], targetSegments[0])) {
                    return true;
                }
            } else {
                const used = new Array(targetSegments.length).fill(false);
                let allMatched = true;
                for (let i = 0; i < placedSegments.length; i++) {
                    let found = false;
                    for (let j = 0; j < targetSegments.length; j++) {
                        if (!used[j] && matchSlice(placedSegments[i], targetSegments[j])) {
                            used[j] = true;
                            found = true;
                            break;
                        }
                    }
                    if (!found) {
                        allMatched = false;
                        break;
                    }
                }
                if (allMatched) return true;
            }
        }
    }

    return false;
}

// 判定词组作答是否正确（支持带有 = 的词组左右两边调换、/ 分隔候选项及整组同义变体匹配）
function isPhraseAnswerMatching(placedWords, targetWords, rawWord = null) {
    if (isPhraseAnswerMatchingSingleTarget(placedWords, targetWords)) {
        return true;
    }
    if (rawWord) {
        const variants = extractPhraseVariants(rawWord);
        for (const variant of variants) {
            if (variant.length === placedWords.length && isPhraseAnswerMatchingSingleTarget(placedWords, variant)) {
                return true;
            }
        }
    }
    return false;
}

// 判断用户输入的词是否与槽位目标匹配（支持 / 分隔多候选及弯/直撇号规范化，都算对）
function isPhraseSlotMatch(userWord, targetToken) {
    if (!userWord || !targetToken) return false;
    const u = normalizePhraseApostrophe(userWord).trim().toLowerCase();
    const t = normalizePhraseApostrophe(targetToken).trim().toLowerCase();
    if (u === t) return true;
    if (/^[（(].*[）)]$/.test(t)) return false;
    const candidates = t.split('/').map(s => s.trim()).filter(Boolean);
    return candidates.includes(u);
}

function generatePhraseDistractors(targetWords, currentPool = [], currentItem = null) {
    const nonFixedTargetWords = targetWords.filter(w => !isFixedPhraseToken(w));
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
    if (currentItem && currentItem.word) {
        const siblingVariants = extractPhraseVariants(currentItem.word);
        siblingVariants.forEach(variant => variant.forEach(addTargetToSet));
    }

    const distractors = new Set();

    // 1. 如果词条含有 "mistake": []，过滤掉与答案/固定词块重复的项后放入备选词框作为混淆项
    const hasCustomMistakes = Boolean(
        currentItem &&
        Array.isArray(currentItem.mistake) &&
        currentItem.mistake.length > 0
    );

    if (hasCustomMistakes) {
        currentItem.mistake.forEach(m => {
            if (m && typeof m === 'string') {
                const clean = normalizePhraseApostrophe(m).trim().toLowerCase();
                if (clean && !isFixedPhraseToken(clean) && !rawTargetSet.has(clean)) {
                    distractors.add(clean);
                }
            }
        });
    }

    if (!hasCustomMistakes || distractors.size === 0) {
        const targetTotal = Math.min(8, Math.max(nonFixedTargetWords.length + 3, 4));

        const REFLEXIVE_PRONOUNS = new Set([
            'oneself', 'himself', 'herself', 'themselves', 'myself', 'yourself', 'yourselves', 'itself', 'ourselves'
        ]);
        const POSSESSIVE_PRONOUNS = new Set(['his', 'her', 'their', 'my', 'your', 'our', 'its']);

        const hasOneself = rawTargetSet.has('oneself');
        const hasOnesPossessive = rawTargetSet.has("one's") || rawTargetSet.has('ones');

        const tryAddDistractor = (w) => {
            if (!w || typeof w !== 'string') return false;
            const clean = normalizePhraseApostrophe(w).trim().toLowerCase();
            if (clean.length < 1 || isFixedPhraseToken(clean) || rawTargetSet.has(clean) || distractors.has(clean)) return false;

            if (hasOneself && REFLEXIVE_PRONOUNS.has(clean)) return false;
            if (hasOnesPossessive && POSSESSIVE_PRONOUNS.has(clean)) return false;

            distractors.add(clean);
            return true;
        };

        nonFixedTargetWords.forEach(w => {
            const base = (w.includes('/') ? w.split('/')[0] : w).toLowerCase().replace(/[^a-z]/g, '');
            if (PREPOSITION_COLLOCATION_MAP[base]) {
                const candidatePreps = PREPOSITION_COLLOCATION_MAP[base];
                let added = 0;
                for (const cp of candidatePreps) {
                    if (added >= 3) break;
                    if (tryAddDistractor(cp)) added++;
                }
            }
        });

        const contentWords = nonFixedTargetWords
            .map(w => (w.includes('/') ? w.split('/')[0] : w).toLowerCase().replace(/[^a-z]/g, ''))
            .filter(w => w && (!STOP_FUNCTION_WORDS.has(w) || w.length >= 5))
            .sort((a, b) => b.length - a.length);

        const wordsToProcess = contentWords.length > 0
            ? contentWords
            : nonFixedTargetWords.map(w => (w.includes('/') ? w.split('/')[0] : w).toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);

        wordsToProcess.forEach(cw => {
            if (distractors.size >= targetTotal) return;
            if (PHRASE_LOOKALIKE_MAP[cw]) {
                for (const sw of PHRASE_LOOKALIKE_MAP[cw]) {
                    if (distractors.size >= targetTotal) break;
                    tryAddDistractor(sw);
                }
            }
            if (distractors.size < targetTotal) {
                const dbLookalikes = findLookalikesFromDatabase(cw, 3);
                for (const sim of dbLookalikes) {
                    if (distractors.size >= targetTotal) break;
                    tryAddDistractor(sim);
                }
            }
        });

        if (distractors.size + nonFixedTargetWords.length < targetTotal && Array.isArray(currentPool)) {
            for (const item of currentPool) {
                if (distractors.size + nonFixedTargetWords.length >= targetTotal) break;
                const w = (item.word || '').trim().toLowerCase();
                if (w && !w.includes(' ') && !isFixedPhraseToken(w) && w.length <= 8 && /^[a-z]+$/.test(w)) {
                    tryAddDistractor(w);
                }
            }
        }

        const safeFallbackWords = ['make', 'take', 'get', 'well', 'all', 'set', 'out', 'up', 'back', 'just'];
        for (const fw of safeFallbackWords) {
            if (distractors.size + nonFixedTargetWords.length >= targetTotal) break;
            tryAddDistractor(fw);
        }
    }

    // 2. 组装 chips：目标词（带有 / 的单槽词组，在其中选一个放入词框）+ 混淆项
    const targetChips = nonFixedTargetWords.map((w, idx) => {
        let text = w;
        if (w.includes('/') && !/^[（(].*[）)]$/.test(w.trim())) {
            const parts = w.split('/').map(p => p.trim()).filter(Boolean);
            if (parts.length > 0) {
                text = parts[Math.floor(Math.random() * parts.length)];
            }
        }
        return { id: `tw_${idx}`, text: text };
    });

    const distractorChips = Array.from(distractors).map((w, idx) => ({
        id: `dis_${idx}`,
        text: w
    }));

    const chips = [...targetChips, ...distractorChips];

    for (let i = chips.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [chips[i], chips[j]] = [chips[j], chips[i]];
    }

    return chips;
}

