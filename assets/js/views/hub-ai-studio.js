/**
 * AI 语音工作台（AI 听写 / 实时语音译语音 / ChatGPT Live 风格实时对话）
 * 无容器极简 Google MD3 布局，Toy 打包自动隔离 (data-ai-only)
 * Module: assets/js/views/hub-ai-studio.js
 */

(function () {
    'use strict';

    const SVG_MIC = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M9 21h6"/></svg>';
    const SVG_MIC_OFF = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="3" x2="21" y2="21"/><path d="M9 9v2a3 3 0 0 0 5.12 2.12"/><path d="M15 9.34V6a3 3 0 0 0-5.94-.6"/><path d="M17.5 11a6.5 6.5 0 0 1-1.08 3.6"/><path d="M5.5 11a6.5 6.5 0 0 0 10.22 5.34"/><path d="M12 17.5V21"/><path d="M9 21h6"/></svg>';
    const SVG_WAVE = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="6.5" x2="8" y2="17.5"/><line x1="12" y1="3.5" x2="12" y2="20.5"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/></svg>';
    const SVG_STOP = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
    const SVG_TRANSCRIPT = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><line x1="7.5" y1="10" x2="16.5" y2="10"/><line x1="7.5" y1="14" x2="13.5" y2="14"/></svg>';
    const SVG_ORB = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>';

    const DICTATE_MODELS = [
        { value: 'gemini-transcribe-1', label: 'Gemini Transcribe 1', free: true, kind: 'batch', coins: 2, desc: '语音转写' },
        { value: 'gemini-3.5-transcribe', label: 'Gemini 3.5 Transcribe', free: false, kind: 'smart', coins: 3, supportsSmartDictation: true, supportsVoiceEditing: true, desc: '智能润色 · 语音编辑' },
        { value: 'gemini-transcribe-live-1', label: 'Gemini Transcribe Live 1', free: true, kind: 'live', coins: 3, desc: '边说边出稿' }
    ];

    const LIVE_DIALOG_MODELS = [
        { value: 'gemini-4-live', label: 'Gemini 4 Live', free: true, coins: 6, supportsThinkingLevel: true, desc: '可调思考档' },
        { value: 'gemini-3.8-live-extended-thinking', label: 'Gemini 3.8 Live Extended Thinking', free: true, coins: 8, supportsThinkingLevel: false, desc: '复杂推理' },
        { value: 'gemini-2.5-flash-native-audio-preview-12-2025', label: 'Gemini 2.5 Flash Native Audio Dialog', free: false, coins: 8, supportsThinkingLevel: false, desc: '原生音频对话' }
    ];

    const LIVE_TRANSLATE_MODELS = [
        { value: 'gemini-4-live-translate', label: 'Gemini 4 Live Translate', free: true, coins: 5, desc: '实时语音译语音' },
        { value: 'gemini-3.5-live-translate-preview', label: 'Gemini 3.5 Live Translate', free: false, coins: 5, desc: '实时语音译语音' }
    ];

    const LIVE_THINKING_LEVELS = [
        { value: 'minimal', label: '极速' },
        { value: 'low', label: '低' },
        { value: 'medium', label: '中' },
        { value: 'high', label: '高' }
    ];

    const LIVE_VOICES = [
        { value: 'Kore', label: '知性女声' },
        { value: 'Puck', label: '活力男声' },
        { value: 'Aoede', label: '柔和女声' },
        { value: 'Charon', label: '低沉男声' }
    ];

    const LANG_LABELS = {
        auto: '自动',
        en: '英文', zh: '简体中文', ja: '日语', ko: '韩语',
        fr: '法语', de: '德语', es: '西班牙语', ru: '俄语'
    };

    let activeStage = null; // null | 'dictate' | 'live_translate' | 'live_dialog'
    let openPopover = null; // null | 'model' | 'settings' | 'voice'
    let docListenersBound = false;

    // AI 听写状态
    let dictateModel = 'gemini-transcribe-1';
    let dictateLang = 'auto';
    let dictateSmartEnabled = true;
    let dictateVoiceEditEnabled = false;
    let dictateDraft = '';
    let dictateUndoStack = [];
    let dictateLiveInterim = '';
    let dictateLiveStatusText = '';
    let dictateStatus = 'idle'; // 'idle' | 'recording' | 'processing' | 'live'
    let dictateLastBadge = '';
    let dictateRecorder = null;
    let dictateLiveSession = null;
    let dictateSessionId = null;
    let dictateSaveTimer = 0;

    // 实时语音译语音状态
    let liveTrModel = 'gemini-4-live-translate';
    let liveTrTargetLang = 'auto';
    let liveTrVoice = 'Kore';
    let liveTrStatus = 'idle'; // 'idle' | 'connecting' | 'connected'
    let liveTrMuted = false;
    let liveTrSession = null;
    let liveTrTurns = [];
    let liveTrCurrSource = '';
    let liveTrCurrTarget = '';

    // 实时对话状态（ChatGPT Live 风格）
    let liveDialogModel = 'gemini-4-live';
    let liveDialogThinkingLevel = 'minimal';
    let liveDialogVoice = 'Kore';
    let liveDialogUseTtsVoiceover = true;
    let liveDialogShowTranscript = false;
    let liveDialogStatus = 'idle'; // 'idle' | 'connecting' | 'connected'
    let liveDialogMuted = false;
    let liveDialogSession = null;
    let liveDialogTtsPipeline = null;
    let liveDialogTtsSpeaking = false;
    let liveDialogLastTtsModel = '';
    let liveDialogPreferredTtsModel = '';
    const liveDialogSkipTtsModels = new Map();
    let liveDialogPaidFallbackNotified = false;
    let liveDialogTurns = [];
    let liveDialogCurrUser = '';
    let liveDialogCurrAssistant = '';
    let liveDialogCurrThought = '';
    let liveDialogPlayingIdx = -1;
    let liveDialogLoadingIdx = -1;
    let liveDialogPlaySeq = 0;
    let liveDialogPlayAbort = null;
    let liveDialogSessionId = null;

    function _esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function _toast(msg) {
        if (msg && typeof window.showToast === 'function') window.showToast(msg);
    }

    function _getVoiceLabel(val) {
        const hit = LIVE_VOICES.find(v => v.value === val);
        return hit ? hit.label : LIVE_VOICES[0].label;
    }

    function _getActiveSkipTtsModels() {
        const now = Date.now();
        const out = [];
        liveDialogSkipTtsModels.forEach((exp, model) => {
            if (exp > now) out.push(model);
            else liveDialogSkipTtsModels.delete(model);
        });
        return out;
    }

    function _recordSkippedTtsModels(list) {
        if (!Array.isArray(list)) return;
        const now = Date.now();
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item && item.model) {
                const ttl = Math.max(15000, Number(item.cooldownMs) || 60000);
                liveDialogSkipTtsModels.set(String(item.model), now + ttl);
                if (liveDialogPreferredTtsModel === item.model) {
                    liveDialogPreferredTtsModel = '';
                }
            }
        }
    }

    function _persistDictateHistory({ immediate = false } = {}) {
        const clean = String(dictateDraft || '').trim();
        if (!clean) return;
        if (dictateSaveTimer) {
            clearTimeout(dictateSaveTimer);
            dictateSaveTimer = 0;
        }
        const doSave = () => {
            dictateSaveTimer = 0;
            const latest = String(dictateDraft || '').trim();
            if (!latest || typeof window.upsertHubAiStudioSession !== 'function') return;
            const mDef = _getDictateModelDef();
            const preview = latest.replace(/\s+/g, ' ').slice(0, 18);
            const savedId = window.upsertHubAiStudioSession({
                sessionId: dictateSessionId,
                mode: 'dictate',
                title: `听写：${preview}`,
                model: mDef.value,
                modelLabel: mDef.label,
                dictateDraft: dictateDraft,
                dictateLang: dictateLang,
                messages: [
                    {
                        role: 'assistant',
                        content: latest,
                        model: mDef.value,
                        modelLabel: mDef.label,
                        dictateMode: true,
                        ts: Date.now()
                    }
                ]
            });
            if (savedId) dictateSessionId = savedId;
        };
        if (immediate) doSave();
        else dictateSaveTimer = window.setTimeout(doSave, 700);
    }

    function _persistLiveDialogHistory() {
        if (!liveDialogTurns.length || typeof window.upsertHubAiStudioSession !== 'function') return;
        const mDef = _getLiveDialogModelDef();
        const firstUser = liveDialogTurns.find(t => t.role === 'user' && t.text);
        const firstAny = firstUser || liveDialogTurns.find(t => t.text);
        const preview = firstAny ? String(firstAny.text).replace(/\s+/g, ' ').slice(0, 16) : '语音通话';
        const savedId = window.upsertHubAiStudioSession({
            sessionId: liveDialogSessionId,
            mode: 'live_dialog',
            title: `实时对话：${preview}`,
            model: mDef.value,
            modelLabel: mDef.label,
            liveVoice: liveDialogVoice,
            liveThinkingLevel: liveDialogThinkingLevel,
            messages: liveDialogTurns.map(t => ({
                role: t.role === 'user' ? 'user' : 'assistant',
                content: String(t.text || '').trim(),
                reasoning: t.thought || undefined,
                model: t.role === 'assistant' ? (t.model || mDef.value) : undefined,
                modelLabel: t.role === 'assistant' ? (t.modelLabel || mDef.label) : undefined,
                ttsModelLabel: t.ttsModelLabel || undefined,
                liveDialogMode: true,
                ts: t.ts || Date.now()
            }))
        });
        if (savedId) liveDialogSessionId = savedId;
    }

    function _commitPendingLiveDialogTurns(mDef) {
        let changed = false;
        if (liveDialogCurrUser.trim()) {
            liveDialogTurns.push({ role: 'user', text: liveDialogCurrUser.trim(), ts: Date.now() });
            liveDialogCurrUser = '';
            changed = true;
        }
        if (liveDialogCurrAssistant.trim() || liveDialogCurrThought.trim()) {
            liveDialogTurns.push({
                role: 'assistant',
                text: liveDialogCurrAssistant.trim(),
                thought: liveDialogCurrThought.trim() || undefined,
                model: mDef.value,
                modelLabel: mDef.label,
                ttsModelLabel: liveDialogUseTtsVoiceover ? (liveDialogLastTtsModel || undefined) : undefined,
                ts: Date.now()
            });
            liveDialogCurrAssistant = '';
            liveDialogCurrThought = '';
            changed = true;
        }
        if (changed) _persistLiveDialogHistory();
        return changed;
    }

    function _inferAudioMimeFromFile(file) {
        const rawType = String((file && file.type) || '').split(';')[0].trim().toLowerCase();
        if (rawType && rawType !== 'application/octet-stream') return rawType;
        const name = String((file && file.name) || '').toLowerCase();
        if (name.endsWith('.wav') || name.endsWith('.wave')) return 'audio/wav';
        if (name.endsWith('.mp3')) return 'audio/mpeg';
        if (name.endsWith('.m4a') || name.endsWith('.mp4')) return 'audio/mp4';
        if (name.endsWith('.ogg') || name.endsWith('.opus')) return 'audio/ogg';
        if (name.endsWith('.flac')) return 'audio/flac';
        if (name.endsWith('.aac')) return 'audio/aac';
        if (name.endsWith('.webm')) return 'audio/webm';
        return 'audio/mpeg';
    }

    function _getThinkingLabel(val) {
        const hit = LIVE_THINKING_LEVELS.find(v => v.value === val);
        return hit ? hit.label : '极速';
    }

    function _getAuthInfo() {
        const profile = (typeof currentUserProfile !== 'undefined' && currentUserProfile)
            ? currentUserProfile
            : (typeof window !== 'undefined' ? window.currentUserProfile : null);
        const isLoggedIn = Boolean(profile && profile.isLoggedIn && profile.username && !String(profile.username).startsWith('游客'));
        const username = isLoggedIn ? String(profile.username).trim() : '';
        let passwordHash = '';
        if (username) {
            try {
                const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                    ? (SafeStorage.getItem('vocab_saved_accounts') || localStorage.getItem('vocab_saved_accounts'))
                    : localStorage.getItem('vocab_saved_accounts');
                const saved = JSON.parse(raw || '{}');
                const hit = saved && saved[username];
                if (hit && typeof hit.passwordHash === 'string') passwordHash = hit.passwordHash;
            } catch (e) { }
        }
        const authorized = typeof window.isUserAuthorizedForAiTranslate === 'function' && window.isUserAuthorizedForAiTranslate();
        return { isLoggedIn, username, passwordHash, authorized };
    }

    function _makeRequestId(prefix) {
        return (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
            ? crypto.randomUUID()
            : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function _updateCoinBalance(data, delta, title) {
        if (typeof CoinManager === 'undefined' || typeof CoinManager.applyAiTranslateBalanceUpdate !== 'function') return;
        if (typeof data.balance === 'number' || (delta && delta !== 0)) {
            CoinManager.applyAiTranslateBalanceUpdate({
                balance: typeof data.balance === 'number' ? data.balance : null,
                delta: delta || 0,
                title: title || 'AI 服务',
                sourceType: 'ai_translate'
            });
        }
    }

    let _levelRafId = 0;
    let _pendingLevelContainer = '';
    let _pendingLevelValue = 0;
    let _lastAppliedLevel = -1;

    function _updateLevelMeter(containerId, level) {
        const clamped = Math.max(0, Math.min(1, Number(level) || 0));
        if (_lastAppliedLevel >= 0 && clamped > 0 && Math.abs(clamped - _lastAppliedLevel) < 0.015) {
            return;
        }
        _pendingLevelContainer = containerId;
        _pendingLevelValue = clamped;
        if (_levelRafId) return;
        _levelRafId = requestAnimationFrame(() => {
            _levelRafId = 0;
            const lv = _pendingLevelValue;
            _lastAppliedLevel = lv;
            const el = _pendingLevelContainer ? document.getElementById(_pendingLevelContainer) : null;
            if (el) {
                const bars = el.querySelectorAll('.hub-ai-live-bar');
                const mult = [0.55, 0.88, 1.15, 0.92, 0.6];
                for (let i = 0; i < bars.length; i++) {
                    const h = Math.max(0.18, Math.min(1, lv * mult[i % mult.length] + 0.14));
                    bars[i].style.transform = `scaleY(${h.toFixed(2)})`;
                }
            }
            // 同步驱动 ChatGPT Live 风格球体呼吸缩放（仅修改 CSS 变量，rAF 节流零主线程阻塞）
            const orb = document.getElementById('hub-ai-live-orb');
            if (orb) {
                orb.style.setProperty('--orb-level', lv.toFixed(3));
            }
        });
    }

    function _scrollLiveListToBottomIfNear(listEl) {
        if (!listEl) return;
        const dist = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight;
        if (dist < 100) {
            listEl.scrollTop = listEl.scrollHeight;
        }
    }

    function _patchLiveTranslateDom() {
        const listEl = document.getElementById('hub-ai-live-tr-list');
        if (!listEl) return false;
        const streamingEl = listEl.querySelector('.hub-ai-live-entry.is-bilingual.is-streaming');
        if (!streamingEl) return false;
        if (liveTrCurrSource) {
            const srcEl = streamingEl.querySelector('.hub-ai-live-entry-src');
            if (!srcEl) return false;
            srcEl.textContent = liveTrCurrSource;
        }
        if (liveTrCurrTarget) {
            const dstEl = streamingEl.querySelector('.hub-ai-live-entry-dst');
            if (!dstEl) return false;
            dstEl.textContent = liveTrCurrTarget;
        }
        _scrollLiveListToBottomIfNear(listEl);
        return true;
    }

    function _patchLiveDialogTranscriptDom(kind) {
        const listEl = document.getElementById('hub-ai-live-dialog-list');
        if (!listEl) return false;
        if (kind === 'user') {
            const txtEl = listEl.querySelector('.hub-ai-live-entry.is-user.is-streaming .hub-ai-live-entry-text');
            if (!txtEl) return false;
            txtEl.textContent = liveDialogCurrUser;
            _scrollLiveListToBottomIfNear(listEl);
            return true;
        }
        if (kind === 'assistant') {
            const txtEl = listEl.querySelector('.hub-ai-live-entry.is-assistant.is-streaming .hub-ai-live-entry-text');
            if (!txtEl) return false;
            txtEl.textContent = liveDialogCurrAssistant;
            const orb = document.getElementById('hub-ai-live-orb');
            if (orb) {
                orb.classList.remove('is-listening', 'is-thinking');
                orb.classList.add('is-speaking');
            }
            _scrollLiveListToBottomIfNear(listEl);
            return true;
        }
        if (kind === 'thought') {
            const thoughtEl = listEl.querySelector('.hub-ai-live-entry.is-assistant.is-streaming .hub-ai-live-thought > div');
            if (!thoughtEl) return false;
            thoughtEl.textContent = liveDialogCurrThought;
            const orb = document.getElementById('hub-ai-live-orb');
            if (orb && !liveDialogCurrAssistant.trim()) {
                orb.classList.remove('is-listening');
                orb.classList.add('is-thinking');
            }
            _scrollLiveListToBottomIfNear(listEl);
            return true;
        }
        return false;
    }

    function _getDictateModelDef(id = dictateModel) {
        return DICTATE_MODELS.find(m => m.value === id) || DICTATE_MODELS[0];
    }

    function _getLiveDialogModelDef(id = liveDialogModel) {
        return LIVE_DIALOG_MODELS.find(m => m.value === id) || LIVE_DIALOG_MODELS[0];
    }

    function _getLiveTrModelDef(id = liveTrModel) {
        return LIVE_TRANSLATE_MODELS.find(m => m.value === id) || LIVE_TRANSLATE_MODELS[0];
    }

    function _bindDocListenersOnce() {
        if (docListenersBound || typeof document === 'undefined') return;
        docListenersBound = true;
        document.addEventListener('click', (e) => {
            if (!openPopover) return;
            if (e.target && e.target.closest && e.target.closest('.hub-ai-studio-dropdown')) return;
            openPopover = null;
            renderStage();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && openPopover) {
                openPopover = null;
                renderStage();
            }
        });
    }

    function _clampOpenStudioMenu() {
        const menu = document.querySelector('#hub-ai-studio-stage .hub-ai-studio-dropdown.is-open > .hub-ai-studio-menu');
        if (!menu) return;
        menu.style.left = '';
        menu.style.right = '';
        const rect = menu.getBoundingClientRect();
        const pad = 12;
        if (rect.right > window.innerWidth - pad) {
            const shift = Math.min(rect.right - (window.innerWidth - pad), Math.max(0, rect.left - pad));
            menu.style.left = `${-Math.round(shift)}px`;
        }
    }

    function togglePopover(name, event) {
        if (event) event.stopPropagation();
        _bindDocListenersOnce();
        openPopover = openPopover === name ? null : name;
        renderStage();
        if (openPopover && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(_clampOpenStudioMenu);
        }
    }

    function selectModel(mode, val, event) {
        if (event) event.stopPropagation();
        openPopover = null;
        if (typeof window.selectHubAiStudioModel === 'function') {
            window.selectHubAiStudioModel(mode, val);
        }
    }

    function exitStudio() {
        openPopover = null;
        stopAllSessions();
        if (typeof window.exitHubAiStudioMode === 'function') {
            window.exitHubAiStudioMode();
        }
    }

    function stopAllSessions() {
        if (dictateRecorder) {
            try { dictateRecorder.cancel(); } catch (e) { }
            dictateRecorder = null;
        }
        if (dictateLiveSession) {
            try { dictateLiveSession.disconnect(); } catch (e) { }
            dictateLiveSession = null;
        }
        dictateStatus = 'idle';
        dictateLiveInterim = '';
        dictateLiveStatusText = '';

        if (liveTrSession) {
            try { liveTrSession.disconnect(); } catch (e) { }
            liveTrSession = null;
        }
        liveTrStatus = 'idle';
        liveTrMuted = false;

        if (liveDialogSession) {
            try { liveDialogSession.disconnect(); } catch (e) { }
            liveDialogSession = null;
        }
        if (liveDialogTtsPipeline) {
            try { liveDialogTtsPipeline.dispose(); } catch (e) { }
            liveDialogTtsPipeline = null;
        }
        liveDialogTtsSpeaking = false;
        liveDialogStatus = 'idle';
        liveDialogMuted = false;
        _stopLiveTurnVoiceover();
    }

    function syncStage({ mode, model, translateLang } = {}) {
        const prevStage = activeStage;
        if (mode === 'dictate') {
            activeStage = 'dictate';
            if (model && DICTATE_MODELS.some(m => m.value === model)) dictateModel = model;
        } else if (mode === 'live_translate') {
            activeStage = 'live_translate';
            if (model && LIVE_TRANSLATE_MODELS.some(m => m.value === model)) liveTrModel = model;
            if (translateLang && LANG_LABELS[translateLang]) liveTrTargetLang = translateLang;
        } else if (mode === 'live_dialog') {
            activeStage = 'live_dialog';
            if (model && LIVE_DIALOG_MODELS.some(m => m.value === model)) liveDialogModel = model;
        } else {
            activeStage = null;
        }

        if (prevStage && prevStage !== activeStage) {
            openPopover = null;
            stopAllSessions();
        }
        renderStage();
    }

    function renderStage() {
        const stageEl = document.getElementById('hub-ai-studio-stage');
        const msgScroll = document.getElementById('hub-ai-messages-scroll');
        if (!stageEl) return;

        if (!activeStage) {
            stageEl.hidden = true;
            stageEl.className = 'hub-ai-studio-stage';
            stageEl.innerHTML = '';
            if (msgScroll) msgScroll.classList.remove('is-studio-hidden');
            return;
        }

        _bindDocListenersOnce();
        stageEl.hidden = false;
        stageEl.className = `hub-ai-studio-stage is-mode-${activeStage}`;
        if (msgScroll) msgScroll.classList.add('is-studio-hidden');

        if (activeStage === 'dictate') {
            stageEl.innerHTML = _renderDictateHtml();
        } else if (activeStage === 'live_translate') {
            stageEl.innerHTML = _renderLiveTranslateHtml();
        } else if (activeStage === 'live_dialog') {
            stageEl.innerHTML = _renderLiveDialogHtml();
        }

        if (openPopover && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(_clampOpenStudioMenu);
        }
    }

    function _renderLiquidOrbHtml(stateClass, extraClass = '') {
        return `
            <div id="hub-ai-live-orb" class="hub-ai-live-orb ${extraClass} ${stateClass}" aria-hidden="true">
                <span class="hub-ai-live-orb-wave is-1"></span>
                <span class="hub-ai-live-orb-wave is-2"></span>
                <span class="hub-ai-live-orb-canvas"></span>
            </div>
        `;
    }

    function _renderModelDropdownHtml(mode, models, activeVal, disabled = false) {
        const auth = _getAuthInfo();
        const activeDef = models.find(m => m.value === activeVal) || models[0];
        const isOpen = openPopover === 'model' && !disabled;
        return `
            <div class="hub-ai-studio-dropdown ${isOpen ? 'is-open' : ''}">
                <button
                    type="button"
                    class="hub-ai-studio-pill-trigger"
                    aria-haspopup="menu"
                    aria-expanded="${isOpen ? 'true' : 'false'}"
                    ${disabled ? 'disabled' : ''}
                    onclick="HubAiStudio.togglePopover('model', event)"
                    title="${_esc(activeDef.label)}"
                >
                    <span class="hub-ai-studio-pill-trigger-text">${_esc(activeDef.label)}</span>
                    <span class="material-symbols-rounded hub-ai-studio-chevron" aria-hidden="true">expand_more</span>
                </button>
                <div class="hub-ai-studio-menu" role="menu" onclick="event.stopPropagation()">
                    ${models.map(m => {
                        const selected = m.value === activeDef.value;
                        const needsLogin = !m.free && !auth.isLoggedIn;
                        const needsAuth = !m.free && auth.isLoggedIn && !auth.authorized;
                        const badge = m.free
                            ? '<span class="hub-ai-menu-meta-text is-free">免费</span>'
                            : (needsLogin
                                ? '<span class="hub-ai-menu-meta-text is-login-hint">请先登录</span>'
                                : (needsAuth ? '<span class="hub-ai-menu-meta-text is-locked-hint">需授权</span>' : ''));
                        return `
                            <button
                                type="button"
                                class="hub-ai-menu-item ${selected ? 'is-selected' : ''}"
                                role="menuitemradio"
                                aria-checked="${selected ? 'true' : 'false'}"
                                onclick="HubAiStudio.selectModel('${mode}', '${_esc(m.value)}', event)"
                            >
                                <span class="hub-ai-menu-item-main has-desc">
                                    <span class="hub-ai-menu-item-top">
                                        <span class="hub-ai-menu-item-title">${_esc(m.label)}</span>
                                        ${badge}
                                    </span>
                                    ${m.desc ? `<span class="hub-ai-menu-item-desc">${_esc(m.desc)}</span>` : ''}
                                </span>
                                <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    // ========================================================================
    // 1. AI 听写 — 无容器开放画布（隐藏 hub-ai-composer）
    // ========================================================================
    function _renderDictateHtml() {
        const mDef = _getDictateModelDef();
        const isLiveModel = mDef.kind === 'live';
        const isSmartModel = mDef.kind === 'smart';
        const isBusy = dictateStatus === 'processing';
        const isActive = dictateStatus === 'recording' || dictateStatus === 'live';
        const hasDraft = Boolean(dictateDraft.trim());
        const draftCharCount = Array.from(dictateDraft.trim()).length;

        const placeholder = isLiveModel
            ? '点击下方开始实时听写...'
            : (isSmartModel && dictateVoiceEditEnabled ? '说出修改指令，自动改写文稿...' : '点击下方开始听写，或直接输入草稿...');

        const primaryLabel = isBusy
            ? '识别中'
            : (isActive
                ? '停止'
                : (isLiveModel
                    ? '实时听写'
                    : (isSmartModel && dictateVoiceEditEnabled && hasDraft ? '语音编辑' : '开始听写')));

        const primaryIcon = isBusy
            ? '<span class="material-symbols-rounded smart-tr-spin" aria-hidden="true">sync</span>'
            : (isActive ? SVG_STOP : (isLiveModel ? SVG_WAVE : SVG_MIC));

        return `
            <div class="hub-ai-studio-bar">
                <div class="hub-ai-studio-bar-left">
                    ${_renderModelDropdownHtml('dictate', DICTATE_MODELS, dictateModel, isActive || isBusy)}
                    <div class="hub-ai-studio-seg" role="group" aria-label="语言">
                        ${[
                            { v: 'auto', l: '自动' },
                            { v: 'zh', l: '中' },
                            { v: 'en', l: '英' }
                        ].map(item => `
                            <button type="button" class="hub-ai-studio-seg-btn ${dictateLang === item.v ? 'is-active' : ''}" onclick="HubAiStudio.setDictateLang('${item.v}')">${item.l}</button>
                        `).join('')}
                    </div>
                    ${isSmartModel ? `
                        <button type="button" class="hub-ai-studio-chip ${dictateSmartEnabled ? 'is-active' : ''}" role="switch" aria-checked="${dictateSmartEnabled ? 'true' : 'false'}" onclick="HubAiStudio.toggleSmartDictation()">
                            <span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span>
                            <span>智能润色</span>
                        </button>
                        <button type="button" class="hub-ai-studio-chip ${dictateVoiceEditEnabled ? 'is-active' : ''}" role="switch" aria-checked="${dictateVoiceEditEnabled ? 'true' : 'false'}" onclick="HubAiStudio.toggleVoiceEditing()">
                            <span class="material-symbols-rounded" aria-hidden="true">edit_note</span>
                            <span>语音编辑</span>
                        </button>
                    ` : ''}
                    ${dictateLastBadge ? `<span class="hub-ai-studio-tag">${_esc(dictateLastBadge)}</span>` : ''}
                </div>
                <div class="hub-ai-studio-bar-right">
                    ${dictateUndoStack.length > 0 ? `
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.undoDictate()" title="撤销" aria-label="撤销">
                            <span class="material-symbols-rounded" aria-hidden="true">replay</span>
                        </button>
                    ` : ''}
                    ${hasDraft ? `
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.copyDictate()" title="复制" aria-label="复制">
                            <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                        </button>
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.sendDictateTo('chat')" title="发送到对话" aria-label="发送到对话">
                            <span class="material-symbols-rounded" aria-hidden="true">send</span>
                        </button>
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.sendDictateTo('translate')" title="去翻译" aria-label="去翻译">
                            <span class="material-symbols-rounded" aria-hidden="true">translate</span>
                        </button>
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.clearDictate()" title="清空" aria-label="清空">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    ` : ''}
                    <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.exitStudio()" title="退出听写" aria-label="退出听写">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                </div>
            </div>

            <textarea
                id="hub-ai-dictate-textarea"
                class="hub-ai-dictate-canvas"
                placeholder="${placeholder}"
                aria-label="听写文稿"
                oninput="HubAiStudio.onDictateDraftInput(this.value)"
            >${_esc(dictateDraft)}</textarea>

            ${(dictateStatus === 'live' || dictateLiveInterim) ? `<div class="hub-ai-dictate-interim" id="hub-ai-dictate-interim"><span class="hub-ai-dictate-live-dot" aria-hidden="true"></span><span class="hub-ai-dictate-interim-text">${_esc(dictateLiveInterim || dictateLiveStatusText || '正在聆听...')}</span></div>` : ''}

            <div class="hub-ai-live-dock is-dictate">
                <button
                    type="button"
                    class="hub-ai-studio-pill-btn ${isActive ? 'is-danger is-pulsing' : 'is-primary'}"
                    ${isBusy ? 'disabled' : ''}
                    onclick="HubAiStudio.toggleDictateCapture()"
                >
                    ${primaryIcon}
                    <span>${primaryLabel}</span>
                </button>
                ${isActive ? `
                    <div class="hub-ai-live-wave" id="hub-ai-dictate-wave" aria-hidden="true">
                        <span class="hub-ai-live-bar"></span><span class="hub-ai-live-bar"></span><span class="hub-ai-live-bar"></span><span class="hub-ai-live-bar"></span><span class="hub-ai-live-bar"></span>
                    </div>
                ` : ''}
                ${!isLiveModel ? `
                    <label class="hub-ai-studio-pill-btn is-tonal" title="上传音频">
                        <span class="material-symbols-rounded" aria-hidden="true">folder_open</span>
                        <span>音频</span>
                        <input type="file" accept="audio/*" hidden onchange="HubAiStudio.handleDictateFileUpload(this)">
                    </label>
                ` : ''}
                <span class="hub-ai-dictate-count" id="hub-ai-dictate-count" ${draftCharCount > 0 ? '' : 'hidden'}>${draftCharCount} 字</span>
                <button type="button" class="hub-ai-live-circle-btn is-neutral is-dictate-exit" onclick="HubAiStudio.exitStudio()" title="返回文字对话" aria-label="退出听写">
                    <span class="material-symbols-rounded" aria-hidden="true">close</span>
                </button>
            </div>
        `;
    }

    function setDictateLang(lang) {
        if (['auto', 'zh', 'en'].includes(lang)) {
            dictateLang = lang;
            renderStage();
        }
    }

    function toggleSmartDictation() {
        dictateSmartEnabled = !dictateSmartEnabled;
        if (!dictateSmartEnabled && dictateVoiceEditEnabled) dictateVoiceEditEnabled = false;
        renderStage();
    }

    function toggleVoiceEditing() {
        dictateVoiceEditEnabled = !dictateVoiceEditEnabled;
        if (dictateVoiceEditEnabled) dictateSmartEnabled = true;
        renderStage();
    }

    function onDictateDraftInput(val) {
        const hadText = Boolean(dictateDraft.trim());
        dictateDraft = String(val || '');
        const hasText = Boolean(dictateDraft.trim());
        if (hasText) _persistDictateHistory({ immediate: false });
        if (hadText !== hasText) {
            renderStage();
            return;
        }
        const countEl = document.getElementById('hub-ai-dictate-count');
        if (countEl) countEl.textContent = `${Array.from(dictateDraft.trim()).length} 字`;
    }

    function undoDictate() {
        if (dictateUndoStack.length === 0) return;
        dictateDraft = dictateUndoStack.pop();
        if (dictateDraft.trim()) _persistDictateHistory({ immediate: true });
        renderStage();
    }

    function clearDictate() {
        if (dictateDraft.trim()) dictateUndoStack.push(dictateDraft);
        dictateDraft = '';
        dictateLiveInterim = '';
        dictateLiveStatusText = '';
        dictateLastBadge = '';
        renderStage();
    }

    function copyDictate() {
        const text = dictateDraft.trim();
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => _toast('已复制')).catch(() => _toast('复制失败'));
        }
    }

    function sendDictateTo(dest) {
        const text = dictateDraft.trim();
        if (!text) return;
        stopAllSessions();
        if (dest === 'translate' && typeof window.openHubAiTranslateMode === 'function') {
            window.openHubAiTranslateMode(text);
            return;
        }
        if (typeof window.exitHubAiStudioAndFillInput === 'function') {
            window.exitHubAiStudioAndFillInput(text);
        }
    }

    async function _submitDictateAudio(base64, mimeType) {
        const mDef = _getDictateModelDef();
        const auth = _getAuthInfo();
        if (!mDef.free) {
            if (!auth.isLoggedIn) { _toast(`请先登录以使用 ${mDef.label}`); return; }
            if (!auth.authorized) { _toast(`${mDef.label} 仅限已授权账号`); return; }
        }
        dictateStatus = 'processing';
        renderStage();
        try {
            const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                task: 'dictate',
                model: mDef.value,
                langHint: dictateLang,
                smartDictation: Boolean(mDef.supportsSmartDictation && dictateSmartEnabled),
                voiceEditing: Boolean(mDef.supportsVoiceEditing && dictateVoiceEditEnabled && dictateDraft.trim()),
                sourceText: (mDef.supportsVoiceEditing && dictateVoiceEditEnabled) ? dictateDraft : '',
                mimeType: mimeType || 'audio/webm',
                audioBase64: base64,
                username: auth.username,
                passwordHash: auth.passwordHash,
                requestId: _makeRequestId('dict')
            });
            const data = (resp && resp.data) || {};
            if (!resp || !resp.ok || (data.status !== 'ok' && data.status !== 'empty_speech')) {
                _updateCoinBalance(data, 0);
                _toast(data.message || '听写失败');
                return;
            }
            if (data.status === 'empty_speech' || !String(data.text || '').trim()) {
                _updateCoinBalance(data, 0);
                _toast(data.message || '未识别到语音');
                return;
            }
            const outText = String(data.text).trim();
            if (data.voiceEditing) {
                dictateUndoStack.push(dictateDraft);
                dictateDraft = outText;
            } else {
                if (dictateDraft.trim()) dictateUndoStack.push(dictateDraft);
                dictateDraft = dictateDraft.trim() ? `${dictateDraft.trim()}\n${outText}` : outText;
            }
            const costNum = Number(data.cost) || 0;
            if (costNum > 0) {
                _updateCoinBalance(data, -costNum, `AI 听写（${data.displayModel || mDef.label}）`);
                dictateLastBadge = data.paidFallback ? `付费层 · ${costNum} 词币` : `${costNum} 词币`;
            } else {
                dictateLastBadge = '免费';
            }
            _persistDictateHistory({ immediate: true });
        } catch (err) {
            _toast('网络异常');
        } finally {
            dictateStatus = 'idle';
            renderStage();
        }
    }

    async function handleDictateFileUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (inputEl) inputEl.value = '';
        if (!file) return;
        if (file.size > 3.5 * 1024 * 1024) { _toast('音频请小于 3.5 MB'); return; }
        try {
            // 优先转码为标准 16 kHz 单声道 WAV（超过体积上限时回退原始压缩文件与推断 MIME）
            if (window.AiLiveAudio && typeof window.AiLiveAudio.convertBlobTo16kWavBase64 === 'function') {
                const wavRes = await window.AiLiveAudio.convertBlobTo16kWavBase64(file);
                if (wavRes && wavRes.base64) {
                    await _submitDictateAudio(wavRes.base64, wavRes.mimeType);
                    return;
                }
            }
            const b64 = await window.AiLiveAudio.blobToBase64(file);
            await _submitDictateAudio(b64, _inferAudioMimeFromFile(file));
        } catch (e) {
            _toast('读取失败');
        }
    }

    function _appendDictateSegment(base, seg) {
        const left = String(base || '').trimEnd();
        const right = String(seg || '').trim();
        if (!right) return left;
        if (!left) return right;
        const lastCh = left.charAt(left.length - 1);
        const firstCh = right.charAt(0);
        const needsSpace = /[A-Za-z0-9,.;:!?)]/.test(lastCh) && /[A-Za-z0-9(]/.test(firstCh);
        return needsSpace ? `${left} ${right}` : `${left}${right}`;
    }

    function _syncDictateLiveUI() {
        const ta = document.getElementById('hub-ai-dictate-textarea');
        if (ta && ta.value !== dictateDraft) {
            ta.value = dictateDraft;
            ta.scrollTop = ta.scrollHeight;
        }
        const countEl = document.getElementById('hub-ai-dictate-count');
        if (countEl) {
            const cnt = Array.from(dictateDraft.trim()).length;
            countEl.textContent = `${cnt} 字`;
            countEl.hidden = cnt <= 0;
        }
        const interTextEl = document.querySelector('#hub-ai-dictate-interim .hub-ai-dictate-interim-text');
        if (interTextEl) {
            interTextEl.textContent = dictateLiveInterim || dictateLiveStatusText || '正在聆听...';
        }
    }

    async function toggleDictateCapture() {
        if (!window.AiLiveAudio) return;
        const mDef = _getDictateModelDef();

        if (dictateStatus === 'live') {
            if (dictateLiveInterim.trim()) {
                dictateDraft = _appendDictateSegment(dictateDraft, dictateLiveInterim);
            }
            dictateLiveInterim = '';
            dictateLiveStatusText = '';
            if (dictateLiveSession) { dictateLiveSession.disconnect(); dictateLiveSession = null; }
            dictateStatus = 'idle';
            if (dictateDraft.trim()) _persistDictateHistory({ immediate: true });
            renderStage();
            return;
        }
        if (dictateStatus === 'recording') {
            if (!dictateRecorder) { dictateStatus = 'idle'; renderStage(); return; }
            const rec = dictateRecorder;
            dictateRecorder = null;
            try {
                const res = await rec.stop();
                if (res.durationMs < 350) { dictateStatus = 'idle'; renderStage(); _toast('说话时间太短'); return; }
                await _submitDictateAudio(res.base64, res.mimeType);
            } catch (e) {
                dictateStatus = 'idle';
                renderStage();
                _toast('录音中断');
            }
            return;
        }

        if (mDef.kind === 'live') {
            const auth = _getAuthInfo();
            let sawInterimEvent = false;
            dictateStatus = 'live';
            dictateLiveInterim = '';
            dictateLiveStatusText = '正在连接...';
            renderStage();
            try {
                const commitFinalSegment = (segText) => {
                    const finalStr = String(segText || '').trim();
                    if (!finalStr) return;
                    dictateDraft = _appendDictateSegment(dictateDraft, finalStr);
                    dictateLiveInterim = '';
                    _persistDictateHistory({ immediate: true });
                    if (document.getElementById('hub-ai-dictate-textarea')) {
                        _syncDictateLiveUI();
                    } else {
                        renderStage();
                    }
                };
                const sess = window.AiLiveAudio.createLiveSession({
                    suppressNativeAudio: true,
                    onStatus: (st) => {
                        if (st === 'connected') {
                            dictateLiveStatusText = '正在聆听...';
                            if (document.getElementById('hub-ai-dictate-interim')) _syncDictateLiveUI();
                            else renderStage();
                        }
                    },
                    onMeta: (meta) => {
                        const costNum = Number(meta.cost) || 0;
                        if (costNum > 0) {
                            _updateCoinBalance(meta, -costNum, `AI 听写（${meta.displayModel || mDef.label}）`);
                            dictateLastBadge = meta.paidFallback ? `付费层 · ${costNum} 词币` : `${costNum} 词币`;
                        } else {
                            dictateLastBadge = '免费';
                        }
                    },
                    onInterimTranscript: (text) => {
                        if (!text) return;
                        sawInterimEvent = true;
                        dictateLiveInterim = text;
                        if (document.getElementById('hub-ai-dictate-interim')) {
                            _syncDictateLiveUI();
                        } else {
                            renderStage();
                        }
                    },
                    onInputTranscript: (chunk, finished, meta) => {
                        const hasFinishedField = Boolean(meta && meta.hasFinishedField);
                        const shouldCommit = finished || sawInterimEvent || (!hasFinishedField && Boolean(chunk && chunk.trim()));
                        if (shouldCommit) {
                            const merged = (chunk && chunk.trim()) ? chunk : dictateLiveInterim;
                            commitFinalSegment(merged);
                            return;
                        }
                        if (!chunk) return;
                        dictateLiveInterim = `${dictateLiveInterim}${chunk}`;
                        if (document.getElementById('hub-ai-dictate-interim')) {
                            _syncDictateLiveUI();
                        } else {
                            renderStage();
                        }
                    },
                    onOutputTranscript: (chunk, finished) => {
                        if (finished) {
                            commitFinalSegment(chunk || dictateLiveInterim);
                        } else if (chunk) {
                            dictateLiveInterim = `${dictateLiveInterim}${chunk}`;
                            if (document.getElementById('hub-ai-dictate-interim')) _syncDictateLiveUI();
                            else renderStage();
                        }
                    },
                    onTextDelta: (chunk) => {
                        if (!chunk) return;
                        dictateDraft = `${dictateDraft}${chunk}`;
                        dictateLiveInterim = '';
                        _persistDictateHistory({ immediate: false });
                        if (document.getElementById('hub-ai-dictate-textarea')) {
                            _syncDictateLiveUI();
                        } else {
                            renderStage();
                        }
                    },
                    onTurnComplete: () => {
                        if (dictateLiveInterim.trim()) {
                            commitFinalSegment(dictateLiveInterim);
                        }
                    },
                    onLevel: (lvl) => _updateLevelMeter('hub-ai-dictate-wave', lvl),
                    onError: (err) => _toast((err && err.message) || '实时听写中断'),
                    onClose: () => {
                        if (dictateLiveSession === sess) {
                            if (dictateLiveInterim.trim()) {
                                dictateDraft = _appendDictateSegment(dictateDraft, dictateLiveInterim);
                            }
                            dictateLiveSession = null;
                            dictateStatus = 'idle';
                            dictateLiveInterim = '';
                            dictateLiveStatusText = '';
                            if (dictateDraft.trim()) _persistDictateHistory({ immediate: true });
                            renderStage();
                        }
                    }
                });
                dictateLiveSession = sess;
                await sess.connect({
                    model: mDef.value,
                    language: dictateLang,
                    username: auth.username,
                    passwordHash: auth.passwordHash,
                    requestId: _makeRequestId('live_dict')
                });
            } catch (err) {
                if (dictateLiveSession) { try { dictateLiveSession.disconnect(); } catch (e) { } dictateLiveSession = null; }
                dictateStatus = 'idle';
                dictateLiveInterim = '';
                dictateLiveStatusText = '';
                renderStage();
                _toast((err && err.message) || '连接失败');
            }
            return;
        }

        try {
            dictateRecorder = window.AiLiveAudio.createBatchRecorder({
                maxSeconds: 120,
                onLevel: (lvl) => _updateLevelMeter('hub-ai-dictate-wave', lvl)
            });
            await dictateRecorder.start();
            dictateStatus = 'recording';
            renderStage();
        } catch (err) {
            dictateRecorder = null;
            dictateStatus = 'idle';
            renderStage();
            _toast((err && err.message) || '无法开启麦克风');
        }
    }

    // ========================================================================
    // 2. 实时语音译语音 — 极简无容器（含优化后的音色下拉）
    // ========================================================================
    function _renderLiveTranslateHtml() {
        const targetLabel = LANG_LABELS[liveTrTargetLang] || '自动';
        const liveTrIdleText = liveTrTargetLang === 'auto' ? '实时自动翻译' : `实时译为${targetLabel}`;
        const liveTrActiveText = liveTrTargetLang === 'auto' ? '正在实时自动翻译' : `正在实时译为${targetLabel}`;
        const isConnected = liveTrStatus === 'connected';
        const isConnecting = liveTrStatus === 'connecting';
        const isVoiceOpen = openPopover === 'voice' && !isConnected && !isConnecting;
        const hasTurns = liveTrTurns.length > 0 || Boolean(liveTrCurrSource || liveTrCurrTarget);

        const bodyHtml = !hasTurns
            ? `
                <div class="hub-ai-chatgpt-live-stage">
                    ${_renderLiquidOrbHtml(isConnecting ? 'is-connecting' : (isConnected ? 'is-listening' : 'is-idle'))}
                    <div class="hub-ai-live-caption is-state">${isConnecting ? '正在连接...' : (isConnected ? _esc(liveTrActiveText) : _esc(liveTrIdleText))}</div>
                </div>
            `
            : `
                <div class="hub-ai-live-stream" id="hub-ai-live-tr-list">
                    ${liveTrTurns.map(t => `
                        <div class="hub-ai-live-entry is-bilingual">
                            ${t.source ? `<div class="hub-ai-live-entry-src">${_esc(t.source)}</div>` : ''}
                            <div class="hub-ai-live-entry-dst">${_esc(t.translated)}</div>
                        </div>
                    `).join('')}
                    ${(liveTrCurrSource || liveTrCurrTarget) ? `
                        <div class="hub-ai-live-entry is-bilingual is-streaming">
                            ${liveTrCurrSource ? `<div class="hub-ai-live-entry-src">${_esc(liveTrCurrSource)}</div>` : ''}
                            ${liveTrCurrTarget ? `<div class="hub-ai-live-entry-dst">${_esc(liveTrCurrTarget)}</div>` : ''}
                        </div>
                    ` : ''}
                </div>
            `;

        return `
            <div class="hub-ai-studio-bar">
                <div class="hub-ai-studio-bar-left">
                    <div class="hub-ai-studio-dropdown ${isVoiceOpen ? 'is-open' : ''}">
                        <button type="button" class="hub-ai-studio-pill-trigger" ${isConnected || isConnecting ? 'disabled' : ''} onclick="HubAiStudio.togglePopover('voice', event)">
                            <span class="material-symbols-rounded hub-ai-studio-pill-icon" aria-hidden="true">record_voice_over</span>
                            <span class="hub-ai-studio-pill-trigger-text">${_esc(_getVoiceLabel(liveTrVoice))}</span>
                            <span class="material-symbols-rounded hub-ai-studio-chevron" aria-hidden="true">expand_more</span>
                        </button>
                        <div class="hub-ai-studio-menu is-compact" role="menu" onclick="event.stopPropagation()">
                            ${LIVE_VOICES.map(v => `
                                <button type="button" class="hub-ai-menu-item ${liveTrVoice === v.value ? 'is-selected' : ''}" role="menuitemradio" aria-checked="${liveTrVoice === v.value ? 'true' : 'false'}" onclick="HubAiStudio.setLiveTrVoice('${v.value}')">
                                    <span class="hub-ai-menu-item-main"><span class="hub-ai-menu-item-title">${v.label}</span></span>
                                    <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${liveTrVoice === v.value ? 'check' : ''}</span>
                                </button>
                            `).join('')}
                        </div>
                    </div>
                </div>
                <div class="hub-ai-studio-bar-right">
                    ${liveTrTurns.length > 0 ? `
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.copyLiveTrTranscripts()" title="复制" aria-label="复制">
                            <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                        </button>
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.clearLiveTrTranscripts()" title="清空" aria-label="清空">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    ` : ''}
                </div>
            </div>

            ${bodyHtml}

            <div class="hub-ai-live-dock">
                ${isConnected ? `
                    <button type="button" class="hub-ai-live-circle-btn ${liveTrMuted ? 'is-muted' : 'is-neutral'}" onclick="HubAiStudio.toggleLiveTrMute()" title="${liveTrMuted ? '取消静音' : '静音'}" aria-label="${liveTrMuted ? '取消静音' : '静音'}">
                        ${liveTrMuted ? SVG_MIC_OFF : SVG_MIC}
                    </button>
                    <button type="button" class="hub-ai-live-circle-btn is-hangup" onclick="HubAiStudio.toggleLiveTranslateSession()" title="结束同传" aria-label="结束同传">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                ` : `
                    <button type="button" class="hub-ai-live-circle-btn is-call-start" ${isConnecting ? 'disabled' : ''} onclick="HubAiStudio.toggleLiveTranslateSession()" title="开始同传" aria-label="开始实时同传">
                        ${isConnecting ? '<span class="material-symbols-rounded smart-tr-spin" aria-hidden="true">sync</span>' : SVG_WAVE}
                    </button>
                `}
            </div>
        `;
    }

    function setLiveTrVoice(v) {
        if (LIVE_VOICES.some(item => item.value === v)) {
            liveTrVoice = v;
            openPopover = null;
            renderStage();
        }
    }

    function toggleLiveTrMute() {
        liveTrMuted = !liveTrMuted;
        if (liveTrSession) liveTrSession.setMuted(liveTrMuted);
        renderStage();
    }

    function clearLiveTrTranscripts() {
        liveTrTurns = [];
        liveTrCurrSource = '';
        liveTrCurrTarget = '';
        renderStage();
    }

    function copyLiveTrTranscripts() {
        if (!liveTrTurns.length) return;
        const txt = liveTrTurns.map(t => [t.source, t.translated].filter(Boolean).join('\n')).join('\n\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => _toast('已复制')).catch(() => { });
        }
    }

    async function toggleLiveTranslateSession() {
        if (!window.AiLiveAudio) return;
        if (liveTrStatus === 'connected' || liveTrStatus === 'connecting') {
            if (liveTrSession) { liveTrSession.disconnect(); liveTrSession = null; }
            liveTrStatus = 'idle';
            liveTrMuted = false;
            renderStage();
            return;
        }
        const mDef = _getLiveTrModelDef();
        const auth = _getAuthInfo();
        if (!mDef.free) {
            if (!auth.isLoggedIn) { _toast(`请先登录以使用 ${mDef.label}`); return; }
            if (!auth.authorized) { _toast(`${mDef.label} 仅限已授权账号`); return; }
        }
        liveTrStatus = 'connecting';
        liveTrCurrSource = '';
        liveTrCurrTarget = '';
        renderStage();
        try {
            const sess = window.AiLiveAudio.createLiveSession({
                onStatus: (st) => {
                    if (st === 'connected') { liveTrStatus = 'connected'; renderStage(); }
                },
                onMeta: (meta) => {
                    const costNum = Number(meta.cost) || 0;
                    if (costNum > 0) {
                        _updateCoinBalance(meta, -costNum, `实时语音译语音（${meta.displayModel || mDef.label}）`);
                        if (meta.paidFallback) _toast(`已切付费层 · ${costNum} 词币`);
                    }
                },
                onInputTranscript: (chunk) => {
                    liveTrCurrSource += chunk;
                    if (!_patchLiveTranslateDom()) renderStage();
                },
                onOutputTranscript: (chunk) => {
                    liveTrCurrTarget += chunk;
                    if (!_patchLiveTranslateDom()) renderStage();
                },
                onTextDelta: (chunk) => {
                    liveTrCurrTarget += chunk;
                    if (!_patchLiveTranslateDom()) renderStage();
                },
                onTurnComplete: () => {
                    if (liveTrCurrSource.trim() || liveTrCurrTarget.trim()) {
                        liveTrTurns.push({
                            source: liveTrCurrSource.trim(),
                            translated: liveTrCurrTarget.trim(),
                            modelLabel: mDef.label,
                            ts: Date.now()
                        });
                        liveTrCurrSource = '';
                        liveTrCurrTarget = '';
                        renderStage();
                    }
                },
                onLevel: (lvl) => _updateLevelMeter('hub-ai-livetr-wave', lvl),
                onError: (err) => _toast((err && err.message) || '连接中断'),
                onClose: () => {
                    if (liveTrSession === sess) {
                        liveTrSession = null;
                        liveTrStatus = 'idle';
                        liveTrMuted = false;
                        renderStage();
                    }
                }
            });
            liveTrSession = sess;
            await sess.connect({
                model: mDef.value,
                targetLang: liveTrTargetLang,
                voiceName: liveTrVoice,
                username: auth.username,
                passwordHash: auth.passwordHash,
                requestId: _makeRequestId('live_tr')
            });
        } catch (err) {
            if (liveTrSession) { try { liveTrSession.disconnect(); } catch (e) { } liveTrSession = null; }
            liveTrStatus = 'idle';
            renderStage();
            _toast((err && err.message) || '启动失败');
        }
    }

    // ========================================================================
    // 3. 实时对话 — 仿照 ChatGPT Live（无容器、液态球体、底部圆形控制栏、隐藏 composer）
    // ========================================================================
    function _renderLiveDialogHtml() {
        const mDef = _getLiveDialogModelDef();
        const isConnected = liveDialogStatus === 'connected';
        const isConnecting = liveDialogStatus === 'connecting';
        const isSettingsOpen = openPopover === 'settings';
        const isSpeaking = liveDialogTtsSpeaking || liveDialogPlayingIdx >= 0 || Boolean(liveDialogCurrAssistant);
        const isThinking = Boolean(liveDialogCurrThought && !liveDialogCurrAssistant);

        const orbStateClass = isConnecting
            ? 'is-connecting'
            : (isConnected
                ? (isThinking ? 'is-thinking' : (isSpeaking ? 'is-speaking' : (liveDialogMuted ? 'is-muted' : 'is-listening')))
                : 'is-idle');

        const lastTurn = liveDialogTurns.length > 0 ? liveDialogTurns[liveDialogTurns.length - 1] : null;
        let captionText = '';
        let captionIsState = false;
        if (isConnecting) {
            captionText = '正在连接...';
            captionIsState = true;
        } else if (isConnected) {
            if (liveDialogCurrAssistant.trim()) captionText = liveDialogCurrAssistant.trim();
            else if (liveDialogCurrThought.trim()) { captionText = '正在思考...'; captionIsState = true; }
            else if (liveDialogCurrUser.trim()) captionText = liveDialogCurrUser.trim();
            else { captionText = liveDialogMuted ? '已静音' : '正在聆听'; captionIsState = true; }
        } else if (lastTurn && lastTurn.text) {
            captionText = lastTurn.text;
        } else {
            captionText = '轻触下方开始对话';
            captionIsState = true;
        }

        const settingsSummary = `${_getVoiceLabel(liveDialogVoice)}${mDef.supportsThinkingLevel && liveDialogThinkingLevel !== 'minimal' ? ` · ${_getThinkingLabel(liveDialogThinkingLevel)}` : ''}`;

        const centerHtml = liveDialogShowTranscript
            ? `
                <div class="hub-ai-live-mini-head">
                    ${_renderLiquidOrbHtml(orbStateClass, 'is-mini')}
                    <span class="hub-ai-live-mini-status">${isConnecting ? '正在连接...' : (isConnected ? (liveDialogMuted ? '已静音' : '通话中') : '未连接')}</span>
                </div>
                <div class="hub-ai-live-stream" id="hub-ai-live-dialog-list">
                    ${liveDialogTurns.length === 0 && !liveDialogCurrUser && !liveDialogCurrAssistant && !liveDialogCurrThought ? `
                        <div class="hub-ai-live-caption is-state" style="margin:auto;">暂无字幕记录</div>
                    ` : ''}
                    ${liveDialogTurns.map((t, idx) => `
                        <div class="hub-ai-live-entry ${t.role === 'user' ? 'is-user' : 'is-assistant'}">
                            ${t.role === 'assistant' ? `
                                <div class="hub-ai-live-entry-meta">
                                    <span class="hub-ai-live-meta-model">${_esc(t.modelLabel || mDef.label)}</span>
                                    ${t.ttsModelLabel ? `<span class="hub-ai-live-meta-sep" aria-hidden="true">·</span><span class="hub-ai-live-meta-tts" data-live-tts-label="${idx}">${_esc(t.ttsModelLabel)}</span>` : `<span class="hub-ai-live-meta-sep" aria-hidden="true" hidden>·</span><span class="hub-ai-live-meta-tts" data-live-tts-label="${idx}" hidden></span>`}
                                    ${t.text ? `
                                        <button type="button" class="hub-ai-live-meta-play-btn ${liveDialogLoadingIdx === idx ? 'is-loading' : (liveDialogPlayingIdx === idx ? 'is-playing' : '')}" data-live-turn-idx="${idx}" onclick="HubAiStudio.playLiveTurnVoiceover(${idx})" title="${liveDialogLoadingIdx === idx ? '点击取消加载' : (liveDialogPlayingIdx === idx ? '停止朗读' : '朗读')}" aria-label="${liveDialogLoadingIdx === idx ? '取消加载' : (liveDialogPlayingIdx === idx ? '停止朗读' : '播放配音')}">
                                            <span class="material-symbols-rounded ${liveDialogLoadingIdx === idx ? 'smart-tr-spin' : ''}" aria-hidden="true">${liveDialogLoadingIdx === idx ? 'sync' : (liveDialogPlayingIdx === idx ? 'stop' : 'volume_up')}</span>
                                        </button>
                                    ` : ''}
                                </div>
                            ` : ''}
                            ${t.thought ? `<details class="hub-ai-live-thought"><summary>思考过程</summary><div>${_esc(t.thought)}</div></details>` : ''}
                            <div class="hub-ai-live-entry-text">${_esc(t.text)}</div>
                        </div>
                    `).join('')}
                    ${liveDialogCurrUser ? `
                        <div class="hub-ai-live-entry is-user is-streaming">
                            <div class="hub-ai-live-entry-text">${_esc(liveDialogCurrUser)}</div>
                        </div>
                    ` : ''}
                    ${(liveDialogCurrAssistant || liveDialogCurrThought) ? `
                        <div class="hub-ai-live-entry is-assistant is-streaming">
                            <div class="hub-ai-live-entry-meta"><span class="hub-ai-live-meta-model">${_esc(mDef.label)}</span></div>
                            ${liveDialogCurrThought ? `<details class="hub-ai-live-thought" open><summary>正在思考...</summary><div>${_esc(liveDialogCurrThought)}</div></details>` : ''}
                            <div class="hub-ai-live-entry-text">${_esc(liveDialogCurrAssistant)}</div>
                        </div>
                    ` : ''}
                </div>
            `
            : `
                <div class="hub-ai-chatgpt-live-stage">
                    ${_renderLiquidOrbHtml(orbStateClass)}
                    <div class="hub-ai-live-caption ${captionIsState ? 'is-state' : ''}">${_esc(captionText)}</div>
                </div>
            `;

        return `
            <div class="hub-ai-studio-bar is-live-top">
                <div class="hub-ai-studio-bar-left">
                    ${_renderModelDropdownHtml('live_dialog', LIVE_DIALOG_MODELS, liveDialogModel, isConnected || isConnecting)}
                    <div class="hub-ai-studio-dropdown ${isSettingsOpen ? 'is-open' : ''}">
                        <button type="button" class="hub-ai-studio-pill-trigger" ${isConnected || isConnecting ? 'disabled' : ''} onclick="HubAiStudio.togglePopover('settings', event)" title="语音设置">
                            <span class="material-symbols-rounded hub-ai-studio-pill-icon" aria-hidden="true">tune</span>
                            <span class="hub-ai-studio-pill-trigger-text" data-live-settings-trigger-text>${_esc(settingsSummary)}</span>
                            <span class="material-symbols-rounded hub-ai-studio-chevron" aria-hidden="true">expand_more</span>
                        </button>
                        <div class="hub-ai-studio-menu is-settings-panel" role="menu" onclick="event.stopPropagation()">
                            <div class="hub-ai-img-setting-group">
                                <div class="hub-ai-img-setting-label">音色</div>
                                <div class="hub-ai-studio-voice-grid" role="group" aria-label="音色选择">
                                    ${LIVE_VOICES.map(v => `
                                        <button type="button" class="hub-ai-img-ratio-chip ${liveDialogVoice === v.value ? 'is-active' : ''}" data-live-voice="${v.value}" aria-pressed="${liveDialogVoice === v.value ? 'true' : 'false'}" onclick="HubAiStudio.setLiveDialogVoice('${v.value}')">${v.label}</button>
                                    `).join('')}
                                </div>
                            </div>
                            ${mDef.supportsThinkingLevel ? `
                                <div class="hub-ai-img-setting-group">
                                    <div class="hub-ai-img-setting-label">思考档位</div>
                                    <div class="hub-ai-img-seg-group" role="group" aria-label="思考档位">
                                        ${LIVE_THINKING_LEVELS.map(lv => `
                                            <button type="button" class="hub-ai-img-seg-btn ${liveDialogThinkingLevel === lv.value ? 'is-active' : ''}" data-live-thinking="${lv.value}" aria-pressed="${liveDialogThinkingLevel === lv.value ? 'true' : 'false'}" onclick="HubAiStudio.setLiveDialogThinkingLevel('${lv.value}')">${lv.label}</button>
                                        `).join('')}
                                    </div>
                                </div>
                            ` : ''}
                            <div class="hub-ai-img-setting-divider" aria-hidden="true"></div>
                            <div class="hub-ai-img-switch-list">
                                <button type="button" class="hub-ai-img-switch-row" data-live-tts-switch role="menuitemcheckbox" aria-checked="${liveDialogUseTtsVoiceover ? 'true' : 'false'}" onclick="HubAiStudio.toggleLiveTtsVoiceover()">
                                    <span class="hub-ai-img-switch-left">
                                        <span class="material-symbols-rounded" aria-hidden="true">record_voice_over</span>
                                        <span class="hub-ai-img-switch-text">免费层优先配音</span>
                                    </span>
                                    <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="hub-ai-studio-bar-right">
                    ${liveDialogShowTranscript && liveDialogTurns.length > 0 ? `
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.clearLiveDialogTurns()" title="清空字幕" aria-label="清空字幕">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    ` : ''}
                    <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.exitStudio()" title="退出实时对话" aria-label="退出实时对话">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                </div>
            </div>

            ${centerHtml}

            <div class="hub-ai-live-dock">
                ${isConnected || isConnecting ? `
                    <button type="button" class="hub-ai-live-circle-btn ${liveDialogMuted ? 'is-muted' : 'is-neutral'}" ${isConnecting ? 'disabled' : ''} onclick="HubAiStudio.toggleLiveDialogMute()" title="${liveDialogMuted ? '取消静音' : '静音'}" aria-label="${liveDialogMuted ? '取消静音' : '静音'}">
                        ${liveDialogMuted ? SVG_MIC_OFF : SVG_MIC}
                    </button>
                    <button type="button" class="hub-ai-live-circle-btn ${liveDialogShowTranscript ? 'is-active' : 'is-neutral'}" onclick="HubAiStudio.toggleLiveTranscript()" title="${liveDialogShowTranscript ? '返回光球视图' : '查看字幕'}" aria-label="${liveDialogShowTranscript ? '返回光球视图' : '查看字幕'}" aria-pressed="${liveDialogShowTranscript ? 'true' : 'false'}">
                        ${liveDialogShowTranscript ? SVG_ORB : SVG_TRANSCRIPT}
                    </button>
                    <button type="button" class="hub-ai-live-circle-btn is-hangup" onclick="HubAiStudio.toggleLiveDialogSession()" title="挂断" aria-label="挂断实时对话">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                ` : `
                    ${liveDialogTurns.length > 0 ? `
                        <button type="button" class="hub-ai-live-circle-btn ${liveDialogShowTranscript ? 'is-active' : 'is-neutral'}" onclick="HubAiStudio.toggleLiveTranscript()" title="${liveDialogShowTranscript ? '返回光球视图' : '查看字幕'}" aria-label="${liveDialogShowTranscript ? '返回光球视图' : '查看字幕'}" aria-pressed="${liveDialogShowTranscript ? 'true' : 'false'}">
                            ${liveDialogShowTranscript ? SVG_ORB : SVG_TRANSCRIPT}
                        </button>
                    ` : ''}
                    <button type="button" class="hub-ai-live-circle-btn is-call-start" onclick="HubAiStudio.toggleLiveDialogSession()" title="开始实时对话" aria-label="开始实时对话">
                        ${SVG_WAVE}
                    </button>
                    <button type="button" class="hub-ai-live-circle-btn is-neutral" onclick="HubAiStudio.exitStudio()" title="返回文字对话" aria-label="退出实时对话">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                `}
            </div>
        `;
    }

    function toggleLiveTranscript() {
        liveDialogShowTranscript = !liveDialogShowTranscript;
        renderStage();
    }

    function _syncLiveDialogSettingsPanelUI() {
        const stageEl = document.getElementById('hub-ai-studio-stage');
        if (!stageEl) return;
        const mDef = _getLiveDialogModelDef();
        const summaryEl = stageEl.querySelector('[data-live-settings-trigger-text]');
        if (summaryEl) {
            summaryEl.textContent = `${_getVoiceLabel(liveDialogVoice)}${mDef.supportsThinkingLevel && liveDialogThinkingLevel !== 'minimal' ? ` · ${_getThinkingLabel(liveDialogThinkingLevel)}` : ''}`;
        }
        stageEl.querySelectorAll('[data-live-voice]').forEach((btn) => {
            const active = btn.getAttribute('data-live-voice') === liveDialogVoice;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        stageEl.querySelectorAll('[data-live-thinking]').forEach((btn) => {
            const active = btn.getAttribute('data-live-thinking') === liveDialogThinkingLevel;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const sw = stageEl.querySelector('[data-live-tts-switch]');
        if (sw) {
            sw.setAttribute('aria-checked', liveDialogUseTtsVoiceover ? 'true' : 'false');
        }
    }

    function setLiveDialogVoice(v) {
        if (LIVE_VOICES.some(item => item.value === v)) {
            liveDialogVoice = v;
            _syncLiveDialogSettingsPanelUI();
        }
    }

    function setLiveDialogThinkingLevel(lv) {
        if (LIVE_THINKING_LEVELS.some(item => item.value === lv)) {
            liveDialogThinkingLevel = lv;
            _syncLiveDialogSettingsPanelUI();
        }
    }

    function setLiveTtsVoiceover(enable) {
        liveDialogUseTtsVoiceover = Boolean(enable);
        _syncLiveDialogSettingsPanelUI();
    }

    function toggleLiveTtsVoiceover() {
        liveDialogUseTtsVoiceover = !liveDialogUseTtsVoiceover;
        _syncLiveDialogSettingsPanelUI();
    }

    function toggleLiveDialogMute() {
        liveDialogMuted = !liveDialogMuted;
        if (liveDialogSession) liveDialogSession.setMuted(liveDialogMuted);
        renderStage();
    }

    function _stopLiveTurnVoiceover() {
        liveDialogPlaySeq++;
        if (liveDialogPlayAbort) {
            try { liveDialogPlayAbort.abort(); } catch (e) { }
            liveDialogPlayAbort = null;
        }
        if (window.AiLiveAudio) window.AiLiveAudio.stopTts();
        liveDialogPlayingIdx = -1;
        liveDialogLoadingIdx = -1;
    }

    function _syncLiveTurnPlayButtonsUI() {
        const listEl = document.getElementById('hub-ai-live-dialog-list');
        if (!listEl) return;
        listEl.querySelectorAll('.hub-ai-live-meta-play-btn[data-live-turn-idx]').forEach((btn) => {
            const idx = Number(btn.getAttribute('data-live-turn-idx'));
            const isLoading = idx === liveDialogLoadingIdx;
            const isPlaying = idx === liveDialogPlayingIdx;
            btn.classList.toggle('is-loading', isLoading);
            btn.classList.toggle('is-playing', isPlaying);
            btn.title = isLoading ? '点击取消加载' : (isPlaying ? '停止朗读' : '朗读');
            btn.setAttribute('aria-label', isLoading ? '取消加载' : (isPlaying ? '停止朗读' : '播放配音'));
            const icon = btn.querySelector('.material-symbols-rounded');
            if (icon) {
                icon.classList.toggle('smart-tr-spin', isLoading);
                icon.textContent = isLoading ? 'sync' : (isPlaying ? 'stop' : 'volume_up');
            }
        });
        listEl.querySelectorAll('[data-live-tts-label]').forEach((el) => {
            const idx = Number(el.getAttribute('data-live-tts-label'));
            const turn = liveDialogTurns[idx];
            const label = (turn && turn.ttsModelLabel) ? String(turn.ttsModelLabel) : '';
            const sep = el.previousElementSibling;
            if (label) {
                el.textContent = label;
                el.hidden = false;
                if (sep && sep.classList.contains('hub-ai-live-meta-sep')) sep.hidden = false;
            } else {
                el.hidden = true;
                if (sep && sep.classList.contains('hub-ai-live-meta-sep')) sep.hidden = true;
            }
        });
    }

    function clearLiveDialogTurns() {
        _stopLiveTurnVoiceover();
        liveDialogTurns = [];
        liveDialogCurrUser = '';
        liveDialogCurrAssistant = '';
        liveDialogCurrThought = '';
        renderStage();
    }

    async function playLiveTurnVoiceover(idx) {
        if (!window.AiLiveAudio) return;
        const turn = liveDialogTurns[idx];
        if (!turn || !turn.text) return;

        if ((liveDialogPlayingIdx === idx || liveDialogLoadingIdx === idx) && (window.AiLiveAudio.isPlayingTts() || liveDialogPlayAbort)) {
            _stopLiveTurnVoiceover();
            _syncLiveTurnPlayButtonsUI();
            return;
        }

        _stopLiveTurnVoiceover();
        const mySeq = liveDialogPlaySeq;

        if (turn.audioCache && turn.audioCache.base64) {
            liveDialogPlayingIdx = idx;
            _syncLiveTurnPlayButtonsUI();
            window.AiLiveAudio.playAudioBase64(turn.audioCache.base64, turn.audioCache.mimeType, {
                onEnd: () => {
                    if (mySeq !== liveDialogPlaySeq) return;
                    liveDialogPlayingIdx = -1;
                    _syncLiveTurnPlayButtonsUI();
                },
                onError: () => {
                    if (mySeq !== liveDialogPlaySeq) return;
                    liveDialogPlayingIdx = -1;
                    _syncLiveTurnPlayButtonsUI();
                }
            });
            return;
        }

        const auth = _getAuthInfo();
        const abortCtrl = new AbortController();
        liveDialogPlayAbort = abortCtrl;
        liveDialogLoadingIdx = idx;
        _syncLiveTurnPlayButtonsUI();

        const useStream = typeof window.invokeSupabaseEdgeFunctionStream === 'function'
            && typeof window.AiLiveAudio.createStreamPlayer === 'function';

        if (useStream) {
            let metaHandled = false;
            let metaPaidNotified = false;
            const applyMeta = (meta) => {
                if (!meta || metaHandled) return;
                metaHandled = true;
                if (Array.isArray(meta.skippedModels)) {
                    _recordSkippedTtsModels(meta.skippedModels);
                }
                if (meta.tier === 'free' && meta.model) {
                    liveDialogPreferredTtsModel = String(meta.model);
                }
                if (meta.displayModel) {
                    turn.ttsModelLabel = String(meta.displayModel);
                    _syncLiveTurnPlayButtonsUI();
                }
                const costNum = Number(meta.cost) || 0;
                if (costNum > 0 && !metaPaidNotified) {
                    metaPaidNotified = true;
                    _updateCoinBalance(meta, -costNum, `实时配音（${turn.ttsModelLabel || 'Gemini 3.8 Flash-Lite TTS'}）`);
                    if (meta.paidFallback) _toast(`已切 ${turn.ttsModelLabel || 'Gemini 3.8 Flash-Lite TTS'} 付费层 · ${costNum} 词币`);
                }
            };

            const player = window.AiLiveAudio.createStreamPlayer({
                onStart: () => {
                    if (mySeq !== liveDialogPlaySeq) return;
                    liveDialogLoadingIdx = -1;
                    liveDialogPlayingIdx = idx;
                    _syncLiveTurnPlayButtonsUI();
                },
                onEnd: ({ stopped, cachedAudio } = {}) => {
                    if (mySeq !== liveDialogPlaySeq) return;
                    if (!stopped && cachedAudio && cachedAudio.base64) {
                        turn.audioCache = cachedAudio;
                    }
                    liveDialogPlayingIdx = -1;
                    liveDialogLoadingIdx = -1;
                    _syncLiveTurnPlayButtonsUI();
                },
                onError: () => {
                    if (mySeq !== liveDialogPlaySeq) return;
                    liveDialogPlayingIdx = -1;
                    liveDialogLoadingIdx = -1;
                    _syncLiveTurnPlayButtonsUI();
                    _toast('配音播放失败');
                }
            });
            player.warmUp();

            try {
                const resp = await window.invokeSupabaseEdgeFunctionStream('ai-translate', {
                    task: 'tts',
                    ttsMode: 'live_voiceover',
                    stream: true,
                    thinkingLevel: 'minimal',
                    preferredModel: liveDialogPreferredTtsModel || undefined,
                    skipModels: _getActiveSkipTtsModels(),
                    text: turn.text.slice(0, 780),
                    voiceName: liveDialogVoice,
                    username: auth.username,
                    passwordHash: auth.passwordHash,
                    requestId: _makeRequestId('live_tts')
                }, {
                    signal: abortCtrl.signal,
                    onDelta: (delta) => {
                        if (mySeq !== liveDialogPlaySeq || player.isStopped()) return;
                        if (delta && delta.meta) applyMeta(delta.meta);
                        if (delta && delta.audio) player.pushChunk(delta.audio, delta.mimeType || 'audio/L16;rate=24000');
                    }
                });
                if (mySeq !== liveDialogPlaySeq || player.isStopped()) return;
                const data = (resp && resp.data) || {};
                if (!resp || !resp.ok) {
                    player.stop();
                    _toast(data.message || '配音失败');
                    return;
                }
                applyMeta(data);
                if (!resp.streamed && data.audioBase64) {
                    player.pushChunk(data.audioBase64, data.mimeType || 'audio/wav');
                }
                player.markStreamDone();
                if (!player.hasStarted() && !player.isStopped() && !resp.streamed && !data.audioBase64) {
                    player.stop();
                    _toast('配音未返回有效音频');
                }
            } catch (err) {
                if (mySeq === liveDialogPlaySeq && !(err && err.name === 'AbortError')) {
                    player.stop();
                    _toast('配音异常');
                }
            } finally {
                if (mySeq === liveDialogPlaySeq) {
                    if (liveDialogPlayAbort === abortCtrl) liveDialogPlayAbort = null;
                    if (liveDialogLoadingIdx === idx && !player.hasStarted()) {
                        liveDialogLoadingIdx = -1;
                        _syncLiveTurnPlayButtonsUI();
                    }
                }
            }
            return;
        }

        try {
            const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                task: 'tts',
                ttsMode: 'live_voiceover',
                thinkingLevel: 'minimal',
                preferredModel: liveDialogPreferredTtsModel || undefined,
                skipModels: _getActiveSkipTtsModels(),
                text: turn.text.slice(0, 780),
                voiceName: liveDialogVoice,
                username: auth.username,
                passwordHash: auth.passwordHash,
                requestId: _makeRequestId('live_tts')
            }, { signal: abortCtrl.signal });
            if (mySeq !== liveDialogPlaySeq) return;
            const data = (resp && resp.data) || {};
            if (!resp || !resp.ok || data.status !== 'ok' || !data.audioBase64) {
                liveDialogLoadingIdx = -1;
                _syncLiveTurnPlayButtonsUI();
                _toast(data.message || '配音失败');
                return;
            }
            if (Array.isArray(data.skippedModels)) _recordSkippedTtsModels(data.skippedModels);
            if (data.tier === 'free' && data.model) liveDialogPreferredTtsModel = String(data.model);
            turn.audioCache = { base64: data.audioBase64, mimeType: data.mimeType || 'audio/wav' };
            turn.ttsModelLabel = data.displayModel || 'Gemini 3.8 Flash-Lite TTS';
            const costNum = Number(data.cost) || 0;
            if (costNum > 0) {
                _updateCoinBalance(data, -costNum, `实时配音（${turn.ttsModelLabel}）`);
                if (data.paidFallback) _toast(`已切 ${turn.ttsModelLabel} 付费层 · ${costNum} 词币`);
            }
            liveDialogLoadingIdx = -1;
            liveDialogPlayingIdx = idx;
            _syncLiveTurnPlayButtonsUI();
            window.AiLiveAudio.playAudioBase64(turn.audioCache.base64, turn.audioCache.mimeType, {
                onEnd: () => { if (mySeq === liveDialogPlaySeq) { liveDialogPlayingIdx = -1; _syncLiveTurnPlayButtonsUI(); } },
                onError: () => { if (mySeq === liveDialogPlaySeq) { liveDialogPlayingIdx = -1; _syncLiveTurnPlayButtonsUI(); } }
            });
        } catch (err) {
            if (mySeq === liveDialogPlaySeq && !(err && err.name === 'AbortError')) {
                liveDialogLoadingIdx = -1;
                _syncLiveTurnPlayButtonsUI();
                _toast('配音异常');
            }
        } finally {
            if (liveDialogPlayAbort === abortCtrl) liveDialogPlayAbort = null;
        }
    }

    async function toggleLiveDialogSession() {
        if (!window.AiLiveAudio) return;
        const mDef = _getLiveDialogModelDef();
        if (liveDialogStatus === 'connected' || liveDialogStatus === 'connecting') {
            _commitPendingLiveDialogTurns(mDef);
            if (liveDialogTtsPipeline) { liveDialogTtsPipeline.dispose(); liveDialogTtsPipeline = null; }
            if (liveDialogSession) { liveDialogSession.disconnect(); liveDialogSession = null; }
            liveDialogTtsSpeaking = false;
            liveDialogStatus = 'idle';
            liveDialogMuted = false;
            renderStage();
            return;
        }
        const auth = _getAuthInfo();
        if (!mDef.free) {
            if (!auth.isLoggedIn) { _toast(`请先登录以使用 ${mDef.label}`); return; }
            if (!auth.authorized) { _toast(`${mDef.label} 仅限已授权账号`); return; }
        }
        openPopover = null;
        liveDialogStatus = 'connecting';
        liveDialogCurrUser = '';
        liveDialogCurrAssistant = '';
        liveDialogCurrThought = '';
        liveDialogLastTtsModel = '';
        liveDialogPaidFallbackNotified = false;
        renderStage();

        // 若开启「免费层优先配音」，启动分句流水线预取 + AudioContext 无缝接续队列，结合客户端模型粘性缓存消除跨实例试错延迟
        if (liveDialogUseTtsVoiceover && typeof window.AiLiveAudio.createTtsPipeline === 'function') {
            if (liveDialogTtsPipeline) { try { liveDialogTtsPipeline.dispose(); } catch (e) { } }
            liveDialogTtsPipeline = window.AiLiveAudio.createTtsPipeline({
                fetchChunkAudio: async (chunkText, signal) => {
                    const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                        task: 'tts',
                        ttsMode: 'live_voiceover',
                        isStreamChunk: true,
                        preferredModel: liveDialogPreferredTtsModel || undefined,
                        skipModels: _getActiveSkipTtsModels(),
                        text: chunkText.slice(0, 220),
                        voiceName: liveDialogVoice,
                        username: auth.username,
                        passwordHash: auth.passwordHash,
                        requestId: _makeRequestId('live_tts')
                    }, { signal });
                    const data = (resp && resp.data) || {};
                    if (Array.isArray(data.skippedModels)) {
                        _recordSkippedTtsModels(data.skippedModels);
                    }
                    if (!resp || !resp.ok || data.status !== 'ok' || !data.audioBase64) {
                        return null;
                    }
                    if (data.tier === 'free' && data.model) {
                        liveDialogPreferredTtsModel = String(data.model);
                    }
                    return data;
                },
                onChunkMeta: (data) => {
                    liveDialogLastTtsModel = data.displayModel || 'Gemini 3.8 Flash-Lite TTS';
                    const costNum = Number(data.cost) || 0;
                    if (costNum > 0) {
                        _updateCoinBalance(data, -costNum, `实时配音（${liveDialogLastTtsModel}）`);
                        if (data.paidFallback && !liveDialogPaidFallbackNotified) {
                            liveDialogPaidFallbackNotified = true;
                            _toast(`免费层配音已满，已自动切 ${liveDialogLastTtsModel} 付费层`);
                        }
                    }
                },
                onSpeakingChange: (isSpk) => {
                    liveDialogTtsSpeaking = Boolean(isSpk);
                    const orb = document.getElementById('hub-ai-live-orb');
                    if (orb && liveDialogStatus === 'connected') {
                        orb.classList.toggle('is-speaking', liveDialogTtsSpeaking);
                        orb.classList.toggle('is-listening', !liveDialogTtsSpeaking && !liveDialogMuted);
                    }
                }
            });
            // 在用户点击手势内提前预热 AudioContext，消除首句播放解锁延迟
            if (typeof liveDialogTtsPipeline.warmUp === 'function') {
                liveDialogTtsPipeline.warmUp();
            }
        }

        try {
            let receivedOutputTranscript = false;
            let flushedForGeneration = false;
            const sess = window.AiLiveAudio.createLiveSession({
                suppressNativeAudio: Boolean(liveDialogUseTtsVoiceover),
                onStatus: (st) => {
                    if (st === 'connected') { liveDialogStatus = 'connected'; renderStage(); }
                },
                onMeta: (meta) => {
                    const costNum = Number(meta.cost) || 0;
                    if (costNum > 0) {
                        _updateCoinBalance(meta, -costNum, `实时对话（${meta.displayModel || mDef.label}）`);
                        if (meta.paidFallback) _toast(`已切付费层 · ${costNum} 词币`);
                    }
                },
                onInterrupted: () => {
                    flushedForGeneration = false;
                    if (liveDialogTtsPipeline) liveDialogTtsPipeline.cancel();
                },
                onNativeSpeakingChange: (isSpk) => {
                    if (liveDialogUseTtsVoiceover) return;
                    liveDialogTtsSpeaking = Boolean(isSpk);
                    const orb = document.getElementById('hub-ai-live-orb');
                    if (orb && liveDialogStatus === 'connected') {
                        orb.classList.toggle('is-speaking', liveDialogTtsSpeaking);
                        orb.classList.toggle('is-listening', !liveDialogTtsSpeaking && !liveDialogMuted);
                    }
                },
                onInputTranscript: (chunk) => {
                    liveDialogCurrUser += chunk;
                    if (!liveDialogShowTranscript) {
                        const cap = document.querySelector('#hub-ai-studio-stage .hub-ai-live-caption');
                        if (cap && !liveDialogCurrAssistant.trim()) {
                            cap.classList.remove('is-state');
                            cap.textContent = liveDialogCurrUser.trim() || '正在聆听';
                            return;
                        }
                    } else if (_patchLiveDialogTranscriptDom('user')) {
                        return;
                    }
                    renderStage();
                },
                onOutputTranscript: (chunk) => {
                    receivedOutputTranscript = true;
                    flushedForGeneration = false;
                    liveDialogCurrAssistant += chunk;
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline) {
                        liveDialogTtsPipeline.pushTextDelta(chunk);
                    }
                    if (!liveDialogShowTranscript) {
                        const cap = document.querySelector('#hub-ai-studio-stage .hub-ai-live-caption');
                        const orb = document.getElementById('hub-ai-live-orb');
                        if (cap) {
                            cap.classList.remove('is-state');
                            cap.textContent = liveDialogCurrAssistant.trim();
                            if (orb) {
                                orb.classList.remove('is-listening', 'is-thinking');
                                orb.classList.add('is-speaking');
                            }
                            return;
                        }
                    } else if (_patchLiveDialogTranscriptDom('assistant')) {
                        return;
                    }
                    renderStage();
                },
                onTextDelta: (chunk) => {
                    if (receivedOutputTranscript) return;
                    flushedForGeneration = false;
                    liveDialogCurrAssistant += chunk;
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline) {
                        liveDialogTtsPipeline.pushTextDelta(chunk);
                    }
                    if (!liveDialogShowTranscript) {
                        const cap = document.querySelector('#hub-ai-studio-stage .hub-ai-live-caption');
                        if (cap) {
                            cap.classList.remove('is-state');
                            cap.textContent = liveDialogCurrAssistant.trim();
                            return;
                        }
                    } else if (_patchLiveDialogTranscriptDom('assistant')) {
                        return;
                    }
                    renderStage();
                },
                onThoughtDelta: (chunk) => {
                    liveDialogCurrThought += chunk;
                    if (!liveDialogShowTranscript) {
                        const cap = document.querySelector('#hub-ai-studio-stage .hub-ai-live-caption');
                        const orb = document.getElementById('hub-ai-live-orb');
                        if (cap && !liveDialogCurrAssistant.trim()) {
                            cap.classList.add('is-state');
                            cap.textContent = '正在思考...';
                            if (orb) {
                                orb.classList.remove('is-listening');
                                orb.classList.add('is-thinking');
                            }
                            return;
                        }
                    } else if (_patchLiveDialogTranscriptDom('thought')) {
                        return;
                    }
                    renderStage();
                },
                onGenerationComplete: () => {
                    // 模型生成完成即刻 flush 尾句配音，无需苦等 turnComplete，尾句提前 1-3 秒开播
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline && !flushedForGeneration) {
                        flushedForGeneration = true;
                        liveDialogTtsPipeline.flush();
                    }
                },
                onTurnComplete: () => {
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline && !flushedForGeneration) {
                        liveDialogTtsPipeline.flush();
                    }
                    flushedForGeneration = false;
                    receivedOutputTranscript = false;
                    _commitPendingLiveDialogTurns(mDef);
                    if (liveDialogShowTranscript) {
                        renderStage();
                    }
                },
                onLevel: (lvl) => _updateLevelMeter('hub-ai-livedialog-wave', lvl),
                onError: (err) => _toast((err && err.message) || '连接中断'),
                onClose: () => {
                    if (liveDialogSession === sess) {
                        _commitPendingLiveDialogTurns(mDef);
                        if (liveDialogTtsPipeline) { try { liveDialogTtsPipeline.dispose(); } catch (e) { } liveDialogTtsPipeline = null; }
                        liveDialogTtsSpeaking = false;
                        liveDialogSession = null;
                        liveDialogStatus = 'idle';
                        liveDialogMuted = false;
                        renderStage();
                    }
                }
            });
            liveDialogSession = sess;
            await sess.connect({
                model: mDef.value,
                thinkingLevel: mDef.supportsThinkingLevel ? liveDialogThinkingLevel : 'minimal',
                voiceName: liveDialogVoice,
                useTtsVoiceover: Boolean(liveDialogUseTtsVoiceover),
                username: auth.username,
                passwordHash: auth.passwordHash,
                requestId: _makeRequestId('live_dlg')
            });
        } catch (err) {
            if (liveDialogTtsPipeline) { try { liveDialogTtsPipeline.dispose(); } catch (e) { } liveDialogTtsPipeline = null; }
            if (liveDialogSession) { try { liveDialogSession.disconnect(); } catch (e) { } liveDialogSession = null; }
            liveDialogTtsSpeaking = false;
            liveDialogStatus = 'idle';
            renderStage();
            _toast((err && err.message) || '启动失败');
        }
    }

    function sendTextToActiveLiveDialog(text) {
        const clean = String(text || '').trim();
        if (!clean) return false;
        if (activeStage === 'live_dialog' && liveDialogSession && liveDialogSession.isConnected()) {
            liveDialogTurns.push({ role: 'user', text: clean, ts: Date.now() });
            _persistLiveDialogHistory();
            liveDialogSession.sendTextTurn(clean);
            renderStage();
            return true;
        }
        return false;
    }

    function loadDictateHistorySession(session) {
        if (!session) return;
        stopAllSessions();
        openPopover = null;
        dictateSessionId = session.id || null;
        if (session.lastModel && DICTATE_MODELS.some(m => m.value === session.lastModel)) {
            dictateModel = session.lastModel;
        }
        if (session.dictateLang && ['auto', 'zh', 'en'].includes(session.dictateLang)) {
            dictateLang = session.dictateLang;
        }
        let restoredText = typeof session.dictateDraft === 'string' ? session.dictateDraft : '';
        if (!restoredText && Array.isArray(session.messages) && session.messages.length > 0) {
            restoredText = session.messages.map(m => String((m && m.content) || '').trim()).filter(Boolean).join('\n');
        }
        dictateDraft = restoredText;
        dictateUndoStack = [];
        dictateLiveInterim = '';
        dictateLiveStatusText = '';
        dictateLastBadge = '';
        activeStage = 'dictate';
        renderStage();
    }

    function loadLiveDialogHistorySession(session) {
        if (!session) return;
        stopAllSessions();
        openPopover = null;
        liveDialogSessionId = session.id || null;
        if (session.lastModel && LIVE_DIALOG_MODELS.some(m => m.value === session.lastModel)) {
            liveDialogModel = session.lastModel;
        }
        if (session.liveVoice && LIVE_VOICES.some(v => v.value === session.liveVoice)) {
            liveDialogVoice = session.liveVoice;
        }
        if (session.liveThinkingLevel && LIVE_THINKING_LEVELS.some(lv => lv.value === session.liveThinkingLevel)) {
            liveDialogThinkingLevel = session.liveThinkingLevel;
        }
        const msgs = Array.isArray(session.messages) ? session.messages : [];
        liveDialogTurns = msgs
            .filter(m => m && (m.content || m.reasoning))
            .map(m => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                text: String(m.content || '').trim(),
                thought: m.reasoning ? String(m.reasoning) : undefined,
                model: m.model || liveDialogModel,
                modelLabel: m.modelLabel || _getLiveDialogModelDef(m.model || liveDialogModel).label,
                ttsModelLabel: m.ttsModelLabel || undefined,
                ts: m.ts || Date.now()
            }));
        liveDialogCurrUser = '';
        liveDialogCurrAssistant = '';
        liveDialogCurrThought = '';
        liveDialogPlayingIdx = -1;
        // 从历史打开实时对话时默认展开字幕视图，方便直接浏览完整记录（仍可随时切回光球或继续通话）
        liveDialogShowTranscript = liveDialogTurns.length > 0;
        activeStage = 'live_dialog';
        renderStage();
    }

    function startFreshSession(mode) {
        if (mode === 'dictate') {
            if (dictateSaveTimer) { clearTimeout(dictateSaveTimer); dictateSaveTimer = 0; }
            dictateSessionId = null;
            dictateDraft = '';
            dictateUndoStack = [];
            dictateLiveInterim = '';
            dictateLiveStatusText = '';
            dictateLastBadge = '';
        } else if (mode === 'live_dialog') {
            _stopLiveTurnVoiceover();
            liveDialogSessionId = null;
            liveDialogTurns = [];
            liveDialogCurrUser = '';
            liveDialogCurrAssistant = '';
            liveDialogCurrThought = '';
            liveDialogShowTranscript = false;
        }
    }

    function onSessionDeleted(sessionId) {
        if (!sessionId) return;
        if (dictateSessionId === sessionId) {
            dictateSessionId = null;
            if (activeStage === 'dictate') {
                dictateDraft = '';
                dictateUndoStack = [];
                renderStage();
            }
        }
        if (liveDialogSessionId === sessionId) {
            liveDialogSessionId = null;
            if (activeStage === 'live_dialog') {
                liveDialogTurns = [];
                liveDialogShowTranscript = false;
                renderStage();
            }
        }
    }

    window.HubAiStudio = {
        DICTATE_MODELS,
        LIVE_DIALOG_MODELS,
        LIVE_TRANSLATE_MODELS,
        syncStage,
        renderStage,
        stopAllSessions,
        togglePopover,
        selectModel,
        exitStudio,
        loadDictateHistorySession,
        loadLiveDialogHistorySession,
        startFreshSession,
        onSessionDeleted,
        setDictateLang,
        toggleSmartDictation,
        toggleVoiceEditing,
        onDictateDraftInput,
        undoDictate,
        clearDictate,
        copyDictate,
        sendDictateTo,
        handleDictateFileUpload,
        toggleDictateCapture,
        setLiveTrVoice,
        toggleLiveTrMute,
        clearLiveTrTranscripts,
        copyLiveTrTranscripts,
        toggleLiveTranslateSession,
        toggleLiveTranscript,
        setLiveDialogVoice,
        setLiveDialogThinkingLevel,
        setLiveTtsVoiceover,
        toggleLiveTtsVoiceover,
        toggleLiveDialogMute,
        clearLiveDialogTurns,
        playLiveTurnVoiceover,
        toggleLiveDialogSession,
        sendTextToActiveLiveDialog
    };

    if (typeof window !== 'undefined' && window.__pendingHubAiStudioSession) {
        const pending = window.__pendingHubAiStudioSession;
        window.__pendingHubAiStudioSession = null;
        if (pending.mode === 'dictate' && pending.session) {
            loadDictateHistorySession(pending.session);
        } else if (pending.mode === 'live_dialog' && pending.session) {
            loadLiveDialogHistorySession(pending.session);
        }
    }
})();
