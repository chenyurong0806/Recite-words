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
    const SVG_TRANSCRIPT_OFF = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><line x1="7.5" y1="10" x2="16.5" y2="10"/><line x1="7.5" y1="14" x2="12" y2="14"/><line x1="4" y1="4" x2="20" y2="20"/></svg>';
    const SVG_ORB = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>';
    const SVG_HAND_STOP = '<svg class="hub-ai-studio-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-7.2-4.5L3.3 14.2a2 2 0 0 1 2.9-2.6L6 12"/></svg>';

    const DICTATE_MODELS = [
        { value: 'gemini-transcribe-1', label: 'Gemini Transcribe 1', free: true, isGoogleFreeFirst: true, kind: 'batch', coins: 2, desc: '语音转写' },
        { value: 'gemini-3.5-transcribe', label: 'Gemini 3.5 Transcribe', free: false, isGoogleFreeFirst: true, kind: 'smart', coins: 3, supportsSmartDictation: true, supportsVoiceEditing: true, desc: '智能润色 · 语音编辑' },
        { value: 'gemini-transcribe-live-1', label: 'Gemini Transcribe Live 1', free: true, isGoogleFreeFirst: true, kind: 'live', coins: 3, desc: '边说边出稿' }
    ];

    const LIVE_DIALOG_MODELS = [
        { value: 'gemini-4-live', label: 'Gemini 4 Live', free: true, isGoogleFreeFirst: true, coins: 6, supportsThinkingLevel: true, allowsMinimalThinking: true, desc: '实时语音对话' },
        { value: 'gemini-3.8-live-extended-thinking', label: 'Gemini 3.8 Live Extended Thinking', free: true, isGoogleFreeFirst: true, coins: 8, supportsThinkingLevel: true, allowsMinimalThinking: false, desc: '复杂推理' },
        { value: 'gemini-2.5-flash-native-audio-preview-12-2025', label: 'Gemini 2.5 Flash Native Audio Dialog', free: false, isGoogleFreeFirst: true, coins: 8, supportsThinkingLevel: false, allowsMinimalThinking: false, desc: '原生音频对话' }
    ];

    const LIVE_TRANSLATE_MODELS = [
        { value: 'gemini-4-live-translate', label: 'Gemini 4 Live Translate', free: true, isGoogleFreeFirst: true, coins: 5, desc: '实时语音译语音' },
        { value: 'gemini-3.5-live-translate-preview', label: 'Gemini 3.5 Live Translate', free: false, isGoogleFreeFirst: true, coins: 5, desc: '实时语音译语音' }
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
        { value: 'Charon', label: '低沉男声' },
        { value: 'Fenrir', label: '浑厚男声' },
        { value: 'Zephyr', label: '明快女声' }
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
    let dictateStatus = 'idle'; // 'idle' | 'recording' | 'processing' | 'live' | 'finishing'
    let dictateLastBadge = '';
    let dictateRecorder = null;
    let dictateLiveSession = null;
    let dictateSessionId = null;
    let dictateSaveTimer = 0;
    let dictateStopSettleTimer = 0;
    let dictateStopMaxTimer = 0;
    let dictateSegmentIdleTimer = 0;

    function _clearDictateLiveTimers() {
        if (dictateStopSettleTimer) { clearTimeout(dictateStopSettleTimer); dictateStopSettleTimer = 0; }
        if (dictateStopMaxTimer) { clearTimeout(dictateStopMaxTimer); dictateStopMaxTimer = 0; }
        if (dictateSegmentIdleTimer) { clearTimeout(dictateSegmentIdleTimer); dictateSegmentIdleTimer = 0; }
    }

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
    try {
        const savedLiveLv = localStorage.getItem('vocab_hub_ai_live_thinking_level');
        if (savedLiveLv && LIVE_THINKING_LEVELS.some(v => v.value === savedLiveLv)) {
            liveDialogThinkingLevel = savedLiveLv;
        }
    } catch (e) { }
    let liveDialogVoice = 'Kore';
    let liveDialogUseTtsVoiceover = true;
    let liveDialogAllowInterrupt = false;
    try {
        liveDialogAllowInterrupt = localStorage.getItem('vocab_hub_ai_live_allow_interrupt') === 'true';
    } catch (e) { }
    let liveDialogLastPlaybackEndedAt = 0;
    let liveDialogLastAssistantText = '';
    let liveDialogShowTranscript = false;
    let liveDialogStatus = 'idle'; // 'idle' | 'connecting' | 'reconnecting' | 'connected'
    let liveDialogMuted = false;
    let liveDialogSession = null;
    let liveDialogTtsPipeline = null;
    let liveDialogTtsSpeaking = false;
    let liveDialogTtsLoading = false;
    let liveDialogSyncedCaption = '';
    let liveDialogSyncedTranscript = '';
    let liveDialogPendingCommit = false;
    let liveOrbFlipAnim = null;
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

    function _commitPendingLiveDialogTurns(mDef, audioCache = null) {
        let changed = false;
        if (liveDialogCurrUser.trim()) {
            liveDialogTurns.push({ role: 'user', text: liveDialogCurrUser.trim(), ts: Date.now() });
            liveDialogCurrUser = '';
            changed = true;
        }
        const hasAudioCache = Boolean(audioCache && audioCache.base64);
        if (liveDialogCurrAssistant.trim() || liveDialogCurrThought.trim() || hasAudioCache) {
            liveDialogTurns.push({
                role: 'assistant',
                text: liveDialogCurrAssistant.trim(),
                thought: liveDialogCurrThought.trim() || undefined,
                model: mDef.value,
                modelLabel: mDef.label,
                ttsModelLabel: liveDialogUseTtsVoiceover ? (liveDialogLastTtsModel || undefined) : undefined,
                audioCache: hasAudioCache ? audioCache : undefined,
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
            if (typeof window !== 'undefined' && typeof window.getSavedCloudPasswordHash === 'function') {
                passwordHash = window.getSavedCloudPasswordHash(username) || '';
            }
            if (!passwordHash) {
                try {
                    const raw = (typeof SafeStorage !== 'undefined' && SafeStorage.getItem)
                        ? (SafeStorage.getItem('vocab_device_accounts') || localStorage.getItem('vocab_device_accounts'))
                        : localStorage.getItem('vocab_device_accounts');
                    const list = raw ? JSON.parse(raw) : [];
                    if (Array.isArray(list)) {
                        const hit = list.find(a => a && a.username === username && a.type !== 'bilibili' && a.hashedPassword);
                        if (hit && hit.hashedPassword) passwordHash = String(hit.hashedPassword).trim();
                    }
                } catch (e) { }
            }
        }
        const authorized = typeof window.isUserAuthorizedForAiTranslate === 'function' && window.isUserAuthorizedForAiTranslate();
        return { isLoggedIn, username, passwordHash, authorized };
    }

    function _handleMaybeReauthError(dataOrErr) {
        const code = String((dataOrErr && (dataOrErr.status || dataOrErr.code)) || '');
        const msg = String((dataOrErr && dataOrErr.message) || '');
        if (code === 'reauth_required' || msg.includes('登录身份已过期')) {
            _toast(msg || '登录身份已过期或未验证，请重新登录云端账号后再试');
            if (typeof window !== 'undefined' && typeof window.promptHubAiCloudReauth === 'function') {
                setTimeout(() => { window.promptHubAiCloudReauth(); }, 350);
            }
            return true;
        }
        return false;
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
    let _smoothedOrbLevel = 0;
    let _smoothedWaveLevel = 0;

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
            _smoothedOrbLevel = _smoothedOrbLevel * 0.72 + lv * 0.28;
            _smoothedWaveLevel = _smoothedWaveLevel * 0.8 + lv * 0.2;
            const el = _pendingLevelContainer ? document.getElementById(_pendingLevelContainer) : null;
            if (el) {
                const bars = el.querySelectorAll('.hub-ai-live-bar');
                const mult = [0.18, 0.56, 1.0, 0.88, 0.5, 0.16];
                const isLiveCssDriven = el.classList.contains('is-theme-live') && (el.classList.contains('is-speaking') || el.classList.contains('is-thinking') || el.classList.contains('is-connecting') || el.classList.contains('is-muted'));
                if (!isLiveCssDriven) {
                    const effective = _smoothedWaveLevel < 0.035 ? 0 : _smoothedWaveLevel;
                    const now = performance.now();
                    for (let i = 0; i < bars.length; i++) {
                        const phase = 0.9 + 0.12 * Math.sin(now * 0.0038 + i * 1.05);
                        const barLvl = effective === 0 ? 0 : Math.min(1, effective * mult[i % mult.length] * phase);
                        bars[i].style.setProperty('--bar-lvl', barLvl.toFixed(2));
                    }
                }
            }
            // 柔和低通滤波驱动球体极轻微响应（仅修改 CSS 变量，避免高频震动）
            const orb = document.getElementById('hub-ai-live-orb');
            if (orb) {
                orb.style.setProperty('--orb-level', (_smoothedOrbLevel < 0.03 ? 0 : _smoothedOrbLevel).toFixed(3));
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

    function _renderLiveMd(text) {
        const raw = String(text || '');
        if (!raw) return '';
        if (typeof window.renderHubAiSafeMarkdown === 'function') {
            return window.renderHubAiSafeMarkdown(raw);
        }
        return _esc(raw).replace(/\n/g, '<br>');
    }

    function _patchLiveDialogTranscriptDom(kind) {
        const listEl = document.getElementById('hub-ai-live-dialog-list');
        if (!listEl) return false;
        const mDef = _getLiveDialogModelDef();

        const emptyHint = listEl.querySelector(':scope > .hub-ai-live-caption.is-state');
        if (emptyHint) emptyHint.remove();

        if (kind === 'user') {
            let entryEl = listEl.querySelector('.hub-ai-msg.is-user.is-streaming');
            if (!entryEl) {
                entryEl = document.createElement('div');
                entryEl.className = 'hub-ai-msg is-user is-streaming';
                const bubble = document.createElement('div');
                bubble.className = 'hub-ai-msg-bubble';
                entryEl.appendChild(bubble);
                listEl.appendChild(entryEl);
            }
            const bubbleEl = entryEl.querySelector('.hub-ai-msg-bubble');
            if (bubbleEl) bubbleEl.textContent = liveDialogCurrUser;
            _scrollLiveListToBottomIfNear(listEl);
            return true;
        }
        if (kind === 'assistant') {
            // 若用户流式字幕仍挂在前面，冻结其 streaming 态以便新助手气泡顺序衔接
            const prevUserEl = listEl.querySelector('.hub-ai-msg.is-user.is-streaming');
            if (prevUserEl && liveDialogCurrUser.trim()) {
                prevUserEl.classList.remove('is-streaming');
            }
            let entryEl = listEl.querySelector('.hub-ai-msg.is-assistant.is-streaming');
            if (!entryEl) {
                entryEl = document.createElement('div');
                entryEl.className = 'hub-ai-msg is-assistant is-streaming';
                entryEl.innerHTML = `<div class="hub-ai-msg-meta"><span class="smart-tr-source-badge is-ai">${_esc(mDef.label)}</span></div><div class="hub-ai-msg-bubble"><div class="hub-ai-answer-body"></div></div>`;
                listEl.appendChild(entryEl);
            }
            const displayText = liveDialogUseTtsVoiceover
                ? (liveDialogSyncedTranscript || (liveDialogTtsLoading ? '正在加载语音...' : ''))
                : liveDialogCurrAssistant;
            const detEl = entryEl.querySelector('.hub-ai-thinking-details');
            if (detEl && displayText && (!liveDialogUseTtsVoiceover || liveDialogSyncedTranscript)) {
                const lblEl = detEl.querySelector('.hub-ai-thinking-label');
                if (lblEl && lblEl.textContent !== '思考过程') lblEl.textContent = '思考过程';
                if (detEl.open) detEl.open = false;
            }
            const bodyEl = entryEl.querySelector('.hub-ai-answer-body');
            if (bodyEl) {
                bodyEl.innerHTML = _renderLiveMd(displayText);
            }
            const orb = document.getElementById('hub-ai-live-orb');
            if (orb) {
                if (liveDialogUseTtsVoiceover && !liveDialogTtsSpeaking && liveDialogTtsLoading) {
                    orb.classList.remove('is-listening', 'is-speaking');
                    orb.classList.add('is-thinking');
                } else if (!liveDialogUseTtsVoiceover || liveDialogTtsSpeaking) {
                    orb.classList.remove('is-listening', 'is-thinking');
                    orb.classList.add('is-speaking');
                }
            }
            _scrollLiveListToBottomIfNear(listEl);
            return true;
        }
        if (kind === 'thought') {
            let entryEl = listEl.querySelector('.hub-ai-msg.is-assistant.is-streaming');
            if (!entryEl) {
                entryEl = document.createElement('div');
                entryEl.className = 'hub-ai-msg is-assistant is-streaming';
                entryEl.innerHTML = `<div class="hub-ai-msg-meta"><span class="smart-tr-source-badge is-ai">${_esc(mDef.label)}</span></div><div class="hub-ai-msg-bubble"><details class="hub-ai-thinking-details" open><summary class="hub-ai-thinking-summary"><span class="material-symbols-rounded hub-ai-thinking-icon" aria-hidden="true">lightbulb</span><span class="hub-ai-thinking-label">正在思考...</span><span class="material-symbols-rounded hub-ai-thinking-chevron" aria-hidden="true">expand_more</span></summary><div class="hub-ai-thinking-content"></div></details><div class="hub-ai-answer-body"></div></div>`;
                listEl.appendChild(entryEl);
            }
            const bubbleEl = entryEl.querySelector('.hub-ai-msg-bubble');
            let thoughtEl = entryEl.querySelector('.hub-ai-thinking-content');
            if (!thoughtEl && bubbleEl) {
                const det = document.createElement('details');
                det.className = 'hub-ai-thinking-details';
                det.open = true;
                det.innerHTML = '<summary class="hub-ai-thinking-summary"><span class="material-symbols-rounded hub-ai-thinking-icon" aria-hidden="true">lightbulb</span><span class="hub-ai-thinking-label">正在思考...</span><span class="material-symbols-rounded hub-ai-thinking-chevron" aria-hidden="true">expand_more</span></summary><div class="hub-ai-thinking-content"></div>';
                const bodyEl = bubbleEl.querySelector('.hub-ai-answer-body');
                bubbleEl.insertBefore(det, bodyEl || null);
                thoughtEl = det.querySelector('.hub-ai-thinking-content');
            }
            if (thoughtEl) thoughtEl.innerHTML = _renderLiveMd(liveDialogCurrThought);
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

    const DICTATE_TTS_KEY = 'studio:dictate:draft';

    function _canReadDictateDraft(text) {
        const s = String(text || '').trim();
        if (!s) return false;
        if (typeof window.canReadHubAiShortText === 'function') {
            return Boolean(window.canReadHubAiShortText(s));
        }
        return s.length > 0;
    }

    function _getDictateTtsState() {
        if (typeof window.getHubAiShortTtsState === 'function') {
            return window.getHubAiShortTtsState(DICTATE_TTS_KEY);
        }
        return { playing: false, loading: false };
    }

    function _stopDictateTtsIfActive() {
        const st = _getDictateTtsState();
        if ((st.playing || st.loading) && typeof window.stopHubAiShortTts === 'function') {
            window.stopHubAiShortTts();
        }
    }

    function _syncDictateTtsButtonUI() {
        const btn = document.getElementById('btn-hub-ai-dictate-tts');
        if (!btn) return;
        const canRead = _canReadDictateDraft(dictateDraft);
        btn.hidden = !canRead;
        const st = _getDictateTtsState();
        const isLoading = Boolean(st.loading);
        const isPlaying = Boolean(st.playing);
        btn.classList.toggle('is-playing', isPlaying || isLoading);
        btn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
        const label = isLoading ? '点击取消加载' : (isPlaying ? '停止朗读' : '朗读');
        btn.title = label;
        btn.setAttribute('aria-label', isLoading ? '取消加载' : (isPlaying ? '停止朗读' : '朗读听写内容'));
        const icon = btn.querySelector('.material-symbols-rounded');
        if (icon) {
            icon.classList.toggle('smart-tr-spin', isLoading);
            icon.textContent = isLoading ? 'sync' : (isPlaying ? 'stop' : 'volume_up');
        }
    }

    async function playDictateDraftAloud() {
        if (!_canReadDictateDraft(dictateDraft)) return;
        if (typeof window.playHubAiShortTextTts !== 'function') {
            _toast('语音播放引擎未就绪');
            return;
        }
        await window.playHubAiShortTextTts({
            key: DICTATE_TTS_KEY,
            text: dictateDraft,
            onUiUpdate: _syncDictateTtsButtonUI
        });
    }

    function stopAllSessions() {
        _stopDictateTtsIfActive();
        _clearDictateLiveTimers();
        if (dictateRecorder) {
            try { dictateRecorder.cancel(); } catch (e) { }
            dictateRecorder = null;
        }
        if (dictateLiveInterim.trim()) {
            _syncDraftFromTextarea();
            dictateDraft = _appendDictateSegment(dictateDraft, dictateLiveInterim);
            _persistDictateHistory({ immediate: true });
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
        liveDialogTtsLoading = false;
        liveDialogSyncedCaption = '';
        liveDialogSyncedTranscript = '';
        liveDialogPendingCommit = false;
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

    function _renderVoiceWaveHtml(id, extraClass = '') {
        return `
            <div class="hub-ai-live-wave ${extraClass}" id="${id}" aria-hidden="true">
                <span class="hub-ai-live-bar is-dot"></span>
                <span class="hub-ai-live-bar"></span>
                <span class="hub-ai-live-bar"></span>
                <span class="hub-ai-live-bar"></span>
                <span class="hub-ai-live-bar"></span>
                <span class="hub-ai-live-bar is-dot"></span>
            </div>
        `;
    }

    function _renderLiquidOrbHtml(stateClass, extraClass = '') {
        return `
            <div id="hub-ai-live-orb" class="hub-ai-live-orb ${extraClass} ${stateClass}" aria-hidden="true">
                <span class="hub-ai-live-orb-wave is-1"></span>
                <span class="hub-ai-live-orb-wave is-2"></span>
                <span class="hub-ai-live-orb-blob is-a"></span>
                <span class="hub-ai-live-orb-blob is-b"></span>
                <span class="hub-ai-live-orb-canvas"></span>
            </div>
        `;
    }

    function _getEffectiveLiveThinkingLevel(mDef = _getLiveDialogModelDef(), lv = liveDialogThinkingLevel) {
        if (!mDef || !mDef.supportsThinkingLevel) return '';
        const allowed = mDef.allowsMinimalThinking === false
            ? LIVE_THINKING_LEVELS.filter(item => item.value !== 'minimal')
            : LIVE_THINKING_LEVELS;
        if (allowed.some(item => item.value === lv)) return lv;
        return mDef.allowsMinimalThinking === false ? 'low' : 'minimal';
    }

    function _getLiveSettingsSummaryText() {
        return _getVoiceLabel(liveDialogVoice);
    }

    function _getStudioModelRuntime(modelDef) {
        if (typeof window.getHubAiModelRuntimeState === 'function') {
            return window.getHubAiModelRuntimeState(modelDef);
        }
        return {
            tier: modelDef && (modelDef.free || modelDef.isGoogleFreeFirst) ? 'free' : 'paid',
            isFree: Boolean(modelDef && (modelDef.free || modelDef.isGoogleFreeFirst)),
            isDisabled: false,
            periodLabel: '峰时',
            isPeak: true
        };
    }

    function _renderModelDropdownHtml(mode, models, activeVal, disabled = false) {
        const auth = _getAuthInfo();
        const activeDef = models.find(m => m.value === activeVal) || models[0];
        const isOpen = openPopover === 'model' && !disabled;
        return `
            <div class="hub-ai-studio-dropdown is-model-dropdown ${isOpen ? 'is-open' : ''}">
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
                        const rt = _getStudioModelRuntime(m);
                        const isDisabledModel = Boolean(rt.isDisabled);
                        const needsLogin = !isDisabledModel && !rt.isFree && !auth.isLoggedIn;
                        const needsAuth = !isDisabledModel && !rt.isFree && auth.isLoggedIn && !auth.authorized;
                        const badge = isDisabledModel
                            ? '<span class="hub-ai-menu-meta-text is-disabled-hint">已达限额</span>'
                            : (rt.isFree
                                ? '<span class="hub-ai-menu-meta-text is-free">免费</span>'
                                : (needsLogin
                                    ? '<span class="hub-ai-menu-meta-text is-login-hint">请先登录</span>'
                                    : (needsAuth
                                        ? '<span class="hub-ai-menu-meta-text is-locked-hint">需授权</span>'
                                        : `<span class="hub-ai-menu-meta-text ${rt.isPeak ? 'is-peak' : 'is-offpeak'}">${_esc(rt.periodLabel)}</span>`)));
                        return `
                            <button
                                type="button"
                                class="hub-ai-menu-item ${selected ? 'is-selected' : ''} ${isDisabledModel ? 'is-model-disabled' : ''}"
                                role="menuitemradio"
                                aria-checked="${selected ? 'true' : 'false'}"
                                ${isDisabledModel ? 'aria-disabled="true"' : ''}
                                onclick="${isDisabledModel ? `showToast && showToast('${_esc(m.label)} 已达限额，暂不可用')` : `HubAiStudio.selectModel('${mode}', '${_esc(m.value)}', event)`}"
                            >
                                <span class="hub-ai-menu-item-main">
                                    <span class="hub-ai-menu-item-top">
                                        <span class="hub-ai-menu-item-title">${_esc(m.label)}</span>
                                        ${badge}
                                    </span>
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
        const isBusy = dictateStatus === 'processing' || dictateStatus === 'finishing';
        const isActive = dictateStatus === 'recording' || dictateStatus === 'live';
        const hasDraft = Boolean(dictateDraft.trim());
        const draftCharCount = Array.from(dictateDraft.trim()).length;

        const placeholder = isLiveModel
            ? '点击下方开始实时听写...'
            : (isSmartModel && dictateVoiceEditEnabled ? '说出修改指令，自动改写文稿...' : '点击下方开始听写，或直接输入草稿...');

        const primaryLabel = dictateStatus === 'finishing'
            ? '收尾中'
            : (dictateStatus === 'processing'
                ? '识别中'
                : (isActive
                    ? '停止'
                    : (isLiveModel
                        ? '实时听写'
                        : (isSmartModel && dictateVoiceEditEnabled && hasDraft ? '语音编辑' : '开始听写'))));

        const primaryIcon = isBusy
            ? '<span class="material-symbols-rounded smart-tr-spin" aria-hidden="true">sync</span>'
            : (isActive ? SVG_STOP : (isLiveModel ? SVG_WAVE : SVG_MIC));

        const subBarHtml = (isSmartModel || dictateLastBadge) ? `
            <div class="hub-ai-studio-subbar">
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
        ` : '';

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
                </div>
                <div class="hub-ai-studio-bar-right">
                    ${dictateUndoStack.length > 0 ? `
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.undoDictate()" title="撤销" aria-label="撤销">
                            <span class="material-symbols-rounded" aria-hidden="true">replay</span>
                        </button>
                    ` : ''}
                    <span id="hub-ai-dictate-draft-actions" class="hub-ai-dictate-draft-actions" ${hasDraft ? '' : 'hidden'}>
                        ${(() => {
                            const canRead = _canReadDictateDraft(dictateDraft);
                            const st = _getDictateTtsState();
                            const isLoading = Boolean(st.loading);
                            const isPlaying = Boolean(st.playing);
                            const iconName = isLoading ? 'sync' : (isPlaying ? 'stop' : 'volume_up');
                            const label = isLoading ? '点击取消加载' : (isPlaying ? '停止朗读' : '朗读');
                            return `<button type="button" id="btn-hub-ai-dictate-tts" class="hub-ai-icon-action-btn hub-ai-tts-btn ${isPlaying || isLoading ? 'is-playing' : ''}" ${canRead ? '' : 'hidden'} onclick="HubAiStudio.playDictateDraftAloud()" title="${label}" aria-label="${isLoading ? '取消加载' : (isPlaying ? '停止朗读' : '朗读听写内容')}" aria-pressed="${isPlaying ? 'true' : 'false'}"><span class="material-symbols-rounded ${isLoading ? 'smart-tr-spin' : ''}" aria-hidden="true">${iconName}</span></button>`;
                        })()}
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.copyDictate()" title="复制" aria-label="复制">
                            <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                        </button>
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.sendDictateTo('translate')" title="去翻译" aria-label="去翻译">
                            <span class="material-symbols-rounded" aria-hidden="true">translate</span>
                        </button>
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.clearDictate()" title="清空" aria-label="清空">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    </span>
                </div>
            </div>
            ${subBarHtml}

            <textarea
                id="hub-ai-dictate-textarea"
                class="hub-ai-dictate-canvas"
                placeholder="${placeholder}"
                aria-label="听写文稿"
                oninput="HubAiStudio.onDictateDraftInput(this.value)"
            >${_esc(dictateDraft)}</textarea>

            ${(dictateStatus === 'live' || dictateStatus === 'finishing' || dictateLiveInterim) ? `<div class="hub-ai-dictate-interim" id="hub-ai-dictate-interim"><span class="hub-ai-dictate-live-dot" aria-hidden="true"></span><span class="hub-ai-dictate-interim-text">${_esc(dictateLiveInterim || dictateLiveStatusText || (dictateStatus === 'finishing' ? '正在识别最后一句...' : '正在聆听...'))}</span></div>` : ''}

            <div class="hub-ai-live-dock is-dictate">
                <button
                    type="button"
                    class="hub-ai-studio-pill-btn ${isActive ? 'is-danger is-pulsing' : 'is-primary'}"
                    ${isBusy ? 'disabled' : ''}
                    onclick="HubAiStudio.toggleDictateCapture()"
                >
                    ${primaryIcon}
                    <span id="hub-ai-dictate-primary-label">${primaryLabel}</span>
                </button>
                ${isActive ? _renderVoiceWaveHtml('hub-ai-dictate-wave', 'is-theme-dictate') : ''}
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

    function _syncDictateDraftDependentUI() {
        const trimmed = dictateDraft.trim();
        const hasDraft = Boolean(trimmed);
        const cnt = Array.from(trimmed).length;
        const draftActionsEl = document.getElementById('hub-ai-dictate-draft-actions');
        if (draftActionsEl) {
            draftActionsEl.hidden = !hasDraft;
        }
        const countEl = document.getElementById('hub-ai-dictate-count');
        if (countEl) {
            countEl.textContent = `${cnt} 字`;
            countEl.hidden = cnt <= 0;
        }
        if (dictateStatus === 'idle') {
            const mDef = _getDictateModelDef();
            const labelEl = document.getElementById('hub-ai-dictate-primary-label');
            if (labelEl && mDef.kind === 'smart' && dictateVoiceEditEnabled) {
                labelEl.textContent = hasDraft ? '语音编辑' : '开始听写';
            }
        }
        _syncDictateTtsButtonUI();
    }

    function onDictateDraftInput(val) {
        _stopDictateTtsIfActive();
        dictateDraft = String(val || '');
        if (dictateDraft.trim()) _persistDictateHistory({ immediate: false });
        _syncDictateDraftDependentUI();
    }

    function undoDictate() {
        _stopDictateTtsIfActive();
        if (dictateUndoStack.length === 0) return;
        dictateDraft = dictateUndoStack.pop();
        if (dictateDraft.trim()) _persistDictateHistory({ immediate: true });
        renderStage();
    }

    function clearDictate() {
        _stopDictateTtsIfActive();
        _clearDictateLiveTimers();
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
            if (!auth.authorized) { _toast('仅限授权 Pro 会员'); return; }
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
            if (data.quota && typeof window.applyHubAiQuotaSnapshot === 'function') {
                window.applyHubAiQuotaSnapshot(data.quota);
            }
            if (!resp || !resp.ok || (data.status !== 'ok' && data.status !== 'empty_speech')) {
                _updateCoinBalance(data, 0);
                if (!_handleMaybeReauthError(data)) {
                    _toast(data.message || '听写失败');
                }
                return;
            }
            if (data.status === 'empty_speech' || !String(data.text || '').trim()) {
                _updateCoinBalance(data, 0);
                _toast(data.message || '未识别到语音');
                return;
            }
            if (data.paidTierFallback || data.tierNotice) {
                _toast(data.tierNotice || '免费层已用完，已切付费层（消耗增加）');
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
                dictateLastBadge = (data.paidTierFallback || data.paidFallback) ? `付费层 · ${costNum} 词币` : `${costNum} 词币`;
            } else {
                dictateLastBadge = data.paidTierFallback ? '付费层' : (Number(data.quotaPoints) > 0 ? `-${Number(data.quotaPoints)} 额度` : '免费层');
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

    function _syncDraftFromTextarea() {
        const ta = document.getElementById('hub-ai-dictate-textarea');
        if (ta && ta.value !== dictateDraft) {
            dictateDraft = ta.value;
        }
    }

    function _appendDictateSegment(base, seg) {
        const rawBase = String(base || '');
        const right = String(seg || '').trim();
        if (!right) return rawBase;
        if (!rawBase.trim()) return rawBase.endsWith('\n') ? `${rawBase}${right}` : right;
        if (/[\r\n]$/.test(rawBase)) return `${rawBase}${right}`;
        const left = rawBase.trimEnd();
        const lastCh = left.charAt(left.length - 1);
        const firstCh = right.charAt(0);
        const needsSpace = /[A-Za-z0-9,.;:!?)]/.test(lastCh) && /[A-Za-z0-9(]/.test(firstCh);
        return needsSpace ? `${left} ${right}` : `${left}${right}`;
    }

    function _mergeTranscriptChunk(prevInterim, incomingChunk, { isReplacement = false } = {}) {
        const prev = String(prevInterim || '');
        const inc = String(incomingChunk || '');
        if (!inc.trim()) return prev.trim();
        if (isReplacement || !prev.trim()) return inc.trim();
        const pTrim = prev.trim();
        const iTrim = inc.trim();
        if (iTrim.startsWith(pTrim)) return iTrim;
        if (pTrim.endsWith(iTrim)) return pTrim;
        return _appendDictateSegment(prev, inc);
    }

    function _syncDictateLiveUI() {
        const ta = document.getElementById('hub-ai-dictate-textarea');
        if (ta && ta.value !== dictateDraft) {
            ta.value = dictateDraft;
            ta.scrollTop = ta.scrollHeight;
        }
        _syncDictateDraftDependentUI();
        const interTextEl = document.querySelector('#hub-ai-dictate-interim .hub-ai-dictate-interim-text');
        if (interTextEl) {
            interTextEl.textContent = dictateLiveInterim || dictateLiveStatusText || (dictateStatus === 'finishing' ? '正在识别最后一句...' : '正在聆听...');
        }
    }

    function _commitDictateSegment(segText) {
        if (dictateSegmentIdleTimer) { clearTimeout(dictateSegmentIdleTimer); dictateSegmentIdleTimer = 0; }
        _syncDraftFromTextarea();
        const finalStr = String(segText || '').trim();
        if (!finalStr) {
            dictateLiveInterim = '';
            return false;
        }
        dictateDraft = _appendDictateSegment(dictateDraft, finalStr);
        dictateLiveInterim = '';
        _persistDictateHistory({ immediate: true });
        if (document.getElementById('hub-ai-dictate-textarea')) {
            _syncDictateLiveUI();
        } else {
            renderStage();
        }
        return true;
    }

    function _finishLiveDictateStop(targetSess) {
        if (targetSess && dictateLiveSession && dictateLiveSession !== targetSess) return;
        _clearDictateLiveTimers();
        if (dictateLiveInterim.trim()) {
            _commitDictateSegment(dictateLiveInterim);
        }
        if (dictateLiveSession) {
            const s = dictateLiveSession;
            dictateLiveSession = null;
            try { s.disconnect(); } catch (e) { }
        }
        dictateStatus = 'idle';
        dictateLiveInterim = '';
        dictateLiveStatusText = '';
        _syncDraftFromTextarea();
        if (dictateDraft.trim()) _persistDictateHistory({ immediate: true });
        renderStage();
    }

    async function toggleDictateCapture() {
        if (!window.AiLiveAudio) return;
        const mDef = _getDictateModelDef();

        if (dictateStatus === 'finishing') {
            return;
        }
        if (dictateStatus === 'live') {
            _syncDraftFromTextarea();
            if (!dictateLiveSession) {
                _finishLiveDictateStop(null);
                return;
            }
            const sess = dictateLiveSession;
            dictateStatus = 'finishing';
            dictateLiveStatusText = '正在识别最后一句...';
            if (dictateSegmentIdleTimer) { clearTimeout(dictateSegmentIdleTimer); dictateSegmentIdleTimer = 0; }
            const canWait = typeof sess.endInputStream === 'function' ? sess.endInputStream() : false;
            renderStage();
            if (!canWait) {
                _finishLiveDictateStop(sess);
                return;
            }
            dictateStopMaxTimer = setTimeout(() => _finishLiveDictateStop(sess), 3200);
            dictateStopSettleTimer = setTimeout(() => _finishLiveDictateStop(sess), 1500);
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

        _stopDictateTtsIfActive();
        const authCheck = _getAuthInfo();
        if (!authCheck.isLoggedIn) { _toast('请先登录'); return; }
        if (!authCheck.authorized) { _toast('仅限授权 Pro 会员'); return; }
        if (mDef.kind === 'live') {
            const auth = authCheck;
            let sawInterimEvent = false;
            let gotInputTxInTurn = false;
            _clearDictateLiveTimers();
            _syncDraftFromTextarea();
            dictateStatus = 'live';
            dictateLiveInterim = '';
            dictateLiveStatusText = '正在连接...';
            renderStage();
            try {
                let sess = null;
                const bumpStopSettle = (ms) => {
                    if (dictateStatus === 'finishing' && dictateLiveSession === sess) {
                        if (dictateStopSettleTimer) { clearTimeout(dictateStopSettleTimer); }
                        dictateStopSettleTimer = setTimeout(() => _finishLiveDictateStop(sess), ms);
                    }
                };
                const scheduleSegmentIdleCommit = () => {
                    if (dictateSegmentIdleTimer) { clearTimeout(dictateSegmentIdleTimer); dictateSegmentIdleTimer = 0; }
                    if (dictateStatus === 'live' && !sawInterimEvent && dictateLiveInterim.trim()) {
                        dictateSegmentIdleTimer = setTimeout(() => {
                            dictateSegmentIdleTimer = 0;
                            if (dictateLiveSession === sess && dictateStatus === 'live' && dictateLiveInterim.trim()) {
                                _commitDictateSegment(dictateLiveInterim);
                                gotInputTxInTurn = false;
                            }
                        }, 1600);
                    }
                };
                sess = window.AiLiveAudio.createLiveSession({
                    suppressNativeAudio: true,
                    onStatus: (st) => {
                        if (st === 'connected' && dictateStatus === 'live') {
                            dictateLiveStatusText = '正在聆听...';
                            if (document.getElementById('hub-ai-dictate-interim')) _syncDictateLiveUI();
                            else renderStage();
                        }
                    },
                    onMeta: (meta) => {
                        if (meta && meta.quota && typeof window.applyHubAiQuotaSnapshot === 'function') {
                            window.applyHubAiQuotaSnapshot(meta.quota);
                        }
                        if (meta && (meta.paidTierFallback || meta.tierNotice)) {
                            _toast(meta.tierNotice || '免费层已用完，已切付费层（消耗增加）');
                        }
                        const costNum = Number(meta.cost) || 0;
                        if (costNum > 0) {
                            _updateCoinBalance(meta, -costNum, `AI 听写（${meta.displayModel || mDef.label}）`);
                            dictateLastBadge = (meta.paidTierFallback || meta.paidFallback) ? `付费层 · ${costNum} 词币` : `${costNum} 词币`;
                        } else {
                            dictateLastBadge = meta.paidTierFallback ? '付费层' : (Number(meta.quotaPoints) > 0 ? `-${Number(meta.quotaPoints)} 额度` : '免费层');
                        }
                    },
                    onInterimTranscript: (text) => {
                        if (!text) return;
                        sawInterimEvent = true;
                        gotInputTxInTurn = true;
                        dictateLiveInterim = text;
                        if (document.getElementById('hub-ai-dictate-interim')) {
                            _syncDictateLiveUI();
                        } else {
                            renderStage();
                        }
                        bumpStopSettle(950);
                    },
                    onInputTranscript: (chunk, finished, meta) => {
                        gotInputTxInTurn = true;
                        const hasFinishedField = Boolean(meta && meta.hasFinishedField);
                        const shouldCommit = finished || sawInterimEvent || (!hasFinishedField && Boolean(chunk && chunk.trim()));
                        if (shouldCommit) {
                            const merged = _mergeTranscriptChunk(dictateLiveInterim, chunk, { isReplacement: sawInterimEvent && Boolean(chunk && chunk.trim()) });
                            sawInterimEvent = false;
                            _commitDictateSegment(merged);
                            bumpStopSettle(350);
                            return;
                        }
                        if (!chunk) return;
                        dictateLiveInterim = _mergeTranscriptChunk(dictateLiveInterim, chunk, { isReplacement: false });
                        if (document.getElementById('hub-ai-dictate-interim')) {
                            _syncDictateLiveUI();
                        } else {
                            renderStage();
                        }
                        scheduleSegmentIdleCommit();
                        bumpStopSettle(950);
                    },
                    onOutputTranscript: (chunk, finished) => {
                        if (gotInputTxInTurn) return;
                        if (finished) {
                            const merged = _mergeTranscriptChunk(dictateLiveInterim, chunk, { isReplacement: false });
                            _commitDictateSegment(merged);
                            bumpStopSettle(350);
                        } else if (chunk) {
                            dictateLiveInterim = _mergeTranscriptChunk(dictateLiveInterim, chunk, { isReplacement: false });
                            if (document.getElementById('hub-ai-dictate-interim')) _syncDictateLiveUI();
                            else renderStage();
                            scheduleSegmentIdleCommit();
                            bumpStopSettle(950);
                        }
                    },
                    onTextDelta: (chunk) => {
                        if (!chunk || gotInputTxInTurn) return;
                        dictateLiveInterim = _mergeTranscriptChunk(dictateLiveInterim, chunk, { isReplacement: false });
                        if (document.getElementById('hub-ai-dictate-interim')) {
                            _syncDictateLiveUI();
                        } else {
                            renderStage();
                        }
                        scheduleSegmentIdleCommit();
                        bumpStopSettle(950);
                    },
                    onTurnComplete: () => {
                        gotInputTxInTurn = false;
                        sawInterimEvent = false;
                        if (dictateLiveInterim.trim()) {
                            _commitDictateSegment(dictateLiveInterim);
                        }
                        if (dictateStatus === 'finishing' && dictateLiveSession === sess) {
                            _finishLiveDictateStop(sess);
                        }
                    },
                    onLevel: (lvl) => _updateLevelMeter('hub-ai-dictate-wave', lvl),
                    onError: (err) => _toast((err && err.message) || '实时听写中断'),
                    onClose: () => {
                        if (dictateLiveSession === sess) {
                            _finishLiveDictateStop(sess);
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
                _clearDictateLiveTimers();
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
                    <button type="button" class="hub-ai-studio-pill-btn is-danger is-pulsing" onclick="HubAiStudio.toggleLiveTranslateSession()" title="结束同传" aria-label="结束同传">
                        ${SVG_STOP}
                        <span>结束同传</span>
                    </button>
                    ${_renderVoiceWaveHtml('hub-ai-livetr-wave', 'is-theme-translate')}
                    <button type="button" class="hub-ai-studio-pill-btn ${liveTrMuted ? 'is-muted' : 'is-tonal'}" onclick="HubAiStudio.toggleLiveTrMute()" title="${liveTrMuted ? '取消静音' : '静音'}" aria-label="${liveTrMuted ? '取消静音' : '静音'}" aria-pressed="${liveTrMuted ? 'true' : 'false'}">
                        ${liveTrMuted ? SVG_MIC_OFF : SVG_MIC}
                        <span>${liveTrMuted ? '已静音' : '静音'}</span>
                    </button>
                ` : `
                    <button type="button" class="hub-ai-studio-pill-btn is-primary" ${isConnecting ? 'disabled' : ''} onclick="HubAiStudio.toggleLiveTranslateSession()" title="开始同传" aria-label="开始实时同传">
                        ${isConnecting ? '<span class="material-symbols-rounded smart-tr-spin" aria-hidden="true">sync</span>' : SVG_WAVE}
                        <span>${isConnecting ? '连接中' : '开始同传'}</span>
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
        if (!auth.isLoggedIn) { _toast('请先登录'); return; }
        if (!auth.authorized) { _toast('仅限授权 Pro 会员'); return; }
        liveTrStatus = 'connecting';
        liveTrCurrSource = '';
        liveTrCurrTarget = '';
        renderStage();
        try {
            const sess = window.AiLiveAudio.createLiveSession({
                allowInterrupt: false,
                echoTailMs: 420,
                onStatus: (st) => {
                    if (st === 'connected') { liveTrStatus = 'connected'; renderStage(); }
                },
                onMeta: (meta) => {
                    if (meta && meta.quota && typeof window.applyHubAiQuotaSnapshot === 'function') {
                        window.applyHubAiQuotaSnapshot(meta.quota);
                    }
                    if (meta && (meta.paidTierFallback || meta.tierNotice)) {
                        _toast(meta.tierNotice || '免费层已用完，已切付费层（消耗增加）');
                    }
                    const costNum = Number(meta.cost) || 0;
                    if (costNum > 0) {
                        _updateCoinBalance(meta, -costNum, `实时语音译语音（${meta.displayModel || mDef.label}）`);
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
            if (!_handleMaybeReauthError(err)) {
                _toast((err && err.message) || '启动失败');
            }
        }
    }

    // ========================================================================
    // 3. 实时对话 — 仿照 ChatGPT Live（无容器、液态球体、底部圆形控制栏、隐藏 composer）
    // ========================================================================
    function _syncLiveCaptionAndOrbDom() {
        const isConnected = liveDialogStatus === 'connected';
        const isConnecting = liveDialogStatus === 'connecting';
        const isReconnecting = liveDialogStatus === 'reconnecting';
        const isSpeaking = liveDialogTtsSpeaking || liveDialogPlayingIdx >= 0 || (!liveDialogUseTtsVoiceover && Boolean(liveDialogCurrAssistant));
        const isThinking = Boolean((liveDialogCurrThought && !liveDialogCurrAssistant) || (liveDialogUseTtsVoiceover && liveDialogTtsLoading && !liveDialogTtsSpeaking));

        const cap = document.querySelector('#hub-ai-studio-stage .hub-ai-live-caption');
        if (cap) {
            let text = '';
            let isState = false;
            if (isConnecting) {
                text = '正在连接...';
                isState = true;
            } else if (isReconnecting) {
                text = '正在重连...';
                isState = true;
            } else if (isConnected) {
                if (liveDialogUseTtsVoiceover) {
                    if (liveDialogSyncedCaption) {
                        text = liveDialogSyncedCaption;
                    } else if (liveDialogTtsLoading || liveDialogCurrAssistant.trim()) {
                        text = '正在加载语音...';
                        isState = true;
                    } else if (liveDialogCurrThought.trim()) {
                        text = '正在思考...';
                        isState = true;
                    } else if (liveDialogCurrUser.trim()) {
                        text = liveDialogCurrUser.trim();
                    } else {
                        text = liveDialogMuted ? '已静音' : '正在聆听';
                        isState = true;
                    }
                } else {
                    if (liveDialogCurrAssistant.trim()) text = liveDialogCurrAssistant.trim();
                    else if (liveDialogCurrThought.trim()) { text = '正在思考...'; isState = true; }
                    else if (liveDialogCurrUser.trim()) text = liveDialogCurrUser.trim();
                    else { text = liveDialogMuted ? '已静音' : '正在聆听'; isState = true; }
                }
            }
            if (text) {
                cap.textContent = text;
                cap.classList.toggle('is-state', isState);
            }
        }

        const miniStatus = document.querySelector('#hub-ai-studio-stage .hub-ai-live-mini-status');
        if (miniStatus) {
            miniStatus.textContent = isConnecting
                ? '正在连接...'
                : (isReconnecting ? '正在重连...' : (isConnected ? (liveDialogMuted ? '已静音' : '通话中') : '未连接'));
        }

        const orb = document.getElementById('hub-ai-live-orb');
        const nextStateClass = isConnecting || isReconnecting
            ? 'is-connecting'
            : (isThinking ? 'is-thinking' : (isSpeaking ? 'is-speaking' : (liveDialogMuted ? 'is-muted' : 'is-listening')));
        if (orb && (isConnected || isConnecting || isReconnecting)) {
            orb.classList.remove('is-idle', 'is-connecting', 'is-listening', 'is-speaking', 'is-thinking', 'is-muted');
            orb.classList.add(nextStateClass);
        }
        const liveWave = document.getElementById('hub-ai-livedialog-wave');
        if (liveWave && (isConnected || isConnecting || isReconnecting)) {
            liveWave.classList.remove('is-idle', 'is-connecting', 'is-listening', 'is-speaking', 'is-thinking', 'is-muted');
            liveWave.classList.add(nextStateClass);
        }
    }

    function _renderLiveDialogHtml() {
        const mDef = _getLiveDialogModelDef();
        const isConnected = liveDialogStatus === 'connected';
        const isConnecting = liveDialogStatus === 'connecting';
        const isReconnecting = liveDialogStatus === 'reconnecting';
        const isBusyConn = isConnected || isConnecting || isReconnecting;
        const isSettingsOpen = openPopover === 'settings';
        const isSpeaking = liveDialogTtsSpeaking || liveDialogPlayingIdx >= 0 || (!liveDialogUseTtsVoiceover && Boolean(liveDialogCurrAssistant));
        const isThinking = Boolean((liveDialogCurrThought && !liveDialogCurrAssistant) || (liveDialogUseTtsVoiceover && liveDialogTtsLoading && !liveDialogTtsSpeaking));

        const orbStateClass = (isConnecting || isReconnecting)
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
        } else if (isReconnecting) {
            captionText = '正在重连...';
            captionIsState = true;
        } else if (isConnected) {
            if (liveDialogUseTtsVoiceover) {
                if (liveDialogSyncedCaption) captionText = liveDialogSyncedCaption;
                else if (liveDialogTtsLoading || liveDialogCurrAssistant.trim()) { captionText = '正在加载语音...'; captionIsState = true; }
                else if (liveDialogCurrThought.trim()) { captionText = '正在思考...'; captionIsState = true; }
                else if (liveDialogCurrUser.trim()) captionText = liveDialogCurrUser.trim();
                else { captionText = liveDialogMuted ? '已静音' : '正在聆听'; captionIsState = true; }
            } else {
                if (liveDialogCurrAssistant.trim()) captionText = liveDialogCurrAssistant.trim();
                else if (liveDialogCurrThought.trim()) { captionText = '正在思考...'; captionIsState = true; }
                else if (liveDialogCurrUser.trim()) captionText = liveDialogCurrUser.trim();
                else { captionText = liveDialogMuted ? '已静音' : '正在聆听'; captionIsState = true; }
            }
        } else if (lastTurn && lastTurn.text) {
            captionText = lastTurn.text;
        } else {
            captionText = '轻触下方开始对话';
            captionIsState = true;
        }

        const settingsSummary = _getLiveSettingsSummaryText(mDef);
        const effLiveThinking = _getEffectiveLiveThinkingLevel(mDef);
        const thinkingOptions = mDef.allowsMinimalThinking === false
            ? LIVE_THINKING_LEVELS.filter(item => item.value !== 'minimal')
            : LIVE_THINKING_LEVELS;

        const streamingAssistantDisplay = liveDialogUseTtsVoiceover
            ? (liveDialogSyncedTranscript || (liveDialogTtsLoading ? '正在加载语音...' : ''))
            : liveDialogCurrAssistant;

        const centerHtml = liveDialogShowTranscript
            ? `
                <div class="hub-ai-live-mini-head">
                    ${_renderLiquidOrbHtml(orbStateClass, 'is-mini')}
                    <span class="hub-ai-live-mini-status">${isConnecting ? '正在连接...' : (isReconnecting ? '正在重连...' : (isConnected ? (liveDialogMuted ? '已静音' : '通话中') : '未连接'))}</span>
                    ${isBusyConn ? _renderVoiceWaveHtml('hub-ai-livedialog-wave', `is-theme-live is-mini-wave ${orbStateClass}`) : ''}
                </div>
                <div class="hub-ai-live-stream" id="hub-ai-live-dialog-list">
                    ${liveDialogTurns.length === 0 && !liveDialogCurrUser && !liveDialogCurrAssistant && !liveDialogCurrThought ? `
                        <div class="hub-ai-live-caption is-state" style="margin:auto;">暂无字幕记录</div>
                    ` : ''}
                    ${liveDialogTurns.map((t, idx) => {
                        if (t.role === 'user') {
                            return `
                                <div class="hub-ai-msg is-user">
                                    <div class="hub-ai-msg-bubble">${_esc(t.text)}</div>
                                </div>
                            `;
                        }
                        const canPlay = Boolean(t.text || (t.audioCache && t.audioCache.base64));
                        const thoughtHtml = t.thought
                            ? `<details class="hub-ai-thinking-details"><summary class="hub-ai-thinking-summary"><span class="material-symbols-rounded hub-ai-thinking-icon" aria-hidden="true">lightbulb</span><span class="hub-ai-thinking-label">思考过程</span><span class="material-symbols-rounded hub-ai-thinking-chevron" aria-hidden="true">expand_more</span></summary><div class="hub-ai-thinking-content">${_renderLiveMd(t.thought)}</div></details>`
                            : '';
                        return `
                            <div class="hub-ai-msg is-assistant">
                                <div class="hub-ai-msg-meta">
                                    <span class="smart-tr-source-badge is-ai">${_esc(t.modelLabel || mDef.label)}</span>
                                    ${canPlay ? `
                                        <button type="button" class="hub-ai-live-meta-play-btn ${liveDialogLoadingIdx === idx ? 'is-loading' : (liveDialogPlayingIdx === idx ? 'is-playing' : '')}" data-live-turn-idx="${idx}" onclick="HubAiStudio.playLiveTurnVoiceover(${idx})" title="${liveDialogLoadingIdx === idx ? '点击取消加载' : (liveDialogPlayingIdx === idx ? '停止朗读' : '朗读')}" aria-label="${liveDialogLoadingIdx === idx ? '取消加载' : (liveDialogPlayingIdx === idx ? '停止朗读' : '播放配音')}">
                                            <span class="material-symbols-rounded ${liveDialogLoadingIdx === idx ? 'smart-tr-spin' : ''}" aria-hidden="true">${liveDialogLoadingIdx === idx ? 'sync' : (liveDialogPlayingIdx === idx ? 'stop' : 'volume_up')}</span>
                                        </button>
                                    ` : ''}
                                </div>
                                <div class="hub-ai-msg-bubble">${thoughtHtml}<div class="hub-ai-answer-body">${_renderLiveMd(t.text)}</div></div>
                            </div>
                        `;
                    }).join('')}
                    ${liveDialogCurrUser ? `
                        <div class="hub-ai-msg is-user is-streaming">
                            <div class="hub-ai-msg-bubble">${_esc(liveDialogCurrUser)}</div>
                        </div>
                    ` : ''}
                    ${(liveDialogCurrAssistant || liveDialogCurrThought) ? `
                        <div class="hub-ai-msg is-assistant is-streaming">
                            <div class="hub-ai-msg-meta"><span class="smart-tr-source-badge is-ai">${_esc(mDef.label)}</span></div>
                            <div class="hub-ai-msg-bubble">
                                ${liveDialogCurrThought ? `<details class="hub-ai-thinking-details"${streamingAssistantDisplay ? '' : ' open'}><summary class="hub-ai-thinking-summary"><span class="material-symbols-rounded hub-ai-thinking-icon" aria-hidden="true">lightbulb</span><span class="hub-ai-thinking-label">${streamingAssistantDisplay ? '思考过程' : '正在思考...'}</span><span class="material-symbols-rounded hub-ai-thinking-chevron" aria-hidden="true">expand_more</span></summary><div class="hub-ai-thinking-content">${_renderLiveMd(liveDialogCurrThought)}</div></details>` : ''}
                                <div class="hub-ai-answer-body">${_renderLiveMd(streamingAssistantDisplay)}</div>
                            </div>
                        </div>
                    ` : ''}
                </div>
            `
            : `
                <div class="hub-ai-chatgpt-live-stage">
                    ${_renderLiquidOrbHtml(orbStateClass)}
                    <div class="hub-ai-live-caption ${captionIsState ? 'is-state' : ''}">${_esc(captionText)}</div>
                    ${isBusyConn ? _renderVoiceWaveHtml('hub-ai-livedialog-wave', `is-theme-live ${orbStateClass}`) : ''}
                </div>
            `;

        return `
            <div class="hub-ai-studio-bar is-live-top">
                <div class="hub-ai-studio-bar-left">
                    ${_renderModelDropdownHtml('live_dialog', LIVE_DIALOG_MODELS, liveDialogModel, isBusyConn)}
                    <div class="hub-ai-studio-dropdown ${isSettingsOpen ? 'is-open' : ''}">
                        <button type="button" class="hub-ai-studio-pill-trigger" onclick="HubAiStudio.togglePopover('settings', event)" title="语音设置">
                            <span class="material-symbols-rounded hub-ai-studio-pill-icon" aria-hidden="true">tune</span>
                            <span class="hub-ai-studio-pill-trigger-text" data-live-settings-trigger-text>${_esc(settingsSummary)}</span>
                            <span class="material-symbols-rounded hub-ai-studio-chevron" aria-hidden="true">expand_more</span>
                        </button>
                        <div class="hub-ai-studio-menu is-settings-panel" role="menu" onclick="event.stopPropagation()">
                            <div class="hub-ai-img-switch-list">
                                <button type="button" class="hub-ai-img-switch-row" data-live-interrupt-switch role="switch" aria-checked="${liveDialogAllowInterrupt ? 'true' : 'false'}" onclick="HubAiStudio.toggleLiveAllowInterrupt()">
                                    <span class="hub-ai-img-switch-left">
                                        ${SVG_HAND_STOP}
                                        <span class="hub-ai-img-switch-text">允许实时打断</span>
                                    </span>
                                    <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                                </button>
                                <button type="button" class="hub-ai-img-switch-row" data-live-tts-switch role="switch" ${isBusyConn ? 'disabled' : ''} aria-checked="${liveDialogUseTtsVoiceover ? 'true' : 'false'}" onclick="HubAiStudio.toggleLiveTtsVoiceover()">
                                    <span class="hub-ai-img-switch-left">
                                        <span class="material-symbols-rounded" aria-hidden="true">record_voice_over</span>
                                        <span class="hub-ai-img-switch-text">配音</span>
                                    </span>
                                    <span class="hub-ai-img-switch-track" aria-hidden="true"></span>
                                </button>
                            </div>
                            <div class="hub-ai-img-setting-divider" aria-hidden="true"></div>
                            <div class="hub-ai-img-setting-group">
                                <div class="hub-ai-img-setting-label">音色</div>
                                <div class="hub-ai-studio-voice-grid" role="group" aria-label="音色选择">
                                    ${LIVE_VOICES.map(v => `
                                        <button type="button" class="hub-ai-img-ratio-chip ${liveDialogVoice === v.value ? 'is-active' : ''}" data-live-voice="${v.value}" ${isBusyConn ? 'disabled' : ''} aria-pressed="${liveDialogVoice === v.value ? 'true' : 'false'}" onclick="HubAiStudio.setLiveDialogVoice('${v.value}')">${v.label}</button>
                                    `).join('')}
                                </div>
                            </div>
                            ${mDef.supportsThinkingLevel ? `
                                <div class="hub-ai-img-setting-group" data-live-thinking-group>
                                    <div class="hub-ai-img-setting-label">思考档</div>
                                    <div class="hub-ai-studio-thinking-grid" style="grid-template-columns: repeat(${thinkingOptions.length}, minmax(0, 1fr));" role="group" aria-label="思考档选择">
                                        ${thinkingOptions.map(lv => `
                                            <button type="button" class="hub-ai-img-ratio-chip ${effLiveThinking === lv.value ? 'is-active' : ''}" data-live-thinking="${lv.value}" ${isBusyConn ? 'disabled' : ''} aria-pressed="${effLiveThinking === lv.value ? 'true' : 'false'}" onclick="HubAiStudio.setLiveDialogThinkingLevel('${lv.value}')">${lv.label}</button>
                                        `).join('')}
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
                <div class="hub-ai-studio-bar-right">
                    ${liveDialogShowTranscript && liveDialogTurns.length > 0 ? `
                        <button type="button" class="hub-ai-icon-action-btn" onclick="HubAiStudio.clearLiveDialogTurns()" title="清空字幕" aria-label="清空字幕">
                            <span class="material-symbols-rounded" aria-hidden="true">delete_outline</span>
                        </button>
                    ` : ''}
                </div>
            </div>

            ${centerHtml}

            <div class="hub-ai-live-dock">
                ${isBusyConn ? `
                    <button type="button" class="hub-ai-studio-pill-btn is-danger ${isConnected ? 'is-pulsing' : ''}" onclick="HubAiStudio.toggleLiveDialogSession()" title="${isConnecting ? '取消连接' : '挂断'}" aria-label="${isConnecting ? '取消连接' : '挂断实时对话'}">
                        ${isConnecting || isReconnecting ? '<span class="material-symbols-rounded smart-tr-spin" aria-hidden="true">sync</span>' : SVG_STOP}
                        <span>${isConnecting ? '取消' : '结束对话'}</span>
                    </button>
                    <button type="button" class="hub-ai-studio-pill-btn ${liveDialogMuted ? 'is-muted' : 'is-tonal'}" ${isConnecting || isReconnecting ? 'disabled' : ''} onclick="HubAiStudio.toggleLiveDialogMute()" title="${liveDialogMuted ? '取消静音' : '静音'}" aria-label="${liveDialogMuted ? '取消静音' : '静音'}" aria-pressed="${liveDialogMuted ? 'true' : 'false'}">
                        ${liveDialogMuted ? SVG_MIC_OFF : SVG_MIC}
                        <span>${liveDialogMuted ? '已静音' : '静音'}</span>
                    </button>
                    <button type="button" class="hub-ai-studio-pill-btn ${liveDialogShowTranscript ? 'is-active' : 'is-tonal'}" onclick="HubAiStudio.toggleLiveTranscript()" title="${liveDialogShowTranscript ? '关闭字幕' : '查看字幕'}" aria-label="${liveDialogShowTranscript ? '关闭字幕' : '查看字幕'}" aria-pressed="${liveDialogShowTranscript ? 'true' : 'false'}">
                        ${liveDialogShowTranscript ? SVG_TRANSCRIPT_OFF : SVG_TRANSCRIPT}
                        <span>${liveDialogShowTranscript ? '关闭字幕' : '字幕'}</span>
                    </button>
                ` : `
                    <button type="button" class="hub-ai-studio-pill-btn is-primary" onclick="HubAiStudio.toggleLiveDialogSession()" title="开始实时对话" aria-label="开始实时对话">
                        ${SVG_WAVE}
                        <span>开始对话</span>
                    </button>
                    ${liveDialogTurns.length > 0 ? `
                        <button type="button" class="hub-ai-studio-pill-btn ${liveDialogShowTranscript ? 'is-active' : 'is-tonal'}" onclick="HubAiStudio.toggleLiveTranscript()" title="${liveDialogShowTranscript ? '关闭字幕' : '查看字幕'}" aria-label="${liveDialogShowTranscript ? '关闭字幕' : '查看字幕'}" aria-pressed="${liveDialogShowTranscript ? 'true' : 'false'}">
                            ${liveDialogShowTranscript ? SVG_TRANSCRIPT_OFF : SVG_TRANSCRIPT}
                            <span>${liveDialogShowTranscript ? '关闭字幕' : '字幕'}</span>
                        </button>
                    ` : ''}
                    <button type="button" class="hub-ai-live-circle-btn is-neutral is-dictate-exit" onclick="HubAiStudio.exitStudio()" title="返回文字对话" aria-label="退出实时对话">
                        <span class="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                `}
            </div>
        `;
    }

    function toggleLiveTranscript() {
        if (liveOrbFlipAnim) {
            try { liveOrbFlipAnim.cancel(); } catch (e) { }
            liveOrbFlipAnim = null;
        }
        const prevOrb = document.getElementById('hub-ai-live-orb');
        const prevRect = prevOrb ? prevOrb.getBoundingClientRect() : null;
        const reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

        liveDialogShowTranscript = !liveDialogShowTranscript;
        renderStage();

        if (liveDialogShowTranscript) {
            const streamEl = document.querySelector('#hub-ai-studio-stage .hub-ai-live-stream');
            if (streamEl) {
                streamEl.scrollTop = streamEl.scrollHeight;
            }
        }
        if (reduceMotion) return;

        const nextOrb = document.getElementById('hub-ai-live-orb');
        if (nextOrb && prevRect && prevRect.width > 0 && prevRect.height > 0 && typeof nextOrb.animate === 'function') {
            nextOrb.classList.add('is-flip-animating');
            const nextRect = nextOrb.getBoundingClientRect();
            if (nextRect.width > 0 && nextRect.height > 0) {
                const effectiveZoom = (nextOrb.offsetWidth > 0 && nextRect.width > 0)
                    ? (nextRect.width / nextOrb.offsetWidth)
                    : 1;
                const dx = ((prevRect.left + prevRect.width / 2) - (nextRect.left + nextRect.width / 2)) / effectiveZoom;
                const dy = ((prevRect.top + prevRect.height / 2) - (nextRect.top + nextRect.height / 2)) / effectiveZoom;
                const sx = prevRect.width / nextRect.width;
                const sy = prevRect.height / nextRect.height;
                const expanding = !liveDialogShowTranscript;
                const anim = nextOrb.animate([
                    { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
                    { transform: 'translate3d(0, 0, 0) scale(1)' }
                ], {
                    duration: expanding ? 420 : 380,
                    easing: expanding ? 'cubic-bezier(0.22, 1.08, 0.36, 1)' : 'cubic-bezier(0.32, 0.72, 0, 1)',
                    fill: 'both'
                });
                liveOrbFlipAnim = anim;
                const cleanup = () => {
                    nextOrb.classList.remove('is-flip-animating');
                    if (liveOrbFlipAnim === anim) liveOrbFlipAnim = null;
                };
                anim.onfinish = cleanup;
                anim.oncancel = cleanup;
            } else {
                nextOrb.classList.remove('is-flip-animating');
            }
        }

        if (liveDialogShowTranscript) {
            const streamEl = document.querySelector('#hub-ai-studio-stage .hub-ai-live-stream');
            if (streamEl && typeof streamEl.animate === 'function') {
                streamEl.animate([
                    { opacity: 0, transform: 'translateY(14px)' },
                    { opacity: 1, transform: 'translateY(0)' }
                ], {
                    duration: 300,
                    easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
                });
            }
            const statusEl = document.querySelector('#hub-ai-studio-stage .hub-ai-live-mini-status');
            if (statusEl && typeof statusEl.animate === 'function') {
                statusEl.animate([
                    { opacity: 0, transform: 'translateX(-6px)' },
                    { opacity: 1, transform: 'translateX(0)' }
                ], {
                    duration: 260,
                    easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
                });
            }
        } else {
            const capEl = document.querySelector('#hub-ai-studio-stage .hub-ai-live-caption');
            if (capEl && typeof capEl.animate === 'function') {
                capEl.animate([
                    { opacity: 0, transform: 'translateY(10px)' },
                    { opacity: 1, transform: 'translateY(0)' }
                ], {
                    duration: 280,
                    easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
                });
            }
        }
    }

    function _syncLiveDialogSettingsPanelUI() {
        const stageEl = document.getElementById('hub-ai-studio-stage');
        if (!stageEl) return;
        const mDef = _getLiveDialogModelDef();
        const effLiveThinking = _getEffectiveLiveThinkingLevel(mDef);
        const summaryEl = stageEl.querySelector('[data-live-settings-trigger-text]');
        if (summaryEl) {
            summaryEl.textContent = _getLiveSettingsSummaryText(mDef);
        }
        stageEl.querySelectorAll('[data-live-voice]').forEach((btn) => {
            const active = btn.getAttribute('data-live-voice') === liveDialogVoice;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        stageEl.querySelectorAll('[data-live-thinking]').forEach((btn) => {
            const active = btn.getAttribute('data-live-thinking') === effLiveThinking;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const sw = stageEl.querySelector('[data-live-tts-switch]');
        if (sw) {
            sw.setAttribute('aria-checked', liveDialogUseTtsVoiceover ? 'true' : 'false');
        }
        const intSw = stageEl.querySelector('[data-live-interrupt-switch]');
        if (intSw) {
            intSw.setAttribute('aria-checked', liveDialogAllowInterrupt ? 'true' : 'false');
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
            try { localStorage.setItem('vocab_hub_ai_live_thinking_level', lv); } catch (e) { }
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

    function setLiveAllowInterrupt(enable) {
        liveDialogAllowInterrupt = Boolean(enable);
        try { localStorage.setItem('vocab_hub_ai_live_allow_interrupt', liveDialogAllowInterrupt ? 'true' : 'false'); } catch (e) { }
        if (liveDialogSession && typeof liveDialogSession.setAllowInterrupt === 'function') {
            liveDialogSession.setAllowInterrupt(liveDialogAllowInterrupt);
        }
        _syncLiveDialogSettingsPanelUI();
        _toast(liveDialogAllowInterrupt ? '已开启实时打断（对着麦克风说话可打断）' : '已关闭实时打断（有效防回声截断）');
    }

    function toggleLiveAllowInterrupt() {
        setLiveAllowInterrupt(!liveDialogAllowInterrupt);
    }

    function _normalizeForEchoMatch(str) {
        return String(str || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
    }

    function _isLikelyAssistantEcho(candidateText, recentAssistantText) {
        const cand = _normalizeForEchoMatch(candidateText);
        if (!cand || cand.length > 20) return false;
        const recent = _normalizeForEchoMatch(recentAssistantText);
        if (!recent) return false;
        if (recent.includes(cand)) return true;
        if (cand.length < 2) return false;
        // 统计字符级重合并兼容中英文短语回声
        const recentChars = new Map();
        for (let i = 0; i < recent.length; i++) {
            const ch = recent[i];
            recentChars.set(ch, (recentChars.get(ch) || 0) + 1);
        }
        let hit = 0;
        for (let i = 0; i < cand.length; i++) {
            const ch = cand[i];
            const rem = recentChars.get(ch) || 0;
            if (rem > 0) {
                hit++;
                recentChars.set(ch, rem - 1);
            }
        }
        return (hit / cand.length) >= 0.75;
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
        if (!turn || (!turn.text && !(turn.audioCache && turn.audioCache.base64))) return;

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
                const ttsModelName = meta.displayModel ? String(meta.displayModel) : 'Gemini 3.8 Flash-Lite TTS';
                const costNum = Number(meta.cost) || 0;
                if (costNum > 0 && !metaPaidNotified) {
                    metaPaidNotified = true;
                    _updateCoinBalance(meta, -costNum, `实时配音（${ttsModelName}）`);
                    if (meta.paidFallback) _toast(`已切 ${ttsModelName} 付费层 · ${costNum} 词币`);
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

            const chunks = (window.AiLiveAudio && typeof window.AiLiveAudio.splitTextForTts === 'function')
                ? window.AiLiveAudio.splitTextForTts(turn.text, {
                    singleMaxChars: 140,
                    firstTargetChars: 85,
                    firstMaxChars: 120,
                    chunkTargetChars: 200,
                    chunkMaxChars: 260
                })
                : [String(turn.text || '').trim()].filter(Boolean);
            const retryDelays = [800, 1800, 3200];
            const sleepAbort = (ms) => {
                if (abortCtrl.signal.aborted) return Promise.resolve(false);
                return new Promise((resolve) => {
                    const t = setTimeout(() => {
                        abortCtrl.signal.removeEventListener('abort', onAb);
                        resolve(!abortCtrl.signal.aborted);
                    }, ms);
                    const onAb = () => { clearTimeout(t); resolve(false); };
                    abortCtrl.signal.addEventListener('abort', onAb, { once: true });
                });
            };
            const isRetryable = (resp, data) => {
                const status = Number((resp && resp.status) || 0);
                const code = String((data && data.status) || '').toLowerCase();
                const msg = String((data && data.message) || '');
                return status === 429 || status === 503 || status >= 500 || status === 0
                    || ['rate_limited', 'stream_interrupted', 'network_error', 'timeout', 'ai_error', 'empty_response'].includes(code)
                    || msg.includes('并发较高') || msg.includes('中断') || msg.includes('超时');
            };

            const chunkStates = chunks.map(() => ({
                frames: [],
                done: false,
                started: false,
                gotAudio: false,
                pushedToPlayer: 0,
                errorMsg: ''
            }));
            let activeDrainIdx = 0;
            let nextToStart = 0;
            let inFlight = 0;
            let hadChunkError = false;
            let firstErrMsg = '';
            let allDoneResolve = null;
            const allDonePromise = new Promise((resolve) => { allDoneResolve = resolve; });

            const checkFinish = () => {
                if (activeDrainIdx >= chunkStates.length && inFlight === 0) {
                    player.markStreamDone({ complete: !hadChunkError });
                    if (allDoneResolve) {
                        const r = allDoneResolve;
                        allDoneResolve = null;
                        r();
                    }
                }
            };

            const drainOrdered = () => {
                if (mySeq !== liveDialogPlaySeq || player.isStopped()) {
                    if (allDoneResolve) {
                        const r = allDoneResolve;
                        allDoneResolve = null;
                        r();
                    }
                    return;
                }
                while (activeDrainIdx < chunkStates.length) {
                    const st = chunkStates[activeDrainIdx];
                    while (st.frames.length > 0) {
                        const frame = st.frames.shift();
                        st.pushedToPlayer++;
                        player.pushChunk(frame.audio, frame.mimeType);
                    }
                    if (!st.done) break;
                    activeDrainIdx++;
                }
                maybeStartNext();
                checkFinish();
            };

            const runChunk = async (ci) => {
                const st = chunkStates[ci];
                const chunkText = chunks[ci];
                let chunkOk = false;
                try {
                    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
                        if (mySeq !== liveDialogPlaySeq || player.isStopped() || abortCtrl.signal.aborted) return;
                        if (attempt > 0) {
                            const waitMs = retryDelays[attempt - 1] + Math.floor(Math.random() * 300);
                            const okWait = await sleepAbort(waitMs);
                            if (!okWait || mySeq !== liveDialogPlaySeq || player.isStopped()) return;
                            st.frames = [];
                            st.gotAudio = false;
                            st.errorMsg = '';
                        }
                        let attemptGotAudio = false;
                        let attemptResp = null;
                        let attemptData = {};
                        let attemptThrown = null;
                        try {
                            attemptResp = await window.invokeSupabaseEdgeFunctionStream('ai-translate', {
                                task: 'tts',
                                ttsMode: 'live_voiceover',
                                stream: true,
                                thinkingLevel: 'minimal',
                                text: chunkText,
                                voiceName: liveDialogVoice,
                                username: auth.username,
                                passwordHash: auth.passwordHash,
                                requestId: _makeRequestId('live_tts')
                            }, {
                                signal: abortCtrl.signal,
                                onDelta: (delta) => {
                                    if (mySeq !== liveDialogPlaySeq || player.isStopped()) return;
                                    if (delta && delta.meta) applyMeta(delta.meta);
                                    if (delta && delta.audio) {
                                        attemptGotAudio = true;
                                        st.gotAudio = true;
                                        st.frames.push({ audio: delta.audio, mimeType: delta.mimeType || 'audio/L16;rate=24000' });
                                        drainOrdered();
                                        maybeStartNext();
                                    }
                                }
                            });
                            attemptData = (attemptResp && attemptResp.data) || {};
                            if (mySeq !== liveDialogPlaySeq || player.isStopped()) return;
                            if (attemptResp && attemptResp.ok) {
                                applyMeta(attemptData);
                                if (!attemptResp.streamed && attemptData.audioBase64) {
                                    attemptGotAudio = true;
                                    st.gotAudio = true;
                                    st.frames.push({ audio: attemptData.audioBase64, mimeType: attemptData.mimeType || 'audio/wav' });
                                }
                            }
                        } catch (err) {
                            if (mySeq !== liveDialogPlaySeq || player.isStopped() || (err && err.name === 'AbortError')) return;
                            attemptThrown = err;
                        }

                        if (!attemptThrown && attemptResp && attemptResp.ok && attemptGotAudio) {
                            chunkOk = true;
                            break;
                        }
                        st.errorMsg = attemptThrown ? '配音异常' : (attemptData.message || '配音失败');
                        if (st.pushedToPlayer > 0) break;
                        const canRetry = attempt < retryDelays.length
                            && (Boolean(attemptThrown) || isRetryable(attemptResp, attemptData) || !attemptGotAudio);
                        if (!canRetry) break;
                    }
                    if (!chunkOk && mySeq === liveDialogPlaySeq && !player.isStopped() && !abortCtrl.signal.aborted) {
                        hadChunkError = true;
                        if (!firstErrMsg) firstErrMsg = st.errorMsg || '配音失败';
                    }
                } finally {
                    st.done = true;
                    inFlight = Math.max(0, inFlight - 1);
                    drainOrdered();
                }
            };

            const maybeStartNext = () => {
                if (mySeq !== liveDialogPlaySeq || player.isStopped() || abortCtrl.signal.aborted) return;
                while (nextToStart < chunkStates.length && inFlight < 2) {
                    if (nextToStart === 0) {
                        const ci = nextToStart++;
                        chunkStates[ci].started = true;
                        inFlight++;
                        void runChunk(ci);
                    } else {
                        const prev = chunkStates[nextToStart - 1];
                        if ((prev.gotAudio || prev.done) && nextToStart <= activeDrainIdx + 1) {
                            const ci = nextToStart++;
                            chunkStates[ci].started = true;
                            inFlight++;
                            void runChunk(ci);
                        } else {
                            break;
                        }
                    }
                }
            };

            try {
                maybeStartNext();
                await allDonePromise;
                if (mySeq !== liveDialogPlaySeq) return;
                if (!player.hasStarted() && !player.isStopped()) {
                    player.stop();
                    _toast(firstErrMsg || '配音未返回有效音频');
                } else if (hadChunkError && !player.isStopped()) {
                    _toast(firstErrMsg ? `${firstErrMsg}（部分内容未能朗读）` : '部分内容配音失败，请稍后重试');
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
                text: turn.text,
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
            const ttsModelName = data.displayModel || 'Gemini 3.8 Flash-Lite TTS';
            const costNum = Number(data.cost) || 0;
            if (costNum > 0) {
                _updateCoinBalance(data, -costNum, `实时配音（${ttsModelName}）`);
                if (data.paidFallback) _toast(`已切 ${ttsModelName} 付费层 · ${costNum} 词币`);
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
        if (liveDialogStatus === 'connected' || liveDialogStatus === 'connecting' || liveDialogStatus === 'reconnecting') {
            const pendingAudio = liveDialogUseTtsVoiceover
                ? (liveDialogTtsPipeline && typeof liveDialogTtsPipeline.takeTurnCachedAudio === 'function' ? liveDialogTtsPipeline.takeTurnCachedAudio() : null)
                : (liveDialogSession && typeof liveDialogSession.takeTurnAudioCache === 'function' ? liveDialogSession.takeTurnAudioCache() : null);
            _commitPendingLiveDialogTurns(mDef, pendingAudio);
            if (liveDialogTtsPipeline) { liveDialogTtsPipeline.dispose(); liveDialogTtsPipeline = null; }
            if (liveDialogSession) { liveDialogSession.disconnect(); liveDialogSession = null; }
            liveDialogTtsSpeaking = false;
            liveDialogTtsLoading = false;
            liveDialogSyncedCaption = '';
            liveDialogSyncedTranscript = '';
            liveDialogPendingCommit = false;
            liveDialogStatus = 'idle';
            liveDialogMuted = false;
            renderStage();
            return;
        }
        const auth = _getAuthInfo();
        if (!auth.isLoggedIn) { _toast('请先登录'); return; }
        if (!auth.authorized) { _toast('仅限授权 Pro 会员'); return; }
        openPopover = null;
        liveDialogStatus = 'connecting';
        liveDialogCurrUser = '';
        liveDialogCurrAssistant = '';
        liveDialogCurrThought = '';
        liveDialogTtsLoading = false;
        liveDialogSyncedCaption = '';
        liveDialogSyncedTranscript = '';
        liveDialogPendingCommit = false;
        liveDialogLastTtsModel = '';
        liveDialogPaidFallbackNotified = false;
        renderStage();

        // 启动流式分句流水线预取 + AudioContext 环形播放（限并发 2 + 自动重试 + 字幕播放帧同步）
        if (liveDialogUseTtsVoiceover && typeof window.AiLiveAudio.createTtsPipeline === 'function') {
            if (liveDialogTtsPipeline) { try { liveDialogTtsPipeline.dispose(); } catch (e) { } }
            const hasStreamFn = typeof window.invokeSupabaseEdgeFunctionStream === 'function';
            liveDialogTtsPipeline = window.AiLiveAudio.createTtsPipeline({
                maxConcurrent: 2,
                fetchChunkStream: hasStreamFn ? async (chunkText, { signal, onMeta, onAudioFrame }) => {
                    const resp = await window.invokeSupabaseEdgeFunctionStream('ai-translate', {
                        task: 'tts',
                        ttsMode: 'live_voiceover',
                        stream: true,
                        isStreamChunk: true,
                        thinkingLevel: 'minimal',
                        text: chunkText,
                        voiceName: liveDialogVoice,
                        username: auth.username,
                        passwordHash: auth.passwordHash,
                        requestId: _makeRequestId('live_tts')
                    }, {
                        signal,
                        onDelta: (delta) => {
                            if (delta && delta.meta && typeof onMeta === 'function') {
                                onMeta(delta.meta);
                            }
                            if (delta && delta.audio && typeof onAudioFrame === 'function') {
                                onAudioFrame(delta.audio, delta.mimeType || 'audio/L16;rate=24000');
                            }
                        }
                    });
                    const data = (resp && resp.data) || {};
                    if (!resp || !resp.ok) {
                        const err = new Error(data.message || '配音分段失败');
                        err.httpStatus = resp ? resp.status : 0;
                        err.code = data.status || '';
                        throw err;
                    }
                    if (!resp.streamed && data.audioBase64 && typeof onAudioFrame === 'function') {
                        if (typeof onMeta === 'function') onMeta(data);
                        onAudioFrame(data.audioBase64, data.mimeType || 'audio/wav');
                    }
                    return data;
                } : null,
                fetchChunkAudio: async (chunkText, signal) => {
                    const resp = await window.invokeSupabaseEdgeFunction('ai-translate', {
                        task: 'tts',
                        ttsMode: 'live_voiceover',
                        isStreamChunk: true,
                        thinkingLevel: 'minimal',
                        text: chunkText,
                        voiceName: liveDialogVoice,
                        username: auth.username,
                        passwordHash: auth.passwordHash,
                        requestId: _makeRequestId('live_tts')
                    }, { signal });
                    const data = (resp && resp.data) || {};
                    if (!resp || !resp.ok || data.status !== 'ok' || !data.audioBase64) {
                        const err = new Error(data.message || '配音分段失败');
                        err.httpStatus = resp ? resp.status : 0;
                        err.code = data.status || '';
                        throw err;
                    }
                    return data;
                },
                onChunkMeta: (data) => {
                    liveDialogLastTtsModel = data.displayModel || 'Gemini 3.8 Flash-Lite TTS';
                },
                onLoadingChange: (isLoad) => {
                    liveDialogTtsLoading = Boolean(isLoad);
                    if (!liveDialogShowTranscript) {
                        _syncLiveCaptionAndOrbDom();
                    } else {
                        _patchLiveDialogTranscriptDom('assistant');
                    }
                },
                onChunkPlayStart: ({ text, cumulativeText } = {}) => {
                    liveDialogTtsLoading = false;
                    if (text) liveDialogSyncedCaption = text;
                    if (cumulativeText) liveDialogSyncedTranscript = cumulativeText;
                    if (!liveDialogShowTranscript) {
                        _syncLiveCaptionAndOrbDom();
                    } else {
                        _patchLiveDialogTranscriptDom('assistant');
                    }
                },
                onTurnAudioComplete: (cachedAudio) => {
                    liveDialogTtsLoading = false;
                    if (liveDialogPendingCommit) {
                        liveDialogPendingCommit = false;
                        liveDialogSyncedCaption = '';
                        liveDialogSyncedTranscript = '';
                        _commitPendingLiveDialogTurns(mDef, cachedAudio);
                        if (liveDialogShowTranscript) {
                            renderStage();
                        } else {
                            _syncLiveCaptionAndOrbDom();
                        }
                    } else {
                        if (cachedAudio && cachedAudio.base64 && liveDialogTurns.length > 0) {
                            for (let i = liveDialogTurns.length - 1; i >= 0; i--) {
                                if (liveDialogTurns[i] && liveDialogTurns[i].role === 'assistant') {
                                    if (!liveDialogTurns[i].audioCache) liveDialogTurns[i].audioCache = cachedAudio;
                                    break;
                                }
                            }
                        }
                        if (!liveDialogCurrAssistant.trim()) {
                            liveDialogSyncedCaption = '';
                            liveDialogSyncedTranscript = '';
                            if (!liveDialogShowTranscript) {
                                _syncLiveCaptionAndOrbDom();
                            }
                        }
                    }
                },
                onOutputLevel: (rms) => {
                    if (liveDialogSession && typeof liveDialogSession.setExternalOutputLevel === 'function') {
                        liveDialogSession.setExternalOutputLevel(rms);
                    }
                },
                onSpeakingChange: (isSpk) => {
                    const prev = liveDialogTtsSpeaking;
                    liveDialogTtsSpeaking = Boolean(isSpk);
                    if (prev && !liveDialogTtsSpeaking) {
                        liveDialogLastPlaybackEndedAt = performance.now();
                    }
                    if (liveDialogSession && typeof liveDialogSession.setExternalSpeaking === 'function') {
                        liveDialogSession.setExternalSpeaking(liveDialogTtsSpeaking);
                    }
                    _syncLiveCaptionAndOrbDom();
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
            liveDialogLastPlaybackEndedAt = 0;
            liveDialogLastAssistantText = '';
            const _isEchoTranscriptSuppressed = (candidateText) => {
                const nowMs = performance.now();
                const inEchoGuardWindow = liveDialogTtsSpeaking || (liveDialogLastPlaybackEndedAt > 0 && (nowMs - liveDialogLastPlaybackEndedAt) < 1500);
                if (!inEchoGuardWindow) return false;
                const recentText = liveDialogCurrAssistant.trim() || liveDialogLastAssistantText;
                return _isLikelyAssistantEcho(candidateText, recentText);
            };
            const sess = window.AiLiveAudio.createLiveSession({
                suppressNativeAudio: Boolean(liveDialogUseTtsVoiceover),
                allowInterrupt: Boolean(liveDialogAllowInterrupt),
                echoTailMs: 520,
                noiseGateThreshold: 0.014,
                noiseGateHoldMs: 360,
                noiseGateFloorGain: 0.14,
                onLocalBargeIn: () => {
                    flushedForGeneration = false;
                    liveDialogPendingCommit = false;
                    liveDialogTtsLoading = false;
                    liveDialogSyncedCaption = '';
                    liveDialogSyncedTranscript = '';
                    if (liveDialogTtsPipeline) {
                        try { liveDialogTtsPipeline.cancel(); } catch (e) { }
                    }
                    if (!liveDialogShowTranscript) {
                        _syncLiveCaptionAndOrbDom();
                    } else {
                        renderStage();
                    }
                },
                getHistoryTurns: () => liveDialogTurns
                    .filter(t => t && String(t.text || '').trim())
                    .map(t => ({
                        role: t.role === 'user' ? 'user' : 'model',
                        text: String(t.text).trim()
                    })),
                onStatus: (st) => {
                    if (st === 'connected') {
                        liveDialogStatus = 'connected';
                        renderStage();
                    } else if (st === 'reconnecting') {
                        liveDialogStatus = 'reconnecting';
                        _syncLiveCaptionAndOrbDom();
                    }
                },
                onMeta: (meta) => {
                    if (meta && meta.modelStatus && typeof window.updateHubAiModelRuntimeState === 'function') {
                        window.updateHubAiModelRuntimeState(mDef.value, meta.modelStatus);
                    }
                    if (meta && meta.quota && typeof window.applyHubAiQuotaSnapshot === 'function') {
                        window.applyHubAiQuotaSnapshot(meta.quota);
                    }
                    if (meta && (meta.paidTierFallback || meta.tierNotice)) {
                        _toast(meta.tierNotice || '免费层已用完，已切付费层（消耗增加）');
                    }
                    const costNum = Number(meta.cost) || 0;
                    if (costNum > 0) {
                        _updateCoinBalance(meta, -costNum, `实时对话（${meta.displayModel || mDef.label}）`);
                    }
                },
                onInterrupted: () => {
                    flushedForGeneration = false;
                    liveDialogPendingCommit = false;
                    liveDialogTtsLoading = false;
                    liveDialogSyncedCaption = '';
                    liveDialogSyncedTranscript = '';
                    const interruptedAudio = liveDialogUseTtsVoiceover
                        ? (liveDialogTtsPipeline && typeof liveDialogTtsPipeline.takeTurnCachedAudio === 'function' ? liveDialogTtsPipeline.takeTurnCachedAudio() : null)
                        : (liveDialogSession && typeof liveDialogSession.takeTurnAudioCache === 'function' ? liveDialogSession.takeTurnAudioCache() : null);
                    if (liveDialogTtsPipeline) liveDialogTtsPipeline.cancel();
                    if (liveDialogCurrUser.trim() || liveDialogCurrAssistant.trim() || (interruptedAudio && interruptedAudio.base64)) {
                        _commitPendingLiveDialogTurns(mDef, interruptedAudio);
                    }
                    if (liveDialogShowTranscript) {
                        renderStage();
                    } else {
                        _syncLiveCaptionAndOrbDom();
                    }
                },
                onNativeSpeakingChange: (isSpk) => {
                    if (liveDialogUseTtsVoiceover) return;
                    const prev = liveDialogTtsSpeaking;
                    liveDialogTtsSpeaking = Boolean(isSpk);
                    if (prev && !liveDialogTtsSpeaking) {
                        liveDialogLastPlaybackEndedAt = performance.now();
                    }
                    _syncLiveCaptionAndOrbDom();
                },
                onInterimTranscript: (text) => {
                    if (!text) return;
                    if (_isEchoTranscriptSuppressed(text)) return;
                    liveDialogCurrUser = text;
                    if (!liveDialogShowTranscript) {
                        if (!liveDialogCurrAssistant.trim() && !liveDialogSyncedCaption) {
                            _syncLiveCaptionAndOrbDom();
                            return;
                        }
                    } else if (_patchLiveDialogTranscriptDom('user')) {
                        return;
                    }
                    renderStage();
                },
                onInputTranscript: (chunk) => {
                    if (!chunk) return;
                    if (_isEchoTranscriptSuppressed(liveDialogCurrUser + chunk) || _isEchoTranscriptSuppressed(chunk)) return;
                    liveDialogCurrUser += chunk;
                    if (!liveDialogShowTranscript) {
                        if (!liveDialogCurrAssistant.trim() && !liveDialogSyncedCaption) {
                            _syncLiveCaptionAndOrbDom();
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
                    liveDialogPendingCommit = false;
                    liveDialogCurrAssistant += chunk;
                    liveDialogLastAssistantText = liveDialogCurrAssistant;
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline) {
                        if (!liveDialogSyncedCaption) liveDialogTtsLoading = true;
                        liveDialogTtsPipeline.pushTextDelta(chunk);
                    }
                    if (!liveDialogShowTranscript) {
                        _syncLiveCaptionAndOrbDom();
                        return;
                    } else if (_patchLiveDialogTranscriptDom('assistant')) {
                        return;
                    }
                    renderStage();
                },
                onTextDelta: (chunk) => {
                    if (receivedOutputTranscript) return;
                    flushedForGeneration = false;
                    liveDialogPendingCommit = false;
                    liveDialogCurrAssistant += chunk;
                    liveDialogLastAssistantText = liveDialogCurrAssistant;
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline) {
                        if (!liveDialogSyncedCaption) liveDialogTtsLoading = true;
                        liveDialogTtsPipeline.pushTextDelta(chunk);
                    }
                    if (!liveDialogShowTranscript) {
                        _syncLiveCaptionAndOrbDom();
                        return;
                    } else if (_patchLiveDialogTranscriptDom('assistant')) {
                        return;
                    }
                    renderStage();
                },
                onThoughtDelta: (chunk) => {
                    liveDialogCurrThought += chunk;
                    if (!liveDialogShowTranscript) {
                        if (!liveDialogCurrAssistant.trim() && !liveDialogSyncedCaption) {
                            _syncLiveCaptionAndOrbDom();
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
                    if (liveDialogUseTtsVoiceover && liveDialogTtsPipeline && typeof liveDialogTtsPipeline.isBusy === 'function' && liveDialogTtsPipeline.isBusy()) {
                        liveDialogPendingCommit = true;
                        return;
                    }
                    liveDialogPendingCommit = false;
                    liveDialogTtsLoading = false;
                    liveDialogSyncedCaption = '';
                    liveDialogSyncedTranscript = '';
                    const turnAudio = liveDialogUseTtsVoiceover
                        ? (liveDialogTtsPipeline && typeof liveDialogTtsPipeline.takeTurnCachedAudio === 'function' ? liveDialogTtsPipeline.takeTurnCachedAudio() : null)
                        : (sess && typeof sess.takeTurnAudioCache === 'function' ? sess.takeTurnAudioCache() : null);
                    _commitPendingLiveDialogTurns(mDef, turnAudio);
                    if (liveDialogShowTranscript) {
                        renderStage();
                    } else {
                        _syncLiveCaptionAndOrbDom();
                    }
                },
                onLevel: (lvl) => _updateLevelMeter('hub-ai-livedialog-wave', lvl),
                onError: (err) => _toast((err && err.message) || '连接中断'),
                onClose: () => {
                    if (liveDialogSession === sess) {
                        const closeAudio = liveDialogUseTtsVoiceover
                            ? (liveDialogTtsPipeline && typeof liveDialogTtsPipeline.takeTurnCachedAudio === 'function' ? liveDialogTtsPipeline.takeTurnCachedAudio() : null)
                            : (sess && typeof sess.takeTurnAudioCache === 'function' ? sess.takeTurnAudioCache() : null);
                        _commitPendingLiveDialogTurns(mDef, closeAudio);
                        if (liveDialogTtsPipeline) { try { liveDialogTtsPipeline.dispose(); } catch (e) { } liveDialogTtsPipeline = null; }
                        liveDialogTtsSpeaking = false;
                        liveDialogTtsLoading = false;
                        liveDialogSyncedCaption = '';
                        liveDialogSyncedTranscript = '';
                        liveDialogPendingCommit = false;
                        liveDialogSession = null;
                        liveDialogStatus = 'idle';
                        liveDialogMuted = false;
                        renderStage();
                    }
                }
            });
            liveDialogSession = sess;
            const historyTurns = liveDialogTurns
                .filter(t => t && String(t.text || '').trim())
                .map(t => ({
                    role: t.role === 'user' ? 'user' : 'model',
                    text: String(t.text).trim()
                }));
            const effectiveThinkingLevel = _getEffectiveLiveThinkingLevel(mDef) || 'minimal';
            await sess.connect({
                model: mDef.value,
                thinkingLevel: effectiveThinkingLevel,
                voiceName: liveDialogVoice,
                useTtsVoiceover: Boolean(liveDialogUseTtsVoiceover),
                allowInterrupt: Boolean(liveDialogAllowInterrupt),
                username: auth.username,
                passwordHash: auth.passwordHash,
                requestId: _makeRequestId('live_dlg'),
                historyTurns
            });
        } catch (err) {
            if (liveDialogTtsPipeline) { try { liveDialogTtsPipeline.dispose(); } catch (e) { } liveDialogTtsPipeline = null; }
            if (liveDialogSession) { try { liveDialogSession.disconnect(); } catch (e) { } liveDialogSession = null; }
            liveDialogTtsSpeaking = false;
            liveDialogStatus = 'idle';
            renderStage();
            if (!_handleMaybeReauthError(err)) {
                _toast((err && err.message) || '启动失败');
            }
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
        if (session.liveThinkingLevel && LIVE_THINKING_LEVELS.some(v => v.value === session.liveThinkingLevel)) {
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
        playDictateDraftAloud,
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
        setLiveAllowInterrupt,
        toggleLiveAllowInterrupt,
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
