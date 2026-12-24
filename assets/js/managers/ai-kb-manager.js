/**
 * 词迹 AI 知识库管理器 (极省 Token 本地零向量混合检索 + @ 词条检索)
 * Module: assets/js/managers/ai-kb-manager.js
 *
 * 设计原则：
 * 1. 懒加载 books/ai-kb.json（18 本公开词书清洗去重，约 1.7MB / gzip ~770KB），并通过 CacheStorage 本地缓存。
 * 2. 动态叠加用户本地自建词书与已解锁的 Doris 词书（不将私有词书写入公开 JSON）。
 * 3. 对话发送前在本地完成精准查表 + 关键词检索，严格限制注入上下文 <= 650 字符，最大化节省 Token。
 */

(function () {
    'use strict';

    const KB_CACHE_NAME = 'wordtrace-ai-kb-v1';
    const KB_CACHE_URL = './books/ai-kb.json';
    const KB_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
    const KB_SOURCES = [
        './books/ai-kb.json',
        'https://cdn.jsdelivr.net/gh/chenyurong0806/Recite-words@main/books/ai-kb.json',
        'https://raw.githubusercontent.com/chenyurong0806/Recite-words/main/books/ai-kb.json',
        'https://testingcf.jsdelivr.net/gh/chenyurong0806/Recite-words@main/books/ai-kb.json',
        'https://gcore.jsdelivr.net/gh/chenyurong0806/Recite-words@main/books/ai-kb.json'
    ];

    const EN_STOPWORDS = new Set([
        'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'while', 'where', 'why', 'how', 'what', 'which', 'who', 'whom', 'whose',
        'i', 'me', 'my', 'mine', 'myself', 'you', 'your', 'yours', 'yourself', 'he', 'him', 'his', 'she', 'her', 'hers', 'it', 'its', 'we', 'us', 'our', 'they', 'them', 'their',
        'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'do', 'does', 'did', 'done', 'doing', 'have', 'has', 'had', 'having',
        'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
        'to', 'of', 'in', 'on', 'at', 'by', 'for', 'from', 'with', 'about', 'as', 'into', 'onto', 'of', 'off', 'out', 'up', 'down', 'over', 'under', 'between', 'through',
        'this', 'that', 'these', 'those', 'there', 'here', 'not', 'no', 'yes', 'so', 'too', 'very', 'just', 'only', 'also', 'more', 'most', 'some', 'any', 'all', 'both', 'each', 'every', 'other', 'another', 'such', 'than', 'then',
        'word', 'words', 'english', 'chinese', 'meaning', 'sentence', 'example', 'grammar', 'please', 'help', 'explain', 'translate', 'difference', 'between', 'use', 'used', 'using'
    ]);

    const ZH_STOP_PHRASES = [
        '请帮我', '帮我', '请问', '能不能', '可以', '什么意思', '是什么意思', '怎么用', '怎么记', '怎么读', '怎么说', '用英语', '用英文', '翻译成', '英文', '英语', '单词', '词汇', '词组', '短语', '语法', '例句', '造句', '辨析', '区别', '对比', '比较', '同义词', '近义词', '反义词', '派生词', '搭配', '考点', '高频', '高考', '考研', '四级', '六级', '初中', '高中', '词书', '词迹', '解释', '分析', '一下', '这个', '那个', '这些', '哪些', '如何', '为什么', '以及', '或者', '还是', '还有', '关于', '之间'
    ];

    let _publicData = null;       // { v, g, b: string[], s: number[], e: Array }
    let _loadPromise = null;
    let _isLoading = false;
    let _loadFailed = false;
    let _lastRuntimeSig = '';
    let _entries = [];            // Flat merged entries
    let _exactMap = new Map();    // wordLower -> Entry[]

    function _cleanStr(raw) {
        return String(raw == null ? '' : raw).replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function _truncate(str, maxLen) {
        const s = _cleanStr(str);
        if (!s || s.length <= maxLen) return s;
        return s.slice(0, maxLen - 1).trimEnd() + '…';
    }

    function _normalizeBookLabel(name) {
        return _cleanStr(name).replace(/[📂📁]/g, '').replace(/\.json$/i, '').trim();
    }

    function _extractMeaningCompact(w, isShici) {
        if (!w || typeof w !== 'object') return '';
        if (Array.isArray(w.senses) && w.senses.length > 0) {
            const parts = [];
            for (let i = 0; i < w.senses.length && parts.length < 3; i++) {
                const s = w.senses[i];
                if (!s) continue;
                const pos = _cleanStr(s.pos || s.part_of_speech || '');
                const t = Array.isArray(s.trans) ? s.trans.map(_cleanStr).filter(Boolean).join('；') : _cleanStr(s.trans || s.meaning || '');
                if (!t) continue;
                parts.push(pos ? `${pos}${isShici ? ':' : ''}${t}` : t);
            }
            if (parts.length > 0) return _truncate(parts.join(' '), 96);
        }
        if (Array.isArray(w.trans)) return _truncate(w.trans.map(_cleanStr).filter(Boolean).slice(0, 3).join('；'), 96);
        if (typeof w.trans === 'string') return _truncate(w.trans, 96);
        if (typeof w.meaning === 'string') return _truncate(w.meaning, 96);
        if (typeof extractWordMeaning === 'function') {
            return _truncate(extractWordMeaning(w, {}, ''), 96);
        }
        return '';
    }

    function _extractExtraCompact(w) {
        if (!w || typeof w !== 'object') return '';
        const parts = [];
        if (w.mnemonic) parts.push(`记:${_truncate(w.mnemonic, 42)}`);
        if (Array.isArray(w.discriminations) && w.discriminations.length > 0) {
            const d0 = w.discriminations[0];
            if (d0 && Array.isArray(d0.items) && d0.items.length > 0) {
                const seg = d0.items.slice(0, 3).map(it => {
                    const ww = _cleanStr(it.word || '');
                    const ee = _truncate(it.explanation || '', 22);
                    return ww && ee ? `${ww}(${ee})` : (ww || ee);
                }).filter(Boolean).join('/');
                if (seg) parts.push(`辨:${_truncate(seg, 76)}`);
            }
        }
        let exText = '';
        if (Array.isArray(w.examples) && w.examples.length > 0) {
            const e0 = w.examples[0];
            exText = typeof e0 === 'string' ? e0 : ((e0 && e0.en) ? `${e0.en} ${e0.zh || ''}` : '');
        } else if (Array.isArray(w.senses)) {
            for (let i = 0; i < w.senses.length; i++) {
                const s = w.senses[i];
                if (s && Array.isArray(s.examples) && s.examples.length > 0) {
                    const e0 = s.examples[0];
                    exText = typeof e0 === 'string' ? e0 : (e0.en ? `${e0.en} ${e0.zh || ''}` : (e0.sentence || ''));
                    if (exText) break;
                }
            }
        }
        if (exText) parts.push(`例:${_truncate(exText, 88)}`);
        return _truncate(parts.join(' | '), 180);
    }

    function _collectRuntimeBooks() {
        const list = [];
        const seenIds = new Set();

        const pushBook = (id, name, words, flags = {}) => {
            if (!Array.isArray(words) || words.length === 0) return;
            const normId = String(id || name || '').trim();
            if (!normId || seenIds.has(normId)) return;
            seenIds.add(normId);
            const cleanName = _normalizeBookLabel(name || normId);
            const isShici = Boolean(flags.isShici || normId.includes('实词') || cleanName.includes('实词'));
            list.push({
                id: normId,
                name: cleanName,
                words,
                isShici,
                isCustom: Boolean(flags.isCustom),
                isDoris: Boolean(flags.isDoris)
            });
        };

        // 1. 用户自建词书
        if (typeof window !== 'undefined' && Array.isArray(window.customBooks)) {
            for (let i = 0; i < window.customBooks.length; i++) {
                const cb = window.customBooks[i];
                if (cb && Array.isArray(cb.words) && cb.words.length > 0) {
                    pushBook(cb.id, cb.name || '自建词书', cb.words, { isCustom: true });
                }
            }
        }

        // 2. 已解锁且已缓存的 Doris 词书
        if (typeof BookManager !== 'undefined' && BookManager) {
            const dorisList = Array.isArray(BookManager.dorisBooks) ? BookManager.dorisBooks : [];
            const cache = BookManager.bookCache || {};
            for (let i = 0; i < dorisList.length; i++) {
                const db = dorisList[i];
                if (!db) continue;
                const words = db.words || cache[db.id] || (db.path ? cache[db.path] : null);
                if (Array.isArray(words) && words.length > 0) {
                    pushBook(db.id, `Doris·${_normalizeBookLabel(db.name || db.id)}`, words, { isDoris: true });
                }
            }

            // 3. 若公开 ai-kb.json 尚未加载完成，先用 BookManager 已加载的本地词书兜底
            if (!_publicData) {
                const avail = Array.isArray(BookManager.availableBooks) ? BookManager.availableBooks : [];
                for (let i = 0; i < avail.length; i++) {
                    const b = avail[i];
                    if (!b) continue;
                    const words = b.words || cache[b.id] || (b.path ? cache[b.path] : null);
                    if (Array.isArray(words) && words.length > 0) {
                        pushBook(b.id, b.name || b.id, words, { isShici: b.category === '实词' });
                    }
                }
                if (typeof DEFAULT_WORDS !== 'undefined' && Array.isArray(DEFAULT_WORDS) && DEFAULT_WORDS.length > 0) {
                    pushBook('builtin_default', '内置词书', DEFAULT_WORDS, {});
                }
            }
        }

        return list;
    }

    function _computeRuntimeSig(runtimeBooks) {
        const pubTag = _publicData ? `pub:${_publicData.g || 1}:${(_publicData.e || []).length}` : 'nopub';
        const rtTag = runtimeBooks.map(b => `${b.id}:${b.words.length}`).join(',');
        return `${pubTag}|${rtTag}`;
    }

    function _addToExactMap(map, key, entry) {
        if (!key) return;
        let arr = map.get(key);
        if (!arr) {
            arr = [];
            map.set(key, arr);
        }
        if (!arr.includes(entry)) arr.push(entry);
    }

    function _rebuildIndexIfNeeded(force = false) {
        const runtimeBooks = _collectRuntimeBooks();
        const sig = _computeRuntimeSig(runtimeBooks);
        if (!force && sig === _lastRuntimeSig && _entries.length > 0) {
            return;
        }
        _lastRuntimeSig = sig;

        const mergedMap = new Map();

        // 1. 载入公开预构建词迹知识库
        if (_publicData && Array.isArray(_publicData.e) && Array.isArray(_publicData.b)) {
            const bookNames = _publicData.b;
            const shiciSet = new Set(Array.isArray(_publicData.s) ? _publicData.s : []);
            const rows = _publicData.e;
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                if (!Array.isArray(row) || row.length < 3) continue;
                const word = String(row[0] || '').trim();
                const meaning = String(row[1] || '').trim();
                const bIdxs = Array.isArray(row[2]) ? row[2] : [];
                const extra = typeof row[3] === 'string' ? row[3] : '';
                if (!word || !meaning) continue;
                const isShici = bIdxs.length > 0 && bIdxs.every(idx => shiciSet.has(idx));
                const books = bIdxs.map(idx => bookNames[idx]).filter(Boolean);
                const wordLower = word.toLowerCase();
                const key = `${isShici ? 'sc:' : 'en:'}${wordLower}`;
                mergedMap.set(key, {
                    key,
                    word,
                    wordLower,
                    meaning,
                    meaningLower: meaning.toLowerCase(),
                    books,
                    extra,
                    isShici,
                    isCustom: false,
                    isDoris: false
                });
            }
        }

        // 2. 动态叠加自建词书 / 已解锁 Doris 词书 / 兜底本地词书
        for (let bi = 0; bi < runtimeBooks.length; bi++) {
            const b = runtimeBooks[bi];
            const words = b.words;
            for (let wi = 0; wi < words.length; wi++) {
                const w = words[wi];
                if (!w || typeof w !== 'object') continue;
                if (w.itemType === 'exam') continue;
                const word = _cleanStr(w.name || w.word || w.headWord || '');
                if (!word || word.length > 80) continue;
                const meaning = _extractMeaningCompact(w, b.isShici);
                if (!meaning) continue;
                const wordLower = word.toLowerCase();
                const key = `${b.isShici ? 'sc:' : 'en:'}${wordLower}`;
                const existing = mergedMap.get(key);
                if (!existing) {
                    mergedMap.set(key, {
                        key,
                        word,
                        wordLower,
                        meaning,
                        meaningLower: meaning.toLowerCase(),
                        books: [b.name],
                        extra: _extractExtraCompact(w),
                        isShici: b.isShici,
                        isCustom: b.isCustom,
                        isDoris: b.isDoris
                    });
                } else {
                    if (!existing.books.includes(b.name)) {
                        existing.books.push(b.name);
                    }
                    if (b.isCustom) existing.isCustom = true;
                    if (b.isDoris) existing.isDoris = true;
                    if (!existing.extra) {
                        const ex = _extractExtraCompact(w);
                        if (ex) existing.extra = ex;
                    }
                }
            }
        }

        const nextEntries = Array.from(mergedMap.values());
        const nextExactMap = new Map();
        for (let i = 0; i < nextEntries.length; i++) {
            const entry = nextEntries[i];
            _addToExactMap(nextExactMap, entry.wordLower, entry);
            // 索引括号变体，例如 "a (an)" -> "a", "an"；"abandon (oneself)" -> "abandon"
            const parenMatch = entry.wordLower.match(/^(.+?)\s*\(([^()]+)\)$/);
            if (parenMatch) {
                const base = parenMatch[1].trim();
                const alt = parenMatch[2].trim();
                if (base) _addToExactMap(nextExactMap, base, entry);
                if (alt && /^[a-z][a-z\s'-]*$/i.test(alt) && alt.length <= 24) {
                    _addToExactMap(nextExactMap, alt, entry);
                }
            }
        }

        _entries = nextEntries;
        _exactMap = nextExactMap;
    }

    async function _readFromCacheStorage() {
        try {
            if (typeof window === 'undefined' || !window.caches || typeof window.caches.open !== 'function') return null;
            const cache = await window.caches.open(KB_CACHE_NAME);
            const res = await cache.match(KB_CACHE_URL);
            if (!res) return null;
            const data = await res.json();
            if (data && Array.isArray(data.e) && Array.isArray(data.b)) {
                return data;
            }
        } catch (e) { }
        return null;
    }

    async function _writeToCacheStorage(jsonText) {
        try {
            if (typeof window === 'undefined' || !window.caches || typeof window.caches.open !== 'function') return;
            const cache = await window.caches.open(KB_CACHE_NAME);
            const res = new Response(jsonText, {
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'X-Cached-At': String(Date.now())
                }
            });
            await cache.put(KB_CACHE_URL, res);
        } catch (e) { }
    }

    async function _fetchPublicKbFromNetwork() {
        for (let i = 0; i < KB_SOURCES.length; i++) {
            const url = KB_SOURCES[i];
            try {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), i === 0 ? 4500 : 8000);
                const resp = await fetch(url, { cache: 'default', signal: controller.signal });
                clearTimeout(timer);
                if (!resp || !resp.ok) continue;
                const text = await resp.text();
                const parsed = JSON.parse(text);
                if (parsed && Array.isArray(parsed.e) && Array.isArray(parsed.b) && parsed.e.length > 0) {
                    _writeToCacheStorage(text).catch(() => { });
                    return parsed;
                }
            } catch (e) { }
        }
        return null;
    }

    async function ensureLoaded({ forceNetwork = false } = {}) {
        if (_publicData && !forceNetwork) {
            _rebuildIndexIfNeeded(false);
            return true;
        }
        if (_loadPromise && !forceNetwork) {
            return _loadPromise;
        }
        _isLoading = true;
        _loadFailed = false;
        _loadPromise = (async () => {
            try {
                if (!forceNetwork) {
                    const cached = await _readFromCacheStorage();
                    if (cached) {
                        _publicData = cached;
                        _rebuildIndexIfNeeded(true);
                        // 若缓存超过 24 小时，后台静默刷新一次
                        if (!cached.g || (Date.now() - Number(cached.g)) > KB_CACHE_TTL_MS) {
                            _fetchPublicKbFromNetwork().then(fresh => {
                                if (fresh && fresh.g && fresh.g !== cached.g) {
                                    _publicData = fresh;
                                    _rebuildIndexIfNeeded(true);
                                }
                            }).catch(() => { });
                        }
                        return true;
                    }
                }
                const fetched = await _fetchPublicKbFromNetwork();
                if (fetched) {
                    _publicData = fetched;
                    _rebuildIndexIfNeeded(true);
                    return true;
                }
                _loadFailed = true;
                _rebuildIndexIfNeeded(true);
                return _entries.length > 0;
            } catch (e) {
                _loadFailed = true;
                _rebuildIndexIfNeeded(true);
                return _entries.length > 0;
            } finally {
                _isLoading = false;
                _loadPromise = null;
            }
        })();
        return _loadPromise;
    }

    function _lookupWithSimpleLemma(wordLower, allowShici = false) {
        const pickBest = (list) => {
            if (!list || !list.length) return null;
            const filtered = allowShici ? list : list.filter(e => !e.isShici);
            if (!filtered.length) return null;
            return filtered.slice().sort((a, b) => (b.books.length + (b.extra ? 2 : 0)) - (a.books.length + (a.extra ? 2 : 0)))[0];
        };

        const direct = pickBest(_exactMap.get(wordLower));
        if (direct) return direct;

        if (!/^[a-z][a-z'-]{2,}$/.test(wordLower)) return null;

        const candidates = [];
        if (wordLower.endsWith('ies') && wordLower.length > 4) candidates.push(wordLower.slice(0, -3) + 'y');
        if (wordLower.endsWith('ied') && wordLower.length > 4) candidates.push(wordLower.slice(0, -3) + 'y');
        if (wordLower.endsWith('es') && wordLower.length > 3) candidates.push(wordLower.slice(0, -2));
        if (wordLower.endsWith('s') && wordLower.length > 3) candidates.push(wordLower.slice(0, -1));
        if (wordLower.endsWith('ed') && wordLower.length > 4) {
            candidates.push(wordLower.slice(0, -2));
            candidates.push(wordLower.slice(0, -1));
            if (wordLower.length > 5 && wordLower[wordLower.length - 3] === wordLower[wordLower.length - 4]) {
                candidates.push(wordLower.slice(0, -3));
            }
        }
        if (wordLower.endsWith('ing') && wordLower.length > 5) {
            candidates.push(wordLower.slice(0, -3));
            candidates.push(wordLower.slice(0, -3) + 'e');
            if (wordLower.length > 6 && wordLower[wordLower.length - 4] === wordLower[wordLower.length - 5]) {
                candidates.push(wordLower.slice(0, -4));
            }
        }

        for (let i = 0; i < candidates.length; i++) {
            const hit = pickBest(_exactMap.get(candidates[i]));
            if (hit) return hit;
        }
        return null;
    }

    function lookupExact(word, { allowShici = true } = {}) {
        _rebuildIndexIfNeeded(false);
        const q = _cleanStr(word).toLowerCase();
        if (!q) return null;
        return _lookupWithSimpleLemma(q, allowShici);
    }

    function _getDefaultSuggestions(limit) {
        const picked = [];
        const seen = new Set();
        const pushEntry = (e) => {
            if (!e || seen.has(e.key)) return;
            seen.add(e.key);
            picked.push(e);
        };

        // 1. 优先推荐用户近期查过的单词
        if (typeof getSearchHistory === 'function') {
            try {
                const hist = getSearchHistory();
                if (Array.isArray(hist)) {
                    for (let i = 0; i < hist.length && picked.length < Math.min(limit, 5); i++) {
                        const hWord = typeof hist[i] === 'string' ? hist[i] : (hist[i] && hist[i].word);
                        if (!hWord) continue;
                        const hit = lookupExact(hWord, { allowShici: true });
                        if (hit) pushEntry(hit);
                    }
                }
            } catch (e) { }
        }

        // 2. 补充多词书高频核心词（优先有辨析/助记/例句的词条）
        if (picked.length < limit) {
            const highFreq = ['abandon', 'affect', 'adapt', 'approach', 'available', 'challenge', 'confirm', 'distinct', 'efficient', 'ignore', 'object', 'take off'];
            for (let i = 0; i < highFreq.length && picked.length < limit; i++) {
                const hit = lookupExact(highFreq[i], { allowShici: false });
                if (hit) pushEntry(hit);
            }
        }

        if (picked.length < limit) {
            for (let i = 0; i < _entries.length && picked.length < limit; i++) {
                const e = _entries[i];
                if (!e.isShici && e.books.length >= 2) pushEntry(e);
            }
        }
        return picked.slice(0, limit);
    }

    function search(query, { limit = 10, includeShici = true } = {}) {
        _rebuildIndexIfNeeded(false);
        const q = _cleanStr(query).toLowerCase();
        if (!q) {
            return _getDefaultSuggestions(limit);
        }

        const isAsciiQuery = /^[a-z0-9\s.'/-]+$/i.test(q);
        const scored = [];

        // 1. O(1) 精确命中加最高分
        const exactSet = new Set();
        const exactHits = _exactMap.get(q);
        if (exactHits) {
            for (let i = 0; i < exactHits.length; i++) {
                const e = exactHits[i];
                if (!includeShici && e.isShici) continue;
                exactSet.add(e.key);
                scored.push({
                    entry: e,
                    score: 1000 + Math.min(40, e.books.length * 6) + (e.extra ? 12 : 0) - (e.isShici && isAsciiQuery ? 200 : 0)
                });
            }
        }

        // 2. 前缀 / 词边界 / 子串 / 释义检索
        const maxScanHits = limit * 10;
        let scanHits = 0;
        for (let i = 0; i < _entries.length; i++) {
            const e = _entries[i];
            if (exactSet.has(e.key)) continue;
            if (!includeShici && e.isShici) continue;

            let baseScore = 0;
            const wIdx = e.wordLower.indexOf(q);
            if (wIdx === 0) {
                baseScore = 760 - Math.min(80, e.wordLower.length * 2);
            } else if (wIdx > 0) {
                const isBoundary = e.wordLower[wIdx - 1] === ' ' || e.wordLower[wIdx - 1] === '-' || e.wordLower[wIdx - 1] === '(';
                baseScore = isBoundary ? (580 - Math.min(60, e.wordLower.length)) : (420 - Math.min(60, e.wordLower.length));
            } else if (!isAsciiQuery || q.length >= 2) {
                const mIdx = e.meaningLower.indexOf(q);
                if (mIdx >= 0) {
                    baseScore = mIdx === 0 ? 520 : (mIdx <= 6 ? 460 : 340);
                }
            }

            if (baseScore > 0) {
                const bookBoost = Math.min(36, e.books.length * 5) + (e.extra ? 8 : 0) + (e.isCustom ? 15 : 0);
                scored.push({
                    entry: e,
                    score: baseScore + bookBoost - (e.isShici && !isAsciiQuery ? 20 : 0)
                });
                scanHits++;
                if (scanHits >= maxScanHits && baseScore < 500) {
                    // 已有足够候选时仍继续扫描前缀匹配，只跳过低分项
                }
            }
        }

        scored.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return a.entry.word.length - b.entry.word.length;
        });

        return scored.slice(0, limit).map(x => x.entry);
    }

    function _formatEntryLine(entry, { includeExtra = true, maxLineChars = 220 } = {}) {
        const booksShort = (entry.books || []).slice(0, 4).join('/');
        const bookTag = booksShort ? `[${booksShort}]` : '';
        let line = `${entry.word}${bookTag}: ${entry.meaning}`;
        if (includeExtra && entry.extra && line.length + 16 < maxLineChars) {
            const avail = maxLineChars - line.length - 3;
            line += ` | ${_truncate(entry.extra, avail)}`;
        }
        return _truncate(line, maxLineChars);
    }

    function _extractAutoCandidates(userText, alreadyKeys, maxCount) {
        const out = [];
        const seen = new Set(alreadyKeys);
        const text = String(userText || '');

        const pushHit = (entry) => {
            if (!entry || entry.isShici || seen.has(entry.key)) return false;
            seen.add(entry.key);
            out.push(entry);
            return out.length >= maxCount;
        };

        // 1. 提取英文词组（相邻 2~3 词）与英文单词
        const enWords = (text.match(/[A-Za-z][A-Za-z'-]{1,28}/g) || []).map(w => w.toLowerCase());
        const consumedIdx = new Set();
        // 先匹配 2 词短语（如 take off, account for, look forward）
        for (let i = 0; i < enWords.length - 1; i++) {
            const bi = `${enWords[i]} ${enWords[i + 1]}`;
            const hit = _lookupWithSimpleLemma(bi, false);
            if (hit) {
                consumedIdx.add(i);
                consumedIdx.add(i + 1);
                if (pushHit(hit)) return out;
            }
        }
        // 再匹配单个英文词（跳过已组成短语的词与高频功能词，进一步省 Token）
        for (let i = 0; i < enWords.length; i++) {
            if (consumedIdx.has(i)) continue;
            const w = enWords[i];
            if (w.length < 3 || EN_STOPWORDS.has(w)) continue;
            const hit = _lookupWithSimpleLemma(w, false);
            if (hit && pushHit(hit)) return out;
        }

        // 2. 若英文命中不足，尝试提取引号内中文或简短中文释义关键词（如“放弃用英语怎么说”）
        if (out.length < 2) {
            const quotedZh = [];
            const qMatches = text.match(/[“"「『《]([\u4e00-\u9fff]{2,6})[”"」』》]/g) || [];
            for (let i = 0; i < qMatches.length; i++) {
                quotedZh.push(qMatches[i].slice(1, -1));
            }
            let cleanedZh = text;
            for (let i = 0; i < ZH_STOP_PHRASES.length; i++) {
                cleanedZh = cleanedZh.split(ZH_STOP_PHRASES[i]).join(' ');
            }
            const zhSegs = cleanedZh.match(/[\u4e00-\u9fff]{2,4}/g) || [];
            const zhTerms = [...quotedZh, ...zhSegs].slice(0, 3);
            for (let i = 0; i < zhTerms.length; i++) {
                const term = zhTerms[i];
                if (!term || term.length < 2) continue;
                const hits = search(term, { limit: 2, includeShici: false });
                for (let j = 0; j < hits.length; j++) {
                    if (pushHit(hits[j])) return out;
                }
            }
        }

        return out;
    }

    function buildContextForPrompt(userText, linkedItems = [], { maxChars = 650, maxEntries = 6 } = {}) {
        _rebuildIndexIfNeeded(false);
        const linkedEntries = [];
        const seenKeys = new Set();

        // 1. 优先放入用户通过 @ 显式链接的词条
        if (Array.isArray(linkedItems)) {
            for (let i = 0; i < linkedItems.length; i++) {
                const item = linkedItems[i];
                if (!item) continue;
                const w = typeof item === 'string' ? item : item.word;
                if (!w) continue;
                let resolved = lookupExact(w, { allowShici: true });
                if (!resolved && typeof item === 'object' && item.meaning) {
                    resolved = {
                        key: `linked:${String(w).toLowerCase()}`,
                        word: w,
                        wordLower: String(w).toLowerCase(),
                        meaning: item.meaning,
                        books: Array.isArray(item.books) ? item.books : [],
                        extra: item.extra || '',
                        isShici: Boolean(item.isShici)
                    };
                }
                if (resolved && !seenKeys.has(resolved.key)) {
                    seenKeys.add(resolved.key);
                    linkedEntries.push({ entry: resolved, explicit: true });
                }
            }
        }

        // 2. 自动补充与当前问题强相关的词条（按剩余槽位，严格控量省 Token）
        const autoLimit = Math.max(0, Math.min(maxEntries - linkedEntries.length, linkedEntries.length > 0 ? 2 : 4));
        const autoEntries = autoLimit > 0
            ? _extractAutoCandidates(userText, seenKeys, autoLimit).map(entry => ({ entry, explicit: false }))
            : [];

        const combined = linkedEntries.concat(autoEntries).slice(0, maxEntries);
        if (combined.length === 0) {
            return { contextText: '', matchedWords: [], entryCount: 0, estTokens: 0 };
        }

        const lines = [];
        const matchedWords = [];
        let accChars = 0;

        for (let i = 0; i < combined.length; i++) {
            const { entry, explicit } = combined[i];
            const remaining = maxChars - accChars - (lines.length > 0 ? 1 : 0);
            if (remaining < 36) break;
            const perCap = explicit
                ? Math.min(remaining, combined.length <= 2 ? 260 : 185)
                : Math.min(remaining, combined.length <= 2 ? 170 : 115);
            const includeExtra = explicit || (combined.length <= 3 && perCap >= 110);
            const line = _formatEntryLine(entry, { includeExtra, maxLineChars: perCap });
            if (!line) continue;
            lines.push(line);
            matchedWords.push(entry.word);
            accChars += line.length + (lines.length > 1 ? 1 : 0);
        }

        const contextText = lines.join('\n');
        const cjk = (contextText.match(/[\u3400-\u9FFF\uF900-\uFAFF]/g) || []).length;
        const other = Math.max(0, contextText.length - cjk);
        const estTokens = contextText ? Math.ceil(cjk * 1.1 + other * 0.3) : 0;

        return {
            contextText,
            matchedWords,
            entryCount: lines.length,
            estTokens
        };
    }

    function getStatus() {
        _rebuildIndexIfNeeded(false);
        return {
            ready: Boolean(_publicData),
            loading: _isLoading,
            failed: _loadFailed,
            entryCount: _entries.length,
            bookCount: _publicData && Array.isArray(_publicData.b) ? _publicData.b.length : 0
        };
    }

    const AiKbManager = {
        ensureLoaded,
        search,
        lookupExact,
        buildContextForPrompt,
        getStatus,
        invalidateRuntimeCache() {
            _lastRuntimeSig = '';
        }
    };

    if (typeof window !== 'undefined') {
        window.AiKbManager = AiKbManager;
    }
})();
