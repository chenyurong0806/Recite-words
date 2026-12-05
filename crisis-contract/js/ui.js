/**
 * 危机合约：溯迹行动 - 终端交互与界面控制器
 * 明日方舟指标关系图谱/概览折叠 × 终末地加载画面与清单 × 词迹
 */
(function () {
  'use strict';

  const RULES = window.CRISIS_RULES_DATA;
  const Engine = window.CrisisEngine;
  const Lexicon = window.CrisisLexicon;
  const Audio = window.CrisisAudio;
  const Bridge = window.CrisisBridge;

  /* 34 项指标专属独一无二战术图标 + 6 项分类概览图标（24x24 明日方舟风几何剪影） */
  const ICONS = {
    /* ---- 分类概览图标 ---- */
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    hourglass: '<path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',

    /* ---- 1. 词典地层 (6) ---- */
    dom_1: '<path d="M3 6.5L11 4.5v13l-8 2z" fill="currentColor" fill-opacity="0.16"/><path d="M11 4.5L19 6.5v6.5"/><line x1="6" y1="10" x2="8.8" y2="9.3"/><line x1="6" y1="13.5" x2="8.8" y2="12.8"/><path d="M18.5 15v5.5M17 15h3M17 20.5h3" stroke-width="1.8"/>',
    dom_2: '<polygon points="11,2.5 19.5,7 2.5,7" fill="currentColor" stroke="none"/><path d="M5 8.5v9M11 8.5v9M17 8.5v4.5M3 18.5h11"/><path d="M16.5 15v5.5M19.5 15v5.5M15.3 15h5.4M15.3 20.5h5.4" stroke-width="1.7"/>',
    dom_3: '<polygon points="12,2.5 19,6.5 12,11 5,6.5" fill="currentColor" stroke="none"/><path d="M3.5 10.5l8.5 4.8 8.5-4.8"/><path d="M4.5 14.5l7.5 4.2 2.2-1.2"/><path d="M15.2 15.6v5.2M17.8 15.6v5.2M20.4 15.6v5.2M14.3 15.6h7M14.3 20.8h7" stroke-width="1.5"/>',
    dom_short1: '<polygon points="3,4 20,4 13.5,11.5 13.5,18.5 9.5,16.5 9.5,11.5" fill="currentColor" fill-opacity="0.18"/><circle cx="11.5" cy="20.6" r="1.4" fill="currentColor" stroke="none"/><path d="M19.5 14.5v5.5M18 14.5h3M18 20h3" stroke-width="1.7"/>',
    dom_short2: '<polygon points="2.5,3.5 19.5,3.5 14,10.5 8,10.5" fill="currentColor" stroke="none"/><path d="M6.5 12.5h9M8 15.5h6"/><circle cx="7" cy="19.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="11.5" cy="20.2" r="1.2" fill="currentColor" stroke="none"/><path d="M16.5 14.5v5.5M19.5 14.5v5.5M15.5 14.5h5M15.5 20h5" stroke-width="1.6"/>',
    dom_rare: '<path d="M2.5 8.5c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 6.6 0 3.6-1.4 5.8 0"/><polygon points="12,11 16,15.5 12,21.5 8,15.5" fill="currentColor" stroke="none"/><path d="M12 2.5v6M9.5 6.2L12 8.7l2.5-2.5"/>',

    /* ---- 2. 题型改写 (7) ---- */
    mode_phr1: '<rect x="3" y="7" width="8.5" height="6.5" rx="3.2"/><rect x="9.5" y="10.5" width="8.5" height="6.5" rx="3.2"/><path d="M19.8 14.8v5.4M18.4 14.8h2.8M18.4 20.2h2.8" stroke-width="1.7"/>',
    mode_phr2: '<polygon points="8,4 13,9 8,14 3,9" fill="currentColor" fill-opacity="0.18"/><polygon points="15,6 20,11 15,16 10,11" fill="currentColor" fill-opacity="0.18"/><line x1="8" y1="9" x2="15" y2="11"/><path d="M16.5 15.2v5.2M19.5 15.2v5.2M15.5 15.2h5M15.5 20.4h5" stroke-width="1.6"/>',
    mode_phr_add: '<path d="M2.5 15.5c2.5-3 5.2-3 7.5 0s5 3 7.5 0"/><path d="M2.5 20c2.5-2.8 5.2-2.8 7.5 0s5 2.8 7.5 0"/><path d="M17.5 3.5v7M14 7h7" stroke-width="2.3"/><polygon points="5,5 10.5,5 7.75,10" fill="currentColor" stroke="none"/>',
    mode_spell1: '<polygon points="16.5,3 20.5,7 9.5,18 4.5,19 5.5,14" fill="currentColor" fill-opacity="0.18"/><line x1="14" y1="5.5" x2="18" y2="9.5"/><line x1="4" y1="21" x2="13.5" y2="21"/><path d="M19.5 14.8v5.5M18 14.8h3M18 20.3h3" stroke-width="1.7"/>',
    mode_spell2: '<path d="M3.5 5h10v13h-10z" fill="currentColor" fill-opacity="0.14"/><line x1="6" y1="9" x2="11" y2="9"/><line x1="6" y1="13" x2="10" y2="13"/><path d="M11.5 14.5L20 6l-2-2-8.5 8.5" fill="currentColor" stroke="none"/><path d="M16.5 15v5.4M19.5 15v5.4M15.5 15h5M15.5 20.4h5" stroke-width="1.6"/>',
    mode_spell_add: '<rect x="3" y="4.5" width="9.5" height="3.2" fill="currentColor" stroke="none"/><rect x="3" y="10" width="9.5" height="3.2" fill="currentColor" stroke="none"/><rect x="3" y="15.5" width="12.5" height="3.2" fill="currentColor" stroke="none"/><path d="M18 4v8M14 8h8" stroke-width="2.3"/><polygon points="18,14 21,18.5 15,18.5" fill="currentColor" stroke="none"/>',
    mode_rev: '<polygon points="15.5,3.5 21,8 15.5,12.5 15.5,9.5 4,9.5 4,6.5 15.5,6.5" fill="currentColor" stroke="none"/><polygon points="8.5,11.5 3,16 8.5,20.5 8.5,17.5 20,17.5 20,14.5 8.5,14.5" fill="currentColor" stroke="none"/>',

    /* ---- 3. 信号干扰 (5) ---- */
    sig_opt6: '<polygon points="12,2.5 20,7.2 20,16.8 12,21.5 4,16.8 4,7.2" fill="currentColor" fill-opacity="0.12"/><circle cx="12" cy="5.8" r="1.4" fill="currentColor" stroke="none"/><circle cx="17.2" cy="8.9" r="1.4" fill="currentColor" stroke="none"/><circle cx="17.2" cy="15.1" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18.2" r="1.4" fill="currentColor" stroke="none"/><circle cx="6.8" cy="15.1" r="1.4" fill="currentColor" stroke="none"/><circle cx="6.8" cy="8.9" r="1.4" fill="currentColor" stroke="none"/><polygon points="12,9.5 14.5,12 12,14.5 9.5,12" fill="currentColor" stroke="none"/>',
    sig_confuse: '<line x1="12" y1="3" x2="12" y2="21" stroke-dasharray="2.4 2.2"/><polygon points="9.5,5.5 3.5,12 9.5,18.5" fill="currentColor" stroke="none"/><polygon points="14.5,5.5 20.5,12 14.5,18.5" fill="none" stroke-width="2"/>',
    sig_nopos: '<path d="M4 7.5L9.5 4H20v9.5L14.5 17"/><circle cx="16.2" cy="7.8" r="1.3" fill="currentColor" stroke="none"/><path d="M3 20.5L21 2.5" stroke-width="2.2"/><path d="M4 12.5l6.5 6.5"/>',
    sig_single: '<polygon points="12,3.5 16.2,14.5 7.8,14.5" fill="currentColor" stroke="none"/><path d="M4 17.5c2.2 1.8 5 2.8 8 2.8s5.8-1 8-2.8"/><path d="M3 13.5h3M18 13.5h3"/><circle cx="12" cy="17.2" r="1.2" fill="currentColor" stroke="none"/>',
    sig_fog: '<path d="M2.5 11.5C5 7.5 8.4 5.8 12 5.8s7 1.7 9.5 5.7"/><circle cx="12" cy="11.5" r="2.6" fill="currentColor" stroke="none"/><path d="M3 15.8h12M7.5 19.2h13.5" stroke-width="2.1"/>',

    /* ---- 4. 神经封锁 (4) ---- */
    sen_noanchor: '<path d="M3 8h6M15 8h6M3 8v4M6 8v2.5M18 8v2.5M21 8v4"/><path d="M10.5 14.2a2.2 2.2 0 1 1 3 2c-.9.5-1.5 1-1.5 2"/><circle cx="12" cy="20.6" r="1.2" fill="currentColor" stroke="none"/>',
    sen_noback: '<polygon points="13.5,4 21,10.5 13.5,17 13.5,13 4,13 4,8 13.5,8" fill="currentColor" stroke="none"/><path d="M10.5 19.5H5.5L8 17"/><line x1="4" y1="21" x2="11.5" y2="15.5" stroke-width="2"/>',
    sen_blind: '<rect x="2.5" y="5" width="19" height="14" rx="2" fill="currentColor" fill-opacity="0.14" stroke-width="2.1"/><circle cx="7.5" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r="2" fill="currentColor" stroke="none"/>',
    sen_phr_reset: '<path d="M4.5 11.5A7.5 7.5 0 1 1 8.5 18.5"/><polyline points="2.5 8 4.5 12 8.5 10"/><rect x="10" y="9" width="3.6" height="3.6" fill="currentColor" stroke="none"/><rect x="14.8" y="13.5" width="3.6" height="3.6" fill="currentColor" stroke="none"/><rect x="8.8" y="14.5" width="3.2" height="3.2" fill="none" stroke-width="1.6"/>',

    /* ---- 5. 危机升级 (10) ---- */
    haz_time1: '<path d="M5.5 3.5h11M5.5 20.5h11"/><path d="M7 3.5v3.5l4 4.5-4 4.5v4.5M15 3.5v3.5l-4 4.5 4 4.5v4.5"/><polygon points="8.5,19 13.5,19 11,15" fill="currentColor" stroke="none"/><path d="M19.8 14.5v5.5M18.4 14.5h2.8M18.4 20h2.8" stroke-width="1.7"/>',
    haz_time2: '<path d="M4.5 3.5h11M4.5 20.5h9.5"/><path d="M6 3.5l4 6.5-4 6.5M14 3.5l-4 6.5 2.5 4"/><polyline points="16.5 5 19.5 8 16.5 11"/><path d="M16.5 14.8v5.5M19.5 14.8v5.5M15.5 14.8h5M15.5 20.3h5" stroke-width="1.6"/>',
    haz_hp1: '<path d="M11 3L4 6v5.8c0 4.6 3 7.8 7 9.2 1.8-.6 3.4-1.7 4.6-3.1"/><path d="M11 3l7 3v5.5"/><path d="M11.5 7.5l-2 4 3 1.2-1.8 3.8" stroke-width="2"/><path d="M19.6 14.8v5.5M18.2 14.8h2.8M18.2 20.3h2.8" stroke-width="1.7"/>',
    haz_hp2: '<path d="M10.5 3L3.5 6v5.5c0 4.5 3 7.7 7 9.2V3z" fill="currentColor" fill-opacity="0.18"/><path d="M13 3.5L19 6v5.5c0 1.4-.3 2.7-.9 3.9"/><path d="M10.5 3L3.5 6v5.5c0 4.5 3 7.7 7 9.2"/><path d="M16.5 15v5.5M19.5 15v5.5M15.5 15h5M15.5 20.5h5" stroke-width="1.6"/>',
    haz_hp3: '<polygon points="11,2.5 4,5.5 6,12 10.5,10" fill="currentColor" stroke="none"/><polygon points="13,3 19.5,6 17.5,12 13,10.5" fill="currentColor" stroke="none"/><polygon points="6.5,14.5 11.5,21 13.5,14" fill="currentColor" stroke="none"/><path d="M15.2 15.5v5.2M17.8 15.5v5.2M20.4 15.5v5.2M14.3 15.5h7M14.3 20.7h7" stroke-width="1.5"/>',
    haz_mud: '<polygon points="12,13.5 16.5,7.5 13.8,7.5 13.8,3 10.2,3 10.2,7.5 7.5,7.5" fill="currentColor" stroke="none"/><path d="M2.5 16c2.4-1.8 4.8-1.8 7.2 0s4.8 1.8 7.2 0 2.6-1.4 4.6 0" stroke-width="2"/><path d="M4 20c2.2-1.5 4.4-1.5 6.6 0s4.4 1.5 6.6 0 2-1 2.8 0" stroke-width="2"/>',
    haz_chase2: '<path d="M4 6.5L10.5 12 4 17.5" stroke-width="2.2"/><path d="M20 6.5L13.5 12 20 17.5" stroke-width="2.2"/><polygon points="12,3.5 14.5,7.5 9.5,7.5" fill="currentColor" stroke="none"/><polygon points="12,20.5 14.5,16.5 9.5,16.5" fill="currentColor" stroke="none"/>',
    haz_chase3: '<circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><polygon points="12,6.5 14.8,13.5 12,17.5 9.2,13.5" fill="currentColor" stroke="none"/>',
    haz_chase1: '<circle cx="12" cy="13" r="7.5"/><path d="M9.5 2.5h5M12 2.5v3"/><path d="M12 13l3-2.5"/><line x1="4" y1="20.5" x2="20" y2="5.5" stroke-width="2.2"/>',
    haz_zero_s: '<polygon points="12,2.5 21.5,12 12,21.5 2.5,12" fill="currentColor" fill-opacity="0.16" stroke-width="2"/><path d="M10.2 9.2L12 7.5v9M9.8 16.5h4.4" stroke-width="2.2"/>',

    /* ---- 6. 双刃协议 (2) ---- */
    pro_siphon: '<path d="M19.5 12a7.5 7.5 0 1 1-4.2-6.8"/><polyline points="17 3 19.8 5.2 16.8 7.6"/><polygon points="12.8,7 8.5,13 12,13 11.2,17.5 15.8,11.5 12.2,11.5" fill="currentColor" stroke="none"/>',
    pro_allin: '<polygon points="12,2.5 21.5,12 12,21.5 2.5,12" fill="none" stroke-width="1.9"/><path d="M12 3.2L3.2 12 12 20.8z" fill="currentColor" fill-opacity="0.22" stroke="none"/><path d="M15.2 9.5v5M12.7 12h5" stroke-width="2.2"/><circle cx="8.2" cy="12" r="1.5" fill="currentColor" stroke="none"/>'
  };

  /* 通用 UI 内联矢量图标（彻底杜绝图标字体缺字渲染） */
  const UI_ICONS = {
    check: '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    lock: '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    block: '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>',
    trash: '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    collapseUp: '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="17 14 12 9 7 14"/><polyline points="17 19 12 14 7 19"/></svg>',
    expandDown: '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="7 6 12 11 17 6"/><polyline points="7 12 12 17 17 12"/></svg>'
  };

  const CATEGORY_IDS = ['domain', 'mode', 'sensory', 'hazard', 'signal', 'protocol'];

  const CATEGORY_ICONS = {
    domain: 'book',
    mode: 'shuffle',
    sensory: 'lock',
    hazard: 'hourglass',
    signal: 'grid',
    protocol: 'zap'
  };

  /* 节点紧凑显示名 */
  const SHORT_LABELS = {
    dom_1: '浅层识读 I',
    dom_2: '高阶殿堂 II',
    dom_3: '深渊典籍 III',
    dom_short1: '微尘 I',
    dom_short2: '微尘 II',
    dom_rare: '僻义沉降',
    mode_phr1: '纠缠 I',
    mode_phr2: '纠缠 II',
    mode_phr_add: '短语潮汐',
    mode_spell1: '铭刻 I',
    mode_spell2: '铭刻 II',
    mode_spell_add: '铭刻潮汐',
    mode_rev: '双极映射',
    sig_opt6: '六重回响',
    sig_confuse: '同源镜像',
    sig_nopos: '词性失真',
    sig_single: '孤义孤岛',
    sig_fog: '环境弥漫',
    sen_noanchor: '屏蔽迷失',
    sen_noback: '落子无悔',
    sen_blind: '黑箱键入',
    sen_phr_reset: '全盘退回',
    haz_time1: '沙漏 I',
    haz_time2: '沙漏 II',
    haz_hp1: '脆弱 I',
    haz_hp2: '脆弱 II',
    haz_hp3: '脆弱 III',
    copy_1796397196129: '环境泥沼',
    haz_chase2: '错义反噬',
    haz_chase3: '追击铭刻',
    haz_chase1: '迟滞罚时',
    haz_zero_s: '零容错',
    pro_siphon: '时间虹吸',
    pro_allin: '孤注一掷'
  };

  const DIFFICULTY_HINTS = {
    std: '标准演练',
    b: '常规试炼',
    a: '警戒协议',
    s: '高危合约',
    ss: '极危封锁',
    sss: '绝境危机',
    max: '终末满配'
  };

  const LOADING_TIPS_BY_CONTRACT = {
    sig_fog: '“环境：弥漫”指标：选择题题干仅显示 2 秒，建议第一时间锁定核心词形与词义。',
    pro_siphon: '“协议：时间虹吸”指标：开局基础时间 -60 秒，但每题在 5 秒内答对将立即回充 +3 秒。',
    pro_allin: '“协议：孤注一掷”指标：进度条将在最后 3 题前保持遮蔽，扣血后连续 5 题首答正确可恢复 1 HP。',
    sen_blind: '“屏蔽：黑箱键入”指标：默写框将隐藏已输入字母并显示为圆点，请默念拼写节奏。',
    sen_noback: '“队列：落子无悔”指标：默写题无法逐字退格，按下退格键将直接清空重打。',
    sen_phr_reset: '“队列：全盘退回”指标：词组搭配题答错后不再标出正确词块，而是直接放回所有词块。',
    haz_zero_s: '“队列：零容错”指标：词组搭配与单词默写不再享有试错缓冲，首错将直接扣除 1 点血量。',
    haz_chase3: '“追击：铭刻”指标：选择题答错后，系统会立即在题列末尾追加 1 道对应错误释义的默写追击题。',
    haz_chase2: '“追击：错义反噬”指标：选择题答错后，队列末尾将追加 1 道错误释义对应的选择题。',
    copy_1796397196129: '“环境：泥沼”指标：选择题答错将锁定操作 3 秒，期间全局倒计时仍会持续流逝。',
    sig_confuse: '“畸变：同源镜像”指标：干扰选项将优先混入形近词与同词根词，请仔细辨析词缀差异。',
    haz_hp1: '“衰退：脆弱 I”指标：开局基础生命值减少 1 点（5 HP），请注意控制失误率。',
    haz_hp2: '“衰退：脆弱 II”指标：开局基础生命值减少 2 点（4 HP），容错空间显著收紧。',
    haz_hp3: '“衰退：脆弱 III”指标：开局基础生命值减少 3 点（3 HP），请谨慎作答每一道题目。'
  };

  const DEFAULT_LOADING_TIPS = [
    '自由组合 OR 互斥组与前置链路指标，可定制从标准演练到 940 分终末满配的专属词汇行动。',
    '词组搭配与单词默写默认拥有 1 次试错缓冲，启用「零容错」后将取消缓冲。',
    '电脑端选择题支持数字键 1–6 或字母键 A–F 极速选答，Enter 提交、Esc 清空。'
  ];

  const QWERTY_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['CLEAR', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'BACK']
  ];

  const SETTINGS_KEY = 'crisis_trace_settings_v1';

  const state = {
    screen: 'lobby', // 'lobby' | 'battle' | 'result'
    collapsedCats: new Set(), // 概览(收起) ↔ 图谱(展开) 统一状态集合
    inspectedId: null,
    pulsedDepKey: null, // 'sensory' | 'sensory_phr' | 'tolerance' | null
    pulseTimer: null,
    manager: new Engine.ContractManager(RULES),
    session: null,
    rafId: null,
    lastFrameTs: 0,
    lastWarnSecond: -1,
    advanceTimer: null,
    isDeploying: false,
    phrasePlaced: [],
    phraseLockedSlots: new Set(),
    phraseAutoSubmitTimer: null,
    mcqCursorIdx: -1,
    phraseChipCursorIdx: -1,
    spellValue: '',
    lastSummary: null,
    lastIsNewBest: false,
    logFilter: 'all',
    pendingImportIds: null,
    shareIdsOverride: null,
    toastTimer: null,
    settings: {
      pageScale: null, // null 表示使用设备智能推荐
      phraseAutoSubmit: false,
      fullKeyboardMode: false
    },
    canvasZoom: 1,
    mobilePanX: 0,
    mobilePanY: 0,
    mobileScale: 1
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function iconSvg(name) {
    const body = ICONS[name] || ICONS.target;
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  }

  function announce(msg) {
    const el = $('sr-announcer');
    if (!el) return;
    el.textContent = '';
    requestAnimationFrame(() => {
      el.textContent = msg;
    });
  }

  function showToast(msg, duration = 2100) {
    const el = $('tac-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.classList.remove('is-show');
    }, duration);
  }

  function formatTimer(ms) {
    const clamped = Math.max(0, ms);
    const totalTenths = Math.ceil(clamped / 100);
    const totalSec = Math.floor(totalTenths / 10);
    const tenths = totalTenths % 10;
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
  }

  function formatDurationShort(ms) {
    const totalSec = Math.max(0, Math.round((ms || 0) / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return min > 0 ? `${min}分${String(sec).padStart(2, '0')}秒` : `${sec}秒`;
  }

  function getCategoryMaxScore(catId) {
    const items = state.manager.contracts.filter(c => c.category === catId);
    const mutexBest = Object.create(null);
    let total = 0;
    for (const c of items) {
      if (c.mutexGroup) {
        if (!mutexBest[c.mutexGroup] || c.scoreValue > mutexBest[c.mutexGroup]) {
          mutexBest[c.mutexGroup] = c.scoreValue;
        }
      } else {
        total += c.scoreValue;
      }
    }
    for (const g of Object.keys(mutexBest)) total += mutexBest[g];
    return total;
  }

  function getCategoryActiveScore(catId) {
    return state.manager.contracts
      .filter(c => c.category === catId && state.manager.activeIds.has(c.id))
      .reduce((sum, c) => sum + c.scoreValue, 0);
  }

  function getCategoryCounts(catId) {
    const items = state.manager.contracts.filter(c => c.category === catId);
    const active = items.filter(c => state.manager.activeIds.has(c.id)).length;
    return { active, total: items.length };
  }

  function hasMutexConflict(contract) {
    if (!contract || !contract.mutexGroup) return false;
    if (state.manager.activeIds.has(contract.id)) return false;
    for (const activeId of state.manager.activeIds) {
      const other = state.manager.byId[activeId];
      if (other && other.mutexGroup === contract.mutexGroup && other.id !== contract.id) {
        return true;
      }
    }
    return false;
  }

  function getDeltaBadgeText(c) {
    if (c.timeDelta) return `${c.timeDelta > 0 ? '+' : ''}${c.timeDelta}s`;
    if (c.hpDelta) return `${c.hpDelta}HP`;
    if (c.countDelta) return `+${c.countDelta}题`;
    return '';
  }

  /* ==========================================================================
     原生 <dialog> Safari closedby="any" 兜底与 returnValue 清理
     ========================================================================== */
  function setupNativeDialogs() {
    const dialogs = document.querySelectorAll('dialog.md3-dialog');
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;

    dialogs.forEach(dlg => {
      if (!supportsClosedBy && dlg.getAttribute('closedby') === 'any') {
        let pressedOutside = false;
        const isOutside = (e) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dlg.addEventListener('pointerdown', (e) => {
          pressedOutside = isOutside(e);
        });
        dlg.addEventListener('pointerup', (e) => {
          if (pressedOutside && isOutside(e)) {
            dlg.close('backdrop');
          }
          pressedOutside = false;
        });
      }

      dlg.addEventListener('close', () => {
        const ret = dlg.returnValue;
        dlg.returnValue = '';
        if (dlg.id === 'dialog-abort' && ret === 'abort') {
          abortCurrentBattle();
        }
      });
    });
  }

  /* ==========================================================================
     屏幕切换（同步隐藏大厅专属顶栏按钮）
     ========================================================================== */
  function setScreen(next) {
    state.screen = next;
    const stage = $('crisis-stage');
    if (stage) stage.setAttribute('data-screen', next);

    const titleMap = { lobby: '选择指标', battle: '作战终端', result: '行动结算' };
    const titleEl = $('header-screen-title');
    if (titleEl) titleEl.textContent = titleMap[next] || '选择指标';

    ['lobby', 'battle', 'result'].forEach(name => {
      const el = $(`screen-${name}`);
      if (el) el.classList.toggle('is-active', name === next);
    });

    if (next === 'lobby') {
      scheduleDrawConnectors();
    }
  }

  /* ==========================================================================
     SCREEN 1: 统一拓扑画布（概览收起 ↔ 图谱展开，模仿明日方舟 UI-1/2/3）
     ========================================================================== */
  function renderNodeTile(contractId) {
    const c = state.manager.byId[contractId];
    if (!c) return '';

    const isActive = state.manager.activeIds.has(c.id);
    const isUnlocked = state.manager.isUnlocked(c.id);
    const isConflict = isUnlocked && hasMutexConflict(c);
    const isInspected = state.inspectedId === c.id;
    const shortLabel = SHORT_LABELS[c.id] || c.name.replace(/^[^：]+：/, '');
    const deltaText = getDeltaBadgeText(c);

    const classes = ['ak-node'];
    if (isConflict) classes.push('is-conflict');
    if (isInspected) classes.push('is-inspected');

    let cornerHtml = '';
    if (isActive) {
      cornerHtml = `<span class="ak-check-badge" aria-hidden="true">${UI_ICONS.check}</span>`;
    } else if (!isUnlocked) {
      cornerHtml = `<span class="ak-lock-badge" aria-hidden="true">${UI_ICONS.lock}</span>`;
    } else if (isConflict) {
      cornerHtml = `<span class="ak-conflict-badge" aria-hidden="true">${UI_ICONS.block}</span>`;
    }

    return `
      <button
        type="button"
        class="${classes.join(' ')}"
        data-contract-id="${escapeHtml(c.id)}"
        data-tier="${escapeHtml(String(c.tier))}"
        aria-pressed="${isActive ? 'true' : 'false'}"
        aria-disabled="${!isUnlocked ? 'true' : 'false'}"
        aria-label="${escapeHtml(c.name)}，加 ${c.scoreValue} 分${isConflict ? '，同组互斥点击可切换' : ''}${!isUnlocked ? '，前置未解锁' : ''}"
      >
        ${deltaText ? `<span class="ak-delta-pill">${escapeHtml(deltaText)}</span>` : ''}
        ${cornerHtml}
        <span class="ak-node-face">
          <span class="ak-node-icon">${iconSvg(c.icon)}</span>
          <span class="ak-node-short">${escapeHtml(shortLabel)}</span>
        </span>
        ${isConflict ? '<span class="ak-conflict-stamp" aria-hidden="true">冲突</span>' : ''}
        <span class="ak-node-foot tabular">
          <span class="ak-tri" aria-hidden="true"></span>
          <span>${c.scoreValue}</span>
        </span>
      </button>
    `;
  }

  function renderMutexOrBox({ orId, groupName, contractIds, locked = false }) {
    const hasSel = contractIds.some(id => state.manager.activeIds.has(id));
    const cls = ['mutex-or-box'];
    if (hasSel) cls.push('has-selection');
    if (locked) cls.push('is-locked');

    return `
      <div class="${cls.join(' ')}" data-or-box="${escapeHtml(orId)}" data-branch-node="${escapeHtml(orId)}" data-active="${hasSel ? 'true' : 'false'}">
        <div class="mutex-or-head">
          <span class="mutex-or-badge">${locked ? 'LOCK · OR' : 'OR'}</span>
          <span class="mutex-or-name">${escapeHtml(groupName)}</span>
        </div>
        <div class="mutex-or-nodes">
          ${contractIds.map(id => renderNodeTile(id)).join('')}
        </div>
      </div>
    `;
  }

  /* 展开态标题栏（点击收起为概览进度条） */
  function renderExpandedHeader(catId, depBadgeHtml = '') {
    const cat = state.manager.categories.find(c => c.id === catId);
    const activeScore = getCategoryActiveScore(catId);
    const maxScore = getCategoryMaxScore(catId);
    const catName = cat ? cat.name : catId;

    return `
      <div class="set-header">
        <button
          type="button"
          class="set-header-toggle"
          data-toggle-cat="${escapeHtml(catId)}"
          aria-expanded="true"
          title="收起「${escapeHtml(catName)}」为概览条"
        >
          <span class="set-score-chip tabular">
            <span class="set-score-tri" aria-hidden="true"></span>
            <span>${activeScore}</span>
            <span class="set-score-max">/${maxScore}</span>
          </span>
          <span class="set-name-bar">${escapeHtml(catName)}</span>
          <span class="set-collapse-indicator" aria-hidden="true">${UI_ICONS.collapseUp}</span>
        </button>
        ${depBadgeHtml}
      </div>
    `;
  }

  /* 收起态概览条（高度还原明日方舟 UI-3：顶部黑底分值牌 + 图标 + 红进度条 + 展开双箭头） */
  function renderCollapsedOverviewBar(catId, isLocked = false) {
    const cat = state.manager.categories.find(c => c.id === catId);
    const activeScore = getCategoryActiveScore(catId);
    const maxScore = getCategoryMaxScore(catId);
    const counts = getCategoryCounts(catId);
    const pct = maxScore > 0 ? Math.min(100, Math.round((activeScore / maxScore) * 100)) : 0;
    const catName = cat ? cat.name : catId;

    return `
      <div class="overview-collapsed-shell">
        <div class="overview-floating-score tabular">
          <span class="set-score-tri" aria-hidden="true"></span>
          <span>${activeScore}</span>
          <span class="set-score-max">/${maxScore}</span>
        </div>
        <div class="overview-bar-row">
          <span class="set-trunk-anchor" data-trunk="${escapeHtml(catId)}" aria-hidden="true"></span>
          <button
            type="button"
            class="overview-expand-card"
            data-toggle-cat="${escapeHtml(catId)}"
            aria-expanded="false"
            aria-label="展开「${escapeHtml(catName)}」指标图谱，当前 ${activeScore}/${maxScore} 分"
          >
            <span class="overview-cat-emblem" aria-hidden="true">
              ${iconSvg(CATEGORY_ICONS[catId] || 'target')}
            </span>
            <span class="overview-bar-track">
              <span class="overview-bar-fill" style="inline-size:${pct}%;"></span>
              <span class="overview-bar-title">${escapeHtml(catName)}</span>
              <span class="overview-bar-count tabular">${isLocked ? '未解锁' : `${counts.active}/${counts.total}`}</span>
            </span>
            <span class="overview-expand-tab" aria-hidden="true">
              ${UI_ICONS.expandDown}
            </span>
          </button>
        </div>
      </div>
    `;
  }

  function renderCategoryCard(catId, { isLocked = false, depBadgeHtml = '', expandedBodyHtml }) {
    const activeScore = getCategoryActiveScore(catId);
    const isCollapsed = state.collapsedCats.has(catId);
    const cls = ['contract-set-card'];
    if (activeScore > 0) cls.push('has-active');
    if (isLocked) cls.push('is-set-locked');
    if (isCollapsed) cls.push('is-collapsed');

    return `
      <section class="${cls.join(' ')}" data-cat="${escapeHtml(catId)}" data-set-card="${escapeHtml(catId)}">
        ${isCollapsed
          ? renderCollapsedOverviewBar(catId, isLocked)
          : `${renderExpandedHeader(catId, depBadgeHtml)}${expandedBodyHtml}`
        }
      </section>
    `;
  }

  function syncExpandCollapseControls() {
    const allCollapsed = CATEGORY_IDS.every(id => state.collapsedCats.has(id));
    const allExpanded = state.collapsedCats.size === 0;

    const btnExpand = $('btn-expand-all');
    const btnCollapse = $('btn-collapse-all');
    if (btnExpand) {
      btnExpand.classList.toggle('is-active', allExpanded);
      btnExpand.setAttribute('aria-pressed', allExpanded ? 'true' : 'false');
    }
    if (btnCollapse) {
      btnCollapse.classList.toggle('is-active', allCollapsed);
      btnCollapse.setAttribute('aria-pressed', allCollapsed ? 'true' : 'false');
    }

    const mount = $('contract-graph-mount');
    if (mount) {
      mount.classList.toggle('is-all-collapsed', allCollapsed);
    }
  }

  function toggleCategoryCollapse(catId) {
    if (!CATEGORY_IDS.includes(catId)) return;
    if (state.collapsedCats.has(catId)) {
      state.collapsedCats.delete(catId);
    } else {
      state.collapsedCats.add(catId);
    }
    renderContractGraph();
    syncExpandCollapseControls();
  }

  function setAllCategoriesCollapsed(collapsed) {
    if (collapsed) {
      CATEGORY_IDS.forEach(id => state.collapsedCats.add(id));
    } else {
      state.collapsedCats.clear();
    }
    renderContractGraph();
    syncExpandCollapseControls();
  }

  function renderContractGraph() {
    const mount = $('contract-graph-mount');
    if (!mount) return;

    const sensorySpellUnlocked = state.manager.isUnlocked('sen_noanchor');
    const sensoryPhrUnlocked = state.manager.isUnlocked('sen_phr_reset');
    const sensoryAnyUnlocked = sensorySpellUnlocked || sensoryPhrUnlocked;
    const toleranceUnlocked = state.manager.isUnlocked('haz_chase1');

    const domainCard = renderCategoryCard('domain', {
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="domain" aria-hidden="true"></span>
          <div class="set-branches">
            ${renderMutexOrBox({ orId: 'or-exam', groupName: '考纲域', contractIds: ['dom_1', 'dom_2', 'dom_3'] })}
            ${renderMutexOrBox({ orId: 'or-short', groupName: '短词过滤', contractIds: ['dom_short1', 'dom_short2'] })}
            <div class="solo-branch-wrap" data-branch-node="solo-rare" data-active="${state.manager.activeIds.has('dom_rare') ? 'true' : 'false'}">
              ${renderNodeTile('dom_rare')}
            </div>
          </div>
        </div>
      `
    });

    const protocolCard = renderCategoryCard('protocol', {
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="protocol" aria-hidden="true"></span>
          <div class="set-branches is-row-grid">
            ${['pro_siphon', 'pro_allin'].map(id => `
              <div data-branch-node="pro-${id}" data-active="${state.manager.activeIds.has(id) ? 'true' : 'false'}">${renderNodeTile(id)}</div>
            `).join('')}
          </div>
        </div>
      `
    });

    const modeCard = renderCategoryCard('mode', {
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="mode" aria-hidden="true"></span>
          <div class="set-branches">
            <div class="solo-branch-wrap" data-branch-node="solo-rev" data-active="${state.manager.activeIds.has('mode_rev') ? 'true' : 'false'}">
              ${renderNodeTile('mode_rev')}
            </div>
            <div class="mode-or-stack" data-mode-stack="true">
              ${renderMutexOrBox({ orId: 'or-phrase', groupName: '词组变动', contractIds: ['mode_phr1', 'mode_phr2', 'mode_phr_add'] })}
              ${renderMutexOrBox({ orId: 'or-spell', groupName: '默写变动', contractIds: ['mode_spell1', 'mode_spell2', 'mode_spell_add'] })}
            </div>
          </div>
        </div>
      `
    });

    const sensoryDepText = (sensorySpellUnlocked && sensoryPhrUnlocked)
      ? '全部已解锁'
      : (sensorySpellUnlocked ? '默写已通 · 缺词组' : (sensoryPhrUnlocked ? '词组已通 · 缺默写' : '需默写/词组'));

    const sensoryCard = renderCategoryCard('sensory', {
      isLocked: !sensoryAnyUnlocked,
      depBadgeHtml: `<span class="set-dep-badge ${sensoryAnyUnlocked ? 'is-unlocked' : ''}">${sensoryDepText}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="sensory" aria-hidden="true"></span>
          <div class="set-branches is-row-grid">
            ${['sen_noanchor', 'sen_noback', 'sen_blind', 'sen_phr_reset'].map(id => `
              <div data-branch-node="sen-${id}" data-active="${state.manager.activeIds.has(id) ? 'true' : 'false'}">${renderNodeTile(id)}</div>
            `).join('')}
          </div>
        </div>
      `
    });

    const signalCard = renderCategoryCard('signal', {
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="signal" aria-hidden="true"></span>
          <div class="set-branches is-row-grid">
            ${['sig_opt6', 'sig_confuse', 'sig_nopos', 'sig_single', 'sig_fog'].map(id => `
              <div data-branch-node="sig-${id}" data-active="${state.manager.activeIds.has(id) ? 'true' : 'false'}">${renderNodeTile(id)}</div>
            `).join('')}
          </div>
        </div>
      `
    });

    const hazardCard = renderCategoryCard('hazard', {
      depBadgeHtml: `<span class="set-dep-badge ${toleranceUnlocked ? 'is-unlocked' : ''}">${toleranceUnlocked ? '容错已解锁' : '容错需词组/默写'}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="hazard" aria-hidden="true"></span>
          <div class="set-branches">
            ${renderMutexOrBox({ orId: 'or-tolerance', groupName: '容错限制', contractIds: ['haz_chase1', 'haz_zero_s'], locked: !toleranceUnlocked })}
            ${renderMutexOrBox({ orId: 'or-time', groupName: '时限压缩', contractIds: ['haz_time1', 'haz_time2'] })}
            ${renderMutexOrBox({ orId: 'or-chase', groupName: '追击惩罚', contractIds: ['copy_1796397196129', 'haz_chase2', 'haz_chase3'] })}
            ${renderMutexOrBox({ orId: 'or-hp', groupName: '生命脆弱', contractIds: ['haz_hp1', 'haz_hp2', 'haz_hp3'] })}
          </div>
        </div>
      `
    });

    mount.innerHTML = `
      <div class="graph-row-top">
        ${domainCard}
        ${protocolCard}
      </div>

      <div class="graph-row-mid">
        ${modeCard}
        <div class="graph-mid-right-col">
          ${sensoryCard}
          ${signalCard}
        </div>
      </div>

      <div class="graph-row-bot">
        ${hazardCard}
      </div>
    `;

    syncExpandCollapseControls();
    scheduleDrawConnectors();
  }

  /* ---- 坐标无关（免疫 CSS 90° 横屏旋转）的本地相对矩形计算 ---- */
  function getLocalRect(el, ancestor) {
    if (!el || !ancestor) return null;
    let x = 0;
    let y = 0;
    let cur = el;
    let guard = 0;
    while (cur && cur !== ancestor && guard < 30) {
      x += cur.offsetLeft || 0;
      y += cur.offsetTop || 0;
      cur = cur.offsetParent;
      guard++;
    }
    const w = el.offsetWidth || 0;
    const h = el.offsetHeight || 0;
    return {
      x,
      y,
      w,
      h,
      cx: x + w / 2,
      cy: y + h / 2,
      right: x + w,
      bottom: y + h
    };
  }

  let _connectorRaf = null;
  function scheduleDrawConnectors() {
    if (_connectorRaf) cancelAnimationFrame(_connectorRaf);
    _connectorRaf = requestAnimationFrame(() => {
      _connectorRaf = null;
      drawGraphConnectors();
    });
  }

  function drawGraphConnectors() {
    const svg = $('graph-connectors-svg');
    const stage = $('graph-stage-inner');
    if (!svg || !stage || state.screen !== 'lobby') return;

    const w = stage.scrollWidth;
    const h = stage.scrollHeight;
    if (!w || !h) return;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.style.inlineSize = `${w}px`;
    svg.style.blockSize = `${h}px`;

    const paths = [];
    const badges = [];

    const addDefs = `
      <defs>
        <marker id="arrow-grey" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#8A99B0"/>
        </marker>
        <marker id="arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#D92329"/>
        </marker>
        <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#0061A4"/>
        </marker>
      </defs>
    `;

    // 1. 每个「展开中」指标集的内部干线连线
    stage.querySelectorAll('.contract-set-card:not(.is-collapsed)').forEach(card => {
      const cat = card.getAttribute('data-cat');
      const trunkEl = card.querySelector('.set-trunk-anchor');
      if (!trunkEl) return;

      const tBox = getLocalRect(trunkEl, stage);
      if (!tBox) return;
      const isProto = cat === 'protocol';

      // 题型改写：干线 → 双极映射 → 上下分叉进入 OR词组变动 & OR默写变动
      if (cat === 'mode') {
        const revEl = card.querySelector('[data-branch-node="solo-rev"]');
        const phrEl = card.querySelector('[data-or-box="or-phrase"]');
        const splEl = card.querySelector('[data-or-box="or-spell"]');
        if (revEl && phrEl && splEl) {
          const rBox = getLocalRect(revEl, stage);
          const pBox = getLocalRect(phrEl, stage);
          const sBox = getLocalRect(splEl, stage);
          const revOn = revEl.getAttribute('data-active') === 'true';
          const phrOn = phrEl.getAttribute('data-active') === 'true';
          const splOn = splEl.getAttribute('data-active') === 'true';
          const anyOn = revOn || phrOn || splOn;

          paths.push(`<path class="svg-wire ${anyOn ? 'is-active' : ''}" d="M ${tBox.right} ${tBox.cy} L ${rBox.x} ${tBox.cy}"/>`);
          const splitX = (rBox.right + Math.min(pBox.x, sBox.x)) / 2;
          paths.push(`<path class="svg-wire ${phrOn ? 'is-active' : ''}" d="M ${rBox.right} ${rBox.cy} L ${splitX} ${rBox.cy} L ${splitX} ${pBox.cy} L ${pBox.x} ${pBox.cy}"/>`);
          paths.push(`<path class="svg-wire ${splOn ? 'is-active' : ''}" d="M ${rBox.right} ${rBox.cy} L ${splitX} ${rBox.cy} L ${splitX} ${sBox.cy} L ${sBox.x} ${sBox.cy}"/>`);
        }
        return;
      }

      // 其余水平链式流
      const branchEls = Array.from(card.querySelectorAll('[data-branch-node]'));
      if (branchEls.length === 0) return;

      let prevX = tBox.right;
      let prevY = tBox.cy;
      branchEls.forEach((bEl, idx) => {
        const bBox = getLocalRect(bEl, stage);
        if (!bBox) return;
        const active = bEl.getAttribute('data-active') === 'true';
        const prevActive = idx > 0 && branchEls[idx - 1].getAttribute('data-active') === 'true';
        const lit = active || prevActive;
        const cls = lit ? (isProto ? 'is-protocol-active' : 'is-active') : '';
        const targetY = idx === 0 ? tBox.cy : prevY;
        paths.push(`<path class="svg-wire ${cls}" d="M ${prevX} ${prevY} L ${bBox.x} ${targetY}"/>`);
        prevX = bBox.right;
        prevY = targetY;
      });
    });

    // 2. 跨模块前置依赖连线 #1：[题型改写 / OR词组&OR默写] ══▶ [神经封锁]（展开与收起态均自动连通！）
    const modeCard = stage.querySelector('[data-set-card="mode"]');
    const sensoryTrunkEl = stage.querySelector('[data-trunk="sensory"]');
    if (modeCard && sensoryTrunkEl) {
      const isModeCollapsed = modeCard.classList.contains('is-collapsed');
      const srcSpellEl = isModeCollapsed
        ? modeCard.querySelector('.overview-expand-card')
        : stage.querySelector('[data-or-box="or-spell"]');
      const srcPhrEl = isModeCollapsed
        ? null
        : stage.querySelector('[data-or-box="or-phrase"]');
      const sBox = getLocalRect(srcSpellEl, stage);
      const pBox = srcPhrEl ? getLocalRect(srcPhrEl, stage) : null;
      const tBox = getLocalRect(sensoryTrunkEl, stage);

      if (sBox && tBox) {
        const spellUnlocked = state.manager.isUnlocked('sen_noanchor');
        const phrUnlocked = state.manager.isUnlocked('sen_phr_reset');
        const anyUnlocked = spellUnlocked || phrUnlocked;
        const pulsedSpell = state.pulsedDepKey === 'sensory';
        const pulsedPhr = state.pulsedDepKey === 'sensory_phr';
        const mBox = getLocalRect(modeCard, stage);
        const startX = isModeCollapsed ? sBox.right : mBox.right;
        const midX = (startX + tBox.x) / 2;

        if (!isModeCollapsed && pBox) {
          // 双分支汇入神经封锁干线：上方词组变动 + 下方默写变动
          const phrCls = `svg-wire is-dep ${phrUnlocked ? 'is-unlocked' : ''} ${pulsedPhr ? 'is-pulse' : ''}`;
          const spellCls = `svg-wire is-dep ${spellUnlocked ? 'is-unlocked' : ''} ${pulsedSpell ? 'is-pulse' : ''}`;
          const joinX = midX - 8;
          paths.push(`<path class="${phrCls}" d="M ${pBox.right} ${pBox.cy} L ${joinX} ${pBox.cy} L ${joinX} ${tBox.cy}"/>`);
          paths.push(`<path class="${spellCls}" d="M ${sBox.right} ${sBox.cy} L ${joinX} ${sBox.cy} L ${joinX} ${tBox.cy}"/>`);
          const mainMarker = (pulsedSpell || pulsedPhr) ? 'url(#arrow-blue)' : (anyUnlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
          const mainCls = `svg-wire is-dep ${anyUnlocked ? 'is-unlocked' : ''} ${(pulsedSpell || pulsedPhr) ? 'is-pulse' : ''}`;
          paths.push(`<path class="${mainCls}" d="M ${joinX} ${tBox.cy} L ${tBox.x - 4} ${tBox.cy}" marker-end="${mainMarker}"/>`);
        } else {
          const marker = (pulsedSpell || pulsedPhr) ? 'url(#arrow-blue)' : (anyUnlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
          const cls = `svg-wire is-dep ${anyUnlocked ? 'is-unlocked' : ''} ${(pulsedSpell || pulsedPhr) ? 'is-pulse' : ''}`;
          const d = `M ${sBox.right} ${sBox.cy} L ${midX} ${sBox.cy} L ${midX} ${tBox.cy} L ${tBox.x - 4} ${tBox.cy}`;
          paths.push(`<path class="${cls}" d="${d}" marker-end="${marker}"/>`);
        }

        const label = (spellUnlocked && phrUnlocked) ? '全通' : (anyUnlocked ? '已解锁' : '默写/词组');
        const pillW = (spellUnlocked && phrUnlocked) ? 36 : (anyUnlocked ? 42 : 56);
        const pillH = 16;
        const pillY = tBox.cy - pillH / 2 - 14;
        badges.push(`
          <g>
            <rect class="svg-dep-pill-bg ${anyUnlocked ? 'is-unlocked' : ''}" x="${midX - pillW / 2}" y="${pillY}" width="${pillW}" height="${pillH}" rx="3"/>
            <text class="svg-dep-pill-text ${anyUnlocked ? 'is-unlocked' : ''}" x="${midX}" y="${pillY + pillH / 2}">${label}</text>
          </g>
        `);
      }
    }

    // 3. 跨模块前置依赖连线 #2：[题型改写] ══▶ [危机升级 / OR容错限制]（展开与收起态均自动连通！）
    const hazardCard = stage.querySelector('[data-set-card="hazard"]');
    if (modeCard && hazardCard) {
      const isModeCollapsed = modeCard.classList.contains('is-collapsed');
      const isHazardCollapsed = hazardCard.classList.contains('is-collapsed');
      const phraseOn = ['mode_phr1', 'mode_phr2', 'mode_phr_add'].some(id => state.manager.activeIds.has(id));
      const spellOn = ['mode_spell1', 'mode_spell2', 'mode_spell_add'].some(id => state.manager.activeIds.has(id));
      const unlocked = phraseOn || spellOn;
      const pulsed = state.pulsedDepKey === 'tolerance';
      const marker = pulsed ? 'url(#arrow-blue)' : (unlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
      const cls = `svg-wire is-dep ${unlocked ? 'is-unlocked' : ''} ${pulsed ? 'is-pulse' : ''}`;

      const srcEl = isModeCollapsed
        ? modeCard.querySelector('.overview-expand-card')
        : stage.querySelector('[data-or-box="or-spell"]');
      const dstEl = isHazardCollapsed
        ? hazardCard.querySelector('.overview-expand-card')
        : stage.querySelector('[data-or-box="or-tolerance"]');

      const mCardBox = getLocalRect(modeCard, stage);
      const hCardBox = getLocalRect(hazardCard, stage);
      const sBox = getLocalRect(srcEl, stage);
      const dBox = getLocalRect(dstEl, stage);

      if (mCardBox && hCardBox && sBox && dBox) {
        const startX = sBox.cx;
        const startY = sBox.bottom;
        const endX = isHazardCollapsed ? (dBox.x + 84) : dBox.cx;
        const endY = dBox.y - 4;
        const busY = (mCardBox.bottom + hCardBox.y) / 2;

        const d = `M ${startX} ${startY} L ${startX} ${busY} L ${endX} ${busY} L ${endX} ${endY}`;
        paths.push(`<path class="${cls}" d="${d}" marker-end="${marker}"/>`);

        const pillX = (startX + endX) / 2;
        const label = unlocked ? '容错已通' : '词组/默写前置';
        const pillW = unlocked ? 54 : 78;
        const pillH = 16;
        badges.push(`
          <g>
            <rect class="svg-dep-pill-bg ${unlocked ? 'is-unlocked' : ''}" x="${pillX - pillW / 2}" y="${busY - pillH / 2}" width="${pillW}" height="${pillH}" rx="3"/>
            <text class="svg-dep-pill-text ${unlocked ? 'is-unlocked' : ''}" x="${pillX}" y="${busY}">${label}</text>
          </g>
        `);
      }
    }

    svg.innerHTML = addDefs + paths.join('') + badges.join('');
    syncCanvasZoomSizer();
  }

  /* ---- 右侧检视条 ---- */
  function renderInspector(contractId = null) {
    const id = contractId || state.inspectedId;
    const card = $('inspector-card');
    if (!card) return;

    const c = id ? state.manager.byId[id] : null;
    if (!c) {
      card.className = 'inspector-card';
      $('inspector-badge').textContent = '预览';
      $('inspector-title').textContent = '悬停或点击左侧节点';
      $('inspector-score').textContent = '';
      $('inspector-desc').textContent = '点击指标集标题栏可单独收起或展开该组。';
      $('inspector-meta').innerHTML = '';
      return;
    }

    const isActive = state.manager.activeIds.has(c.id);
    const isUnlocked = state.manager.isUnlocked(c.id);
    const isConflict = isUnlocked && hasMutexConflict(c);

    card.className = `inspector-card ${isActive ? 'is-active' : (!isUnlocked ? 'is-locked' : '')}`;
    $('inspector-badge').textContent = isActive ? '已启用' : (!isUnlocked ? '未解锁' : (isConflict ? '互斥切换' : '可选'));
    $('inspector-title').textContent = c.name;
    $('inspector-score').textContent = `▲ +${c.scoreValue}`;
    $('inspector-desc').textContent = c.desc;

    const tags = [];
    if (c.mutexGroup) tags.push(`<span class="insp-tag">OR · ${escapeHtml(c.mutexGroup)}</span>`);
    if (Array.isArray(c.requires) && c.requires.length > 0) {
      const reqLabel = state.manager.getMissingRequirementLabel(c.id);
      tags.push(`<span class="insp-tag is-req">${isUnlocked ? '✓ 前置已通' : '需：' + escapeHtml(reqLabel)}</span>`);
    }
    if (c.timeDelta) tags.push(`<span class="insp-tag">${c.timeDelta > 0 ? '+' : ''}${c.timeDelta}s</span>`);
    if (c.hpDelta) tags.push(`<span class="insp-tag">${c.hpDelta} HP</span>`);
    if (c.countDelta) tags.push(`<span class="insp-tag">+${c.countDelta}题</span>`);

    $('inspector-meta').innerHTML = tags.join('');
  }

  /* ---- 右侧总控遥测、已选指标清单与底部终末地行动坞 ---- */
  function renderTelemetryConsole() {
    const p = state.manager.computePanel();
    const rec = Bridge.getRecord();

    // 顶栏最高纪录
    $('header-best-score').textContent = String(rec.bestScore || 0);
    $('header-best-rank').textContent = rec.bestRank || 'STD';
    const clearedEl = $('header-cleared-count');
    if (clearedEl) clearedEl.textContent = `${rec.clearedCount || 0}次`;

    // 动态同步快捷预设弹窗分值，确保与当前满配分值体系始终一致
    syncPresetCardScores();

    // 画布底部计数
    $('canvas-selected-summary').innerHTML = `<strong>${p.activeCount}</strong> / ${state.manager.contracts.length}`;

    // 右侧遥测数字（无变化时不显示冗余"基础"二字）
    $('panel-count').textContent = String(p.initialCount);
    const countDeltaEl = $('panel-count-delta');
    countDeltaEl.textContent = p.countDelta > 0 ? `+${p.countDelta}` : '';
    countDeltaEl.className = `tele-d tabular ${p.countDelta > 0 ? 'is-pos' : ''}`;

    $('panel-time').textContent = `${p.totalTime}s`;
    const timeDeltaEl = $('panel-time-delta');
    timeDeltaEl.textContent = p.timeDelta !== 0 ? `${p.timeDelta > 0 ? '+' : ''}${p.timeDelta}s` : '';
    timeDeltaEl.className = `tele-d tabular ${p.timeDelta < 0 ? 'is-neg' : ''}`;

    $('panel-hp').textContent = `${p.maxHp} HP`;
    const hpDeltaEl = $('panel-hp-delta');
    hpDeltaEl.textContent = p.hpDelta !== 0 ? `${p.hpDelta}` : '';
    hpDeltaEl.className = `tele-d tabular ${p.hpDelta < 0 ? 'is-neg' : ''}`;

    // 题型配比条（选义与逆转合并为「选择」，标注直接显示在对应段上方）
    const mixConfigs = [
      { colId: 'mix-col-mcq', labelId: 'mix-label-mcq', title: '选择', count: p.mcqCount },
      { colId: 'mix-col-phr', labelId: 'mix-label-phr', title: '词组', count: p.phraseCount },
      { colId: 'mix-col-spl', labelId: 'mix-label-spl', title: '默写', count: p.spellCount }
    ];
    for (const seg of mixConfigs) {
      const colEl = $(seg.colId);
      const labelEl = $(seg.labelId);
      if (colEl) {
        colEl.hidden = seg.count <= 0;
        colEl.style.flexGrow = String(Math.max(0, seg.count));
      }
      if (labelEl) {
        labelEl.textContent = `${seg.title} ${seg.count}`;
      }
    }

    // 已选指标清单（终末地风格 + 矢量垃圾桶单删按钮）
    $('panel-active-count').textContent = `${p.activeCount}`;
    const listEl = $('active-manifest-list');
    if (p.activeContracts.length === 0) {
      listEl.innerHTML = `<div class="manifest-empty">尚未勾选危机指标<br>标准演练 · ${Engine.BASE_COUNT} 题 / ${Engine.BASE_TIME}s / ${Engine.BASE_HP} HP</div>`;
    } else {
      listEl.innerHTML = p.activeContracts.map(c => `
        <div class="manifest-item" data-tier="${escapeHtml(String(c.tier))}">
          <div class="manifest-item-body">
            <div class="manifest-item-top">
              <span class="manifest-score-pill tabular">▲ ${c.scoreValue}</span>
              <span class="manifest-item-name">${escapeHtml(c.name)}</span>
            </div>
            <div class="manifest-item-desc">${escapeHtml(c.desc)}</div>
          </div>
          <button type="button" class="manifest-del-btn" data-remove-id="${escapeHtml(c.id)}" aria-label="移除指标 ${escapeHtml(c.name)}">
            ${UI_ICONS.trash}
          </button>
        </div>
      `).join('');
    }

    // 底部终末地难度横幅
    const banner = $('difficulty-banner');
    banner.setAttribute('data-rank', p.rank.tier);
    $('panel-rank-label').textContent = DIFFICULTY_HINTS[p.rank.tier] || p.rank.label;
    $('panel-rank-code').textContent = p.rank.code;
    const panelMaxScoreEl = $('panel-max-score');
    if (panelMaxScoreEl) panelMaxScoreEl.textContent = String(p.maxPossibleScore);
    $('panel-score').textContent = String(p.totalScore);
    const pct = Math.min(100, Math.round((p.totalScore / p.maxPossibleScore) * 100));
    $('panel-threat-bar').style.inlineSize = `${pct}%`;

    // 静默预加载词典地层
    Lexicon.loadDomainLexicon(p.domainId).catch(() => {});
  }

  function renderLobby() {
    renderContractGraph();
    renderTelemetryConsole();
    renderInspector();
  }

  function syncPresetCardScores() {
    const grid = $('preset-dialog-grid');
    if (!grid) return;
    grid.querySelectorAll('[data-preset]').forEach(btn => {
      const key = btn.getAttribute('data-preset');
      const scoreEl = btn.querySelector('.preset-opt-score');
      if (!scoreEl || !key) return;
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(tmp.getPresetIds(key));
      scoreEl.textContent = String(tmp.computePanel().totalScore);
    });
  }

  function pulseDependencyHint(contract) {
    const reqs = (contract && contract.requires) || [];
    const hasPhr = reqs.some(id => id.startsWith('mode_phr'));
    const hasSpell = reqs.some(id => id.startsWith('mode_spell'));
    const depKey = (hasPhr && hasSpell) ? 'tolerance' : (hasPhr ? 'sensory_phr' : 'sensory');

    // 如果题型改写正处于收起状态，自动展开以高亮前置 OR 组
    if (state.collapsedCats.has('mode')) {
      state.collapsedCats.delete('mode');
      renderContractGraph();
    }

    state.pulsedDepKey = depKey;
    drawGraphConnectors();

    const targetBoxes = depKey === 'tolerance'
      ? ['or-phrase', 'or-spell']
      : (depKey === 'sensory_phr' ? ['or-phrase'] : ['or-spell']);

    targetBoxes.forEach(boxId => {
      const box = document.querySelector(`[data-or-box="${boxId}"]`);
      if (box) {
        box.classList.remove('is-pulse-hint');
        void box.offsetWidth;
        box.classList.add('is-pulse-hint');
      }
    });

    if (state.pulseTimer) clearTimeout(state.pulseTimer);
    state.pulseTimer = setTimeout(() => {
      state.pulsedDepKey = null;
      drawGraphConnectors();
    }, 1800);
  }

  function handleContractClick(contractId) {
    state.inspectedId = contractId;
    const res = state.manager.toggle(contractId);

    if (res.action === 'locked') {
      Audio.playLocked();
      renderInspector(contractId);
      pulseDependencyHint(res.contract);
      showToast(`前置未解锁：请先启用${res.reason}`);
      announce(`指标已锁定，需先启用${res.reason}`);
      return;
    }

    if (res.changed) {
      Audio.playToggle(res.action === 'selected', res.contract.tier);
      Bridge.saveLastLoadout(Array.from(state.manager.activeIds));
      renderLobby();

      if (res.replacedIds.length > 0) {
        const names = res.replacedIds.map(id => SHORT_LABELS[id] || state.manager.byId[id]?.name || id).join('、');
        showToast(`已替换同组指标：${names}`, 1600);
      } else if (res.cascadedOffIds.length > 0) {
        const names = res.cascadedOffIds.map(id => SHORT_LABELS[id] || state.manager.byId[id]?.name || id).join('、');
        showToast(`前置取消，关联失效：${names}`, 2200);
      }
    }
  }

  function applyPreset(presetKey) {
    const ids = state.manager.getPresetIds(presetKey);
    state.manager.applyIds(ids);
    Bridge.saveLastLoadout(Array.from(state.manager.activeIds));
    Audio.playToggle(ids.length > 0, presetKey === 'max' ? 3 : 2);
    state.inspectedId = ids.length > 0 ? ids[ids.length - 1] : null;
    renderLobby();
    const p = state.manager.computePanel();
    showToast(ids.length === 0 ? '已清空指标' : `已应用预设 · ${p.activeCount} 项（${p.totalScore} 分）`, 1800);
  }

  /* ==========================================================================
     终末地风格「开始行动」加载画面控制器
     ========================================================================== */
  function pickLoadingTip() {
    const activeIds = Array.from(state.manager.activeIds);
    const matchingTips = activeIds
      .filter(id => Boolean(LOADING_TIPS_BY_CONTRACT[id]))
      .map(id => ({
        title: '危机合约 · 战术提醒',
        body: LOADING_TIPS_BY_CONTRACT[id]
      }));

    if (matchingTips.length > 0) {
      return matchingTips[Math.floor(Math.random() * matchingTips.length)];
    }
    return {
      title: '危机合约',
      body: DEFAULT_LOADING_TIPS[Math.floor(Math.random() * DEFAULT_LOADING_TIPS.length)]
    };
  }

  async function runEndfieldDeployLoader(panel, loadPromise) {
    const loader = $('deploy-loader');
    const barEl = $('loader-progressbar');
    const fillEl = $('loader-fill');
    if (!loader || !barEl || !fillEl) {
      return await loadPromise;
    }

    const tip = pickLoadingTip();
    $('loader-score-val').textContent = String(panel.totalScore);
    $('loader-rank-val').textContent = panel.rank.code;
    $('loader-params-val').textContent = `${panel.domainLabel} · ${panel.initialCount} 题 · ${panel.totalTime}s · ${panel.maxHp} HP`;
    $('loader-tip-title').textContent = tip.title;
    $('loader-tip-body').textContent = tip.body;
    $('loader-foot-status').textContent = `SYNCING ${panel.domainId.toUpperCase()}`;

    const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const minDurationMs = reducedMotion ? 320 : 1120;

    fillEl.style.inlineSize = '0%';
    barEl.setAttribute('aria-valuenow', '0');
    loader.hidden = false;
    void loader.offsetWidth;
    loader.classList.add('is-visible');

    let taskDone = false;
    let taskResult = null;
    let taskError = null;
    loadPromise.then(
      (res) => { taskDone = true; taskResult = res; },
      (err) => { taskDone = true; taskError = err; }
    );

    const startTs = performance.now();
    await new Promise((resolve) => {
      const tick = (now) => {
        const elapsed = now - startTs;
        const timeRatio = Math.min(1, elapsed / minDurationMs);
        const eased = 1 - Math.pow(1 - timeRatio, 2.4);
        const pct = taskDone ? Math.round(eased * 100) : Math.min(90, Math.round(eased * 90));
        fillEl.style.inlineSize = `${pct}%`;
        barEl.setAttribute('aria-valuenow', String(pct));

        if (taskDone && elapsed >= minDurationMs) {
          fillEl.style.inlineSize = '100%';
          barEl.setAttribute('aria-valuenow', '100');
          $('loader-foot-status').textContent = 'DEPLOYMENT READY';
          setTimeout(resolve, reducedMotion ? 60 : 160);
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    loader.classList.remove('is-visible');
    await new Promise((r) => setTimeout(r, reducedMotion ? 40 : 220));
    loader.hidden = true;

    if (taskError) throw taskError;
    return taskResult;
  }

  /* ==========================================================================
     SCREEN 2: 行动部署与战斗循环
     ========================================================================== */
  async function deployOperation() {
    if (state.isDeploying) return;
    state.isDeploying = true;
    const btnMain = $('btn-deploy-main');
    if (btnMain) btnMain.disabled = true;

    try {
      Audio.playDeploy();
      const panel = state.manager.computePanel();
      const activeIds = Array.from(state.manager.activeIds);

      const loadTask = (async () => {
        const domainData = await Lexicon.loadDomainLexicon(panel.domainId);
        const queue = Lexicon.generateSessionQueue(domainData, state.manager.activeIds, panel);
        return { domainData, queue };
      })();

      const { domainData, queue } = await runEndfieldDeployLoader(panel, loadTask);

      if (!queue || queue.length === 0) {
        showToast('词库加载异常，请重试');
        return;
      }

      stopBattleLoop();
      state.session = new Engine.BattleSession({
        panel,
        activeIds,
        queue,
        domainData,
        lexicon: Lexicon
      });
      state.lastWarnSecond = -1;

      setScreen('battle');
      renderCurrentQuestion();
      updateBattleHud();
      startBattleLoop();
      announce(`溯迹行动已启动，当前危机总分 ${panel.totalScore} 分`);
    } catch (err) {
      console.error('[Crisis] Deploy failed:', err);
      showToast('词库载入失败，请检查文件完整性后重试');
    } finally {
      state.isDeploying = false;
      if (btnMain) btnMain.disabled = false;
    }
  }

  function startBattleLoop() {
    stopBattleLoop();
    state.lastFrameTs = performance.now();
    const step = (ts) => {
      if (!state.session || state.session.status !== 'running') return;
      const dt = Math.min(120, Math.max(0, ts - state.lastFrameTs));
      state.lastFrameTs = ts;

      const ev = state.session.tick(dt);
      updateTimerAndDynamicBars();

      if (ev.fogTriggered) applyFogObscuration();
      if (ev.freezeEnded) updateFreezeOverlay();

      if (ev.advanceReady) {
        if (state.session.status === 'running') {
          renderCurrentQuestion();
          updateBattleHud();
        } else {
          finishBattle();
          return;
        }
      }
      if (ev.timedOut) {
        finishBattle();
        return;
      }

      state.rafId = requestAnimationFrame(step);
    };
    state.rafId = requestAnimationFrame(step);
  }

  function stopBattleLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.advanceTimer) {
      clearTimeout(state.advanceTimer);
      state.advanceTimer = null;
    }
  }

  function updateBattleHud() {
    const s = state.session;
    if (!s) return;

    const battleScreen = $('screen-battle');
    if (battleScreen) {
      battleScreen.setAttribute('data-hp-danger', s.hp <= 1 ? 'true' : 'false');
      battleScreen.setAttribute('data-combo-hot', s.combo >= 3 ? 'true' : 'false');
    }

    $('hud-hp-text').textContent = `${s.hp}/${s.maxHp}`;
    const hpBlocks = [];
    for (let i = 0; i < s.maxHp; i++) {
      const alive = i < s.hp;
      const lowCls = (alive && s.hp === 1) ? 'is-low' : '';
      hpBlocks.push(`<span class="hp-block ${alive ? lowCls : 'is-lost'}" aria-hidden="true"></span>`);
    }
    $('hud-hp-blocks').innerHTML = hpBlocks.join('');

    const healEl = $('hud-allin-heal');
    if (s.has('pro_allin') && s.hp < s.maxHp) {
      healEl.hidden = false;
      let pips = '<span>回血</span>';
      for (let i = 0; i < Engine.ALLIN_HEAL_STREAK; i++) {
        pips += `<span class="allin-pip ${i < s.allInHealStreak ? 'is-lit' : ''}"></span>`;
      }
      healEl.innerHTML = pips;
    } else {
      healEl.hidden = true;
    }

    const progText = $('hud-progress-text');
    const progTrack = $('hud-progress-track');
    const progFill = $('hud-progress-fill');
    const total = s.queue.length;
    const curNum = Math.min(s.currentIndex + 1, total);
    const remaining = s.getRemainingQuestionCount();

    if (s.isProgressHidden()) {
      progText.textContent = '进度已隐藏';
      progText.className = 'hud-progress-text is-classified';
      progTrack.classList.add('is-classified');
      progTrack.removeAttribute('aria-valuenow');
    } else if (s.has('pro_allin')) {
      progText.textContent = `终盘 · 剩余 ${remaining} (${curNum}/${total})`;
      progText.className = 'hud-progress-text is-final tabular';
      progTrack.classList.remove('is-classified');
      const pct = Math.round((s.currentIndex / Math.max(1, total)) * 100);
      progFill.style.inlineSize = `${pct}%`;
      progTrack.setAttribute('aria-valuenow', String(pct));
    } else {
      progText.textContent = `Q ${String(curNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      progText.className = 'hud-progress-text tabular';
      progTrack.classList.remove('is-classified');
      const pct = Math.round((s.currentIndex / Math.max(1, total)) * 100);
      progFill.style.inlineSize = `${pct}%`;
      progTrack.setAttribute('aria-valuenow', String(pct));
    }

    const comboEl = $('hud-combo-badge');
    if (comboEl) {
      const prevCombo = Number(comboEl.getAttribute('data-combo') || '0');
      comboEl.textContent = `×${s.combo}`;
      comboEl.setAttribute('data-combo', String(s.combo));
      comboEl.classList.toggle('is-hot', s.combo >= 3);
      if (s.combo > prevCombo && s.combo > 0) {
        comboEl.classList.remove('is-pop');
        void comboEl.offsetWidth;
        comboEl.classList.add('is-pop');
      }
    }
  }

  function updateTimerAndDynamicBars() {
    const s = state.session;
    if (!s) return;

    const timerVal = $('hud-timer-val');
    const timerBox = $('hud-timer-box');
    timerVal.textContent = formatTimer(s.remainingMs);

    const secLeft = Math.ceil(s.remainingMs / 1000);
    timerBox.classList.toggle('is-danger', secLeft <= 20);
    timerBox.classList.toggle('is-warn', secLeft > 20 && secLeft <= 60);

    if (secLeft <= 10 && secLeft > 0 && secLeft !== state.lastWarnSecond) {
      state.lastWarnSecond = secLeft;
      Audio.playTimerTick();
    }

    const q = s.getCurrentQuestion();
    const elapsed = s.getQuestionElapsedMs();
    const isMcq = Boolean(q && (q.type === 'word_mcq' || q.type === 'word_mcq_rev'));
    const hasFog = isMcq && s.has('sig_fog');
    const hasSiphon = s.has('pro_siphon');

    if (hasFog || hasSiphon) {
      const fogSeg = $('effect-seg-fog');
      const fogFill = $('effect-fill-fog');
      const sipSeg = $('effect-seg-siphon');
      const sipFill = $('effect-fill-siphon');

      if (hasFog && hasSiphon) {
        // 分段进度条：第 1 段 0~2s（环境：弥漫），第 2 段 2~5s（协议：时间虹吸）
        const fogPct = Math.min(100, Math.max(0, (elapsed / Engine.FOG_DURATION_MS) * 100));
        const siphonTailMs = Math.max(1, Engine.SIPHON_WINDOW_MS - Engine.FOG_DURATION_MS);
        const sipPct = elapsed <= Engine.FOG_DURATION_MS
          ? 0
          : Math.min(100, Math.max(0, ((elapsed - Engine.FOG_DURATION_MS) / siphonTailMs) * 100));

        if (fogFill) fogFill.style.inlineSize = `${fogPct.toFixed(1)}%`;
        if (fogSeg) {
          fogSeg.classList.toggle('is-elapsed', elapsed >= Engine.FOG_DURATION_MS);
          fogSeg.classList.toggle('is-running', elapsed < Engine.FOG_DURATION_MS);
        }
        if (sipFill) sipFill.style.inlineSize = `${sipPct.toFixed(1)}%`;
        if (sipSeg) {
          sipSeg.classList.toggle('is-elapsed', elapsed >= Engine.SIPHON_WINDOW_MS);
          sipSeg.classList.toggle('is-running', elapsed >= Engine.FOG_DURATION_MS && elapsed < Engine.SIPHON_WINDOW_MS);
        }
      } else if (hasFog) {
        const fogPct = Math.min(100, Math.max(0, (elapsed / Engine.FOG_DURATION_MS) * 100));
        if (fogFill) fogFill.style.inlineSize = `${fogPct.toFixed(1)}%`;
        if (fogSeg) {
          fogSeg.classList.toggle('is-elapsed', elapsed >= Engine.FOG_DURATION_MS);
          fogSeg.classList.toggle('is-running', elapsed < Engine.FOG_DURATION_MS);
        }
      } else if (hasSiphon) {
        const sipPct = Math.min(100, Math.max(0, (elapsed / Engine.SIPHON_WINDOW_MS) * 100));
        if (sipFill) sipFill.style.inlineSize = `${sipPct.toFixed(1)}%`;
        if (sipSeg) {
          sipSeg.classList.toggle('is-elapsed', elapsed >= Engine.SIPHON_WINDOW_MS);
          sipSeg.classList.toggle('is-running', elapsed < Engine.SIPHON_WINDOW_MS);
        }
      }
    }

    if (hasSiphon) {
      const chip = $('q-siphon-chip');
      const rem = Engine.SIPHON_WINDOW_MS - elapsed;
      if (rem > 0) {
        chip.classList.remove('is-expired');
        chip.textContent = `虹吸 +3s · ${(rem / 1000).toFixed(1)}s`;
      } else {
        chip.classList.add('is-expired');
        chip.textContent = '虹吸已过';
      }
    }

    if (s.freezeRemainingMs > 0) {
      updateFreezeOverlay();
    }
  }

  function updateFreezeOverlay() {
    const s = state.session;
    const ov = $('freeze-overlay');
    if (!s || !ov) return;
    if (s.freezeRemainingMs <= 0) {
      ov.classList.remove('is-active');
      return;
    }
    ov.classList.add('is-active');
    const isMud = s.freezeKind === 'mud';
    $('freeze-title').textContent = isMud ? '环境：泥沼冻结' : '追击：迟滞冷却';
    $('freeze-sub').textContent = isMud
      ? '操作锁定 · 倒计时持续流逝'
      : '冷却后可修正提交（剩余 1 次机会）';
    $('freeze-countdown').textContent = `${(s.freezeRemainingMs / 1000).toFixed(1)}s`;
    const pct = Math.max(0, Math.min(100, (s.freezeRemainingMs / Engine.FREEZE_DURATION_MS) * 100));
    $('freeze-bar-fill').style.inlineSize = `${pct.toFixed(1)}%`;
  }

  function applyFogObscuration() {
    const panel = $('prompt-panel');
    if (panel) panel.classList.add('is-fogged');
  }

  function showBattleFeedback(kind, text, sub = '') {
    const box = $('battle-feedback');
    if (!box) return;
    box.className = `battle-feedback is-visible is-${kind}`;
    $('battle-feedback-text').textContent = text;
    $('battle-feedback-sub').textContent = sub;
  }

  function clearBattleFeedback() {
    const box = $('battle-feedback');
    if (box) box.className = 'battle-feedback';
  }

  function triggerShellFlash(cls) {
    const shell = $('battle-shell');
    if (!shell) return;
    shell.classList.remove('is-damage-flash', 'is-heal-flash');
    void shell.offsetWidth;
    shell.classList.add(cls);
  }

  function triggerSiphonPop() {
    const box = $('hud-timer-box');
    const pop = $('hud-siphon-float');
    if (box) {
      box.classList.add('is-siphon');
      setTimeout(() => box.classList.remove('is-siphon'), 500);
    }
    if (pop) {
      pop.classList.remove('is-pop');
      void pop.offsetWidth;
      pop.classList.add('is-pop');
    }
  }

  function renderCurrentQuestion() {
    const s = state.session;
    if (!s || s.status !== 'running') return;
    const q = s.getCurrentQuestion();
    if (!q) return;

    clearBattleFeedback();
    updateFreezeOverlay();

    const stage = $('question-stage');
    stage.classList.toggle('is-chase', Boolean(q.isChase));

    const tag = $('q-type-tag');
    if (q.isChase) {
      tag.textContent = `⚡ ${q.chaseLabel}${q.chaseSourceWord ? ` · ${q.chaseSourceWord}` : ''}`;
      tag.className = 'q-type-tag is-chase';
    } else if (q.type === 'word_mcq') {
      tag.textContent = '看词选义';
      tag.className = 'q-type-tag';
    } else if (q.type === 'word_mcq_rev') {
      tag.textContent = '逆转选词';
      tag.className = 'q-type-tag is-rev';
    } else if (q.type === 'phrase') {
      tag.textContent = '词组拼装';
      tag.className = 'q-type-tag is-phrase';
    } else {
      tag.textContent = '单词默写';
      tag.className = 'q-type-tag is-spell';
    }

    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    state.mcqCursorIdx = -1;
    state.phraseChipCursorIdx = -1;

    const kbdChip = $('q-kbd-chip');
    if (kbdChip) {
      kbdChip.hidden = !state.settings.fullKeyboardMode;
    }

    const siphonChip = $('q-siphon-chip');
    siphonChip.hidden = !s.has('pro_siphon');
    if (s.has('pro_siphon')) {
      siphonChip.classList.remove('is-expired');
      siphonChip.textContent = '虹吸 +3s · 5.0s';
    }

    const attemptChip = $('q-attempt-chip');
    if (q.type === 'phrase' || q.type === 'spell') {
      updateAttemptChip();
    } else if (attemptChip) {
      attemptChip.hidden = true;
    }

    const promptPanel = $('prompt-panel');
    promptPanel.classList.remove('is-fogged');
    $('prompt-main').textContent = q.prompt;
    $('prompt-sub').textContent = (q.type === 'word_mcq' && q.promptSub) ? q.promptSub : '';

    const isMcq = q.type === 'word_mcq' || q.type === 'word_mcq_rev';
    const hasFog = isMcq && s.has('sig_fog');
    const hasSiphon = s.has('pro_siphon');
    const effectBar = $('prompt-effect-bar');
    const fogSeg = $('effect-seg-fog');
    const sipSeg = $('effect-seg-siphon');
    const fogFill = $('effect-fill-fog');
    const sipFill = $('effect-fill-siphon');

    if (effectBar) {
      effectBar.hidden = !(hasFog || hasSiphon);
      effectBar.classList.toggle('is-segmented', hasFog && hasSiphon);
      if (fogSeg) {
        fogSeg.hidden = !hasFog;
        fogSeg.classList.remove('is-elapsed');
        fogSeg.classList.toggle('is-running', hasFog);
        fogSeg.style.flexGrow = hasFog && hasSiphon ? String(Engine.FOG_DURATION_MS) : '1';
      }
      if (sipSeg) {
        sipSeg.hidden = !hasSiphon;
        sipSeg.classList.remove('is-elapsed');
        sipSeg.classList.toggle('is-running', hasSiphon && !hasFog);
        sipSeg.style.flexGrow = hasFog && hasSiphon
          ? String(Math.max(1000, Engine.SIPHON_WINDOW_MS - Engine.FOG_DURATION_MS))
          : '1';
      }
      if (fogFill) fogFill.style.inlineSize = '0%';
      if (sipFill) sipFill.style.inlineSize = '0%';
    }

    const body = $('question-body');
    if (isMcq) {
      renderMcqBody(body, q);
    } else if (q.type === 'phrase') {
      renderPhraseBody(body, q);
    } else {
      renderSpellBody(body, q);
    }

    const grid = $('stage-content-grid');
    if (grid) {
      grid.classList.remove('is-question-enter');
      void grid.offsetWidth;
      grid.classList.add('is-question-enter');
    }
  }

  function updateAttemptChip() {
    const s = state.session;
    const chip = $('q-attempt-chip');
    if (!s || !chip) return;
    // 不在右上角显示静态“零容错”或默认缓冲标牌，仅在消耗缓冲后提示“最后机会”
    if (s.has('haz_zero_s') || s.currentAttempt === 0) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    chip.className = 'attempt-chip is-last-chance';
    chip.textContent = '最后机会';
  }

  /* ---- 1. 单词选择题 ---- */
  function renderMcqBody(container, q) {
    const keyLabels = ['A', 'B', 'C', 'D', 'E', 'F'];
    const isRev = q.type === 'word_mcq_rev';
    const isSix = q.options.length > 4;
    const isFullKbd = Boolean(state.settings.fullKeyboardMode);
    container.innerHTML = `
      <div class="mcq-grid ${isSix ? 'is-six' : ''}" role="group" aria-label="选择题选项">
        ${q.options.map((opt, idx) => `
          <button type="button" class="mcq-option ${state.mcqCursorIdx === idx ? 'is-kbd-focus' : ''}" data-opt-idx="${idx}">
            <span class="mcq-key">${keyLabels[idx] || (idx + 1)}${isFullKbd ? `<small class="mcq-num-hint">${idx + 1}</small>` : ''}</span>
            <span class="mcq-text-col">
              <div class="mcq-text">${escapeHtml(isRev ? opt.word : opt.meaning)}</div>
              <div class="mcq-reveal-sub" hidden></div>
            </span>
          </button>
        `).join('')}
      </div>
    `;
  }

  function updateMcqKbdFocus(nextIdx) {
    const btns = Array.from(document.querySelectorAll('#question-body .mcq-option'));
    if (btns.length === 0) return;
    const clamped = ((nextIdx % btns.length) + btns.length) % btns.length;
    state.mcqCursorIdx = clamped;
    btns.forEach((b, i) => b.classList.toggle('is-kbd-focus', i === clamped));
  }

  function handleMcqChoice(idx) {
    const s = state.session;
    if (!s || s.status !== 'running') return;
    const q = s.getCurrentQuestion();
    if (!q || (q.type !== 'word_mcq' && q.type !== 'word_mcq_rev')) return;

    const res = s.submitMcq(idx);
    if (res.ignored) return;

    $('prompt-panel').classList.remove('is-fogged');

    const btns = document.querySelectorAll('#question-body .mcq-option');
    const isRev = q.type === 'word_mcq_rev';
    btns.forEach((btn, i) => {
      btn.disabled = true;
      const opt = q.options[i];
      const sub = btn.querySelector('.mcq-reveal-sub');
      if (sub && opt) {
        sub.hidden = false;
        sub.textContent = isRev ? opt.fullMeaning : `${opt.word}${opt.phone ? ' ' + opt.phone : ''}`;
      }
      if (i === res.correctIndex) btn.classList.add('is-correct');
      else if (!res.correct && i === res.chosenIndex) btn.classList.add('is-wrong');
    });

    if (res.correct) {
      Audio.playCorrect(s.combo);
      if (res.siphonTriggered) {
        Audio.playSiphon();
        triggerSiphonPop();
      }
      if (res.healed) {
        Audio.playHeal();
        triggerShellFlash('is-heal-flash');
      }
      const extras = [];
      if (res.siphonTriggered) extras.push('虹吸 +3s');
      if (res.healed) extras.push('回血 +1 HP');
      showBattleFeedback('ok', `✓ ${q.word}`, extras.join(' · ') || `×${s.combo}`);
      updateBattleHud();
      scheduleNextQuestion(520);
      return;
    }

    Audio.playWrong();
    triggerShellFlash('is-damage-flash');
    updateBattleHud();

    if (res.defeated) {
      showBattleFeedback('err', `✗ 血量归零 · ${q.word}（${q.fullMeaning}）`, '-1 HP');
      setTimeout(() => finishBattle(), 750);
      return;
    }

    if (res.freezeMs > 0) {
      showBattleFeedback('err', `✗ 泥沼冻结 3s · 正确：${q.word}`, '-1 HP');
      updateFreezeOverlay();
      return;
    }

    if (res.chaseAdded) {
      Audio.playChaseAlert();
      const chaseMsg = res.chaseAdded.type === 'spell'
        ? `⚠ 追击铭刻 (+1 默写) · 正确：${q.word}`
        : `⚠ 错义反噬 (+1 选择) · 正确：${q.word}`;
      showBattleFeedback('err', chaseMsg, '-1 HP');
      updateBattleHud();
      scheduleNextQuestion(1100);
      return;
    }

    showBattleFeedback('err', `✗ 正确：${q.word}（${q.fullMeaning}）`, '-1 HP');
    scheduleNextQuestion(900);
  }

  /* ---- 2. 词组搭配题（支持答错标出正确词块并放回错误词块 / 全盘退回 / 填满自动提交 / 全键盘模式） ---- */
  function renderPhraseBody(container, q) {
    state.phrasePlaced = q.targetWords.map((tw, idx) => (Lexicon.isFixedPhraseToken(tw) ? `__fixed__${idx}` : null));
    state.phraseLockedSlots = new Set();
    state.phraseChipCursorIdx = -1;
    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    container.innerHTML = `
      <div class="phrase-arena">
        <div id="phrase-slots-tray" class="phrase-slots-tray" aria-label="词组拼装槽位"></div>
        <div id="phrase-chips-grid" class="phrase-chips-grid" aria-label="备选词块"></div>
        <div class="phrase-actions-bar">
          <button type="button" id="btn-phrase-clear" class="md3-outline-btn">清空</button>
          <button type="button" id="btn-phrase-submit" class="endfield-deploy-btn is-compact" style="max-inline-size:200px;">提交</button>
        </div>
      </div>
    `;
    paintPhraseUI();
  }

  function paintPhraseUI(markWrong = false, markCorrect = false) {
    const s = state.session;
    const q = s && s.getCurrentQuestion();
    if (!q || q.type !== 'phrase') return;

    const chipById = new Map(q.chips.map(c => [c.id, c]));
    const usedIds = new Set(state.phrasePlaced.filter(x => x && !String(x).startsWith('__fixed__')));
    const isFullKbd = Boolean(state.settings.fullKeyboardMode);

    const tray = $('phrase-slots-tray');
    if (tray) {
      tray.innerHTML = q.targetWords.map((tw, idx) => {
        const val = state.phrasePlaced[idx];
        if (String(val || '').startsWith('__fixed__')) {
          return `<span class="phrase-slot is-fixed">${escapeHtml(tw)}</span>`;
        }
        const chip = val ? chipById.get(val) : null;
        const isLockedCorrect = state.phraseLockedSlots.has(idx);
        let cls = chip ? 'is-filled' : 'is-empty';
        if (isLockedCorrect && chip) cls = 'is-correct is-locked-correct';
        else if (markWrong && chip) cls = 'is-wrong';
        if (markCorrect) cls = 'is-correct';
        return `<button type="button" class="phrase-slot ${cls}" data-slot-idx="${idx}" ${isLockedCorrect ? 'data-locked="true"' : ''} aria-label="${chip ? (isLockedCorrect ? '已标出正确词块 ' + escapeHtml(chip.text) : '撤回 ' + escapeHtml(chip.text)) : '空槽位 ' + (idx + 1)}">${isLockedCorrect ? '<span class="slot-ok-mark" aria-hidden="true">✓</span>' : ''}${chip ? escapeHtml(chip.text) : '____'}</button>`;
      }).join('');
    }

    const bank = $('phrase-chips-grid');
    if (bank) {
      bank.innerHTML = q.chips.map((c, idx) => {
        const isUsed = usedIds.has(c.id);
        const isKbdFocus = isFullKbd && !isUsed && state.phraseChipCursorIdx === idx;
        return `
          <button type="button" class="phrase-chip ${isUsed ? 'is-used' : ''} ${isKbdFocus ? 'is-kbd-focus' : ''}" data-chip-id="${escapeHtml(c.id)}" data-chip-idx="${idx}" ${isUsed ? 'disabled' : ''}>
            ${isFullKbd ? `<span class="chip-kbd-key tabular" aria-hidden="true">${idx + 1}</span>` : ''}
            <span class="chip-word-text">${escapeHtml(c.text)}</span>
          </button>
        `;
      }).join('');
    }

    const submitBtn = $('btn-phrase-submit');
    if (submitBtn) {
      const ready = state.phrasePlaced.every(x => x !== null);
      submitBtn.disabled = !ready || s.awaitingAdvance;
    }
  }

  function placePhraseChip(chipId) {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    if (state.phrasePlaced.includes(chipId)) return;
    const emptyIdx = state.phrasePlaced.findIndex(x => x === null);
    if (emptyIdx < 0) return;
    Audio.playKeyTap();
    state.phrasePlaced[emptyIdx] = chipId;
    paintPhraseUI();

    if (state.settings.phraseAutoSubmit && state.phrasePlaced.every(x => x !== null)) {
      if (state.phraseAutoSubmitTimer) clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = setTimeout(() => {
        state.phraseAutoSubmitTimer = null;
        if (state.session && state.session.status === 'running' && !state.session.awaitingAdvance && !state.session.isInputFrozen()) {
          if (state.phrasePlaced.every(x => x !== null)) {
            handlePhraseSubmit();
          }
        }
      }, 140);
    }
  }

  function removePhraseSlot(slotIdx) {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    if (state.phraseLockedSlots.has(slotIdx)) return;
    const val = state.phrasePlaced[slotIdx];
    if (!val || String(val).startsWith('__fixed__')) return;
    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    Audio.playKeyTap();
    state.phrasePlaced[slotIdx] = null;
    paintPhraseUI();
  }

  function popLastPhraseSlot() {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    for (let i = state.phrasePlaced.length - 1; i >= 0; i--) {
      if (state.phraseLockedSlots.has(i)) continue;
      const val = state.phrasePlaced[i];
      if (val && !String(val).startsWith('__fixed__')) {
        if (state.phraseAutoSubmitTimer) {
          clearTimeout(state.phraseAutoSubmitTimer);
          state.phraseAutoSubmitTimer = null;
        }
        Audio.playKeyTap();
        state.phrasePlaced[i] = null;
        paintPhraseUI();
        return;
      }
    }
  }

  function clearPhraseSlots() {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    const q = s.getCurrentQuestion();
    if (!q || q.type !== 'phrase') return;
    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    Audio.playKeyTap();
    state.phrasePlaced = q.targetWords.map((tw, idx) => {
      if (Lexicon.isFixedPhraseToken(tw)) return `__fixed__${idx}`;
      if (state.phraseLockedSlots.has(idx)) return state.phrasePlaced[idx];
      return null;
    });
    paintPhraseUI();
  }

  function handlePhraseSubmit() {
    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    const s = state.session;
    if (!s || s.status !== 'running') return;
    const q = s.getCurrentQuestion();
    if (!q || q.type !== 'phrase') return;

    const chipById = new Map(q.chips.map(c => [c.id, c.text]));
    const placedWords = state.phrasePlaced.map((val, idx) => {
      if (!val) return '';
      if (String(val).startsWith('__fixed__')) return q.targetWords[idx];
      return chipById.get(val) || '';
    });

    const res = s.submitPhrase(placedWords);
    if (res.ignored) {
      if (res.reason === 'incomplete') showToast('请先填满全部槽位');
      return;
    }

    handleConstructedResult(res, q, true);
  }

  /* ---- 3. 单词默写题（优化输入栏与提交按钮排版，与下方软键盘居中对齐） ---- */
  function renderSpellBody(container, q) {
    const s = state.session;
    state.spellValue = '';
    const noBack = s.has('sen_noback');

    const kbHtml = QWERTY_ROWS.map(row => `
      <div class="kb-row">
        ${row.map(key => {
          if (key === 'CLEAR') {
            return `<button type="button" class="kb-key is-wide is-clear" data-kb-key="CLEAR">清空</button>`;
          }
          if (key === 'BACK') {
            return `<button type="button" class="kb-key is-wide ${noBack ? 'is-noback-clear' : ''}" data-kb-key="BACK" aria-label="${noBack ? '退格（落子无悔：直接清空）' : '退格'}" title="${noBack ? '落子无悔：按下退格将直接清空' : '退格'}">⌫</button>`;
          }
          return `<button type="button" class="kb-key" data-kb-key="${key}">${key.toUpperCase()}</button>`;
        }).join('')}
      </div>
    `).join('');

    container.innerHTML = `
      <form id="spell-form" class="spell-arena" novalidate>
        <label for="spell-hidden-input" class="visually-hidden">输入英文单词拼写</label>
        <input
          id="spell-hidden-input"
          class="spell-hidden-input"
          type="text"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          inputmode="none"
          aria-describedby="spell-meta-hint"
        >
        <div class="spell-top-bar">
          <div id="spell-visual-box" class="spell-visual-box is-focused">
            <div class="spell-box-head">
              <span id="spell-meta-hint" class="spell-meta-hint tabular"></span>
              <button type="button" id="btn-spell-clear" class="spell-inline-clear-btn" aria-label="清空输入" title="清空输入 (Esc)" hidden>
                <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
                <span>清空</span>
              </button>
            </div>
            <div id="spell-display-mount" class="spell-display-mount"></div>
          </div>
          <div class="action-submit-row">
            <button type="submit" id="btn-spell-submit" class="spell-submit-btn">
              <span>提交</span>
              <svg class="ui-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5"/></svg>
            </button>
          </div>
        </div>
        <div class="tactical-keyboard" role="group" aria-label="战术软键盘">
          ${kbHtml}
        </div>
      </form>
    `;

    const hiddenInput = $('spell-hidden-input');
    const form = $('spell-form');

    hiddenInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (event.isComposing || event.keyCode === 229) return;
        form.requestSubmit();
        return;
      }
      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        handleSpellBackspace();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        clearSpellInput();
      }
    });

    hiddenInput.addEventListener('input', () => {
      if (!state.session || state.session.isInputFrozen() || state.session.awaitingAdvance) {
        hiddenInput.value = '';
        return;
      }
      const raw = hiddenInput.value;
      hiddenInput.value = '';
      const filtered = raw.replace(/[^a-zA-Z'-]/g, '').toLowerCase();
      if (filtered) {
        for (const ch of filtered) appendSpellChar(ch);
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSpellSubmit();
    });

    $('spell-visual-box').addEventListener('click', () => {
      hiddenInput.focus({ preventScroll: true });
    });

    paintSpellDisplay();
    setTimeout(() => {
      if ($('spell-hidden-input')) $('spell-hidden-input').focus({ preventScroll: true });
    }, 30);
  }

  function appendSpellChar(ch) {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    const q = s.getCurrentQuestion();
    if (!q || q.type !== 'spell') return;

    const maxLen = s.has('sen_noanchor') ? 26 : Math.max(q.word.length, 20);
    if (state.spellValue.length >= maxLen) return;
    if (!s.has('sen_noanchor') && state.spellValue.length >= q.word.length) return;

    Audio.playKeyTap();
    state.spellValue += ch.toLowerCase();
    paintSpellDisplay();
  }

  function handleSpellBackspace() {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    if (s.has('sen_noback')) {
      if (state.spellValue.length > 0) {
        clearSpellInput();
        const box = $('spell-visual-box');
        if (box) {
          box.classList.remove('is-error');
          void box.offsetWidth;
          box.classList.add('is-error');
        }
        showToast('【落子无悔】退格已直接清空', 1300);
      }
      return;
    }
    if (state.spellValue.length > 0) {
      Audio.playKeyTap();
      state.spellValue = state.spellValue.slice(0, -1);
      paintSpellDisplay();
    }
  }

  function clearSpellInput() {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    Audio.playKeyTap();
    state.spellValue = '';
    paintSpellDisplay();
    const inp = $('spell-hidden-input');
    if (inp) inp.focus({ preventScroll: true });
  }

  function paintSpellDisplay() {
    const s = state.session;
    const q = s && s.getCurrentQuestion();
    const mount = $('spell-display-mount');
    const hint = $('spell-meta-hint');
    if (!q || q.type !== 'spell' || !mount || !hint) return;

    const noAnchor = s.has('sen_noanchor');
    const blind = s.has('sen_blind');
    const val = state.spellValue;

    if (noAnchor) {
      const rendered = blind ? '●'.repeat(val.length) : val;
      mount.innerHTML = `
        <div class="spell-unanchored-line">
          <span>${escapeHtml(rendered)}</span>
          <span class="spell-caret-bar" aria-hidden="true"></span>
        </div>
      `;
      hint.textContent = blind ? `已键入 ${val.length} 字符` : `长度隐蔽`;
    } else {
      const len = q.word.length;
      const slots = [];
      for (let i = 0; i < len; i++) {
        const ch = val[i] || '';
        const displayCh = ch ? (blind ? '●' : ch) : '';
        const isCaret = i === val.length;
        slots.push(`<span class="spell-char-slot ${ch ? 'is-filled' : ''} ${isCaret ? 'is-caret' : ''}">${escapeHtml(displayCh)}</span>`);
      }
      mount.innerHTML = `<div class="spell-slots-row">${slots.join('')}</div>`;
      hint.textContent = `${val.length} / ${len}`;
    }

    const submitBtn = $('btn-spell-submit');
    if (submitBtn) {
      submitBtn.disabled = val.trim().length === 0 || s.awaitingAdvance;
    }
    const clearBtn = $('btn-spell-clear');
    if (clearBtn) {
      clearBtn.hidden = val.length === 0;
    }
  }

  function flashVirtualKbKey(keyId) {
    if (!state.settings.fullKeyboardMode) return;
    const btn = document.querySelector(`.tactical-keyboard .kb-key[data-kb-key="${CSS.escape(keyId)}"]`);
    if (!btn) return;
    btn.classList.add('is-kbd-hit');
    setTimeout(() => btn.classList.remove('is-kbd-hit'), 130);
  }

  function handleSpellSubmit() {
    const s = state.session;
    if (!s || s.status !== 'running') return;
    const q = s.getCurrentQuestion();
    if (!q || q.type !== 'spell') return;

    const res = s.submitSpell(state.spellValue);
    if (res.ignored) {
      if (res.reason === 'empty') showToast('请先输入拼写');
      return;
    }

    handleConstructedResult(res, q, false);
  }

  function handleConstructedResult(res, q, isPhrase) {
    const s = state.session;
    if (res.correct) {
      Audio.playCorrect(s.combo);
      if (res.siphonTriggered) {
        Audio.playSiphon();
        triggerSiphonPop();
      }
      if (res.healed) {
        Audio.playHeal();
        triggerShellFlash('is-heal-flash');
      }
      if (isPhrase) paintPhraseUI(false, true);
      const tags = [];
      if (!res.firstTry) tags.push('修正通过');
      if (res.siphonTriggered) tags.push('虹吸 +3s');
      if (res.healed) tags.push('回血 +1 HP');
      showBattleFeedback('ok', `✓ ${q.word}`, tags.join(' · ') || `×${s.combo}`);
      updateBattleHud();
      scheduleNextQuestion(560);
      return;
    }

    if (res.retryAvailable) {
      Audio.playRetryWarn();
      updateBattleHud();
      updateAttemptChip();

      if (isPhrase) {
        if (res.resetAllPhraseChips) {
          // 词条「队列：全盘退回」：直接放回所有词块
          state.phraseLockedSlots.clear();
          state.phrasePlaced = q.targetWords.map((tw, idx) => (Lexicon.isFixedPhraseToken(tw) ? `__fixed__${idx}` : null));
          paintPhraseUI(false, false);
          const tray = $('phrase-slots-tray');
          if (tray) {
            tray.classList.remove('is-reset-flash');
            void tray.offsetWidth;
            tray.classList.add('is-reset-flash');
          }
          if (res.freezeMs > 0) {
            showBattleFeedback('warn', '⚠ 全盘退回 · 迟滞冷却 3s', '所有词块已放回');
            updateFreezeOverlay();
          } else {
            showBattleFeedback('warn', '⚠ 全盘退回 · 所有词块已放回', '剩余 1 次机会');
          }
          return;
        }

        // 新基础规则：标出正确的词块（保留并锁定），将错误的词块放回词块池
        const slotResults = Array.isArray(res.slotResults) ? res.slotResults : [];
        let keptCorrectCount = 0;
        state.phrasePlaced = q.targetWords.map((tw, idx) => {
          if (Lexicon.isFixedPhraseToken(tw)) return `__fixed__${idx}`;
          if (slotResults[idx] === true && state.phrasePlaced[idx]) {
            state.phraseLockedSlots.add(idx);
            keptCorrectCount++;
            return state.phrasePlaced[idx];
          }
          state.phraseLockedSlots.delete(idx);
          return null;
        });
        paintPhraseUI(false, false);

        if (res.freezeMs > 0) {
          showBattleFeedback('warn', '⚠ 迟滞罚时 · 冷却 3s', keptCorrectCount > 0 ? `已标出 ${keptCorrectCount} 处正确词块` : '错误词块已放回');
          updateFreezeOverlay();
        } else {
          showBattleFeedback('warn', keptCorrectCount > 0 ? `⚠ 已标出 ${keptCorrectCount} 处正确词块，错误词块已放回` : '⚠ 词块位置有误，已全部放回', '剩余 1 次机会');
        }
        return;
      } else {
        const box = $('spell-visual-box');
        if (box) {
          box.classList.remove('is-error');
          void box.offsetWidth;
          box.classList.add('is-error');
        }
        if (s.has('sen_noback')) {
          state.spellValue = '';
          paintSpellDisplay();
        }
      }

      if (res.freezeMs > 0) {
        showBattleFeedback('warn', '⚠ 迟滞罚时 · 冷却 3s', '不扣 HP');
        updateFreezeOverlay();
      } else {
        showBattleFeedback('warn', '⚠ 未命中 · 请修正重试', '剩余 1 次机会');
      }
      return;
    }

    Audio.playWrong();
    triggerShellFlash('is-damage-flash');
    updateBattleHud();
    if (isPhrase) paintPhraseUI(true, false);

    const reasonPrefix = s.has('haz_zero_s') ? '零容错' : '校验失误';
    if (res.defeated) {
      showBattleFeedback('err', `✗ ${reasonPrefix} · 正确：${q.word}`, '-1 HP');
      setTimeout(() => finishBattle(), 780);
      return;
    }

    showBattleFeedback('err', `✗ ${reasonPrefix} · 正确：${q.word}`, '-1 HP');
    scheduleNextQuestion(1100);
  }

  function scheduleNextQuestion(delayMs) {
    if (state.advanceTimer) clearTimeout(state.advanceTimer);
    state.advanceTimer = setTimeout(() => {
      state.advanceTimer = null;
      if (!state.session || state.session.status !== 'running') return;
      const adv = state.session.advance();
      if (adv.finished) {
        finishBattle();
      } else {
        renderCurrentQuestion();
        updateBattleHud();
      }
    }, delayMs);
  }

  function abortCurrentBattle() {
    if (!state.session) return;
    state.session.abort();
    finishBattle();
  }

  /* ==========================================================================
     SCREEN 3: 行动结算报告与复盘（含电影级斜切过渡与分数滚动动画）
     ========================================================================== */
  function animateScoreCounter(el, targetScore) {
    if (!el) return;
    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const goal = Math.max(0, Number(targetScore) || 0);
    if (reduced || goal === 0) {
      el.textContent = String(goal);
      return;
    }
    const startTs = performance.now();
    const duration = 680;
    const step = (now) => {
      const ratio = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      el.textContent = String(Math.round(goal * eased));
      if (ratio < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  async function playResultTransition(summary, onSwapScreen) {
    const curtain = $('result-transition-curtain');
    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!curtain || reduced) {
      onSwapScreen();
      return;
    }

    const victory = Boolean(summary && summary.victory);
    curtain.className = `result-transition-curtain ${victory ? '' : 'is-defeat'}`;
    const kicker = $('rtc-kicker');
    const title = $('rtc-title');
    const rank = $('rtc-rank');
    if (kicker) kicker.textContent = victory ? 'OPERATION COMPLETE' : 'SIGNAL LOST';
    if (title) title.textContent = victory ? '行动突破' : '行动失败';
    if (rank) rank.textContent = summary && summary.rank ? summary.rank.code : 'STD';

    curtain.hidden = false;
    void curtain.offsetWidth;
    curtain.classList.add('is-closing');

    await new Promise((r) => setTimeout(r, 440));
    await Promise.resolve(onSwapScreen());
    await new Promise((r) => setTimeout(r, 240));

    curtain.classList.remove('is-closing');
    curtain.classList.add('is-opening');
    await new Promise((r) => setTimeout(r, 420));

    curtain.classList.remove('is-opening');
    curtain.hidden = true;
  }

  async function finishBattle() {
    stopBattleLoop();
    const s = state.session;
    if (!s) return;

    const summary = s.getSummary();
    state.lastSummary = summary;
    state.logFilter = 'all';

    if (summary.victory) Audio.playVictory();
    else Audio.playDefeat();

    const savePromise = Bridge.recordRun(summary).catch(() => ({ isNewBest: false }));
    const fastSave = Promise.race([
      savePromise,
      new Promise((r) => setTimeout(() => r({ isNewBest: summary.victory && summary.crisisScore > (Bridge.getRecord().bestScore || 0) }), 350))
    ]);

    await playResultTransition(summary, async () => {
      const saved = await fastSave;
      state.lastIsNewBest = saved.isNewBest;
      renderResultScreen(summary, saved.isNewBest);
      renderTelemetryConsole();
      setScreen('result');

      const resScreen = $('screen-result');
      if (resScreen) {
        resScreen.classList.remove('is-result-entering');
        void resScreen.offsetWidth;
        resScreen.classList.add('is-result-entering');
      }
      animateScoreCounter($('result-big-score'), summary.victory ? summary.crisisScore : summary.attemptedScore);
    });

    announce(summary.victory
      ? `溯迹行动胜利，达成危机评分 ${summary.crisisScore} 分`
      : '溯迹行动失败');
  }

  function renderResultScreen(summary, isNewBest) {
    const screenEl = $('screen-result');
    if (screenEl) screenEl.classList.toggle('is-defeat-screen', !summary.victory);
    const wmEl = $('result-bg-watermark');
    if (wmEl) wmEl.textContent = summary.victory ? 'COMPLETE' : 'SIGNAL LOST';

    const hero = $('result-hero');
    hero.classList.toggle('is-defeat', !summary.victory);

    const endReasonMap = {
      cleared: '危机协议突破成功',
      hp_zero: '血量归零',
      timeout: '全局倒计时耗尽',
      aborted: '已中止行动'
    };

    $('result-kicker').textContent = summary.victory ? 'OPERATION COMPLETE' : 'OPERATION FAILED';
    $('result-headline').textContent = summary.victory
      ? `突破成功 · ${summary.crisisScore}`
      : '行动失败';
    $('result-subline').textContent = `${endReasonMap[summary.endReason] || ''} · ${summary.domainLabel}`;

    const maxScore = state.manager.maxPossibleScore;
    $('result-big-score').textContent = String(summary.victory ? summary.crisisScore : summary.attemptedScore);
    const resultMaxScoreEl = $('result-max-score');
    if (resultMaxScoreEl) resultMaxScoreEl.textContent = `/ ${maxScore}`;
    $('result-new-badge').hidden = !isNewBest;
    $('result-rank-code').textContent = summary.rank.code;
    $('result-rank-label').textContent = summary.rank.label;
    $('result-rank-emblem').setAttribute('data-rank', summary.rank.tier);

    const statCards = [
      { label: '完成题数', val: `${summary.completedQuestions} / ${summary.totalQuestions}` },
      { label: '剩余血量', val: `${summary.hp} / ${summary.maxHp} HP` },
      { label: '耗时 / 剩余', val: `${formatDurationShort(summary.elapsedMs)} / ${Math.ceil(summary.remainingMs / 1000)}s` },
      { label: '连击 / 首答率', val: `${summary.maxCombo}× · ${summary.accuracy}%` }
    ];
    if (summary.chaseAddedCount > 0) statCards.push({ label: '追击题', val: `+${summary.chaseAddedCount}` });
    if (summary.siphonCount > 0) statCards.push({ label: '虹吸回充', val: `+${summary.siphonTotalSec}s` });
    if (summary.allInHealCount > 0) statCards.push({ label: '孤注一掷回血', val: `+${summary.allInHealCount} HP` });

    $('result-stats-grid').innerHTML = statCards.map((st, idx) => `
      <div class="result-stat-card" style="--stagger-i:${idx};">
        <div class="result-stat-label">${escapeHtml(st.label)}</div>
        <div class="result-stat-val tabular">${escapeHtml(st.val)}</div>
      </div>
    `).join('');

    const iconsWrap = $('result-selected-icons');
    if (iconsWrap) {
      if (summary.activeContracts.length === 0) {
        iconsWrap.innerHTML = '<span class="result-icons-empty">标准演练 · 无危机指标</span>';
      } else {
        iconsWrap.innerHTML = summary.activeContracts.map((c, idx) => {
          const shortName = SHORT_LABELS[c.id] || c.name;
          const tip = `${c.name} (+${c.scoreValue}) · ${c.desc}`;
          return `
            <span
              class="result-contract-icon-badge"
              data-tier="${escapeHtml(String(c.tier))}"
              style="--stagger-i:${idx};"
              role="img"
              tabindex="0"
              aria-label="${escapeHtml(tip)}"
              title="${escapeHtml(tip)}"
              data-tooltip="${escapeHtml(shortName)} +${c.scoreValue}"
            >
              ${iconSvg(c.icon)}
            </span>
          `;
        }).join('');
      }
    }

    const logMeta = $('result-log-meta');
    if (logMeta) {
      const mistakes = summary.log.filter(item => !item.firstTryCorrect || item.isChase).length;
      logMeta.textContent = `${summary.log.length} 题 · ${mistakes} 处错题/追击`;
    }

    renderResultLog();
    renderResultLeaderboard(false);
  }

  /* ==========================================================================
     指标分享码编解码器（CC2 任意位宽 BigInt 位图 Base36 + 2 位校验；向后兼容旧版 CC1 32 位码）
     ========================================================================== */
  const LEGACY_CC1_CONTRACT_IDS = [
    'dom_1', 'dom_2', 'dom_3', 'dom_short1', 'dom_short2', 'dom_rare',
    'mode_phr1', 'mode_phr2', 'mode_phr_add', 'mode_spell1', 'mode_spell2', 'mode_spell_add', 'mode_rev',
    'sig_opt6', 'sig_confuse', 'sig_nopos', 'sig_single', 'sig_fog',
    'sen_noanchor', 'sen_noback', 'sen_blind',
    'haz_time1', 'haz_time2', 'haz_hp1', 'copy_1796397196129', 'haz_chase2', 'haz_chase3', 'haz_chase1', 'haz_zero_s',
    'pro_siphon', 'pro_allin', 'sen_phr_reset'
  ];

  function computeShareChecksumStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h % 1296).toString(36).toUpperCase().padStart(2, '0');
  }

  function computeShareChecksum(maskInt) {
    return computeShareChecksumStr(String(maskInt >>> 0));
  }

  function parseBase36BigInt(str) {
    let val = 0n;
    for (let i = 0; i < str.length; i++) {
      const digit = parseInt(str[i], 36);
      if (Number.isNaN(digit)) return null;
      val = val * 36n + BigInt(digit);
    }
    return val;
  }

  function encodeLoadoutCode(ids) {
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    let mask = 0n;
    const contracts = state.manager.contracts;
    for (let i = 0; i < contracts.length; i++) {
      if (idSet.has(contracts[i].id)) {
        mask |= (1n << BigInt(i));
      }
    }
    const body = mask.toString(36).toUpperCase().padStart(7, '0');
    const chk = computeShareChecksumStr(body);
    return `CC2-${body}-${chk}`;
  }

  function decodeLoadoutCode(rawInput) {
    const text = String(rawInput || '').trim();
    if (!text) return { ok: false, error: '请输入分享码' };

    const m2 = text.toUpperCase().match(/CC2-([0-9A-Z]{1,14})-([0-9A-Z]{2})/);
    if (m2) {
      const body = m2[1];
      const chk = m2[2];
      const expected = computeShareChecksumStr(body);
      if (chk !== expected) {
        return { ok: false, error: '分享码校验失败，请检查是否复制完整' };
      }
      const mask = parseBase36BigInt(body);
      if (mask === null || mask < 0n) {
        return { ok: false, error: '分享码格式无效' };
      }
      const ids = [];
      const contracts = state.manager.contracts;
      for (let i = 0; i < contracts.length; i++) {
        if (((mask >> BigInt(i)) & 1n) === 1n) {
          ids.push(contracts[i].id);
        }
      }
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(ids);
      return {
        ok: true,
        ids: Array.from(tmp.activeIds),
        panel: tmp.computePanel()
      };
    }

    const m = text.toUpperCase().match(/CC1-([0-9A-Z]{1,8})-([0-9A-Z]{2})/);
    if (m) {
      const body = m[1];
      const chk = m[2];
      const mask = parseInt(body, 36);
      if (!Number.isFinite(mask) || mask < 0) {
        return { ok: false, error: '分享码格式无效' };
      }
      const uMask = mask >>> 0;
      const expected = computeShareChecksum(uMask);
      if (chk !== expected) {
        return { ok: false, error: '分享码校验失败，请检查是否复制完整' };
      }
      const ids = [];
      for (let i = 0; i < LEGACY_CC1_CONTRACT_IDS.length; i++) {
        if (((uMask >>> i) & 1) === 1) {
          ids.push(LEGACY_CC1_CONTRACT_IDS[i]);
        }
      }
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(ids);
      return {
        ok: true,
        ids: Array.from(tmp.activeIds),
        panel: tmp.computePanel()
      };
    }

    // 兼容逗号分隔的合约 ID 列表
    const tokens = text.split(/[\s,，;；]+/).filter(Boolean);
    const validIds = tokens.filter(t => Boolean(state.manager.byId[t]));
    if (validIds.length > 0) {
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(validIds);
      return {
        ok: true,
        ids: Array.from(tmp.activeIds),
        panel: tmp.computePanel()
      };
    }

    return { ok: false, error: '未识别到有效分享码（示例：CC2-0000000-XX）' };
  }

  async function copyTextToClipboard(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function openShareLoadoutDialog(customIds = null) {
    const tmp = new Engine.ContractManager(RULES);
    const targetIds = Array.isArray(customIds) ? customIds : Array.from(state.manager.activeIds);
    tmp.applyIds(targetIds);
    const p = tmp.computePanel();
    const code = encodeLoadoutCode(Array.from(tmp.activeIds));
    state.shareIdsOverride = Array.from(tmp.activeIds);

    const summaryEl = $('share-loadout-summary');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <span>${escapeHtml(p.domainLabel)} · ${p.activeCount} 项指标 [${escapeHtml(p.rank.code)}]</span>
        <strong class="tabular">${p.totalScore} / ${p.maxPossibleScore}</strong>
      `;
    }
    const codeInput = $('share-code-output');
    if (codeInput) codeInput.value = code;

    const chipsEl = $('share-contracts-preview');
    if (chipsEl) {
      if (p.activeContracts.length === 0) {
        chipsEl.innerHTML = '<span class="active-mini-chip">标准演练（无附加指标）</span>';
      } else {
        chipsEl.innerHTML = p.activeContracts.map(c => `
          <span class="active-mini-chip" data-tier="${escapeHtml(String(c.tier))}">
            <span>${escapeHtml(SHORT_LABELS[c.id] || c.name)}</span>
            <strong class="tabular">+${c.scoreValue}</strong>
          </span>
        `).join('');
      }
    }

    $('dialog-share-loadout').showModal();
  }

  function updateImportPreview() {
    const input = $('import-code-input');
    const box = $('import-preview-box');
    const confirmBtn = $('btn-confirm-import');
    if (!input || !box || !confirmBtn) return;

    const raw = input.value.trim();
    if (!raw) {
      state.pendingImportIds = null;
      box.className = 'io-import-preview';
      box.innerHTML = '';
      confirmBtn.disabled = true;
      return;
    }

    const res = decodeLoadoutCode(raw);
    if (!res.ok) {
      state.pendingImportIds = null;
      box.className = 'io-import-preview is-error';
      box.textContent = res.error;
      confirmBtn.disabled = true;
      return;
    }

    state.pendingImportIds = res.ids;
    const p = res.panel;
    box.className = 'io-import-preview is-valid';
    const names = p.activeContracts.length > 0
      ? p.activeContracts.map(c => SHORT_LABELS[c.id] || c.name).join(' · ')
      : '标准演练（清空全部指标）';
    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; font-weight:800; color:var(--ink);">
        <span>解析成功 · ${p.activeCount} 项指标 [${escapeHtml(p.rank.code)}]</span>
        <strong class="tabular" style="color:var(--success);">${p.totalScore} / ${p.maxPossibleScore}</strong>
      </div>
      <div style="font-size:0.72rem; line-height:1.45;">${escapeHtml(names)}</div>
    `;
    confirmBtn.disabled = false;
  }

  function openImportLoadoutDialog() {
    const input = $('import-code-input');
    if (input) input.value = '';
    updateImportPreview();
    $('dialog-import-loadout').showModal();
  }

  function renderResultLog() {
    const summary = state.lastSummary;
    const listEl = $('result-log-list');
    if (!summary || !listEl) return;

    $('btn-log-all').classList.toggle('is-active', state.logFilter === 'all');
    $('btn-log-mistakes').classList.toggle('is-active', state.logFilter === 'mistakes');

    const rows = state.logFilter === 'mistakes'
      ? summary.log.filter(item => !item.firstTryCorrect || item.isChase)
      : summary.log;

    if (rows.length === 0) {
      listEl.innerHTML = '<div class="manifest-empty">零失误完美通关！</div>';
      return;
    }

    const typeNames = {
      word_mcq: '选义',
      word_mcq_rev: '逆转',
      phrase: '词组',
      spell: '默写'
    };

    listEl.innerHTML = rows.map(item => {
      const cls = !item.correct ? 'is-wrong' : (!item.firstTryCorrect ? 'is-retry-ok' : '');
      const statusText = !item.correct ? '✗ 失误' : (item.firstTryCorrect ? '✓ 命中' : '△ 修正');
      return `
        <div class="log-item ${cls}">
          <span class="log-idx tabular">#${String(item.index).padStart(2, '0')}</span>
          <div>
            <div class="log-word">
              ${escapeHtml(item.word)}
              ${item.isChase ? `<span class="chase-pill">${escapeHtml(item.chaseLabel || '追击')}</span>` : ''}
            </div>
            <div class="log-meaning">${escapeHtml(item.meaning)}</div>
            ${!item.correct ? `<div class="log-user-wrong">作答：${escapeHtml(item.userAnswer)}</div>` : ''}
          </div>
          <div class="log-right tabular">
            <div>${statusText}</div>
            <div>${escapeHtml(typeNames[item.type] || item.type)} · ${(item.responseMs / 1000).toFixed(1)}s${item.siphonTriggered ? ' +3s' : ''}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ==========================================================================
     个人战绩档案弹窗 & 独立 Toy 云端危机排行榜渲染器
     ========================================================================== */
  function renderRecordsDialog() {
    const mount = $('records-content');
    if (!mount) return;

    const rec = Bridge.getRecord();
    const head = `
      <div class="record-row" style="border-inline-start-color: var(--ef-volt);">
        <div>
          <div style="font-size:0.72rem; color:var(--ink-muted);">最高通关评分</div>
          <div style="font-weight:800; color:var(--ink);">通关 ${rec.clearedCount} 次 / 出击 ${rec.totalRuns} 次</div>
        </div>
        <div class="record-row-score tabular">${rec.bestScore} <span style="font-size:0.76rem; color:var(--ink-sub);">[${escapeHtml(rec.bestRank)}]</span></div>
      </div>
    `;
    if (!rec.history || rec.history.length === 0) {
      mount.innerHTML = head + '<div class="manifest-empty">暂无行动记录</div>';
      return;
    }
    const rows = rec.history.map((h, i) => {
      const dt = new Date(h.finishedAt || Date.now());
      const ts = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      return `
        <div class="record-row">
          <div>
            <div style="font-weight:800; color:var(--ink);">
              ${h.victory ? '✓ 通关' : '✗ 失败'} · ${escapeHtml(h.domainLabel || '标准词库')}
            </div>
            <div style="font-size:0.72rem; color:var(--ink-muted); margin-top:2px;">
              ${ts} · ${h.contractCount} 项 · 首答 ${h.accuracy}% · 连击 ${h.maxCombo}×
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <div class="record-row-score tabular ${h.victory ? '' : 'is-fail'}">${h.victory ? h.crisisScore : h.attemptedScore}</div>
            ${Array.isArray(h.activeIds) && h.activeIds.length > 0 ? `<button type="button" class="md3-tonal-btn" data-apply-history="${i}" style="min-block-size:28px; padding:3px 10px; font-size:0.72rem;">复用</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
    mount.innerHTML = head + rows;
  }

  async function renderLeaderboardInto({ listEl, myRankEl, sourceEl, force = false }) {
    if (!listEl) return;
    listEl.innerHTML = '<div class="manifest-empty">正在读取 Toy 云端排行榜...</div>';

    const lb = await Bridge.fetchLeaderboard(force);
    const sourceLabels = {
      toy_cloud: 'Toy 云端同步',
      toy_cloud_cache: 'Toy 云端缓存',
      cached_snapshot: '云端快照',
      local_only: '本地档案'
    };
    if (sourceEl) {
      sourceEl.textContent = sourceLabels[lb.source] || 'Toy 云端';
    }

    if (myRankEl) {
      const maxScore = state.manager.maxPossibleScore;
      if (lb.myRank && lb.myRank.ranked && lb.myRank.score > 0) {
        myRankEl.hidden = false;
        myRankEl.innerHTML = `
          <span>我的排位：<strong>#${lb.myRank.rank}</strong>${lb.myRank.isLocal ? '（本地最高）' : ''}</span>
          <strong class="tabular">${lb.myRank.score} / ${maxScore}</strong>
        `;
      } else {
        const rec = Bridge.getRecord();
        if (rec.bestScore > 0) {
          myRankEl.hidden = false;
          myRankEl.innerHTML = `
            <span>个人最佳纪录 [${escapeHtml(rec.bestRank || 'STD')}]</span>
            <strong class="tabular">${rec.bestScore} / ${maxScore}</strong>
          `;
        } else {
          myRankEl.hidden = true;
        }
      }
    }

    if (!lb.list || lb.list.length === 0) {
      listEl.innerHTML = lb.supported
        ? '<div class="manifest-empty">暂无上榜记录，完成一次危机行动即可登榜！</div>'
        : '<div class="manifest-empty">暂无通关纪录；在 B站 Toy 容器中运行将自动同步全服云端排行榜。</div>';
      return;
    }

    const myUser = Bridge.getUser();
    const myName = myUser && (myUser.nickname || myUser.uname);
    listEl.innerHTML = lb.list.map((row, idx) => {
      const r = Number(row.rank) || (idx + 1);
      const topCls = r === 1 ? 'is-top1' : (r === 2 ? 'is-top2' : (r === 3 ? 'is-top3' : ''));
      const isSelf = Boolean(row.isLocalSelf || (myName && row.nickname === myName));
      return `
        <div class="lb-row ${topCls} ${isSelf ? 'is-self' : ''}">
          <div class="lb-row-left">
            <span class="lb-rank-badge tabular">${r}</span>
            <span class="lb-name">${escapeHtml(row.nickname || '匿名指挥官')}</span>
          </div>
          <span class="lb-score tabular">${row.score}</span>
        </div>
      `;
    }).join('');
  }

  function renderLeaderboardDialog(force = false) {
    return renderLeaderboardInto({
      listEl: $('dialog-leaderboard-list'),
      myRankEl: $('dialog-lb-my-rank'),
      sourceEl: $('dialog-lb-source'),
      force
    });
  }

  function renderResultLeaderboard(force = false) {
    return renderLeaderboardInto({
      listEl: $('result-leaderboard-list'),
      myRankEl: $('result-lb-my-rank'),
      sourceEl: $('result-lb-source'),
      force
    });
  }

  /* ==========================================================================
     音效按钮状态同步（通过 CSS 类 .is-muted 切换双图标，彻底兼容 SVG 元素）
     ========================================================================== */
  function syncAudioButton() {
    const btn = $('btn-toggle-audio');
    if (!btn) return;
    const muted = Boolean(Audio.muted);
    btn.classList.toggle('is-muted', muted);
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btn.setAttribute('aria-label', muted ? '开启战术音效' : '关闭战术音效');
    btn.setAttribute('title', muted ? '战术音效：已静音（点击开启）' : '战术音效：已开启（点击静音）');
  }

  /* ==========================================================================
     全局事件委托与快捷键绑定
     ========================================================================== */
  function bindEvents() {
    // 顶部画布「展开全部 / 收起全部」控制
    $('btn-expand-all').addEventListener('click', () => {
      Audio.playKeyTap();
      setAllCategoriesCollapsed(false);
    });
    $('btn-collapse-all').addEventListener('click', () => {
      Audio.playKeyTap();
      setAllCategoriesCollapsed(true);
    });

    $('btn-open-presets').addEventListener('click', () => {
      Audio.playKeyTap();
      $('dialog-presets').showModal();
    });

    $('preset-dialog-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      applyPreset(btn.getAttribute('data-preset'));
      $('dialog-presets').close();
    });

    $('btn-clear-all').addEventListener('click', () => {
      applyPreset('clear');
    });

    // 分享指标 & 导入指标
    $('btn-share-loadout').addEventListener('click', () => {
      Audio.playKeyTap();
      openShareLoadoutDialog();
    });
    const btnResultShare = $('btn-result-share-loadout');
    if (btnResultShare) {
      btnResultShare.addEventListener('click', () => {
        Audio.playKeyTap();
        const ids = state.lastSummary && Array.isArray(state.lastSummary.activeIds)
          ? state.lastSummary.activeIds
          : Array.from(state.manager.activeIds);
        openShareLoadoutDialog(ids);
      });
    }
    $('btn-copy-share-code').addEventListener('click', async () => {
      const input = $('share-code-output');
      const code = input ? input.value : '';
      if (!code) return;
      const ok = await copyTextToClipboard(code);
      showToast(ok ? `已复制分享码：${code}` : '复制失败，请手动选中复制');
    });
    $('btn-copy-share-text').addEventListener('click', async () => {
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(state.shareIdsOverride || Array.from(state.manager.activeIds));
      const p = tmp.computePanel();
      const code = encodeLoadoutCode(Array.from(tmp.activeIds));
      const text = `【危机合约：溯迹行动】${p.domainLabel} · ${p.totalScore}/${p.maxPossibleScore} [${p.rank.code}] (${p.activeCount}项指标)\n配置分享码：${code}`;
      const ok = await copyTextToClipboard(text);
      showToast(ok ? '已复制完整分享文本！' : '复制失败，请手动复制分享码');
    });

    $('btn-import-loadout').addEventListener('click', () => {
      Audio.playKeyTap();
      openImportLoadoutDialog();
    });
    $('import-code-input').addEventListener('input', updateImportPreview);
    $('btn-paste-import').addEventListener('click', async () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
          const clip = await navigator.clipboard.readText();
          if (clip) {
            $('import-code-input').value = clip;
            updateImportPreview();
            return;
          }
        }
      } catch (_) {}
      showToast('请直接在输入框内长按或 Ctrl+V 粘贴');
      $('import-code-input').focus();
    });
    $('btn-confirm-import').addEventListener('click', () => {
      if (!Array.isArray(state.pendingImportIds)) return;
      state.manager.applyIds(state.pendingImportIds);
      Bridge.saveLastLoadout(Array.from(state.manager.activeIds));
      Audio.playToggle(state.pendingImportIds.length > 0, 2);
      state.inspectedId = state.pendingImportIds.length > 0 ? state.pendingImportIds[state.pendingImportIds.length - 1] : null;
      renderLobby();
      $('dialog-import-loadout').close();
      const p = state.manager.computePanel();
      showToast(`已导入合约配置 · ${p.activeCount} 项（${p.totalScore} 分）`);
    });

    // 统一画布交互委托：单组展开/收起 + 指标节点点击与悬停检视
    const graphMount = $('contract-graph-mount');
    graphMount.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-toggle-cat]');
      if (toggleBtn) {
        const catId = toggleBtn.getAttribute('data-toggle-cat');
        if (catId) {
          Audio.playKeyTap();
          toggleCategoryCollapse(catId);
        }
        return;
      }

      const node = e.target.closest('.ak-node');
      if (!node) return;
      const id = node.getAttribute('data-contract-id');
      if (id) handleContractClick(id);
    });

    graphMount.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const node = e.target.closest('.ak-node');
      if (!node) return;
      const id = node.getAttribute('data-contract-id');
      if (id) renderInspector(id);
    });

    graphMount.addEventListener('focusin', (e) => {
      const node = e.target.closest('.ak-node');
      if (!node) return;
      const id = node.getAttribute('data-contract-id');
      if (id) renderInspector(id);
    });

    // 右侧清单单项垃圾桶移除
    $('active-manifest-list').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-remove-id]');
      if (!delBtn) return;
      const id = delBtn.getAttribute('data-remove-id');
      if (id) handleContractClick(id);
    });

    // 开始行动按钮
    $('btn-deploy-main').addEventListener('click', deployOperation);

    // 顶部功能按钮
    $('btn-open-briefing').addEventListener('click', () => {
      Audio.playKeyTap();
      $('dialog-briefing').showModal();
    });
    $('btn-open-records').addEventListener('click', () => {
      Audio.playKeyTap();
      $('dialog-records').showModal();
      renderRecordsDialog();
    });
    $('btn-open-leaderboard').addEventListener('click', () => {
      Audio.playKeyTap();
      $('dialog-leaderboard').showModal();
      renderLeaderboardDialog(false);
    });
    $('btn-dialog-lb-refresh').addEventListener('click', () => {
      Audio.playKeyTap();
      renderLeaderboardDialog(true);
    });
    $('btn-result-lb-refresh').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      Audio.playKeyTap();
      renderResultLeaderboard(true);
    });
    $('btn-open-settings').addEventListener('click', () => {
      Audio.playKeyTap();
      syncSettingsDialogUI();
      $('dialog-settings').showModal();
    });
    $('setting-page-scale').addEventListener('input', (e) => {
      const pct = Number(e.target.value) || 100;
      state.settings.pageScale = Math.round(pct) / 100;
      saveSettings();
      applySettings();
      syncSettingsDialogUI();
    });
    $('btn-reset-smart-scale').addEventListener('click', () => {
      Audio.playKeyTap();
      state.settings.pageScale = null;
      saveSettings();
      applySettings();
      syncSettingsDialogUI();
      const smartPct = Math.round(computeSmartDefaultScale() * 100);
      showToast(`已恢复智能推荐缩放 (${smartPct}%)`, 1500);
    });
    $('setting-phrase-autosubmit').addEventListener('change', (e) => {
      Audio.playKeyTap();
      state.settings.phraseAutoSubmit = Boolean(e.target.checked);
      saveSettings();
      applySettings();
    });
    $('setting-full-keyboard').addEventListener('change', (e) => {
      Audio.playKeyTap();
      state.settings.fullKeyboardMode = Boolean(e.target.checked);
      saveSettings();
      applySettings();
      if (state.screen === 'battle' && state.session && state.session.status === 'running') {
        const q = state.session.getCurrentQuestion();
        const body = $('question-body');
        if (q && body) {
          if (q.type === 'word_mcq' || q.type === 'word_mcq_rev') renderMcqBody(body, q);
          else if (q.type === 'phrase') paintPhraseUI();
        }
      }
    });
    $('btn-toggle-audio').addEventListener('click', () => {
      Audio.toggleMute();
      syncAudioButton();
    });

    // 手机浏览器可选原生全屏横屏辅助按钮
    const rotBtn = $('btn-request-fullscreen-landscape');
    if (rotBtn) {
      rotBtn.addEventListener('click', async () => {
        Audio.playKeyTap();
        const ok = await Bridge.requestFullscreenLandscape();
        if (!ok) {
          showToast('当前浏览器不支持方向锁定，已保持自动横屏', 2000);
        }
      });
    }

    // 返回词迹（带跨页斜切战术过渡动画）
    if (Bridge.canReturnToReciteWords()) {
      $('btn-back-recite').hidden = false;
      $('btn-result-recite').hidden = false;
    }
    $('btn-back-recite').addEventListener('click', () => returnToReciteWithTransition());
    $('btn-result-recite').addEventListener('click', () => returnToReciteWithTransition());

    // 中止作战
    $('btn-abort-battle').addEventListener('click', () => {
      Audio.playKeyTap();
      $('dialog-abort').showModal();
    });

    // 战绩弹窗历史配置复用
    $('records-content').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-apply-history]');
      if (!btn) return;
      const idx = parseInt(btn.getAttribute('data-apply-history'), 10);
      const rec = Bridge.getRecord();
      const item = rec.history && rec.history[idx];
      if (item && Array.isArray(item.activeIds)) {
        state.manager.applyIds(item.activeIds);
        Bridge.saveLastLoadout(Array.from(state.manager.activeIds));
        renderLobby();
        $('dialog-records').close();
        if (state.screen !== 'lobby') setScreen('lobby');
        showToast(`已复用历史配置（${item.activeIds.length} 项）`);
      }
    });

    // 作战区交互委托
    $('question-body').addEventListener('click', (e) => {
      const optBtn = e.target.closest('.mcq-option');
      if (optBtn) {
        const idx = parseInt(optBtn.getAttribute('data-opt-idx'), 10);
        if (!Number.isNaN(idx)) handleMcqChoice(idx);
        return;
      }

      const chipBtn = e.target.closest('.phrase-chip');
      if (chipBtn) {
        placePhraseChip(chipBtn.getAttribute('data-chip-id'));
        return;
      }

      const slotBtn = e.target.closest('.phrase-slot[data-slot-idx]');
      if (slotBtn) {
        removePhraseSlot(parseInt(slotBtn.getAttribute('data-slot-idx'), 10));
        return;
      }

      if (e.target.closest('#btn-phrase-clear')) {
        clearPhraseSlots();
        return;
      }
      if (e.target.closest('#btn-phrase-submit')) {
        handlePhraseSubmit();
        return;
      }
      if (e.target.closest('#btn-spell-clear')) {
        clearSpellInput();
        return;
      }

      const kbBtn = e.target.closest('.kb-key');
      if (kbBtn && !kbBtn.disabled) {
        const k = kbBtn.getAttribute('data-kb-key');
        if (k === 'CLEAR') clearSpellInput();
        else if (k === 'BACK') handleSpellBackspace();
        else if (k) appendSpellChar(k);
      }
    });

    // 结算页按钮
    $('btn-log-all').addEventListener('click', () => {
      state.logFilter = 'all';
      renderResultLog();
    });
    $('btn-log-mistakes').addEventListener('click', () => {
      state.logFilter = 'mistakes';
      renderResultLog();
    });
    $('btn-retry-same').addEventListener('click', () => deployOperation());
    $('btn-back-lobby').addEventListener('click', () => {
      Audio.playKeyTap();
      renderLobby();
      setScreen('lobby');
    });

    // 监听窗口尺寸与旋转变更，确保 SVG 连线与缩放画布始终精准对齐
    window.addEventListener('resize', () => {
      if (state.settings.pageScale == null) applySettings();
      scheduleDrawConnectors();
      syncCanvasZoomSizer();
    }, { passive: true });
    window.addEventListener('crisis-layout-change', () => {
      if (state.settings.pageScale == null) applySettings();
      scheduleDrawConnectors();
      syncCanvasZoomSizer();
    });
    if (typeof ResizeObserver === 'function') {
      const stageInner = $('graph-stage-inner');
      if (stageInner) {
        new ResizeObserver(() => {
          scheduleDrawConnectors();
          syncCanvasZoomSizer();
        }).observe(stageInner);
      }
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        scheduleDrawConnectors();
        syncCanvasZoomSizer();
      }).catch(() => {});
    }

    // 全局战斗与全键盘模式快捷键
    document.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // 结算页全键盘快捷操作
      if (state.screen === 'result' && state.settings.fullKeyboardMode) {
        const kl = e.key.toLowerCase();
        if (kl === 'r' || e.key === 'Enter') {
          e.preventDefault();
          deployOperation();
        } else if (kl === 'l' || e.key === 'Escape') {
          e.preventDefault();
          Audio.playKeyTap();
          renderLobby();
          setScreen('lobby');
        }
        return;
      }

      if (state.screen !== 'battle' || !state.session || state.session.status !== 'running') return;

      const q = state.session.getCurrentQuestion();
      if (!q) return;
      const isFullKbd = Boolean(state.settings.fullKeyboardMode);

      if (q.type === 'word_mcq' || q.type === 'word_mcq_rev') {
        const keyLower = e.key.toLowerCase();
        const numMap = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5 };
        const alphaMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 };
        const idx = keyLower in numMap ? numMap[keyLower] : (keyLower in alphaMap ? alphaMap[keyLower] : -1);
        if (idx >= 0 && idx < q.options.length) {
          e.preventDefault();
          handleMcqChoice(idx);
          return;
        }
        if (isFullKbd) {
          const cols = q.options.length > 4 ? 3 : 2;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            updateMcqKbdFocus(state.mcqCursorIdx < 0 ? 0 : state.mcqCursorIdx + 1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            updateMcqKbdFocus(state.mcqCursorIdx < 0 ? q.options.length - 1 : state.mcqCursorIdx - 1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            updateMcqKbdFocus(state.mcqCursorIdx < 0 ? 0 : state.mcqCursorIdx + cols);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            updateMcqKbdFocus(state.mcqCursorIdx < 0 ? 0 : state.mcqCursorIdx - cols);
          } else if ((e.key === 'Enter' || e.key === ' ') && state.mcqCursorIdx >= 0 && state.mcqCursorIdx < q.options.length) {
            e.preventDefault();
            handleMcqChoice(state.mcqCursorIdx);
          }
        }
        return;
      }

      if (q.type === 'phrase') {
        if (e.key === 'Backspace') {
          e.preventDefault();
          popLastPhraseSlot();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          clearPhraseSlots();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          handlePhraseSubmit();
          return;
        }
        if (isFullKbd) {
          const keyLower = e.key.toLowerCase();
          const numIdx = /^[1-9]$/.test(e.key) ? (parseInt(e.key, 10) - 1) : -1;
          const alphaMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 6, h: 7, i: 8 };
          const chipIdx = numIdx >= 0 ? numIdx : (keyLower in alphaMap ? alphaMap[keyLower] : -1);
          if (chipIdx >= 0 && chipIdx < q.chips.length) {
            const chip = q.chips[chipIdx];
            if (chip && !state.phrasePlaced.includes(chip.id)) {
              e.preventDefault();
              state.phraseChipCursorIdx = chipIdx;
              placePhraseChip(chip.id);
            }
            return;
          }
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const usedIds = new Set(state.phrasePlaced.filter(x => x && !String(x).startsWith('__fixed__')));
            const avail = q.chips.map((c, i) => ({ c, i })).filter(x => !usedIds.has(x.c.id));
            if (avail.length > 0) {
              const curPos = avail.findIndex(x => x.i === state.phraseChipCursorIdx);
              const dir = e.key === 'ArrowRight' ? 1 : -1;
              const nextPos = curPos < 0 ? (dir > 0 ? 0 : avail.length - 1) : ((curPos + dir + avail.length) % avail.length);
              state.phraseChipCursorIdx = avail[nextPos].i;
              paintPhraseUI();
            }
          } else if (e.key === ' ' && state.phraseChipCursorIdx >= 0 && state.phraseChipCursorIdx < q.chips.length) {
            const chip = q.chips[state.phraseChipCursorIdx];
            if (chip && !state.phrasePlaced.includes(chip.id)) {
              e.preventDefault();
              placePhraseChip(chip.id);
            }
          }
        }
        return;
      }

      if (q.type === 'spell') {
        const hiddenInput = $('spell-hidden-input');
        if (e.key === 'Backspace' || e.key === 'Delete') {
          flashVirtualKbKey('BACK');
        } else if (e.key === 'Escape') {
          flashVirtualKbKey('CLEAR');
        } else if (/^[a-zA-Z]$/.test(e.key)) {
          flashVirtualKbKey(e.key.toLowerCase());
        }
        if (document.activeElement !== hiddenInput) {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (e.isComposing || e.keyCode === 229) return;
            handleSpellSubmit();
          } else if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            handleSpellBackspace();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            clearSpellInput();
          } else if (/^[a-zA-Z'-]$/.test(e.key)) {
            e.preventDefault();
            appendSpellChar(e.key);
          }
        }
      }
    });
  }

  /* ==========================================================================
     终端设置控制器（智能设备缩放 · 词组自动提交 · 全键盘模式）
     ========================================================================== */
  function syncRangeSliderCss(slider) {
    if (!slider) return;
    slider.style.setProperty('--attr-min', slider.min || '0');
    slider.style.setProperty('--attr-max', slider.max || '100');
    slider.style.setProperty('--control-value', slider.value || '100');
    slider.setAttribute('aria-valuetext', `${slider.value}%`);
  }

  function computeSmartDefaultScale() {
    const isMob = Bridge.isMobileDevice();
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const maxSide = Math.max(w, h);
    if (isMob) {
      return maxSide <= 700 ? 0.85 : 0.90;
    }
    if (w >= 2200) return 1.10;
    if (w <= 1280 || h <= 720) return 0.95;
    return 1;
  }

  function getEffectivePageScale() {
    if (typeof state.settings.pageScale === 'number' && state.settings.pageScale >= 0.7 && state.settings.pageScale <= 1.35) {
      return state.settings.pageScale;
    }
    return computeSmartDefaultScale();
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.settings.pageScale = (typeof parsed.pageScale === 'number' && parsed.pageScale >= 0.7 && parsed.pageScale <= 1.35)
          ? parsed.pageScale
          : null;
        state.settings.phraseAutoSubmit = Boolean(parsed.phraseAutoSubmit);
        state.settings.fullKeyboardMode = Boolean(parsed.fullKeyboardMode);
      }
    } catch (_) {}
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (_) {}
  }

  function applySettings() {
    const scale = getEffectivePageScale();
    document.documentElement.style.setProperty('--page-scale', String(scale));
    const stage = $('crisis-stage');
    if (stage) {
      stage.classList.toggle('is-full-keyboard', Boolean(state.settings.fullKeyboardMode));
    }
    const kbdChip = $('q-kbd-chip');
    if (kbdChip) {
      kbdChip.hidden = !state.settings.fullKeyboardMode;
    }
    scheduleDrawConnectors();
    syncCanvasZoomSizer();
  }

  function syncSettingsDialogUI() {
    const smart = computeSmartDefaultScale();
    const eff = getEffectivePageScale();
    const effPct = Math.round(eff * 100);
    const smartPct = Math.round(smart * 100);
    const isSmart = state.settings.pageScale == null;

    const slider = $('setting-page-scale');
    if (slider) {
      slider.value = String(effPct);
      syncRangeSliderCss(slider);
    }
    const valEl = $('setting-scale-val');
    if (valEl) valEl.textContent = `${effPct}%`;
    const hintEl = $('setting-scale-hint');
    if (hintEl) {
      hintEl.textContent = isSmart
        ? `当前使用设备智能推荐 (${smartPct}%)`
        : `自定义缩放 · 当前设备推荐 ${smartPct}%`;
    }
    const resetBtn = $('btn-reset-smart-scale');
    if (resetBtn) resetBtn.disabled = isSmart;

    const autoSub = $('setting-phrase-autosubmit');
    if (autoSub) autoSub.checked = Boolean(state.settings.phraseAutoSubmit);
    const fullKbd = $('setting-full-keyboard');
    if (fullKbd) fullKbd.checked = Boolean(state.settings.fullKeyboardMode);
  }

  /* ==========================================================================
     画布控制：电脑端滑动条 + 右下角缩放滑动条 / 手机端自由平移与双指缩放
     ========================================================================== */
  function syncCanvasZoomSizer() {
    const sizer = $('graph-zoom-sizer');
    const stageInner = $('graph-stage-inner');
    if (!sizer || !stageInner) return;

    if (Bridge.isMobileDevice()) {
      sizer.style.inlineSize = '';
      sizer.style.blockSize = '';
      applyMobileCanvasTransform();
      return;
    }

    const z = state.canvasZoom;
    stageInner.style.transformOrigin = 'top left';
    stageInner.style.transform = z === 1 ? '' : `scale(${z})`;
    const baseW = stageInner.offsetWidth || stageInner.scrollWidth || 0;
    const baseH = stageInner.offsetHeight || stageInner.scrollHeight || 0;
    if (baseW > 0 && baseH > 0) {
      sizer.style.inlineSize = `${Math.ceil(baseW * z)}px`;
      sizer.style.blockSize = `${Math.ceil(baseH * z)}px`;
    }
  }

  function applyDesktopCanvasZoom(nextZoom) {
    const clamped = Math.min(1.5, Math.max(0.55, Math.round(nextZoom * 20) / 20));
    state.canvasZoom = clamped;
    const pct = Math.round(clamped * 100);
    const slider = $('canvas-zoom-slider');
    if (slider) {
      slider.value = String(pct);
      syncRangeSliderCss(slider);
    }
    const pctBtn = $('btn-canvas-zoom-reset');
    if (pctBtn) pctBtn.textContent = `${pct}%`;
    syncCanvasZoomSizer();
  }

  function clampMobilePan(x, y, scale) {
    const vp = $('graph-scroll-viewport');
    const stageInner = $('graph-stage-inner');
    if (!vp || !stageInner) return { x, y };
    const vpW = vp.clientWidth || 400;
    const vpH = vp.clientHeight || 260;
    const contentW = (stageInner.offsetWidth || 800) * scale;
    const contentH = (stageInner.offsetHeight || 500) * scale;
    const padX = Math.max(60, vpW * 0.25);
    const padY = Math.max(50, vpH * 0.25);
    const minX = Math.min(padX, vpW - contentW - padX);
    const maxX = padX;
    const minY = Math.min(padY, vpH - contentH - padY);
    const maxY = padY;
    return {
      x: Math.min(maxX, Math.max(minX, x)),
      y: Math.min(maxY, Math.max(minY, y))
    };
  }

  function applyMobileCanvasTransform() {
    const stageInner = $('graph-stage-inner');
    if (!stageInner || !Bridge.isMobileDevice()) return;
    const clamped = clampMobilePan(state.mobilePanX, state.mobilePanY, state.mobileScale);
    state.mobilePanX = clamped.x;
    state.mobilePanY = clamped.y;
    stageInner.style.transformOrigin = '0 0';
    stageInner.style.transform = `translate3d(${clamped.x.toFixed(1)}px, ${clamped.y.toFixed(1)}px, 0) scale(${state.mobileScale.toFixed(3)})`;

    const resetBtn = $('btn-mobile-canvas-reset');
    if (resetBtn) {
      const moved = Math.abs(state.mobilePanX) > 12 || Math.abs(state.mobilePanY) > 12 || Math.abs(state.mobileScale - 1) > 0.04;
      resetBtn.hidden = !moved;
    }
  }

  function resetMobileCanvasView() {
    state.mobilePanX = 0;
    state.mobilePanY = 0;
    state.mobileScale = 1;
    applyMobileCanvasTransform();
  }

  function screenDeltaToLocal(dxScreen, dyScreen) {
    const pageScale = getEffectivePageScale() || 1;
    if (Bridge.isForceLandscape()) {
      return { dx: dyScreen / pageScale, dy: -dxScreen / pageScale };
    }
    return { dx: dxScreen / pageScale, dy: dyScreen / pageScale };
  }

  function clientPointToViewportLocal(clientX, clientY, vpEl) {
    const rect = vpEl.getBoundingClientRect();
    const pageScale = getEffectivePageScale() || 1;
    if (Bridge.isForceLandscape()) {
      // 顺时针旋转 90deg 后：局部 +X 为屏幕向下 (+Y)，局部 +Y 为屏幕向左 (-X)
      return {
        x: (clientY - rect.top) / pageScale,
        y: (rect.right - clientX) / pageScale
      };
    }
    return {
      x: (clientX - rect.left) / pageScale,
      y: (clientY - rect.top) / pageScale
    };
  }

  function setupCanvasPanAndZoom() {
    const slider = $('canvas-zoom-slider');
    const zoomOutBtn = $('btn-canvas-zoom-out');
    const zoomInBtn = $('btn-canvas-zoom-in');
    const zoomResetBtn = $('btn-canvas-zoom-reset');
    const mobResetBtn = $('btn-mobile-canvas-reset');
    const vp = $('graph-scroll-viewport');

    if (slider) {
      syncRangeSliderCss(slider);
      slider.addEventListener('input', () => {
        applyDesktopCanvasZoom((Number(slider.value) || 100) / 100);
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', () => {
        Audio.playKeyTap();
        applyDesktopCanvasZoom(state.canvasZoom - 0.1);
      });
    }
    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', () => {
        Audio.playKeyTap();
        applyDesktopCanvasZoom(state.canvasZoom + 0.1);
      });
    }
    if (zoomResetBtn) {
      zoomResetBtn.addEventListener('click', () => {
        Audio.playKeyTap();
        applyDesktopCanvasZoom(1);
      });
    }
    if (mobResetBtn) {
      mobResetBtn.addEventListener('click', () => {
        Audio.playKeyTap();
        resetMobileCanvasView();
      });
    }

    if (!vp) return;

    // 电脑端支持 Ctrl + 滚轮缩放画布
    vp.addEventListener('wheel', (e) => {
      if (Bridge.isMobileDevice()) return;
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.05 : -0.05;
      applyDesktopCanvasZoom(state.canvasZoom + step);
    }, { passive: false });

    // 手机端：单指自由平移 + 双指捏合缩放（兼容 CSS 90° 强制横屏坐标）
    const activePointers = new Map();
    let dragging = false;
    let suppressNextClick = false;
    let startPanX = 0;
    let startPanY = 0;
    let dragStartClientX = 0;
    let dragStartClientY = 0;
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchStartMid = { x: 0, y: 0 };
    let pinchStartPan = { x: 0, y: 0 };

    const getTwoPointers = () => Array.from(activePointers.values());

    vp.addEventListener('pointerdown', (e) => {
      if (!Bridge.isMobileDevice() && e.pointerType === 'mouse') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 1) {
        dragging = false;
        dragStartClientX = e.clientX;
        dragStartClientY = e.clientY;
        startPanX = state.mobilePanX;
        startPanY = state.mobilePanY;
      } else if (activePointers.size === 2) {
        dragging = true;
        suppressNextClick = true;
        const [p1, p2] = getTwoPointers();
        pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        pinchStartScale = state.mobileScale;
        pinchStartMid = clientPointToViewportLocal((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, vp);
        pinchStartPan = { x: state.mobilePanX, y: state.mobilePanY };
      }
    });

    vp.addEventListener('pointermove', (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        const dxScr = e.clientX - dragStartClientX;
        const dyScr = e.clientY - dragStartClientY;
        if (!dragging && Math.hypot(dxScr, dyScr) > 8) {
          dragging = true;
          suppressNextClick = true;
          vp.classList.add('is-panning');
        }
        if (dragging) {
          const { dx, dy } = screenDeltaToLocal(dxScr, dyScr);
          state.mobilePanX = startPanX + dx;
          state.mobilePanY = startPanY + dy;
          applyMobileCanvasTransform();
        }
      } else if (activePointers.size >= 2) {
        const [p1, p2] = getTwoPointers();
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        const nextScale = Math.min(1.85, Math.max(0.45, pinchStartScale * (dist / pinchStartDist)));
        const curMid = clientPointToViewportLocal((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, vp);
        const ratio = nextScale / pinchStartScale;
        state.mobileScale = nextScale;
        state.mobilePanX = curMid.x - (pinchStartMid.x - pinchStartPan.x) * ratio;
        state.mobilePanY = curMid.y - (pinchStartMid.y - pinchStartPan.y) * ratio;
        applyMobileCanvasTransform();
      }
    });

    const endPointer = (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      if (activePointers.size === 1) {
        const [rem] = getTwoPointers();
        dragStartClientX = rem.x;
        dragStartClientY = rem.y;
        startPanX = state.mobilePanX;
        startPanY = state.mobilePanY;
      } else if (activePointers.size === 0) {
        dragging = false;
        vp.classList.remove('is-panning');
        if (suppressNextClick) {
          setTimeout(() => { suppressNextClick = false; }, 60);
        }
      }
    };

    vp.addEventListener('pointerup', endPointer);
    vp.addEventListener('pointercancel', endPointer);
    vp.addEventListener('click', (e) => {
      if (suppressNextClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressNextClick = false;
      }
    }, true);
  }

  /* ==========================================================================
     词迹 ↔ 危机合约 跨页过渡动画控制
     ========================================================================== */
  function playPageEnterReveal() {
    const root = document.documentElement;
    if (root.getAttribute('data-page-enter') !== 'from-recite') return;
    try { sessionStorage.removeItem('recite_crisis_transition'); } catch (_) {}

    const curtain = $('page-transition-curtain');
    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!curtain || reduced) {
      root.removeAttribute('data-page-enter');
      if (curtain) curtain.hidden = true;
      return;
    }

    curtain.hidden = false;
    curtain.classList.add('is-covered');
    requestAnimationFrame(() => {
      root.removeAttribute('data-page-enter');
      void curtain.offsetWidth;
      requestAnimationFrame(() => {
        curtain.classList.remove('is-covered');
        setTimeout(() => {
          curtain.hidden = true;
        }, 380);
      });
    });
  }

  let _isLeavingToRecite = false;
  async function returnToReciteWithTransition() {
    if (_isLeavingToRecite) return;
    _isLeavingToRecite = true;
    Audio.playKeyTap();

    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const supportsMpaVt = window.location.protocol !== 'file:' && ('onpagereveal' in window) && !reduced;

    try {
      sessionStorage.setItem('recite_crisis_transition', JSON.stringify({
        dir: 'exit',
        mode: supportsMpaVt ? 'vt' : 'curtain',
        ts: Date.now()
      }));
    } catch (_) {}

    if (supportsMpaVt) {
      Bridge.returnToReciteWords();
      return;
    }

    const curtain = $('page-transition-curtain');
    if (curtain && !reduced) {
      const kicker = $('ptc-kicker');
      const title = $('ptc-title');
      if (kicker) kicker.textContent = 'SYNC COMPLETE // RECITE-WORDS';
      if (title) title.textContent = '返回词迹主站';
      curtain.hidden = false;
      void curtain.offsetWidth;
      curtain.classList.add('is-covered');
      await new Promise((r) => setTimeout(r, 270));
    }

    Bridge.returnToReciteWords();
  }

  window.addEventListener('pageshow', (e) => {
    _isLeavingToRecite = false;
    if (e && e.persisted) {
      const curtain = $('page-transition-curtain');
      if (curtain) {
        curtain.classList.remove('is-covered');
        curtain.hidden = true;
      }
      document.documentElement.removeAttribute('data-page-enter');
    }
  });

  /* ==========================================================================
     启动入口
     ========================================================================== */
  async function boot() {
    loadSettings();
    applySettings();
    setupNativeDialogs();
    syncAudioButton();
    bindEvents();
    setupCanvasPanAndZoom();

    // 支持通过 URL 参数 ?code=CC1-XXXXXX 直接导入指标配置
    let importedFromUrl = false;
    try {
      const urlCode = new URLSearchParams(window.location.search || '').get('code');
      if (urlCode) {
        const parsed = decodeLoadoutCode(urlCode);
        if (parsed.ok) {
          state.manager.applyIds(parsed.ids);
          Bridge.saveLastLoadout(parsed.ids);
          importedFromUrl = true;
        }
      }
    } catch (_) {}

    if (!importedFromUrl) {
      const lastIds = Bridge.loadLastLoadout();
      if (lastIds.length > 0) {
        state.manager.applyIds(lastIds);
      }
    }

    renderLobby();
    playPageEnterReveal();

    if (importedFromUrl) {
      const p = state.manager.computePanel();
      showToast(`已从分享链接载入 ${p.activeCount} 项指标（${p.totalScore} 分）`, 2400);
    }

    await Bridge.init();
    renderTelemetryConsole();
    scheduleDrawConnectors();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
