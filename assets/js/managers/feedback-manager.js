/**
 * 用户意见反馈与词条报错管理器 (FeedbackManager)
 * Module: assets/js/managers/feedback-manager.js
 *
 * 功能：
 * 1. 接入全站统一 Supabase 反馈表 (public.user_feedback, project = 'recite_words')
 * 2. 支持多类型反馈（Bug 故障 / 词条报错 / 功能改进 / 界面交互 / 其他意见）
 * 3. 支持背单词 / 默写 / 背实词卡片工具栏一键“词条报错”，自动附带词条与词书上下文
 * 4. 已登录用户可实时查询本人反馈的处理状态、官方回复与谢礼邮件发放状态
 * 5. 遵循现代无障碍表单规范：原生 <dialog> + :user-invalid + aria-invalid / aria-describedby 同步
 */
(function (window) {
    'use strict';

    const PROJECT_ID = 'recite_words';

    const CATEGORY_LABELS = {
        bug: 'Bug 故障',
        lexicon: '词条报错',
        feature: '功能改进',
        ui: '界面交互',
        other: '其他意见'
    };

    const STATUS_LABELS = {
        pending: { text: '待处理', cls: 'is-pending' },
        replied: { text: '已回复', cls: 'is-replied' },
        resolved: { text: '已解决', cls: 'is-resolved' },
        ignored: { text: '已归档', cls: 'is-ignored' }
    };

    const ENTRY_QUICK_TAGS = [
        '释义有误',
        '词性标注有误',
        '单词拼写/音标有误',
        '发音有误',
        '选择题选项异常'
    ];

    function safeEscape(str) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    const FeedbackManager = {
        _initialized: false,
        _isSubmitting: false,
        _entryContext: null,
        _dirtyFields: new WeakSet(),
        _announcer: null,
        _announceTimer: null,

        isAvailable() {
            if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
            if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) return false;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
            return typeof sbClient !== 'undefined' && sbClient && typeof sbClient.rpc === 'function';
        },

        getCurrentUserInfo() {
            const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
                ? currentUserProfile
                : (window.currentUserProfile || null);

            if (profile && profile.isLoggedIn && profile.username && !String(profile.username).startsWith('游客')) {
                const rawType = String(profile.type || '').toLowerCase();
                if (rawType === 'local') {
                    return { isOnlineUser: false, username: '', authType: 'guest' };
                }
                return {
                    isOnlineUser: true,
                    username: String(profile.username).trim(),
                    authType: rawType === 'bilibili' ? 'bilibili' : 'recite'
                };
            }
            if (typeof currentUser !== 'undefined' && currentUser && !String(currentUser).startsWith('游客')) {
                const isLocal = (typeof getLocalAccounts === 'function')
                    && getLocalAccounts().some(a => a && a.username === currentUser);
                if (!isLocal) {
                    return {
                        isOnlineUser: true,
                        username: String(currentUser).trim(),
                        authType: 'recite'
                    };
                }
            }
            return { isOnlineUser: false, username: '', authType: 'guest' };
        },

        _ensureAnnouncer() {
            if (this._announcer && document.body.contains(this._announcer)) return this._announcer;
            const el = document.createElement('div');
            el.setAttribute('aria-live', 'polite');
            el.className = 'visually-hidden';
            document.body.appendChild(el);
            this._announcer = el;
            return el;
        },

        _announce(msg) {
            if (!msg) return;
            const announcer = this._ensureAnnouncer();
            clearTimeout(this._announceTimer);
            announcer.textContent = '';
            this._announceTimer = setTimeout(() => {
                announcer.textContent = msg;
            }, 180);
        },

        _linkError(field, shown) {
            if (!field || !field.dataset || !field.dataset.error) return;
            const errorId = field.dataset.error;
            const ids = (field.getAttribute('aria-describedby') || '')
                .split(/\s+/)
                .filter(id => id && id !== errorId);
            if (shown) ids.push(errorId);
            if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
            else field.removeAttribute('aria-describedby');
        },

        _syncFieldAria(field, { forceShow = false, announce = false } = {}) {
            if (!field) return false;
            const trimmedLen = String(field.value || '').trim().length;
            const minLen = parseInt(field.getAttribute('minlength') || '0', 10) || 0;
            const isRequired = field.hasAttribute('required');
            const isActuallyInvalid = (isRequired && trimmedLen === 0) || (minLen > 0 && trimmedLen < minLen);
            const matchesNative = (typeof field.matches === 'function') && (() => {
                try { return field.matches(':user-invalid'); } catch (_) { return false; }
            })();
            const shouldFlag = forceShow ? isActuallyInvalid : (isActuallyInvalid && (matchesNative || this._dirtyFields.has(field)));

            field.setAttribute('aria-invalid', shouldFlag ? 'true' : 'false');
            field.classList.toggle('user-invalid-fallback', shouldFlag);
            this._linkError(field, shouldFlag);

            if (shouldFlag && announce && field.dataset && field.dataset.error) {
                const errEl = document.getElementById(field.dataset.error);
                if (errEl) this._announce(errEl.textContent.trim());
            }
            return !isActuallyInvalid;
        },

        _updateCharCounter() {
            const ta = document.getElementById('recite-feedback-content');
            const counter = document.getElementById('recite-feedback-char-count');
            if (ta && counter) {
                counter.textContent = `${ta.value.length} / ${ta.maxLength || 1000}`;
            }
        },

        _setStatusMessage(type, text) {
            const box = document.getElementById('recite-feedback-status-msg');
            if (!box) return;
            if (!text) {
                box.hidden = true;
                box.textContent = '';
                box.className = 'recite-feedback-status-msg';
                return;
            }
            box.hidden = false;
            box.className = `recite-feedback-status-msg is-${type}`;
            box.textContent = text;
        },

        _renderEntryContextBanner() {
            const box = document.getElementById('recite-feedback-entry-context');
            if (!box) return;
            const ctx = this._entryContext;
            if (!ctx || !ctx.word) {
                box.hidden = true;
                box.innerHTML = '';
                return;
            }
            const bookText = ctx.bookName ? `<span class="recite-fb-entry-book">${safeEscape(ctx.bookName)}</span>` : '';
            const phoneText = ctx.phone ? `<span class="recite-fb-entry-phone">${safeEscape(ctx.phone)}</span>` : '';
            const meaningText = ctx.meaning ? `<div class="recite-fb-entry-meaning">${safeEscape(ctx.meaning)}</div>` : '';
            const quickTagsHtml = ENTRY_QUICK_TAGS.map(tag => `
                <button type="button" class="recite-fb-quick-tag" data-quick-tag="${safeEscape(tag)}">${safeEscape(tag)}</button>
            `).join('');

            box.hidden = false;
            box.innerHTML = `
                <div class="recite-fb-entry-head">
                    <div class="recite-fb-entry-title">
                        <span class="material-symbols-rounded" aria-hidden="true" style="font-size:17px;">flag</span>
                        <strong>${safeEscape(ctx.word)}</strong>
                        ${phoneText}
                        ${bookText}
                    </div>
                    <button type="button" class="recite-fb-entry-clear" id="btn-recite-fb-clear-entry" title="移除词条关联" aria-label="移除词条关联">
                        <span class="material-symbols-rounded" aria-hidden="true" style="font-size:16px;">close</span>
                    </button>
                </div>
                ${meaningText}
                <div class="recite-fb-quick-tags" aria-label="常见词条问题快捷标签">
                    ${quickTagsHtml}
                </div>
            `;

            const clearBtn = document.getElementById('btn-recite-fb-clear-entry');
            if (clearBtn) {
                clearBtn.addEventListener('click', () => {
                    this._entryContext = null;
                    this._renderEntryContextBanner();
                });
            }
            box.querySelectorAll('.recite-fb-quick-tag').forEach(btn => {
                btn.addEventListener('click', () => {
                    const tag = btn.getAttribute('data-quick-tag') || '';
                    const ta = document.getElementById('recite-feedback-content');
                    if (!ta || !tag) return;
                    const cur = ta.value.trim();
                    const prefix = `【${tag}】`;
                    if (!cur.includes(prefix)) {
                        ta.value = cur ? `${cur}\n${prefix}` : `${prefix} `;
                    }
                    ta.focus();
                    this._updateCharCounter();
                    this._syncFieldAria(ta);
                });
            });
        },

        _bindEvents() {
            if (this._initialized) return;
            const dialog = document.getElementById('dialog-recite-feedback');
            const form = document.getElementById('form-recite-feedback');
            const ta = document.getElementById('recite-feedback-content');
            const refreshBtn = document.getElementById('btn-recite-feedback-refresh-history');
            if (!dialog || !form) return;

            this._initialized = true;

            // Light-dismiss backdrop click fallback (for browsers without closedby="any")
            dialog.addEventListener('click', (e) => {
                if (e.target === dialog) {
                    this.close();
                }
            });

            if (ta) {
                ta.addEventListener('input', () => {
                    this._updateCharCounter();
                    if (ta.getAttribute('aria-invalid') === 'true') {
                        this._syncFieldAria(ta);
                    }
                });
                ta.addEventListener('blur', () => {
                    if (ta.value.length > 0 || this._dirtyFields.has(ta)) {
                        this._dirtyFields.add(ta);
                        this._syncFieldAria(ta, { announce: true });
                    }
                });
                ta.addEventListener('keydown', (e) => {
                    if (e.isComposing) return;
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        if (typeof form.requestSubmit === 'function') {
                            form.requestSubmit();
                        } else {
                            form.dispatchEvent(new Event('submit', { cancelable: true }));
                        }
                    }
                });
            }

            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.submit();
            });

            if (refreshBtn) {
                refreshBtn.addEventListener('click', () => {
                    this.loadHistory();
                });
            }
        },

        open(options = {}) {
            this._bindEvents();
            const dialog = document.getElementById('dialog-recite-feedback');
            if (!dialog) return;

            const category = options.category && CATEGORY_LABELS[options.category] ? options.category : 'bug';
            this._entryContext = options.entryContext && options.entryContext.word ? { ...options.entryContext } : null;

            // 选中对应问题类型
            const radios = dialog.querySelectorAll('input[name="recite_feedback_category"]');
            radios.forEach(r => {
                r.checked = (r.value === category);
            });

            // 绑定账号信息
            const user = this.getCurrentUserInfo();
            const userInput = document.getElementById('recite-feedback-username');
            const userHint = document.getElementById('recite-feedback-username-hint');
            if (userInput) {
                if (user.isOnlineUser) {
                    userInput.value = user.username;
                    userInput.readOnly = true;
                    if (userHint) userHint.textContent = `已自动绑定「${user.username}」，官方回复与奖励将发至站内邮箱`;
                } else {
                    userInput.readOnly = false;
                    if (userInput.value && userInput.dataset.boundUser === '1') {
                        userInput.value = '';
                    }
                    if (userHint) userHint.textContent = '选填，填写词迹云端用户名后可接收站内邮箱回复与奖励';
                }
                userInput.dataset.boundUser = user.isOnlineUser ? '1' : '0';
            }

            // 重置内容校验状态（不清空尚未提交的草稿，除非明确要求清空）
            const ta = document.getElementById('recite-feedback-content');
            if (ta) {
                if (options.clearContent) ta.value = '';
                this._dirtyFields.delete(ta);
                ta.classList.remove('user-invalid-fallback');
                ta.setAttribute('aria-invalid', 'false');
                this._linkError(ta, false);
                ta.placeholder = category === 'lexicon'
                    ? '请简要说明该词条的问题（例如释义、词性、拼写或选项错误）…'
                    : '请详细描述您遇到的问题或改进建议…';
            }
            this._updateCharCounter();
            this._setStatusMessage('', '');
            this._renderEntryContextBanner();

            if (!this.isAvailable()) {
                this._setStatusMessage('error', '当前处于离线模式或无网络连接，暂无法提交云端反馈。');
            }

            if (typeof dialog.showModal === 'function') {
                if (!dialog.open) dialog.showModal();
            } else {
                dialog.setAttribute('open', '');
            }

            if (ta) {
                setTimeout(() => {
                    try { ta.focus(); } catch (_) { }
                }, 40);
            }

            this.loadHistory();
        },

        close() {
            const dialog = document.getElementById('dialog-recite-feedback');
            if (!dialog) return;
            if (typeof dialog.close === 'function') {
                if (dialog.open) dialog.close();
            } else {
                dialog.removeAttribute('open');
            }
        },

        _buildContextMeta() {
            const attachEl = document.getElementById('recite-feedback-attach-context');
            const attach = !attachEl || attachEl.checked;
            const meta = {};
            if (this._entryContext && this._entryContext.word) {
                meta.reported_entry = { ...this._entryContext };
            }
            if (attach) {
                meta.app_version = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '';
                meta.current_view = (typeof currentView !== 'undefined') ? currentView : '';
                meta.platform = (typeof navigator !== 'undefined' && navigator.platform) ? navigator.platform : '';
                meta.viewport = (typeof window !== 'undefined') ? `${window.innerWidth}x${window.innerHeight}` : '';
                meta.selected_books = (typeof singleSelectedBookIds !== 'undefined' && Array.isArray(singleSelectedBookIds))
                    ? singleSelectedBookIds.slice(0, 10)
                    : [];
            }
            return meta;
        },

        async _checkToySafetyIfAvailable(text) {
            if (typeof window.checkToyInputSafety === 'function') {
                const res = await window.checkToyInputSafety(text, {
                    scene: 'feedback',
                    silent: true,
                    rejectedMessage: '提交内容包含不适宜内容，请修改后重试'
                });
                if (!res.passed) {
                    return { passed: false, message: res.message || '内容安全检测未通过，请修改或稍后再试' };
                }
            }
            return { passed: true };
        },

        async submit() {
            if (this._isSubmitting) return;
            const ta = document.getElementById('recite-feedback-content');
            const userInput = document.getElementById('recite-feedback-username');
            const submitBtn = document.getElementById('btn-recite-feedback-submit');
            const selectedRadio = document.querySelector('input[name="recite_feedback_category"]:checked');

            const category = selectedRadio ? selectedRadio.value : 'other';
            const rawContent = ta ? ta.value.trim() : '';

            if (ta) {
                this._dirtyFields.add(ta);
                const valid = this._syncFieldAria(ta, { forceShow: true, announce: true });
                if (!valid) {
                    ta.focus();
                    return;
                }
            }

            if (!this.isAvailable()) {
                this._setStatusMessage('error', '当前处于离线模式或无网络连接，请联网后重试。');
                return;
            }

            const user = this.getCurrentUserInfo();
            const manualUser = userInput ? userInput.value.trim() : '';
            const effectiveUsername = user.isOnlineUser ? user.username : (manualUser || '游客');
            const authType = user.isOnlineUser ? user.authType : 'guest';

            let finalContent = rawContent;
            if (this._entryContext && this._entryContext.word) {
                const w = String(this._entryContext.word).trim();
                const bookTag = this._entryContext.bookName ? `（${this._entryContext.bookName}）` : '';
                if (w && !finalContent.toLowerCase().includes(w.toLowerCase())) {
                    finalContent = `[词条：${w}${bookTag}] ${finalContent}`;
                }
            }

            const safetyText = (!user.isOnlineUser && manualUser) ? `${manualUser}\n${finalContent}` : finalContent;
            const safety = await this._checkToySafetyIfAvailable(safetyText);
            if (!safety.passed) {
                this._setStatusMessage('error', safety.message);
                return;
            }

            this._isSubmitting = true;
            const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span class="material-symbols-rounded" style="font-size:18px; animation:spin 1s linear infinite;">sync</span><span>提交中...</span>';
            }
            this._setStatusMessage('', '');

            try {
                const { data, error } = await sbClient.rpc('submit_user_feedback', {
                    p_project: PROJECT_ID,
                    p_category: category,
                    p_content: finalContent,
                    p_username: effectiveUsername,
                    p_session_token: null,
                    p_auth_type: authType,
                    p_context_meta: this._buildContextMeta()
                });

                if (error) {
                    throw new Error(error.message || '提交失败，请稍后重试');
                }

                if (data && data.status === 'ok') {
                    this._setStatusMessage('success', data.message || '反馈已提交成功！感谢您的建议，处理完成后将通过站内邮箱回复。');
                    if (ta) {
                        ta.value = '';
                        this._dirtyFields.delete(ta);
                        ta.classList.remove('user-invalid-fallback');
                        ta.setAttribute('aria-invalid', 'false');
                        this._linkError(ta, false);
                    }
                    this._entryContext = null;
                    this._renderEntryContextBanner();
                    this._updateCharCounter();
                    if (typeof showToast === 'function') {
                        showToast('反馈已提交，感谢您的支持！');
                    }
                    this.loadHistory();
                } else {
                    const msg = (data && data.message) ? data.message : '提交失败，请检查内容后重试';
                    this._setStatusMessage('error', msg);
                }
            } catch (err) {
                console.warn('[FeedbackManager] submit error:', err);
                this._setStatusMessage('error', `提交失败：${err.message || '网络异常，请稍后重试'}`);
            } finally {
                this._isSubmitting = false;
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = origBtnHtml;
                }
            }
        },

        async loadHistory() {
            const sec = document.getElementById('recite-feedback-history-section');
            const listEl = document.getElementById('recite-feedback-history-list');
            if (!sec || !listEl) return;

            const user = this.getCurrentUserInfo();
            if (!user.isOnlineUser || !this.isAvailable()) {
                sec.hidden = true;
                return;
            }

            sec.hidden = false;
            listEl.innerHTML = '<div class="recite-feedback-empty">加载中...</div>';

            try {
                const { data, error } = await sbClient.rpc('get_my_user_feedback', {
                    p_session_token: null,
                    p_project: PROJECT_ID,
                    p_limit: 20,
                    p_username: user.username
                });

                if (error || !data || data.status !== 'ok' || !Array.isArray(data.list)) {
                    listEl.innerHTML = '<div class="recite-feedback-empty">暂无反馈记录</div>';
                    return;
                }

                if (data.list.length === 0) {
                    listEl.innerHTML = '<div class="recite-feedback-empty">暂无反馈记录</div>';
                    return;
                }

                listEl.innerHTML = data.list.map(row => {
                    const st = STATUS_LABELS[row.reply_status] || STATUS_LABELS.pending;
                    const catLabel = CATEGORY_LABELS[row.category] || row.category || '其他';
                    const dt = row.created_at ? new Date(row.created_at) : null;
                    const ts = dt && !Number.isNaN(dt.getTime())
                        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
                        : '';
                    const rewardBadge = row.reward_mail_sent
                        ? `<button type="button" class="recite-fb-reward-badge" onclick="FeedbackManager.close(); if(typeof openMailboxView==='function') openMailboxView();" title="前往站内邮箱查收">已发回复/谢礼邮件</button>`
                        : '';
                    return `
                        <div class="recite-fb-history-card">
                            <div class="recite-fb-history-top">
                                <span class="recite-fb-cat-badge">${safeEscape(catLabel)}</span>
                                <span class="recite-fb-status-badge ${st.cls}">${safeEscape(st.text)}</span>
                                ${rewardBadge}
                                <span class="recite-fb-time">${safeEscape(ts)}</span>
                            </div>
                            <div class="recite-fb-history-content">${safeEscape(row.content)}</div>
                            ${row.admin_reply ? `<div class="recite-fb-admin-reply"><strong>官方回复：</strong>${safeEscape(row.admin_reply)}</div>` : ''}
                        </div>
                    `;
                }).join('');
            } catch (err) {
                console.warn('[FeedbackManager] loadHistory error:', err);
                listEl.innerHTML = '<div class="recite-feedback-empty">加载记录失败，请稍后重试</div>';
            }
        },

        openCurrentSingleWordReport() {
            if (typeof singleState === 'undefined' || !singleState || !Array.isArray(singleState.pool)) {
                this.open({ category: 'lexicon' });
                return;
            }
            const q = singleState.pool[singleState.currentIdx];
            if (!q || !q.word) {
                this.open({ category: 'lexicon' });
                return;
            }
            const meaning = q.meaning || (q.options && q.options[q.correctIdx] ? q.options[q.correctIdx].meaning : '');
            this.open({
                category: 'lexicon',
                entryContext: {
                    mode: singleState.sessionName || '背单词',
                    word: q.word,
                    phone: q.phone || '',
                    meaning: meaning || '',
                    bookId: q.bookId || '',
                    bookName: q.bookName || ''
                }
            });
        },

        openCurrentDictationWordReport() {
            const q = (typeof dictationState !== 'undefined' && dictationState) ? dictationState.currentQ : null;
            if (!q || !q.word) {
                this.open({ category: 'lexicon' });
                return;
            }
            this.open({
                category: 'lexicon',
                entryContext: {
                    mode: '默写模式',
                    word: q.word,
                    phone: q.phone || '',
                    meaning: q.meaning || '',
                    bookId: q.bookId || '',
                    bookName: q.bookName || ''
                }
            });
        },

        openCurrentShiCiWordReport() {
            if (typeof shiciState === 'undefined' || !shiciState || !Array.isArray(shiciState.pool)) {
                this.open({ category: 'lexicon' });
                return;
            }
            const q = shiciState.pool[shiciState.currentIdx];
            if (!q || !q.word) {
                this.open({ category: 'lexicon' });
                return;
            }
            const meaning = q.sense
                ? `[${q.sense.part_of_speech || ''}] ${(q.sense.meaning || '').replace(/★/g, '').trim()}`
                : (q.meaning || '');
            this.open({
                category: 'lexicon',
                entryContext: {
                    mode: '背实词',
                    word: q.word,
                    phone: q.pinyin || '',
                    meaning: meaning,
                    sentence: q.sentence || '',
                    bookId: q.bookId || '',
                    bookName: q.bookName || '文言实词'
                }
            });
        }
    };

    window.FeedbackManager = FeedbackManager;
    window.openFeedbackModal = (opts) => FeedbackManager.open(opts);
    window.closeFeedbackModal = () => FeedbackManager.close();
    window.openCurrentSingleWordReport = () => FeedbackManager.openCurrentSingleWordReport();
    window.openCurrentDictationWordReport = () => FeedbackManager.openCurrentDictationWordReport();
    window.openCurrentShiCiWordReport = () => FeedbackManager.openCurrentShiCiWordReport();
})(window);
