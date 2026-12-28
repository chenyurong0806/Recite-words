/**
 * 全局状态与用户数据持久化
 * Module: assets/js/core/state.js
 */

let allUsersList = [];
try {
    allUsersList = JSON.parse(SafeStorage.getItem('vocab_users_list') || '[]');
} catch (e) {
    allUsersList = [];
}

// 仅读取已存在的游客名称（绝不在异步持久层恢复完成前盲目生成并覆盖写入新游客号）
function readExistingGuestName() {
    let guestId = SafeStorage.getItem('vocab_guest_name');
    if (!guestId || !/^游客_\d{4,}$/.test(guestId)) {
        const pkUser = SafeStorage.getItem('vocab_pk_user');
        if (pkUser && /^游客_\d{4,}$/.test(pkUser)) guestId = pkUser;
    }
    if (!guestId || !/^游客_\d{4,}$/.test(guestId)) {
        if (typeof getCookie === 'function') {
            const cId = getCookie('vocab_guest_name') || getCookie('vocab_pk_user');
            if (cId && /^游客_\d{4,}$/.test(cId)) guestId = cId;
        }
    }
    if (!guestId || !/^游客_\d{4,}$/.test(guestId)) {
        if (typeof window !== 'undefined' && window.__cachedToyGuestId && /^游客_\d{4,}$/.test(window.__cachedToyGuestId)) {
            guestId = window.__cachedToyGuestId;
        }
    }
    // 检查历史用户列表是否有已保存的游客
    if (!guestId || !/^游客_\d{4,}$/.test(guestId)) {
        if (Array.isArray(allUsersList)) {
            const foundInList = allUsersList.find(u => typeof u === 'string' && /^游客_\d{4,}$/.test(u));
            if (foundInList) guestId = foundInList;
        }
    }
    // 检查本地存储中是否存在带统计记录的游客key
    if (!guestId || !/^游客_\d{4,}$/.test(guestId)) {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                for (let i = 0; i < window.localStorage.length; i++) {
                    const k = window.localStorage.key(i);
                    if (k && k.startsWith('vocab_stats_游客_')) {
                        const candidate = k.replace('vocab_stats_', '');
                        if (/^游客_\d{4,}$/.test(candidate)) {
                            guestId = candidate;
                            break;
                        }
                    }
                }
            }
        } catch (e) { }
    }
    return (guestId && /^游客_\d{4,}$/.test(guestId)) ? guestId : '';
}

// 获取或生成专属的游客名称（如：游客_7214），多层持久化确保 PWA 与苹果设备不丢编号与数据
function getUniqueGuestName() {
    let guestId = readExistingGuestName();
    if (!guestId) {
        guestId = '游客_' + Math.floor(1000 + Math.random() * 9000);
    }
    SafeStorage.setItem('vocab_guest_name', guestId);
    const existingPk = SafeStorage.getItem('vocab_pk_user');
    if (!existingPk || existingPk.startsWith('游客')) {
        SafeStorage.setItem('vocab_pk_user', guestId);
    }
    return guestId;
}

// 启动解析阶段不主动写入随机游客号，待 bootstrapApp 完成 IndexedDB + CacheStorage 恢复后再兜底分配
let defaultGuestName = readExistingGuestName() || '游客';

let currentUserProfile = {
    isLoggedIn: false,
    type: 'guest', // 'guest' | 'cloud' | 'bilibili'
    username: defaultGuestName,
    avatar: '',
    openId: ''
};

function refreshCurrentUserProfileFromStorage(allowGenerateGuest = false) {
    // 刷新历史用户列表（IndexedDB / CacheStorage 恢复后可能已有旧记录）
    try {
        const restoredList = JSON.parse(SafeStorage.getItem('vocab_users_list') || '[]');
        if (Array.isArray(restoredList) && restoredList.length > 0) {
            allUsersList = restoredList;
        }
    } catch (e) { }

    const isExplicitLoggedOut = SafeStorage.getItem('vocab_user_logged_out') === 'true';
    if (isExplicitLoggedOut) {
        // 用户明确点击了退出登录，不自动从 session、device_accounts 或历史缓存中还原已登录账号
        const guestId = readExistingGuestName() || (allowGenerateGuest ? getUniqueGuestName() : '游客');
        if (guestId && guestId !== '游客') defaultGuestName = guestId;
        currentUser = guestId;
        currentUserProfile = {
            isLoggedIn: false,
            type: 'guest',
            username: guestId,
            avatar: '',
            openId: ''
        };
        window.currentUser = currentUser;
        window.currentUserProfile = currentUserProfile;
        return false;
    }

    try {
        const savedSession = SafeStorage.getItem('vocab_auth_session');
        if (savedSession) {
            const parsed = JSON.parse(savedSession);
            if (parsed && parsed.isLoggedIn && parsed.username && !String(parsed.username).startsWith('游客')) {
                const avatar = parsed.avatar || SafeStorage.getItem(`vocab_user_avatar_${parsed.username}`) || '';
                let authHash = (typeof parsed.authHash === 'string' && parsed.authHash) ? parsed.authHash : '';
                if (!authHash && parsed.type !== 'bilibili') {
                    try {
                        const rawAcc = SafeStorage.getItem('vocab_device_accounts');
                        const accList = rawAcc ? JSON.parse(rawAcc) : [];
                        const match = Array.isArray(accList)
                            ? accList.find(a => a && a.username === parsed.username && a.type !== 'bilibili' && a.hashedPassword)
                            : null;
                        if (match && match.hashedPassword) authHash = match.hashedPassword;
                    } catch (e) { }
                }
                currentUserProfile = { ...currentUserProfile, ...parsed, avatar, authHash };
                currentUser = currentUserProfile.username;
                window.currentUser = currentUser;
                window.currentUserProfile = currentUserProfile;
                return true;
            }
        }
    } catch (e) { }

    const pkUser = SafeStorage.getItem('vocab_pk_user');
    if (pkUser && !pkUser.startsWith('游客')) {
        currentUser = pkUser;
        currentUserProfile.username = pkUser;
        currentUserProfile.isLoggedIn = true;
        currentUserProfile.type = 'cloud';
        currentUserProfile.avatar = SafeStorage.getItem(`vocab_user_avatar_${pkUser}`) || currentUserProfile.avatar || '';
        if (!currentUserProfile.authHash) {
            try {
                const rawAcc = SafeStorage.getItem('vocab_device_accounts');
                const accList = rawAcc ? JSON.parse(rawAcc) : [];
                const match = Array.isArray(accList)
                    ? accList.find(a => a && a.username === pkUser && a.type !== 'bilibili' && a.hashedPassword)
                    : null;
                if (match && match.hashedPassword) currentUserProfile.authHash = match.hashedPassword;
            } catch (e) { }
        }
        window.currentUser = currentUser;
        window.currentUserProfile = currentUserProfile;
        return true;
    }

    // 检查是否有保存的设备登录账号 (防止 session 单项丢失或独立容器还原时登录态丢失)
    try {
        const rawAccounts = SafeStorage.getItem('vocab_device_accounts');
        if (rawAccounts) {
            const list = JSON.parse(rawAccounts);
            if (Array.isArray(list) && list.length > 0) {
                const latestAcc = list.find(a => a && a.username && !a.username.startsWith('游客') && a.type !== 'bilibili');
                if (latestAcc) {
                    currentUser = latestAcc.username;
                    currentUserProfile = {
                        isLoggedIn: true,
                        type: latestAcc.type || 'cloud',
                        username: latestAcc.username,
                        avatar: latestAcc.avatar || SafeStorage.getItem(`vocab_user_avatar_${latestAcc.username}`) || '',
                        openId: latestAcc.openId || '',
                        authHash: latestAcc.hashedPassword || ''
                    };
                    window.currentUser = currentUser;
                    window.currentUserProfile = currentUserProfile;
                    SafeStorage.setItem('vocab_auth_session', JSON.stringify(currentUserProfile));
                    return true;
                }
            }
        }
    } catch (e) { }

    const guestId = readExistingGuestName() || (allowGenerateGuest ? getUniqueGuestName() : '');
    if (guestId) {
        defaultGuestName = guestId;
        currentUser = guestId;
        currentUserProfile = {
            isLoggedIn: false,
            type: 'guest',
            username: guestId,
            avatar: '',
            openId: ''
        };
        window.currentUser = currentUser;
        window.currentUserProfile = currentUserProfile;
    }
    return false;
}
window.refreshCurrentUserProfileFromStorage = refreshCurrentUserProfileFromStorage;

let currentUser = defaultGuestName;
try {
    refreshCurrentUserProfileFromStorage(false);
} catch (e) { }
let userStats = { total: 0, correct: 0 };
let dictionary = [];

let gameMode = 'single';
let realtimeChannel = null;
let roomCode = null;
let isHost = false;
let hostName = '';
let guestName = '';
let hostAvatar = '';
let guestAvatar = '';

let roomConfig = {
    duration: 60,
    winLead: 6,
    selectedBooks: ['books/高中/高中考纲.json']
};

let p1State = { score: 0, total: 0, pool: [], currentIdx: 0, frozen: false, answeringLock: false, timerId: null };
let p2State = { score: 0, total: 0 };
let timeLeft = 60;
let gameTimer = null;
let gameResult = null;

const savedSingleBooks = SafeStorage.getItem('single_vocab_books');
let singleSelectedBookIds = ['books/高中/高中考纲.json'];
if (savedSingleBooks) {
    try {
        const parsed = JSON.parse(savedSingleBooks);
        if (Array.isArray(parsed) && parsed.length > 0) {
            singleSelectedBookIds = parsed.map(b => (b === 'GaoKao3500' || b === 'books/考纲/高考3500.json' || b === 'books/经典/高中考纲词汇.json' || b === 'books/高中/高中考纲词汇.json') ? 'books/高中/高中考纲.json' : b);
        } else {
            singleSelectedBookIds = ['books/高中/高中考纲.json'];
        }
    } catch (e) { }
}

let singleState = {
    pool: [],
    currentIdx: 0,
    score: 0,
    total: 0,
    answered: false,
    selectedIdx: -1,
    sessionName: '新词学习'
};

function getUserAvatar(username) {
    if (!username) return '';
    let avatar = '';
    // 如果是游客账号，游客不分配自定义上传头像，防止取到其他用户的头像
    if (username.startsWith('游客')) {
        if (currentUserProfile && currentUserProfile.username === username) {
            avatar = currentUserProfile.avatar || '';
        }
    } else if (currentUserProfile && currentUserProfile.username === username && currentUserProfile.avatar) {
        avatar = currentUserProfile.avatar;
    } else {
        try {
            avatar = SafeStorage.getItem(`vocab_user_avatar_${username}`) || '';
        } catch (e) {
            avatar = '';
        }
    }
    if (avatar && typeof avatar === 'string' && avatar.startsWith('//')) {
        avatar = 'https:' + avatar;
    }
    return avatar;
}

function loadUserData(username, profile = null) {
    const fallbackName = getUniqueGuestName();
    currentUser = (username || fallbackName).trim();
    if (currentUser === '游客') {
        currentUser = fallbackName;
    }

    if (profile) {
        currentUserProfile = { ...currentUserProfile, ...profile, username: currentUser };
        if (profile.avatar) {
            SafeStorage.setItem(`vocab_user_avatar_${currentUser}`, profile.avatar);
        }
        if (currentUserProfile.isLoggedIn && !currentUser.startsWith('游客')) {
            SafeStorage.removeItem('vocab_user_logged_out');
            let authHash = (typeof currentUserProfile.authHash === 'string' && currentUserProfile.authHash.length <= 128)
                ? currentUserProfile.authHash
                : '';
            if (!authHash && currentUserProfile.type !== 'bilibili') {
                try {
                    const rawAcc = SafeStorage.getItem('vocab_device_accounts');
                    const accList = rawAcc ? JSON.parse(rawAcc) : [];
                    const match = Array.isArray(accList)
                        ? accList.find(a => a && a.username === currentUser && a.type !== 'bilibili' && a.hashedPassword)
                        : null;
                    if (match && match.hashedPassword) {
                        authHash = match.hashedPassword;
                        currentUserProfile.authHash = authHash;
                    }
                } catch (e) { }
            }
            const compactSession = {
                isLoggedIn: true,
                type: currentUserProfile.type || 'cloud',
                username: currentUser,
                avatar: (typeof currentUserProfile.avatar === 'string' && currentUserProfile.avatar.length <= 300) ? currentUserProfile.avatar : '',
                openId: currentUserProfile.openId || '',
                authHash
            };
            SafeStorage.setItem('vocab_auth_session', JSON.stringify(compactSession));
        } else {
            SafeStorage.setItem('vocab_auth_session', JSON.stringify({
                isLoggedIn: false,
                type: 'guest',
                username: currentUser,
                avatar: '',
                openId: '',
                authHash: ''
            }));
        }
    } else {
        if (currentUserProfile.username !== currentUser) {
            currentUserProfile = {
                isLoggedIn: false,
                type: 'guest',
                username: currentUser,
                avatar: getUserAvatar(currentUser)
            };
        }
    }

    SafeStorage.setItem('vocab_pk_user', currentUser);
    if (!allUsersList.includes(currentUser) && currentUser !== '游客') {
        allUsersList.push(currentUser);
        SafeStorage.setItem('vocab_users_list', JSON.stringify(allUsersList));
    }

    try {
        let rawStats = SafeStorage.getItem(`vocab_stats_${currentUser}`);
        if (!rawStats && typeof getCookie === 'function') {
            rawStats = getCookie(`vocab_stats_${currentUser}`);
        }
        // 若当前游客无记录，尝试在本地恢复最近有数据的游客统计
        if (!rawStats && currentUser.startsWith('游客_')) {
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    for (let i = 0; i < window.localStorage.length; i++) {
                        const k = window.localStorage.key(i);
                        if (k && k.startsWith('vocab_stats_游客_') && k !== `vocab_stats_${currentUser}`) {
                            const candidateStats = window.localStorage.getItem(k);
                            if (candidateStats && candidateStats.includes('"total"') && !candidateStats.includes('"total":0')) {
                                rawStats = candidateStats;
                                break;
                            }
                        }
                    }
                }
            } catch (e) { }
        }
        userStats = rawStats ? JSON.parse(rawStats) : { total: 0, correct: 0 };
        if (userStats.mistakes) delete userStats.mistakes;
    } catch (e) {
        userStats = { total: 0, correct: 0 };
    }

    // 加载按账号隔离的已选词书（兜底兼容旧版 single_vocab_books）
    try {
        const userBooksRaw = SafeStorage.getItem(`vocab_single_selected_books_${currentUser}`);
        const legacyBooksRaw = SafeStorage.getItem('single_vocab_books');
        const booksRaw = userBooksRaw || legacyBooksRaw;
        if (booksRaw) {
            const parsedBooks = JSON.parse(booksRaw);
            if (Array.isArray(parsedBooks) && parsedBooks.length > 0) {
                singleSelectedBookIds = parsedBooks;
                if (!userBooksRaw) {
                    SafeStorage.setItem(`vocab_single_selected_books_${currentUser}`, JSON.stringify(parsedBooks));
                }
            }
        }
    } catch (e) { }

    if (window.EbbinghausEngine) {
        window.EbbinghausEngine.checkOverduePenalties();
        window.EbbinghausEngine.updateDueBadge();
    }
    updateHubResumeButtons();

    if (window.SyncManager && typeof window.SyncManager.loadQueue === 'function') {
        window.SyncManager.loadQueue(currentUser);
    }

    // 如果为云端或B站已登录用户，主动从云端拉取并安全合并全量数据（Toy 端仅对 B 站用户走 Toy 原生云存档）
    const _toyNoSb = (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled());
    if (currentUserProfile && currentUserProfile.isLoggedIn && (currentUserProfile.type === 'bilibili' || (!_toyNoSb && currentUserProfile.type === 'cloud'))) {
        if (typeof pullAndMergeUserDataFromCloud === 'function') {
            pullAndMergeUserDataFromCloud(currentUser).catch(() => { });
        } else if (!_toyNoSb && typeof supabaseFetchUserData === 'function') {
            supabaseFetchUserData(currentUser).then(cloudUser => {
                if (cloudUser && typeof restoreUserDataFromCloud === 'function') {
                    restoreUserDataFromCloud(cloudUser);
                }
            }).catch(() => { });
        }
    }

    if (typeof ItemManager !== 'undefined' && ItemManager.isAvailable()) {
        ItemManager.fetchUserItems();
    }
    if (typeof CoinManager !== 'undefined' && CoinManager.isAvailable()) {
        CoinManager.init();
    }
    if (typeof ActivityManager !== 'undefined' && ActivityManager.isAvailable()) {
        ActivityManager.init();
    }
    if (typeof MailManager !== 'undefined' && MailManager.isAvailable()) {
        MailManager.fetchMails();
    }
}

function saveCurrentUserData(options = { immediate: false }) {
    if (!currentUser) return;
    const statsStr = JSON.stringify(userStats);
    SafeStorage.setItem(`vocab_stats_${currentUser}`, statsStr);
    if (currentUser.startsWith('游客_') && typeof setCookie === 'function') {
        setCookie(`vocab_stats_${currentUser}`, statsStr, 365);
    }

    // 本地优先：排队进入 SyncManager 进行批量异步同步，彻底废除逐题写库
    if (currentUserProfile && currentUserProfile.isLoggedIn) {
        if (currentUserProfile.type === 'cloud' || currentUserProfile.type === 'bilibili') {
            if (window.SyncManager) {
                window.SyncManager.enqueue('stats_update', {
                    timestamp: Date.now()
                }, !!options.immediate);
            } else if (typeof syncAllUserDataToCloud === 'function') {
                syncAllUserDataToCloud(currentUser, options);
            }
        }
    }
}

function recordUserMistake(username, word, meaning, phone) {
    if (!username || !word) return;
    const cleanWord = String(word).trim();
    const cleanMeaning = meaning || '';
    const cleanPhone = phone || '';
    const isChinese = !/[a-zA-Z]/.test(cleanWord);

    if (username === currentUser) {
        if (!isChinese && window.EbbinghausEngine) {
            window.EbbinghausEngine.recordWord(cleanWord, cleanMeaning, cleanPhone, false);
        }
    }
}

function recordShiCiUserMistake() {
    // 错题本功能已移除
}

let appConfirmResolve = null;

function showConfirmModal({
    title = '确认操作',
    message = '确认继续此操作吗？',
    confirmText = '确认',
    cancelText = '取消',
    isDanger = false,
    icon = 'check'
} = {}) {
    return new Promise(resolve => {
        appConfirmResolve = resolve;
        const modal = document.getElementById('modal-app-confirm');
        if (modal && modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }
        const titleEl = document.getElementById('app-confirm-title');
        const msgEl = document.getElementById('app-confirm-message');
        const okTextEl = document.getElementById('app-confirm-ok-text');
        const cancelTextEl = document.getElementById('app-confirm-cancel-text');
        const okBtn = document.getElementById('app-confirm-btn-ok');
        const iconEl = document.getElementById('app-confirm-ok-icon');

        if (titleEl) titleEl.innerText = title;
        if (msgEl) msgEl.innerText = message;
        if (okTextEl) okTextEl.innerText = confirmText;
        if (cancelTextEl) cancelTextEl.innerText = cancelText;
        if (iconEl) iconEl.innerText = icon;

        if (okBtn) {
            if (isDanger) {
                okBtn.className = 'btn btn-filled btn-danger btn-touch-large';
            } else {
                okBtn.className = 'btn btn-filled btn-touch-large';
            }
        }

        if (modal) modal.classList.add('active');
    });
}

function resolveAppConfirm(result) {
    const modal = document.getElementById('modal-app-confirm');
    if (modal) modal.classList.remove('active');
    if (typeof appConfirmResolve === 'function') {
        const cb = appConfirmResolve;
        appConfirmResolve = null;
        cb(!!result);
    }
}

let appPromptResolve = null;

function showAppPrompt(optionsOrMessage, defaultValue = '') {
    return new Promise((resolve) => {
        let title = '请输入';
        let message = '';
        let defVal = '';
        let placeholder = '';

        if (typeof optionsOrMessage === 'object' && optionsOrMessage !== null) {
            title = optionsOrMessage.title || '请输入';
            message = optionsOrMessage.message || '';
            defVal = optionsOrMessage.defaultValue || defaultValue || '';
            placeholder = optionsOrMessage.placeholder || '';
        } else {
            message = String(optionsOrMessage || '');
            defVal = defaultValue || '';
        }

        appPromptResolve = resolve;

        const modal = document.getElementById('modal-app-prompt');
        const titleEl = document.getElementById('app-prompt-title');
        const msgEl = document.getElementById('app-prompt-message');
        const inputEl = document.getElementById('app-prompt-input');

        if (titleEl) titleEl.innerText = title;
        if (msgEl) msgEl.innerText = message;
        if (inputEl) {
            inputEl.value = defVal;
            inputEl.placeholder = placeholder;
        }

        if (modal) modal.classList.add('active');
        setTimeout(() => {
            if (inputEl) {
                inputEl.focus();
                inputEl.select();
            }
        }, 60);
    });
}

function resolveAppPrompt(result) {
    const modal = document.getElementById('modal-app-prompt');
    if (modal) modal.classList.remove('active');
    if (typeof appPromptResolve === 'function') {
        const cb = appPromptResolve;
        appPromptResolve = null;
        cb(result !== null ? String(result) : null);
    }
}

window.showConfirmModal = showConfirmModal;
window.showAppConfirm = showConfirmModal;
window.resolveAppConfirm = resolveAppConfirm;
window.showAppPrompt = showAppPrompt;
window.resolveAppPrompt = resolveAppPrompt;

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
window.escapeHtml = escapeHtml;
