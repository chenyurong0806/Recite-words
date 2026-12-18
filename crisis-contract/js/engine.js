/**
 * 危机合约：溯迹行动 - 核心规则引擎与战斗状态机
 * 100% 依据 scripts/lexicon_crisis_contract_rules.json（满配 1000 分，考纲域必选前提）与核心规则规范。
 * 纯逻辑模块，与 DOM 解耦，可同时在浏览器与 Node.js 中直接测试。
 */
(function (global) {
  'use strict';

  const BASE_COUNT = 20;
  const BASE_TIME = 180;
  const BASE_HP = 5;
  const FOG_DURATION_MS = 2000;
  const FREEZE_DURATION_MS = 3000;
  const SIPHON_WINDOW_MS = 4000;
  const SIPHON_BONUS_SEC = 4;
  const SIPHON_PENALTY_SEC = 4;
  const ALLIN_REVEAL_REMAINING = 3;
  const ALLIN_HEAL_STREAK = 5;
  const DOMAIN_IDS = ['dom_1', 'dom_2', 'dom_3'];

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

  function areRequirementsSatisfied(contract, activeSet) {
    const reqs = Array.isArray(contract && contract.requires) ? contract.requires : [];
    if (reqs.length === 0) return true;
    const mode = contract.requireMode || 'any';
    if (mode === 'all') {
      return reqs.every(r => activeSet.has(r));
    }
    return reqs.some(r => activeSet.has(r));
  }

  /**
   * 精确求解规则集下满足所有互斥组、双向显式冲突与前置依赖的最高危机分组合
   * 返回 { maxScore, ids }
   */
  function solveOptimalMaxSelection(rulesData) {
    const contracts = (rulesData && rulesData.contracts) || [];
    if (contracts.length === 0) return { maxScore: 0, ids: [] };

    const byId = Object.create(null);
    const conflictMap = Object.create(null);
    for (const c of contracts) {
      byId[c.id] = c;
      conflictMap[c.id] = new Set();
    }
    for (const c of contracts) {
      if (Array.isArray(c.conflicts)) {
        for (const cid of c.conflicts) {
          if (byId[cid] && cid !== c.id) {
            conflictMap[c.id].add(cid);
            conflictMap[cid].add(c.id);
          }
        }
      }
    }

    // 拆分为决策单元：每个互斥组为一个多选一单元（含“不选”），独立项为二选一单元
    const mutexGroups = new Map();
    const units = [];
    for (const c of contracts) {
      if (c.mutexGroup) {
        if (!mutexGroups.has(c.mutexGroup)) mutexGroups.set(c.mutexGroup, []);
        mutexGroups.get(c.mutexGroup).push(c);
      } else {
        units.push([c, null]);
      }
    }
    for (const list of mutexGroups.values()) {
      list.sort((a, b) => (Number(b.scoreValue) || 0) - (Number(a.scoreValue) || 0));
      units.push([...list, null]);
    }

    // 按单元最高潜在分值降序排列，加快剪枝
    units.sort((a, b) => {
      const va = a[0] ? (Number(a[0].scoreValue) || 0) : 0;
      const vb = b[0] ? (Number(b[0].scoreValue) || 0) : 0;
      return vb - va;
    });

    const suffixMax = new Array(units.length + 1).fill(0);
    for (let i = units.length - 1; i >= 0; i--) {
      const topVal = units[i][0] ? Math.max(0, Number(units[i][0].scoreValue) || 0) : 0;
      suffixMax[i] = suffixMax[i + 1] + topVal;
    }

    let bestScore = -1;
    let bestIds = [];
    const chosen = new Set();

    function isValidFinalSet(set) {
      for (const id of set) {
        if (!areRequirementsSatisfied(byId[id], set)) return false;
      }
      return true;
    }

    function dfs(idx, curScore) {
      if (curScore + suffixMax[idx] <= bestScore) return;
      if (idx === units.length) {
        if (curScore > bestScore && isValidFinalSet(chosen)) {
          bestScore = curScore;
          bestIds = Array.from(chosen);
        }
        return;
      }

      const options = units[idx];
      for (let i = 0; i < options.length; i++) {
        const cand = options[i];
        if (!cand || (Number(cand.scoreValue) || 0) <= 0) {
          if (!cand) dfs(idx + 1, curScore);
          continue;
        }
        let hasConflict = false;
        for (const cid of conflictMap[cand.id]) {
          if (chosen.has(cid)) {
            hasConflict = true;
            break;
          }
        }
        if (hasConflict) continue;

        chosen.add(cand.id);
        dfs(idx + 1, curScore + (Number(cand.scoreValue) || 0));
        chosen.delete(cand.id);
      }
    }

    dfs(0, 0);
    return {
      maxScore: Math.max(0, bestScore),
      ids: bestIds
    };
  }

  /**
   * 计算给定规则集下的理论最高危机分
   */
  function computeTheoreticalMaxScore(rulesData) {
    return solveOptimalMaxSelection(rulesData).maxScore;
  }

  /**
   * 指标管理器（处理考纲必选前提、互斥组替换、双向冲突替换、前置依赖解锁、级联失效与面板公式计算）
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
      const optimal = solveOptimalMaxSelection(rulesData);
      this.maxPossibleScore = optimal.maxScore;
      this._optimalMaxIds = optimal.ids;
    }

    hasRequiredDomain() {
      return DOMAIN_IDS.some(id => this.activeIds.has(id));
    }

    isUnlocked(contractId) {
      const c = this.byId[contractId];
      if (!c) return false;
      return areRequirementsSatisfied(c, this.activeIds);
    }

    /**
     * 获取与目标指标冲突的当前已激活指标 ID 列表（含同互斥组与双向 conflicts）
     */
    getActiveConflictIds(contractId) {
      const c = this.byId[contractId];
      if (!c || this.activeIds.has(contractId)) return [];
      const out = [];
      for (const activeId of this.activeIds) {
        if (activeId === contractId) continue;
        const other = this.byId[activeId];
        if (!other) continue;
        const sameMutex = Boolean(c.mutexGroup && other.mutexGroup === c.mutexGroup);
        const forwardConflict = Array.isArray(c.conflicts) && c.conflicts.includes(activeId);
        const reverseConflict = Array.isArray(other.conflicts) && other.conflicts.includes(contractId);
        if (sameMutex || forwardConflict || reverseConflict) {
          out.push(activeId);
        }
      }
      return out;
    }

    hasExplicitConflict(contractId) {
      const c = this.byId[contractId];
      if (!c || this.activeIds.has(contractId)) return false;
      for (const activeId of this.activeIds) {
        const other = this.byId[activeId];
        if (!other || activeId === contractId) continue;
        const forward = Array.isArray(c.conflicts) && c.conflicts.includes(activeId);
        const reverse = Array.isArray(other.conflicts) && other.conflicts.includes(contractId);
        if (forward || reverse) return true;
      }
      return false;
    }

    getMissingRequirementLabel(contractId) {
      const c = this.byId[contractId];
      if (!c || !Array.isArray(c.requires) || c.requires.length === 0) return '';
      const isDomainReq = c.requires.every(id => DOMAIN_IDS.includes(id));
      if (isDomainReq) {
        if (c.requires.length === 1 && c.requires[0] === 'dom_3') return '「考研深渊 III」';
        if (c.requires.length === 2 && c.requires.includes('dom_2') && c.requires.includes('dom_3')) {
          return '「高中考纲 II」或「考研深渊 III」';
        }
        return '任意「考纲域」指标';
      }

      if (contractId === 'haz_chase_all') {
        if (!this.hasRequiredDomain()) return '先选「考纲域」，再启用任意新题型指标';
        return '任意新题型指标（词组 / 默写 / 语境 / 考题）';
      }

      if (contractId === 'mode_phr_spell') {
        if (!this.hasRequiredDomain()) return '先选「考纲域」，再启用任意「默写变动」';
        return '任意「默写变动」指标';
      }

      const hasSpell = c.requires.some(id => id.startsWith('mode_spell'));
      const hasPhr = c.requires.some(id => id.startsWith('mode_phr'));
      if (!this.hasRequiredDomain()) {
        if (hasSpell && hasPhr) return '先选「考纲域」，再启用 ≥5 题词组/默写变动';
        if (hasSpell) return '先选「考纲域」，再启用「铭刻 II / 铭刻潮汐」';
        if (hasPhr) return '先选「考纲域」，再启用「纠缠 II / 短语潮汐」';
      }
      if (hasSpell && hasPhr) return '≥5 题的「词组变动」或「默写变动」';
      if (hasSpell) return '「铭刻拼写 II」或「铭刻潮汐」';
      if (hasPhr) return '「纠缠 II」或「短语潮汐」';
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

      // 互斥组 + 双向显式冲突自动替换
      const replacedIds = this.getActiveConflictIds(contractId);
      for (const rid of replacedIds) {
        this.activeIds.delete(rid);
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
      const pending = Array.isArray(ids)
        ? Array.from(new Set(ids.filter(id => Boolean(this.byId[id]))))
        : [];
      // 按多级前置依赖逐层解锁（考纲域 -> 题型改写 -> 神经封锁/零容错）
      let progressed = true;
      while (progressed && pending.length > 0) {
        progressed = false;
        for (let i = 0; i < pending.length; ) {
          const id = pending[i];
          if (this.activeIds.has(id)) {
            pending.splice(i, 1);
            continue;
          }
          if (this.isUnlocked(id)) {
            this.toggle(id);
            pending.splice(i, 1);
            progressed = true;
          } else {
            i++;
          }
        }
      }
    }

    getPresetIds(presetKey) {
      switch (presetKey) {
        case 'clear':
          return [];
        case 'f':
          // F (55 分): 初中考纲 I + 词性失真 I
          return ['dom_1', 'sig_trim1'];
        case 'c':
        case 'recruit':
          // C (150 分): 初中考纲 I + 纠缠 I + 铭刻 I + 词性失真 I + 沙漏 I + 脆弱 I + 冻结
          return ['dom_1', 'mode_phr1', 'mode_spell1', 'sig_trim1', 'haz_time1', 'haz_hp1', 'haz_mud'];
        case 'b':
          // B (260 分): 初中考纲 I + 长词纵深 + 双极映射 + 纠缠 I + 铭刻 I + 六重回响 + 词性失真 I + 孤义孤岛 II + 沙漏 I + 脆弱 I + 冻结
          return [
            'dom_1', 'dom_long',
            'mode_rev', 'mode_phr1', 'mode_spell1',
            'sig_opt6', 'sig_trim1', 'sig_trim2',
            'haz_time1', 'haz_hp1', 'haz_mud'
          ];
        case 'a':
          // A (420 分): 高中考纲 II + 长词纵深 + 双极映射 + 纠缠 II + 铭刻 II + 语境辨析 + 六重回响 + 词性失真 I + 孤义孤岛 II + 沙漏 II + 脆弱 I + 错义反噬
          return [
            'dom_2', 'dom_long',
            'mode_rev', 'mode_phr2', 'mode_spell2', 'mode_ctx1',
            'sig_opt6', 'sig_trim1', 'sig_trim2',
            'haz_time2', 'haz_hp1', 'haz_chase2'
          ];
        case 's':
        case 'veteran':
          // S (685 分): 考研深渊 III + 长词纵深 + 僻义沉降 + 双极映射 + 纠缠 II + 铭刻 II + 词组铭刻 + 语境辨析 + 真题 I + 六重回响 + 同源镜像 + 词性失真 I + 孤义孤岛 II + 弥漫 + 闪瞬 + 沙漏 II + 脆弱 II + 错义反噬
          return [
            'dom_3', 'dom_long', 'dom_rare',
            'mode_rev', 'mode_phr2', 'mode_spell2', 'mode_phr_spell', 'mode_ctx1', 'mode_exam1',
            'sig_opt6', 'sig_confuse', 'sig_trim1', 'sig_trim2', 'sig_fog',
            'sen_flash',
            'haz_time2', 'haz_hp2', 'haz_chase2'
          ];
        case 'v':
        case 'lockdown':
          // V (940 分): 考研深渊 III + 近满配高危组合（仅让出黑箱键入与脆弱 III，保留脆弱 II）
          return [
            'dom_3', 'dom_long', 'dom_rare',
            'mode_rev', 'mode_phr_add', 'mode_spell_add', 'mode_phr_spell', 'mode_ctx_add', 'mode_exam_add2',
            'sig_opt6', 'sig_confuse', 'sig_trim1', 'sig_trim2', 'sig_fog',
            'sen_noback', 'sen_flash',
            'haz_time3', 'haz_hp2', 'haz_chase3', 'haz_chase_all', 'haz_zero_s'
          ];
        case 'phi':
        case 'max':
          // φ (1000 分): 精确求解最高分组合（自动遵守冲突约束）
          return this._optimalMaxIds.slice();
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
      const startHp = this.activeIds.has('pro_allin') ? Math.max(1, maxHp - 1) : maxHp;
      const initialCount = BASE_COUNT + countDelta;

      // 题型分配优先级
      let mcqCount = BASE_COUNT;
      let phraseCount = 0;
      let spellCount = 0;
      let contextCount = 0;
      let examCount = 0;

      if (this.activeIds.has('mode_phr1')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_phr1.desc, 2);
        phraseCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_phr2')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_phr2.desc, 5);
        phraseCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_phr_add')) {
        phraseCount = parseAddCountFromContract(this.byId.mode_phr_add, 5);
      }

      if (this.activeIds.has('mode_spell1')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_spell1.desc, 2);
        spellCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_spell2')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_spell2.desc, 5);
        spellCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_spell_add')) {
        spellCount = parseAddCountFromContract(this.byId.mode_spell_add, 5);
      }

      if (this.activeIds.has('mode_ctx1')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_ctx1.desc, 4);
        contextCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_ctx_add')) {
        contextCount = parseAddCountFromContract(this.byId.mode_ctx_add, 4);
      }

      if (this.activeIds.has('mode_exam1')) {
        const n = parseReplaceCountFromDesc(this.byId.mode_exam1.desc, 2);
        examCount = n;
        mcqCount -= n;
      } else if (this.activeIds.has('mode_exam_add1')) {
        examCount = parseAddCountFromContract(this.byId.mode_exam_add1, 2);
      } else if (this.activeIds.has('mode_exam_add2')) {
        examCount = parseAddCountFromContract(this.byId.mode_exam_add2, 4);
      }

      mcqCount = Math.max(0, mcqCount);
      const revMcqCount = this.activeIds.has('mode_rev') ? Math.floor(mcqCount / 2) : 0;
      const normalMcqCount = mcqCount - revMcqCount;
      const phraseSpellCount = this.activeIds.has('mode_phr_spell') ? Math.min(2, spellCount) : 0;
      const wordSpellCount = Math.max(0, spellCount - phraseSpellCount);

      let domainId = '';
      let domainLabel = '待选考纲域（必选）';
      if (this.activeIds.has('dom_3')) {
        domainId = 'dom_3';
        domainLabel = '红宝书(2027) · 词组与真题';
      } else if (this.activeIds.has('dom_2')) {
        domainId = 'dom_2';
        domainLabel = '高中考纲 · 518词组';
      } else if (this.activeIds.has('dom_1')) {
        domainId = 'dom_1';
        domainLabel = '初中考纲 · 考纲词组';
      }

      const hasDomain = Boolean(domainId);
      const rank = getCrisisRank(totalScore, this.maxPossibleScore, hasDomain, false);

      return {
        hasDomain,
        canDeploy: hasDomain,
        totalScore,
        maxPossibleScore: this.maxPossibleScore,
        rank,
        activeCount: this.activeIds.size,
        totalTime,
        timeDelta,
        maxHp,
        startHp,
        hpDelta,
        initialCount,
        countDelta,
        mcqCount,
        normalMcqCount,
        revMcqCount,
        contextCount,
        examCount,
        phraseCount,
        spellCount,
        wordSpellCount,
        phraseSpellCount,
        domainId,
        domainLabel,
        activeContracts: Array.from(this.activeIds).map(id => this.byId[id]).filter(Boolean)
      };
    }
  }

  function getCrisisRank(score, maxScore = 1000, hasDomain = true, isFullCombo = false) {
    if (!hasDomain || score <= 0) return { code: 'F', label: '未选指标', tier: 'f' };
    if (score >= maxScore) return { code: 'φ', label: '终末满配', tier: 'phi', isFullCombo: Boolean(isFullCombo) };
    if (isFullCombo) return { code: 'V', label: '全连突破', tier: 'v_fc', isFullCombo: true };
    if (score >= 880) return { code: 'V', label: '绝境封锁', tier: 'v', isFullCombo: false };
    if (score >= 560) return { code: 'S', label: '高危合约', tier: 's', isFullCombo: false };
    if (score >= 340) return { code: 'A', label: '警戒协议', tier: 'a', isFullCombo: false };
    if (score >= 240) return { code: 'B', label: '常规试炼', tier: 'b', isFullCombo: false };
    if (score >= 80) return { code: 'C', label: '基础演练', tier: 'c', isFullCombo: false };
    return { code: 'F', label: '初阶试探', tier: 'f', isFullCombo: false };
  }

  function compactLogEntry(q, panel) {
    const entry = q && q.entry && q.entry.w
      ? {
          w: String(q.entry.w),
          p: String(q.entry.p || ''),
          s: Array.isArray(q.entry.s) ? q.entry.s.slice(0, 8) : []
        }
      : null;
    return {
      phone: (q && (q.promptSub || q.phone || (q.entry && q.entry.p))) || '',
      domainId: (q && q.domainId) || (panel && panel.domainId) || 'dom_1',
      domainLabel: (q && q.domainLabel) || (panel && panel.domainLabel) || '',
      mistakeId: (q && q.mistakeId) || '',
      entry
    };
  }

  /**
   * 局内战斗状态机（负责题列、HP、倒计时、连击、试错缓冲、跳过、错题复习模式、冻结、闪瞬、追击、虹吸、孤注一掷、胜负结算）
   */
  class BattleSession {
    constructor({ panel, activeIds, queue, domainData, lexicon, reviewMode = false }) {
      this.panel = panel;
      this.isReviewMode = Boolean(reviewMode);
      this.activeSet = this.isReviewMode ? new Set() : new Set(activeIds);
      this.queue = queue.slice();
      this.domainData = domainData;
      this.lexicon = lexicon;

      this.status = 'running'; // 'running' | 'victory' | 'defeat'
      this.endReason = '';     // 'cleared' | 'hp_zero' | 'timeout' | 'aborted'

      this.maxHp = this.isReviewMode ? 999 : panel.maxHp;
      this.hp = this.isReviewMode ? 999 : (this.has('pro_allin') ? Math.max(1, this.maxHp - 1) : this.maxHp);
      this.initialTimeSec = this.isReviewMode ? 0 : panel.totalTime;
      this.remainingMs = this.isReviewMode ? Number.POSITIVE_INFINITY : panel.totalTime * 1000;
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
      this.siphonPenaltyCount = 0;
      this.siphonPenaltySec = 0;
      this.allInHealCount = 0;
      this.allInHealStreak = 0;

      this.freezeRemainingMs = 0;
      this.freezeKind = ''; // 'mud' (冻结后切题) | 'mud_retry' (冻结后继续重试)
      this.pendingAdvanceAfterFreeze = false;
      this.awaitingAdvance = false;

      this.fogObscured = false;
      this.flashObscured = false;
      this.firstWrongAnswer = '';
      this.firstWrongMatchedEntry = null;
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
     * 环境：闪瞬 —— 词组与默写开始作答后立即隐藏题干
     */
    triggerFlashObscuration() {
      if (this.status !== 'running' || this.awaitingAdvance || this.flashObscured) return false;
      if (!this.has('sen_flash')) return false;
      const q = this.getCurrentQuestion();
      if (!q || (q.type !== 'phrase' && q.type !== 'spell' && q.type !== 'phrase_spell')) return false;
      this.flashObscured = true;
      return true;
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
      if (!this.isReviewMode) {
        this.remainingMs = Math.max(0, this.remainingMs - dtMs);

        if (this.remainingMs <= 0) {
          this.status = 'defeat';
          this.endReason = 'timeout';
          events.timedOut = true;
          return events;
        }
      }

      // 检测环境：弥漫（选择题题干仅显示 2 秒）
      const q = this.getCurrentQuestion();
      if (q && (q.type === 'word_mcq' || q.type === 'word_mcq_rev') && this.has('sig_fog') && !this.fogObscured) {
        if (this.getQuestionElapsedMs() >= FOG_DURATION_MS) {
          this.fogObscured = true;
          events.fogTriggered = true;
        }
      }

      // 冻结冷却倒计时（环境：冻结）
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

    _applySiphonWrongPenalty() {
      if (!this.has('pro_siphon')) return 0;
      this.remainingMs = Math.max(0, this.remainingMs - SIPHON_PENALTY_SEC * 1000);
      this.siphonPenaltyCount++;
      this.siphonPenaltySec += SIPHON_PENALTY_SEC;
      return SIPHON_PENALTY_SEC;
    }

    _isChoiceQuestion(q) {
      return Boolean(q && (q.type === 'word_mcq' || q.type === 'word_mcq_rev' || q.type === 'context_mcq' || q.type === 'exam'));
    }

    _lookupMatchedEntry(rawAnswer, qType) {
      if (!this.lexicon || typeof this.lexicon.lookupLexiconMatch !== 'function') return null;
      return this.lexicon.lookupLexiconMatch(rawAnswer, qType, this.domainData);
    }

    _tryAppendChaseQuestion(q, wrongOption = null) {
      if (!q || q.isChase || !this.lexicon || !this.domainData) return null;
      const isWordMcq = q.type === 'word_mcq' || q.type === 'word_mcq_rev';
      const hasAllChase = this.has('haz_chase_all');
      const hasMcqChase = this.has('haz_chase2') || this.has('haz_chase3');

      if (!hasAllChase && !(isWordMcq && hasMcqChase)) return null;

      let chaseQ = null;
      if (hasAllChase && typeof this.lexicon.buildUniversalChaseQuestion === 'function') {
        chaseQ = this.lexicon.buildUniversalChaseQuestion(q, wrongOption, this.domainData, this.activeSet);
      } else if (isWordMcq && hasMcqChase) {
        const chaseMode = this.has('haz_chase3') ? 'haz_chase3' : 'haz_chase2';
        const targetOpt = wrongOption || (q.options && q.options[q.correctIdx]) || {
          word: q.word,
          phone: q.promptSub || '',
          meaning: q.meaning,
          fullMeaning: q.fullMeaning || q.meaning,
          entry: q.entry
        };
        chaseQ = this.lexicon.buildChaseQuestion(
          targetOpt,
          chaseMode,
          this.domainData.words,
          this.activeSet,
          q.word
        );
      }

      if (chaseQ) {
        this.queue.push(chaseQ);
        this.chaseAddedCount++;
      }
      return chaseQ;
    }

    /**
     * 提交选择题（单词选择 / 逆转选词 / 语境选择题 / 考研真题）答案
     */
    submitMcq(optionIndex) {
      if (this.status !== 'running' || this.awaitingAdvance) return { ignored: true };
      if (this.isInputFrozen()) return { ignored: true, reason: 'frozen' };
      const q = this.getCurrentQuestion();
      if (!this._isChoiceQuestion(q)) return { ignored: true };

      const chosen = q.options[optionIndex];
      if (!chosen) return { ignored: true };

      const responseMs = this.getQuestionElapsedMs();
      const isCorrect = optionIndex === q.correctIdx;

      if (isCorrect) {
        const okAnswer = q.type === 'exam'
          ? `${['A', 'B', 'C', 'D'][optionIndex] || (optionIndex + 1)}. ${chosen.word}`
          : (q.type === 'context_mcq' ? chosen.meaning : chosen.word);
        const res = this._handleCorrect(q, okAnswer, responseMs, true);
        return {
          ignored: false,
          correct: true,
          chosenIndex: optionIndex,
          correctIndex: q.correctIdx,
          ...res
        };
      }

      // 选择题答错：直接扣 1 HP（复习模式不扣血），清空连击与孤注一掷计数，叠加虹吸答错罚时
      const hpDelta = this.isReviewMode ? 0 : -1;
      if (!this.isReviewMode) {
        this.hp = Math.max(0, this.hp - 1);
      }
      this.combo = 0;
      this.allInHealStreak = 0;
      this.totalAnsweredCount++;
      const siphonPenaltySec = this._applySiphonWrongPenalty();

      let wrongDisplay = '';
      let matchedEntry = null;
      if (q.type === 'word_mcq_rev') {
        wrongDisplay = chosen.word;
        matchedEntry = {
          word: chosen.word,
          phone: chosen.phone || '',
          meaning: chosen.fullMeaning || chosen.meaning || '',
          kind: 'word'
        };
      } else if (q.type === 'word_mcq') {
        wrongDisplay = chosen.meaning;
        matchedEntry = {
          word: chosen.word,
          phone: chosen.phone || '',
          meaning: chosen.fullMeaning || chosen.meaning || '',
          kind: 'word'
        };
      } else if (q.type === 'context_mcq') {
        wrongDisplay = chosen.meaning;
        if (chosen.isSameWordSense) {
          matchedEntry = {
            word: chosen.word,
            phone: chosen.phone || '',
            meaning: `同词他义：${chosen.meaning}`,
            kind: 'sense'
          };
        } else if (chosen.word) {
          matchedEntry = {
            word: chosen.word,
            phone: chosen.phone || '',
            meaning: chosen.fullMeaning || chosen.meaning || '',
            kind: 'word'
          };
        }
      } else if (q.type === 'exam') {
        const letter = ['A', 'B', 'C', 'D'][optionIndex] || String(optionIndex + 1);
        wrongDisplay = `${letter}. ${chosen.word}`;
        matchedEntry = this._lookupMatchedEntry(chosen.word, 'exam');
      }

      this.log.push({
        index: this.currentIndex + 1,
        type: q.type,
        isChase: q.isChase,
        chaseLabel: q.chaseLabel,
        word: q.word,
        prompt: q.type === 'exam' || q.type === 'context_mcq' ? q.prompt : '',
        meaning: q.fullMeaning || q.meaning,
        testedMeaning: q.meaning || '',
        userAnswer: wrongDisplay,
        matchedEntry,
        correct: false,
        firstTryCorrect: false,
        skipped: false,
        responseMs,
        siphonPenaltySec,
        ...compactLogEntry(q, this.panel)
      });

      if (!this.isReviewMode && (this.hp <= 0 || this.remainingMs <= 0)) {
        this.status = 'defeat';
        this.endReason = this.hp <= 0 ? 'hp_zero' : 'timeout';
        return {
          ignored: false,
          correct: false,
          hpDelta,
          siphonPenaltySec,
          chosenIndex: optionIndex,
          correctIndex: q.correctIdx,
          defeated: true,
          endReason: this.endReason,
          chaseAdded: null,
          freezeMs: 0
        };
      }

      // 失误冻结与追击检测（全域追击可与环境泥沼叠加触发）
      let freezeMs = 0;
      if (this.has('haz_mud')) {
        freezeMs = FREEZE_DURATION_MS;
        this.freezeRemainingMs = FREEZE_DURATION_MS;
        this.freezeKind = 'mud';
        this.pendingAdvanceAfterFreeze = true;
      }

      const chaseAdded = this._tryAppendChaseQuestion(q, chosen);

      if (freezeMs === 0) {
        this.awaitingAdvance = true;
      }

      return {
        ignored: false,
        correct: false,
        hpDelta,
        siphonPenaltySec,
        chosenIndex: optionIndex,
        correctIndex: q.correctIdx,
        defeated: false,
        chaseAdded,
        freezeMs,
        needsManualAdvance: freezeMs === 0
      };
    }

    /**
     * 跳过本题：直接视为答错（无试错缓冲，正常结算扣血、连击归零、虹吸罚时、冻结与追击）
     */
    skipCurrentQuestion() {
      if (this.status !== 'running' || this.awaitingAdvance) return { ignored: true };
      if (this.isInputFrozen()) return { ignored: true, reason: 'frozen' };
      const q = this.getCurrentQuestion();
      if (!q) return { ignored: true };

      const responseMs = this.getQuestionElapsedMs();
      const hpDelta = this.isReviewMode ? 0 : -1;
      if (!this.isReviewMode) {
        this.hp = Math.max(0, this.hp - 1);
      }
      this.combo = 0;
      this.allInHealStreak = 0;
      this.totalAnsweredCount++;
      const siphonPenaltySec = this._applySiphonWrongPenalty();

      this.log.push({
        index: this.currentIndex + 1,
        type: q.type,
        isChase: q.isChase,
        chaseLabel: q.chaseLabel,
        word: q.word,
        prompt: q.type === 'exam' || q.type === 'context_mcq' ? q.prompt : '',
        meaning: q.fullMeaning || q.meaning,
        testedMeaning: q.meaning || '',
        userAnswer: '已跳过',
        matchedEntry: null,
        correct: false,
        firstTryCorrect: false,
        skipped: true,
        responseMs,
        siphonPenaltySec,
        ...compactLogEntry(q, this.panel)
      });

      const isMcq = this._isChoiceQuestion(q);
      const correctIndex = isMcq ? q.correctIdx : -1;

      if (!this.isReviewMode && (this.hp <= 0 || this.remainingMs <= 0)) {
        this.status = 'defeat';
        this.endReason = this.hp <= 0 ? 'hp_zero' : 'timeout';
        return {
          ignored: false,
          skipped: true,
          correct: false,
          hpDelta,
          siphonPenaltySec,
          correctIndex,
          defeated: true,
          endReason: this.endReason,
          chaseAdded: null,
          freezeMs: 0
        };
      }

      let freezeMs = 0;
      if (this.has('haz_mud')) {
        freezeMs = FREEZE_DURATION_MS;
        this.freezeRemainingMs = FREEZE_DURATION_MS;
        this.freezeKind = 'mud';
        this.pendingAdvanceAfterFreeze = true;
      }

      const chaseAdded = this._tryAppendChaseQuestion(q, null);

      if (freezeMs === 0) {
        this.awaitingAdvance = true;
      }

      return {
        ignored: false,
        skipped: true,
        correct: false,
        hpDelta,
        siphonPenaltySec,
        correctIndex,
        defeated: false,
        chaseAdded,
        freezeMs,
        needsManualAdvance: freezeMs === 0
      };
    }

    /**
     * 提交单词默写 / 词组默写题答案
     */
    submitSpell(rawInput) {
      if (this.status !== 'running' || this.awaitingAdvance) return { ignored: true };
      if (this.isInputFrozen()) return { ignored: true, reason: 'frozen' };
      const q = this.getCurrentQuestion();
      if (!q || (q.type !== 'spell' && q.type !== 'phrase_spell')) return { ignored: true };

      const cleaned = String(rawInput || '').trim();
      if (!cleaned) return { ignored: true, reason: 'empty' };

      const responseMs = this.getQuestionElapsedMs();
      let isCorrect = false;
      let displayAnswer = cleaned;

      if (q.type === 'phrase_spell') {
        const fillable = Array.isArray(q.fillableWords) && q.fillableWords.length > 0
          ? q.fillableWords
          : String(q.word || '').split(/\s+/).filter(Boolean);
        const targetCompact = fillable.join('').toLowerCase();
        const userCompact = cleaned.replace(/\s+/g, '').toLowerCase();
        isCorrect = userCompact === targetCompact;

        // 按词块长度切分展示用户作答（供战报记录可读展示）
        const parts = [];
        let cursor = 0;
        for (const fw of fillable) {
          const seg = userCompact.slice(cursor, cursor + fw.length);
          if (seg) parts.push(seg);
          cursor += fw.length;
        }
        if (cursor < userCompact.length) parts.push(userCompact.slice(cursor));
        displayAnswer = parts.join(' ') || cleaned;
      } else {
        isCorrect = cleaned.toLowerCase() === q.word.toLowerCase();
      }

      if (isCorrect) {
        const isFirstTry = this.currentAttempt === 0;
        const res = this._handleCorrect(q, displayAnswer, responseMs, isFirstTry);
        return {
          ignored: false,
          correct: true,
          firstTry: isFirstTry,
          ...res
        };
      }

      return this._handleConstructedWrong(q, displayAnswer, responseMs);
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
      // 任何答错（包含首次试错）均清空连击与孤注一掷计数，并结算虹吸答错罚时
      this.combo = 0;
      this.allInHealStreak = 0;
      const siphonPenaltySec = this._applySiphonWrongPenalty();

      const zeroTolerance = this.has('haz_zero_s');

      // 默认拥有 1 次修改缓冲（除非激活队列：零容错或已用完试错次数）
      const matchedEntry = this._lookupMatchedEntry(userAnswerStr, q.type);
      if (!zeroTolerance && this.currentAttempt === 0) {
        this.currentAttempt = 1;
        this.firstWrongAnswer = userAnswerStr;
        this.firstWrongMatchedEntry = matchedEntry;
        if (this.remainingMs <= 0) {
          this.status = 'defeat';
          this.endReason = 'timeout';
          return {
            ignored: false,
            correct: false,
            retryAvailable: false,
            hpDelta: 0,
            siphonPenaltySec,
            freezeMs: 0,
            chaseAdded: null,
            defeated: true,
            endReason: 'timeout'
          };
        }

        let freezeMs = 0;
        if (this.has('haz_mud')) {
          freezeMs = FREEZE_DURATION_MS;
          this.freezeRemainingMs = FREEZE_DURATION_MS;
          this.freezeKind = 'mud_retry';
          this.pendingAdvanceAfterFreeze = false;
        }
        return {
          ignored: false,
          correct: false,
          retryAvailable: true,
          hpDelta: 0,
          siphonPenaltySec,
          freezeMs,
          chaseAdded: null,
          defeated: false
        };
      }

      // 零容错首次答错 或 二次提交仍错误 -> 扣 1 HP（复习模式不扣血）并切题（泥沼生效时冻结 3 秒供复盘后切题）
      const hpDelta = this.isReviewMode ? 0 : -1;
      if (!this.isReviewMode) {
        this.hp = Math.max(0, this.hp - 1);
      }
      this.totalAnsweredCount++;
      this.log.push({
        index: this.currentIndex + 1,
        type: q.type,
        isChase: q.isChase,
        chaseLabel: q.chaseLabel,
        word: q.word,
        meaning: q.fullMeaning || q.meaning,
        testedMeaning: q.meaning || '',
        userAnswer: userAnswerStr,
        firstWrongAnswer: this.firstWrongAnswer || '',
        matchedEntry,
        firstWrongMatchedEntry: this.firstWrongMatchedEntry || null,
        correct: false,
        firstTryCorrect: false,
        skipped: false,
        responseMs,
        siphonPenaltySec,
        ...compactLogEntry(q, this.panel)
      });

      if (!this.isReviewMode && (this.hp <= 0 || this.remainingMs <= 0)) {
        this.status = 'defeat';
        this.endReason = this.hp <= 0 ? 'hp_zero' : 'timeout';
        return {
          ignored: false,
          correct: false,
          retryAvailable: false,
          hpDelta,
          siphonPenaltySec,
          freezeMs: 0,
          chaseAdded: null,
          defeated: true,
          endReason: this.endReason
        };
      }

      let freezeMs = 0;
      if (this.has('haz_mud')) {
        freezeMs = FREEZE_DURATION_MS;
        this.freezeRemainingMs = FREEZE_DURATION_MS;
        this.freezeKind = 'mud';
        this.pendingAdvanceAfterFreeze = true;
      }

      const chaseAdded = this._tryAppendChaseQuestion(q, null);

      if (freezeMs === 0) {
        this.awaitingAdvance = true;
      }

      return {
        ignored: false,
        correct: false,
        retryAvailable: false,
        hpDelta,
        siphonPenaltySec,
        freezeMs,
        chaseAdded,
        defeated: false,
        needsManualAdvance: freezeMs === 0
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

        // 协议：孤注一掷 —— 血量不满时每连续首答正确 5 题回复 1 HP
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

      // 协议：时间虹吸 —— 4 秒内答对 +4 秒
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
        prompt: q.type === 'exam' || q.type === 'context_mcq' ? q.prompt : '',
        meaning: q.fullMeaning || q.meaning,
        testedMeaning: q.meaning || '',
        userAnswer: userAnswerStr,
        firstWrongAnswer: !isFirstTry ? (this.firstWrongAnswer || '') : '',
        matchedEntry: !isFirstTry ? (this.firstWrongMatchedEntry || null) : null,
        correct: true,
        firstTryCorrect: isFirstTry,
        skipped: false,
        responseMs,
        siphonTriggered,
        ...compactLogEntry(q, this.panel)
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
      this.flashObscured = false;
      this.firstWrongAnswer = '';
      this.firstWrongMatchedEntry = null;
      this.questionStartElapsedMs = this.elapsedMs;

      if (this.currentIndex >= this.queue.length) {
        if (this.isReviewMode || (this.hp > 0 && this.remainingMs > 0)) {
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
      const isFullCombo = Boolean(
        victory &&
        !this.isReviewMode &&
        totalQ > 0 &&
        this.firstTryCorrectCount === totalQ &&
        this.maxCombo === totalQ
      );
      const finalRank = this.isReviewMode
        ? { code: 'REV', label: '错题复习', tier: 'review', isFullCombo: false }
        : (victory
          ? getCrisisRank(this.panel.totalScore, this.panel.maxPossibleScore, true, isFullCombo)
          : { code: 'FAIL', label: '行动失败', tier: 'fail', isFullCombo: false });
      return {
        victory,
        isFullCombo,
        isReviewMode: this.isReviewMode,
        status: this.status,
        endReason: this.endReason,
        crisisScore: (victory && !this.isReviewMode) ? this.panel.totalScore : 0,
        attemptedScore: this.isReviewMode ? 0 : this.panel.totalScore,
        rank: finalRank,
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
        siphonPenaltyCount: this.siphonPenaltyCount,
        siphonPenaltySec: this.siphonPenaltySec,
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
    SIPHON_PENALTY_SEC,
    ALLIN_REVEAL_REMAINING,
    ALLIN_HEAL_STREAK,
    DOMAIN_IDS,
    solveOptimalMaxSelection,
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
