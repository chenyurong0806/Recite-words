/**
 * 危机合约：溯迹行动 - 核心规则引擎与战斗状态机
 * 100% 依据 scripts/lexicon_crisis_contract_rules.json（满配 1000 分）与核心规则规范。
 * 纯逻辑模块，与 DOM 解耦，可同时在浏览器与 Node.js 中直接测试。
 */
(function (global) {
  'use strict';

  const BASE_COUNT = 20;
  const BASE_TIME = 240;
  const BASE_HP = 6;
  const FOG_DURATION_MS = 2000;
  const FREEZE_DURATION_MS = 3000;
  const SIPHON_WINDOW_MS = 5000;
  const SIPHON_BONUS_SEC = 3;
  const ALLIN_REVEAL_REMAINING = 3;
  const ALLIN_HEAL_STREAK = 5;

  function parseReplaceCountFromDesc(desc, fallback) {
    const m = String(desc || '').match(/将\s*(\d+)\s*道/);
    return m ? parseInt(m[1], 10) : fallback;
  }

  function parseAddCountFromContract(contract, fallback) {
    if (contract && typeof contract.countDelta === 'number' && contract.countDelta > 0) {
      return contract.countDelta;
    }
    const m = String((contract && contract.desc) || '').match(/追加\s*(\d+)\s*道/);
    return m ? parseInt(m[1], 10) : fallback;
  }

  /**
   * 计算给定规则集下的理论最高危机分（在每个互斥组中取最高分项 + 全部无互斥项）
   */
  function computeTheoreticalMaxScore(rulesData) {
    const contracts = (rulesData && rulesData.contracts) || [];
    const mutexBest = Object.create(null);
    let total = 0;
    for (const c of contracts) {
      const val = Number(c.scoreValue) || 0;
      if (c.mutexGroup) {
        if (!mutexBest[c.mutexGroup] || val > mutexBest[c.mutexGroup]) {
          mutexBest[c.mutexGroup] = val;
        }
      } else {
        total += val;
      }
    }
    for (const g of Object.keys(mutexBest)) {
      total += mutexBest[g];
    }
    return total;
  }

  /**
   * 指标管理器（处理互斥组替换、前置依赖解锁、级联失效与面板公式计算）
   */
  class ContractManager {
    constructor(rulesData) {
      this.categories = (rulesData && rulesData.categories) || [];
      this.contracts = (rulesData && rulesData.contracts) || [];
      this.byId = Object.create(null);
      for (const c of this.contracts) {
        this.byId[c.id] = c;
      }
      this.activeIds = new Set();
      this.maxPossibleScore = computeTheoreticalMaxScore(rulesData);
    }

    isUnlocked(contractId) {
      const c = this.byId[contractId];
      if (!c) return false;
      const reqs = Array.isArray(c.requires) ? c.requires : [];
      if (reqs.length === 0) return true;
      const mode = c.requireMode || 'any';
      if (mode === 'all') {
        return reqs.every(r => this.activeIds.has(r));
      }
      return reqs.some(r => this.activeIds.has(r));
    }

    getMissingRequirementLabel(contractId) {
      const c = this.byId[contractId];
      if (!c || !Array.isArray(c.requires) || c.requires.length === 0) return '';
      const hasSpell = c.requires.some(id => id.startsWith('mode_spell'));
      const hasPhr = c.requires.some(id => id.startsWith('mode_phr'));
      if (hasSpell && hasPhr) return '任意「词组变动」或「默写变动」指标';
      if (hasSpell) return '任意「默写变动」指标';
      if (hasPhr) return '任意「词组变动」指标';
      return c.requires.map(id => (this.byId[id] ? this.byId[id].name : id)).join(' / ');
    }

    /**
     * 切换指标状态：
     * 返回 { changed, action, contract, replacedIds, cascadedOffIds, reason }
     */
    toggle(contractId) {
      const c = this.byId[contractId];
      if (!c) return { changed: false, action: 'invalid' };

      if (this.activeIds.has(contractId)) {
        this.activeIds.delete(contractId);
        const cascadedOffIds = this._pruneInvalidDependents();
        return {
          changed: true,
          action: 'deselected',
          contract: c,
          replacedIds: [],
          cascadedOffIds
        };
      }

      if (!this.isUnlocked(contractId)) {
        return {
          changed: false,
          action: 'locked',
          contract: c,
          replacedIds: [],
          cascadedOffIds: [],
          reason: this.getMissingRequirementLabel(contractId)
        };
      }

      const replacedIds = [];
      // 互斥组自动替换
      if (c.mutexGroup) {
        for (const activeId of Array.from(this.activeIds)) {
          const other = this.byId[activeId];
          if (other && other.mutexGroup === c.mutexGroup && other.id !== c.id) {
            this.activeIds.delete(activeId);
            replacedIds.push(activeId);
          }
        }
      }
      // 显式冲突替换
      if (Array.isArray(c.conflicts)) {
        for (const conflictId of c.conflicts) {
          if (this.activeIds.has(conflictId)) {
            this.activeIds.delete(conflictId);
            replacedIds.push(conflictId);
          }
        }
      }

      this.activeIds.add(contractId);
      const cascadedOffIds = this._pruneInvalidDependents();
      return {
        changed: true,
        action: 'selected',
        contract: c,
        replacedIds,
        cascadedOffIds
      };
    }

    _pruneInvalidDependents() {
      const removed = [];
      let dirty = true;
      while (dirty) {
        dirty = false;
        for (const id of Array.from(this.activeIds)) {
          if (!this.isUnlocked(id)) {
            this.activeIds.delete(id);
            removed.push(id);
            dirty = true;
          }
        }
      }
      return removed;
    }

    clearAll() {
      this.activeIds.clear();
    }

    applyIds(ids) {
      this.activeIds.clear();
      // 先按无前置依赖排序，再启用有前置依赖的指标
      const list = Array.isArray(ids) ? ids.filter(id => Boolean(this.byId[id])) : [];
      const baseFirst = list.filter(id => !this.byId[id].requires || this.byId[id].requires.length === 0);
      const depLater = list.filter(id => this.byId[id].requires && this.byId[id].requires.length > 0);
      for (const id of [...baseFirst, ...depLater]) {
        if (!this.activeIds.has(id)) {
          this.toggle(id);
        }
      }
    }

    getPresetIds(presetKey) {
      switch (presetKey) {
        case 'clear':
          return [];
        case 'recruit':
          // 新兵试炼：初中考纲 + 微尘 I + 纠缠 I + 词性失真 + 沙漏 I (80 分)
          return ['dom_1', 'dom_short1', 'mode_phr1', 'sig_nopos', 'haz_time1'];
        case 'veteran':
          // 高危旧约：高中考纲 + 微尘 I + 纠缠 II + 铭刻 I + 双极映射 + 六重回响 + 词性失真 + 迷失 + 沙漏 I + 脆弱 I + 错义反噬 + 时间虹吸 (400 分)
          return ['dom_2', 'dom_short1', 'mode_phr2', 'mode_spell1', 'mode_rev', 'sig_opt6', 'sig_nopos', 'sen_noanchor', 'haz_time1', 'haz_hp1', 'haz_chase2', 'pro_siphon'];
        case 'lockdown':
          // 全境封锁：考研深渊 + 微尘 II + 僻义 + 短语潮汐 + 铭刻 II + 双极 + 六重 + 同源 + 弥漫 + 迷失 + 落子无悔 + 沙漏 II + 脆弱 II + 错义反噬 + 零容错 + 孤注一掷 (785 分)
          return [
            'dom_3', 'dom_short2', 'dom_rare',
            'mode_phr_add', 'mode_spell2', 'mode_rev',
            'sig_opt6', 'sig_confuse', 'sig_fog',
            'sen_noanchor', 'sen_noback',
            'haz_time2', 'haz_hp2', 'haz_chase2', 'haz_zero_s', 'pro_allin'
          ];
        case 'max': {
          // 自动计算最高分组合（满配 1000 分）
          const chosen = [];
          const byGroup = Object.create(null);
          for (const c of this.contracts) {
            if (c.mutexGroup) {
              if (!byGroup[c.mutexGroup] || c.scoreValue > byGroup[c.mutexGroup].scoreValue) {
                byGroup[c.mutexGroup] = c;
              }
            } else {
              chosen.push(c.id);
            }
          }
          for (const g of Object.keys(byGroup)) {
            chosen.push(byGroup[g].id);
          }
          return chosen;
        }
        default:
          return [];
      }
    }

    /**
     * 局前实时面板公式计算
     */
    computePanel() {
      let totalScore = 0;
      let timeDelta = 0;
      let hpDelta = 0;
      let countDelta = 0;

      for (const id of this.activeIds) {
        const c = this.byId[id];
        if (!c) continue;
        totalScore += Number(c.scoreValue) || 0;
        timeDelta += Number(c.timeDelta) || 0;
        hpDelta += Number(c.hpDelta) || 0;
        countDelta += Number(c.countDelta) || 0;
      }

      const totalTime = Math.max(10, BASE_TIME + timeDelta);
      const maxHp = Math.max(1, BASE_HP + hpDelta);
      const initialCount = BASE_COUNT + countDelta;

      // 题型分配优先级
      let mcqCount = BASE_COUNT;
      let phraseCount = 0;
      let spellCount = 0;

      if (this.activeIds.has('mode_phr1')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_phr1.desc, 2);
        phraseCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_phr2')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_phr2.desc, 4);
        phraseCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_phr_add')) {
        phraseCount = parseAddCountFromContract(this.byId.mode_phr_add, 4);
      }

      if (this.activeIds.has('mode_spell1')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_spell1.desc, 2);
        spellCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_spell2')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_spell2.desc, 4);
        spellCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_spell_add')) {
        spellCount = parseAddCountFromContract(this.byId.mode_spell_add, 4);
      }

      mcqCount = Math.max(0, mcqCount);
      const revMcqCount = this.activeIds.has('mode_rev') ? Math.floor(mcqCount / 2) : 0;
      const normalMcqCount = mcqCount - revMcqCount;

      let domainId = 'base';
      let domainLabel = '基础通用词库';
      if (this.activeIds.has('dom_3')) {
        domainId = 'dom_3';
        domainLabel = '考研红宝书 · 高频词组';
      } else if (this.activeIds.has('dom_2')) {
        domainId = 'dom_2';
        domainLabel = '高中考纲 · 518词组';
      } else if (this.activeIds.has('dom_1')) {
        domainId = 'dom_1';
        domainLabel = '初中考纲 · 考纲词组';
      }

      const rank = getCrisisRank(totalScore, this.maxPossibleScore);

      return {
        totalScore,
        maxPossibleScore: this.maxPossibleScore,
        rank,
        activeCount: this.activeIds.size,
        totalTime,
        timeDelta,
        maxHp,
        hpDelta,
        initialCount,
        countDelta,
        mcqCount,
        normalMcqCount,
        revMcqCount,
        phraseCount,
        spellCount,
        domainId,
        domainLabel,
        activeContracts: Array.from(this.activeIds).map(id => this.byId[id]).filter(Boolean)
      };
    }
  }

  function getCrisisRank(score, maxScore = 1000) {
    if (score >= maxScore) return { code: 'MAX', label: '终末满配', tier: 'max' };
    if (score >= 750) return { code: 'SSS', label: '绝境危机', tier: 'sss' };
    if (score >= 550) return { code: 'SS', label: '极危封锁', tier: 'ss' };
    if (score >= 350) return { code: 'S', label: '高危合约', tier: 's' };
    if (score >= 200) return { code: 'A', label: '警戒协议', tier: 'a' };
    if (score > 0) return { code: 'B', label: '常规试炼', tier: 'b' };
    return { code: 'STD', label: '标准演练', tier: 'std' };
  }

  /**
   * 局内战斗状态机（负责题列、HP、倒计时、连击、试错缓冲、冷却、追击、虹吸、孤注一掷、胜负结算）
   */
  class BattleSession {
    constructor({ panel, activeIds, queue, domainData, lexicon }) {
      this.panel = panel;
      this.activeSet = new Set(activeIds);
      this.queue = queue.slice();
      this.domainData = domainData;
      this.lexicon = lexicon;

      this.status = 'running'; // 'running' | 'victory' | 'defeat'
      this.endReason = '';     // 'cleared' | 'hp_zero' | 'timeout' | 'aborted'

      this.maxHp = panel.maxHp;
      this.hp = panel.maxHp;
      this.initialTimeSec = panel.totalTime;
      this.remainingMs = panel.totalTime * 1000;
      this.elapsedMs = 0;

      this.currentIndex = 0;
      this.questionStartElapsedMs = 0;
      this.currentAttempt = 0; // 0 = 首次作答；1 = 词组/默写已消耗首次试错缓冲

      this.combo = 0;
      this.maxCombo = 0;
      this.firstTryCorrectCount = 0;
      this.totalAnsweredCount = 0;
      this.chaseAddedCount = 0;
      this.siphonCount = 0;
      this.siphonTotalSec = 0;
      this.allInHealCount = 0;
      this.allInHealStreak = 0;

      this.freezeRemainingMs = 0;
      this.freezeKind = ''; // 'mud' (泥沼) | 'lag' (迟滞罚时)
      this.pendingAdvanceAfterFreeze = false;
      this.awaitingAdvance = false;

      this.fogObscured = false;
      this.log = [];
    }

    has(contractId) {
      return this.activeSet.has(contractId);
    }

    getCurrentQuestion() {
      return this.queue[this.currentIndex] || null;
    }

    getRemainingQuestionCount() {
      return Math.max(0, this.queue.length - this.currentIndex);
    }

    isProgressHidden() {
      if (!this.has('pro_allin')) return false;
      return this.getRemainingQuestionCount() > ALLIN_REVEAL_REMAINING;
    }

    getQuestionElapsedMs() {
      return Math.max(0, this.elapsedMs - this.questionStartElapsedMs);
    }

    isInputFrozen() {
      return this.freezeRemainingMs > 0;
    }

    /**
     * 每帧/每步推进时间 (dtMs >= 0)
     * 返回事件集合 { fogTriggered, freezeEnded, advanceReady, timedOut }
     */
    tick(dtMs) {
      const events = {
        fogTriggered: false,
        freezeEnded: false,
        advanceReady: false,
        timedOut: false
      };
      if (this.status !== 'running' || dtMs <= 0) return events;

      this.elapsedMs += dtMs;
      this.remainingMs = Math.max(0, this.remainingMs - dtMs);

      if (this.remainingMs <= 0) {
        this.status = 'defeat';
        this.endReason = 'timeout';
        events.timedOut = true;
        return events;
      }

      // 检测环境：弥漫（选择题题干仅显示 2 秒）
      const q = this.getCurrentQuestion();
      if (q && (q.type === 'word_mcq' || q.type === 'word_mcq_rev') && this.has('sig_fog') && !this.fogObscured) {
        if (this.getQuestionElapsedMs() >= FOG_DURATION_MS) {
          this.fogObscured = true;
          events.fogTriggered = true;
        }
      }

      // 冻结冷却倒计时（泥沼 / 迟滞罚时）
      if (this.freezeRemainingMs > 0) {
        this.freezeRemainingMs = Math.max(0, this.freezeRemainingMs - dtMs);
        if (this.freezeRemainingMs <= 0) {
          this.freezeKind = '';
          events.freezeEnded = true;
          if (this.pendingAdvanceAfterFreeze) {
            this.pendingAdvanceAfterFreeze = false;
            this._advanceQuestion();
            events.advanceReady = true;
          }
        }
      }

      return events;
    }

    /**
     * 提交单词选择题答案
     */
    submitMcq(optionIndex) {
      if (this.status !== 'running' || this.awaitingAdvance) return { ignored: true };
      if (this.isInputFrozen()) return { ignored: true, reason: 'frozen' };
      const q = this.getCurrentQuestion();
      if (!q || (q.type !== 'word_mcq' && q.type !== 'word_mcq_rev')) return { ignored: true };

      const chosen = q.options[optionIndex];
      if (!chosen) return { ignored: true };

      const responseMs = this.getQuestionElapsedMs();
      const isCorrect = optionIndex === q.correctIdx;

      if (isCorrect) {
        const res = this._handleCorrect(q, chosen.word, responseMs, true);
        return {
          ignored: false,
          correct: true,
          chosenIndex: optionIndex,
          correctIndex: q.correctIdx,
          ...res
        };
      }

      // 选择题答错：直接扣 1 HP，清空连击与孤注一掷计数
      this.hp = Math.max(0, this.hp - 1);
      this.combo = 0;
      this.allInHealStreak = 0;
      this.totalAnsweredCount++;

      this.log.push({
        index: this.currentIndex + 1,
        type: q.type,
        isChase: q.isChase,
        chaseLabel: q.chaseLabel,
        word: q.word,
        meaning: q.fullMeaning || q.meaning,
        userAnswer: q.type === 'word_mcq_rev' ? chosen.word : `${chosen.word}（${chosen.meaning}）`,
        correct: false,
        firstTryCorrect: false,
        responseMs
      });

      if (this.hp <= 0) {
        this.status = 'defeat';
        this.endReason = 'hp_zero';
        return {
          ignored: false,
          correct: false,
          hpDelta: -1,
          chosenIndex: optionIndex,
          correctIndex: q.correctIdx,
          defeated: true,
          endReason: 'hp_zero',
          chaseAdded: null,
          freezeMs: 0
        };
      }

      // 追击惩罚互斥组检测：泥沼 / 错义反噬 / 铭刻
      let chaseAdded = null;
      let freezeMs = 0;

      if (this.has('copy_1796397196129')) {
        // 环境：泥沼 -> 冻结操作 3 秒后切入下一题
        freezeMs = FREEZE_DURATION_MS;
        this.freezeRemainingMs = FREEZE_DURATION_MS;
        this.freezeKind = 'mud';
        this.pendingAdvanceAfterFreeze = true;
      } else if (this.has('haz_chase2') || this.has('haz_chase3')) {
        const chaseMode = this.has('haz_chase3') ? 'haz_chase3' : 'haz_chase2';
        if (this.lexicon && this.domainData) {
          const chaseQ = this.lexicon.buildChaseQuestion(
            chosen,
            chaseMode,
            this.domainData.words,
            this.activeSet,
            q.word
          );
          this.queue.push(chaseQ);
          this.chaseAddedCount++;
          chaseAdded = chaseQ;
        }
      }

      if (freezeMs === 0) {
        this.awaitingAdvance = true;
      }

      return {
        ignored: false,
        correct: false,
        hpDelta: -1,
        chosenIndex: optionIndex,
        correctIndex: q.correctIdx,
        defeated: false,
        chaseAdded,
        freezeMs,
        needsManualAdvance: freezeMs === 0
      };
    }

    /**
     * 提交单词默写题答案
     */
    submitSpell(rawInput) {
      if (this.status !== 'running' || this.awaitingAdvance) return { ignored: true };
      if (this.isInputFrozen()) return { ignored: true, reason: 'frozen' };
      const q = this.getCurrentQuestion();
      if (!q || q.type !== 'spell') return { ignored: true };

      const cleaned = String(rawInput || '').trim();
      if (!cleaned) return { ignored: true, reason: 'empty' };

      const responseMs = this.getQuestionElapsedMs();
      const isCorrect = cleaned.toLowerCase() === q.word.toLowerCase();

      if (isCorrect) {
        const isFirstTry = this.currentAttempt === 0;
        const res = this._handleCorrect(q, cleaned, responseMs, isFirstTry);
        return {
          ignored: false,
          correct: true,
          firstTry: isFirstTry,
          ...res
        };
      }

      return this._handleConstructedWrong(q, cleaned, responseMs);
    }

    /**
     * 提交词组搭配题答案（placedWords 为与 targetWords 等长的完整数组，包含固定 token）
     */
    submitPhrase(placedWords) {
      if (this.status !== 'running' || this.awaitingAdvance) return { ignored: true };
      if (this.isInputFrozen()) return { ignored: true, reason: 'frozen' };
      const q = this.getCurrentQuestion();
      if (!q || q.type !== 'phrase') return { ignored: true };
      if (!Array.isArray(placedWords) || placedWords.some(w => !w)) {
        return { ignored: true, reason: 'incomplete' };
      }

      const responseMs = this.getQuestionElapsedMs();
      const isCorrect = this.lexicon
        ? this.lexicon.isPhraseAnswerMatching(placedWords, q.targetWords)
        : placedWords.join(' ').toLowerCase() === q.targetWords.join(' ').toLowerCase();

      const answerStr = placedWords.join(' ');
      if (isCorrect) {
        const isFirstTry = this.currentAttempt === 0;
        const res = this._handleCorrect(q, answerStr, responseMs, isFirstTry);
        return {
          ignored: false,
          correct: true,
          firstTry: isFirstTry,
          ...res
        };
      }

      const slotResults = this.lexicon && typeof this.lexicon.evaluatePhraseSlots === 'function'
        ? this.lexicon.evaluatePhraseSlots(placedWords, q.targetWords)
        : placedWords.map((w, i) => String(w || '').trim().toLowerCase() === String(q.targetWords[i] || '').trim().toLowerCase());
      const res = this._handleConstructedWrong(q, answerStr, responseMs);
      return {
        ...res,
        slotResults,
        resetAllPhraseChips: this.has('sen_phr_reset')
      };
    }

    _handleConstructedWrong(q, userAnswerStr, responseMs) {
      // 任何答错（包含首次试错）均清空连击与孤注一掷连击计数
      this.combo = 0;
      this.allInHealStreak = 0;

      const zeroTolerance = this.has('haz_zero_s');

      // 默认拥有 1 次修改缓冲（除非激活队列：零容错或已用完试错次数）
      if (!zeroTolerance && this.currentAttempt === 0) {
        this.currentAttempt = 1;
        let freezeMs = 0;
        if (this.has('haz_chase1')) {
          freezeMs = FREEZE_DURATION_MS;
          this.freezeRemainingMs = FREEZE_DURATION_MS;
          this.freezeKind = 'lag';
          this.pendingAdvanceAfterFreeze = false;
        }
        return {
          ignored: false,
          correct: false,
          retryAvailable: true,
          hpDelta: 0,
          freezeMs,
          defeated: false
        };
      }

      // 零容错首次答错 或 二次提交仍错误 -> 扣 1 HP 并切题
      this.hp = Math.max(0, this.hp - 1);
      this.totalAnsweredCount++;
      this.log.push({
        index: this.currentIndex + 1,
        type: q.type,
        isChase: q.isChase,
        chaseLabel: q.chaseLabel,
        word: q.word,
        meaning: q.fullMeaning || q.meaning,
        userAnswer: userAnswerStr,
        correct: false,
        firstTryCorrect: false,
        responseMs
      });

      if (this.hp <= 0) {
        this.status = 'defeat';
        this.endReason = 'hp_zero';
        return {
          ignored: false,
          correct: false,
          retryAvailable: false,
          hpDelta: -1,
          freezeMs: 0,
          defeated: true,
          endReason: 'hp_zero'
        };
      }

      this.awaitingAdvance = true;
      return {
        ignored: false,
        correct: false,
        retryAvailable: false,
        hpDelta: -1,
        freezeMs: 0,
        defeated: false,
        needsManualAdvance: true
      };
    }

    _handleCorrect(q, userAnswerStr, responseMs, isFirstTry) {
      this.totalAnsweredCount++;
      let siphonTriggered = false;
      let healed = false;

      if (isFirstTry) {
        this.combo++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.firstTryCorrectCount++;

        // 协议：孤注一掷 —— 扣血后连续首答正确 5 题回复 1 HP
        if (this.has('pro_allin') && this.hp < this.maxHp) {
          this.allInHealStreak++;
          if (this.allInHealStreak >= ALLIN_HEAL_STREAK) {
            this.hp = Math.min(this.maxHp, this.hp + 1);
            this.allInHealCount++;
            this.allInHealStreak = 0;
            healed = true;
          }
        }
      }

      // 协议：时间虹吸 —— 5 秒内答对 +3 秒
      if (this.has('pro_siphon') && responseMs <= SIPHON_WINDOW_MS) {
        this.remainingMs += SIPHON_BONUS_SEC * 1000;
        this.siphonCount++;
        this.siphonTotalSec += SIPHON_BONUS_SEC;
        siphonTriggered = true;
      }

      this.log.push({
        index: this.currentIndex + 1,
        type: q.type,
        isChase: q.isChase,
        chaseLabel: q.chaseLabel,
        word: q.word,
        meaning: q.fullMeaning || q.meaning,
        userAnswer: userAnswerStr,
        correct: true,
        firstTryCorrect: isFirstTry,
        responseMs,
        siphonTriggered
      });

      this.awaitingAdvance = true;
      return {
        siphonTriggered,
        healed,
        needsManualAdvance: true
      };
    }

    /**
     * 推进到下一题（UI 在短反馈动画后调用，或由泥沼冻结结束自动调用）
     */
    advance() {
      if (this.status !== 'running') return { finished: true, status: this.status };
      return this._advanceQuestion();
    }

    _advanceQuestion() {
      this.awaitingAdvance = false;
      this.currentIndex++;
      this.currentAttempt = 0;
      this.fogObscured = false;
      this.questionStartElapsedMs = this.elapsedMs;

      if (this.currentIndex >= this.queue.length) {
        if (this.hp > 0 && this.remainingMs > 0) {
          this.status = 'victory';
          this.endReason = 'cleared';
        } else {
          this.status = 'defeat';
          this.endReason = this.hp <= 0 ? 'hp_zero' : 'timeout';
        }
        return { finished: true, status: this.status };
      }
      return { finished: false, status: 'running', question: this.getCurrentQuestion() };
    }

    abort() {
      if (this.status !== 'running') return;
      this.status = 'defeat';
      this.endReason = 'aborted';
    }

    getSummary() {
      const victory = this.status === 'victory';
      const totalQ = this.queue.length;
      const accuracy = this.totalAnsweredCount > 0
        ? Math.round((this.firstTryCorrectCount / this.totalAnsweredCount) * 100)
        : 0;
      return {
        victory,
        status: this.status,
        endReason: this.endReason,
        crisisScore: victory ? this.panel.totalScore : 0,
        attemptedScore: this.panel.totalScore,
        rank: victory ? this.panel.rank : { code: 'FAIL', label: '行动失败', tier: 'fail' },
        totalQuestions: totalQ,
        completedQuestions: Math.min(this.currentIndex, totalQ),
        answeredCount: this.totalAnsweredCount,
        firstTryCorrectCount: this.firstTryCorrectCount,
        accuracy,
        hp: this.hp,
        maxHp: this.maxHp,
        elapsedMs: this.elapsedMs,
        remainingMs: this.remainingMs,
        initialTimeSec: this.initialTimeSec,
        maxCombo: this.maxCombo,
        chaseAddedCount: this.chaseAddedCount,
        siphonCount: this.siphonCount,
        siphonTotalSec: this.siphonTotalSec,
        allInHealCount: this.allInHealCount,
        domainLabel: this.panel.domainLabel,
        activeContracts: this.panel.activeContracts,
        activeIds: Array.from(this.activeSet),
        log: this.log.slice(),
        finishedAt: Date.now()
      };
    }
  }

  const CrisisEngine = {
    BASE_COUNT,
    BASE_TIME,
    BASE_HP,
    FOG_DURATION_MS,
    FREEZE_DURATION_MS,
    SIPHON_WINDOW_MS,
    SIPHON_BONUS_SEC,
    ALLIN_REVEAL_REMAINING,
    ALLIN_HEAL_STREAK,
    computeTheoreticalMaxScore,
    getCrisisRank,
    ContractManager,
    BattleSession
  };

  global.CrisisEngine = CrisisEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CrisisEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
