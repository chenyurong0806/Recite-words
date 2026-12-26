/**
 * 词迹 - 极简艺术风格海报生成与分享组件 (全平台适配 / Toy平台增强)
 * Module: assets/js/components/poster-generator.js
 */

(function () {
    let currentPosterBase64 = '';

    /* ==========================================================================
       环境判断与 Toy 能力封装
       ========================================================================== */
    let _cachedIsBiliApp = null;

    async function checkIsBilibiliApp() {
        if (_cachedIsBiliApp !== null) return _cachedIsBiliApp;
        if (typeof window !== 'undefined' && window.toy && typeof window.toy.isSupport === 'function') {
            try {
                const [hasAlbum, hasSharePic, hasShare] = await Promise.all([
                    window.toy.isSupport('saveImageToAlbum').catch(() => false),
                    window.toy.isSupport('sharePicture').catch(() => false),
                    window.toy.isSupport('share').catch(() => false)
                ]);
                if (hasAlbum || hasSharePic || hasShare) {
                    _cachedIsBiliApp = true;
                    return true;
                }
            } catch (e) { }
        }
        if (typeof navigator !== 'undefined' && navigator.userAgent) {
            const ua = navigator.userAgent.toLowerCase();
            if (ua.includes('biliapp') || (ua.includes('bili') && typeof window !== 'undefined' && Boolean(window.toy))) {
                _cachedIsBiliApp = true;
                return true;
            }
        }
        _cachedIsBiliApp = false;
        return false;
    }

    async function checkCanSharePictureDirect() {
        if (typeof window !== 'undefined' && window.toy && typeof window.toy.sharePicture === 'function') {
            try {
                if (typeof window.toy.isSupport === 'function') {
                    const sup = await window.toy.isSupport('sharePicture').catch(() => false);
                    if (sup) return 'toy_picture';
                }
            } catch (e) { }
        }
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File !== 'undefined') {
                const probeFile = new File([new Uint8Array([0])], 'poster.png', { type: 'image/png' });
                if (navigator.canShare({ files: [probeFile] })) {
                    return 'web_file';
                }
            }
        } catch (e) { }
        return '';
    }

    function isBilibiliAppSync() {
        if (_cachedIsBiliApp !== null) return _cachedIsBiliApp;
        if (typeof navigator !== 'undefined' && navigator.userAgent) {
            const ua = navigator.userAgent.toLowerCase();
            if (ua.includes('biliapp') || (ua.includes('bili') && typeof window !== 'undefined' && Boolean(window.toy))) {
                return true;
            }
        }
        return false;
    }

    function isToyPlatform() {
        if (typeof window !== 'undefined' && typeof window.isToyPlatform === 'function' && window.isToyPlatform !== isToyPlatform) {
            try { return Boolean(window.isToyPlatform()); } catch (e) { }
        }
        return (typeof isBilibiliToy !== 'undefined' && Boolean(isBilibiliToy)) ||
            (typeof window !== 'undefined' && Boolean(window.toy));
    }

    /* ==========================================================================
       图片资源预加载与 localStorage 持久缓存 (彻底解决 CORS / 404 / 连续生成失败)
       ========================================================================== */
    const _POSTER_BG_STORAGE_KEY = 'poster_bg_cached_base64';
    const APP_ICON_URL = (typeof window !== 'undefined' && window.APP_ICON_DATA_URL)
        ? window.APP_ICON_DATA_URL
        : './assets/images/icon-transparency.png';

    let _cachedBgImage = null;
    let _bgPreloadPromise = null;
    let _cachedAppIcon = null;
    let _appIconPreloadPromise = null;
    let _cachedToyQrData = null;
    let _cachedToyQrImg = null;

    // 换背景按钮 6 秒冷却控制
    let _lastBgChangeTime = 0;
    const _BG_CHANGE_CD_MS = 6000;

    // 当前海报使用的 generate 函数与 options，用于换背景后重新生成
    let _currentPosterGenerator = null;
    let _currentPosterOptions = null;
    let _currentPosterTitle = '';

    /**
     * 异步加载单张图片（带超时与跨域保护）
     */
    function loadImageAsync(src, timeoutMs = 2000) {
        return new Promise((resolve) => {
            if (!src || typeof src !== 'string') return resolve(null);
            const img = new Image();
            // 仅对明确跨域的外部 http/https 资源设置 crossOrigin = 'anonymous'，本地路径、file:// 协议和 data: URL 绝不设置，避免触发 CORS policy 拦截报错
            if (/^https?:\/\//i.test(src)) {
                img.crossOrigin = 'anonymous';
            }
            let timer = null;
            let finished = false;

            const cleanup = () => {
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                img.onload = null;
                img.onerror = null;
            };

            img.onload = () => {
                if (!finished) {
                    finished = true;
                    cleanup();
                    resolve(img);
                }
            };

            img.onerror = () => {
                if (!finished) {
                    finished = true;
                    cleanup();
                    resolve(null);
                }
            };

            timer = setTimeout(() => {
                if (!finished) {
                    finished = true;
                    cleanup();
                    resolve(null);
                }
            }, timeoutMs);

            try {
                img.src = src;
            } catch (e) {
                if (!finished) {
                    finished = true;
                    cleanup();
                    resolve(null);
                }
            }
        });
    }

    /**
     * 将 Image 对象转为 base64 字符串 (用于 localStorage 持久缓存)
     */
    function imageToBase64(img) {
        try {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth || img.width;
            c.height = img.naturalHeight || img.height;
            const cx = c.getContext('2d');
            cx.drawImage(img, 0, 0);
            return c.toDataURL('image/jpeg', 0.85);
        } catch (e) {
            return '';
        }
    }

    /**
     * 从 localStorage 读取已缓存的背景图
     */
    function loadBgFromLocalStorage() {
        try {
            const b64 = localStorage.getItem(_POSTER_BG_STORAGE_KEY);
            if (b64 && b64.startsWith('data:')) {
                return loadImageAsync(b64, 500);
            }
        } catch (e) { }
        return Promise.resolve(null);
    }

    /**
     * 将 Image 对象写入 localStorage 持久缓存
     */
    function saveBgToLocalStorage(img) {
        try {
            const b64 = imageToBase64(img);
            if (b64 && b64.length < 2 * 1024 * 1024) {
                localStorage.setItem(_POSTER_BG_STORAGE_KEY, b64);
            }
        } catch (e) { }
    }

    /**
     * 预加载 App 实际本地图标
     */
    function preloadAppIcon() {
        if (_cachedAppIcon) return Promise.resolve(_cachedAppIcon);
        if (_appIconPreloadPromise) return _appIconPreloadPromise;

        _appIconPreloadPromise = loadImageAsync(APP_ICON_URL, 2000).then((img) => {
            if (img) _cachedAppIcon = img;
            _appIconPreloadPromise = null;
            return img;
        });
        return _appIconPreloadPromise;
    }

    /**
     * 从远程 API 获取一张新的风景背景图 (多源竞速与防封锁保护)
     */
    async function fetchRemoteBgImage() {
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            return null;
        }
        const seed = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        const candidateUrls = [
            `https://picsum.photos/720/960?random=${seed}`,
            `https://wsrv.nl/?url=https://picsum.photos/720/960?random=${seed}`,
            `https://wsrv.nl/?url=imgapi.cn/api.php?zd=mobile%26fl=fengjing%26gs=images%26t=${seed}`,
            `https://images.weserv.nl/?url=imgapi.cn/api.php?zd=mobile%26fl=fengjing%26gs=images%26t=${seed}`
        ];
        for (const url of candidateUrls) {
            const img = await loadImageAsync(url, 3500);
            if (img && img.naturalWidth > 50 && img.naturalHeight > 50) {
                return img;
            }
        }
        return null;
    }

    /**
     * 预加载海报背景图：优先使用内存缓存 → localStorage 缓存 → 渐变兜底
     * 不再每次强制请求远程 API，彻底消除 404 和加载延迟
     */
    function preloadBackgroundImage() {
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            _cachedBgImage = null;
            return Promise.resolve(null);
        }
        if (_cachedBgImage) return Promise.resolve(_cachedBgImage);
        if (_bgPreloadPromise) return _bgPreloadPromise;

        _bgPreloadPromise = (async () => {
            // 1. 尝试从 localStorage 读取
            let img = await loadBgFromLocalStorage();
            if (img) {
                _cachedBgImage = img;
                _bgPreloadPromise = null;
                _silentRefreshBg();
                return img;
            }
            // 2. 首次使用：尝试远程获取
            img = await fetchRemoteBgImage();
            if (img) {
                _cachedBgImage = img;
                saveBgToLocalStorage(img);
            }
            _bgPreloadPromise = null;
            return img;
        })();

        return _bgPreloadPromise;
    }

    /**
     * 后台静默刷新一张新图写入 localStorage（不影响当前海报）
     */
    function _silentRefreshBg() {
        if (typeof isOfflineMode === 'function' && isOfflineMode()) return;
        if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(() => {
                fetchRemoteBgImage().then(img => {
                    if (img) saveBgToLocalStorage(img);
                });
            });
        } else {
            setTimeout(() => {
                fetchRemoteBgImage().then(img => {
                    if (img) saveBgToLocalStorage(img);
                });
            }, 2000);
        }
    }

    let _posterBgCooldownTimer = null;

    function _clearPosterBgCooldownTimer() {
        if (_posterBgCooldownTimer) {
            clearInterval(_posterBgCooldownTimer);
            _posterBgCooldownTimer = null;
        }
    }

    /**
     * 换背景：从远程获取新图并重新生成当前海报 (6 秒冷却)
     */
    async function changePosterBackground() {
        const now = Date.now();
        const elapsed = now - _lastBgChangeTime;
        if (elapsed < _BG_CHANGE_CD_MS) {
            const remaining = Math.ceil((_BG_CHANGE_CD_MS - elapsed) / 1000);
            if (typeof showToast === 'function') showToast(`请 ${remaining} 秒后再换背景`);
            return;
        }
        _lastBgChangeTime = now;

        // 启动按钮冷却 UI
        const btn = document.getElementById('btn-poster-change-bg');
        if (btn) {
            _clearPosterBgCooldownTimer();
            btn.disabled = true;
            btn.classList.add('poster-bg-cd');
            let cdLeft = 6;
            const cdLabel = btn.querySelector('.poster-bg-cd-label');
            if (cdLabel) cdLabel.textContent = `${cdLeft}s`;
            _posterBgCooldownTimer = setInterval(() => {
                cdLeft--;
                if (cdLeft <= 0) {
                    _clearPosterBgCooldownTimer();
                    btn.disabled = false;
                    btn.classList.remove('poster-bg-cd');
                    if (cdLabel) cdLabel.textContent = '';
                } else {
                    if (cdLabel) cdLabel.textContent = `${cdLeft}s`;
                }
            }, 1000);
        }

        if (typeof showToast === 'function') {
            showToast((typeof isOfflineMode === 'function' && isOfflineMode()) ? '离线模式使用纯白背景' : '正在更换背景...');
        }

        const newImg = await fetchRemoteBgImage();
        if (!newImg) {
            _cachedBgImage = null;
            try {
                localStorage.removeItem(_POSTER_BG_STORAGE_KEY);
            } catch (e) { }
            const failMsg = (typeof isOfflineMode === 'function' && isOfflineMode()) ? '离线模式下默认使用纯白背景' : '无法加载新背景，已切换为纯白背景';
            if (typeof showToast === 'function') showToast(failMsg);
        } else {
            _cachedBgImage = newImg;
            saveBgToLocalStorage(newImg);
            if (typeof showToast === 'function') showToast('海报背景已更换');
        }

        // 重新生成当前海报（保留当前单词）
        if (_currentPosterGenerator && typeof _currentPosterGenerator === 'function') {
            try {
                const opts = { ...(_currentPosterOptions || {}) };
                if (_lastPosterHighlightWord) {
                    opts.fixedHighlightWord = _lastPosterHighlightWord;
                }
                const dataUrl = await _currentPosterGenerator(opts);
                currentPosterBase64 = dataUrl;
                const imgEl = document.getElementById('poster-preview-image');
                if (imgEl) imgEl.src = dataUrl;
            } catch (e) {
                console.error('[changePosterBackground] regenerate error:', e);
            }
        }
    }

    let _lastPosterHighlightWord = null;
    let _recentPosterWords = [];
    let _isChangingWord = false;

    /**
     * 换词：重新随机抽取展示单词并重新生成当前海报 (确保不重复刚展示的词，带平滑防抖与动画)
     */
    async function changePosterWord() {
        if (!_currentPosterGenerator || typeof _currentPosterGenerator !== 'function') return;
        if (_isChangingWord) return;
        _isChangingWord = true;

        const btn = document.getElementById('btn-poster-change-word');
        const iconSpan = btn ? btn.querySelector('.material-symbols-rounded') : null;
        if (iconSpan) {
            iconSpan.style.transition = 'transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)';
            iconSpan.style.transform = 'rotate(360deg)';
        }
        if (btn) btn.style.pointerEvents = 'none';

        if (typeof showToast === 'function') showToast('正在更换展示单词...');
        try {
            const currentWord = _lastPosterHighlightWord ? (_lastPosterHighlightWord.word || '') : '';
            if (currentWord) {
                _recentPosterWords.push(currentWord.trim().toLowerCase());
                if (_recentPosterWords.length > 25) _recentPosterWords.shift();
            }

            const opts = { ...(_currentPosterOptions || {}) };
            delete opts.fixedHighlightWord;
            opts.excludeWord = currentWord;
            opts.recentWords = _recentPosterWords;

            const dataUrl = await _currentPosterGenerator(opts);
            currentPosterBase64 = dataUrl;
            const imgEl = document.getElementById('poster-preview-image');
            if (imgEl) imgEl.src = dataUrl;

            const newWord = _lastPosterHighlightWord ? (_lastPosterHighlightWord.word || '') : '';
            if (typeof showToast === 'function') {
                showToast(newWord ? `已更换为: ${newWord}` : '已更换展示单词');
            }
        } catch (e) {
            console.error('[changePosterWord] error:', e);
            if (typeof showToast === 'function') showToast('换词失败，请重试');
        } finally {
            _isChangingWord = false;
            if (btn) btn.style.pointerEvents = 'auto';
            if (iconSpan) {
                setTimeout(() => {
                    iconSpan.style.transition = 'none';
                    iconSpan.style.transform = 'none';
                }, 450);
            }
        }
    }

    const FALLBACK_TOY_QR_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAACgAQMAAACxAfVuAAAABlBMVEX///8AAABVwtN+AAAACXBIWXMAAA7EAAAOxAGVKw4bAAABd0lEQVRIib2WQc6FIAyEa1yw5AjcRC9m1MSL6U04AksXxv4zVRP/5C0tJO9FPhaUYdoi8mtMqnpKx098ZbWpBxwwG+MZz6Ahh3xw6gOTllF6XYPussth07oQIW2KkMQbSlOwP0WuDU35rYj0vOb3dXwLzUuAXVj3FN4GqwGfAS/vovl/6nwJsXvhr98FbkptHuJcDw5pKQyoQUCAqrPl0fdwwnZI10h1c9D77B5QaR9Y1ryU9D57JTgkLJQOCbuGvDMcSOEBsSH+G94mZT4SRa4GL+W5AMyzMyQPyMrQXC2FudnqTJFrwVYPBNSzAFL51kLygJMupUFuSkBL4VjKWA8OcNSILLqbqebWlHeAMI/ENa6WqelW3gNatRP2zesVstg7pBK0Ea3Soi5leNkJPp3LCvrVoKUetK6NhOlYetHOrDK4QHsF6fUOCY/ydeFWrJ2hMuTJFdqbVu2C2TnrQSqPhLU84sIQfeDtJRy4twKoL4P5w1/jD54/YSK5eWNtAAAAAElFTkSuQmCC';

    /**
     * 获取或预加载 Toy 平台二维码
     */
    async function getToyQrCodeData() {
        if (_cachedToyQrData && _cachedToyQrData.base64) return _cachedToyQrData;
        let base64 = '';
        let url = (typeof window !== 'undefined' && window.location && window.location.href && !window.location.href.startsWith('about:'))
            ? window.location.href
            : 'https://www.bilibili.com/toy/cyr/index.html';

        if (typeof window !== 'undefined' && window.toy && typeof window.toy.getQrCode === 'function') {
            try {
                let canQr = true;
                if (typeof window.toy.isSupport === 'function') {
                    canQr = await window.toy.isSupport('getQrCode').catch(() => false);
                }
                if (canQr) {
                    let res = await window.toy.getQrCode({ path: '' });
                    if (!res) {
                        res = await window.toy.getQrCode();
                    }
                    if (res) {
                        if (res.base64) base64 = res.base64;
                        if (res.url) url = res.url;
                    }
                }
            } catch (e) {
                console.warn('[Toy] getQrCode error:', e);
            }
        }
        if (base64) {
            if (!base64.startsWith('data:')) {
                base64 = 'data:image/png;base64,' + base64;
            }
        } else {
            base64 = FALLBACK_TOY_QR_DATA_URL;
        }
        _cachedToyQrData = { base64, url };
        return _cachedToyQrData;
    }

    async function getOrLoadToyQrImage() {
        if (!isToyPlatform()) return null;
        if (_cachedToyQrImg) return _cachedToyQrImg;
        const qrData = await getToyQrCodeData();
        if (qrData && qrData.base64) {
            _cachedToyQrImg = await loadImageAsync(qrData.base64, 1500);
            return _cachedToyQrImg;
        }
        return null;
    }

    /**
     * 全局主动预加载入口：在应用启动、进入游戏或结算时提前预热
     */
    function preloadPosterAssets() {
        try {
            preloadAppIcon();
            preloadBackgroundImage();
            if (isToyPlatform()) {
                getOrLoadToyQrImage();
            }
        } catch (e) { }
    }

    // 页面就绪后立即触发后台预加载，不卡顿首屏
    if (typeof window !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => setTimeout(preloadPosterAssets, 600));
        } else {
            setTimeout(preloadPosterAssets, 600);
        }
    }

    /* ==========================================================================
       文件下载与保存到相册
       ========================================================================== */
    let _isDownloadingPoster = false;

    function notifyDailyFirstShareCompleted() {
        if (typeof CoinManager !== 'undefined' && typeof CoinManager.recordDailyTaskComplete === 'function') {
            CoinManager.recordDailyTaskComplete('daily_first_share');
        }
    }

    async function downloadPosterImage(base64Data, filename) {
        if (!base64Data) {
            if (typeof showToast === 'function') showToast('海报数据无效');
            return false;
        }
        if (_isDownloadingPoster) {
            if (typeof showToast === 'function') showToast('正在保存海报，请稍候...');
            return false;
        }
        _isDownloadingPoster = true;
        const fname = filename || `词迹海报_${Date.now()}.png`;

        try {
            // 如果在 Electron 环境中，优先使用原生安全保存，彻底杜绝连续点击循环打开文件资源管理器卡死
            if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.savePosterImage === 'function') {
                const res = await window.electronAPI.savePosterImage(base64Data, fname);
                if (res && res.success) {
                    if (typeof showToast === 'function') showToast('海报已成功保存至本地！');
                    notifyDailyFirstShareCompleted();
                    return true;
                } else if (res && res.canceled) {
                    return false;
                } else {
                    if (typeof showToast === 'function') showToast('保存海报失败: ' + (res && res.error ? res.error : '未知错误'));
                    return false;
                }
            }

            const parts = base64Data.split(';base64,');
            const contentType = (parts[0] && parts[0].split(':')[1]) || 'image/png';
            const raw = window.atob(parts[1] || parts[0]);
            const rawLength = raw.length;
            const uInt8Array = new Uint8Array(rawLength);
            for (let i = 0; i < rawLength; ++i) {
                uInt8Array[i] = raw.charCodeAt(i);
            }
            const blob = new Blob([uInt8Array], { type: contentType });
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = blobUrl;
            a.download = fname;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                try {
                    document.body.removeChild(a);
                    URL.revokeObjectURL(blobUrl);
                } catch (e) { }
            }, 1500);
            if (typeof showToast === 'function') showToast('海报已开始下载');
            notifyDailyFirstShareCompleted();
            return true;
        } catch (e) {
            try {
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = base64Data;
                a.download = fname;
                document.body.appendChild(a);
                a.click();
                setTimeout(() => {
                    try { document.body.removeChild(a); } catch (e) { }
                }, 1000);
                if (typeof showToast === 'function') showToast('海报已开始下载');
                notifyDailyFirstShareCompleted();
                return true;
            } catch (err) {
                console.error('[Download poster error]', err);
                if (typeof showToast === 'function') showToast('下载失败，请长按图片保存');
                return false;
            }
        } finally {
            setTimeout(() => {
                _isDownloadingPoster = false;
            }, 600);
        }
    }

    async function handlePosterDownloadWebAction() {
        if (!currentPosterBase64) {
            if (typeof showToast === 'function') showToast('请先生成海报');
            return;
        }
        await downloadPosterImage(currentPosterBase64);
    }

    async function savePosterToAlbum(base64Data) {
        if (!base64Data) {
            if (typeof showToast === 'function') showToast('海报数据无效');
            return false;
        }

        if (typeof window !== 'undefined' && window.toy && typeof window.toy.isSupport === 'function') {
            try {
                const supported = await window.toy.isSupport('saveImageToAlbum');
                if (supported && typeof window.toy.saveImageToAlbum === 'function') {
                    let safeBase64 = base64Data;
                    if (typeof window.prepareToyImageBase64 === 'function') {
                        const prepared = await window.prepareToyImageBase64(base64Data, {
                            targetBytes: 1.9 * 1024 * 1024,
                            hardLimitBytes: 5 * 1024 * 1024
                        });
                        safeBase64 = prepared.base64Data;
                    }
                    await window.toy.saveImageToAlbum({
                        base64Data: safeBase64,
                        hintMsg: '保存海报需要相册访问权限'
                    });
                    if (typeof showToast === 'function') showToast('海报已成功保存至本地相册！');
                    notifyDailyFirstShareCompleted();
                    return true;
                }
            } catch (e) {
                console.error('[Toy saveImageToAlbum error]', e);
                const isOverLimit = e && (e.type === 'invalid_param' || e.type === 'image_too_large');
                const msg = isOverLimit
                    ? '海报图片体积过大，超出保存限制'
                    : (e && e.message ? e.message : '相册保存失败');
                if (typeof showToast === 'function') showToast(`保存失败: ${msg}`);
                return false;
            }
        }

        return downloadPosterImage(base64Data);
    }

    function base64ToBlobFile(base64Data, filename = '词迹海报.png') {
        const parts = String(base64Data || '').split(';base64,');
        const contentType = (parts[0] && parts[0].includes(':') ? parts[0].split(':')[1] : '') || 'image/png';
        const ext = contentType.includes('jpeg') ? 'jpg' : 'png';
        const raw = window.atob(parts[1] || parts[0]);
        const arr = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
        const safeName = filename.replace(/\.(png|jpg|jpeg)$/i, '') + '.' + ext;
        return new File([arr], safeName, { type: contentType });
    }

    let _isSharingPoster = false;

    async function sharePosterViaToy(base64Data) {
        if (!base64Data) {
            if (typeof showToast === 'function') showToast('请先生成海报');
            return false;
        }
        if (_isSharingPoster) return false;
        _isSharingPoster = true;

        try {
            // 1. 优先使用 B站 App 原生 sharePicture 直接分享海报原图（严格控制在 2MB base64 上限内）
            if (typeof window !== 'undefined' && window.toy && typeof window.toy.sharePicture === 'function') {
                const canSharePic = (typeof window.toy.isSupport === 'function')
                    ? await window.toy.isSupport('sharePicture').catch(() => false)
                    : false;
                if (canSharePic) {
                    let safeBase64 = base64Data;
                    if (typeof window.prepareToyImageBase64 === 'function') {
                        const prepared = await window.prepareToyImageBase64(base64Data, {
                            targetBytes: 1.85 * 1024 * 1024,
                            hardLimitBytes: 2 * 1024 * 1024
                        });
                        safeBase64 = prepared.base64Data;
                    }
                    await window.toy.sharePicture({ base64Data: safeBase64 });
                    if (typeof showToast === 'function') showToast('已拉起原生原图分享面板');
                    notifyDailyFirstShareCompleted();
                    return true;
                }
            }

            // 2. 支持原生文件分享的现代浏览器（如手机 Safari / Chrome）：直接分享原图 File
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File !== 'undefined') {
                try {
                    const posterFile = base64ToBlobFile(base64Data, `${_currentPosterTitle || '词迹海报'}.png`);
                    if (navigator.canShare({ files: [posterFile] })) {
                        await navigator.share({
                            title: _currentPosterTitle || '词迹海报',
                            files: [posterFile]
                        });
                        notifyDailyFirstShareCompleted();
                        return true;
                    }
                } catch (webFileErr) {
                    if (webFileErr && webFileErr.name === 'AbortError') return false;
                }
            }

            // 3. 兼容旧版 B站 App 客户端兜底：拉起 Toy 链接分享
            if (typeof window !== 'undefined' && window.toy && typeof window.toy.isSupport === 'function') {
                const supported = await window.toy.isSupport('share').catch(() => false);
                if (supported && typeof window.toy.share === 'function') {
                    try {
                        await window.toy.share({ path: 'index.html' });
                        if (typeof showToast === 'function') showToast('当前客户端暂不支持直接分享原图，已切换为链接分享');
                        notifyDailyFirstShareCompleted();
                        return true;
                    } catch (err1) {
                        await window.toy.share({ path: '' });
                        if (typeof showToast === 'function') showToast('已拉起分享面板');
                        notifyDailyFirstShareCompleted();
                        return true;
                    }
                }
            }

            if (typeof showToast === 'function') showToast('当前环境暂不支持一键分享原图，请先保存或长按图片发送给好友');
            return false;
        } catch (e) {
            console.warn('[Toy sharePicture error]', e);
            const isOverLimit = e && (e.type === 'invalid_param' || e.type === 'image_too_large');
            if (typeof showToast === 'function') {
                showToast(isOverLimit ? '海报体积超出 2MB 分享上限，请保存相册后发送' : '拉起分享失败，请稍后重试或保存相册后发送');
            }
            return false;
        } finally {
            setTimeout(() => { _isSharingPoster = false; }, 500);
        }
    }

    /* ==========================================================================
       Canvas 绘图辅助函数
       ========================================================================== */
    const FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

    function formatPosterDate(d = new Date()) {
        const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May.', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
        const day = String(d.getDate()).padStart(2, '0');
        const month = months[d.getMonth()];
        const year = d.getFullYear();
        return `${day} ${month}${year}`;
    }

    function drawRoundRect(ctx, x, y, width, height, radius, fillStyle, strokeStyle, lineWidth) {
        ctx.save();
        ctx.beginPath();
        const maxR = Math.min(Math.abs(width), Math.abs(height)) / 2;
        let r = radius;
        if (typeof r === 'number') {
            r = Math.min(Math.max(0, r), maxR);
        } else if (typeof r === 'object' && r !== null) {
            r = {
                tl: Math.min(Math.max(0, r.tl || 0), maxR),
                tr: Math.min(Math.max(0, r.tr || 0), maxR),
                br: Math.min(Math.max(0, r.br || 0), maxR),
                bl: Math.min(Math.max(0, r.bl || 0), maxR)
            };
        } else {
            r = 0;
        }

        if (typeof ctx.roundRect === 'function') {
            if (typeof r === 'number') {
                ctx.roundRect(x, y, width, height, r);
            } else {
                ctx.roundRect(x, y, width, height, [r.tl, r.tr, r.br, r.bl]);
            }
        } else {
            const tl = typeof r === 'number' ? r : r.tl;
            const tr = typeof r === 'number' ? r : r.tr;
            const br = typeof r === 'number' ? r : r.br;
            const bl = typeof r === 'number' ? r : r.bl;
            ctx.moveTo(x + tl, y);
            ctx.arcTo(x + width, y, x + width, y + height, tr);
            ctx.arcTo(x + width, y + height, x, y + height, br);
            ctx.arcTo(x, y + height, x, y, bl);
            ctx.arcTo(x, y, x + width, y, tl);
            ctx.closePath();
        }

        if (fillStyle) {
            ctx.fillStyle = fillStyle;
            ctx.fill();
        }
        if (strokeStyle && lineWidth) {
            ctx.lineWidth = lineWidth;
            ctx.strokeStyle = strokeStyle;
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawText(ctx, text, x, y, options = {}) {
        ctx.save();
        const font = options.font || `16px ${FONT_FAMILY}`;
        ctx.font = font;
        ctx.fillStyle = options.color || '#1A1C1E';
        ctx.textAlign = options.align || 'left';
        ctx.textBaseline = options.baseline || 'top';
        ctx.fillText(String(text), x, y);
        ctx.restore();
    }

    function drawAvatarCircle(ctx, img, x, y, size, fallbackText = '学') {
        ctx.save();
        const radius = size / 2;
        const cx = x + radius;
        const cy = y + radius;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        if (img) {
            ctx.drawImage(img, x, y, size, size);
        } else {
            ctx.fillStyle = '#0061A4';
            ctx.fillRect(x, y, size, size);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `bold ${Math.round(size * 0.46)}px ${FONT_FAMILY}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(fallbackText, cx, cy);
        }
        ctx.restore();

        // 细腻外圈边框
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
    }

    /**
     * 绘制海报顶部大面积风景图 (上部约 58% 高度)
     */
    function drawPosterTopScenery(ctx, width, topH, bgImg) {
        if (bgImg && bgImg.naturalWidth && bgImg.naturalHeight) {
            const imgW = bgImg.naturalWidth;
            const imgH = bgImg.naturalHeight;
            const scale = Math.max(width / imgW, topH / imgH);
            const sw = width / scale;
            const sh = topH / scale;
            const sx = (imgW - sw) / 2;
            const sy = (imgH - sh) / 2;

            ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, width, topH);
        } else {
            // 用户明确要求：如果无法加载背景则使用纯白背景
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, topH);
        }
    }

    /**
     * 绘制极简对齐的 App 信息底栏
     * 规范：最下方显示app信息（app实际图标、“词迹”、“让背词更有趣”）。
     * 图标无需外容器包裹，直接绘制；如果是toy平台，右侧显示toy二维码，如果不是toy平台，右下角提供网页链接 (https://www.bilibili.com/toy/cyr)。
     */
    function drawSimplifiedBottomBar(ctx, width, footerY, footerH, appIconImg, qrImg, isToy) {
        const iconSize = 48;
        const iconX = 48;
        const centerY = footerY + footerH / 2;
        const iconY = centerY - iconSize / 2;

        // 左侧：App 真实图标 (无外容器包裹，直接绘制原始图标)
        if (appIconImg) {
            ctx.drawImage(appIconImg, iconX, iconY, iconSize, iconSize);
        } else {
            const logoGrad = ctx.createLinearGradient(iconX, iconY, iconX + iconSize, iconY + iconSize);
            logoGrad.addColorStop(0, '#0061A4');
            logoGrad.addColorStop(1, '#00487D');
            drawRoundRect(ctx, iconX, iconY, iconSize, iconSize, 12, logoGrad);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `bold 22px ${FONT_FAMILY}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('词', iconX + iconSize / 2, iconY + iconSize / 2);
        }

        // 左侧文字：与图标垂直居中精确对齐
        const textX = iconX + iconSize + 14;
        drawText(ctx, '词迹', textX, centerY - 9, {
            font: `bold 18px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            baseline: 'middle'
        });
        drawText(ctx, '让背词更有趣', textX, centerY + 13, {
            font: `500 13px ${FONT_FAMILY}`,
            color: '#74777F',
            baseline: 'middle'
        });

        // 右侧：如果是 Toy 平台显示 Toy 真实二维码，非 Toy 平台显示网页链接 (带精美白底圆角线框)
        if (isToy && qrImg) {
            const qrSize = 54;
            const qrX = width - 48 - qrSize;
            const qrY = centerY - qrSize / 2;

            drawRoundRect(ctx, qrX - 2, qrY - 2, qrSize + 4, qrSize + 4, 6, '#FFFFFF', '#E2E8F0', 1);
            ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
        } else if (!isToy) {
            const urlText = 'https://www.bilibili.com/toy/cyr';
            ctx.font = `600 13px ${FONT_FAMILY}`;
            const urlW = ctx.measureText(urlText).width;
            const pillW = urlW + 28;
            const pillH = 34;
            const pillX = width - 48 - pillW;
            const pillY = centerY - pillH / 2;
            drawRoundRect(ctx, pillX, pillY, pillW, pillH, 8, '#FFFFFF', '#CBD5E1', 1.5);
            drawText(ctx, urlText, pillX + pillW / 2, centerY, {
                font: `600 13px ${FONT_FAMILY}`,
                color: '#1E293B',
                align: 'center',
                baseline: 'middle'
            });
        }
    }

    /**
     * 辅助查找单词音标与释义 (优先从本地内置库与词书缓存查找)
     */
    function findWordDetail(rawWord) {
        if (!rawWord) return null;
        const wClean = String(rawWord).trim().toLowerCase();

        // 1. DEFAULT_WORDS 内置词库
        if (typeof DEFAULT_WORDS !== 'undefined' && Array.isArray(DEFAULT_WORDS)) {
            const found = DEFAULT_WORDS.find(item => item && (item.word || '').trim().toLowerCase() === wClean);
            if (found) {
                let meaning = '';
                if (found.meanings && found.meanings.length > 0) {
                    meaning = found.meanings.map(m => (m.pos ? m.pos + ' ' : '') + m.meaning).join('；');
                } else if (found.meaning) {
                    meaning = found.meaning;
                }
                return {
                    word: found.word,
                    phone: found.phone || '',
                    meaning: meaning
                };
            }
        }

        // 2. BookManager 词书缓存
        if (typeof BookManager !== 'undefined' && BookManager.bookCache) {
            for (const bId of Object.keys(BookManager.bookCache)) {
                const list = BookManager.bookCache[bId];
                if (Array.isArray(list)) {
                    const found = list.find(item => item && (item.word || '').trim().toLowerCase() === wClean);
                    if (found) {
                        let meaning = '';
                        if (found.meanings && found.meanings.length > 0) {
                            meaning = found.meanings.map(m => (m.pos ? m.pos + ' ' : '') + m.meaning).join('；');
                        } else if (found.meaning) {
                            meaning = found.meaning;
                        }
                        return {
                            word: found.word,
                            phone: found.phone || '',
                            meaning: meaning
                        };
                    }
                }
            }
        }

        return null;
    }

    /**
     * 规范化单个单词对象
     */
    function normalizeWordCandidate(candidate) {
        if (!candidate) return null;
        let wordStr = '';
        let phoneStr = '';
        let meaningStr = '';
        let sentenceStr = '';

        if (typeof candidate === 'string') {
            wordStr = candidate.trim();
        } else if (typeof candidate === 'object') {
            wordStr = (candidate.word || '').trim();
            phoneStr = candidate.phone || candidate.pinyin || '';
            sentenceStr = candidate.sentence || candidate.example || '';
            if (candidate.meanings && candidate.meanings.length > 0) {
                meaningStr = candidate.meanings.map(m => (m.pos ? m.pos + ' ' : '') + m.meaning).join('；');
                if (!sentenceStr && candidate.meanings[0].examples && candidate.meanings[0].examples.length > 0) {
                    const ex = candidate.meanings[0].examples[0];
                    sentenceStr = ex.sentence + (ex.source ? ` 《${ex.source.replace(/[《》]/g, '')}》` : '');
                }
            } else if (candidate.meaning) {
                meaningStr = candidate.meaning;
            }
            if (!sentenceStr && candidate.senses && candidate.senses.length > 0) {
                for (const s of candidate.senses) {
                    if (s.examples && s.examples.length > 0 && s.examples[0].sentence) {
                        sentenceStr = s.examples[0].sentence + (s.examples[0].source ? ` 《${s.examples[0].source.replace(/[《》]/g, '')}》` : '');
                        break;
                    }
                }
            }
        }

        if (!wordStr) return null;

        // 如果缺失音标或释义，尝试从全局词典补全
        if (!phoneStr || !meaningStr) {
            const detail = findWordDetail(wordStr);
            if (detail) {
                if (!phoneStr) phoneStr = detail.phone || '';
                if (!meaningStr) meaningStr = detail.meaning || '';
            }
        }

        return {
            word: wordStr,
            phone: phoneStr,
            meaning: meaningStr,
            sentence: sentenceStr
        };
    }

    /**
     * 随机抽取一个词展示 (多级智能候选池，防重复抽取，支持换词轮转)
     * 严格优先级：今日错词 > 本次学习词库 > 生涯高频错词 > 学过的单词 > 当前词书 > 默认词库 > 经典常备文库
     */
    function pickPosterHighlightWord(options = {}) {
        const isShiCi = (options.sessionType === 'shici');
        const excludeWord = (options.excludeWord || '').trim().toLowerCase();
        const recentWords = Array.isArray(options.recentWords) ? options.recentWords.map(w => String(w || '').trim().toLowerCase()) : [];

        function isExcluded(wStr) {
            if (!wStr) return true;
            const clean = String(wStr).trim().toLowerCase();
            if (excludeWord && clean === excludeWord) return true;
            if (recentWords.includes(clean)) return true;
            return false;
        }

        function pickFromList(list) {
            if (!Array.isArray(list) || list.length === 0) return null;
            // 1. 优先从既不等于当前词，又不在近期出现过的集合中随机抽取
            let filtered = list.filter(item => {
                const w = item?.word || (Array.isArray(item) ? item[0] : item);
                return !isExcluded(w);
            });
            // 2. 若被近期集合排空，则只严格排除当前刚展示的词
            if (filtered.length === 0 && excludeWord) {
                filtered = list.filter(item => {
                    const w = item?.word || (Array.isArray(item) ? item[0] : item);
                    return String(w || '').trim().toLowerCase() !== excludeWord;
                });
            }
            if (filtered.length === 0) {
                filtered = list;
            }
            if (filtered.length > 0) {
                const chosen = filtered[Math.floor(Math.random() * filtered.length)];
                return normalizeWordCandidate(chosen);
            }
            return null;
        }

        // 优先级 1: 本次学习小结中的错词
        const candidatesP1 = [];
        if (options.sessionMistakesList && Array.isArray(options.sessionMistakesList)) {
            options.sessionMistakesList.forEach(w => {
                if (w) candidatesP1.push(w);
            });
        }
        if (candidatesP1.length === 0 && options.pool && Array.isArray(options.pool)) {
            options.pool.forEach(p => {
                if (p && (!p.isCorrect || p._isWrong)) {
                    candidatesP1.push(p);
                }
            });
        }
        if (candidatesP1.length > 0) {
            const picked = pickFromList(candidatesP1);
            if (picked && picked.word) return picked;
        }

        // 优先级 2: 如果是本次学习小结 (isSession)，优先从本次实际学习的词库 pool 中抽取一个词
        if (options.isSession && options.pool && Array.isArray(options.pool) && options.pool.length > 0) {
            const picked = pickFromList(options.pool);
            if (picked && picked.word) return picked;
        }

        // 优先级 3: 生涯高频错词 (若为实词模式则避免抽取英文历史错词)
        if (!isShiCi) {
            const mistakes = (typeof userStats !== 'undefined' && userStats.mistakes) ? userStats.mistakes : {};
            const mistakeEntries = Object.entries(mistakes).filter(([k, v]) => v && (v.count || 0) >= 1);
            if (mistakeEntries.length > 0) {
                const mistakeList = mistakeEntries.map(([w, v]) => ({
                    word: w,
                    phone: v.phone || v.pinyin || '',
                    meaning: v.meaning || '',
                    count: v.count || 1
                }));
                const picked = pickFromList(mistakeList);
                if (picked && picked.word) return picked;
            }
        }

        // 优先级 4: 学过的单词 (实词模式下跳过英文复习库)
        const candidatesP4 = [];
        if (!isShiCi && typeof EbbinghausEngine !== 'undefined' && typeof EbbinghausEngine.getAllLearnedWords === 'function') {
            const learned = EbbinghausEngine.getAllLearnedWords();
            if (Array.isArray(learned) && learned.length > 0) {
                candidatesP4.push(...learned);
            }
        }
        if (candidatesP4.length === 0 && options.pool && Array.isArray(options.pool) && options.pool.length > 0) {
            candidatesP4.push(...options.pool);
        }
        if (candidatesP4.length > 0) {
            const picked = pickFromList(candidatesP4);
            if (picked && picked.word) return picked;
        }

        // 优先级 5: 当前词书中的所有单词
        if (typeof BookManager !== 'undefined' && typeof BookManager.getCurrentBook === 'function') {
            try {
                const curBook = BookManager.getCurrentBook();
                if (curBook && Array.isArray(curBook.words) && curBook.words.length > 0) {
                    const picked = pickFromList(curBook.words);
                    if (picked && picked.word) return picked;
                }
            } catch (e) { }
        }

        // 优先级 6: 默认词库 / 实词全局词库
        if (isShiCi) {
            if (typeof ShiCiManager !== 'undefined' && Array.isArray(ShiCiManager.data) && ShiCiManager.data.length > 0) {
                const picked = pickFromList(ShiCiManager.data);
                if (picked && picked.word) return picked;
            }
        } else {
            const candidatesP6 = [];
            if (typeof DEFAULT_WORDS !== 'undefined' && Array.isArray(DEFAULT_WORDS) && DEFAULT_WORDS.length > 0) {
                candidatesP6.push(...DEFAULT_WORDS);
            }
            if (candidatesP6.length > 0) {
                const picked = pickFromList(candidatesP6);
                if (picked && picked.word) return picked;
            }
        }

        // 优先级 7: 经典常备文库轮换兜底 (即使离线也确保每次换词都不相同)
        if (isShiCi) {
            const shiciFallbacks = [
                { word: '按', phone: '', meaning: '[动词] 巡行，巡视', sentence: '项王按剑而跽曰：“客何为者？” 《鸿门宴》' },
                { word: '拔', phone: '', meaning: '[动词] 攻取，攻克', sentence: '其后秦伐赵，拔石城。 《廉颇蔺相如列传》' },
                { word: '拜', phone: '', meaning: '[动词] 授予官职', sentence: '拜为上卿，位在廉颇之右。 《廉颇蔺相如列传》' },
                { word: '暴', phone: '', meaning: '[动词] 显露，暴露', sentence: '暴霜露，斩荆棘，以有尺寸之地。 《六国论》' },
                { word: '倍', phone: '', meaning: '[动词] 违背，背叛', sentence: '愿伯具言臣之不敢倍德也。 《鸿门宴》' },
                { word: '本', phone: '', meaning: '[名词] 草木的根或茎干；基础', sentence: '求木之长者，必固其根本。 《谏太宗十思疏》' },
                { word: '鄙', phone: '', meaning: '[形容词] 见识浅陋', sentence: '肉食者鄙，未能远谋。 《曹刿论战》' },
                { word: '兵', phone: '', meaning: '[名词] 兵器，武器', sentence: '斩木为兵，揭竿为旗。 《过秦论》' },
                { word: '病', phone: '', meaning: '[动词] 担心，忧虑', sentence: '向吾不为斯役，则久已病矣。 《捕蛇者说》' },
                { word: '策', phone: '', meaning: '[动词] 驱使，用鞭子打', sentence: '执策而临之，曰：“天下无马！” 《马说》' }
            ];
            return pickFromList(shiciFallbacks) || shiciFallbacks[0];
        }

        const englishFallbacks = [
            { word: 'adept', phone: '/əˈdept/', meaning: 'adj. 熟练的，内行的' },
            { word: 'serendipity', phone: '/ˌserənˈdɪpəti/', meaning: 'n. 意外惊喜，机缘巧合' },
            { word: 'epiphany', phone: '/ɪˈpɪfəni/', meaning: 'n. 顿悟，深刻领悟' },
            { word: 'resilience', phone: '/rɪˈzɪliəns/', meaning: 'n. 韧性，复原力' },
            { word: 'lucid', phone: '/ˈluːsɪd/', meaning: 'adj. 清晰的，明白易懂的' },
            { word: 'perseverance', phone: '/ˌpɜːsəˈvɪərəns/', meaning: 'n. 坚持不懈，百折不挠' },
            { word: 'quintessence', phone: '/kwɪnˈtesns/', meaning: 'n. 典范，精髓' },
            { word: 'luminous', phone: '/ˈluːmɪnəs/', meaning: 'adj. 发光的，明亮的' },
            { word: 'mellifluous', phone: '/məˈlɪfluəs/', meaning: 'adj. 悦耳动听的' },
            { word: 'catalyst', phone: '/ˈkætəlɪst/', meaning: 'n. 催化剂，推动因素' }
        ];
        return pickFromList(englishFallbacks) || englishFallbacks[0];
    }

    /**
     * 动态检测背景区域像素亮度 (感知亮度 > 140 为浅色背景，否则为深色背景)
     */
    function getBackgroundBrightness(ctx, x, y, width, height) {
        try {
            const sampleX = Math.max(0, Math.round(x));
            const sampleY = Math.max(0, Math.round(y));
            const sampleW = Math.min(Math.max(10, Math.round(width)), 450);
            const sampleH = Math.min(Math.max(10, Math.round(height)), 260);
            const imgData = ctx.getImageData(sampleX, sampleY, sampleW, sampleH);
            const data = imgData.data;
            let totalLuminance = 0;
            const count = data.length / 4;
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                totalLuminance += lum;
            }
            return totalLuminance / (count || 1);
        } catch (e) {
            return 100;
        }
    }

    function wrapCanvasTextLines(ctx, text, maxWidth, font, maxLines = 3) {
        const str = String(text || '').trim();
        if (!str) return [];
        ctx.save();
        ctx.font = font;
        if (ctx.measureText(str).width <= maxWidth) {
            ctx.restore();
            return [str];
        }
        const hasSpaces = /\s/.test(str);
        const tokens = hasSpaces ? str.split(/\s+/) : Array.from(str);
        const lines = [];
        let current = '';

        const pushBrokenToken = (tok) => {
            let chunk = '';
            for (const ch of Array.from(tok)) {
                if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                    lines.push(chunk);
                    chunk = ch;
                } else {
                    chunk += ch;
                }
            }
            return chunk;
        };

        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            const sep = (hasSpaces && current) ? ' ' : '';
            const candidate = current + sep + tok;
            if (ctx.measureText(candidate).width <= maxWidth) {
                current = candidate;
            } else {
                if (current) lines.push(current);
                if (ctx.measureText(tok).width > maxWidth) {
                    current = pushBrokenToken(tok);
                } else {
                    current = tok;
                }
            }
        }
        if (current) lines.push(current);

        if (lines.length > maxLines) {
            const trimmed = lines.slice(0, maxLines);
            let last = trimmed[maxLines - 1];
            while (last.length > 1 && ctx.measureText(last + '...').width > maxWidth) {
                last = last.slice(0, -1).trimEnd();
            }
            trimmed[maxLines - 1] = last + '...';
            ctx.restore();
            return trimmed;
        }
        ctx.restore();
        return lines;
    }

    function drawAutoFitText(ctx, text, x, y, maxWidth, baseSize, minSize, weight, color, options = {}) {
        const str = String(text || '');
        ctx.save();
        let size = baseSize;
        ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
        while (size > minSize && ctx.measureText(str).width > maxWidth) {
            size -= 2;
            ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
        }
        ctx.fillStyle = color || '#1A1C1E';
        ctx.textAlign = options.align || 'left';
        ctx.textBaseline = options.baseline || 'top';
        ctx.fillText(str, x, y);
        ctx.restore();
        return size;
    }

    /**
     * 在海报风景背景上绘制抽取的单词或实词
     * 规范：
     * 1. 单词不要大写，保持原始大小写或自然小写；
     * 2. 更改音标字体，确保美观（使用优选排印字体栈）；
     * 3. 删除毛玻璃边框；
     * 4. 动态对比度：背景浅色用黑色字体，背景深色用白色字体；
     * 5. 实词不显示拼音，并在释义下方展示对应例句；
     * 6. 长词组自动缩放字号并按词换行，确保永不超出海报宽度。
     */
    function drawPosterWordOverlay(ctx, width, wordInfo, topH) {
        if (!wordInfo || !wordInfo.word) return;

        ctx.save();
        const rawWord = String(wordInfo.word || '').trim();
        const isChinese = /[\u4e00-\u9fa5]/.test(rawWord);
        // 单词不要大写，保持自然小写 (实词保持汉字)
        const wordText = isChinese ? rawWord : rawWord.toLowerCase();

        // 实词不需要显示拼音/音标，英文显示美观音标
        let phoneText = isChinese ? '' : (wordInfo.phone ? String(wordInfo.phone).trim() : '');
        if (phoneText && !phoneText.startsWith('/') && !phoneText.startsWith('[')) {
            phoneText = `/${phoneText}/`;
        }

        const meaningText = wordInfo.meaning ? String(wordInfo.meaning).replace(/★/g, '').trim() : '';

        // 实词例句 (仅实词展示在释义下方)
        let exampleText = '';
        if (isChinese) {
            exampleText = wordInfo.sentence || wordInfo.example || '';
            if (!exampleText && wordInfo.senses && wordInfo.senses.length > 0) {
                for (const s of wordInfo.senses) {
                    if (s.examples && s.examples.length > 0 && s.examples[0].sentence) {
                        exampleText = s.examples[0].sentence + (s.examples[0].source ? ` 《${s.examples[0].source.replace(/[《》]/g, '')}》` : '');
                        break;
                    }
                }
            }
        }

        const textX = 48;
        const textY = 104;
        const maxTextW = width - textX * 2;

        // 1. 先计算单词/长词组的自适应字号与折行结果
        let wordFontSize = isChinese ? 58 : 52;
        ctx.font = `bold ${wordFontSize}px ${FONT_FAMILY}`;
        let wordLines = [wordText];
        if (ctx.measureText(wordText).width > maxTextW) {
            // 先尝试缩小字号单行容纳（适合较长单词或中等词组）
            let fittedSingle = false;
            const minSingleSize = wordText.includes(' ') ? 38 : 32;
            for (let sz = wordFontSize - 2; sz >= minSingleSize; sz -= 2) {
                ctx.font = `bold ${sz}px ${FONT_FAMILY}`;
                if (ctx.measureText(wordText).width <= maxTextW) {
                    wordFontSize = sz;
                    fittedSingle = true;
                    break;
                }
            }
            if (!fittedSingle) {
                // 长词组：适度缩小字号并按词自然换行（最多 3 行）
                wordFontSize = 38;
                wordLines = wrapCanvasTextLines(ctx, wordText, maxTextW, `bold ${wordFontSize}px ${FONT_FAMILY}`, 3);
                if (wordLines.length >= 3) {
                    wordFontSize = 34;
                    wordLines = wrapCanvasTextLines(ctx, wordText, maxTextW, `bold ${wordFontSize}px ${FONT_FAMILY}`, 3);
                }
            }
        }
        const wordLineH = Math.round(wordFontSize * 1.24);
        const wordBlockH = wordLines.length * wordLineH;

        // 动态检测背景区域亮度 (感知亮度 > 140 为浅色背景，否则为深色背景)
        const lum = getBackgroundBrightness(ctx, textX, textY, Math.min(maxTextW, 450), Math.min(260, wordBlockH + 150));
        const isLightBg = lum > 140;

        const mainColor = isLightBg ? '#0F172A' : '#FFFFFF';
        const subColor = isLightBg ? '#334155' : 'rgba(255, 255, 255, 0.92)';
        const exampleColor = isLightBg ? '#475569' : 'rgba(255, 255, 255, 0.82)';
        const shadowColor = isLightBg ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.65)';
        const shadowBlur = isLightBg ? 6 : 10;

        // 文字柔和阴影，确保在任何复杂自然光下都清晰易读
        ctx.shadowColor = shadowColor;
        ctx.shadowBlur = shadowBlur;
        ctx.shadowOffsetY = isLightBg ? 1 : 2;

        // 1. 绘制单词/词组大字
        let nextY = textY;
        wordLines.forEach((line) => {
            drawText(ctx, line, textX, nextY, {
                font: `bold ${wordFontSize}px ${FONT_FAMILY}`,
                color: mainColor
            });
            nextY += wordLineH;
        });
        nextY += 8;

        // 2. 音标 (使用专用美观排印字体，超出宽度自动折行)
        if (phoneText) {
            const PHONETIC_FONT = '"Segoe UI", -apple-system, BlinkMacSystemFont, "Lucida Sans Unicode", "Arial Unicode MS", "PingFang SC", sans-serif';
            const phoneFont = `500 22px ${PHONETIC_FONT}`;
            const phoneLines = wrapCanvasTextLines(ctx, phoneText, maxTextW, phoneFont, 2);
            phoneLines.forEach((line) => {
                drawText(ctx, line, textX, nextY, {
                    font: phoneFont,
                    color: subColor
                });
                nextY += 32;
            });
            nextY += 6;
        }

        // 3. 中文释义 (超出宽度自动折行，最多 2 行)
        if (meaningText) {
            const meaningFont = `bold 22px ${FONT_FAMILY}`;
            const meaningLines = wrapCanvasTextLines(ctx, meaningText, maxTextW, meaningFont, 2);
            meaningLines.forEach((line) => {
                drawText(ctx, line, textX, nextY, {
                    font: meaningFont,
                    color: mainColor
                });
                nextY += 32;
            });
            nextY += 6;
        }

        // 4. 实词例句 (仅在实词时显示在释义下方，超出宽度自动折行，最多 2 行)
        if (exampleText) {
            const exampleFont = `500 17px ${FONT_FAMILY}`;
            const exampleLines = wrapCanvasTextLines(ctx, exampleText, maxTextW, exampleFont, 2);
            exampleLines.forEach((line) => {
                drawText(ctx, line, textX, nextY, {
                    font: exampleFont,
                    color: exampleColor
                });
                nextY += 26;
            });
        }

        ctx.restore();
    }

    /**
     * 将统计数值拆分为“数字片段”与“单位/文字片段”（如 "2小时35分" -> 2 / 小时 / 35 / 分）
     */
    function tokenizeStatValue(rawValue) {
        const str = String(rawValue == null ? '' : rawValue).trim();
        if (!str) return [];
        const tokens = [];
        const re = /(\d+(?:\.\d+)?)|([^\d]+)/g;
        let match;
        while ((match = re.exec(str)) !== null) {
            if (match[1] !== undefined) {
                tokens.push({ text: match[1], isNum: true });
            } else if (match[2] !== undefined) {
                const cleaned = match[2].trim();
                if (cleaned) {
                    tokens.push({ text: cleaned, isNum: false });
                }
            }
        }
        return tokens;
    }

    /**
     * 计算“彩色突出数字 + 缩小单位文字”混排后的渲染总宽度
     */
    function measureMixedStatWidth(ctx, rawValue, numSize, options = {}) {
        const tokens = tokenizeStatValue(rawValue);
        if (tokens.length === 0) return 0;
        const numWeight = options.numWeight || '700';
        const unitWeight = options.unitWeight || '600';
        const unitRatio = typeof options.unitRatio === 'number' ? options.unitRatio : 0.42;
        const minUnitSize = typeof options.minUnitSize === 'number' ? options.minUnitSize : 16;
        const unitSize = Math.max(minUnitSize, Math.round(numSize * unitRatio));
        const numToUnitGap = Math.max(3, Math.round(numSize * 0.08));
        const unitToNumGap = Math.max(5, Math.round(numSize * 0.14));

        ctx.save();
        let totalWidth = 0;
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (i > 0) {
                const prev = tokens[i - 1];
                if (prev.isNum && !tok.isNum) totalWidth += numToUnitGap;
                else if (!prev.isNum && tok.isNum) totalWidth += unitToNumGap;
                else totalWidth += 2;
            }
            ctx.font = tok.isNum
                ? `${numWeight} ${numSize}px ${FONT_FAMILY}`
                : `${unitWeight} ${unitSize}px ${FONT_FAMILY}`;
            totalWidth += ctx.measureText(tok.text).width;
        }
        ctx.restore();
        return totalWidth;
    }

    /**
     * 绘制“不同颜色突出数字 + 缩小单位文字”的混排统计值（按基线齐平）
     */
    function drawMixedStatValue(ctx, rawValue, x, topY, numSize, options = {}) {
        const tokens = tokenizeStatValue(rawValue);
        if (tokens.length === 0) return;

        const numWeight = options.numWeight || '700';
        const unitWeight = options.unitWeight || '600';
        const unitRatio = typeof options.unitRatio === 'number' ? options.unitRatio : 0.42;
        const minUnitSize = typeof options.minUnitSize === 'number' ? options.minUnitSize : 16;
        const unitSize = Math.max(minUnitSize, Math.round(numSize * unitRatio));
        const numColor = options.numColor || '#0061A4';
        const unitColor = options.unitColor || '#5F6368';
        const align = options.align || 'left';
        const numToUnitGap = Math.max(3, Math.round(numSize * 0.08));
        const unitToNumGap = Math.max(5, Math.round(numSize * 0.14));

        const totalW = measureMixedStatWidth(ctx, rawValue, numSize, {
            numWeight,
            unitWeight,
            unitRatio,
            minUnitSize
        });

        let curX = x;
        if (align === 'center') curX = x - totalW / 2;
        else if (align === 'right') curX = x - totalW;

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        ctx.font = `${numWeight} ${numSize}px ${FONT_FAMILY}`;
        const refMetrics = ctx.measureText('0');
        const ascent = (refMetrics && typeof refMetrics.actualBoundingBoxAscent === 'number' && refMetrics.actualBoundingBoxAscent > 0)
            ? refMetrics.actualBoundingBoxAscent
            : Math.round(numSize * 0.78);
        const baselineY = Math.round(topY + ascent + numSize * 0.08);

        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (i > 0) {
                const prev = tokens[i - 1];
                if (prev.isNum && !tok.isNum) curX += numToUnitGap;
                else if (!prev.isNum && tok.isNum) curX += unitToNumGap;
                else curX += 2;
            }
            if (tok.isNum) {
                ctx.font = `${numWeight} ${numSize}px ${FONT_FAMILY}`;
                ctx.fillStyle = numColor;
                ctx.fillText(tok.text, curX, baselineY);
            } else {
                ctx.font = `${unitWeight} ${unitSize}px ${FONT_FAMILY}`;
                ctx.fillStyle = unitColor;
                const unitOffsetY = /[\u4e00-\u9fa5]/.test(tok.text) ? -1 : 0;
                ctx.fillText(tok.text, curX, baselineY + unitOffsetY);
            }
            curX += ctx.measureText(tok.text).width;
        }
        ctx.restore();
    }

    /* ==========================================================================
       1. 生成学习成绩海报 (背单词小结 / 个人中心成长报告) - 极简结构
       ========================================================================== */
    async function generateStudyPoster(options = {}) {
        const width = 750;
        const height = 1334;
        const dpr = 2; // 2x 超清渲染
        const isToy = isToyPlatform();

        const myName = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '词迹学员';
        const myAvatarUrl = (typeof getUserAvatar === 'function') ? getUserAvatar(myName) : '';

        // 并行加载全部资源
        const [bgImg, appIconImg, myAvatarImg, qrImg] = await Promise.all([
            preloadBackgroundImage(),
            preloadAppIcon(),
            loadImageAsync(myAvatarUrl, 1200),
            isToy ? getOrLoadToyQrImage() : Promise.resolve(null)
        ]);

        const canvas = document.createElement('canvas');
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        // 结构设计：上方大面积风景背景图 + 下部纯净白底 2×2 学习数据区（词数与学习时长）
        const topH = 740;
        const bottomY = topH;
        const bottomH = height - bottomY;

        // 1. 上部大面积完整风景图
        drawPosterTopScenery(ctx, width, topH, bgImg);

        // 2. 在背景图中抽取并展示一个词（优先级：今日错词 > 生涯高频错词 > 学过的单词 > 随机单词）
        const highlightWord = options.fixedHighlightWord || pickPosterHighlightWord(options);
        _lastPosterHighlightWord = highlightWord;
        drawPosterWordOverlay(ctx, width, highlightWord, topH);

        // 3. 下部白底信息区 (干净纯粹，无任何多余嵌套卡片)
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, bottomY, width, bottomH);

        // 顶部分界柔和线
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, bottomY);
        ctx.lineTo(width, bottomY);
        ctx.stroke();

        // 用户头像与日期行
        const userRowY = bottomY + 38;
        drawAvatarCircle(ctx, myAvatarImg, 48, userRowY - 18, 36, myName.slice(0, 1));
        drawText(ctx, formatPosterDate(), 96, userRowY, {
            font: `bold 16px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            baseline: 'middle'
        });

        // 4. 统计数据：今日已学词数、累计学习词数、今日学习时长、累计学习时长
        const summaryStats = (typeof DailyStudyTracker !== 'undefined' && typeof DailyStudyTracker.getSummaryStats === 'function')
            ? DailyStudyTracker.getSummaryStats()
            : null;
        const todayLogs = (typeof DailyStudyTracker !== 'undefined' && DailyStudyTracker.getLogs) ? DailyStudyTracker.getLogs() : {};
        const todayKey = (typeof DailyStudyTracker !== 'undefined' && DailyStudyTracker.getTodayStr) ? DailyStudyTracker.getTodayStr() : '';
        const todayData = (todayKey && todayLogs[todayKey]) ? todayLogs[todayKey] : { learned: 0 };

        const stats = (typeof userStats !== 'undefined' && userStats) ? userStats : { total: 0 };
        const totalWords = summaryStats ? Math.max(summaryStats.totalWords || 0, stats.total || 0) : (stats.total || 0);
        const todayLearned = summaryStats
            ? (summaryStats.todayLearnAndReview || summaryStats.todayLearned || options.sessionTotal || 0)
            : ((todayData && typeof todayData.learned === 'number') ? todayData.learned : (options.sessionTotal || 0));
        const todayDurationText = summaryStats && summaryStats.todayDurationFormatted
            ? summaryStats.todayDurationFormatted
            : ((typeof DailyStudyTracker !== 'undefined' && typeof DailyStudyTracker.formatDuration === 'function')
                ? DailyStudyTracker.formatDuration(todayData.durationSeconds || 0, true)
                : '0分钟');
        const totalDurationText = summaryStats && summaryStats.totalDurationFormatted
            ? summaryStats.totalDurationFormatted
            : '0分钟';

        const dataY1 = bottomY + 86;
        const dataY2 = dataY1 + 148;
        const col1X = 48;
        const col2X = width / 2 + 20;
        const colMaxW = (width / 2) - 56;

        // 统一计算四项核心指标的共同数字字号（缩小“小时”“分钟”等汉字单位，保持上下行数字字号与行距完全一致）
        const statWeight = '700';
        const computeFitMixedFontSize = (text, baseSize, minSize) => {
            let sz = baseSize;
            while (sz > minSize && measureMixedStatWidth(ctx, text, sz, { numWeight: statWeight }) > colMaxW) {
                sz -= 2;
            }
            return sz;
        };
        const statFontSize = Math.min(
            computeFitMixedFontSize(`${todayLearned}`, 52, 34),
            computeFitMixedFontSize(`${totalWords}`, 52, 34),
            computeFitMixedFontSize(todayDurationText, 52, 34),
            computeFitMixedFontSize(totalDurationText, 52, 34)
        );
        const labelOffset = Math.round(statFontSize + 14);
        const subOffset = labelOffset + 26;
        const unitTextColor = '#5F6368';

        // 第 1 行左：今日已学词数
        drawMixedStatValue(ctx, `${todayLearned}`, col1X, dataY1, statFontSize, {
            numWeight: statWeight,
            numColor: '#0061A4',
            unitColor: unitTextColor
        });
        drawText(ctx, '今日已学词数', col1X, dataY1 + labelOffset, {
            font: `700 16px ${FONT_FAMILY}`,
            color: '#1A1C1E'
        });
        drawText(ctx, 'TODAY I LEARNED', col1X, dataY1 + subOffset, {
            font: `600 11px ${FONT_FAMILY}`,
            color: '#74777F'
        });

        // 第 1 行右：累计学习词数
        drawMixedStatValue(ctx, `${totalWords}`, col2X, dataY1, statFontSize, {
            numWeight: statWeight,
            numColor: '#006874',
            unitColor: unitTextColor
        });
        drawText(ctx, '累计学习词数', col2X, dataY1 + labelOffset, {
            font: `700 16px ${FONT_FAMILY}`,
            color: '#1A1C1E'
        });
        drawText(ctx, 'WORDS LEARNED', col2X, dataY1 + subOffset, {
            font: `600 11px ${FONT_FAMILY}`,
            color: '#74777F'
        });

        // 第 2 行左：今日学习时长
        drawMixedStatValue(ctx, todayDurationText, col1X, dataY2, statFontSize, {
            numWeight: statWeight,
            numColor: '#6750A4',
            unitColor: unitTextColor
        });
        drawText(ctx, '今日学习时长', col1X, dataY2 + labelOffset, {
            font: `700 16px ${FONT_FAMILY}`,
            color: '#1A1C1E'
        });
        drawText(ctx, "TODAY'S STUDY TIME", col1X, dataY2 + subOffset, {
            font: `600 11px ${FONT_FAMILY}`,
            color: '#74777F'
        });

        // 第 2 行右：累计学习时长
        drawMixedStatValue(ctx, totalDurationText, col2X, dataY2, statFontSize, {
            numWeight: statWeight,
            numColor: '#B45309',
            unitColor: unitTextColor
        });
        drawText(ctx, '累计学习时长', col2X, dataY2 + labelOffset, {
            font: `700 16px ${FONT_FAMILY}`,
            color: '#1A1C1E'
        });
        drawText(ctx, 'TOTAL STUDY TIME', col2X, dataY2 + subOffset, {
            font: `600 11px ${FONT_FAMILY}`,
            color: '#74777F'
        });

        // 5. 最下方 App 信息底栏 (App真实图标+名称+Slogan，Toy显示二维码，非Toy显示网页链接)
        const footerH = 90;
        const footerY = height - footerH - 18;
        drawSimplifiedBottomBar(ctx, width, footerY, footerH, appIconImg, qrImg, isToy);

        const outUrl = canvas.toDataURL('image/png');
        canvas.width = 0;
        canvas.height = 0;
        return outUrl;
    }

    /* ==========================================================================
       2. 生成对局战果海报 (人机对战 / 远程联机) - 极简结构
       ========================================================================== */
    async function generateDuelPoster(options = {}) {
        const width = 750;
        const height = 1334;
        const dpr = 2; // 2x 超清渲染
        const isToy = isToyPlatform();

        const myName = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '我方学员';
        const myAvatarUrl = (typeof getUserAvatar === 'function') ? getUserAvatar(myName) : '';

        let oppoName = options.oppoName || (options.isAi ? `系统AI (${options.oppoRank || 1}段)` : '对手');
        let oppoAvatarUrl = '';
        if (!options.isAi && options.oppoName) {
            oppoAvatarUrl = (typeof getUserAvatar === 'function') ? getUserAvatar(options.oppoName) : '';
        }

        const [bgImg, appIconImg, myAvatarImg, oppoAvatarImg, qrImg] = await Promise.all([
            preloadBackgroundImage(),
            preloadAppIcon(),
            loadImageAsync(myAvatarUrl, 1200),
            oppoAvatarUrl ? loadImageAsync(oppoAvatarUrl, 1200) : Promise.resolve(null),
            isToy ? getOrLoadToyQrImage() : Promise.resolve(null)
        ]);

        const canvas = document.createElement('canvas');
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        const topH = 740;
        const bottomY = topH;
        const bottomH = height - bottomY;

        // 1. 上部风景图 + 抽取展示一个词（与学习成绩海报保持一致）
        drawPosterTopScenery(ctx, width, topH, bgImg);
        const highlightWord = options.fixedHighlightWord || pickPosterHighlightWord(options);
        _lastPosterHighlightWord = highlightWord;
        drawPosterWordOverlay(ctx, width, highlightWord, topH);

        // 2. 下部纯净白底数据区
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, bottomY, width, bottomH);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, bottomY);
        ctx.lineTo(width, bottomY);
        ctx.stroke();

        // 用户头像与日期行（仅展示日期）
        const userRowY = bottomY + 34;
        drawAvatarCircle(ctx, myAvatarImg, 48, userRowY - 16, 32, myName.slice(0, 1));
        drawText(ctx, formatPosterDate(), 92, userRowY, {
            font: `700 15px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            baseline: 'middle'
        });

        // 对战模式标题 + 排位赛/友谊赛（纯文字排印，不使用胶囊）
        const modeDesc = options.modeLabel || (options.isAi ? '人机对战' : '远程联机');
        const modeTitleY = bottomY + 72;
        const modeMidY = modeTitleY + 13;
        drawText(ctx, modeDesc, 48, modeMidY, {
            font: `700 24px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            baseline: 'middle'
        });
        if (options.matchTypeLabel) {
            ctx.save();
            ctx.font = `700 24px ${FONT_FAMILY}`;
            const modeDescW = ctx.measureText(modeDesc).width;
            const isRankedLabel = options.matchTypeLabel === '排位赛';
            drawText(ctx, '·', 48 + modeDescW + 10, modeMidY, {
                font: `700 20px ${FONT_FAMILY}`,
                color: '#94A3B8',
                baseline: 'middle'
            });
            drawText(ctx, options.matchTypeLabel, 48 + modeDescW + 26, modeMidY, {
                font: `700 18px ${FONT_FAMILY}`,
                color: isRankedLabel ? '#0061A4' : '#64748B',
                baseline: 'middle'
            });
            ctx.restore();
        }

        // 3. 居中显示超大总比分（X : X）
        const p1Score = Number(options.p1Score || 0);
        const p2Score = Number(options.p2Score || 0);
        const centerX = width / 2;
        const scoreY = bottomY + 106;

        drawText(ctx, `${p1Score}`, centerX - 36, scoreY, {
            font: `800 88px ${FONT_FAMILY}`,
            color: '#DC2626',
            align: 'right'
        });
        drawText(ctx, ':', centerX, scoreY + 12, {
            font: `700 62px ${FONT_FAMILY}`,
            color: '#94A3B8',
            align: 'center'
        });
        drawText(ctx, `${p2Score}`, centerX + 36, scoreY, {
            font: `800 88px ${FONT_FAMILY}`,
            color: '#0284C7',
            align: 'left'
        });

        // 4. 战绩统计区（无胶囊、大字号纯排印；人机对战不显示人机战绩）
        const p1Total = Math.max(p1Score, Number(options.p1Total || 0));
        const p1Wrong = Math.max(0, p1Total - p1Score);
        const p1AccStr = p1Total > 0 ? `${Math.round((p1Score / p1Total) * 100)}%` : '0%';

        const col1X = 48;
        const col2X = width / 2 + 20;

        if (options.isAi) {
            // 比分下方简洁标注双方名称
            const shortMyName = String(myName || '').length > 12 ? String(myName).slice(0, 11) + '…' : String(myName || '');
            const shortOppoName = String(oppoName || '').length > 14 ? String(oppoName).slice(0, 13) + '…' : String(oppoName || '');
            const namesY = scoreY + 94;
            drawText(ctx, shortMyName, centerX - 36, namesY, {
                font: `600 15px ${FONT_FAMILY}`,
                color: '#475569',
                align: 'right'
            });
            drawText(ctx, shortOppoName, centerX + 36, namesY, {
                font: `600 15px ${FONT_FAMILY}`,
                color: '#475569',
                align: 'left'
            });

            // 仅展示玩家本局战绩：答对 / 答错 / 正确率，放入统一容器中紧凑排布
            const boxX = 48;
            const boxY = bottomY + 234;
            const boxW = width - 96;
            const boxH = 114;
            ctx.save();
            drawRoundRect(ctx, boxX, boxY, boxW, boxH, 16, '#F8FAFC', '#E2E8F0', 1);

            const colW = boxW / 3;
            // 容器内两道细分割线
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 1;
            for (let i = 1; i <= 2; i++) {
                const divX = boxX + colW * i;
                ctx.beginPath();
                ctx.moveTo(divX, boxY + 24);
                ctx.lineTo(divX, boxY + boxH - 24);
                ctx.stroke();
            }

            const aiMetrics = [
                { val: `${p1Score}`, color: '#15803D', label: '答对', sub: 'CORRECT' },
                { val: `${p1Wrong}`, color: '#DC2626', label: '答错', sub: 'WRONG' },
                { val: p1AccStr, color: '#0F172A', label: '正确率', sub: 'ACCURACY', unitRatio: 0.46 }
            ];
            aiMetrics.forEach((m, idx) => {
                const cx = boxX + colW * idx + colW / 2;
                drawMixedStatValue(ctx, m.val, cx, boxY + 14, 42, {
                    align: 'center',
                    numWeight: '700',
                    numColor: m.color,
                    unitColor: '#5F6368',
                    unitRatio: m.unitRatio || 0.42
                });
                drawText(ctx, m.label, cx, boxY + 66, {
                    font: `700 15px ${FONT_FAMILY}`,
                    color: '#1A1C1E',
                    align: 'center'
                });
                drawText(ctx, m.sub, cx, boxY + 89, {
                    font: `600 10px ${FONT_FAMILY}`,
                    color: '#74777F',
                    align: 'center'
                });
            });
            ctx.restore();
        } else {
            // 联机 / 同屏对决：双方各自战绩容器（答对 / 答错 / 正确率紧凑聚合）
            const hasP2Total = Number(options.p2Total || 0) > 0;
            const p2Total = hasP2Total ? Math.max(p2Score, Number(options.p2Total)) : 0;
            const p2WrongStr = hasP2Total ? `${Math.max(0, p2Total - p2Score)}` : '--';
            const p2AccStr = hasP2Total ? `${Math.round((p2Score / p2Total) * 100)}%` : '--';

            const boxY = bottomY + 214;
            const boxH = 134;
            const boxW = 316;
            const leftBoxX = 48;
            const rightBoxX = width - 48 - boxW;

            const drawPlayerStatBox = (x, name, accentColor, correctVal, wrongVal, accVal) => {
                ctx.save();
                drawRoundRect(ctx, x, boxY, boxW, boxH, 16, '#F8FAFC', '#E2E8F0', 1);

                ctx.beginPath();
                ctx.arc(x + 20, boxY + 24, 5, 0, Math.PI * 2);
                ctx.fillStyle = accentColor;
                ctx.fill();

                const shortName = String(name || '').length > 14 ? String(name).slice(0, 13) + '…' : String(name || '');
                drawText(ctx, shortName, x + 32, boxY + 24, {
                    font: `700 15px ${FONT_FAMILY}`,
                    color: '#1A1C1E',
                    baseline: 'middle'
                });

                ctx.beginPath();
                ctx.moveTo(x + 14, boxY + 44);
                ctx.lineTo(x + boxW - 14, boxY + 44);
                ctx.strokeStyle = '#E2E8F0';
                ctx.lineWidth = 1;
                ctx.stroke();

                const subColW = (boxW - 16) / 3;
                const metricsY = boxY + 54;
                const items = [
                    { val: `${correctVal}`, color: '#15803D', label: '答对', sub: 'CORRECT' },
                    { val: `${wrongVal}`, color: '#DC2626', label: '答错', sub: 'WRONG' },
                    { val: `${accVal}`, color: '#0F172A', label: '正确率', sub: 'ACCURACY', unitRatio: 0.48 }
                ];
                items.forEach((m, idx) => {
                    const cx = x + 8 + subColW * idx + subColW / 2;
                    if (m.val === '--') {
                        drawText(ctx, '--', cx, metricsY + 2, {
                            font: `700 30px ${FONT_FAMILY}`,
                            color: '#94A3B8',
                            align: 'center'
                        });
                    } else {
                        drawMixedStatValue(ctx, m.val, cx, metricsY, 32, {
                            align: 'center',
                            numWeight: '700',
                            numColor: m.color,
                            unitColor: '#5F6368',
                            unitRatio: m.unitRatio || 0.42
                        });
                    }
                    drawText(ctx, m.label, cx, metricsY + 40, {
                        font: `700 13px ${FONT_FAMILY}`,
                        color: '#1A1C1E',
                        align: 'center'
                    });
                    drawText(ctx, m.sub, cx, metricsY + 59, {
                        font: `600 9px ${FONT_FAMILY}`,
                        color: '#74777F',
                        align: 'center'
                    });
                });
                ctx.restore();
            };

            drawPlayerStatBox(leftBoxX, myName, '#DC2626', p1Score, p1Wrong, p1AccStr);
            drawPlayerStatBox(rightBoxX, oppoName, '#0284C7', p2Score, p2WrongStr, p2AccStr);
        }

        // 5. 底部汇总指标：总题数 & 难度系数（无胶囊，与上方对称居中对齐）
        const metaY = bottomY + 372;
        const totalQuestions = Number(options.totalQuestions || p1Total || 0);
        const diffText = options.difficultyText || '--';
        const metaContentW = width - 96;
        const leftMetaCx = 48 + metaContentW / 4;
        const rightMetaCx = 48 + (metaContentW * 3) / 4;

        // 左列：总题数（居中对齐）
        drawMixedStatValue(ctx, `${totalQuestions} 题`, leftMetaCx, metaY, 48, {
            align: 'center',
            numWeight: '700',
            numColor: '#0F172A',
            unitColor: '#5F6368',
            unitRatio: 0.42
        });
        drawText(ctx, '总题数', leftMetaCx, metaY + 58, {
            font: `700 16px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            align: 'center'
        });
        drawText(ctx, 'TOTAL QUESTIONS', leftMetaCx, metaY + 84, {
            font: `600 11px ${FONT_FAMILY}`,
            color: '#74777F',
            align: 'center'
        });

        // 右列：难度系数（附带 /5 满分刻度，整体居中对齐）
        if (diffText === '--') {
            drawText(ctx, '--', rightMetaCx, metaY + 2, {
                font: `700 44px ${FONT_FAMILY}`,
                color: '#94A3B8',
                align: 'center'
            });
        } else {
            ctx.save();
            const diffW = measureMixedStatWidth(ctx, diffText, 48, { numWeight: '700' });
            ctx.font = `600 20px ${FONT_FAMILY}`;
            const suffixText = '/5';
            const suffixGap = 4;
            const suffixW = ctx.measureText(suffixText).width;
            const totalDiffW = diffW + suffixGap + suffixW;
            const diffStartX = rightMetaCx - totalDiffW / 2;

            drawMixedStatValue(ctx, diffText, diffStartX, metaY, 48, {
                numWeight: '700',
                numColor: '#0061A4',
                unitColor: '#5F6368'
            });

            ctx.font = `700 48px ${FONT_FAMILY}`;
            const refMetrics = ctx.measureText('0');
            const ascent = (refMetrics && typeof refMetrics.actualBoundingBoxAscent === 'number' && refMetrics.actualBoundingBoxAscent > 0)
                ? refMetrics.actualBoundingBoxAscent
                : Math.round(48 * 0.78);
            const baselineY = Math.round(metaY + ascent + 48 * 0.08);
            ctx.font = `600 20px ${FONT_FAMILY}`;
            ctx.fillStyle = '#5F6368';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(suffixText, diffStartX + diffW + suffixGap, baselineY);
            ctx.restore();
        }
        drawText(ctx, '难度系数', rightMetaCx, metaY + 58, {
            font: `700 16px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            align: 'center'
        });
        drawText(ctx, 'DIFFICULTY', rightMetaCx, metaY + 84, {
            font: `600 11px ${FONT_FAMILY}`,
            color: '#74777F',
            align: 'center'
        });

        // 6. 最下方 App 信息底栏
        const footerH = 90;
        const footerY = height - footerH - 18;
        drawSimplifiedBottomBar(ctx, width, footerY, footerH, appIconImg, qrImg, isToy);

        const outUrl = canvas.toDataURL('image/png');
        canvas.width = 0;
        canvas.height = 0;
        return outUrl;
    }

    /* ==========================================================================
       3. 生成 Wordle 挑战成功海报 (画作单词大字排版 + 纯净矩阵) - 极简结构
       ========================================================================== */
    async function generateWordlePoster(options = {}) {
        const width = 750;
        const height = 1334;
        const dpr = 2; // 2x 超清渲染
        const isToy = isToyPlatform();

        const myName = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : '词迹学员';
        const myAvatarUrl = (typeof getUserAvatar === 'function') ? getUserAvatar(myName) : '';

        const [bgImg, appIconImg, myAvatarImg, qrImg] = await Promise.all([
            preloadBackgroundImage(),
            preloadAppIcon(),
            loadImageAsync(myAvatarUrl, 1200),
            isToy ? getOrLoadToyQrImage() : Promise.resolve(null)
        ]);

        const canvas = document.createElement('canvas');
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        // 目标单词与释义展示在风景背景中 (自动补充音标与释义，规范大小写)
        const wordCandidate = normalizeWordCandidate({
            word: options.targetWord || 'SUCCESS',
            phone: options.cluePhone || '',
            meaning: options.clueMeaning || ''
        }) || {
            word: options.targetWord || 'SUCCESS',
            phone: options.cluePhone || '',
            meaning: options.clueMeaning || ''
        };

        const attempts = options.attempts || [];
        const attemptsCount = attempts.length || 1;
        const wordLen = (wordCandidate.word || 'WORDS').length || 5;

        // 彩砖尺寸：根据用户反馈大幅放大，更具冲击力与视觉质感
        let tileSize = 62;
        let tileGap = 10;
        let rowGap = 9;
        if (wordLen <= 4) {
            tileSize = 66;
            tileGap = 10;
        } else if (wordLen === 5) {
            tileSize = 62;
            tileGap = 10;
        } else if (wordLen === 6) {
            tileSize = 56;
            tileGap = 8;
        } else if (wordLen === 7) {
            tileSize = 48;
            tileGap = 8;
        } else {
            tileSize = 42;
            tileGap = 6;
        }

        const matrixH = attempts.length > 0 ? (attempts.length * tileSize + (attempts.length - 1) * rowGap) : 0;
        const footerH = 90;
        const footerY = height - footerH - 18;

        // 整体移动到下方：根据尝试行数自适应计算卡片起点，确保紧凑自然且紧贴底栏
        const neededContentH = 220 + matrixH + 28;
        const topH = Math.max(540, Math.min(840, footerY - neededContentH));
        const bottomY = topH;
        const bottomH = height - bottomY;

        // 1. 上部风景画作
        drawPosterTopScenery(ctx, width, topH, bgImg);

        // 目标单词展示
        drawPosterWordOverlay(ctx, width, wordCandidate, topH);

        // 2. 下部白底信息区
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, bottomY, width, bottomH);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, bottomY);
        ctx.lineTo(width, bottomY);
        ctx.stroke();

        // 第1行：用户头像和日期
        const userRowY = bottomY + 38;
        drawAvatarCircle(ctx, myAvatarImg, 48, userRowY - 18, 36, myName.slice(0, 1));
        drawText(ctx, formatPosterDate(), 96, userRowY, {
            font: `bold 16px ${FONT_FAMILY}`,
            color: '#1A1C1E',
            baseline: 'middle'
        });

        // 第2行：展示尝试次数与用时 (如果未开启计时器，则不用显示用时，直接居中显示尝试次数)
        let timeDisplay = '';
        let rawSeconds = typeof options.timeSpent === 'number' ? options.timeSpent : 0;
        if (!rawSeconds && options.timeStr && options.timeStr.includes(':')) {
            const p = options.timeStr.split(':');
            rawSeconds = (parseInt(p[0]) || 0) * 60 + (parseInt(p[1]) || 0);
        }
        if (rawSeconds > 0) {
            if (rawSeconds < 60) {
                timeDisplay = `${rawSeconds}s`;
            } else {
                const m = Math.floor(rawSeconds / 60);
                const s = rawSeconds % 60;
                timeDisplay = `${m}m ${s}s`;
            }
        } else if (options.timeStr && options.timeStr !== '00:00' && options.timeStr !== '--') {
            timeDisplay = options.timeStr;
        }

        const isTimerOn = Boolean(options.isTimerEnabled && timeDisplay);
        const dataY = bottomY + 102;

        if (!isTimerOn) {
            // 未开启计时器：直接居中显示尝试次数
            const centerX = width / 2;
            drawMixedStatValue(ctx, `${attemptsCount}`, centerX, dataY, 64, {
                numWeight: '700',
                numColor: '#6750A4',
                unitColor: '#5F6368',
                align: 'center'
            });
            drawText(ctx, '尝试次数', centerX, dataY + 76, {
                font: `bold 16px ${FONT_FAMILY}`,
                color: '#1A1C1E',
                align: 'center'
            });
            drawText(ctx, 'ATTEMPTS', centerX, dataY + 104, {
                font: `600 11px ${FONT_FAMILY}`,
                color: '#74777F',
                align: 'center'
            });
        } else {
            // 开启计时器：双列并排显示
            const col1X = 54;
            const col2X = width / 2 + 30;
            const wordleColMaxW = (width / 2) - 64;
            let wordleStatSize = 64;
            while (wordleStatSize > 38 && measureMixedStatWidth(ctx, `${timeDisplay}`, wordleStatSize, { numWeight: '700', unitRatio: 0.44 }) > wordleColMaxW) {
                wordleStatSize -= 2;
            }

            // 尝试次数
            drawMixedStatValue(ctx, `${attemptsCount}`, col1X, dataY, wordleStatSize, {
                numWeight: '700',
                numColor: '#6750A4',
                unitColor: '#5F6368'
            });
            drawText(ctx, '尝试次数', col1X, dataY + 76, {
                font: `bold 16px ${FONT_FAMILY}`,
                color: '#1A1C1E'
            });
            drawText(ctx, 'ATTEMPTS', col1X, dataY + 104, {
                font: `600 11px ${FONT_FAMILY}`,
                color: '#74777F'
            });

            // 用时
            drawMixedStatValue(ctx, `${timeDisplay}`, col2X, dataY, wordleStatSize, {
                numWeight: '700',
                numColor: '#006874',
                unitColor: '#5F6368',
                unitRatio: 0.44
            });
            drawText(ctx, '用时', col2X, dataY + 76, {
                font: `bold 16px ${FONT_FAMILY}`,
                color: '#1A1C1E'
            });
            drawText(ctx, 'TIME SPENT', col2X, dataY + 104, {
                font: `600 11px ${FONT_FAMILY}`,
                color: '#74777F'
            });
        }

        // 第3行：展示具体记录 (Wordle 彩砖矩阵)
        const totalRowW = wordLen * tileSize + (wordLen - 1) * tileGap;
        const startX = (width - totalRowW) / 2;
        let rowY = dataY + 132;

        attempts.forEach((att) => {
            const guess = (att.guess || '').toUpperCase();
            const evaluation = att.evaluation || [];

            for (let c = 0; c < wordLen; c++) {
                const char = guess[c] || '';
                const ev = evaluation[c] || 'absent';
                let tileBg = '#787C7E';
                if (ev === 'correct') tileBg = '#146C2E';
                else if (ev === 'present') tileBg = '#B08800';

                const tileX = startX + c * (tileSize + tileGap);
                drawRoundRect(ctx, tileX, rowY, tileSize, tileSize, 8, tileBg);

                if (char) {
                    drawText(ctx, char, tileX + tileSize / 2, rowY + tileSize / 2, {
                        font: `bold ${Math.round(tileSize * 0.54)}px ${FONT_FAMILY}`,
                        color: '#FFFFFF',
                        align: 'center',
                        baseline: 'middle'
                    });
                }
            }
            rowY += tileSize + rowGap;
        });

        // 4. 最下方 App 信息底栏 (App真实图标+名称+Slogan，Toy显示二维码，非Toy显示网页链接)
        drawSimplifiedBottomBar(ctx, width, footerY, footerH, appIconImg, qrImg, isToy);

        const outUrl = canvas.toDataURL('image/png');
        canvas.width = 0;
        canvas.height = 0;
        return outUrl;
    }

    /* ==========================================================================
       预览弹窗与交互逻辑
       ========================================================================== */
    async function showPosterPreviewModal(dataUrl, title = '分享海报') {
        currentPosterBase64 = dataUrl;
        const modal = document.getElementById('modal-poster-preview');
        const img = document.getElementById('poster-preview-image');
        const titleEl = document.getElementById('poster-modal-title');
        const btnShare = document.getElementById('btn-poster-share-direct');
        const btnSaveAlbum = document.getElementById('btn-poster-save-album');
        const btnDownload = document.getElementById('btn-poster-download-web');

        if (titleEl) titleEl.innerText = title;
        if (img) img.src = dataUrl;

        // 根据平台环境动态决定功能按钮：支持原生原图分享时显示“分享原图”，B站 App 显示“保存到相册”，普通网页显示“下载海报”
        const [isBiliApp, sharePicMode] = await Promise.all([
            checkIsBilibiliApp(),
            checkCanSharePictureDirect()
        ]);
        if (btnShare) {
            btnShare.style.display = sharePicMode ? 'inline-flex' : 'none';
        }
        if (btnSaveAlbum) btnSaveAlbum.style.display = isBiliApp ? 'inline-flex' : 'none';
        if (btnDownload) btnDownload.style.display = isBiliApp ? 'none' : 'inline-flex';

        // 如果是手机端，在海报下方提示长按图片来分享
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;
        const mobileTip = document.getElementById('poster-mobile-share-tip');
        if (mobileTip) {
            mobileTip.style.display = isMobile ? 'block' : 'none';
        }

        // 换背景按钮：仅在无法联网的情况下删除，可联网时显示并检查冷却状态
        const btnChangeBg = document.getElementById('btn-poster-change-bg');
        const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode()) || window._isDeviceOfflineForce || (typeof navigator !== 'undefined' && !navigator.onLine);
        const isNetworkBlocked = isOffline;
        if (btnChangeBg) {
            if (isNetworkBlocked) {
                btnChangeBg.remove();
            } else {
                btnChangeBg.style.display = 'inline-flex';
                const elapsed = Date.now() - _lastBgChangeTime;
                if (elapsed < _BG_CHANGE_CD_MS) {
                    _clearPosterBgCooldownTimer();
                    btnChangeBg.disabled = true;
                    btnChangeBg.classList.add('poster-bg-cd');
                    let cdLeft = Math.ceil((_BG_CHANGE_CD_MS - elapsed) / 1000);
                    const cdLabel = btnChangeBg.querySelector('.poster-bg-cd-label');
                    if (cdLabel) cdLabel.textContent = `${cdLeft}s`;
                    _posterBgCooldownTimer = setInterval(() => {
                        cdLeft--;
                        if (cdLeft <= 0) {
                            _clearPosterBgCooldownTimer();
                            btnChangeBg.disabled = false;
                            btnChangeBg.classList.remove('poster-bg-cd');
                            if (cdLabel) cdLabel.textContent = '';
                        } else {
                            if (cdLabel) cdLabel.textContent = `${cdLeft}s`;
                        }
                    }, 1000);
                } else {
                    btnChangeBg.disabled = false;
                    btnChangeBg.classList.remove('poster-bg-cd');
                    const cdLabel = btnChangeBg.querySelector('.poster-bg-cd-label');
                    if (cdLabel) cdLabel.textContent = '';
                }
            }
        }

        // 换词按钮：学习/小结及对战海报中展示
        const btnChangeWord = document.getElementById('btn-poster-change-word');
        if (btnChangeWord) {
            btnChangeWord.style.display = (_currentPosterGenerator === generateStudyPoster || _currentPosterGenerator === generateDuelPoster) ? 'inline-flex' : 'none';
        }

        if (modal) {
            modal.style.display = 'flex';
            modal.classList.add('active');
        }
    }

    function closePosterPreviewModal() {
        _clearPosterBgCooldownTimer();
        currentPosterBase64 = '';
        _currentPosterOptions = null;
        const img = document.getElementById('poster-preview-image');
        if (img) {
            img.removeAttribute('src');
        }
        const modal = document.getElementById('modal-poster-preview');
        if (modal) {
            modal.classList.remove('active');
            modal.style.display = 'none';
        }
    }

    async function handlePosterSaveAlbumAction() {
        if (!currentPosterBase64) return;
        await savePosterToAlbum(currentPosterBase64);
    }

    async function sharePosterAction() {
        if (!currentPosterBase64) return;
        await sharePosterViaToy(currentPosterBase64);
    }

    /* ==========================================================================
       业务触发入口：供各业务视图一键调用 (全环境支持：B站App与普通网页均可生成海报)
       ========================================================================== */

    // 1. 人机对战 / 远程联机战果海报
    async function handleShareDuelResultPoster() {
        if (typeof showToast === 'function') showToast('正在生成海报...');

        try {
            const isAi = (typeof gameMode !== 'undefined' && gameMode === 'ai_duel') || (typeof gameResult !== 'undefined' && gameResult && gameResult.mode === 'ai_duel');
            const isLocal = (typeof gameMode !== 'undefined' && gameMode === 'local_duel') || (typeof gameResult !== 'undefined' && gameResult && gameResult.mode === 'local_duel');
            const gRes = (typeof gameResult !== 'undefined' && gameResult) ? gameResult : {};

            let p1Score = gRes.p1Score !== undefined ? gRes.p1Score : ((typeof p1State !== 'undefined') ? p1State.score : 0);
            let p2Score = gRes.p2Score !== undefined ? gRes.p2Score : ((typeof p2State !== 'undefined') ? p2State.score : 0);
            let msg = gRes.msg || '';
            let playerWin = msg.includes('获胜') || (p1Score > p2Score);
            let isDraw = msg.includes('言和') || (p1Score === p2Score);

            let oppoName = '系统AI';
            let oppoRank = 1;
            if (isAi) {
                oppoRank = (typeof aiDuelConfig !== 'undefined' && aiDuelConfig.aiRank) ? aiDuelConfig.aiRank : 1;
                oppoName = `系统AI (${oppoRank}段)`;
            } else if (isLocal) {
                oppoName = '玩家 2';
            } else {
                oppoName = (typeof isHost !== 'undefined' && isHost)
                    ? ((typeof guestName !== 'undefined' && guestName) ? guestName : '对手')
                    : ((typeof hostName !== 'undefined' && hostName) ? hostName : '房主');
            }

            const modeLabel = isAi ? '人机对战' : (isLocal ? '同屏对决' : '远程联机');
            const isRanked = gRes.isRanked !== undefined
                ? Boolean(gRes.isRanked)
                : (isAi
                    ? ((typeof aiDuelConfig !== 'undefined' && aiDuelConfig.matchType) ? aiDuelConfig.matchType === 'ranked' : true)
                    : (!isLocal && (typeof roomConfig !== 'undefined' && roomConfig.matchType ? roomConfig.matchType === 'ranked' : true)));
            const matchTypeLabel = isLocal ? '' : (isRanked ? '排位赛' : '友谊赛');

            const duelPool = Array.isArray(gRes.pool) && gRes.pool.length > 0
                ? gRes.pool
                : ((typeof p1State !== 'undefined' && p1State && Array.isArray(p1State.pool))
                    ? p1State.pool.filter(q => q && q.answered)
                    : []);
            const duelMistakes = Array.isArray(gRes.mistakes) && gRes.mistakes.length > 0
                ? gRes.mistakes
                : (Array.isArray(gRes.sessionMistakes) && gRes.sessionMistakes.length > 0
                    ? gRes.sessionMistakes
                    : duelPool.filter(q => q && q.isCorrect === false));
            const isShiCiDuel = duelPool.length > 0 && duelPool.every(q => q && (q.isShiCi || /[\u4e00-\u9fa5]/.test(String(q.word || ''))));

            const p1Total = Math.max(
                p1Score,
                Number(gRes.p1Total || 0) || ((typeof p1State !== 'undefined' && p1State) ? Number(p1State.total || 0) : 0) || duelPool.length
            );
            const p2Total = isAi
                ? Math.max(
                    p2Score,
                    Number(gRes.p2Total || 0)
                        || ((typeof p2State !== 'undefined' && p2State) ? Number(p2State.total || 0) : 0)
                        || ((typeof aiDuelState !== 'undefined' && aiDuelState) ? Number(aiDuelState.aiIdx || 0) : 0)
                )
                : (Number(gRes.p2Total || 0) || ((typeof p2State !== 'undefined' && p2State) ? Number(p2State.total || 0) : 0));

            let difficultyInfo = (gRes.matchResult && gRes.matchResult.difficultyInfo) ? gRes.matchResult.difficultyInfo : null;
            if (!difficultyInfo && typeof BookManager !== 'undefined' && typeof BookManager.calculateRankedRatingMultiplier === 'function') {
                try {
                    const selBooks = isAi
                        ? ((typeof aiDuelConfig !== 'undefined' && Array.isArray(aiDuelConfig.selectedBooks)) ? aiDuelConfig.selectedBooks : [])
                        : ((typeof roomConfig !== 'undefined' && Array.isArray(roomConfig.selectedBooks)) ? roomConfig.selectedBooks : []);
                    if (selBooks.length > 0) {
                        const myRank = (typeof LevelManager !== 'undefined' && typeof currentUser !== 'undefined')
                            ? (LevelManager.getUserRankData(currentUser)?.rank || 1)
                            : 1;
                        const calc = BookManager.calculateRankedRatingMultiplier(selBooks, myRank, {
                            oppoRank,
                            isAi,
                            oppoKnown: true,
                            meaningMode: (isAi && typeof aiDuelConfig !== 'undefined' && aiDuelConfig.meaningMode === 'random') ? 'random' : 'all'
                        });
                        if (calc && calc.combinedDifficulty !== null) difficultyInfo = calc;
                    }
                } catch (e) { }
            }
            const difficultyText = (difficultyInfo && difficultyInfo.combinedDifficulty !== null && difficultyInfo.combinedDifficulty !== undefined)
                ? Number(difficultyInfo.combinedDifficulty).toFixed(2)
                : '--';

            const ruleSummary = (typeof arenaTugRuleSummary !== 'undefined' && arenaTugRuleSummary)
                ? arenaTugRuleSummary
                : (document.getElementById('arena-tug-rule-summary') ? document.getElementById('arena-tug-rule-summary').innerText : '领先 6 题胜出');

            const duelPosterOpts = {
                isAi,
                modeLabel,
                matchTypeLabel,
                playerWin,
                isDraw,
                p1Score,
                p2Score,
                p1Total,
                p2Total,
                totalQuestions: p1Total,
                difficultyText,
                oppoName,
                oppoRank,
                matchResult: gRes.matchResult || null,
                ruleSummary,
                isSession: true,
                isShiCi: isShiCiDuel,
                pool: duelPool,
                sessionMistakesList: duelMistakes
            };

            const posterDataUrl = await generateDuelPoster(duelPosterOpts);

            _currentPosterGenerator = generateDuelPoster;
            _currentPosterOptions = duelPosterOpts;
            _currentPosterTitle = '对决战果海报';
            await showPosterPreviewModal(posterDataUrl, '对决战果海报');
        } catch (e) {
            console.error('[GenerateDuelPoster error]', e);
            if (typeof showToast === 'function') showToast('生成海报失败，请稍后重试');
        }
    }

    // 2. 背单词 / 背实词小结海报
    async function handleShareStudyScorePoster() {
        if (typeof showToast === 'function') showToast('正在生成海报...');

        try {
            const gRes = (typeof gameResult !== 'undefined' && gameResult) ? gameResult : {};
            const isShiCi = (gRes.mode === 'shici');

            let sessionTotal = 0;
            let sessionCorrect = 0;
            let sessionMistakes = 0;
            let sessionAccuracy = 100;
            let bookTitle = '';
            let pool = [];
            let mistakeSet = new Set();

            if (isShiCi) {
                pool = gRes.pool || [];
                sessionTotal = pool.length;
                sessionCorrect = gRes.p1Score !== undefined ? gRes.p1Score : sessionTotal;
                sessionAccuracy = sessionTotal > 0 ? Math.round((sessionCorrect / sessionTotal) * 100) : 0;
                sessionMistakes = Math.max(0, sessionTotal - sessionCorrect);
                bookTitle = '高考古诗文必背实词辨析';
                if (Array.isArray(gRes.sessionMistakes)) {
                    mistakeSet = new Set(gRes.sessionMistakes);
                }
            } else {
                pool = gRes.pool || (typeof singleState !== 'undefined' && singleState.pool) || [];
                mistakeSet = new Set(Array.isArray(gRes.sessionMistakes) ? gRes.sessionMistakes : ((typeof singleState !== 'undefined' && singleState.sessionMistakes) ? Array.from(singleState.sessionMistakes) : []));
                const uniqueWordsMap = new Map();
                (pool || []).forEach(p => {
                    if (p && p.word) {
                        const k = p.word.trim().toLowerCase();
                        if (!uniqueWordsMap.has(k)) uniqueWordsMap.set(k, p);
                    }
                });
                sessionTotal = uniqueWordsMap.size || (pool ? pool.length : 0);
                uniqueWordsMap.forEach((p, k) => {
                    if (mistakeSet.has(k) || !p.isCorrect) sessionMistakes++;
                });
                sessionCorrect = Math.max(0, sessionTotal - sessionMistakes);
                sessionAccuracy = sessionTotal > 0 ? Math.round((sessionCorrect / sessionTotal) * 100) : 0;
                bookTitle = (typeof currentBook !== 'undefined' && currentBook && currentBook.name) ? currentBook.name : '词迹精选词书';
            }

            const posterDataUrl = await generateStudyPoster({
                isSession: true,
                sessionType: isShiCi ? 'shici' : 'words',
                sessionTotal,
                sessionCorrect,
                sessionMistakes,
                sessionAccuracy,
                bookTitle,
                pool,
                sessionMistakesList: Array.from(mistakeSet)
            });

            _currentPosterGenerator = generateStudyPoster;
            _currentPosterOptions = { isSession: true, sessionType: isShiCi ? 'shici' : 'words', sessionTotal, sessionCorrect, sessionMistakes, sessionAccuracy, bookTitle, pool, sessionMistakesList: Array.from(mistakeSet) };
            _currentPosterTitle = '晒成绩';
            await showPosterPreviewModal(posterDataUrl, '晒成绩');
        } catch (e) {
            console.error('[GenerateStudyPoster error]', e);
            if (typeof showToast === 'function') showToast('生成海报失败，请稍后重试');
        }
    }

    // 3. “我” 个人中心页面成绩海报
    async function handleShareMeStudyPoster() {
        if (typeof showToast === 'function') showToast('正在生成海报...');

        try {
            const posterDataUrl = await generateStudyPoster({
                isSession: false
            });
            _currentPosterGenerator = generateStudyPoster;
            _currentPosterOptions = { isSession: false };
            _currentPosterTitle = '晒成绩';
            await showPosterPreviewModal(posterDataUrl, '晒成绩');
        } catch (e) {
            console.error('[GenerateMeStudyPoster error]', e);
            if (typeof showToast === 'function') showToast('生成海报失败，请稍后重试');
        }
    }

    // 4. Wordle 挑战成功战报海报
    async function handleShareWordlePoster() {
        if (typeof showToast === 'function') showToast('正在生成海报...');

        try {
            const rState = (typeof riddleState !== 'undefined' && riddleState) ? riddleState : {};
            const isDaily = Boolean(typeof isDailyWordleMode !== 'undefined' && isDailyWordleMode);
            const rCfg = (typeof riddleConfig !== 'undefined' && riddleConfig) ? riddleConfig : {};
            const isTimerEnabled = Boolean(isDaily || rCfg.enableTimer);
            const elapsed = (typeof dailyWordleElapsedSeconds !== 'undefined') ? dailyWordleElapsedSeconds : 0;
            const timeStr = (typeof formatDailyTimer === 'function' && typeof dailyWordleElapsedSeconds !== 'undefined')
                ? formatDailyTimer(dailyWordleElapsedSeconds)
                : '';

            const posterDataUrl = await generateWordlePoster({
                targetWord: rState.targetWord || '',
                cluePhone: rState.cluePhone || '',
                clueMeaning: rState.clueMeaning || '',
                attempts: rState.attempts || [],
                maxAttempts: rState.maxAttempts || 6,
                isDaily,
                isTimerEnabled,
                timeSpent: (typeof elapsed === 'number' && elapsed > 0) ? elapsed : (rState.timeSpent || 0),
                timeStr
            });

            _currentPosterGenerator = generateWordlePoster;
            _currentPosterOptions = { targetWord: rState.targetWord || '', cluePhone: rState.cluePhone || '', clueMeaning: rState.clueMeaning || '', attempts: rState.attempts || [], maxAttempts: rState.maxAttempts || 6, isDaily, isTimerEnabled, timeSpent: (typeof elapsed === 'number' && elapsed > 0) ? elapsed : (rState.timeSpent || 0), timeStr };
            _currentPosterTitle = '晒成绩';
            await showPosterPreviewModal(posterDataUrl, '晒成绩');
        } catch (e) {
            console.error('[GenerateWordlePoster error]', e);
            if (typeof showToast === 'function') showToast('生成海报失败，请稍后重试');
        }
    }

    // 绑定弹窗背景点击关闭 + 手机长按海报保存触发晒成绩任务完成
    function bindPosterModalEvents() {
        const modal = document.getElementById('modal-poster-preview');
        if (modal && !modal._boundClose) {
            modal._boundClose = true;
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closePosterPreviewModal();
                }
            });
        }
        const img = document.getElementById('poster-preview-img');
        if (img && !img._boundShareTrack) {
            img._boundShareTrack = true;
            img.addEventListener('contextmenu', () => {
                notifyDailyFirstShareCompleted();
            });
        }
    }
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bindPosterModalEvents);
        } else {
            bindPosterModalEvents();
        }
    }

    // 暴露给全局调用
    if (typeof window !== 'undefined') {
        window.checkIsBilibiliApp = checkIsBilibiliApp;
        window.isBilibiliAppSync = isBilibiliAppSync;
        window.isToyPlatform = isToyPlatform;
        window.getToyQrCodeData = getToyQrCodeData;
        window.downloadPosterImage = downloadPosterImage;
        window.showPosterPreviewModal = showPosterPreviewModal;
        window.closePosterPreviewModal = closePosterPreviewModal;
        window.handlePosterSaveAlbumAction = handlePosterSaveAlbumAction;
        window.handlePosterShareAction = sharePosterAction;
        window.handlePosterDownloadWebAction = handlePosterDownloadWebAction;

        window.handleShareDuelResultPoster = handleShareDuelResultPoster;
        window.handleShareStudyScorePoster = handleShareStudyScorePoster;
        window.handleShareMeStudyPoster = handleShareMeStudyPoster;
        window.handleShareWordlePoster = handleShareWordlePoster;

        window.generateDuelPoster = generateDuelPoster;
        window.generateStudyPoster = generateStudyPoster;
        window.generateWordlePoster = generateWordlePoster;
        window.preloadPosterAssets = preloadPosterAssets;
        window.changePosterBackground = changePosterBackground;
        window.changePosterWord = changePosterWord;
    }
})();
