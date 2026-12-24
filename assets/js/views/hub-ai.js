/**
 * 首页 AI 对话 / 词迹知识库 / AI 生图独立模块（Toy 打包自动剔除）
 * Module: assets/js/views/hub-ai.js
 */

/* ==========================================================================
   首页「经典 / AI模式」切换与 AI 对话工作区控制器
   ========================================================================== */
(function () {
    const HUB_AI_MODELS = [
        {
            value: 'gemini-3.5-flash-lite',
            label: 'Gemini 3.5 Flash-Lite',
            badgeLabel: 'Gemini 3.5 Flash-Lite',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'gemini-3.8-flash',
            label: 'Gemini 3.8 Flash',
            badgeLabel: 'Gemini 3.8 Flash',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'gemini-4-hydrogen',
            label: 'Gemini 4 Hydrogen',
            badgeLabel: 'Gemini 4 Hydrogen',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'gemini-helium',
            label: 'Gemini 4 Helium',
            badgeLabel: 'Gemini 4 Helium',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'gemini-4-neon',
            label: 'Gemini 4 Neon',
            badgeLabel: 'Gemini 4 Neon',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'deepseek-flash',
            label: 'DeepSeek-V4.1-Flash',
            badgeLabel: 'DeepSeek-V4.1-Flash',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'high'],
            defaultThinkingEffort: 'high',
            supportsSearch: true
        },
        {
            value: 'qwen3.8-flash',
            label: 'Qwen3.8-Flash',
            badgeLabel: 'Qwen3.8-Flash',
            free: false,
            supportsThinking: true,
            thinkingEfforts: ['low', 'medium', 'high'],
            defaultThinkingEffort: 'medium',
            supportsSearch: true
        },
        {
            value: 'glm-4.7-flash',
            label: 'GLM-4.7-Flash (免费)',
            badgeLabel: 'GLM-4.7-Flash',
            free: true,
            supportsThinking: true,
            thinkingEfforts: [],
            defaultThinkingEffort: '',
            supportsSearch: false
        }
    ];

    const HUB_AI_IMAGE_MODEL_ID = 'gemini-nano-banana-3';
    const HUB_AI_IMAGE_MODEL_LABEL = 'Nano Banana 3';
    const HUB_AI_IMAGE_CACHE_NAME = 'wordtrace-ai-images-v1';
    const HUB_AI_IMAGE_DB_NAME = 'WordTraceAiImagesDB';
    const HUB_AI_IMAGE_STORE_NAME = 'images';
    const HUB_AI_IMAGE_MAX_STORED = 80;
    const HUB_AI_IMAGE_LS_PREFIX = 'vocab_hub_ai_img_';
    const HUB_AI_IMG_PLACEHOLDER_SRC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    let hubAiImageDbPromise = null;
    let hubAiStoragePersistAsked = false;
    const HUB_AI_IMAGE_RATIOS = [
        { value: 'auto', label: '自动', desc: '模型自选' },
        { value: '1:1', label: '1:1', desc: '方图' },
        { value: '16:9', label: '16:9', desc: '横屏' },
        { value: '9:16', label: '9:16', desc: '竖屏' },
        { value: '4:3', label: '4:3', desc: '横版' },
        { value: '3:4', label: '3:4', desc: '竖版' },
        { value: '3:2', label: '3:2', desc: '摄影' },
        { value: '2:3', label: '2:3', desc: '海报' },
        { value: '4:5', label: '4:5', desc: '社媒' },
        { value: '5:4', label: '5:4', desc: '画幅' },
        { value: '21:9', label: '21:9', desc: '宽屏' }
    ];
    const HUB_AI_IMAGE_SIZES = [
        { value: '1K', label: '1K 标准', short: '1K', coins: 20 },
        { value: '2K', label: '2K 高清', short: '2K', coins: 35 },
        { value: '4K', label: '4K 超清', short: '4K', coins: 55 }
    ];
    const HUB_AI_IMAGE_OUTPUT_FORMATS = [
        { value: 'both', label: '图文' },
        { value: 'image', label: '仅图' }
    ];
    const HUB_AI_IMAGE_BACKGROUNDS = [
        { value: 'auto', label: '自动' },
        { value: 'opaque', label: '不透明' },
        { value: 'transparent', label: '透明' }
    ];
    const HUB_AI_IMAGE_THINKING_SPEC = {
        supportsThinking: true,
        thinkingEfforts: ['low', 'medium', 'high'],
        defaultThinkingEffort: 'medium'
    };

    const HUB_AI_EFFORT_META = {
        low: { short: '低', label: '低', desc: '轻量推理，响应更快' },
        medium: { short: '中', label: '中', desc: '均衡深度与速度' },
        high: { short: '高', label: '高', desc: '深度推理，适合难题' }
    };

    const HUB_AI_MAX_SYSTEM_PROMPT_CHARS = 100;

    const HUB_AI_GREETINGS = [
        '今天想聊点什么？',
        '有什么想法或问题？',
        '需要我帮什么忙？',
        '今天想学点什么？',
        '随时告诉我你想了解的内容'
    ];

    const HUB_AI_COIN_SVG = '<svg class="coin-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm.75 15.1v.9a.75.75 0 0 1-1.5 0v-.92c-1.15-.16-2.06-.78-2.42-1.7a.75.75 0 1 1 1.4-.53c.24.64.89.95 1.82.95 1.07 0 1.65-.45 1.65-1.1 0-.62-.42-.97-1.7-1.26l-.52-.12c-1.58-.36-2.46-1.08-2.46-2.4 0-1.23.85-2.16 2.23-2.43V7.5a.75.75 0 0 1 1.5 0v.9c.96.17 1.72.7 2.08 1.46a.75.75 0 1 1-1.36.64c-.25-.53-.75-.8-1.47-.8-.92 0-1.5.42-1.5 1.03 0 .58.42.9 1.66 1.18l.53.12c1.73.39 2.51 1.15 2.51 2.48 0 1.32-.93 2.3-2.45 2.59Z"/></svg>';

    let hubDisplayMode = 'classic'; // 'classic' | 'ai'
    let hubAiSelectedModel = 'glm-4.7-flash';
    let hubAiThinkingEnabled = false;
    let hubAiThinkingEffort = 'medium'; // 'low' | 'medium' | 'high'
    let hubAiSearchEnabled = false;
    let hubAiWordtraceEnabled = false;
    let hubAiImageModeEnabled = false;
    let hubAiImageRatio = 'auto';
    let hubAiImageSize = '1K';
    let hubAiImageOutputFormat = 'both';
    let hubAiImageBackground = 'auto';
    let hubAiImageWebSearch = false;
    let hubAiImageImgSearch = false;
    const hubAiImageDataUrlMap = new Map();
    let hubAiLightboxState = null;
    let hubAiLightboxBound = false;
    let hubAiMentionOpen = false;
    let hubAiMentionQuery = '';
    let hubAiMentionNode = null;
    let hubAiMentionStart = -1;
    let hubAiMentionEnd = -1;
    let hubAiMentionItems = [];
    let hubAiMentionActiveIdx = 0;
    let hubAiMentionDebounceTimer = null;
    let hubAiEditingLinkToken = null;
    let hubAiLinkEditorItems = [];
    let hubAiLinkEditorActiveIdx = 0;
    let hubAiSystemPrompt = '';
    let hubAiTempMode = false;
    let hubAiTempSession = null;
    let hubAiOpenMenu = null; // null | 'thinking' | 'model' | 'img-ratio' | 'img-size'
    let hubAiThinkingSubmenuOpen = false;
    let hubAiDrawerHideTimer = null;
    let hubAiMobileKbOpen = false;
    let hubAiLastVvH = 0;
    let hubAiLastVvT = 0;
    let hubAiVpRaf = 0;
    let hubAiSidebarCollapsed = false;
    let hubAiCurrentGreeting = HUB_AI_GREETINGS[Math.floor(Math.random() * HUB_AI_GREETINGS.length)];
    let hubAiWelcomeSeq = 1;
    let hubAiWelcomeRenderedSeq = 0;
    let hubAiWelcomeTimer = null;
    let hubAiRenamingSessionId = null;
    let hubAiEditingMsgIdx = -1;
    let hubAiActiveRevealer = null;
    let hubAiAutoFollowBottom = true;
    let hubAiThinkingAutoFollow = true;
    let hubAiUserTouchingScroll = false;
    let hubAiProgrammaticScrollTop = -1;
    let hubAiComposerCollapsed = false;
    let hubAiLastScrollTop = 0;
    let hubAiScrollUpAccum = 0;
    let hubAiComposerFocusExpandUntil = 0;
    let hubAiToolbarResizeObserver = null;
    let hubAiLoadedUserKey = '';
    let hubAiSessions = [];
    let hubAiActiveSessionId = null;
    let hubAiIsSending = false;
    let hubAiRunId = 0;
    let hubAiAbortController = null;
    let hubAiInitialized = false;
    let hubAiRulesDialogBound = false;
    let hubAiSysPromptDialogBound = false;

    const HUB_AI_MIN_COINS = 5;
    const HUB_AI_TOKENS_PER_COIN = 100;
    const HUB_AI_CONCURRENCY_MAX_RETRIES = 3;
    const HUB_AI_MAX_HISTORY_MESSAGES = 8;
    const HUB_AI_HISTORY_ASSISTANT_CAP = 600;
    const HUB_AI_MAX_CONTEXT_CHARS = 2800;

    function _prefersReducedMotion() {
        return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function _stopWelcomeTypewriter() {
        if (hubAiWelcomeTimer) {
            clearTimeout(hubAiWelcomeTimer);
            hubAiWelcomeTimer = null;
        }
    }

    function _pickNextGreeting() {
        const pool = HUB_AI_GREETINGS.filter(g => g !== hubAiCurrentGreeting);
        hubAiCurrentGreeting = pool.length > 0
            ? pool[Math.floor(Math.random() * pool.length)]
            : HUB_AI_GREETINGS[0];
        hubAiWelcomeSeq++;
    }

    function _startWelcomeTypewriter(text) {
        _stopWelcomeTypewriter();
        const textEl = document.getElementById('hub-ai-welcome-text');
        const cursorEl = document.getElementById('hub-ai-welcome-cursor');
        if (!textEl) return;
        const full = String(text || '');
        if (_prefersReducedMotion() || !full) {
            textEl.textContent = full;
            if (cursorEl) cursorEl.classList.add('is-done');
            return;
        }
        const chars = Array.from(full);
        let pos = 0;
        textEl.textContent = '';
        if (cursorEl) cursorEl.classList.remove('is-done');

        const tick = () => {
            const liveEl = document.getElementById('hub-ai-welcome-text');
            if (!liveEl) {
                hubAiWelcomeTimer = null;
                return;
            }
            pos++;
            liveEl.textContent = chars.slice(0, pos).join('');
            if (pos >= chars.length) {
                hubAiWelcomeTimer = null;
                const liveCursor = document.getElementById('hub-ai-welcome-cursor');
                if (liveCursor) liveCursor.classList.add('is-done');
                return;
            }
            const ch = chars[pos - 1];
            const pause = /[，。？！、,.?!]/.test(ch) ? 130 : 48;
            hubAiWelcomeTimer = setTimeout(tick, pause);
        };
        hubAiWelcomeTimer = setTimeout(tick, 60);
    }

    function _stopActiveRevealer() {
        if (hubAiActiveRevealer) {
            try { hubAiActiveRevealer.cancel(); } catch (e) { }
            hubAiActiveRevealer = null;
        }
    }

    function _modelSupportsThinking(modelDef) {
        if (_isToyEnv()) return false;
        return Boolean(modelDef && modelDef.supportsThinking);
    }

    function _getModelThinkingEfforts(modelDef) {
        if (!modelDef || !Array.isArray(modelDef.thinkingEfforts)) return [];
        return modelDef.thinkingEfforts;
    }

    function _resolveEffectiveThinkingEffort(modelDef, preferredEffort = hubAiThinkingEffort) {
        const supported = _getModelThinkingEfforts(modelDef);
        if (!supported.length) return '';
        if (preferredEffort && supported.includes(preferredEffort)) return preferredEffort;
        if (preferredEffort === 'medium') {
            return supported.includes('high') ? 'high' : supported[0];
        }
        return modelDef.defaultThinkingEffort || supported[0];
    }

    function _modelSupportsSearch(modelDef) {
        if (_isToyEnv()) return false;
        return Boolean(modelDef && modelDef.supportsSearch);
    }

    function _clampSystemPrompt(raw) {
        const clean = String(raw || '').replace(/\r\n/g, '\n').replace(/\n+/g, ' ').trim();
        if (!clean) return '';
        return Array.from(clean).slice(0, HUB_AI_MAX_SYSTEM_PROMPT_CHARS).join('').trim();
    }

    function _saveHubAiSystemPrompt(val) {
        hubAiSystemPrompt = _clampSystemPrompt(val);
        try {
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_system_prompt', hubAiSystemPrompt);
            }
            localStorage.setItem('vocab_hub_ai_system_prompt', hubAiSystemPrompt);
        } catch (e) { }
    }

    function _applyHubAiSidebarCollapsedUI() {
        const ws = document.getElementById('hub-ai-chat-workspace');
        const btn = document.getElementById('btn-hub-ai-sidebar-toggle');
        if (ws) ws.classList.toggle('is-sidebar-collapsed', Boolean(hubAiSidebarCollapsed));
        if (btn) {
            btn.setAttribute('aria-expanded', hubAiSidebarCollapsed ? 'false' : 'true');
            btn.setAttribute('aria-label', hubAiSidebarCollapsed ? '展开历史记录' : '收起历史记录');
            btn.setAttribute('title', hubAiSidebarCollapsed ? '展开侧边栏' : '收起侧边栏');
        }
    }

    function toggleHubAiSidebar() {
        hubAiSidebarCollapsed = !hubAiSidebarCollapsed;
        try {
            const val = hubAiSidebarCollapsed ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_sidebar_collapsed', val);
            }
            localStorage.setItem('vocab_hub_ai_sidebar_collapsed', val);
        } catch (e) { }
        _applyHubAiSidebarCollapsedUI();
    }
    window.toggleHubAiSidebar = toggleHubAiSidebar;

    function _isConcurrencyBusyResponse(resp, data) {
        if (resp && resp.aborted) return false;
        const msg = (data && typeof data.message === 'string') ? data.message : '';
        if (msg.includes('AI 服务当前并发较高，请稍后再试')) return true;
        if (resp && resp.status === 429 && data && data.status === 'ai_error') return true;
        return false;
    }

    function _sleepWithSignal(ms, signal) {
        return new Promise((resolve, reject) => {
            if (signal && signal.aborted) {
                reject(new DOMException('Aborted', 'AbortError'));
                return;
            }
            const onAbort = () => {
                clearTimeout(timer);
                reject(new DOMException('Aborted', 'AbortError'));
            };
            const timer = setTimeout(() => {
                if (signal) signal.removeEventListener('abort', onAbort);
                resolve();
            }, ms);
            if (signal) signal.addEventListener('abort', onAbort, { once: true });
        });
    }

    function _createRequestId(prefix) {
        return (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
            ? crypto.randomUUID()
            : (`${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`);
    }

    function syncHubAiViewportLock() {
        const viewHub = document.getElementById('view-hub');
        const active = Boolean(viewHub && viewHub.classList.contains('active') && viewHub.classList.contains('is-hub-ai-mode'));
        if (document.documentElement) document.documentElement.classList.toggle('hub-ai-mode-active', active);
        if (document.body) document.body.classList.toggle('hub-ai-mode-active', active);
        if (!active) {
            _resetHubAiMobileKeyboardState();
        } else {
            _syncHubAiMobileKeyboardLayout();
        }
    }
    window.syncHubAiViewportLock = syncHubAiViewportLock;

    function _resetHubAiMobileKeyboardState() {
        hubAiMobileKbOpen = false;
        hubAiLastVvH = 0;
        hubAiLastVvT = 0;
        if (hubAiVpRaf) {
            cancelAnimationFrame(hubAiVpRaf);
            hubAiVpRaf = 0;
        }
        if (document.documentElement) {
            document.documentElement.classList.remove('hub-ai-kb-open');
            document.documentElement.style.removeProperty('--hub-ai-vvh');
            document.documentElement.style.removeProperty('--hub-ai-vvt');
        }
        if (document.body) {
            document.body.classList.remove('hub-ai-kb-open');
        }
    }

    function _isHubAiInputFocused() {
        const active = document.activeElement;
        if (!active) return false;
        if (active.id === 'hub-ai-input' || active.id === 'hub-ai-link-editor-input') return true;
        if (active.classList && (active.classList.contains('hub-ai-user-edit-textarea') || active.classList.contains('hub-ai-history-rename-input'))) {
            return true;
        }
        return false;
    }

    function _scheduleHubAiMobileKeyboardLayout() {
        if (hubAiVpRaf) return;
        hubAiVpRaf = requestAnimationFrame(() => {
            hubAiVpRaf = 0;
            _syncHubAiMobileKeyboardLayout();
        });
    }

    function _syncHubAiMobileKeyboardLayout() {
        const viewHub = document.getElementById('view-hub');
        const aiActive = Boolean(viewHub && viewHub.classList.contains('active') && viewHub.classList.contains('is-hub-ai-mode'));
        if (!aiActive || window.innerWidth >= 768) {
            _resetHubAiMobileKeyboardState();
            return;
        }
        const vv = window.visualViewport;
        const innerH = window.innerHeight || document.documentElement.clientHeight || 0;
        const vvH = vv && vv.height ? Math.round(vv.height) : innerH;
        const vvT = vv && typeof vv.offsetTop === 'number' ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        const heightDiff = innerH - vvH;
        const focused = _isHubAiInputFocused();
        const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        const kbOpen = Boolean(heightDiff > 110 || (focused && isCoarse && heightDiff > 40));

        const wasKbOpen = hubAiMobileKbOpen;
        hubAiMobileKbOpen = kbOpen;
        if (document.documentElement) {
            document.documentElement.classList.toggle('hub-ai-kb-open', kbOpen);
            if (vv && vv.height && (kbOpen || Math.abs(heightDiff) > 4 || vvT > 0)) {
                if (Math.abs(vvH - hubAiLastVvH) >= 2) {
                    hubAiLastVvH = vvH;
                    document.documentElement.style.setProperty('--hub-ai-vvh', `${vvH}px`);
                }
                if (Math.abs(vvT - hubAiLastVvT) >= 2 || (vvT === 0 && hubAiLastVvT !== 0)) {
                    hubAiLastVvT = vvT;
                    document.documentElement.style.setProperty('--hub-ai-vvt', `${vvT}px`);
                }
            } else {
                hubAiLastVvH = 0;
                hubAiLastVvT = 0;
                document.documentElement.style.removeProperty('--hub-ai-vvh');
                document.documentElement.style.removeProperty('--hub-ai-vvt');
            }
        }
        if (document.body) {
            document.body.classList.toggle('hub-ai-kb-open', kbOpen);
        }
        if (kbOpen && !wasKbOpen && hubAiAutoFollowBottom) {
            requestAnimationFrame(() => _scrollMessagesToBottom({ force: false }));
        }
    }

    function _isAiSupported() {
        if (_isToyEnv()) return false;
        if (typeof isOfflineMode === 'function' && isOfflineMode()) return false;
        if (typeof isAiTranslateSupportedEnv === 'function') return isAiTranslateSupportedEnv();
        return true;
    }

    function _isToyEnv() {
        return (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled())
            || (typeof isToyEnvironment === 'function' && isToyEnvironment());
    }

    function _isAuthorizedPaidAi() {
        if (_isToyEnv()) return false;
        return typeof isUserAuthorizedForAiTranslate === 'function' && isUserAuthorizedForAiTranslate();
    }

    function _getUserKey() {
        const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
            ? currentUserProfile
            : (typeof window !== 'undefined' ? window.currentUserProfile : null);
        if (profile && profile.isLoggedIn && profile.username && !String(profile.username).startsWith('游客')) {
            return String(profile.username).trim();
        }
        return 'guest';
    }

    function _storageKey(userKey) {
        return `vocab_ai_chat_sessions_${userKey || 'guest'}`;
    }

    function _getAllowedModels() {
        if (_isAuthorizedPaidAi()) return HUB_AI_MODELS;
        return HUB_AI_MODELS.filter(m => m.free);
    }

    function _getActiveModelDef() {
        const allowed = _getAllowedModels();
        return allowed.find(m => m.value === hubAiSelectedModel) || allowed[0] || HUB_AI_MODELS[HUB_AI_MODELS.length - 1];
    }

    function _estimateTokens(text) {
        const s = String(text || '');
        if (!s) return 0;
        const cjk = (s.match(/[\u3400-\u9FFF\uF900-\uFAFF]/g) || []).length;
        const other = Math.max(0, s.length - cjk);
        return Math.ceil(cjk * 1.5 + other * 0.35);
    }

    function _buildHistoryForApi(messages, newUserText) {
        const clean = (s) => String(s || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        const valid = (Array.isArray(messages) ? messages : [])
            .filter(m => m && !m.pending && !m.error && (m.role === 'user' || m.role === 'assistant') && m.content)
            .slice(-HUB_AI_MAX_HISTORY_MESSAGES);
        const latestContent = clean(newUserText);
        const out = [{ role: 'user', content: latestContent }];
        let accChars = latestContent.length;
        for (let i = valid.length - 1; i >= 0; i--) {
            let content = clean(valid[i].content);
            if (!content) continue;
            if (valid[i].role === 'assistant' && content.length > HUB_AI_HISTORY_ASSISTANT_CAP) {
                content = content.slice(0, HUB_AI_HISTORY_ASSISTANT_CAP) + '…';
            }
            if (accChars + content.length > HUB_AI_MAX_CONTEXT_CHARS) break;
            out.unshift({ role: valid[i].role, content });
            accChars += content.length;
        }
        return out;
    }

    function _estimateMinChatReserve(session, newText, historyMessagesOverride, extraKbTokens = 0) {
        const baseMsgs = Array.isArray(historyMessagesOverride)
            ? historyMessagesOverride
            : ((session && Array.isArray(session.messages)) ? session.messages : []);
        const packed = _buildHistoryForApi(baseMsgs, newText);
        const baseSysTokens = hubAiWordtraceEnabled ? 72 : 30;
        let tokens = baseSysTokens + (hubAiSystemPrompt ? _estimateTokens(hubAiSystemPrompt) + 6 : 0) + (Number(extraKbTokens) || 0);
        for (let i = 0; i < packed.length; i++) {
            tokens += _estimateTokens(packed[i].content) + 4;
        }
        return Math.max(HUB_AI_MIN_COINS, Math.ceil(tokens / HUB_AI_TOKENS_PER_COIN));
    }

    function _loadSessionsForCurrentUser() {
        const key = _getUserKey();
        if (hubAiLoadedUserKey === key) return;
        hubAiLoadedUserKey = key;
        hubAiSessions = [];
        hubAiActiveSessionId = null;
        try {
            const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem(_storageKey(key)) || localStorage.getItem(_storageKey(key)))
                : localStorage.getItem(_storageKey(key));
            const parsed = raw ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) {
                hubAiSessions = parsed
                    .filter(s => s && s.id && Array.isArray(s.messages))
                    .slice(0, 30);
            }
        } catch (e) {
            hubAiSessions = [];
        }
        if (hubAiSessions.length > 0) {
            hubAiActiveSessionId = hubAiSessions[0].id;
        }
    }

    function _saveSessions() {
        const key = hubAiLoadedUserKey || _getUserKey();
        try {
            const trimmed = hubAiSessions.slice(0, 30);
            const str = JSON.stringify(trimmed);
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem(_storageKey(key), str);
            }
            localStorage.setItem(_storageKey(key), str);
        } catch (e) { }
    }

    function _getActiveSession() {
        if (hubAiTempMode) return hubAiTempSession;
        if (!hubAiActiveSessionId) return null;
        return hubAiSessions.find(s => s.id === hubAiActiveSessionId) || null;
    }

    function _formatShortTime(ts) {
        if (!ts) return '';
        try {
            const d = new Date(ts);
            if (isNaN(d.getTime())) return '';
            const now = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
                return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
            return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        } catch (e) {
            return '';
        }
    }

    function _safeEsc(str) {
        if (typeof escapeHtml === 'function') return escapeHtml(str);
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const HUB_AI_LATEX_SYMBOLS = {
        alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε',
        zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
        lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ',
        rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
        phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
        Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
        Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
        times: '×', div: '÷', pm: '±', mp: '∓', cdot: '·', ast: '∗', star: '⋆',
        circ: '∘', bullet: '•', oplus: '⊕', otimes: '⊗',
        le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
        approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝',
        ll: '≪', gg: '≫', in: '∈', notin: '∉', ni: '∋',
        subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
        cup: '∪', cap: '∩', emptyset: '∅', varnothing: '∅',
        forall: '∀', exists: '∃', nexists: '∄', neg: '¬', lnot: '¬',
        land: '∧', wedge: '∧', lor: '∨', vee: '∨',
        infty: '∞', partial: '∂', nabla: '∇',
        sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮',
        to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
        Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
        implies: '⇒', iff: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓',
        ldots: '…', cdots: '⋯', dots: '…', vdots: '⋮', ddots: '⋱',
        therefore: '∴', because: '∵', angle: '∠', triangle: '△',
        perp: '⊥', parallel: '∥', degree: '°', prime: '′',
        lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
        langle: '⟨', rangle: '⟩', mid: '∣', quad: ' ', qquad: '  ',
        ',': ' ', ';': ' ', ':': ' ', '!': ''
    };

    const HUB_AI_LATEX_FUNCS = new Set([
        'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
        'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'lim', 'max', 'min',
        'sup', 'inf', 'det', 'gcd', 'mod', 'arg', 'deg', 'dim', 'ker', 'Pr'
    ]);

    function _readLatexGroup(src, idx) {
        let i = idx;
        while (i < src.length && /\s/.test(src[i])) i++;
        if (i >= src.length) return { content: '', next: i };
        if (src[i] === '{') {
            let depth = 1;
            let j = i + 1;
            while (j < src.length && depth > 0) {
                if (src[j] === '\\' && j + 1 < src.length) {
                    j += 2;
                    continue;
                }
                if (src[j] === '{') depth++;
                else if (src[j] === '}') depth--;
                j++;
            }
            return { content: src.slice(i + 1, Math.max(i + 1, j - 1)), next: j };
        }
        if (src[i] === '\\') {
            let j = i + 1;
            while (j < src.length && /[A-Za-z]/.test(src[j])) j++;
            if (j === i + 1 && j < src.length) j++;
            return { content: src.slice(i, j), next: j };
        }
        return { content: src[i], next: i + 1 };
    }

    const HUB_AI_LATEX_IGNORE = new Set([
        'displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle',
        'limits', 'nolimits', 'nonumber', 'notag', 'allowbreak', 'mathstrut', 'relax'
    ]);

    const HUB_AI_LATEX_INTEGRALS = {
        int: '∫', iint: '∬', iiint: '∭', oint: '∮'
    };

    const HUB_AI_LATEX_BIG_OPS = {
        sum: '∑', prod: '∏', coprod: '∐',
        bigcup: '⋃', bigcap: '⋂', bigoplus: '⨁', bigotimes: '⨂'
    };

    const HUB_AI_LATEX_LIMIT_FUNCS = new Set(['lim', 'max', 'min', 'sup', 'inf', 'argmax', 'argmin']);

    const HUB_AI_LATEX_DELIM_CMDS = new Set([
        'left', 'right', 'big', 'Big', 'bigg', 'Bigg',
        'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr', 'Biggl', 'Biggr',
        'bigm', 'Bigm', 'middle'
    ]);

    function _readLatexScripts(src, idx) {
        let i = idx;
        let sub = null;
        let sup = null;
        for (let k = 0; k < 2; k++) {
            let j = i;
            while (j < src.length && /\s/.test(src[j])) j++;
            if (j < src.length && src[j] === '_' && sub === null) {
                const g = _readLatexGroup(src, j + 1);
                sub = g.content;
                i = g.next;
            } else if (j < src.length && src[j] === '^' && sup === null) {
                const g = _readLatexGroup(src, j + 1);
                sup = g.content;
                i = g.next;
            } else {
                break;
            }
        }
        return { sub, sup, next: i };
    }

    function _parseLatexExpr(tex, displayMode = false) {
        const src = String(tex || '');
        let out = '';
        let i = 0;
        let prevKind = 'start'; // 'start' | 'op' | 'atom'
        let sawSpace = false;

        while (i < src.length) {
            const ch = src[i];
            if (/\s/.test(ch)) {
                sawSpace = true;
                i++;
                continue;
            }
            const hadSpace = sawSpace;
            sawSpace = false;
            if (ch === '\\') {
                if (src.startsWith('\\begin{', i)) {
                    const envEnd = src.indexOf('}', i + 7);
                    if (envEnd > i + 7) {
                        const envName = src.slice(i + 7, envEnd).trim();
                        const closeTag = `\\end{${envName}}`;
                        const closeIdx = src.indexOf(closeTag, envEnd + 1);
                        if (closeIdx > envEnd) {
                            let innerStart = envEnd + 1;
                            if (envName === 'array') {
                                const spec = _readLatexGroup(src, innerStart);
                                innerStart = spec.next;
                            }
                            const inner = src.slice(innerStart, closeIdx).trim();
                            const rows = inner.split(/\\\\(?:\[[^\]]*\])?/).map(r => r.trim()).filter(Boolean);
                            const isAlignEnv = /^(aligned|align\*?|equation\*?|gather\*?|split|eqnarray\*?)$/.test(envName);
                            const tableRows = rows.map(row => {
                                const cells = row.split('&').map((c, cIdx) => {
                                    const alignStyle = isAlignEnv
                                        ? (cIdx % 2 === 0 ? ' style="text-align:right;padding-right:2px;"' : ' style="text-align:left;padding-left:2px;"')
                                        : '';
                                    return `<td${alignStyle}>${_parseLatexExpr(c.trim(), displayMode)}</td>`;
                                }).join('');
                                return `<tr>${cells}</tr>`;
                            }).join('');
                            let lDelim = '';
                            let rDelim = '';
                            if (envName === 'pmatrix') { lDelim = '('; rDelim = ')'; }
                            else if (envName === 'bmatrix') { lDelim = '['; rDelim = ']'; }
                            else if (envName === 'vmatrix') { lDelim = '|'; rDelim = '|'; }
                            else if (envName === 'Vmatrix') { lDelim = '‖'; rDelim = '‖'; }
                            else if (envName === 'Bmatrix') { lDelim = '{'; rDelim = '}'; }
                            else if (envName === 'cases') { lDelim = '{'; rDelim = ''; }
                            out += `${lDelim ? `<span class="hub-math-delim">${lDelim}</span>` : ''}<table class="hub-math-matrix"><tbody>${tableRows}</tbody></table>${rDelim ? `<span class="hub-math-delim">${rDelim}</span>` : ''}`;
                            i = closeIdx + closeTag.length;
                            prevKind = 'atom';
                            continue;
                        }
                    }
                }
                if (src[i + 1] === '\\') {
                    out += '<br>';
                    i += 2;
                    prevKind = 'start';
                    continue;
                }
                if (src[i + 1] === '{' || src[i + 1] === '}' || src[i + 1] === '%' || src[i + 1] === '$' || src[i + 1] === '_' || src[i + 1] === '&' || src[i + 1] === '#') {
                    out += _safeEsc(src[i + 1]);
                    i += 2;
                    prevKind = 'atom';
                    continue;
                }
                if (src[i + 1] === '|') {
                    out += '‖';
                    i += 2;
                    prevKind = 'atom';
                    continue;
                }
                if (src[i + 1] === ' ') {
                    out += ' ';
                    i += 2;
                    continue;
                }
                let j = i + 1;
                while (j < src.length && /[A-Za-z]/.test(src[j])) j++;
                if (j === i + 1 && j < src.length) {
                    const sym = HUB_AI_LATEX_SYMBOLS[src[j]];
                    out += sym !== undefined ? sym : _safeEsc(src[j]);
                    if (',;:!'.includes(src[j])) prevKind = 'op';
                    i = j + 1;
                    continue;
                }
                const cmd = src.slice(i + 1, j);
                i = j;

                if (HUB_AI_LATEX_IGNORE.has(cmd)) {
                    continue;
                }
                if (HUB_AI_LATEX_DELIM_CMDS.has(cmd)) {
                    while (i < src.length && /\s/.test(src[i])) i++;
                    if (src[i] === '.') {
                        i++;
                    } else if (src[i] === '\\' && (src[i + 1] === '{' || src[i + 1] === '}')) {
                        out += `<span class="hub-math-delim">${_safeEsc(src[i + 1])}</span>`;
                        i += 2;
                    } else if (src[i] === '\\' && src[i + 1] === '|') {
                        out += '<span class="hub-math-delim">‖</span>';
                        i += 2;
                    } else if (src[i] && '()[]|/.'.includes(src[i])) {
                        out += `<span class="hub-math-delim">${_safeEsc(src[i])}</span>`;
                        i++;
                    }
                    prevKind = cmd === 'left' || cmd.endsWith('l') ? 'op' : 'atom';
                    continue;
                }
                if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') {
                    const num = _readLatexGroup(src, i);
                    const den = _readLatexGroup(src, num.next);
                    i = den.next;
                    out += `<span class="hub-math-frac"><span class="hub-math-num">${_parseLatexExpr(num.content, false)}</span><span class="hub-math-den">${_parseLatexExpr(den.content, false)}</span></span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'sqrt') {
                    let rootIdx = '';
                    while (i < src.length && /\s/.test(src[i])) i++;
                    if (src[i] === '[') {
                        const closeBr = src.indexOf(']', i + 1);
                        if (closeBr > i) {
                            rootIdx = src.slice(i + 1, closeBr);
                            i = closeBr + 1;
                        }
                    }
                    const body = _readLatexGroup(src, i);
                    i = body.next;
                    out += `<span class="hub-math-sqrt">${rootIdx ? `<sup class="hub-math-sqrt-idx">${_parseLatexExpr(rootIdx, false)}</sup>` : ''}<span class="hub-math-sqrt-rad">√</span><span class="hub-math-sqrt-body">${_parseLatexExpr(body.content, false)}</span></span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathrm' || cmd === 'operatorname' || cmd === 'mathsf' || cmd === 'texttt') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-op">${_safeEsc(grp.content)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'mathit') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-var">${_safeEsc(grp.content)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'mathbf' || cmd === 'textbf' || cmd === 'bm' || cmd === 'boldsymbol') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<strong>${_parseLatexExpr(grp.content, false)}</strong>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'boxed') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-boxed">${_parseLatexExpr(grp.content, displayMode)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'color' || cmd === 'hspace' || cmd === 'vspace' || cmd === 'phantom' || cmd === 'tag') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    if (cmd === 'tag') out += ` <span class="hub-math-op">(${_safeEsc(grp.content)})</span>`;
                    continue;
                }
                if (cmd === 'textcolor') {
                    const cGrp = _readLatexGroup(src, i);
                    const tGrp = _readLatexGroup(src, cGrp.next);
                    i = tGrp.next;
                    out += _parseLatexExpr(tGrp.content, false);
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'mathbb' || cmd === 'mathcal' || cmd === 'mathfrak') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    const bbMap = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', E: '𝔼', P: 'ℙ', F: '𝔽', H: 'ℍ' };
                    out += `<span class="hub-math-op">${(cmd === 'mathbb' && bbMap[grp.content]) ? bbMap[grp.content] : _safeEsc(grp.content)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'overline' || cmd === 'bar' || cmd === 'overbrace') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<span class="hub-math-over">${_parseLatexExpr(grp.content, false)}</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'underline' || cmd === 'underbrace') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    out += `<u>${_parseLatexExpr(grp.content, false)}</u>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'hat' || cmd === 'widehat' || cmd === 'vec' || cmd === 'tilde' || cmd === 'widetilde' || cmd === 'dot' || cmd === 'ddot') {
                    const grp = _readLatexGroup(src, i);
                    i = grp.next;
                    const comb = (cmd === 'hat' || cmd === 'widehat') ? '\u0302'
                        : (cmd === 'vec' ? '\u20D7'
                        : ((cmd === 'tilde' || cmd === 'widetilde') ? '\u0303'
                        : (cmd === 'ddot' ? '\u0308' : '\u0307')));
                    out += `${_parseLatexExpr(grp.content, false)}${comb}`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'binom' || cmd === 'dbinom' || cmd === 'tbinom') {
                    const top = _readLatexGroup(src, i);
                    const bot = _readLatexGroup(src, top.next);
                    i = bot.next;
                    out += `<span class="hub-math-delim">(</span><span class="hub-math-frac"><span class="hub-math-num" style="border-bottom:none;">${_parseLatexExpr(top.content, false)}</span><span class="hub-math-den">${_parseLatexExpr(bot.content, false)}</span></span><span class="hub-math-delim">)</span>`;
                    prevKind = 'atom';
                    continue;
                }
                if (cmd === 'not') {
                    while (i < src.length && /\s/.test(src[i])) i++;
                    if (src.startsWith('=', i)) { out += '<span class="hub-math-bin">≠</span>'; i++; prevKind = 'op'; continue; }
                    if (src.startsWith('\\in', i)) { out += '<span class="hub-math-bin">∉</span>'; i += 3; prevKind = 'op'; continue; }
                }
                if (HUB_AI_LATEX_INTEGRALS[cmd]) {
                    const sym = HUB_AI_LATEX_INTEGRALS[cmd];
                    const scripts = _readLatexScripts(src, i);
                    i = scripts.next;
                    if (scripts.sub !== null || scripts.sup !== null) {
                        const supHtml = scripts.sup !== null ? _parseLatexExpr(scripts.sup, false) : '&nbsp;';
                        const subHtml = scripts.sub !== null ? _parseLatexExpr(scripts.sub, false) : '&nbsp;';
                        out += `<span class="hub-math-int-wrap">`
                            + `<span class="hub-math-int-sym">${sym}</span>`
                            + `<span class="hub-math-int-limits">`
                            + `<span class="hub-math-int-sup">${supHtml}</span>`
                            + `<span class="hub-math-int-sub">${subHtml}</span>`
                            + `</span></span>`;
                    } else {
                        out += `<span class="hub-math-int-wrap"><span class="hub-math-int-sym">${sym}</span></span>`;
                    }
                    prevKind = 'op';
                    continue;
                }
                if (HUB_AI_LATEX_BIG_OPS[cmd] || HUB_AI_LATEX_LIMIT_FUNCS.has(cmd)) {
                    const sym = HUB_AI_LATEX_BIG_OPS[cmd] || cmd;
                    const isFunc = HUB_AI_LATEX_LIMIT_FUNCS.has(cmd);
                    const scripts = _readLatexScripts(src, i);
                    i = scripts.next;
                    if (scripts.sub !== null || scripts.sup !== null) {
                        if (displayMode) {
                            out += `<span class="hub-math-limits">`
                                + `${scripts.sup !== null ? `<span class="hub-math-limits-top">${_parseLatexExpr(scripts.sup, false)}</span>` : ''}`
                                + `<span class="${isFunc ? 'hub-math-op' : 'hub-math-limits-sym'}">${sym}</span>`
                                + `${scripts.sub !== null ? `<span class="hub-math-limits-bot">${_parseLatexExpr(scripts.sub, false)}</span>` : ''}`
                                + `</span>`;
                        } else {
                            out += `<span class="${isFunc ? 'hub-math-op' : ''}">${sym}</span>`;
                            if (scripts.sub !== null && scripts.sup !== null) {
                                out += `<span class="hub-math-scripts"><span>${_parseLatexExpr(scripts.sup, false)}</span><span>${_parseLatexExpr(scripts.sub, false)}</span></span>`;
                            } else if (scripts.sup !== null) {
                                out += `<sup>${_parseLatexExpr(scripts.sup, false)}</sup>`;
                            } else {
                                out += `<sub>${_parseLatexExpr(scripts.sub, false)}</sub>`;
                            }
                        }
                    } else {
                        out += `<span class="${isFunc ? 'hub-math-op' : 'hub-math-limits-sym'}">${sym}</span>`;
                    }
                    prevKind = 'op';
                    continue;
                }
                if (HUB_AI_LATEX_FUNCS.has(cmd)) {
                    out += `<span class="hub-math-op">${cmd}</span>`;
                    prevKind = 'op';
                    continue;
                }
                if (HUB_AI_LATEX_SYMBOLS[cmd] !== undefined) {
                    const sym = HUB_AI_LATEX_SYMBOLS[cmd];
                    const isSpaceCmd = cmd === 'quad' || cmd === 'qquad';
                    const isRelOrBin = '×÷±∓·≤≥≠≈≡∼≃≅∝≪≫∈∉∋⊂⊆⊃⊇∪∩∧∨→←↔⇒⇐⇔↦'.includes(sym);
                    out += isRelOrBin ? `<span class="hub-math-bin">${sym}</span>` : sym;
                    prevKind = (isRelOrBin || isSpaceCmd) ? 'op' : 'atom';
                    continue;
                }
                out += `<span class="hub-math-op">${_safeEsc(cmd)}</span>`;
                prevKind = 'atom';
                continue;
            }

            if (ch === '^' || ch === '_') {
                const scripts = _readLatexScripts(src, i);
                i = scripts.next;
                if (scripts.sub !== null && scripts.sup !== null) {
                    out += `<span class="hub-math-scripts"><span>${_parseLatexExpr(scripts.sup, false)}</span><span>${_parseLatexExpr(scripts.sub, false)}</span></span>`;
                } else if (scripts.sup !== null) {
                    out += `<sup>${_parseLatexExpr(scripts.sup, false)}</sup>`;
                } else if (scripts.sub !== null) {
                    out += `<sub>${_parseLatexExpr(scripts.sub, false)}</sub>`;
                }
                prevKind = 'atom';
                continue;
            }
            if (ch === '{') {
                const grp = _readLatexGroup(src, i);
                i = grp.next;
                out += _parseLatexExpr(grp.content, false);
                prevKind = 'atom';
                continue;
            }
            if (ch === '}') {
                i++;
                continue;
            }
            if (/[A-Za-z]/.test(ch)) {
                if (hadSpace && prevKind === 'atom' && ch === 'd' && i + 1 < src.length && (/[A-Za-z]/.test(src[i + 1]) || src[i + 1] === '\\')) {
                    out += '<span class="hub-math-thin"></span>';
                }
                out += `<span class="hub-math-var">${ch}</span>`;
                i++;
                prevKind = 'atom';
                continue;
            }
            if (ch === '\'') {
                out += '′';
                i++;
                prevKind = 'atom';
                continue;
            }
            if (ch === '-') {
                out += prevKind === 'atom' ? '<span class="hub-math-bin">−</span>' : '−';
                i++;
                prevKind = 'op';
                continue;
            }
            if ('=+<>'.includes(ch)) {
                out += `<span class="hub-math-bin">${_safeEsc(ch)}</span>`;
                i++;
                prevKind = 'op';
                continue;
            }
            if (ch === ',') {
                out += ', ';
                i++;
                prevKind = 'op';
                continue;
            }
            out += _safeEsc(ch);
            i++;
            prevKind = '([,'.includes(ch) ? 'op' : 'atom';
        }
        return out;
    }

    function _renderLatexToHtml(tex, displayMode) {
        const rendered = _parseLatexExpr(String(tex || '').trim(), Boolean(displayMode));
        if (displayMode) {
            return `<div class="hub-math-block">${rendered}</div>`;
        }
        return `<span class="hub-math-inline">${rendered}</span>`;
    }

    function toggleHubAiCodeBlock(btn) {
        if (!btn) return;
        const block = btn.closest('.hub-ai-code-block');
        if (!block) return;
        const collapsed = block.classList.toggle('is-collapsed');
        btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        btn.setAttribute('title', collapsed ? '展开代码块' : '收起代码块');
    }
    window.toggleHubAiCodeBlock = toggleHubAiCodeBlock;

    function copyHubAiCodeBlock(btn) {
        if (!btn) return;
        const block = btn.closest('.hub-ai-code-block');
        const codeEl = block ? block.querySelector('pre code') : null;
        const text = codeEl ? codeEl.textContent : '';
        if (!text) return;
        if (typeof copyTextWithFeedback === 'function') {
            copyTextWithFeedback(text);
        }
    }
    window.copyHubAiCodeBlock = copyHubAiCodeBlock;

    function _formatMarkdownInline(rawStr) {
        const s = String(rawStr || '');
        if (!s) return '';
        const tokens = [];
        const stash = (html) => {
            const idx = tokens.length;
            tokens.push(html);
            return `\uE000T${idx}\uE001`;
        };

        // 1. 保护行内代码（支持单反引号与多反引号，避免行内 ```code``` 误解析）
        let work = s.replace(/(`+)([^`\n]+?)\1/g, (_, _ticks, code) => stash(`<code>${_safeEsc(code.trim())}</code>`));

        // 2. 保护行内 LaTeX：\(...\) 与 $...$，并还原转义的 \$
        work = work.replace(/\\\((.+?)\\\)/g, (_, tex) => stash(_renderLatexToHtml(tex, false)));
        work = work.replace(/(^|[^\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (m, prefix, tex) => {
            return `${prefix}${stash(_renderLatexToHtml(tex, false))}`;
        });
        work = work.replace(/\\\$/g, () => stash('$'));

        // 3. 安全支持常见行内 HTML 标签（<br>, <u>, <sup>, <sub>, <mark>, <kbd>, <b>, <i>, <strong>, <em>, <del>, <s>）
        work = work.replace(/<br\s*\/?>/gi, () => stash('<br>'));
        for (let pass = 0; pass < 2; pass++) {
            work = work.replace(/<(u|sup|sub|mark|kbd|b|i|strong|em|del|s)>([^<>]*?)<\/\1>/gi, (_, tag, inner) => {
                const safeTag = tag.toLowerCase();
                return stash(`<${safeTag}>${_formatMarkdownInline(inner)}</${safeTag}>`);
            });
        }

        // 4. 安全转义其余文本（所有非常规/危险 HTML 标签一律转义）
        work = _safeEsc(work);

        // 5. 链接 [label](url)（严格校验协议防 XSS；Toy 环境下不渲染站外跳转链接）
        const inToyEnv = (typeof isToyEnvironment === 'function') ? isToyEnvironment() : (typeof isBilibiliToy !== 'undefined' && isBilibiliToy);
        work = work.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (_, label, url) => {
            if (inToyEnv) return stash(label);
            return stash(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
        });

        // 6. 粗斜体、粗体、斜体、删除线
        work = work.replace(/\*\*\*([^*]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
        work = work.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
        work = work.replace(/(^|[\s(（【\[])__([^_]+?)__(?=[\s.,!?;:)\）\]】]|$)/g, '$1<strong>$2</strong>');
        work = work.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
        work = work.replace(/~~([^~]+?)~~/g, '<del>$1</del>');

        // 7. 还原占位符
        work = work.replace(/\uE000T(\d+)\uE001/g, (_, idx) => tokens[Number(idx)] || '');
        return work;
    }

    function _parseTableRow(line) {
        let trimmed = String(line || '').trim();
        if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
        if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
        const cells = [];
        let cur = '';
        for (let i = 0; i < trimmed.length; i++) {
            if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
                cur += '|';
                i++;
            } else if (trimmed[i] === '|') {
                cells.push(cur.trim());
                cur = '';
            } else {
                cur += trimmed[i];
            }
        }
        cells.push(cur.trim());
        return cells;
    }

    function _isTableSeparatorLine(line) {
        const trimmed = String(line || '').trim();
        if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
        const cells = _parseTableRow(trimmed);
        return cells.length > 0 && cells.every(c => /^:?-{3,}:?$/.test(c));
    }

    function _parseTableAlignments(line) {
        return _parseTableRow(line).map(c => {
            const left = c.startsWith(':');
            const right = c.endsWith(':');
            if (left && right) return 'center';
            if (right) return 'right';
            return 'left';
        });
    }

    function _extractFencedCodeBlocks(rawSrc, stashBlock) {
        const lines = rawSrc.split('\n');
        const out = [];
        let inFence = false;
        let fenceChar = '';
        let fenceLen = 0;
        let fenceLang = '';
        let nestedDepth = 0;
        let codeLines = [];

        const emitFenceBlock = () => {
            const label = fenceLang || '代码';
            const cleanCode = codeLines.join('\n').replace(/\n$/, '');
            const lineCount = cleanCode ? cleanCode.split('\n').length : 0;
            out.push(stashBlock(
                `<div class="hub-ai-code-block">`
                + `<div class="hub-ai-code-head">`
                + `<button type="button" class="hub-ai-code-toggle-btn" onclick="toggleHubAiCodeBlock(this)" aria-expanded="true" title="收起代码块">`
                + `<span class="material-symbols-rounded hub-ai-code-chevron" aria-hidden="true">expand_more</span>`
                + `<span class="hub-ai-code-lang">${_safeEsc(label)}</span>`
                + `${lineCount > 0 ? `<span class="hub-ai-code-lines-meta">${lineCount} 行</span>` : ''}`
                + `</button>`
                + `<div class="hub-ai-code-head-actions">`
                + `<button type="button" class="hub-ai-code-copy-btn" onclick="copyHubAiCodeBlock(this)" title="复制代码" aria-label="复制代码">`
                + `<span class="material-symbols-rounded" aria-hidden="true">content_copy</span><span>复制</span>`
                + `</button></div></div>`
                + `<pre class="hub-ai-code-pre"><code>${_safeEsc(cleanCode)}</code></pre>`
                + `</div>`
            ).trim());
        };

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!inFence) {
                const openMatch = line.match(/^ {0,3}(`{3,}|~{3,})([^\n]*)$/);
                if (openMatch) {
                    const fChar = openMatch[1][0];
                    const info = openMatch[2].trim();
                    // CommonMark：反引号围栏的 info string 不能包含反引号（避免误把行内 ```code``` 当块级围栏）
                    if (fChar === '`' && info.includes('`')) {
                        out.push(line);
                        continue;
                    }
                    inFence = true;
                    fenceChar = fChar;
                    fenceLen = openMatch[1].length;
                    fenceLang = info.split(/\s+/)[0] || '';
                    nestedDepth = 0;
                    codeLines = [];
                    continue;
                }
                out.push(line);
            } else {
                const isMarkdownFence = fenceLang.toLowerCase() === 'markdown' || fenceLang.toLowerCase() === 'md';
                // 若在 markdown 示例代码块中遇到带语言标识的嵌套 ```lang，记录嵌套层级避免被内层 ``` 提前闭合
                if (isMarkdownFence) {
                    const innerOpen = line.match(/^ {0,3}(`{3,}|~{3,})([A-Za-z0-9_+#.-]+)\s*$/);
                    if (innerOpen && innerOpen[1][0] === fenceChar && innerOpen[1].length === fenceLen) {
                        nestedDepth++;
                        codeLines.push(line);
                        continue;
                    }
                }
                const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`);
                if (closeRe.test(line)) {
                    if (nestedDepth > 0) {
                        nestedDepth--;
                        codeLines.push(line);
                        continue;
                    }
                    emitFenceBlock();
                    inFence = false;
                    fenceChar = '';
                    fenceLen = 0;
                    fenceLang = '';
                    codeLines = [];
                    continue;
                }
                codeLines.push(line);
            }
        }

        // 流式传输中尚未闭合的尾部代码块也即时渲染
        if (inFence) {
            emitFenceBlock();
        }
        return out.join('\n');
    }

    function _renderSafeMarkdown(rawText) {
        let src = String(rawText || '').replace(/\r\n/g, '\n').trim();
        if (!src) return '';

        const blocks = [];
        const stashBlock = (html) => {
            const idx = blocks.length;
            blocks.push(html);
            return `\n\uE002B${idx}\uE003\n`;
        };

        // 1. 按行解析 CommonMark 围栏代码块（修复嵌套代码块与行内三反引号误判）
        src = _extractFencedCodeBlocks(src, stashBlock);

        // 2. 提取块级 LaTeX（$$...$$ 与 \[...\]）
        src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stashBlock(_renderLatexToHtml(tex, true)));
        src = src.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => stashBlock(_renderLatexToHtml(tex, true)));

        const lines = src.split('\n');
        const htmlParts = [];
        let paraLines = [];
        let listStack = []; // [{ tag: 'ul'|'ol', indent: number }]

        const flushPara = () => {
            if (paraLines.length > 0) {
                htmlParts.push(`<p>${paraLines.map(_formatMarkdownInline).join('<br>')}</p>`);
                paraLines = [];
            }
        };
        const closeAllLists = () => {
            while (listStack.length > 0) {
                htmlParts.push(`</${listStack.pop().tag}>`);
            }
        };

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmed = line.trim();

            // 占位符块
            const blockMatch = trimmed.match(/^\uE002B(\d+)\uE003$/);
            if (blockMatch) {
                flushPara();
                closeAllLists();
                htmlParts.push(blocks[Number(blockMatch[1])] || '');
                continue;
            }

            // 空行
            if (!trimmed) {
                flushPara();
                closeAllLists();
                continue;
            }

            // 标题 # ~ ######
            const headingMatch = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*$/);
            if (headingMatch) {
                flushPara();
                closeAllLists();
                const level = headingMatch[1].length;
                htmlParts.push(`<h${level}>${_formatMarkdownInline(headingMatch[2])}</h${level}>`);
                continue;
            }

            // 分隔线 --- / *** / ___ 或 <hr>
            if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line) || /^\s*<hr\s*\/?>\s*$/i.test(line)) {
                flushPara();
                closeAllLists();
                htmlParts.push('<hr class="hub-ai-md-hr">');
                continue;
            }

            // 引用块 > ...
            if (/^\s*>\s?/.test(line)) {
                flushPara();
                closeAllLists();
                const quoteLines = [];
                while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                    quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
                    i++;
                }
                i--;
                htmlParts.push(`<blockquote class="hub-ai-md-quote">${_renderSafeMarkdown(quoteLines.join('\n'))}</blockquote>`);
                continue;
            }

            // GFM 表格（表头行 + 分隔行）
            if (trimmed.includes('|') && i + 1 < lines.length && _isTableSeparatorLine(lines[i + 1])) {
                flushPara();
                closeAllLists();
                const headers = _parseTableRow(line);
                const aligns = _parseTableAlignments(lines[i + 1]);
                i += 2;
                const bodyRows = [];
                while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !/^\uE002B\d+\uE003$/.test(lines[i].trim())) {
                    bodyRows.push(_parseTableRow(lines[i]));
                    i++;
                }
                i--;
                const headHtml = headers.map((h, idx) => {
                    const align = aligns[idx] || 'left';
                    return `<th style="text-align:${align}">${_formatMarkdownInline(h)}</th>`;
                }).join('');
                const bodyHtml = bodyRows.map(row => {
                    const tds = headers.map((_, idx) => {
                        const align = aligns[idx] || 'left';
                        return `<td style="text-align:${align}">${_formatMarkdownInline(row[idx] || '')}</td>`;
                    }).join('');
                    return `<tr>${tds}</tr>`;
                }).join('');
                htmlParts.push(`<div class="hub-ai-table-wrap"><table class="hub-ai-md-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`);
                continue;
            }

            // 列表（支持嵌套、有序编号保留与任务复选框）
            const ulMatch = line.match(/^(\s*)[-*+•]\s+(.+)$/);
            const olMatch = line.match(/^(\s*)(\d+)[.、)]\s+(.+)$/);
            if (ulMatch || olMatch) {
                flushPara();
                const indent = (ulMatch ? ulMatch[1] : olMatch[1]).replace(/\t/g, '  ').length;
                const tag = ulMatch ? 'ul' : 'ol';
                const startNum = olMatch ? (parseInt(olMatch[2], 10) || 1) : 1;
                const itemText = ulMatch ? ulMatch[2] : olMatch[3];
                const openListTag = (tag === 'ol' && startNum !== 1) ? `<ol start="${startNum}">` : `<${tag}>`;

                while (listStack.length > 0 && indent < listStack[listStack.length - 1].indent) {
                    htmlParts.push(`</${listStack.pop().tag}>`);
                }
                if (listStack.length === 0 || indent > listStack[listStack.length - 1].indent) {
                    listStack.push({ tag, indent });
                    htmlParts.push(openListTag);
                } else if (listStack[listStack.length - 1].tag !== tag) {
                    htmlParts.push(`</${listStack.pop().tag}>`);
                    listStack.push({ tag, indent });
                    htmlParts.push(openListTag);
                }

                const taskMatch = ulMatch ? itemText.match(/^\[([ xX])\]\s+(.+)$/) : null;
                if (taskMatch) {
                    const checked = taskMatch[1].toLowerCase() === 'x';
                    htmlParts.push(`<li class="hub-ai-md-task"><span class="hub-ai-md-task-box ${checked ? 'is-checked' : ''}" aria-hidden="true">${checked ? '✓' : ''}</span>${_formatMarkdownInline(taskMatch[2])}</li>`);
                } else {
                    htmlParts.push(`<li>${_formatMarkdownInline(itemText)}</li>`);
                }
                continue;
            }

            // 普通段落
            closeAllLists();
            paraLines.push(line);
        }

        flushPara();
        closeAllLists();

        return htmlParts.join('').replace(/\uE002B(\d+)\uE003/g, (_, idx) => blocks[Number(idx)] || '');
    }

    function _loadSavedHubAiModel() {
        try {
            const val = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem('vocab_hub_ai_model') || localStorage.getItem('vocab_hub_ai_model') || '')
                : (localStorage.getItem('vocab_hub_ai_model') || '');
            return String(val || '').trim();
        } catch (e) {
            return '';
        }
    }

    function _saveHubAiModel(val) {
        if (!val) return;
        try {
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_model', val);
            }
            localStorage.setItem('vocab_hub_ai_model', val);
        } catch (e) { }
    }

    function _resolveModelValueByAny(ref) {
        if (!ref) return '';
        const s = String(ref).trim();
        if (!s) return '';
        const hit = HUB_AI_MODELS.find(m => m.value === s || m.badgeLabel === s || m.label === s);
        return hit ? hit.value : '';
    }

    function _resolveSessionLastModel(session) {
        if (!session) return '';
        if (session.lastModel) {
            const direct = _resolveModelValueByAny(session.lastModel);
            if (direct) return direct;
        }
        const msgs = Array.isArray(session.messages) ? session.messages : [];
        for (let i = msgs.length - 1; i >= 0; i--) {
            const m = msgs[i];
            if (m && m.role === 'assistant') {
                const val = _resolveModelValueByAny(m.model || m.modelLabel);
                if (val) return val;
            }
        }
        return '';
    }

    function _resolvePreferredModelForContext(session, allowed) {
        const list = Array.isArray(allowed) && allowed.length > 0 ? allowed : _getAllowedModels();
        if (session) {
            const sessionModel = _resolveSessionLastModel(session);
            if (sessionModel && list.some(m => m.value === sessionModel)) {
                return sessionModel;
            }
        }
        const savedModel = _loadSavedHubAiModel();
        if (savedModel && list.some(m => m.value === savedModel)) {
            return savedModel;
        }
        if (list.some(m => m.value === 'glm-4.7-flash')) {
            return 'glm-4.7-flash';
        }
        return list[0].value;
    }

    function _applyModelForContext(session) {
        const allowed = _getAllowedModels();
        hubAiSelectedModel = _resolvePreferredModelForContext(session, allowed);
        _ensureModelSelect({ forceSync: true });
    }

    function _closeAllHubAiMenus(restoreFocusTo = null) {
        const prev = hubAiOpenMenu;
        hubAiOpenMenu = null;
        hubAiThinkingSubmenuOpen = false;
        const modelWrap = document.getElementById('hub-ai-model-wrap');
        const thinkWrap = document.getElementById('hub-ai-thinking-wrap');
        const ratioWrap = document.getElementById('hub-ai-img-ratio-wrap');
        const sizeWrap = document.getElementById('hub-ai-img-size-wrap');
        const moreWrap = document.getElementById('hub-ai-img-more-wrap');
        if (modelWrap) {
            modelWrap.classList.remove('is-open');
            const trig = modelWrap.querySelector('#hub-ai-model-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (thinkWrap) {
            thinkWrap.classList.remove('is-open', 'is-submenu-open');
            const trig = thinkWrap.querySelector('#btn-hub-ai-thinking-menu');
            if (trig) trig.setAttribute('aria-expanded', 'false');
            const subTrig = thinkWrap.querySelector('#hub-ai-thinking-sub-trigger');
            if (subTrig) subTrig.setAttribute('aria-expanded', 'false');
        }
        if (ratioWrap) {
            ratioWrap.classList.remove('is-open');
            const trig = ratioWrap.querySelector('#hub-ai-img-ratio-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (sizeWrap) {
            sizeWrap.classList.remove('is-open');
            const trig = sizeWrap.querySelector('#hub-ai-img-size-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (moreWrap) {
            moreWrap.classList.remove('is-open');
            const trig = moreWrap.querySelector('#hub-ai-img-more-trigger');
            if (trig) trig.setAttribute('aria-expanded', 'false');
        }
        if (restoreFocusTo && typeof restoreFocusTo.focus === 'function') {
            try { restoreFocusTo.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'thinking' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('btn-hub-ai-thinking-menu');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'model' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-model-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'img-ratio' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-img-ratio-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'img-size' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-img-size-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'img-more' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-img-more-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        }
    }

    function _jumpToLoginFromAi() {
        _closeAllHubAiMenus();
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        window.__authReturnMeSubview = null;
        if (typeof switchView === 'function') {
            switchView('view-auth');
        }
        if (typeof isOfflineMode === 'function' && isOfflineMode()) {
            if (typeof switchLocalAuthTab === 'function') switchLocalAuthTab('login');
        } else if (typeof switchAuthTab === 'function') {
            switchAuthTab('login');
        }
    }
    window.jumpToLoginFromAi = _jumpToLoginFromAi;

    function _syncHubAiMenuPosition(menuEl, triggerEl) {
        if (!menuEl || !triggerEl) return;
        menuEl.style.left = '';
        menuEl.style.right = '';
        const isScrollableMenu = !menuEl.classList.contains('hub-ai-thinking-menu');
        if (isScrollableMenu) {
            const trigRect = triggerEl.getBoundingClientRect();
            const topbar = document.querySelector('.hub-ai-chat-topbar');
            const topSafe = topbar ? Math.max(56, Math.ceil(topbar.getBoundingClientRect().bottom) + 6) : 64;
            const availHeight = Math.max(120, Math.floor(trigRect.top - topSafe - 8));
            menuEl.style.maxHeight = `${Math.min(340, availHeight)}px`;
        }
        requestAnimationFrame(() => {
            if (!menuEl.offsetParent) return;
            const rect = menuEl.getBoundingClientRect();
            const vw = window.innerWidth || document.documentElement.clientWidth || 375;
            const margin = 10;
            if (rect.right > vw - margin) {
                menuEl.style.left = 'auto';
                menuEl.style.right = '0';
            } else if (rect.left < margin) {
                menuEl.style.left = '0';
                menuEl.style.right = 'auto';
            }
            if (isScrollableMenu) {
                const selectedEl = menuEl.querySelector('.hub-ai-menu-item.is-selected');
                if (selectedEl && typeof selectedEl.scrollIntoView === 'function') {
                    selectedEl.scrollIntoView({ block: 'nearest' });
                }
            }
        });
    }

    function _ensureModelSelect({ forceSync = false } = {}) {
        const wrap = document.getElementById('hub-ai-model-wrap');
        if (!wrap) return;
        const isGuest = _getUserKey() === 'guest';
        const authorized = _isAuthorizedPaidAi();
        const tier = isGuest ? 'guest' : (authorized ? 'auth' : 'free');
        const allowed = _getAllowedModels();
        const prevTier = wrap.dataset.authTier || '';
        const prevImgMode = wrap.dataset.imgMode || '';

        if (prevTier !== tier) {
            hubAiSelectedModel = _resolvePreferredModelForContext(_getActiveSession(), allowed);
        } else if (!allowed.some(m => m.value === hubAiSelectedModel)) {
            hubAiSelectedModel = _resolvePreferredModelForContext(_getActiveSession(), allowed);
        }

        const curImgFlag = hubAiImageModeEnabled ? '1' : '0';
        if (!forceSync
            && wrap.dataset.rendered === '1'
            && prevTier === tier
            && prevImgMode === curImgFlag
            && wrap.dataset.selectedModel === hubAiSelectedModel) {
            return;
        }

        const activeDef = _getActiveModelDef();
        const triggerText = hubAiImageModeEnabled ? HUB_AI_IMAGE_MODEL_LABEL : (activeDef.badgeLabel || activeDef.label);
        const isOpen = hubAiOpenMenu === 'model';
        const menuItemsHtml = hubAiImageModeEnabled
            ? (() => {
                const selected = !isGuest && authorized;
                const badgeHtml = isGuest
                    ? '<span class="hub-ai-menu-meta-text is-login-hint">请先登录</span>'
                    : (!authorized ? '<span class="hub-ai-menu-meta-text is-locked-hint">需授权</span>' : '');
                return `
                    <button
                        type="button"
                        class="hub-ai-menu-item ${selected ? 'is-selected' : ''} ${isGuest ? 'is-guest-locked' : ''}"
                        role="menuitemradio"
                        aria-checked="${selected ? 'true' : 'false'}"
                        data-model-value="${_safeEsc(HUB_AI_IMAGE_MODEL_ID)}"
                        onclick="handleHubAiModelChange('${_safeEsc(HUB_AI_IMAGE_MODEL_ID)}')"
                    >
                        <span class="hub-ai-menu-item-main">
                            <span class="hub-ai-menu-item-title">${_safeEsc(HUB_AI_IMAGE_MODEL_LABEL)}</span>
                            ${badgeHtml}
                        </span>
                        <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                    </button>
                `;
            })()
            : HUB_AI_MODELS.map(m => {
                const selected = m.value === hubAiSelectedModel;
                const needsLogin = !m.free && isGuest;
                const needsAuth = !m.free && !isGuest && !authorized;
                const badgeHtml = m.free
                    ? '<span class="hub-ai-menu-meta-text is-free">免费</span>'
                    : (needsLogin
                        ? '<span class="hub-ai-menu-meta-text is-login-hint">请先登录</span>'
                        : (needsAuth ? '<span class="hub-ai-menu-meta-text is-locked-hint">需授权</span>' : ''));
                return `
                    <button
                        type="button"
                        class="hub-ai-menu-item ${selected ? 'is-selected' : ''} ${needsLogin ? 'is-guest-locked' : ''}"
                        role="menuitemradio"
                        aria-checked="${selected ? 'true' : 'false'}"
                        data-model-value="${_safeEsc(m.value)}"
                        onclick="handleHubAiModelChange('${_safeEsc(m.value)}')"
                    >
                        <span class="hub-ai-menu-item-main">
                            <span class="hub-ai-menu-item-title">${_safeEsc(m.badgeLabel || m.label)}</span>
                            ${badgeHtml}
                        </span>
                        <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                    </button>
                `;
            }).join('');
        wrap.classList.toggle('is-open', isOpen);
        wrap.innerHTML = `
            <button
                type="button"
                id="hub-ai-model-trigger"
                class="hub-ai-menu-trigger hub-ai-model-trigger"
                aria-haspopup="menu"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                aria-controls="hub-ai-model-menu"
                onclick="toggleHubAiModelMenu(event)"
                title="${_safeEsc(triggerText)}"
            >
                <span class="hub-ai-menu-trigger-label">${_safeEsc(triggerText)}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-model-menu" class="hub-ai-menu hub-ai-menu-end" role="menu" aria-labelledby="hub-ai-model-trigger" onclick="event.stopPropagation()">
                ${menuItemsHtml}
            </div>
        `;
        wrap.dataset.rendered = '1';
        wrap.dataset.authTier = tier;
        wrap.dataset.imgMode = curImgFlag;
        wrap.dataset.selectedModel = hubAiSelectedModel;
    }

    function toggleHubAiModelMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-model-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'model';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'model';
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#hub-ai-model-trigger');
            const menu = wrap.querySelector('#hub-ai-model-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiModelMenu = toggleHubAiModelMenu;

    function handleHubAiModelChange(val) {
        const isGuest = _getUserKey() === 'guest';
        const authorized = _isAuthorizedPaidAi();
        if (val === HUB_AI_IMAGE_MODEL_ID) {
            if (isGuest) {
                _jumpToLoginFromAi();
                return;
            }
            if (!authorized) {
                _closeAllHubAiMenus();
                if (typeof showToast === 'function') {
                    showToast(`${HUB_AI_IMAGE_MODEL_LABEL} 仅限已授权账号使用`);
                }
                return;
            }
            _closeAllHubAiMenus();
            return;
        }
        const targetModel = HUB_AI_MODELS.find(m => m.value === val);
        if (!targetModel) {
            _closeAllHubAiMenus();
            return;
        }
        if (!targetModel.free && isGuest) {
            _jumpToLoginFromAi();
            return;
        }
        if (!targetModel.free && !authorized) {
            _closeAllHubAiMenus();
            if (typeof showToast === 'function') {
                showToast(`${targetModel.badgeLabel || targetModel.label} 仅限已授权账号使用`);
            }
            return;
        }
        if (hubAiImageModeEnabled) {
            hubAiImageModeEnabled = false;
            _persistHubAiImagePref();
        }
        hubAiSelectedModel = targetModel.value;
        _saveHubAiModel(hubAiSelectedModel);
        _closeAllHubAiMenus();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
    }
    window.handleHubAiModelChange = handleHubAiModelChange;

    function _persistHubAiThinkingPrefs() {
        try {
            const enabledVal = hubAiThinkingEnabled ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_thinking', enabledVal);
                SafeStorage.setItem('vocab_hub_ai_thinking_effort', hubAiThinkingEffort || 'medium');
            }
            localStorage.setItem('vocab_hub_ai_thinking', enabledVal);
            localStorage.setItem('vocab_hub_ai_thinking_effort', hubAiThinkingEffort || 'medium');
        } catch (e) { }
    }

    function _getEffectiveThinkingModelDef() {
        return hubAiImageModeEnabled ? HUB_AI_IMAGE_THINKING_SPEC : _getActiveModelDef();
    }

    function _renderThinkingMenu() {
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap) return;
        const activeModel = _getEffectiveThinkingModelDef();
        const supportsThinking = _modelSupportsThinking(activeModel);
        if (!supportsThinking) {
            wrap.style.display = 'none';
            wrap.classList.remove('is-open', 'is-submenu-open');
            if (hubAiOpenMenu === 'thinking') {
                hubAiOpenMenu = null;
                hubAiThinkingSubmenuOpen = false;
            }
            return;
        }

        wrap.style.display = 'inline-flex';
        const efforts = _getModelThinkingEfforts(activeModel);
        const hasEfforts = efforts.length > 0;
        const effectiveEffort = hasEfforts ? _resolveEffectiveThinkingEffort(activeModel) : '';
        const effortMeta = effectiveEffort ? HUB_AI_EFFORT_META[effectiveEffort] : null;

        const isThinking = Boolean(hubAiThinkingEnabled);
        const triggerIcon = isThinking ? 'lightbulb' : 'bolt';
        const triggerLabelHtml = isThinking
            ? (effortMeta
                ? `<span>思考</span><span class="hub-ai-trigger-effort">${_safeEsc(effortMeta.short)}</span>`
                : '思考')
            : '快速';
        const isOpen = hubAiOpenMenu === 'thinking';
        const isSubOpen = Boolean(isOpen && hasEfforts && hubAiThinkingSubmenuOpen);

        wrap.classList.toggle('is-open', isOpen);
        wrap.classList.toggle('is-submenu-open', isSubOpen);

        const thinkingItemHtml = hasEfforts
            ? `
                <div class="hub-ai-submenu-anchor" onmouseenter="hoverHubAiThinkingSubmenu(true)" onmouseleave="hoverHubAiThinkingSubmenu(false)">
                    <button
                        type="button"
                        id="hub-ai-thinking-sub-trigger"
                        class="hub-ai-menu-item hub-ai-submenu-trigger ${isThinking ? 'is-selected' : ''}"
                        role="menuitem"
                        aria-haspopup="menu"
                        aria-expanded="${isSubOpen ? 'true' : 'false'}"
                        aria-controls="hub-ai-thinking-submenu"
                        onclick="toggleHubAiThinkingSubmenu(event)"
                    >
                        <span class="hub-ai-menu-item-leading material-symbols-rounded" aria-hidden="true">lightbulb</span>
                        <span class="hub-ai-menu-item-main">
                            <span class="hub-ai-menu-item-title">思考</span>
                            ${isThinking && effortMeta ? `<span class="hub-ai-menu-meta-text">${_safeEsc(effortMeta.short)}</span>` : ''}
                        </span>
                        <span class="material-symbols-rounded hub-ai-submenu-arrow" aria-hidden="true">chevron_right</span>
                    </button>
                    <div id="hub-ai-thinking-submenu" class="hub-ai-menu hub-ai-submenu" role="menu" aria-labelledby="hub-ai-thinking-sub-trigger" onclick="event.stopPropagation()">
                        <div class="hub-ai-menu-section-label">思考强度</div>
                        ${efforts.map(level => {
                            const meta = HUB_AI_EFFORT_META[level] || { label: level };
                            const selected = isThinking && effectiveEffort === level;
                            return `
                                <button
                                    type="button"
                                    class="hub-ai-menu-item ${selected ? 'is-selected' : ''}"
                                    role="menuitemradio"
                                    aria-checked="${selected ? 'true' : 'false'}"
                                    data-effort="${_safeEsc(level)}"
                                    onclick="selectHubAiThinkingMode(true, '${_safeEsc(level)}')"
                                >
                                    <span class="hub-ai-menu-item-main">
                                        <span class="hub-ai-menu-item-title">${_safeEsc(meta.label)}</span>
                                        <span class="hub-ai-menu-item-en">${_safeEsc(level)}</span>
                                    </span>
                                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>
            `
            : `
                <button
                    type="button"
                    class="hub-ai-menu-item ${isThinking ? 'is-selected' : ''}"
                    role="menuitemradio"
                    aria-checked="${isThinking ? 'true' : 'false'}"
                    onclick="selectHubAiThinkingMode(true, '')"
                >
                    <span class="hub-ai-menu-item-leading material-symbols-rounded" aria-hidden="true">lightbulb</span>
                    <span class="hub-ai-menu-item-main">
                        <span class="hub-ai-menu-item-title">思考</span>
                    </span>
                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${isThinking ? 'check' : ''}</span>
                </button>
            `;

        wrap.innerHTML = `
            <button
                type="button"
                id="btn-hub-ai-thinking-menu"
                class="hub-ai-menu-trigger hub-ai-thinking-trigger ${isThinking ? 'is-active' : ''}"
                aria-haspopup="menu"
                aria-expanded="${isOpen ? 'true' : 'false'}"
                aria-controls="hub-ai-thinking-menu"
                onclick="toggleHubAiThinkingMenu(event)"
                title="${isThinking ? `思考模式${effortMeta ? `（${effortMeta.label}）` : ''}` : '快速模式'}"
            >
                <span class="material-symbols-rounded hub-ai-thinking-trigger-icon" aria-hidden="true">${triggerIcon}</span>
                <span class="hub-ai-menu-trigger-label">${triggerLabelHtml}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-thinking-menu" class="hub-ai-menu hub-ai-menu-start hub-ai-thinking-menu" role="menu" aria-labelledby="btn-hub-ai-thinking-menu" onclick="event.stopPropagation()">
                <button
                    type="button"
                    class="hub-ai-menu-item ${!isThinking ? 'is-selected' : ''}"
                    role="menuitemradio"
                    aria-checked="${!isThinking ? 'true' : 'false'}"
                    onclick="selectHubAiThinkingMode(false, '')"
                >
                    <span class="hub-ai-menu-item-leading material-symbols-rounded" aria-hidden="true">bolt</span>
                    <span class="hub-ai-menu-item-main">
                        <span class="hub-ai-menu-item-title">快速</span>
                    </span>
                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${!isThinking ? 'check' : ''}</span>
                </button>
                ${thinkingItemHtml}
            </div>
        `;
    }

    function toggleHubAiThinkingMenu(event) {
        if (event) event.stopPropagation();
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== 'thinking';
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = 'thinking';
            hubAiThinkingSubmenuOpen = false;
            wrap.classList.add('is-open');
            const trig = wrap.querySelector('#btn-hub-ai-thinking-menu');
            const menu = wrap.querySelector('#hub-ai-thinking-menu');
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiThinkingMenu = toggleHubAiThinkingMenu;

    function _setHubAiThinkingSubmenuOpen(open) {
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap || hubAiOpenMenu !== 'thinking') return;
        hubAiThinkingSubmenuOpen = Boolean(open);
        wrap.classList.toggle('is-submenu-open', hubAiThinkingSubmenuOpen);
        const subTrig = wrap.querySelector('#hub-ai-thinking-sub-trigger');
        if (subTrig) subTrig.setAttribute('aria-expanded', hubAiThinkingSubmenuOpen ? 'true' : 'false');
        if (hubAiThinkingSubmenuOpen) {
            const submenu = wrap.querySelector('#hub-ai-thinking-submenu');
            if (submenu) {
                submenu.classList.remove('is-flip-left');
                requestAnimationFrame(() => {
                    const rect = submenu.getBoundingClientRect();
                    const vw = window.innerWidth || document.documentElement.clientWidth || 375;
                    if (rect.right > vw - 8) {
                        submenu.classList.add('is-flip-left');
                    }
                });
            }
        }
    }

    function hoverHubAiThinkingSubmenu(enter) {
        if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
        if (window.innerWidth < 768) return;
        _setHubAiThinkingSubmenuOpen(enter);
    }
    window.hoverHubAiThinkingSubmenu = hoverHubAiThinkingSubmenu;

    function toggleHubAiThinkingSubmenu(event) {
        if (event) event.stopPropagation();
        _setHubAiThinkingSubmenuOpen(!hubAiThinkingSubmenuOpen);
    }
    window.toggleHubAiThinkingSubmenu = toggleHubAiThinkingSubmenu;

    function selectHubAiThinkingMode(enable, effort) {
        const activeModel = _getEffectiveThinkingModelDef();
        if (!_modelSupportsThinking(activeModel)) {
            hubAiThinkingEnabled = false;
        } else {
            hubAiThinkingEnabled = Boolean(enable);
            if (enable && effort && ['low', 'medium', 'high'].includes(effort)) {
                hubAiThinkingEffort = effort;
            }
        }
        _persistHubAiThinkingPrefs();
        _closeAllHubAiMenus();
        _updateComposerMetaUI();
    }
    window.selectHubAiThinkingMode = selectHubAiThinkingMode;

    function toggleHubAiThinking() {
        selectHubAiThinkingMode(!hubAiThinkingEnabled, hubAiThinkingEffort);
    }
    window.toggleHubAiThinking = toggleHubAiThinking;

    function _persistHubAiSearchPref() {
        try {
            const val = hubAiSearchEnabled ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_search', val);
            }
            localStorage.setItem('vocab_hub_ai_search', val);
        } catch (e) { }
    }

    function _persistHubAiWordtracePref() {
        try {
            const val = hubAiWordtraceEnabled ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_wordtrace', val);
            }
            localStorage.setItem('vocab_hub_ai_wordtrace', val);
        } catch (e) { }
    }

    function _persistHubAiImagePref() {
        try {
            const enabledVal = hubAiImageModeEnabled ? '1' : '0';
            const pairs = [
                ['vocab_hub_ai_image_mode', enabledVal],
                ['vocab_hub_ai_image_ratio', hubAiImageRatio || 'auto'],
                ['vocab_hub_ai_image_size', hubAiImageSize || '1K'],
                ['vocab_hub_ai_image_format', hubAiImageOutputFormat || 'both'],
                ['vocab_hub_ai_image_bg', hubAiImageBackground || 'auto'],
                ['vocab_hub_ai_image_web_search', hubAiImageWebSearch ? '1' : '0'],
                ['vocab_hub_ai_image_img_search', hubAiImageImgSearch ? '1' : '0']
            ];
            for (let i = 0; i < pairs.length; i++) {
                const [k, v] = pairs[i];
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) SafeStorage.setItem(k, v);
                localStorage.setItem(k, v);
            }
        } catch (e) { }
    }

    function _getActiveImageSizeDef() {
        return HUB_AI_IMAGE_SIZES.find(s => s.value === hubAiImageSize) || HUB_AI_IMAGE_SIZES[0];
    }

    function toggleHubAiSearch() {
        const activeModel = _getActiveModelDef();
        if (!_modelSupportsSearch(activeModel)) {
            hubAiSearchEnabled = false;
            _persistHubAiSearchPref();
            _updateComposerMetaUI();
            return;
        }
        hubAiSearchEnabled = !hubAiSearchEnabled;
        if (hubAiSearchEnabled) {
            if (hubAiWordtraceEnabled) {
                hubAiWordtraceEnabled = false;
                _persistHubAiWordtracePref();
                _closeHubAiMentionPopover();
                _closeHubAiLinkEditor();
            }
            if (hubAiImageModeEnabled) {
                hubAiImageModeEnabled = false;
                _persistHubAiImagePref();
                _ensureModelSelect({ forceSync: true });
            }
        }
        _persistHubAiSearchPref();
        _updateComposerMetaUI();
        _renderActiveMessages({ scrollMode: 'preserve' });
    }
    window.toggleHubAiSearch = toggleHubAiSearch;

    function toggleHubAiImageMode() {
        hubAiImageModeEnabled = !hubAiImageModeEnabled;
        if (hubAiImageModeEnabled) {
            if (hubAiSearchEnabled) {
                hubAiSearchEnabled = false;
                _persistHubAiSearchPref();
            }
            if (hubAiWordtraceEnabled) {
                hubAiWordtraceEnabled = false;
                _persistHubAiWordtracePref();
                _closeHubAiMentionPopover();
                _closeHubAiLinkEditor();
            }
        }
        _closeAllHubAiMenus();
        _persistHubAiImagePref();
        _ensureModelSelect({ forceSync: true });
        _updateComposerMetaUI();
        _renderActiveMessages({ scrollMode: 'preserve' });
    }
    window.toggleHubAiImageMode = toggleHubAiImageMode;

    function _renderImageOptionMenus() {
        const ratioWrap = document.getElementById('hub-ai-img-ratio-wrap');
        const sizeWrap = document.getElementById('hub-ai-img-size-wrap');
        const moreWrap = document.getElementById('hub-ai-img-more-wrap');
        if (!hubAiImageModeEnabled) {
            if (ratioWrap) { ratioWrap.style.display = 'none'; ratioWrap.classList.remove('is-open'); }
            if (sizeWrap) { sizeWrap.style.display = 'none'; sizeWrap.classList.remove('is-open'); }
            if (moreWrap) { moreWrap.style.display = 'none'; moreWrap.classList.remove('is-open'); }
            return;
        }
        if (ratioWrap) {
            const isOpen = hubAiOpenMenu === 'img-ratio';
            const curRatioObj = HUB_AI_IMAGE_RATIOS.find(r => r.value === hubAiImageRatio) || HUB_AI_IMAGE_RATIOS[0];
            ratioWrap.style.display = 'inline-flex';
            ratioWrap.classList.toggle('is-open', isOpen);
            ratioWrap.innerHTML = `
                <button
                    type="button"
                    id="hub-ai-img-ratio-trigger"
                    class="hub-ai-menu-trigger hub-ai-img-opt-trigger"
                    aria-haspopup="menu"
                    aria-expanded="${isOpen ? 'true' : 'false'}"
                    aria-controls="hub-ai-img-ratio-menu"
                    onclick="toggleHubAiImageOptMenu('img-ratio', event)"
                    title="选择画面比例"
                >
                    <span class="hub-ai-menu-trigger-label">${_safeEsc(curRatioObj.label)}</span>
                    <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
                </button>
                <div id="hub-ai-img-ratio-menu" class="hub-ai-menu hub-ai-menu-start" role="menu" aria-labelledby="hub-ai-img-ratio-trigger" onclick="event.stopPropagation()">
                    <div class="hub-ai-menu-section-label">画面比例</div>
                    ${HUB_AI_IMAGE_RATIOS.map(r => {
                        const sel = r.value === hubAiImageRatio;
                        return `
                            <button type="button" class="hub-ai-menu-item ${sel ? 'is-selected' : ''}" role="menuitemradio" aria-checked="${sel ? 'true' : 'false'}" onclick="selectHubAiImageRatio('${_safeEsc(r.value)}')">
                                <span class="hub-ai-menu-item-main">
                                    <span class="hub-ai-menu-item-title">${_safeEsc(r.label)}</span>
                                    <span class="hub-ai-menu-item-en">${_safeEsc(r.desc)}</span>
                                </span>
                                <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${sel ? 'check' : ''}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            `;
        }
        if (sizeWrap) {
            const isOpen = hubAiOpenMenu === 'img-size';
            const curSize = _getActiveImageSizeDef();
            sizeWrap.style.display = 'inline-flex';
            sizeWrap.classList.toggle('is-open', isOpen);
            sizeWrap.innerHTML = `
                <button
                    type="button"
                    id="hub-ai-img-size-trigger"
                    class="hub-ai-menu-trigger hub-ai-img-opt-trigger"
                    aria-haspopup="menu"
                    aria-expanded="${isOpen ? 'true' : 'false'}"
                    aria-controls="hub-ai-img-size-menu"
                    onclick="toggleHubAiImageOptMenu('img-size', event)"
                    title="清晰度 ${curSize.label}（${curSize.coins} 词币/张）"
                >
                    <span class="hub-ai-menu-trigger-label">${_safeEsc(curSize.short)}</span>
                    <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
                </button>
                <div id="hub-ai-img-size-menu" class="hub-ai-menu hub-ai-menu-start" role="menu" aria-labelledby="hub-ai-img-size-trigger" onclick="event.stopPropagation()">
                    <div class="hub-ai-menu-section-label">清晰度（按张计费）</div>
                    ${HUB_AI_IMAGE_SIZES.map(s => {
                        const sel = s.value === hubAiImageSize;
                        return `
                            <button type="button" class="hub-ai-menu-item ${sel ? 'is-selected' : ''}" role="menuitemradio" aria-checked="${sel ? 'true' : 'false'}" onclick="selectHubAiImageSize('${_safeEsc(s.value)}')">
                                <span class="hub-ai-menu-item-main">
                                    <span class="hub-ai-menu-item-title">${_safeEsc(s.label)}</span>
                                    <span class="hub-ai-menu-meta-text">${s.coins}币/张</span>
                                </span>
                                <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${sel ? 'check' : ''}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            `;
        }
        if (moreWrap) {
            moreWrap.style.display = 'inline-flex';
            if (moreWrap.dataset.rendered !== '1') {
                moreWrap.innerHTML = `
                    <button
                        type="button"
                        id="hub-ai-img-more-trigger"
                        class="hub-ai-menu-trigger hub-ai-img-opt-trigger"
                        aria-haspopup="menu"
                        aria-expanded="false"
                        aria-controls="hub-ai-img-more-menu"
                        onclick="toggleHubAiImageOptMenu('img-more', event)"
                        title="生图高级设置（输出格式、背景、搜索工具）"
                    >
                        <span class="material-symbols-rounded hub-ai-img-opt-icon" aria-hidden="true">tune</span>
                        <span class="hub-ai-menu-trigger-label hub-ai-mode-label">设置</span>
                        <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
                    </button>
                    <div id="hub-ai-img-more-menu" class="hub-ai-menu hub-ai-menu-start hub-ai-img-settings-menu" role="menu" aria-labelledby="hub-ai-img-more-trigger" onclick="event.stopPropagation()">
                        <div class="hub-ai-img-setting-group">
                            <div class="hub-ai-img-setting-label">输出格式</div>
                            <div class="hub-ai-img-seg-group" role="group" aria-label="输出格式">
                                ${HUB_AI_IMAGE_OUTPUT_FORMATS.map(opt => `
                                    <button type="button" class="hub-ai-img-seg-btn" data-img-opt="outputFormat" data-img-val="${opt.value}" aria-pressed="false" onclick="setHubAiImageOption('outputFormat', '${opt.value}')">${opt.label}</button>
                                `).join('')}
                            </div>
                        </div>
                        <div class="hub-ai-img-setting-group">
                            <div class="hub-ai-img-setting-label">背景</div>
                            <div class="hub-ai-img-seg-group" role="group" aria-label="背景设置">
                                ${HUB_AI_IMAGE_BACKGROUNDS.map(opt => `
                                    <button type="button" class="hub-ai-img-seg-btn" data-img-opt="background" data-img-val="${opt.value}" aria-pressed="false" onclick="setHubAiImageOption('background', '${opt.value}')">${opt.label}</button>
                                `).join('')}
                            </div>
                        </div>
                        <div class="hub-ai-img-setting-divider" aria-hidden="true"></div>
                        <div class="hub-ai-img-switch-list">
                            <button type="button" class="hub-ai-img-switch-row" data-img-switch="webSearch" role="menuitemcheckbox" aria-checked="false" onclick="setHubAiImageOption('webSearch')">
                                <span class="hub-ai-img-switch-left">
                                    <span class="material-symbols-rounded" aria-hidden="true">language</span>
                                    <span class="hub-ai-img-switch-text">Google Search</span>
                                </span>
                                <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                            </button>
                            <button type="button" class="hub-ai-img-switch-row" data-img-switch="imageSearch" role="menuitemcheckbox" aria-checked="false" onclick="setHubAiImageOption('imageSearch')">
                                <span class="hub-ai-img-switch-left">
                                    <span class="material-symbols-rounded" aria-hidden="true">search</span>
                                    <span class="hub-ai-img-switch-text">Image Search</span>
                                </span>
                                <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                            </button>
                        </div>
                    </div>
                `;
                moreWrap.dataset.rendered = '1';
            }
            _syncHubAiImageMoreMenuUI();
        }
    }

    function _syncHubAiImageMoreMenuUI() {
        const moreWrap = document.getElementById('hub-ai-img-more-wrap');
        if (!moreWrap || moreWrap.dataset.rendered !== '1') return;
        const isOpen = hubAiOpenMenu === 'img-more';
        const hasCustomImgOpts = hubAiImageBackground !== 'auto'
            || hubAiImageOutputFormat !== 'both'
            || hubAiImageWebSearch
            || hubAiImageImgSearch;
        const summaryLabel = hubAiImageBackground === 'transparent'
            ? '透明'
            : (hubAiImageImgSearch ? '搜图' : (hubAiImageWebSearch ? '联网' : '设置'));
        moreWrap.classList.toggle('is-open', isOpen);
        const trigger = moreWrap.querySelector('#hub-ai-img-more-trigger');
        if (trigger) {
            trigger.classList.toggle('is-active', hasCustomImgOpts);
            trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            const labelEl = trigger.querySelector('.hub-ai-menu-trigger-label');
            if (labelEl && labelEl.textContent !== summaryLabel) {
                labelEl.textContent = summaryLabel;
            }
        }
        moreWrap.querySelectorAll('[data-img-opt="outputFormat"]').forEach(btn => {
            const active = btn.dataset.imgVal === hubAiImageOutputFormat;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        moreWrap.querySelectorAll('[data-img-opt="background"]').forEach(btn => {
            const active = btn.dataset.imgVal === hubAiImageBackground;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const webSwitch = moreWrap.querySelector('[data-img-switch="webSearch"]');
        if (webSwitch) webSwitch.setAttribute('aria-checked', hubAiImageWebSearch ? 'true' : 'false');
        const imgSwitch = moreWrap.querySelector('[data-img-switch="imageSearch"]');
        if (imgSwitch) imgSwitch.setAttribute('aria-checked', hubAiImageImgSearch ? 'true' : 'false');
    }

    function toggleHubAiImageOptMenu(menuKey, event) {
        if (event) event.stopPropagation();
        const cfgMap = {
            'img-ratio': ['hub-ai-img-ratio-wrap', '#hub-ai-img-ratio-trigger', '#hub-ai-img-ratio-menu'],
            'img-size': ['hub-ai-img-size-wrap', '#hub-ai-img-size-trigger', '#hub-ai-img-size-menu'],
            'img-more': ['hub-ai-img-more-wrap', '#hub-ai-img-more-trigger', '#hub-ai-img-more-menu']
        };
        const cfg = cfgMap[menuKey];
        if (!cfg) return;
        const wrap = document.getElementById(cfg[0]);
        if (!wrap) return;
        const willOpen = hubAiOpenMenu !== menuKey;
        _closeAllHubAiMenus();
        if (willOpen) {
            hubAiOpenMenu = menuKey;
            wrap.classList.add('is-open');
            const trig = wrap.querySelector(cfg[1]);
            const menu = wrap.querySelector(cfg[2]);
            if (trig) trig.setAttribute('aria-expanded', 'true');
            _syncHubAiMenuPosition(menu, trig);
        }
    }
    window.toggleHubAiImageOptMenu = toggleHubAiImageOptMenu;

    function setHubAiImageOption(key, value) {
        if (key === 'outputFormat' && (value === 'both' || value === 'image')) {
            hubAiImageOutputFormat = value;
        } else if (key === 'background' && ['auto', 'opaque', 'transparent'].includes(value)) {
            hubAiImageBackground = value;
        } else if (key === 'webSearch') {
            hubAiImageWebSearch = typeof value === 'boolean' ? value : !hubAiImageWebSearch;
        } else if (key === 'imageSearch') {
            hubAiImageImgSearch = typeof value === 'boolean' ? value : !hubAiImageImgSearch;
        }
        _persistHubAiImagePref();
        _syncHubAiImageMoreMenuUI();
        requestAnimationFrame(_syncComposerToolbarCompact);
    }
    window.setHubAiImageOption = setHubAiImageOption;

    function selectHubAiImageRatio(ratio) {
        if (HUB_AI_IMAGE_RATIOS.some(r => r.value === ratio)) {
            hubAiImageRatio = ratio;
            _persistHubAiImagePref();
        }
        _closeAllHubAiMenus();
        _updateComposerMetaUI();
    }
    window.selectHubAiImageRatio = selectHubAiImageRatio;

    function selectHubAiImageSize(size) {
        if (HUB_AI_IMAGE_SIZES.some(s => s.value === size)) {
            hubAiImageSize = size;
            _persistHubAiImagePref();
        }
        _closeAllHubAiMenus();
        _updateComposerMetaUI();
    }
    window.selectHubAiImageSize = selectHubAiImageSize;

    const HUB_AI_MAX_LINKED_WORDS = 6;

    function _getHubAiInputEl() {
        return document.getElementById('hub-ai-input');
    }

    function _getHubAiInputPlainText() {
        const el = _getHubAiInputEl();
        if (!el) return '';
        if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
            return String(el.value || '');
        }
        let out = '';
        const walk = (node) => {
            if (!node) return;
            if (node.nodeType === Node.TEXT_NODE) {
                out += String(node.nodeValue || '').replace(/\u200B/g, '');
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            if (node.classList && node.classList.contains('hub-ai-word-link-token')) {
                out += String(node.dataset.word || node.textContent || '');
                return;
            }
            const tag = node.tagName;
            if (tag === 'BR') {
                out += '\n';
                return;
            }
            const isBlock = tag === 'DIV' || tag === 'P';
            if (isBlock && out.length > 0 && !out.endsWith('\n')) {
                out += '\n';
            }
            for (let i = 0; i < node.childNodes.length; i++) {
                walk(node.childNodes[i]);
            }
        };
        walk(el);
        return out.replace(/\u00A0/g, ' ');
    }

    function _getHubAiInputLinkedWords() {
        const el = _getHubAiInputEl();
        if (!el) return [];
        const tokens = el.querySelectorAll('.hub-ai-word-link-token');
        const list = [];
        const seen = new Set();
        tokens.forEach(tok => {
            const word = String(tok.dataset.word || tok.textContent || '').trim();
            if (!word) return;
            const k = word.toLowerCase();
            if (seen.has(k)) return;
            seen.add(k);
            const books = tok.dataset.books ? tok.dataset.books.split('\u001F').filter(Boolean) : [];
            const resolved = (window.AiKbManager && typeof window.AiKbManager.lookupExact === 'function')
                ? window.AiKbManager.lookupExact(word, { allowShici: true })
                : null;
            if (resolved) {
                list.push(resolved);
            } else {
                list.push({
                    key: tok.dataset.key || `en:${k}`,
                    word,
                    meaning: '',
                    books,
                    extra: '',
                    isShici: false
                });
            }
        });
        return list.slice(0, HUB_AI_MAX_LINKED_WORDS);
    }

    function _syncHubAiInputEmptyState() {
        const el = _getHubAiInputEl();
        if (!el || el.tagName === 'TEXTAREA') return;
        const hasTokens = Boolean(el.querySelector('.hub-ai-word-link-token'));
        const text = _getHubAiInputPlainText().replace(/\n/g, '');
        const isEmpty = !hasTokens && text.length === 0;
        if (isEmpty && el.innerHTML !== '') {
            el.innerHTML = '';
        }
        el.classList.toggle('is-empty', isEmpty);
    }

    function _clearHubAiInput() {
        const el = _getHubAiInputEl();
        if (!el) return;
        if (el.tagName === 'TEXTAREA') {
            el.value = '';
        } else {
            el.innerHTML = '';
            el.classList.add('is-empty');
        }
        _autoResizeComposer();
    }

    function insertHubAiVoiceText(rawText) {
        const clean = String(rawText || '').trim();
        if (!clean) return;
        const el = _getHubAiInputEl();
        if (!el) return;
        if (el.tagName === 'TEXTAREA') {
            const val = el.value || '';
            const start = typeof el.selectionStart === 'number' ? el.selectionStart : val.length;
            const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : val.length;
            el.value = val.slice(0, start) + clean + val.slice(end);
            const pos = start + clean.length;
            try {
                el.focus();
                el.setSelectionRange(pos, pos);
            } catch (e) { }
        } else {
            try { el.focus(); } catch (e) { }
            const sel = window.getSelection();
            let insertedAtSelection = false;
            if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                if (el.contains(range.commonAncestorContainer)) {
                    range.deleteContents();
                    const textNode = document.createTextNode(clean);
                    range.insertNode(textNode);
                    range.setStartAfter(textNode);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                    insertedAtSelection = true;
                }
            }
            if (!insertedAtSelection) {
                const textNode = document.createTextNode(clean);
                el.appendChild(textNode);
                try {
                    const range = document.createRange();
                    range.setStartAfter(textNode);
                    range.collapse(true);
                    if (sel) {
                        sel.removeAllRanges();
                        sel.addRange(range);
                    }
                } catch (e) { }
            }
        }
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        _refreshHubAiMentionMenu(el);
    }
    window.insertHubAiVoiceText = insertHubAiVoiceText;

    function _placeCaretAfterNode(node, ensureTrailingSpace = false) {
        const el = _getHubAiInputEl();
        if (!el || !node || !node.parentNode) return;
        let next = node.nextSibling;
        if (ensureTrailingSpace) {
            if (next && next.nodeType === Node.TEXT_NODE) {
                if (!/^\s/.test(next.nodeValue || '')) {
                    next.nodeValue = ' ' + (next.nodeValue || '');
                }
            } else {
                next = document.createTextNode(' ');
                node.parentNode.insertBefore(next, node.nextSibling);
            }
        } else if (!next || next.nodeType !== Node.TEXT_NODE) {
            next = document.createTextNode('');
            node.parentNode.insertBefore(next, node.nextSibling);
        }
        try {
            el.focus();
            const sel = window.getSelection();
            if (sel) {
                const range = document.createRange();
                const offset = ensureTrailingSpace ? Math.min(1, (next.nodeValue || '').length) : 0;
                range.setStart(next, offset);
                range.collapse(true);
                sel.removeAllRanges();
                sel.addRange(range);
            }
        } catch (e) { }
    }

    function _createWordLinkTokenEl(item) {
        const span = document.createElement('span');
        span.className = 'hub-ai-word-link-token';
        span.setAttribute('contenteditable', 'false');
        span.dataset.word = item.word || '';
        span.dataset.key = item.key || `en:${String(item.word || '').toLowerCase()}`;
        span.dataset.books = Array.isArray(item.books) ? item.books.slice(0, 4).join('\u001F') : '';
        span.title = '点击编辑词条链接';
        span.textContent = item.word || '';
        return span;
    }

    function _highlightMentionMatch(text, query) {
        const raw = String(text || '');
        const q = String(query || '').trim();
        if (!q) return _safeEsc(raw);
        const idx = raw.toLowerCase().indexOf(q.toLowerCase());
        if (idx < 0) return _safeEsc(raw);
        return `${_safeEsc(raw.slice(0, idx))}<mark>${_safeEsc(raw.slice(idx, idx + q.length))}</mark>${_safeEsc(raw.slice(idx + q.length))}`;
    }

    function _formatCompactBookLabel(books) {
        if (!Array.isArray(books) || books.length === 0) return '';
        return books.length > 1 ? `${books[0]} +${books.length - 1}` : books[0];
    }

    function _closeHubAiMentionPopover() {
        if (hubAiMentionDebounceTimer) {
            clearTimeout(hubAiMentionDebounceTimer);
            hubAiMentionDebounceTimer = null;
        }
        hubAiMentionOpen = false;
        hubAiMentionQuery = '';
        hubAiMentionNode = null;
        hubAiMentionStart = -1;
        hubAiMentionEnd = -1;
        hubAiMentionItems = [];
        hubAiMentionActiveIdx = 0;
        const pop = document.getElementById('hub-ai-mention-popover');
        if (pop) pop.hidden = true;
        const ta = _getHubAiInputEl();
        if (ta) {
            ta.setAttribute('aria-expanded', 'false');
            ta.removeAttribute('aria-activedescendant');
        }
    }

    function _closeHubAiLinkEditor({ restoreFocus = false } = {}) {
        const prevToken = hubAiEditingLinkToken;
        if (prevToken) {
            prevToken.classList.remove('is-editing');
            hubAiEditingLinkToken = null;
        }
        hubAiLinkEditorItems = [];
        hubAiLinkEditorActiveIdx = 0;
        const editor = document.getElementById('hub-ai-link-editor');
        if (editor) editor.hidden = true;
        if (restoreFocus && prevToken && prevToken.isConnected) {
            _placeCaretAfterNode(prevToken, false);
        }
    }

    function _renderHubAiLinkEditorList(query) {
        const listEl = document.getElementById('hub-ai-link-editor-list');
        if (!listEl) return;
        if (window.AiKbManager && typeof window.AiKbManager.search === 'function') {
            hubAiLinkEditorItems = window.AiKbManager.search(query, { limit: 6, includeShici: true });
        } else {
            hubAiLinkEditorItems = [];
        }
        hubAiLinkEditorActiveIdx = 0;
        if (!hubAiLinkEditorItems.length) {
            listEl.innerHTML = '<div class="hub-ai-mention-empty">无匹配词条</div>';
            return;
        }
        listEl.innerHTML = hubAiLinkEditorItems.map((item, idx) => {
            const bookText = _formatCompactBookLabel(item.books);
            return `
                <button
                    type="button"
                    class="hub-ai-mention-item ${idx === hubAiLinkEditorActiveIdx ? 'is-active' : ''}"
                    role="option"
                    aria-selected="${idx === hubAiLinkEditorActiveIdx ? 'true' : 'false'}"
                    onmousedown="event.preventDefault()"
                    onclick="replaceActiveHubAiLink(${idx})"
                >
                    <span class="hub-ai-mention-word">${_highlightMentionMatch(item.word, query)}</span>
                    <span class="hub-ai-mention-meaning">${_safeEsc(item.meaning)}</span>
                    ${bookText ? `<span class="hub-ai-mention-book">${_safeEsc(bookText)}</span>` : ''}
                </button>
            `;
        }).join('');
    }

    function _openHubAiLinkEditor(tokenEl) {
        if (!tokenEl) return;
        _closeHubAiMentionPopover();
        if (hubAiEditingLinkToken && hubAiEditingLinkToken !== tokenEl) {
            hubAiEditingLinkToken.classList.remove('is-editing');
        }
        hubAiEditingLinkToken = tokenEl;
        tokenEl.classList.add('is-editing');

        const word = String(tokenEl.dataset.word || tokenEl.textContent || '').trim();
        const entry = (window.AiKbManager && typeof window.AiKbManager.lookupExact === 'function')
            ? window.AiKbManager.lookupExact(word, { allowShici: true })
            : null;

        const editor = document.getElementById('hub-ai-link-editor');
        const wordEl = document.getElementById('hub-ai-link-editor-word');
        const booksEl = document.getElementById('hub-ai-link-editor-books');
        const meaningEl = document.getElementById('hub-ai-link-editor-meaning');
        const searchInp = document.getElementById('hub-ai-link-editor-input');
        if (!editor) return;

        if (wordEl) wordEl.textContent = word;
        if (booksEl) {
            const books = entry ? entry.books : (tokenEl.dataset.books ? tokenEl.dataset.books.split('\u001F').filter(Boolean) : []);
            booksEl.textContent = _formatCompactBookLabel(books);
        }
        if (meaningEl) {
            meaningEl.textContent = entry && entry.meaning ? entry.meaning : '已链接词迹词条';
            meaningEl.style.display = meaningEl.textContent ? '' : 'none';
        }
        if (searchInp) searchInp.value = '';
        _renderHubAiLinkEditorList(word);
        editor.hidden = false;
        if (searchInp) {
            setTimeout(() => { try { searchInp.focus(); } catch (e) { } }, 10);
        }
    }

    function replaceActiveHubAiLink(idx) {
        const item = hubAiLinkEditorItems[idx];
        const tok = hubAiEditingLinkToken;
        if (!item || !tok || !tok.isConnected) {
            _closeHubAiLinkEditor();
            return;
        }
        tok.dataset.word = item.word || '';
        tok.dataset.key = item.key || `en:${String(item.word || '').toLowerCase()}`;
        tok.dataset.books = Array.isArray(item.books) ? item.books.slice(0, 4).join('\u001F') : '';
        tok.textContent = item.word || '';
        _closeHubAiLinkEditor({ restoreFocus: true });
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
    }
    window.replaceActiveHubAiLink = replaceActiveHubAiLink;

    function openActiveHubAiLinkInDict() {
        const tok = hubAiEditingLinkToken;
        const word = tok ? String(tok.dataset.word || tok.textContent || '').trim() : '';
        _closeHubAiLinkEditor();
        if (word) openHubAiLinkedWord(word);
    }
    window.openActiveHubAiLinkInDict = openActiveHubAiLinkInDict;

    function unlinkActiveHubAiLink() {
        const tok = hubAiEditingLinkToken;
        if (!tok || !tok.parentNode) {
            _closeHubAiLinkEditor();
            return;
        }
        const plain = document.createTextNode(String(tok.dataset.word || tok.textContent || ''));
        tok.parentNode.replaceChild(plain, tok);
        hubAiEditingLinkToken = null;
        _closeHubAiLinkEditor();
        _syncHubAiInputEmptyState();
        const el = _getHubAiInputEl();
        if (el) {
            try {
                el.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    range.setStart(plain, plain.nodeValue.length);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            } catch (e) { }
        }
    }
    window.unlinkActiveHubAiLink = unlinkActiveHubAiLink;

    function deleteActiveHubAiLink() {
        const tok = hubAiEditingLinkToken;
        if (!tok || !tok.parentNode) {
            _closeHubAiLinkEditor();
            return;
        }
        const parent = tok.parentNode;
        const prev = tok.previousSibling;
        const next = tok.nextSibling;
        parent.removeChild(tok);
        hubAiEditingLinkToken = null;
        _closeHubAiLinkEditor();
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        const el = _getHubAiInputEl();
        if (el) {
            try {
                el.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    if (next && next.nodeType === Node.TEXT_NODE) {
                        range.setStart(next, 0);
                    } else if (prev && prev.nodeType === Node.TEXT_NODE) {
                        range.setStart(prev, prev.nodeValue.length);
                    } else {
                        range.selectNodeContents(el);
                        range.collapse(false);
                    }
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            } catch (e) { }
        }
    }
    window.deleteActiveHubAiLink = deleteActiveHubAiLink;

    function openHubAiLinkedWord(word) {
        const clean = String(word || '').trim();
        if (!clean) return;
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        if (typeof window.jumpToSearch === 'function') {
            window.jumpToSearch(clean);
        }
    }
    window.openHubAiLinkedWord = openHubAiLinkedWord;

    function _detectHubAiMentionTrigger(el) {
        if (!hubAiWordtraceEnabled || !el) return null;
        const sel = window.getSelection ? window.getSelection() : null;
        if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
        let node = sel.anchorNode;
        let offset = sel.anchorOffset;
        if (!node || !el.contains(node)) return null;
        if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.closest && node.closest('.hub-ai-word-link-token')) return null;
            if (offset > 0 && node.childNodes[offset - 1] && node.childNodes[offset - 1].nodeType === Node.TEXT_NODE) {
                node = node.childNodes[offset - 1];
                offset = node.nodeValue.length;
            } else {
                return null;
            }
        }
        if (node.nodeType !== Node.TEXT_NODE) return null;
        if (node.parentElement && node.parentElement.closest('.hub-ai-word-link-token')) return null;

        const val = String(node.nodeValue || '');
        if (offset <= 0) return null;
        const scanStart = Math.max(0, offset - 36);
        let atIdx = -1;
        for (let i = offset - 1; i >= scanStart; i--) {
            const ch = val[i];
            if (ch === '\n' || ch === '\r') break;
            if (ch === '@') {
                atIdx = i;
                break;
            }
        }
        if (atIdx < 0) return null;
        // 避免邮箱地址如 abc@example.com 误触发；允许行首、空白、标点、汉字或链接词条后紧跟 @
        if (atIdx > 0) {
            const prev = val[atIdx - 1];
            if (/[A-Za-z0-9._+-]/.test(prev)) return null;
        }
        const query = val.slice(atIdx + 1, offset).replace(/\u00A0/g, ' ');
        if (query.length > 32) return null;
        if ((query.match(/\s/g) || []).length > 3) return null;
        return { node, start: atIdx, end: offset, query };
    }

    function _syncHubAiMentionActiveItem(scrollIntoView = true) {
        const listEl = document.getElementById('hub-ai-mention-list');
        const ta = _getHubAiInputEl();
        if (!listEl) return;
        const btns = listEl.querySelectorAll('.hub-ai-mention-item');
        btns.forEach((btn, idx) => {
            const active = idx === hubAiMentionActiveIdx;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
            if (active && scrollIntoView && typeof btn.scrollIntoView === 'function') {
                btn.scrollIntoView({ block: 'nearest' });
            }
        });
        if (ta) {
            if (hubAiMentionOpen && btns[hubAiMentionActiveIdx]) {
                ta.setAttribute('aria-activedescendant', btns[hubAiMentionActiveIdx].id);
            } else {
                ta.removeAttribute('aria-activedescendant');
            }
        }
    }

    function _renderHubAiMentionMenu() {
        const pop = document.getElementById('hub-ai-mention-popover');
        const listEl = document.getElementById('hub-ai-mention-list');
        const ta = _getHubAiInputEl();
        if (!pop || !listEl) return;

        const kbStatus = (window.AiKbManager && typeof window.AiKbManager.getStatus === 'function')
            ? window.AiKbManager.getStatus()
            : { ready: false, loading: false, entryCount: 0 };

        if (!hubAiMentionItems.length) {
            listEl.innerHTML = `<div class="hub-ai-mention-empty">${kbStatus.loading ? '正在加载词库...' : '无匹配词条'}</div>`;
        } else {
            if (hubAiMentionActiveIdx < 0 || hubAiMentionActiveIdx >= hubAiMentionItems.length) {
                hubAiMentionActiveIdx = 0;
            }
            listEl.innerHTML = hubAiMentionItems.map((item, idx) => {
                const isActive = idx === hubAiMentionActiveIdx;
                const bookText = _formatCompactBookLabel(item.books);
                return `
                    <button
                        type="button"
                        id="hub-ai-mention-opt-${idx}"
                        class="hub-ai-mention-item ${isActive ? 'is-active' : ''}"
                        role="option"
                        aria-selected="${isActive ? 'true' : 'false'}"
                        onmouseenter="hoverHubAiMentionItem(${idx})"
                        onclick="selectHubAiMentionItem(${idx})"
                    >
                        <span class="hub-ai-mention-word">${_highlightMentionMatch(item.word, hubAiMentionQuery)}</span>
                        <span class="hub-ai-mention-meaning">${_safeEsc(item.meaning)}</span>
                        ${bookText ? `<span class="hub-ai-mention-book">${_safeEsc(bookText)}</span>` : ''}
                    </button>
                `;
            }).join('');
        }

        pop.hidden = false;
        hubAiMentionOpen = true;
        if (ta) {
            ta.setAttribute('aria-expanded', 'true');
            if (hubAiMentionItems.length > 0) {
                ta.setAttribute('aria-activedescendant', `hub-ai-mention-opt-${hubAiMentionActiveIdx}`);
            } else {
                ta.removeAttribute('aria-activedescendant');
            }
        }
    }

    function hoverHubAiMentionItem(idx) {
        if (!hubAiMentionOpen || idx === hubAiMentionActiveIdx) return;
        hubAiMentionActiveIdx = idx;
        _syncHubAiMentionActiveItem(false);
    }
    window.hoverHubAiMentionItem = hoverHubAiMentionItem;

    function selectHubAiMentionItem(idx) {
        const item = hubAiMentionItems[idx];
        const el = _getHubAiInputEl();
        if (!item || !el) {
            _closeHubAiMentionPopover();
            return;
        }
        const existingLinked = _getHubAiInputLinkedWords();
        const alreadyLinked = existingLinked.some(x => x.word.toLowerCase() === item.word.toLowerCase());
        if (!alreadyLinked && existingLinked.length >= HUB_AI_MAX_LINKED_WORDS) {
            if (typeof showToast === 'function') showToast(`单次最多链接 ${HUB_AI_MAX_LINKED_WORDS} 个词条`);
            _closeHubAiMentionPopover();
            return;
        }

        let node = hubAiMentionNode;
        let start = hubAiMentionStart;
        let end = hubAiMentionEnd;
        if (!node || !node.isConnected || !el.contains(node)) {
            const live = _detectHubAiMentionTrigger(el);
            if (live) {
                node = live.node;
                start = live.start;
                end = live.end;
            }
        }

        const tokenEl = _createWordLinkTokenEl(item);
        if (node && node.nodeType === Node.TEXT_NODE && node.parentNode && start >= 0 && end >= start) {
            const val = String(node.nodeValue || '');
            const beforeText = val.slice(0, start);
            const afterText = val.slice(end);
            const parent = node.parentNode;
            if (beforeText) {
                parent.insertBefore(document.createTextNode(beforeText), node);
            }
            parent.insertBefore(tokenEl, node);
            const trailingStr = afterText
                ? (/^\s/.test(afterText) ? afterText : (' ' + afterText))
                : ' ';
            const afterNode = document.createTextNode(trailingStr);
            parent.insertBefore(afterNode, node);
            parent.removeChild(node);

            try {
                el.focus();
                const sel = window.getSelection();
                if (sel) {
                    const range = document.createRange();
                    range.setStart(afterNode, 1);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            } catch (e) { }
        } else {
            el.appendChild(tokenEl);
            _placeCaretAfterNode(tokenEl, true);
        }

        _closeHubAiMentionPopover();
        _syncHubAiInputEmptyState();
        _autoResizeComposer();
        _updateComposerMetaUI();
    }
    window.selectHubAiMentionItem = selectHubAiMentionItem;

    function _refreshHubAiMentionMenu(ta, { immediate = false } = {}) {
        if (!hubAiWordtraceEnabled) {
            if (hubAiMentionOpen) _closeHubAiMentionPopover();
            return;
        }
        const trigger = _detectHubAiMentionTrigger(ta);
        if (!trigger) {
            if (hubAiMentionOpen) _closeHubAiMentionPopover();
            return;
        }
        _closeHubAiLinkEditor();
        hubAiMentionNode = trigger.node;
        hubAiMentionStart = trigger.start;
        hubAiMentionEnd = trigger.end;
        const queryChanged = trigger.query !== hubAiMentionQuery;
        hubAiMentionQuery = trigger.query;
        if (queryChanged) hubAiMentionActiveIdx = 0;

        const runSearch = () => {
            hubAiMentionDebounceTimer = null;
            if (!hubAiWordtraceEnabled) return;
            const liveTa = _getHubAiInputEl();
            const liveTrigger = _detectHubAiMentionTrigger(liveTa);
            if (!liveTrigger) {
                _closeHubAiMentionPopover();
                return;
            }
            hubAiMentionNode = liveTrigger.node;
            hubAiMentionStart = liveTrigger.start;
            hubAiMentionEnd = liveTrigger.end;
            hubAiMentionQuery = liveTrigger.query;
            if (window.AiKbManager && typeof window.AiKbManager.search === 'function') {
                const st = window.AiKbManager.getStatus();
                if (!st.ready && !st.loading && !st.failed) {
                    window.AiKbManager.ensureLoaded().then(() => {
                        if (hubAiMentionOpen) {
                            const t2 = _getHubAiInputEl();
                            if (t2) _refreshHubAiMentionMenu(t2, { immediate: true });
                        }
                    }).catch(() => { });
                }
                hubAiMentionItems = window.AiKbManager.search(hubAiMentionQuery, { limit: 8, includeShici: true });
            } else {
                hubAiMentionItems = [];
            }
            _renderHubAiMentionMenu();
        };

        if (hubAiMentionDebounceTimer) {
            clearTimeout(hubAiMentionDebounceTimer);
            hubAiMentionDebounceTimer = null;
        }
        if (immediate || !hubAiMentionOpen) {
            runSearch();
        } else {
            hubAiMentionDebounceTimer = setTimeout(runSearch, 40);
        }
    }

    function _extractMentionedWordsFromText(text) {
        if (!text || !window.AiKbManager || typeof window.AiKbManager.lookupExact !== 'function') return [];
        const results = [];
        const seen = new Set();
        const regex = /(?:^|[\s,，。！？；：()（）【】\[\]「」“”'"、\u4e00-\u9fff])@([A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*){0,2}|[\u4e00-\u9fff]{1,6})/g;
        let match;
        while ((match = regex.exec(text)) !== null) {
            const rawSpan = match[1].trim();
            if (!rawSpan) continue;
            const parts = rawSpan.split(/\s+/);
            let hit = null;
            for (let len = parts.length; len >= 1; len--) {
                const cand = parts.slice(0, len).join(' ');
                const found = window.AiKbManager.lookupExact(cand, { allowShici: true });
                if (found) {
                    hit = found;
                    break;
                }
            }
            if (hit && !seen.has(hit.key)) {
                seen.add(hit.key);
                results.push(hit);
            }
        }
        return results;
    }

    function toggleHubAiWordtraceMode() {
        hubAiWordtraceEnabled = !hubAiWordtraceEnabled;
        if (hubAiWordtraceEnabled) {
            if (hubAiSearchEnabled) {
                hubAiSearchEnabled = false;
                _persistHubAiSearchPref();
            }
            if (hubAiImageModeEnabled) {
                hubAiImageModeEnabled = false;
                _persistHubAiImagePref();
                _ensureModelSelect({ forceSync: true });
            }
            if (window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
                window.AiKbManager.ensureLoaded().catch(() => { });
            }
            const ta = _getHubAiInputEl();
            if (ta) _refreshHubAiMentionMenu(ta, { immediate: true });
        } else {
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
        }
        _persistHubAiWordtracePref();
        _updateComposerMetaUI();
        _renderActiveMessages({ scrollMode: 'preserve' });
    }
    window.toggleHubAiWordtraceMode = toggleHubAiWordtraceMode;

    function _updateTempAndPromptHeaderUI() {
        const tempBtn = document.getElementById('btn-hub-ai-temp-chat');
        const tempBadge = document.getElementById('hub-ai-temp-badge');
        const composer = document.getElementById('hub-ai-composer');
        const sysBtn = document.getElementById('btn-hub-ai-system-prompt');

        if (tempBtn) {
            tempBtn.classList.toggle('is-active', Boolean(hubAiTempMode));
            tempBtn.setAttribute('aria-pressed', hubAiTempMode ? 'true' : 'false');
            tempBtn.setAttribute('title', hubAiTempMode ? '退出临时对话' : '开启临时对话（不保存历史）');
        }
        if (tempBadge) {
            tempBadge.style.display = hubAiTempMode ? 'inline-flex' : 'none';
        }
        if (composer) {
            composer.classList.toggle('is-temp-mode', Boolean(hubAiTempMode));
        }
        const hasSysPrompt = Boolean(hubAiSystemPrompt && hubAiSystemPrompt.trim());
        if (sysBtn) {
            sysBtn.classList.toggle('has-custom-prompt', hasSysPrompt);
            sysBtn.setAttribute('title', hasSysPrompt ? `全局系统提示词（已设置：${hubAiSystemPrompt.slice(0, 20)}${hubAiSystemPrompt.length > 20 ? '…' : ''}）` : '全局系统提示词');
        }
    }

    function _measureFlexRowContentWidth(container, gapPx) {
        if (!container) return 0;
        let total = 0;
        let count = 0;
        const children = container.children;
        for (let i = 0; i < children.length; i++) {
            const ch = children[i];
            if (!ch || ch.offsetParent === null) continue;
            // 对于下拉菜单包装器，仅测量触发按钮本身宽度，忽略 position:absolute 展开的菜单面板
            const target = ch.classList.contains('hub-ai-dropdown')
                ? (ch.querySelector(':scope > .hub-ai-menu-trigger') || ch)
                : ch;
            const w = target.getBoundingClientRect().width;
            if (w > 0) {
                total += w;
                count++;
            }
        }
        if (count > 1) total += (count - 1) * gapPx;
        return total;
    }

    function _syncComposerToolbarCompact() {
        const footer = document.getElementById('hub-ai-composer-footer');
        if (!footer || !footer.offsetParent) return;
        footer.classList.remove('is-compact-modes');
        const leftEl = footer.querySelector('.hub-ai-composer-left');
        const rightEl = footer.querySelector('.hub-ai-composer-right');
        if (!leftEl || !rightEl) return;
        const cs = window.getComputedStyle ? window.getComputedStyle(footer) : null;
        const padX = cs ? ((parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)) : 22;
        const avail = footer.clientWidth - padX;
        if (avail <= 0) return;
        const leftW = _measureFlexRowContentWidth(leftEl, 6);
        const rightW = _measureFlexRowContentWidth(rightEl, 6);
        const needed = leftW + rightW + 10;
        if (needed > avail) {
            footer.classList.add('is-compact-modes');
        }
    }

    function _updateComposerMetaUI() {
        const balancePill = document.getElementById('hub-ai-balance-pill');
        const sendBtn = document.getElementById('btn-hub-ai-send');
        const searchBtn = document.getElementById('btn-hub-ai-search');
        const wordtraceBtn = document.getElementById('btn-hub-ai-wordtrace');
        const imageBtn = document.getElementById('btn-hub-ai-image');
        const composer = document.getElementById('hub-ai-composer');
        const inputEl = _getHubAiInputEl();

        const activeModel = _getActiveModelDef();
        const isFree = !hubAiImageModeEnabled && Boolean(activeModel && activeModel.free);
        const supportsSearch = _modelSupportsSearch(activeModel);
        const authorized = _isAuthorizedPaidAi();
        const balance = (authorized && typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function')
            ? CoinManager.getBalance()
            : 0;

        _renderThinkingMenu();
        _renderImageOptionMenus();
        _updateTempAndPromptHeaderUI();

        if (!supportsSearch && hubAiSearchEnabled) {
            hubAiSearchEnabled = false;
        }
        const effectiveImage = Boolean(hubAiImageModeEnabled);
        const effectiveSearch = Boolean(!effectiveImage && supportsSearch && hubAiSearchEnabled && !hubAiWordtraceEnabled);
        const effectiveWordtrace = Boolean(!effectiveImage && hubAiWordtraceEnabled && !effectiveSearch);

        if (wordtraceBtn) {
            wordtraceBtn.style.display = (effectiveSearch || effectiveImage) ? 'none' : 'inline-flex';
            wordtraceBtn.setAttribute('aria-checked', effectiveWordtrace ? 'true' : 'false');
            wordtraceBtn.classList.toggle('is-active', effectiveWordtrace);
        }
        if (imageBtn) {
            imageBtn.style.display = (effectiveSearch || effectiveWordtrace) ? 'none' : 'inline-flex';
            imageBtn.setAttribute('aria-checked', effectiveImage ? 'true' : 'false');
            imageBtn.classList.toggle('is-active', effectiveImage);
        }
        if (composer) {
            composer.classList.toggle('is-wordtrace-mode', effectiveWordtrace);
            composer.classList.toggle('is-image-mode', effectiveImage);
        }
        if (inputEl) {
            const nextPlaceholder = effectiveImage
                ? `描述你想生成的图片...`
                : (effectiveWordtrace ? '描述英语问题，输入 @ 可携带相关词条...' : '输入问题...');
            if (inputEl.tagName === 'TEXTAREA') {
                inputEl.placeholder = nextPlaceholder;
            } else {
                inputEl.dataset.placeholder = nextPlaceholder;
            }
        }
        _syncHubAiInputEmptyState();

        if (searchBtn) {
            if (supportsSearch && !effectiveWordtrace && !effectiveImage) {
                searchBtn.style.display = 'inline-flex';
                searchBtn.setAttribute('aria-checked', effectiveSearch ? 'true' : 'false');
                searchBtn.classList.toggle('is-active', effectiveSearch);
            } else {
                searchBtn.style.display = 'none';
                searchBtn.setAttribute('aria-checked', 'false');
                searchBtn.classList.remove('is-active');
            }
        }

        if (balancePill) {
            if (authorized && (!isFree || effectiveImage)) {
                balancePill.style.display = 'inline-flex';
                balancePill.setAttribute('aria-label', `词币余额 ${balance}`);
                balancePill.innerHTML = `${HUB_AI_COIN_SVG}<span>${balance}</span>`;
            } else {
                balancePill.style.display = 'none';
            }
        }

        if (sendBtn) {
            if (hubAiIsSending) {
                sendBtn.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">stop</span>';
                sendBtn.setAttribute('aria-label', '停止生成');
                sendBtn.setAttribute('title', '停止生成');
            } else {
                sendBtn.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">arrow_upward</span>';
                sendBtn.setAttribute('aria-label', effectiveImage ? '生成图片' : '发送消息');
                sendBtn.setAttribute('title', effectiveImage ? '生成图片' : '发送');
            }
        }

        requestAnimationFrame(_syncComposerToolbarCompact);
    }

    function _renderHistoryList() {
        const listEl = document.getElementById('hub-ai-history-list');
        if (!listEl) return;
        if (!hubAiSessions.length) {
            listEl.innerHTML = '<div class="hub-ai-history-empty">暂无记录</div>';
            return;
        }
        listEl.innerHTML = hubAiSessions.map(s => {
            const isActive = !hubAiTempMode && s.id === hubAiActiveSessionId;
            const isRenaming = s.id === hubAiRenamingSessionId;
            const safeId = _safeEsc(s.id);
            if (isRenaming) {
                return `
                    <div class="hub-ai-history-item is-renaming ${isActive ? 'active' : ''}" onclick="event.stopPropagation()">
                        <div class="hub-ai-history-item-main">
                            <input
                                type="text"
                                id="hub-ai-rename-input-${safeId}"
                                class="hub-ai-history-rename-input"
                                value="${_safeEsc(s.title || '新对话')}"
                                maxlength="40"
                                aria-label="重命名对话"
                                onclick="event.stopPropagation()"
                                onkeydown="if(event.key==='Enter'){event.preventDefault();commitRenameHubAiSession('${safeId}', this.value);}else if(event.key==='Escape'){event.preventDefault();cancelRenameHubAiSession();}"
                                onblur="commitRenameHubAiSession('${safeId}', this.value)"
                            >
                        </div>
                    </div>
                `;
            }
            return `
                <div class="hub-ai-history-item ${isActive ? 'active' : ''}" role="button" tabindex="0" onclick="selectHubAiSession('${safeId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selectHubAiSession('${safeId}');}">
                    <div class="hub-ai-history-item-main">
                        <div class="hub-ai-history-item-title">${_safeEsc(s.title || '新对话')}</div>
                        <div class="hub-ai-history-item-time">${_safeEsc(_formatShortTime(s.updatedAt))}</div>
                    </div>
                    <div class="hub-ai-history-item-actions" onclick="event.stopPropagation()">
                        <button type="button" class="hub-ai-history-action-btn" onclick="startRenameHubAiSession('${safeId}', event)" title="重命名" aria-label="重命名对话">
                            <span class="material-symbols-rounded" aria-hidden="true">edit</span>
                        </button>
                        <button type="button" class="hub-ai-history-del-btn" onclick="deleteHubAiSession('${safeId}', event)" title="删除对话" aria-label="删除对话">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        if (hubAiRenamingSessionId) {
            const inp = document.getElementById(`hub-ai-rename-input-${hubAiRenamingSessionId}`);
            if (inp) {
                setTimeout(() => {
                    try { inp.focus(); inp.select(); } catch (e) { }
                }, 0);
            }
        }
    }

    function startRenameHubAiSession(sessionId, event) {
        if (event) event.stopPropagation();
        if (!sessionId) return;
        hubAiRenamingSessionId = sessionId;
        _renderHistoryList();
    }
    window.startRenameHubAiSession = startRenameHubAiSession;

    function commitRenameHubAiSession(sessionId, rawTitle) {
        if (hubAiRenamingSessionId !== sessionId) return;
        hubAiRenamingSessionId = null;
        const trimmed = String(rawTitle || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        const session = hubAiSessions.find(s => s.id === sessionId);
        if (session && trimmed) {
            session.title = trimmed;
            _saveSessions();
        }
        _renderHistoryList();
        const active = _getActiveSession();
        const titleEl = document.getElementById('hub-ai-active-title');
        if (titleEl && active && active.id === sessionId && active.messages && active.messages.length > 0) {
            titleEl.textContent = active.title || '';
        }
    }
    window.commitRenameHubAiSession = commitRenameHubAiSession;

    function cancelRenameHubAiSession() {
        if (!hubAiRenamingSessionId) return;
        hubAiRenamingSessionId = null;
        _renderHistoryList();
    }
    window.cancelRenameHubAiSession = cancelRenameHubAiSession;

    function _setHubAiComposerCollapsed(collapsed) {
        const next = Boolean(collapsed);
        const composer = document.getElementById('hub-ai-composer');
        if (!composer) {
            hubAiComposerCollapsed = false;
            return;
        }
        if (next === hubAiComposerCollapsed) {
            composer.classList.toggle('is-collapsed', next);
            return;
        }
        hubAiComposerCollapsed = next;
        hubAiScrollUpAccum = 0;
        if (next) {
            _closeAllHubAiMenus();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            const ta = _getHubAiInputEl();
            if (ta && document.activeElement === ta && !_getHubAiInputPlainText().trim()) {
                try { ta.blur(); } catch (e) { }
            }
        }
        composer.classList.toggle('is-collapsed', next);
        if (!next) {
            _autoResizeComposer();
            requestAnimationFrame(_syncComposerToolbarCompact);
        }
    }

    function _scrollMessagesToBottom({ force = false } = {}) {
        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (!scroller) return;
        if (force) {
            hubAiAutoFollowBottom = true;
            hubAiUserTouchingScroll = false;
        } else if (!hubAiAutoFollowBottom || hubAiUserTouchingScroll) {
            return;
        }
        const targetTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        hubAiProgrammaticScrollTop = targetTop;
        scroller.scrollTop = targetTop;
        hubAiLastScrollTop = targetTop;
    }

    function _openAiImageDb() {
        if (hubAiImageDbPromise) return hubAiImageDbPromise;
        if (typeof window === 'undefined' || !window.indexedDB) {
            return Promise.resolve(null);
        }
        hubAiImageDbPromise = new Promise((resolve) => {
            try {
                const req = window.indexedDB.open(HUB_AI_IMAGE_DB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(HUB_AI_IMAGE_STORE_NAME)) {
                        const store = db.createObjectStore(HUB_AI_IMAGE_STORE_NAME, { keyPath: 'id' });
                        store.createIndex('ts', 'ts', { unique: false });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => {
                    hubAiImageDbPromise = null;
                    resolve(null);
                };
                req.onblocked = () => resolve(null);
            } catch (e) {
                hubAiImageDbPromise = null;
                resolve(null);
            }
        });
        return hubAiImageDbPromise;
    }

    function _pruneAiImageDb(db) {
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(HUB_AI_IMAGE_STORE_NAME, 'readwrite');
                const store = tx.objectStore(HUB_AI_IMAGE_STORE_NAME);
                const countReq = store.count();
                countReq.onsuccess = () => {
                    const excess = (countReq.result || 0) - HUB_AI_IMAGE_MAX_STORED;
                    if (excess <= 0) {
                        resolve();
                        return;
                    }
                    let removed = 0;
                    const cursorReq = store.indexNames.contains('ts')
                        ? store.index('ts').openCursor()
                        : store.openCursor();
                    cursorReq.onsuccess = () => {
                        const cursor = cursorReq.result;
                        if (cursor && removed < excess) {
                            cursor.delete();
                            removed++;
                            cursor.continue();
                        } else {
                            resolve();
                        }
                    };
                    cursorReq.onerror = () => resolve();
                };
                countReq.onerror = () => resolve();
            } catch (e) {
                resolve();
            }
        });
    }

    function _idbSaveAiImage(imageId, dataUrl) {
        return _openAiImageDb().then(db => {
            if (!db) return false;
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(HUB_AI_IMAGE_STORE_NAME, 'readwrite');
                    tx.objectStore(HUB_AI_IMAGE_STORE_NAME).put({ id: imageId, dataUrl, ts: Date.now() });
                    tx.oncomplete = () => {
                        _pruneAiImageDb(db).catch(() => { });
                        resolve(true);
                    };
                    tx.onerror = () => resolve(false);
                    tx.onabort = () => resolve(false);
                } catch (e) {
                    resolve(false);
                }
            });
        }).catch(() => false);
    }

    function _idbLoadAiImage(imageId) {
        return _openAiImageDb().then(db => {
            if (!db) return '';
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(HUB_AI_IMAGE_STORE_NAME, 'readonly');
                    const req = tx.objectStore(HUB_AI_IMAGE_STORE_NAME).get(imageId);
                    req.onsuccess = () => resolve(req.result && typeof req.result.dataUrl === 'string' ? req.result.dataUrl : '');
                    req.onerror = () => resolve('');
                } catch (e) {
                    resolve('');
                }
            });
        }).catch(() => '');
    }

    function _getAiImageCacheUrl(imageId) {
        const rel = `/__ai_img__/${encodeURIComponent(imageId)}`;
        try {
            if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
                return new URL(rel, window.location.origin).href;
            }
        } catch (e) { }
        return rel;
    }

    function _saveAiImageToLocalFallback(imageId, dataUrl) {
        try {
            if (!dataUrl || dataUrl.length > 1800000) return false;
            const key = HUB_AI_IMAGE_LS_PREFIX + imageId;
            // 仅保留最近 3 张兜底图，避免占满 localStorage 配额
            const existing = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(HUB_AI_IMAGE_LS_PREFIX)) existing.push(k);
            }
            while (existing.length >= 3) {
                const dropKey = existing.shift();
                try { localStorage.removeItem(dropKey); } catch (e) { }
            }
            localStorage.setItem(key, dataUrl);
            return true;
        } catch (e) {
            return false;
        }
    }

    async function _saveAiImageToCache(imageId, dataUrl) {
        if (!imageId || !dataUrl) return;
        hubAiImageDataUrlMap.set(imageId, dataUrl);
        if (!hubAiStoragePersistAsked && typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
            hubAiStoragePersistAsked = true;
            navigator.storage.persist().catch(() => { });
        }
        // 1. 首选 IndexedDB（兼容 HTTPS / HTTP 局域网 / 手机端 / WebView，大容量且持久）
        const savedIdb = await _idbSaveAiImage(imageId, dataUrl);
        // 2. 镜像写入 CacheStorage（HTTPS 下提供双保险）
        let savedCache = false;
        try {
            if (typeof window !== 'undefined' && window.caches && typeof window.caches.open === 'function') {
                const cache = await window.caches.open(HUB_AI_IMAGE_CACHE_NAME);
                await cache.put(_getAiImageCacheUrl(imageId), new Response(dataUrl, {
                    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                }));
                savedCache = true;
            }
        } catch (e) { }
        // 3. 若两者均不可用（如受限无痕 WebView），回退到 localStorage 兜底
        if (!savedIdb && !savedCache) {
            _saveAiImageToLocalFallback(imageId, dataUrl);
        }
    }

    async function _loadAiImageFromCache(imageId) {
        if (!imageId) return '';
        if (hubAiImageDataUrlMap.has(imageId)) {
            return hubAiImageDataUrlMap.get(imageId) || '';
        }
        // 1. 优先读取 IndexedDB
        const idbUrl = await _idbLoadAiImage(imageId);
        if (idbUrl) {
            hubAiImageDataUrlMap.set(imageId, idbUrl);
            return idbUrl;
        }
        // 2. 兼容读取旧版/HTTPS CacheStorage，并自动迁移回 IndexedDB
        try {
            if (typeof window !== 'undefined' && window.caches && typeof window.caches.open === 'function') {
                const cache = await window.caches.open(HUB_AI_IMAGE_CACHE_NAME);
                const resp = (await cache.match(_getAiImageCacheUrl(imageId)))
                    || (await cache.match(`/__ai_img__/${encodeURIComponent(imageId)}`));
                if (resp) {
                    const dataUrl = await resp.text();
                    if (dataUrl) {
                        hubAiImageDataUrlMap.set(imageId, dataUrl);
                        _idbSaveAiImage(imageId, dataUrl).catch(() => { });
                        return dataUrl;
                    }
                }
            }
        } catch (e) { }
        // 3. 读取 localStorage 兜底
        try {
            const lsUrl = localStorage.getItem(HUB_AI_IMAGE_LS_PREFIX + imageId);
            if (lsUrl) {
                hubAiImageDataUrlMap.set(imageId, lsUrl);
                _idbSaveAiImage(imageId, lsUrl).catch(() => { });
                return lsUrl;
            }
        } catch (e) { }
        return '';
    }

    function _hydrateVisibleAiImages() {
        const imgs = document.querySelectorAll('#hub-ai-messages-list img.hub-ai-gen-img[data-img-id]');
        imgs.forEach(img => {
            const imgId = img.dataset.imgId;
            if (!imgId || img.dataset.hydrated === '1') return;
            const applyLoaded = (url) => {
                if (!img.isConnected) return;
                img.src = url;
                if (img.dataset.altText) img.alt = img.dataset.altText;
                img.dataset.hydrated = '1';
                img.classList.remove('is-loading');
            };
            const cached = hubAiImageDataUrlMap.get(imgId);
            if (cached) {
                applyLoaded(cached);
                return;
            }
            _loadAiImageFromCache(imgId).then(url => {
                if (!img.isConnected) return;
                if (url) {
                    applyLoaded(url);
                } else {
                    const frame = img.closest('.hub-ai-gen-img-frame');
                    const msgIdx = Number(img.dataset.msgIdx);
                    if (frame) {
                        frame.classList.remove('is-transparent-bg');
                        frame.innerHTML = `
                            <div class="hub-ai-gen-img-expired">
                                <span class="material-symbols-rounded" aria-hidden="true">image_not_supported</span>
                                <span>图片缓存已失效</span>
                                ${Number.isFinite(msgIdx) && msgIdx >= 0 ? `<button type="button" class="hub-ai-gen-img-retry-btn" onclick="retryHubAiMessage(${msgIdx})">重新生成</button>` : ''}
                            </div>
                        `;
                    }
                }
            }).catch(() => { });
        });
    }

    function _triggerImageDownload(dataUrl, fileName) {
        if (!dataUrl) {
            if (typeof showToast === 'function') showToast('图片数据暂不可用');
            return;
        }
        try {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = fileName || `wordtrace-ai-${Date.now()}.png`;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (typeof showToast === 'function') showToast('已开始下载图片');
        } catch (e) {
            if (typeof showToast === 'function') showToast('下载失败，请长按图片保存');
        }
    }

    async function downloadHubAiMessageImage(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.imageId) return;
        const dataUrl = await _loadAiImageFromCache(msg.imageId);
        const ext = (msg.imageMime && msg.imageMime.includes('jpeg')) ? 'jpg' : ((msg.imageMime && msg.imageMime.includes('webp')) ? 'webp' : 'png');
        const safeRatio = String(msg.imageRatio || '1x1').replace(':', 'x');
        _triggerImageDownload(dataUrl, `wordtrace-${safeRatio}-${msg.imageSize || '1K'}.${ext}`);
    }
    window.downloadHubAiMessageImage = downloadHubAiMessageImage;

    async function openHubAiImageLightbox(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.imageId) return;
        const dataUrl = await _loadAiImageFromCache(msg.imageId);
        if (!dataUrl) {
            if (typeof showToast === 'function') showToast('图片本地缓存已过期');
            return;
        }
        const dlg = document.getElementById('dialog-ai-image-preview');
        const imgEl = document.getElementById('hub-ai-img-lightbox-img');
        const metaEl = document.getElementById('hub-ai-img-lightbox-meta');
        const promptEl = document.getElementById('hub-ai-img-lightbox-prompt');
        if (!dlg || !imgEl) return;

        if (!hubAiLightboxBound) {
            hubAiLightboxBound = true;
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) dlg.close();
                    pressedOutside = false;
                });
            }
        }

        const ext = (msg.imageMime && msg.imageMime.includes('jpeg')) ? 'jpg' : ((msg.imageMime && msg.imageMime.includes('webp')) ? 'webp' : 'png');
        const safeRatio = String(msg.imageRatio || '1x1').replace(':', 'x');
        const ratioDisplay = msg.imageRatio ? (msg.imageRatio === 'auto' ? '自动比例' : msg.imageRatio) : '';
        const metaStr = `${msg.modelLabel || HUB_AI_IMAGE_MODEL_LABEL}${ratioDisplay ? ` · ${ratioDisplay}` : ''}${msg.imageSize ? ` · ${msg.imageSize}` : ''}`;
        hubAiLightboxState = {
            dataUrl,
            fileName: `wordtrace-${safeRatio}-${msg.imageSize || '1K'}.${ext}`,
            meta: metaStr,
            prompt: msg.imagePrompt || ''
        };
        const stageEl = dlg.querySelector('.hub-ai-img-lightbox-stage');
        if (stageEl) stageEl.classList.toggle('is-transparent-bg', msg.imageBackground === 'transparent');
        imgEl.src = dataUrl;
        if (metaEl) metaEl.textContent = metaStr;
        if (promptEl) promptEl.textContent = msg.imagePrompt || '';
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
    }
    window.openHubAiImageLightbox = openHubAiImageLightbox;

    function downloadLightboxHubAiImage() {
        if (!hubAiLightboxState || !hubAiLightboxState.dataUrl) return;
        _triggerImageDownload(hubAiLightboxState.dataUrl, hubAiLightboxState.fileName);
    }
    window.downloadLightboxHubAiImage = downloadLightboxHubAiImage;

    function _formatThinkingLabel(msg, streaming) {
        const hasContent = Boolean(msg && msg.content);
        if (streaming && !hasContent) return '正在思考...';
        const sec = msg && Number(msg.thinkingSeconds);
        if (msg && msg.stopped && !hasContent) {
            return sec && sec > 0 ? `思考已中断（用时 ${sec} 秒）` : '思考已中断';
        }
        if (sec && sec > 0) return `已思考（用时 ${sec} 秒）`;
        return '已思考';
    }

    function _renderUsageHtml(msg) {
        if (!msg || msg.pending || msg.error) return '';
        let tokens = Number(msg.usageTokens) || 0;
        let coins = Number(msg.usageCoins) || 0;
        if (!tokens && !coins && typeof msg.usageText === 'string' && msg.usageText) {
            const tokMatch = msg.usageText.match(/(\d+)\s*tokens/i);
            const coinMatch = msg.usageText.match(/(\d+)\s*词币/);
            if (tokMatch) tokens = Number(tokMatch[1]) || 0;
            if (coinMatch) coins = Number(coinMatch[1]) || 0;
            if (!tokens && !coins) {
                return `<span class="hub-ai-msg-usage">${_safeEsc(msg.usageText)}</span>`;
            }
        }
        if (!tokens && !coins) return '';
        const parts = [];
        if (tokens > 0) parts.push(`<span>${tokens.toLocaleString()} tokens</span>`);
        if (coins > 0) {
            parts.push(`<span class="hub-ai-usage-coin" title="消耗 ${coins} 词币">${HUB_AI_COIN_SVG}<span>${coins}</span></span>`);
        }
        return `<span class="hub-ai-msg-usage">${parts.join('')}</span>`;
    }

    function _buildAssistantBodyHtml(msg, { streaming = false, msgIdx = -1 } = {}) {
        const isPending = Boolean(msg.pending);
        const isError = Boolean(msg.error);
        const isStopped = Boolean(msg.stopped);
        const hasContent = Boolean(msg.content);
        const hasReasoning = Boolean(msg.reasoning);
        if (isError) {
            return _safeEsc(msg.content);
        }
        if (isPending && !hasContent && !hasReasoning && !msg.imageId) {
            const pendingText = msg.pendingText || (msg.thinking ? '正在深度思考...' : '正在思考...');
            return `<span class="smart-tr-item-pending-text"><span class="material-symbols-rounded smart-tr-spin" style="font-size:15px;" aria-hidden="true">sync</span>${_safeEsc(pendingText)}</span>`;
        }
        if (msg.imageId) {
            const cachedUrl = hubAiImageDataUrlMap.get(msg.imageId) || '';
            const isTransparent = msg.imageBackground === 'transparent';
            const captionHtml = hasContent ? `<div class="hub-ai-gen-img-caption">${_renderSafeMarkdown(msg.content)}</div>` : '';
            const safeAlt = _safeEsc(msg.imagePrompt || 'AI 生成图片');
            return `
                <div class="hub-ai-gen-img-card">
                    <div class="hub-ai-gen-img-frame ${isTransparent ? 'is-transparent-bg' : ''}">
                        <img
                            class="hub-ai-gen-img ${cachedUrl ? '' : 'is-loading'}"
                            data-img-id="${_safeEsc(msg.imageId)}"
                            data-msg-idx="${msgIdx}"
                            data-hydrated="${cachedUrl ? '1' : '0'}"
                            data-alt-text="${safeAlt}"
                            src="${cachedUrl || HUB_AI_IMG_PLACEHOLDER_SRC}"
                            alt="${cachedUrl ? safeAlt : ''}"
                            onclick="openHubAiImageLightbox(${msgIdx})"
                            title="点击放大查看（手机端可长按保存到相册）"
                        >
                    </div>
                    ${captionHtml}
                </div>
            `;
        }
        const isExpanded = !msg._thinkingCollapsed;
        const thinkingOpenAttr = isExpanded ? ' open' : '';
        const thinkingLabel = _formatThinkingLabel(msg, streaming);
        const toggleAttr = msgIdx >= 0 ? ` ontoggle="toggleHubAiThinkingDetails(${msgIdx}, this.open)"` : '';
        const reasoningHtml = hasReasoning
            ? `<details class="hub-ai-thinking-details"${thinkingOpenAttr}${toggleAttr}><summary class="hub-ai-thinking-summary"><span class="material-symbols-rounded hub-ai-thinking-icon" aria-hidden="true">lightbulb</span><span class="hub-ai-thinking-label">${_safeEsc(thinkingLabel)}</span><span class="material-symbols-rounded hub-ai-thinking-chevron" aria-hidden="true">expand_more</span></summary><div class="hub-ai-thinking-content">${_renderSafeMarkdown(msg.reasoning)}${(streaming && !hasContent) ? '<span class="hub-ai-stream-cursor" aria-hidden="true"></span>' : ''}</div></details>`
            : '';
        const contentHtml = hasContent ? _renderSafeMarkdown(msg.content) : '';
        const caretHtml = (streaming && hasContent) ? '<span class="hub-ai-stream-cursor" aria-hidden="true"></span>' : '';
        const stoppedHtml = (!isPending && isStopped)
            ? `<div class="hub-ai-stopped-note">${!hasContent && hasReasoning ? '已停止思考' : '已停止生成'}</div>`
            : '';
        return `${reasoningHtml}<div class="hub-ai-answer-body">${contentHtml}${caretHtml}${stoppedHtml}</div>`;
    }

    function toggleHubAiThinkingDetails(idx, isOpen) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg) return;
        msg._thinkingCollapsed = !isOpen;
    }
    window.toggleHubAiThinkingDetails = toggleHubAiThinkingDetails;

    function _renderActiveMessages({ scrollMode = 'preserve' } = {}) {
        const listEl = document.getElementById('hub-ai-messages-list');
        const titleEl = document.getElementById('hub-ai-active-title');
        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (!listEl) return;

        const prevScrollTop = scroller ? scroller.scrollTop : 0;
        const session = _getActiveSession();
        if (titleEl) {
            titleEl.textContent = (!hubAiTempMode && session && session.messages && session.messages.length > 0 && session.title) ? session.title : '';
        }

        if (!session || !Array.isArray(session.messages) || session.messages.length === 0) {
            if (hubAiComposerCollapsed) _setHubAiComposerCollapsed(false, { immediate: true });
            if (hubAiTempMode) {
                const alreadyShowingTempWelcome = Boolean(
                    listEl.querySelector('.hub-ai-welcome.is-temp-welcome') && hubAiWelcomeRenderedSeq === hubAiWelcomeSeq
                );
                if (alreadyShowingTempWelcome) return;
                hubAiWelcomeRenderedSeq = hubAiWelcomeSeq;
                listEl.innerHTML = `
                    <div class="hub-ai-welcome is-temp-welcome">
                        <h3><span id="hub-ai-welcome-text"></span><span id="hub-ai-welcome-cursor" class="hub-ai-welcome-cursor" aria-hidden="true"></span></h3>
                        <p class="hub-ai-welcome-sub">临时对话不会保存到历史记录，退出后将被完全删除</p>
                    </div>
                `;
                _startWelcomeTypewriter('已进入临时对话');
                return;
            }
            const alreadyShowingSameWelcome = Boolean(
                listEl.querySelector('.hub-ai-welcome:not(.is-temp-welcome)')
                && hubAiWelcomeRenderedSeq === hubAiWelcomeSeq
                && listEl.dataset.wtWelcome === (hubAiImageModeEnabled ? 'img' : (hubAiWordtraceEnabled ? 'wt' : '0'))
            );
            if (alreadyShowingSameWelcome) return;
            hubAiWelcomeRenderedSeq = hubAiWelcomeSeq;
            listEl.dataset.wtWelcome = hubAiImageModeEnabled ? 'img' : (hubAiWordtraceEnabled ? 'wt' : '0');
            listEl.innerHTML = `
                <div class="hub-ai-welcome">
                    <h3><span id="hub-ai-welcome-text"></span><span id="hub-ai-welcome-cursor" class="hub-ai-welcome-cursor" aria-hidden="true"></span></h3>
                </div>
            `;
            const welcomeText = hubAiImageModeEnabled
                ? '今天想创作点什么？'
                : (hubAiWordtraceEnabled ? '今天想学习哪个英语知识点？' : hubAiCurrentGreeting);
            _startWelcomeTypewriter(welcomeText);
            return;
        }

        _stopWelcomeTypewriter();
        hubAiWelcomeRenderedSeq = 0;

        listEl.innerHTML = session.messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isPending = Boolean(msg.pending);
            const isError = Boolean(msg.error);
            if (isUser) {
                if (idx === hubAiEditingMsgIdx) {
                    return `
                        <div class="hub-ai-msg is-user" data-msg-idx="${idx}">
                            <div class="hub-ai-user-edit-box">
                                <textarea
                                    id="hub-ai-edit-textarea-${idx}"
                                    class="hub-ai-user-edit-textarea"
                                    rows="2"
                                    aria-label="编辑消息"
                                    onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();submitEditHubAiMessage(${idx});}else if(event.key==='Escape'){event.preventDefault();cancelEditHubAiMessage();}"
                                >${_safeEsc(msg.content)}</textarea>
                                <div class="hub-ai-user-edit-actions">
                                    <button type="button" class="btn btn-text btn-sm" onclick="cancelEditHubAiMessage()">取消</button>
                                    <button type="button" class="btn btn-filled btn-sm hub-ai-edit-submit-btn" onclick="submitEditHubAiMessage(${idx})">发送</button>
                                </div>
                            </div>
                        </div>
                    `;
                }
                const trimmedUser = String(msg.content || '').trim();
                const linkedList = Array.isArray(msg.linkedWords) ? msg.linkedWords : [];
                const formatUserTextWithLinks = (rawStr) => {
                    let html = _safeEsc(rawStr);
                    if (linkedList.length > 0) {
                        const stash = [];
                        const sortedWords = linkedList
                            .map(item => (typeof item === 'string' ? item : item && item.word))
                            .filter(Boolean)
                            .sort((a, b) => b.length - a.length);
                        for (let wi = 0; wi < sortedWords.length; wi++) {
                            const w = sortedWords[wi];
                            const escW = _safeEsc(w);
                            const safeReg = escW.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            const encodedW = encodeURIComponent(w);
                            const isAsciiWord = /^[A-Za-z0-9]/.test(w) && /[A-Za-z0-9]$/.test(w);
                            const pattern = isAsciiWord
                                ? new RegExp(`(?<![A-Za-z0-9])@?(${safeReg})(?![A-Za-z0-9])`, 'gi')
                                : new RegExp(`@?(${safeReg})`, 'gi');
                            html = html.replace(pattern, (_, matchedWord) => {
                                const idxTok = stash.length;
                                stash.push(`<button type="button" class="hub-ai-inline-mention" onclick="openHubAiLinkedWord(decodeURIComponent('${encodedW}'))" title="查看词条「${escW}」">${matchedWord}</button>`);
                                return `\uE005L${idxTok}\uE006`;
                            });
                        }
                        html = html.replace(/\uE005L(\d+)\uE006/g, (_, idxTok) => stash[Number(idxTok)] || '');
                    }
                    return html;
                };
                const hasCjkTrail = /[。，、；：）】》」』]$/.test(trimmedUser);
                const userBubbleHtml = hasCjkTrail
                    ? `${formatUserTextWithLinks(trimmedUser.slice(0, -1))}<span class="hub-ai-cjk-trail">${_safeEsc(trimmedUser.slice(-1))}</span>`
                    : formatUserTextWithLinks(trimmedUser);
                return `
                    <div class="hub-ai-msg is-user" data-msg-idx="${idx}">
                        <div class="hub-ai-msg-bubble">${userBubbleHtml}</div>
                        <div class="hub-ai-user-actions">
                            <button type="button" class="hub-ai-icon-action-btn" onclick="copyHubAiMessage(${idx})" title="复制" aria-label="复制消息">
                                <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                            </button>
                            ${!hubAiIsSending ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="startEditHubAiMessage(${idx})" title="编辑" aria-label="编辑消息">
                                    <span class="material-symbols-rounded" aria-hidden="true">edit</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `;
            }
            const modelTag = msg.modelLabel ? `<span class="smart-tr-source-badge ${isError ? 'is-warn' : 'is-ai'}">${_safeEsc(msg.modelLabel)}</span>` : '';
            const kbWords = Array.isArray(msg.kbMatchedWords) ? msg.kbMatchedWords : [];
            const kbTag = (!isError && msg.wordtraceMode)
                ? `<span class="hub-ai-kb-tag" title="${kbWords.length > 0 ? _safeEsc(`词迹知识库已引用：${kbWords.join('、')}`) : '词迹模式（聚焦英语学习）'}"><span class="material-symbols-rounded" aria-hidden="true">menu_book</span><span>${kbWords.length > 0 ? `词迹 · ${kbWords.length}词` : '词迹模式'}</span></span>`
                : '';
            const searchTag = (!isError && msg.searched)
                ? '<span class="hub-ai-search-tag"><span class="material-symbols-rounded" aria-hidden="true">language</span><span>已联网</span></span>'
                : '';
            const usageTag = _renderUsageHtml(msg);
            const bubbleBody = _buildAssistantBodyHtml(msg, { streaming: Boolean(isPending && (msg.content || msg.reasoning)), msgIdx: idx });
            const showActions = !isPending && (Boolean(msg.content) || Boolean(msg.reasoning) || Boolean(msg.imageId) || Boolean(msg.stopped) || isError);
            return `
                <div class="hub-ai-msg is-assistant ${isError ? 'is-error' : ''}" data-msg-idx="${idx}">
                    ${(modelTag || kbTag || searchTag) ? `<div class="hub-ai-msg-meta">${modelTag}${kbTag}${searchTag}</div>` : ''}
                    <div class="hub-ai-msg-bubble">${bubbleBody}</div>
                    ${showActions ? `
                        <div class="hub-ai-msg-actions">
                            ${(!isError && msg.imageId) ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="downloadHubAiMessageImage(${idx})" title="下载图片" aria-label="下载图片">
                                    <span class="material-symbols-rounded" aria-hidden="true">download</span>
                                </button>
                                <button type="button" class="hub-ai-icon-action-btn" onclick="openHubAiImageLightbox(${idx})" title="放大查看" aria-label="放大查看">
                                    <span class="material-symbols-rounded" aria-hidden="true">zoom_in</span>
                                </button>
                            ` : ''}
                            ${(!isError && msg.content && !msg.imageId) ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="copyHubAiMessage(${idx})" title="复制" aria-label="复制回复">
                                    <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                                </button>
                            ` : ''}
                            ${!hubAiIsSending ? `
                                <button type="button" class="hub-ai-icon-action-btn" onclick="retryHubAiMessage(${idx})" title="重试" aria-label="重新生成">
                                    <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
                                </button>
                            ` : ''}
                            ${usageTag}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

        _hydrateVisibleAiImages();

        if (hubAiEditingMsgIdx >= 0) {
            if (scroller) {
                hubAiProgrammaticScrollTop = prevScrollTop;
                scroller.scrollTop = prevScrollTop;
            }
            const editTa = document.getElementById(`hub-ai-edit-textarea-${hubAiEditingMsgIdx}`);
            if (editTa) {
                setTimeout(() => {
                    try {
                        editTa.focus();
                        editTa.selectionStart = editTa.selectionEnd = editTa.value.length;
                    } catch (e) { }
                }, 0);
            }
            return;
        }

        if (scrollMode === 'bottom') {
            _scrollMessagesToBottom({ force: true });
        } else if (scrollMode === 'follow' && hubAiAutoFollowBottom) {
            _scrollMessagesToBottom({ force: false });
        } else if (scroller) {
            hubAiProgrammaticScrollTop = prevScrollTop;
            scroller.scrollTop = prevScrollTop;
        }
    }

    function _autoResizeComposer() {
        const ta = _getHubAiInputEl();
        if (!ta) return;
        if (ta.tagName === 'TEXTAREA') {
            ta.style.height = 'auto';
            ta.style.height = Math.min(140, Math.max(44, ta.scrollHeight)) + 'px';
        } else {
            ta.style.height = '';
        }
    }

    function _bindHubAiEventsOnce() {
        if (hubAiInitialized) return;
        hubAiInitialized = true;

        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (scroller) {
            scroller.addEventListener('wheel', (e) => {
                if (e.target && e.target.closest && e.target.closest('.hub-ai-thinking-content')) return;
                if (e.deltaY < 0) {
                    hubAiAutoFollowBottom = false;
                }
            }, { passive: true });
            scroller.addEventListener('touchstart', (e) => {
                if (e.target && e.target.closest && e.target.closest('.hub-ai-thinking-content')) return;
                hubAiUserTouchingScroll = true;
            }, { passive: true });
            const endTouchScroll = () => {
                hubAiUserTouchingScroll = false;
                const dist = Math.max(0, scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight);
                if (dist <= 20) {
                    hubAiAutoFollowBottom = true;
                    if (hubAiComposerCollapsed) {
                        _setHubAiComposerCollapsed(false);
                    }
                }
            };
            scroller.addEventListener('touchend', endTouchScroll, { passive: true });
            scroller.addEventListener('touchcancel', endTouchScroll, { passive: true });
            scroller.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse' && e.offsetX > scroller.clientWidth - 20) {
                    hubAiUserTouchingScroll = true;
                }
            }, { passive: true });
            window.addEventListener('pointerup', () => {
                if (hubAiUserTouchingScroll) hubAiUserTouchingScroll = false;
            }, { passive: true });
            scroller.addEventListener('scroll', () => {
                const curTop = scroller.scrollTop;
                if (hubAiProgrammaticScrollTop >= 0 && Math.abs(curTop - hubAiProgrammaticScrollTop) <= 4) {
                    hubAiProgrammaticScrollTop = -1;
                    hubAiLastScrollTop = curTop;
                    return;
                }
                hubAiProgrammaticScrollTop = -1;
                const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
                const dist = Math.max(0, maxScroll - curTop);
                const delta = curTop - hubAiLastScrollTop;
                hubAiLastScrollTop = curTop;
                hubAiAutoFollowBottom = dist <= 12;

                if (delta < 0) {
                    hubAiScrollUpAccum += (-delta);
                    if (!hubAiComposerCollapsed
                        && maxScroll > 60
                        && dist > 40
                        && hubAiScrollUpAccum >= 24
                        && !hubAiMobileKbOpen
                        && Date.now() >= hubAiComposerFocusExpandUntil) {
                        const inputEl = _getHubAiInputEl();
                        const activelyTyping = Boolean(
                            inputEl
                            && document.activeElement === inputEl
                            && _getHubAiInputPlainText().trim().length > 0
                        );
                        if (!activelyTyping) {
                            _setHubAiComposerCollapsed(true);
                        }
                    }
                } else if (delta > 0) {
                    hubAiScrollUpAccum = 0;
                    if (hubAiComposerCollapsed && dist <= 28) {
                        _setHubAiComposerCollapsed(false);
                    }
                }
            }, { passive: true });
        }

        const msgList = document.getElementById('hub-ai-messages-list');
        if (msgList) {
            msgList.addEventListener('scroll', (e) => {
                const t = e.target;
                if (!t || !t.classList || !t.classList.contains('hub-ai-thinking-content')) return;
                const dist = t.scrollHeight - t.scrollTop - t.clientHeight;
                hubAiThinkingAutoFollow = dist <= 14;
            }, true);
            msgList.addEventListener('wheel', (e) => {
                if (e.deltaY < 0 && e.target && e.target.closest && e.target.closest('.hub-ai-thinking-content')) {
                    hubAiThinkingAutoFollow = false;
                }
            }, { passive: true });
        }

        const ta = _getHubAiInputEl();
        if (ta) {
            ta.addEventListener('input', () => {
                _syncHubAiInputEmptyState();
                _autoResizeComposer();
                _refreshHubAiMentionMenu(ta);
            });
            ta.addEventListener('paste', (e) => {
                if (ta.tagName === 'TEXTAREA') return;
                e.preventDefault();
                const plain = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
                if (!plain) return;
                const sel = window.getSelection();
                if (sel && sel.rangeCount > 0) {
                    const range = sel.getRangeAt(0);
                    range.deleteContents();
                    const textNode = document.createTextNode(plain);
                    range.insertNode(textNode);
                    range.setStartAfter(textNode);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                } else {
                    ta.appendChild(document.createTextNode(plain));
                }
                _syncHubAiInputEmptyState();
                _autoResizeComposer();
                _refreshHubAiMentionMenu(ta);
            });
            ta.addEventListener('click', (e) => {
                const linkTok = e.target && e.target.closest ? e.target.closest('.hub-ai-word-link-token') : null;
                if (linkTok) {
                    e.preventDefault();
                    e.stopPropagation();
                    _openHubAiLinkEditor(linkTok);
                    return;
                }
                _closeHubAiLinkEditor();
                if (hubAiWordtraceEnabled) _refreshHubAiMentionMenu(ta);
            });
            ta.addEventListener('keyup', (e) => {
                if (hubAiWordtraceEnabled && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                    _refreshHubAiMentionMenu(ta);
                }
            });
            ta.addEventListener('keydown', (e) => {
                if (e.isComposing) return;
                if (hubAiMentionOpen) {
                    if (e.key === 'ArrowDown') {
                        if (hubAiMentionItems.length > 0) {
                            e.preventDefault();
                            hubAiMentionActiveIdx = (hubAiMentionActiveIdx + 1) % hubAiMentionItems.length;
                            _syncHubAiMentionActiveItem(true);
                        }
                        return;
                    }
                    if (e.key === 'ArrowUp') {
                        if (hubAiMentionItems.length > 0) {
                            e.preventDefault();
                            hubAiMentionActiveIdx = (hubAiMentionActiveIdx - 1 + hubAiMentionItems.length) % hubAiMentionItems.length;
                            _syncHubAiMentionActiveItem(true);
                        }
                        return;
                    }
                    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
                        if (hubAiMentionItems.length > 0) {
                            e.preventDefault();
                            selectHubAiMentionItem(hubAiMentionActiveIdx);
                            return;
                        }
                    }
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        _closeHubAiMentionPopover();
                        return;
                    }
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
                    if (!isCoarse) {
                        e.preventDefault();
                        handleHubAiSendClick();
                        return;
                    }
                }
                if (e.key === 'Enter' && ta.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    const sel = window.getSelection();
                    if (sel && sel.rangeCount > 0) {
                        const range = sel.getRangeAt(0);
                        range.deleteContents();
                        const nl = document.createTextNode('\n');
                        range.insertNode(nl);
                        range.setStartAfter(nl);
                        if (!nl.nextSibling) {
                            const zwsp = document.createTextNode('\u200B');
                            nl.parentNode.insertBefore(zwsp, nl.nextSibling);
                            range.setStart(zwsp, 0);
                        }
                        range.collapse(true);
                        sel.removeAllRanges();
                        sel.addRange(range);
                        _syncHubAiInputEmptyState();
                        _autoResizeComposer();
                    }
                }
            });
            ta.addEventListener('focus', () => {
                hubAiComposerFocusExpandUntil = Date.now() + 360;
                if (hubAiComposerCollapsed) {
                    _setHubAiComposerCollapsed(false);
                }
                _closeAllHubAiMenus();
                if (hubAiWordtraceEnabled) _refreshHubAiMentionMenu(ta);
                _scheduleHubAiMobileKeyboardLayout();
            });
            ta.addEventListener('blur', () => {
                _closeHubAiMentionPopover();
                setTimeout(_scheduleHubAiMobileKeyboardLayout, 140);
            });
        }

        const composerEl = document.getElementById('hub-ai-composer');
        if (composerEl) {
            composerEl.addEventListener('pointerdown', () => {
                if (hubAiComposerCollapsed) {
                    hubAiComposerFocusExpandUntil = Date.now() + 360;
                    _setHubAiComposerCollapsed(false);
                }
            });
        }

        const linkEditInp = document.getElementById('hub-ai-link-editor-input');
        if (linkEditInp) {
            linkEditInp.addEventListener('input', () => {
                _renderHubAiLinkEditorList(linkEditInp.value || '');
            });
            linkEditInp.addEventListener('keydown', (e) => {
                if (e.isComposing) return;
                if (e.key === 'Escape') {
                    e.preventDefault();
                    _closeHubAiLinkEditor({ restoreFocus: true });
                    return;
                }
                if (e.key === 'ArrowDown' && hubAiLinkEditorItems.length > 0) {
                    e.preventDefault();
                    hubAiLinkEditorActiveIdx = (hubAiLinkEditorActiveIdx + 1) % hubAiLinkEditorItems.length;
                    const items = document.querySelectorAll('#hub-ai-link-editor-list .hub-ai-mention-item');
                    items.forEach((btn, i) => {
                        btn.classList.toggle('is-active', i === hubAiLinkEditorActiveIdx);
                        btn.setAttribute('aria-selected', i === hubAiLinkEditorActiveIdx ? 'true' : 'false');
                        if (i === hubAiLinkEditorActiveIdx) btn.scrollIntoView({ block: 'nearest' });
                    });
                    return;
                }
                if (e.key === 'ArrowUp' && hubAiLinkEditorItems.length > 0) {
                    e.preventDefault();
                    hubAiLinkEditorActiveIdx = (hubAiLinkEditorActiveIdx - 1 + hubAiLinkEditorItems.length) % hubAiLinkEditorItems.length;
                    const items = document.querySelectorAll('#hub-ai-link-editor-list .hub-ai-mention-item');
                    items.forEach((btn, i) => {
                        btn.classList.toggle('is-active', i === hubAiLinkEditorActiveIdx);
                        btn.setAttribute('aria-selected', i === hubAiLinkEditorActiveIdx ? 'true' : 'false');
                        if (i === hubAiLinkEditorActiveIdx) btn.scrollIntoView({ block: 'nearest' });
                    });
                    return;
                }
                if (e.key === 'Enter' && hubAiLinkEditorItems.length > 0) {
                    e.preventDefault();
                    replaceActiveHubAiLink(hubAiLinkEditorActiveIdx);
                }
            });
        }

        const ws = document.getElementById('hub-ai-chat-workspace');
        if (ws) {
            ws.addEventListener('focusin', (e) => {
                if (e.target && e.target.matches && e.target.matches('.hub-ai-user-edit-textarea, .hub-ai-history-rename-input')) {
                    setTimeout(_syncHubAiMobileKeyboardLayout, 60);
                }
            });
            ws.addEventListener('focusout', () => {
                setTimeout(_syncHubAiMobileKeyboardLayout, 140);
            });
        }

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', _scheduleHubAiMobileKeyboardLayout);
            window.visualViewport.addEventListener('scroll', _scheduleHubAiMobileKeyboardLayout);
        }
        window.addEventListener('resize', () => {
            _scheduleHubAiMobileKeyboardLayout();
            _syncComposerToolbarCompact();
        });

        const footerEl = document.getElementById('hub-ai-composer-footer');
        if (footerEl && typeof ResizeObserver !== 'undefined') {
            hubAiToolbarResizeObserver = new ResizeObserver(() => _syncComposerToolbarCompact());
            hubAiToolbarResizeObserver.observe(footerEl);
        }

        // 手机端左右滑动手势：右滑打开左侧历史记录抽屉，左滑关闭抽屉
        if (ws) {
            let swipeStartX = 0;
            let swipeStartY = 0;
            let swipeStartTime = 0;
            let swipeMode = null; // null | 'open' | 'close'
            let swipeLocked = false;
            let swipeCancelled = false;
            let swipeCurDx = 0;
            const sidebarEl = document.getElementById('hub-ai-sidebar');
            const backdropEl = document.getElementById('hub-ai-drawer-backdrop');

            const resetSwipeInlineStyles = () => {
                if (sidebarEl) {
                    sidebarEl.style.transition = '';
                    sidebarEl.style.transform = '';
                }
                if (backdropEl) {
                    backdropEl.style.transition = '';
                    backdropEl.style.opacity = '';
                }
            };

            ws.addEventListener('touchstart', (e) => {
                if (window.innerWidth >= 768 || !e.touches || e.touches.length !== 1) return;
                const t = e.touches[0];
                const isOpen = ws.classList.contains('is-drawer-open');
                if (!isOpen && e.target && e.target.closest && e.target.closest('.hub-ai-table-wrap, .hub-ai-code-pre, .hub-ai-mention-popover, .hub-ai-link-editor')) {
                    swipeMode = null;
                    return;
                }
                swipeStartX = t.clientX;
                swipeStartY = t.clientY;
                swipeStartTime = Date.now();
                swipeMode = isOpen ? 'close' : 'open';
                swipeLocked = false;
                swipeCancelled = false;
                swipeCurDx = 0;
            }, { passive: true });

            ws.addEventListener('touchmove', (e) => {
                if (!swipeMode || swipeCancelled || window.innerWidth >= 768 || !e.touches || e.touches.length !== 1) return;
                const t = e.touches[0];
                const dx = t.clientX - swipeStartX;
                const dy = t.clientY - swipeStartY;
                if (!swipeLocked) {
                    if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 0.9) {
                        swipeCancelled = true;
                        return;
                    }
                    if (swipeMode === 'open' && dx > 14 && dx > Math.abs(dy) * 1.35) {
                        swipeLocked = true;
                        if (backdropEl) backdropEl.hidden = false;
                    } else if (swipeMode === 'close' && dx < -14 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                        swipeLocked = true;
                    } else {
                        return;
                    }
                }
                swipeCurDx = dx;
                const drawerW = (sidebarEl && sidebarEl.offsetWidth) || Math.min(286, window.innerWidth * 0.82);
                if (sidebarEl) {
                    sidebarEl.style.transition = 'none';
                    sidebarEl.style.visibility = 'visible';
                    if (swipeMode === 'open') {
                        const progress = Math.max(0, Math.min(1, dx / drawerW));
                        sidebarEl.style.transform = `translate3d(${(-1 + progress) * 100}%, 0, 0)`;
                        if (backdropEl) {
                            backdropEl.style.transition = 'none';
                            backdropEl.style.background = 'rgba(15, 23, 42, 0.45)';
                            backdropEl.style.visibility = 'visible';
                            backdropEl.style.opacity = String(progress);
                        }
                    } else {
                        const progress = Math.max(0, Math.min(1, 1 + dx / drawerW));
                        sidebarEl.style.transform = `translate3d(${(-1 + progress) * 100}%, 0, 0)`;
                        if (backdropEl) {
                            backdropEl.style.transition = 'none';
                            backdropEl.style.opacity = String(progress);
                        }
                    }
                }
            }, { passive: true });

            const finishSwipe = () => {
                if (!swipeMode) return;
                const mode = swipeMode;
                const locked = swipeLocked;
                const dx = swipeCurDx;
                const dt = Math.max(1, Date.now() - swipeStartTime);
                swipeMode = null;
                swipeLocked = false;
                swipeCancelled = false;
                swipeCurDx = 0;
                if (!locked) return;
                resetSwipeInlineStyles();
                if (sidebarEl) sidebarEl.style.visibility = '';
                if (backdropEl) {
                    backdropEl.style.background = '';
                    backdropEl.style.visibility = '';
                }
                const velocity = Math.abs(dx) / dt;
                if (mode === 'open') {
                    if (dx > 56 || (dx > 28 && velocity > 0.35)) {
                        openHubAiDrawer();
                    } else {
                        closeHubAiDrawer();
                    }
                } else {
                    if (dx < -48 || (dx < -24 && velocity > 0.35)) {
                        closeHubAiDrawer();
                    } else {
                        openHubAiDrawer();
                    }
                }
            };
            ws.addEventListener('touchend', finishSwipe, { passive: true });
            ws.addEventListener('touchcancel', finishSwipe, { passive: true });
        }

        document.addEventListener('pointerdown', (e) => {
            if (hubAiOpenMenu && !e.target.closest('.hub-ai-dropdown')) {
                _closeAllHubAiMenus();
            }
            if (hubAiMentionOpen && !e.target.closest('#hub-ai-mention-popover') && !e.target.closest('#hub-ai-input')) {
                _closeHubAiMentionPopover();
            }
            if (hubAiEditingLinkToken && !e.target.closest('#hub-ai-link-editor') && !e.target.closest('.hub-ai-word-link-token')) {
                _closeHubAiLinkEditor();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (hubAiEditingLinkToken) {
                    e.preventDefault();
                    _closeHubAiLinkEditor({ restoreFocus: true });
                    return;
                }
                if (hubAiMentionOpen) {
                    e.preventDefault();
                    _closeHubAiMentionPopover();
                    return;
                }
                if (hubAiOpenMenu === 'thinking' && hubAiThinkingSubmenuOpen) {
                    e.preventDefault();
                    _setHubAiThinkingSubmenuOpen(false);
                    const subTrig = document.getElementById('hub-ai-thinking-sub-trigger');
                    if (subTrig) try { subTrig.focus({ preventScroll: true }); } catch (err) { }
                    return;
                }
                if (hubAiOpenMenu) {
                    e.preventDefault();
                    _closeAllHubAiMenus('trigger');
                    return;
                }
                const wsEl = document.getElementById('hub-ai-chat-workspace');
                if (wsEl && wsEl.classList.contains('is-drawer-open')) {
                    closeHubAiDrawer();
                }
                return;
            }
            if (!hubAiOpenMenu) return;
            const activeDropdown = document.getElementById(hubAiOpenMenu === 'thinking' ? 'hub-ai-thinking-wrap' : 'hub-ai-model-wrap');
            if (!activeDropdown) return;

            if (e.key === 'Tab') {
                _closeAllHubAiMenus();
                return;
            }
            if (e.key === 'ArrowRight' && hubAiOpenMenu === 'thinking') {
                const subTrig = activeDropdown.querySelector('#hub-ai-thinking-sub-trigger');
                if (subTrig && document.activeElement === subTrig) {
                    e.preventDefault();
                    _setHubAiThinkingSubmenuOpen(true);
                    const firstSub = activeDropdown.querySelector('#hub-ai-thinking-submenu .hub-ai-menu-item');
                    if (firstSub) try { firstSub.focus({ preventScroll: true }); } catch (err) { }
                }
                return;
            }
            if (e.key === 'ArrowLeft' && hubAiOpenMenu === 'thinking' && hubAiThinkingSubmenuOpen) {
                const submenu = activeDropdown.querySelector('#hub-ai-thinking-submenu');
                if (submenu && submenu.contains(document.activeElement)) {
                    e.preventDefault();
                    _setHubAiThinkingSubmenuOpen(false);
                    const subTrig = activeDropdown.querySelector('#hub-ai-thinking-sub-trigger');
                    if (subTrig) try { subTrig.focus({ preventScroll: true }); } catch (err) { }
                }
                return;
            }
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
                const inSubmenu = Boolean(hubAiOpenMenu === 'thinking' && hubAiThinkingSubmenuOpen && activeDropdown.querySelector('#hub-ai-thinking-submenu')?.contains(document.activeElement));
                const container = inSubmenu
                    ? activeDropdown.querySelector('#hub-ai-thinking-submenu')
                    : activeDropdown.querySelector('.hub-ai-menu');
                if (!container) return;
                const items = Array.from(container.querySelectorAll('.hub-ai-menu-item')).filter(el => el.closest('[role="menu"]') === container);
                if (!items.length) return;
                e.preventDefault();
                const cur = items.indexOf(document.activeElement);
                let nextIdx = 0;
                if (e.key === 'Home') nextIdx = 0;
                else if (e.key === 'End') nextIdx = items.length - 1;
                else if (cur < 0) nextIdx = e.key === 'ArrowUp' ? items.length - 1 : 0;
                else nextIdx = (cur + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
                try { items[nextIdx].focus({ preventScroll: true }); } catch (err) { }
            }
        });
    }

    function openHubAiDrawer() {
        const ws = document.getElementById('hub-ai-chat-workspace');
        const sidebar = document.getElementById('hub-ai-sidebar');
        const backdrop = document.getElementById('hub-ai-drawer-backdrop');
        const openBtn = document.getElementById('btn-hub-ai-drawer-open');
        const closeBtn = document.getElementById('btn-hub-ai-drawer-close');
        if (!ws || !sidebar) return;
        _closeAllHubAiMenus();
        if (hubAiDrawerHideTimer) {
            clearTimeout(hubAiDrawerHideTimer);
            hubAiDrawerHideTimer = null;
        }
        if (backdrop) {
            backdrop.hidden = false;
            void backdrop.offsetWidth;
        }
        ws.classList.add('is-drawer-open');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
        if (window.innerWidth < 768) {
            const ta = document.getElementById('hub-ai-input');
            if (ta && document.activeElement === ta) {
                try { ta.blur(); } catch (e) { }
            }
            sidebar.setAttribute('role', 'dialog');
            sidebar.setAttribute('aria-modal', 'true');
            if (closeBtn && typeof closeBtn.focus === 'function') {
                setTimeout(() => { try { closeBtn.focus({ preventScroll: true }); } catch (e) { } }, 40);
            }
        }
    }
    window.openHubAiDrawer = openHubAiDrawer;

    function closeHubAiDrawer() {
        const ws = document.getElementById('hub-ai-chat-workspace');
        const sidebar = document.getElementById('hub-ai-sidebar');
        const backdrop = document.getElementById('hub-ai-drawer-backdrop');
        const openBtn = document.getElementById('btn-hub-ai-drawer-open');
        if (!ws) return;
        const wasOpen = ws.classList.contains('is-drawer-open');
        ws.classList.remove('is-drawer-open');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
        if (sidebar) {
            sidebar.removeAttribute('role');
            sidebar.removeAttribute('aria-modal');
        }
        if (hubAiDrawerHideTimer) {
            clearTimeout(hubAiDrawerHideTimer);
            hubAiDrawerHideTimer = null;
        }
        if (backdrop) {
            const hideBackdropNow = () => {
                if (!ws.classList.contains('is-drawer-open')) {
                    backdrop.hidden = true;
                }
                hubAiDrawerHideTimer = null;
            };
            if (!wasOpen || _prefersReducedMotion() || window.innerWidth >= 768) {
                hideBackdropNow();
            } else {
                hubAiDrawerHideTimer = setTimeout(hideBackdropNow, 240);
            }
        }
        if (wasOpen && openBtn && window.innerWidth < 768 && typeof openBtn.focus === 'function') {
            try { openBtn.focus({ preventScroll: true }); } catch (e) { }
        }
    }
    window.closeHubAiDrawer = closeHubAiDrawer;

    function _abortActiveHubAiRequest() {
        _stopActiveRevealer();
        _closeHubAiMentionPopover();
        _closeHubAiLinkEditor();
        if (typeof hideSearchSelectionPopover === 'function') hideSearchSelectionPopover(false);
        hubAiEditingMsgIdx = -1;
        hubAiRenamingSessionId = null;
        if (hubAiIsSending) {
            hubAiRunId++;
            hubAiIsSending = false;
            if (hubAiAbortController) {
                try { hubAiAbortController.abort(); } catch (e) { }
                hubAiAbortController = null;
            }
        }
    }

    function toggleHubAiTempChat() {
        _closeAllHubAiMenus();
        _abortActiveHubAiRequest();
        _setHubAiComposerCollapsed(false, { immediate: true });
        if (hubAiTempMode) {
            hubAiTempMode = false;
            hubAiTempSession = null;
            hubAiActiveSessionId = null;
            _pickNextGreeting();
            _applyModelForContext(null);
        } else {
            hubAiTempMode = true;
            hubAiWelcomeSeq++;
            hubAiTempSession = {
                id: `temp_${Date.now().toString(36)}`,
                isTemp: true,
                title: '临时对话',
                lastModel: hubAiSelectedModel,
                updatedAt: Date.now(),
                messages: []
            };
        }
        _renderHistoryList();
        _renderActiveMessages();
        _updateComposerMetaUI();
        closeHubAiDrawer();
        const ta = document.getElementById('hub-ai-input');
        if (ta && window.innerWidth >= 768) setTimeout(() => { try { ta.focus(); } catch (e) { } }, 60);
    }
    window.toggleHubAiTempChat = toggleHubAiTempChat;

    function createNewHubAiSession() {
        _closeAllHubAiMenus();
        _abortActiveHubAiRequest();
        _setHubAiComposerCollapsed(false, { immediate: true });
        hubAiTempMode = false;
        hubAiTempSession = null;
        hubAiActiveSessionId = null;
        _pickNextGreeting();
        _applyModelForContext(null);
        _renderHistoryList();
        _renderActiveMessages();
        _updateComposerMetaUI();
        closeHubAiDrawer();
        const ta = document.getElementById('hub-ai-input');
        if (ta && window.innerWidth >= 768) setTimeout(() => { try { ta.focus(); } catch (e) { } }, 60);
    }
    window.createNewHubAiSession = createNewHubAiSession;

    function selectHubAiSession(sessionId) {
        if (!sessionId) return;
        _closeAllHubAiMenus();
        _abortActiveHubAiRequest();
        _setHubAiComposerCollapsed(false, { immediate: true });
        hubAiTempMode = false;
        hubAiTempSession = null;
        hubAiActiveSessionId = sessionId;
        _applyModelForContext(_getActiveSession());
        _renderHistoryList();
        _renderActiveMessages({ scrollMode: 'bottom' });
        _updateComposerMetaUI();
        closeHubAiDrawer();
    }
    window.selectHubAiSession = selectHubAiSession;

    function deleteHubAiSession(sessionId, event) {
        if (event) event.stopPropagation();
        if (hubAiRenamingSessionId === sessionId) hubAiRenamingSessionId = null;
        hubAiEditingMsgIdx = -1;
        hubAiSessions = hubAiSessions.filter(s => s.id !== sessionId);
        let activeChanged = false;
        if (hubAiActiveSessionId === sessionId) {
            _stopActiveRevealer();
            hubAiActiveSessionId = hubAiSessions.length > 0 ? hubAiSessions[0].id : null;
            if (!hubAiActiveSessionId) _pickNextGreeting();
            activeChanged = true;
        }
        _saveSessions();
        if (activeChanged) {
            _applyModelForContext(_getActiveSession());
            _updateComposerMetaUI();
        }
        _renderHistoryList();
        _renderActiveMessages();
    }
    window.deleteHubAiSession = deleteHubAiSession;

    function updateHubAiSystemPromptCounter() {
        const ta = document.getElementById('input-hub-ai-system-prompt');
        const counter = document.getElementById('hub-ai-sysprompt-count');
        if (!ta) return;
        const chars = Array.from(ta.value || '');
        if (chars.length > HUB_AI_MAX_SYSTEM_PROMPT_CHARS) {
            ta.value = chars.slice(0, HUB_AI_MAX_SYSTEM_PROMPT_CHARS).join('');
        }
        const len = Math.min(HUB_AI_MAX_SYSTEM_PROMPT_CHARS, chars.length);
        if (counter) {
            counter.textContent = `${len} / ${HUB_AI_MAX_SYSTEM_PROMPT_CHARS}`;
            counter.classList.toggle('is-limit', len >= HUB_AI_MAX_SYSTEM_PROMPT_CHARS);
        }
    }
    window.updateHubAiSystemPromptCounter = updateHubAiSystemPromptCounter;

    function clearHubAiSystemPromptInput() {
        const ta = document.getElementById('input-hub-ai-system-prompt');
        if (ta) {
            ta.value = '';
            ta.focus();
        }
        updateHubAiSystemPromptCounter();
    }
    window.clearHubAiSystemPromptInput = clearHubAiSystemPromptInput;

    function openAiSystemPromptDialog() {
        _closeAllHubAiMenus();
        const dlg = document.getElementById('dialog-ai-system-prompt');
        const ta = document.getElementById('input-hub-ai-system-prompt');
        if (!dlg) return;
        if (!hubAiSysPromptDialogBound) {
            hubAiSysPromptDialogBound = true;
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) dlg.close();
                    pressedOutside = false;
                });
            }
        }
        if (ta) {
            ta.value = hubAiSystemPrompt || '';
        }
        updateHubAiSystemPromptCounter();
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
        if (ta) {
            setTimeout(() => {
                try {
                    ta.focus();
                    ta.selectionStart = ta.selectionEnd = ta.value.length;
                } catch (e) { }
            }, 40);
        }
    }
    window.openAiSystemPromptDialog = openAiSystemPromptDialog;

    function saveHubAiSystemPromptDialog() {
        const dlg = document.getElementById('dialog-ai-system-prompt');
        const ta = document.getElementById('input-hub-ai-system-prompt');
        const raw = ta ? ta.value : '';
        _saveHubAiSystemPrompt(raw);
        _updateTempAndPromptHeaderUI();
        if (dlg) {
            if (typeof dlg.close === 'function') dlg.close();
            else dlg.removeAttribute('open');
        }
        if (typeof showToast === 'function') {
            showToast(hubAiSystemPrompt ? '已保存全局系统提示词' : '已恢复默认系统提示词');
        }
    }
    window.saveHubAiSystemPromptDialog = saveHubAiSystemPromptDialog;

    function openAiChatRulesDialog() {
        const dlg = document.getElementById('dialog-ai-chat-rules');
        if (!dlg) return;
        if (!hubAiRulesDialogBound) {
            hubAiRulesDialogBound = true;
            if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e, el) => {
                    const r = el.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
                dlg.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e, dlg)) dlg.close();
                    pressedOutside = false;
                });
            }
        }
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
    }
    window.openAiChatRulesDialog = openAiChatRulesDialog;

    function copyHubAiMessage(idx) {
        const session = _getActiveSession();
        const msg = session && session.messages && session.messages[idx];
        if (!msg || !msg.content) return;
        if (typeof copyTextWithFeedback === 'function') {
            copyTextWithFeedback(msg.content);
        }
    }
    window.copyHubAiMessage = copyHubAiMessage;

    function _getSavedPasswordHash(username) {
        if (!username) return '';
        try {
            const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? SafeStorage.getItem('vocab_device_accounts')
                : localStorage.getItem('vocab_device_accounts');
            const list = raw ? JSON.parse(raw) : [];
            if (Array.isArray(list)) {
                const hit = list.find(a => a && a.username === username && a.type !== 'bilibili' && a.hashedPassword);
                if (hit && hit.hashedPassword) return String(hit.hashedPassword).trim();
            }
        } catch (e) { }
        return '';
    }

    function _createStreamRevealer(myRunId, msgIdx, pendingMsg) {
        let targetReasoning = '';
        let targetContent = '';
        let shownReasoningLen = 0;
        let shownContentLen = 0;
        let thinkingStartAt = 0;
        let streamFinished = false;
        let cancelled = false;
        let rafId = null;
        let lastTickAt = 0;
        let doneResolver = null;
        const donePromise = new Promise(resolve => { doneResolver = resolve; });

        const resolveDone = () => {
            if (doneResolver) {
                const fn = doneResolver;
                doneResolver = null;
                fn();
            }
        };

        const finalizeThinkingTimer = () => {
            if (thinkingStartAt && !pendingMsg.thinkingSeconds) {
                pendingMsg.thinkingSeconds = Math.max(1, Math.round((Date.now() - thinkingStartAt) / 1000));
            }
        };

        const syncDom = () => {
            pendingMsg.reasoning = targetReasoning.slice(0, shownReasoningLen);
            pendingMsg.content = targetContent.slice(0, shownContentLen);
            const msgEl = document.querySelector(`#hub-ai-messages-list .hub-ai-msg[data-msg-idx="${msgIdx}"]`);
            if (!msgEl) return;
            const bubbleEl = msgEl.querySelector('.hub-ai-msg-bubble');
            if (!bubbleEl) return;

            const hasReasoning = Boolean(pendingMsg.reasoning);
            const hasContent = Boolean(pendingMsg.content);
            const existingDetails = bubbleEl.querySelector('.hub-ai-thinking-details');
            const existingAnswer = bubbleEl.querySelector('.hub-ai-answer-body');

            if ((!hasReasoning || existingDetails) && existingAnswer) {
                if (hasReasoning && existingDetails) {
                    const labelEl = existingDetails.querySelector('.hub-ai-thinking-label');
                    if (labelEl) labelEl.textContent = _formatThinkingLabel(pendingMsg, true);
                    const contentEl = existingDetails.querySelector('.hub-ai-thinking-content');
                    if (contentEl) {
                        contentEl.innerHTML = `${_renderSafeMarkdown(pendingMsg.reasoning)}${!hasContent ? '<span class="hub-ai-stream-cursor" aria-hidden="true"></span>' : ''}`;
                        if (hubAiThinkingAutoFollow) {
                            contentEl.scrollTop = contentEl.scrollHeight;
                        }
                    }
                }
                existingAnswer.innerHTML = hasContent
                    ? `${_renderSafeMarkdown(pendingMsg.content)}<span class="hub-ai-stream-cursor" aria-hidden="true"></span>`
                    : '';
            } else {
                bubbleEl.innerHTML = _buildAssistantBodyHtml(pendingMsg, { streaming: true, msgIdx });
                if (hasReasoning && hubAiThinkingAutoFollow) {
                    const contentEl = bubbleEl.querySelector('.hub-ai-thinking-content');
                    if (contentEl) contentEl.scrollTop = contentEl.scrollHeight;
                }
            }
            _scrollMessagesToBottom({ force: false });
        };

        const calcStep = (backlog, dt) => {
            if (_prefersReducedMotion()) return backlog;
            if (backlog <= 6) {
                return dt >= 28 ? 1 : 0;
            }
            if (backlog <= 28) {
                return dt >= 20 ? Math.max(1, Math.ceil(backlog / 8)) : 0;
            }
            return Math.max(3, Math.ceil(backlog / 7));
        };

        const tick = (now) => {
            rafId = null;
            if (cancelled || myRunId !== hubAiRunId) {
                resolveDone();
                return;
            }
            const dt = lastTickAt ? (now - lastTickAt) : 32;
            const remReasoning = targetReasoning.length - shownReasoningLen;
            const remContent = targetContent.length - shownContentLen;

            let advanced = false;
            if (remReasoning > 0) {
                const step = calcStep(remReasoning, dt);
                if (step > 0) {
                    shownReasoningLen = Math.min(targetReasoning.length, shownReasoningLen + step);
                    advanced = true;
                }
            } else if (remContent > 0) {
                const step = calcStep(remContent, dt);
                if (step > 0) {
                    shownContentLen = Math.min(targetContent.length, shownContentLen + step);
                    advanced = true;
                }
            }

            if (advanced) {
                lastTickAt = now;
                syncDom();
            }

            if (shownReasoningLen < targetReasoning.length || shownContentLen < targetContent.length) {
                rafId = requestAnimationFrame(tick);
            } else if (streamFinished) {
                resolveDone();
            }
        };

        const ensureLoop = () => {
            if (!rafId && !cancelled) {
                rafId = requestAnimationFrame(tick);
            }
        };

        return {
            pushDelta(delta) {
                if (cancelled || myRunId !== hubAiRunId) return;
                if (delta && typeof delta.reasoning === 'string' && delta.reasoning) {
                    if (!thinkingStartAt) thinkingStartAt = Date.now();
                    targetReasoning += delta.reasoning;
                }
                if (delta && typeof delta.content === 'string' && delta.content) {
                    if (thinkingStartAt) finalizeThinkingTimer();
                    targetContent += delta.content;
                }
                if (targetReasoning.length > shownReasoningLen || targetContent.length > shownContentLen) {
                    ensureLoop();
                }
            },
            setFinal(fullContent, fullReasoning) {
                if (cancelled || myRunId !== hubAiRunId) return;
                if (typeof fullReasoning === 'string' && fullReasoning.length > targetReasoning.length) {
                    if (!thinkingStartAt) thinkingStartAt = Date.now() - 1000;
                    targetReasoning = fullReasoning;
                }
                if (thinkingStartAt) finalizeThinkingTimer();
                if (typeof fullContent === 'string' && fullContent.length > targetContent.length) {
                    targetContent = fullContent;
                }
                streamFinished = true;
                if (shownReasoningLen < targetReasoning.length || shownContentLen < targetContent.length) {
                    ensureLoop();
                } else {
                    resolveDone();
                }
            },
            waitUntilFinished() {
                if (streamFinished && shownReasoningLen >= targetReasoning.length && shownContentLen >= targetContent.length) {
                    return Promise.resolve();
                }
                return donePromise;
            },
            stopAndFinalize() {
                if (thinkingStartAt) finalizeThinkingTimer();
                pendingMsg.reasoning = targetReasoning.slice(0, shownReasoningLen).trim();
                pendingMsg.content = targetContent.slice(0, shownContentLen).trim();
                cancelled = true;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                resolveDone();
            },
            cancel() {
                cancelled = true;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                resolveDone();
            }
        };
    }

    function startEditHubAiMessage(idx) {
        if (hubAiIsSending) return;
        const session = _getActiveSession();
        if (!session || !session.messages || !session.messages[idx] || session.messages[idx].role !== 'user') return;
        hubAiEditingMsgIdx = idx;
        _renderActiveMessages();
    }
    window.startEditHubAiMessage = startEditHubAiMessage;

    function cancelEditHubAiMessage() {
        if (hubAiEditingMsgIdx < 0) return;
        hubAiEditingMsgIdx = -1;
        _renderActiveMessages();
    }
    window.cancelEditHubAiMessage = cancelEditHubAiMessage;

    function submitEditHubAiMessage(idx) {
        if (hubAiIsSending) return;
        const session = _getActiveSession();
        if (!session || !session.messages || !session.messages[idx] || session.messages[idx].role !== 'user') return;
        const ta = document.getElementById(`hub-ai-edit-textarea-${idx}`);
        const newText = ta ? ta.value.trim() : '';
        if (!newText) {
            if (ta) ta.focus();
            return;
        }
        if (newText.length > 1500) {
            if (typeof showToast === 'function') showToast('单次输入请控制在 1500 字符以内');
            return;
        }
        hubAiEditingMsgIdx = -1;
        session.messages = session.messages.slice(0, idx);
        if (idx === 0) {
            session.title = newText.replace(/\s+/g, ' ').slice(0, 22);
        }
        _dispatchHubAiPrompt(newText, { targetSession: session, clearComposer: false });
    }
    window.submitEditHubAiMessage = submitEditHubAiMessage;

    function retryHubAiMessage(idx) {
        if (hubAiIsSending) return;
        const session = _getActiveSession();
        if (!session || !Array.isArray(session.messages) || idx < 0 || idx >= session.messages.length) return;
        let userIdx = -1;
        for (let i = idx - 1; i >= 0; i--) {
            if (session.messages[i] && session.messages[i].role === 'user' && session.messages[i].content) {
                userIdx = i;
                break;
            }
        }
        if (userIdx < 0) return;
        const userText = String(session.messages[userIdx].content || '').trim();
        if (!userText) return;
        const prevAssistant = session.messages[idx];
        const prevLinked = Array.isArray(session.messages[userIdx].linkedWords) ? session.messages[userIdx].linkedWords.slice() : [];
        hubAiEditingMsgIdx = -1;
        session.messages = session.messages.slice(0, userIdx);
        if (prevAssistant && (prevAssistant.isImageTask || prevAssistant.imageId)) {
            _dispatchHubAiImagePrompt(userText, {
                targetSession: session,
                clearComposer: false,
                aspectRatio: prevAssistant.imageRatio || hubAiImageRatio,
                imageSize: prevAssistant.imageSize || hubAiImageSize
            });
            return;
        }
        _dispatchHubAiPrompt(userText, { targetSession: session, clearComposer: false, linkedWordsOverride: prevLinked });
    }
    window.retryHubAiMessage = retryHubAiMessage;

    async function _dispatchHubAiImagePrompt(promptText, { targetSession = null, clearComposer = true, aspectRatio = hubAiImageRatio, imageSize = hubAiImageSize } = {}) {
        if (!_isAiSupported()) {
            if (typeof showToast === 'function') showToast('离线模式下暂不支持 AI 生图');
            return;
        }
        const cleanText = String(promptText || '').trim();
        if (!cleanText) return;
        if (cleanText.length > 800) {
            if (typeof showToast === 'function') showToast('生图描述请控制在 800 字符以内');
            return;
        }
        const isGuest = _getUserKey() === 'guest';
        if (isGuest) {
            if (typeof showToast === 'function') showToast('请先登录后使用 AI 生图');
            _jumpToLoginFromAi();
            return;
        }
        if (!_isAuthorizedPaidAi()) {
            if (typeof showToast === 'function') showToast(`AI 生图（${HUB_AI_IMAGE_MODEL_LABEL}）仅限已授权账号使用`);
            return;
        }

        const sizeDef = HUB_AI_IMAGE_SIZES.find(s => s.value === imageSize) || _getActiveImageSizeDef();
        const needCoins = sizeDef.coins;
        let bal = (typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function') ? CoinManager.getBalance() : 0;
        if (bal < needCoins && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
            await CoinManager.syncFromCloud({ force: true }).catch(() => { });
            bal = CoinManager.getBalance();
        }
        if (bal < needCoins) {
            _updateComposerMetaUI();
            if (typeof showToast === 'function') showToast(`词币余额不足（当前 ${bal} 词币，${sizeDef.short} 生图需要 ${needCoins} 词币/张）`);
            return;
        }

        _loadSessionsForCurrentUser();
        const isTemp = Boolean(hubAiTempMode || (targetSession && targetSession.isTemp));
        let session = targetSession || _getActiveSession();
        if (isTemp) {
            if (!session || !session.isTemp) {
                session = { id: `temp_${Date.now().toString(36)}`, isTemp: true, title: '临时对话', lastModel: hubAiSelectedModel, updatedAt: Date.now(), messages: [] };
            } else {
                session.updatedAt = Date.now();
            }
            hubAiTempSession = session;
        } else if (!session) {
            const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            session = { id: newId, title: `生图：${cleanText.replace(/\s+/g, ' ').slice(0, 18)}`, lastModel: hubAiSelectedModel, updatedAt: Date.now(), messages: [] };
            hubAiSessions.unshift(session);
            hubAiActiveSessionId = newId;
        } else {
            session.updatedAt = Date.now();
            hubAiSessions = [session, ...hubAiSessions.filter(s => s.id !== session.id)];
        }
        const saveIfPersistent = () => { if (!isTemp) _saveSessions(); };

        session.messages.push({ role: 'user', content: cleanText, ts: Date.now() });
        const pendingRatioLabel = aspectRatio === 'auto' ? '自动比例' : aspectRatio;
        const pendingMsg = {
            role: 'assistant',
            content: '',
            model: HUB_AI_IMAGE_MODEL_ID,
            modelLabel: HUB_AI_IMAGE_MODEL_LABEL,
            isImageTask: true,
            imageRatio: aspectRatio,
            imageSize: sizeDef.value,
            imageBackground: hubAiImageBackground,
            imagePrompt: cleanText,
            pending: true,
            pendingText: `正在用 ${HUB_AI_IMAGE_MODEL_LABEL} 绘制图片...`,
            ts: Date.now()
        };
        session.messages.push(pendingMsg);
        saveIfPersistent();

        if (clearComposer) {
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            _clearHubAiInput();
        }

        const myRunId = ++hubAiRunId;
        hubAiIsSending = true;
        hubAiEditingMsgIdx = -1;
        hubAiAutoFollowBottom = true;
        _renderHistoryList();
        _renderActiveMessages({ scrollMode: 'bottom' });
        _updateComposerMetaUI();

        if (hubAiAbortController) {
            try { hubAiAbortController.abort(); } catch (e) { }
        }
        const controller = new AbortController();
        hubAiAbortController = controller;

        try {
            if (typeof invokeSupabaseEdgeFunction !== 'function') {
                pendingMsg.pending = false;
                delete pendingMsg.pendingText;
                pendingMsg.error = true;
                pendingMsg.content = 'AI 服务未初始化，请刷新页面后重试';
                saveIfPersistent();
                _renderActiveMessages();
                return;
            }
            const username = _getUserKey();
            const savedPassHash = _getSavedPasswordHash(username);
            const requestId = _createRequestId('img');
            const customPrompt = _clampSystemPrompt(hubAiSystemPrompt);
            const imgThinkingLevel = hubAiThinkingEnabled
                ? (_resolveEffectiveThinkingEffort(HUB_AI_IMAGE_THINKING_SPEC) || 'medium')
                : 'minimal';
            const imgPayload = {
                task: 'image',
                prompt: cleanText,
                aspectRatio,
                imageSize: sizeDef.value,
                outputFormat: hubAiImageOutputFormat,
                background: hubAiImageBackground,
                thinkingLevel: imgThinkingLevel,
                enableSearch: hubAiImageWebSearch,
                enableImageSearch: hubAiImageImgSearch,
                username,
                passwordHash: savedPassHash,
                requestId
            };
            if (customPrompt) imgPayload.customSystemPrompt = customPrompt;
            const resp = await invokeSupabaseEdgeFunction('ai-translate', imgPayload, { signal: controller.signal });

            if (myRunId !== hubAiRunId) return;
            const data = (resp && resp.data && typeof resp.data === 'object') ? resp.data : {};

            if (resp && resp.ok && data.status === 'ok' && data.imageBase64) {
                const mime = data.mimeType || 'image/png';
                const dataUrl = `data:${mime};base64,${data.imageBase64}`;
                const imgId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
                await _saveAiImageToCache(imgId, dataUrl);
                pendingMsg.imageId = imgId;
                pendingMsg.imageMime = mime;
                pendingMsg.imageRatio = data.aspectRatio || aspectRatio;
                pendingMsg.imageSize = data.imageSize || sizeDef.value;
                pendingMsg.imageBackground = data.background || hubAiImageBackground;
                pendingMsg.searched = Boolean(data.searched || data.imageSearched);
                pendingMsg.content = data.caption || '';
                const actualCost = Number(data.cost) || needCoins;
                pendingMsg.usageCoins = actualCost;
                pendingMsg.usageText = `${actualCost} 词币`;
                if (typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({
                        balance: typeof data.balance === 'number' ? data.balance : null,
                        delta: -actualCost,
                        title: `AI 生图（${HUB_AI_IMAGE_MODEL_LABEL} · ${pendingMsg.imageSize}）`,
                        sourceType: 'ai_translate'
                    });
                }
            } else {
                if (typeof data.balance === 'number' && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({ balance: data.balance, delta: 0 });
                }
                pendingMsg.error = true;
                pendingMsg.content = data.message || (resp && resp.aborted ? '已停止生成' : 'AI 生图失败，请稍后重试');
            }
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            session.updatedAt = Date.now();
            saveIfPersistent();
            _renderHistoryList();
            _renderActiveMessages({ scrollMode: 'follow' });
        } catch (err) {
            if (myRunId !== hubAiRunId) return;
            if (err && err.name === 'AbortError') return;
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            pendingMsg.error = true;
            pendingMsg.content = 'AI 生图请求异常，请检查网络后重试';
            saveIfPersistent();
            _renderActiveMessages();
        } finally {
            if (hubAiAbortController === controller) hubAiAbortController = null;
            if (myRunId === hubAiRunId) {
                hubAiIsSending = false;
                _updateComposerMetaUI();
                _renderActiveMessages({ scrollMode: 'follow' });
            }
        }
    }

    async function _dispatchHubAiPrompt(text, { targetSession = null, clearComposer = true, linkedWordsOverride = null } = {}) {
        if (!_isAiSupported()) {
            if (typeof showToast === 'function') showToast('离线模式下暂不支持 AI 对话');
            return;
        }
        const cleanText = String(text || '').trim();
        if (!cleanText) return;
        if (cleanText.length > 1500) {
            if (typeof showToast === 'function') showToast('单次输入请控制在 1500 字符以内');
            return;
        }

        const useWordtrace = Boolean(hubAiWordtraceEnabled);
        let kbBuildResult = { contextText: '', matchedWords: [], entryCount: 0, estTokens: 0 };
        let explicitLinkedForMsg = [];

        if (useWordtrace && window.AiKbManager) {
            try {
                await window.AiKbManager.ensureLoaded();
            } catch (e) { }
            const baseLinked = Array.isArray(linkedWordsOverride)
                ? linkedWordsOverride
                : (clearComposer ? _getHubAiInputLinkedWords() : []);
            const inlineMentioned = _extractMentionedWordsFromText(cleanText);
            const combinedLinked = [];
            const seenLinked = new Set();
            const pushLinked = (it) => {
                if (!it) return;
                const w = typeof it === 'string' ? it : it.word;
                if (!w) return;
                const k = String(w).trim().toLowerCase();
                if (seenLinked.has(k)) return;
                seenLinked.add(k);
                combinedLinked.push(it);
            };
            baseLinked.forEach(pushLinked);
            inlineMentioned.forEach(pushLinked);

            explicitLinkedForMsg = combinedLinked.slice(0, HUB_AI_MAX_LINKED_WORDS).map(it => {
                const w = typeof it === 'string' ? it : it.word;
                const books = (typeof it === 'object' && Array.isArray(it.books)) ? it.books.slice(0, 2) : [];
                return { word: w, books };
            });

            if (typeof window.AiKbManager.buildContextForPrompt === 'function') {
                kbBuildResult = window.AiKbManager.buildContextForPrompt(cleanText, combinedLinked, {
                    maxChars: 650,
                    maxEntries: 6
                });
            }
        }

        const activeModel = _getActiveModelDef();
        const isFree = Boolean(activeModel && activeModel.free);
        const isToy = _isToyEnv();
        const previewSession = targetSession || _getActiveSession();
        const minNeedCoins = isFree ? 0 : _estimateMinChatReserve(previewSession, cleanText, null, kbBuildResult.estTokens);

        if (!isFree) {
            if (!_isAuthorizedPaidAi()) {
                if (typeof showToast === 'function') showToast('当前仅可使用免费模型 GLM-4.7-Flash');
                hubAiSelectedModel = 'glm-4.7-flash';
                _ensureModelSelect();
                _updateComposerMetaUI();
                return;
            }
            let bal = (typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function') ? CoinManager.getBalance() : 0;
            if (bal < minNeedCoins && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function') {
                await CoinManager.syncFromCloud({ force: true }).catch(() => { });
                bal = CoinManager.getBalance();
            }
            if (bal < minNeedCoins) {
                _updateComposerMetaUI();
                if (typeof showToast === 'function') showToast(`词币余额不足（当前 ${bal} 词币，本次至少需要 ${minNeedCoins} 词币）`);
                return;
            }
        }

        _loadSessionsForCurrentUser();
        const isTemp = Boolean(hubAiTempMode || (targetSession && targetSession.isTemp));
        let session = targetSession || _getActiveSession();
        if (isTemp) {
            if (!session || !session.isTemp) {
                session = {
                    id: `temp_${Date.now().toString(36)}`,
                    isTemp: true,
                    title: '临时对话',
                    lastModel: activeModel.value,
                    updatedAt: Date.now(),
                    messages: []
                };
            } else {
                session.lastModel = activeModel.value;
                session.updatedAt = Date.now();
            }
            hubAiTempSession = session;
        } else if (!session) {
            const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            session = {
                id: newId,
                title: cleanText.replace(/\s+/g, ' ').slice(0, 22),
                lastModel: activeModel.value,
                updatedAt: Date.now(),
                messages: []
            };
            hubAiSessions.unshift(session);
            hubAiActiveSessionId = newId;
        } else {
            session.lastModel = activeModel.value;
            session.updatedAt = Date.now();
            hubAiSessions = [session, ...hubAiSessions.filter(s => s.id !== session.id)];
        }
        if (!_loadSavedHubAiModel()) {
            _saveHubAiModel(activeModel.value);
        }

        const saveIfPersistent = () => {
            if (!isTemp) _saveSessions();
        };

        const historyForApi = _buildHistoryForApi(session.messages, cleanText);
        const useThinking = Boolean(hubAiThinkingEnabled && _modelSupportsThinking(activeModel));
        const effectiveEffort = useThinking ? _resolveEffectiveThinkingEffort(activeModel) : '';
        const useSearch = Boolean(hubAiSearchEnabled && _modelSupportsSearch(activeModel));
        const customPrompt = _clampSystemPrompt(hubAiSystemPrompt);
        const initialPendingText = (useThinking && useSearch)
            ? '正在联网并深度思考...'
            : (useSearch ? '正在联网搜索...' : (useWordtrace ? (useThinking ? '正在结合词迹知识库深度思考...' : '正在检索词迹知识库...') : (useThinking ? '正在深度思考...' : '正在思考...')));

        const userMsgObj = { role: 'user', content: cleanText, ts: Date.now() };
        if (explicitLinkedForMsg.length > 0) {
            userMsgObj.linkedWords = explicitLinkedForMsg;
        }
        session.messages.push(userMsgObj);
        const pendingMsg = {
            role: 'assistant',
            content: '',
            reasoning: '',
            model: activeModel.value,
            modelLabel: activeModel.badgeLabel,
            thinking: useThinking,
            thinkingEffort: effectiveEffort || undefined,
            searched: useSearch,
            wordtraceMode: useWordtrace,
            kbMatchedWords: kbBuildResult.matchedWords && kbBuildResult.matchedWords.length > 0 ? kbBuildResult.matchedWords : undefined,
            pending: true,
            pendingText: initialPendingText,
            ts: Date.now()
        };
        session.messages.push(pendingMsg);
        const pendingMsgIdx = session.messages.length - 1;
        saveIfPersistent();

        if (clearComposer) {
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            _clearHubAiInput();
        }

        const myRunId = ++hubAiRunId;
        hubAiIsSending = true;
        hubAiEditingMsgIdx = -1;
        hubAiAutoFollowBottom = true;
        hubAiThinkingAutoFollow = true;
        _renderHistoryList();
        _renderActiveMessages({ scrollMode: 'bottom' });
        _updateComposerMetaUI();

        _stopActiveRevealer();
        const revealer = _createStreamRevealer(myRunId, pendingMsgIdx, pendingMsg);
        hubAiActiveRevealer = revealer;

        if (hubAiAbortController) {
            try { hubAiAbortController.abort(); } catch (e) { }
        }
        const controller = new AbortController();
        hubAiAbortController = controller;

        try {
            if (isToy) {
                pendingMsg.pending = false;
                delete pendingMsg.pendingText;
                pendingMsg.error = true;
                pendingMsg.content = 'Toy 环境暂不支持 AI 对话';
                saveIfPersistent();
                _renderActiveMessages();
                return;
            }

            const streamFn = (typeof invokeSupabaseEdgeFunctionStream === 'function')
                ? invokeSupabaseEdgeFunctionStream
                : (typeof invokeSupabaseEdgeFunction === 'function' ? invokeSupabaseEdgeFunction : null);

            if (!streamFn) {
                pendingMsg.pending = false;
                delete pendingMsg.pendingText;
                pendingMsg.error = true;
                pendingMsg.content = 'AI 服务未初始化，请刷新页面后重试';
                saveIfPersistent();
                _renderActiveMessages();
                return;
            }

            const username = _getUserKey() === 'guest' ? '' : _getUserKey();
            const savedPassHash = username ? _getSavedPasswordHash(username) : '';

            let resp = null;
            let data = {};
            for (let attempt = 0; attempt <= HUB_AI_CONCURRENCY_MAX_RETRIES; attempt++) {
                const requestId = _createRequestId('chat');
                const payload = {
                    task: 'chat',
                    model: activeModel.value,
                    enableThinking: useThinking,
                    enableSearch: useSearch,
                    wordtraceMode: useWordtrace,
                    stream: true,
                    messages: historyForApi,
                    username,
                    passwordHash: savedPassHash,
                    requestId
                };
                if (useWordtrace && kbBuildResult.contextText) {
                    payload.kbContext = kbBuildResult.contextText;
                }
                if (useThinking && effectiveEffort) {
                    payload.thinkingEffort = effectiveEffort;
                }
                if (customPrompt) {
                    payload.customSystemPrompt = customPrompt;
                }
                resp = await streamFn('ai-translate', payload, {
                    signal: controller.signal,
                    onDelta: (delta) => revealer.pushDelta(delta)
                });

                if (myRunId !== hubAiRunId) return;
                data = (resp && resp.data && typeof resp.data === 'object') ? resp.data : {};

                if (resp && resp.ok && data.status === 'ok' && data.reply) {
                    break;
                }
                const shouldRetry = _isConcurrencyBusyResponse(resp, data) && !data.retriesExhausted && attempt < HUB_AI_CONCURRENCY_MAX_RETRIES;
                if (!shouldRetry) {
                    break;
                }
                pendingMsg.pendingText = `并发较高，正在自动重试 (${attempt + 1}/${HUB_AI_CONCURRENCY_MAX_RETRIES})...`;
                _renderActiveMessages();
                await _sleepWithSignal(900 * (attempt + 1), controller.signal);
                if (myRunId !== hubAiRunId) return;
            }

            if (resp && resp.ok && data.status === 'ok' && data.reply) {
                let finalReply = String(data.reply).trim();
                let finalReasoning = (typeof data.reasoning === 'string' && data.reasoning.trim()) ? data.reasoning.trim() : '';
                if (!finalReasoning && finalReply.includes('<think>')) {
                    const m = finalReply.match(/<think>([\s\S]*?)<\/think>/i);
                    if (m) {
                        finalReasoning = m[1].trim();
                        finalReply = finalReply.replace(/<think>[\s\S]*?<\/think>/i, '').trim();
                    }
                }
                revealer.setFinal(finalReply, finalReasoning);
                await revealer.waitUntilFinished();
                if (myRunId !== hubAiRunId) return;

                pendingMsg.content = finalReply;
                if (finalReasoning) pendingMsg.reasoning = finalReasoning;
                else delete pendingMsg.reasoning;
                if (typeof data.searched === 'boolean') {
                    pendingMsg.searched = data.searched;
                }

                const totalTokens = Number(data.usage && data.usage.total_tokens) || 0;
                const actualCost = isFree ? 0 : (Number(data.cost) || minNeedCoins);
                if (!isFree && totalTokens > 0) {
                    pendingMsg.usageTokens = totalTokens;
                    pendingMsg.usageCoins = actualCost;
                    pendingMsg.usageText = `${totalTokens} tokens · ${actualCost} 词币`;
                } else if (!isFree && actualCost > 0) {
                    pendingMsg.usageCoins = actualCost;
                    pendingMsg.usageText = `${actualCost} 词币`;
                }
                if (!isFree && actualCost > 0 && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({
                        balance: typeof data.balance === 'number' ? data.balance : null,
                        delta: -actualCost,
                        title: totalTokens > 0 ? `AI 对话（${totalTokens} tokens）` : 'AI 对话',
                        sourceType: 'ai_translate'
                    });
                }
            } else {
                revealer.cancel();
                if (typeof data.balance === 'number' && typeof CoinManager !== 'undefined' && typeof CoinManager.applyAiTranslateBalanceUpdate === 'function') {
                    CoinManager.applyAiTranslateBalanceUpdate({ balance: data.balance, delta: 0 });
                }
                if (data.status === 'not_authorized' && typeof setUserAiTranslateAccess === 'function' && username) {
                    setUserAiTranslateAccess(username, false);
                }
                pendingMsg.error = true;
                pendingMsg.content = data.message || (resp && resp.aborted ? '已停止生成' : 'AI 回复失败，请稍后重试');
            }
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            session.updatedAt = Date.now();
            saveIfPersistent();
            _renderHistoryList();
            _renderActiveMessages();
        } catch (err) {
            if (myRunId !== hubAiRunId) return;
            if (err && err.name === 'AbortError') return;
            revealer.cancel();
            pendingMsg.pending = false;
            delete pendingMsg.pendingText;
            pendingMsg.error = true;
            pendingMsg.content = 'AI 请求异常，请检查网络后重试';
            saveIfPersistent();
            _renderActiveMessages();
        } finally {
            if (hubAiActiveRevealer === revealer) {
                hubAiActiveRevealer = null;
            }
            if (hubAiAbortController === controller) {
                hubAiAbortController = null;
            }
            if (myRunId === hubAiRunId) {
                hubAiIsSending = false;
                _updateComposerMetaUI();
                _renderActiveMessages({ scrollMode: 'follow' });
            }
        }
    }

    async function handleHubAiSendClick() {
        if (hubAiIsSending) {
            hubAiRunId++;
            hubAiIsSending = false;
            if (hubAiActiveRevealer && typeof hubAiActiveRevealer.stopAndFinalize === 'function') {
                try { hubAiActiveRevealer.stopAndFinalize(); } catch (e) { }
                hubAiActiveRevealer = null;
            } else {
                _stopActiveRevealer();
            }
            if (hubAiAbortController) {
                try { hubAiAbortController.abort(); } catch (e) { }
                hubAiAbortController = null;
            }
            const session = _getActiveSession();
            if (session && session.messages.length > 0 && session.messages[session.messages.length - 1].pending) {
                const lastMsg = session.messages[session.messages.length - 1];
                lastMsg.pending = false;
                lastMsg.stopped = true;
                delete lastMsg.pendingText;
                lastMsg.content = String(lastMsg.content || '').trim();
                if (lastMsg.reasoning) {
                    lastMsg.reasoning = String(lastMsg.reasoning).trim();
                } else {
                    delete lastMsg.reasoning;
                }
                session.updatedAt = Date.now();
                if (!session.isTemp) _saveSessions();
                _renderActiveMessages({ scrollMode: 'preserve' });
            }
            _updateComposerMetaUI();
            return;
        }

        const ta = _getHubAiInputEl();
        const text = _getHubAiInputPlainText().trim();
        if (!text) {
            if (ta) ta.focus();
            return;
        }
        if (hubAiImageModeEnabled) {
            await _dispatchHubAiImagePrompt(text, { clearComposer: true });
            return;
        }
        await _dispatchHubAiPrompt(text, { clearComposer: true });
    }
    window.handleHubAiSendClick = handleHubAiSendClick;

    function setHubDisplayMode(mode, { persist = true } = {}) {
        const supported = _isAiSupported();
        const target = (mode === 'ai' && supported) ? 'ai' : 'classic';
        hubDisplayMode = target;

        if (persist) {
            try {
                if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                    SafeStorage.setItem('vocab_hub_display_mode', target);
                }
                localStorage.setItem('vocab_hub_display_mode', target);
            } catch (e) { }
        }

        const viewHub = document.getElementById('view-hub');
        const workspace = document.getElementById('hub-ai-chat-workspace');
        if (viewHub) viewHub.classList.toggle('is-hub-ai-mode', target === 'ai');
        if (workspace) workspace.style.display = target === 'ai' ? 'flex' : 'none';
        syncHubAiViewportLock();

        document.querySelectorAll('#hub-mode-switch .hub-mode-switch-btn').forEach(btn => {
            const isActive = btn.dataset.hubMode === target;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });

        if (target === 'ai') {
            _bindHubAiEventsOnce();
            _setHubAiComposerCollapsed(false, { immediate: true });
            _loadSessionsForCurrentUser();
            _applyModelForContext(_getActiveSession());
            _applyHubAiSidebarCollapsedUI();
            hubAiWelcomeSeq++;
            _renderHistoryList();
            _renderActiveMessages({ scrollMode: 'bottom' });
            _updateComposerMetaUI();
            if (hubAiWordtraceEnabled && window.AiKbManager && typeof window.AiKbManager.ensureLoaded === 'function') {
                window.AiKbManager.ensureLoaded().catch(() => { });
            }
            if (!_isToyEnv() && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function' && !CoinManager.isGuest()) {
                CoinManager.syncFromCloud({ force: false }).catch(() => { });
            }
        } else {
            if (typeof window !== 'undefined' && window.VoiceInput && typeof window.VoiceInput.cancel === 'function') {
                window.VoiceInput.cancel();
            }
            _stopWelcomeTypewriter();
            _closeAllHubAiMenus();
            _closeHubAiMentionPopover();
            _closeHubAiLinkEditor();
            if (typeof hideSearchSelectionPopover === 'function') hideSearchSelectionPopover(false);
            closeHubAiDrawer();
            _resetHubAiMobileKeyboardState();
        }

        if (typeof syncHubAppBarCompactState === 'function') {
            requestAnimationFrame(() => syncHubAppBarCompactState());
        }
    }
    window.setHubDisplayMode = setHubDisplayMode;

    function syncHubAiChatAccessUI() {
        const supported = _isAiSupported();
        const modeSwitch = document.getElementById('hub-mode-switch');
        if (modeSwitch) {
            modeSwitch.style.display = supported ? '' : 'none';
        }
        if (!supported && hubDisplayMode === 'ai') {
            setHubDisplayMode('classic', { persist: false });
            return;
        }
        if (hubDisplayMode === 'ai') {
            const prevLoadedUser = hubAiLoadedUserKey;
            _loadSessionsForCurrentUser();
            if (prevLoadedUser !== hubAiLoadedUserKey) {
                _applyModelForContext(_getActiveSession());
            } else {
                _ensureModelSelect();
            }
            _renderHistoryList();
            _renderActiveMessages();
            _updateComposerMetaUI();
        }
    }
    window.syncHubAiChatAccessUI = syncHubAiChatAccessUI;

    function initHubDisplayMode() {
        _bindHubAiEventsOnce();
        let saved = 'classic';
        let savedThinking = '0';
        let savedEffort = 'medium';
        let savedSearch = '0';
        let savedWordtrace = '0';
        let savedImageMode = '0';
        let savedImageRatio = 'auto';
        let savedImageSize = '1K';
        let savedImageFormat = 'both';
        let savedImageBg = 'auto';
        let savedImageWebSearch = '0';
        let savedImageImgSearch = '0';
        let savedCollapsed = '0';
        let savedSysPrompt = '';
        try {
            const readKey = (k, defVal) => (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                ? (SafeStorage.getItem(k) || localStorage.getItem(k) || defVal)
                : (localStorage.getItem(k) || defVal);
            saved = readKey('vocab_hub_display_mode', 'classic');
            savedThinking = readKey('vocab_hub_ai_thinking', '0');
            savedEffort = readKey('vocab_hub_ai_thinking_effort', 'medium');
            savedSearch = readKey('vocab_hub_ai_search', '0');
            savedWordtrace = readKey('vocab_hub_ai_wordtrace', '0');
            savedImageMode = readKey('vocab_hub_ai_image_mode', '0');
            savedImageRatio = readKey('vocab_hub_ai_image_ratio', 'auto');
            savedImageSize = readKey('vocab_hub_ai_image_size', '1K');
            savedImageFormat = readKey('vocab_hub_ai_image_format', 'both');
            savedImageBg = readKey('vocab_hub_ai_image_bg', 'auto');
            savedImageWebSearch = readKey('vocab_hub_ai_image_web_search', '0');
            savedImageImgSearch = readKey('vocab_hub_ai_image_img_search', '0');
            savedCollapsed = readKey('vocab_hub_ai_sidebar_collapsed', '0');
            savedSysPrompt = readKey('vocab_hub_ai_system_prompt', '');
        } catch (e) { }
        hubAiThinkingEnabled = savedThinking === '1';
        hubAiThinkingEffort = ['low', 'medium', 'high'].includes(savedEffort) ? savedEffort : 'medium';
        hubAiImageRatio = HUB_AI_IMAGE_RATIOS.some(r => r.value === savedImageRatio) ? savedImageRatio : 'auto';
        hubAiImageSize = HUB_AI_IMAGE_SIZES.some(s => s.value === savedImageSize) ? savedImageSize : '1K';
        hubAiImageOutputFormat = savedImageFormat === 'image' ? 'image' : 'both';
        hubAiImageBackground = ['auto', 'opaque', 'transparent'].includes(savedImageBg) ? savedImageBg : 'auto';
        hubAiImageWebSearch = savedImageWebSearch === '1';
        hubAiImageImgSearch = savedImageImgSearch === '1';
        hubAiImageModeEnabled = savedImageMode === '1';
        hubAiWordtraceEnabled = !hubAiImageModeEnabled && savedWordtrace === '1';
        hubAiSearchEnabled = !hubAiImageModeEnabled && !hubAiWordtraceEnabled && savedSearch === '1';
        hubAiSidebarCollapsed = savedCollapsed === '1';
        hubAiSystemPrompt = _clampSystemPrompt(savedSysPrompt);
        _applyHubAiSidebarCollapsedUI();
        setHubDisplayMode(saved === 'ai' ? 'ai' : 'classic', { persist: false });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initHubDisplayMode);
        } else {
            initHubDisplayMode();
        }
    }
})();
