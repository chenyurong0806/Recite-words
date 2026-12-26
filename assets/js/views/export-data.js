/**
 * 下载学习数据与 PDF 导出页面
 * Module: assets/js/views/export-data.js
 */

let exportCurrentDatePreset = 'today';
let exportCustomStartDate = '';
let exportCustomEndDate = '';
let exportFilteredData = {
    words: [],
    phrases: [],
    shici: [],
    mistakes: []
};
let _exportPdfGenerationId = 0;
let _exportPdfCancelled = false;
let _isExportingPdf = false;

/**
 * 严格根据用户输入生成文档标题与文件名，支持手动选择在标题后添加日期
 */
function getExportTitleAndFilename(ext) {
    const inputEl = document.getElementById('export-custom-title-input');
    const rawTitle = inputEl ? inputEl.value : '学习数据';
    const appendDate = Boolean(document.getElementById('export-append-date-chk')?.checked);
    const dateRangeStr = getExportDateRangeFilenameSuffix();
    const docTitle = appendDate
        ? (rawTitle ? `${rawTitle} ${dateRangeStr}` : dateRangeStr)
        : rawTitle;
    const safeBase = (docTitle.trim() || '学习数据').replace(/[/\\?%*:|"<>]/g, '_');
    return {
        docTitle,
        fileName: ext ? `${safeBase}.${ext}` : safeBase
    };
}

function isExportCheckboxActive(id, defaultChecked = true) {
    const el = document.getElementById(id);
    if (!el) return defaultChecked;
    return !el.disabled && el.checked;
}

function setExportGeneratingState(isGenerating, statusText = '') {
    _isExportingPdf = isGenerating;
    const dlBtn = document.getElementById('btn-export-download-file');
    const cancelBtn = document.getElementById('btn-export-cancel-gen');
    const labelEl = document.getElementById('export-download-btn-label');
    const iconEl = document.getElementById('export-download-btn-icon');
    if (dlBtn) {
        dlBtn.disabled = isGenerating;
    }
    if (cancelBtn) {
        cancelBtn.style.display = isGenerating ? 'inline-flex' : 'none';
    }
    if (isGenerating) {
        if (iconEl) iconEl.textContent = 'hourglass_top';
        if (labelEl) labelEl.textContent = statusText || '正在生成 PDF...';
    } else {
        const fmt = document.getElementById('export-format-select')?.value || 'pdf';
        const isBiliApp = isBilibiliAppEnvironment();
        const actionVerb = isBiliApp ? '分享 / 保存' : '下载';
        if (iconEl) iconEl.textContent = isBiliApp ? 'share' : 'download';
        if (labelEl) {
            if (fmt === 'pdf') labelEl.textContent = `${actionVerb} PDF 文件`;
            else if (fmt === 'md') labelEl.textContent = `${actionVerb} Markdown 文件`;
            else if (fmt === 'txt') labelEl.textContent = `${actionVerb} 纯文本文件`;
            else labelEl.textContent = `${actionVerb}文件`;
        }
    }
}

function cancelExportGeneration() {
    if (!_isExportingPdf) return;
    _exportPdfCancelled = true;
    _exportPdfGenerationId++;
    setExportGeneratingState(false);
    if (typeof showToast === 'function') showToast('已取消生成');
}

const FALLBACK_TOY_QR_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAACgAQMAAACxAfVuAAAABlBMVEX///8AAABVwtN+AAAACXBIWXMAAA7EAAAOxAGVKw4bAAABd0lEQVRIib2WQc6FIAyEa1yw5AjcRC9m1MSL6U04AksXxv4zVRP/5C0tJO9FPhaUYdoi8mtMqnpKx098ZbWpBxwwG+MZz6Ahh3xw6gOTllF6XYPussth07oQIW2KkMQbSlOwP0WuDU35rYj0vOb3dXwLzUuAXVj3FN4GqwGfAS/vovl/6nwJsXvhr98FbkptHuJcDw5pKQyoQUCAqrPl0fdwwnZI10h1c9D77B5QaR9Y1ryU9D57JTgkLJQOCbuGvDMcSOEBsSH+G94mZT4SRa4GL+W5AMyzMyQPyMrQXC2FudnqTJFrwVYPBNSzAFL51kLygJMupUFuSkBL4VjKWA8OcNSILLqbqebWlHeAMI/ENa6WqelW3gNatRP2zesVstg7pBK0Ea3Soi5leNkJPp3LCvrVoKUetK6NhOlYetHOrDK4QHsF6fUOCY/ydeFWrJ2hMuTJFdqbVu2C2TnrQSqPhLU84sIQfeDtJRy4twKoL4P5w1/jD54/YSK5eWNtAAAAAElFTkSuQmCC';

const APP_ICON_DATA_URL = (typeof window !== 'undefined' && window.APP_ICON_DATA_URL) ? window.APP_ICON_DATA_URL : './assets/images/icon-transparency.png';

let _html2pdfPromise = null;
function ensureHtml2PdfLoaded() {
    if (typeof window !== 'undefined' && typeof window.html2pdf !== 'undefined') return Promise.resolve(window.html2pdf);
    if (_html2pdfPromise) return _html2pdfPromise;
    _html2pdfPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = './assets/lib/html2pdf.bundle.min.js';
        script.onload = () => resolve(window.html2pdf);
        script.onerror = () => { _html2pdfPromise = null; reject(new Error('无法加载 html2pdf 导出引擎')); };
        document.head.appendChild(script);
    });
    return _html2pdfPromise;
}

let _exportDetailsLoadingPromise = null;
async function ensureExportWordDetailsReady() {
    if (_exportDetailsLoadingPromise) return _exportDetailsLoadingPromise;
    _exportDetailsLoadingPromise = (async () => {
        try {
            // 1. 如果 ShiCiManager 存在，优先调用 loadData 载入全部已知实词书籍
            if (typeof ShiCiManager !== 'undefined') {
                if (typeof ShiCiManager.loadData === 'function' && (!ShiCiManager.data || ShiCiManager.data.length === 0)) {
                    try {
                        const shiciWords = await ShiCiManager.loadData();
                        if (Array.isArray(shiciWords) && shiciWords.length > 0) {
                            ShiCiManager.data = shiciWords;
                        }
                    } catch (e) { }
                }
                if (!ShiCiManager.data || ShiCiManager.data.length === 0) {
                    if (typeof ShiCiManager.loadSingleBook === 'function') {
                        const loaded = await ShiCiManager.loadSingleBook('books/实词/高中300实词.json');
                        if (loaded && Array.isArray(loaded) && loaded.length > 0) {
                            ShiCiManager.data = loaded;
                        }
                    }
                }
            }
            // 2. 如果 localStorage 存有实词缓存，载入到 ShiCiManager
            try {
                const cachedShici = localStorage.getItem('vocab_shici_cache') || localStorage.getItem('vocab_shici_cache_books/实词/高中300实词.json');
                if (cachedShici && typeof ShiCiManager !== 'undefined' && (!ShiCiManager.data || ShiCiManager.data.length === 0)) {
                    const parsed = JSON.parse(cachedShici);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        ShiCiManager.data = parsed;
                        ShiCiManager.bookCache['books/实词/高中300实词.json'] = parsed;
                    }
                }
            } catch (e) { }

            // 3. 兜底直接 fetch 本地实词 JSON
            if (typeof ShiCiManager !== 'undefined' && (!ShiCiManager.data || ShiCiManager.data.length === 0)) {
                try {
                    const res = await fetch('./books/实词/高中300实词.json');
                    if (res.ok) {
                        const json = await res.json();
                        if (Array.isArray(json) && json.length > 0) {
                            ShiCiManager.data = json;
                            ShiCiManager.bookCache['books/实词/高中300实词.json'] = json;
                            try { localStorage.setItem('vocab_shici_cache', JSON.stringify(json)); } catch (e) { }
                        }
                    }
                } catch (e) { }
            }
        } catch (err) {
            console.warn('[ensureExportWordDetailsReady error]', err);
        }
    })();
    return _exportDetailsLoadingPromise;
}

/**
 * 进入“下载学习数据”页面
 */
function openExportStudyDataView() {
    if (typeof openMeSubview === 'function') {
        openMeSubview('export-data');
    }
    initExportStudyDataView();
    ensureExportWordDetailsReady().then(() => {
        collectAndFilterExportData();
        renderExportPreview();
    }).catch(() => {});
}

/**
 * 初始化导出页面默认配置
 */
function initExportStudyDataView() {
    const todayStr = getTodayDateString();
    exportCustomStartDate = todayStr;
    exportCustomEndDate = todayStr;

    const startInput = document.getElementById('export-date-start');
    const endInput = document.getElementById('export-date-end');
    if (startInput) startInput.value = todayStr;
    if (endInput) endInput.value = todayStr;

    selectExportDatePreset(exportCurrentDatePreset || 'today');
    const fmt = document.getElementById('export-format-select')?.value || 'pdf';
    onExportFormatChanged(fmt);
}

function getTodayDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getYesterdayDateString() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/**
 * 根据用户选择的日期范围生成文件后缀（不再固定使用今天）
 */
function getExportDateRangeFilenameSuffix() {
    const now = new Date();
    const formatDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    if (exportCurrentDatePreset === 'today') {
        return formatDate(now);
    } else if (exportCurrentDatePreset === 'yesterday') {
        const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        return formatDate(yest);
    } else if (exportCurrentDatePreset === 'week') {
        const dayOfWeek = now.getDay();
        const distToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
        const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + distToMonday);
        const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
        return `${formatDate(monday)}至${formatDate(sunday)}`;
    } else if (exportCurrentDatePreset === 'month') {
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        return `${formatDate(firstDay)}至${formatDate(lastDay)}`;
    } else if (exportCurrentDatePreset === 'all') {
        return '历史全部';
    } else if (exportCurrentDatePreset === 'custom') {
        const s = document.getElementById('export-date-start')?.value || exportCustomStartDate || formatDate(now);
        const e = document.getElementById('export-date-end')?.value || exportCustomEndDate || formatDate(now);
        return (s === e) ? s : `${s}至${e}`;
    }
    return formatDate(now);
}

/**
 * 切换日期范围预设
 */
function selectExportDatePreset(preset) {
    exportCurrentDatePreset = preset;
    document.querySelectorAll('#export-date-presets .settings-cat-tab').forEach(btn => {
        const isActive = btn.getAttribute('data-range') === preset;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    const customRow = document.getElementById('export-custom-date-row');
    if (customRow) {
        customRow.style.display = (preset === 'custom') ? 'flex' : 'none';
    }

    const descEl = document.getElementById('export-selected-date-desc');
    const today = getTodayDateString();

    if (preset === 'today') {
        if (descEl) descEl.textContent = `今天 (${today})`;
    } else if (preset === 'yesterday') {
        const yest = getYesterdayDateString();
        if (descEl) descEl.textContent = `昨天 (${yest})`;
    } else if (preset === 'week') {
        if (descEl) descEl.textContent = '本周内所有记录';
    } else if (preset === 'month') {
        if (descEl) descEl.textContent = '本月内所有记录';
    } else if (preset === 'all') {
        if (descEl) descEl.textContent = '历史全部学习数据';
    } else if (preset === 'custom') {
        const s = document.getElementById('export-date-start')?.value || today;
        const e = document.getElementById('export-date-end')?.value || today;
        if (descEl) descEl.textContent = `${s} 至 ${e}`;
    }

    collectAndFilterExportData();
    renderExportPreview();
}

function onExportDateRangeChanged() {
    const s = document.getElementById('export-date-start')?.value;
    const e = document.getElementById('export-date-end')?.value;
    if (s) exportCustomStartDate = s;
    if (e) exportCustomEndDate = e;

    const descEl = document.getElementById('export-selected-date-desc');
    if (descEl) descEl.textContent = `${exportCustomStartDate} 至 ${exportCustomEndDate}`;

    collectAndFilterExportData();
    renderExportPreview();
}

function toggleExportContentSection(type, checked) {
    const subfields = document.getElementById(`export-subfields-${type}`);
    if (subfields) {
        subfields.style.opacity = checked ? '1' : '0.4';
        subfields.style.pointerEvents = checked ? 'auto' : 'none';
    }
    renderExportPreview();
}

/**
 * 检测是否处于哔哩哔哩 App (包括移动端 WebView 与 Toy 容器)
 */
function isBilibiliAppEnvironment() {
    try {
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent.toLowerCase() : '';
        const isMobileDevice = /android|iphone|ipad|ipod|mobile/i.test(ua);
        if (!isMobileDevice) {
            // 电脑端（PC/Mac 桌面浏览器及 Electron）拥有完整下载支持，绝不作为受限移动 App 拦截！
            return false;
        }

        if (typeof isBilibiliToy !== 'undefined' && isBilibiliToy) return true;
        if (typeof window !== 'undefined' && (window.isBilibiliToy || window.toy || window.__cachedToyGuestId)) return true;
        if (ua.includes('bili')) return true;
        if (typeof window !== 'undefined' && window.location) {
            const h = (window.location.hostname || '').toLowerCase();
            const p = (window.location.pathname || '').toLowerCase();
            if (h.includes('bilibili.com') || h.includes('hdslb.com') || p.includes('/toy/')) return true;
        }
    } catch (e) { }
    return false;
}

function onExportFormatChanged(fmt) {
    const sizeCol = document.getElementById('export-size-select-col');
    const themeCol = document.getElementById('export-theme-select-col');
    if (sizeCol) {
        sizeCol.style.display = (fmt === 'pdf') ? 'block' : 'none';
    }
    if (themeCol) {
        themeCol.style.display = (fmt === 'pdf') ? 'block' : 'none';
    }
    const isBiliApp = isBilibiliAppEnvironment();
    const actionVerb = isBiliApp ? '分享 / 保存' : '下载';
    const labelEl = document.getElementById('export-download-btn-label');
    if (labelEl) {
        if (fmt === 'pdf') labelEl.textContent = `${actionVerb} PDF 文件`;
        else if (fmt === 'md') labelEl.textContent = `${actionVerb} Markdown 文件`;
        else if (fmt === 'txt') labelEl.textContent = `${actionVerb} 纯文本文件`;
        else labelEl.textContent = `${actionVerb}文件`;
    }
    const iconEl = document.getElementById('export-download-btn-icon');
    if (iconEl && isBiliApp) {
        iconEl.textContent = 'share';
    }
    const copyBtn = document.getElementById('btn-export-copy-clipboard');
    if (copyBtn) {
        copyBtn.style.display = (fmt === 'md' || fmt === 'txt') ? 'flex' : 'none';
    }
    renderExportPreview();
}

/**
 * 计算选定日期区间的毫秒级范围
 */
function getSelectedTimeRange() {
    const now = new Date();
    let startTime = 0;
    let endTime = Infinity;

    if (exportCurrentDatePreset === 'today') {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        startTime = d.getTime();
        endTime = startTime + 24 * 60 * 60 * 1000 - 1;
    } else if (exportCurrentDatePreset === 'yesterday') {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
        startTime = d.getTime();
        endTime = startTime + 24 * 60 * 60 * 1000 - 1;
    } else if (exportCurrentDatePreset === 'week') {
        const dayOfWeek = now.getDay();
        const distToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
        const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + distToMonday, 0, 0, 0, 0);
        startTime = monday.getTime();
        endTime = startTime + 7 * 24 * 60 * 60 * 1000 - 1;
    } else if (exportCurrentDatePreset === 'month') {
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        const nextMonthFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
        startTime = firstDay.getTime();
        endTime = nextMonthFirst.getTime() - 1;
    } else if (exportCurrentDatePreset === 'custom') {
        const sVal = document.getElementById('export-date-start')?.value || exportCustomStartDate;
        const eVal = document.getElementById('export-date-end')?.value || exportCustomEndDate;
        if (sVal) {
            const sd = new Date(`${sVal}T00:00:00`);
            startTime = sd.getTime() || 0;
        }
        if (eVal) {
            const ed = new Date(`${eVal}T23:59:59.999`);
            endTime = ed.getTime() || Infinity;
        }
    } else {
        // all
        startTime = 0;
        endTime = Infinity;
    }

    return { startTime, endTime };
}

/**
 * 统一提取单词/实词词条的详细信息（音标/拼音、词性、释义、例句与出处）
 */
function extractWordDetails(wordKey, details, userItemMeaning) {
    let meaningStr = userItemMeaning || '';
    let posStr = '';
    let exampleStr = details.example || '';
    let sentenceEn = '';
    let sentenceZh = '';
    let sourceStr = details.source || '';
    let phoneStr = details.phone || details.usphone || details.ukphone || details.pinyin || '';

    // 1. 实词/新版英语 senses 结构解析
    if (details.senses && Array.isArray(details.senses) && details.senses.length > 0) {
        let matchedSense = null;
        if (meaningStr) {
            const cleanUserMeaning = meaningStr.replace(/[★\[\]（）()]/g, '').trim();
            matchedSense = details.senses.find(s => {
                const rawS = Array.isArray(s.trans) ? s.trans.join('；') : (s.meaning || s.trans || '');
                const cleanS = String(rawS).replace(/[★\[\]（）()]/g, '').trim();
                return cleanS && (cleanUserMeaning.includes(cleanS) || cleanS.includes(cleanUserMeaning));
            });
        }
        if (!matchedSense) {
            matchedSense = details.senses.find(s => s.examples && s.examples.length > 0) || details.senses[0];
        }
        if (!posStr) posStr = matchedSense.part_of_speech || matchedSense.pos || '';
        if (!meaningStr) {
            const rawM = Array.isArray(matchedSense.trans) ? matchedSense.trans.join('；') : (matchedSense.meaning || matchedSense.trans || '');
            meaningStr = String(rawM).replace(/★/g, '');
        }
        const pickSenseEx = (ex) => {
            if (!ex) return;
            if (typeof ex === 'string') {
                if (!exampleStr) exampleStr = ex;
                if (!sentenceEn) sentenceEn = ex;
                return;
            }
            const en = ex.en || ex.sentence || ex.text || '';
            const zh = ex.zh || ex.trans || '';
            const src = ex.source || '';
            if (en) {
                if (!exampleStr) exampleStr = en;
                if (!sentenceEn) {
                    sentenceEn = en;
                    sentenceZh = zh;
                }
                if (!sourceStr && src) sourceStr = src;
            }
        };
        if (matchedSense.examples && matchedSense.examples.length > 0) {
            pickSenseEx(matchedSense.examples[0]);
        }
        if (!sentenceEn) {
            for (const s of details.senses) {
                if (s && Array.isArray(s.examples) && s.examples.length > 0) {
                    pickSenseEx(s.examples[0]);
                    if (sentenceEn) break;
                }
            }
        }
    }

    // 2. 英语单词 meanings 结构解析
    if (details.meanings && Array.isArray(details.meanings) && details.meanings.length > 0) {
        let matchedM = null;
        if (meaningStr) {
            matchedM = details.meanings.find(m => m.meaning && (meaningStr.includes(m.meaning) || m.meaning.includes(meaningStr)));
        }
        if (!matchedM) matchedM = details.meanings[0];
        if (!posStr) posStr = matchedM.pos || '';
        if (!meaningStr) meaningStr = matchedM.meaning || '';
        if (!sentenceEn && matchedM.examples && matchedM.examples.length > 0) {
            const ex0 = matchedM.examples[0];
            if (typeof ex0 === 'string') {
                sentenceEn = ex0;
                if (!exampleStr) exampleStr = ex0;
            } else if (ex0 && typeof ex0 === 'object') {
                sentenceEn = ex0.en || ex0.sentence || ex0.text || '';
                sentenceZh = ex0.zh || ex0.trans || '';
                if (!exampleStr && sentenceEn) exampleStr = sentenceEn;
            }
        }
    }

    // 3. 顶层 examples 兼容
    if (!sentenceEn && details.examples && Array.isArray(details.examples) && details.examples.length > 0) {
        const ex0 = details.examples[0];
        if (typeof ex0 === 'string') {
            sentenceEn = ex0;
            if (!exampleStr) exampleStr = ex0;
        } else if (ex0 && typeof ex0 === 'object') {
            sentenceEn = ex0.en || ex0.sentence || ex0.text || '';
            sentenceZh = ex0.zh || ex0.trans || '';
            if (!exampleStr && sentenceEn) exampleStr = sentenceEn;
            if (!sourceStr && ex0.source) sourceStr = ex0.source;
        }
    }

    // 4. 词组、派生、同义、反义、助记
    const phrases = [];
    if (Array.isArray(details.phrases)) {
        details.phrases.forEach(p => {
            if (!p) return;
            const pName = (typeof p === 'string') ? p.trim() : String(p.name || p.word || p.phrase || '').trim();
            const pTrans = (typeof p === 'object')
                ? (Array.isArray(p.trans) ? p.trans.join('；') : (p.trans || p.meaning || ''))
                : '';
            if (pName) phrases.push({ phrase: pName, meaning: String(pTrans || '').trim() });
        });
    }

    const derivatives = [];
    if (Array.isArray(details.derivatives)) {
        details.derivatives.forEach(d => {
            if (!d) return;
            if (typeof d === 'string') {
                if (d.trim()) derivatives.push(d.trim());
                return;
            }
            const name = String(d.name || d.word || '').trim();
            if (!name) return;
            const dPos = d.pos ? `${d.pos} ` : '';
            const dTrans = Array.isArray(d.trans) ? d.trans.join('；') : (d.trans || d.meaning || '');
            const tail = `${dPos}${dTrans}`.trim();
            derivatives.push(tail ? `${name} (${tail})` : name);
        });
    }

    const synonyms = [];
    if (Array.isArray(details.synonyms)) {
        details.synonyms.forEach(s => {
            if (!s) return;
            const sName = (typeof s === 'string') ? s.trim() : String(s.name || s.word || '').trim();
            if (sName && !synonyms.includes(sName)) synonyms.push(sName);
        });
    }

    const antonyms = [];
    if (Array.isArray(details.antonyms)) {
        details.antonyms.forEach(a => {
            if (!a) return;
            const aName = (typeof a === 'string') ? a.trim() : String(a.name || a.word || '').trim();
            if (aName && !antonyms.includes(aName)) antonyms.push(aName);
        });
    }

    const mnemonic = (typeof details.mnemonic === 'string') ? details.mnemonic.trim() : '';

    if (details.pinyin && !phoneStr) {
        phoneStr = details.pinyin;
    }
    return {
        pos: posStr,
        meaning: meaningStr,
        example: exampleStr,
        sentenceEn,
        sentenceZh,
        source: sourceStr,
        phone: phoneStr,
        phrases,
        derivatives,
        synonyms,
        antonyms,
        mnemonic
    };
}

/**
 * 汇总并按日期范围过滤学习数据
 */
function collectAndFilterExportData() {
    const { startTime, endTime } = getSelectedTimeRange();
    const isAll = (exportCurrentDatePreset === 'all');

    // 1. 获取艾宾浩斯复习记录与已学词汇
    let ebbingRecords = {};
    if (typeof EbbinghausEngine !== 'undefined' && typeof EbbinghausEngine.getRecords === 'function') {
        ebbingRecords = EbbinghausEngine.getRecords() || {};
    }

    // 2. 获取熟词本
    let masteredList = [];
    if (typeof getMasteredWords === 'function') {
        masteredList = getMasteredWords() || [];
    }

    // 3. 获取错题本
    let mistakesMap = (typeof userStats !== 'undefined' && userStats.mistakes) ? userStats.mistakes : {};

    // 3.5 获取文言实词艾宾浩斯学习记录与实词进度
    let shiciRecords = {};
    if (typeof ShiCiEbbinghausEngine !== 'undefined' && typeof ShiCiEbbinghausEngine.getRecords === 'function') {
        shiciRecords = ShiCiEbbinghausEngine.getRecords() || {};
    } else {
        try {
            const userKey = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : 'default';
            const raw = localStorage.getItem(`shici_ebbinghaus_db_${userKey}`);
            if (raw) shiciRecords = JSON.parse(raw);
        } catch (e) { }
    }

    let curShiciProg = (typeof shiciProgress !== 'undefined') ? shiciProgress : null;
    if (!curShiciProg || (!curShiciProg.learnedWords && !curShiciProg.masteredWords)) {
        try {
            const userKey = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : 'default';
            const rawProg = localStorage.getItem('shici_progress_' + userKey);
            if (rawProg) {
                const parsedProg = JSON.parse(rawProg);
                curShiciProg = Object.assign(curShiciProg || {}, parsedProg);
            }
        } catch (e) { }
    }

    // 4. 获取词书词典中可能存在的详细释义/例句对照
    // 4. 获取词书词典中可能存在的详细释义/例句对照（涵盖英语词书、文言实词、自定义词书与本地缓存）
    const wordDetailsCache = new Map();
    const registerWordDetail = (w) => {
        if (!w || !w.word) return;
        const key = String(w.word).trim().toLowerCase();
        if (!wordDetailsCache.has(key)) {
            wordDetailsCache.set(key, w);
        }
    };

    if (typeof BookManager !== 'undefined' && BookManager.bookCache) {
        Object.values(BookManager.bookCache).forEach(bookWords => {
            if (Array.isArray(bookWords)) {
                bookWords.forEach(w => {
                    if (w && w.word && !wordDetailsCache.has(w.word.toLowerCase())) {
                        wordDetailsCache.set(w.word.toLowerCase(), w);
                    }
                });
            }
            if (Array.isArray(bookWords)) bookWords.forEach(registerWordDetail);
        });
    }

    if (typeof ShiCiManager !== 'undefined') {
        if (Array.isArray(ShiCiManager.data)) {
            ShiCiManager.data.forEach(registerWordDetail);
        }
        if (ShiCiManager.bookCache && typeof ShiCiManager.bookCache === 'object') {
            Object.values(ShiCiManager.bookCache).forEach(bookWords => {
                if (Array.isArray(bookWords)) bookWords.forEach(registerWordDetail);
            });
        }
    }

    if (window.customBooks && Array.isArray(window.customBooks)) {
        window.customBooks.forEach(b => {
            if (b && Array.isArray(b.words)) b.words.forEach(registerWordDetail);
        });
    }

    try {
        const rawShici = localStorage.getItem('vocab_shici_cache');
        if (rawShici) {
            const list = JSON.parse(rawShici);
            if (Array.isArray(list)) list.forEach(registerWordDetail);
        }
        for (let i = 0; i < localStorage.length; i++) {
            const lk = localStorage.key(i);
            if (lk && lk.startsWith('vocab_shici_cache_')) {
                try {
                    const parsed = JSON.parse(localStorage.getItem(lk));
                    if (Array.isArray(parsed)) parsed.forEach(registerWordDetail);
                } catch (e) { }
            }
        }
    } catch (e) { }

    const wordsList = [];
    const phrasesList = [];
    const shiciList = [];
    const seenWords = new Set();

    // 整合已背/已复习的词条
    Object.values(ebbingRecords).forEach(rec => {
        if (!rec || !rec.word) return;
        const wordKey = rec.word.trim().toLowerCase();
        if (seenWords.has(wordKey)) return;

        const practicedTime = rec.lastPracticed || rec.updatedAt || 0;
        if (!isAll && (practicedTime < startTime || practicedTime > endTime)) {
            return;
        }

        const details = wordDetailsCache.get(wordKey) || {};
        const isChinese = Boolean(rec.isShiCi || /[\u4e00-\u9fa5]/.test(rec.word));
        const isPhrase = !isChinese && (rec.word.includes(' ') || (rec.meaning && rec.meaning.includes('词组')));

        const extracted = extractWordDetails(wordKey, details, rec.meaning);

        const item = {
            word: rec.word.trim(),
            phone: rec.phone || extracted.phone,
            pos: extracted.pos,
            meaning: extracted.meaning,
            example: extracted.example,
            sentenceEn: extracted.sentenceEn,
            sentenceZh: extracted.sentenceZh,
            phrases: extracted.phrases,
            derivatives: extracted.derivatives,
            synonyms: extracted.synonyms,
            antonyms: extracted.antonyms,
            mnemonic: extracted.mnemonic,
            source: extracted.source,
            lastPracticed: practicedTime,
            stage: rec.stage || 1,
            isShiCi: isChinese,
            isPhrase: isPhrase
        };

        seenWords.add(wordKey);

        if (isChinese) {
            shiciList.push(item);
        } else if (isPhrase) {
            phrasesList.push(item);
        } else {
            wordsList.push(item);
        }
    });

    // 整合熟词列表
    masteredList.forEach(m => {
        const wStr = (typeof m === 'string' ? m : m.word || '').trim();
        if (!wStr) return;
        const wordKey = wStr.toLowerCase();
        if (seenWords.has(wordKey)) return;

        const markedTime = (typeof m === 'object' && m.markedAt) ? m.markedAt : 0;
        if (!isAll && markedTime && (markedTime < startTime || markedTime > endTime)) {
            return;
        }

        const details = wordDetailsCache.get(wordKey) || {};
        const isChinese = Boolean((typeof m === 'object' && m.isShiCi) || /[\u4e00-\u9fa5]/.test(wStr));
        const isPhrase = !isChinese && wStr.includes(' ');

        const userMeaning = (typeof m === 'object' ? m.meaning : '') || '';
        const extracted = extractWordDetails(wordKey, details, userMeaning);

        const item = {
            word: wStr,
            phone: (typeof m === 'object' ? m.phone : '') || extracted.phone,
            pos: extracted.pos,
            meaning: extracted.meaning,
            example: extracted.example,
            sentenceEn: extracted.sentenceEn,
            sentenceZh: extracted.sentenceZh,
            phrases: extracted.phrases,
            derivatives: extracted.derivatives,
            synonyms: extracted.synonyms,
            antonyms: extracted.antonyms,
            mnemonic: extracted.mnemonic,
            source: extracted.source,
            lastPracticed: markedTime || Date.now(),
            stage: 5,
            isShiCi: isChinese,
            isPhrase: isPhrase
        };

        seenWords.add(wordKey);

        if (isChinese) {
            shiciList.push(item);
        } else if (isPhrase) {
            phrasesList.push(item);
        } else {
            wordsList.push(item);
        }
    });

    // 整合文言实词艾宾浩斯记录
    Object.values(shiciRecords).forEach(rec => {
        if (!rec || !rec.word) return;
        const wordKey = rec.word.trim().toLowerCase();
        if (seenWords.has(wordKey)) return;

        const practicedTime = rec.lastPracticed || rec.updatedAt || 0;
        if (!isAll && practicedTime && (practicedTime < startTime || practicedTime > endTime)) {
            return;
        }

        const details = wordDetailsCache.get(wordKey) || {};
        const extracted = extractWordDetails(wordKey, details, rec.meaning);

        const item = {
            word: rec.word.trim(),
            phone: rec.phone || extracted.phone,
            pos: extracted.pos,
            meaning: extracted.meaning,
            example: extracted.example,
            source: extracted.source,
            lastPracticed: practicedTime,
            stage: rec.stage || 1,
            isShiCi: true,
            isPhrase: false
        };

        seenWords.add(wordKey);
        shiciList.push(item);
    });

    // 整合实词进度库 (learnedWords / masteredWords / 词书学习进度)
    if (curShiciProg) {
        if (curShiciProg.learnedWords && typeof curShiciProg.learnedWords === 'object') {
            Object.entries(curShiciProg.learnedWords).forEach(([wStr, timeVal]) => {
                const cleanW = (wStr || '').trim();
                if (!cleanW) return;
                const wordKey = cleanW.toLowerCase();
                if (seenWords.has(wordKey)) return;

                const practicedTime = (typeof timeVal === 'number' && timeVal > 0) ? timeVal : 0;
                if (!isAll && practicedTime && (practicedTime < startTime || practicedTime > endTime)) {
                    return;
                }

                const details = wordDetailsCache.get(wordKey) || {};
                const extracted = extractWordDetails(wordKey, details, '');

                const item = {
                    word: cleanW,
                    phone: extracted.phone,
                    pos: extracted.pos,
                    meaning: extracted.meaning,
                    example: extracted.example,
                    source: extracted.source,
                    lastPracticed: practicedTime || Date.now(),
                    stage: 1,
                    isShiCi: true,
                    isPhrase: false
                };

                seenWords.add(wordKey);
                shiciList.push(item);
            });
        }

        if (curShiciProg.masteredWords && typeof curShiciProg.masteredWords === 'object') {
            Object.entries(curShiciProg.masteredWords).forEach(([wStr, timeVal]) => {
                const cleanW = (wStr || '').trim();
                if (!cleanW) return;
                const wordKey = cleanW.toLowerCase();
                if (seenWords.has(wordKey)) return;

                const practicedTime = (typeof timeVal === 'number' && timeVal > 0) ? timeVal : 0;
                if (!isAll && practicedTime && (practicedTime < startTime || practicedTime > endTime)) {
                    return;
                }

                const details = wordDetailsCache.get(wordKey) || {};
                const extracted = extractWordDetails(wordKey, details, '');

                const item = {
                    word: cleanW,
                    phone: extracted.phone,
                    pos: extracted.pos,
                    meaning: extracted.meaning,
                    example: extracted.example,
                    source: extracted.source,
                    lastPracticed: practicedTime || Date.now(),
                    stage: 5,
                    isShiCi: true,
                    isPhrase: false
                };

                seenWords.add(wordKey);
                shiciList.push(item);
            });
        }

        if (isAll && typeof curShiciProg.currentIndex === 'number' && curShiciProg.currentIndex > 0) {
            if (typeof ShiCiManager !== 'undefined' && Array.isArray(ShiCiManager.data)) {
                const count = Math.min(curShiciProg.currentIndex, ShiCiManager.data.length);
                for (let i = 0; i < count; i++) {
                    const wObj = ShiCiManager.data[i];
                    if (!wObj || !wObj.word) continue;
                    const wordKey = wObj.word.trim().toLowerCase();
                    if (seenWords.has(wordKey)) continue;

                    const details = wordDetailsCache.get(wordKey) || wObj;
                    const extracted = extractWordDetails(wordKey, details, '');

                    const item = {
                        word: wObj.word.trim(),
                        phone: extracted.phone,
                        pos: extracted.pos,
                        meaning: extracted.meaning,
                        example: extracted.example,
                        source: extracted.source,
                        lastPracticed: Date.now(),
                        stage: 1,
                        isShiCi: true,
                        isPhrase: false
                    };

                    seenWords.add(wordKey);
                    shiciList.push(item);
                }
            }
        }
    }

    // 按掌握度或字母排序
    wordsList.sort((a, b) => a.word.localeCompare(b.word));
    phrasesList.sort((a, b) => a.word.localeCompare(b.word));
    shiciList.sort((a, b) => a.word.localeCompare(b.word, 'zh-Hans-CN'));

    exportFilteredData = {
        words: wordsList,
        phrases: phrasesList,
        shici: shiciList,
        mistakes: []
    };

    // 动态更新选项卡片上的计数 Badge
    const countWordsEl = document.getElementById('export-count-words');
    const countPhrasesEl = document.getElementById('export-count-phrases');
    const countShiciEl = document.getElementById('export-count-shici');

    if (countWordsEl) countWordsEl.textContent = `${wordsList.length} 条`;
    if (countPhrasesEl) countPhrasesEl.textContent = `${phrasesList.length} 条`;
    if (countShiciEl) countShiciEl.textContent = `${shiciList.length} 条`;

    updateExportFieldAvailability();
}

/**
 * 根据当前筛选出的学习数据动态启用/禁用各分类与字段勾选项
 */
function updateExportFieldAvailability() {
    const words = exportFilteredData.words || [];
    const phrases = exportFilteredData.phrases || [];
    const shici = exportFilteredData.shici || [];
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());

    const setFieldEnabled = (id, hasData) => {
        const input = document.getElementById(id);
        if (!input) return;
        input.disabled = !hasData;
        const label = input.closest('.export-field-chk');
        if (label) {
            label.classList.toggle('is-disabled', !hasData);
            label.title = hasData ? '' : '当前学习数据中暂无此项';
        }
    };

    const setSectionEnabled = (type, hasItems) => {
        const chk = document.getElementById(`export-check-${type}`);
        const subfields = document.getElementById(`export-subfields-${type}`);
        const block = chk ? chk.closest('.export-content-block') : null;
        if (chk) chk.disabled = !hasItems;
        if (block) block.classList.toggle('is-disabled', !hasItems);
        if (subfields) {
            const active = hasItems && (!chk || chk.checked);
            subfields.style.opacity = active ? '1' : '0.45';
            subfields.style.pointerEvents = active ? 'auto' : 'none';
        }
    };

    setSectionEnabled('words', words.length > 0);
    setSectionEnabled('phrases', phrases.length > 0);
    setSectionEnabled('shici', shici.length > 0);

    setFieldEnabled('field-words-phone', words.some(w => Boolean(w.phone)));
    setFieldEnabled('field-words-pos', words.some(w => Boolean(w.pos)));
    setFieldEnabled('field-words-meaning', words.some(w => Boolean(w.meaning)));
    setFieldEnabled('field-words-sentence', words.some(w => Boolean(w.sentenceEn || w.example)));
    const hasWordPhrases = words.some(w => (Array.isArray(w.phrases) && w.phrases.length > 0) || Boolean(w.relatedPhrase)) || (!isOffline && words.length > 0);
    setFieldEnabled('field-words-example', hasWordPhrases);
    setFieldEnabled('field-words-derivatives', words.some(w => Array.isArray(w.derivatives) && w.derivatives.length > 0));
    setFieldEnabled('field-words-synonyms', words.some(w => Array.isArray(w.synonyms) && w.synonyms.length > 0));
    setFieldEnabled('field-words-antonyms', words.some(w => Array.isArray(w.antonyms) && w.antonyms.length > 0));
    setFieldEnabled('field-words-mnemonic', words.some(w => Boolean(w.mnemonic)));

    setFieldEnabled('field-phrases-meaning', phrases.some(p => Boolean(p.meaning)));

    setFieldEnabled('field-shici-meaning', shici.some(s => Boolean(s.meaning)));
    setFieldEnabled('field-shici-example', shici.some(s => Boolean(s.example)));
}

const exportPhraseCache = new Map();
const MAX_EXPORT_PHRASE_CACHE = 300;
function setExportPhraseCache(key, val) {
    if (exportPhraseCache.has(key)) exportPhraseCache.delete(key);
    else if (exportPhraseCache.size >= MAX_EXPORT_PHRASE_CACHE) {
        const oldestKey = exportPhraseCache.keys().next().value;
        exportPhraseCache.delete(oldestKey);
    }
    exportPhraseCache.set(key, val);
}

function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 为单词查找包含该词的词组：
 * 1. 优先在本地与云端词书库中查找包含该词的词组 (含空格且包含目标单词)
 * 2. 如果本地无，再使用有道词典 suggest API 查找相关词组
 */
async function findRelatedPhraseForWord(targetWord) {
    if (!targetWord) return null;
    const cleanWord = targetWord.trim();
    const wordLower = cleanWord.toLowerCase();

    if (exportPhraseCache.has(wordLower)) {
        return exportPhraseCache.get(wordLower);
    }

    let localPhrase = null;
    try {
        const wordRegex = new RegExp(`\\b${escapeRegExp(cleanWord)}\\b`, 'i');

        const scanList = (list) => {
            if (!Array.isArray(list)) return null;
            for (const item of list) {
                if (!item) continue;
                const w = (item.word || item.name || '').trim();
                if (w.includes(' ') && wordRegex.test(w) && w.toLowerCase() !== wordLower) {
                    const m = item.meaning || (item.meanings && item.meanings[0]?.meaning) || '';
                    return { phrase: w, meaning: m };
                }
            }
            return null;
        };

        if (typeof BookManager !== 'undefined') {
            if (BookManager.bookCache) {
                for (const bookWords of Object.values(BookManager.bookCache)) {
                    localPhrase = scanList(bookWords);
                    if (localPhrase) break;
                }
            }
            if (!localPhrase && Array.isArray(BookManager.availableBooks)) {
                for (const b of BookManager.availableBooks) {
                    if (b.words && Array.isArray(b.words)) {
                        localPhrase = scanList(b.words);
                        if (localPhrase) break;
                    }
                }
            }
            if (!localPhrase && Array.isArray(BookManager.dorisBooks)) {
                for (const b of BookManager.dorisBooks) {
                    if (b.words && Array.isArray(b.words)) {
                        localPhrase = scanList(b.words);
                        if (localPhrase) break;
                    }
                }
            }
        }

        if (!localPhrase && typeof window !== 'undefined' && Array.isArray(window.customBooks)) {
            for (const b of window.customBooks) {
                if (b.words && Array.isArray(b.words)) {
                    localPhrase = scanList(b.words);
                    if (localPhrase) break;
                }
            }
        }
    } catch (e) {
        console.warn('[export-data] local phrase search error', e);
    }

    if (localPhrase) {
        setExportPhraseCache(wordLower, localPhrase);
        return localPhrase;
    }

    // 2. 本地与云端词书无，使用有道词典相关词组 (在线且非离线模式)
    if (typeof isOfflineMode === 'function' && isOfflineMode()) {
        setExportPhraseCache(wordLower, null);
        return null;
    }

    try {
        const fetchFn = (typeof fetchYoudaoSuggestJsonp === 'function')
            ? fetchYoudaoSuggestJsonp
            : (window.fetchYoudaoSuggestJsonp || null);

        if (fetchFn) {
            const data = await fetchFn(cleanWord, 10);
            if (data && Array.isArray(data.entries)) {
                const wordRegex = new RegExp(`\\b${escapeRegExp(cleanWord)}\\b`, 'i');
                for (const entry of data.entries) {
                    const eText = (entry.entry || '').trim();
                    if (eText.includes(' ') && wordRegex.test(eText) && eText.toLowerCase() !== wordLower) {
                        const res = { phrase: eText, meaning: entry.explain || '' };
                        setExportPhraseCache(wordLower, res);
                        return res;
                    }
                }
            }
        }
    } catch (err) {
        console.warn('[export-data] youdao phrase search error', err);
    }

    setExportPhraseCache(wordLower, null);
    return null;
}

/**
 * 实时渲染文档排版预览 (支持 PDF, Markdown, TXT 实时渲染)
 */
async function renderExportPreview() {
    const paperEl = document.getElementById('export-preview-paper');
    if (!paperEl) return;

    const fmt = document.getElementById('export-format-select')?.value || 'pdf';
    const paperSize = document.getElementById('export-paper-size')?.value || 'a4';
    const themePreset = document.getElementById('export-theme-preset')?.value || 'blue';
    const { docTitle } = getExportTitleAndFilename();

    // 选中内容项
    const showWords = isExportCheckboxActive('export-check-words', true);
    const showPhrases = isExportCheckboxActive('export-check-phrases', true);
    const showShici = isExportCheckboxActive('export-check-shici', true);
    const showMistakes = false;

    // 字段勾选项
    const fieldWordsPhone = isExportCheckboxActive('field-words-phone', true);
    const fieldWordsPos = isExportCheckboxActive('field-words-pos', true);
    const fieldWordsMeaning = isExportCheckboxActive('field-words-meaning', true);
    const fieldWordsSentence = isExportCheckboxActive('field-words-sentence', true);
    const fieldWordsExample = isExportCheckboxActive('field-words-example', true);
    const fieldWordsDerivatives = isExportCheckboxActive('field-words-derivatives', false);
    const fieldWordsSynonyms = isExportCheckboxActive('field-words-synonyms', false);
    const fieldWordsAntonyms = isExportCheckboxActive('field-words-antonyms', false);
    const fieldWordsMnemonic = isExportCheckboxActive('field-words-mnemonic', false);

    const fieldPhrasesMeaning = isExportCheckboxActive('field-phrases-meaning', true);

    const fieldShiciMeaning = isExportCheckboxActive('field-shici-meaning', true);
    const fieldShiciExample = isExportCheckboxActive('field-shici-example', true);

    const fieldMistakesWrong = isExportCheckboxActive('field-mistakes-wrong', true);
    const fieldMistakesCorrect = isExportCheckboxActive('field-mistakes-correct', true);

    let totalSelectedItems = 0;
    if (showWords) totalSelectedItems += exportFilteredData.words.length;
    if (showPhrases) totalSelectedItems += exportFilteredData.phrases.length;
    if (showShici) totalSelectedItems += exportFilteredData.shici.length;
    if (showMistakes) totalSelectedItems += exportFilteredData.mistakes.length;

    const totalBadge = document.getElementById('export-live-total-badge');
    if (totalBadge) totalBadge.textContent = `共 ${totalSelectedItems} 项`;

    const dateRangeLabel = document.getElementById('export-selected-date-desc')?.textContent || '学习数据报告';

    // 相关词组选项勾选后，优先使用本地词条自带词组，再异步查找含有该词的词组
    if (showWords && fieldWordsExample && exportFilteredData.words.length > 0) {
        const needsLookup = exportFilteredData.words.filter(w => {
            if (Array.isArray(w.phrases) && w.phrases.length > 0) {
                if (w.relatedPhrase === undefined) {
                    w.relatedPhrase = w.phrases[0].phrase;
                    w.relatedPhraseMeaning = w.phrases[0].meaning;
                }
                return false;
            }
            return w.relatedPhrase === undefined;
        });
        if (needsLookup.length > 0) {
            await Promise.all(needsLookup.slice(0, 60).map(async (w) => {
                const p = await findRelatedPhraseForWord(w.word);
                w.relatedPhrase = p ? p.phrase : null;
                w.relatedPhraseMeaning = p ? p.meaning : null;
            }));
        }
    }

    const activeOpts = {
        showWords, showPhrases, showShici, showMistakes,
        fieldWordsPhone, fieldWordsPos, fieldWordsMeaning, fieldWordsSentence, fieldWordsExample,
        fieldWordsDerivatives, fieldWordsSynonyms, fieldWordsAntonyms, fieldWordsMnemonic,
        fieldPhrasesMeaning, fieldShiciMeaning, fieldShiciExample,
        fieldMistakesWrong, fieldMistakesCorrect, totalSelectedItems
    };

    // --- 分格式实时渲染 ---
    if (fmt === 'md') {
        renderMarkdownPreview(paperEl, docTitle, dateRangeLabel, activeOpts);
        return;
    }

    if (fmt === 'txt') {
        renderTxtPreview(paperEl, docTitle, dateRangeLabel, activeOpts);
        return;
    }

    // --- PDF 模式模拟纸张预览 ---
    paperEl.className = `export-preview-paper size-${paperSize} theme-${themePreset}`;

    // 水印栏生成 (标准模式下图标+词迹左侧，URL右侧；Toy平台下词迹+二维码居右)
    const isToy = (typeof isToyPlatform === 'function' ? isToyPlatform() : (typeof isBilibiliToy !== 'undefined' && isBilibiliToy));
    let watermarkHtml = '';

    if (isToy) {
        let toyQrBase64 = '';
        if (typeof getToyQrCodeData === 'function') {
            try {
                const qrRes = await getToyQrCodeData();
                if (qrRes && qrRes.base64) toyQrBase64 = qrRes.base64;
            } catch (e) { }
        }
        if (!toyQrBase64 && typeof window !== 'undefined' && window.getToyQrCodeData) {
            try {
                const qrRes = await window.getToyQrCodeData();
                if (qrRes && qrRes.base64) toyQrBase64 = qrRes.base64;
            } catch (e) { }
        }
        if (!toyQrBase64) {
            toyQrBase64 = FALLBACK_TOY_QR_DATA_URL;
        }
        watermarkHtml = `
            <div class="pdf-watermark-bar toy-watermark" style="border-top:none; display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:12px;">
                <span style="font-size:8.5px; color:#94a3b8; font-weight:500;">第 1 页 / 共 1 页</span>
                <div class="pdf-toy-watermark-card" style="display:inline-flex; align-items:center; gap:7px;">
                    <img src="${toyQrBase64}" alt="Toy QR" style="width:28px; height:28px; border-radius:2px; object-fit:contain; display:block; flex-shrink:0;">
                    <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
                        <span style="font-weight:800; font-size:11px; color:#1e293b; letter-spacing:0.5px;">词迹</span>
                        <span style="font-size:8.5px; color:#64748b;">让背词更有趣</span>
                    </div>
                </div>
            </div>
        `;
    } else {
        watermarkHtml = `
            <div class="pdf-watermark-bar standard-watermark" style="border-top:none; display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:12px;">
                <span style="font-size:8.5px; color:#94a3b8; font-weight:500;">第 1 页 / 共 1 页</span>
                <div style="display:flex; align-items:center; gap:6px;">
                    <img src="${APP_ICON_DATA_URL}" alt="App Icon" style="width:18px; height:18px; border-radius:3px; object-fit:contain; display:block;">
                    <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
                        <span style="font-weight:700; font-size:10px; color:#1e293b;">词迹</span>
                        <span style="font-size:8px; color:#64748b;">让背词更有趣</span>
                    </div>
                </div>
            </div>
        `;
    }

    if (totalSelectedItems === 0) {
        paperEl.innerHTML = `
            <div style="text-align:center; padding:90px 20px; color:#64748b;">
                <span class="material-symbols-rounded" style="font-size:48px; opacity:0.4;">folder_off</span>
                <h4 style="margin:12px 0 6px; font-weight:700; font-size:1.1rem; color:#334155;">所选时间段暂无匹配的学习数据</h4>
            </div>
            ${watermarkHtml}
        `;
        return;
    }

    // 头部大标题（标题居左，生成日期与时间段标签靠右对齐）
    let bodyHtml = `
        <div class="pdf-doc-header" style="display:flex; justify-content:space-between; align-items:baseline; border-bottom: 2px solid var(--paper-primary, #0061a4); padding-bottom: 12px; margin-bottom: 20px; page-break-after: avoid; break-after: avoid;">
            <h2 style="margin:0; font-size:1.45rem; font-weight:800; color:var(--paper-primary, #0061a4); letter-spacing:-0.5px;">
                ${escapeHtml(docTitle)}
            </h2>
            <div style="font-size:0.84rem; color:#64748b; font-weight:500;">
                <span>${escapeHtml(dateRangeLabel)}</span>
            </div>
        </div>
    `;

    // 1. 单词部分
    if (showWords && exportFilteredData.words.length > 0) {
        bodyHtml += `
            <div class="pdf-section" style="margin-bottom:16px;">
                <div class="pdf-section-title" style="display:flex; align-items:center; gap:6px; margin-bottom:10px; font-size:1.02rem; font-weight:700; color:var(--paper-primary, #0061a4); page-break-after:avoid; break-after:avoid;">
                    <span style="display:inline-block; width:4px; height:15px; background:var(--paper-primary, #0061a4); border-radius:2px;"></span>
                    <span>单词列表 (${exportFilteredData.words.length})</span>
                </div>
                <div class="pdf-cards-list" style="display:block;">
                    ${exportFilteredData.words.map((item, idx) => {
                        const cleanPhraseMeaning = String(item.relatedPhraseMeaning || '').replace(/^\s*[\(（](.*)[\)）]\s*$/, '$1').trim();
                        return `
                            <div class="pdf-card-item" style="background:var(--paper-card-bg, #f8fafc); border:1px solid var(--paper-card-border, #e2e8f0); border-radius:6px; padding:8px 12px; font-size:0.88rem; margin-bottom:8px; page-break-inside:avoid; break-inside:avoid; box-sizing:border-box;">
                                <div style="display:flex; align-items:baseline; gap:8px; flex-wrap:wrap;">
                                    <span style="font-weight:700; font-size:0.98rem; color:#0f172a;">${idx + 1}. ${escapeHtml(item.word)}</span>
                                    ${fieldWordsPhone && item.phone ? `<span style="font-size:0.82rem; color:#64748b; font-family:'Segoe UI', 'Lucida Sans Unicode', Arial, sans-serif;">${escapeHtml(item.phone)}</span>` : ''}
                                    ${fieldWordsPos && item.pos ? `<span style="font-size:0.75rem; font-weight:600; color:var(--paper-accent, #0284c7); background:rgba(2,132,199,0.08); padding:1px 5px; border-radius:3px;">${escapeHtml(item.pos)}</span>` : ''}
                                </div>
                                ${fieldWordsMeaning && item.meaning ? `<div style="color:#334155; margin-top:3px; line-height:1.45;">${escapeHtml(item.meaning)}</div>` : ''}
                                ${fieldWordsSentence && (item.sentenceEn || item.example) ? `
                                    <div style="color:#475569; font-size:0.82rem; margin-top:3px; padding-left:8px; border-left:2px solid #cbd5e1;">
                                        <div><strong style="color:var(--paper-primary, #0061a4); font-weight:600;">例句：</strong><span>${escapeHtml(item.sentenceEn || item.example)}</span></div>
                                        ${item.sentenceZh ? `<div style="color:#64748b; margin-top:1px;">${escapeHtml(item.sentenceZh)}</div>` : ''}
                                    </div>
                                ` : ''}
                                ${fieldWordsExample && item.relatedPhrase ? `
                                    <div style="color:#64748b; font-size:0.82rem; margin-top:3px; padding-left:8px; border-left:2px solid var(--paper-primary, #0061a4);">
                                        <div>
                                            <strong style="color:var(--paper-primary, #0061a4); font-weight:600;">相关词组：</strong>
                                            <span style="font-weight:600; color:#334155;">${escapeHtml(item.relatedPhrase)}</span>
                                            ${cleanPhraseMeaning ? `<span style="color:#64748b; margin-left:6px;">${escapeHtml(cleanPhraseMeaning)}</span>` : ''}
                                        </div>
                                    </div>
                                ` : ''}
                                ${fieldWordsDerivatives && Array.isArray(item.derivatives) && item.derivatives.length > 0 ? `<div style="color:#475569; font-size:0.8rem; margin-top:3px;"><strong style="color:var(--paper-primary, #0061a4);">派生：</strong>${escapeHtml(item.derivatives.join('； '))}</div>` : ''}
                                ${fieldWordsSynonyms && Array.isArray(item.synonyms) && item.synonyms.length > 0 ? `<div style="color:#475569; font-size:0.8rem; margin-top:2px;"><strong style="color:#0f766e;">同义：</strong>${escapeHtml(item.synonyms.join(', '))}</div>` : ''}
                                ${fieldWordsAntonyms && Array.isArray(item.antonyms) && item.antonyms.length > 0 ? `<div style="color:#475569; font-size:0.8rem; margin-top:2px;"><strong style="color:#b45309;">反义：</strong>${escapeHtml(item.antonyms.join(', '))}</div>` : ''}
                                ${fieldWordsMnemonic && item.mnemonic ? `<div style="color:#475569; font-size:0.8rem; margin-top:2px;"><strong style="color:#7c3aed;">助记：</strong>${escapeHtml(item.mnemonic)}</div>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    // 2. 词组部分
    if (showPhrases && exportFilteredData.phrases.length > 0) {
        bodyHtml += `
            <div class="pdf-section" style="margin-bottom:16px;">
                <div class="pdf-section-title" style="display:flex; align-items:center; gap:6px; margin-bottom:10px; font-size:1.02rem; font-weight:700; color:var(--paper-primary, #0061a4); page-break-after:avoid; break-after:avoid;">
                    <span style="display:inline-block; width:4px; height:15px; background:var(--paper-primary, #0061a4); border-radius:2px;"></span>
                    <span>词组与搭配 (${exportFilteredData.phrases.length})</span>
                </div>
                <div class="pdf-cards-list" style="display:block;">
                    ${exportFilteredData.phrases.map((item, idx) => {
                        return `
                            <div class="pdf-card-item" style="background:var(--paper-card-bg, #f8fafc); border:1px solid var(--paper-card-border, #e2e8f0); border-radius:6px; padding:8px 12px; font-size:0.88rem; margin-bottom:8px; page-break-inside:avoid; break-inside:avoid; box-sizing:border-box;">
                                <div style="font-weight:700; font-size:0.96rem; color:#0f172a;">${idx + 1}. ${escapeHtml(item.word)}</div>
                                ${fieldPhrasesMeaning && item.meaning ? `<div style="color:#334155; margin-top:2px;">${escapeHtml(item.meaning)}</div>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    // 3. 实词部分 (使用页面统一字体，不使用 serif)
    if (showShici && exportFilteredData.shici.length > 0) {
        bodyHtml += `
            <div class="pdf-section" style="margin-bottom:16px;">
                <div class="pdf-section-title" style="display:flex; align-items:center; gap:6px; margin-bottom:10px; font-size:1.02rem; font-weight:700; color:var(--paper-primary, #0061a4); page-break-after:avoid; break-after:avoid;">
                    <span style="display:inline-block; width:4px; height:15px; background:var(--paper-primary, #0061a4); border-radius:2px;"></span>
                    <span>文言实词 (${exportFilteredData.shici.length})</span>
                </div>
                <div class="pdf-cards-list" style="display:block;">
                    ${exportFilteredData.shici.map((item, idx) => {
                        return `
                            <div class="pdf-card-item" style="background:var(--paper-card-bg, #f8fafc); border:1px solid var(--paper-card-border, #e2e8f0); border-radius:6px; padding:9px 12px; font-size:0.88rem; margin-bottom:8px; page-break-inside:avoid; break-inside:avoid; box-sizing:border-box;">
                                <div style="display:flex; align-items:baseline; gap:8px;">
                                    <span style="font-weight:700; font-size:1.02rem; color:var(--paper-primary, #0061a4);">${idx + 1}. ${escapeHtml(item.word)}</span>
                                    ${item.phone ? `<span style="font-size:0.82rem; color:#64748b;">[${escapeHtml(item.phone)}]</span>` : ''}
                                </div>
                                ${fieldShiciMeaning && item.meaning ? `<div style="color:#334155; margin-top:3px; line-height:1.45;"><strong>释义：</strong>${escapeHtml(item.meaning)}</div>` : ''}
                                ${fieldShiciExample && item.example ? `<div style="color:#475569; font-size:0.84rem; margin-top:4px; padding:4px 8px; background:rgba(0,0,0,0.02); border-radius:4px;">“${escapeHtml(item.example)}” ${item.source ? `<span style="color:#94a3b8; font-size:0.78rem;">   —${escapeHtml(item.source)}</span>` : ''}</div>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    // 4. 错题部分
    if (showMistakes && exportFilteredData.mistakes.length > 0) {
        bodyHtml += `
            <div class="pdf-section" style="margin-bottom:16px;">
                <div class="pdf-section-title" style="display:flex; align-items:center; gap:6px; margin-bottom:10px; font-size:1.02rem; font-weight:700; color:#ba1a1a; page-break-after:avoid; break-after:avoid;">
                    <span style="display:inline-block; width:4px; height:15px; background:#ba1a1a; border-radius:2px;"></span>
                    <span>错题归纳 (${exportFilteredData.mistakes.length})</span>
                </div>
                <div class="pdf-cards-list" style="display:block;">
                    ${exportFilteredData.mistakes.map((item, idx) => {
                        return `
                            <div class="pdf-card-item" style="background:var(--paper-card-bg, #f8fafc); border:1px solid var(--paper-card-border, #e2e8f0); border-left:3px solid #ba1a1a; border-radius:6px; padding:8px 12px; font-size:0.88rem; margin-bottom:8px; page-break-inside:avoid; break-inside:avoid; box-sizing:border-box;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <span style="font-weight:700; font-size:0.96rem; color:#0f172a; flex:1; min-width:0; word-break:break-word;">${idx + 1}. ${escapeHtml(item.word)}</span>
                                    <span style="font-size:0.75rem; color:#ba1a1a; font-weight:600; background:rgba(239,68,68,0.08); padding:2px 8px; border-radius:9999px; white-space:nowrap; flex-shrink:0;">错 ${item.count} 次</span>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px; margin-top:4px;">
                                    <div style="font-size:0.82rem; color:#15803d;"><strong style="font-weight:600;">正确答案：</strong>${escapeHtml(item.correctAnswer || item.meaning || '---')}</div>
                                    ${fieldShiciExample && item.example ? `
                                        <div style="color:#475569; font-size:0.82rem; margin-top:3px; padding:4px 8px; background:rgba(0,0,0,0.02); border-radius:4px;">
                                            “${escapeHtml(item.example)}” ${item.source ? `<span style="color:#94a3b8; font-size:0.78rem;">   —${escapeHtml(item.source)}</span>` : ''}
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    bodyHtml += watermarkHtml;
    paperEl.innerHTML = bodyHtml;
}

/**
 * 渲染 Markdown 实时预览
 */
function renderMarkdownPreview(paperEl, docTitle, dateRangeLabel, opts) {
    paperEl.className = 'export-markdown-preview';
    const mdText = generateMarkdownExportContent(docTitle, dateRangeLabel, opts);

    let html = `
        <div style="border-bottom: 2px solid var(--md-sys-color-primary, #0061a4); padding-bottom: 12px; margin-bottom: 18px;">
            <h1 style="margin:0 0 6px; font-size:1.45rem; font-weight:800; color:var(--md-sys-color-primary, #0061a4);">${escapeHtml(docTitle)}</h1>
            <div style="font-size:0.84rem; color:#64748b; margin-top:4px; padding:6px 10px; background:#f8fafc; border-left:3px solid #cbd5e1; border-radius:3px;">
                ${escapeHtml(dateRangeLabel)}
            </div>
        </div>
    `;

    if (opts.totalSelectedItems === 0) {
        html += `<div style="text-align:center; padding:60px 20px; color:#64748b;">所选时间段暂无学习记录</div>`;
        paperEl.innerHTML = html;
        return;
    }

    if (opts.showWords && exportFilteredData.words.length > 0) {
        html += `<h2 style="font-size:1.1rem; color:#0f172a; border-bottom:1px solid #e2e8f0; padding-bottom:6px; margin:20px 0 12px;">## 单词列表 (${exportFilteredData.words.length})</h2><div style="display:flex; flex-direction:column; gap:8px;">`;
        exportFilteredData.words.forEach((w, i) => {
            const cleanM = (w.relatedPhraseMeaning || '').replace(/^\s*[\(（](.*)[\)）]\s*$/, '$1').trim();
            html += `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:8px 12px; font-size:0.88rem;">`;
            html += `<div><strong>${i + 1}. ${escapeHtml(w.word)}</strong> ${opts.fieldWordsPhone && w.phone ? `<span style="font-family:'Segoe UI', 'Lucida Sans Unicode', Arial, sans-serif; color:#64748b; font-size:0.82rem; margin-left:4px;">${escapeHtml(w.phone)}</span>` : ''} ${opts.fieldWordsPos && w.pos ? `<em>${escapeHtml(w.pos)}</em>` : ''}</div>`;
            if (opts.fieldWordsMeaning && w.meaning) html += `<div style="color:#334155; margin-top:2px;">• 释义：${escapeHtml(w.meaning)}</div>`;
            if (opts.fieldWordsSentence && (w.sentenceEn || w.example)) {
                html += `<div style="color:#475569; margin-top:2px; font-size:0.82rem;">• 例句：${escapeHtml(w.sentenceEn || w.example)}${w.sentenceZh ? ` <span style="color:#64748b;">(${escapeHtml(w.sentenceZh)})</span>` : ''}</div>`;
            }
            if (opts.fieldWordsExample && w.relatedPhrase) {
                html += `<div style="color:#0061a4; margin-top:2px; font-size:0.82rem;">• 相关词组：<strong>${escapeHtml(w.relatedPhrase)}</strong>${cleanM ? ` <span style="color:#64748b;">${escapeHtml(cleanM)}</span>` : ''}</div>`;
            }
            if (opts.fieldWordsDerivatives && Array.isArray(w.derivatives) && w.derivatives.length > 0) {
                html += `<div style="color:#475569; margin-top:2px; font-size:0.8rem;">• 派生：${escapeHtml(w.derivatives.join('； '))}</div>`;
            }
            if (opts.fieldWordsSynonyms && Array.isArray(w.synonyms) && w.synonyms.length > 0) {
                html += `<div style="color:#0f766e; margin-top:2px; font-size:0.8rem;">• 同义：${escapeHtml(w.synonyms.join(', '))}</div>`;
            }
            if (opts.fieldWordsAntonyms && Array.isArray(w.antonyms) && w.antonyms.length > 0) {
                html += `<div style="color:#b45309; margin-top:2px; font-size:0.8rem;">• 反义：${escapeHtml(w.antonyms.join(', '))}</div>`;
            }
            if (opts.fieldWordsMnemonic && w.mnemonic) {
                html += `<div style="color:#7c3aed; margin-top:2px; font-size:0.8rem;">• 助记：${escapeHtml(w.mnemonic)}</div>`;
            }
            html += `</div>`;
        });
        html += `</div>`;
    }

    if (opts.showPhrases && exportFilteredData.phrases.length > 0) {
        html += `<h2 style="font-size:1.1rem; color:#0f172a; border-bottom:1px solid #e2e8f0; padding-bottom:6px; margin:24px 0 12px;">## 词组列表 (${exportFilteredData.phrases.length})</h2><div style="display:flex; flex-direction:column; gap:8px;">`;
        exportFilteredData.phrases.forEach((p, i) => {
            html += `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:8px 12px; font-size:0.88rem;"><strong>${i + 1}. ${escapeHtml(p.word)}</strong>：${escapeHtml(p.meaning)}</div>`;
        });
        html += `</div>`;
    }

    if (opts.showShici && exportFilteredData.shici.length > 0) {
        html += `<h2 style="font-size:1.1rem; color:#0f172a; border-bottom:1px solid #e2e8f0; padding-bottom:6px; margin:24px 0 12px;">## 文言实词 (${exportFilteredData.shici.length})</h2><div style="display:flex; flex-direction:column; gap:8px;">`;
        exportFilteredData.shici.forEach((s, i) => {
            html += `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:8px 12px; font-size:0.88rem;">`;
            html += `<div><strong>${i + 1}. ${escapeHtml(s.word)}</strong> ${s.phone ? `[${escapeHtml(s.phone)}]` : ''}</div>`;
            if (opts.fieldShiciMeaning && s.meaning) html += `<div style="color:#334155; margin-top:2px;">• 释义：${escapeHtml(s.meaning)}</div>`;
            if (opts.fieldShiciExample && s.example) html += `<div style="color:#64748b; margin-top:2px; font-size:0.82rem;">• 出处：“${escapeHtml(s.example)}” ${s.source ? `—— ${escapeHtml(s.source)}` : ''}</div>`;
            html += `</div>`;
        });
        html += `</div>`;
    }

    if (opts.showMistakes && exportFilteredData.mistakes.length > 0) {
        html += `<h2 style="font-size:1.1rem; color:#ba1a1a; border-bottom:1px solid #fed7aa; padding-bottom:6px; margin:24px 0 12px;">## 错题汇总 (${exportFilteredData.mistakes.length})</h2><div style="display:flex; flex-direction:column; gap:8px;">`;
        exportFilteredData.mistakes.forEach((m, i) => {
            html += `<div style="background:#fef2f2; border:1px solid #fecaca; border-radius:6px; padding:8px 12px; font-size:0.88rem;">`;
            html += `<div style="display:flex; justify-content:space-between;"><strong>${i + 1}. ${escapeHtml(m.word)}</strong> <span style="color:#ba1a1a; font-size:0.78rem;">错 ${m.count} 次</span></div>`;
            html += `<div style="color:#15803d; font-size:0.82rem; margin-top:2px;">• 正确搭配：${escapeHtml(m.correctAnswer || m.meaning || '---')}</div>`;
            if (opts.fieldShiciExample && m.example) {
                html += `<div style="color:#64748b; font-size:0.82rem; margin-top:2px;">• 出处：“${escapeHtml(m.example)}” ${m.source ? `—— ${escapeHtml(m.source)}` : ''}</div>`;
            }
            html += `</div>`;
        });
        html += `</div>`;
    }

    paperEl.innerHTML = html;
}

/**
 * 渲染纯文本 TXT 实时预览
 */
function renderTxtPreview(paperEl, docTitle, dateRangeLabel, opts) {
    paperEl.className = 'export-txt-preview';
    const txt = generateTxtExportContent(docTitle, dateRangeLabel, opts);
    paperEl.innerHTML = `<pre style="font-family:inherit; margin:0; line-height:1.55; white-space:pre-wrap; word-break:break-word;">${escapeHtml(txt)}</pre>`;
}

/**
 * 生成 Markdown 字符串
 */
function generateMarkdownExportContent(docTitle, dateRangeLabel, opts) {
    const showWords = opts ? opts.showWords : isExportCheckboxActive('export-check-words', true);
    const showPhrases = opts ? opts.showPhrases : isExportCheckboxActive('export-check-phrases', true);
    const showShici = opts ? opts.showShici : isExportCheckboxActive('export-check-shici', true);
    const showMistakes = opts ? opts.showMistakes : false;

    const fieldWordsPhone = opts ? opts.fieldWordsPhone : isExportCheckboxActive('field-words-phone', true);
    const fieldWordsPos = opts ? opts.fieldWordsPos : isExportCheckboxActive('field-words-pos', true);
    const fieldWordsMeaning = opts ? opts.fieldWordsMeaning : isExportCheckboxActive('field-words-meaning', true);
    const fieldWordsSentence = opts ? opts.fieldWordsSentence : isExportCheckboxActive('field-words-sentence', true);
    const fieldWordsExample = opts ? opts.fieldWordsExample : isExportCheckboxActive('field-words-example', true);
    const fieldWordsDerivatives = opts ? opts.fieldWordsDerivatives : isExportCheckboxActive('field-words-derivatives', false);
    const fieldWordsSynonyms = opts ? opts.fieldWordsSynonyms : isExportCheckboxActive('field-words-synonyms', false);
    const fieldWordsAntonyms = opts ? opts.fieldWordsAntonyms : isExportCheckboxActive('field-words-antonyms', false);
    const fieldWordsMnemonic = opts ? opts.fieldWordsMnemonic : isExportCheckboxActive('field-words-mnemonic', false);

    const fieldPhrasesMeaning = opts ? opts.fieldPhrasesMeaning : isExportCheckboxActive('field-phrases-meaning', true);

    const fieldShiciMeaning = opts ? opts.fieldShiciMeaning : isExportCheckboxActive('field-shici-meaning', true);
    const fieldShiciExample = opts ? opts.fieldShiciExample : isExportCheckboxActive('field-shici-example', true);

    let md = docTitle ? `# ${docTitle}\n\n` : '';
    md += `> 范围：${dateRangeLabel}\n\n`;

    if (showWords && exportFilteredData.words.length > 0) {
        md += `## 单词列表 (${exportFilteredData.words.length})\n\n`;
        exportFilteredData.words.forEach((w, i) => {
            const cleanM = (w.relatedPhraseMeaning || '').replace(/^\s*[\(（](.*)[\)）]\s*$/, '$1').trim();
            md += `${i + 1}. **${w.word}** ${fieldWordsPhone && w.phone ? `\`${w.phone}\`` : ''} ${fieldWordsPos && w.pos ? `*${w.pos}*` : ''}\n`;
            if (fieldWordsMeaning && w.meaning) md += `   - 释义：${w.meaning}\n`;
            if (fieldWordsSentence && (w.sentenceEn || w.example)) {
                md += `   - 例句：${w.sentenceEn || w.example}${w.sentenceZh ? `（${w.sentenceZh}）` : ''}\n`;
            }
            if (fieldWordsExample && w.relatedPhrase) {
                md += `   - 相关词组：**${w.relatedPhrase}**${cleanM ? ` ${cleanM}` : ''}\n`;
            }
            if (fieldWordsDerivatives && Array.isArray(w.derivatives) && w.derivatives.length > 0) {
                md += `   - 派生：${w.derivatives.join('； ')}\n`;
            }
            if (fieldWordsSynonyms && Array.isArray(w.synonyms) && w.synonyms.length > 0) {
                md += `   - 同义：${w.synonyms.join(', ')}\n`;
            }
            if (fieldWordsAntonyms && Array.isArray(w.antonyms) && w.antonyms.length > 0) {
                md += `   - 反义：${w.antonyms.join(', ')}\n`;
            }
            if (fieldWordsMnemonic && w.mnemonic) {
                md += `   - 助记：${w.mnemonic}\n`;
            }
        });
        md += `\n`;
    }

    if (showPhrases && exportFilteredData.phrases.length > 0) {
        md += `## 词组列表 (${exportFilteredData.phrases.length})\n\n`;
        exportFilteredData.phrases.forEach((p, i) => {
            md += `${i + 1}. **${p.word}**${fieldPhrasesMeaning && p.meaning ? `：${p.meaning}` : ''}\n`;
        });
        md += `\n`;
    }

    if (showShici && exportFilteredData.shici.length > 0) {
        md += `## 文言实词 (${exportFilteredData.shici.length})\n\n`;
        exportFilteredData.shici.forEach((s, i) => {
            md += `${i + 1}. **${s.word}** ${s.phone ? `[${s.phone}]` : ''}\n`;
            if (fieldShiciMeaning && s.meaning) md += `   - 释义：${s.meaning}\n`;
            if (fieldShiciExample && s.example) md += `   - 出处：“${s.example}” ${s.source ? `—— ${s.source}` : ''}\n`;
        });
        md += `\n`;
    }

    if (showMistakes && exportFilteredData.mistakes.length > 0) {
        md += `## 错题汇总 (${exportFilteredData.mistakes.length})\n\n`;
        exportFilteredData.mistakes.forEach((m, i) => {
            md += `${i + 1}. **${m.word}** (错 ${m.count} 次)\n`;
            md += `   - 正确搭配：${m.correctAnswer || m.meaning || '---'}\n`;
            if (fieldShiciExample && m.example) {
                md += `   - 出处：“${m.example}” ${m.source ? `—— ${m.source}` : ''}\n`;
            }
        });
        md += `\n`;
    }

    return md;
}

/**
 * 生成纯文本 TXT 字符串
 */
function generateTxtExportContent(docTitle, dateRangeLabel, opts) {
    const showWords = opts ? opts.showWords : isExportCheckboxActive('export-check-words', true);
    const showPhrases = opts ? opts.showPhrases : isExportCheckboxActive('export-check-phrases', true);
    const showShici = opts ? opts.showShici : isExportCheckboxActive('export-check-shici', true);
    const showMistakes = opts ? opts.showMistakes : false;

    const fieldWordsPhone = opts ? opts.fieldWordsPhone : isExportCheckboxActive('field-words-phone', true);
    const fieldWordsPos = opts ? opts.fieldWordsPos : isExportCheckboxActive('field-words-pos', true);
    const fieldWordsMeaning = opts ? opts.fieldWordsMeaning : isExportCheckboxActive('field-words-meaning', true);
    const fieldWordsSentence = opts ? opts.fieldWordsSentence : isExportCheckboxActive('field-words-sentence', true);
    const fieldWordsExample = opts ? opts.fieldWordsExample : isExportCheckboxActive('field-words-example', true);
    const fieldWordsDerivatives = opts ? opts.fieldWordsDerivatives : isExportCheckboxActive('field-words-derivatives', false);
    const fieldWordsSynonyms = opts ? opts.fieldWordsSynonyms : isExportCheckboxActive('field-words-synonyms', false);
    const fieldWordsAntonyms = opts ? opts.fieldWordsAntonyms : isExportCheckboxActive('field-words-antonyms', false);
    const fieldWordsMnemonic = opts ? opts.fieldWordsMnemonic : isExportCheckboxActive('field-words-mnemonic', false);

    const fieldPhrasesMeaning = opts ? opts.fieldPhrasesMeaning : isExportCheckboxActive('field-phrases-meaning', true);

    const fieldShiciMeaning = opts ? opts.fieldShiciMeaning : isExportCheckboxActive('field-shici-meaning', true);
    const fieldShiciExample = opts ? opts.fieldShiciExample : isExportCheckboxActive('field-shici-example', true);

    let txt = `============================================================\n`;
    if (docTitle) txt += `${docTitle}\n`;
    txt += `范围：${dateRangeLabel}\n`;
    txt += `============================================================\n\n`;

    if (showWords && exportFilteredData.words.length > 0) {
        txt += `[ 单词列表 ] (共 ${exportFilteredData.words.length} 条)\n`;
        txt += `------------------------------------------------------------\n`;
        exportFilteredData.words.forEach((w, i) => {
            const cleanM = (w.relatedPhraseMeaning || '').replace(/^\s*[\(（](.*)[\)）]\s*$/, '$1').trim();
            txt += `${i + 1}. ${w.word} ${fieldWordsPhone && w.phone ? `[${w.phone}]` : ''} ${fieldWordsPos && w.pos ? `[${w.pos}]` : ''}\n`;
            if (fieldWordsMeaning && w.meaning) txt += `   释义: ${w.meaning}\n`;
            if (fieldWordsSentence && (w.sentenceEn || w.example)) {
                txt += `   例句: ${w.sentenceEn || w.example}${w.sentenceZh ? ` (${w.sentenceZh})` : ''}\n`;
            }
            if (fieldWordsExample && w.relatedPhrase) {
                txt += `   相关词组: ${w.relatedPhrase}${cleanM ? ` ${cleanM}` : ''}\n`;
            }
            if (fieldWordsDerivatives && Array.isArray(w.derivatives) && w.derivatives.length > 0) {
                txt += `   派生: ${w.derivatives.join('； ')}\n`;
            }
            if (fieldWordsSynonyms && Array.isArray(w.synonyms) && w.synonyms.length > 0) {
                txt += `   同义: ${w.synonyms.join(', ')}\n`;
            }
            if (fieldWordsAntonyms && Array.isArray(w.antonyms) && w.antonyms.length > 0) {
                txt += `   反义: ${w.antonyms.join(', ')}\n`;
            }
            if (fieldWordsMnemonic && w.mnemonic) {
                txt += `   助记: ${w.mnemonic}\n`;
            }
        });
        txt += `\n`;
    }

    if (showPhrases && exportFilteredData.phrases.length > 0) {
        txt += `[ 词组列表 ] (共 ${exportFilteredData.phrases.length} 条)\n`;
        txt += `------------------------------------------------------------\n`;
        exportFilteredData.phrases.forEach((p, i) => {
            txt += `${i + 1}. ${p.word}${fieldPhrasesMeaning && p.meaning ? ` : ${p.meaning}` : ''}\n`;
        });
        txt += `\n`;
    }

    if (showShici && exportFilteredData.shici.length > 0) {
        txt += `[ 文言实词 ] (共 ${exportFilteredData.shici.length} 条)\n`;
        txt += `------------------------------------------------------------\n`;
        exportFilteredData.shici.forEach((s, i) => {
            txt += `${i + 1}. ${s.word} ${s.phone ? `[${s.phone}]` : ''}\n`;
            if (fieldShiciMeaning && s.meaning) txt += `   释义: ${s.meaning}\n`;
            if (fieldShiciExample && s.example) txt += `   出处: “${s.example}” ${s.source ? `—— ${s.source}` : ''}\n`;
        });
        txt += `\n`;
    }

    if (showMistakes && exportFilteredData.mistakes.length > 0) {
        txt += `[ 错题汇总 ] (共 ${exportFilteredData.mistakes.length} 条)\n`;
        txt += `------------------------------------------------------------\n`;
        exportFilteredData.mistakes.forEach((m, i) => {
            txt += `${i + 1}. ${m.word} (错 ${m.count} 次)\n`;
            txt += `   正确搭配: ${m.correctAnswer || m.meaning || '---'}\n`;
            if (fieldShiciExample && m.example) {
                txt += `   出处: “${m.example}” ${m.source ? `—— ${m.source}` : ''}\n`;
            }
        });
        txt += `\n`;
    }

    return txt;
}

function escapePdfHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * 客户端流式动态分页排版核心引擎 (严格计算卡片高度，超出即自动分页，确保不切断卡片，绝不落单标题)
 */
function buildPaginatedPdfDOM(mountPoint, data, config) {
    const {
        docTitle = '学习数据',
        dateRangeLabel = '今天',
        paperSize = 'a4',
        themePreset = 'blue',
        isToy = false,
        toyQrBase64 = '',
        showWords = true,
        showPhrases = true,
        showShici = true,
        showMistakes = true,
        fieldWordsPhone = true,
        fieldWordsPos = true,
        fieldWordsMeaning = true,
        fieldWordsSentence = true,
        fieldWordsExample = true,
        fieldWordsDerivatives = false,
        fieldWordsSynonyms = false,
        fieldWordsAntonyms = false,
        fieldWordsMnemonic = false,
        fieldPhrasesMeaning = true,
        fieldShiciMeaning = true,
        fieldShiciExample = true,
        fieldMistakesWrong = true,
        fieldMistakesCorrect = true
    } = config;

    const paperDimensions = {
        'a4': { width: '210mm', height: '297mm' },
        'a5': { width: '148mm', height: '210mm' },
        'b5': { width: '176mm', height: '250mm' },
        'letter': { width: '216mm', height: '279mm' }
    };

    const themeColors = {
        'blue': { primary: '#0061a4', accent: '#0284c7', cardBg: '#f8fafc', cardBorder: '#e2e8f0' },
        'minimal': { primary: '#0f172a', accent: '#334155', cardBg: '#ffffff', cardBorder: '#cbd5e1' },
        'green': { primary: '#0f766e', accent: '#059669', cardBg: '#f0fdf4', cardBorder: '#bbf7d0' },
        'warm': { primary: '#9a3412', accent: '#ea580c', cardBg: '#fffbeb', cardBorder: '#fed7aa' }
    };

    const dim = paperDimensions[paperSize] || paperDimensions['a4'];
    const theme = themeColors[themePreset] || themeColors['blue'];

    const root = document.createElement('div');
    root.className = 'export-pdf-render-root';
    root.style.cssText = 'background: #ffffff;';
    mountPoint.appendChild(root);

    const watermarkRightHtml = isToy ? `
        <div class="pdf-toy-watermark-card" style="display:inline-flex; align-items:center; gap:6px;">
            <img src="${toyQrBase64 || FALLBACK_TOY_QR_DATA_URL}" alt="Toy QR" style="width:24px; height:24px; border-radius:2px; object-fit:contain; display:block; flex-shrink:0;">
            <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
                <span style="font-weight:800; font-size:10px; color:#1e293b;">词迹</span>
                <span style="font-size:8px; color:#64748b;">让背词更有趣</span>
            </div>
        </div>
    ` : `
        <div style="display:flex; align-items:center; gap:6px;">
            <img src="${APP_ICON_DATA_URL}" alt="App Icon" style="width:18px; height:18px; border-radius:3px; object-fit:contain; display:block;">
            <div style="display:flex; flex-direction:column; line-height:1.2; text-align:left;">
                <span style="font-weight:700; font-size:10px; color:#1e293b;">词迹</span>
                <span style="font-size:8px; color:#64748b;">让背词更有趣</span>
            </div>
        </div>
    `;

    let currentPageEl = null;
    let currentContentEl = null;
    let currentFooterEl = null;
    let pageCount = 0;

    function createNewPage() {
        pageCount++;
        const page = document.createElement('div');
        page.className = `pdf-page-container theme-${themePreset}`;
        page.style.cssText = `
            width: ${dim.width};
            height: ${dim.height};
            max-height: ${dim.height};
            padding: 13mm 15mm 10mm 15mm;
            box-sizing: border-box;
            background: #ffffff;
            color: #1e293b;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow: hidden;
            position: relative;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            line-height: 1.5;
            page-break-after: always;
            break-after: page;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
            font-feature-settings: "kern" 1;
        `;
        page.innerHTML = `
            <div class="pdf-page-content" style="flex:1 1 auto; display:flex; flex-direction:column; min-height:0;"></div>
            <div class="pdf-page-footer" style="flex:0 0 auto; height:24px; display:flex; align-items:center; justify-content:space-between; margin-top:6px; box-sizing:border-box;">
                <span class="pdf-page-num-label" style="font-size:8.5px; color:#94a3b8; font-weight:500;">第 ${pageCount} 页</span>
                ${watermarkRightHtml}
            </div>
        `;
        root.appendChild(page);
        currentPageEl = page;
        currentContentEl = page.querySelector('.pdf-page-content');
        currentFooterEl = page.querySelector('.pdf-page-footer');
        return currentContentEl;
    }

    // Page 1 初始化与顶部大标题
    createNewPage();
    const docHeader = document.createElement('div');
    docHeader.className = 'pdf-doc-header';
    docHeader.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        border-bottom: 2px solid ${theme.primary};
        padding-bottom: 12px;
        margin-bottom: 16px;
        flex-shrink: 0;
    `;
    docHeader.innerHTML = `
        <h2 style="margin:0; font-size:1.45rem; font-weight:800; color:${theme.primary}; letter-spacing:-0.5px;">
            ${escapePdfHtml(docTitle)}
        </h2>
        <div style="font-size:0.84rem; color:#64748b; font-weight:500;">
            <span>${escapePdfHtml(dateRangeLabel)}</span>
        </div>
    `;
    currentContentEl.appendChild(docHeader);

    function isOverflowing(element) {
        const elRect = element.getBoundingClientRect();
        const footerRect = currentFooterEl.getBoundingClientRect();
        return (elRect.bottom > footerRect.top - 8);
    }

    function addSection(title, count, titleColor, cardElements) {
        if (!cardElements || cardElements.length === 0) return;

        function createTitleEl() {
            const t = document.createElement('div');
            t.className = 'pdf-section-title';
            t.style.cssText = `
                display: flex;
                align-items: center;
                gap: 6px;
                margin-top: 6px;
                margin-bottom: 10px;
                font-size: 1.02rem;
                font-weight: 700;
                color: ${titleColor};
                flex-shrink: 0;
            `;
            t.innerHTML = `
                <span style="display:inline-block; width:4px; height:15px; background:${titleColor}; border-radius:2px;"></span>
                <span>${escapePdfHtml(title)} (${count})</span>
            `;
            return t;
        }

        let titleEl = createTitleEl();
        currentContentEl.appendChild(titleEl);

        const firstCard = cardElements[0];
        currentContentEl.appendChild(firstCard);

        // 检测标题与第一张卡片整体是否溢出（若溢出且当前页已有其他内容，则整体移至新页，杜绝标题落单）
        if ((isOverflowing(firstCard) || isOverflowing(titleEl)) && currentContentEl.childElementCount > 2) {
            currentContentEl.removeChild(firstCard);
            currentContentEl.removeChild(titleEl);
            createNewPage();
            titleEl = createTitleEl();
            currentContentEl.appendChild(titleEl);
            currentContentEl.appendChild(firstCard);
        }

        // 其余卡片依次加入，溢出时自动创建新页
        for (let i = 1; i < cardElements.length; i++) {
            const card = cardElements[i];
            currentContentEl.appendChild(card);
            if (isOverflowing(card) && currentContentEl.childElementCount > 1) {
                currentContentEl.removeChild(card);
                createNewPage();
                currentContentEl.appendChild(card);
            }
        }
    }

    // 1. 单词列表卡片构建
    if (showWords && data.words && data.words.length > 0) {
        const wordCards = data.words.map((item, idx) => {
            const cleanPhraseMeaning = String(item.relatedPhraseMeaning || '').replace(/^\s*[\(（](.*)[\)）]\s*$/, '$1').trim();
            const card = document.createElement('div');
            card.className = 'pdf-card-item';
            card.style.cssText = `
                background: ${theme.cardBg};
                border: 1px solid ${theme.cardBorder};
                border-radius: 6px;
                padding: 8px 12px;
                font-size: 0.88rem;
                margin-bottom: 8px;
                box-sizing: border-box;
                flex-shrink: 0;
            `;
            card.innerHTML = `
                <div style="display:flex; align-items:baseline; gap:8px; flex-wrap:wrap;">
                    <span style="font-weight:700; font-size:0.98rem; color:#0f172a;">${idx + 1}. ${escapePdfHtml(item.word)}</span>
                    ${fieldWordsPhone && item.phone ? `<span style="font-size:0.82rem; color:#64748b; font-family:'Segoe UI', Arial, sans-serif;">${escapePdfHtml(item.phone)}</span>` : ''}
                    ${fieldWordsPos && item.pos ? `<span style="font-size:0.75rem; font-weight:600; color:${theme.accent}; background:rgba(2,132,199,0.08); padding:1px 5px; border-radius:3px;">${escapePdfHtml(item.pos)}</span>` : ''}
                </div>
                ${fieldWordsMeaning && item.meaning ? `<div style="color:#334155; margin-top:3px; line-height:1.45;">${escapePdfHtml(item.meaning)}</div>` : ''}
                ${fieldWordsSentence && (item.sentenceEn || item.example) ? `
                    <div style="color:#475569; font-size:0.82rem; margin-top:3px; padding-left:8px; border-left:2px solid #cbd5e1;">
                        <div><strong style="color:${theme.primary}; font-weight:600;">例句：</strong><span>${escapePdfHtml(item.sentenceEn || item.example)}</span></div>
                        ${item.sentenceZh ? `<div style="color:#64748b; margin-top:1px;">${escapePdfHtml(item.sentenceZh)}</div>` : ''}
                    </div>
                ` : ''}
                ${fieldWordsExample && item.relatedPhrase ? `
                    <div style="color:#64748b; font-size:0.82rem; margin-top:3px; padding-left:8px; border-left:2px solid ${theme.primary};">
                        <div>
                            <strong style="color:${theme.primary}; font-weight:600;">相关词组：</strong>
                            <span style="font-weight:600; color:#334155;">${escapePdfHtml(item.relatedPhrase)}</span>
                            ${cleanPhraseMeaning ? `<span style="color:#64748b; margin-left:6px;">${escapePdfHtml(cleanPhraseMeaning)}</span>` : ''}
                        </div>
                    </div>
                ` : ''}
                ${fieldWordsDerivatives && Array.isArray(item.derivatives) && item.derivatives.length > 0 ? `<div style="color:#475569; font-size:0.8rem; margin-top:3px;"><strong style="color:${theme.primary};">派生：</strong>${escapePdfHtml(item.derivatives.join('； '))}</div>` : ''}
                ${fieldWordsSynonyms && Array.isArray(item.synonyms) && item.synonyms.length > 0 ? `<div style="color:#475569; font-size:0.8rem; margin-top:2px;"><strong style="color:#0f766e;">同义：</strong>${escapePdfHtml(item.synonyms.join(', '))}</div>` : ''}
                ${fieldWordsAntonyms && Array.isArray(item.antonyms) && item.antonyms.length > 0 ? `<div style="color:#475569; font-size:0.8rem; margin-top:2px;"><strong style="color:#b45309;">反义：</strong>${escapePdfHtml(item.antonyms.join(', '))}</div>` : ''}
                ${fieldWordsMnemonic && item.mnemonic ? `<div style="color:#475569; font-size:0.8rem; margin-top:2px;"><strong style="color:#7c3aed;">助记：</strong>${escapePdfHtml(item.mnemonic)}</div>` : ''}
            `;
            return card;
        });
        addSection('单词列表', data.words.length, theme.primary, wordCards);
    }

    // 2. 词组与搭配卡片构建
    if (showPhrases && data.phrases && data.phrases.length > 0) {
        const phraseCards = data.phrases.map((item, idx) => {
            const card = document.createElement('div');
            card.className = 'pdf-card-item';
            card.style.cssText = `
                background: ${theme.cardBg};
                border: 1px solid ${theme.cardBorder};
                border-radius: 6px;
                padding: 8px 12px;
                font-size: 0.88rem;
                margin-bottom: 8px;
                box-sizing: border-box;
                flex-shrink: 0;
            `;
            card.innerHTML = `
                <div style="font-weight:700; font-size:0.96rem; color:#0f172a;">${idx + 1}. ${escapePdfHtml(item.word)}</div>
                ${fieldPhrasesMeaning && item.meaning ? `<div style="color:#334155; margin-top:2px;">${escapePdfHtml(item.meaning)}</div>` : ''}
            `;
            return card;
        });
        addSection('词组与搭配', data.phrases.length, theme.primary, phraseCards);
    }

    // 3. 文言实词卡片构建
    if (showShici && data.shici && data.shici.length > 0) {
        const shiciCards = data.shici.map((item, idx) => {
            const card = document.createElement('div');
            card.className = 'pdf-card-item';
            card.style.cssText = `
                background: ${theme.cardBg};
                border: 1px solid ${theme.cardBorder};
                border-radius: 6px;
                padding: 9px 12px;
                font-size: 0.88rem;
                margin-bottom: 8px;
                box-sizing: border-box;
                flex-shrink: 0;
            `;
            card.innerHTML = `
                <div style="display:flex; align-items:baseline; gap:8px;">
                    <span style="font-weight:700; font-size:1.02rem; color:${theme.primary};">${idx + 1}. ${escapePdfHtml(item.word)}</span>
                    ${item.phone ? `<span style="font-size:0.82rem; color:#64748b;">[${escapePdfHtml(item.phone)}]</span>` : ''}
                </div>
                ${fieldShiciMeaning && item.meaning ? `<div style="color:#334155; margin-top:3px; line-height:1.45;"><strong>释义：</strong>${escapePdfHtml(item.meaning)}</div>` : ''}
                ${fieldShiciExample && item.example ? `<div style="color:#475569; font-size:0.84rem; margin-top:4px; padding:4px 8px; background:rgba(0,0,0,0.02); border-radius:4px;">“${escapePdfHtml(item.example)}” ${item.source ? `<span style="color:#94a3b8; font-size:0.78rem;">   —${escapePdfHtml(item.source)}</span>` : ''}</div>` : ''}
            `;
            return card;
        });
        addSection('文言实词', data.shici.length, theme.primary, shiciCards);
    }

    // 4. 错题归纳卡片构建
    if (showMistakes && data.mistakes && data.mistakes.length > 0) {
        const mistakeCards = data.mistakes.map((item, idx) => {
            const card = document.createElement('div');
            card.className = 'pdf-card-item';
            card.style.cssText = `
                background: ${theme.cardBg};
                border: 1px solid ${theme.cardBorder};
                border-left: 3px solid #ba1a1a;
                border-radius: 6px;
                padding: 8px 12px;
                font-size: 0.88rem;
                margin-bottom: 8px;
                box-sizing: border-box;
                flex-shrink: 0;
            `;
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span style="font-weight:700; font-size:0.96rem; color:#0f172a; flex:1; min-width:0; word-break:break-word;">${idx + 1}. ${escapePdfHtml(item.word)}</span>
                    ${fieldMistakesWrong && item.count ? `<span style="font-size:0.75rem; color:#ba1a1a; font-weight:600; background:rgba(239,68,68,0.08); padding:2px 8px; border-radius:9999px; white-space:nowrap; flex-shrink:0;">错 ${item.count} 次</span>` : ''}
                </div>
                <div style="display:flex; flex-direction:column; gap:3px; margin-top:4px;">
                    ${fieldMistakesCorrect ? `<div style="font-size:0.82rem; color:#15803d;"><strong style="font-weight:600;">正确答案：</strong>${escapePdfHtml(item.correctAnswer || item.meaning || '---')}</div>` : ''}
                    ${item.example ? `
                        <div style="color:#475569; font-size:0.82rem; margin-top:3px; padding:4px 8px; background:rgba(0,0,0,0.02); border-radius:4px;">
                            “${escapePdfHtml(item.example)}” ${item.source ? `<span style="color:#94a3b8; font-size:0.78rem;">   —${escapePdfHtml(item.source)}</span>` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
            return card;
        });
        addSection('错题归纳', data.mistakes.length, '#ba1a1a', mistakeCards);
    }

    // 动态回填所有页面的页码（第 X 页 / 共 Y 页）
    const allNumLabels = root.querySelectorAll('.pdf-page-num-label');
    allNumLabels.forEach((lbl, i) => {
        lbl.textContent = `第 ${i + 1} 页 / 共 ${allNumLabels.length} 页`;
    });

    // 移除最后一页的 CSS 分页标记以防止尾部多余空白页
    const allPages = root.querySelectorAll('.pdf-page-container');
    if (allPages.length > 0) {
        allPages[allPages.length - 1].style.pageBreakAfter = 'auto';
        allPages[allPages.length - 1].style.breakAfter = 'auto';
    }

    return { root, totalPages: allNumLabels.length };
}

/**
 * 导出 PDF / 启动高保真打印 (自动分页防截断，免弹打印对话框)
 */
async function exportStudyDataPDF() {
    if (_isExportingPdf) return;
    const { docTitle, fileName } = getExportTitleAndFilename('pdf');
    const paperSize = document.getElementById('export-paper-size')?.value || document.getElementById('export-paper-size-select')?.value || 'a4';
    const themePreset = document.getElementById('export-theme-preset')?.value || document.getElementById('export-theme-preset-select')?.value || 'blue';
    const dateRangeLabel = document.getElementById('export-selected-date-desc')?.textContent || '学习数据报告';

    const showWords = isExportCheckboxActive('export-check-words', true);
    const showPhrases = isExportCheckboxActive('export-check-phrases', true);
    const showShici = isExportCheckboxActive('export-check-shici', true);
    const showMistakes = false;
    const totalItems =
        (showWords ? exportFilteredData.words.length : 0) +
        (showPhrases ? exportFilteredData.phrases.length : 0) +
        (showShici ? exportFilteredData.shici.length : 0) +
        (showMistakes ? exportFilteredData.mistakes.length : 0);

    if (totalItems === 0) {
        if (typeof showToast === 'function') showToast('所选时间段暂无匹配的学习数据，导出失败');
        return;
    }

    const myGenId = ++_exportPdfGenerationId;
    _exportPdfCancelled = false;
    const isCancelled = () => (_exportPdfCancelled || myGenId !== _exportPdfGenerationId);
    setExportGeneratingState(true, '正在准备导出...');

    const fieldWordsPhone = isExportCheckboxActive('field-words-phone', true);
    const fieldWordsPos = isExportCheckboxActive('field-words-pos', true);
    const fieldWordsMeaning = isExportCheckboxActive('field-words-meaning', true);
    const fieldWordsSentence = isExportCheckboxActive('field-words-sentence', true);
    const fieldWordsExample = isExportCheckboxActive('field-words-example', true);
    const fieldWordsDerivatives = isExportCheckboxActive('field-words-derivatives', false);
    const fieldWordsSynonyms = isExportCheckboxActive('field-words-synonyms', false);
    const fieldWordsAntonyms = isExportCheckboxActive('field-words-antonyms', false);
    const fieldWordsMnemonic = isExportCheckboxActive('field-words-mnemonic', false);
    const fieldPhrasesMeaning = isExportCheckboxActive('field-phrases-meaning', true);
    const fieldShiciMeaning = isExportCheckboxActive('field-shici-meaning', true);
    const fieldShiciExample = isExportCheckboxActive('field-shici-example', true);
    const fieldMistakesWrong = isExportCheckboxActive('field-mistakes-wrong', true);
    const fieldMistakesCorrect = isExportCheckboxActive('field-mistakes-correct', true);

    // 确保异步关联短语加载完成
    if (showWords && fieldWordsExample && exportFilteredData.words.length > 0) {
        const needsLookup = exportFilteredData.words.filter(w => {
            if (Array.isArray(w.phrases) && w.phrases.length > 0) {
                if (w.relatedPhrase === undefined) {
                    w.relatedPhrase = w.phrases[0].phrase;
                    w.relatedPhraseMeaning = w.phrases[0].meaning;
                }
                return false;
            }
            return w.relatedPhrase === undefined;
        });
        if (needsLookup.length > 0) {
            await Promise.all(needsLookup.slice(0, 60).map(async (w) => {
                if (isCancelled()) return;
                const p = await findRelatedPhraseForWord(w.word);
                w.relatedPhrase = p ? p.phrase : null;
                w.relatedPhraseMeaning = p ? p.meaning : null;
            }));
        }
    }
    if (isCancelled()) return;

    // 检测 Toy 平台或水印配置
    const isToy = (typeof isToyPlatform === 'function' ? isToyPlatform() : (typeof isBilibiliToy !== 'undefined' && isBilibiliToy));
    let toyQrBase64 = '';
    if (isToy) {
        if (typeof getToyQrCodeData === 'function') {
            try {
                const qrRes = await getToyQrCodeData();
                if (qrRes && qrRes.base64) toyQrBase64 = qrRes.base64;
            } catch (e) { }
        }
        if (!toyQrBase64 && typeof window !== 'undefined' && window.getToyQrCodeData) {
            try {
                const qrRes = await window.getToyQrCodeData();
                if (qrRes && qrRes.base64) toyQrBase64 = qrRes.base64;
            } catch (e) { }
        }
        if (!toyQrBase64) {
            toyQrBase64 = FALLBACK_TOY_QR_DATA_URL;
        }
    }
    if (isCancelled()) return;

    if (typeof showToast === 'function') showToast('正在排版并生成 PDF 文件...');

    const paperDimensions = {
        'a4': { width: '210mm', height: '297mm' },
        'a5': { width: '148mm', height: '210mm' },
        'b5': { width: '176mm', height: '250mm' },
        'letter': { width: '216mm', height: '279mm' }
    };
    const targetDim = paperDimensions[paperSize] || paperDimensions['a4'];

    // 挂载用于精确测量的不可见容器（必须挂载到 DOM 中，否则 getBoundingClientRect 为 0）
    const wrapper = document.createElement('div');
    wrapper.style.cssText = `position:fixed; top:0; left:0; width:${targetDim.width}; z-index:-99999; opacity:1; pointer-events:none; background:#ffffff; overflow:visible;`;
    document.body.appendChild(wrapper);

    try {
        const { root, totalPages } = buildPaginatedPdfDOM(wrapper, exportFilteredData, {
            docTitle,
            dateRangeLabel,
            paperSize,
            themePreset,
            isToy,
            toyQrBase64,
            showWords,
            showPhrases,
            showShici,
            showMistakes,
            fieldWordsPhone,
            fieldWordsPos,
            fieldWordsMeaning,
            fieldWordsSentence,
            fieldWordsExample,
            fieldWordsDerivatives,
            fieldWordsSynonyms,
            fieldWordsAntonyms,
            fieldWordsMnemonic,
            fieldPhrasesMeaning,
            fieldShiciMeaning,
            fieldShiciExample,
            fieldMistakesWrong,
            fieldMistakesCorrect
        });

        // 纯网页环境或降级：调用 html2pdf.js 生成精确分页 PDF 并触发浏览器直接下载 (免弹打印对话框)
        await ensureHtml2PdfLoaded();
        if (isCancelled()) return;

        const opt = {
            margin: 0,
            filename: fileName,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2.8, // 高清 ~270 DPI 打印分辨率，极大提升文字放大清晰度
                useCORS: true,
                letterRendering: true,
                backgroundColor: '#ffffff',
                scrollX: 0,
                scrollY: 0,
                logging: false
            },
            jsPDF: {
                unit: 'mm',
                format: paperSize || 'a4',
                orientation: 'portrait'
            },
            pagebreak: { mode: [] } // 彻底禁用 pagebreak 插件，杜绝跨页插入 spacer 和节点回流卡顿
        };

        const html2pdfLib = (window.html2pdf || (typeof html2pdf !== 'undefined' ? html2pdf : null));
        if (!html2pdfLib) {
            throw new Error('PDF 渲染组件加载失败');
        }

        const pageElements = Array.from(root.querySelectorAll('.pdf-page-container'));
        const totalP = pageElements.length;
        const pageImages = [];

        // 全局拦截 HTMLCanvasElement.prototype.getContext 注入 willReadFrequently: true
        // 彻底消除 Chrome 控制台 getImageData 读取警告，并将 Canvas 像素读取速度提升 3~5 倍
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, attributes) {
            if (type === '2d') {
                attributes = Object.assign({}, attributes, { willReadFrequently: true });
            }
            return origGetContext.call(this, type, attributes);
        };

        let pdfBlob = null;
        try {
            setExportGeneratingState(true, `正在生成 PDF (0/${totalP} 页)...`);
            if (typeof showToast === 'function') {
                showToast(`正在高清排版渲染 PDF (共 ${totalP} 页)...`, 1500);
            }

            // 1. 初始化 jsPDF 实例（通过 100x100 dummy canvas 安全构造纯净的 jsPDF 实例）
            const dummyCanvas = document.createElement('canvas');
            dummyCanvas.width = 100;
            dummyCanvas.height = 100;
            const initWorker = html2pdfLib().set(opt).set({ canvas: dummyCanvas });
            await initWorker.toPdf();
            if (isCancelled()) return;
            const seedPdf = await initWorker.get('pdf');
            const pageSize = await initWorker.get('pageSize');
            const pWidth = (pageSize && pageSize.inner && pageSize.inner.width) || 210;
            const pHeight = (pageSize && pageSize.inner && pageSize.inner.height) || 297;

            // 2. 严格 1:1 单页独立栅格化合流，每一页单独生成 Canvas 并加入 jsPDF，杜绝跨页切片断词与空白
            for (let i = 0; i < totalP; i++) {
                if (isCancelled()) return;
                setExportGeneratingState(true, `正在生成 PDF (${i + 1}/${totalP} 页)...`);
                if (typeof showToast === 'function' && totalP > 2 && (i % 2 === 0 || i === totalP - 1)) {
                    showToast(`正在排版渲染 PDF (第 ${i + 1}/${totalP} 页)...`, 1000);
                }

                const pageWorker = html2pdfLib().set(opt).from(pageElements[i]);
                const pageCanvas = await pageWorker.toCanvas().get('canvas');
                if (isCancelled()) {
                    pageCanvas.width = 1;
                    pageCanvas.height = 1;
                    return;
                }
                const imgData = pageCanvas.toDataURL('image/jpeg', 0.98);

                if (pageImages.length < 15) {
                    pageImages.push(imgData);
                }

                seedPdf.addPage();
                seedPdf.addImage(imgData, 'JPEG', 0, 0, pWidth, pHeight);

                // 立即释放 Canvas 显存，防止长文档内存溢出
                pageCanvas.width = 1;
                pageCanvas.height = 1;
            }

            if (isCancelled()) return;
            // 3. 删除第 1 个 dummy 页面，剩余页面恰好为真实的 1 ~ totalP 页
            seedPdf.deletePage(1);

            // 4. 获取生成的标准 PDF Blob
            const res = seedPdf.output('blob');
            pdfBlob = (res instanceof Promise) ? await res : res;
        } finally {
            HTMLCanvasElement.prototype.getContext = origGetContext;
        }

        if (isCancelled()) return;

        if (pdfBlob && pdfBlob.size > 2000) {
            // Electron 原生环境：直接传递 PDF Base64 二进制，实现秒级落盘并自动调用系统阅读器打开
            if (window.electronAPI && typeof window.electronAPI.saveAndOpenExportFile === 'function') {
                try {
                    const reader = new FileReader();
                    const base64Promise = new Promise((resolve) => {
                        reader.onloadend = () => resolve(reader.result);
                        reader.readAsDataURL(pdfBlob);
                    });
                    const base64Data = await base64Promise;
                    if (isCancelled()) return;

                    const res = await window.electronAPI.saveAndOpenExportFile({
                        fileName,
                        format: 'pdf',
                        base64Data
                    });

                    if (res && res.success) {
                        if (typeof showToast === 'function') showToast('PDF 文件已在系统阅读器中打开');
                        return;
                    }
                } catch (electronErr) {
                    console.warn('[Electron saveAndOpenExportFile error, fallback to downloadFileBlob]', electronErr);
                }
            }

            // 网页端直接下载
            await downloadFileBlob(pdfBlob, fileName, 'application/pdf', {
                pageImages,
                docTitle,
                dateRangeLabel,
                totalPages: totalP
            });
        } else {
            if (typeof showToast === 'function') showToast('PDF 生成失败，请重试');
        }
    } catch (err) {
        if (!isCancelled()) {
            console.error('[exportStudyDataPDF error]', err);
            if (typeof showToast === 'function') showToast('PDF 生成失败: ' + (err.message || '请重试'));
        }
    } finally {
        if (document.body.contains(wrapper)) {
            document.body.removeChild(wrapper);
        }
        if (myGenId === _exportPdfGenerationId) {
            setExportGeneratingState(false);
        }
    }
}

/**
 * 导出 Markdown 文件
 */
async function exportStudyDataMarkdown() {
    const dateLabel = document.getElementById('export-selected-date-desc')?.textContent || '学习数据';
    const { docTitle, fileName } = getExportTitleAndFilename('md');
    const md = generateMarkdownExportContent(docTitle, dateLabel);

    if (window.electronAPI && typeof window.electronAPI.saveAndOpenExportFile === 'function') {
        try {
            const res = await window.electronAPI.saveAndOpenExportFile({
                fileName,
                format: 'md',
                content: md
            });
            if (res && res.success) {
                if (typeof showToast === 'function') showToast('Markdown 文件已在系统编辑器中打开');
                return;
            }
        } catch (e) { }
    }
    await downloadFileBlob(md, fileName, 'text/markdown;charset=utf-8');
}

/**
 * 导出纯文本 TXT 文件
 */
async function exportStudyDataTxt() {
    const dateLabel = document.getElementById('export-selected-date-desc')?.textContent || '学习数据';
    const { docTitle, fileName } = getExportTitleAndFilename('txt');
    const txt = generateTxtExportContent(docTitle, dateLabel);

    if (window.electronAPI && typeof window.electronAPI.saveAndOpenExportFile === 'function') {
        try {
            const res = await window.electronAPI.saveAndOpenExportFile({
                fileName,
                format: 'txt',
                content: txt
            });
            if (res && res.success) {
                if (typeof showToast === 'function') showToast('TXT 文本已在系统记事本中打开');
                return;
            }
        } catch (e) { }
    }
    await downloadFileBlob(txt, fileName, 'text/plain;charset=utf-8');
}

/**
 * 根据当前选择的格式（PDF / MD / TXT）一键下载对应文件
 */
async function _checkExportCustomTitleSafety() {
    const inputEl = document.getElementById('export-custom-title-input');
    const rawTitle = (inputEl ? inputEl.value : '').trim();
    if (!rawTitle || rawTitle === '学习数据') return true;
    if (typeof window.checkToyInputSafety === 'function') {
        const safety = await window.checkToyInputSafety(rawTitle, {
            scene: 'export_title',
            rejectedMessage: '导出标题包含不适宜内容，请修改后重试'
        });
        if (!safety.passed) {
            if (inputEl) inputEl.focus();
            return false;
        }
    }
    return true;
}

async function handleExportDownloadClick() {
    if (!(await _checkExportCustomTitleSafety())) return;
    const fmt = document.getElementById('export-format-select')?.value || 'pdf';
    if (fmt === 'pdf') {
        await exportStudyDataPDF();
    } else if (fmt === 'md') {
        await exportStudyDataMarkdown();
    } else if (fmt === 'txt') {
        await exportStudyDataTxt();
    }
}

async function downloadFileBlob(content, filename, mimeType, extra = {}) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });

    // 1. 如果在 B 站 App 内运行，客户端 WebView 点击 a.download 会拦截并直接在内嵌页打开纯文本/嵌入全屏预览
    //    根据需求彻底避免触发内嵌页预览，改为弹出专为移动端定制的导出引导对话框（保存图片至相册、手机浏览器打开下载等）
    const isBiliApp = isBilibiliAppEnvironment();
    if (isBiliApp) {
        if (mimeType === 'application/pdf') {
            showBiliPdfExportDialog(blob, filename, extra);
            return;
        }

        let sharedSuccess = false;

        // 优先尝试基于 Web Share API 的系统文件分享（调出原生分享面板：保存到文件/微信/QQ等）
        try {
            if (typeof File !== 'undefined' && navigator.share) {
                const file = new File([blob], filename, { type: mimeType });
                if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        title: filename,
                        text: `词迹学习数据导出: ${filename}`,
                        files: [file]
                    });
                    sharedSuccess = true;
                    if (typeof showToast === 'function') {
                        showToast(`已调用系统分享：${filename}`);
                    }
                    return;
                }
            }
        } catch (shareErr) {
            // 用户主动点击取消系统分享面板，无需报错
            if (shareErr && (shareErr.name === 'AbortError' || String(shareErr).includes('AbortError'))) {
                return;
            }
            console.warn('[downloadFileBlob] navigator.share with files failed, attempting fallback', shareErr);
        }

        // 若直接分享文件不受支持，但支持文本类分享（如 TXT 或 Markdown）
        if (!sharedSuccess && navigator.share && mimeType && mimeType.startsWith('text/')) {
            try {
                const textContent = await blob.text();
                await navigator.share({
                    title: filename,
                    text: textContent
                });
                sharedSuccess = true;
                if (typeof showToast === 'function') {
                    showToast(`已调起系统分享`);
                }
                return;
            } catch (textShareErr) {
                if (textShareErr && (textShareErr.name === 'AbortError' || String(textShareErr).includes('AbortError'))) {
                    return;
                }
                console.warn('[downloadFileBlob] navigator.share with text failed', textShareErr);
            }
        }

        // 若当前 WebView 环境完全不支持系统分享，对文本格式自动写入剪贴板作为贴心降级
        if (!sharedSuccess && mimeType && mimeType.startsWith('text/')) {
            try {
                const textContent = await blob.text();
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(textContent);
                    if (typeof showToast === 'function') {
                        showToast('系统分享暂不可用，已将文档内容复制到剪贴板，可直接粘贴！', 3500);
                    }
                    return;
                }
            } catch (clipErr) { }
        }
    }

    // 2. 常规浏览器环境（或 PC/桌面端）：标准 <a> 标签下载
    try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            if (document.body.contains(a)) {
                document.body.removeChild(a);
            }
            URL.revokeObjectURL(url);
        }, 60000); // 留足 60 秒，保证大体积 PDF 文件（多页）在浏览器下载线程完整缓存与保存
        if (typeof showToast === 'function') {
            showToast(`已开始下载 ${filename}`);
        }
    } catch (e) {
        console.error('[downloadFileBlob] fallback download failed', e);
        if (typeof showToast === 'function') {
            showToast(`下载失败: ${e.message || '请重试'}`);
        }
    }
}

/**
 * B 站 App 内专属 PDF 导出引导弹窗 (避免自动跳转到内嵌 WebView 预览，提供相册保存、外链下载、文本复制等方案)
 */
function showBiliPdfExportDialog(blob, filename, extra = {}) {
    const {
        pageImages = [],
        docTitle = '学习数据',
        dateRangeLabel = '学习数据报告',
        totalPages = 1
    } = extra;

    // 移除已存在的弹窗
    const existing = document.getElementById('modal-bili-pdf-export');
    if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
    }

    const modal = document.createElement('div');
    modal.id = 'modal-bili-pdf-export';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.55); backdrop-filter:blur(4px); -webkit-backdrop-filter:blur(4px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; animation:fadeIn 0.2s ease-out;';

    const hasAlbumSupport = typeof window !== 'undefined' && window.toy && typeof window.toy.saveImageToAlbum === 'function' && pageImages.length > 0;
    const hasNativeShare = typeof navigator !== 'undefined' && Boolean(navigator.share);

    modal.innerHTML = `
        <div class="modal-card" style="max-width:440px; width:100%; max-height:90vh; overflow-y:auto; border-radius:24px; background:var(--md-sys-color-surface, #ffffff); color:var(--md-sys-color-on-surface, #1e293b); box-shadow:0 16px 40px rgba(0,0,0,0.22); padding:22px 20px; box-sizing:border-box; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display:flex; flex-direction:column; gap:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="display:flex; align-items:center; gap:8px;">
                    <span class="material-symbols-rounded" style="color:var(--md-sys-color-primary, #0061a4); font-size:24px;">picture_as_pdf</span>
                    <h3 style="margin:0; font-size:1.12rem; font-weight:700;">导出 PDF 提示</h3>
                </div>
                <button type="button" id="btn-close-bili-pdf-dialog" style="background:transparent; border:none; cursor:pointer; color:#64748b; padding:4px; display:flex; align-items:center; border-radius:50%;">
                    <span class="material-symbols-rounded" style="font-size:20px;">close</span>
                </button>
            </div>

            <div style="background:#f0f7ff; border:1px solid #bfdbfe; border-radius:12px; padding:10px 12px; font-size:0.83rem; line-height:1.45; color:#1e40af;">
                <strong>温馨提示：</strong>B 站 App 限制了在内嵌页中直接保存本地文件。为避免屏幕被强制全屏预览拦截，请选择以下推荐方式：
            </div>

            <div style="display:flex; flex-direction:column; gap:10px;">
                ${hasAlbumSupport ? `
                <button type="button" id="btn-bili-save-album" style="display:flex; align-items:center; gap:12px; padding:12px 14px; border:1px solid #93c5fd; background:#eff6ff; border-radius:14px; cursor:pointer; text-align:left; transition:background 0.15s;">
                    <span class="material-symbols-rounded" style="color:#0284c7; font-size:28px; flex-shrink:0;">photo_album</span>
                    <div style="flex:1;">
                        <div style="font-size:0.92rem; font-weight:700; color:#0f172a; margin-bottom:2px;">保存排版长图至手机相册 (推荐)</div>
                        <div style="font-size:0.78rem; color:#475569; line-height:1.3;">将排版好的报告（共 ${pageImages.length} 页）保存至系统相册，随时查看或打印</div>
                    </div>
                </button>
                ` : ''}

                <button type="button" id="btn-bili-copy-browser-url" style="display:flex; align-items:center; gap:12px; padding:12px 14px; border:1px solid var(--md-sys-color-primary, #0061a4); background:var(--md-sys-color-primary, #0061a4); color:#ffffff; border-radius:14px; cursor:pointer; text-align:left; transition:opacity 0.15s;">
                    <span class="material-symbols-rounded" style="color:#ffffff; font-size:28px; flex-shrink:0;">open_in_browser</span>
                    <div style="flex:1;">
                        <div style="font-size:0.92rem; font-weight:700; margin-bottom:2px;">复制链接并在手机浏览器打开 (直接下载 PDF)</div>
                        <div style="font-size:0.78rem; opacity:0.9; line-height:1.3;">在手机自带浏览器（如 Safari/Chrome）中打开，可一键完整下载 PDF 文件</div>
                    </div>
                </button>

                ${hasNativeShare ? `
                <button type="button" id="btn-bili-native-share" style="display:flex; align-items:center; gap:12px; padding:12px 14px; border:1px solid #cbd5e1; background:#f8fafc; border-radius:14px; cursor:pointer; text-align:left; transition:background 0.15s;">
                    <span class="material-symbols-rounded" style="color:#475569; font-size:28px; flex-shrink:0;">share</span>
                    <div style="flex:1;">
                        <div style="font-size:0.92rem; font-weight:700; color:#0f172a; margin-bottom:2px;">调用系统原生分享 / 隔空投送</div>
                        <div style="font-size:0.78rem; color:#475569; line-height:1.3;">调起系统分享菜单，可发送至微信、隔空投送或存储到文件</div>
                    </div>
                </button>
                ` : ''}

                <button type="button" id="btn-bili-copy-text" style="display:flex; align-items:center; gap:12px; padding:12px 14px; border:1px solid #cbd5e1; background:#f8fafc; border-radius:14px; cursor:pointer; text-align:left; transition:background 0.15s;">
                    <span class="material-symbols-rounded" style="color:#475569; font-size:28px; flex-shrink:0;">content_copy</span>
                    <div style="flex:1;">
                        <div style="font-size:0.92rem; font-weight:700; color:#0f172a; margin-bottom:2px;">复制 Markdown / 纯文本报告</div>
                        <div style="font-size:0.78rem; color:#475569; line-height:1.3;">一键复制本次全部词汇与错题排版文本，可粘贴至微信或备忘录</div>
                    </div>
                </button>
            </div>

            <div style="display:flex; justify-content:center; align-items:center; margin-top:4px;">
                <button type="button" id="btn-bili-force-preview" style="background:transparent; border:none; cursor:pointer; font-size:0.78rem; color:#94a3b8; text-decoration:underline; padding:4px 8px;">
                    尝试直接下载 PDF
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    function closeModal() {
        if (document.body.contains(modal)) {
            document.body.removeChild(modal);
        }
    }

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    modal.querySelector('#btn-close-bili-pdf-dialog')?.addEventListener('click', closeModal);

    // 1. 保存到手机相册
    modal.querySelector('#btn-bili-save-album')?.addEventListener('click', async () => {
        if (!window.toy || typeof window.toy.saveImageToAlbum !== 'function' || pageImages.length === 0) {
            if (typeof showToast === 'function') showToast('当前环境不支持直接保存相册');
            return;
        }
        if (typeof window.toy.isSupport === 'function') {
            const supported = await window.toy.isSupport('saveImageToAlbum').catch(() => false);
            if (!supported) {
                if (typeof showToast === 'function') showToast('当前环境暂不支持保存至系统相册');
                return;
            }
        }
        try {
            if (typeof showToast === 'function') showToast('正在校验体积并保存报告至系统相册...');
            const toSave = pageImages.slice(0, 5); // 最多连续保存前5页，防止连续唤起相册授权引起卡顿
            for (let i = 0; i < toSave.length; i++) {
                let finalBase64 = toSave[i];
                if (typeof window.prepareToyImageBase64 === 'function') {
                    const prepared = await window.prepareToyImageBase64(toSave[i], {
                        targetBytes: 1.9 * 1024 * 1024,
                        hardLimitBytes: 5 * 1024 * 1024
                    });
                    finalBase64 = prepared.base64Data;
                }
                await window.toy.saveImageToAlbum({
                    base64Data: finalBase64,
                    hintMsg: `保存第 ${i + 1}/${toSave.length} 页学习报告`
                });
            }
            if (typeof showToast === 'function') {
                showToast(`已成功保存 ${toSave.length} 页报告至手机相册！`, 3500);
            }
            closeModal();
        } catch (albumErr) {
            console.error('[Toy saveImageToAlbum error]', albumErr);
            const isOverLimit = albumErr && (albumErr.type === 'invalid_param' || albumErr.type === 'image_too_large');
            const msg = isOverLimit
                ? '单页报告图片体积超出相册保存限制，请减少导出页数或重试'
                : (albumErr && albumErr.message ? albumErr.message : '请检查相册写入权限');
            if (typeof showToast === 'function') showToast(`保存相册失败: ${msg}`, 3500);
        }
    });

    // 2. 复制浏览器链接
    modal.querySelector('#btn-bili-copy-browser-url')?.addEventListener('click', async () => {
        const urlToCopy = window.location.href;
        let copied = false;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(urlToCopy);
                copied = true;
            }
        } catch (e) { }

        if (!copied) {
            try {
                const ta = document.createElement('textarea');
                ta.value = urlToCopy;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                copied = true;
            } catch (e) { }
        }

        if (typeof showToast === 'function') {
            showToast('链接已复制！', 4500);
        }
        closeModal();
    });

    // 3. 系统原生分享
    modal.querySelector('#btn-bili-native-share')?.addEventListener('click', async () => {
        if (!navigator.share || typeof File === 'undefined') {
            if (typeof showToast === 'function') showToast('当前系统不支持文件分享，建议复制链接在浏览器打开');
            return;
        }
        try {
            const file = new File([blob], filename, { type: 'application/pdf' });
            await navigator.share({
                title: filename,
                text: `词迹学习数据导出: ${filename}`,
                files: [file]
            });
            if (typeof showToast === 'function') showToast('已成功调起系统分享');
            closeModal();
        } catch (err) {
            if (err && (err.name === 'AbortError' || String(err).includes('AbortError'))) {
                return;
            }
            console.warn('[native share error]', err);
            if (typeof showToast === 'function') {
                showToast('分享不可用，请点击上方“复制链接在手机浏览器打开”');
            }
        }
    });

    // 4. 复制文本 / Markdown
    modal.querySelector('#btn-bili-copy-text')?.addEventListener('click', async () => {
        const md = generateMarkdownExportContent(docTitle, dateRangeLabel);
        let copied = false;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(md);
                copied = true;
            }
        } catch (e) { }
        if (!copied) {
            try {
                const ta = document.createElement('textarea');
                ta.value = md;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                copied = true;
            } catch (e) { }
        }
        if (typeof showToast === 'function') showToast('✅ 学习报告文本已复制到剪贴板！');
        closeModal();
    });

    // 5. 使用标准浏览器下载触发（避免在新标签页打开触发 Toy 沙箱外链拦截）
    modal.querySelector('#btn-bili-force-preview')?.addEventListener('click', () => {
        closeModal();
        try {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `词迹学习报告_${Date.now()}.pdf`;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                if (document.body.contains(a)) document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 1500);
        } catch (e) {
            if (typeof showToast === 'function') showToast('下载失败: ' + (e.message || '请改用保存相册长图或复制文本'));
        }
    });
}

/**
 * 复制到剪贴板 (仅限 Markdown 与 TXT 格式)
 */
async function handleExportCopyClick() {
    if (!(await _checkExportCustomTitleSafety())) return;
    const fmt = document.getElementById('export-format-select')?.value || 'pdf';
    const { docTitle } = getExportTitleAndFilename();
    const dateRangeLabel = document.getElementById('export-selected-date-desc')?.textContent || '学习数据报告';

    let contentToCopy = '';
    if (fmt === 'md') {
        contentToCopy = generateMarkdownExportContent(docTitle, dateRangeLabel);
    } else if (fmt === 'txt') {
        contentToCopy = generateTxtExportContent(docTitle, dateRangeLabel);
    } else {
        if (typeof showToast === 'function') showToast('当前格式不支持复制纯文本');
        return;
    }

    if (!contentToCopy) {
        if (typeof showToast === 'function') showToast('复制内容为空');
        return;
    }

    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(contentToCopy);
            if (typeof showToast === 'function') showToast('已成功复制到剪贴板！');
            return;
        }
    } catch (e) {
        console.warn('[handleExportCopyClick] clipboard API failed, trying fallback', e);
    }

    try {
        const ta = document.createElement('textarea');
        ta.value = contentToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        if (typeof showToast === 'function') showToast('已成功复制到剪贴板！');
    } catch (err) {
        if (typeof showToast === 'function') showToast('复制失败，请手动选择复制');
    }
}

// 全局暴露
window.openExportStudyDataView = openExportStudyDataView;
window.selectExportDatePreset = selectExportDatePreset;
window.onExportDateRangeChanged = onExportDateRangeChanged;
window.toggleExportContentSection = toggleExportContentSection;
window.onExportFormatChanged = onExportFormatChanged;
window.renderExportPreview = renderExportPreview;
window.buildPaginatedPdfDOM = buildPaginatedPdfDOM;
window.exportStudyDataPDF = exportStudyDataPDF;
window.handleStartExportPDF = exportStudyDataPDF;
window.exportStudyDataMarkdown = exportStudyDataMarkdown;
window.exportStudyDataTxt = exportStudyDataTxt;
window.handleExportDownloadClick = handleExportDownloadClick;
window.handleExportCopyClick = handleExportCopyClick;
window.cancelExportGeneration = cancelExportGeneration;
window.findRelatedPhraseForWord = findRelatedPhraseForWord;

