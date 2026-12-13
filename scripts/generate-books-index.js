/**
 * generate-books-index.js
 * 扫描 books/ 目录（排除 Doris 内部资源）并生成 books/books-index.json 索引文件
 * 运行方式: node scripts/generate-books-index.js
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const booksDir = path.join(rootDir, 'books');
const categories = ['高中', '初中', '大学', '实词', '其他'];
const books = [];

// 词组难度加成上限：纯词组词书较同级纯单词词书额外增加 +0.8 难度系数（按词组占比线性加成，上限封顶 5.0）
const PHRASE_DIFFICULTY_MAX_BONUS = 0.8;

// 16 本云端公开词书基础词阶难度（wordDifficulty 为不含词组加成的词阶基准，实词词书因一字多义语境辨析难度较高已显著提高）
// 最终基础难度 difficulty = min(5.0, round(wordDifficulty + phraseRatio * PHRASE_DIFFICULTY_MAX_BONUS, 1))
// 星级 stars = clamp(1, 5, round(difficulty * 2) / 2)
const BOOK_DIFFICULTY_RATINGS = {
  'books/其他/基础词汇.json': { wordDifficulty: 1.0, difficultyLabel: '入门基础' },
  'books/初中/初中考纲词汇.json': { wordDifficulty: 1.8, difficultyLabel: '初中核心' },
  'books/初中/初中考纲词组.json': { wordDifficulty: 1.8, difficultyLabel: '初中搭配' },
  'books/实词/初中150实词.json': { wordDifficulty: 2.8, difficultyLabel: '初中实词' },
  'books/高中/高考阅读高频.json': { wordDifficulty: 2.8, difficultyLabel: '高考阅读' },
  'books/高中/高考真题高频.json': { wordDifficulty: 3.0, difficultyLabel: '高考真题' },
  'books/高中/高中518词组.json': { wordDifficulty: 2.6, difficultyLabel: '高中短语' },
  'books/高中/高中翻译.json': { wordDifficulty: 3.0, difficultyLabel: '高中翻译' },
  'books/高中/高中考纲.json': { wordDifficulty: 3.8, difficultyLabel: '高中全纲' },
  'books/大学/四级词汇.json': { wordDifficulty: 4.0, difficultyLabel: '大学四级' },
  'books/高中/高中考纲词组.json': { wordDifficulty: 3.4, difficultyLabel: '考纲词组' },
  'books/高中/高三翻译.json': { wordDifficulty: 3.5, difficultyLabel: '高三翻译' },
  'books/高中/SSP翻译.json': { wordDifficulty: 3.5, difficultyLabel: 'SSP翻译' },
  'books/实词/高中300实词.json': { wordDifficulty: 4.5, difficultyLabel: '高中实词' },
  'books/大学/六级词汇.json': { wordDifficulty: 4.5, difficultyLabel: '大学六级' },
  'books/大学/考研高频词组.json': { wordDifficulty: 3.8, difficultyLabel: '考研词组' },
  'books/大学/考研/考研红宝书.json': { wordDifficulty: 5.0, difficultyLabel: '考研高阶' },
  'books/大学/考研/红宝书(2027).json': { wordDifficulty: 5.0, difficultyLabel: '考研红宝书' }
};

function isExamEntry(item) {
  return Boolean(item && typeof item === 'object' && (item.itemType === 'exam' || (item.question && Array.isArray(item.options) && item.answer)));
}

function isPhraseEntryForDifficulty(item) {
  if (!item || isExamEntry(item)) return false;
  const rawName = (typeof item === 'string')
    ? item
    : (item.name || item.word || item.headWord || item.key || item.title || item.english || item.vocab || '');
  const trimmed = String(rawName).trim();
  if (!trimmed) return false;
  // 纯中文实词不计入英文词组占比
  if (/[\u4e00-\u9fff]/.test(trimmed) && !/[a-zA-Z]/.test(trimmed)) return false;
  const rawNoParen = trimmed.replace(/\s*\([^)]*\)/g, '').trim();
  if (rawNoParen.includes('...') || rawNoParen.includes('…')) return true;
  if (rawNoParen.includes('/')) {
    const segs = rawNoParen.split('/').map(s => s.trim()).filter(Boolean);
    return segs.some(s => s.includes(' '));
  }
  if (rawNoParen.includes(' ')) return true;
  return Boolean(item.itemType === 'phrase' || item.isPhrase === true);
}

function extractBookItems(d) {
  if (Array.isArray(d)) return d;
  if (d && typeof d === 'object') {
    if (Array.isArray(d.words)) return d.words;
    if (Array.isArray(d.list)) return d.list;
    const arrays = Object.values(d).filter(Array.isArray);
    if (arrays.length > 0) {
      return arrays.reduce((acc, arr) => acc.concat(arr), []);
    }
  }
  return [];
}

function extractBookSections(d) {
  if (!d || Array.isArray(d) || typeof d !== 'object') return null;
  if (Array.isArray(d.words) || Array.isArray(d.list)) return null;
  const keys = Object.keys(d).filter(k => Array.isArray(d[k]) && d[k].length > 0);
  if (keys.length >= 2) return keys;
  if (keys.length === 1 && /^(unit|lesson|section|part|chapter|板块|第)/i.test(keys[0])) return keys;
  return null;
}

function scan(dir, cat) {
  if (!fs.existsSync(dir)) return;
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) {
      scan(full, cat);
    } else if (item.endsWith('.json') && item !== 'books-index.json') {
      const stat = fs.statSync(full);
      const name = item.replace(/\.json$/i, '');
      const content = fs.readFileSync(full, 'utf8');
      let count = 0;
      let phraseCount = 0;
      let examCount = 0;
      let sections = null;
      try {
        const d = JSON.parse(content);
        sections = extractBookSections(d);
        const list = extractBookItems(d);
        count = list.length;
        for (const it of list) {
          if (isExamEntry(it)) examCount++;
          else if (isPhraseEntryForDifficulty(it)) phraseCount++;
        }
      } catch (e) {}
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      const ratingMeta = BOOK_DIFFICULTY_RATINGS[rel] || null;
      const phraseRatio = count > 0 ? Math.round((phraseCount / count) * 10000) / 10000 : 0;
      const entry = {
        id: rel,
        name: name,
        category: cat,
        path: rel,
        count: count,
        phraseCount: phraseCount,
        phraseRatio: phraseRatio,
        size: stat.size,
        updatedAt: Math.round(stat.mtimeMs)
      };
      if (examCount > 0) {
        entry.examCount = examCount;
      }
      if (sections && sections.length >= 1) {
        entry.sections = sections;
      }
      if (ratingMeta) {
        const phraseBonus = Math.round(phraseRatio * PHRASE_DIFFICULTY_MAX_BONUS * 100) / 100;
        const difficulty = Math.min(5.0, Math.round((ratingMeta.wordDifficulty + phraseBonus) * 10) / 10);
        const stars = Math.max(1, Math.min(5, Math.round(difficulty * 2) / 2));
        entry.wordDifficulty = ratingMeta.wordDifficulty;
        entry.phraseBonus = phraseBonus;
        entry.stars = stars;
        entry.difficulty = difficulty;
        entry.difficultyLabel = ratingMeta.difficultyLabel;
      }
      books.push(entry);
    }
  }
}

for (const cat of categories) {
  scan(path.join(booksDir, cat), cat);
}

books.sort((a, b) => {
  if (a.id === 'books/高中/高中考纲.json') return -1;
  if (b.id === 'books/高中/高中考纲.json') return 1;
  return 0;
});

const indexData = {
  version: '2.10.0',
  generatedAt: Date.now(),
  categories: categories,
  books: books
};

const targetFile = path.join(booksDir, 'books-index.json');
fs.writeFileSync(targetFile, JSON.stringify(indexData, null, 2), 'utf8');
console.log(`Successfully generated ${targetFile} with ${books.length} books.`);

