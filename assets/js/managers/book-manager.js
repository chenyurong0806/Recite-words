/**
 * 词书管理器 (云端/本地/缓存分类隔离、增量更新与索引同步)
 * Module: assets/js/managers/book-manager.js
 */

/* ==========================================================================
   3. 词书管理器 (云端/本地/缓存分类隔离)
   ========================================================================== */
// 全局通用：彻底剔除词书名中的所有 📂、📁 及前后多余空格
function cleanBookName(str) {
    if (!str || typeof str !== 'string') return '';
    return str.replace(/[📂📁]/g, '').trim();
}

const BookManager = {
    availableBooks: [],
    bookCache: {},
    cloudFetchSuccess: false,
    dorisBooks: [],
    categories: ['我的', '全部', '高中', '初中', '大学', '实词', '其他', 'Doris'],

    // 默认内置兜底词书 (严格采用云端最新分类：高中、初中、大学、实词、其他)
    fallbackBooks: [
        { id: 'builtin_default', name: '默认词书', category: '内置', count: DEFAULT_WORDS.length, words: DEFAULT_WORDS, path: '', isCloud: false, syncStatus: 'downloaded' },
        { id: 'books/高中/高中考纲.json', name: '高中考纲', category: '高中', count: 6481, phraseCount: 2187, phraseRatio: 0.3374, wordDifficulty: 3.8, phraseBonus: 0.27, path: 'books/高中/高中考纲.json', isCloud: true, size: 3562729, updatedAt: 1793539457084, sections: ['a','b','c','d','e','f','g','h','i','j','k','l','m','n','o','p','q','r','s','t','u','v','w','x','y','z'], stars: 4, difficulty: 4.1, difficultyLabel: '高中全纲' },
        { id: 'books/高中/高三翻译.json', name: '高三翻译', category: '高中', count: 475, phraseCount: 468, phraseRatio: 0.9853, wordDifficulty: 3.5, phraseBonus: 0.79, path: 'books/高中/高三翻译.json', isCloud: true, size: 217064, updatedAt: 1798203707129, sections: ['Daily 5', 'Weekly 4', 'Wordbank 1', 'Wordbank 3', 'Wordbank 7', 'Wordbank 8', '语法-名词性从句', '周测二', 'Wordbank 9', '概要写作', '11月期中考试', '翻译加油站1', '翻译加油站2', 'Wordbank 10', '翻译加油站3', 'Wordbank 11', '翻译加油站4', 'Wordbank 13'], stars: 4.5, difficulty: 4.3, difficultyLabel: '高三翻译' },
        { id: 'books/高中/SSP翻译.json', name: 'SSP翻译', category: '高中', count: 107, phraseCount: 107, phraseRatio: 1, wordDifficulty: 3.5, phraseBonus: 0.8, path: 'books/高中/SSP翻译.json', isCloud: true, size: 56286, updatedAt: 1796050525736, sections: ['10月刊', '11月刊'], stars: 4.5, difficulty: 4.3, difficultyLabel: 'SSP翻译' },
        { id: 'books/高中/高中翻译.json', name: '高中翻译', category: '高中', count: 107, phraseCount: 104, phraseRatio: 0.972, wordDifficulty: 3.0, phraseBonus: 0.78, path: 'books/高中/高中翻译.json', isCloud: true, size: 13350, updatedAt: 1790774698937, stars: 4, difficulty: 3.8, difficultyLabel: '高中翻译' },
        { id: 'books/高中/高中考纲词组.json', name: '高中考纲词组', category: '高中', count: 1200, phraseCount: 1199, phraseRatio: 0.9992, wordDifficulty: 3.4, phraseBonus: 0.8, path: 'books/高中/高中考纲词组.json', isCloud: true, size: 101004, updatedAt: 1789287225149, stars: 4, difficulty: 4.2, difficultyLabel: '考纲词组' },
        { id: 'books/高中/高中518词组.json', name: '高中518词组', category: '高中', count: 570, phraseCount: 570, phraseRatio: 1, wordDifficulty: 2.6, phraseBonus: 0.8, path: 'books/高中/高中518词组.json', isCloud: true, size: 43073, updatedAt: 1789277163781, stars: 3.5, difficulty: 3.4, difficultyLabel: '高中短语' },
        { id: 'books/高中/高考真题高频.json', name: '高考真题高频', category: '高中', count: 799, phraseCount: 0, phraseRatio: 0, wordDifficulty: 3.0, phraseBonus: 0, path: 'books/高中/高考真题高频.json', isCloud: true, size: 188628, updatedAt: 1790993843899, stars: 3, difficulty: 3.0, difficultyLabel: '高考真题' },
        { id: 'books/高中/高考阅读高频.json', name: '高考阅读高频', category: '高中', count: 688, phraseCount: 4, phraseRatio: 0.0058, wordDifficulty: 2.8, phraseBonus: 0, path: 'books/高中/高考阅读高频.json', isCloud: true, size: 56600, updatedAt: 1790994126898, stars: 3, difficulty: 2.8, difficultyLabel: '高考阅读' },
        { id: 'books/初中/初中考纲词汇.json', name: '初中考纲词汇', category: '初中', count: 1741, phraseCount: 0, phraseRatio: 0, wordDifficulty: 1.8, phraseBonus: 0, path: 'books/初中/初中考纲词汇.json', isCloud: true, size: 203237, updatedAt: 1790866132727, stars: 2, difficulty: 1.8, difficultyLabel: '初中核心' },
        { id: 'books/初中/初中考纲词组.json', name: '初中考纲词组', category: '初中', count: 347, phraseCount: 347, phraseRatio: 1, wordDifficulty: 1.8, phraseBonus: 0.8, path: 'books/初中/初中考纲词组.json', isCloud: true, size: 37098, updatedAt: 1790865358054, stars: 2.5, difficulty: 2.6, difficultyLabel: '初中搭配' },
        { id: 'books/大学/四级词汇.json', name: '四级词汇', category: '大学', count: 2607, phraseCount: 0, phraseRatio: 0, wordDifficulty: 4.0, phraseBonus: 0, path: 'books/大学/四级词汇.json', isCloud: true, size: 521112, updatedAt: 1788585207794, stars: 4, difficulty: 4.0, difficultyLabel: '大学四级' },
        { id: 'books/大学/六级词汇.json', name: '六级词汇', category: '大学', count: 2345, phraseCount: 0, phraseRatio: 0, wordDifficulty: 4.5, phraseBonus: 0, path: 'books/大学/六级词汇.json', isCloud: true, size: 481442, updatedAt: 1790993777567, stars: 4.5, difficulty: 4.5, difficultyLabel: '大学六级' },
        { id: 'books/大学/考研高频词组.json', name: '考研高频词组', category: '大学', count: 488, phraseCount: 484, phraseRatio: 0.9918, wordDifficulty: 3.8, phraseBonus: 0.79, path: 'books/大学/考研高频词组.json', isCloud: true, size: 45257, updatedAt: 1796392826546, stars: 4.5, difficulty: 4.6, difficultyLabel: '考研词组' },
        { id: 'books/大学/考研/红宝书(2027).json', name: '红宝书(2027)', category: '大学', count: 3121, phraseCount: 1190, phraseRatio: 0.3813, examCount: 75, sections: ['必考词 Unit 1', '必考词 Unit 2', '必考词 Unit 3', '必考词 Unit 4', '必考词 Unit 5', '必考词 Unit 6', '必考词 Unit 7', '必考词 Unit 8', '必考词 Unit 9', '必考词 Unit 10', '必考词 Unit 11', '必考词 Unit 12', '必考词 Unit 13', '必考词 Unit 14', '必考词 Unit 15', '必考词 Unit 16', '必考词 Unit 17', '必考词 Unit 18', '必考词 Unit 19', '必考词 Unit 20', '必考词 Unit 21', '必考词 Unit 22', '必考词 Unit 23', '必考词 Unit 24', '必考词 Unit 25', '必考词 Unit 26'], wordDifficulty: 5.0, phraseBonus: 0.31, path: 'books/大学/考研/红宝书(2027).json', isCloud: true, size: 2925778, updatedAt: 1797345491382, stars: 5, difficulty: 5.0, difficultyLabel: '考研红宝书' },
        { id: 'books/大学/考研/考研红宝书.json', name: '考研红宝书', category: '大学', count: 6705, phraseCount: 2, phraseRatio: 0.0003, path: 'books/大学/考研/考研红宝书.json', isCloud: true, size: 1309181, updatedAt: 1790994144781 },
        { id: 'books/实词/初中150实词.json', name: '初中150实词', category: '实词', count: 150, phraseCount: 0, phraseRatio: 0, wordDifficulty: 2.8, phraseBonus: 0, path: 'books/实词/初中150实词.json', isCloud: true, size: 117017, updatedAt: 1790865998755, stars: 3, difficulty: 2.8, difficultyLabel: '初中实词' },
        { id: 'books/实词/高中300实词.json', name: '高中300实词', category: '实词', count: 300, phraseCount: 0, phraseRatio: 0, wordDifficulty: 4.5, phraseBonus: 0, path: 'books/实词/高中300实词.json', isCloud: true, size: 494200, updatedAt: 1789290228192, stars: 4.5, difficulty: 4.5, difficultyLabel: '高中实词' },
        { id: 'books/其他/基础词汇.json', name: '基础词汇', category: '其他', count: 2991, phraseCount: 6, phraseRatio: 0.002, wordDifficulty: 1.0, phraseBonus: 0, path: 'books/其他/基础词汇.json', isCloud: true, size: 286696, updatedAt: 1789277152518, stars: 1, difficulty: 1.0, difficultyLabel: '入门基础' }
    ],

    // 词组占比与掌握度动态难度参数
    PHRASE_DIFFICULTY_MAX_BONUS: 0.8,      // 100% 词组词书较同级纯单词词书额外 +0.8 难度（按词组占比线性加成，基础封顶 5.0）
    MASTERY_DIFFICULTY_MAX_REDUCTION: 0.20, // 词书掌握度达 100% 时难度系数动态下调 20%（线性缩放 1.00× ~ 0.80×）
    MIN_DYNAMIC_DIFFICULTY: 0.8,           // 动态调整后的最低难度下限
    _phraseStatsCache: {},

    // 科学难度分级字典：覆盖公开排位词书与已整理评星的 Doris 内部词书（基础星级 1~5★，基础难度 1.0~5.0）
    // 包含词阶基准 wordDifficulty、词组占比 phraseRatio、词组加成 phraseBonus，并结合掌握度实时动态调整
    // 旧版考研红宝书与用户本地自定义词书不在此表中（视为未划分星级）；Doris 排位词书仅对已解锁权限的用户可见
    BOOK_DIFFICULTY_MAP: {
        'books/其他/基础词汇.json': { stars: 1, wordDifficulty: 1.0, phraseCount: 6, phraseRatio: 0.002, phraseBonus: 0, difficulty: 1.0, difficultyLabel: '入门基础', defaultCount: 2991 },
        'books/初中/初中考纲词汇.json': { stars: 2, wordDifficulty: 1.8, phraseCount: 0, phraseRatio: 0, phraseBonus: 0, difficulty: 1.8, difficultyLabel: '初中核心', defaultCount: 1741 },
        'books/初中/初中考纲词组.json': { stars: 2.5, wordDifficulty: 1.8, phraseCount: 347, phraseRatio: 1, phraseBonus: 0.8, difficulty: 2.6, difficultyLabel: '初中搭配', defaultCount: 347 },
        'books/实词/初中150实词.json': { stars: 3, wordDifficulty: 2.8, phraseCount: 0, phraseRatio: 0, phraseBonus: 0, difficulty: 2.8, difficultyLabel: '初中实词', defaultCount: 150 },
        'books/高中/高考阅读高频.json': { stars: 3, wordDifficulty: 2.8, phraseCount: 4, phraseRatio: 0.0058, phraseBonus: 0, difficulty: 2.8, difficultyLabel: '高考阅读', defaultCount: 688 },
        'books/高中/高考真题高频.json': { stars: 3, wordDifficulty: 3.0, phraseCount: 0, phraseRatio: 0, phraseBonus: 0, difficulty: 3.0, difficultyLabel: '高考真题', defaultCount: 799 },
        'books/高中/高中518词组.json': { stars: 3.5, wordDifficulty: 2.6, phraseCount: 570, phraseRatio: 1, phraseBonus: 0.8, difficulty: 3.4, difficultyLabel: '高中短语', defaultCount: 570 },
        'books/高中/高中翻译.json': { stars: 4, wordDifficulty: 3.0, phraseCount: 104, phraseRatio: 0.972, phraseBonus: 0.78, difficulty: 3.8, difficultyLabel: '高中翻译', defaultCount: 107 },
        'books/大学/四级词汇.json': { stars: 4, wordDifficulty: 4.0, phraseCount: 0, phraseRatio: 0, phraseBonus: 0, difficulty: 4.0, difficultyLabel: '大学四级', defaultCount: 2607 },
        'books/高中/高中考纲.json': { stars: 4, wordDifficulty: 3.8, phraseCount: 2187, phraseRatio: 0.3374, phraseBonus: 0.27, difficulty: 4.1, difficultyLabel: '高中全纲', defaultCount: 6481 },
        'books/高中/高中考纲词组.json': { stars: 4, wordDifficulty: 3.4, phraseCount: 1199, phraseRatio: 0.9992, phraseBonus: 0.8, difficulty: 4.2, difficultyLabel: '考纲词组', defaultCount: 1200 },
        'books/高中/高三翻译.json': { stars: 4.5, wordDifficulty: 3.5, phraseCount: 468, phraseRatio: 0.9853, phraseBonus: 0.79, difficulty: 4.3, difficultyLabel: '高三翻译', defaultCount: 475 },
        'books/高中/SSP翻译.json': { stars: 4.5, wordDifficulty: 3.5, phraseCount: 107, phraseRatio: 1, phraseBonus: 0.8, difficulty: 4.3, difficultyLabel: 'SSP翻译', defaultCount: 107 },
        'books/实词/高中300实词.json': { stars: 4.5, wordDifficulty: 4.5, phraseCount: 0, phraseRatio: 0, phraseBonus: 0, difficulty: 4.5, difficultyLabel: '高中实词', defaultCount: 300 },
        'books/大学/六级词汇.json': { stars: 4.5, wordDifficulty: 4.5, phraseCount: 0, phraseRatio: 0, phraseBonus: 0, difficulty: 4.5, difficultyLabel: '大学六级', defaultCount: 2345 },
        'books/大学/考研高频词组.json': { stars: 4.5, wordDifficulty: 3.8, phraseCount: 484, phraseRatio: 0.9918, phraseBonus: 0.79, difficulty: 4.6, difficultyLabel: '考研词组', defaultCount: 488 },
        'books/大学/考研/红宝书(2027).json': { stars: 5, wordDifficulty: 5.0, phraseCount: 1190, phraseRatio: 0.3813, phraseBonus: 0.31, difficulty: 5.0, difficultyLabel: '考研红宝书', defaultCount: 3121 },
        // Doris 内部排位词书（按实际词条难度、超纲词占比与词组占比综合评定，仅已解锁 Doris 权限的用户可见与选用）
        'doris_基础闯关': { stars: 3.5, wordDifficulty: 3.1, phraseCount: 137, phraseRatio: 0.2318, phraseBonus: 0.19, difficulty: 3.3, difficultyLabel: '考纲核心', defaultCount: 591, isDoris: true },
        'doris_词汇测试': { stars: 3.5, wordDifficulty: 3.3, phraseCount: 306, phraseRatio: 0.4888, phraseBonus: 0.39, difficulty: 3.7, difficultyLabel: '词组进阶', defaultCount: 626, isDoris: true },
        'doris_wordbank': { stars: 4, wordDifficulty: 3.4, phraseCount: 539, phraseRatio: 0.6901, phraseBonus: 0.55, difficulty: 4.0, difficultyLabel: '综合词库', defaultCount: 781, isDoris: true },
        'doris_高一高二': { stars: 4.5, wordDifficulty: 3.8, phraseCount: 791, phraseRatio: 0.7747, phraseBonus: 0.62, difficulty: 4.4, difficultyLabel: '拓展笔记', defaultCount: 1021, isDoris: true },
        'doris_高三': { stars: 4.5, wordDifficulty: 3.9, phraseCount: 796, phraseRatio: 0.7559, phraseBonus: 0.6, difficulty: 4.5, difficultyLabel: '拓展笔记', defaultCount: 1053, isDoris: true },
        'doris_小测': { stars: 4.5, wordDifficulty: 3.8, phraseCount: 187, phraseRatio: 0.9894, phraseBonus: 0.79, difficulty: 4.6, difficultyLabel: '高阶短语', defaultCount: 189, isDoris: true }
    },

    // 旧版词书 ID / 路径映射至最新路径
    legacyBookMap: {
        'GaoKao3500': 'books/高中/高中考纲.json',
        '高中考纲': 'books/高中/高中考纲.json',
        '高中考纲.json': 'books/高中/高中考纲.json',
        'books/考纲/高考3500.json': 'books/高中/高中考纲.json',
        'books/经典/高中考纲.json': 'books/高中/高中考纲.json',
        'books/经典/高中考纲词汇.json': 'books/高中/高中考纲.json',
        'books/高中/高中考纲词汇.json': 'books/高中/高中考纲.json',
        'books/考纲/初中考纲词汇.json': 'books/初中/初中考纲词汇.json',
        'books/经典/初中考纲词汇.json': 'books/初中/初中考纲词汇.json',
        'books/考纲/初中考纲词组.json': 'books/初中/初中考纲词组.json',
        'books/经典/初中考纲词组.json': 'books/初中/初中考纲词组.json',
        'books/考纲/518.json': 'books/高中/高中518词组.json',
        'books/经典/高中518词组.json': 'books/高中/高中518词组.json',
        'books/考纲/考纲词组.json': 'books/高中/高中考纲词组.json',
        'books/经典/高中考纲词组.json': 'books/高中/高中考纲词组.json',
        'books/其他/CET4.json': 'books/大学/四级词汇.json',
        'books/经典/四级词汇.json': 'books/大学/四级词汇.json',
        'books/其他/CET6.json': 'books/大学/六级词汇.json',
        'books/经典/六级词汇.json': 'books/大学/六级词汇.json',
        'books/其他/小学词汇.json': 'books/其他/基础词汇.json',
        'books/经典/基础词汇.json': 'books/其他/基础词汇.json',
        'books/经典/考研红宝书.json': 'books/大学/考研/考研红宝书.json',
        'books/经典/高考真题高频.json': 'books/高中/高考真题高频.json',
        'books/经典/高考阅读高频.json': 'books/高中/高考阅读高频.json',
        'books/实词/实词.json': 'books/实词/高中300实词.json',
        'books/高中精选/翻译.json': 'books/高中/高中翻译.json',
        'books/翻译/翻译.json': 'books/高中/高中翻译.json',
        'books/翻译/高中翻译.json': 'books/高中/高中翻译.json',
        'books/翻译/高三翻译.json': 'books/高中/高三翻译.json',
        'books/翻译/SSP翻译.json': 'books/高中/SSP翻译.json',
        'books/Doris/Wordbank.json': 'doris_wordbank',
        'books/Doris/基础闯关.json': 'doris_基础闯关',
        'books/Doris/小测.json': 'doris_小测',
        'books/Doris/词汇测试.json': 'doris_词汇测试',
        'books/Doris/高一高二.json': 'doris_高一高二',
        'books/Doris/高三.json': 'doris_高三'
    },

    isMeteredConnection() {
        try {
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (conn) {
                if (conn.saveData) return true;
                if (conn.type === 'cellular') return true;
                if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g') return true;
            }
        } catch (e) { }
        return false;
    },

    async init() {
        this.bookCache['builtin_default'] = this.normalizeWords(DEFAULT_WORDS, '默认词书', 'builtin_default');

        // 1. 从本地还原缓存的云端词书列表
        try {
            const cachedCloudList = localStorage.getItem('vocab_cached_cloud_books');
            if (cachedCloudList) {
                const parsed = JSON.parse(cachedCloudList);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    this.availableBooks = parsed.map(b => {
                        if (b && (b.id === 'books/高中/高中考纲词汇.json' || b.id === 'books/经典/高中考纲词汇.json' || b.name === '高中考纲词汇')) {
                            return { ...b, id: 'books/高中/高中考纲.json', name: '高中考纲', path: 'books/高中/高中考纲.json', count: b.count || 2391 };
                        }
                        return b;
                    });
                }
            }
        } catch (e) { }

        // 2. 从 IndexedDB 加载本地已下载词书与用户自定义词书
        try {
            await VocabOfflineDB.init();
            const offlineBooks = await VocabOfflineDB.getAllBooks();
            if (!window.customBooks) window.customBooks = [];

            offlineBooks.forEach(ob => {
                ob.name = cleanBookName(ob.name);
                ob.rawName = cleanBookName(ob.rawName || ob.name);
                if (ob.isCloud) {
                    if (ob.words && ob.words.length > 0 && !this.bookCache[ob.id]) {
                        const isGaoKaoOb = (ob.id === 'books/高中/高中考纲.json' || ob.id === 'books/高中/高中考纲词汇.json');
                        if (!isGaoKaoOb || ob.words.some(w => w.derivatives || w.antonyms || w.mistake)) {
                            this.bookCache[ob.id] = ob.words;
                        }
                    }
                } else {
                    const normCat = (ob.category || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').trim().toLowerCase();
                    const existingIdx = window.customBooks.findIndex(cb => cb.id === ob.id || (cleanBookName(cb.name || cb.rawName).toLowerCase() === ob.name.toLowerCase() && (cb.category || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').trim().toLowerCase() === normCat));
                    if (existingIdx >= 0) {
                        // 如果已存在同名且同分类记录，保留数据更完整的一份，并清理冗余
                        if (!window.customBooks[existingIdx].words || window.customBooks[existingIdx].words.length === 0) {
                            if (ob.words && ob.words.length > 0) {
                                window.customBooks[existingIdx] = ob;
                            }
                        }
                    } else {
                        window.customBooks.push(ob);
                    }
                    if (ob.words && !this.bookCache[ob.id]) {
                        this.bookCache[ob.id] = ob.words;
                    }
                }
            });
            localFolders = await VocabOfflineDB.getAllFolders();
            localFolders.forEach(f => f.name = cleanBookName(f.name));
        } catch (e) {
            console.warn('[BookManager] Offline books load error:', e);
        }

        // 3. 如果 Doris 已通过密码解锁，后台加载 Doris 内部词书
        if (typeof isDorisUnlocked === 'function' && isDorisUnlocked()) {
            this.loadDorisBooks(false).catch(() => {});
        }

        // 4. 获取云端最新词书索引文件并对比更新状态
        await this.fetchBookList();

        // 5. 初始进入网站逻辑优化：不要一次性全量下载词书！首次进入只下载核心词书《高中考纲》
        const gaoKaoId = 'books/高中/高中考纲.json';
        const cachedGaoKao = this.bookCache[gaoKaoId];
        const hasRichGaoKao = Array.isArray(cachedGaoKao) && cachedGaoKao.length > 50 && cachedGaoKao.some(w => w.derivatives || w.antonyms || w.mistake);
        if (!hasRichGaoKao) {
            console.log('[BookManager] 首次进入网站，按需下载核心词书《高中考纲》...');
            this.downloadBook(gaoKaoId, true).catch(() => {});
        } else {
            // 确保缓存中存在
            if (!this.bookCache[gaoKaoId]) {
                const b = await VocabOfflineDB.getBook(gaoKaoId);
                if (b && b.words) this.bookCache[gaoKaoId] = b.words;
            }
        }
    },

    /**
     * 获取云端词书索引文件 (books-index.json) 并完成分类冲突仲裁与版本比对
     */
    async fetchBookList() {
        const banner = document.getElementById('worker-status-banner');
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            this.mergeCustomBooks();
            if (banner) banner.style.display = 'none';
            return { success: true, books: this.availableBooks };
        }
        let fetchedBooks = null;

        // 优先从 books-index.json 读取词书索引；B站 Toy 环境仅读取包内本地文件，不再访问 GitHub/CDN
        const inToyEnv = (typeof isToyEnvironment === 'function') ? isToyEnvironment() : (typeof isBilibiliToy !== 'undefined' && isBilibiliToy);
        const indexSources = inToyEnv
            ? ['./books/books-index.json']
            : [
                './books/books-index.json',
                'https://cdn.jsdelivr.net/gh/chenyurong0806/Recite-words@main/books/books-index.json',
                'https://raw.githubusercontent.com/chenyurong0806/Recite-words/main/books/books-index.json',
                'https://testingcf.jsdelivr.net/gh/chenyurong0806/Recite-words@main/books/books-index.json'
            ];

        for (const url of indexSources) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3500);
                const res = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);
                if (res.ok) {
                    const text = await res.text();
                    const data = safeJsonParse(text);
                    if (data && Array.isArray(data.books) && data.books.length > 0) {
                        fetchedBooks = data.books;
                        this.cloudFetchSuccess = true;
                        break;
                    }
                }
            } catch (e) { }
        }

        // 若索引文件加载失败，降级使用 fallbackBooks
        if (!fetchedBooks || fetchedBooks.length === 0) {
            fetchedBooks = [...this.fallbackBooks.filter(b => b.isCloud)];
        }

        // 以云端分类和元数据为绝对准则，更新 availableBooks
        this.availableBooks = fetchedBooks.map(item => {
            const id = (item.id || item.path).replace(/\\/g, '/');
            const pathStr = (item.path || id).replace(/\\/g, '/');
            const diffMeta = this.BOOK_DIFFICULTY_MAP[id] || this.BOOK_DIFFICULTY_MAP[pathStr] || null;
            return {
                id: id,
                name: cleanBookName(item.name || item.title || id),
                category: cleanBookName(item.category || '高中'),
                count: item.count || (item.words ? item.words.length : null) || (item.size ? Math.round(item.size / 120) : null) || '多词',
                path: pathStr,
                size: item.size || null,
                updatedAt: item.updatedAt || 0,
                sections: Array.isArray(item.sections) && item.sections.length >= 1 ? item.sections : null,
                examCount: (typeof item.examCount === 'number' && item.examCount > 0) ? item.examCount : 0,
                phraseCount: (typeof item.phraseCount === 'number' && item.phraseCount >= 0) ? item.phraseCount : (diffMeta ? diffMeta.phraseCount : null),
                phraseRatio: (typeof item.phraseRatio === 'number' && item.phraseRatio >= 0) ? item.phraseRatio : (diffMeta ? diffMeta.phraseRatio : null),
                wordDifficulty: diffMeta ? diffMeta.wordDifficulty : ((typeof item.wordDifficulty === 'number' && item.wordDifficulty > 0) ? item.wordDifficulty : null),
                phraseBonus: diffMeta ? diffMeta.phraseBonus : ((typeof item.phraseBonus === 'number' && item.phraseBonus >= 0) ? item.phraseBonus : null),
                stars: diffMeta ? diffMeta.stars : ((typeof item.stars === 'number' && item.stars > 0) ? item.stars : null),
                difficulty: diffMeta ? diffMeta.difficulty : ((typeof item.difficulty === 'number' && item.difficulty > 0) ? item.difficulty : null),
                difficultyLabel: (diffMeta && diffMeta.difficultyLabel) || item.difficultyLabel || '',
                cdnUrl: inToyEnv ? `./${encodeURI(pathStr)}` : `https://cdn.jsdelivr.net/gh/chenyurong0806/Recite-words@main/${encodeURI(pathStr)}`,
                downloadUrl: inToyEnv ? `./${encodeURI(pathStr)}` : `https://raw.githubusercontent.com/chenyurong0806/Recite-words/main/${encodeURI(pathStr)}`,
                isCloud: true,
                syncStatus: 'not_downloaded'
            };
        });

        // 关键逻辑：云端分类仲裁与本地历史缓存矫正
        // 凡与云端冲突的本地词书或历史选择项，强制以云端最新分类为准
        await this.syncAndMigrateLocalCategories();

        this.mergeCustomBooks();

        try {
            localStorage.setItem('vocab_cached_cloud_books', JSON.stringify(this.availableBooks.filter(b => b.isCloud)));
            localStorage.setItem('vocab_last_books_fetch_time', Date.now().toString());
        } catch (e) { }

        if (banner) banner.style.display = 'none';
        if (typeof updateAllBooksButtonVisibility === 'function') {
            updateAllBooksButtonVisibility();
        }
        return { success: true, books: this.availableBooks };
    },

    /**
     * 云端分类仲裁：对比 IndexedDB 与 localStorage，以云端分类和最新结构覆写冲突旧分类
     */
    async syncAndMigrateLocalCategories() {
        try {
            const offlineBooks = await VocabOfflineDB.getAllBooks();
            const cloudBookMap = new Map();
            this.availableBooks.forEach(cb => cloudBookMap.set(cb.name, cb));

            for (const ob of offlineBooks) {
                if (!ob) continue;
                const cloudMatched = cloudBookMap.get(ob.name) || 
                    this.availableBooks.find(cb => cb.id === ob.id || cb.id === this.legacyBookMap[ob.id]);

                if (cloudMatched) {
                    let needsSave = false;
                    // 分类冲突：以云端为准
                    if (ob.category !== cloudMatched.category) {
                        console.log(`[BookManager] 词书《${ob.name}》分类由旧分类“${ob.category}”同步为云端“${cloudMatched.category}”`);
                        ob.category = cloudMatched.category;
                        needsSave = true;
                    }
                    if (ob.id !== cloudMatched.id && this.legacyBookMap[ob.id] === cloudMatched.id) {
                        // 迁移旧 ID
                        await VocabOfflineDB.deleteBook(ob.id);
                        ob.id = cloudMatched.id;
                        ob.path = cloudMatched.path;
                        needsSave = true;
                    }
                    const cachedLacksSections = Boolean(
                        Array.isArray(cloudMatched.sections) &&
                        cloudMatched.sections.length >= 2 &&
                        Array.isArray(ob.words) &&
                        ob.words.length > 0 &&
                        !ob.words.some(w => w && w.section)
                    );
                    if ((cloudMatched.updatedAt && (!ob.updatedAt || cloudMatched.updatedAt > ob.updatedAt)) || cachedLacksSections) {
                        cloudMatched.syncStatus = 'update_available';
                    } else if (ob.words && ob.words.length > 0) {
                        cloudMatched.syncStatus = 'downloaded';
                        if (!ob.updatedAt && cloudMatched.updatedAt) {
                            ob.updatedAt = cloudMatched.updatedAt;
                            needsSave = true;
                        }
                    }
                    if (needsSave) {
                        await VocabOfflineDB.saveBook(ob);
                    }
                }
            }

            // 纠正 singleSelectedBookIds 中的旧版词书路径
            if (typeof singleSelectedBookIds !== 'undefined' && Array.isArray(singleSelectedBookIds)) {
                let changed = false;
                singleSelectedBookIds = singleSelectedBookIds.map(id => {
                    if (this.legacyBookMap[id]) {
                        changed = true;
                        return this.legacyBookMap[id];
                    }
                    return id;
                });
                if (changed) {
                    localStorage.setItem('single_vocab_books', JSON.stringify(singleSelectedBookIds));
                }
            }
        } catch (e) {
            console.warn('[BookManager] Category migration warning:', e);
        }
    },

    /**
     * 手动/按需下载单本词书 (不一次性全量拉取，节省流量并秒开页面)
     */
    async downloadBook(bookId, silent = false) {
        if (!bookId) return false;
        if (this.legacyBookMap[bookId]) bookId = this.legacyBookMap[bookId];

        const bookMeta = this.getBookMeta(bookId);
        if (!silent && typeof showToast === 'function') {
            showToast(`正在下载《${bookMeta.name || bookId}》...`);
        }

        try {
            const words = await this.loadBookData(bookId, true);
            if (words && words.length > 0) {
                // 更新元数据状态
                const target = this.availableBooks.find(b => b.id === bookId);
                if (target) target.syncStatus = 'downloaded';
                if (!silent && typeof showToast === 'function') {
                    showToast(`《${bookMeta.name || bookId}》下载成功 (共${words.length}词)！`);
                }
                if (typeof updateAllBooksButtonVisibility === 'function') {
                    updateAllBooksButtonVisibility();
                }
                if (window.currentView === 'view-book-selector') {
                    const patched = (typeof updateSingleBookCardInView === 'function')
                        ? updateSingleBookCardInView(bookId, 'selector')
                        : false;
                    if (!patched && typeof renderBookSelectorPage === 'function') {
                        renderBookSelectorPage();
                    }
                }
                if (window.currentView === 'view-manage-books') {
                    const patched = (typeof updateSingleBookCardInView === 'function')
                        ? updateSingleBookCardInView(bookId, 'manage')
                        : false;
                    if (!patched && typeof renderManageBooksPage === 'function') {
                        renderManageBooksPage();
                    }
                }
                return true;
            }
        } catch (err) {
            console.error('[BookManager] Download book failed:', bookId, err);
            if (!silent && typeof showToast === 'function') {
                showToast(`下载《${bookMeta.name || bookId}》失败，请检查网络`);
            }
        }
        return false;
    },

    /**
     * 删除本地已下载的词书 (仅删除本地缓存，云端列表保留未下载状态，并同步删除本地文件)
     */
    async deleteDownloadedBook(bookId) {
        if (!bookId) return false;
        try {
            const bookMeta = this.getBookMeta(bookId);
            const diskBookName = (bookMeta ? (bookMeta.name || bookId) : bookId).replace(/[\\/:*?"<>|]/g, '_') + '.json';

            // 在 Electron 环境中同步删除磁盘文件
            if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.deleteBookFile === 'function') {
                await window.electronAPI.deleteBookFile({
                    type: 'cloud',
                    category: (bookMeta && bookMeta.category) || '',
                    fileName: diskBookName,
                    relPath: (bookMeta && bookMeta.path) || bookId
                }).catch(() => {});
            }

            await VocabOfflineDB.deleteBook(bookId);
            delete this.bookCache[bookId];
            const target = this.availableBooks.find(b => b.id === bookId);
            if (target) {
                target.syncStatus = 'not_downloaded';
                target.words = null;
            }
            const fallback = this.fallbackBooks ? this.fallbackBooks.find(b => b.id === bookId) : null;
            if (fallback) {
                fallback.syncStatus = 'not_downloaded';
                fallback.words = null;
            }

            // 若正被选中，则从选词列表剔除
            if (typeof singleSelectedBookIds !== 'undefined' && Array.isArray(singleSelectedBookIds)) {
                if (singleSelectedBookIds.includes(bookId)) {
                    singleSelectedBookIds = singleSelectedBookIds.filter(id => id !== bookId);
                    if (singleSelectedBookIds.length === 0) {
                        singleSelectedBookIds = ['books/高中/高中考纲.json'];
                    }
                    localStorage.setItem('single_vocab_books', JSON.stringify(singleSelectedBookIds));
                }
            }

            // 立即从页面 DOM 移除对应卡片 (如果是“我的”分类或管理页面)
            document.querySelectorAll(`.book-cover-card[data-book-id="${bookId}"]`).forEach(el => {
                if (typeof bookSelectorActiveCategory !== 'undefined' && bookSelectorActiveCategory === '我的') {
                    el.remove();
                }
                if (typeof manageBooksActiveCategory !== 'undefined' && manageBooksActiveCategory === '我的') {
                    el.remove();
                }
            });

            if (typeof renderBookSelectorPage === 'function') {
                renderBookSelectorPage();
            }
            if (typeof renderManageBooksPage === 'function') {
                renderManageBooksPage();
            }
            if (typeof renderManageLocalBooksInSettings === 'function') {
                renderManageLocalBooksInSettings();
            }
            return true;
        } catch (e) {
            console.error('[BookManager] deleteDownloadedBook error:', e);
            return false;
        }
    },

    dorisFallbackBooks: [
        { id: 'doris_wordbank', name: 'Wordbank', category: 'Doris', path: 'books/Doris/Wordbank.json', count: 781, sections: ['Wordbank 1', 'Wordbank 3', 'Wordbank 4', 'Wordbank 7', 'Wordbank 8', 'Wordbank 9', 'Wordbank 11', 'Wordbank 12', 'Wordbank 13'], stars: 4, difficulty: 4.0, difficultyLabel: '综合词库', isCloud: true, isDoris: true },
        { id: 'doris_基础闯关', name: '基础闯关', category: 'Doris', path: 'books/Doris/基础闯关.json', count: 591, sections: ['基础闯关1(a-as)', '基础闯关2(ash-b)', '基础闯关3(b-c)', '基础闯关4(c-d)', '基础闯关5(d-e)', '基础闯关6(f-g)', '基础闯关7(g-h)', '基础闯关8(i-launch)', '基础闯关9(l-m)', '基础闯关10(m-o)', '基础闯关11(p-prohibit)', '基础闯关12(pudding-rid)', '基础闯关13(ride-smash)'], stars: 3.5, difficulty: 3.3, difficultyLabel: '考纲核心', isCloud: true, isDoris: true },
        { id: 'doris_小测', name: '小测', category: 'Doris', path: 'books/Doris/小测.json', count: 189, sections: ['10.12小测', '10.13小测', '10.15小测', '10.20小测', '10.22小测', '10.23小测(作文)', '10.27小测', '10.29小测', '11.11小测', '11.13小测', '11.16小测', '11.25小测', '12.1小测', '12.22小测'], stars: 4.5, difficulty: 4.6, difficultyLabel: '高阶短语', isCloud: true, isDoris: true },
        { id: 'doris_词汇测试', name: '词汇测试', category: 'Doris', path: 'books/Doris/词汇测试.json', count: 626, sections: ['词汇测试1', '词汇测试2', '词汇测试3', '词汇测试4', '词汇测试5', '词汇测试6', '词汇测试7', '词汇测试8', '词汇测试9', '词汇测试11', '词汇测试13'], stars: 3.5, difficulty: 3.7, difficultyLabel: '词组进阶', isCloud: true, isDoris: true },
        { id: 'doris_高一高二', name: '高一高二', category: 'Doris', path: 'books/Doris/高一高二.json', count: 1021, stars: 4.5, difficulty: 4.4, difficultyLabel: '拓展笔记', isCloud: true, isDoris: true },
        { id: 'doris_高三', name: '高三', category: 'Doris', path: 'books/Doris/高三.json', count: 1053, stars: 4.5, difficulty: 4.5, difficultyLabel: '拓展笔记', isCloud: true, isDoris: true }
    ],

    /**
     * 加载 Doris 内部词书 (密码验证后从 Supabase 拉取，离线时降级使用本地预置词书)
     */
    async loadDorisBooks(triggerRefresh = true) {
        try {
            let dorisList = [];
            if (typeof isOfflineMode === 'function' && isOfflineMode()) {
                dorisList = this.dorisFallbackBooks;
            } else if (typeof fetchDorisBooksFromSupabase === 'function') {
                try {
                    dorisList = await fetchDorisBooksFromSupabase();
                } catch (e) {
                    console.warn('[BookManager] fetchDorisBooksFromSupabase error:', e);
                }
            }
            if (!Array.isArray(dorisList) || dorisList.length === 0) {
                dorisList = this.dorisFallbackBooks;
            }

            if (Array.isArray(dorisList) && dorisList.length > 0) {
                const validDorisIds = new Set(dorisList.map(db => db && db.id).filter(Boolean));
                // 清理旧版零散 Doris 词书在内存和 IndexedDB 中的残留记录
                this.availableBooks = (this.availableBooks || []).filter(b => {
                    if (!b) return false;
                    const isOldDoris = b.isDoris || b.category === 'Doris' || String(b.id || '').startsWith('doris_') || String(b.id || '').includes('/Doris/');
                    if (isOldDoris && !validDorisIds.has(b.id)) {
                        delete this.bookCache[b.id];
                        if (typeof VocabOfflineDB !== 'undefined' && typeof VocabOfflineDB.deleteBook === 'function') {
                            VocabOfflineDB.deleteBook(b.id).catch(() => {});
                        }
                        return false;
                    }
                    return true;
                });

                this.dorisBooks = dorisList;
                dorisList.forEach(db => {
                    const diffMeta = this.BOOK_DIFFICULTY_MAP ? this.BOOK_DIFFICULTY_MAP[db.id] : null;
                    if (diffMeta) {
                        db.stars = diffMeta.stars;
                        db.difficulty = diffMeta.difficulty;
                        db.wordDifficulty = diffMeta.wordDifficulty;
                        db.phraseCount = diffMeta.phraseCount;
                        db.phraseRatio = diffMeta.phraseRatio;
                        db.phraseBonus = diffMeta.phraseBonus;
                        db.difficultyLabel = diffMeta.difficultyLabel;
                    }
                    const hasRawWords = Boolean(
                        db && db.words && (
                            (Array.isArray(db.words) && db.words.length > 0) ||
                            (!Array.isArray(db.words) && typeof db.words === 'object' && Object.keys(db.words).length > 0)
                        )
                    );
                    if (hasRawWords) {
                        if (!Array.isArray(db.words) && typeof db.words === 'object') {
                            const secKeys = Object.keys(db.words).filter(k => Array.isArray(db.words[k]) && db.words[k].length > 0);
                            if (secKeys.length >= 2) db.sections = this.sortBookSections(secKeys);
                        }
                        const normalized = this.normalizeWords(db.words, db.name, db.id);
                        if (normalized.length > 0) {
                            this.bookCache[db.id] = normalized;
                            db.words = normalized;
                            db.count = normalized.length;
                            db.syncStatus = 'downloaded';
                            if (!db.sections) {
                                const derivedSecs = this.getBookSections(db.id, normalized);
                                if (derivedSecs.length >= 2) db.sections = derivedSecs;
                            }
                            if (typeof VocabOfflineDB !== 'undefined') {
                                VocabOfflineDB.saveBook({
                                    id: db.id,
                                    name: db.name,
                                    category: 'Doris',
                                    count: normalized.length,
                                    sections: db.sections || null,
                                    words: normalized,
                                    isCloud: true,
                                    isDoris: true,
                                    updatedAt: db.updatedAt || Date.now()
                                }).catch(() => {});
                            }
                        }
                    }
                    const existingIdx = this.availableBooks.findIndex(b => b.id === db.id);
                    if (existingIdx >= 0) {
                        this.availableBooks[existingIdx] = { ...this.availableBooks[existingIdx], ...db };
                    } else {
                        this.availableBooks.push(db);
                    }
                });
                if (triggerRefresh) {
                    if (typeof renderBookSelectorPage === 'function' && window.currentView === 'view-book-selector') {
                        renderBookSelectorPage();
                    }
                    if (typeof renderManageBooksPage === 'function' && window.currentView === 'view-manage-books') {
                        renderManageBooksPage();
                    }
                }
                return dorisList;
            }
        } catch (e) {
            console.warn('[BookManager] loadDorisBooks error:', e);
        }
        return [];
    },

    mergeCustomBooks() {
        if (!this.availableBooks) this.availableBooks = [];
        // 清理已被移除或移动的旧本地磁盘词书
        this.availableBooks = this.availableBooks.filter(ab => {
            if (ab.isDiskBook && !ab.isCloud) {
                return (window.customBooks || []).some(cb => cb.id === ab.id || (cb.path && ab.path && cb.path === ab.path));
            }
            return true;
        });
        if (window.customBooks && window.customBooks.length > 0) {
            window.customBooks.forEach(cb => {
                const idx = this.availableBooks.findIndex(b => b.id === cb.id || (b.isDiskBook && ((b.path && cb.path && b.path === cb.path) || b.name === cb.name)));
                if (idx >= 0) {
                    this.availableBooks[idx].id = cb.id;
                    this.availableBooks[idx].name = cb.name;
                    this.availableBooks[idx].category = cb.category;
                    this.availableBooks[idx].words = cb.words;
                    this.availableBooks[idx].count = cb.count;
                    this.availableBooks[idx].isShiCi = cb.isShiCi;
                    this.availableBooks[idx].rawName = cb.rawName;
                    this.availableBooks[idx].isDiskBook = cb.isDiskBook;
                    this.availableBooks[idx].path = cb.path;
                } else {
                    this.availableBooks.push(cb);
                }
            });
        }
    },

    async loadBookData(bookId, forceNetwork = false) {
        if (bookId === 'builtin_default' || bookId === 'DEFAULT_WORDS') {
            return this.bookCache['builtin_default'] || this.normalizeWords(DEFAULT_WORDS, '默认词书', 'builtin_default');
        }
        if (this.legacyBookMap[bookId]) {
            bookId = this.legacyBookMap[bookId];
        }

        if (!forceNetwork && this.bookCache[bookId] && this.bookCache[bookId].length > 0) {
            return this.bookCache[bookId];
        }

        const isGaoKao = (bookId === 'books/高中/高中考纲.json' || bookId === 'books/高中/高中考纲词汇.json' || bookId === 'GaoKao3500' || bookId === 'books/考纲/高考3500.json' || bookId === 'books/经典/高中考纲词汇.json' || bookId === 'books/经典/高中考纲.json');
        if (isGaoKao && !forceNetwork) {
            if (this.bookCache['books/高中/高中考纲.json'] && this.bookCache['books/高中/高中考纲.json'].length > 50) return this.bookCache['books/高中/高中考纲.json'];
            if (this.bookCache['books/高中/高中考纲词汇.json'] && this.bookCache['books/高中/高中考纲词汇.json'].length > 50) return this.bookCache['books/高中/高中考纲词汇.json'];
            if (this.bookCache['books/经典/高中考纲词汇.json'] && this.bookCache['books/经典/高中考纲词汇.json'].length > 50) return this.bookCache['books/经典/高中考纲词汇.json'];
            if (this.bookCache['books/考纲/高考3500.json'] && this.bookCache['books/考纲/高考3500.json'].length > 50) return this.bookCache['books/考纲/高考3500.json'];
            if (this.bookCache['GaoKao3500'] && this.bookCache['GaoKao3500'].length > 50) return this.bookCache['GaoKao3500'];
        }

        // 优先检查用户自定义词书
        if (window.customBooks) {
            const custom = window.customBooks.find(b => b.id === bookId);
            if (custom && custom.words) {
                this.bookCache[bookId] = this.normalizeWords(custom.words, custom.name, custom.id);
                return this.bookCache[bookId];
            }
        }

        // 检查本地离线数据库 (IndexedDB)
        if (!forceNetwork) {
            try {
                const offlineBook = await VocabOfflineDB.getBook(bookId);
                if (offlineBook && offlineBook.words && offlineBook.words.length > 0) {
                    const needsRefresh = isGaoKao && !offlineBook.words.some(w => w.derivatives || w.antonyms || w.mistake);
                    if (!needsRefresh) {
                        offlineBook.words.forEach(w => {
                            if (w && typeof w.word === 'string') {
                                w.word = w.word.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
                            }
                        });
                        this.bookCache[bookId] = offlineBook.words;
                        if (isGaoKao) {
                            this.bookCache['books/高中/高中考纲.json'] = offlineBook.words;
                        }
                        return offlineBook.words;
                    }
                }
            } catch (e) { }
        }

        // 若为 Doris 词书，通过 Supabase 请求
        if (bookId.startsWith('doris_') || (this.getBookMeta(bookId) && this.getBookMeta(bookId).isDoris)) {
            const dorisList = await this.loadDorisBooks(false);
            const found = dorisList.find(b => b.id === bookId);
            if (found && found.words) {
                const normalized = this.normalizeWords(found.words, found.name, bookId);
                this.bookCache[bookId] = normalized;
                return normalized;
            }
        }

        const bookMeta = this.getBookMeta(bookId);

        // 构造本地与远程相对路径
        let relPath = (bookMeta ? bookMeta.path : '') || bookId;
        if (!relPath.startsWith('books/') && !relPath.includes('/')) {
            if (isGaoKao) relPath = 'books/高中/高中考纲.json';
            else relPath = `books/${bookMeta.category || '高中'}/${bookMeta.name || bookId}.json`;
        }
        relPath = relPath.replace(/\\/g, '/');
        const diskBookName = (bookMeta ? (bookMeta.name || bookId) : bookId).replace(/[\\/:*?"<>|]/g, '_') + '.json';

        // 1. Electron 专属能力：优先直接通过本地磁盘专属词书目录读取 (cloud_books / local_books)
        if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.readBookFile === 'function') {
            try {
                const diskRes = await window.electronAPI.readBookFile({
                    fileName: diskBookName,
                    relPath: relPath,
                    category: (bookMeta && bookMeta.category) || ''
                });
                if (diskRes && diskRes.success && (diskRes.data || diskRes.words)) {
                    const rawList = diskRes.data || diskRes.words;
                    const normalized = this.normalizeWords(rawList, bookMeta ? bookMeta.name : bookId, bookId);
                    if (normalized.length > 0) {
                        this.bookCache[bookId] = normalized;
                        if (isGaoKao) {
                            this.bookCache['books/高中/高中考纲.json'] = normalized;
                        }
                        const target = this.availableBooks.find(b => b.id === bookId);
                        if (target) target.syncStatus = 'downloaded';
                        return normalized;
                    }
                }
            } catch (e) {
                console.warn('[BookManager] readBookFile error:', e);
            }
        }

        // 2. 处于离线模式时：绝不向云端发出任何网络请求，直接返回本地缓存或内置词书
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            const fallback = this.fallbackBooks.find(b => b.id === bookId);
            if (fallback && fallback.words) {
                return this.normalizeWords(fallback.words, fallback.name, fallback.id);
            }
            if (bookId === 'builtin_default') {
                return this.normalizeWords(DEFAULT_WORDS, '默认词书', 'builtin_default');
            }
            return [];
        }

        const encodedRel = encodeURI(relPath);
        const inToyEnv = (typeof isToyEnvironment === 'function') ? isToyEnvironment() : (typeof isBilibiliToy !== 'undefined' && isBilibiliToy);
        const sources = [];

        if (inToyEnv) {
            // B站 Toy 包内已内置全部公开词书，仅从本地相对路径读取，不再链接 GitHub/CDN
            sources.push(`./${encodedRel}`);
            sources.push(`./${relPath}`);
        } else {
            // 1. 标准静态 Web 环境 (非 file 协议) 优先读取同域文件
            if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
                sources.push(`./${encodedRel}`);
                sources.push(`./${relPath}`);
            }

            // 2. 线上公网 CDN 与 GitHub Raw
            sources.push(`https://cdn.jsdelivr.net/gh/chenyurong0806/Recite-words@main/${encodedRel}`);
            sources.push(`https://raw.githubusercontent.com/chenyurong0806/Recite-words/main/${encodedRel}`);
            sources.push(`https://testingcf.jsdelivr.net/gh/chenyurong0806/Recite-words@main/${encodedRel}`);
            sources.push(`https://gcore.jsdelivr.net/gh/chenyurong0806/Recite-words@main/${encodedRel}`);

            // 3. 本地 file 协议下备选
            if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
                sources.push(`./${encodedRel}`);
                sources.push(`./${relPath}`);
            }
        }

        for (const url of sources) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 4000);
                const res = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);
                if (res.ok) {
                    const rawText = await res.text();
                    const rawData = safeJsonParse(rawText);
                    if (rawData) {
                        const normalized = this.normalizeWords(rawData, bookMeta.name || bookId, bookId);
                        if (normalized.length > 0) {
                            this.bookCache[bookId] = normalized;
                            if (isGaoKao) {
                                this.bookCache['books/高中/高中考纲.json'] = normalized;
                                this.bookCache['books/高中/高中考纲词汇.json'] = normalized;
                                this.bookCache['books/经典/高中考纲词汇.json'] = normalized;
                                this.bookCache['GaoKao3500'] = normalized;
                            }
                            const derivedSections = this.getBookSections(bookId, normalized);
                            // 存入本地离线数据库
                            await VocabOfflineDB.saveBook({
                                id: bookId,
                                name: bookMeta.name || bookId,
                                category: bookMeta.category || '高中',
                                count: normalized.length,
                                sections: derivedSections.length >= 2 ? derivedSections : null,
                                words: normalized,
                                updatedAt: bookMeta.updatedAt || Date.now(),
                                isCloud: true
                            }).catch(() => { });

                            // 同步保存一份至专属本地云端词书目录 (Electron 环境：分类存放于 cloud_books/<category>/)
                            if (typeof ElectronManager !== 'undefined' && ElectronManager.isAvailable()) {
                                const cat = bookMeta.category || '高中';
                                ElectronManager.saveBookToDisk(diskBookName, JSON.stringify(normalized, null, 2), 'cloud', cat).catch(() => {});
                            }

                            const target = this.availableBooks.find(b => b.id === bookId);
                            if (target) {
                                target.syncStatus = 'downloaded';
                                target.count = normalized.length;
                                if (derivedSections.length >= 2) target.sections = derivedSections;
                            }

                            return normalized;
                        }
                    }
                }
            } catch (e) { }
        }

        // 降级使用内置 fallback 数据
        const fallback = this.fallbackBooks.find(b => b.id === bookId);
        if (fallback && fallback.words) {
            return this.normalizeWords(fallback.words, fallback.name, fallback.id);
        }
        if (bookId === 'builtin_default') {
            return this.normalizeWords(DEFAULT_WORDS, '默认词书', 'builtin_default');
        }
        return [];
    },

    /**
     * 高鲁棒性词条归一化引擎：兼容词典数组、包装对象、中英键值对等各种格式，去除 UTF-8 BOM
     */
    /**
     * 高鲁棒性智能词条归一化引擎：
     * 自动检测并深度适配各种词书结构（数组、包装信封、首字母/板块嵌套对象、键值对字典等）
     */
    normalizeWords(rawData, bookName = '', bookId = '') {
        if (!rawData) return [];
        let list = rawData;

        // 1. 自动解包常见包装信封（Envelope）
        if (!Array.isArray(rawData) && typeof rawData === 'object') {
            const envelopeKeys = ['words', 'list', 'items', 'data', 'vocabulary', 'entries', 'vocab', 'dict', 'content', 'sections'];
            for (const ek of envelopeKeys) {
                if (rawData[ek]) {
                    if (Array.isArray(rawData[ek])) {
                        list = rawData[ek];
                        break;
                    } else if (typeof rawData[ek] === 'object' && rawData[ek] !== null) {
                        rawData = rawData[ek];
                        break;
                    }
                }
            }
        }

        // 2. 深度适配非数组结构（如 { a: [...], b: [...] }, { a: { abandon: {...} } }, 或 { apple: "苹果" }）
        if (!Array.isArray(list) && typeof rawData === 'object' && rawData !== null) {
            const keys = Object.keys(rawData);
            if (keys.length === 0) return [];

            // 检测是否为分类/板块/首字母分组（如 26 个英文字母、Unit 1、板块 A、Weekly 4、Wordbank 1 等）
            const isSectionGroup = keys.every(k => k.length <= 4) ||
                keys.some(k => /^[a-zA-Z]$/.test(k)) ||
                keys.some(k => /^(unit|lesson|section|part|chapter|grade|level|板块|第)/i.test(k)) ||
                keys.some(k => Array.isArray(rawData[k]));

            if (isSectionGroup) {
                const orderedKeys = this.sortBookSections(keys);
                list = [];
                orderedKeys.forEach(secKey => {
                    const secVal = rawData[secKey];
                    if (!secVal) return;

                    if (Array.isArray(secVal)) {
                        secVal.forEach(item => {
                            if (!item) return;
                            if (typeof item === 'string') {
                                list.push({ word: item, section: secKey });
                            } else if (typeof item === 'object') {
                                list.push({ ...item, section: item.section || secKey });
                            }
                        });
                    } else if (typeof secVal === 'object') {
                        // 内部可能是数字键名对象 { "0": {...}, "1": {...} } 或 词名键名对象 { "abandon": {...} }
                        const subKeys = Object.keys(secVal);
                        subKeys.forEach(subKey => {
                            const subItem = secVal[subKey];
                            if (!subItem) return;
                            if (typeof subItem === 'string') {
                                list.push({ word: subKey, trans: subItem, section: secKey });
                            } else if (typeof subItem === 'object') {
                                const wName = subItem.word || subItem.name || subItem.headWord || (/^\d+$/.test(subKey) ? '' : subKey);
                                const itemObj = { ...subItem };
                                if (wName) itemObj.word = wName;
                                itemObj.section = itemObj.section || secKey;
                                list.push(itemObj);
                            }
                        });
                    }
                });
            } else {
                // 纯扁平字典结构：键名为单词，值为释义字符串或词条对象
                list = keys.map(k => {
                    const val = rawData[k];
                    if (typeof val === 'string') {
                        return { word: k, trans: val };
                    } else if (typeof val === 'object' && val !== null) {
                        return { word: val.word || val.name || k, ...val };
                    }
                    return { word: k, trans: String(val || '') };
                });
            }
        }

        if (!Array.isArray(list)) return [];

        return list.map(item => {
            if (!item) return null;
            const word = (item.word || item.name || item.headWord || item.key || item.title || item.english || item.vocab || '').trim();
            if (!word) return null;

            let phone = item.phone || item.phonetic || item.pronunciation || '';
            if (!phone && item.pinyin) phone = item.pinyin;
            else if (!phone && item.usphone) phone = `/${item.usphone}/`;
            else if (!phone && item.ukphone) phone = `/${item.ukphone}/`;

            const rawNoParen = (item.name || word).replace(/\s*\([^)]*\)/g, '').trim();
            // 优先识别考题条目，避免因题干含空格被误判为词组
            const isExam = Boolean(
                item.itemType === 'exam' ||
                (item.question && Array.isArray(item.options) && item.options.length > 0 && item.answer)
            );
            // 精准判定是否为词组：必须包含空格、省略号、短语标记等，单单词与考题绝不误判为词组
            const isPhrase = !isExam && Boolean(
                item.itemType === 'phrase' ||
                item.isPhrase === true ||
                rawNoParen.includes(' ') ||
                rawNoParen.includes('...') ||
                rawNoParen.includes('…') ||
                (item.mistake && (!item.senses || item.senses.length === 0) && rawNoParen.includes(' '))
            );
            const itemType = isExam ? 'exam' : (isPhrase ? 'phrase' : 'word');

            const parsePosStr = (raw) => {
                if (typeof window !== 'undefined' && typeof window.parsePosMeaningString === 'function') {
                    return window.parsePosMeaningString(raw);
                }
                const str = String(raw || '').replace(/★/g, '').trim();
                if (!str) return [];
                const posRe = /(?:^|[\s;；\n\r])((?:vt|vi|adj|adv|prep|conj|pron|interj|int|art|num|aux|det|abbr|pl|v|n)\.(?:\s*[&\/]\s*(?:vt|vi|adj|adv|prep|conj|pron|interj|int|art|num|aux|det|abbr|pl|v|n)\.)*)\s*/gi;
                const matches = [];
                let m;
                while ((m = posRe.exec(str)) !== null) {
                    const tokenOffset = m[0].indexOf(m[1]);
                    matches.push({
                        start: m.index + tokenOffset,
                        end: m.index + m[0].length,
                        pos: m[1].replace(/\s+/g, '')
                    });
                }
                if (matches.length === 0) return [{ pos: '', meaning: str }];
                const res = [];
                if (matches[0].start > 0) {
                    const head = str.slice(0, matches[0].start).replace(/[\s;；]+$/g, '').trim();
                    if (head) res.push({ pos: '', meaning: head });
                }
                for (let i = 0; i < matches.length; i++) {
                    const segEnd = (i + 1 < matches.length) ? matches[i + 1].start : str.length;
                    const body = str.slice(matches[i].end, segEnd).replace(/[\s;；]+$/g, '').trim();
                    if (body) res.push({ pos: matches[i].pos, meaning: body });
                }
                return res.length > 0 ? res : [{ pos: '', meaning: str }];
            };

            let meanings = [];
            if (Array.isArray(item.senses) && item.senses.length > 0) {
                item.senses.forEach(s => {
                    if (typeof s === 'string') {
                        parsePosStr(s).forEach(p => meanings.push(p));
                        return;
                    }
                    const rawMeaning = Array.isArray(s.trans)
                        ? s.trans.filter(Boolean).join('；')
                        : String(s.meaning || s.trans || '');
                    const cleanMeaning = rawMeaning.replace(/★/g, '').trim();
                    const sPos = (s.part_of_speech || s.pos || '').trim();
                    if (!sPos && cleanMeaning) {
                        const parsed = parsePosStr(cleanMeaning);
                        parsed.forEach((p, idx) => meanings.push({
                            pos: p.pos,
                            meaning: p.meaning,
                            trans: (idx === 0 && Array.isArray(s.trans)) ? s.trans : null,
                            examples: (idx === 0 && Array.isArray(s.examples)) ? s.examples : []
                        }));
                    } else if (cleanMeaning) {
                        meanings.push({
                            pos: sPos,
                            meaning: cleanMeaning,
                            trans: Array.isArray(s.trans) ? s.trans : null,
                            examples: Array.isArray(s.examples) ? s.examples : []
                        });
                    }
                });
            } else if (Array.isArray(item.meanings) && item.meanings.length > 0) {
                item.meanings.forEach(m => {
                    if (typeof m === 'string') {
                        parsePosStr(m).forEach(p => meanings.push(p));
                    } else {
                        const mPos = (m.pos || '').trim();
                        const mText = String(m.meaning || m.trans || '').trim();
                        if (!mPos && mText) {
                            parsePosStr(mText).forEach(p => meanings.push(p));
                        } else if (mText) {
                            meanings.push({ pos: mPos, meaning: mText });
                        }
                    }
                });
            } else if (Array.isArray(item.trans) && item.trans.length > 0) {
                item.trans.forEach(t => {
                    if (typeof t !== 'string') return;
                    parsePosStr(t).forEach(p => meanings.push(p));
                });
            } else if (Array.isArray(item.translations) && item.translations.length > 0) {
                item.translations.forEach(t => {
                    const txt = typeof t === 'string' ? t : (t.translation || '');
                    parsePosStr(txt).forEach(p => meanings.push(p));
                });
            } else if (typeof item.trans === 'string') {
                meanings = parsePosStr(item.trans);
            } else if (typeof item.translation === 'string') {
                meanings = parsePosStr(item.translation);
            } else if (typeof item.definition === 'string') {
                meanings = parsePosStr(item.definition);
            } else if (typeof item.meaning === 'string') {
                meanings = parsePosStr(item.meaning);
            }

            if (meanings.length === 0) {
                meanings = [{ pos: '', meaning: '释义暂缺' }];
            }

            // 合并相同连续词性，避免输出 "vt. 丢弃； vt. 放弃"
            const fullMeaningParts = [];
            meanings.forEach(m => {
                if (!m || !m.meaning) return;
                const last = fullMeaningParts[fullMeaningParts.length - 1];
                if (last && last.pos === m.pos) {
                    last.meanings.push(m.meaning);
                } else {
                    fullMeaningParts.push({ pos: m.pos || '', meanings: [m.meaning] });
                }
            });
            const fullMeaning = fullMeaningParts.map(p => (p.pos ? `${p.pos} ` : '') + p.meanings.join('； ')).join('； ');

            return {
                word,
                name: item.name || word,
                phone,
                usphone: item.usphone || '',
                ukphone: item.ukphone || '',
                meaning: item.meaning || fullMeaning,
                meanings,
                trans: item.trans || null,
                note: item.note || '',
                mnemonic: item.mnemonic || '',
                senses: item.senses || null,
                mistake: Array.isArray(item.mistake) ? item.mistake : null,
                examples: Array.isArray(item.examples) ? item.examples : null,
                phrases: Array.isArray(item.phrases) ? item.phrases : null,
                derivatives: Array.isArray(item.derivatives) ? item.derivatives : null,
                extensions: Array.isArray(item.extensions) ? item.extensions : null,
                synonyms: Array.isArray(item.synonyms) ? item.synonyms : null,
                discriminations: Array.isArray(item.discriminations) ? item.discriminations : null,
                antonyms: Array.isArray(item.antonyms) ? item.antonyms : null,
                links: Array.isArray(item.links) ? item.links : null,
                exams: Array.isArray(item.exams) ? item.exams : null,
                parentWord: item.parentWord || '',
                question: item.question || '',
                options: Array.isArray(item.options) ? item.options : null,
                answer: item.answer || '',
                translation: item.translation || '',
                analysis: item.analysis || '',
                pinyin: item.pinyin || phone,
                bookName: bookName || '练习词书',
                bookId: bookId || 'default',
                section: item.section || '',
                itemType: itemType
            };
        }).filter(Boolean);
    },

    isSingleLetterSectionList(sections) {
        if (!Array.isArray(sections) || sections.length === 0) return false;
        const cleaned = sections.map(s => String(s || '').trim()).filter(Boolean);
        return cleaned.length > 0 && cleaned.every(s => /^[a-z]$/i.test(s));
    },

    getWordInitialLetter(w) {
        if (!w) return '';
        const rawSource = typeof w === 'string'
            ? w
            : ((w.itemType === 'exam' && w.parentWord) ? w.parentWord : (w.word || w.name || ''));
        const text = String(rawSource).trim();
        if (!text) return '';
        const ch = text.charAt(0).toLowerCase();
        return /^[a-z]$/.test(ch) ? ch : '';
    },

    /**
     * 仅返回词书文件内部定义的分类（如 Daily 5 / 10月刊 / 单词·词组·翻译），
     * 严格排除单纯按 A-Z 首字母分桶的键名（如高中考纲的 a~z）。
     */
    /**
     * 对同系列词书分类按日期（如 10.12小测、10.23小测(作文)、12.1小测）或序号（如 基础闯关1~12、Wordbank 1~12、词汇测试1~11）自然排序，
     * 避免 PostgreSQL JSONB 返回对象键时按“键长优先”打乱原有顺序；异构混合分类（如高三翻译）保持原序。
     */
    sortBookSections(sections) {
        if (!Array.isArray(sections) || sections.length < 2) return Array.isArray(sections) ? sections : [];
        const list = sections.slice();

        // 1. 日期型分类：如 "10.12小测"、"10.23小测(作文)"、"12.1小测"
        const dateRe = /^(\d{1,2})\.(\d{1,2})(?!\d)/;
        if (list.every(s => dateRe.test(String(s || '').trim()))) {
            return list.sort((a, b) => {
                const ma = String(a).trim().match(dateRe);
                const mb = String(b).trim().match(dateRe);
                const va = parseInt(ma[1], 10) * 100 + parseInt(ma[2], 10);
                const vb = parseInt(mb[1], 10) * 100 + parseInt(mb[2], 10);
                if (va !== vb) return va - vb;
                return String(a).localeCompare(String(b), 'zh-CN');
            });
        }

        // 2. 月份型分类：如 "10月刊"、"11月刊"
        const monthRe = /^(\d{1,2})月/;
        if (list.every(s => monthRe.test(String(s || '').trim()))) {
            return list.sort((a, b) => {
                const va = parseInt(String(a).trim().match(monthRe)[1], 10);
                const vb = parseInt(String(b).trim().match(monthRe)[1], 10);
                if (va !== vb) return va - vb;
                return String(a).localeCompare(String(b), 'zh-CN');
            });
        }

        // 3. 同前缀序号型分类：如 "基础闯关1(a-as)"~"基础闯关12"、"Wordbank 1"~"Wordbank 12"、"词汇测试1"~"词汇测试11"、"Unit 1"~"Unit 10"
        const prefixNumRe = /^([^\d]+?)\s*(\d+)/;
        const parsed = list.map(s => {
            const m = String(s || '').trim().match(prefixNumRe);
            return m ? { raw: s, prefix: m[1].trim().toLowerCase(), num: parseInt(m[2], 10) } : null;
        });
        if (parsed.every(Boolean)) {
            const firstPrefix = parsed[0].prefix;
            if (parsed.every(p => p.prefix === firstPrefix)) {
                return parsed
                    .sort((a, b) => (a.num !== b.num ? a.num - b.num : String(a.raw).localeCompare(String(b.raw), 'zh-CN')))
                    .map(p => p.raw);
            }
        }

        return list;
    },

    _bookSectionsCache: new Map(),
    _bookTypesCache: new Map(),

    _getWordsCacheSignature(bookId, words) {
        const len = Array.isArray(words) ? words.length : 0;
        const first = len > 0 && words[0] ? String(words[0].word || words[0].name || '') : '';
        const last = len > 1 && words[len - 1] ? String(words[len - 1].word || words[len - 1].name || '') : '';
        return `${bookId || ''}::${len}::${first}::${last}`;
    },

    getBookFileSections(bookId, words = null) {
        if (!words) {
            words = this.bookCache[bookId] || [];
        }
        if (words.length > 0) {
            const sig = this._getWordsCacheSignature(bookId, words);
            if (this._bookSectionsCache.has(sig)) {
                return this._bookSectionsCache.get(sig);
            }
            const sections = [];
            const seen = new Set();
            for (let i = 0; i < words.length; i++) {
                const w = words[i];
                if (w && w.section) {
                    const sec = String(w.section).trim().replace(/^板块\s*/i, '');
                    if (sec) {
                        const secLow = sec.toLowerCase();
                        if (!seen.has(secLow)) {
                            seen.add(secLow);
                            sections.push(sec);
                        }
                    }
                }
            }
            if (sections.length > 0) {
                const result = this.isSingleLetterSectionList(sections) ? [] : this.sortBookSections(sections);
                if (this._bookSectionsCache.size > 200) this._bookSectionsCache.clear();
                this._bookSectionsCache.set(sig, result);
                return result;
            }
            if (this._bookSectionsCache.size > 200) this._bookSectionsCache.clear();
            this._bookSectionsCache.set(sig, []);
        }
        if (bookId) {
            const meta = this.getBookMeta(bookId);
            if (meta && Array.isArray(meta.sections) && meta.sections.length > 0) {
                const cleaned = meta.sections.map(s => String(s || '').trim().replace(/^板块\s*/i, '')).filter(Boolean);
                return this.isSingleLetterSectionList(cleaned) ? [] : this.sortBookSections(cleaned);
            }
        }
        return [];
    },

    /**
     * 返回词书包含的英文首字母列表（按 A-Z 升序排列）
     */
    getBookInitialLetters(bookId, words = null) {
        if (!words) {
            words = this.bookCache[bookId] || [];
        }
        const letterSet = new Set();
        words.forEach(w => {
            const ch = this.getWordInitialLetter(w);
            if (ch) letterSet.add(ch);
        });
        if (letterSet.size === 0 && bookId) {
            const meta = this.getBookMeta(bookId);
            if (meta && Array.isArray(meta.sections) && this.isSingleLetterSectionList(meta.sections)) {
                meta.sections.forEach(s => {
                    const ch = String(s || '').trim().toLowerCase();
                    if (/^[a-z]$/.test(ch)) letterSet.add(ch);
                });
            }
        }
        return Array.from(letterSet).sort();
    },

    getBookSections(bookId, words = null) {
        return this.getBookFileSections(bookId, words);
    },

    getBookStudyFilter(bookId) {
        if (!bookId) return null;
        try {
            const raw = localStorage.getItem(`book_study_filter_${bookId}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    // 兼容迁移旧版数据：若旧版 sections 存的是纯单字母且该词书本身无文件分类，则归入 letters
                    if (
                        Array.isArray(parsed.sections) &&
                        parsed.sections.length > 0 &&
                        (!Array.isArray(parsed.letters) || parsed.letters.length === 0) &&
                        this.isSingleLetterSectionList(parsed.sections)
                    ) {
                        const fileSecs = this.getBookFileSections(bookId);
                        if (fileSecs.length === 0) {
                            parsed.letters = parsed.sections.map(s => String(s || '').trim().toLowerCase());
                            parsed.sections = null;
                        }
                    }
                    return parsed;
                }
            }
        } catch (e) { }
        return null;
    },

    getBookAvailableTypes(bookId, words = null) {
        const list = Array.isArray(words) && words.length > 0
            ? words
            : (bookId && this.bookCache && Array.isArray(this.bookCache[bookId]) ? this.bookCache[bookId] : null);
        if (list && list.length > 0) {
            const sig = this._getWordsCacheSignature(bookId, list);
            if (this._bookTypesCache.has(sig)) {
                return this._bookTypesCache.get(sig);
            }
            const types = [];
            let hasWord = false, hasPhrase = false, hasExam = false;
            for (let i = 0; i < list.length; i++) {
                const t = list[i] && list[i].itemType;
                if (t === 'exam') hasExam = true;
                else if (t === 'phrase') hasPhrase = true;
                else if (list[i]) hasWord = true;
                if (hasWord && hasPhrase && hasExam) break;
            }
            if (hasWord) types.push('word');
            if (hasPhrase) types.push('phrase');
            if (hasExam) types.push('exam');
            if (this._bookTypesCache.size > 200) this._bookTypesCache.clear();
            this._bookTypesCache.set(sig, types);
            return types;
        }
        const types = [];
        const meta = bookId ? this.getBookMeta(bookId) : null;
        if (meta) {
            const hasExam = Boolean(typeof meta.examCount === 'number' && meta.examCount > 0);
            const hasPhrase = Boolean(
                (typeof meta.phraseCount === 'number' && meta.phraseCount > 0) ||
                (typeof meta.phraseRatio === 'number' && meta.phraseRatio > 0.05)
            );
            const hasWord = Boolean(
                !meta.phraseRatio || meta.phraseRatio < 0.95
            );
            if (hasWord) types.push('word');
            if (hasPhrase) types.push('phrase');
            if (hasExam) types.push('exam');
        }
        return types;
    },

    setBookStudyFilter(bookId, filter) {
        if (!bookId) return;
        const availableTypes = this.getBookAvailableTypes(bookId);
        const totalTypeCount = Math.max(2, availableTypes.length || 2);
        const hasLetters = Boolean(filter && Array.isArray(filter.letters) && filter.letters.length > 0);
        const hasSections = Boolean(filter && Array.isArray(filter.sections) && filter.sections.length > 0);
        const hasTypes = Boolean(filter && Array.isArray(filter.types) && filter.types.length > 0 && filter.types.length < totalTypeCount);
        if (!filter || filter.isAll || (!hasLetters && !hasSections && !hasTypes)) {
            localStorage.removeItem(`book_study_filter_${bookId}`);
        } else {
            localStorage.setItem(`book_study_filter_${bookId}`, JSON.stringify({
                ...filter,
                isAll: false
            }));
        }
    },

    filterWordsByBookFilter(bookId, words) {
        if (!words || words.length === 0) return words || [];
        const filter = this.getBookStudyFilter(bookId);
        if (!filter || filter.isAll) return words;

        const allowedTypes = Array.isArray(filter.types) && filter.types.length > 0 ? new Set(filter.types) : null;
        const allowedLetters = Array.isArray(filter.letters) && filter.letters.length > 0
            ? new Set(filter.letters.map(s => String(s || '').trim().toLowerCase()))
            : null;
        const allowedSections = Array.isArray(filter.sections) && filter.sections.length > 0
            ? new Set(filter.sections.map(s => String(s || '').trim().replace(/^板块\s*/i, '').toLowerCase()))
            : null;

        return words.filter(w => {
            if (!w) return false;
            if (allowedTypes && w.itemType && !allowedTypes.has(w.itemType)) {
                return false;
            }
            if (allowedLetters) {
                const firstChar = this.getWordInitialLetter(w);
                if (!firstChar || !allowedLetters.has(firstChar)) {
                    return false;
                }
            }
            if (allowedSections) {
                const wSec = String(w.section || '').trim().replace(/^板块\s*/i, '').toLowerCase();
                if (!wSec || !allowedSections.has(wSec)) return false;
            }
            return true;
        });
    },

    async loadMultipleBooks(bookIds = [], applyFilter = true) {
        if (!bookIds || bookIds.length === 0) return [];
        const loadPromises = bookIds.map(id => this.loadBookData(id));
        const results = await Promise.all(loadPromises);
        const combined = [];
        const seenWords = new Set();
        bookIds.forEach((id, idx) => {
            let bookWords = results[idx] || [];
            if (applyFilter) {
                bookWords = this.filterWordsByBookFilter(id, bookWords);
            }
            bookWords.forEach(item => {
                if (item && item.word && !seenWords.has(item.word.toLowerCase())) {
                    seenWords.add(item.word.toLowerCase());
                    combined.push(item);
                }
            });
        });
        return combined;
    },

    getBookMeta(bookId) {
        if (!bookId) return null;
        if (this.legacyBookMap[bookId]) bookId = this.legacyBookMap[bookId];
        return (this.availableBooks || []).find(b => b && (b.id === bookId || b.path === bookId)) ||
            (this.fallbackBooks || []).find(b => b && (b.id === bookId || b.path === bookId)) ||
            (window.customBooks || []).find(b => b && (b.id === bookId)) ||
            { id: bookId, name: cleanBookName(String(bookId).replace(/^.*\//, '').replace(/\.json$/i, '')), category: '高中' };
    },

    /**
     * 判定单条词目在难度计算中是否属于英文词组（排除纯中文实词及 "a / an" 等斜杠并列单单词写法）
     */
    isPhraseEntryForDifficulty(item) {
        if (!item) return false;
        if (typeof item === 'object' && (item.itemType === 'exam' || (item.question && Array.isArray(item.options) && item.answer))) {
            return false;
        }
        const rawName = (typeof item === 'string')
            ? item
            : (item.name || item.word || item.headWord || item.key || item.title || item.english || item.vocab || '');
        const trimmed = String(rawName).trim();
        if (!trimmed) return false;
        if (/[\u4e00-\u9fff]/.test(trimmed) && !/[a-zA-Z]/.test(trimmed)) return false;
        const rawNoParen = trimmed.replace(/\s*\([^)]*\)/g, '').trim();
        if (rawNoParen.includes('...') || rawNoParen.includes('…')) return true;
        if (rawNoParen.includes('/')) {
            const segs = rawNoParen.split('/').map(s => s.trim()).filter(Boolean);
            return segs.some(s => s.includes(' '));
        }
        if (rawNoParen.includes(' ')) return true;
        return Boolean(item.itemType === 'phrase' || item.isPhrase === true);
    },

    /**
     * 获取词书的词组数量与词组占比（优先按已缓存实际词条统计并缓存，未下载时回退至权威元数据）
     */
    getBookPhraseStats(bookOrId) {
        if (!bookOrId) return { phraseCount: 0, totalCount: 0, phraseRatio: 0 };
        const isObj = (typeof bookOrId === 'object');
        let rawId = isObj ? (bookOrId.id || bookOrId.path || '') : String(bookOrId);
        if (!rawId) return { phraseCount: 0, totalCount: 0, phraseRatio: 0 };
        rawId = rawId.replace(/\\/g, '/');
        if (this.legacyBookMap && this.legacyBookMap[rawId]) {
            rawId = this.legacyBookMap[rawId];
        }

        const meta = isObj ? bookOrId : this.getBookMeta(rawId);
        const mapInfo = this.BOOK_DIFFICULTY_MAP ? this.BOOK_DIFFICULTY_MAP[rawId] : null;
        const cachedWords = (isObj && Array.isArray(bookOrId.words) && bookOrId.words.length > 0)
            ? bookOrId.words
            : (this.bookCache && Array.isArray(this.bookCache[rawId]) && this.bookCache[rawId].length > 0 ? this.bookCache[rawId] : null);

        if (cachedWords && cachedWords.length > 0) {
            const cacheKey = `${rawId}::${cachedWords.length}`;
            if (this._phraseStatsCache && this._phraseStatsCache[cacheKey]) {
                return this._phraseStatsCache[cacheKey];
            }
            let phraseCount = 0;
            for (let i = 0; i < cachedWords.length; i++) {
                if (this.isPhraseEntryForDifficulty(cachedWords[i])) phraseCount++;
            }
            const totalCount = cachedWords.length;
            const phraseRatio = totalCount > 0 ? Math.round((phraseCount / totalCount) * 10000) / 10000 : 0;
            const stats = { phraseCount, totalCount, phraseRatio };
            if (!this._phraseStatsCache) this._phraseStatsCache = {};
            this._phraseStatsCache[cacheKey] = stats;
            return stats;
        }

        if (mapInfo && typeof mapInfo.phraseRatio === 'number') {
            const totalCount = (meta && typeof meta.count === 'number' && meta.count > 0) ? meta.count : (mapInfo.defaultCount || 0);
            const phraseCount = (typeof mapInfo.phraseCount === 'number') ? mapInfo.phraseCount : Math.round(totalCount * mapInfo.phraseRatio);
            return { phraseCount, totalCount, phraseRatio: Math.max(0, Math.min(1, mapInfo.phraseRatio)) };
        }
        if (meta && typeof meta.phraseRatio === 'number') {
            const totalCount = (typeof meta.count === 'number' && meta.count > 0) ? meta.count : 0;
            const phraseCount = (typeof meta.phraseCount === 'number') ? meta.phraseCount : Math.round(totalCount * meta.phraseRatio);
            return { phraseCount, totalCount, phraseRatio: Math.max(0, Math.min(1, meta.phraseRatio)) };
        }
        return { phraseCount: 0, totalCount: 0, phraseRatio: 0 };
    },

    /**
     * 获取当前用户对指定词书的实时掌握度（兼容英语词书 EbbinghausEngine 与文言实词 ShiCiEbbinghausEngine）
     * @returns {{ masteryPercent: number, masteryRate: number, learned: number, mastered: number, total: number, isDownloaded: boolean }}
     */
    getBookMastery(bookOrId) {
        const empty = { masteryPercent: 0, masteryRate: 0, learned: 0, mastered: 0, total: 0, isDownloaded: false };
        if (!bookOrId) return empty;
        const isObj = (typeof bookOrId === 'object');
        let rawId = isObj ? (bookOrId.id || bookOrId.path || '') : String(bookOrId);
        if (!rawId) return empty;
        rawId = rawId.replace(/\\/g, '/');
        if (this.legacyBookMap && this.legacyBookMap[rawId]) {
            rawId = this.legacyBookMap[rawId];
        }

        const meta = isObj ? bookOrId : this.getBookMeta(rawId);
        const mapInfo = this.BOOK_DIFFICULTY_MAP ? this.BOOK_DIFFICULTY_MAP[rawId] : null;
        const shiciCachedWords = (typeof ShiCiManager !== 'undefined' && ShiCiManager && ShiCiManager.bookCache && Array.isArray(ShiCiManager.bookCache[rawId]))
            ? ShiCiManager.bookCache[rawId]
            : null;
        const words = (isObj && Array.isArray(bookOrId.words) && bookOrId.words.length > 0)
            ? bookOrId.words
            : ((this.bookCache && Array.isArray(this.bookCache[rawId]) && this.bookCache[rawId].length > 0)
                ? this.bookCache[rawId]
                : (shiciCachedWords && shiciCachedWords.length > 0 ? shiciCachedWords : null));
        const isDownloaded = Boolean(
            (meta && meta.syncStatus === 'downloaded') ||
            (words && words.length > 0)
        );

        const isShiCi = Boolean(
            rawId.startsWith('books/实词/') ||
            (meta && meta.category === '实词') ||
            (typeof isBookShiCi === 'function' && isBookShiCi(meta || { id: rawId }))
        );

        if (isShiCi && typeof ShiCiEbbinghausEngine !== 'undefined' && typeof ShiCiEbbinghausEngine.getRecords === 'function') {
            const shiciRecs = ShiCiEbbinghausEngine.getRecords() || {};
            let learned = 0;
            let mastered = 0;
            let total = 0;
            if (words && words.length > 0) {
                total = words.length;
                for (let i = 0; i < words.length; i++) {
                    const w = words[i];
                    const key = w && (w.word || w.name) ? String(w.word || w.name).trim() : '';
                    if (!key) continue;
                    if (typeof ShiCiEbbinghausEngine.isWordMastered === 'function' && ShiCiEbbinghausEngine.isWordMastered(key)) {
                        learned++;
                        mastered++;
                    } else if (shiciRecs[key] && shiciRecs[key].stage >= 1) {
                        learned++;
                        if (shiciRecs[key].stage >= 5) mastered++;
                    }
                }
            } else {
                const normTarget = rawId.replace(/^books\//, '').replace(/\.json$/, '');
                Object.values(shiciRecs).forEach(rec => {
                    if (!rec || !rec.word) return;
                    const recBook = rec.bookId ? String(rec.bookId).replace(/\\/g, '/') : '';
                    const recNorm = recBook.replace(/^books\//, '').replace(/\.json$/, '');
                    if (recBook !== rawId && (!recNorm || recNorm !== normTarget)) return;
                    const key = String(rec.word).trim();
                    if ((typeof ShiCiEbbinghausEngine.isWordMastered === 'function' && ShiCiEbbinghausEngine.isWordMastered(key)) || rec.stage >= 5) {
                        learned++;
                        mastered++;
                    } else if (rec.stage >= 1) {
                        learned++;
                    }
                });
                total = (meta && typeof meta.count === 'number' && meta.count > 0)
                    ? meta.count
                    : (mapInfo && mapInfo.defaultCount ? mapInfo.defaultCount : 150);
            }
            let progressPercent = 0;
            if (total > 0 && learned > 0) {
                const rawPercent = (learned / total) * 100;
                progressPercent = rawPercent < 1
                    ? Math.max(0.1, Number(rawPercent.toFixed(1)))
                    : Math.min(100, Math.round(rawPercent));
            }
            const masteryPercent = Math.min(100, Math.max(0, progressPercent));
            return {
                masteryPercent,
                masteryRate: Math.round((masteryPercent / 100) * 10000) / 10000,
                learned,
                mastered,
                total,
                isDownloaded
            };
        }

        if (typeof EbbinghausEngine !== 'undefined' && typeof EbbinghausEngine.getBookProgress === 'function') {
            const prog = EbbinghausEngine.getBookProgress(rawId, words) || {};
            const masteryPercent = Math.min(100, Math.max(0, Number(prog.progressPercent) || 0));
            return {
                masteryPercent,
                masteryRate: Math.round((masteryPercent / 100) * 10000) / 10000,
                learned: Number(prog.learned) || 0,
                mastered: Number(prog.mastered) || 0,
                total: Number(prog.total) || ((meta && typeof meta.count === 'number') ? meta.count : 0),
                isDownloaded
            };
        }

        return empty;
    },

    /**
     * 获取词书的科学难度星级与难度系数（未划分星级的词书如 Doris / 本地自定义词书返回 null）
     * 动态融合：基础词阶难度（已提高实词难度）+ 词组占比加成 + 词书掌握度动态下调
     * @param {object|string} bookOrId
     * @param {{ applyMastery?: boolean }} [options]
     * @returns {{ stars: number, baseStars: number, difficulty: number, baseDifficulty: number, wordDifficulty: number, phraseCount: number, phraseRatio: number, phraseBonus: number, masteryPercent: number, masteryRate: number, masteryFactor: number, masteryDelta: number, difficultyLabel: string } | null}
     */
    getBookDifficulty(bookOrId, options = {}) {
        if (!bookOrId) return null;
        const opts = (options && typeof options === 'object') ? options : {};
        const applyMastery = opts.applyMastery !== false;
        const isObj = (typeof bookOrId === 'object');
        let rawId = isObj ? (bookOrId.id || bookOrId.path || '') : String(bookOrId);
        if (!rawId) return null;
        rawId = rawId.replace(/\\/g, '/');
        if (this.legacyBookMap && this.legacyBookMap[rawId]) {
            rawId = this.legacyBookMap[rawId];
        }

        // 本地自定义与内置默认词书一律视为未划分星级
        if (rawId === 'builtin_default' || rawId.startsWith('custom_')) {
            return null;
        }
        if (isObj && bookOrId.isCloud === false) {
            return null;
        }
        const isDorisTarget = rawId.startsWith('doris_') || rawId.includes('/Doris/') || (isObj && (bookOrId.isDoris || bookOrId.category === 'Doris'));

        let baseWordDifficulty = null;
        let fallbackBaseDifficulty = null;
        let difficultyLabel = '';

        // 优先命中内置权威难度表（包含公开排位词书与已整理评星的 Doris 词书）
        if (this.BOOK_DIFFICULTY_MAP && this.BOOK_DIFFICULTY_MAP[rawId]) {
            const m = this.BOOK_DIFFICULTY_MAP[rawId];
            baseWordDifficulty = (typeof m.wordDifficulty === 'number' && m.wordDifficulty > 0) ? m.wordDifficulty : null;
            fallbackBaseDifficulty = m.difficulty;
            difficultyLabel = m.difficultyLabel || '';
        } else if (!isDorisTarget) {
            // 兜底检查词书对象或云端元数据上的 stars & difficulty 字段（仅允许非 Doris 云端公开词书）
            const meta = isObj ? bookOrId : this.getBookMeta(rawId);
            if (meta && !meta.isDoris && meta.category !== 'Doris' && meta.isCloud !== false) {
                if (typeof meta.stars === 'number' && meta.stars > 0 && typeof meta.difficulty === 'number' && meta.difficulty > 0) {
                    baseWordDifficulty = (typeof meta.wordDifficulty === 'number' && meta.wordDifficulty > 0) ? meta.wordDifficulty : null;
                    fallbackBaseDifficulty = meta.difficulty;
                    difficultyLabel = meta.difficultyLabel || '';
                }
            }
        }

        if (fallbackBaseDifficulty === null && baseWordDifficulty === null) {
            return null;
        }

        // 根据词组占比计算词组难度加成（词组拼装较单词选择难度更高）
        const phraseStats = this.getBookPhraseStats(bookOrId);
        const phraseRatio = Math.max(0, Math.min(1, Number(phraseStats.phraseRatio) || 0));
        const phraseCount = Number(phraseStats.phraseCount) || 0;
        const phraseBonus = Math.round(phraseRatio * this.PHRASE_DIFFICULTY_MAX_BONUS * 100) / 100;

        let baseDifficulty;
        if (baseWordDifficulty !== null) {
            baseDifficulty = Math.min(5.0, Math.round((baseWordDifficulty + phraseBonus) * 10) / 10);
        } else {
            baseDifficulty = Math.min(5.0, Math.round(Number(fallbackBaseDifficulty) * 10) / 10);
        }
        const wordDifficulty = baseWordDifficulty !== null ? baseWordDifficulty : baseDifficulty;
        const baseStars = Math.max(1, Math.min(5, Math.round(baseDifficulty * 2) / 2));

        // 根据词书掌握度动态调整难度系数：掌握度越高，对玩家而言越熟悉，难度系数越低（0%->1.00×，100%->0.80×）
        let masteryPercent = 0;
        let masteryRate = 0;
        let masteryFactor = 1.0;
        let difficulty = baseDifficulty;
        let stars = baseStars;

        if (applyMastery) {
            const mastery = this.getBookMastery(bookOrId);
            masteryPercent = mastery.masteryPercent;
            masteryRate = mastery.masteryRate;
            if (masteryRate > 0) {
                masteryFactor = Math.round((1 - this.MASTERY_DIFFICULTY_MAX_REDUCTION * masteryRate) * 1000) / 1000;
                difficulty = Math.max(this.MIN_DYNAMIC_DIFFICULTY, Math.round((baseDifficulty * masteryFactor + 1e-9) * 100) / 100);
                stars = Math.max(1, Math.min(5, Math.round(difficulty * 2) / 2));
            }
        }

        const masteryDelta = Math.round((difficulty - baseDifficulty) * 100) / 100;
        return {
            stars,
            baseStars,
            difficulty,
            baseDifficulty,
            wordDifficulty,
            phraseCount,
            phraseRatio,
            phraseBonus,
            masteryPercent,
            masteryRate,
            masteryFactor,
            masteryDelta,
            difficultyLabel
        };
    },

    /**
     * 判断词书是否属于 Doris 内部词书
     */
    isDorisBook(bookOrId) {
        if (!bookOrId) return false;
        const isObj = (typeof bookOrId === 'object');
        const rawId = String(isObj ? (bookOrId.id || bookOrId.path || '') : bookOrId).replace(/\\/g, '/');
        if (rawId.startsWith('doris_') || rawId.includes('/Doris/')) return true;
        if (isObj && (bookOrId.isDoris || bookOrId.category === 'Doris')) return true;
        const meta = isObj ? bookOrId : this.getBookMeta(rawId);
        return Boolean(meta && (meta.isDoris || meta.category === 'Doris'));
    },

    /**
     * 判断词书是否已划分星级（排位赛仅允许已划星词书；Doris 排位词书仅对拥有 Doris 权限的用户可见与可选）
     */
    hasBookStarRating(bookOrId, options = {}) {
        const requireDorisPermission = !options || options.requireDorisPermission !== false;
        if (requireDorisPermission && this.isDorisBook(bookOrId)) {
            const unlocked = (typeof isDorisUnlocked === 'function' && isDorisUnlocked());
            if (!unlocked) return false;
        }
        return this.getBookDifficulty(bookOrId, { applyMastery: false }) !== null;
    },

    /**
     * 获取指定段位 (1~9段) 对应的基准推荐难度系数 (1.0 ~ 5.0，每段递进 0.5)
     */
    getExpectedDifficultyForRank(rank = 1) {
        const r = Math.max(1, Math.min(9, parseInt(rank, 10) || 1));
        return Math.round((1.0 + (r - 1) * 0.5) * 100) / 100;
    },

    /**
     * 根据用户选择的词书列表计算综合难度（按各词书实际词量加权平均，防混选小词书刷分，自动融合词组占比与掌握度动态修正）
     */
    computeRankedBooksDifficulty(bookIds = [], options = {}) {
        const list = Array.isArray(bookIds) ? bookIds : [];
        let weightedSum = 0;
        let baseWeightedSum = 0;
        let masteryWeightedSum = 0;
        let phraseWeightedSum = 0;
        let totalWeight = 0;
        let validBookCount = 0;
        const seen = new Set();

        list.forEach(rawId => {
            if (!rawId) return;
            const normId = (this.legacyBookMap && this.legacyBookMap[rawId]) ? this.legacyBookMap[rawId] : String(rawId).replace(/\\/g, '/');
            if (seen.has(normId)) return;
            seen.add(normId);

            const diff = this.getBookDifficulty(normId, options);
            if (!diff) return;

            const meta = this.getBookMeta(normId);
            const mapInfo = this.BOOK_DIFFICULTY_MAP ? this.BOOK_DIFFICULTY_MAP[normId] : null;
            const rawCount = (meta && typeof meta.count === 'number' && meta.count > 0)
                ? meta.count
                : (this.bookCache[normId] ? this.bookCache[normId].length : (mapInfo ? mapInfo.defaultCount : 300));
            const weight = Math.max(50, Number(rawCount) || 300);

            weightedSum += weight * diff.difficulty;
            baseWeightedSum += weight * diff.baseDifficulty;
            masteryWeightedSum += weight * (diff.masteryPercent || 0);
            phraseWeightedSum += weight * (diff.phraseRatio || 0);
            totalWeight += weight;
            validBookCount++;
        });

        if (validBookCount === 0 || totalWeight <= 0) {
            return {
                validBookCount: 0,
                totalWords: 0,
                combinedDifficulty: null,
                combinedBaseDifficulty: null,
                combinedStars: null,
                avgMasteryPercent: 0,
                avgPhraseRatio: 0
            };
        }

        const combinedDifficulty = Math.round((weightedSum / totalWeight) * 100) / 100;
        const combinedBaseDifficulty = Math.round((baseWeightedSum / totalWeight) * 100) / 100;
        const combinedStars = Math.max(1, Math.min(5, Math.round(combinedDifficulty * 2) / 2));
        const avgMasteryPercent = Math.round((masteryWeightedSum / totalWeight) * 10) / 10;
        const avgPhraseRatio = Math.round((phraseWeightedSum / totalWeight) * 1000) / 1000;
        return {
            validBookCount,
            totalWords: totalWeight,
            combinedDifficulty,
            combinedBaseDifficulty,
            combinedStars,
            avgMasteryPercent,
            avgPhraseRatio
        };
    },

    /**
     * 结合已选词书综合难度、用户当前段位、对手/AI段位、对战模式及（人机模式下的）词性释义展示方式，计算排位赛最终等级分倍率
     * 规则：
     * 1. 词书难度系数 bookFactor：
     *    - 段位基准难度 D_expected = 1.0 + (rank - 1) * 0.5 (1段=1.0, 5段=3.0, 9段=5.0)
     *    - 低段挑战高难词书 (ΔD >= 0)：每高 1.0 难度 +14%，满星/高阶词书(>=4.5)额外微调，上限 1.50×
     *    - 高段选择简单词书 (ΔD < 0)：随段位提升略增防刷分斜率 (0.16 ~ 0.24)，下限 0.45×
     * 2. 对手/AI段位系数 opponentFactor：
     *    - 段位差 ΔR = oppoRank - userRank
     *    - 挑战高段 (+1段 1.15×, +2段 1.28×, +3段 1.39×, 上限 1.40×)
     *    - 对阵低段 (-1段 0.85×, -2段 0.72×, -3段 0.61×, 下限 0.60×)
     * 3. 对战类型系数 modeFactor：
     *    - 已匹配真人对手排位：1.05×（真人实时竞技加成）
     *    - 人机对战 / 尚未确定对手：1.00×
     * 4. 词性及释义展示系数 meaningFactor（仅排位人机对战生效，玩家间对战不影响）：
     *    - 展示所有词性及释义 ('all')：1.00×
     *    - 随机抽取一个词性及释义 ('random')：1.10×（信息量更少、难度更高）
     * 最终倍率 = clamp(bookFactor * opponentFactor * modeFactor * meaningFactor, 0.35, 1.85)
     */
    calculateRankedRatingMultiplier(bookIds = [], userRank = 1, options = {}) {
        const opts = (options && typeof options === 'object') ? options : {};
        const rank = Math.max(1, Math.min(9, parseInt(userRank, 10) || 1));
        const expectedDifficulty = this.getExpectedDifficultyForRank(rank);
        const diffRes = this.computeRankedBooksDifficulty(bookIds);

        const parsedOppo = parseInt(opts.oppoRank, 10);
        const oppoKnown = opts.oppoKnown !== undefined
            ? Boolean(opts.oppoKnown && !isNaN(parsedOppo))
            : (opts.oppoRank !== undefined && opts.oppoRank !== null && !isNaN(parsedOppo));
        const oppoRank = oppoKnown ? Math.max(1, Math.min(9, parsedOppo)) : rank;
        const isAi = Boolean(opts.isAi);
        const rankDiff = oppoKnown ? (oppoRank - rank) : 0;
        const meaningMode = (opts.meaningMode === 'random') ? 'random' : 'all';

        // 2. 对手/AI段位差系数
        let opponentFactor = 1.0;
        if (oppoKnown && rankDiff > 0) {
            opponentFactor = Math.round((1.0 + Math.min(0.40, rankDiff * 0.15 - Math.max(0, rankDiff - 1) * 0.02)) * 100) / 100;
        } else if (oppoKnown && rankDiff < 0) {
            const absDiff = Math.abs(rankDiff);
            opponentFactor = Math.round(Math.max(0.60, 1.0 - Math.min(0.40, absDiff * 0.15 - Math.max(0, absDiff - 1) * 0.02)) * 100) / 100;
        }

        // 3. 对战模式系数（已确定真人对手享 +5% 竞技加成，人机或未定对手为 1.00×）
        const modeFactor = (!isAi && oppoKnown) ? 1.05 : 1.0;

        // 4. 词性及释义展示系数（仅排位人机对战生效，玩家间对战不影响）
        const meaningFactor = (isAi && meaningMode === 'random') ? 1.10 : 1.0;

        if (diffRes.validBookCount === 0 || diffRes.combinedDifficulty === null) {
            return {
                rank,
                oppoRank,
                oppoKnown,
                isAi,
                rankDiff,
                meaningMode,
                expectedDifficulty,
                combinedDifficulty: null,
                combinedBaseDifficulty: null,
                combinedStars: null,
                avgMasteryPercent: 0,
                avgPhraseRatio: 0,
                difficultyDelta: 0,
                bookFactor: 1.0,
                opponentFactor,
                modeFactor,
                meaningFactor,
                multiplier: 1.0,
                tierStatus: 'empty',
                tierLabel: '请选择词书',
                breakdownParts: [],
                breakdownText: '选择词书后计算倍率',
                validBookCount: 0,
                totalWords: 0
            };
        }

        // 1. 词书难度 × 用户段位系数
        const delta = Math.round((diffRes.combinedDifficulty - expectedDifficulty) * 100) / 100;
        let rawBookFactor = 1.0;
        if (delta >= 0) {
            const highTierBonus = diffRes.combinedDifficulty >= 4.5
                ? (0.03 + (diffRes.combinedDifficulty - 4.5) * 0.04)
                : 0;
            rawBookFactor = Math.min(1.50, 1.0 + delta * 0.14 + highTierBonus);
        } else {
            const penaltySlope = 0.16 + (rank - 1) * 0.01;
            rawBookFactor = Math.max(0.45, 1.0 + delta * penaltySlope);
        }
        const bookFactor = Math.round(rawBookFactor * 100) / 100;

        // 综合最终倍率
        const rawMultiplier = bookFactor * opponentFactor * modeFactor * meaningFactor;
        const multiplier = Math.round(Math.max(0.35, Math.min(1.85, rawMultiplier)) * 100) / 100;

        let tierStatus = 'balanced';
        let tierLabel = '与段位匹配';
        const pct = Math.round((multiplier - 1) * 100);
        if (multiplier >= 1.04) {
            tierStatus = 'boost';
            if (bookFactor >= 1.05 && opponentFactor >= 1.05) {
                tierLabel = `双重越级 +${pct}%`;
            } else if (opponentFactor >= 1.05 && bookFactor < 1.05) {
                tierLabel = `高段挑战 +${pct}%`;
            } else if (bookFactor >= 1.05 && delta > 0) {
                tierLabel = `越级挑战 +${pct}%`;
            } else if (bookFactor >= 1.03) {
                tierLabel = `高难加成 +${pct}%`;
            } else if (isAi && meaningFactor > 1.0) {
                tierLabel = `随机释义 +${pct}%`;
            } else {
                tierLabel = `竞技加成 +${pct}%`;
            }
        } else if (multiplier <= 0.96) {
            tierStatus = 'penalty';
            if (bookFactor <= 0.95 && opponentFactor <= 0.95) {
                tierLabel = `双项偏低 ${pct}%`;
            } else if (opponentFactor <= 0.95 && bookFactor > 0.95) {
                tierLabel = `对手偏低 ${pct}%`;
            } else {
                tierLabel = `难度偏低 ${pct}%`;
            }
        }

        const breakdownParts = [`词书 ${bookFactor.toFixed(2)}×`];
        if (oppoKnown && opponentFactor !== 1.0) {
            breakdownParts.push(`${isAi ? 'AI' : '对手'} ${opponentFactor.toFixed(2)}×`);
        }
        if (isAi && meaningMode === 'random') {
            breakdownParts.push(`随机 ${meaningFactor.toFixed(2)}×`);
        }
        if (modeFactor > 1.0) {
            breakdownParts.push(`真人 ${modeFactor.toFixed(2)}×`);
        }

        return {
            rank,
            oppoRank,
            oppoKnown,
            isAi,
            rankDiff,
            meaningMode,
            expectedDifficulty,
            combinedDifficulty: diffRes.combinedDifficulty,
            combinedBaseDifficulty: diffRes.combinedBaseDifficulty,
            combinedStars: diffRes.combinedStars,
            avgMasteryPercent: diffRes.avgMasteryPercent,
            avgPhraseRatio: diffRes.avgPhraseRatio,
            difficultyDelta: delta,
            bookFactor,
            opponentFactor,
            modeFactor,
            meaningFactor,
            multiplier,
            tierStatus,
            tierLabel,
            breakdownParts,
            breakdownText: breakdownParts.join(' · '),
            validBookCount: diffRes.validBookCount,
            totalWords: diffRes.totalWords
        };
    },

    /**
     * 渲染排位赛独立「倍率信息列」UI（用于房间设置、专属房间预设、发起对战、人机对战设置）
     */
    renderRankedMultiplierRow(containerOrId, bookIds = [], isRanked = false, options = {}) {
        const container = (typeof containerOrId === 'string')
            ? document.getElementById(containerOrId)
            : containerOrId;
        if (!container) return;

        if (!isRanked) {
            container.hidden = true;
            container.style.display = 'none';
            container.innerHTML = '';
            return;
        }

        const userRank = (typeof LevelManager !== 'undefined' && typeof currentUser !== 'undefined')
            ? LevelManager.getUserLevel(currentUser)
            : 1;
        const info = this.calculateRankedRatingMultiplier(bookIds, userRank, options);
        const pillClass = info.tierStatus === 'boost'
            ? 'is-boost'
            : (info.tierStatus === 'penalty' ? 'is-penalty' : (info.tierStatus === 'balanced' ? 'is-balanced' : 'is-empty'));
        const esc = (typeof escapeHtml === 'function')
            ? escapeHtml
            : (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

        const multStr = info.combinedDifficulty !== null ? `${info.multiplier.toFixed(2)}×` : '--';
        const estBadge = (!info.oppoKnown && info.combinedDifficulty !== null)
            ? '<span class="ranked-mult-row-est">预估</span>'
            : '';
        const masteryHint = (info.avgMasteryPercent > 0 && info.combinedBaseDifficulty !== null && info.combinedDifficulty < info.combinedBaseDifficulty)
            ? `（掌握 ${Math.round(info.avgMasteryPercent)}%）`
            : '';
        const metaText = info.combinedDifficulty !== null
            ? `难度 ${info.combinedDifficulty.toFixed(2)}${masteryHint} · ${info.breakdownText}`
            : '选择词书后计算倍率';

        container.hidden = false;
        container.style.display = '';
        container.className = `ranked-multiplier-row ${pillClass}${options && options.compact ? ' is-compact' : ''}`;
        container.innerHTML = `
            <div class="ranked-mult-row-main">
                <div class="ranked-mult-row-title-line">
                    <span class="material-symbols-rounded ranked-mult-row-icon" aria-hidden="true">speed</span>
                    <span class="ranked-mult-row-title">等级分倍率</span>
                    ${estBadge}
                </div>
                <div class="ranked-mult-row-meta">${esc(metaText)}</div>
            </div>
            <div class="ranked-mult-row-right">
                <span class="ranked-mult-row-value ${pillClass}">${multStr}</span>
                <span class="ranked-multiplier-pill ${pillClass}">${esc(info.tierLabel)}</span>
            </div>
        `;
    }
};

/* ==========================================================================
   词书工具与去重辅助
   ========================================================================== */
function getAllUniqueBooks() {
    const list = [];
    const seen = new Set();
    const seenNameCat = new Set();
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    let candidates = [];
    if (isOffline) {
        // 离线模式：严禁发出网络请求，但读取 local_books 中的本地词书，以及 cloud_books 中已下载的云端词书
        const downloadedCloudBooks = (BookManager.availableBooks || []).filter(b => b && b.isCloud && (b.syncStatus === 'downloaded' || (b.words && b.words.length > 0) || (BookManager.bookCache && BookManager.bookCache[b.id])));
        candidates = [
            ...(window.customBooks || []).filter(b => b && !b.isCloud),
            ...downloadedCloudBooks
        ];
    } else {
        candidates = [
            ...(BookManager.availableBooks || []),
            ...(BookManager.fallbackBooks || []),
            ...(BookManager.dorisBooks || []),
            ...(window.customBooks || [])
        ];
    }
    const hasCloudBooks = !isOffline && candidates.some(b => b && (b.isCloud || String(b.id).startsWith('books/')));
    for (const b of candidates) {
        if (!b || !b.id) continue;
        if (hasCloudBooks && b.id === 'builtin_default') continue;
        const bId = String(b.id);
        const bName = cleanBookName(b.name || b.rawName || '').toLowerCase();
        const bCat = (b.category || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').trim().toLowerCase();
        const nameCatKey = bName ? `${bName}::${bCat}` : '';

        if (!seen.has(bId) && (!nameCatKey || !seenNameCat.has(nameCatKey))) {
            seen.add(bId);
            if (nameCatKey) seenNameCat.add(nameCatKey);
            list.push(b);
        }
    }
    return list;
}

function isBookShiCi(b) {
    if (!b) return false;
    return b.category === '实词' || 
           b.id === 'books/实词/实词.json' || 
           b.id === 'books/实词/初中150实词.json' || 
           b.id === 'books/实词/高中300实词.json' || 
           (typeof isShiCiBook === 'function' && isShiCiBook(b));
}
