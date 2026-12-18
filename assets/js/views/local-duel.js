/**
 * 希沃同屏双人触控对决视图
 * Module: assets/js/views/local-duel.js
 */

/* ==========================================================================
   10. 希沃同屏多触控对决
   ========================================================================== */
let localDuelConfig = {
    selectedBooks: [],
    opponentName: '挑战者',
    matchType: 'ranked', // 'ranked' (排位赛) | 'friendly' (友谊赛)
    mode: 'lead',
    leadThreshold: 6,
    duration: 60,
    meaningMode: 'all'
};

try {
    const saved = JSON.parse(localStorage.getItem('vocab_local_duel_config') || '{}');
    if (saved) {
        if (saved.bookId && !saved.selectedBooks) saved.selectedBooks = [saved.bookId];
        Object.assign(localDuelConfig, saved);
        if (!Array.isArray(localDuelConfig.selectedBooks)) localDuelConfig.selectedBooks = [];
        if (!localDuelConfig.matchType) localDuelConfig.matchType = 'ranked';
        if (!localDuelConfig.meaningMode) localDuelConfig.meaningMode = 'all';
    }
} catch (e) { }

let localDuelState = {
    active: false,
    pool: [],
    mode: 'lead',
    leadThreshold: 6,
    duration: 60,
    timeLeft: 60,
    clockTimer: null,
    p1: { name: '红方', score: 0, currentQ: null, frozenUntil: 0, freezeTimer: null, freezeTick: null, answered: false },
    p2: { name: '挑战者', score: 0, currentQ: null, frozenUntil: 0, freezeTimer: null, freezeTick: null, answered: false }
};

let localPhraseState = {
    p1: { targetWords: [], placed: [], chips: [], q: null, correctMeaning: '' },
    p2: { targetWords: [], placed: [], chips: [], q: null, correctMeaning: '' }
};

function renderLocalDuelOpponents() {
    const container = document.getElementById('chips-local-duel-opponents');
    if (!container) return;

    const myName = currentUser || '红方';
    let validAccounts = [];

    // 1. 本地多账号系统：读取所有已注册本地账号
    if (typeof getLocalAccounts === 'function') {
        const localAccounts = getLocalAccounts();
        if (Array.isArray(localAccounts)) {
            localAccounts.forEach(acc => {
                const u = acc.username || acc.id;
                if (u && u !== myName) {
                    validAccounts.push(u);
                }
            });
        }
    }

    // 2. 设备历史登录账号池
    if (typeof getSavedDeviceAccounts === 'function') {
        const accounts = getSavedDeviceAccounts();
        if (Array.isArray(accounts)) {
            accounts.forEach(a => {
                if (a && a.username && a.username !== myName) {
                    validAccounts.push(a.username);
                }
            });
        }
    }

    let candidates = Array.from(new Set(validAccounts));
    if (candidates.length === 0) {
        candidates = ['挑战者', '蓝方'];
    }

    if (!localDuelConfig.opponentName || localDuelConfig.opponentName === myName || !candidates.includes(localDuelConfig.opponentName)) {
        localDuelConfig.opponentName = candidates[0];
    }

    container.innerHTML = candidates.map(name => {
        const isSelected = (localDuelConfig.opponentName === name);
        const safeName = (typeof escapeHtml === 'function') ? escapeHtml(name) : name;
        return `
                <div class="md3-chip ${isSelected ? 'selected' : ''}" 
                     data-opp="${safeName}" 
                     onclick="selectLocalDuelOpponent('${safeName}')">
                    ${isSelected ? '✓ ' : ''} ${safeName}
                </div>
            `;
    }).join('');
}

function selectLocalDuelOpponent(name) {
    localDuelConfig.opponentName = name;
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
    renderLocalDuelOpponents();
}

function toggleCreateOpponentInput(show) {
    const box = document.getElementById('local-duel-new-opp-box');
    if (!box) return;
    const willShow = (typeof show === 'boolean') ? show : (box.style.display === 'none');
    box.style.display = willShow ? 'block' : 'none';
    if (willShow) {
        const inp = document.getElementById('input-new-opponent');
        if (inp) {
            inp.value = '';
            setTimeout(() => inp.focus(), 100);
        }
    }
}

async function createAndSelectLocalOpponent() {
    const inp = document.getElementById('input-new-opponent');
    if (!inp) return;
    const name = inp.value.trim();
    if (!name) {
        showToast('请输入账号昵称');
        return;
    }
    if (name === (currentUser || '红方')) {
        showToast('对手账号不能与当前登录玩家重名');
        return;
    }
    if (allUsersList.includes(name)) {
        showToast(`已有账号 “${name}”，已为您直接选中该对手`);
        localDuelConfig.opponentName = name;
        localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
        renderLocalDuelOpponents();
        toggleCreateOpponentInput(false);
        return;
    }

    allUsersList.push(name);
    localStorage.setItem('vocab_users_list', JSON.stringify(allUsersList));
    localDuelConfig.opponentName = name;
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
    renderLocalDuelOpponents();
    toggleCreateOpponentInput(false);
    inp.value = '';
    showToast(`成功创建并选中对手：“${name}”`);
}

function isLocalDuelOnlineMode() {
    return !(typeof isOfflineMode === 'function' && isOfflineMode());
}

function syncLocalDuelModalModeVisibility() {
    const isOnline = isLocalDuelOnlineMode();
    const matchTypeGroup = document.getElementById('group-local-duel-match-type');
    const opponentGroup = document.getElementById('group-local-duel-opponent');
    if (matchTypeGroup) {
        matchTypeGroup.style.display = isOnline ? 'none' : '';
        matchTypeGroup.hidden = isOnline;
    }
    if (opponentGroup) {
        opponentGroup.style.display = isOnline ? 'none' : '';
        opponentGroup.hidden = isOnline;
    }
}

function openLocalDuelSettings() {
    const modal = document.getElementById('modal-local-duel-settings');
    if (!modal) return;
    syncLocalDuelModalModeVisibility();
    updateLocalDuelBookSummaryUI();
    if (!isLocalDuelOnlineMode()) {
        renderLocalDuelOpponents();
    }
    updateLocalDuelSettingsChips();
    modal.classList.add('active');
}

function closeLocalDuelSettings() {
    const modal = document.getElementById('modal-local-duel-settings');
    if (modal) modal.classList.remove('active');
}

function updateLocalDuelBookSummaryUI() {
    syncLocalDuelModalModeVisibility();
    const titleEl = document.getElementById('local-duel-selected-book-title');
    const summaryEl = document.getElementById('local-duel-books-summary');
    if (!localDuelConfig) return;
    if (!Array.isArray(localDuelConfig.selectedBooks)) localDuelConfig.selectedBooks = [];
    const allBooks = (typeof getAllUniqueBooks === 'function')
        ? getAllUniqueBooks()
        : ((BookManager.availableBooks && BookManager.availableBooks.length > 0) ? BookManager.availableBooks : (BookManager.fallbackBooks || []));
    if (allBooks && allBooks.length > 0) {
        localDuelConfig.selectedBooks = localDuelConfig.selectedBooks.filter(id => allBooks.some(b => b.id === id || (typeof isBookIdSelected === 'function' && isBookIdSelected([id], b.id))));
    }
    const count = localDuelConfig.selectedBooks.length;
    if (summaryEl) {
        summaryEl.innerText = count > 0 ? `已选 ${count} 本词书` : '未选择词书';
    }
    if (titleEl) {
        if (count === 0) {
            titleEl.innerText = '未选择词书';
        } else if (count === 1) {
            const b = allBooks.find(x => x.id === localDuelConfig.selectedBooks[0]);
            titleEl.innerText = b ? (b.name || b.title || b.id) : localDuelConfig.selectedBooks[0];
        } else {
            const b = allBooks.find(x => x.id === localDuelConfig.selectedBooks[0]);
            const firstName = b ? (b.name || b.title || b.id) : localDuelConfig.selectedBooks[0];
            titleEl.innerText = `${firstName} 等 ${count} 本词书`;
        }
    }
    updateLocalDuelStartButtonState();
}
window.updateLocalDuelBookSummaryUI = updateLocalDuelBookSummaryUI;
window.renderLocalDuelBookChips = updateLocalDuelBookSummaryUI;

function updateLocalDuelStartButtonState() {
    const startBtn = document.getElementById('btn-start-local-duel');
    const selCount = (localDuelConfig.selectedBooks || []).length;
    if (startBtn) {
        startBtn.disabled = (selCount === 0);
    }
}

function updateLocalDuelSettingsChips() {
    syncLocalDuelModalModeVisibility();
    const currentMatchType = localDuelConfig.matchType || 'ranked';
    document.querySelectorAll('#chips-local-duel-match-type .md3-chip').forEach(c => {
        const val = c.getAttribute('data-match-type') || c.getAttribute('data-type');
        c.classList.toggle('selected', val === currentMatchType);
    });
    document.querySelectorAll('#chips-local-duel-rule .md3-chip').forEach(c => {
        c.classList.toggle('selected', c.getAttribute('data-rule') === localDuelConfig.mode);
    });
    const groupLead = document.getElementById('group-local-duel-lead');
    const groupTimed = document.getElementById('group-local-duel-timed');
    if (groupLead) groupLead.style.display = (localDuelConfig.mode === 'lead') ? 'block' : 'none';
    if (groupTimed) groupTimed.style.display = (localDuelConfig.mode === 'timed') ? 'block' : 'none';

    document.querySelectorAll('#chips-local-duel-lead .md3-chip').forEach(c => {
        c.classList.toggle('selected', parseInt(c.getAttribute('data-lead')) === localDuelConfig.leadThreshold);
    });
    document.querySelectorAll('#chips-local-duel-duration .md3-chip').forEach(c => {
        c.classList.toggle('selected', parseInt(c.getAttribute('data-time')) === localDuelConfig.duration);
    });
    document.querySelectorAll('#chips-local-duel-meaning-mode .md3-chip').forEach(c => {
        c.classList.toggle('selected', c.getAttribute('data-meaning-mode') === (localDuelConfig.meaningMode || 'all'));
    });
}

function selectLocalDuelMeaningMode(mode) {
    localDuelConfig.meaningMode = (mode === 'random') ? 'random' : 'all';
    updateLocalDuelSettingsChips();
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
}
window.selectLocalDuelMeaningMode = selectLocalDuelMeaningMode;

function selectLocalDuelMatchType(type) {
    localDuelConfig.matchType = type;
    updateLocalDuelSettingsChips();
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
}
window.selectLocalDuelMatchType = selectLocalDuelMatchType;

function selectLocalDuelRule(rule) {
    localDuelConfig.mode = rule;
    updateLocalDuelSettingsChips();
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
}

function selectLocalDuelLead(lead) {
    localDuelConfig.leadThreshold = lead;
    updateLocalDuelSettingsChips();
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
}

function selectLocalDuelDuration(duration) {
    localDuelConfig.duration = duration;
    updateLocalDuelSettingsChips();
    localStorage.setItem('vocab_local_duel_config', JSON.stringify(localDuelConfig));
}

async function startLocalDuelFromModal() {
    if (!localDuelConfig.selectedBooks || localDuelConfig.selectedBooks.length === 0) {
        showToast('请至少选择一本词书！');
        return;
    }
    closeLocalDuelSettings();
    await startLocalDuel();
}

async function startLocalDuel() {
    if (!localDuelConfig.selectedBooks || localDuelConfig.selectedBooks.length === 0) {
        showToast('请至少选择一本词书！');
        return;
    }
    resetAllGameAlertsAndFeedback();
    if (localDuelState.clockTimer) clearInterval(localDuelState.clockTimer);
    if (localDuelState.p1 && localDuelState.p1.freezeTimer) clearTimeout(localDuelState.p1.freezeTimer);
    if (localDuelState.p1 && localDuelState.p1.freezeTick) clearInterval(localDuelState.p1.freezeTick);
    if (localDuelState.p2 && localDuelState.p2.freezeTimer) clearTimeout(localDuelState.p2.freezeTimer);
    if (localDuelState.p2 && localDuelState.p2.freezeTick) clearInterval(localDuelState.p2.freezeTick);

    let words = [];
    if (localDuelConfig.selectedBooks && localDuelConfig.selectedBooks.length > 0) {
        words = await BookManager.loadMultipleBooks(localDuelConfig.selectedBooks);
    }
    if (!words || words.length === 0) {
        showToast('所选词书没有词汇，请先检查词书');
        return;
    }

    const matchPool = generateShuffledPoolFromWords(words, 80, localDuelConfig.meaningMode || 'all');

    const isOnline = isLocalDuelOnlineMode();
    const p1Name = isOnline ? '红方' : (currentUser || '红方');
    const p2Name = isOnline ? '蓝方' : (localDuelConfig.opponentName || '蓝方');
    localDuelState = {
        active: true,
        isOnlineNoSave: isOnline,
        matchPool: matchPool,
        mode: localDuelConfig.mode || 'lead',
        leadThreshold: localDuelConfig.leadThreshold || 6,
        duration: localDuelConfig.duration || 60,
        timeLeft: localDuelConfig.duration || 60,
        clockTimer: null,
        p1: { name: p1Name, score: 0, round: 0, pool: shuffle([...matchPool]), currentIdx: 0, currentQ: null, frozenUntil: 0, freezeTimer: null, freezeTick: null, answered: false, mistakes: [], mistakeItems: [], answeredItems: [] },
        p2: { name: p2Name, score: 0, round: 0, pool: shuffle([...matchPool]), currentIdx: 0, currentQ: null, frozenUntil: 0, freezeTimer: null, freezeTick: null, answered: false, mistakes: [], mistakeItems: [], answeredItems: [] }
    };

    localPhraseState = {
        p1: { targetWords: [], placed: [], chips: [], q: null, correctMeaning: '' },
        p2: { targetWords: [], placed: [], chips: [], q: null, correctMeaning: '' }
    };

    const f1 = document.getElementById('local-freeze-p1');
    if (f1) f1.style.display = 'none';
    const f2 = document.getElementById('local-freeze-p2');
    if (f2) f2.style.display = 'none';
    const info1 = document.getElementById('local-freeze-info-p1');
    if (info1) info1.style.display = 'none';
    const info2 = document.getElementById('local-freeze-info-p2');
    if (info2) info2.style.display = 'none';

    const tugEl = document.getElementById('local-duel-gauge-tug');
    if (tugEl) tugEl.style.display = 'flex';

    generateLocalDuelQuestion('p1');
    generateLocalDuelQuestion('p2');
    updateLocalDuelGauge();

    if (localDuelState.mode === 'timed') {
        localDuelState.clockTimer = setInterval(() => {
            if (!localDuelState.active) return;
            localDuelState.timeLeft--;
            updateLocalDuelGauge();
            if (localDuelState.timeLeft <= 0) {
                clearInterval(localDuelState.clockTimer);
                let winner = 'draw';
                if (localDuelState.p1.score > localDuelState.p2.score) winner = 'p1';
                else if (localDuelState.p2.score > localDuelState.p1.score) winner = 'p2';
                endLocalDuel(winner, '时间到！比赛结束');
            }
        }, 1000);
    }

    if (typeof declineMatchInvite === 'function' && typeof currentIncomingInvite !== 'undefined' && currentIncomingInvite) {
        declineMatchInvite(false, { isBusy: true, silent: true });
    }
    switchView('view-local-duel');
}

function generateLocalDuelQuestion(player) {
    const pState = localDuelState[player];
    if (!pState || !pState.pool || pState.pool.length === 0) return;

    if (pState.currentIdx >= pState.pool.length) {
        pState.pool = shuffle([...localDuelState.matchPool]);
        pState.currentIdx = 0;
    }

    const q = pState.pool[pState.currentIdx++];
    pState.round = (pState.round || 0) + 1;

    if ((q.phraseChips && q.phraseChips.length > 0) || q.isPhrase) {
        const resolved = (typeof resolvePhraseQuestionData === 'function')
            ? resolvePhraseQuestionData(q, pState.pool)
            : { targetWords: extractPhraseTargetWords(q.word), chips: q.phraseChips };
        const targetWords = resolved.targetWords;
        const placed = new Array(targetWords.length).fill(null);
        targetWords.forEach((tw, idx) => {
            if (isFixedPhraseToken(tw)) {
                placed[idx] = `__fixed__${idx}`;
            }
        });
        pState.currentQ = {
            isPhrase: true,
            isShiCi: false,
            word: q.word,
            meaning: q.meaning,
            targetWords: targetWords,
            chips: resolved.chips,
            bookName: q.bookName || '对决词库'
        };
        pState.answered = false;

        localPhraseState[player] = {
            targetWords: targetWords,
            placed: placed,
            chips: resolved.chips,
            q: pState.currentQ,
            correctMeaning: q.meaning
        };
    } else if (q.isShiCi) {
        pState.currentQ = {
            isPhrase: false,
            isShiCi: true,
            word: q.word,
            phone: q.pinyin || q.phone || '',
            pinyin: q.pinyin || q.phone || '',
            sentence: q.sentence || '',
            highlightedSentence: q.highlightedSentence || '',
            source: q.source || '《古文》',
            sense: q.sense,
            example: q.example,
            meaning: q.meaning || '',
            options: q.options,
            correctIdx: q.correctIdx,
            bookName: q.bookName || '文言实词'
        };
        pState.answered = false;
    } else {
        pState.currentQ = {
            isPhrase: false,
            isShiCi: false,
            word: q.word,
            phone: q.phone || '',
            meaning: q.meaning || '',
            options: q.options,
            correctIdx: q.correctIdx,
            bookName: q.bookName || '对决词库'
        };
        pState.answered = false;
    }

    renderLocalDuelSide(player);
}

function renderLocalDuelSide(player) {
    const pState = localDuelState[player];
    if (!pState || !pState.currentQ) return;

    const q = pState.currentQ;
    const tagEl = document.getElementById(`local-player-tag-${player}`);
    const wordEl = document.getElementById(`local-word-${player}`);
    const phoneEl = document.getElementById(`local-phone-${player}`);
    const scoreEl = document.getElementById(`local-score-${player}`);
    const roundEl = document.getElementById(`local-round-${player}`);
    const bookEl = document.getElementById(`local-book-badge-${player}`);
    const optContainer = document.getElementById(`local-options-${player}`);
    const shiciBadgeEl = document.getElementById(`local-shici-badge-${player}`);
    const shiciBoxEl = document.getElementById(`local-shici-box-${player}`);
    const shiciSentenceEl = document.getElementById(`local-shici-sentence-${player}`);
    const shiciSourceEl = document.getElementById(`local-shici-source-${player}`);
    const shiciFreezeRevealEl = document.getElementById(`local-shici-freeze-reveal-${player}`);
    if (shiciFreezeRevealEl) shiciFreezeRevealEl.style.display = 'none';

    if (tagEl) {
        tagEl.innerText = player === 'p1' ? `🔴 ${pState.name || '红方'}` : `🔵 ${pState.name || '蓝方'}`;
    }
    if (roundEl) roundEl.innerText = `第 ${pState.round || 1} 题`;
    if (bookEl) {
        bookEl.innerText = q.bookName || '对决词库';
    }
    if (scoreEl) scoreEl.innerText = pState.score;

    if (q.isPhrase) {
        if (shiciBadgeEl) shiciBadgeEl.style.display = 'none';
        if (shiciBoxEl) shiciBoxEl.style.display = 'none';
        if (wordEl) {
            wordEl.style.display = 'flex';
            wordEl.innerText = q.meaning || '请拼出对应英文词组';
        }
        if (phoneEl) {
            phoneEl.innerText = '';
            phoneEl.style.display = 'none';
        }

        const phrState = localPhraseState[player];
        if (!optContainer || !phrState) return;

        optContainer.className = 'options-grid local-phrase-mode';
        optContainer.innerHTML = `
                <div class="phrase-container" style="margin:0 0 10px;">
                    <div class="phrase-slots-row" id="local-phrase-slots-${player}">
                        ${phrState.targetWords.map((tw, i) => {
            if (isFixedPhraseToken(tw)) {
                return `<div class="phrase-slot filled fixed" id="local-slot-${player}-${i}">${escapeHtml(tw)}</div>`;
            }
            return `
                            <div class="phrase-slot empty" 
                                 id="local-slot-${player}-${i}" 
                                 onpointerdown="handleLocalPhraseSlotPointerDown(event, '${player}', ${i})"></div>
                        `;
        }).join('')}
                    </div>
                    <div id="local-phrase-compare-${player}" class="phrase-comparison-card" style="display: none;"></div>
                    <div class="phrase-bank-card">
                        <div class="phrase-bank-header">
                            <span>备选词框：</span>
                            <button type="button" class="btn-clear-phrase" id="btn-clear-local-phrase-${player}" onpointerdown="clearLocalPhraseSlots(event, '${player}')">
                                清空已选
                            </button>
                        </div>
                        <div class="phrase-chips-grid" id="local-phrase-bank-${player}">
                            ${phrState.chips.map(c => `
                                <button type="button" class="phrase-word-chip" id="local-chip-${player}-${c.id}" onpointerdown="handleLocalPhraseChipPointerDown(event, '${player}', '${c.id}')">
                                    ${c.text}
                                </button>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `;
    } else if (q.isShiCi) {
        if (wordEl) wordEl.style.display = 'none';
        if (phoneEl) phoneEl.style.display = 'none';
        if (shiciBadgeEl) {
            shiciBadgeEl.style.display = 'inline-flex';
            shiciBadgeEl.innerText = `${q.word} ${q.pinyin || ''}`.trim();
        }
        if (shiciBoxEl) {
            shiciBoxEl.style.display = 'block';
            if (shiciSentenceEl) shiciSentenceEl.innerHTML = q.highlightedSentence || escapeHtml(q.sentence || q.word);
            if (shiciSourceEl) shiciSourceEl.innerText = `—— ${q.source || '《古文》'}`;
        }

        if (optContainer) {
            optContainer.className = 'shici-options-grid';
            const letters = ['A', 'B', 'C', 'D'];
            optContainer.innerHTML = q.options.map((opt, idx) => `
                    <button class="shici-opt-btn" 
                            id="local-opt-${player}-${idx}" 
                            data-idx="${idx}" 
                            onpointerdown="handleLocalPointerDown(event, '${player}', ${idx})">
                        <span class="opt-prefix">${letters[idx]}</span>
                        ${opt.pos ? `<span class="opt-pos-tag">${escapeHtml(opt.pos)}</span>` : ''}
                        <span class="opt-meaning-text">${escapeHtml(opt.rawMeaning || (opt.meaning || '').replace(/^\[.*?\]\s*/, ''))}</span>
                    </button>
                `).join('');
        }
    } else {
        if (shiciBadgeEl) shiciBadgeEl.style.display = 'none';
        if (shiciBoxEl) shiciBoxEl.style.display = 'none';
        if (wordEl) {
            wordEl.style.display = 'flex';
            wordEl.innerText = q.word;
        }
        if (phoneEl) {
            if (q.phone) {
                phoneEl.innerText = q.phone.startsWith('/') ? q.phone : `/${q.phone}/`;
                phoneEl.style.display = 'block';
            } else {
                phoneEl.style.display = 'none';
            }
        }

        if (optContainer) {
            optContainer.className = 'single-options-list';
            optContainer.innerHTML = q.options.map((opt, idx) => {
                const rawText = opt.meaning || opt.word;
                const displayHtml = (!q.isShiCi && typeof formatOptionMeaningWithPosHtml === 'function')
                    ? formatOptionMeaningWithPosHtml(rawText)
                    : escapeHtml(rawText);
                return `
                    <button class="single-opt-btn" 
                            id="local-opt-${player}-${idx}" 
                            data-idx="${idx}" 
                            onpointerdown="handleLocalPointerDown(event, '${player}', ${idx})">
                        <span class="opt-trans">${displayHtml}</span>
                    </button>
                `;
            }).join('');
        }
    }
}

function clearLocalPhraseSlots(e, player) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const pState = localDuelState[player];
    const phrState = localPhraseState[player];
    if (!pState || !phrState || pState.answered) return;
    if (Date.now() < pState.frozenUntil) return;

    phrState.placed.forEach((chipId, idx) => {
        if (chipId && !String(chipId).startsWith('__fixed__')) {
            const slotEl = document.getElementById(`local-slot-${player}-${idx}`);
            if (slotEl) {
                slotEl.classList.remove('filled', 'correct', 'wrong');
                slotEl.classList.add('empty');
                slotEl.innerText = '';
            }
            const chipEl = document.getElementById(`local-chip-${player}-${chipId}`);
            if (chipEl) {
                chipEl.classList.remove('used');
                chipEl.disabled = false;
            }
            phrState.placed[idx] = null;
        }
    });
    const comp = document.getElementById(`local-phrase-compare-${player}`);
    if (comp) comp.style.display = 'none';
}

function handleLocalPhraseChipPointerDown(e, player, chipId) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const pState = localDuelState[player];
    const phrState = localPhraseState[player];
    if (!pState || !phrState || pState.answered) return;
    if (Date.now() < pState.frozenUntil) return;

    const emptyIdx = phrState.placed.findIndex(p => p === null);
    if (emptyIdx === -1) return;

    const chip = phrState.chips.find(c => c.id === chipId);
    if (!chip) return;

    phrState.placed[emptyIdx] = chipId;

    const slotEl = document.getElementById(`local-slot-${player}-${emptyIdx}`);
    if (slotEl) {
        slotEl.classList.remove('empty', 'correct', 'wrong');
        slotEl.classList.add('filled');
        slotEl.innerText = chip.text;
    }

    const chipEl = document.getElementById(`local-chip-${player}-${chipId}`);
    if (chipEl) chipEl.classList.add('used');

    const comp = document.getElementById(`local-phrase-compare-${player}`);
    if (comp) comp.style.display = 'none';

    if (!phrState.placed.includes(null)) {
        checkLocalPhraseAnswer(player);
    }
}

function handleLocalPhraseSlotPointerDown(e, player, slotIdx) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const pState = localDuelState[player];
    const phrState = localPhraseState[player];
    if (!pState || !phrState || pState.answered) return;
    if (Date.now() < pState.frozenUntil) return;

    const chipId = phrState.placed[slotIdx];
    if (!chipId || String(chipId).startsWith('__fixed__')) return;

    phrState.placed[slotIdx] = null;

    const slotEl = document.getElementById(`local-slot-${player}-${slotIdx}`);
    if (slotEl) {
        slotEl.classList.remove('filled', 'correct', 'wrong');
        slotEl.classList.add('empty');
        slotEl.innerText = '';
    }

    const chipEl = document.getElementById(`local-chip-${player}-${chipId}`);
    if (chipEl) chipEl.classList.remove('used');

    const comp = document.getElementById(`local-phrase-compare-${player}`);
    if (comp) comp.style.display = 'none';
}

function recordLocalDuelPlayerMistake(player, q, extra = {}) {
    const pState = localDuelState[player];
    if (!pState || !q || !q.word) return;
    if (!Array.isArray(pState.mistakes)) pState.mistakes = [];
    if (!Array.isArray(pState.mistakeItems)) pState.mistakeItems = [];
    if (!Array.isArray(pState.answeredItems)) pState.answeredItems = [];

    const wordKey = String(q.word).trim().toLowerCase();
    if (!pState.mistakes.some(w => String(w).trim().toLowerCase() === wordKey)) {
        pState.mistakes.push(q.word);
    }

    const correctOpt = (Array.isArray(q.options) && typeof q.correctIdx === 'number') ? q.options[q.correctIdx] : null;
    const resolvedMeaning = extra.meaning
        || (q.isShiCi
            ? (q.sense ? `[${q.sense.part_of_speech || ''}] ${(q.sense.meaning || '').replace(/★/g, '')}` : (correctOpt?.rawMeaning || correctOpt?.meaning || q.meaning || ''))
            : (correctOpt?.meaning || q.meaning || ''));

    const existing = pState.mistakeItems.find(it => it && String(it.word || '').trim().toLowerCase() === wordKey);
    if (existing) {
        existing.isCorrect = false;
        existing.answered = true;
        if (resolvedMeaning && !existing.meaning) existing.meaning = resolvedMeaning;
        if (resolvedMeaning && Array.isArray(existing.mistakeMeanings) && !existing.mistakeMeanings.includes(resolvedMeaning)) {
            existing.mistakeMeanings.push(resolvedMeaning);
        }
        if (Array.isArray(q.wrongPhraseAttempts) && q.wrongPhraseAttempts.length > 0) {
            if (!Array.isArray(existing.wrongPhraseAttempts)) existing.wrongPhraseAttempts = [];
            existing.wrongPhraseAttempts = q.wrongPhraseAttempts.slice();
        }
        if (extra.skipped) existing.skipped = true;
    } else {
        const snapshot = {
            ...q,
            word: q.word,
            phone: q.phone || q.pinyin || '',
            pinyin: q.pinyin || q.phone || '',
            meaning: resolvedMeaning,
            answered: true,
            isCorrect: false,
            mistakeMeanings: resolvedMeaning ? [resolvedMeaning] : [],
            wrongPhraseAttempts: Array.isArray(q.wrongPhraseAttempts) ? q.wrongPhraseAttempts.slice() : [],
            skipped: Boolean(extra.skipped)
        };
        pState.mistakeItems.push(snapshot);
    }
}

function recordLocalDuelPlayerAnswered(player, q, isCorrect) {
    const pState = localDuelState[player];
    if (!pState || !q || !q.word) return;
    if (!Array.isArray(pState.answeredItems)) pState.answeredItems = [];
    const wordKey = String(q.word).trim().toLowerCase();
    const existing = pState.answeredItems.find(it => it && String(it.word || '').trim().toLowerCase() === wordKey);
    if (existing) {
        existing.answered = true;
        if (!isCorrect) existing.isCorrect = false;
    } else {
        pState.answeredItems.push({
            ...q,
            answered: true,
            isCorrect: Boolean(isCorrect)
        });
    }
}

function checkLocalPhraseAnswer(player) {
    const pState = localDuelState[player];
    const phrState = localPhraseState[player];
    if (!pState || !phrState || pState.answered) return;
    if (Date.now() < pState.frozenUntil) return;

    const placedWords = phrState.placed.map((cid, i) => {
        if (String(cid).startsWith('__fixed__')) {
            return phrState.targetWords[i].toLowerCase();
        }
        const c = phrState.chips.find(item => item.id === cid);
        return c ? c.text.toLowerCase() : '';
    });
    const isRight = (typeof isPhraseAnswerMatching === 'function')
        ? isPhraseAnswerMatching(placedWords, phrState.targetWords, phrState.q ? phrState.q.word : null)
        : (placedWords.join(' ') === phrState.targetWords.map(w => w.toLowerCase()).join(' '));

    if (isRight) {
        pState.answered = true;
        pState.score++;
        if (phrState.q) {
            phrState.q.answered = true;
            if (phrState.q.isCorrect !== false) phrState.q.isCorrect = true;
            recordLocalDuelPlayerAnswered(player, phrState.q, phrState.q.isCorrect !== false);
        }

        phrState.placed.forEach((cid, i) => {
            const slotEl = document.getElementById(`local-slot-${player}-${i}`);
            if (slotEl && !String(cid).startsWith('__fixed__')) {
                slotEl.classList.remove('wrong');
                slotEl.classList.add('correct');
            }
        });

        const comp = document.getElementById(`local-phrase-compare-${player}`);
        if (comp) comp.style.display = 'none';
        const clearBtn = document.getElementById(`btn-clear-local-phrase-${player}`);
        if (clearBtn) clearBtn.disabled = true;

        const scoreEl = document.getElementById(`local-score-${player}`);
        if (scoreEl) scoreEl.innerText = pState.score;

        spawnParticles(
            player === 'p1' ? window.innerWidth * 0.25 : window.innerWidth * 0.75,
            window.innerHeight * 0.5,
            player === 'p1' ? '#B3261E' : '#006874'
        );

        updateLocalDuelGauge();
        if (checkLocalDuelWinCondition()) return;

        setTimeout(() => {
            if (!localDuelState.active) return;
            generateLocalDuelQuestion(player);
        }, 300);
    } else {
        if (phrState.q) {
            phrState.q.answered = true;
            phrState.q.isCorrect = false;
            phrState.q.isPhrase = true;
            const attemptTokens = phrState.placed.map((cid, i) => {
                if (String(cid).startsWith('__fixed__')) return phrState.targetWords[i];
                const c = phrState.chips.find(item => item.id === cid);
                return c ? c.text : '';
            });
            const attemptFixedMask = phrState.targetWords.map(tw => isFixedPhraseToken(tw));
            const attemptWrongSlots = phrState.targetWords.map((tw, i) => {
                if (isFixedPhraseToken(tw)) return -1;
                const cid = phrState.placed[i];
                const chip = cid ? phrState.chips.find(c => c.id === cid) : null;
                const uWord = chip ? chip.text : '';
                return isPhraseSlotMatch(uWord, tw) ? -1 : i;
            }).filter(idx => idx !== -1);
            if (!Array.isArray(phrState.q.wrongPhraseAttempts)) phrState.q.wrongPhraseAttempts = [];
            phrState.q.wrongPhraseAttempts.push({
                tokens: attemptTokens,
                wrongSlotIndices: attemptWrongSlots,
                fixedMask: attemptFixedMask
            });
            recordLocalDuelPlayerMistake(player, phrState.q, { meaning: phrState.correctMeaning || phrState.q.meaning });
            recordLocalDuelPlayerAnswered(player, phrState.q, false);
        }
        const pName = (pState && pState.name) || (player === 'p1' ? (currentUser || '红方') : (localDuelConfig.opponentName || '蓝方'));
        if (!localDuelState.isOnlineNoSave) {
            recordUserMistake(pName, (phrState.q && phrState.q.word) || phrState.targetWords.join(' '), phrState.correctMeaning || phrState.q?.meaning, '');
        }

        phrState.targetWords.forEach((tw, i) => {
            const slotEl = document.getElementById(`local-slot-${player}-${i}`);
            if (!slotEl || isFixedPhraseToken(tw)) return;
            const chipId = phrState.placed[i];
            const chip = chipId ? phrState.chips.find(c => c.id === chipId) : null;
            const userWord = chip ? chip.text : '';
            const isSlotRight = isPhraseSlotMatch(userWord, tw);
            if (isSlotRight) {
                slotEl.classList.remove('wrong');
                slotEl.classList.add('correct');
            } else {
                slotEl.classList.remove('correct');
                slotEl.classList.add('wrong');
            }
        });

        const comp = document.getElementById(`local-phrase-compare-${player}`);
        if (comp) {
            comp.className = 'phrase-comparison-card wrong-state';
            comp.style.display = 'block';
            comp.innerHTML = `
                    <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                        <div class="phrase-compare-row">
                            <span class="phrase-compare-badge wrong">✕ 搭配有误</span>
                            <span id="local-penalty-tip-${player}" style="font-size:0.85rem; color:var(--md-sys-color-error); font-weight:600;">冷却 <strong id="local-phrase-cooldown-${player}">3</strong> 秒后可重试</span>
                        </div>
                        <button type="button" class="btn-reveal-ten-sec" id="btn-local-reveal-${player}" onpointerdown="handleLocalRevealPhrase(event, '${player}')">
                            跳过本题，惩罚 10 秒
                        </button>
                    </div>
                `;
        }

        const clearBtn = document.getElementById(`btn-clear-local-phrase-${player}`);
        if (clearBtn) clearBtn.disabled = true;

        triggerLocalPhrasePenalty(player);
    }
}

function triggerLocalPhrasePenalty(player) {
    const pState = localDuelState[player];
    if (!pState) return;

    const freezeInfo = document.getElementById(`local-freeze-info-${player}`);
    if (freezeInfo) freezeInfo.style.display = 'none';

    pState.frozenUntil = Date.now() + 3000;
    let sec = 3;

    if (pState.freezeTimer) clearTimeout(pState.freezeTimer);
    if (pState.freezeTick) clearInterval(pState.freezeTick);

    pState.freezeTick = setInterval(() => {
        sec--;
        const tipNum = document.getElementById(`local-phrase-cooldown-${player}`);
        if (tipNum) tipNum.innerText = Math.max(0, sec);
        if (sec <= 0) {
            clearInterval(pState.freezeTick);
        }
    }, 1000);

    pState.freezeTimer = setTimeout(() => {
        pState.frozenUntil = 0;

        // 惩罚结束，自动放回错误的词块
        const phrState = localPhraseState[player];
        if (phrState && phrState.targetWords) {
            phrState.targetWords.forEach((tw, i) => {
                if (isFixedPhraseToken(tw)) return;
                const chipId = phrState.placed[i];
                if (!chipId) return;
                const chip = phrState.chips ? phrState.chips.find(c => c.id === chipId) : null;
                const userWord = chip ? chip.text : '';
                const isSlotRight = isPhraseSlotMatch(userWord, tw);
                if (!isSlotRight) {
                    phrState.placed[i] = null;
                    const slotEl = document.getElementById(`local-slot-${player}-${i}`);
                    if (slotEl) {
                        slotEl.className = 'phrase-slot empty';
                        slotEl.innerText = '';
                        delete slotEl.dataset.chipId;
                    }
                    const chipEl = document.getElementById(`local-chip-${player}-${chipId}`);
                    if (chipEl) {
                        chipEl.classList.remove('used');
                        chipEl.disabled = false;
                        chipEl.style.pointerEvents = 'auto';
                        chipEl.style.opacity = '1';
                    }
                }
            });
        }

        const tipEl = document.getElementById(`local-penalty-tip-${player}`);
        if (tipEl) {
            tipEl.innerText = '已自动移出错误词块，请重新搭配或点击【跳过】';
            tipEl.style.color = 'var(--md-sys-color-primary)';
        }
        const clearBtn = document.getElementById(`btn-clear-local-phrase-${player}`);
        if (clearBtn) clearBtn.disabled = false;
    }, 3000);
}

function handleLocalRevealPhrase(e, player) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const pState = localDuelState[player];
    const phrState = localPhraseState[player];
    if (!pState || !phrState) return;

    const pName = (pState && pState.name) || (player === 'p1' ? (currentUser || '红方') : (localDuelConfig.opponentName || '蓝方'));
    if (phrState.q) {
        phrState.q.answered = true;
        phrState.q.isCorrect = false;
        recordLocalDuelPlayerMistake(player, phrState.q, { meaning: phrState.correctMeaning || phrState.q.meaning, skipped: true });
        recordLocalDuelPlayerAnswered(player, phrState.q, false);
    }
    if (!localDuelState.isOnlineNoSave) {
        recordUserMistake(pName, (phrState.q && phrState.q.word) || phrState.targetWords.join(' '), phrState.correctMeaning || phrState.q?.meaning, '');
    }

    if (pState.freezeTimer) clearTimeout(pState.freezeTimer);
    if (pState.freezeTick) clearInterval(pState.freezeTick);

    phrState.targetWords.forEach((tw, i) => {
        const slotEl = document.getElementById(`local-slot-${player}-${i}`);
        if (slotEl && !isFixedPhraseToken(tw)) {
            slotEl.classList.remove('empty', 'wrong');
            slotEl.classList.add('filled', 'correct');
            slotEl.innerText = tw;
        }
    });

    const clearBtn = document.getElementById(`btn-clear-local-phrase-${player}`);
    if (clearBtn) clearBtn.disabled = true;
    phrState.chips.forEach(c => {
        const chipEl = document.getElementById(`local-chip-${player}-${c.id}`);
        if (chipEl) {
            chipEl.classList.add('used');
            chipEl.disabled = true;
        }
    });

    const comp = document.getElementById(`local-phrase-compare-${player}`);
    if (comp) {
        comp.className = 'phrase-comparison-card';
        comp.style.display = 'block';
        comp.innerHTML = `
                <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
                    <div class="phrase-compare-row">
                        <span class="phrase-compare-badge correct">✓ 正确词组</span>
                        <span class="phrase-compare-text correct" style="font-size:1.1rem;">${phrState.targetWords.join(' ')}</span>
                    </div>
                    <div style="font-size:0.8rem; color:var(--md-sys-color-error); font-weight:700;">
                        跳过本题，惩罚 10 秒
                    </div>
                </div>
            `;
    }

    pState.frozenUntil = Date.now() + 10000;
    pState.answered = true;

    const overlay = document.getElementById(`local-freeze-${player}`);
    const numEl = document.getElementById(`local-freeze-num-${player}`);
    const barInner = document.getElementById(`local-freeze-bar-${player}`);
    const freezeTitle = overlay ? overlay.querySelector('.local-freeze-title') : null;
    const freezeInfo = document.getElementById(`local-freeze-info-${player}`);
    const freezePhrase = document.getElementById(`local-freeze-phrase-${player}`);
    const freezeMeaning = document.getElementById(`local-freeze-meaning-${player}`);

    if (freezeTitle) freezeTitle.innerText = "跳过本题，惩罚 10 秒";
    if (freezePhrase) freezePhrase.innerText = phrState.targetWords.join(' ');
    if (freezeMeaning) freezeMeaning.innerText = phrState.correctMeaning || phrState.q?.meaning || '';
    if (freezeInfo) freezeInfo.style.display = 'flex';
    if (overlay) overlay.style.display = 'flex';
    if (numEl) numEl.innerText = '10';
    if (barInner) barInner.style.width = '100%';

    const startTime = Date.now();
    pState.freezeTick = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remainMs = Math.max(0, 10000 - elapsed);
        const remainSec = Math.ceil(remainMs / 1000);

        if (numEl) numEl.innerText = remainSec;
        if (barInner) barInner.style.width = `${(remainMs / 10000) * 100}%`;

        if (remainMs <= 0) {
            clearInterval(pState.freezeTick);
        }
    }, 100);

    pState.freezeTimer = setTimeout(() => {
        if (overlay) {
            overlay.style.display = 'none';
            if (freezeTitle) freezeTitle.innerText = "答错惩罚";
        }
        if (freezeInfo) freezeInfo.style.display = 'none';
        pState.frozenUntil = 0;
        pState.answered = false;

        if (localDuelState.active) {
            generateLocalDuelQuestion(player);
        }
    }, 10000);
}

function handleLocalPointerDown(e, player, optIdx) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    handleLocalDuelAnswer(player, optIdx);
}

function handleLocalDuelAnswer(player, optIdx) {
    if (!localDuelState.active) return;
    const pState = localDuelState[player];
    if (!pState || !pState.currentQ) return;

    if (Date.now() < pState.frozenUntil) return;
    if (pState.answered) return;

    const q = pState.currentQ;
    const optContainer = document.getElementById(`local-options-${player}`);
    const card = optContainer ? optContainer.querySelector(`[data-idx="${optIdx}"]`) : null;

    if (optIdx === q.correctIdx) {
        pState.answered = true;
        pState.score++;
        q.answered = true;
        if (q.isCorrect !== false) q.isCorrect = true;
        recordLocalDuelPlayerAnswered(player, q, q.isCorrect !== false);
        if (card) card.classList.add('correct');
        const scoreEl = document.getElementById(`local-score-${player}`);
        if (scoreEl) scoreEl.innerText = pState.score;

        spawnParticles(
            player === 'p1' ? window.innerWidth * 0.25 : window.innerWidth * 0.75,
            window.innerHeight * 0.5,
            player === 'p1' ? '#B3261E' : '#006874'
        );

        updateLocalDuelGauge();
        if (checkLocalDuelWinCondition()) return;

        setTimeout(() => {
            if (!localDuelState.active) return;
            generateLocalDuelQuestion(player);
        }, 180);
    } else {
        q.answered = true;
        q.isCorrect = false;
        recordLocalDuelPlayerMistake(player, q);
        recordLocalDuelPlayerAnswered(player, q, false);
        if (card) card.classList.add('wrong');
        const correctCard = optContainer ? optContainer.querySelector(`[data-idx="${q.correctIdx}"]`) : null;
        if (correctCard) correctCard.classList.add('correct');
        const pName = (pState && pState.name) || (player === 'p1' ? (currentUser || '红方') : (localDuelConfig.opponentName || '蓝方'));
        if (!localDuelState.isOnlineNoSave) {
            if (q.isShiCi) {
                const fullMeaning = q.sense ? `[${q.sense.part_of_speech || ''}] ${(q.sense.meaning || '').replace(/★/g, '')}` : (q.options[q.correctIdx]?.rawMeaning || q.options[q.correctIdx]?.meaning || q.meaning);
                recordShiCiUserMistake(pName, {
                    word: q.word,
                    meaning: fullMeaning,
                    pinyin: q.pinyin || q.phone || '',
                    sentence: q.sentence || q.example?.sentence || '',
                    highlightedSentence: q.highlightedSentence || '',
                    source: q.source || q.example?.source || '',
                    pos: q.sense?.part_of_speech || q.pos || q.options[q.correctIdx]?.pos || '',
                    isShiCi: true
                });
            } else {
                recordUserMistake(pName, q.word, q.options[q.correctIdx]?.meaning || q.meaning, q.phone);
            }
        }
        triggerLocalPenalty(player);
    }
}

function triggerLocalPenalty(player) {
    const pState = localDuelState[player];
    if (!pState) return;

    pState.frozenUntil = Date.now() + 3000;
    const overlay = document.getElementById(`local-freeze-${player}`);
    const numEl = document.getElementById(`local-freeze-num-${player}`);
    const barInner = document.getElementById(`local-freeze-bar-${player}`);
    const freezeInfo = document.getElementById(`local-freeze-info-${player}`);
    const freezeTitle = overlay ? overlay.querySelector('.local-freeze-title') : null;
    const shiciFreezeRevealEl = document.getElementById(`local-shici-freeze-reveal-${player}`);
    const shiciSenseEl = document.getElementById(`local-shici-freeze-sense-${player}`);
    const shiciAnnotEl = document.getElementById(`local-shici-freeze-annot-${player}`);

    const q = pState.currentQ;
    const isShiCi = Boolean(q && q.isShiCi);

    if (freezeTitle) freezeTitle.innerText = "答错惩罚";
    if (freezeInfo) freezeInfo.style.display = 'none';

    if (isShiCi && shiciFreezeRevealEl) {
        if (shiciSenseEl) {
            const posStr = (q.sense?.part_of_speech || q.pos || q.options?.[q.correctIdx]?.pos) ? `[${q.sense?.part_of_speech || q.pos || q.options?.[q.correctIdx]?.pos}] ` : '';
            const meaningStr = (q.sense?.meaning || q.options?.[q.correctIdx]?.rawMeaning || q.options?.[q.correctIdx]?.meaning || q.meaning || '').replace(/★/g, '');
            shiciSenseEl.innerText = `${posStr}${meaningStr}`;
        }
        if (shiciAnnotEl) {
            const annotStr = q.example?.annotation || (q.sentence ? `在“${q.sentence}”中作相应释义` : '');
            shiciAnnotEl.innerText = annotStr || '请注意该实词在语境中的释义与用法';
        }
        shiciFreezeRevealEl.style.display = 'block';
    } else if (shiciFreezeRevealEl) {
        shiciFreezeRevealEl.style.display = 'none';
    }

    if (overlay) overlay.style.display = 'flex';
    if (numEl) numEl.innerText = '3';
    if (barInner) barInner.style.width = '100%';

    if (pState.freezeTimer) clearTimeout(pState.freezeTimer);
    if (pState.freezeTick) clearInterval(pState.freezeTick);

    const startTime = Date.now();
    pState.freezeTick = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remainMs = Math.max(0, 3000 - elapsed);
        const remainSec = Math.ceil(remainMs / 1000);
        if (numEl) numEl.innerText = remainSec;
        if (barInner) barInner.style.width = `${(remainMs / 3000) * 100}%`;
        if (remainMs <= 0) {
            clearInterval(pState.freezeTick);
        }
    }, 50);

    pState.freezeTimer = setTimeout(() => {
        if (overlay) overlay.style.display = 'none';
        if (freezeInfo) freezeInfo.style.display = 'none';
        if (shiciFreezeRevealEl) shiciFreezeRevealEl.style.display = 'none';
        pState.frozenUntil = 0;
        if (localDuelState.active) {
            generateLocalDuelQuestion(player);
        }
    }, 3000);
}

function updateLocalDuelGauge() {
    const p1Score = localDuelState.p1.score;
    const p2Score = localDuelState.p2.score;

    const p1Name = (localDuelState.p1 && localDuelState.p1.name) || '红方';
    const p2Name = (localDuelState.p2 && localDuelState.p2.name) || '蓝方';

    const p1Label = document.getElementById('local-duel-p1-lead-label');
    const p2Label = document.getElementById('local-duel-p2-lead-label');
    const ruleBadge = document.getElementById('local-duel-rule-badge');
    const statusSub = document.getElementById('local-duel-status-sub');
    const tugP1 = document.getElementById('local-tug-p1');
    const tugP2 = document.getElementById('local-tug-p2');
    const tugPin = document.getElementById('local-tug-pin');

    if (p1Label) p1Label.innerText = `🔴 ${p1Name} ${p1Score}`;
    if (p2Label) p2Label.innerText = `${p2Name} ${p2Score} 🔵`;

    if (localDuelState.mode === 'timed') {
        if (ruleBadge) ruleBadge.innerText = `剩余时间: ${localDuelState.timeLeft}s`;
    } else {
        if (ruleBadge) ruleBadge.innerText = `领先 ${localDuelState.leadThreshold} 题胜出`;
    }

    let ratio = 50;
    if (localDuelState.mode === 'lead') {
        const diff = p1Score - p2Score;
        const maxDiff = localDuelState.leadThreshold;
        ratio = 50 + (diff / maxDiff) * 50;
        ratio = Math.max(0, Math.min(100, ratio));

        if (statusSub) {
            if (diff > 0) statusSub.innerText = `${p1Name} 领先 ${diff} 题！(还需 ${maxDiff - diff} 题胜出)`;
            else if (diff < 0) statusSub.innerText = `${p2Name} 领先 ${Math.abs(diff)} 题！(还需 ${maxDiff - Math.abs(diff)} 题胜出)`;
            else statusSub.innerText = '双方平分秋色，胜负未分！';
        }
    } else {
        const total = p1Score + p2Score;
        ratio = total > 0 ? (p1Score / total) * 100 : 50;
        if (statusSub) {
            const diff = p1Score - p2Score;
            if (diff > 0) statusSub.innerText = `${p1Name} 领先 ${diff} 分`;
            else if (diff < 0) statusSub.innerText = `${p2Name} 领先 ${Math.abs(diff)} 分`;
            else statusSub.innerText = '比分持平';
        }
    }

    if (tugP1) tugP1.style.width = `${ratio}%`;
    if (tugP2) tugP2.style.width = `${100 - ratio}%`;
    if (tugPin) tugPin.style.left = `calc(${ratio}% - 3px)`;
}

function checkLocalDuelWinCondition() {
    if (!localDuelState.active) return false;
    const p1Name = (localDuelState.p1 && localDuelState.p1.name) || '红方';
    const p2Name = (localDuelState.p2 && localDuelState.p2.name) || '蓝方';

    if (localDuelState.mode === 'lead') {
        const diff = localDuelState.p1.score - localDuelState.p2.score;
        if (diff >= localDuelState.leadThreshold) {
            endLocalDuel('p1', `🎉 恭喜${p1Name}获胜！`);
            return true;
        } else if (-diff >= localDuelState.leadThreshold) {
            endLocalDuel('p2', `🎉 恭喜${p2Name}获胜！`);
            return true;
        }
    }
    return false;
}

const LOCAL_DUEL_MISTAKES_BOOK_NAME = '同屏对决错题';
const LOCAL_DUEL_MISTAKES_BOOK_ID = 'custom_local_duel_mistakes';

async function saveLocalDuelMistakesToCustomBook(allMistakeItems) {
    const safeItems = Array.isArray(allMistakeItems) ? allMistakeItems.filter(q => q && q.word) : [];
    if (safeItems.length === 0) return { saved: false, addedCount: 0, totalCount: 0, bookId: null };

    if (!window.customBooks) window.customBooks = [];
    const cleanNameFn = (typeof cleanBookName === 'function')
        ? cleanBookName
        : (s => String(s || '').replace(/[📂📁]/g, '').trim());

    let targetBook = window.customBooks.find(b =>
        b && !b.isCloud && (
            b.id === LOCAL_DUEL_MISTAKES_BOOK_ID ||
            cleanNameFn(b.rawName || b.name) === LOCAL_DUEL_MISTAKES_BOOK_NAME
        )
    );

    const isElectron = (typeof ElectronManager !== 'undefined' && ElectronManager && typeof ElectronManager.isAvailable === 'function' && ElectronManager.isAvailable());

    if (!targetBook) {
        targetBook = {
            id: LOCAL_DUEL_MISTAKES_BOOK_ID,
            name: LOCAL_DUEL_MISTAKES_BOOK_NAME,
            rawName: LOCAL_DUEL_MISTAKES_BOOK_NAME,
            category: '未分类',
            count: 0,
            words: [],
            folderId: null,
            isCloud: false,
            isDiskBook: isElectron,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        window.customBooks.push(targetBook);
    }

    if (!Array.isArray(targetBook.words)) targetBook.words = [];

    const existingMap = new Map();
    targetBook.words.forEach((w, idx) => {
        if (w && (w.word || w.name)) {
            existingMap.set(String(w.word || w.name).trim().toLowerCase(), idx);
        }
    });

    let addedCount = 0;
    const seenBatch = new Set();
    safeItems.forEach(q => {
        const wordStr = String(q.word || '').trim();
        if (!wordStr) return;
        const key = wordStr.toLowerCase();
        if (seenBatch.has(key)) return;
        seenBatch.add(key);

        const meaningStr = String(
            q.meaning ||
            (Array.isArray(q.mistakeMeanings) && q.mistakeMeanings[0]) ||
            (q.options && q.options[q.correctIdx] ? (q.options[q.correctIdx].meaning || q.options[q.correctIdx].rawMeaning) : '') ||
            ''
        ).trim();
        const phoneStr = String(q.phone || q.pinyin || '').trim();

        if (existingMap.has(key)) {
            const idx = existingMap.get(key);
            const ex = targetBook.words[idx];
            if (ex && meaningStr && !ex.meaning) {
                ex.meaning = meaningStr;
                ex.trans = [meaningStr];
            }
            if (ex && phoneStr && !ex.phone) {
                ex.phone = phoneStr;
            }
        } else {
            const entry = {
                word: wordStr,
                phone: phoneStr,
                meaning: meaningStr || '暂无释义',
                trans: [meaningStr || '暂无释义'],
                bookName: LOCAL_DUEL_MISTAKES_BOOK_NAME,
                bookId: targetBook.id
            };
            if (q.isShiCi) {
                entry.isShiCi = true;
                entry.pinyin = q.pinyin || phoneStr;
                if (q.sentence) entry.sentence = q.sentence;
                if (q.source) entry.source = q.source;
            }
            targetBook.words.push(entry);
            existingMap.set(key, targetBook.words.length - 1);
            addedCount++;
        }
    });

    targetBook.count = targetBook.words.length;
    targetBook.updatedAt = Date.now();

    try {
        if (typeof VocabOfflineDB !== 'undefined' && typeof VocabOfflineDB.saveBook === 'function') {
            await VocabOfflineDB.saveBook(targetBook);
        }
    } catch (e) {
        console.warn('[LocalDuel] saveBook to IDB error:', e);
    }

    try {
        if (typeof BookManager !== 'undefined' && BookManager) {
            if (BookManager.bookCache) {
                BookManager.bookCache[targetBook.id] = targetBook.words;
            }
            if (typeof BookManager.mergeCustomBooks === 'function') {
                BookManager.mergeCustomBooks();
            }
        }
    } catch (e) { }

    if (isElectron && typeof ElectronManager.saveBookToDisk === 'function') {
        try {
            const cat = (targetBook.category && targetBook.category !== '未分类') ? targetBook.category : '';
            const res = await ElectronManager.saveBookToDisk(LOCAL_DUEL_MISTAKES_BOOK_NAME, JSON.stringify(targetBook.words, null, 2), 'local', cat);
            if (res && res.success && res.filePath) {
                targetBook.path = res.filePath;
                targetBook.isDiskBook = true;
            }
        } catch (e) {
            console.warn('[LocalDuel] saveBookToDisk error:', e);
        }
    }

    return { saved: true, addedCount, totalCount: targetBook.words.length, bookId: targetBook.id };
}

function renderLocalDuelPlayerMistakeRowsHtml(mistakeItems) {
    const safeList = Array.isArray(mistakeItems) ? mistakeItems : [];
    if (safeList.length === 0) {
        return `
            <div class="local-duel-empty-mistakes">
                <span class="material-symbols-rounded" style="font-size:20px; color:#16a34a;">verified</span>
                <span>本局零失误，表现太棒了！</span>
            </div>
        `;
    }

    return safeList.map((q, idx) => {
        const word = q.word || '';
        const phone = q.phone || q.pinyin || '';
        const isShiCi = Boolean(q.isShiCi);
        const lines = (typeof formatSettlementMeaningsLines === 'function')
            ? formatSettlementMeaningsLines(q)
            : [q.meaning || '暂无释义'];

        const fullEntry = (typeof findWordEntryForDrawer === 'function')
            ? findWordEntryForDrawer(word, isShiCi)
            : null;
        const fallbackSenses = q.senses || q.allSenses || (q.sense ? [q.sense] : undefined);
        const wordObj = fullEntry
            ? { ...q, ...fullEntry, phone: fullEntry.phone || phone, pinyin: fullEntry.pinyin || phone }
            : { ...q, word, phone, pinyin: phone, senses: fallbackSenses, meaning: q.meaning || lines.join('；') };

        const isPhraseItem = Boolean(q.isPhrase || (Array.isArray(q.wrongPhraseAttempts) && q.wrongPhraseAttempts.length > 0));
        const targetMistakeMeaning = !isPhraseItem
            ? (Array.isArray(q.mistakeMeanings) && q.mistakeMeanings.length > 0
                ? q.mistakeMeanings
                : (q.meaning || lines.join('；')))
            : null;

        const detail = (typeof buildUnifiedWordDetailData === 'function')
            ? buildUnifiedWordDetailData(wordObj, isShiCi, targetMistakeMeaning)
            : {
                phoneDisplay: phone,
                meaningsHtml: lines.map(line => `<div class="bc-meaning-row ${!isPhraseItem ? 'mistake-highlight' : ''}"><span class="bc-meaning-text">${escapeHtml(line)}</span></div>`).join(''),
                extraDrawerHtml: ''
            };

        const wrongAttempts = isPhraseItem && Array.isArray(q.wrongPhraseAttempts) ? q.wrongPhraseAttempts : [];
        const phraseWrongAttemptsHtml = wrongAttempts.length > 0
            ? `
                <div class="settlement-phrase-attempts">
                    <div class="settlement-phrase-attempts-title">
                        <span class="material-symbols-rounded" style="font-size:15px;">history</span>
                        <span>错误尝试记录（${wrongAttempts.length}次）</span>
                    </div>
                    <div class="settlement-phrase-attempts-list">
                        ${wrongAttempts.map((att, aIdx) => {
                            const tokens = Array.isArray(att?.tokens) ? att.tokens : [];
                            const wrongSet = new Set(Array.isArray(att?.wrongSlotIndices) ? att.wrongSlotIndices : []);
                            const fixedMask = Array.isArray(att?.fixedMask) ? att.fixedMask : [];
                            return `
                                <div class="settlement-phrase-attempt-row">
                                    <span class="settlement-phrase-attempt-idx">#${aIdx + 1}</span>
                                    <div class="settlement-phrase-attempt-tokens">
                                        ${tokens.map((tok, tIdx) => {
                                            const isWrongTok = wrongSet.has(tIdx);
                                            const isFixedTok = Boolean(fixedMask[tIdx]);
                                            const tokCls = isWrongTok ? 'is-wrong' : (isFixedTok ? 'is-fixed' : 'is-correct');
                                            return `<span class="settlement-phrase-token ${tokCls}">${escapeHtml(tok || '___')}</span>`;
                                        }).join('')}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `
            : '';

        const isLast = (idx === safeList.length - 1);
        return `
            <div class="bc-unified-item settlement-minimal-row expanded ${isLast ? 'is-last-visible' : ''}" onclick="if (typeof toggleSettlementRowExpand === 'function') toggleSettlementRowExpand(this, event)" data-mistake="1">
                <div class="bc-item-header">
                    <div class="bc-item-title-meta">
                        <span class="bc-headword settlement-summary-word is-mistake">${escapeHtml(word)}</span>
                        ${detail.phoneDisplay ? `<span class="bc-phone">${escapeHtml(detail.phoneDisplay)}</span>` : ''}
                        ${q.skipped ? `<span class="settlement-word-status-tag">已跳过</span>` : ''}
                    </div>
                    <div class="bc-item-actions" onclick="event.stopPropagation()">
                        <button type="button" class="btn-circle-icon-action" data-word="${escapeHtml(word)}" onclick="if (typeof jumpToSearch === 'function') jumpToSearch(this.dataset.word);" title="查词" aria-label="查词">
                            <span class="material-symbols-rounded">search</span>
                        </button>
                        <button type="button" class="btn-circle-icon-action" data-word="${escapeHtml(word)}" onclick="if (typeof playWordAudio === 'function') playWordAudio(this.dataset.word);" title="发音" aria-label="发音">
                            <span class="material-symbols-rounded">volume_up</span>
                        </button>
                    </div>
                </div>
                <div class="bc-item-drawer" style="display:block;">
                    <div class="bc-meanings-group">
                        ${detail.meaningsHtml}
                    </div>
                    ${phraseWrongAttemptsHtml}
                    ${detail.extraDrawerHtml || ''}
                </div>
            </div>
        `;
    }).join('');
}

function openLocalDuelMistakesBook() {
    const cleanNameFn = (typeof cleanBookName === 'function')
        ? cleanBookName
        : (s => String(s || '').replace(/[📂📁]/g, '').trim());
    const targetBook = (window.customBooks || []).find(b =>
        b && !b.isCloud && (
            b.id === LOCAL_DUEL_MISTAKES_BOOK_ID ||
            cleanNameFn(b.rawName || b.name) === LOCAL_DUEL_MISTAKES_BOOK_NAME
        )
    );
    if (!targetBook) {
        if (typeof showToast === 'function') showToast(`未找到自建词书《${LOCAL_DUEL_MISTAKES_BOOK_NAME}》`);
        return;
    }
    if (typeof openBookContentPage === 'function') {
        openBookContentPage(targetBook.id);
    } else if (typeof viewBookWordsInSettings === 'function') {
        switchView('view-settings');
        setTimeout(() => viewBookWordsInSettings(targetBook.id), 80);
    }
}
window.openLocalDuelMistakesBook = openLocalDuelMistakesBook;

function endLocalDuel(winner, detailText) {
    localDuelState.active = false;
    if (localDuelState.clockTimer) clearInterval(localDuelState.clockTimer);
    if (localDuelState.p1.freezeTimer) clearTimeout(localDuelState.p1.freezeTimer);
    if (localDuelState.p1.freezeTick) clearInterval(localDuelState.p1.freezeTick);
    if (localDuelState.p2.freezeTimer) clearTimeout(localDuelState.p2.freezeTimer);
    if (localDuelState.p2.freezeTick) clearInterval(localDuelState.p2.freezeTick);

    const p1Name = (localDuelState.p1 && localDuelState.p1.name) || '红方';
    const p2Name = (localDuelState.p2 && localDuelState.p2.name) || '蓝方';

    let title = '对决结束';
    let icon = '🏆';
    if (winner === 'p1') {
        title = `🔴 ${p1Name} 获胜！`;
        spawnParticles(window.innerWidth * 0.25, window.innerHeight * 0.5, '#B3261E');
    } else if (winner === 'p2') {
        title = `🔵 ${p2Name} 获胜！`;
        spawnParticles(window.innerWidth * 0.75, window.innerHeight * 0.5, '#006874');
    } else {
        title = '🤝 握手言和，双方平局！';
        icon = '⚖️';
    }

    const p1Final = localDuelState.p1 ? localDuelState.p1.score : 0;
    const p2Final = localDuelState.p2 ? localDuelState.p2.score : 0;

    const isOnlineNoSave = Boolean(localDuelState.isOnlineNoSave || isLocalDuelOnlineMode());
    const isRanked = !isOnlineNoSave && (localDuelConfig.matchType === 'ranked');
    let rankOutcomeP1 = null;
    let rankOutcomeP2 = null;

    if (isRanked && typeof LevelManager !== 'undefined') {
        const p1Data = LevelManager.getUserRankData(p1Name);
        const p2Data = LevelManager.getUserRankData(p2Name);

        const p1Win = (winner === 'p1');
        const isDraw = (winner !== 'p1' && winner !== 'p2');

        const localSelectedBooks = (typeof localDuelConfig !== 'undefined' && Array.isArray(localDuelConfig.selectedBooks))
            ? localDuelConfig.selectedBooks
            : [];
        if (typeof LevelManager.calculateMatchResult === 'function') {
            rankOutcomeP1 = LevelManager.calculateMatchResult({
                isRanked: true,
                isAi: false,
                playerWin: p1Win,
                isDraw: isDraw,
                userRank: p1Data.rank,
                userRating: p1Data.rating,
                oppoRank: p2Data.rank,
                oppoRating: p2Data.rating,
                username: p1Name,
                selectedBooks: localSelectedBooks
            });
            rankOutcomeP2 = LevelManager.calculateMatchResult({
                isRanked: true,
                isAi: false,
                playerWin: !p1Win && !isDraw,
                isDraw: isDraw,
                userRank: p2Data.rank,
                userRating: p2Data.rating,
                oppoRank: p1Data.rank,
                oppoRating: p1Data.rating,
                username: p2Name,
                selectedBooks: localSelectedBooks
            });
        }

        if (p1Name && !LevelManager.isGuestUser(p1Name) && rankOutcomeP1) {
            LevelManager.applyMatchResult(p1Name, rankOutcomeP1);
        }
        if (p2Name && !LevelManager.isGuestUser(p2Name) && rankOutcomeP2) {
            LevelManager.applyMatchResult(p2Name, rankOutcomeP2);
        }
    }

    const p1MistakeItems = (localDuelState.p1 && Array.isArray(localDuelState.p1.mistakeItems))
        ? localDuelState.p1.mistakeItems
        : [];
    const p2MistakeItems = (localDuelState.p2 && Array.isArray(localDuelState.p2.mistakeItems))
        ? localDuelState.p2.mistakeItems
        : [];
    const combinedMistakeItems = [...p1MistakeItems, ...p2MistakeItems];
    const uniqueCombinedCount = new Set(combinedMistakeItems.map(it => String(it?.word || '').trim().toLowerCase()).filter(Boolean)).size;

    // 自动将双方错题添加至自建词书《同屏对决错题》
    if (uniqueCombinedCount > 0) {
        saveLocalDuelMistakesToCustomBook(combinedMistakeItems).then(res => {
            const bannerText = document.getElementById('local-duel-mistakes-book-status');
            if (bannerText && res && res.saved) {
                bannerText.textContent = res.addedCount > 0
                    ? `已自动将本局 ${uniqueCombinedCount} 个错题（新增 ${res.addedCount} 个）加入自建词书《${LOCAL_DUEL_MISTAKES_BOOK_NAME}》（共 ${res.totalCount} 词）`
                    : `本局 ${uniqueCombinedCount} 个错题均已收录在自建词书《${LOCAL_DUEL_MISTAKES_BOOK_NAME}》（共 ${res.totalCount} 词）`;
            }
        }).catch(() => {});
    }

    const savedBookBannerHtml = uniqueCombinedCount > 0
        ? `
            <div class="local-duel-mistakes-book-banner">
                <div class="local-duel-mistakes-book-info">
                    <span class="material-symbols-rounded" style="font-size:18px; color:var(--md-sys-color-primary); flex-shrink:0;">bookmark_added</span>
                    <span id="local-duel-mistakes-book-status">正在将本局 ${uniqueCombinedCount} 个错题加入自建词书《${LOCAL_DUEL_MISTAKES_BOOK_NAME}》...</span>
                </div>
                <button type="button" class="btn btn-tonal btn-sm" onclick="openLocalDuelMistakesBook()" style="flex-shrink:0; height:32px; padding:0 12px;">
                    <span class="material-symbols-rounded" style="font-size:16px;">menu_book</span>
                    <span>查看词书</span>
                </button>
            </div>
        `
        : '';

    const summaryHtml = `
        <div class="settlement-summary-page">
            <div class="settlement-summary-header">
                <div class="settlement-summary-title-wrap">
                    <button type="button" class="nav-back-btn" onclick="handleResultBackToHub()" title="返回主页">
                        <span class="material-symbols-rounded">arrow_back</span>
                    </button>
                    <h3 class="settlement-summary-title">同屏对决小结</h3>
                </div>
            </div>
            <div class="settlement-top-extra-block">
                <p style="font-size:1.15rem; font-weight:700; margin:10px 0; text-align:center;">${detailText || ''}</p>
                <div style="display:flex; justify-content:center; gap:24px; font-size:1.25rem; font-weight:800; margin:16px 0; text-align:center;">
                    <span style="color:var(--p1-sys-color);">🔴 ${escapeHtml(p1Name)}: ${p1Final} 题</span>
                    <span style="color:var(--md-sys-color-outline);">VS</span>
                    <span style="color:var(--p2-sys-color);">🔵 ${escapeHtml(p2Name)}: ${p2Final} 题</span>
                </div>
                ${savedBookBannerHtml}
            </div>

            <div class="local-duel-mistakes-grid">
                <div class="local-duel-player-mistakes-section is-p1">
                    <div class="local-duel-player-mistakes-header">
                        <span class="local-duel-player-mistakes-title" style="color:var(--p1-sys-color);">🔴 ${escapeHtml(p1Name)} 的错题</span>
                        <span class="local-duel-player-mistakes-count">${p1MistakeItems.length} 题</span>
                    </div>
                    <div class="book-content-unified-wrapper">
                        <div class="book-content-unified-card settlement-summary-list">
                            ${renderLocalDuelPlayerMistakeRowsHtml(p1MistakeItems)}
                        </div>
                    </div>
                </div>

                <div class="local-duel-player-mistakes-section is-p2">
                    <div class="local-duel-player-mistakes-header">
                        <span class="local-duel-player-mistakes-title" style="color:var(--p2-sys-color);">🔵 ${escapeHtml(p2Name)} 的错题</span>
                        <span class="local-duel-player-mistakes-count">${p2MistakeItems.length} 题</span>
                    </div>
                    <div class="book-content-unified-wrapper">
                        <div class="book-content-unified-card settlement-summary-list">
                            ${renderLocalDuelPlayerMistakeRowsHtml(p2MistakeItems)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('result-icon').innerText = icon;
    document.getElementById('result-message').innerText = title;
    document.getElementById('result-details').innerHTML = summaryHtml;

    const viewResultEl = document.getElementById('view-result');
    if (viewResultEl) {
        viewResultEl.classList.toggle('is-study-summary-mode', true);
    }
    const resultCard = document.querySelector('#view-result .card');
    if (resultCard) {
        resultCard.style.maxWidth = '860px';
    }

    const btnBack = document.getElementById('btn-back-room');
    if (btnBack) {
        btnBack.innerHTML = `
                <span class="material-symbols-rounded" style="font-size:20px;">replay</span>
                <span class="btn-label-text">再战一局</span>
            `;
        btnBack.onclick = () => { startLocalDuel(); };
    }

    switchView('view-result');
}

function restartLocalDuel() {
    if (confirm('确认重新开始本局对决吗？比分将清零。')) {
        startLocalDuel();
    }
}

function confirmExitLocalDuel() {
    localDuelState.active = false;
    if (localDuelState.clockTimer) clearInterval(localDuelState.clockTimer);
    if (localDuelState.p1.freezeTimer) clearTimeout(localDuelState.p1.freezeTimer);
    if (localDuelState.p1.freezeTick) clearInterval(localDuelState.p1.freezeTick);
    if (localDuelState.p2.freezeTimer) clearTimeout(localDuelState.p2.freezeTimer);
    if (localDuelState.p2.freezeTick) clearInterval(localDuelState.p2.freezeTick);
    const target = (window.previousView && window.previousView !== 'view-local-duel') ? window.previousView : 'view-hub';
    switchView(target, { direction: 'back' });
}

