/**
 * 学习主站大厅与导航中枢
 * Module: assets/js/views/hub.js
 */

let toastTimer = null;
function showToast(text, duration = 2600) {
    const snackbar = document.getElementById('snackbar');
    if (!snackbar) return;
    if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
    }
    const ms = (typeof duration === 'number' && !isNaN(duration) && duration > 0) ? duration : 2800;
    snackbar.innerText = text;
    snackbar.classList.add('show');
    toastTimer = setTimeout(() => {
        snackbar.classList.remove('show');
        toastTimer = null;
    }, ms);
}

let currentView = 'view-auth';
window.currentView = currentView;
let previousView = 'view-hub';
window.previousView = previousView;
let pendingBackClickAt = 0;
let activeDomTransitionCleanup = null;
let activeDomTransitionDirection = null;
if (typeof window !== 'undefined' && !window.__viewScrollPositions) {
    window.__viewScrollPositions = {};
}

function getScrollStateKey(viewId, subviewKey = null) {
    const sub = subviewKey || resolveCurrentSubviewKey(viewId);
    return `${viewId || 'view-hub'}::${sub || 'main'}`;
}

function saveScrollPositionForState(viewId, subviewKey = null) {
    if (typeof window === 'undefined' || !viewId) return;
    if (!window.__viewScrollPositions) window.__viewScrollPositions = {};
    const y = Math.max(0, window.scrollY || (document.documentElement && document.documentElement.scrollTop) || (document.body && document.body.scrollTop) || 0);
    window.__viewScrollPositions[getScrollStateKey(viewId, subviewKey)] = y;
}
window.saveScrollPositionForState = saveScrollPositionForState;

function getSavedScrollPositionForState(viewId, subviewKey = null) {
    if (typeof window === 'undefined' || !viewId) return 0;
    const key = getScrollStateKey(viewId, subviewKey);
    return (window.__viewScrollPositions && typeof window.__viewScrollPositions[key] === 'number')
        ? Math.max(0, window.__viewScrollPositions[key])
        : 0;
}
window.getSavedScrollPositionForState = getSavedScrollPositionForState;

function restoreScrollPositionForState(viewId, subviewKey = null) {
    if (typeof window === 'undefined' || !viewId) return 0;
    if (window.__deferScrollRestoreForSwipeBack) return 0;
    const savedY = getSavedScrollPositionForState(viewId, subviewKey);
    window.scrollTo({ top: savedY, behavior: 'instant' });
    try {
        if (document.documentElement) document.documentElement.scrollTop = savedY;
        if (document.body) document.body.scrollTop = savedY;
    } catch (e) { }
    if (savedY > 0 && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
            if (window.__deferScrollRestoreForSwipeBack) return;
            const curY = window.scrollY || (document.documentElement && document.documentElement.scrollTop) || (document.body && document.body.scrollTop) || 0;
            if (Math.abs(curY - savedY) > 2) {
                window.scrollTo({ top: savedY, behavior: 'instant' });
            }
        });
    }
    return savedY;
}
window.restoreScrollPositionForState = restoreScrollPositionForState;

function suppressChildTransitionsForNextFrame(el) {
    if (!el || !el.classList) return;
    if (el._suppressTransitionsRaf1) {
        cancelAnimationFrame(el._suppressTransitionsRaf1);
        el._suppressTransitionsRaf1 = 0;
    }
    if (el._suppressTransitionsRaf2) {
        cancelAnimationFrame(el._suppressTransitionsRaf2);
        el._suppressTransitionsRaf2 = 0;
    }
    el.classList.add('view-suppress-transitions');
    if (typeof requestAnimationFrame === 'function') {
        el._suppressTransitionsRaf1 = requestAnimationFrame(() => {
            el._suppressTransitionsRaf1 = 0;
            el._suppressTransitionsRaf2 = requestAnimationFrame(() => {
                el._suppressTransitionsRaf2 = 0;
                el.classList.remove('view-suppress-transitions');
            });
        });
    } else {
        setTimeout(() => el.classList.remove('view-suppress-transitions'), 32);
    }
}
window.suppressChildTransitionsForNextFrame = suppressChildTransitionsForNextFrame;

function cancelActiveDomTransition() {
    if (typeof activeDomTransitionCleanup === 'function') {
        const fn = activeDomTransitionCleanup;
        activeDomTransitionCleanup = null;
        activeDomTransitionDirection = null;
        fn();
    } else {
        activeDomTransitionDirection = null;
    }
}

function isMobilePageTransitionViewport() {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') {
        try {
            return window.matchMedia('(max-width: 767px)').matches;
        } catch (e) { }
    }
    return window.innerWidth <= 767;
}
window.isMobilePageTransitionViewport = isMobilePageTransitionViewport;

function isReducedMotionActive() {
    if (typeof document !== 'undefined') {
        if (document.documentElement.classList.contains('reduce-motion')) return true;
        if (document.body && document.body.classList.contains('reduce-motion')) return true;
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        try {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
        } catch (e) { }
    }
    return false;
}
window.isReducedMotionActive = isReducedMotionActive;

function isRootNavState(viewId, subviewKey = 'main') {
    if (viewId === 'view-hub') return true;
    if (viewId === 'view-me') return subviewKey === 'main';
    if (viewId === 'view-settings') return subviewKey === 'main';
    return false;
}

function resolveCurrentSubviewKey(viewId) {
    if (typeof document === 'undefined') return 'main';
    if (viewId === 'view-me') {
        const activeSub = document.querySelector('#view-me .me-subview.active');
        return (!activeSub || activeSub.id === 'me-subview-main')
            ? 'main'
            : activeSub.id.replace(/^settings-subview-/, '');
    }
    if (viewId === 'view-settings') {
        const activeSub = document.querySelector('#view-settings .settings-subview.active');
        return (!activeSub || activeSub.id === 'settings-subview-main')
            ? 'main'
            : activeSub.id.replace(/^settings-subview-/, '');
    }
    return 'main';
}

function updateNavVisibilityForState(viewId = null, subviewKey = null) {
    if (typeof document === 'undefined' || !document.body) return;
    const resolvedView = viewId || (typeof window !== 'undefined' && window.currentView) || 'view-hub';
    const resolvedSub = subviewKey || resolveCurrentSubviewKey(resolvedView);
    const isMobile = isMobilePageTransitionViewport();
    const isLoggedOutAuth = (typeof currentUser !== 'undefined' ? !currentUser : false) && resolvedView === 'view-auth';

    let shouldHideNav = false;
    if (isMobile) {
        // 手机端：仅首页、个人中心主页、设置主页保留底部栏；进入所有新页面与二级子页面一律隐藏底部栏/左侧栏
        shouldHideNav = !isRootNavState(resolvedView, resolvedSub) || isLoggedOutAuth;
    } else {
        const hideNavViews = ['view-auth', 'view-single', 'view-game', 'view-local-duel', 'view-dictation', 'view-riddle', 'view-shici', 'view-search', 'view-translator', 'view-book-selector', 'view-manage-books', 'view-book-content', 'view-online', 'view-result', 'view-leaderboard', 'view-riddle-history', 'view-activity', 'view-activity-detail', 'view-shop', 'view-coin-rules', 'view-mailbox'];
        shouldHideNav = hideNavViews.includes(resolvedView) || isLoggedOutAuth;
    }

    if (shouldHideNav) {
        document.body.classList.remove('has-nav');
        document.body.classList.add('nav-hidden');
    } else {
        document.body.classList.add('has-nav');
        document.body.classList.remove('nav-hidden');
    }
}
window.updateNavVisibilityForState = updateNavVisibilityForState;

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('resize', () => {
        updateNavVisibilityForState();
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => syncRootScrollBounds());
        } else {
            syncRootScrollBounds();
        }
    }, { passive: true });
    window.addEventListener('orientationchange', () => {
        updateNavVisibilityForState();
        setTimeout(() => syncRootScrollBounds(), 120);
    }, { passive: true });
}

function getEffectiveElementZoom(el, rect = null) {
    const r = rect || (el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null);
    if (el && el.offsetWidth > 0 && r && r.width > 0) {
        const ratio = r.width / el.offsetWidth;
        if (Number.isFinite(ratio) && ratio > 0.25 && ratio < 4) {
            return ratio;
        }
    }
    if (typeof document !== 'undefined' && document.body && document.body.style && document.body.style.zoom) {
        const parsed = parseFloat(document.body.style.zoom);
        if (Number.isFinite(parsed) && parsed > 0.25 && parsed < 4) {
            return parsed;
        }
    }
    return 1;
}

function getFixedContainingBlockRect(el) {
    if (typeof window === 'undefined' || !el) return { left: 0, top: 0 };
    let cur = el.parentElement;
    while (cur && cur !== document.documentElement) {
        if (cur !== document.body && typeof window.getComputedStyle === 'function') {
            const st = window.getComputedStyle(cur);
            const hasTransform = st.transform && st.transform !== 'none';
            const hasPerspective = st.perspective && st.perspective !== 'none';
            const hasFilter = st.filter && st.filter !== 'none';
            const willChange = st.willChange || '';
            const hasWillChange = /\b(transform|perspective|filter)\b/.test(willChange);
            const contain = st.contain || '';
            const hasContain = /\b(layout|paint|strict|content)\b/.test(contain);
            if (hasTransform || hasPerspective || hasFilter || hasWillChange || hasContain) {
                return cur.getBoundingClientRect();
            }
        }
        cur = cur.parentElement;
    }
    return { left: 0, top: 0 };
}

function measureElementForFixedLayer(el, fallbackViewportHeight = 0) {
    const rect = (el && typeof el.getBoundingClientRect === 'function')
        ? el.getBoundingClientRect()
        : { top: 0, left: 0, width: 0, height: 0 };
    const zoomScale = getEffectiveElementZoom(el, rect);
    const cbRect = getFixedContainingBlockRect(el);
    const width = (el && el.offsetWidth > 0) ? el.offsetWidth : (rect.width / zoomScale);
    const innerH = fallbackViewportHeight
        || (typeof window !== 'undefined' ? window.innerHeight : 0)
        || (typeof document !== 'undefined' && document.documentElement ? document.documentElement.clientHeight : 0)
        || 0;
    const minHeight = Math.max(
        (el && el.offsetHeight) || 0,
        (rect.height || 0) / zoomScale,
        innerH / zoomScale
    );
    return {
        top: ((rect.top || 0) - (cbRect.top || 0)) / zoomScale,
        left: ((rect.left || 0) - (cbRect.left || 0)) / zoomScale,
        width,
        minHeight,
        zoomScale,
        cbRect
    };
}
window.measureElementForFixedLayer = measureElementForFixedLayer;

let containerHeightLockToken = 0;

function syncRootScrollBounds() {
    if (typeof document === 'undefined') return;
    const containerEl = document.querySelector('.container');
    const isTransitioning = Boolean(
        activeDomTransitionCleanup ||
        document.documentElement.classList.contains('dom-back-transition') ||
        document.documentElement.classList.contains('dom-forward-transition') ||
        document.documentElement.classList.contains('swipe-back-active')
    );
    if (!isTransitioning && containerEl) {
        if (containerEl.style.minHeight) containerEl.style.minHeight = '';
        if (containerEl.style.height) containerEl.style.height = '';
        if (containerEl.style.maxHeight) containerEl.style.maxHeight = '';
    }
    if (!isTransitioning) {
        const activeView = document.querySelector('.view.active');
        if (activeView) {
            if (activeView.style.height) activeView.style.height = '';
            if (activeView.style.minHeight) activeView.style.minHeight = '';
            if (activeView.style.maxHeight) activeView.style.maxHeight = '';
            if (activeView.style.top) activeView.style.top = '';
            if (activeView.style.left) activeView.style.left = '';
            if (activeView.style.width) activeView.style.width = '';
        }
        // 触发根滚动容器重新计算可滚动高度，避免视图从 content-visibility: hidden 恢复或过渡结束后滚动条长度滞留旧值
        void document.documentElement.scrollHeight;
    }
}
window.syncRootScrollBounds = syncRootScrollBounds;

function lockContainerHeightForLayering(referenceEl, zoomScale = 1) {
    if (typeof document === 'undefined') return () => {};
    const containerEl = (referenceEl && typeof referenceEl.closest === 'function' ? referenceEl.closest('.container') : null)
        || document.querySelector('.container');
    if (!containerEl) return () => {};
    const token = ++containerHeightLockToken;
    const rect = typeof containerEl.getBoundingClientRect === 'function' ? containerEl.getBoundingClientRect() : null;
    const lockedHeight = Math.max(
        containerEl.offsetHeight || 0,
        rect && rect.height ? (rect.height / (zoomScale || 1)) : 0
    );
    if (lockedHeight > 0) {
        containerEl.style.minHeight = `${lockedHeight}px`;
    }
    let released = false;
    return () => {
        if (released) return;
        released = true;
        if (token === containerHeightLockToken) {
            containerEl.style.minHeight = '';
        }
    };
}

function computeSwipeBackSettleDuration({ viewportWidth = 375, progress = 0, velocityX = 0, shouldCommit = true, reduced = false } = {}) {
    if (reduced) return 0;
    const width = Math.max(280, Number(viewportWidth) || 375);
    const p = Math.max(0, Math.min(1, Number(progress) || 0));
    const v = Math.max(0, Math.min(2.4, Number(velocityX) || 0));
    // 页面越宽基准时间越充裕、左滑力度越大（速度越快）收尾越利落，保持视觉速度从容自然
    const widthFactor = Math.max(0.85, Math.min(1.42, width / 390));
    const remainingRatio = shouldCommit ? Math.max(0.08, 1 - p) : Math.max(0.08, p);
    const distanceFactor = 0.5 + 0.5 * Math.sqrt(remainingRatio);
    const velocityFactor = shouldCommit
        ? (1 / (1 + v * 0.38))
        : (1 / (1 + Math.min(1.0, v) * 0.22));
    const baseMs = shouldCommit ? 480 : 380;
    const raw = Math.round(baseMs * widthFactor * distanceFactor * velocityFactor);
    return Math.max(shouldCommit ? 250 : 210, Math.min(580, raw));
}
window.computeSwipeBackSettleDuration = computeSwipeBackSettleDuration;

function runTwoLayerPageTransition(direction, updateDom, fromEl = null, toEl = null, options = {}) {
    if (typeof updateDom !== 'function') return;

    const invokeCallback = (fn) => {
        if (typeof fn === 'function') {
            try { fn(); } catch (err) { console.error(err); }
        }
    };

    if (activeDomTransitionCleanup) {
        cancelActiveDomTransition();
    }

    if (window.__skipNextBackAnimation) {
        window.__skipNextBackAnimation = false;
        if (toEl) toEl.classList.add('no-enter-anim');
        updateDom();
        invokeCallback(options && options.onAfterDomUpdate);
        invokeCallback(options && options.onTransitionEnd);
        return;
    }

    // 宽屏设备（>= 768px）与减弱动态效果模式均不播放页面滑入/返回动画
    if (!isMobilePageTransitionViewport() || isReducedMotionActive() || !fromEl || !toEl || fromEl === toEl) {
        if (direction === 'back' && toEl) {
            toEl.classList.add('no-enter-anim');
            updateDom();
            invokeCallback(options && options.onAfterDomUpdate);
        } else {
            updateDom();
            invokeCallback(options && options.onAfterDomUpdate);
        }
        invokeCallback(options && options.onTransitionEnd);
        return;
    }

    const isBack = (direction === 'back');
    const docClass = isBack ? 'dom-back-transition' : 'dom-forward-transition';
    const outClass = isBack ? 'page-back-outgoing-layer' : 'page-forward-outgoing-layer';
    const inClass = isBack ? 'page-back-incoming-layer' : 'page-forward-incoming-layer';
    const primaryAnimEl = isBack ? fromEl : toEl;

    const docEl = document.documentElement;
    const metrics = measureElementForFixedLayer(fromEl, window.innerHeight || 0);
    const rawViewportW = window.innerWidth || document.documentElement.clientWidth || 375;
    const zoomScale = metrics.zoomScale || 1;
    // 确保退出层连同其左侧 ::before 背景延伸（-24px）与阴影（-36px）彻底移出屏幕右边缘
    const fullSlideDistance = Math.ceil((rawViewportW / zoomScale) + Math.max(80, Math.abs(metrics.left || 0) + 80));
    const unlockContainer = lockContainerHeightForLayering(fromEl, zoomScale);
    docEl.classList.add(docClass);
    // 先锁定退出层固定定位与过渡类，再执行 updateDom 移除 .active，防止退出层在切页瞬间掉入 :not(.active) 塌陷为 height:0 / content-visibility:hidden
    fromEl.style.top = `${metrics.top}px`;
    fromEl.style.left = `${metrics.left}px`;
    fromEl.style.width = `${metrics.width}px`;
    fromEl.style.height = 'auto';
    fromEl.style.minHeight = `${metrics.minHeight}px`;
    fromEl.style.setProperty('--page-slide-out-x', `${fullSlideDistance}px`);
    fromEl.classList.add(outClass);

    // 提前给目标层加上 no-enter-anim 与过渡抑制类，避免子元素从隐藏态/旧尺寸过渡错位及过渡结束重放闪烁
    toEl.classList.add('no-enter-anim');
    suppressChildTransitionsForNextFrame(toEl);
    updateDom();

    // 在页面滑入动画类使目标层离屏偏移前先执行同步回调（如聚焦搜索框），防止 Safari/移动端拒绝聚焦离屏元素
    invokeCallback(options && options.onAfterDomUpdate);

    toEl.style.setProperty('--page-slide-in-x', `${fullSlideDistance}px`);
    toEl.classList.add(inClass);

    let finished = false;
    let fallbackTimer = null;
    const cleanup = () => {
        if (finished) return;
        finished = true;
        if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
        }
        if (activeDomTransitionCleanup === cleanup) {
            activeDomTransitionCleanup = null;
            activeDomTransitionDirection = null;
        }
        primaryAnimEl.removeEventListener('animationend', onAnimEnd);
        fromEl.classList.remove(outClass);
        fromEl.style.top = '';
        fromEl.style.left = '';
        fromEl.style.width = '';
        fromEl.style.height = '';
        fromEl.style.minHeight = '';
        fromEl.style.removeProperty('--page-slide-out-x');
        toEl.classList.remove(inClass);
        toEl.style.removeProperty('--page-slide-in-x');
        docEl.classList.remove(docClass);
        unlockContainer();
        syncRootScrollBounds();
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => syncRootScrollBounds());
        }
        invokeCallback(options && options.onTransitionEnd);
    };
    const onAnimEnd = (ev) => {
        if (ev.target !== primaryAnimEl) return;
        if (typeof AnimationEvent !== 'undefined' && 'animation' in AnimationEvent.prototype && ev.animation && ev.animation.effect && ev.animation.effect.pseudoElement) {
            return;
        }
        cleanup();
    };
    activeDomTransitionCleanup = cleanup;
    activeDomTransitionDirection = direction;
    primaryAnimEl.addEventListener('animationend', onAnimEnd);

    if (typeof primaryAnimEl.getAnimations === 'function' && primaryAnimEl.getAnimations().length === 0) {
        cleanup();
        return;
    }
    fallbackTimer = setTimeout(cleanup, isBack ? 560 : 480);
}

function runBackPageTransition(updateDom, fromEl = null, toEl = null, options = {}) {
    runTwoLayerPageTransition('back', updateDom, fromEl, toEl, options);
}
window.runBackPageTransition = runBackPageTransition;

function runForwardPageTransition(updateDom, fromEl = null, toEl = null, options = {}) {
    runTwoLayerPageTransition('forward', updateDom, fromEl, toEl, options);
}
window.runForwardPageTransition = runForwardPageTransition;

// 捕获阶段识别任意返回按钮点击，确保所有返回入口统一触发返回动画
if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
        const backBtn = e.target && e.target.closest ? e.target.closest('.nav-back-btn:not(.search-page-settings-btn)') : null;
        if (backBtn) {
            pendingBackClickAt = Date.now();
        }
    }, true);
}

function goBackToPreviousView(fallback = 'view-hub') {
    const prev = window.previousView || fallback;
    if (!prev || prev === currentView) {
        switchView(fallback, { direction: 'back' });
    } else {
        switchView(prev, { direction: 'back' });
    }
}
window.goBackToPreviousView = goBackToPreviousView;

function switchView(viewId, options = {}) {
    const ROOT_TAB_VIEWS = ['view-hub', 'view-me', 'view-settings'];
    const prevViewId = currentView;
    const isSameView = (prevViewId === viewId);
    const isPendingBack = Boolean(pendingBackClickAt && (Date.now() - pendingBackClickAt < 450));
    if (isPendingBack) pendingBackClickAt = 0;

    const fromEl = prevViewId ? document.getElementById(prevViewId) : null;
    const toEl = document.getElementById(viewId);
    const isInitialBoot = !fromEl || !fromEl.classList.contains('active');
    const skipTransition = Boolean(options && options.skipTransition);

    const isBackIntent = Boolean((options && options.direction === 'back') || isPendingBack);
    const isBack = !skipTransition && !isSameView && !isInitialBoot && isBackIntent;
    const isTabSwitch = Boolean(
        (options && options.isTabSwitch) ||
        (ROOT_TAB_VIEWS.includes(prevViewId) && ROOT_TAB_VIEWS.includes(viewId) && !(options && options.direction === 'forward') && !isPendingBack)
    );
    const isForward = !skipTransition && !isSameView && !isInitialBoot && !isBack && !isTabSwitch && (
        (options && options.direction === 'forward') || viewId !== 'view-hub'
    );

    const leavingSubKey = prevViewId ? resolveCurrentSubviewKey(prevViewId) : 'main';
    if (!isSameView && !isInitialBoot && prevViewId && !isBackIntent) {
        saveScrollPositionForState(prevViewId, leavingSubKey);
    }

    if (prevViewId && prevViewId !== viewId) {
        previousView = prevViewId;
        window.previousView = prevViewId;
    }
    currentView = viewId;
    window.currentView = viewId;

    const applyViewUpdate = () => {
        if (typeof resetAllGameAlertsAndFeedback === 'function') {
            resetAllGameAlertsAndFeedback();
        }

        // 学习时长计时器管理：进入学习/练习视图时开启计时，离开时结算保存（在线模式同屏对决不保存游玩数据）
        const isOnlineLocalDuel = (viewId === 'view-local-duel') && !(typeof isOfflineMode === 'function' && isOfflineMode());
        const studyTimerViews = ['view-single', 'view-shici', 'view-dictation', 'view-riddle', 'view-game', 'view-local-duel'];
        if (window.DailyStudyTracker) {
            if (studyTimerViews.includes(viewId) && !isOnlineLocalDuel) {
                window.DailyStudyTracker.startSessionTimer();
            } else {
                window.DailyStudyTracker.flushSessionTimer(false);
            }
        }

        // 同屏双人 PK 自动切换横屏沉浸态，离开该视图时自动恢复竖屏
        if (typeof window.setLocalDuelLandscapeMode === 'function') {
            window.setLocalDuelLandscapeMode(viewId === 'view-local-duel').catch(() => { });
        }

        // 离开 Wordle 视图时停止每日计时器，防止后台空转与持续写盘
        if (prevViewId === 'view-riddle' && viewId !== 'view-riddle' && typeof stopDailyTimer === 'function') {
            stopDailyTimer();
        }

        // 离开同屏对决视图时兜底清理计时器，防止后台泄露
        if (prevViewId === 'view-local-duel' && viewId !== 'view-local-duel' && typeof localDuelState !== 'undefined' && localDuelState) {
            if (localDuelState.clockTimer) { clearInterval(localDuelState.clockTimer); localDuelState.clockTimer = null; }
            if (localDuelState.p1) {
                if (localDuelState.p1.freezeTimer) { clearTimeout(localDuelState.p1.freezeTimer); localDuelState.p1.freezeTimer = null; }
                if (localDuelState.p1.freezeTick) { clearInterval(localDuelState.p1.freezeTick); localDuelState.p1.freezeTick = null; }
            }
            if (localDuelState.p2) {
                if (localDuelState.p2.freezeTimer) { clearTimeout(localDuelState.p2.freezeTimer); localDuelState.p2.freezeTimer = null; }
                if (localDuelState.p2.freezeTick) { clearInterval(localDuelState.p2.freezeTick); localDuelState.p2.freezeTick = null; }
            }
            localDuelState.active = false;
        }

        // 离开危机合约活动详情页时自动恢复竖屏
        if (viewId !== 'view-activity-detail' && typeof ActivityManager !== 'undefined' && ActivityManager._crisisDetailLandscapeActive && typeof ActivityManager._setCrisisDetailLandscape === 'function') {
            ActivityManager._setCrisisDetailLandscape(false);
        }

        const targetSubKey = (viewId === 'view-me')
            ? (window.__targetMeSubview || 'main')
            : 'main';
        updateNavVisibilityForState(viewId, targetSubKey);

        if (typeof updateNavActive === 'function') {
            const navKey = viewId === 'view-settings' ? 'settings' : (viewId === 'view-me' ? 'me' : 'home');
            updateNavActive(navKey);
        }

        const views = document.querySelectorAll('.view');
        for (let i = 0; i < views.length; i++) {
            const v = views[i];
            const isTarget = (v.id === viewId);
            if (isTarget) {
                if (!isSameView) suppressChildTransitionsForNextFrame(v);
                if (isTabSwitch) v.classList.remove('no-enter-anim');
                if (!v.classList.contains('active')) v.classList.add('active');
                v.inert = false;
                v.removeAttribute('aria-hidden');
            } else {
                if (v.classList.contains('active')) v.classList.remove('active');
                v.classList.remove('no-enter-anim');
                v.inert = true;
                v.setAttribute('aria-hidden', 'true');
            }
        }

        if (typeof window.syncHubAiViewportLock === 'function') {
            window.syncHubAiViewportLock();
        }

        if (viewId === 'view-hub') {
            const hubInp = document.getElementById('hub-search-input');
            if (hubInp) hubInp.value = '';
            const hubClear = document.getElementById('hub-search-clear-btn');
            if (hubClear) hubClear.style.display = 'none';
            const hubSuggs = document.getElementById('hub-search-suggestions');
            if (hubSuggs) hubSuggs.style.display = 'none';
            updateHub();
        } else if (viewId === 'view-auth') {
            if (typeof renderAuthView === 'function') renderAuthView();
        } else if (viewId === 'view-single') {
            if (typeof checkCardToolbarOverflow === 'function') {
                checkCardToolbarOverflow();
            }
        } else if (viewId === 'view-me') {
            const activeKey = window.__targetMeSubview || 'main';
            window.__targetMeSubview = null;
            const meSubviews = ['main', 'books', 'words', 'mastered', 'trash', 'export-data', 'items', 'account', 'detailed-stats', 'review-plan'];
            meSubviews.forEach(k => {
                const el = (k === 'main')
                    ? document.getElementById('me-subview-main')
                    : document.getElementById(`settings-subview-${k}`);
                if (el) {
                    const isActiveSub = (k === activeKey);
                    if (isActiveSub) {
                        // 进入个人中心视图时由 #view-me 统一承担入场动画，避免子视图叠加双重位移动画导致瞬间错位
                        el.classList.add('no-enter-anim');
                    } else {
                        el.classList.remove('no-enter-anim');
                    }
                    el.classList.toggle('active', isActiveSub);
                    el.inert = !isActiveSub;
                    if (isActiveSub) el.removeAttribute('aria-hidden');
                    else el.setAttribute('aria-hidden', 'true');
                }
            });
            if (typeof renderMeSubviewContent === 'function') {
                renderMeSubviewContent(activeKey);
            } else if (activeKey === 'main' && typeof renderMeView === 'function') {
                renderMeView();
            }
        } else if (viewId === 'view-settings') {
            if (typeof switchSettingsSubview === 'function') {
                const targetSub = window.__targetSettingsSubview || 'main';
                window.__targetSettingsSubview = null;
                const subEl = document.getElementById(`settings-subview-${targetSub}`);
                if (subEl) subEl.classList.add('no-enter-anim');
                switchSettingsSubview(targetSub, true, { preserveScroll: isBackIntent && targetSub === 'main' });
            }
        } else if (viewId === 'view-online') {
            const inRoomEl = document.getElementById('online-in-room');
            const isInRoom = inRoomEl && inRoomEl.style.display !== 'none' && typeof roomCode !== 'undefined' && roomCode;
            if (!isInRoom) {
                requestAnimationFrame(() => {
                    if (typeof fetchOnlineRoomsList === 'function') {
                        fetchOnlineRoomsList();
                    }
                });
            }
        } else if (viewId === 'view-search') {
            const searchInp = document.getElementById('search-page-input');
            if (!searchInp || !searchInp.value || !searchInp.value.trim()) {
                if (typeof showSearchHistoryView === 'function') {
                    showSearchHistoryView();
                }
            }
        } else if (viewId === 'view-riddle') {
            if (typeof restoreRiddleViewOverlays === 'function') {
                restoreRiddleViewOverlays();
            }
        }

        // 在线状态同步：除学习页面外均视为在线（免打扰除外）；进入/离开学习页面时立即刷新状态
        requestAnimationFrame(() => {
            if (!currentUser) return;
            if (typeof syncPresenceForCurrentView === 'function') {
                syncPresenceForCurrentView(viewId);
            } else if (typeof initGlobalPresence === 'function') {
                initGlobalPresence();
            }
        });

        if (isBackIntent) {
            restoreScrollPositionForState(viewId, targetSubKey);
        } else if (!window.__deferScrollRestoreForSwipeBack) {
            window.scrollTo({ top: 0, behavior: 'instant' });
        }

        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => syncRootScrollBounds());
        } else {
            syncRootScrollBounds();
        }
    };

    if (isBack) {
        runBackPageTransition(applyViewUpdate, fromEl, toEl, options);
    } else if (isForward) {
        runForwardPageTransition(applyViewUpdate, fromEl, toEl, options);
    } else if (window.__skipNextBackAnimation || skipTransition || (options && options.direction === 'back')) {
        window.__skipNextBackAnimation = false;
        if (toEl) toEl.classList.add('no-enter-anim');
        applyViewUpdate();
        if (options && typeof options.onAfterDomUpdate === 'function') {
            try { options.onAfterDomUpdate(); } catch (err) { console.error(err); }
        }
        if (options && typeof options.onTransitionEnd === 'function') {
            try { options.onTransitionEnd(); } catch (err) { console.error(err); }
        }
    } else {
        applyViewUpdate();
        if (options && typeof options.onAfterDomUpdate === 'function') {
            try { options.onAfterDomUpdate(); } catch (err) { console.error(err); }
        }
        if (options && typeof options.onTransitionEnd === 'function') {
            try { options.onTransitionEnd(); } catch (err) { console.error(err); }
        }
    }
}

let isNetworkOnline = (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') ? navigator.onLine : true;

function checkNetworkStatus(explicitState) {
    if (typeof explicitState === 'boolean') {
        isNetworkOnline = explicitState;
    } else {
        isNetworkOnline = (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') ? navigator.onLine : true;
    }

    if (typeof updateGlobalNetworkBadge === 'function') {
        if (!isNetworkOnline) {
            updateGlobalNetworkBadge('CLOSED');
        } else if (typeof currentConnectionQuality !== 'undefined' && (currentConnectionQuality === 'connected' || currentConnectionQuality === 'connecting' || currentConnectionQuality === 'degraded')) {
            updateGlobalNetworkBadge(currentConnectionQuality);
        } else {
            updateGlobalNetworkBadge('online');
        }
    } else {
        const badge = document.getElementById('hub-online-offline-badge');
        const badgeText = document.getElementById('hub-online-offline-text');
        if (badge && badgeText) {
            if (!isNetworkOnline) {
                badge.className = 'network-status-badge offline';
                badgeText.innerText = '离线';
            } else {
                badge.className = 'network-status-badge online';
                badgeText.innerText = '在线';
            }
        }
    }

    const btnOnline = document.getElementById('btn-enter-online');
    if (btnOnline) {
        if (isNetworkOnline) {
            btnOnline.disabled = false;
            btnOnline.title = '进入联机大厅';
            btnOnline.style.opacity = '1';
            btnOnline.style.cursor = 'pointer';
        } else {
            btnOnline.disabled = true;
            btnOnline.title = '当前无网络连接，联机不可用';
            btnOnline.style.opacity = '0.45';
            btnOnline.style.cursor = 'not-allowed';
        }
    }
}

function handleEnterOnlineClick() {
    if (typeof isSupabaseDisabled === 'function' && isSupabaseDisabled()) {
        if (typeof showToast === 'function') {
            showToast('B 站 Toy 端暂不支持远程联机，欢迎体验人机对战或同屏对决');
        }
        return;
    }
    if (!isNetworkOnline) {
        showToast('当前处于离线状态，远程联机不可用');
        return;
    }
    switchView('view-online');
}

window.addEventListener('online', () => {
    checkNetworkStatus(true);
    showToast('已恢复网络连接');
});

window.addEventListener('offline', () => {
    checkNetworkStatus(false);
    showToast('网络已断开');
});

// Safari / WebKit 页面从缓存恢复 (bfcache) 时及时纠正网络在线状态
window.addEventListener('pageshow', () => {
    checkNetworkStatus();
});

function isHubGuestUser() {
    const hasLoggedInProfile = Boolean(typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.isLoggedIn);
    const uname = (typeof currentUser !== 'undefined' && currentUser) ? String(currentUser) : '';
    return !hasLoggedInProfile || !uname || uname.startsWith('游客');
}

function syncHubDndUI() {
    const isDnd = (typeof isDoNotDisturbEnabled === 'function') ? isDoNotDisturbEnabled() : false;
    const dndBtn = document.getElementById('hub-dd-dnd-btn');
    const dndIcon = document.getElementById('hub-dd-dnd-icon');
    if (dndBtn) {
        dndBtn.setAttribute('aria-checked', isDnd ? 'true' : 'false');
        dndBtn.classList.toggle('is-dnd-active', isDnd);
        dndBtn.title = isDnd ? '免打扰已开启：点击恢复在线' : '开启免打扰：隐藏在线状态并拒收邀请';
    }
    if (dndIcon) {
        dndIcon.innerText = 'dark_mode';
        dndIcon.classList.toggle('filled', isDnd);
    }
}
window.syncHubDndUI = syncHubDndUI;

function toggleHubUserDropdown(event) {
    if (event) event.stopPropagation();
    // 游客状态下不需要下拉菜单，点击直接跳转登录页
    if (isHubGuestUser()) {
        closeHubUserDropdown();
        if (typeof switchView === 'function') {
            switchView('view-auth');
        }
        return;
    }
    const dd = document.getElementById('hub-user-dropdown');
    const pill = document.getElementById('hub-user-pill');
    if (!dd) return;
    const isVisible = dd.style.display === 'block';
    if (isVisible) {
        closeHubUserDropdown();
    } else {
        updateHub();
        syncHubDndUI();
        dd.style.display = 'block';
        if (pill) pill.setAttribute('aria-expanded', 'true');
    }
}

function closeHubUserDropdown(restoreFocus = false) {
    const dd = document.getElementById('hub-user-dropdown');
    const pill = document.getElementById('hub-user-pill');
    if (dd) dd.style.display = 'none';
    if (pill) {
        pill.setAttribute('aria-expanded', 'false');
        if (restoreFocus) pill.focus();
    }
}

function syncHubAppBarCompactState() {
    if (typeof document === 'undefined') return;
    const appBar = document.getElementById('hub-app-bar') || document.querySelector('#view-hub .app-bar');
    const titleBox = document.getElementById('hub-header-title-box');
    const actionsBox = document.getElementById('hub-appbar-actions');
    const userPill = document.getElementById('hub-user-pill');
    if (!appBar || !titleBox || !actionsBox || !userPill) return;

    const appBarStyle = window.getComputedStyle(appBar);
    const padL = parseFloat(appBarStyle.paddingLeft) || 0;
    const padR = parseFloat(appBarStyle.paddingRight) || 0;
    const availableW = appBar.clientWidth - padL - padR;
    if (availableW <= 0) return;

    // 先以完整态测量整行所需宽度，若一行放不下则收起用户胶囊为仅显示图标/头像
    userPill.classList.remove('compact-avatar-only');
    const neededW = titleBox.offsetWidth + actionsBox.scrollWidth + 10;
    if (neededW > availableW + 0.5) {
        userPill.classList.add('compact-avatar-only');
    }
}
window.syncHubAppBarCompactState = syncHubAppBarCompactState;

if (typeof window !== 'undefined') {
    window.addEventListener('resize', () => {
        syncHubAppBarCompactState();
    }, { passive: true });
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            syncHubAppBarCompactState();
        }).catch(() => { });
    }
    if (typeof ResizeObserver !== 'undefined') {
        const attachHubAppBarObserver = () => {
            const appBar = document.getElementById('hub-app-bar');
            const actionsBox = document.getElementById('hub-appbar-actions');
            if (!appBar || appBar._compactObserverAttached) return;
            appBar._compactObserverAttached = true;
            const ro = new ResizeObserver(() => {
                syncHubAppBarCompactState();
            });
            ro.observe(appBar);
            if (actionsBox) ro.observe(actionsBox);
            requestAnimationFrame(() => syncHubAppBarCompactState());
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', attachHubAppBarObserver);
        } else {
            attachHubAppBarObserver();
        }
    }
}

const DEFAULT_HOME_MODE_ORDER = [
    'mode-duel',
    'mode-single',
    'mode-shici',
    'mode-riddle',
    'mode-dictation',
    'mode-translator'
];

function getHomeLayoutConfig() {
    const def = {
        collapseSearchBar: false,
        collapseActivityCard: false,
        collapseLeaderboardCard: false,
        hiddenCards: [],
        modeOrder: [...DEFAULT_HOME_MODE_ORDER]
    };
    try {
        const raw = localStorage.getItem('vocab_home_layout_config');
        if (!raw) return def;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return def;
        const hidden = Array.isArray(parsed.hiddenCards)
            ? parsed.hiddenCards.filter(id => id !== 'hub-activity-entry-card' && id !== 'hub-leaderboard-entry-card')
            : [];
        let order = Array.isArray(parsed.modeOrder) ? parsed.modeOrder.filter(id => DEFAULT_HOME_MODE_ORDER.includes(id)) : [...DEFAULT_HOME_MODE_ORDER];
        DEFAULT_HOME_MODE_ORDER.forEach(id => {
            if (!order.includes(id)) order.push(id);
        });
        return {
            collapseSearchBar: Boolean(parsed.collapseSearchBar),
            collapseActivityCard: Boolean(parsed.collapseActivityCard),
            collapseLeaderboardCard: Boolean(parsed.collapseLeaderboardCard),
            hiddenCards: hidden,
            modeOrder: order
        };
    } catch (e) {
        return def;
    }
}
window.getHomeLayoutConfig = getHomeLayoutConfig;

function saveHomeLayoutConfig(cfg) {
    const clean = {
        collapseSearchBar: Boolean(cfg.collapseSearchBar),
        collapseActivityCard: Boolean(cfg.collapseActivityCard),
        collapseLeaderboardCard: Boolean(cfg.collapseLeaderboardCard),
        hiddenCards: Array.isArray(cfg.hiddenCards)
            ? cfg.hiddenCards.filter(id => id !== 'hub-activity-entry-card' && id !== 'hub-leaderboard-entry-card')
            : [],
        modeOrder: Array.isArray(cfg.modeOrder) ? cfg.modeOrder : [...DEFAULT_HOME_MODE_ORDER]
    };
    localStorage.setItem('vocab_home_layout_config', JSON.stringify(clean));
    applyHomeLayoutConfig();
}
window.saveHomeLayoutConfig = saveHomeLayoutConfig;

function applyHomeLayoutConfig() {
    const cfg = getHomeLayoutConfig();
    const hiddenSet = new Set(cfg.hiddenCards || []);
    const setDisplayIfChanged = (el, nextDisplay) => {
        if (el && el.style.display !== nextDisplay) {
            el.style.display = nextDisplay;
        }
    };

    // 1. 搜索栏收起/展开控制
    const searchWrapper = document.querySelector('#view-hub .hub-search-wrapper');
    const appBarSearchBtn = document.getElementById('btn-hub-appbar-search');
    setDisplayIfChanged(searchWrapper, cfg.collapseSearchBar ? 'none' : '');
    setDisplayIfChanged(appBarSearchBtn, cfg.collapseSearchBar ? 'inline-flex' : 'none');

    // 2. 活动与排行榜卡片收起/展开控制（收起后在首页顶栏显示对应图标入口）
    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    const showActivityCard = !isOffline && !cfg.collapseActivityCard;
    const showLeaderboardCard = !cfg.collapseLeaderboardCard;

    const actCard = document.getElementById('hub-activity-entry-card');
    setDisplayIfChanged(actCard, showActivityCard ? 'flex' : 'none');
    const appBarActBtn = document.getElementById('btn-hub-appbar-activity');
    setDisplayIfChanged(appBarActBtn, (!isOffline && cfg.collapseActivityCard) ? 'inline-flex' : 'none');

    const lbCard = document.getElementById('hub-leaderboard-entry-card');
    setDisplayIfChanged(lbCard, showLeaderboardCard ? 'flex' : 'none');
    const appBarLbBtn = document.getElementById('btn-hub-appbar-leaderboard');
    setDisplayIfChanged(appBarLbBtn, cfg.collapseLeaderboardCard ? 'inline-flex' : 'none');

    const actLbRow = document.getElementById('hub-activity-leaderboard-row');
    setDisplayIfChanged(actLbRow, (showActivityCard || showLeaderboardCard) ? 'grid' : 'none');

    syncHubAppBarCompactState();

    // 3. 独立卡片隐藏控制（在线玩家卡片、学习日历卡片）
    const onlineCard = document.getElementById('hub-online-players-card');
    setDisplayIfChanged(onlineCard, hiddenSet.has('hub-online-players-card') ? 'none' : '');
    const calendarCard = document.getElementById('hub-calendar-card') || document.querySelector('#view-hub .week-calendar-card');
    setDisplayIfChanged(calendarCard, hiddenSet.has('hub-calendar-card') ? 'none' : '');

    // 4. modes-grid 卡片顺序与隐藏控制（仅在顺序确实变化时才重排 DOM，避免返回首页刷新与重触发卡片动效）
    const modesGrid = document.querySelector('#view-hub .modes-grid');
    if (modesGrid) {
        const currentChildren = Array.from(modesGrid.children);
        const cardMap = new Map();
        const currentOrder = [];
        currentChildren.forEach(el => {
            const cid = el.getAttribute('data-home-card-id') || el.id;
            if (cid) {
                cardMap.set(cid, el);
                currentOrder.push(cid);
            }
        });
        const targetOrder = cfg.modeOrder.filter(cid => cardMap.has(cid));
        const orderChanged = currentOrder.length !== targetOrder.length ||
            targetOrder.some((cid, idx) => currentOrder[idx] !== cid);

        const visibleCards = [];
        targetOrder.forEach(cid => {
            const el = cardMap.get(cid);
            if (el) {
                const isHidden = hiddenSet.has(cid);
                setDisplayIfChanged(el, isHidden ? 'none' : '');
                el.classList.remove('mode-card-span-full-2col', 'mode-card-span-3col-2', 'mode-card-span-3col-full');
                if (!isHidden) {
                    visibleCards.push(el);
                }
                if (orderChanged) {
                    modesGrid.appendChild(el);
                }
            }
        });

        const visibleCount = visibleCards.length;
        modesGrid.dataset.visibleCount = String(visibleCount);
        modesGrid.classList.toggle('modes-grid-6col', visibleCount >= 5 && visibleCount % 3 === 2);

        if (visibleCount >= 3 && visibleCount % 2 === 1) {
            visibleCards[visibleCount - 1].classList.add('mode-card-span-full-2col');
        }
        if (visibleCount >= 5 && visibleCount % 3 === 2) {
            visibleCards[visibleCount - 2].classList.add('mode-card-span-3col-2');
            visibleCards[visibleCount - 1].classList.add('mode-card-span-3col-2');
        } else if (visibleCount >= 7 && visibleCount % 3 === 1) {
            visibleCards[visibleCount - 1].classList.add('mode-card-span-3col-full');
        }
    }
}
window.applyHomeLayoutConfig = applyHomeLayoutConfig;

document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#hub-user-pill') && !e.target.closest('#hub-user-dropdown')) {
        closeHubUserDropdown();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const dd = document.getElementById('hub-user-dropdown');
        if (dd && dd.style.display === 'block') {
            closeHubUserDropdown(true);
        }
    }
});

function updateHub() {
    if (!currentUser) currentUser = '游客';
    
    // 更新右上角用户胶囊与登录按钮
    const userPillEl = document.getElementById('hub-user-pill');
    const userNameEl = document.getElementById('hub-user-name');
    const userImgEl = document.getElementById('hub-user-avatar-img');
    const userIconEl = document.getElementById('hub-user-avatar-icon');
    const userArrowEl = document.getElementById('hub-user-dropdown-arrow');
    const loginBtnEl = document.getElementById('btn-hub-login');
    const profileTag = document.getElementById('hub-profile-tag');

    if (userNameEl && userNameEl.innerText !== currentUser) userNameEl.innerText = currentUser;
    if (profileTag && profileTag.innerText !== currentUser) profileTag.innerText = currentUser;

    let avatar = (typeof getUserAvatar === 'function') ? getUserAvatar(currentUser) : '';
    if (avatar && avatar.startsWith('//')) avatar = 'https:' + avatar;
    if (avatar && userImgEl && userIconEl) {
        userImgEl.onerror = () => {
            userImgEl.style.display = 'none';
            userIconEl.style.display = 'inline-flex';
            if (userPillEl) userPillEl.classList.remove('has-custom-avatar');
            syncHubAppBarCompactState();
        };
        userImgEl.onload = () => {
            userImgEl.style.display = 'block';
            userIconEl.style.display = 'none';
            if (userPillEl) userPillEl.classList.add('has-custom-avatar');
            syncHubAppBarCompactState();
        };
        if (userImgEl.getAttribute('src') !== avatar) {
            userImgEl.src = avatar;
        }
        if (userImgEl.style.display !== 'block') userImgEl.style.display = 'block';
        if (userIconEl.style.display !== 'none') userIconEl.style.display = 'none';
        if (userPillEl) userPillEl.classList.add('has-custom-avatar');
    } else if (userImgEl && userIconEl) {
        if (userImgEl.style.display !== 'none') userImgEl.style.display = 'none';
        if (userIconEl.style.display !== 'inline-flex') userIconEl.style.display = 'inline-flex';
        if (userPillEl) userPillEl.classList.remove('has-custom-avatar');
    }

    const isGuest = isHubGuestUser();
    const isLoggedIn = !isGuest;
    if (userPillEl) {
        userPillEl.classList.toggle('is-guest', isGuest);
        userPillEl.title = isGuest ? '点击登录账号' : '账号菜单';
    }
    if (userArrowEl) {
        userArrowEl.style.display = isLoggedIn ? 'inline-flex' : 'none';
    }
    if (isGuest) {
        closeHubUserDropdown();
    }
    if (loginBtnEl) {
        loginBtnEl.style.display = isLoggedIn ? 'none' : 'inline-flex';
    }

    // 更新首页右上角等级展示
    const levelBadge = document.getElementById('hub-user-level-badge');
    if (levelBadge) {
        if (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客')) {
            const lData = LevelManager.getLevelData(currentUser);
            levelBadge.style.display = 'inline-flex';
            levelBadge.innerText = `${lData.rank}段`;
            levelBadge.title = `段位：${lData.rank}段 (总等级分：${lData.rating}分)`;
        } else {
            levelBadge.style.display = 'none';
        }
    }

    syncHubAppBarCompactState();

    const ddUsername = document.getElementById('hub-dd-username');
    const ddLevelText = document.getElementById('hub-dd-level-text');
    const ddLogged = document.getElementById('hub-dd-logged-actions');
    const ddGuest = document.getElementById('hub-dd-guest-actions');
    if (ddUsername) ddUsername.innerText = currentUser || '游客';
    if (ddLevelText) {
        if (typeof LevelManager !== 'undefined' && currentUser && !currentUser.startsWith('游客')) {
            const lData = LevelManager.getLevelData(currentUser);
            ddLevelText.innerText = `${lData.rank}段 (${lData.rating}分)`;
        } else {
            ddLevelText.innerText = '登录后解锁段位和排位赛功能';
        }
    }
    if (ddLogged && ddGuest) {
        const isLogged = currentUser && !currentUser.startsWith('游客');
        ddLogged.style.display = isLogged ? 'block' : 'none';
        ddGuest.style.display = isLogged ? 'none' : 'block';
    }
    syncHubDndUI();

    const statTotal = document.getElementById('stat-total');
    const statAcc = document.getElementById('stat-acc');
    if (statTotal) statTotal.innerText = userStats.total || 0;
    if (statAcc) statAcc.innerText = (userStats.total > 0) ? Math.round((userStats.correct / userStats.total) * 100) + '%' : '0%';

    applyHomeLayoutConfig();
    checkNetworkStatus();
    updateHubResumeButtons();
    if (typeof updateSingleSelectedSummary === 'function') updateSingleSelectedSummary();
    if (typeof updateShiCiSelectedSummary === 'function') updateShiCiSelectedSummary();

    const isOffline = (typeof isOfflineMode === 'function' && isOfflineMode());
    const btnDailyWordle = document.getElementById('btn-hub-daily-wordle');
    if (btnDailyWordle) {
        btnDailyWordle.style.display = isOffline ? 'none' : '';
    }

    if (window.DailyStudyTracker) {
        window.DailyStudyTracker.renderWeekCalendar(currentCalendarWeekOffset);
    }

    // 同步刷新徽标与搜索标签，避免切换回首页后首帧显示旧计数或顶栏在次帧发生宽度跳变
    try {
        if (window.EbbinghausEngine && typeof window.EbbinghausEngine.updateDueBadge === 'function') {
            window.EbbinghausEngine.updateDueBadge();
        }
        if (typeof updateHubShiCiBadge === 'function') {
            updateHubShiCiBadge();
        }
        if (typeof initSearchTabs === 'function') {
            initSearchTabs();
        }
        if (typeof ActivityManager !== 'undefined' && typeof ActivityManager.updateBadge === 'function') {
            ActivityManager.updateBadge();
        }
        if (typeof MailManager !== 'undefined' && typeof MailManager.updateBadge === 'function') {
            MailManager.updateBadge();
        }
        if (typeof refreshUserAiTranslateAccess === 'function') {
            refreshUserAiTranslateAccess({ force: false }).catch(() => { });
        } else if (typeof syncAiTranslateVisibilityUI === 'function') {
            syncAiTranslateVisibilityUI();
        }
        if (typeof syncHubAiChatAccessUI === 'function') {
            syncHubAiChatAccessUI();
        }
    } catch (e) { }
    syncHubAppBarCompactState();
}

// 刷新主页中背单词与 Wordle 的按钮文本（有未完成进度时显示“继续学习” / “继续解谜”）
function updateHubResumeButtons() {
    const u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : 'guest';

    // 1. 英语新词学习进度
    const singleSaved = localStorage.getItem(`single_learn_progress_${u}`) || localStorage.getItem(`single_progress_${u}`) || localStorage.getItem('single_learn_progress_guest') || localStorage.getItem('single_progress_guest');
    const learnBtnText = document.getElementById('btn-hub-learn-text');
    if (learnBtnText) {
        let restored = false;
        if (singleSaved) {
            try {
                const parsed = JSON.parse(singleSaved);
                if (parsed && parsed.pool && parsed.currentIdx < parsed.pool.length && (!parsed.isReview && !String(parsed.sessionName).includes('复习'))) {
                    learnBtnText.innerText = `继续(${parsed.currentIdx + 1}/${parsed.pool.length})`;
                    restored = true;
                }
            } catch (e) { }
        }
        if (!restored) {
            learnBtnText.innerText = '学习新词';
        }
    }

    // 2. 英语复习进度
    const reviewSaved = localStorage.getItem(`single_review_progress_${u}`) || localStorage.getItem('single_review_progress_guest');
    const reviewBtnText = document.getElementById('btn-hub-review-text');
    if (reviewBtnText) {
        let restored = false;
        if (reviewSaved) {
            try {
                const parsed = JSON.parse(reviewSaved);
                if (parsed && parsed.pool && parsed.currentIdx < parsed.pool.length) {
                    reviewBtnText.innerText = `继续复习(${parsed.currentIdx + 1}/${parsed.pool.length})`;
                    restored = true;
                }
            } catch (e) { }
        }
        if (!restored) {
            reviewBtnText.innerText = '复习';
        }
    }

    const riddleSaved = localStorage.getItem(`riddle_progress_${currentUser || 'guest'}`) || (currentUser ? localStorage.getItem(`riddle_progress_${currentUser}`) : null);
    const riddleBtnText = document.getElementById('btn-hub-riddle-text');
    if (riddleBtnText) {
        if (riddleSaved) {
            try {
                const parsed = JSON.parse(riddleSaved);
                if (parsed && !parsed.gameOver && parsed.attempts && parsed.attempts.length > 0) {
                    riddleBtnText.innerText = `继续解谜`;
                } else {
                    riddleBtnText.innerText = '开始解谜';
                }
            } catch (e) {
                riddleBtnText.innerText = '开始解谜';
            }
        } else {
            riddleBtnText.innerText = '开始解谜';
        }
    }

    if (typeof updateHubShiCiResumeButton === 'function') {
        updateHubShiCiResumeButton();
    }
}

// 首页点击“管理本地词书”直接进入独立管理词书页面
function goToManageBooksInSettings() {
    if (typeof openManageBooksPage === 'function') {
        openManageBooksPage('view-hub');
    } else {
        openMeSubview('books');
    }
}

async function loadCustomBook(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    let successCount = 0;
    let failCount = 0;
    let skippedCount = 0;
    const importedNames = [];

    if (!window.customBooks) window.customBooks = [];

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
            const rawBookName = file.name.replace(/\.json$/i, '');
            const bookName = cleanBookName(rawBookName);

            // 检查是否重复导入：如果同名词书已存在，则自动跳过
            const isDuplicate = (window.customBooks || []).some(b => b.name === bookName || b.rawName === bookName || b.name === rawBookName) ||
                                (BookManager.availableBooks || []).some(b => b.name === bookName || b.rawName === bookName || b.name === rawBookName);
            if (isDuplicate) {
                console.log(`[loadCustomBook] 词书《${bookName}》已存在，跳过导入`);
                skippedCount++;
                continue;
            }

            let text = await file.text();
            // 剥除 UTF-8 BOM 标记 (\uFEFF)
            if (text.charCodeAt(0) === 0xFEFF) {
                text = text.slice(1);
            }
            const rawData = safeJsonParse(text);
            if (!rawData) throw new Error('无效的 JSON 内容');

            const isAncient = (file.name.includes('实词') || file.name.includes('文言') || 
                (Array.isArray(rawData) && rawData.some(it => it && (it.isAncient || (it.pinyin && !it.word && it.char)))));

            const bookId = 'custom_' + Date.now() + '_' + i;
            const normalized = BookManager.normalizeWords(rawData, bookName, bookId);
            if (normalized.length === 0) throw new Error('未解析到有效词条');

            const bookObj = {
                id: bookId,
                name: bookName,
                rawName: bookName,
                category: '未分类',
                isShiCi: isAncient,
                count: normalized.length,
                words: normalized,
                folderId: null,
                isCloud: false,
                isDiskBook: true,
                syncStatus: 'downloaded',
                createdAt: Date.now() + i
            };

            window.customBooks.push(bookObj);
            await VocabOfflineDB.saveBook(bookObj);

            // 直接导入词书不用为其创建文件夹，直接存入 local_books 根目录（放入未分类中）
            if (typeof ElectronManager !== 'undefined' && ElectronManager.isAvailable()) {
                ElectronManager.saveBookToDisk(bookName + '.json', text, 'local', '').catch(() => {});
            }

            BookManager.bookCache[bookId] = normalized;

            if (isAncient) {
                if (typeof shiciConfig !== 'undefined' && Array.isArray(shiciConfig.selectedBooks)) {
                    shiciConfig.selectedBooks.push(bookId);
                    if (typeof saveShiCiState === 'function') saveShiCiState();
                }
            } else {
                if (typeof singleSelectedBookIds !== 'undefined' && Array.isArray(singleSelectedBookIds)) {
                    if (!singleSelectedBookIds.includes(bookId)) {
                        singleSelectedBookIds.push(bookId);
                        localStorage.setItem('single_vocab_books', JSON.stringify(singleSelectedBookIds));
                    }
                }
            }

            importedNames.push(bookName);
            successCount++;
        } catch (err) {
            console.error('导入词书解析失败:', file.name, err);
            failCount++;
        }
    }

    // 重置 input value 以支持再次导入同名文件
    e.target.value = '';

    BookManager.mergeCustomBooks();

    // 立即刷新所有相关词书列表
    if (typeof renderBookSelectorPage === 'function') renderBookSelectorPage();
    if (typeof renderManageBooksPage === 'function') renderManageBooksPage();
    if (typeof renderRoomBookChips === 'function') renderRoomBookChips();
    if (typeof renderLocalDuelBookChips === 'function') renderLocalDuelBookChips();
    else if (typeof updateLocalDuelBookSummaryUI === 'function') updateLocalDuelBookSummaryUI();
    if (typeof renderAiDuelBookChips === 'function') renderAiDuelBookChips();
    else if (typeof updateAiDuelBookSummaryUI === 'function') updateAiDuelBookSummaryUI();
    if (typeof renderManageLocalBooksInSettings === 'function') renderManageLocalBooksInSettings();
    if (typeof renderSettingsBooksSummary === 'function') renderSettingsBooksSummary();

    if (successCount > 0) {
        if (successCount === 1 && skippedCount === 0) {
            showToast(`成功导入本地词书《${importedNames[0]}》！`);
        } else {
            showToast(`导入完成：成功 ${successCount} 本${skippedCount > 0 ? `，跳过已存在 ${skippedCount} 本` : ''}${failCount > 0 ? ` (${failCount} 本失败)` : ''}`);
        }
    } else if (skippedCount > 0) {
        showToast(`所选词书均已存在，已自动跳过重复导入 (${skippedCount} 本)`);
    } else if (failCount > 0) {
        alert('所选词库解析失败，请确认为标准词典JSON格式。');
    }
}

function isGaoKaoBookId(id) {
    return id === 'books/高中/高中考纲.json' || id === 'books/高中/高中考纲词汇.json' || id === 'books/经典/高中考纲.json' || id === 'books/经典/高中考纲词汇.json' || id === 'books/考纲/高考3500.json' || id === 'GaoKao3500' || id === '高中考纲' || id === '高中考纲.json';
}

function isBookIdSelected(selectedIds, bookId) {
    if (!Array.isArray(selectedIds)) return false;
    const isGaoKao = isGaoKaoBookId(bookId);
    return selectedIds.some(id => id === bookId || (isGaoKao && isGaoKaoBookId(id)));
}

function toggleBookIdInList(selectedIds, bookId) {
    if (!Array.isArray(selectedIds)) selectedIds = [];
    const isGaoKao = isGaoKaoBookId(bookId);
    const hasIt = selectedIds.some(id => id === bookId || (isGaoKao && isGaoKaoBookId(id)));
    if (hasIt) {
        return selectedIds.filter(id => id !== bookId && !(isGaoKao && isGaoKaoBookId(id)));
    } else {
        return [...selectedIds, bookId];
    }
}

function isShiCiBook(b) {
    if (!b) return false;
    if (typeof b === 'string') {
        return b.includes('实词') || b.includes('shici') || b.includes('文言');
    }
    if (b.type === 'shici' || b.isShiCi) return true;
    if (b.category === '实词' || b.category === '实词词书' || (b.name && (b.name.includes('实词') || b.name.includes('文言'))) || (b.id && String(b.id).includes('实词'))) return true;
    if (b.words && b.words.length > 0) {
        const firstWord = b.words[0].word || b.words[0].name || '';
        if (/[\u4e00-\u9fa5]/.test(firstWord)) return true;
        if (b.words[0].senses && !/[a-zA-Z]/.test(firstWord)) return true;
    }
    return false;
}

function isEnglishBook(b) {
    return !isShiCiBook(b);
}

/* ==========================================================================
   iOS 移动端屏幕最左侧滑动返回（动画随手势实时进展）
   - 仅在 iOS 移动端生效
   - 仅当手指从屏幕最左侧边缘 (clientX <= 28px) 向右滑动时触发
   - 当前页面随手势向右滑动并淡出，目标页面从左侧滑入并渐显
   ========================================================================== */
(function setupIosLeftEdgeSwipeBack() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const EDGE_START_MAX_X = 28;
    const LOCK_THRESHOLD_PX = 8;
    const COMMIT_PROGRESS = 0.30;
    const COMMIT_VELOCITY = 0.45;
    const INCOMING_OFFSET_RATIO = 0.32;

    function isIosMobileDevice() {
        if (!isMobilePageTransitionViewport()) return false;
        const ua = navigator.userAgent || '';
        const isIosUa = (/iPhone|iPod|iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !window.MSStream;
        const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        return isIosUa && hasTouch;
    }

    function hasVisibleModalOverlay() {
        const modals = document.querySelectorAll('.modal-overlay.active');
        for (let i = 0; i < modals.length; i++) {
            const st = window.getComputedStyle(modals[i]);
            if (st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0') {
                return true;
            }
        }
        return false;
    }

    function isBlockedSwipeTarget(target) {
        if (!target || !(target instanceof Element)) return false;
        return Boolean(target.closest('.md3-slider, .virtual-keyboard, .no-swipe-back, input[type="range"]'));
    }

    function resolveSwipeBackContext() {
        const currViewId = window.currentView || (document.querySelector('.view.active') && document.querySelector('.view.active').id);
        if (!currViewId || currViewId === 'view-hub' || currViewId === 'view-game') {
            return null;
        }

        // 1. 个人中心二级子页面 -> 返回个人中心主页
        if (currViewId === 'view-me') {
            const activeSub = document.querySelector('#view-me .me-subview.active');
            const mainSub = document.getElementById('me-subview-main');
            if (!activeSub || !mainSub || activeSub.id === 'me-subview-main') return null;
            return {
                fromEl: activeSub,
                toEl: mainSub,
                targetViewId: 'view-me',
                targetSubKey: 'main',
                commit: () => {
                    const backBtn = activeSub.querySelector('.nav-back-btn');
                    if (backBtn && typeof backBtn.click === 'function') {
                        backBtn.click();
                    } else if (typeof openMeSubview === 'function') {
                        openMeSubview('main', true);
                    }
                }
            };
        }

        // 2. 设置中心二级子页面 -> 返回设置主页
        if (currViewId === 'view-settings') {
            const activeSub = document.querySelector('#view-settings .settings-subview.active');
            const mainSub = document.getElementById('settings-subview-main');
            if (!activeSub || !mainSub || activeSub.id === 'settings-subview-main') return null;
            return {
                fromEl: activeSub,
                toEl: mainSub,
                targetViewId: 'view-settings',
                targetSubKey: 'main',
                commit: () => {
                    if (typeof switchSettingsSubview === 'function') {
                        switchSettingsSubview('main', true);
                    }
                }
            };
        }

        // 3. 登录页：未登录且无返回目标时不允许滑动返回
        if (currViewId === 'view-auth' && !window.__authReturnMeSubview && (!currentUser || window.previousView === 'view-auth')) {
            return null;
        }

        // 4. 全屏页面 -> 解析返回目标视图
        let targetViewId = 'view-hub';
        if (currViewId === 'view-search') {
            targetViewId = (typeof searchPreviousView !== 'undefined' && searchPreviousView) ? searchPreviousView : 'view-hub';
        } else if (currViewId === 'view-translator') {
            targetViewId = (typeof translatorPreviousView !== 'undefined' && translatorPreviousView) ? translatorPreviousView : 'view-hub';
        } else if (currViewId === 'view-book-selector') {
            targetViewId = (typeof bookSelectorPreviousView !== 'undefined' && bookSelectorPreviousView) ? bookSelectorPreviousView : 'view-hub';
        } else if (currViewId === 'view-manage-books') {
            const mbPrev = (typeof manageBooksPreviousView !== 'undefined') ? manageBooksPreviousView : '';
            targetViewId = (mbPrev && mbPrev !== 'view-manage-books') ? mbPrev : 'view-book-selector';
        } else if (currViewId === 'view-book-content') {
            targetViewId = (typeof bookContentState !== 'undefined' && bookContentState && bookContentState.previousView) ? bookContentState.previousView : 'view-manage-books';
        } else if (currViewId === 'view-riddle-history') {
            targetViewId = (typeof riddleHistoryPreviousView !== 'undefined' && riddleHistoryPreviousView) ? riddleHistoryPreviousView : 'view-riddle';
        } else if (currViewId === 'view-activity-detail') {
            targetViewId = 'view-activity';
        } else if (currViewId === 'view-activity') {
            targetViewId = 'view-hub';
        } else if (currViewId === 'view-shop') {
            targetViewId = (typeof CoinManager !== 'undefined' && CoinManager._shopReturnView && CoinManager._shopReturnView !== 'view-shop') ? CoinManager._shopReturnView : 'view-hub';
        } else if (currViewId === 'view-coin-rules') {
            targetViewId = (typeof CoinManager !== 'undefined' && CoinManager._rulesReturnView && CoinManager._rulesReturnView !== 'view-coin-rules') ? CoinManager._rulesReturnView : 'view-shop';
        } else if (currViewId === 'view-auth') {
            targetViewId = window.__authReturnMeSubview ? 'view-me' : ((window.previousView && window.previousView !== 'view-auth') ? window.previousView : 'view-hub');
        } else if (window.previousView && window.previousView !== currViewId) {
            targetViewId = window.previousView;
        }

        const fromEl = document.getElementById(currViewId);
        const toEl = document.getElementById(targetViewId);
        if (!fromEl || !toEl || fromEl === toEl) return null;

        const targetSubKey = (targetViewId === 'view-me' && window.__authReturnMeSubview)
            ? window.__authReturnMeSubview
            : resolveCurrentSubviewKey(targetViewId);

        return {
            fromEl,
            toEl,
            targetViewId,
            targetSubKey,
            commit: () => {
                const backBtn = fromEl.querySelector('.nav-back-btn:not(.search-page-settings-btn), .search-page-back-btn');
                if (backBtn && typeof backBtn.click === 'function') {
                    backBtn.click();
                } else if (typeof goBackToPreviousView === 'function') {
                    goBackToPreviousView(targetViewId);
                } else {
                    switchView(targetViewId, { skipTransition: true });
                }
            }
        };
    }

    let state = null;
    let activeSettleRafId = 0;

    function cancelSettleAnimation() {
        if (activeSettleRafId) {
            cancelAnimationFrame(activeSettleRafId);
            activeSettleRafId = 0;
        }
    }

    function resetSwipeLayers(ctx) {
        cancelSettleAnimation();
        if (!ctx) return;
        const { fromEl, toEl } = ctx;
        if (typeof ctx.unlockContainer === 'function') {
            ctx.unlockContainer();
            ctx.unlockContainer = null;
        }
        document.documentElement.classList.remove('swipe-back-active');
        if (fromEl) {
            fromEl.classList.remove('swipe-back-outgoing-layer');
            fromEl.style.top = '';
            fromEl.style.left = '';
            fromEl.style.width = '';
            fromEl.style.height = '';
            fromEl.style.minHeight = '';
            fromEl.style.transform = '';
            fromEl.style.opacity = '';
            fromEl.style.transition = '';
            fromEl.style.animation = '';
        }
        if (toEl) {
            toEl.classList.remove('swipe-back-incoming-layer');
            toEl.style.top = '';
            toEl.style.left = '';
            toEl.style.width = '';
            toEl.style.height = '';
            toEl.style.minHeight = '';
            toEl.style.transform = '';
            toEl.style.opacity = '';
            toEl.style.transition = '';
            toEl.style.animation = '';
        }
        syncRootScrollBounds();
    }

    function applyOffset(ctx, outX, dragWidth) {
        const clampedX = Math.max(0, outX);
        const p = Math.max(0, Math.min(1, clampedX / Math.max(1, dragWidth)));
        const outOpacity = Math.max(0.72, 1 - p * 0.28);
        const inX = -INCOMING_OFFSET_RATIO * dragWidth * (1 - p);
        const inOpacity = 0.55 + p * 0.45;

        ctx.fromEl.style.transform = `translate3d(${clampedX}px, 0, 0)`;
        ctx.fromEl.style.opacity = String(outOpacity);
        ctx.toEl.style.transform = `translate3d(${inX}px, 0, 0)`;
        ctx.toEl.style.opacity = String(inOpacity);
    }

    function computeReleaseVelocityPxPerSec(samples, now, zoomScale) {
        if (!Array.isArray(samples) || samples.length < 2) return 0;
        const last = samples[samples.length - 1];
        const idleMs = Math.max(0, now - last.t);
        if (idleMs > 160) return 0;
        const windowStart = last.t - 95;
        let first = samples[0];
        for (let i = samples.length - 2; i >= 0; i--) {
            first = samples[i];
            if (samples[i].t <= windowStart) break;
        }
        const dtMs = Math.max(8, last.t - first.t);
        const rawPxPerSec = ((last.x - first.x) / (zoomScale || 1)) / (dtMs / 1000);
        const idleDecay = idleMs > 60 ? Math.max(0, 1 - (idleMs - 60) / 100) : 1;
        return rawPxPerSec * idleDecay;
    }

    function readCurrentTranslateX(el) {
        if (!el || typeof window.getComputedStyle !== 'function') return 0;
        try {
            const tr = window.getComputedStyle(el).transform;
            if (!tr || tr === 'none') return 0;
            if (typeof DOMMatrixReadOnly === 'function') {
                const m = new DOMMatrixReadOnly(tr);
                return Number.isFinite(m.m41) ? m.m41 : 0;
            }
            const m2d = tr.match(/^matrix\(([^)]+)\)$/);
            if (m2d) {
                const parts = m2d[1].split(',').map(Number);
                return Number.isFinite(parts[4]) ? parts[4] : 0;
            }
            const m3d = tr.match(/^matrix3d\(([^)]+)\)$/);
            if (m3d) {
                const parts = m3d[1].split(',').map(Number);
                return Number.isFinite(parts[12]) ? parts[12] : 0;
            }
        } catch (e) { }
        return 0;
    }

    function activateDragLayers(ctx, dragState) {
        const rawViewportWidth = dragState.viewportWidth;
        const wasForwardTransition = Boolean(activeDomTransitionCleanup && activeDomTransitionDirection === 'forward');
        let interruptedOutX = 0;

        // 若正在播放进入新页面的定向动画，先读取当前新页水平偏移再彻底结束原过渡，防止测量到动画中的偏移 left 导致原页面连带向右移动
        if (activeDomTransitionCleanup) {
            if (wasForwardTransition && ctx.fromEl) {
                interruptedOutX = Math.max(0, readCurrentTranslateX(ctx.fromEl));
            }
            cancelActiveDomTransition();
        }

        // 强制清理两层可能残留的动画与位移后重新排版测量，确保参考坐标系完全归零
        if (ctx.fromEl) {
            ctx.fromEl.style.animation = 'none';
            ctx.fromEl.style.transform = 'none';
        }
        if (ctx.toEl) {
            ctx.toEl.style.animation = 'none';
            ctx.toEl.style.transform = 'none';
        }
        if (ctx.fromEl && typeof ctx.fromEl.offsetWidth === 'number') {
            void ctx.fromEl.offsetWidth;
        }

        const metrics = measureElementForFixedLayer(ctx.fromEl, window.innerHeight || 0);
        const zoomScale = metrics.zoomScale || 1;
        const containerEl = (ctx.fromEl && typeof ctx.fromEl.closest === 'function' ? ctx.fromEl.closest('.container') : null)
            || document.querySelector('.container');
        let stableLeft = metrics.left;
        let stableWidth = metrics.width;
        if (containerEl && typeof containerEl.getBoundingClientRect === 'function') {
            const cRect = containerEl.getBoundingClientRect();
            const cbRect = metrics.cbRect || { left: 0, top: 0 };
            if (Number.isFinite(cRect.left)) {
                stableLeft = ((cRect.left || 0) - (cbRect.left || 0)) / zoomScale;
            }
            if (containerEl.offsetWidth > 0) {
                stableWidth = containerEl.offsetWidth;
            }
        }

        const dragWidth = rawViewportWidth / zoomScale;
        const baseOutX = wasForwardTransition
            ? Math.max(0, Math.min(dragWidth * 0.92, interruptedOutX / zoomScale))
            : 0;
        dragState.zoomScale = zoomScale;
        dragState.dragWidth = dragWidth;
        dragState.baseOutX = baseOutX;
        dragState.currentOutX = baseOutX;
        dragState.commitTargetX = Math.ceil(dragWidth + Math.max(80, Math.abs(stableLeft || 0) + 80));

        const bodyStyle = window.getComputedStyle(document.body);
        const bodyPadTop = parseFloat(bodyStyle.paddingTop) || 12;
        const toCbRect = getFixedContainingBlockRect(ctx.toEl);
        const toTop = bodyPadTop - ((toCbRect.top || 0) / zoomScale);
        const rawSavedY = getSavedScrollPositionForState(ctx.targetViewId, ctx.targetSubKey);
        const viewportVisualH = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;

        ctx.unlockContainer = lockContainerHeightForLayering(ctx.fromEl, zoomScale);
        document.documentElement.classList.add('swipe-back-active');

        // 预先将目标层直接定位到其记忆滚动位置（top - savedY），避免左滑过程中先看到顶部、松手后再跳回原位置
        ctx.targetSavedY = rawSavedY;
        ctx.toEl.style.left = `${stableLeft}px`;
        ctx.toEl.style.width = `${stableWidth}px`;
        ctx.toEl.style.minHeight = `${Math.max(metrics.minHeight, (viewportVisualH + rawSavedY) / zoomScale)}px`;
        ctx.toEl.style.transition = 'none';
        ctx.toEl.style.animation = '';
        ctx.toEl.classList.add('swipe-back-incoming-layer');
        ctx.toEl.style.top = `${toTop - (rawSavedY / zoomScale)}px`;

        ctx.fromEl.style.top = `${metrics.top}px`;
        ctx.fromEl.style.left = `${stableLeft}px`;
        ctx.fromEl.style.width = `${stableWidth}px`;
        ctx.fromEl.style.minHeight = `${metrics.minHeight}px`;
        ctx.fromEl.style.transition = 'none';
        ctx.fromEl.style.animation = '';
        ctx.fromEl.classList.add('swipe-back-outgoing-layer');

        applyOffset(ctx, baseOutX, dragWidth);
    }

    window.addEventListener('touchstart', (e) => {
        if (!isIosMobileDevice()) return;
        if (state && state.settling) return;
        if (!e.touches || e.touches.length !== 1) return;
        if (hasVisibleModalOverlay()) return;
        if (isBlockedSwipeTarget(e.target)) return;

        const touch = e.touches[0];
        // 严格限定：仅当手指从屏幕最左侧边缘开始滑动时触发
        if (touch.clientX > EDGE_START_MAX_X) return;

        const ctx = resolveSwipeBackContext();
        if (!ctx) return;

        const vw = window.innerWidth || document.documentElement.clientWidth || 375;
        const now = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
        state = {
            ctx,
            startX: touch.clientX,
            startY: touch.clientY,
            lastX: touch.clientX,
            samples: [{ x: touch.clientX, t: now }],
            locked: false,
            aborted: false,
            settling: false,
            viewportWidth: vw,
            dragWidth: vw,
            baseOutX: 0,
            currentOutX: 0,
            commitTargetX: vw + 80,
            zoomScale: 1
        };
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (!state || state.aborted || state.settling) return;
        if (!e.touches || e.touches.length !== 1) return;

        const touch = e.touches[0];
        const dx = touch.clientX - state.startX;
        const dy = touch.clientY - state.startY;

        if (!state.locked) {
            if (Math.abs(dy) > Math.abs(dx) * 1.1 && Math.abs(dy) > LOCK_THRESHOLD_PX) {
                state.aborted = true;
                return;
            }
            if (dx > LOCK_THRESHOLD_PX && dx > Math.abs(dy) * 1.15) {
                state.locked = true;
                if (document.activeElement && typeof document.activeElement.blur === 'function') {
                    try { document.activeElement.blur(); } catch (err) { }
                }
                activateDragLayers(state.ctx, state);
            } else {
                return;
            }
        }

        if (e.cancelable) {
            e.preventDefault();
        }

        const now = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
        state.lastX = touch.clientX;
        state.samples.push({ x: touch.clientX, t: now });
        while (state.samples.length > 10 && (now - state.samples[0].t) > 140) {
            state.samples.shift();
        }

        const outX = Math.max(0, (state.baseOutX || 0) + (dx / (state.zoomScale || 1)));
        state.currentOutX = outX;
        applyOffset(state.ctx, outX, state.dragWidth);
    }, { passive: false });

    function finishSwipe(isCancelled) {
        if (!state) return;
        const current = state;

        if (!current.locked || current.aborted) {
            state = null;
            return;
        }

        current.settling = true;
        const now = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
        const releaseVelPxPerSec = computeReleaseVelocityPxPerSec(current.samples, now, current.zoomScale || 1);
        const dragWidth = current.dragWidth || current.viewportWidth || 375;
        const startOutX = Math.max(0, Number(current.currentOutX) || 0);
        const progress = Math.max(0, Math.min(1, startOutX / Math.max(1, dragWidth)));
        const projectedX = startOutX + (releaseVelPxPerSec > 0 ? releaseVelPxPerSec * 0.16 : releaseVelPxPerSec * 0.08);
        const shouldCommit = !isCancelled && (
            (progress >= COMMIT_PROGRESS && releaseVelPxPerSec > -320) ||
            (releaseVelPxPerSec >= COMMIT_VELOCITY * 1000 && startOutX > 24) ||
            (projectedX >= dragWidth * 0.44 && releaseVelPxPerSec > 160)
        );

        const targetX = shouldCommit ? (current.commitTargetX || (dragWidth + 80)) : 0;
        const reduced = isReducedMotionActive();

        const finalize = () => {
            cancelSettleAnimation();
            state = null;
            if (shouldCommit) {
                const targetViewId = current.ctx.targetViewId;
                const targetSubKey = current.ctx.targetSubKey;
                const targetSavedY = Math.max(0, Number(current.ctx.targetSavedY) || 0);
                if (current.ctx.toEl) {
                    current.ctx.toEl.classList.add('no-enter-anim');
                    suppressChildTransitionsForNextFrame(current.ctx.toEl);
                }
                window.__skipNextBackAnimation = true;
                window.__deferScrollRestoreForSwipeBack = true;
                try {
                    // 先在保持双层定位期间提交视图状态切换，延后滚动恢复直至退出固定层，彻底消除先回到顶部再跳回原位置的闪烁
                    current.ctx.commit();
                } finally {
                    resetSwipeLayers(current.ctx);
                    window.__deferScrollRestoreForSwipeBack = false;
                    // 解除固定定位的同一同步帧内立刻恢复到原滚动位置，视觉与拖拽终点像素级无缝衔接
                    if (targetSavedY > 0) {
                        window.scrollTo({ top: targetSavedY, behavior: 'instant' });
                        try {
                            if (document.documentElement) document.documentElement.scrollTop = targetSavedY;
                            if (document.body) document.body.scrollTop = targetSavedY;
                        } catch (e) { }
                    } else if (targetViewId) {
                        restoreScrollPositionForState(targetViewId, targetSubKey);
                    }
                    setTimeout(() => { window.__skipNextBackAnimation = false; }, 0);
                }
            } else {
                resetSwipeLayers(current.ctx);
            }
        };

        if (reduced || Math.abs(targetX - startOutX) < 1) {
            applyOffset(current.ctx, targetX, dragWidth);
            finalize();
            return;
        }

        // 基于松手瞬间速度的临界阻尼惯性弹簧补全动画（保持速度连续，自然减速收尾，无回弹抖动）
        current.ctx.fromEl.style.transition = 'none';
        current.ctx.toEl.style.transition = 'none';
        const d0 = startOutX - targetX;
        const clampedVel = Math.max(-3600, Math.min(4800, releaseVelPxPerSec));
        // 若用户慢速停住后松手，仍由临界阻尼自然平滑拉向目标；若用户快速甩手，则完整承接惯性初速度
        const v0 = shouldCommit ? Math.max(-180, clampedVel) : Math.min(420, clampedVel);
        const omega = shouldCommit ? 10.5 : 13.5;
        const c1 = d0;
        const c2 = v0 + omega * d0;
        const animStart = now;
        const maxDurationMs = shouldCommit ? 520 : 420;

        const step = (ts) => {
            const elapsedSec = Math.max(0, (ts - animStart) / 1000);
            const decay = Math.exp(-omega * elapsedSec);
            const disp = (c1 + c2 * elapsedSec) * decay;
            let nextX = targetX + disp;
            const curVel = (c2 - omega * (c1 + c2 * elapsedSec)) * decay;

            if (shouldCommit) {
                if (nextX >= targetX - 0.6 || (ts - animStart) >= maxDurationMs) {
                    applyOffset(current.ctx, targetX, dragWidth);
                    finalize();
                    return;
                }
                nextX = Math.max(0, nextX);
            } else {
                if (nextX <= 0.6 || (Math.abs(nextX) <= 0.8 && Math.abs(curVel) < 15) || (ts - animStart) >= maxDurationMs) {
                    applyOffset(current.ctx, 0, dragWidth);
                    finalize();
                    return;
                }
                nextX = Math.max(0, nextX);
            }

            applyOffset(current.ctx, nextX, dragWidth);
            activeSettleRafId = requestAnimationFrame(step);
        };

        activeSettleRafId = requestAnimationFrame(step);
    }

    window.addEventListener('touchend', () => finishSwipe(false), { passive: true });
    window.addEventListener('touchcancel', () => finishSwipe(true), { passive: true });
})();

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
    let hubAiSystemPrompt = '';
    let hubAiTempMode = false;
    let hubAiTempSession = null;
    let hubAiOpenMenu = null; // null | 'thinking' | 'model'
    let hubAiThinkingSubmenuOpen = false;
    let hubAiDrawerHideTimer = null;
    let hubAiMobileKbOpen = false;
    let hubAiSidebarCollapsed = false;
    let hubAiCurrentGreeting = HUB_AI_GREETINGS[Math.floor(Math.random() * HUB_AI_GREETINGS.length)];
    let hubAiWelcomeSeq = 1;
    let hubAiWelcomeRenderedSeq = 0;
    let hubAiWelcomeTimer = null;
    let hubAiRenamingSessionId = null;
    let hubAiEditingMsgIdx = -1;
    let hubAiActiveRevealer = null;
    let hubAiAutoFollowBottom = true;
    let hubAiIgnoreScrollUntil = 0;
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
        if (document.documentElement) {
            document.documentElement.classList.remove('hub-ai-kb-open');
            document.documentElement.style.removeProperty('--hub-ai-vvh');
        }
        if (document.body) {
            document.body.classList.remove('hub-ai-kb-open');
        }
    }

    function _isHubAiInputFocused() {
        const active = document.activeElement;
        if (!active) return false;
        if (active.id === 'hub-ai-input') return true;
        if (active.classList && (active.classList.contains('hub-ai-user-edit-textarea') || active.classList.contains('hub-ai-history-rename-input'))) {
            return true;
        }
        return false;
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
        const heightDiff = innerH - vvH;
        const focused = _isHubAiInputFocused();
        const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        const kbOpen = Boolean(heightDiff > 110 || (focused && isCoarse));

        hubAiMobileKbOpen = kbOpen;
        if (document.documentElement) {
            document.documentElement.classList.toggle('hub-ai-kb-open', kbOpen);
            if (vv && vv.height && (kbOpen || Math.abs(heightDiff) > 4)) {
                document.documentElement.style.setProperty('--hub-ai-vvh', `${vvH}px`);
            } else {
                document.documentElement.style.removeProperty('--hub-ai-vvh');
            }
        }
        if (document.body) {
            document.body.classList.toggle('hub-ai-kb-open', kbOpen);
        }
        if (kbOpen) {
            if (window.scrollY > 0 || (vv && vv.offsetTop > 0)) {
                try { window.scrollTo(0, 0); } catch (e) { }
            }
            if (hubAiAutoFollowBottom) {
                requestAnimationFrame(() => _scrollMessagesToBottom({ force: false }));
            }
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

    function _estimateMinChatReserve(session, newText, historyMessagesOverride) {
        const baseMsgs = Array.isArray(historyMessagesOverride)
            ? historyMessagesOverride
            : ((session && Array.isArray(session.messages)) ? session.messages : []);
        const packed = _buildHistoryForApi(baseMsgs, newText);
        let tokens = 30 + (hubAiSystemPrompt ? _estimateTokens(hubAiSystemPrompt) + 6 : 0);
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

        // 5. 链接 [label](url)（严格校验协议防 XSS）
        work = work.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (_, label, url) => {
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
        if (restoreFocusTo && typeof restoreFocusTo.focus === 'function') {
            try { restoreFocusTo.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'thinking' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('btn-hub-ai-thinking-menu');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        } else if (prev === 'model' && restoreFocusTo === 'trigger') {
            const trig = document.getElementById('hub-ai-model-trigger');
            if (trig) try { trig.focus({ preventScroll: true }); } catch (e) { }
        }
    }

    function _syncHubAiMenuPosition(menuEl, triggerEl) {
        if (!menuEl || !triggerEl) return;
        menuEl.style.left = '';
        menuEl.style.right = '';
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
        });
    }

    function _ensureModelSelect({ forceSync = false } = {}) {
        const wrap = document.getElementById('hub-ai-model-wrap');
        if (!wrap) return;
        const authorized = _isAuthorizedPaidAi();
        const tier = authorized ? 'auth' : 'free';
        const allowed = _getAllowedModels();
        const prevTier = wrap.dataset.authTier || '';
        const prevCount = wrap.dataset.optionCount || '';

        if (prevTier !== tier) {
            hubAiSelectedModel = _resolvePreferredModelForContext(_getActiveSession(), allowed);
        } else if (!allowed.some(m => m.value === hubAiSelectedModel)) {
            hubAiSelectedModel = _resolvePreferredModelForContext(_getActiveSession(), allowed);
        }

        if (!forceSync
            && wrap.dataset.rendered === '1'
            && prevTier === tier
            && prevCount === String(allowed.length)
            && wrap.dataset.selectedModel === hubAiSelectedModel) {
            return;
        }

        const activeDef = _getActiveModelDef();
        const isOpen = hubAiOpenMenu === 'model';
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
                title="${_safeEsc(activeDef.label)}"
            >
                <span class="hub-ai-menu-trigger-label">${_safeEsc(activeDef.badgeLabel || activeDef.label)}</span>
                <span class="material-symbols-rounded hub-ai-menu-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div id="hub-ai-model-menu" class="hub-ai-menu hub-ai-menu-end" role="menu" aria-labelledby="hub-ai-model-trigger" onclick="event.stopPropagation()">
                ${allowed.map(m => {
                    const selected = m.value === hubAiSelectedModel;
                    return `
                        <button
                            type="button"
                            class="hub-ai-menu-item ${selected ? 'is-selected' : ''}"
                            role="menuitemradio"
                            aria-checked="${selected ? 'true' : 'false'}"
                            data-model-value="${_safeEsc(m.value)}"
                            onclick="handleHubAiModelChange('${_safeEsc(m.value)}')"
                        >
                            <span class="hub-ai-menu-item-main">
                                <span class="hub-ai-menu-item-title">${_safeEsc(m.badgeLabel || m.label)}</span>
                                ${m.free ? '<span class="hub-ai-menu-meta-text is-free">免费</span>' : ''}
                            </span>
                            <span class="material-symbols-rounded hub-ai-menu-check" aria-hidden="true">${selected ? 'check' : ''}</span>
                        </button>
                    `;
                }).join('')}
            </div>
        `;
        wrap.dataset.rendered = '1';
        wrap.dataset.authTier = tier;
        wrap.dataset.optionCount = String(allowed.length);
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
        const allowed = _getAllowedModels();
        const hit = allowed.find(m => m.value === val);
        hubAiSelectedModel = hit ? hit.value : allowed[0].value;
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

    function _renderThinkingMenu() {
        const wrap = document.getElementById('hub-ai-thinking-wrap');
        if (!wrap) return;
        const activeModel = _getActiveModelDef();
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
            if (submenu && window.innerWidth >= 768) {
                submenu.classList.remove('is-flip-left');
                requestAnimationFrame(() => {
                    const rect = submenu.getBoundingClientRect();
                    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
                    if (rect.right > vw - 10) {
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
        const activeModel = _getActiveModelDef();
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

    function toggleHubAiSearch() {
        const activeModel = _getActiveModelDef();
        if (!_modelSupportsSearch(activeModel)) {
            hubAiSearchEnabled = false;
            _updateComposerMetaUI();
            return;
        }
        hubAiSearchEnabled = !hubAiSearchEnabled;
        try {
            const val = hubAiSearchEnabled ? '1' : '0';
            if (typeof SafeStorage !== 'undefined' && SafeStorage.setItem) {
                SafeStorage.setItem('vocab_hub_ai_search', val);
            }
            localStorage.setItem('vocab_hub_ai_search', val);
        } catch (e) { }
        _updateComposerMetaUI();
    }
    window.toggleHubAiSearch = toggleHubAiSearch;

    function _updateTempAndPromptHeaderUI() {
        const tempBtn = document.getElementById('btn-hub-ai-temp-chat');
        const tempBadge = document.getElementById('hub-ai-temp-badge');
        const composer = document.getElementById('hub-ai-composer');
        const sysBtn = document.getElementById('btn-hub-ai-system-prompt');
        const sysDot = document.getElementById('hub-ai-sysprompt-dot');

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
        if (sysDot) {
            sysDot.style.display = hasSysPrompt ? 'block' : 'none';
        }
    }

    function _updateComposerMetaUI() {
        const balancePill = document.getElementById('hub-ai-balance-pill');
        const sendBtn = document.getElementById('btn-hub-ai-send');
        const searchBtn = document.getElementById('btn-hub-ai-search');

        const activeModel = _getActiveModelDef();
        const isFree = Boolean(activeModel && activeModel.free);
        const supportsSearch = _modelSupportsSearch(activeModel);
        const authorized = _isAuthorizedPaidAi();
        const balance = (authorized && typeof CoinManager !== 'undefined' && typeof CoinManager.getBalance === 'function')
            ? CoinManager.getBalance()
            : 0;

        _renderThinkingMenu();
        _updateTempAndPromptHeaderUI();

        if (searchBtn) {
            if (supportsSearch) {
                searchBtn.style.display = 'inline-flex';
                const checked = Boolean(hubAiSearchEnabled);
                searchBtn.setAttribute('aria-checked', checked ? 'true' : 'false');
                searchBtn.classList.toggle('is-active', checked);
            } else {
                searchBtn.style.display = 'none';
                searchBtn.setAttribute('aria-checked', 'false');
                searchBtn.classList.remove('is-active');
            }
        }

        if (balancePill) {
            if (authorized && !isFree) {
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
                sendBtn.setAttribute('aria-label', '发送消息');
                sendBtn.setAttribute('title', '发送');
            }
        }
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

    function _scrollMessagesToBottom({ force = false } = {}) {
        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (!scroller) return;
        if (force) {
            hubAiAutoFollowBottom = true;
        } else if (!hubAiAutoFollowBottom) {
            return;
        }
        hubAiIgnoreScrollUntil = performance.now() + 90;
        scroller.scrollTop = scroller.scrollHeight;
    }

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
        if (isPending && !hasContent && !hasReasoning) {
            const pendingText = msg.pendingText || (msg.thinking ? '正在深度思考...' : '正在思考...');
            return `<span class="smart-tr-item-pending-text"><span class="material-symbols-rounded smart-tr-spin" style="font-size:15px;" aria-hidden="true">sync</span>${_safeEsc(pendingText)}</span>`;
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
                listEl.querySelector('.hub-ai-welcome:not(.is-temp-welcome)') && hubAiWelcomeRenderedSeq === hubAiWelcomeSeq
            );
            if (alreadyShowingSameWelcome) return;
            hubAiWelcomeRenderedSeq = hubAiWelcomeSeq;
            listEl.innerHTML = `
                <div class="hub-ai-welcome">
                    <h3><span id="hub-ai-welcome-text"></span><span id="hub-ai-welcome-cursor" class="hub-ai-welcome-cursor" aria-hidden="true"></span></h3>
                </div>
            `;
            _startWelcomeTypewriter(hubAiCurrentGreeting);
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
                const hasCjkTrail = /[。，、；：）】》」』]$/.test(trimmedUser);
                const userBubbleHtml = hasCjkTrail
                    ? `${_safeEsc(trimmedUser.slice(0, -1))}<span class="hub-ai-cjk-trail">${_safeEsc(trimmedUser.slice(-1))}</span>`
                    : _safeEsc(trimmedUser);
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
            const searchTag = (!isError && msg.searched)
                ? '<span class="hub-ai-search-tag"><span class="material-symbols-rounded" aria-hidden="true">language</span><span>已联网</span></span>'
                : '';
            const usageTag = _renderUsageHtml(msg);
            const bubbleBody = _buildAssistantBodyHtml(msg, { streaming: Boolean(isPending && (msg.content || msg.reasoning)), msgIdx: idx });
            const showActions = !isPending && (Boolean(msg.content) || Boolean(msg.reasoning) || Boolean(msg.stopped) || isError);
            return `
                <div class="hub-ai-msg is-assistant ${isError ? 'is-error' : ''}" data-msg-idx="${idx}">
                    ${(modelTag || searchTag) ? `<div class="hub-ai-msg-meta">${modelTag}${searchTag}</div>` : ''}
                    <div class="hub-ai-msg-bubble">${bubbleBody}</div>
                    ${showActions ? `
                        <div class="hub-ai-msg-actions">
                            ${(!isError && msg.content) ? `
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

        if (hubAiEditingMsgIdx >= 0) {
            if (scroller) {
                hubAiIgnoreScrollUntil = performance.now() + 90;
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
            hubAiIgnoreScrollUntil = performance.now() + 90;
            scroller.scrollTop = prevScrollTop;
        }
    }

    function _autoResizeComposer() {
        const ta = document.getElementById('hub-ai-input');
        if (!ta) return;
        ta.style.height = 'auto';
        ta.style.height = Math.min(140, Math.max(44, ta.scrollHeight)) + 'px';
    }

    function _bindHubAiEventsOnce() {
        if (hubAiInitialized) return;
        hubAiInitialized = true;

        const scroller = document.getElementById('hub-ai-messages-scroll');
        if (scroller) {
            scroller.addEventListener('wheel', (e) => {
                if (e.deltaY < 0) {
                    hubAiAutoFollowBottom = false;
                }
            }, { passive: true });
            scroller.addEventListener('touchmove', () => {
                const dist = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
                if (dist > 28) hubAiAutoFollowBottom = false;
            }, { passive: true });
            scroller.addEventListener('scroll', () => {
                if (performance.now() < hubAiIgnoreScrollUntil) return;
                const dist = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
                hubAiAutoFollowBottom = dist <= 24;
            }, { passive: true });
        }

        const ta = document.getElementById('hub-ai-input');
        if (ta) {
            ta.addEventListener('input', () => {
                _autoResizeComposer();
                _updateComposerMetaUI();
            });
            ta.addEventListener('keydown', (e) => {
                if (e.isComposing) return;
                if (e.key === 'Enter' && !e.shiftKey) {
                    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
                    if (!isCoarse) {
                        e.preventDefault();
                        handleHubAiSendClick();
                    }
                }
            });
            ta.addEventListener('focus', () => {
                _closeAllHubAiMenus();
                setTimeout(_syncHubAiMobileKeyboardLayout, 40);
                setTimeout(_syncHubAiMobileKeyboardLayout, 280);
            });
            ta.addEventListener('blur', () => {
                setTimeout(_syncHubAiMobileKeyboardLayout, 120);
                setTimeout(_syncHubAiMobileKeyboardLayout, 320);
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
            window.visualViewport.addEventListener('resize', _syncHubAiMobileKeyboardLayout);
            window.visualViewport.addEventListener('scroll', () => {
                if (hubAiMobileKbOpen) _syncHubAiMobileKeyboardLayout();
            });
        }
        window.addEventListener('resize', _syncHubAiMobileKeyboardLayout);

        document.addEventListener('pointerdown', (e) => {
            if (hubAiOpenMenu && !e.target.closest('.hub-ai-dropdown')) {
                _closeAllHubAiMenus();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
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
                    }
                }
                existingAnswer.innerHTML = hasContent
                    ? `${_renderSafeMarkdown(pendingMsg.content)}<span class="hub-ai-stream-cursor" aria-hidden="true"></span>`
                    : '';
            } else {
                bubbleEl.innerHTML = _buildAssistantBodyHtml(pendingMsg, { streaming: true, msgIdx });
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
        hubAiEditingMsgIdx = -1;
        session.messages = session.messages.slice(0, userIdx);
        _dispatchHubAiPrompt(userText, { targetSession: session, clearComposer: false });
    }
    window.retryHubAiMessage = retryHubAiMessage;

    async function _dispatchHubAiPrompt(text, { targetSession = null, clearComposer = true } = {}) {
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

        const activeModel = _getActiveModelDef();
        const isFree = Boolean(activeModel && activeModel.free);
        const isToy = _isToyEnv();
        const previewSession = targetSession || _getActiveSession();
        const minNeedCoins = isFree ? 0 : _estimateMinChatReserve(previewSession, cleanText);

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
            : (useSearch ? '正在联网搜索...' : (useThinking ? '正在深度思考...' : '正在思考...'));

        session.messages.push({ role: 'user', content: cleanText, ts: Date.now() });
        const pendingMsg = {
            role: 'assistant',
            content: '',
            reasoning: '',
            model: activeModel.value,
            modelLabel: activeModel.badgeLabel,
            thinking: useThinking,
            thinkingEffort: effectiveEffort || undefined,
            searched: useSearch,
            pending: true,
            pendingText: initialPendingText,
            ts: Date.now()
        };
        session.messages.push(pendingMsg);
        const pendingMsgIdx = session.messages.length - 1;
        saveIfPersistent();

        if (clearComposer) {
            const ta = document.getElementById('hub-ai-input');
            if (ta) {
                ta.value = '';
                _autoResizeComposer();
            }
        }

        const myRunId = ++hubAiRunId;
        hubAiIsSending = true;
        hubAiEditingMsgIdx = -1;
        hubAiAutoFollowBottom = true;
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
                    stream: true,
                    messages: historyForApi,
                    username,
                    passwordHash: savedPassHash,
                    requestId
                };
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

        const ta = document.getElementById('hub-ai-input');
        const text = ta ? ta.value.trim() : '';
        if (!text) {
            if (ta) ta.focus();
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
            _loadSessionsForCurrentUser();
            _applyModelForContext(_getActiveSession());
            _applyHubAiSidebarCollapsedUI();
            hubAiWelcomeSeq++;
            _renderHistoryList();
            _renderActiveMessages({ scrollMode: 'bottom' });
            _updateComposerMetaUI();
            if (!_isToyEnv() && typeof CoinManager !== 'undefined' && typeof CoinManager.syncFromCloud === 'function' && !CoinManager.isGuest()) {
                CoinManager.syncFromCloud({ force: false }).catch(() => { });
            }
        } else {
            _stopWelcomeTypewriter();
            _closeAllHubAiMenus();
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
            savedCollapsed = readKey('vocab_hub_ai_sidebar_collapsed', '0');
            savedSysPrompt = readKey('vocab_hub_ai_system_prompt', '');
        } catch (e) { }
        hubAiThinkingEnabled = savedThinking === '1';
        hubAiThinkingEffort = ['low', 'medium', 'high'].includes(savedEffort) ? savedEffort : 'medium';
        hubAiSearchEnabled = savedSearch === '1';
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
