/**
 * 危机合约：溯迹行动 · PRTS 新手战术演习引导控制器
 * 仿明日方舟实战教学 AVATAR (PRTS) + DIALOG 样式：
 * - 新用户（无历史对局且未跳过/完成）进入大厅后自动启动演习
 * - 精简明日方舟 PRTS 战术风格文案，关键信息以终端输入动画强调
 * - 覆盖基本规则、考纲域与题型改写装配、行动总控面板与 5 题全题型实景演练
 * - 通过新手演习（直接跳过或中途撤离不算）后自动移除顶栏 btn-open-tutorial 按钮，后续仍可在「规则简报」重温
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'crisis_trace_tutorial_v1';
  const DRILL_DOMAIN_ID = 'dom_1';
  const DRILL_MODE_IDS = ['mode_rev', 'mode_phr1', 'mode_spell2', 'mode_phr_spell'];
  const DRILL_ALL_IDS = [DRILL_DOMAIN_ID, ...DRILL_MODE_IDS];

  const DRILL_MODE_META = [
    { id: 'mode_rev', name: '双极映射' },
    { id: 'mode_phr1', name: '纠缠 I' },
    { id: 'mode_spell2', name: '铭刻 II' },
    { id: 'mode_phr_spell', name: '词组铭刻' }
  ];

  const QUESTION_TYPE_LABELS = {
    word_mcq: '看词选义',
    word_mcq_rev: '逆转选词',
    phrase: '词组拼装',
    spell: '单词默写',
    phrase_spell: '词组默写'
  };

  const QUESTION_STEP_BY_TYPE = {
    word_mcq: 'battle_q_mcq',
    word_mcq_rev: 'battle_q_rev',
    phrase: 'battle_q_phrase',
    spell: 'battle_q_spell',
    phrase_spell: 'battle_q_phrase_spell'
  };

  function buildChecklistMarkup(activeIds) {
    const firstPending = DRILL_MODE_META.find(m => !activeIds.has(m.id));
    const chips = DRILL_MODE_META.map(m => {
      const done = activeIds.has(m.id);
      const isNext = !done && firstPending && firstPending.id === m.id;
      return `
        <div class="tut-check-chip ${done ? 'is-done' : (isNext ? 'is-next' : '')}" data-check-id="${m.id}">
          <span class="tut-check-box" aria-hidden="true">${done ? '✓' : '·'}</span>
          <span class="tut-check-name">${m.name}</span>
        </div>
      `;
    }).join('');
    return `<div class="tut-checklist" aria-label="待选指标进度">${chips}</div>`;
  }

  const STEPS = [
    {
      id: 'welcome',
      index: 1,
      total: 13,
      phase: 'lobby',
      title: 'TR-00 // 神经链路同步',
      dock: 'center',
      target: null,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">神经连接已同步，博士。正式派遣前，将进行一次<span class="tut-kw">模拟战术演习</span>，以熟悉指标装配与全部作战题型。</p>
      `,
      hint: '演习不计入战绩，随时可点击右上角跳过',
      primaryLabel: '开始演习'
    },
    {
      id: 'rules',
      index: 2,
      total: 13,
      phase: 'lobby',
      title: 'TR-01 // 基础规约',
      dock: 'bottom',
      target: '.canvas-topbar',
      targetTag: '图例与折叠控制',
      padding: 8,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">标准行动为 <span class="tut-kw">20题 · 180s · 5 HP</span>，时限内完赛且 <span class="tut-kw">HP &gt; 0</span> 即突破。叠加指标可提升评级，箭头为<span class="tut-kw-cyan">前置解锁</span>，<span class="tut-kw-cyan">OR / ⊘</span> 为互斥替换。</p>
      `,
      hint: '点击组标题可折叠，右下角可缩放画布',
      showPrev: true,
      primaryLabel: '下一步'
    },
    {
      id: 'select_domain',
      index: 3,
      total: 13,
      phase: 'lobby',
      title: 'TR-02 // 锁定词库',
      dock: 'auto',
      target: '[data-contract-id="dom_1"]',
      targetTag: '点击启用 · 初中考纲 I',
      padding: 8,
      expandCat: 'domain',
      interactive: true,
      bodyHtml: () => `
        <p class="tut-line"><span class="tut-kw">考纲域</span>是词库基石与全图谱总前置。博士，请先启用高亮的 <span class="tut-kw">初中考纲 I</span> 节点。</p>
      `,
      hint: '点选画布中高亮的「初中考纲 I」',
      showPrev: true,
      assistLabel: 'PRTS 代选'
    },
    {
      id: 'select_modes',
      index: 4,
      total: 13,
      phase: 'lobby',
      title: 'TR-03 // 题型改写',
      dock: 'auto',
      target: '[data-set-card="mode"]',
      targetTag: '题型改写 · 勾选 4 项',
      padding: 10,
      expandCat: 'mode',
      interactive: true,
      bodyHtml: () => `
        <p class="tut-line">前置链路已连通。依次启用下方 <span class="tut-kw">4 项题型指标</span>，开启 <span class="tut-kw-cyan">铭刻 II</span> 后将解锁 <span class="tut-kw-cyan">词组铭刻</span>：</p>
      `,
      extraHtml: (ctx) => buildChecklistMarkup(ctx.activeIds),
      hint: '点选高亮节点，或交由 PRTS 一键装配',
      showPrev: true,
      assistLabel: 'PRTS 一键装配'
    },
    {
      id: 'inspect_manifest',
      index: 5,
      total: 13,
      phase: 'lobby',
      title: 'TR-04 // 行动总控',
      dock: 'left',
      target: '#manifest-sidebar',
      targetTag: '右侧行动总控清单',
      padding: 6,
      ensureSidebarOpen: true,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">右侧面板实时同步<span class="tut-kw">题量、倒计时与题型配比</span>。悬停节点可查词条，底部支持<span class="tut-kw-cyan">重置与配置码分享</span>；顶栏「预设」可一键套用。</p>
      `,
      hint: '确认方案后准备部署',
      showPrev: true,
      primaryLabel: '下一步'
    },
    {
      id: 'deploy_drill',
      index: 6,
      total: 13,
      phase: 'lobby',
      title: 'TR-05 // 模拟部署',
      dock: 'left',
      target: '.manifest-launch-dock',
      targetTag: '点击「开始行动」',
      padding: 8,
      ensureSidebarOpen: true,
      interactive: true,
      bodyHtml: (ctx) => `
        <p class="tut-line">当前评级 <span class="tut-kw">${ctx.panel.totalScore} 分 (${ctx.panel.rank.code})</span>。演习已精简为 <span class="tut-kw-cyan">5 题</span>覆盖全题型，<span class="tut-kw">不计入战绩与榜单</span>，请点击<span class="tut-kw">开始行动</span>。</p>
      `,
      hint: '点击高亮的「开始行动」进入演习',
      showPrev: true,
      assistLabel: 'PRTS 启动'
    },
    {
      id: 'battle_hud',
      index: 7,
      total: 13,
      phase: 'battle',
      title: 'TR-06 // 战场遥测',
      dock: 'bottom',
      target: '.battle-hud',
      targetTag: '顶部战场状态栏',
      padding: 6,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">作战终端已接入，讲解期间<span class="tut-kw">倒计时自动冻结</span>。顶栏依次显示：<span class="tut-kw-cyan">HP 与撤离</span>、<span class="tut-kw-cyan">进度与连击</span>、以及<span class="tut-kw">剩余时限</span>。</p>
      `,
      hint: '倒计时暂停中',
      primaryLabel: '查看第 1 题'
    },
    {
      id: 'battle_q_mcq',
      index: 8,
      total: 13,
      phase: 'battle',
      title: 'TR-07 // 题型 1/5 · 看词选义',
      dock: 'bottom',
      target: '#stage-content-grid',
      targetTag: '看词选义 · 英 → 中',
      padding: 8,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">根据英文选出中文释义。选择题<span class="tut-kw-red">无试错缓冲，答错扣 1 HP</span>；电脑端可用 <span class="tut-kw-cyan">1–4 / A–D</span> 快选。</p>
      `,
      hint: '解除暂停并完成第 1 题',
      primaryLabel: '开始作答'
    },
    {
      id: 'battle_q_rev',
      index: 9,
      total: 13,
      phase: 'battle',
      title: 'TR-08 // 题型 2/5 · 逆转选词',
      dock: 'bottom',
      target: '#stage-content-grid',
      targetTag: '逆转选词 · 中 → 英',
      padding: 8,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">判断准确，博士。受<span class="tut-kw">双极映射</span>影响，本题改为依据中文<span class="tut-kw-cyan">反选英文单词</span>，答错同样扣血。</p>
      `,
      hint: '倒计时暂停中',
      primaryLabel: '开始作答'
    },
    {
      id: 'battle_q_phrase',
      index: 10,
      total: 13,
      phase: 'battle',
      title: 'TR-09 // 题型 3/5 · 词组拼装',
      dock: 'battle-top',
      target: '#question-body',
      targetTag: '词组拼装 · 按序点选词块',
      padding: 8,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">按序点选词块填入槽位并提交（点槽位可撤回）。默认含 <span class="tut-kw">1 次试错缓冲</span>，<span class="tut-kw-cyan">首错不扣血</span>并锁定正确词块。</p>
      `,
      hint: '设置中可开启填满自动提交',
      primaryLabel: '开始作答'
    },
    {
      id: 'battle_q_spell',
      index: 11,
      total: 13,
      phase: 'battle',
      title: 'TR-10 // 题型 4/5 · 单词默写',
      dock: 'battle-top',
      target: '#question-body',
      targetTag: '单词默写 · 实体 / 软键盘',
      padding: 8,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">槽位提示精确字母数，键入后按 <span class="tut-kw-cyan">Enter</span> 或软键盘提交。享有 <span class="tut-kw">1 次试错缓冲</span>，高阶合约会附加键入干扰。</p>
      `,
      hint: '倒计时暂停中',
      primaryLabel: '开始作答'
    },
    {
      id: 'battle_q_phrase_spell',
      index: 12,
      total: 13,
      phase: 'battle',
      title: 'TR-11 // 题型 5/5 · 词组默写',
      dock: 'battle-top',
      target: '#stage-content-grid',
      targetTag: '词组默写 · 连续输入跨段',
      padding: 8,
      interactive: false,
      bodyHtml: () => `
        <p class="tut-line">最终演练。输入槽按词组分段，<span class="tut-kw">连续输入字母无需敲空格</span>，光标将自动跨段推进。</p>
      `,
      hint: '完成本题即刻结算',
      primaryLabel: '开始作答'
    },
    {
      id: 'result_summary',
      index: 13,
      total: 13,
      phase: 'result',
      title: 'TR-12 // 演习归档',
      dock: 'bottom',
      target: '#result-log-details',
      targetTag: 'PRTS记录 · 错题复盘',
      padding: 8,
      interactive: false,
      bodyHtml: (ctx) => {
        const s = ctx.lastSummary;
        const lead = s && s.victory
          ? `演习突破，首答正确率 <span class="tut-kw">${s.accuracy}%</span>。`
          : `模拟演习已归档，博士已熟悉全部题型。`;
        return `
          <p class="tut-line">${lead}右侧 <span class="tut-kw-cyan">PRTS记录</span> 可复盘错题；日后如需重温，可在顶栏<span class="tut-kw-cyan">规则简报</span>中开启。战场交给你了，博士。</p>
        `;
      },
      hint: '新手演习已通过',
      secondaryLabel: '留在此页',
      primaryLabel: '返回大厅'
    }
  ];

  const STEP_BY_ID = Object.create(null);
  STEPS.forEach(s => { STEP_BY_ID[s.id] = s; });

  const SUPPORTS_POPOVER = typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

  let host = null;
  let active = false;
  let inTutorialBattle = false;
  let battleReady = false;
  let battlePaused = false;
  let currentStepId = null;
  let currentBattleQuestionIndex = 0;
  let currentBattleQuestionTotal = 5;
  let currentBattleQuestionType = 'word_mcq';
  let savedPreTutorialLoadout = null;
  let savedWasEmpty = false;
  let rafSyncId = null;
  let autoAdvanceTimer = null;
  let resizeObserver = null;
  let lastSpotlightKey = '';
  let lastInvokedByUser = false;
  let typingState = null;

  const $ = (id) => document.getElementById(id);

  function readStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function writeStorage(patch) {
    try {
      const prev = readStorage() || { version: 1, completed: false, skipped: false };
      const next = {
        version: 1,
        completed: Boolean(prev.completed || patch.completed),
        skipped: patch.completed ? false : Boolean(patch.skipped),
        updatedAt: Date.now()
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      syncHeaderBadge();
    } catch (_) {}
  }

  function isTutorialCompleted() {
    const saved = readStorage();
    return Boolean(saved && saved.completed);
  }

  /**
   * 同步顶栏教程入口按钮：
   * - 通过新手教程后（跳过不算）直接从 DOM 移除 #btn-open-tutorial
   * - 未通过前保留按钮，首次未触达显示新提示红点
   */
  function syncHeaderBadge() {
    const btn = $('btn-open-tutorial');
    if (!btn) return;
    const saved = readStorage();
    if (saved && saved.completed) {
      btn.remove();
      return;
    }
    const unseen = !saved || (!saved.completed && !saved.skipped);
    btn.classList.toggle('has-new-dot', unseen);
  }

  /**
   * 新用户自动弹出判断：
   * - 未完成且未跳过教程
   * - 且无任何历史对局与最高分记录
   */
  function shouldAutoLaunch(recordOrRuns) {
    const saved = readStorage();
    if (saved && (saved.completed || saved.skipped)) return false;
    if (recordOrRuns && typeof recordOrRuns === 'object') {
      const runs = Number(recordOrRuns.totalRuns || 0);
      const best = Number(recordOrRuns.bestScore || 0);
      const cleared = Number(recordOrRuns.clearedCount || 0);
      return runs === 0 && best === 0 && cleared === 0;
    }
    return Number(recordOrRuns || 0) === 0;
  }

  /* ==========================================================================
     PRTS 关键信息输入动画引擎（零抖动预占位 + 重点词强调打字 + 随时点击跳过打字）
     ========================================================================== */
  function shouldSkipTypingAnimation() {
    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const lowQuality = document.documentElement.getAttribute('data-quality') === 'low';
    return reduced || lowQuality;
  }

  function stopTypewriter() {
    if (typingState && typingState.timer) {
      clearTimeout(typingState.timer);
    }
    typingState = null;
    const card = $('tutorial-card');
    if (card) card.classList.remove('is-typing');
  }

  function getKeyTone(el) {
    if (!el || !el.classList) return null;
    if (el.classList.contains('tut-kw-red')) return 'red';
    if (el.classList.contains('tut-kw-cyan')) return 'cyan';
    if (el.classList.contains('tut-kw')) return 'gold';
    return null;
  }

  function completeTypewriter() {
    if (!typingState || typingState.done) return false;
    const st = typingState;
    if (st.timer) {
      clearTimeout(st.timer);
      st.timer = null;
    }

    for (let i = st.cursor; i < st.items.length; i++) {
      const item = st.items[i];
      item.el.classList.remove('is-pending', 'is-just-typed');
    }
    st.keyEls.forEach(kEl => {
      kEl.classList.remove('is-typing-key');
      kEl.classList.add('is-key-locked');
    });

    if (st.caret && st.lastAnchor) {
      st.caret.className = 'tut-caret is-idle';
      st.lastAnchor.after(st.caret);
    }

    st.cursor = st.items.length;
    st.done = true;

    const card = $('tutorial-card');
    if (card) card.classList.remove('is-typing');
    return true;
  }

  function mountAndTypeBody(bodyEl, linesHtml, extraHtml) {
    stopTypewriter();
    if (!bodyEl) return;

    // 临时解析抽取纯文本，供屏幕阅读器一次性完整朗读，避免逐字拆 span 干扰读屏
    const temp = document.createElement('div');
    temp.innerHTML = linesHtml;
    const plainText = (temp.textContent || '').replace(/\s+/g, ' ').trim();

    bodyEl.innerHTML = `
      <span class="visually-hidden"></span>
      <div class="tut-visual-lines" aria-hidden="true">${linesHtml}</div>
      ${extraHtml ? `<div class="tut-extra-slot">${extraHtml}</div>` : ''}
    `;
    const srEl = bodyEl.querySelector('.visually-hidden');
    if (srEl) srEl.textContent = plainText;

    const visualWrap = bodyEl.querySelector('.tut-visual-lines');
    if (!visualWrap) return;

    const keyEls = Array.from(visualWrap.querySelectorAll('.tut-kw, .tut-kw-cyan, .tut-kw-red'));
    if (shouldSkipTypingAnimation()) {
      keyEls.forEach(kEl => kEl.classList.add('is-key-locked'));
      return;
    }

    // 遍历所有文本节点，将每个字符拆为预占位 span（visibility:hidden 保留精确行宽与折行，零 CLS）
    const items = [];
    const textNodes = [];
    const walker = document.createTreeWalker(visualWrap, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.length > 0) {
        textNodes.push(node);
      }
    }

    for (const tNode of textNodes) {
      const parentEl = tNode.parentElement;
      const keyEl = parentEl ? parentEl.closest('.tut-kw, .tut-kw-cyan, .tut-kw-red') : null;
      const keyTone = getKeyTone(keyEl);
      const raw = tNode.nodeValue;
      // 忽略段落间纯换行空白节点
      if (!keyEl && /^\s+$/.test(raw) && raw.includes('\n')) continue;

      const frag = document.createDocumentFragment();
      const chars = Array.from(raw);
      for (const ch of chars) {
        const span = document.createElement('span');
        span.className = keyEl ? 'tut-ch is-key-ch is-pending' : 'tut-ch is-pending';
        span.textContent = ch;
        frag.appendChild(span);
        items.push({
          el: span,
          ch,
          keyEl,
          keyTone,
          isSpace: /\s/.test(ch)
        });
      }
      tNode.parentNode.replaceChild(frag, tNode);
    }

    if (items.length === 0) {
      keyEls.forEach(kEl => kEl.classList.add('is-key-locked'));
      return;
    }

    const caret = document.createElement('span');
    caret.className = 'tut-caret';
    caret.setAttribute('aria-hidden', 'true');

    const card = $('tutorial-card');
    if (card) card.classList.add('is-typing');

    const stateObj = {
      items,
      keyEls,
      caret,
      lastAnchor: items[items.length - 1].el,
      cursor: 0,
      keyCharCount: 0,
      done: false,
      timer: null
    };
    typingState = stateObj;

    const stepNext = () => {
      if (typingState !== stateObj || stateObj.done) return;

      const idx = stateObj.cursor;
      if (idx >= stateObj.items.length) {
        completeTypewriter();
        return;
      }

      const item = stateObj.items[idx];
      const nextItem = stateObj.items[idx + 1] || null;
      stateObj.cursor += 1;

      item.el.classList.remove('is-pending');

      if (item.keyEl) {
        item.keyEl.classList.add('is-typing-key');
        item.el.classList.add('is-just-typed');
        stateObj.caret.className = `tut-caret is-key-${item.keyTone || 'gold'}`;
        item.el.after(stateObj.caret);

        // 关键信息输入时播放极轻的 PRTS 终端键击声（每 2 字轻响一次，克制不扰人）
        if (!item.isSpace) {
          stateObj.keyCharCount += 1;
          if (stateObj.keyCharCount % 2 === 1 && global.CrisisAudio && typeof global.CrisisAudio.playPrtsTypeTick === 'function') {
            global.CrisisAudio.playPrtsTypeTick();
          }
        }
      } else {
        stateObj.caret.className = 'tut-caret';
        item.el.after(stateObj.caret);
      }

      // 若当前关键信息词组刚好输入完毕，立即锁定其底部高亮轨
      const keyEnded = Boolean(item.keyEl && (!nextItem || nextItem.keyEl !== item.keyEl));
      if (keyEnded) {
        item.keyEl.classList.remove('is-typing-key');
        item.keyEl.classList.add('is-key-locked');
      }

      if (stateObj.cursor >= stateObj.items.length) {
        stateObj.timer = setTimeout(() => {
          if (typingState === stateObj) completeTypewriter();
        }, 90);
        return;
      }

      // 节奏分级：正文流畅推进（14ms），关键信息刻意放慢敲击强调（42ms），词组锁定微停顿（70ms）
      let delay = 14;
      if (item.keyEl) {
        delay = item.isSpace ? 20 : 42;
        if (keyEnded) delay = 72;
      } else if (/[。！？；]/.test(item.ch)) {
        delay = 58;
      } else if (/[，、：]/.test(item.ch)) {
        delay = 28;
      }

      stateObj.timer = setTimeout(stepNext, delay);
    };

    stateObj.timer = setTimeout(stepNext, 45);
  }

  function updateChecklistInPlace(activeIds) {
    const slot = $('tut-body') && $('tut-body').querySelector('.tut-extra-slot');
    if (slot) {
      slot.innerHTML = buildChecklistMarkup(activeIds);
    }
  }

  /* ==========================================================================
     教学局精选题列生成（初中考纲 dom_1 · 固定 5 题覆盖全部 5 种题型）
     ========================================================================== */
  function buildTutorialQueue(domainData) {
    const Lexicon = global.CrisisLexicon;
    const words = Array.isArray(domainData && domainData.words) ? domainData.words : [];
    const phrases = Array.isArray(domainData && domainData.phrases) ? domainData.phrases : [];
    const usedWords = new Set();

    const findWord = (preferredList, predicate) => {
      for (const targetW of preferredList) {
        const hit = words.find(item =>
          item &&
          String(item.w || '').toLowerCase() === targetW &&
          !usedWords.has(targetW) &&
          (!predicate || predicate(item))
        );
        if (hit) {
          usedWords.add(String(hit.w).toLowerCase());
          return hit;
        }
      }
      const fallback = words.find(item =>
        item &&
        item.w &&
        !usedWords.has(String(item.w).toLowerCase()) &&
        (!predicate || predicate(item))
      );
      if (fallback) {
        usedWords.add(String(fallback.w).toLowerCase());
        return fallback;
      }
      return words[0] || null;
    };

    const findPhrase = (preferredList, predicate) => {
      for (const targetP of preferredList) {
        const hit = phrases.find(item =>
          item &&
          String(item.w || '').trim().toLowerCase() === targetP &&
          (!predicate || predicate(item))
        );
        if (hit) return hit;
      }
      return phrases.find(item => item && item.w && (!predicate || predicate(item))) || phrases[0] || null;
    };

    const queue = [];

    // Q1: 看词选义 (word_mcq)
    const wMcq = findWord(['discover', 'achieve', 'challenge', 'adventure', 'bridge', 'protect'], it => Array.isArray(it.s) && it.s.length > 0);
    if (wMcq) {
      const q1 = Lexicon.buildWordMcqQuestion(wMcq, words, { reversed: false, opt6: false, confuse: false, rare: false, noPos: false, maxGlosses: 3 });
      q1.tutorialStageIndex = 0;
      queue.push(q1);
    }

    // Q2: 逆转选词 (word_mcq_rev)
    const wRev = findWord(['energy', 'forest', 'future', 'brave', 'memory', 'culture'], it => Array.isArray(it.s) && it.s.length > 0);
    if (wRev) {
      const q2 = Lexicon.buildWordMcqQuestion(wRev, words, { reversed: true, opt6: false, confuse: false, rare: false, noPos: false, maxGlosses: 3 });
      q2.tutorialStageIndex = 1;
      queue.push(q2);
    }

    // Q3: 词组拼装 (phrase)
    const pAssm = findPhrase(['according to', 'all the way', 'a pair of', 'a piece of', 'agree with sb.'], p => {
      const toks = Lexicon.extractPhraseTargetWords(p.w);
      const fill = toks.filter(t => !Lexicon.isFixedPhraseToken(t));
      return fill.length >= 2 && fill.length <= 4;
    });
    if (pAssm) {
      const q3 = Lexicon.buildPhraseQuestion(pAssm, words);
      q3.tutorialStageIndex = 2;
      queue.push(q3);
    }

    // Q4: 单词默写 (spell)
    const wSpell = findWord(['dream', 'hero', 'earth', 'heart', 'apple', 'music'], it => /^[a-zA-Z]{4,6}$/.test(String(it.w || '')));
    if (wSpell) {
      const q4 = Lexicon.buildSpellQuestion(wSpell);
      q4.tutorialStageIndex = 3;
      queue.push(q4);
    }

    // Q5: 词组默写 (phrase_spell)
    const pSpell = findPhrase(['all over', 'after all', 'all right', 'above all'], p => {
      if (String(p.w).includes('/') || String(p.w).includes('=')) return false;
      const toks = Lexicon.extractPhraseTargetWords(p.w);
      const fill = toks.filter(t => !Lexicon.isFixedPhraseToken(t));
      if (fill.length !== 2 || toks.length !== 2) return false;
      return fill.every(t => /^[a-zA-Z]+$/.test(t)) && fill.reduce((s, t) => s + t.length, 0) <= 10;
    });
    if (pSpell) {
      const q5 = Lexicon.buildPhraseSpellQuestion(pSpell);
      q5.tutorialStageIndex = 4;
      queue.push(q5);
    }

    return queue;
  }

  /* ==========================================================================
     Top-Layer Popover 开关封装
     ========================================================================== */
  function isCardOpen(card) {
    if (!card) return false;
    if (SUPPORTS_POPOVER) {
      try { return card.matches(':popover-open'); } catch (_) {}
    }
    return card.classList.contains(':popover-open');
  }

  function showCard(card, { shouldFocus = false } = {}) {
    if (!card) return;
    card.removeAttribute('data-closing');
    if (SUPPORTS_POPOVER && typeof card.showPopover === 'function') {
      if (!isCardOpen(card)) {
        try { card.showPopover(); } catch (_) { card.classList.add(':popover-open'); }
      }
    } else {
      card.classList.add(':popover-open');
    }
    if (shouldFocus) {
      const focusTarget = card.querySelector('.tut-btn.is-primary, .tut-btn.is-assist, .tut-skip-btn');
      if (focusTarget && typeof focusTarget.focus === 'function') {
        requestAnimationFrame(() => {
          try { focusTarget.focus({ preventScroll: true }); } catch (_) {
            try { focusTarget.focus(); } catch (__) {}
          }
        });
      }
    }
  }

  async function hideCard(card, immediate = false) {
    if (!card || !isCardOpen(card)) return;
    const canNativeExit = host && typeof host.supportsTopLayerExit === 'function' && host.supportsTopLayerExit();
    const lowQuality = document.documentElement.getAttribute('data-quality') === 'low';

    if (immediate || lowQuality || canNativeExit) {
      card.removeAttribute('data-closing');
      if (SUPPORTS_POPOVER && typeof card.hidePopover === 'function') {
        try { card.hidePopover(); } catch (_) {}
      }
      card.classList.remove(':popover-open');
      return;
    }

    if (card.hasAttribute('data-closing')) return;
    card.setAttribute('data-closing', '');
    const anims = typeof card.getAnimations === 'function' ? card.getAnimations({ subtree: false }) : [];
    if (anims.length > 0) {
      await Promise.race([
        Promise.allSettled(anims.map(a => a.finished)),
        new Promise(r => setTimeout(r, 300))
      ]);
    }
    if (!card.hasAttribute('data-closing')) return;
    card.removeAttribute('data-closing');
    if (isCardOpen(card)) {
      if (SUPPORTS_POPOVER && typeof card.hidePopover === 'function') {
        try { card.hidePopover(); } catch (_) {}
      }
      card.classList.remove(':popover-open');
    }
  }

  /* ==========================================================================
     舞台坐标测算（免疫 --page-scale、画布 zoom 与手机 90° 强制横屏旋转）
     ========================================================================== */
  function getTargetStageRect(el) {
    const stage = $('crisis-stage');
    if (!stage || !el) return null;
    const sRect = stage.getBoundingClientRect();
    const tRect = el.getBoundingClientRect();
    if (!tRect || (tRect.width === 0 && tRect.height === 0)) return null;

    const scale = (host && typeof host.getEffectivePageScale === 'function')
      ? (host.getEffectivePageScale() || 1)
      : 1;
    const forceLandscape = document.documentElement.getAttribute('data-force-landscape') === 'true';

    if (forceLandscape) {
      return {
        x: (tRect.top - sRect.top) / scale,
        y: (sRect.right - tRect.right) / scale,
        w: tRect.height / scale,
        h: tRect.width / scale,
        stageW: sRect.height / scale,
        stageH: sRect.width / scale
      };
    }

    return {
      x: (tRect.left - sRect.left) / scale,
      y: (tRect.top - sRect.top) / scale,
      w: tRect.width / scale,
      h: tRect.height / scale,
      stageW: sRect.width / scale,
      stageH: sRect.height / scale
    };
  }

  function scrollTargetIntoViewIfNeeded(targetEl) {
    if (!targetEl) return;
    const vp = $('graph-scroll-viewport');
    if (!vp || !vp.contains(targetEl)) return;

    const Bridge = global.CrisisBridge;
    const isMob = Bridge && typeof Bridge.isMobileDevice === 'function' && Bridge.isMobileDevice();

    if (isMob && host && typeof host.focusMobileGraphTarget === 'function') {
      host.focusMobileGraphTarget(targetEl);
      return;
    }

    try {
      const vpRect = vp.getBoundingClientRect();
      const tRect = targetEl.getBoundingClientRect();
      const scale = (host && typeof host.getEffectivePageScale === 'function') ? (host.getEffectivePageScale() || 1) : 1;
      const dx = ((tRect.left + tRect.right) / 2 - (vpRect.left + vpRect.right) / 2) / scale;
      const dy = ((tRect.top + tRect.bottom) / 2 - (vpRect.top + vpRect.bottom) / 2) / scale;
      const nextLeft = Math.max(0, vp.scrollLeft + dx);
      const nextTop = Math.max(0, vp.scrollTop + dy);
      vp.scrollTo({ left: nextLeft, top: nextTop, behavior: 'smooth' });
    } catch (_) {
      try { targetEl.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); } catch (__) {}
    }
  }

  function applySpotlightGeometry(step) {
    const layer = $('tutorial-stage-layer');
    const topPane = $('tut-mask-top');
    const botPane = $('tut-mask-bottom');
    const leftPane = $('tut-mask-left');
    const rightPane = $('tut-mask-right');
    const reticle = $('tut-reticle');
    const reticleTag = $('tut-reticle-tag-text');
    const card = $('tutorial-card');
    if (!layer || !topPane || !botPane || !leftPane || !rightPane || !reticle) return;

    if (!step || !step.target) {
      layer.classList.add('is-full-dim');
      topPane.style.cssText = 'top:0;left:0;width:100%;height:100%;';
      botPane.style.cssText = 'top:0;left:0;width:0;height:0;';
      leftPane.style.cssText = 'top:0;left:0;width:0;height:0;';
      rightPane.style.cssText = 'top:0;left:0;width:0;height:0;';
      reticle.hidden = true;
      lastSpotlightKey = 'full';
      return;
    }

    const targetEl = document.querySelector(step.target);
    const rect = getTargetStageRect(targetEl);
    if (!rect) {
      layer.classList.add('is-full-dim');
      topPane.style.cssText = 'top:0;left:0;width:100%;height:100%;';
      botPane.style.cssText = 'top:0;left:0;width:0;height:0;';
      leftPane.style.cssText = 'top:0;left:0;width:0;height:0;';
      rightPane.style.cssText = 'top:0;left:0;width:0;height:0;';
      reticle.hidden = true;
      return;
    }

    layer.classList.remove('is-full-dim');
    const pad = Number(step.padding || 8);
    const x1 = Math.max(0, Math.round(rect.x - pad));
    const y1 = Math.max(0, Math.round(rect.y - pad));
    const x2 = Math.min(Math.round(rect.stageW), Math.round(rect.x + rect.w + pad));
    const y2 = Math.min(Math.round(rect.stageH), Math.round(rect.y + rect.h + pad));
    const holeW = Math.max(0, x2 - x1);
    const holeH = Math.max(0, y2 - y1);
    const stageW = Math.round(rect.stageW);
    const stageH = Math.round(rect.stageH);

    // 自动决定对话框停靠位置，避让高亮目标（WCAG 2.4.11）
    if (card && step.dock === 'auto') {
      const targetCenterY = (y1 + y2) / 2;
      const desiredDock = targetCenterY > stageH * 0.48 ? 'top' : 'bottom';
      if (card.getAttribute('data-dock') !== desiredDock) {
        card.setAttribute('data-dock', desiredDock);
      }
    }

    const key = `${x1},${y1},${holeW},${holeH},${stageW},${stageH},${step.interactive ? 1 : 0}`;
    if (key === lastSpotlightKey) return;
    lastSpotlightKey = key;

    topPane.style.top = '0px';
    topPane.style.left = '0px';
    topPane.style.width = `${stageW}px`;
    topPane.style.height = `${y1}px`;

    botPane.style.top = `${y2}px`;
    botPane.style.left = '0px';
    botPane.style.width = `${stageW}px`;
    botPane.style.height = `${Math.max(0, stageH - y2)}px`;

    leftPane.style.top = `${y1}px`;
    leftPane.style.left = '0px';
    leftPane.style.width = `${x1}px`;
    leftPane.style.height = `${holeH}px`;

    rightPane.style.top = `${y1}px`;
    rightPane.style.left = `${x2}px`;
    rightPane.style.width = `${Math.max(0, stageW - x2)}px`;
    rightPane.style.height = `${holeH}px`;

    reticle.hidden = false;
    reticle.classList.toggle('is-interactive', Boolean(step.interactive));
    reticle.classList.toggle('is-tag-inside', y1 < 30);
    reticle.style.top = `${y1}px`;
    reticle.style.left = `${x1}px`;
    reticle.style.width = `${holeW}px`;
    reticle.style.height = `${holeH}px`;

    if (reticleTag) {
      reticleTag.textContent = step.targetTag || '';
      const tagWrap = reticle.querySelector('.tut-reticle-tag');
      if (tagWrap) tagWrap.hidden = !step.targetTag;
    }
  }

  function startSpotlightSync() {
    stopSpotlightSync();
    const tick = () => {
      if (!active || !currentStepId) return;
      const layer = $('tutorial-stage-layer');
      if (layer && !layer.hidden && !layer.classList.contains('is-minimized')) {
        const step = STEP_BY_ID[currentStepId];
        if (step) applySpotlightGeometry(step);
      }
      rafSyncId = requestAnimationFrame(tick);
    };
    rafSyncId = requestAnimationFrame(tick);
  }

  function stopSpotlightSync() {
    if (rafSyncId) {
      cancelAnimationFrame(rafSyncId);
      rafSyncId = null;
    }
  }

  /* ==========================================================================
     节点脉冲高亮（同步标注当前待点击的目标合约节点）
     ========================================================================== */
  function syncTargetNodeBeacons() {
    document.querySelectorAll('.ak-node.is-tut-target').forEach(el => {
      el.classList.remove('is-tut-target');
    });
    syncDeployButtonLock();
    if (!active || !host) return;
    const activeIds = host.getActiveIds();

    if (currentStepId === 'select_domain') {
      if (!activeIds.has(DRILL_DOMAIN_ID)) {
        const el = document.querySelector(`[data-contract-id="${DRILL_DOMAIN_ID}"]`);
        if (el) el.classList.add('is-tut-target');
      }
    } else if (currentStepId === 'select_modes') {
      for (const id of DRILL_MODE_IDS) {
        if (!activeIds.has(id) && host.isContractUnlocked(id)) {
          const el = document.querySelector(`[data-contract-id="${id}"]`);
          if (el) el.classList.add('is-tut-target');
        }
      }
    }
  }

  /* ==========================================================================
     渲染按钮组（支持单独刷新而不重播输入动画）
     ========================================================================== */
  function renderStepButtons(step, ctx) {
    const btnGroup = $('tut-btn-group');
    if (!btnGroup || !step) return;

    const btns = [];
    if (step.showPrev) {
      btns.push(`<button type="button" class="tut-btn is-ghost" data-tut-action="prev">返回</button>`);
    }
    if (step.secondaryLabel) {
      btns.push(`<button type="button" class="tut-btn is-ghost" data-tut-action="secondary">${step.secondaryLabel}</button>`);
    }

    const isStepAlreadySatisfied =
      (step.id === 'select_domain' && ctx.activeIds.has(DRILL_DOMAIN_ID)) ||
      (step.id === 'select_modes' && DRILL_MODE_IDS.every(id => ctx.activeIds.has(id)));

    if (step.assistLabel && !isStepAlreadySatisfied) {
      btns.push(`<button type="button" class="tut-btn is-assist" data-tut-action="assist">${step.assistLabel}</button>`);
    }

    if (step.primaryLabel) {
      btns.push(`<button type="button" class="tut-btn is-primary" data-tut-action="primary">${step.primaryLabel}</button>`);
    } else if (isStepAlreadySatisfied) {
      btns.push(`<button type="button" class="tut-btn is-primary" data-tut-action="next">下一步</button>`);
    }

    btnGroup.innerHTML = btns.join('');
  }

  /* ==========================================================================
     渲染 PRTS 战术对话面板
     ========================================================================== */
  function syncDeployButtonLock() {
    const btnDeploy = $('btn-deploy-main');
    if (!btnDeploy) return;
    const locked = Boolean(active && currentStepId !== 'deploy_drill');
    btnDeploy.classList.toggle('is-tut-deploy-locked', locked);
    btnDeploy.disabled = locked;
  }

  function renderStepCard(step, { shouldFocus = false, replayTyping = true } = {}) {
    const card = $('tutorial-card');
    const layer = $('tutorial-stage-layer');
    const pill = $('tutorial-battle-pill');
    if (!card || !layer || !step) return;

    const ctx = {
      activeIds: host ? host.getActiveIds() : new Set(),
      panel: host ? host.computePanel() : { totalScore: 0, rank: { code: 'F' } },
      lastSummary: host ? host.getLastSummary() : null
    };

    const titleEl = $('tut-title');
    if (titleEl) titleEl.textContent = step.title;

    const counterEl = $('tut-step-counter');
    if (counterEl) {
      counterEl.textContent = `${String(step.index).padStart(2, '0')}/${String(step.total).padStart(2, '0')}`;
    }

    const fillEl = $('tut-progress-fill');
    if (fillEl) {
      const ratio = Math.max(0.05, Math.min(1, step.index / step.total));
      fillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    const bodyEl = $('tut-body');
    const linesHtml = typeof step.bodyHtml === 'function' ? step.bodyHtml(ctx) : '';
    const extraHtml = typeof step.extraHtml === 'function' ? step.extraHtml(ctx) : '';
    if (replayTyping) {
      mountAndTypeBody(bodyEl, linesHtml, extraHtml);
    } else if (step.id === 'select_modes') {
      updateChecklistInPlace(ctx.activeIds);
    }

    const hintEl = $('tut-action-hint-text');
    if (hintEl) hintEl.textContent = step.hint || '';

    const skipBtn = $('btn-tut-skip');
    if (skipBtn) {
      skipBtn.hidden = step.id === 'result_summary';
    }

    renderStepButtons(step, ctx);

    if (step.dock !== 'auto') {
      card.setAttribute('data-dock', step.dock || 'bottom');
    } else {
      card.setAttribute('data-dock', 'bottom');
    }

    if (pill) pill.hidden = true;
    layer.hidden = false;
    layer.classList.remove('is-minimized');
    void layer.offsetWidth;
    layer.classList.add('is-active');

    lastSpotlightKey = '';
    applySpotlightGeometry(step);
    syncTargetNodeBeacons();
    syncDeployButtonLock();
    showCard(card, { shouldFocus });
    startSpotlightSync();

    if (replayTyping && host && typeof host.announce === 'function') {
      host.announce(`新手教程第 ${step.index} 步：${step.title}`);
    }
  }

  function showStep(stepId, { silent = false, shouldFocus = false } = {}) {
    const step = STEP_BY_ID[stepId];
    if (!step) return;
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }

    currentStepId = stepId;

    if (step.phase === 'lobby' && host) {
      if (step.expandCat) {
        host.ensureCategoryExpanded(step.expandCat);
      }
      if (step.ensureSidebarOpen) {
        host.ensureSidebarOpen();
      }
    }

    if (step.phase === 'battle') {
      battlePaused = true;
    }

    if (!silent && global.CrisisAudio && typeof global.CrisisAudio.playPrtsPing === 'function') {
      global.CrisisAudio.playPrtsPing();
    }

    if (step.target) {
      const targetEl = document.querySelector(step.target);
      if (targetEl) {
        scrollTargetIntoViewIfNeeded(targetEl);
      }
    }

    renderStepCard(step, { shouldFocus: shouldFocus || lastInvokedByUser, replayTyping: true });
  }

  /* ==========================================================================
     进入实时作答状态（隐藏 PRTS 对话框与暗幕，保留顶部状态胶囊）
     ========================================================================== */
  function resumeBattleForAnswering() {
    if (!active || !inTutorialBattle) return;
    stopTypewriter();
    battlePaused = false;
    stopSpotlightSync();

    const layer = $('tutorial-stage-layer');
    const card = $('tutorial-card');
    const pill = $('tutorial-battle-pill');
    const pillText = $('tut-battle-pill-text');

    if (card) hideCard(card, false);
    if (layer) {
      layer.classList.add('is-minimized');
    }
    if (pill) {
      const label = QUESTION_TYPE_LABELS[currentBattleQuestionType] || '作战演练';
      if (pillText) {
        pillText.textContent = `模拟演习 ${currentBattleQuestionIndex + 1}/${currentBattleQuestionTotal} · ${label}`;
      }
      pill.hidden = false;
    }

    if (host && typeof host.onBattleResumedFromTutorial === 'function') {
      host.onBattleResumedFromTutorial(currentBattleQuestionType);
    }
  }

  function reopenCurrentBattleTip() {
    if (!active || !inTutorialBattle) return;
    const stepId = QUESTION_STEP_BY_TYPE[currentBattleQuestionType] || 'battle_q_mcq';
    showStep(stepId, { shouldFocus: true });
  }

  /* ==========================================================================
     生命周期：启动 / 推进 / 跳过 / 结束
     ========================================================================== */
  function start({ userInitiated = false } = {}) {
    if (!host) return;
    if (active) return;

    lastInvokedByUser = Boolean(userInitiated);

    if (typeof host.closeAllDialogs === 'function') {
      host.closeAllDialogs();
    }

    const existingIds = Array.from(host.getActiveIds());
    savedPreTutorialLoadout = existingIds.slice();
    savedWasEmpty = existingIds.length === 0;

    if (host.getScreen() !== 'lobby') {
      host.setScreen('lobby');
    }
    host.applyIdsSilent([]);
    host.ensureCategoryExpanded('domain');
    host.ensureCategoryExpanded('mode');
    host.ensureSidebarOpen();
    host.renderLobby();

    active = true;
    inTutorialBattle = false;
    battleReady = false;
    battlePaused = false;

    showStep('welcome', { silent: !userInitiated, shouldFocus: userInitiated });
  }

  async function finish({ completed = false, skipped = false, keepOnResult = false } = {}) {
    if (!active && !inTutorialBattle) return;

    stopTypewriter();
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    stopSpotlightSync();

    const wasInBattle = inTutorialBattle;
    const prevSaved = savedPreTutorialLoadout;
    const wasEmpty = savedWasEmpty;

    active = false;
    inTutorialBattle = false;
    battleReady = false;
    battlePaused = false;
    currentStepId = null;
    savedPreTutorialLoadout = null;

    document.querySelectorAll('.ak-node.is-tut-target').forEach(el => {
      el.classList.remove('is-tut-target');
    });
    syncDeployButtonLock();

    const card = $('tutorial-card');
    const layer = $('tutorial-stage-layer');
    const pill = $('tutorial-battle-pill');
    if (pill) pill.hidden = true;
    if (card) await hideCard(card, true);
    if (layer) {
      layer.classList.remove('is-active', 'is-minimized', 'is-full-dim');
      layer.hidden = true;
    }

    writeStorage({ completed, skipped });

    if (host) {
      const screen = host.getScreen();
      if (wasInBattle && screen === 'battle') {
        host.abortBattleQuietly();
      }

      if (Array.isArray(prevSaved) && prevSaved.length > 0) {
        host.applyIdsSilent(prevSaved);
      } else if (skipped && wasEmpty) {
        host.applyIdsSilent([]);
      }

      if (completed && !keepOnResult && host.getScreen() === 'result') {
        if (global.CrisisAudio && typeof global.CrisisAudio.playPrtsComplete === 'function') {
          global.CrisisAudio.playPrtsComplete();
        }
        await host.returnToLobbyWithTransition();
        host.showToast('模拟演习通过 · 现在可自由配置指标开启正式行动', 2600);
      } else if (completed && keepOnResult) {
        if (global.CrisisAudio && typeof global.CrisisAudio.playPrtsComplete === 'function') {
          global.CrisisAudio.playPrtsComplete();
        }
        host.showToast('模拟演习已归档 · 可在右侧 PRTS记录 复盘', 2400);
      } else if (skipped) {
        if (host.getScreen() !== 'lobby') {
          host.setScreen('lobby');
        }
        host.renderLobby();
        const replayHint = isTutorialCompleted()
          ? '已退出教学 · 可随时在「规则简报」中重温'
          : '已跳过新手教程 · 随时可在顶栏「教程」中开启';
        host.showToast(replayHint, 2600);
      } else {
        host.renderLobby();
      }
    }
  }

  /* ==========================================================================
     交互操作分派
     ========================================================================== */
  function handleCardAction(action) {
    if (!active || !currentStepId) return;
    const Audio = global.CrisisAudio;

    if (action === 'skip') {
      if (Audio) Audio.playKeyTap();
      finish({ completed: false, skipped: true });
      return;
    }

    if (action === 'prev') {
      if (Audio) Audio.playKeyTap();
      const order = ['welcome', 'rules', 'select_domain', 'select_modes', 'inspect_manifest', 'deploy_drill'];
      const pos = order.indexOf(currentStepId);
      if (pos > 0) {
        showStep(order[pos - 1], { shouldFocus: true });
      }
      return;
    }

    if (action === 'assist') {
      if (!host) return;
      if (currentStepId === 'select_domain') {
        if (!host.getActiveIds().has(DRILL_DOMAIN_ID)) {
          host.triggerContractClick(DRILL_DOMAIN_ID);
        } else {
          showStep('select_modes', { shouldFocus: true });
        }
        return;
      }
      if (currentStepId === 'select_modes') {
        completeTypewriter();
        host.applyIdsSilent(DRILL_ALL_IDS);
        if (Audio) Audio.playPrtsComplete();
        host.renderLobby();
        renderStepCard(STEP_BY_ID.select_modes, { shouldFocus: false, replayTyping: false });
        autoAdvanceTimer = setTimeout(() => {
          if (active && currentStepId === 'select_modes') {
            showStep('inspect_manifest', { shouldFocus: true });
          }
        }, 380);
        return;
      }
      if (currentStepId === 'deploy_drill') {
        host.deployTutorialOperation();
        return;
      }
    }

    if (action === 'next' || action === 'primary') {
      if (currentStepId === 'welcome') {
        showStep('rules', { shouldFocus: true });
      } else if (currentStepId === 'rules') {
        showStep('select_domain', { shouldFocus: true });
      } else if (currentStepId === 'select_domain') {
        showStep('select_modes', { shouldFocus: true });
      } else if (currentStepId === 'select_modes') {
        showStep('inspect_manifest', { shouldFocus: true });
      } else if (currentStepId === 'inspect_manifest') {
        showStep('deploy_drill', { shouldFocus: true });
      } else if (currentStepId === 'battle_hud') {
        showStep('battle_q_mcq', { shouldFocus: true });
      } else if (
        currentStepId === 'battle_q_mcq' ||
        currentStepId === 'battle_q_rev' ||
        currentStepId === 'battle_q_phrase' ||
        currentStepId === 'battle_q_spell' ||
        currentStepId === 'battle_q_phrase_spell'
      ) {
        if (Audio) Audio.playKeyTap();
        resumeBattleForAnswering();
      } else if (currentStepId === 'result_summary') {
        finish({ completed: true, skipped: false, keepOnResult: false });
      }
      return;
    }

    if (action === 'secondary') {
      if (currentStepId === 'result_summary') {
        finish({ completed: true, skipped: false, keepOnResult: true });
      }
    }
  }

  /* ==========================================================================
     与 ui.js 对接的事件钩子
     ========================================================================== */
  function onContractToggled(contractId, res) {
    if (!active || !host) return;
    const activeIds = host.getActiveIds();

    if (currentStepId === 'select_domain') {
      if (activeIds.has(DRILL_DOMAIN_ID)) {
        completeTypewriter();
        if (global.CrisisAudio && typeof global.CrisisAudio.playPrtsComplete === 'function') {
          global.CrisisAudio.playPrtsComplete();
        }
        syncTargetNodeBeacons();
        autoAdvanceTimer = setTimeout(() => {
          if (active && currentStepId === 'select_domain') {
            showStep('select_modes', { shouldFocus: true });
          }
        }, 320);
      } else {
        syncTargetNodeBeacons();
      }
      return;
    }

    if (currentStepId === 'select_modes') {
      renderStepCard(STEP_BY_ID.select_modes, { shouldFocus: false, replayTyping: false });
      if (DRILL_MODE_IDS.every(id => activeIds.has(id))) {
        completeTypewriter();
        if (global.CrisisAudio && typeof global.CrisisAudio.playPrtsComplete === 'function') {
          global.CrisisAudio.playPrtsComplete();
        }
        autoAdvanceTimer = setTimeout(() => {
          if (active && currentStepId === 'select_modes') {
            showStep('inspect_manifest', { shouldFocus: true });
          }
        }, 420);
      }
    }
  }

  function shouldInterceptDeployAsTutorial() {
    return Boolean(active && currentStepId === 'deploy_drill');
  }

  function onTutorialDeployStart() {
    if (!active) return;
    stopTypewriter();
    inTutorialBattle = true;
    battleReady = false;
    battlePaused = true;
    stopSpotlightSync();
    syncDeployButtonLock();

    const card = $('tutorial-card');
    const layer = $('tutorial-stage-layer');
    const pill = $('tutorial-battle-pill');
    if (pill) pill.hidden = true;
    if (card) hideCard(card, true);
    if (layer) {
      layer.classList.remove('is-active');
      layer.hidden = true;
    }
  }

  function onTutorialBattleReady(queue) {
    if (!active || !inTutorialBattle) return;
    battleReady = true;
    currentBattleQuestionIndex = 0;
    currentBattleQuestionTotal = Array.isArray(queue) ? queue.length : 5;
    currentBattleQuestionType = (queue && queue[0] && queue[0].type) || 'word_mcq';
    battlePaused = true;
    showStep('battle_hud', { shouldFocus: true });
  }

  function onBattleQuestionRendered(q, index, total) {
    if (!active || !inTutorialBattle || !q) return;
    currentBattleQuestionIndex = index;
    currentBattleQuestionTotal = total || 5;
    currentBattleQuestionType = q.type;

    if (!battleReady) return;
    if (index === 0 && currentStepId === 'battle_hud') {
      return;
    }

    const stepId = QUESTION_STEP_BY_TYPE[q.type];
    if (stepId) {
      battlePaused = true;
      showStep(stepId, { shouldFocus: true });
    }
  }

  function onTutorialBattleEnteringResult() {
    if (!active || !inTutorialBattle) return;
    stopTypewriter();
    battlePaused = false;
    stopSpotlightSync();
    const card = $('tutorial-card');
    const layer = $('tutorial-stage-layer');
    const pill = $('tutorial-battle-pill');
    if (pill) pill.hidden = true;
    if (card) hideCard(card, true);
    if (layer) {
      layer.classList.remove('is-active');
      layer.hidden = true;
    }
  }

  function onTutorialBattleFinished(summary) {
    if (!active || !inTutorialBattle) return;
    inTutorialBattle = false;
    battleReady = false;
    battlePaused = false;
    if (summary && summary.endReason === 'aborted') {
      finish({ completed: false, skipped: true });
      return;
    }
    // 完整打完演习局即视为通过新手教程，立即持久化并移除顶栏 #btn-open-tutorial
    writeStorage({ completed: true, skipped: false });
    showStep('result_summary', { shouldFocus: true });
  }

  function onTutorialDeployFailed() {
    if (!active) return;
    inTutorialBattle = false;
    battleReady = false;
    battlePaused = false;
    showStep('deploy_drill', { shouldFocus: true });
  }

  /* ==========================================================================
     DOM 事件绑定与初始化
     ========================================================================== */
  let domBound = false;
  function bindDomEvents() {
    if (domBound) return;
    domBound = true;

    const card = $('tutorial-card');
    if (card) {
      card.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-tut-action]');
        if (btn) {
          handleCardAction(btn.getAttribute('data-tut-action'));
          return;
        }
        // 点击正文区时，若正在播放输入动画则立即完整显示当前文案
        if (e.target.closest('.tut-body') && typingState && !typingState.done) {
          completeTypewriter();
        }
      });
    }

    const skipBtn = $('btn-tut-skip');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => handleCardAction('skip'));
    }

    const pillSkip = $('btn-tut-pill-skip');
    if (pillSkip) {
      pillSkip.addEventListener('click', () => handleCardAction('skip'));
    }

    const pillReopen = $('btn-tut-pill-tip');
    if (pillReopen) {
      pillReopen.addEventListener('click', () => reopenCurrentBattleTip());
    }

    const syncNow = () => {
      if (!active || !currentStepId) return;
      const layer = $('tutorial-stage-layer');
      if (layer && !layer.hidden && !layer.classList.contains('is-minimized')) {
        lastSpotlightKey = '';
        applySpotlightGeometry(STEP_BY_ID[currentStepId]);
      }
    };

    window.addEventListener('resize', syncNow, { passive: true });
    window.addEventListener('crisis-layout-change', syncNow);
    const vp = $('graph-scroll-viewport');
    if (vp) vp.addEventListener('scroll', syncNow, { passive: true });

    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(syncNow);
      const stage = $('crisis-stage');
      if (stage) resizeObserver.observe(stage);
    }

    document.addEventListener('keydown', (e) => {
      if (!active || !currentStepId) return;
      const c = $('tutorial-card');
      if (!isCardOpen(c)) return;
      if (document.querySelector('dialog.md3-dialog[open]')) return;
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        const activeEl = document.activeElement;
        if (activeEl && c.contains(activeEl) && activeEl.tagName === 'BUTTON') {
          return;
        }
        if (typingState && !typingState.done) {
          e.preventDefault();
          completeTypewriter();
          return;
        }
        const primary = c.querySelector('.tut-btn.is-primary');
        if (primary) {
          e.preventDefault();
          primary.click();
        }
      }
    });
  }

  function bindHost(hostApi) {
    host = hostApi;
    bindDomEvents();
    syncHeaderBadge();
  }

  global.CrisisTutorial = {
    DRILL_DOMAIN_ID,
    DRILL_MODE_IDS,
    DRILL_ALL_IDS,
    bindHost,
    start,
    skip: () => finish({ completed: false, skipped: true }),
    shouldAutoLaunch,
    isCompleted: isTutorialCompleted,
    isActive: () => active,
    isInTutorialBattle: () => inTutorialBattle,
    isBattlePaused: () => Boolean(active && inTutorialBattle && battlePaused),
    isCardVisible: () => isCardOpen($('tutorial-card')),
    shouldInterceptDeployAsTutorial,
    buildTutorialQueue,
    onContractToggled,
    onTutorialDeployStart,
    onTutorialBattleReady,
    onTutorialDeployFailed,
    onBattleQuestionRendered,
    onTutorialBattleEnteringResult,
    onTutorialBattleFinished,
    syncTargetNodeBeacons,
    syncHeaderBadge
  };
})(typeof window !== 'undefined' ? window : globalThis);
