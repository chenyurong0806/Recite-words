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
  const Tutorial = window.CrisisTutorial;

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

    /* ---- 1. 词典地层 (5) ---- */
    dom_1: '<path d="M3 6.5L11 4.5v13l-8 2z" fill="currentColor" fill-opacity="0.16"/><path d="M11 4.5L19 6.5v6.5"/><line x1="6" y1="10" x2="8.8" y2="9.3"/><line x1="6" y1="13.5" x2="8.8" y2="12.8"/><path d="M18.5 15v5.5M17 15h3M17 20.5h3" stroke-width="1.8"/>',
    dom_2: '<polygon points="11,2.5 19.5,7 2.5,7" fill="currentColor" stroke="none"/><path d="M5 8.5v9M11 8.5v9M17 8.5v4.5M3 18.5h11"/><path d="M16.5 15v5.5M19.5 15v5.5M15.3 15h5.4M15.3 20.5h5.4" stroke-width="1.7"/>',
    dom_3: '<polygon points="12,2.5 19,6.5 12,11 5,6.5" fill="currentColor" stroke="none"/><path d="M3.5 10.5l8.5 4.8 8.5-4.8"/><path d="M4.5 14.5l7.5 4.2 2.2-1.2"/><path d="M15.2 15.6v5.2M17.8 15.6v5.2M20.4 15.6v5.2M14.3 15.6h7M14.3 20.8h7" stroke-width="1.5"/>',
    dom_long: '<polygon points="2.5,4 20.5,4 14.5,11 8.5,11" fill="currentColor" fill-opacity="0.2"/><path d="M3 15h18M3 19h13" stroke-width="2.1"/><path d="M18 17.5l3 1.5-3 1.5" fill="currentColor" stroke="none"/>',
    dom_rare: '<path d="M2.5 8.5c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 6.6 0 3.6-1.4 5.8 0"/><polygon points="12,11 16,15.5 12,21.5 8,15.5" fill="currentColor" stroke="none"/><path d="M12 2.5v6M9.5 6.2L12 8.7l2.5-2.5"/>',

    /* ---- 2. 题型改写 (7) ---- */
    mode_phr1: '<rect x="3" y="7" width="8.5" height="6.5" rx="3.2"/><rect x="9.5" y="10.5" width="8.5" height="6.5" rx="3.2"/><path d="M19.8 14.8v5.4M18.4 14.8h2.8M18.4 20.2h2.8" stroke-width="1.7"/>',
    mode_phr2: '<polygon points="8,4 13,9 8,14 3,9" fill="currentColor" fill-opacity="0.18"/><polygon points="15,6 20,11 15,16 10,11" fill="currentColor" fill-opacity="0.18"/><line x1="8" y1="9" x2="15" y2="11"/><path d="M16.5 15.2v5.2M19.5 15.2v5.2M15.5 15.2h5M15.5 20.4h5" stroke-width="1.6"/>',
    mode_phr_add: '<path d="M2.5 15.5c2.5-3 5.2-3 7.5 0s5 3 7.5 0"/><path d="M2.5 20c2.5-2.8 5.2-2.8 7.5 0s5 2.8 7.5 0"/><path d="M17.5 3.5v7M14 7h7" stroke-width="2.3"/><polygon points="5,5 10.5,5 7.75,10" fill="currentColor" stroke="none"/>',
    mode_spell1: '<polygon points="16.5,3 20.5,7 9.5,18 4.5,19 5.5,14" fill="currentColor" fill-opacity="0.18"/><line x1="14" y1="5.5" x2="18" y2="9.5"/><line x1="4" y1="21" x2="13.5" y2="21"/><path d="M19.5 14.8v5.5M18 14.8h3M18 20.3h3" stroke-width="1.7"/>',
    mode_spell2: '<path d="M3.5 5h10v13h-10z" fill="currentColor" fill-opacity="0.14"/><line x1="6" y1="9" x2="11" y2="9"/><line x1="6" y1="13" x2="10" y2="13"/><path d="M11.5 14.5L20 6l-2-2-8.5 8.5" fill="currentColor" stroke="none"/><path d="M16.5 15v5.4M19.5 15v5.4M15.5 15h5M15.5 20.4h5" stroke-width="1.6"/>',
    mode_spell_add: '<rect x="3" y="4.5" width="9.5" height="3.2" fill="currentColor" stroke="none"/><rect x="3" y="10" width="9.5" height="3.2" fill="currentColor" stroke="none"/><rect x="3" y="15.5" width="12.5" height="3.2" fill="currentColor" stroke="none"/><path d="M18 4v8M14 8h8" stroke-width="2.3"/><polygon points="18,14 21,18.5 15,18.5" fill="currentColor" stroke="none"/>',
    mode_phr_spell: '<rect x="2.5" y="5" width="7.5" height="5" rx="1.2" fill="currentColor" fill-opacity="0.18"/><rect x="12" y="5" width="9.5" height="5" rx="1.2" fill="currentColor" fill-opacity="0.18"/><path d="M10 7.5h2"/><polygon points="17,12 21,16 11,21 6.5,21 7.5,16.5" fill="currentColor" fill-opacity="0.22"/><line x1="14.5" y1="14.5" x2="18.5" y2="18.5"/>',
    mode_rev: '<polygon points="15.5,3.5 21,8 15.5,12.5 15.5,9.5 4,9.5 4,6.5 15.5,6.5" fill="currentColor" stroke="none"/><polygon points="8.5,11.5 3,16 8.5,20.5 8.5,17.5 20,17.5 20,14.5 8.5,14.5" fill="currentColor" stroke="none"/>',
    mode_ctx1: '<path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 17H9l-5 3.5V7A1.5 1.5 0 0 1 5.5 5.5z" fill="currentColor" fill-opacity="0.14"/><line x1="7.5" y1="10" x2="16.5" y2="10"/><line x1="7.5" y1="13.5" x2="13" y2="13.5"/>',
    mode_ctx_add: '<path d="M3.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v7.5A1.5 1.5 0 0 1 16.5 16H8.5L4 19.2V7A1.5 1.5 0 0 1 5.5 5.5z" fill="currentColor" fill-opacity="0.16"/><line x1="6.8" y1="9.8" x2="13.5" y2="9.8"/><path d="M19 3.5v6M16 6.5h6" stroke-width="2.1"/>',
    mode_exam1: '<rect x="4" y="3" width="13" height="17" rx="1.6" fill="currentColor" fill-opacity="0.14"/><line x1="7.5" y1="8" x2="13.5" y2="8"/><line x1="7.5" y1="12" x2="12" y2="12"/><path d="M19.5 14.5v5.5M18 14.5h3M18 20h3" stroke-width="1.7"/>',
    mode_exam_add1: '<rect x="3.5" y="3.5" width="12.5" height="16.5" rx="1.6" fill="currentColor" fill-opacity="0.15"/><line x1="6.8" y1="8.5" x2="12.8" y2="8.5"/><line x1="6.8" y1="12.5" x2="11.5" y2="12.5"/><path d="M19 4v6M16 7h6" stroke-width="2.1"/><path d="M17.2 15v5M20.2 15v5M16.2 15h5M16.2 20h5" stroke-width="1.5"/>',
    mode_exam_add2: '<rect x="3" y="3" width="12" height="16" rx="1.5" fill="currentColor" fill-opacity="0.18"/><path d="M6 21h11.5a1.5 1.5 0 0 0 1.5-1.5V12"/><line x1="6.2" y1="8" x2="11.8" y2="8"/><line x1="6.2" y1="12" x2="11.2" y2="12"/><path d="M18.5 3.5v6.5M15.2 6.8h6.6" stroke-width="2.2"/>',

    /* ---- 3. 信号干扰 (5) ---- */
    sig_opt6: '<polygon points="12,2.5 20,7.2 20,16.8 12,21.5 4,16.8 4,7.2" fill="currentColor" fill-opacity="0.12"/><circle cx="12" cy="5.8" r="1.4" fill="currentColor" stroke="none"/><circle cx="17.2" cy="8.9" r="1.4" fill="currentColor" stroke="none"/><circle cx="17.2" cy="15.1" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18.2" r="1.4" fill="currentColor" stroke="none"/><circle cx="6.8" cy="15.1" r="1.4" fill="currentColor" stroke="none"/><circle cx="6.8" cy="8.9" r="1.4" fill="currentColor" stroke="none"/><polygon points="12,9.5 14.5,12 12,14.5 9.5,12" fill="currentColor" stroke="none"/>',
    sig_confuse: '<line x1="12" y1="3" x2="12" y2="21" stroke-dasharray="2.4 2.2"/><polygon points="9.5,5.5 3.5,12 9.5,18.5" fill="currentColor" stroke="none"/><polygon points="14.5,5.5 20.5,12 14.5,18.5" fill="none" stroke-width="2"/>',
    sig_trim1: '<path d="M4 7.5L9.5 4H20v9.5L14.5 17"/><circle cx="16.2" cy="7.8" r="1.3" fill="currentColor" stroke="none"/><path d="M3 20.5L21 2.5" stroke-width="2.2"/><path d="M4 12.5l6.5 6.5"/>',
    sig_trim2: '<polygon points="12,3.5 16.2,14.5 7.8,14.5" fill="currentColor" stroke="none"/><path d="M4 17.5c2.2 1.8 5 2.8 8 2.8s5.8-1 8-2.8"/><path d="M3 13.5h3M18 13.5h3"/><circle cx="12" cy="17.2" r="1.2" fill="currentColor" stroke="none"/>',
    sig_fog: '<path d="M2.5 11.5C5 7.5 8.4 5.8 12 5.8s7 1.7 9.5 5.7"/><circle cx="12" cy="11.5" r="2.6" fill="currentColor" stroke="none"/><path d="M3 15.8h12M7.5 19.2h13.5" stroke-width="2.1"/>',

    /* ---- 4. 神经封锁 (4) ---- */
    sen_noback: '<polygon points="13.5,4 21,10.5 13.5,17 13.5,13 4,13 4,8 13.5,8" fill="currentColor" stroke="none"/><path d="M10.5 19.5H5.5L8 17"/><line x1="4" y1="21" x2="11.5" y2="15.5" stroke-width="2"/>',
    sen_blind: '<rect x="2.5" y="5" width="19" height="14" rx="2" fill="currentColor" fill-opacity="0.14" stroke-width="2.1"/><circle cx="7.5" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r="2" fill="currentColor" stroke="none"/>',
    sen_flash: '<polygon points="13.5,2.5 5.5,12.5 11.5,12.5 10,21.5 18.5,11 12.5,11" fill="currentColor" stroke="none"/><path d="M3 5l3 3M21 19l-3-3" stroke-width="2"/>',
    sen_phr_reset: '<path d="M4.5 11.5A7.5 7.5 0 1 1 8.5 18.5"/><polyline points="2.5 8 4.5 12 8.5 10"/><rect x="10" y="9" width="3.6" height="3.6" fill="currentColor" stroke="none"/><rect x="14.8" y="13.5" width="3.6" height="3.6" fill="currentColor" stroke="none"/><rect x="8.8" y="14.5" width="3.2" height="3.2" fill="none" stroke-width="1.6"/>',

    /* ---- 5. 危机升级 (10) ---- */
    haz_time1: '<path d="M5.5 3.5h11M5.5 20.5h11"/><path d="M7 3.5v3.5l4 4.5-4 4.5v4.5M15 3.5v3.5l-4 4.5 4 4.5v4.5"/><polygon points="8.5,19 13.5,19 11,15" fill="currentColor" stroke="none"/><path d="M19.8 14.5v5.5M18.4 14.5h2.8M18.4 20h2.8" stroke-width="1.7"/>',
    haz_time2: '<path d="M4.5 3.5h11M4.5 20.5h9.5"/><path d="M6 3.5l4 6.5-4 6.5M14 3.5l-4 6.5 2.5 4"/><polyline points="16.5 5 19.5 8 16.5 11"/><path d="M16.5 14.8v5.5M19.5 14.8v5.5M15.5 14.8h5M15.5 20.3h5" stroke-width="1.6"/>',
    haz_time3: '<path d="M3.5 3.5h10M3.5 20.5h8.5"/><path d="M5 3.5l3.5 6.5L5 16.5M12 3.5L8.5 10l2.2 3.8"/><polygon points="6.2,18.8 10.8,18.8 8.5,14.8" fill="currentColor" stroke="none"/><path d="M14.5 15.2v5.2M17.2 15.2v5.2M19.9 15.2v5.2M13.6 15.2h7.2M13.6 20.4h7.2" stroke-width="1.5"/>',
    haz_hp1: '<path d="M11 3L4 6v5.8c0 4.6 3 7.8 7 9.2 1.8-.6 3.4-1.7 4.6-3.1"/><path d="M11 3l7 3v5.5"/><path d="M11.5 7.5l-2 4 3 1.2-1.8 3.8" stroke-width="2"/><path d="M19.6 14.8v5.5M18.2 14.8h2.8M18.2 20.3h2.8" stroke-width="1.7"/>',
    haz_hp2: '<path d="M10.5 3L3.5 6v5.5c0 4.5 3 7.7 7 9.2V3z" fill="currentColor" fill-opacity="0.18"/><path d="M13 3.5L19 6v5.5c0 1.4-.3 2.7-.9 3.9"/><path d="M10.5 3L3.5 6v5.5c0 4.5 3 7.7 7 9.2"/><path d="M16.5 15v5.5M19.5 15v5.5M15.5 15h5M15.5 20.5h5" stroke-width="1.6"/>',
    haz_hp3: '<polygon points="11,2.5 4,5.5 6,12 10.5,10" fill="currentColor" stroke="none"/><polygon points="13,3 19.5,6 17.5,12 13,10.5" fill="currentColor" stroke="none"/><polygon points="6.5,14.5 11.5,21 13.5,14" fill="currentColor" stroke="none"/><path d="M15.2 15.5v5.2M17.8 15.5v5.2M20.4 15.5v5.2M14.3 15.5h7M14.3 20.7h7" stroke-width="1.5"/>',
    haz_mud: '<polygon points="12,13.5 16.5,7.5 13.8,7.5 13.8,3 10.2,3 10.2,7.5 7.5,7.5" fill="currentColor" stroke="none"/><path d="M2.5 16c2.4-1.8 4.8-1.8 7.2 0s4.8 1.8 7.2 0 2.6-1.4 4.6 0" stroke-width="2"/><path d="M4 20c2.2-1.5 4.4-1.5 6.6 0s4.4 1.5 6.6 0 2-1 2.8 0" stroke-width="2"/>',
    haz_chase2: '<path d="M4 6.5L10.5 12 4 17.5" stroke-width="2.2"/><path d="M20 6.5L13.5 12 20 17.5" stroke-width="2.2"/><polygon points="12,3.5 14.5,7.5 9.5,7.5" fill="currentColor" stroke="none"/><polygon points="12,20.5 14.5,16.5 9.5,16.5" fill="currentColor" stroke="none"/>',
    haz_chase3: '<circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><polygon points="12,6.5 14.8,13.5 12,17.5 9.2,13.5" fill="currentColor" stroke="none"/>',
    haz_chase_all: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 2.2"/><polygon points="12,4 14.4,9.6 20,12 14.4,14.4 12,20 9.6,14.4 4,12 9.6,9.6" fill="currentColor" fill-opacity="0.22"/><circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none"/>',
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
    dom_1: '初中考纲 I',
    dom_2: '高中考纲 II',
    dom_3: '考研深渊 III',
    dom_long: '长词纵深',
    dom_rare: '僻义沉降',
    mode_phr1: '纠缠 I',
    mode_phr2: '纠缠 II',
    mode_phr_add: '短语潮汐',
    mode_spell1: '铭刻 I',
    mode_spell2: '铭刻 II',
    mode_spell_add: '铭刻潮汐',
    mode_phr_spell: '词组铭刻',
    mode_rev: '双极映射',
    mode_ctx1: '语境辨析',
    mode_ctx_add: '语境潮汐',
    mode_exam1: '真题 I',
    mode_exam_add1: '真题 +2',
    mode_exam_add2: '真题 +4',
    sig_opt6: '六重回响',
    sig_confuse: '同源镜像',
    sig_trim1: '词性失真 I',
    sig_trim2: '孤义孤岛 II',
    sig_fog: '弥漫',
    sen_noback: '落子无悔',
    sen_blind: '黑箱键入',
    sen_flash: '闪瞬',
    sen_phr_reset: '全盘退回',
    haz_time1: '沙漏 I',
    haz_time2: '沙漏 II',
    haz_time3: '沙漏 III',
    haz_hp1: '脆弱 I',
    haz_hp2: '脆弱 II',
    haz_hp3: '脆弱 III',
    haz_mud: '冻结',
    haz_chase2: '错义反噬',
    haz_chase3: '铭刻',
    haz_chase_all: '全域追击',
    haz_zero_s: '零容错',
    pro_siphon: '时间虹吸',
    pro_allin: '孤注一掷'
  };

  const DIFFICULTY_HINTS = {
    f: '',
    c: '',
    b: '',
    a: '',
    s: '当前指标难度较大，请谨慎行动。',
    v: '当前指标难度极大，请谨慎行动。',
    v_fc: '全连突破 · 蓝 V',
    phi: '当前指标难度极大，请谨慎行动。'
  };

  const LOADING_TIPS_BY_CONTRACT = {
    dom_long: '“筛滤：长词纵深”指标：单词选择与默写仅抽取 6 字母及以上长词，与神经封锁联动威力倍增。',
    sig_fog: '“环境：弥漫”指标：选择题题干仅显示 2 秒，建议第一时间锁定核心词形与词义。',
    sen_flash: '“环境：闪瞬”指标：词组与默写一旦开始作答将立即隐藏题干，请先看清中文释义再动手。',
    pro_siphon: '“协议：时间虹吸”指标：开局 -45 秒，4 秒内答对回充 +4 秒，答错额外 -4 秒（0 分双刃协议）。',
    pro_allin: '“协议：孤注一掷”指标：开局扣除 1 点生命并遮蔽进度至最后 3 题，每连对 5 题回复 1 HP（0 分双刃协议）。',
    sen_blind: '“屏蔽：黑箱键入”指标：默写框将隐藏已输入字母并显示为圆点，请默念拼写节奏。',
    sen_noback: '“队列：落子无悔”指标：单词默写按下退格将直接清空重打，词组默写一次清空一个词块。',
    sen_phr_reset: '“队列：全盘退回”指标：词组搭配题答错后直接放回全部词块（与「零容错」互斥）。',
    haz_zero_s: '“队列：零容错”指标：词组搭配与默写取消试错缓冲，首错将直接扣除 1 点血量。',
    haz_chase3: '“追击：铭刻”指标：选择题答错后，末尾将追加 1 道错误释义的默写追击题，且继承神经封锁。',
    haz_chase2: '“追击：错义反噬”指标：选择题答错后，队列末尾将追加 1 道错误释义对应的逆向选择题。',
    haz_chase_all: '“追击：全域反噬”指标：所有题型答错均触发追击——词组/默写追击该词其他释义，考题与语境题追击核心词选义。',
    haz_mud: '“环境：冻结”指标：任意题型答错冻结操作 3 秒，期间不遮挡题目与答案，可趁机复盘。',
    sig_confuse: '“畸变：同源镜像”指标：干扰选项将优先混入形近词与同词根词，请仔细辨析词缀差异。',
    sig_trim2: '“截断：孤义孤岛 II”指标：选择题每词最多保留 2 条释义，可与「词性失真 I」叠加生效。',
    mode_phr_spell: '“改写：词组铭刻”指标：将 2 道单词默写题替换为词组默写题，自动跨词块推进输入。',
    mode_ctx1: '“改写：语境辨析”指标：结合整句例句语境，辨析高亮单词在当前语境中的精准释义。',
    mode_ctx_add: '“增援：语境潮汐”指标：额外追加 4 道语境选择题，重点考验熟词僻义与语境判断。',
    mode_exam1: '“改写：真题演练 I”指标：抽取红宝书(2027)考研真题考题，注重语法搭配与词义辨析。',
    mode_exam_add1: '“增援：真题增幅 I”指标：额外追加 2 道红宝书(2027)考研真题考题。',
    mode_exam_add2: '“增援：真题潮汐 II”指标：额外追加 4 道红宝书(2027)考研真题考题。',
    haz_hp3: '“衰退：脆弱 III”指标：生命上限降至 2 HP，叠加「孤注一掷」将 1 HP 濒死起手。'
  };

  const DEFAULT_LOADING_TIPS = [
    '先选定「考纲域」词库作为起点，再自由叠加互斥组与联动指标，冲击 1000 分终末满配 φ。',
    '任意非满配对局若连续首答正确全部题目（零失误、零重试），结算将升级为电光蓝 V！',
    '大厅按 S / Ctrl+Enter 开始行动，结算页按 R 再次行动、L 调整指标；默写与词组支持 Ctrl/Shift+Backspace 一键清空。'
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
    isTutorialBattle: false,
    isReviewBattle: false,
    mistakeFilter: 'all', // 'all' | 'mcq' | 'phrase' | 'spell'
    reviewTypeMode: 'original', // 'original' | 'mcq' | 'spell'
    phrasePlaced: [],
    phraseLockedSlots: new Set(),
    phraseAutoSubmitTimer: null,
    mcqCursorIdx: -1,
    mcqPendingIdx: -1,
    phraseChipCursorIdx: -1,
    spellValue: '',
    spellChars: [],
    spellCursor: 0,
    spellTargetLen: 0,
    lastSummary: null,
    lastIsNewBest: false,
    lastSaveResult: null,
    leaderboardTab: (Bridge && typeof Bridge.hasBiliAccount === 'function' && Bridge.hasBiliAccount()) ? 'official' : 'third_party',
    logFilter: 'mistakes',
    pendingImportIds: null,
    toastTimer: null,
    settings: {
      pageScale: 1, // 页面缩放比例（0.8 ~ 1.5，默认 1）
      mcqDoubleConfirm: true,
      mcqConfirmDefaultV2: true,
      phraseAutoSubmit: false,
      fullKeyboardMode: false,
      autoSaveMistakes: false,
      graphicsQuality: 'high', // 'low' | 'medium' | 'high'
      targetFps: 0 // 30 | 60 | 0（不限，跟随屏幕刷新率）
    },
    canvasZoom: 1,
    mobilePanX: 0,
    mobilePanY: 0,
    mobileScale: 1,
    sidebarCollapsed: false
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

  function normalizeRankTier(codeOrTier) {
    const raw = String(codeOrTier || 'f').trim();
    const low = raw.toLowerCase();
    if (raw === 'φ' || low === 'phi') return 'phi';
    if (low === 'v_fc' || low === 'v+' || low === 'blue_v' || low === 'fc') return 'v_fc';
    if (low === 'v' || low === 'sss') return 'v';
    if (low === 's' || low === 'ss') return 's';
    if (low === 'a') return 'a';
    if (low === 'b') return 'b';
    if (low === 'c') return 'c';
    if (low === 'fail') return 'fail';
    return 'f';
  }

  function rankIconSvg(codeOrTier, size = 24) {
    const tier = normalizeRankTier(codeOrTier);
    if (tier === 'fail') {
      const w = Math.round(size * 2.75);
      return `<svg class="rank-glyph-svg is-fail-wordmark" width="${w}" height="${size}" aria-hidden="true"><use href="#rank-icon-fail"/></svg>`;
    }
    return `<svg class="rank-glyph-svg" width="${size}" height="${size}" aria-hidden="true"><use href="#rank-icon-${tier}"/></svg>`;
  }

  function getNextRankHint(score, maxScore, hasDomain) {
    if (!hasDomain || score <= 0) return '距 C 差 80';
    if (score < 80) return `距 C 差 ${80 - score}`;
    if (score < 240) return `距 B 差 ${240 - score}`;
    if (score < 340) return `距 A 差 ${340 - score}`;
    if (score < 560) return `距 S 差 ${560 - score}`;
    if (score < 880) return `距 V 差 ${880 - score}`;
    if (score < maxScore) return `距 φ 差 ${maxScore - score}`;
    return 'MAX';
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

  function formatPrimeDuration(totalSeconds) {
    const totalSec = Math.max(0, Math.round(totalSeconds || 0));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}'${String(sec).padStart(2, '0')}"`;
  }

  function getDepStatusInfo(unlockedCount, totalCount = 1) {
    if (unlockedCount <= 0) return { text: '需前置条件', isUnlocked: false };
    if (unlockedCount >= totalCount) return { text: '已解锁', isUnlocked: true };
    return { text: '部分解锁', isUnlocked: true };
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
    if (!contract) return false;
    return state.manager.getActiveConflictIds(contract.id).length > 0;
  }

  function getDeltaBadgeText(c) {
    if (c.timeDelta) return `${c.timeDelta > 0 ? '+' : ''}${c.timeDelta}s`;
    if (c.hpDelta) return `${c.hpDelta}HP`;
    if (c.countDelta) return `+${c.countDelta}题`;
    return '';
  }

  let _supportsDisplayTransition;
  function canTransitionDisplay() {
    if (_supportsDisplayTransition !== undefined) return _supportsDisplayTransition;
    if (!window.CSS || typeof window.CSS.supports !== 'function' || !window.CSS.supports('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    _supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return _supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS && typeof window.CSS.supports === 'function' && window.CSS.supports('overlay', 'auto') && canTransitionDisplay());
  }

  function openNativeDialog(dlg) {
    if (!dlg || typeof dlg.showModal !== 'function') return;
    dlg.removeAttribute('data-closing');
    if (!dlg.open) dlg.showModal();
    const target = dlg.querySelector('[data-dialog-focus]');
    if (target && typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch (_) {
        try { target.focus(); } catch (__) {}
      }
    }
  }

  async function closeNativeDialog(dlg, returnValue) {
    if (!dlg || !dlg.open) return;
    if (state.settings.graphicsQuality === 'low' || supportsTopLayerExit()) {
      dlg.removeAttribute('data-closing');
      if (returnValue !== undefined) dlg.close(returnValue);
      else dlg.close();
      return;
    }
    if (dlg.hasAttribute('data-closing')) return;
    dlg.setAttribute('data-closing', '');
    const anims = typeof dlg.getAnimations === 'function' ? dlg.getAnimations({ subtree: false }) : [];
    if (anims.length > 0) {
      await Promise.race([
        Promise.allSettled(anims.map(a => a.finished)),
        new Promise(resolve => setTimeout(resolve, 420))
      ]);
    }
    if (!dlg.hasAttribute('data-closing')) return;
    dlg.removeAttribute('data-closing');
    if (dlg.open) {
      if (returnValue !== undefined) dlg.close(returnValue);
      else dlg.close();
    }
  }

  function waitTwoFrames() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }

  function waitForFadeOut(el, fallbackMs = 280) {
    return new Promise((resolve) => {
      if (!el) { resolve(); return; }
      const anims = typeof el.getAnimations === 'function' ? el.getAnimations() : [];
      if (anims.length === 0 && fallbackMs <= 60) {
        setTimeout(resolve, fallbackMs);
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.removeEventListener('transitionend', onEnd);
        clearTimeout(timer);
        resolve();
      };
      const onEnd = (e) => {
        if (e.target === el && e.propertyName === 'opacity') finish();
      };
      el.addEventListener('transitionend', onEnd);
      const timer = setTimeout(finish, fallbackMs + 40);
    });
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
            closeNativeDialog(dlg, 'backdrop');
          }
          pressedOutside = false;
        });
      }

      // 在不支持原生顶层退场过渡的浏览器上，路由 Esc / light-dismiss 与 method="dialog" 提交走退场动画兜底
      dlg.addEventListener('cancel', (e) => {
        if (state.settings.graphicsQuality === 'low' || supportsTopLayerExit()) return;
        e.preventDefault();
        closeNativeDialog(dlg, 'cancel');
      });

      dlg.addEventListener('submit', (e) => {
        const form = e.target;
        if (!form || String(form.getAttribute('method') || '').toLowerCase() !== 'dialog') return;
        if (state.settings.graphicsQuality === 'low' || supportsTopLayerExit()) return;
        e.preventDefault();
        const submitter = e.submitter;
        const val = submitter && typeof submitter.value === 'string' ? submitter.value : '';
        closeNativeDialog(dlg, val);
      });

      dlg.addEventListener('close', () => {
        dlg.removeAttribute('data-closing');
        const ret = dlg.returnValue;
        dlg.returnValue = '';
        if (dlg.id === 'dialog-abort' && ret === 'abort') {
          abortCurrentBattle();
        } else if (dlg.id === 'dialog-clear-records' && ret === 'confirm') {
          Bridge.clearLocalHistory();
          Audio.playKeyTap();
          renderRecordsDialog();
          renderTelemetryConsole();
          showToast('已清空本机历史记录（保留最高成绩）', 2000);
          announce('已清空本机历史记录');
        } else if (dlg.id === 'dialog-clear-mistakes' && ret === 'confirm') {
          Bridge.clearMistakeBook();
          Audio.playKeyTap();
          syncMistakeHeaderBadge();
          renderMistakeBookDialog();
          if (state.screen === 'result') renderResultLog();
          showToast('已清空本地错题本', 2000);
          announce('已清空本地错题本');
        }
      });
    });
  }

  function syncBackButtonForScreen() {
    const btn = $('btn-back-recite');
    if (!btn) return;
    const labelEl = btn.querySelector('.btn-label');
    if (state.screen === 'result') {
      btn.hidden = false;
      btn.setAttribute('aria-label', '返回调整指标');
      if (labelEl) labelEl.textContent = '调整指标';
    } else {
      btn.hidden = !Bridge.canReturnToReciteWords();
      btn.setAttribute('aria-label', '返回词迹主站');
      if (labelEl) labelEl.textContent = '词迹';
    }
  }

  /* ==========================================================================
     顶栏宽度自适应：空间不足时自动隐藏按钮文字，防止溢出或挤压
     ========================================================================== */
  let headerCompactRaf = 0;
  function syncHeaderCompactMode() {
    const header = document.querySelector('.app-header');
    if (!header || state.screen === 'battle') return;
    if (header.classList.contains('is-compact-labels')) {
      header.classList.remove('is-compact-labels');
    }
    const overflows = header.scrollWidth > header.clientWidth + 1;
    header.classList.toggle('is-compact-labels', overflows);
  }

  function scheduleSyncHeaderCompactMode() {
    if (headerCompactRaf) cancelAnimationFrame(headerCompactRaf);
    headerCompactRaf = requestAnimationFrame(() => {
      headerCompactRaf = 0;
      syncHeaderCompactMode();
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

    syncBackButtonForScreen();

    ['lobby', 'battle', 'result'].forEach(name => {
      const el = $(`screen-${name}`);
      if (el) el.classList.toggle('is-active', name === next);
    });

    if (next === 'lobby') {
      scheduleDrawConnectors();
    }
    scheduleSyncHeaderCompactMode();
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

  function renderMutexOrBox({ orId, groupName, contractIds, locked = false, requiredRoot = false }) {
    const hasSel = contractIds.some(id => state.manager.activeIds.has(id));
    const cls = ['mutex-or-box'];
    if (hasSel) cls.push('has-selection');
    if (locked) cls.push('is-locked');
    if (requiredRoot && !hasSel) cls.push('is-required-root');
    const badgeText = requiredRoot ? (hasSel ? 'OR · 必选' : '必选 · OR') : (locked ? 'LOCK · OR' : 'OR');

    return `
      <div class="${cls.join(' ')}" data-or-box="${escapeHtml(orId)}" data-branch-node="${escapeHtml(orId)}" data-active="${hasSel ? 'true' : 'false'}">
        <div class="mutex-or-head">
          <span class="mutex-or-badge">${badgeText}</span>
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
              <span class="overview-bar-count tabular">${isLocked ? '需前置条件' : `${counts.active}/${counts.total}`}</span>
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

    const domainSelected = state.manager.hasRequiredDomain();
    const ctxUnlocked = state.manager.isUnlocked('mode_ctx1');
    const examUnlocked = state.manager.isUnlocked('mode_exam1');
    const sensorySpellUnlocked = state.manager.isUnlocked('sen_noback');
    const sensoryPhrUnlocked = state.manager.isUnlocked('sen_phr_reset');
    const sensoryAnyUnlocked = sensorySpellUnlocked || sensoryPhrUnlocked;
    const zeroUnlocked = state.manager.isUnlocked('haz_zero_s');
    const chaseAllUnlocked = state.manager.isUnlocked('haz_chase_all');

    const domainCard = renderCategoryCard('domain', {
      depBadgeHtml: `<span class="set-dep-badge ${domainSelected ? 'is-unlocked' : ''}">${domainSelected ? '已选' : '必选'}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="domain" aria-hidden="true"></span>
          <div class="set-branches">
            ${renderMutexOrBox({ orId: 'or-exam', groupName: '考纲域', contractIds: ['dom_1', 'dom_2', 'dom_3'], requiredRoot: true })}
            <div class="solo-branch-wrap" data-branch-node="solo-long" data-active="${state.manager.activeIds.has('dom_long') ? 'true' : 'false'}">
              ${renderNodeTile('dom_long')}
            </div>
            <div class="solo-branch-wrap" data-branch-node="solo-rare" data-active="${state.manager.activeIds.has('dom_rare') ? 'true' : 'false'}">
              ${renderNodeTile('dom_rare')}
            </div>
          </div>
        </div>
      `
    });

    const domainDep = getDepStatusInfo(domainSelected ? 1 : 0, 1);

    const protocolCard = renderCategoryCard('protocol', {
      isLocked: !domainSelected,
      depBadgeHtml: `<span class="set-dep-badge ${domainDep.isUnlocked ? 'is-unlocked' : ''}">${domainDep.text}</span>`,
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

    const signalCard = renderCategoryCard('signal', {
      isLocked: !domainSelected,
      depBadgeHtml: `<span class="set-dep-badge ${domainDep.isUnlocked ? 'is-unlocked' : ''}">${domainDep.text}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="signal" aria-hidden="true"></span>
          <div class="set-branches">
            <div class="solo-branch-wrap" data-branch-node="sig-opt6" data-active="${state.manager.activeIds.has('sig_opt6') ? 'true' : 'false'}">${renderNodeTile('sig_opt6')}</div>
            <div class="solo-branch-wrap" data-branch-node="sig-confuse" data-active="${state.manager.activeIds.has('sig_confuse') ? 'true' : 'false'}">${renderNodeTile('sig_confuse')}</div>
            <div class="solo-branch-wrap" data-branch-node="sig-trim1" data-active="${state.manager.activeIds.has('sig_trim1') ? 'true' : 'false'}">${renderNodeTile('sig_trim1')}</div>
            <div class="solo-branch-wrap" data-branch-node="sig-trim2" data-active="${state.manager.activeIds.has('sig_trim2') ? 'true' : 'false'}">${renderNodeTile('sig_trim2')}</div>
            <div class="solo-branch-wrap" data-branch-node="sig-fog" data-active="${state.manager.activeIds.has('sig_fog') ? 'true' : 'false'}">${renderNodeTile('sig_fog')}</div>
          </div>
        </div>
      `
    });

    const modeCard = renderCategoryCard('mode', {
      isLocked: !domainSelected,
      depBadgeHtml: `<span class="set-dep-badge ${domainDep.isUnlocked ? 'is-unlocked' : ''}">${domainDep.text}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="mode" aria-hidden="true"></span>
          <div class="set-branches">
            <div class="solo-branch-wrap" data-branch-node="solo-rev" data-active="${state.manager.activeIds.has('mode_rev') ? 'true' : 'false'}">
              ${renderNodeTile('mode_rev')}
            </div>
            <div class="mode-or-stack is-matrix" data-mode-stack="true">
              <div class="mode-lane-row is-top-lane">
                ${renderMutexOrBox({ orId: 'or-context', groupName: '语境变动 · 域II/III', contractIds: ['mode_ctx1', 'mode_ctx_add'], locked: !ctxUnlocked })}
                ${renderMutexOrBox({ orId: 'or-phrase', groupName: '词组变动', contractIds: ['mode_phr1', 'mode_phr2', 'mode_phr_add'], locked: !domainSelected })}
              </div>
              <div class="mode-lane-row is-bottom-lane">
                ${renderMutexOrBox({ orId: 'or-exam', groupName: '考题变动 · 域III', contractIds: ['mode_exam1', 'mode_exam_add1', 'mode_exam_add2'], locked: !examUnlocked })}
                <div class="mode-spell-row">
                  ${renderMutexOrBox({ orId: 'or-spell', groupName: '默写变动', contractIds: ['mode_spell1', 'mode_spell2', 'mode_spell_add'], locked: !domainSelected })}
                  <div class="solo-branch-wrap" data-branch-node="solo-phr-spell" data-phr-spell-target="true" data-active="${state.manager.activeIds.has('mode_phr_spell') ? 'true' : 'false'}">
                    ${renderNodeTile('mode_phr_spell')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `
    });

    const sensoryDep = getDepStatusInfo((sensorySpellUnlocked ? 1 : 0) + (sensoryPhrUnlocked ? 1 : 0), 2);

    const sensoryCard = renderCategoryCard('sensory', {
      isLocked: !sensoryAnyUnlocked,
      depBadgeHtml: `<span class="set-dep-badge ${sensoryDep.isUnlocked ? 'is-unlocked' : ''}">${sensoryDep.text}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="sensory" aria-hidden="true"></span>
          <div class="set-branches is-sensory-grid">
            ${['sen_noback', 'sen_blind', 'sen_flash', 'sen_phr_reset'].map(id => `
              <div data-branch-node="sen-${id}" data-active="${state.manager.activeIds.has(id) ? 'true' : 'false'}">${renderNodeTile(id)}</div>
            `).join('')}
          </div>
        </div>
      `
    });

    const hazardDep = getDepStatusInfo((domainSelected ? 1 : 0) + (zeroUnlocked ? 1 : 0) + (chaseAllUnlocked ? 1 : 0), 3);

    const hazardCard = renderCategoryCard('hazard', {
      isLocked: !domainSelected,
      depBadgeHtml: `<span class="set-dep-badge ${hazardDep.isUnlocked ? 'is-unlocked' : ''}">${hazardDep.text}</span>`,
      expandedBodyHtml: `
        <div class="set-flow-row">
          <span class="set-trunk-anchor" data-trunk="hazard" aria-hidden="true"></span>
          <div class="set-branches is-hazard-stack">
            <div class="hazard-lane-row is-top-lane">
              ${renderMutexOrBox({ orId: 'or-time', groupName: '时限压缩', contractIds: ['haz_time1', 'haz_time2', 'haz_time3'], locked: !domainSelected })}
              ${renderMutexOrBox({ orId: 'or-hp', groupName: '生命脆弱', contractIds: ['haz_hp1', 'haz_hp2', 'haz_hp3'], locked: !domainSelected })}
              <div class="solo-branch-wrap" data-branch-node="solo-zero" data-zero-target="true" data-active="${state.manager.activeIds.has('haz_zero_s') ? 'true' : 'false'}">
                ${renderNodeTile('haz_zero_s')}
              </div>
            </div>
            <div class="hazard-lane-row is-bottom-lane">
              ${renderMutexOrBox({ orId: 'or-chase', groupName: '失误追击', contractIds: ['haz_mud', 'haz_chase2', 'haz_chase3'], locked: !domainSelected })}
              <div class="solo-branch-wrap" data-branch-node="solo-chase-all" data-chase-all-target="true" data-active="${state.manager.activeIds.has('haz_chase_all') ? 'true' : 'false'}">
                ${renderNodeTile('haz_chase_all')}
              </div>
            </div>
          </div>
        </div>
      `
    });

    mount.innerHTML = `
      <div class="graph-row-origin">
        ${domainCard}
        ${protocolCard}
      </div>

      <div class="graph-row-signal">
        ${signalCard}
      </div>

      <div class="graph-row-link">
        ${modeCard}
        ${sensoryCard}
      </div>

      <div class="graph-row-hazard">
        ${hazardCard}
      </div>
    `;

    if (Tutorial) Tutorial.syncTargetNodeBeacons();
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

    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.style.inlineSize = `${w}px`;
    svg.style.blockSize = `${h}px`;

    const paths = [];
    const badges = [];

    const addDefs = `
      <defs>
        <marker id="arrow-grey" viewBox="0 0 12 12" refX="7.5" refY="6" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto">
          <path d="M 0.6 1 L 11.4 6 L 0.6 11 L 3.2 6 Z" fill="#8A99B0"/>
        </marker>
        <marker id="arrow-red" viewBox="0 0 12 12" refX="7.5" refY="6" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto">
          <path d="M 0.6 1 L 11.4 6 L 0.6 11 L 3.2 6 Z" fill="#D92329"/>
        </marker>
        <marker id="arrow-blue" viewBox="0 0 12 12" refX="7.5" refY="6" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto">
          <path d="M 0.6 1 L 11.4 6 L 0.6 11 L 3.2 6 Z" fill="#0061A4"/>
        </marker>
      </defs>
    `;

    const domainSelected = state.manager.hasRequiredDomain();
    const pulsedDomain = state.pulsedDepKey === 'domain';

    const getCardLeftAnchor = (catId) => {
      const card = stage.querySelector(`[data-set-card="${catId}"]`);
      if (!card) return null;
      const collapsed = card.classList.contains('is-collapsed');
      const target = collapsed
        ? card.querySelector('.overview-expand-card')
        : card.querySelector(`[data-trunk="${catId}"]`);
      const box = getLocalRect(target, stage);
      const cardBox = getLocalRect(card, stage);
      return box && cardBox ? { card, collapsed, box, cardBox } : null;
    };

    // 1. 每个「展开中」指标集的内部干线连线
    stage.querySelectorAll('.contract-set-card:not(.is-collapsed)').forEach(card => {
      const cat = card.getAttribute('data-cat');
      const trunkEl = card.querySelector('.set-trunk-anchor');
      if (!trunkEl) return;

      const tBox = getLocalRect(trunkEl, stage);
      if (!tBox) return;
      const isProto = cat === 'protocol';

      // 题型改写：干线 → 双极映射 → 上排（语境变动 → 词组变动）& 下排（考题变动 → 默写变动 → 词组铭刻）
      if (cat === 'mode') {
        const revEl = card.querySelector('[data-branch-node="solo-rev"]');
        const ctxEl = card.querySelector('[data-or-box="or-context"]');
        const phrEl = card.querySelector('[data-or-box="or-phrase"]');
        const examEl = card.querySelector('[data-or-box="or-exam"]');
        const splEl = card.querySelector('[data-or-box="or-spell"]');
        const phrSplEl = card.querySelector('[data-phr-spell-target="true"]');
        if (revEl && phrEl && splEl) {
          const rBox = getLocalRect(revEl, stage);
          const cBox = ctxEl ? getLocalRect(ctxEl, stage) : null;
          const pBox = getLocalRect(phrEl, stage);
          const eBox = examEl ? getLocalRect(examEl, stage) : null;
          const sBox = getLocalRect(splEl, stage);
          const revOn = revEl.getAttribute('data-active') === 'true';
          const ctxOn = Boolean(ctxEl && ctxEl.getAttribute('data-active') === 'true');
          const phrOn = phrEl.getAttribute('data-active') === 'true';
          const examOn = Boolean(examEl && examEl.getAttribute('data-active') === 'true');
          const splOn = splEl.getAttribute('data-active') === 'true';
          const anyOn = revOn || ctxOn || phrOn || examOn || splOn;

          paths.push(`<path class="svg-wire ${anyOn ? 'is-active' : ''}" d="M ${tBox.right} ${tBox.cy} L ${rBox.x} ${tBox.cy}"/>`);
          const topLeftBox = cBox || pBox;
          const botLeftBox = eBox || sBox;
          const splitX = (rBox.right + Math.min(topLeftBox.x, botLeftBox.x)) / 2;

          paths.push(`<path class="svg-wire ${(ctxOn || phrOn) ? 'is-active' : ''}" d="M ${rBox.right} ${rBox.cy} L ${splitX} ${rBox.cy} L ${splitX} ${topLeftBox.cy} L ${topLeftBox.x} ${topLeftBox.cy}"/>`);
          if (cBox) {
            paths.push(`<path class="svg-wire ${(ctxOn || phrOn) ? 'is-active' : ''}" d="M ${cBox.right} ${cBox.cy} L ${pBox.x} ${pBox.cy}"/>`);
          }

          paths.push(`<path class="svg-wire ${(examOn || splOn) ? 'is-active' : ''}" d="M ${rBox.right} ${rBox.cy} L ${splitX} ${rBox.cy} L ${splitX} ${botLeftBox.cy} L ${botLeftBox.x} ${botLeftBox.cy}"/>`);
          if (eBox) {
            paths.push(`<path class="svg-wire ${(examOn || splOn) ? 'is-active' : ''}" d="M ${eBox.right} ${eBox.cy} L ${sBox.x} ${sBox.cy}"/>`);
          }

          if (phrSplEl) {
            const psBox = getLocalRect(phrSplEl, stage);
            if (psBox) {
              const phrSplUnlocked = state.manager.isUnlocked('mode_phr_spell');
              const pulsedPhrSpl = state.pulsedDepKey === 'phr_spell';
              const psCls = `svg-wire is-dep ${phrSplUnlocked ? 'is-unlocked' : ''} ${pulsedPhrSpl ? 'is-pulse' : ''}`;
              const psMarker = pulsedPhrSpl ? 'url(#arrow-blue)' : (phrSplUnlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
              paths.push(`<path class="${psCls}" d="M ${sBox.right} ${sBox.cy} L ${psBox.x - 6} ${psBox.cy}" marker-end="${psMarker}"/>`);
            }
          }
        }
        return;
      }

      // 神经封锁 2×2 矩阵内部干线连线
      if (cat === 'sensory') {
        const gridEl = card.querySelector('.is-sensory-grid');
        const nodes = Array.from(card.querySelectorAll('[data-branch-node]'));
        if (gridEl && nodes.length >= 4) {
          const b0 = getLocalRect(nodes[0], stage);
          const b1 = getLocalRect(nodes[1], stage);
          const b2 = getLocalRect(nodes[2], stage);
          const b3 = getLocalRect(nodes[3], stage);
          if (b0 && b1 && b2 && b3) {
            const topOn = nodes[0].getAttribute('data-active') === 'true' || nodes[1].getAttribute('data-active') === 'true';
            const botOn = nodes[2].getAttribute('data-active') === 'true' || nodes[3].getAttribute('data-active') === 'true';
            const splitX = Math.round((tBox.right + b0.x) / 2);
            paths.push(`<path class="svg-wire ${(topOn || botOn) ? 'is-active' : ''}" d="M ${tBox.right} ${tBox.cy} L ${splitX} ${tBox.cy}"/>`);
            paths.push(`<path class="svg-wire ${topOn ? 'is-active' : ''}" d="M ${splitX} ${tBox.cy} L ${splitX} ${b0.cy} L ${b0.x} ${b0.cy}"/>`);
            paths.push(`<path class="svg-wire ${topOn ? 'is-active' : ''}" d="M ${b0.right} ${b0.cy} L ${b1.x} ${b1.cy}"/>`);
            paths.push(`<path class="svg-wire ${botOn ? 'is-active' : ''}" d="M ${splitX} ${tBox.cy} L ${splitX} ${b2.cy} L ${b2.x} ${b2.cy}"/>`);
            paths.push(`<path class="svg-wire ${botOn ? 'is-active' : ''}" d="M ${b2.right} ${b2.cy} L ${b3.x} ${b3.cy}"/>`);
          }
        }
        return;
      }

      // 危机升级两行结构：上行（时限 → 脆弱 → 零容错），下行（失误追击 → 全域追击）
      if (cat === 'hazard') {
        const timeEl = card.querySelector('[data-or-box="or-time"]');
        const hpEl = card.querySelector('[data-or-box="or-hp"]');
        const zeroEl = card.querySelector('[data-zero-target="true"]');
        const chaseEl = card.querySelector('[data-or-box="or-chase"]');
        const chaseAllEl = card.querySelector('[data-chase-all-target="true"]');
        if (timeEl && hpEl && chaseEl) {
          const tmBox = getLocalRect(timeEl, stage);
          const hpBox = getLocalRect(hpEl, stage);
          const zrBox = zeroEl ? getLocalRect(zeroEl, stage) : null;
          const chBox = getLocalRect(chaseEl, stage);
          const caBox = chaseAllEl ? getLocalRect(chaseAllEl, stage) : null;
          const topOn = timeEl.getAttribute('data-active') === 'true' || hpEl.getAttribute('data-active') === 'true' || (zeroEl && zeroEl.getAttribute('data-active') === 'true');
          const botOn = chaseEl.getAttribute('data-active') === 'true' || (chaseAllEl && chaseAllEl.getAttribute('data-active') === 'true');
          const splitX = Math.round((tBox.right + Math.min(tmBox.x, chBox.x)) / 2);

          paths.push(`<path class="svg-wire ${(topOn || botOn) ? 'is-active' : ''}" d="M ${tBox.right} ${tBox.cy} L ${splitX} ${tBox.cy}"/>`);
          paths.push(`<path class="svg-wire ${topOn ? 'is-active' : ''}" d="M ${splitX} ${tBox.cy} L ${splitX} ${tmBox.cy} L ${tmBox.x} ${tmBox.cy}"/>`);
          paths.push(`<path class="svg-wire ${topOn ? 'is-active' : ''}" d="M ${tmBox.right} ${tmBox.cy} L ${hpBox.x} ${hpBox.cy}"/>`);
          if (zrBox) {
            paths.push(`<path class="svg-wire ${zeroEl.getAttribute('data-active') === 'true' ? 'is-active' : ''}" d="M ${hpBox.right} ${hpBox.cy} L ${zrBox.x} ${zrBox.cy}"/>`);
          }
          paths.push(`<path class="svg-wire ${botOn ? 'is-active' : ''}" d="M ${splitX} ${tBox.cy} L ${splitX} ${chBox.cy} L ${chBox.x} ${chBox.cy}"/>`);
          if (caBox) {
            paths.push(`<path class="svg-wire ${botOn ? 'is-active' : ''}" d="M ${chBox.right} ${chBox.cy} L ${caBox.x} ${caBox.cy}"/>`);
          }
        }
        return;
      }

      // 其余水平链式流（词典地层中「考纲域 → 词长/僻义」采用前置引导线样式）
      const branchEls = Array.from(card.querySelectorAll('[data-branch-node]'));
      if (branchEls.length === 0) return;

      let prevX = tBox.right;
      let prevY = tBox.cy;
      branchEls.forEach((bEl, idx) => {
        const bBox = getLocalRect(bEl, stage);
        if (!bBox) return;
        const active = bEl.getAttribute('data-active') === 'true';
        const prevActive = idx > 0 && branchEls[idx - 1].getAttribute('data-active') === 'true';
        const targetY = idx === 0 ? tBox.cy : prevY;

        if (cat === 'domain' && idx === 1) {
          const domWireCls = `svg-wire is-dep ${domainSelected ? 'is-unlocked' : ''} ${pulsedDomain ? 'is-pulse' : ''}`;
          const domMarker = pulsedDomain ? 'url(#arrow-blue)' : (domainSelected ? 'url(#arrow-red)' : 'url(#arrow-grey)');
          paths.push(`<path class="${domWireCls}" d="M ${prevX} ${prevY} L ${bBox.x - 6} ${targetY}" marker-end="${domMarker}"/>`);
        } else {
          const lit = active || prevActive;
          const cls = lit ? (isProto ? 'is-protocol-active' : 'is-active') : '';
          paths.push(`<path class="svg-wire ${cls}" d="M ${prevX} ${prevY} L ${bBox.x} ${targetY}"/>`);
        }
        prevX = bBox.right;
        prevY = targetY;
      });
    });

    // 2. 全局一级前置总干线：[考纲域（必选）] ══▶ 左侧专属走廊（信号干扰 / 题型改写 / 危机升级）+ 顶部专属走廊（双刃协议）
    const domAnchor = getCardLeftAnchor('domain');
    const proAnchor = getCardLeftAnchor('protocol');
    const sigAnchor = getCardLeftAnchor('signal');
    const modeAnchor = getCardLeftAnchor('mode');
    const hazAnchor = getCardLeftAnchor('hazard');

    if (domAnchor) {
      const domCls = `svg-wire is-dep ${domainSelected ? 'is-unlocked' : ''} ${pulsedDomain ? 'is-pulse' : ''}`;
      const domMarker = pulsedDomain ? 'url(#arrow-blue)' : (domainSelected ? 'url(#arrow-red)' : 'url(#arrow-grey)');
      const railX = Math.max(18, Math.min(26, Math.round(domAnchor.box.x / 2) - 8));
      const startX = domAnchor.box.x;
      const startY = domAnchor.box.cy;

      // 左侧总干线主脊（严守左侧专属空白走廊，绝不触碰任何卡片或标题）
      const spineTargets = [sigAnchor, modeAnchor, hazAnchor].filter(Boolean);
      if (spineTargets.length > 0) {
        const minY = Math.min(startY, ...spineTargets.map(t => t.box.cy));
        const maxY = Math.max(startY, ...spineTargets.map(t => t.box.cy));
        paths.push(`<path class="${domCls}" d="M ${startX} ${startY} L ${railX} ${startY}"/>`);
        paths.push(`<path class="${domCls}" d="M ${railX} ${minY} L ${railX} ${maxY}"/>`);

        for (const t of spineTargets) {
          const targetEndX = t.collapsed ? (t.box.x - 6) : (t.box.x - 7);
          paths.push(`<path class="${domCls}" d="M ${railX} ${t.box.cy} L ${targetEndX} ${t.box.cy}" marker-end="${domMarker}"/>`);
        }

        // 在 Row 1 与 Row 2 之间的左侧空白区放置紧凑状态胶囊，绝不遮挡节点
        if (sigAnchor) {
          const pillY = Math.round((domAnchor.cardBox.bottom + sigAnchor.cardBox.y) / 2);
          const dep = getDepStatusInfo(domainSelected ? 1 : 0, 1);
          const pillW = dep.text.length * 11 + 14;
          const pillH = 16;
          const pillX = Math.max(pillW / 2 + 4, railX + 8);
          badges.push(`
            <g>
              <rect class="svg-dep-pill-bg ${dep.isUnlocked ? 'is-unlocked' : ''}" x="${pillX - pillW / 2}" y="${pillY - pillH / 2}" width="${pillW}" height="${pillH}" rx="3"/>
              <text class="svg-dep-pill-text ${dep.isUnlocked ? 'is-unlocked' : ''}" x="${pillX}" y="${pillY}">${dep.text}</text>
            </g>
          `);
        }
      }

      // 顶部专属走廊支线：从左侧总干线折向顶部空白走廊，绕过「词典地层」标题栏后从空白纵走廊接入「双刃协议」
      if (proAnchor) {
        const topBusY = Math.max(12, Math.min(domAnchor.cardBox.y, proAnchor.cardBox.y) - 18);
        const gutterX = Math.round((domAnchor.cardBox.right + proAnchor.box.x) / 2);
        const proEndX = proAnchor.collapsed ? (proAnchor.box.x - 6) : (proAnchor.box.x - 7);
        const dTop = `M ${railX} ${startY} L ${railX} ${topBusY} L ${gutterX} ${topBusY} L ${gutterX} ${proAnchor.box.cy} L ${proEndX} ${proAnchor.box.cy}`;
        paths.push(`<path class="${domCls}" d="${dTop}" marker-end="${domMarker}"/>`);
      }
    }

    // 3. 二级前置依赖连线 #1：[OR 词组变动 & OR 默写变动 (≥5题)] ══▶ [神经封锁]（走中间 92px 空白走廊）
    const modeCard = stage.querySelector('[data-set-card="mode"]');
    const senAnchor = getCardLeftAnchor('sensory');
    let linkJoinX = null;
    let linkDropStartY = null;

    if (modeCard && senAnchor) {
      const isModeCollapsed = modeCard.classList.contains('is-collapsed');
      const srcSpellEl = isModeCollapsed
        ? modeCard.querySelector('.overview-expand-card')
        : stage.querySelector('[data-or-box="or-spell"]');
      const srcPhrEl = isModeCollapsed
        ? null
        : stage.querySelector('[data-or-box="or-phrase"]');
      const sBox = getLocalRect(srcSpellEl, stage);
      const pBox = srcPhrEl ? getLocalRect(srcPhrEl, stage) : null;
      const tBox = senAnchor.box;

      if (sBox && tBox) {
        const spellUnlocked = state.manager.isUnlocked('sen_noback');
        const phrUnlocked = state.manager.isUnlocked('sen_phr_reset');
        const anyUnlocked = spellUnlocked || phrUnlocked;
        const pulsedSpell = state.pulsedDepKey === 'sensory' || state.pulsedDepKey === 'sensory_both';
        const pulsedPhr = state.pulsedDepKey === 'sensory_phr' || state.pulsedDepKey === 'sensory_both';
        const mBox = getLocalRect(modeCard, stage);
        const startX = isModeCollapsed ? sBox.right : mBox.right;
        const joinX = Math.round((startX + tBox.x) / 2);
        linkJoinX = joinX;

        if (!isModeCollapsed && pBox) {
          const phrCls = `svg-wire is-dep ${phrUnlocked ? 'is-unlocked' : ''} ${pulsedPhr ? 'is-pulse' : ''}`;
          const spellCls = `svg-wire is-dep ${spellUnlocked ? 'is-unlocked' : ''} ${pulsedSpell ? 'is-pulse' : ''}`;
          const phrSplEl = stage.querySelector('[data-phr-spell-target="true"]');
          const psBox = phrSplEl ? getLocalRect(phrSplEl, stage) : null;
          paths.push(`<path class="${phrCls}" d="M ${pBox.right} ${pBox.cy} L ${joinX} ${pBox.cy} L ${joinX} ${tBox.cy}"/>`);
          if (psBox) {
            const spellBusY = Math.round(Math.max(sBox.bottom, psBox.bottom) + 9);
            paths.push(`<path class="${spellCls}" d="M ${sBox.cx} ${sBox.bottom} L ${sBox.cx} ${spellBusY} L ${joinX} ${spellBusY} L ${joinX} ${tBox.cy}"/>`);
            linkDropStartY = Math.max(spellBusY, tBox.cy);
          } else {
            paths.push(`<path class="${spellCls}" d="M ${sBox.right} ${sBox.cy} L ${joinX} ${sBox.cy} L ${joinX} ${tBox.cy}"/>`);
            linkDropStartY = Math.max(sBox.cy, tBox.cy);
          }
          const mainMarker = (pulsedSpell || pulsedPhr) ? 'url(#arrow-blue)' : (anyUnlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
          const mainCls = `svg-wire is-dep ${anyUnlocked ? 'is-unlocked' : ''} ${(pulsedSpell || pulsedPhr) ? 'is-pulse' : ''}`;
          const senEndX = senAnchor.collapsed ? (tBox.x - 6) : (tBox.x - 7);
          paths.push(`<path class="${mainCls}" d="M ${joinX} ${tBox.cy} L ${senEndX} ${tBox.cy}" marker-end="${mainMarker}"/>`);
        } else {
          const marker = (pulsedSpell || pulsedPhr) ? 'url(#arrow-blue)' : (anyUnlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
          const cls = `svg-wire is-dep ${anyUnlocked ? 'is-unlocked' : ''} ${(pulsedSpell || pulsedPhr) ? 'is-pulse' : ''}`;
          const senEndX = senAnchor.collapsed ? (tBox.x - 6) : (tBox.x - 7);
          const d = `M ${sBox.right} ${sBox.cy} L ${joinX} ${sBox.cy} L ${joinX} ${tBox.cy} L ${senEndX} ${tBox.cy}`;
          paths.push(`<path class="${cls}" d="${d}" marker-end="${marker}"/>`);
          linkDropStartY = Math.max(sBox.cy, tBox.cy);
        }

        const sensoryDep = getDepStatusInfo((spellUnlocked ? 1 : 0) + (phrUnlocked ? 1 : 0), 2);
        const pillW = sensoryDep.text.length * 11 + 14;
        const pillH = 16;
        const pillY = Math.min(tBox.cy, pBox ? pBox.cy : tBox.cy) - 18;
        badges.push(`
          <g>
            <rect class="svg-dep-pill-bg ${sensoryDep.isUnlocked ? 'is-unlocked' : ''}" x="${joinX - pillW / 2}" y="${pillY - pillH / 2}" width="${pillW}" height="${pillH}" rx="3"/>
            <text class="svg-dep-pill-text ${sensoryDep.isUnlocked ? 'is-unlocked' : ''}" x="${joinX}" y="${pillY}">${sensoryDep.text}</text>
          </g>
        `);
      }
    }

    // 4. 二级前置依赖连线 #2：[题型改写 ≥5题] ══▶ [危机升级 · 队列：零容错]（从纵走廊下入行间 50px 空白走廊，绝不压过「危机升级」标题栏）
    const hazardCard = stage.querySelector('[data-set-card="hazard"]');
    if (modeCard && hazardCard) {
      const isHazardCollapsed = hazardCard.classList.contains('is-collapsed');
      const unlocked = state.manager.isUnlocked('haz_zero_s');
      const pulsed = state.pulsedDepKey === 'tolerance';
      const marker = pulsed ? 'url(#arrow-blue)' : (unlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
      const cls = `svg-wire is-dep ${unlocked ? 'is-unlocked' : ''} ${pulsed ? 'is-pulse' : ''}`;

      const dstEl = isHazardCollapsed
        ? hazardCard.querySelector('.overview-expand-card')
        : stage.querySelector('[data-zero-target="true"]');

      const mCardBox = getLocalRect(modeCard, stage);
      const sCardBox = senAnchor ? senAnchor.cardBox : null;
      const hCardBox = getLocalRect(hazardCard, stage);
      const dBox = getLocalRect(dstEl, stage);

      if (mCardBox && hCardBox && dBox) {
        const dropX = linkJoinX !== null ? linkJoinX : (mCardBox.right + 28);
        const startY = linkDropStartY !== null ? linkDropStartY : mCardBox.cy;
        const linkBottom = Math.max(mCardBox.bottom, sCardBox ? sCardBox.bottom : mCardBox.bottom);
        const busY = Math.round((linkBottom + hCardBox.y) / 2);
        const endX = isHazardCollapsed ? Math.round(dBox.right - 36) : dBox.cx;
        const endY = dBox.y - 6;

        const d = `M ${dropX} ${startY} L ${dropX} ${busY} L ${endX} ${busY} L ${endX} ${endY}`;
        paths.push(`<path class="${cls}" d="${d}" marker-end="${marker}"/>`);

        const pillX = Math.round((dropX + endX) / 2);
        const zeroDep = getDepStatusInfo(unlocked ? 1 : 0, 1);
        const pillW = zeroDep.text.length * 11 + 14;
        const pillH = 16;
        badges.push(`
          <g>
            <rect class="svg-dep-pill-bg ${zeroDep.isUnlocked ? 'is-unlocked' : ''}" x="${pillX - pillW / 2}" y="${busY - pillH / 2}" width="${pillW}" height="${pillH}" rx="3"/>
            <text class="svg-dep-pill-text ${zeroDep.isUnlocked ? 'is-unlocked' : ''}" x="${pillX}" y="${busY}">${zeroDep.text}</text>
          </g>
        `);
      }

      // 5. 二级前置依赖连线 #3：[任意新题型] ══▶ [危机升级 · 全域追击]
      if (!isHazardCollapsed) {
        const chaseAllEl = stage.querySelector('[data-chase-all-target="true"]');
        const caBox = chaseAllEl ? getLocalRect(chaseAllEl, stage) : null;
        if (mCardBox && hCardBox && caBox) {
          const caUnlocked = state.manager.isUnlocked('haz_chase_all');
          const caPulsed = state.pulsedDepKey === 'chase_all';
          const caMarker = caPulsed ? 'url(#arrow-blue)' : (caUnlocked ? 'url(#arrow-red)' : 'url(#arrow-grey)');
          const caCls = `svg-wire is-dep ${caUnlocked ? 'is-unlocked' : ''} ${caPulsed ? 'is-pulse' : ''}`;
          const startX = Math.round(mCardBox.x + Math.min(260, mCardBox.w * 0.34));
          const startY = mCardBox.bottom;
          const midBusY = Math.round((mCardBox.bottom + hCardBox.y) / 2);
          const chaseLaneEndX = caBox.cx;
          const dCa = `M ${startX} ${startY} L ${startX} ${midBusY} L ${chaseLaneEndX} ${midBusY} L ${chaseLaneEndX} ${caBox.y - 6}`;
          paths.push(`<path class="${caCls}" d="${dCa}" marker-end="${caMarker}"/>`);
        }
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
    const isExplicitConflict = isUnlocked && state.manager.hasExplicitConflict(c.id);

    card.className = `inspector-card ${isActive ? 'is-active' : (!isUnlocked ? 'is-locked' : '')}`;
    $('inspector-badge').textContent = isActive ? '已启用' : (!isUnlocked ? '需前置条件' : (isExplicitConflict ? '冲突切换' : (isConflict ? '互斥切换' : '可选')));
    $('inspector-title').textContent = c.name;
    $('inspector-score').textContent = `▲ +${c.scoreValue}`;
    $('inspector-desc').textContent = c.desc;

    const tags = [];
    if (Array.isArray(c.conflicts) && c.conflicts.length > 0) {
      const cNames = c.conflicts.map(cid => SHORT_LABELS[cid] || state.manager.byId[cid]?.name || cid).join(' / ');
      tags.push(`<span class="insp-tag is-conflict">⊘ 与 ${escapeHtml(cNames)} 冲突</span>`);
    }
    if (!isUnlocked && Array.isArray(c.requires) && c.requires.length > 0) {
      const reqLabel = state.manager.getMissingRequirementLabel(c.id);
      if (reqLabel) {
        tags.push(`<span class="insp-tag is-req">需：${escapeHtml(reqLabel)}</span>`);
      }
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
    const bestRankCode = rec.bestRank || 'F';
    const bestTier = normalizeRankTier(rec.bestRankTier || bestRankCode);
    const bestPillEl = $('header-best-pill');
    if (bestPillEl) bestPillEl.setAttribute('data-rank', bestTier);
    const bestRankEl = $('header-best-rank');
    if (bestRankEl) {
      bestRankEl.setAttribute('data-rank', bestTier);
      bestRankEl.setAttribute('aria-label', bestTier === 'v_fc' ? '最高评级 蓝 V（全连）' : `最高评级 ${bestRankCode}`);
      bestRankEl.innerHTML = rankIconSvg(bestTier, 18);
    }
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

    $('panel-hp').textContent = p.startHp < p.maxHp ? `${p.startHp}/${p.maxHp} HP` : `${p.maxHp} HP`;
    const hpDeltaEl = $('panel-hp-delta');
    const hpParts = [];
    if (p.hpDelta !== 0) hpParts.push(`${p.hpDelta}`);
    if (p.startHp < p.maxHp) hpParts.push('开局-1');
    hpDeltaEl.textContent = hpParts.join(' · ');
    hpDeltaEl.className = `tele-d tabular ${(p.hpDelta < 0 || p.startHp < p.maxHp) ? 'is-neg' : ''}`;

    // 题型配比条（选义与逆转合并为「选择」，新增语境与考题段）
    const mixConfigs = [
      { colId: 'mix-col-mcq', labelId: 'mix-label-mcq', title: '选择', count: p.mcqCount },
      { colId: 'mix-col-ctx', labelId: 'mix-label-ctx', title: '语境', count: p.contextCount || 0 },
      { colId: 'mix-col-exam', labelId: 'mix-label-exam', title: '考题', count: p.examCount || 0 },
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
      listEl.innerHTML = `<div class="manifest-empty">请选择指标</div>`;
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
    const toggleScoreEl = $('sidebar-toggle-score');
    if (toggleScoreEl) toggleScoreEl.textContent = String(p.totalScore);
    const rankIconEl = $('panel-rank-icon');
    if (rankIconEl) {
      if (rankIconEl.dataset.rankTier !== p.rank.tier) {
        rankIconEl.innerHTML = rankIconSvg(p.rank.tier, 38);
        rankIconEl.dataset.rankTier = p.rank.tier;
      }
    }
    const rankCodeEl = $('panel-rank-code');
    if (rankCodeEl) {
      rankCodeEl.textContent = p.rank.code;
    }
    const rankNextEl = $('panel-rank-next');
    if (rankNextEl) {
      rankNextEl.textContent = getNextRankHint(p.totalScore, p.maxPossibleScore, p.hasDomain);
    }
    const hintText = DIFFICULTY_HINTS[p.rank.tier] || '';
    const isHighRisk = p.rank.tier === 's' || p.rank.tier === 'v' || p.rank.tier === 'phi';
    const rankSubEl = $('panel-rank-sub');
    if (rankSubEl) {
      rankSubEl.textContent = hintText;
      rankSubEl.hidden = !hintText;
      rankSubEl.classList.toggle('is-danger-hint', isHighRisk);
    }
    $('panel-score').textContent = String(p.totalScore);
    const scoreMaxEl = $('panel-score-max');
    if (scoreMaxEl) scoreMaxEl.textContent = `/ ${p.maxPossibleScore}`;
    const pct = Math.min(100, Math.round((p.totalScore / p.maxPossibleScore) * 100));
    $('panel-threat-bar').style.inlineSize = `${pct}%`;

    const btnDeploy = $('btn-deploy-main');
    if (btnDeploy) {
      const tutLocked = Boolean(
        Tutorial &&
        typeof Tutorial.isActive === 'function' &&
        Tutorial.isActive() &&
        !Tutorial.shouldInterceptDeployAsTutorial()
      );
      btnDeploy.classList.toggle('is-tut-deploy-locked', tutLocked);
      btnDeploy.disabled = tutLocked;
      btnDeploy.classList.toggle('is-needs-domain', !p.canDeploy);
      const labelEl = btnDeploy.querySelector('.tac-deploy-main');
      if (labelEl) labelEl.textContent = p.canDeploy ? '开始行动' : '请选择指标';
    }

    // 静默预加载已选考纲词库
    if (p.domainId) {
      Lexicon.loadDomainLexicon(p.domainId).catch(() => {});
    }
  }

  function renderLobby() {
    renderContractGraph();
    renderTelemetryConsole();
    renderInspector();
  }

  function syncPresetCardScores() {
    const grid = $('preset-dialog-grid');
    if (!grid) return;
    const currentPanel = state.manager.computePanel();
    grid.querySelectorAll('[data-preset]').forEach(btn => {
      const key = btn.getAttribute('data-preset');
      const scoreEl = btn.querySelector('.preset-opt-score');
      if (!scoreEl || !key) return;
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(tmp.getPresetIds(key));
      const tp = tmp.computePanel();
      scoreEl.textContent = String(tp.totalScore);
      btn.setAttribute('aria-label', `预设 ${tp.rank.code} · ${tp.totalScore} 分`);
      btn.classList.toggle('is-current-tier', currentPanel.rank.tier === tp.rank.tier);
    });
  }

  function pulseDependencyHint(contract) {
    const reqs = (contract && contract.requires) || [];
    const domainIds = Engine.DOMAIN_IDS || ['dom_1', 'dom_2', 'dom_3'];
    const needsDomain = !state.manager.hasRequiredDomain() || reqs.every(id => domainIds.includes(id));

    if (needsDomain) {
      if (state.collapsedCats.has('domain')) {
        state.collapsedCats.delete('domain');
        renderContractGraph();
      }
      state.pulsedDepKey = 'domain';
      drawGraphConnectors();
      const box = document.querySelector('[data-or-box="or-exam"]');
      if (box) {
        box.classList.remove('is-pulse-hint');
        void box.offsetWidth;
        box.classList.add('is-pulse-hint');
      }
      if (state.pulseTimer) clearTimeout(state.pulseTimer);
      state.pulseTimer = setTimeout(() => {
        state.pulsedDepKey = null;
        drawGraphConnectors();
      }, 1800);
      return;
    }

    const hasPhr = reqs.some(id => id.startsWith('mode_phr'));
    const hasSpell = reqs.some(id => id.startsWith('mode_spell'));
    const isZero = contract && contract.id === 'haz_zero_s';
    const isChaseAll = contract && contract.id === 'haz_chase_all';
    const isPhrSpell = contract && contract.id === 'mode_phr_spell';
    const depKey = isPhrSpell
      ? 'phr_spell'
      : (isChaseAll
        ? 'chase_all'
        : (isZero
          ? 'tolerance'
          : ((hasPhr && hasSpell) ? 'sensory_both' : (hasPhr ? 'sensory_phr' : 'sensory'))));

    // 如果题型改写正处于收起状态，自动展开以高亮前置 OR 组
    if (state.collapsedCats.has('mode')) {
      state.collapsedCats.delete('mode');
      renderContractGraph();
    }

    state.pulsedDepKey = depKey;
    drawGraphConnectors();

    const targetBoxes = isChaseAll
      ? ['or-phrase', 'or-spell', 'or-context', 'or-exam']
      : ((hasPhr && hasSpell)
        ? ['or-phrase', 'or-spell']
        : (hasPhr ? ['or-phrase'] : ['or-spell']));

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
      if (!(Tutorial && Tutorial.isActive())) {
        Bridge.saveLastLoadout(Array.from(state.manager.activeIds));
      }
      renderLobby();
    syncMistakeHeaderBadge();
      if (Tutorial && Tutorial.isActive()) {
        Tutorial.onContractToggled(contractId, res);
      }

      if (res.replacedIds.length > 0) {
        const names = res.replacedIds.map(id => SHORT_LABELS[id] || state.manager.byId[id]?.name || id).join('、');
        showToast(`已替换互斥/冲突指标：${names}`, 1600);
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
    const audioTier = (presetKey === 'max' || presetKey === 'phi') ? 3 : ((presetKey === 'v' || presetKey === 's') ? 2 : 1);
    Audio.playToggle(ids.length > 0, audioTier);
    state.inspectedId = ids.length > 0 ? ids[ids.length - 1] : null;
    renderLobby();
    syncMistakeHeaderBadge();
    const p = state.manager.computePanel();
    showToast(ids.length === 0 ? '已清空指标' : `已应用预设 · ${p.rank.code}（${p.totalScore} 分）`, 1800);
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

  async function runEndfieldDeployLoader(panel, loadPromise, onBeforeReveal = null) {
    const loader = $('deploy-loader');
    const barEl = $('loader-progressbar');
    const fillEl = $('loader-fill');
    if (!loader || !barEl || !fillEl) {
      const res = await loadPromise;
      if (typeof onBeforeReveal === 'function') await onBeforeReveal(res);
      return res;
    }

    const tip = pickLoadingTip();
    const readout = $('loader-mission-readout');
    if (readout) readout.hidden = false;
    const tagEl = loader.querySelector('.loader-mission-tag');
    if (tagEl) tagEl.textContent = '目标评分';
    $('loader-score-val').textContent = String(panel.totalScore);
    const loaderRankEl = $('loader-rank-val');
    if (loaderRankEl) {
      loaderRankEl.setAttribute('data-rank', panel.rank.tier);
      loaderRankEl.setAttribute('aria-label', `评级 ${panel.rank.code}`);
      loaderRankEl.innerHTML = rankIconSvg(panel.rank.tier, 16);
    }
    const hpText = panel.startHp < panel.maxHp ? `${panel.startHp}/${panel.maxHp} HP` : `${panel.maxHp} HP`;
    $('loader-params-val').textContent = `${panel.domainLabel} · ${panel.initialCount} 题 · ${panel.totalTime}s · ${hpText}`;
    $('loader-tip-title').textContent = tip.title;
    $('loader-tip-body').textContent = tip.body;
    $('loader-foot-status').textContent = `SYNCING ${panel.domainId.toUpperCase()}`;

    const reducedMotion = isLowMotionOrLowQuality();
    const minDurationMs = reducedMotion ? 260 : 1120;

    fillEl.style.transform = 'scaleX(0)';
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
    let lastDrawTs = 0;
    let lastPct = -1;
    await new Promise((resolve) => {
      const tick = (now) => {
        const minInterval = getTargetFrameIntervalMs();
        if (minInterval > 0 && lastDrawTs > 0 && (now - lastDrawTs) < minInterval) {
          requestAnimationFrame(tick);
          return;
        }
        lastDrawTs = now;
        const elapsed = now - startTs;
        const timeRatio = Math.min(1, elapsed / minDurationMs);
        const eased = 1 - Math.pow(1 - timeRatio, 2.4);
        const pct = taskDone ? Math.round(eased * 100) : Math.min(90, Math.round(eased * 90));
        if (pct !== lastPct) {
          lastPct = pct;
          fillEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
          barEl.setAttribute('aria-valuenow', String(pct));
        }

        if (taskDone && elapsed >= minDurationMs) {
          fillEl.style.transform = 'scaleX(1)';
          barEl.setAttribute('aria-valuenow', '100');
          setTimeout(resolve, reducedMotion ? 50 : 140);
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    // 在 deploy-loader 仍完全不透明时先完成目标页面切换与渲染，彻底杜绝退场后闪一下旧页面
    let revealError = null;
    if (!taskError && typeof onBeforeReveal === 'function') {
      try {
        await onBeforeReveal(taskResult);
        await waitTwoFrames();
      } catch (err) {
        revealError = err;
      }
    }

    loader.classList.remove('is-visible');
    await waitForFadeOut(loader, reducedMotion ? 40 : 260);
    loader.hidden = true;

    if (taskError) throw taskError;
    if (revealError) throw revealError;
    return taskResult;
  }

  /* ==========================================================================
     SCREEN 2: 行动部署与战斗循环
     ========================================================================== */
  async function deployOperation() {
    if (Tutorial && Tutorial.shouldInterceptDeployAsTutorial()) {
      return deployTutorialOperation();
    }
    if (Tutorial && typeof Tutorial.isActive === 'function' && Tutorial.isActive()) {
      return;
    }
    if (state.isDeploying) return;
    const prePanel = state.manager.computePanel();
    if (!prePanel.canDeploy) {
      Audio.playLocked();
      pulseDependencyHint({ requires: Engine.DOMAIN_IDS });
      showToast('请先选择任意「考纲域」词库作为起点');
      announce('请先选择考纲域词库后再开始行动');
      return;
    }

    state.isDeploying = true;
    state.isTutorialBattle = false;
    state.isReviewBattle = false;
    const btnMain = $('btn-deploy-main');
    if (btnMain) btnMain.disabled = true;

    try {
      Audio.playDeploy();
      const panel = prePanel;
      const activeIds = Array.from(state.manager.activeIds);

      const loadTask = (async () => {
        const domainData = await Lexicon.loadDomainLexicon(panel.domainId);
        const queue = Lexicon.generateSessionQueue(domainData, state.manager.activeIds, panel);
        return { domainData, queue };
      })();

      let battlePrepared = false;
      await runEndfieldDeployLoader(panel, loadTask, ({ domainData, queue }) => {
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
        battlePrepared = true;
      });

      if (!battlePrepared) return;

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

  async function deployTutorialOperation() {
    if (state.isDeploying || !Tutorial) return;

    // 确保演习必备指标已就绪（初中考纲 I + 四项题型改写）
    const drillIds = Tutorial.DRILL_ALL_IDS || ['dom_1', 'mode_rev', 'mode_phr1', 'mode_spell2', 'mode_phr_spell'];
    if (!drillIds.every(id => state.manager.activeIds.has(id))) {
      state.manager.applyIds(drillIds);
      renderLobby();
    syncMistakeHeaderBadge();
    }

    state.isDeploying = true;
    state.isTutorialBattle = true;
    state.isReviewBattle = false;
    const btnMain = $('btn-deploy-main');
    if (btnMain) btnMain.disabled = true;

    Tutorial.onTutorialDeployStart();

    try {
      Audio.playDeploy();
      const basePanel = state.manager.computePanel();
      const tutorialPanel = {
        ...basePanel,
        initialCount: 5,
        totalTime: Engine.BASE_TIME,
        maxHp: Engine.BASE_HP,
        startHp: Engine.BASE_HP
      };
      const activeIds = Array.from(state.manager.activeIds);

      const loadTask = (async () => {
        const domainData = await Lexicon.loadDomainLexicon('dom_1');
        const queue = Tutorial.buildTutorialQueue(domainData);
        return { domainData, queue };
      })();

      let battlePrepared = false;
      let preparedQueue = [];
      await runEndfieldDeployLoader(tutorialPanel, loadTask, ({ domainData, queue }) => {
        if (!queue || queue.length === 0) {
          showToast('教学词库加载异常，请重试');
          return;
        }
        stopBattleLoop();
        state.session = new Engine.BattleSession({
          panel: tutorialPanel,
          activeIds,
          queue,
          domainData,
          lexicon: Lexicon
        });
        state.lastWarnSecond = -1;
        preparedQueue = queue;

        setScreen('battle');
        renderCurrentQuestion();
        updateBattleHud();
        battlePrepared = true;
      });

      if (!battlePrepared) {
        state.isTutorialBattle = false;
        Tutorial.onTutorialDeployFailed();
        return;
      }

      startBattleLoop();
      Tutorial.onTutorialBattleReady(preparedQueue);
      announce('PRTS 模拟教学演习已启动');
    } catch (err) {
      console.error('[Crisis] Tutorial deploy failed:', err);
      state.isTutorialBattle = false;
      showToast('教学词库载入失败，请稍后重试');
      Tutorial.onTutorialDeployFailed();
    } finally {
      state.isDeploying = false;
      if (btnMain) btnMain.disabled = false;
    }
  }

  /* ==========================================================================
     本地错题本：统一复习部署（不限时 · 不记分 · 无危机干扰）
     ========================================================================== */
  function filterMistakesByTab(list, filter = state.mistakeFilter) {
    if (!Array.isArray(list)) return [];
    if (filter === 'mcq') return list.filter(m => m.type === 'word_mcq' || m.type === 'word_mcq_rev' || m.type === 'context_mcq' || m.type === 'exam');
    if (filter === 'phrase') return list.filter(m => m.type === 'phrase');
    if (filter === 'spell') return list.filter(m => m.type === 'spell' || m.type === 'phrase_spell');
    return list;
  }

  async function startMistakeReviewSession(filter = state.mistakeFilter, reviewMode = state.reviewTypeMode) {
    if (state.isDeploying) return;
    const allMistakes = Bridge.getMistakeBook();
    const targets = filterMistakesByTab(allMistakes, filter);
    if (targets.length === 0) {
      showToast('当前筛选下暂无错题可复习');
      return;
    }

    state.isDeploying = true;
    state.isTutorialBattle = false;
    state.isReviewBattle = true;
    const dlg = $('dialog-mistakes');
    if (dlg && dlg.open) await closeNativeDialog(dlg, 'review');

    try {
      Audio.playDeploy();
      const neededDomains = Array.from(new Set(targets.map(m => m.domainId || 'dom_1').filter(Boolean)));
      if (neededDomains.length === 0) neededDomains.push('dom_1');

      const lexiconsByDomain = Object.create(null);
      await Promise.all(neededDomains.map(async (dId) => {
        try {
          lexiconsByDomain[dId] = await Lexicon.loadDomainLexicon(dId);
        } catch (_) {}
      }));
      if (Object.keys(lexiconsByDomain).length === 0) {
        try {
          lexiconsByDomain.dom_1 = await Lexicon.loadDomainLexicon('dom_1');
        } catch (_) {}
      }

      const queue = Lexicon.buildReviewQueueFromMistakes(targets, lexiconsByDomain, reviewMode);
      if (!queue || queue.length === 0) {
        state.isReviewBattle = false;
        showToast('错题题列生成失败，请重试');
        return;
      }

      const firstDomain = Object.values(lexiconsByDomain)[0] || { words: [], phrases: [] };
      const reviewPanel = {
        hasDomain: true,
        canDeploy: true,
        totalScore: 0,
        maxPossibleScore: state.manager.maxPossibleScore,
        rank: { code: 'REV', label: '错题复习', tier: 'review' },
        activeCount: 0,
        totalTime: 0,
        timeDelta: 0,
        maxHp: 999,
        startHp: 999,
        hpDelta: 0,
        initialCount: queue.length,
        countDelta: 0,
        domainId: neededDomains[0] || 'dom_1',
        domainLabel: '本地错题本 · 统一复习',
        activeContracts: []
      };

      stopBattleLoop();
      state.session = new Engine.BattleSession({
        panel: reviewPanel,
        activeIds: [],
        queue,
        domainData: firstDomain,
        lexicon: Lexicon,
        reviewMode: true
      });
      state.lastWarnSecond = -1;

      setScreen('battle');
      renderCurrentQuestion();
      updateBattleHud();
      startBattleLoop();
      showToast(`开始错题复习（共 ${queue.length} 题 · 不限时不记分）`, 2200);
      announce(`已进入错题统一复习，共 ${queue.length} 题，不限时不记分`);
    } catch (err) {
      console.error('[Crisis] Mistake review start failed:', err);
      state.isReviewBattle = false;
      showToast('复习启动失败，请重试');
    } finally {
      state.isDeploying = false;
    }
  }

  /* ==========================================================================
     性能辅助：帧率上限间隔、低画质/减少动效检测与战斗 HUD DOM 脏值缓存
     ========================================================================== */
  function getTargetFrameIntervalMs() {
    const fps = Number(state.settings.targetFps) || 0;
    if (fps === 30) return 31.8; // 精准匹配 60Hz 隔帧 30 FPS
    if (fps === 60) return 15.2; // 精准匹配 120Hz/144Hz 限帧 60 FPS
    return 0;
  }

  function isLowMotionOrLowQuality() {
    const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return reduced || state.settings.graphicsQuality === 'low';
  }

  let _battleDom = null;
  function getBattleDom() {
    if (_battleDom) return _battleDom;
    _battleDom = {
      battleScreen: $('screen-battle'),
      abortLabel: $('btn-abort-label'),
      hpModule: $('hud-hp-module'),
      reviewModule: $('hud-review-module'),
      hpText: $('hud-hp-text'),
      hpBlocks: $('hud-hp-blocks'),
      healEl: $('hud-allin-heal'),
      progText: $('hud-progress-text'),
      progTrack: $('hud-progress-track'),
      progFill: $('hud-progress-fill'),
      comboEl: $('hud-combo-badge'),
      timerVal: $('hud-timer-val'),
      timerBox: $('hud-timer-box'),
      skipBtn: $('btn-skip-question'),
      fogSeg: $('effect-seg-fog'),
      fogFill: $('effect-fill-fog'),
      sipSeg: $('effect-seg-siphon'),
      sipFill: $('effect-fill-siphon'),
      siphonChip: $('q-siphon-chip'),
      freezeOv: $('freeze-overlay'),
      freezeStage: $('question-stage'),
      freezeTitle: $('freeze-title'),
      freezeCountdown: $('freeze-countdown'),
      freezeBarFill: $('freeze-bar-fill')
    };
    return _battleDom;
  }

  const _hudDirty = {
    timerText: '',
    timerState: '',
    siphonText: '',
    siphonExpired: null,
    freezeActive: null,
    freezeText: '',
    freezeRatio: -1,
    fogRatio: -1,
    fogElapsed: null,
    sipRatio: -1,
    sipElapsed: null,
    sipRunning: null,
    hpKey: '',
    healKey: ''
  };

  function resetHudDirtyCache() {
    _hudDirty.timerText = '';
    _hudDirty.timerState = '';
    _hudDirty.siphonText = '';
    _hudDirty.siphonExpired = null;
    _hudDirty.freezeActive = null;
    _hudDirty.freezeText = '';
    _hudDirty.freezeRatio = -1;
    _hudDirty.fogRatio = -1;
    _hudDirty.fogElapsed = null;
    _hudDirty.sipRatio = -1;
    _hudDirty.sipElapsed = null;
    _hudDirty.sipRunning = null;
    _hudDirty.hpKey = '';
    _hudDirty.healKey = '';
  }

  function startBattleLoop() {
    stopBattleLoop();
    resetHudDirtyCache();
    state.lastFrameTs = performance.now();
    let lastRenderTs = 0;

    const step = (ts) => {
      if (!state.session || state.session.status !== 'running') return;

      const minInterval = getTargetFrameIntervalMs();
      if (minInterval > 0 && lastRenderTs > 0 && (ts - lastRenderTs) < minInterval) {
        state.rafId = requestAnimationFrame(step);
        return;
      }
      lastRenderTs = ts;

      // 始终按真实墙钟间隔推进逻辑时钟，确保 30/60/不限帧率下倒计时完全一致
      const dt = Math.min(250, Math.max(0, ts - state.lastFrameTs));
      state.lastFrameTs = ts;

      // PRTS 新手教学讲解期间自动冻结倒计时，避免博士阅读说明时扣时
      if (Tutorial && Tutorial.isBattlePaused()) {
        state.rafId = requestAnimationFrame(step);
        return;
      }

      const ev = state.session.tick(dt);
      if (!document.hidden) {
        updateTimerAndDynamicBars();
      }

      if (ev.fogTriggered) applyFogObscuration('fog');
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
    const dom = getBattleDom();

    const isReview = Boolean(s.isReviewMode);
    if (dom.battleScreen) {
      dom.battleScreen.setAttribute('data-review-mode', isReview ? 'true' : 'false');
      dom.battleScreen.setAttribute('data-hp-danger', (!isReview && s.hp <= 1) ? 'true' : 'false');
      dom.battleScreen.setAttribute('data-combo-hot', s.combo >= 3 ? 'true' : 'false');
    }
    if (dom.abortLabel) {
      dom.abortLabel.textContent = isReview ? '结束复习' : '撤离';
    }
    if (dom.hpModule) dom.hpModule.hidden = isReview;
    if (dom.reviewModule) dom.reviewModule.hidden = !isReview;
    if (dom.timerBox) {
      dom.timerBox.classList.toggle('is-review-untimed', isReview);
      const tLabel = dom.timerBox.querySelector('.timer-label');
      if (tLabel) tLabel.textContent = isReview ? 'REVIEW' : 'TIME';
    }
    if (dom.skipBtn) {
      dom.skipBtn.hidden = Boolean(state.isTutorialBattle);
      dom.skipBtn.disabled = Boolean(s.awaitingAdvance || s.isInputFrozen() || s.status !== 'running');
    }

    if (!isReview) {
      const hpKey = `${s.hp}/${s.maxHp}`;
      if (_hudDirty.hpKey !== hpKey) {
        _hudDirty.hpKey = hpKey;
        if (dom.hpText) dom.hpText.textContent = hpKey;
        if (dom.hpBlocks) {
          const hpBlocks = [];
          for (let i = 0; i < s.maxHp; i++) {
            const alive = i < s.hp;
            const lowCls = (alive && s.hp === 1) ? 'is-low' : '';
            hpBlocks.push(`<span class="hp-block ${alive ? lowCls : 'is-lost'}" aria-hidden="true"></span>`);
          }
          dom.hpBlocks.innerHTML = hpBlocks.join('');
        }
      }
    }

    const showHeal = Boolean(s.has('pro_allin') && s.hp < s.maxHp);
    const healKey = showHeal ? `1:${s.allInHealStreak}` : '0';
    if (_hudDirty.healKey !== healKey && dom.healEl) {
      _hudDirty.healKey = healKey;
      if (showHeal) {
        dom.healEl.hidden = false;
        let pips = '<span>回血</span>';
        for (let i = 0; i < Engine.ALLIN_HEAL_STREAK; i++) {
          pips += `<span class="allin-pip ${i < s.allInHealStreak ? 'is-lit' : ''}"></span>`;
        }
        dom.healEl.innerHTML = pips;
      } else {
        dom.healEl.hidden = true;
      }
    }

    const total = s.queue.length;
    const curNum = Math.min(s.currentIndex + 1, total);

    if (s.isProgressHidden()) {
      dom.progText.textContent = '进度已隐藏';
      dom.progText.className = 'hud-progress-text is-classified';
      dom.progTrack.classList.add('is-classified');
      dom.progTrack.removeAttribute('aria-valuenow');
    } else {
      dom.progText.textContent = `${curNum} / ${total}`;
      dom.progText.className = s.has('pro_allin') ? 'hud-progress-text is-final tabular' : 'hud-progress-text tabular';
      dom.progTrack.classList.remove('is-classified');
      const pct = Math.round((s.currentIndex / Math.max(1, total)) * 100);
      dom.progFill.style.inlineSize = `${pct}%`;
      dom.progTrack.setAttribute('aria-valuenow', String(pct));
    }

    const comboEl = dom.comboEl;
    if (comboEl) {
      const prevCombo = Number(comboEl.getAttribute('data-combo') || '0');
      comboEl.textContent = `×${s.combo}`;
      comboEl.setAttribute('data-combo', String(s.combo));
      comboEl.classList.toggle('is-hot', s.combo >= 3);
      if (s.combo > prevCombo && s.combo > 0 && state.settings.graphicsQuality !== 'low') {
        comboEl.classList.remove('is-pop');
        void comboEl.offsetWidth;
        comboEl.classList.add('is-pop');
      }
    }
  }

  function updateTimerAndDynamicBars() {
    const s = state.session;
    if (!s) return;
    const dom = getBattleDom();

    // 1. 仅在 0.1s 显示文本发生变化时写入 DOM，避免每帧无意义重排重绘
    if (s.isReviewMode) {
      const nextTimerText = '不限时';
      if (nextTimerText !== _hudDirty.timerText) {
        _hudDirty.timerText = nextTimerText;
        if (dom.timerVal) dom.timerVal.textContent = nextTimerText;
      }
      if (_hudDirty.timerState !== 'review' && dom.timerBox) {
        _hudDirty.timerState = 'review';
        dom.timerBox.classList.remove('is-danger', 'is-warn');
      }
    } else {
      const nextTimerText = formatTimer(s.remainingMs);
      if (nextTimerText !== _hudDirty.timerText) {
        _hudDirty.timerText = nextTimerText;
        if (dom.timerVal) dom.timerVal.textContent = nextTimerText;
      }

      const secLeft = Math.ceil(s.remainingMs / 1000);
      const nextTimerState = secLeft <= 20 ? 'danger' : (secLeft <= 60 ? 'warn' : 'normal');
      if (nextTimerState !== _hudDirty.timerState && dom.timerBox) {
        _hudDirty.timerState = nextTimerState;
        dom.timerBox.classList.toggle('is-danger', nextTimerState === 'danger');
        dom.timerBox.classList.toggle('is-warn', nextTimerState === 'warn');
      }

      if (secLeft <= 10 && secLeft > 0 && secLeft !== state.lastWarnSecond) {
        state.lastWarnSecond = secLeft;
        Audio.playTimerTick(secLeft);
      }
    }

    const q = s.getCurrentQuestion();
    const elapsed = s.getQuestionElapsedMs();
    const isMcq = Boolean(q && (q.type === 'word_mcq' || q.type === 'word_mcq_rev'));
    const hasFog = isMcq && s.has('sig_fog');
    const hasSiphon = s.has('pro_siphon');

    // 2. 使用 GPU 合成层 transform: scaleX(...) 驱动实时进度条，零触发布局重排
    if (hasFog || hasSiphon) {
      if (hasFog && hasSiphon) {
        const fogRatio = Math.min(1, Math.max(0, elapsed / Engine.FOG_DURATION_MS));
        const siphonTailMs = Math.max(1, Engine.SIPHON_WINDOW_MS - Engine.FOG_DURATION_MS);
        const sipRatio = elapsed <= Engine.FOG_DURATION_MS
          ? 0
          : Math.min(1, Math.max(0, (elapsed - Engine.FOG_DURATION_MS) / siphonTailMs));

        const qFog = Math.round(fogRatio * 400) / 400;
        if (qFog !== _hudDirty.fogRatio && dom.fogFill) {
          _hudDirty.fogRatio = qFog;
          dom.fogFill.style.transform = `scaleX(${qFog})`;
        }
        const fogElapsed = elapsed >= Engine.FOG_DURATION_MS;
        if (fogElapsed !== _hudDirty.fogElapsed && dom.fogSeg) {
          _hudDirty.fogElapsed = fogElapsed;
          dom.fogSeg.classList.toggle('is-elapsed', fogElapsed);
          dom.fogSeg.classList.toggle('is-running', !fogElapsed);
        }

        const qSip = Math.round(sipRatio * 400) / 400;
        if (qSip !== _hudDirty.sipRatio && dom.sipFill) {
          _hudDirty.sipRatio = qSip;
          dom.sipFill.style.transform = `scaleX(${qSip})`;
        }
        const sipElapsed = elapsed >= Engine.SIPHON_WINDOW_MS;
        const sipRunning = fogElapsed && !sipElapsed;
        if ((sipElapsed !== _hudDirty.sipElapsed || sipRunning !== _hudDirty.sipRunning) && dom.sipSeg) {
          _hudDirty.sipElapsed = sipElapsed;
          _hudDirty.sipRunning = sipRunning;
          dom.sipSeg.classList.toggle('is-elapsed', sipElapsed);
          dom.sipSeg.classList.toggle('is-running', sipRunning);
        }
      } else if (hasFog) {
        const fogRatio = Math.min(1, Math.max(0, elapsed / Engine.FOG_DURATION_MS));
        const qFog = Math.round(fogRatio * 400) / 400;
        if (qFog !== _hudDirty.fogRatio && dom.fogFill) {
          _hudDirty.fogRatio = qFog;
          dom.fogFill.style.transform = `scaleX(${qFog})`;
        }
        const fogElapsed = elapsed >= Engine.FOG_DURATION_MS;
        if (fogElapsed !== _hudDirty.fogElapsed && dom.fogSeg) {
          _hudDirty.fogElapsed = fogElapsed;
          dom.fogSeg.classList.toggle('is-elapsed', fogElapsed);
          dom.fogSeg.classList.toggle('is-running', !fogElapsed);
        }
      } else if (hasSiphon) {
        const sipRatio = Math.min(1, Math.max(0, elapsed / Engine.SIPHON_WINDOW_MS));
        const qSip = Math.round(sipRatio * 400) / 400;
        if (qSip !== _hudDirty.sipRatio && dom.sipFill) {
          _hudDirty.sipRatio = qSip;
          dom.sipFill.style.transform = `scaleX(${qSip})`;
        }
        const sipElapsed = elapsed >= Engine.SIPHON_WINDOW_MS;
        if (sipElapsed !== _hudDirty.sipElapsed && dom.sipSeg) {
          _hudDirty.sipElapsed = sipElapsed;
          dom.sipSeg.classList.toggle('is-elapsed', sipElapsed);
          dom.sipSeg.classList.toggle('is-running', !sipElapsed);
        }
      }
    }

    if (hasSiphon && dom.siphonChip) {
      const rem = Engine.SIPHON_WINDOW_MS - elapsed;
      const expired = rem <= 0;
      const nextText = expired
        ? '虹吸已过'
        : `虹吸 +${Engine.SIPHON_BONUS_SEC}s · ${(rem / 1000).toFixed(1)}s`;
      if (expired !== _hudDirty.siphonExpired) {
        _hudDirty.siphonExpired = expired;
        dom.siphonChip.classList.toggle('is-expired', expired);
      }
      if (nextText !== _hudDirty.siphonText) {
        _hudDirty.siphonText = nextText;
        dom.siphonChip.textContent = nextText;
      }
    }

    if (s.freezeRemainingMs > 0) {
      updateFreezeOverlay();
    }
  }

  function updateFreezeOverlay() {
    const s = state.session;
    const dom = getBattleDom();
    const ov = dom.freezeOv;
    const stage = dom.freezeStage;
    if (!s || !ov) return;
    if (s.freezeRemainingMs <= 0) {
      if (_hudDirty.freezeActive !== false) {
        _hudDirty.freezeActive = false;
        ov.classList.remove('is-active');
        if (stage) stage.classList.remove('is-frozen');
      }
      return;
    }
    if (_hudDirty.freezeActive !== true) {
      _hudDirty.freezeActive = true;
      ov.classList.add('is-active');
      if (stage) stage.classList.add('is-frozen');
      if (dom.freezeTitle) dom.freezeTitle.textContent = '环境：冻结';
    }
    const nextFreezeText = `${(s.freezeRemainingMs / 1000).toFixed(1)}s`;
    if (nextFreezeText !== _hudDirty.freezeText && dom.freezeCountdown) {
      _hudDirty.freezeText = nextFreezeText;
      dom.freezeCountdown.textContent = nextFreezeText;
    }
    const ratio = Math.round(Math.max(0, Math.min(1, s.freezeRemainingMs / Engine.FREEZE_DURATION_MS)) * 400) / 400;
    if (ratio !== _hudDirty.freezeRatio && dom.freezeBarFill) {
      _hudDirty.freezeRatio = ratio;
      dom.freezeBarFill.style.transform = `scaleX(${ratio})`;
    }
  }

  function resetPromptFog() {
    const panel = $('prompt-panel');
    if (!panel) return;
    panel.classList.remove('is-fogged', 'is-fog-progressive');
    panel.style.removeProperty('--fog-blur');
    panel.style.removeProperty('--fog-opacity');
  }

  function updatePromptFogProgress(progress) {
    const panel = $('prompt-panel');
    if (!panel) return;
    const clamped = Math.min(1, Math.max(0, progress));
    const eased = clamped * clamped * (0.35 + 0.65 * clamped);
    const blurPx = (eased * 20).toFixed(2);
    const opacity = (1 - eased * 0.86).toFixed(3);
    panel.classList.add('is-fog-progressive');
    panel.style.setProperty('--fog-blur', `${blurPx}px`);
    panel.style.setProperty('--fog-opacity', opacity);
  }

  function applyFogObscuration(mode = 'fog') {
    const panel = $('prompt-panel');
    if (panel) {
      panel.classList.remove('is-fog-progressive');
      panel.style.removeProperty('--fog-blur');
      panel.style.removeProperty('--fog-opacity');
      panel.classList.add('is-fogged');
    }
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

  function triggerSiphonPop(deltaSec = Engine.SIPHON_BONUS_SEC) {
    const box = $('hud-timer-box');
    const pop = $('hud-siphon-float');
    const isPenalty = deltaSec < 0;
    if (box) {
      box.classList.remove('is-siphon', 'is-siphon-penalty');
      void box.offsetWidth;
      box.classList.add(isPenalty ? 'is-siphon-penalty' : 'is-siphon');
      setTimeout(() => box.classList.remove('is-siphon', 'is-siphon-penalty'), 520);
    }
    if (pop) {
      pop.textContent = isPenalty ? `${deltaSec}.0s` : `+${deltaSec}.0s`;
      pop.classList.toggle('is-penalty', isPenalty);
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
    } else if (q.type === 'context_mcq') {
      tag.textContent = '语境选义';
      tag.className = 'q-type-tag is-context';
    } else if (q.type === 'exam') {
      tag.textContent = '考研真题';
      tag.className = 'q-type-tag is-exam';
    } else if (q.type === 'phrase') {
      tag.textContent = '词组拼装';
      tag.className = 'q-type-tag is-phrase';
    } else if (q.type === 'phrase_spell') {
      tag.textContent = '词组默写';
      tag.className = 'q-type-tag is-phrase-spell';
    } else {
      tag.textContent = '单词默写';
      tag.className = 'q-type-tag is-spell';
    }

    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    state.mcqCursorIdx = -1;
    state.mcqPendingIdx = -1;
    state.phraseChipCursorIdx = -1;
    _hudDirty.fogRatio = -1;
    _hudDirty.fogElapsed = null;
    _hudDirty.sipRatio = -1;
    _hudDirty.sipElapsed = null;
    _hudDirty.sipRunning = null;
    _hudDirty.siphonText = '';
    _hudDirty.siphonExpired = null;

    const kbdChip = $('q-kbd-chip');
    if (kbdChip) {
      kbdChip.hidden = !state.settings.fullKeyboardMode;
    }

    const siphonChip = $('q-siphon-chip');
    siphonChip.hidden = !s.has('pro_siphon');
    if (s.has('pro_siphon')) {
      siphonChip.classList.remove('is-expired');
      siphonChip.textContent = `虹吸 +${Engine.SIPHON_BONUS_SEC}s · ${(Engine.SIPHON_WINDOW_MS / 1000).toFixed(1)}s`;
    }

    const attemptChip = $('q-attempt-chip');
    if (q.type === 'phrase' || q.type === 'spell' || q.type === 'phrase_spell') {
      updateAttemptChip();
    } else if (attemptChip) {
      attemptChip.hidden = true;
    }

    resetPromptFog();
    const promptPanel = $('prompt-panel');
    const promptMainEl = $('prompt-main');
    const promptSubEl = $('prompt-sub');
    const isSpellLike = q.type === 'spell' || q.type === 'phrase_spell';
    const isSentenceLike = q.type === 'context_mcq' || q.type === 'exam';
    if (promptPanel) {
      promptPanel.classList.toggle('is-spell-prompt', isSpellLike);
      promptPanel.classList.toggle('is-sentence-prompt', isSentenceLike);
      promptPanel.classList.toggle('is-long-prompt', (isSpellLike && String(q.prompt || '').length > 26) || (isSentenceLike && String(q.prompt || '').length > 90));
    }

    if (q.type === 'spell') {
      const senseSegments = String(q.prompt || '')
        .split('；')
        .map(seg => seg.trim())
        .filter(Boolean);
      if (senseSegments.length > 1) {
        promptMainEl.innerHTML = `<div class="spell-sense-list">${senseSegments.map(seg => {
          const m = seg.match(/^([a-zA-Z&./]+)\s+(.+)$/);
          if (m) {
            return `<span class="spell-sense-item"><span class="spell-pos-tag">${escapeHtml(m[1])}</span><span class="spell-sense-text">${escapeHtml(m[2])}</span></span>`;
          }
          return `<span class="spell-sense-item"><span class="spell-sense-text">${escapeHtml(seg)}</span></span>`;
        }).join('')}</div>`;
      } else {
        const singleSeg = senseSegments[0] || String(q.prompt || '---');
        const m = singleSeg.match(/^([a-zA-Z&./]+)\s+(.+)$/);
        if (m) {
          promptMainEl.innerHTML = `<div class="spell-sense-list is-single"><span class="spell-sense-item"><span class="spell-pos-tag">${escapeHtml(m[1])}</span><span class="spell-sense-text">${escapeHtml(m[2])}</span></span></div>`;
        } else {
          promptMainEl.textContent = singleSeg;
        }
      }
      promptSubEl.innerHTML = '';
    } else if (q.type === 'context_mcq') {
      const sentence = String(q.prompt || '');
      const targetToken = String(q.highlightWord || q.word || '').trim();
      if (targetToken) {
        const escTok = targetToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(\\b${escTok}\\b)`, 'i');
        const parts = sentence.split(re);
        if (parts.length >= 3) {
          promptMainEl.innerHTML = parts.map((part, i) => (
            i % 2 === 1
              ? `<mark class="ctx-highlight-word">${escapeHtml(part)}</mark>`
              : escapeHtml(part)
          )).join('');
        } else {
          promptMainEl.textContent = sentence;
        }
      } else {
        promptMainEl.textContent = sentence;
      }
      promptSubEl.innerHTML = `<span class="ctx-target-chip">选出 <strong>${escapeHtml(q.word)}</strong>${q.phone ? ` <span class="ctx-target-phone">${escapeHtml(q.phone)}</span>` : ''} 在语境中的正确释义</span>`;
    } else if (q.type === 'exam') {
      const rawQ = String(q.prompt || '');
      const parts = rawQ.split(/(_{2,})/);
      promptMainEl.innerHTML = parts.map(part => (
        /^_{2,}$/.test(part)
          ? '<span class="exam-blank" aria-label="填空处">____</span>'
          : escapeHtml(part)
      )).join('');
      promptSubEl.textContent = '';
    } else {
      promptMainEl.textContent = q.prompt;
      if (q.type === 'word_mcq' && q.promptSub) {
        promptSubEl.textContent = q.promptSub;
      } else if (q.type === 'word_mcq_rev' && q.isPromptNonPrimary) {
        promptSubEl.innerHTML = '<span class="prompt-nonprimary-badge">僻义</span>';
      } else {
        promptSubEl.textContent = '';
      }
    }

    const isMcq = q.type === 'word_mcq' || q.type === 'word_mcq_rev' || q.type === 'context_mcq' || q.type === 'exam';
    const hasFog = (q.type === 'word_mcq' || q.type === 'word_mcq_rev') && s.has('sig_fog');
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
      if (fogFill) fogFill.style.transform = 'scaleX(0)';
      if (sipFill) sipFill.style.transform = 'scaleX(0)';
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
    if (grid && !isLowMotionOrLowQuality()) {
      grid.classList.remove('is-question-enter');
      void grid.offsetWidth;
      grid.classList.add('is-question-enter');
    }

    if (state.isTutorialBattle && Tutorial) {
      Tutorial.onBattleQuestionRendered(q, s.currentIndex, s.queue.length);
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

  /* ---- 1. 选择题（单词选义 / 逆转选词 / 语境选义 / 考研真题） ---- */
  function renderMcqBody(container, q) {
    const keyLabels = ['A', 'B', 'C', 'D', 'E', 'F'];
    const isRev = q.type === 'word_mcq_rev';
    const isExam = q.type === 'exam';
    const isSix = q.options.length > 4;
    const isFullKbd = Boolean(state.settings.fullKeyboardMode);
    const needDoubleConfirm = Boolean(state.settings.mcqDoubleConfirm);
    container.innerHTML = `
      <div class="mcq-grid ${isSix ? 'is-six' : ''} ${isExam ? 'is-exam-grid' : ''} ${needDoubleConfirm ? 'is-double-confirm' : ''}" role="group" aria-label="选择题选项">
        ${q.options.map((opt, idx) => {
          const showNonPrimary = q.type === 'word_mcq' && Boolean(opt.isNonPrimary);
          const isPending = needDoubleConfirm && state.mcqPendingIdx === idx;
          const optText = (isRev || isExam) ? opt.word : opt.meaning;
          return `
          <button type="button" class="mcq-option ${state.mcqCursorIdx === idx ? 'is-kbd-focus' : ''} ${isPending ? 'is-pending-confirm' : ''} ${showNonPrimary ? 'is-nonprimary' : ''}" data-opt-idx="${idx}" ${needDoubleConfirm ? `aria-pressed="${isPending ? 'true' : 'false'}"` : ''}>
            <span class="mcq-option-face">
              <span class="mcq-key">${keyLabels[idx] || (idx + 1)}${isFullKbd ? `<small class="mcq-num-hint">${idx + 1}</small>` : ''}</span>
              <span class="mcq-text-col">
                <div class="mcq-text-row">
                  <span class="mcq-text">${escapeHtml(optText)}</span>
                  ${showNonPrimary ? '<span class="mcq-nonprimary-badge">僻义</span>' : ''}
                </div>
                <div class="mcq-reveal-sub" hidden></div>
              </span>
              ${needDoubleConfirm ? '<span class="mcq-confirm-tag" aria-hidden="true">再点确认</span>' : ''}
            </span>
          </button>
        `;
        }).join('')}
      </div>
    `;
  }

  function setMcqPendingConfirm(nextIdx) {
    state.mcqPendingIdx = nextIdx;
    const btns = document.querySelectorAll('#question-body .mcq-option');
    btns.forEach((b, i) => {
      const armed = nextIdx >= 0 && i === nextIdx;
      b.classList.toggle('is-pending-confirm', armed);
      if (state.settings.mcqDoubleConfirm) {
        b.setAttribute('aria-pressed', armed ? 'true' : 'false');
      }
    });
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
    if (!s || s.status !== 'running' || s.awaitingAdvance || s.isInputFrozen()) return;
    const q = s.getCurrentQuestion();
    const isChoiceQ = Boolean(q && (q.type === 'word_mcq' || q.type === 'word_mcq_rev' || q.type === 'context_mcq' || q.type === 'exam'));
    if (!isChoiceQ) return;
    if (idx < 0 || idx >= q.options.length) return;

    // 选择题二次确认（双击选项）：首次点击预选中，再次点击同一选项才正式提交
    if (state.settings.mcqDoubleConfirm) {
      if (state.mcqPendingIdx !== idx) {
        Audio.playKeyTap();
        setMcqPendingConfirm(idx);
        state.mcqCursorIdx = idx;
        announce('已预选该选项，再次点击确认提交');
        return;
      }
    }

    setMcqPendingConfirm(-1);
    const res = s.submitMcq(idx);
    if (res.ignored) return;

    resetPromptFog();

    const btns = document.querySelectorAll('#question-body .mcq-option');
    const isRev = q.type === 'word_mcq_rev';
    const isContext = q.type === 'context_mcq';
    const isExam = q.type === 'exam';
    btns.forEach((btn, i) => {
      btn.disabled = true;
      const opt = q.options[i];
      const sub = btn.querySelector('.mcq-reveal-sub');
      if (sub && opt) {
        if (isExam) {
          if (i === res.correctIndex && q.coreWord) {
            sub.hidden = false;
            sub.textContent = `核心词：${q.coreWord}${q.examTranslation ? ` · ${q.examTranslation}` : ''}`;
          }
        } else if (isContext) {
          sub.hidden = false;
          sub.textContent = opt.isSameWordSense
            ? (opt.isCorrect ? `${opt.word} · 当前语境释义` : `${opt.word} · 同词他义`)
            : `${opt.word}${opt.phone ? ' ' + opt.phone : ''}`;
        } else {
          sub.hidden = false;
          sub.textContent = isRev ? opt.fullMeaning : `${opt.word}${opt.phone ? ' ' + opt.phone : ''}`;
        }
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
      if (res.siphonTriggered) extras.push(`虹吸 +${Engine.SIPHON_BONUS_SEC}s`);
      if (res.healed) extras.push('回血 +1 HP');
      const okHead = isExam
        ? `✓ ${q.examAnswerText || q.word}`
        : (isContext ? `✓ ${q.word} · ${q.meaning}` : `✓ ${q.word}`);
      showBattleFeedback('ok', okHead, extras.join(' · ') || `×${s.combo}`);
      updateBattleHud();
      scheduleNextQuestion(isExam ? 720 : 520);
      return;
    }

    Audio.playWrong();
    if (!s.isReviewMode) triggerShellFlash('is-damage-flash');
    if (res.siphonPenaltySec > 0) {
      triggerSiphonPop(-res.siphonPenaltySec);
    }
    updateBattleHud();

    const penaltySuffix = res.siphonPenaltySec > 0 ? ` · -${res.siphonPenaltySec}s` : '';
    const hpTag = s.isReviewMode ? '复习模式不扣血' : `-1 HP${penaltySuffix}`;
    const ansSummary = isExam
      ? `${q.examAnswerText || q.word}${q.examTranslation ? `（${q.examTranslation}）` : ''}`
      : (isContext ? `${q.word}：${q.meaning}${q.sentenceZh ? `（${q.sentenceZh}）` : ''}` : `${q.word}（${q.fullMeaning}）`);

    if (res.defeated) {
      const defeatTag = res.endReason === 'timeout' ? '时间耗尽' : '你死了';
      showBattleFeedback('err', `✗ ${defeatTag} · ${ansSummary}`, hpTag);
      setTimeout(() => finishBattle(), 750);
      return;
    }

    if (res.chaseAdded) {
      Audio.playChaseAlert();
    }

    if (res.freezeMs > 0) {
      const chaseNote = res.chaseAdded ? ` · ⚠ 已追加追击题` : '';
      showBattleFeedback('err', `正确：${ansSummary}${chaseNote}`, hpTag);
      updateFreezeOverlay();
      return;
    }

    if (res.chaseAdded) {
      const chaseMsg = res.chaseAdded.type === 'spell'
        ? `⚠ 触发追击铭刻 (+1 默写) · 正确：${ansSummary}`
        : (isExam || isContext
          ? `⚠ 触发核心词追击 (+1 单词选择) · 正确：${ansSummary}`
          : `⚠ 触发错义反噬 (+1 选择) · 正确：${ansSummary}`);
      showBattleFeedback('err', chaseMsg, hpTag);
      updateBattleHud();
      scheduleNextQuestion(isExam || isContext ? 1350 : 1100);
      return;
    }

    showBattleFeedback('err', `✗ 正确：${ansSummary}`, hpTag);
    scheduleNextQuestion(s.isReviewMode ? 1200 : (isExam || isContext ? 1250 : 900));
  }

  /**
   * 跳过本题：直接视为答错（适用于所有题型）
   */
  function handleSkipQuestion() {
    if (state.isTutorialBattle) return;
    const s = state.session;
    if (!s || s.status !== 'running' || s.awaitingAdvance || s.isInputFrozen()) return;
    const q = s.getCurrentQuestion();
    if (!q) return;

    if (state.phraseAutoSubmitTimer) {
      clearTimeout(state.phraseAutoSubmitTimer);
      state.phraseAutoSubmitTimer = null;
    }
    setMcqPendingConfirm(-1);

    const res = s.skipCurrentQuestion();
    if (res.ignored) return;

    resetPromptFog();

    const isMcq = q.type === 'word_mcq' || q.type === 'word_mcq_rev' || q.type === 'context_mcq' || q.type === 'exam';
    if (isMcq) {
      const btns = document.querySelectorAll('#question-body .mcq-option');
      const isRev = q.type === 'word_mcq_rev';
      const isContext = q.type === 'context_mcq';
      const isExam = q.type === 'exam';
      btns.forEach((btn, i) => {
        btn.disabled = true;
        const opt = q.options[i];
        const sub = btn.querySelector('.mcq-reveal-sub');
        if (sub && opt) {
          if (isExam) {
            if (i === res.correctIndex && q.coreWord) {
              sub.hidden = false;
              sub.textContent = `核心词：${q.coreWord}${q.examTranslation ? ` · ${q.examTranslation}` : ''}`;
            }
          } else if (isContext) {
            sub.hidden = false;
            sub.textContent = opt.isSameWordSense
              ? (opt.isCorrect ? `${opt.word} · 当前语境释义` : `${opt.word} · 同词他义`)
              : `${opt.word}${opt.phone ? ' ' + opt.phone : ''}`;
          } else {
            sub.hidden = false;
            sub.textContent = isRev ? opt.fullMeaning : `${opt.word}${opt.phone ? ' ' + opt.phone : ''}`;
          }
        }
        if (i === res.correctIndex) btn.classList.add('is-correct');
      });
    } else if (q.type === 'phrase') {
      paintPhraseUI(true, false);
    } else {
      const submitBtn = $('btn-spell-submit');
      if (submitBtn) submitBtn.disabled = true;
    }

    Audio.playWrong();
    if (!s.isReviewMode) triggerShellFlash('is-damage-flash');
    if (res.siphonPenaltySec > 0) {
      triggerSiphonPop(-res.siphonPenaltySec);
    }
    updateBattleHud();

    const penaltySuffix = res.siphonPenaltySec > 0 ? ` · -${res.siphonPenaltySec}s` : '';
    const hpSub = s.isReviewMode ? '已跳过' : (res.hpDelta < 0 ? `已跳过 · -1 HP${penaltySuffix}` : `已跳过${penaltySuffix}`);

    if (res.defeated) {
      const defeatTag = res.endReason === 'timeout' ? '时间耗尽' : '你死了';
      showBattleFeedback('err', `✗ ${defeatTag} · 正确：${q.word}（${q.fullMeaning}）`, hpSub);
      setTimeout(() => finishBattle(), 750);
      return;
    }

    if (res.freezeMs > 0) {
      showBattleFeedback('err', `✗ 跳过冻结 3s · 正确：${q.word}（${q.fullMeaning}）`, hpSub);
      updateFreezeOverlay();
      return;
    }

    if (res.chaseAdded) {
      Audio.playChaseAlert();
      const chaseMsg = res.chaseAdded.type === 'spell'
        ? `⚠ 跳过触发追击铭刻 (+1 默写) · 正确：${q.word}`
        : `⚠ 跳过触发错义反噬 (+1 选择) · 正确：${q.word}`;
      showBattleFeedback('err', chaseMsg, hpSub);
      updateBattleHud();
      scheduleNextQuestion(1100);
      return;
    }

    showBattleFeedback('err', `✗ 已跳过 · 正确：${q.word}${q.fullMeaning ? `（${q.fullMeaning}）` : ''}`, hpSub);
    scheduleNextQuestion(s.isReviewMode ? 1200 : 950);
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
          <button type="button" id="btn-phrase-clear" class="clear-circle-btn phrase-clear-btn">
            <svg class="ui-icon clear-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
              <path d="M3 3v5h5"/>
            </svg>
            <span class="clear-btn-label">清空</span>
          </button>
          <button type="button" id="btn-phrase-submit" class="tac-deploy-btn phrase-submit-btn" ${state.settings.phraseAutoSubmit ? 'hidden' : ''}>
            <span class="tac-deploy-main">提交</span>
            <svg class="tac-submit-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 10h11M11 5l5 5-5 5"/>
            </svg>
          </button>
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
            <span class="phrase-chip-face">
              ${isFullKbd ? `<span class="chip-kbd-key tabular" aria-hidden="true">${idx + 1}</span>` : ''}
              <span class="chip-word-text">${escapeHtml(c.text)}</span>
            </span>
          </button>
        `;
      }).join('');
    }

    const submitBtn = $('btn-phrase-submit');
    if (submitBtn) {
      const autoSubmit = Boolean(state.settings.phraseAutoSubmit);
      submitBtn.hidden = autoSubmit;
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
    if (s.triggerFlashObscuration()) {
      applyFogObscuration('flash');
    }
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

  /* ---- 3. 单词默写 & 词组默写（支持未启用落子无悔时任意位置点击/方向键修改） ---- */
  function syncSpellValueFromChars() {
    state.spellValue = Array.isArray(state.spellChars) ? state.spellChars.join('') : '';
    return state.spellValue;
  }

  function getSpellFilledCount() {
    if (!Array.isArray(state.spellChars)) return 0;
    let cnt = 0;
    for (let i = 0; i < state.spellChars.length; i++) {
      if (state.spellChars[i]) cnt++;
    }
    return cnt;
  }

  function getSpellPayloadForSubmit() {
    if (!Array.isArray(state.spellChars) || state.spellChars.length === 0) return '';
    if (state.spellChars.every(Boolean)) {
      return state.spellChars.join('');
    }
    // 存在中间空位时用占位符保持槽位对齐，既避免误匹配短词也便于战报展示
    let lastNonEmpty = -1;
    for (let i = state.spellChars.length - 1; i >= 0; i--) {
      if (state.spellChars[i]) {
        lastNonEmpty = i;
        break;
      }
    }
    if (lastNonEmpty < 0) return '';
    return state.spellChars.slice(0, lastNonEmpty + 1).map(c => c || '_').join('');
  }

  function setSpellCursor(nextIdx, playSound = false) {
    const s = state.session;
    if (!s || s.has('sen_noback') || s.isInputFrozen() || s.awaitingAdvance) return;
    const maxPos = Math.max(0, state.spellTargetLen);
    const clamped = Math.max(0, Math.min(maxPos, Number(nextIdx) || 0));
    if (clamped !== state.spellCursor) {
      state.spellCursor = clamped;
      if (playSound) Audio.playKeyTap();
    }
    paintSpellDisplay();
    const hiddenInput = $('spell-hidden-input');
    if (hiddenInput && !Bridge.isMobileDevice()) {
      hiddenInput.focus({ preventScroll: true });
    }
  }

  function renderSpellBody(container, q) {
    const s = state.session;
    const targetLen = q.type === 'phrase_spell' ? (q.totalLetters || 0) : String(q.word || '').length;
    state.spellTargetLen = targetLen;
    state.spellChars = new Array(targetLen).fill('');
    state.spellCursor = 0;
    state.spellValue = '';
    const noBack = s.has('sen_noback');
    const isPhraseSpell = q.type === 'phrase_spell';
    const backTitle = noBack
      ? (isPhraseSpell ? '落子无悔：按下退格将清空当前词块' : '落子无悔：按下退格将直接清空')
      : '退格';

    const kbHtml = QWERTY_ROWS.map(row => `
      <div class="kb-row">
        ${row.map(key => {
          if (key === 'CLEAR') {
            return `<button type="button" class="kb-key is-wide is-clear" data-kb-key="CLEAR">清空</button>`;
          }
          if (key === 'BACK') {
            return `<button type="button" class="kb-key is-wide ${noBack ? 'is-noback-clear' : ''}" data-kb-key="BACK" aria-label="${backTitle}" title="${backTitle}">⌫</button>`;
          }
          return `<button type="button" class="kb-key" data-kb-key="${key}">${key.toUpperCase()}</button>`;
        }).join('')}
      </div>
    `).join('');

    const isMob = Bridge.isMobileDevice();

    container.innerHTML = `
      <form id="spell-form" class="spell-arena ${isPhraseSpell ? 'is-phrase-spell' : ''}" novalidate>
        <label for="spell-hidden-input" class="visually-hidden">${isPhraseSpell ? '输入英文词组拼写' : '输入英文单词拼写'}</label>
        <input
          id="spell-hidden-input"
          class="spell-hidden-input"
          type="${isMob ? 'text' : 'password'}"
          lang="en"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          inputmode="${isMob ? 'none' : 'latin'}"
          data-form-type="other"
          data-lpignore="true"
          data-1p-ignore="true"
          data-bwignore="true"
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

    if (isMob) {
      // 手机端完全交给内置战术软键盘，避免唤起系统竖屏输入法导致强制横屏视口错位
      hiddenInput.readOnly = true;
      hiddenInput.tabIndex = -1;
    }

    const commitSpellText = (rawText) => {
      if (!state.session || state.session.isInputFrozen() || state.session.awaitingAdvance) return;
      const filtered = String(rawText || '').replace(/[^a-zA-Z'-]/g, '').toLowerCase();
      if (filtered) {
        for (const ch of filtered) appendSpellChar(ch);
      }
    };

    hiddenInput.addEventListener('keydown', (event) => {
      const isBack = event.key === 'Backspace' || event.code === 'Backspace';
      if (isBack && (event.ctrlKey || event.metaKey || event.shiftKey)) {
        event.preventDefault();
        hiddenInput.value = '';
        clearSpellInput();
        return;
      }

      if (event.key === 'Enter' || event.code === 'Enter') {
        event.preventDefault();
        form.requestSubmit();
        return;
      }

      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        handleSpellBackspace(event.key === 'Delete');
        return;
      }
      if (!noBack && event.key === 'ArrowLeft') {
        event.preventDefault();
        setSpellCursor(state.spellCursor - 1);
        return;
      }
      if (!noBack && event.key === 'ArrowRight') {
        event.preventDefault();
        setSpellCursor(state.spellCursor + 1);
        return;
      }
      if (!noBack && event.key === 'Home') {
        event.preventDefault();
        setSpellCursor(0);
        return;
      }
      if (!noBack && event.key === 'End') {
        event.preventDefault();
        setSpellCursor(state.spellTargetLen);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        clearSpellInput();
        return;
      }
      if (isPhraseSpell && event.key === ' ') {
        event.preventDefault();
      }
    });

    hiddenInput.addEventListener('input', () => {
      if (!state.session || state.session.isInputFrozen() || state.session.awaitingAdvance) {
        hiddenInput.value = '';
        return;
      }
      const raw = hiddenInput.value;
      hiddenInput.value = '';
      commitSpellText(raw);
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSpellSubmit();
    });

    $('spell-visual-box').addEventListener('click', (e) => {
      if (e.target.closest('.spell-char-slot[data-spell-slot]') || e.target.closest('#btn-spell-clear')) return;
      if (!Bridge.isMobileDevice()) {
        hiddenInput.focus({ preventScroll: true });
      }
    });

    paintSpellDisplay();
    if (!isMob && !(Tutorial && Tutorial.isBattlePaused())) {
      setTimeout(() => {
        if ($('spell-hidden-input') && !(Tutorial && Tutorial.isBattlePaused())) {
          $('spell-hidden-input').focus({ preventScroll: true });
        }
      }, 30);
    }
  }

  function appendSpellChar(ch) {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    const q = s.getCurrentQuestion();
    if (!q || (q.type !== 'spell' && q.type !== 'phrase_spell')) return;
    if (!ch || ch === ' ') return;

    const targetLen = state.spellTargetLen || (q.type === 'phrase_spell' ? q.totalLetters : q.word.length);
    const noBack = s.has('sen_noback');
    const writePos = noBack ? getSpellFilledCount() : state.spellCursor;
    if (writePos < 0 || writePos >= targetLen) return;

    Audio.playKeyTap();
    if (s.triggerFlashObscuration()) {
      applyFogObscuration('flash');
    }
    state.spellChars[writePos] = ch.toLowerCase();
    state.spellCursor = Math.min(targetLen, writePos + 1);
    syncSpellValueFromChars();
    paintSpellDisplay();
  }

  function handleSpellBackspace(isDeleteKey = false) {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    const q = s.getCurrentQuestion();
    if (!q || (q.type !== 'spell' && q.type !== 'phrase_spell')) return;

    const targetLen = state.spellTargetLen || (q.type === 'phrase_spell' ? q.totalLetters : q.word.length);
    const filledCount = getSpellFilledCount();

    if (s.has('sen_noback')) {
      if (filledCount > 0) {
        if (q.type === 'phrase_spell' && Array.isArray(q.chunkStarts) && q.chunkStarts.length > 0) {
          // 词组默写：落子无悔一次仅清空当前/最后一个已输入的词块
          let cutPos = 0;
          for (let i = q.chunkStarts.length - 1; i >= 0; i--) {
            if (q.chunkStarts[i] < filledCount) {
              cutPos = q.chunkStarts[i];
              break;
            }
          }
          Audio.playKeyTap();
          for (let i = cutPos; i < targetLen; i++) state.spellChars[i] = '';
          state.spellCursor = cutPos;
          syncSpellValueFromChars();
          paintSpellDisplay();
          const box = $('spell-visual-box');
          if (box) {
            box.classList.remove('is-error');
            void box.offsetWidth;
            box.classList.add('is-error');
          }
          showToast('【落子无悔】已清空当前词块', 1300);
        } else {
          clearSpellInput();
          const box = $('spell-visual-box');
          if (box) {
            box.classList.remove('is-error');
            void box.offsetWidth;
            box.classList.add('is-error');
          }
          showToast('【落子无悔】退格已直接清空', 1300);
        }
      }
      return;
    }

    // 未启用落子无悔：支持在任意光标位置修改与删除
    if (isDeleteKey) {
      if (state.spellCursor < targetLen && state.spellChars[state.spellCursor]) {
        Audio.playKeyTap();
        state.spellChars[state.spellCursor] = '';
        syncSpellValueFromChars();
        paintSpellDisplay();
      }
      return;
    }

    if (state.spellCursor < targetLen && state.spellChars[state.spellCursor]) {
      // 光标当前停留在有字符的槽位：先清除当前格并保留光标在此，方便立即输入替换字母
      Audio.playKeyTap();
      state.spellChars[state.spellCursor] = '';
      syncSpellValueFromChars();
      paintSpellDisplay();
      return;
    }

    if (state.spellCursor > 0) {
      Audio.playKeyTap();
      state.spellCursor = Math.max(0, state.spellCursor - 1);
      state.spellChars[state.spellCursor] = '';
      syncSpellValueFromChars();
      paintSpellDisplay();
    }
  }

  function clearSpellInput() {
    const s = state.session;
    if (!s || s.isInputFrozen() || s.awaitingAdvance) return;
    Audio.playKeyTap();
    state.spellChars = new Array(state.spellTargetLen || 0).fill('');
    state.spellCursor = 0;
    state.spellValue = '';
    paintSpellDisplay();
    const inp = $('spell-hidden-input');
    if (inp && !Bridge.isMobileDevice()) inp.focus({ preventScroll: true });
  }

  function paintSpellDisplay() {
    const s = state.session;
    const q = s && s.getCurrentQuestion();
    const mount = $('spell-display-mount');
    const hint = $('spell-meta-hint');
    if (!q || (q.type !== 'spell' && q.type !== 'phrase_spell') || !mount || !hint) return;

    const blind = s.has('sen_blind');
    const editable = !s.has('sen_noback');
    const chars = state.spellChars || [];
    const filledCount = getSpellFilledCount();
    const caretIdx = editable ? state.spellCursor : filledCount;

    const renderSlot = (slotIdx) => {
      const ch = chars[slotIdx] || '';
      const displayCh = ch ? (blind ? '●' : ch) : '';
      const isCaret = slotIdx === caretIdx;
      const cls = `spell-char-slot ${ch ? 'is-filled' : ''} ${isCaret ? 'is-caret' : ''} ${editable ? 'is-editable' : ''}`;
      if (editable) {
        const label = `第 ${slotIdx + 1} 位，${ch ? (blind ? '已输入字符' : `当前字母 ${ch}`) : '空'}，点击修改`;
        return `<button type="button" class="${cls}" data-spell-slot="${slotIdx}" aria-label="${label}" aria-pressed="${isCaret ? 'true' : 'false'}">${escapeHtml(displayCh)}</button>`;
      }
      return `<span class="${cls}">${escapeHtml(displayCh)}</span>`;
    };

    if (q.type === 'phrase_spell') {
      const totalLen = q.totalLetters || 0;
      const lenTier = totalLen >= 16 ? 'xlong' : (totalLen >= 11 ? 'long' : 'normal');
      const totalChunks = (q.fillableWords || []).length;
      let activeChunkIdx = Math.max(0, totalChunks - 1);
      if (Array.isArray(q.chunkStarts)) {
        for (let i = 0; i < q.chunkStarts.length; i++) {
          const nextStart = i + 1 < q.chunkStarts.length ? q.chunkStarts[i + 1] : totalLen;
          if (caretIdx < nextStart) {
            activeChunkIdx = i;
            break;
          }
        }
      }

      const groupsHtml = (q.tokens || []).map(tok => {
        if (tok.fixed) {
          return `<span class="spell-fixed-token">${escapeHtml(tok.text)}</span>`;
        }
        const slots = [];
        let chunkFilled = 0;
        for (let k = 0; k < tok.length; k++) {
          const globalIdx = tok.start + k;
          if (chars[globalIdx]) chunkFilled++;
          slots.push(renderSlot(globalIdx));
        }
        const isCurrentChunk = caretIdx < totalLen && tok.chunkIdx === activeChunkIdx;
        const isDoneChunk = chunkFilled >= tok.length;
        return `<span class="spell-word-group ${isCurrentChunk ? 'is-active-chunk' : ''} ${isDoneChunk ? 'is-done-chunk' : ''}">${slots.join('')}</span>`;
      }).join('');

      mount.innerHTML = `<div class="spell-slots-row is-phrase-groups" data-len-tier="${lenTier}">${groupsHtml}</div>`;
      const shownChunk = Math.min(totalChunks, activeChunkIdx + 1);
      hint.textContent = `词块 ${shownChunk}/${totalChunks} · ${filledCount}/${totalLen}${editable ? ' · 点选任意格修改' : ''}`;
    } else {
      const len = q.word.length;
      const lenTier = len >= 13 ? 'xlong' : (len >= 10 ? 'long' : 'normal');
      const slots = [];
      for (let i = 0; i < len; i++) {
        slots.push(renderSlot(i));
      }
      mount.innerHTML = `<div class="spell-slots-row" data-len-tier="${lenTier}">${slots.join('')}</div>`;
      hint.textContent = `${filledCount} / ${len}${editable ? ' · 点选任意格修改' : ''}`;
    }

    const submitBtn = $('btn-spell-submit');
    if (submitBtn) {
      submitBtn.disabled = filledCount === 0 || s.awaitingAdvance;
    }
    const clearBtn = $('btn-spell-clear');
    if (clearBtn) {
      clearBtn.hidden = filledCount === 0;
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
    if (!q || (q.type !== 'spell' && q.type !== 'phrase_spell')) return;

    const payload = getSpellPayloadForSubmit();
    const res = s.submitSpell(payload);
    if (res.ignored) {
      if (res.reason === 'empty') showToast('请先输入拼写');
      return;
    }

    handleConstructedResult(res, q, false);
  }

  function handleConstructedResult(res, q, isPhrase) {
    const s = state.session;
    if (res.correct) {
      $('prompt-panel').classList.remove('is-fogged');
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
      if (res.siphonTriggered) tags.push(`虹吸 +${Engine.SIPHON_BONUS_SEC}s`);
      if (res.healed) tags.push('回血 +1 HP');
      showBattleFeedback('ok', `✓ ${q.word}`, tags.join(' · ') || `×${s.combo}`);
      updateBattleHud();
      scheduleNextQuestion(560);
      return;
    }

    if (res.siphonPenaltySec > 0) {
      triggerSiphonPop(-res.siphonPenaltySec);
    }
    const penaltySuffix = res.siphonPenaltySec > 0 ? ` · 倒计时 -${res.siphonPenaltySec}s` : '';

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
            showBattleFeedback('warn', '⚠ 冻结 3s', `已放回所有词块${penaltySuffix}`);
            updateFreezeOverlay();
          } else {
            showBattleFeedback('warn', '⚠ 已放回所有词块', `剩余 1 次机会${penaltySuffix}`);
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
          showBattleFeedback('warn', '⚠ 冻结 3s', `${keptCorrectCount > 0 ? `已标出正确词块` : '已放回错误词块'}${penaltySuffix}`);
          updateFreezeOverlay();
        } else {
          showBattleFeedback('warn', keptCorrectCount > 0 ? `⚠ 已标出正确词块，放回错误词块` : '⚠ 已放回错误词块', `剩余 1 次机会${penaltySuffix}`);
        }
        return;
      } else {
        const box = $('spell-visual-box');
        if (box) {
          box.classList.remove('is-error');
          void box.offsetWidth;
          box.classList.add('is-error');
        }
        if (s.has('sen_noback') && q.type === 'spell') {
          state.spellChars = new Array(state.spellTargetLen || 0).fill('');
          state.spellCursor = 0;
          state.spellValue = '';
          paintSpellDisplay();
        }
      }

      if (res.freezeMs > 0) {
        showBattleFeedback('warn', '⚠ 冻结 3s', `请重新修正${penaltySuffix}`);
        updateFreezeOverlay();
      } else {
        showBattleFeedback('warn', '⚠ 回答错误', `剩余 1 次机会${penaltySuffix}`);
      }
      return;
    }

    // 最终答错：立即解除闪瞬题干遮蔽，确保题目与正确答案完整可见（特别是泥沼冻结 3 秒复盘期间）
    resetPromptFog();
    Audio.playWrong();
    if (!s.isReviewMode) triggerShellFlash('is-damage-flash');
    updateBattleHud();
    if (isPhrase) paintPhraseUI(true, false);

    const reasonPrefix = s.has('haz_zero_s') ? '零容错' : '回答错误';
    const hpSub = s.isReviewMode
      ? '复习模式不扣血'
      : (res.hpDelta < 0 ? `-1 HP${penaltySuffix}` : (penaltySuffix ? penaltySuffix.replace(/^ · /, '') : '时间耗尽'));
    if (res.defeated) {
      showBattleFeedback('err', `✗ ${reasonPrefix} · 正确：${q.word}`, hpSub);
      setTimeout(() => finishBattle(), 780);
      return;
    }

    if (res.chaseAdded) {
      Audio.playChaseAlert();
      updateBattleHud();
    }

    if (res.freezeMs > 0) {
      const chaseNote = res.chaseAdded ? ' · ⚠ 已追加追击题' : '';
      showBattleFeedback('err', `✗ 冻结 3s · 正确：${q.word}（${q.fullMeaning}）${chaseNote}`, hpSub);
      updateFreezeOverlay();
      return;
    }

    if (res.chaseAdded) {
      showBattleFeedback('err', `⚠ 触发全域追击 (+1 题) · 正确：${q.word}`, hpSub);
      scheduleNextQuestion(s.isReviewMode ? 1300 : 1200);
      return;
    }

    showBattleFeedback('err', `✗ ${reasonPrefix} · 正确：${q.word}`, hpSub);
    scheduleNextQuestion(s.isReviewMode ? 1250 : 1100);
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
    const reduced = isLowMotionOrLowQuality();
    const goal = Math.max(0, Number(targetScore) || 0);
    if (reduced || goal === 0) {
      el.textContent = String(goal);
      return;
    }
    const startTs = performance.now();
    const duration = 680;
    let lastDrawTs = 0;
    let lastVal = -1;
    const step = (now) => {
      const minInterval = getTargetFrameIntervalMs();
      if (minInterval > 0 && lastDrawTs > 0 && (now - lastDrawTs) < minInterval) {
        requestAnimationFrame(step);
        return;
      }
      lastDrawTs = now;
      const ratio = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      const val = Math.round(goal * eased);
      if (val !== lastVal) {
        lastVal = val;
        el.textContent = String(val);
      }
      if (ratio < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  async function playResultTransition(summary, onSwapScreen) {
    const curtain = $('result-transition-curtain');
    const reduced = isLowMotionOrLowQuality();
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
    if (rank) {
      const rtcRankTier = summary && summary.rank ? summary.rank.tier : 'f';
      rank.setAttribute('data-rank', rtcRankTier);
      rank.innerHTML = rankIconSvg(rtcRankTier, rtcRankTier === 'fail' ? 22 : 26);
    }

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

    const isTutBattle = Boolean(state.isTutorialBattle);
    const isReviewBattle = Boolean(state.isReviewBattle || s.isReviewMode);
    state.isTutorialBattle = false;
    state.isReviewBattle = false;

    const summary = s.getSummary();
    state.lastSummary = summary;
    state.logFilter = isReviewBattle ? 'all' : 'mistakes';

    if (isTutBattle && Tutorial) {
      Tutorial.onTutorialBattleEnteringResult();
    }

    if (isReviewBattle) {
      Audio.playVictory('A');
      Bridge.recordMistakeReviewResult(summary.log);
      syncMistakeHeaderBadge();
    } else if (summary.victory) {
      Audio.playVictory(summary.rank && summary.rank.code);
    } else {
      Audio.playDefeat();
    }

    // 正式局开启“自动收录错题”时自动存入本地错题本
    if (!isTutBattle && !isReviewBattle && state.settings.autoSaveMistakes) {
      const autoItems = getUnsavedMistakesFromSummary(summary);
      if (autoItems.length > 0) {
        Bridge.saveMistakeItems(autoItems);
        syncMistakeHeaderBadge();
      }
    }

    // 教学局与错题复习局不写入个人最高成绩、本机历史记录或云端排行榜
    const skipCloudRecord = isTutBattle || isReviewBattle;
    const savePromise = skipCloudRecord
      ? Promise.resolve({ isNewBest: false, skippedTutorial: isTutBattle, skippedReview: isReviewBattle })
      : Bridge.recordRun(summary).catch(() => ({ isNewBest: false }));
    const fastSave = skipCloudRecord
      ? savePromise
      : Promise.race([
          savePromise,
          new Promise((r) => setTimeout(() => r({ isNewBest: summary.victory && summary.crisisScore > (Bridge.getRecord().bestScore || 0) }), 350))
        ]);

    await playResultTransition(summary, async () => {
      const saved = await fastSave;
      state.lastIsNewBest = Boolean(!skipCloudRecord && saved && saved.isNewBest);
      state.lastSaveResult = saved || null;
      renderResultScreen(summary, state.lastIsNewBest, isTutBattle);
      renderTelemetryConsole();
      setScreen('result');

      const resScreen = $('screen-result');
      if (resScreen) {
        resScreen.classList.remove('is-result-entering');
        void resScreen.offsetWidth;
        resScreen.classList.add('is-result-entering');
      }
      if (!isReviewBattle) {
        animateScoreCounter($('result-big-score'), summary.victory ? summary.crisisScore : summary.attemptedScore);
      }
    });

    // 等待完整云端提交返回后刷新排行榜
    if (!skipCloudRecord) {
      savePromise.then((fullSaved) => {
        state.lastSaveResult = fullSaved || state.lastSaveResult;
        if (state.screen === 'result') {
          renderTelemetryConsole();
          if (fullSaved && fullSaved.rankSubmitted) {
            renderResultLeaderboard(true);
          }
        }
      }).catch(() => {});
    }

    if (isTutBattle && Tutorial) {
      Tutorial.onTutorialBattleFinished(summary);
    }

    announce(isReviewBattle
      ? `错题复习完成，共复习 ${summary.answeredCount} 题`
      : (summary.victory
        ? (isTutBattle ? 'PRTS 模拟教学演习突破成功' : `溯迹行动胜利，达成危机评分 ${summary.crisisScore} 分`)
        : '溯迹行动失败'));
  }

  function renderResultScreen(summary, isNewBest, isTutorialRun = false) {
    const isReviewRun = Boolean(summary && summary.isReviewMode);
    const screenEl = $('screen-result');
    if (screenEl) {
      screenEl.classList.toggle('is-defeat-screen', !isReviewRun && !summary.victory);
      screenEl.classList.toggle('is-review-screen', isReviewRun);
    }
    const tutBanner = $('result-tutorial-banner');
    if (tutBanner) tutBanner.hidden = !isTutorialRun;
    const revBanner = $('result-review-banner');
    if (revBanner) revBanner.hidden = !isReviewRun;
    const removeMasteredBtn = $('btn-remove-mastered');
    if (removeMasteredBtn) {
      const masteredIds = isReviewRun ? getMasteredMistakeIdsFromSummary(summary) : [];
      removeMasteredBtn.hidden = !isReviewRun || masteredIds.length === 0;
      removeMasteredBtn.textContent = `移出已掌握错题 (${masteredIds.length})`;
    }
    const wmEl = $('result-bg-watermark');
    if (wmEl) wmEl.textContent = isReviewRun ? 'REVIEW' : (summary.victory ? 'COMPLETE' : 'SIGNAL LOST');

    const hero = $('result-hero');
    hero.classList.toggle('is-defeat', !isReviewRun && !summary.victory);
    hero.classList.toggle('is-review', isReviewRun);
    hero.setAttribute('data-rank', isReviewRun ? 'a' : summary.rank.tier);

    const endReasonMap = {
      cleared: '行动目标达成',
      hp_zero: '血量归零',
      timeout: '行动超时',
      aborted: '中途退出'
    };

    const kickerEl = $('result-kicker');
    if (kickerEl) kickerEl.textContent = isReviewRun ? 'MISTAKE REVIEW' : (summary.victory ? 'OPERATION COMPLETE' : 'OPERATION FAILED');
    const headlineEl = $('result-headline');
    if (headlineEl) headlineEl.textContent = isReviewRun ? '错题复习完成' : (summary.victory ? `突破成功 · ${summary.crisisScore}` : '行动失败');
    const sublineEl = $('result-subline');
    if (sublineEl) {
      const subText = isReviewRun
        ? '不限时 · 不记分'
        : (!summary.victory
          ? (endReasonMap[summary.endReason] || '行动失败')
          : (summary.rank && summary.rank.tier === 'v_fc' ? '✦ FULL COMBO · 蓝 V' : ''));
      sublineEl.textContent = subText;
      sublineEl.classList.toggle('is-fc-subline', Boolean(summary.victory && summary.rank && summary.rank.tier === 'v_fc'));
      sublineEl.hidden = !subText;
    }

    const maxScore = state.manager.maxPossibleScore;
    const bigScoreEl = $('result-big-score');
    const resultMaxScoreEl = $('result-max-score');
    if (isReviewRun) {
      if (bigScoreEl) bigScoreEl.textContent = `${summary.accuracy}%`;
      if (resultMaxScoreEl) resultMaxScoreEl.textContent = '首答掌握率';
    } else {
      if (bigScoreEl) bigScoreEl.textContent = String(summary.victory ? summary.crisisScore : summary.attemptedScore);
      if (resultMaxScoreEl) resultMaxScoreEl.textContent = `/ ${maxScore}`;
    }
    $('result-new-badge').hidden = !isNewBest || isReviewRun;
    const resultRankCodeEl = $('result-rank-code');
    if (resultRankCodeEl) {
      if (isReviewRun) {
        resultRankCodeEl.innerHTML = '<span class="review-emblem-badge">复习</span>';
        resultRankCodeEl.setAttribute('aria-label', '错题复习完成');
      } else {
        const iconH = summary.rank.tier === 'fail' ? 40 : 58;
        resultRankCodeEl.innerHTML = rankIconSvg(summary.rank.tier, iconH);
        const rankAria = summary.rank.tier === 'fail'
          ? '评级 False'
          : (summary.rank.tier === 'v_fc' ? '评级 蓝 V（全连）' : `评级 ${summary.rank.code}`);
        resultRankCodeEl.setAttribute('aria-label', rankAria);
      }
    }
    const resultRankLabelEl = $('result-rank-label');
    if (resultRankLabelEl) {
      resultRankLabelEl.textContent = summary.rank.label;
      resultRankLabelEl.hidden = true;
    }
    $('result-rank-emblem').setAttribute('data-rank', isReviewRun ? 'review' : summary.rank.tier);

    const retryBtnMain = document.querySelector('#btn-retry-same .tac-redeploy-main');
    if (retryBtnMain) {
      retryBtnMain.textContent = isReviewRun ? '再复习一遍' : '再次行动';
    }

    const hasFiniteRem = typeof summary.remainingMs === 'number' && Number.isFinite(summary.remainingMs);
    const totalBudgetSec = hasFiniteRem
      ? Math.max(0, Math.round(((summary.elapsedMs || 0) + summary.remainingMs) / 1000))
      : Math.max(0, (summary.initialTimeSec || 0) + (summary.siphonTotalSec || 0) - (summary.siphonPenaltySec || 0));

    const statCards = isReviewRun
      ? [
          { label: '已复习题数', val: `${summary.answeredCount} / ${summary.totalQuestions}` },
          { label: '首答掌握', val: `${summary.firstTryCorrectCount} 题` },
          { label: '用时（不限时）', val: formatPrimeDuration((summary.elapsedMs || 0) / 1000) },
          { label: '剩余错题本', val: `${Bridge.getMistakeBook().length} 题` }
        ]
      : [
          { label: '完成题数', val: `${summary.completedQuestions} / ${summary.totalQuestions}` },
          { label: '剩余血量', val: `${summary.hp} / ${summary.maxHp} HP` },
          { label: '耗时 / 总时长', val: `${formatPrimeDuration((summary.elapsedMs || 0) / 1000)} / ${formatPrimeDuration(totalBudgetSec)}` },
          { label: '最高连击', val: `${summary.maxCombo}` }
        ];

    $('result-stats-grid').innerHTML = statCards.map((st, idx) => `
      <div class="result-stat-card" style="--stagger-i:${idx};">
        <div class="result-stat-label">${escapeHtml(st.label)}</div>
        <div class="result-stat-val tabular">${escapeHtml(st.val)}</div>
      </div>
    `).join('');

    const iconsWrap = $('result-selected-icons');
    if (iconsWrap) {
      if (isReviewRun) {
        iconsWrap.innerHTML = '<span class="result-icons-empty">本地错题本 · 无危机指标干扰 · 不记分</span>';
      } else if (summary.activeContracts.length === 0) {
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
      logMeta.textContent = `${summary.log.length} 题`;
    }

    const logDetails = $('result-log-details');
    if (logDetails) {
      logDetails.open = isReviewRun ? true : !Bridge.isMobileDevice();
    }

    const lbDetails = $('result-leaderboard-details');
    if (lbDetails) {
      lbDetails.hidden = isReviewRun;
    }

    renderResultLog();
    if (!isReviewRun) {
      syncLeaderboardTabButtons();
      renderResultLeaderboard(false);
    }
  }

  /* ==========================================================================
     指标分享码编解码器（CC4 新约 40 项规则 BigInt 位图 Base36 + 2 位校验；兼容迁移旧版 CC3 / CC2 / CC1 码）
     ========================================================================== */
  const LEGACY_CC3_CONTRACT_IDS = [
    'dom_1', 'dom_2', 'dom_3', 'dom_long', 'dom_rare',
    'mode_rev', 'mode_phr1', 'mode_phr2', 'mode_phr_add', 'mode_spell1', 'mode_spell2', 'mode_spell_add', 'mode_phr_spell',
    'sig_opt6', 'sig_confuse', 'sig_trim1', 'sig_trim2', 'sig_fog',
    'sen_noback', 'sen_blind', 'sen_flash', 'sen_phr_reset',
    'haz_time1', 'haz_time2', 'haz_time3', 'haz_hp1', 'haz_hp2', 'haz_hp3',
    'haz_mud', 'haz_chase2', 'haz_chase3', 'haz_zero_s',
    'pro_siphon', 'pro_allin'
  ];
  const LEGACY_CC2_CONTRACT_IDS = [
    'dom_1', 'dom_2', 'dom_3', 'dom_short1', 'dom_short2', 'dom_rare',
    'mode_phr1', 'mode_phr2', 'mode_phr_add', 'mode_spell1', 'mode_spell2', 'mode_spell_add', 'mode_rev',
    'sig_opt6', 'sig_confuse', 'sig_nopos', 'sig_single', 'sig_fog',
    'sen_noanchor', 'sen_noback', 'sen_blind',
    'haz_time1', 'haz_time2', 'haz_hp1', 'haz_hp2', 'haz_hp3',
    'copy_1796397196129', 'haz_chase2', 'haz_chase3', 'haz_chase1', 'haz_zero_s',
    'pro_siphon', 'pro_allin', 'sen_phr_reset'
  ];

  const LEGACY_CC1_CONTRACT_IDS = [
    'dom_1', 'dom_2', 'dom_3', 'dom_short1', 'dom_short2', 'dom_rare',
    'mode_phr1', 'mode_phr2', 'mode_phr_add', 'mode_spell1', 'mode_spell2', 'mode_spell_add', 'mode_rev',
    'sig_opt6', 'sig_confuse', 'sig_nopos', 'sig_single', 'sig_fog',
    'sen_noanchor', 'sen_noback', 'sen_blind',
    'haz_time1', 'haz_time2', 'haz_hp1', 'copy_1796397196129', 'haz_chase2', 'haz_chase3', 'haz_chase1', 'haz_zero_s',
    'pro_siphon', 'pro_allin', 'sen_phr_reset'
  ];

  const LEGACY_ID_MIGRATION = {
    dom_short1: 'dom_long',
    dom_short2: 'dom_long',
    sig_nopos: 'sig_trim1',
    sig_single: 'sig_trim2',
    copy_1796397196129: 'haz_mud'
  };

  function migrateLegacyContractIds(rawIds) {
    const out = [];
    for (const id of (Array.isArray(rawIds) ? rawIds : [])) {
      const mapped = LEGACY_ID_MIGRATION[id] || id;
      if (state.manager.byId[mapped] && !out.includes(mapped)) {
        out.push(mapped);
      }
    }
    return out;
  }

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
    const body = mask.toString(36).toUpperCase().padStart(8, '0');
    const chk = computeShareChecksumStr(body);
    return `CC4-${body}-${chk}`;
  }

  function decodeLoadoutCode(rawInput) {
    const text = String(rawInput || '').trim();
    if (!text) return { ok: false, error: '请输入分享码' };

    const m4 = text.toUpperCase().match(/CC4-([0-9A-Z]{1,16})-([0-9A-Z]{2})/);
    if (m4) {
      const body = m4[1];
      const chk = m4[2];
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

    const m3 = text.toUpperCase().match(/CC3-([0-9A-Z]{1,14})-([0-9A-Z]{2})/);
    if (m3) {
      const body = m3[1];
      const chk = m3[2];
      const expected = computeShareChecksumStr(body);
      if (chk !== expected) {
        return { ok: false, error: '分享码校验失败，请检查是否复制完整' };
      }
      const mask = parseBase36BigInt(body);
      if (mask === null || mask < 0n) {
        return { ok: false, error: '分享码格式无效' };
      }
      const ids = [];
      for (let i = 0; i < LEGACY_CC3_CONTRACT_IDS.length; i++) {
        if (((mask >> BigInt(i)) & 1n) === 1n) {
          ids.push(LEGACY_CC3_CONTRACT_IDS[i]);
        }
      }
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(migrateLegacyContractIds(ids));
      return {
        ok: true,
        ids: Array.from(tmp.activeIds),
        panel: tmp.computePanel()
      };
    }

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
      const legacyIds = [];
      for (let i = 0; i < LEGACY_CC2_CONTRACT_IDS.length; i++) {
        if (((mask >> BigInt(i)) & 1n) === 1n) {
          legacyIds.push(LEGACY_CC2_CONTRACT_IDS[i]);
        }
      }
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(migrateLegacyContractIds(legacyIds));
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
      tmp.applyIds(migrateLegacyContractIds(ids));
      return {
        ok: true,
        ids: Array.from(tmp.activeIds),
        panel: tmp.computePanel()
      };
    }

    // 兼容逗号分隔的合约 ID 列表
    const tokens = text.split(/[\s,，;；]+/).filter(Boolean);
    const validIds = migrateLegacyContractIds(tokens);
    if (validIds.length > 0) {
      const tmp = new Engine.ContractManager(RULES);
      tmp.applyIds(validIds);
      return {
        ok: true,
        ids: Array.from(tmp.activeIds),
        panel: tmp.computePanel()
      };
    }

    return { ok: false, error: '未识别到有效分享码（示例：CC3-0000000-XX）' };
  }

  async function copyTextToClipboard(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    const previousFocus = document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(ta);
    ta.select();
    try {
      return Boolean(document.execCommand('copy'));
    } catch (_) {
      return false;
    } finally {
      ta.remove();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }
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
    openNativeDialog($('dialog-import-loadout'));
  }

  function getMistakeCandidatesFromSummary(summary) {
    if (!summary || !Array.isArray(summary.log)) return [];
    return summary.log.filter(item => item && (!item.correct || !item.firstTryCorrect));
  }

  function getUnsavedMistakesFromSummary(summary) {
    const cands = getMistakeCandidatesFromSummary(summary);
    return cands.filter(item => !Bridge.hasMistakeItem(item));
  }

  function getMasteredMistakeIdsFromSummary(summary) {
    if (!summary || !Array.isArray(summary.log)) return [];
    const existingIds = new Set(Bridge.getMistakeBook().map(m => m.id));
    const mastered = [];
    for (const item of summary.log) {
      if (item && item.correct && item.firstTryCorrect) {
        const id = item.mistakeId || Bridge.buildMistakeId(item);
        if (id && existingIds.has(id) && !mastered.includes(id)) {
          mastered.push(id);
        }
      }
    }
    return mastered;
  }

  function syncMistakeHeaderBadge() {
    const count = Bridge.getMistakeBook().length;
    const totalTag = $('mistakes-total-tag');
    if (totalTag) {
      totalTag.textContent = `${count} 题`;
    }
  }

  /**
   * 将完整释义中「本次抽查的释义」加粗高亮
   */
  function formatLogMeaningHtml(fullMeaning, testedMeaning) {
    const full = String(fullMeaning || '').trim();
    const tested = String(testedMeaning || '').trim();
    if (!full) return '';
    if (!tested) return escapeHtml(full);
    if (full === tested) {
      return `<strong class="log-tested-meaning">${escapeHtml(full)}</strong>`;
    }

    // 考题等「核心答案｜解析」格式：直接高亮前缀
    const pipeIdx = full.indexOf('｜');
    if (pipeIdx > 0) {
      const head = full.slice(0, pipeIdx);
      const tail = full.slice(pipeIdx);
      if (head === tested || head.includes(tested) || tested.includes(head)) {
        return `<strong class="log-tested-meaning">${escapeHtml(head)}</strong>${escapeHtml(tail)}`;
      }
    }

    // 提取本次抽查释义中的各词条片段（去除词性前缀并按逗号/分号拆分）
    const posRe = /^((?:[a-z]+\.\s*)+)/i;
    const testedGlosses = new Set();
    const testedFullSegments = new Set();
    for (const seg of tested.split(/[；;｜|]/)) {
      const s = seg.trim();
      if (!s) continue;
      testedFullSegments.add(s);
      const body = s.replace(posRe, '').trim();
      for (const g of body.split(/[，,]/)) {
        const gt = g.trim();
        if (gt) testedGlosses.add(gt);
      }
    }
    const testedList = Array.from(testedGlosses);

    let matchedAny = false;
    const isGlossMatched = (gloss) => {
      const g = String(gloss || '').trim();
      if (!g) return false;
      if (testedGlosses.has(g)) return true;
      return testedList.some(t => (t.length >= 2 && g.includes(t)) || (g.length >= 2 && t.includes(g)));
    };

    const parts = full.split('；').map(rawSeg => {
      const seg = rawSeg.trim();
      if (!seg) return '';
      if (testedFullSegments.has(seg)) {
        matchedAny = true;
        return `<strong class="log-tested-meaning">${escapeHtml(seg)}</strong>`;
      }
      const m = seg.match(posRe);
      const posPrefix = m ? m[1] : '';
      const rest = posPrefix ? seg.slice(posPrefix.length) : seg;
      const glossItems = rest.split('，').map(rawG => {
        const g = rawG.trim();
        if (isGlossMatched(g)) {
          matchedAny = true;
          return `<strong class="log-tested-meaning">${escapeHtml(g)}</strong>`;
        }
        return escapeHtml(g);
      });
      return `${escapeHtml(posPrefix)}${glossItems.join('，')}`;
    });

    if (matchedAny) {
      return parts.join('；');
    }

    // 兜底：若语境释义表述与词典全义字面不同，则直接加粗展示本次抽查释义并附全义
    return `<strong class="log-tested-meaning">${escapeHtml(tested)}</strong><span class="log-meaning-extra">（${escapeHtml(full)}）</span>`;
  }

  function renderResultLog() {
    const summary = state.lastSummary;
    const listEl = $('result-log-list');
    if (!summary || !listEl) return;

    $('btn-log-all').classList.toggle('is-active', state.logFilter === 'all');
    $('btn-log-mistakes').classList.toggle('is-active', state.logFilter === 'mistakes');

    const mistakeCands = getMistakeCandidatesFromSummary(summary);
    const unsavedCands = getUnsavedMistakesFromSummary(summary);
    const saveAllBtn = $('btn-save-all-mistakes');
    const saveAllText = $('btn-save-all-mistakes-text');
    if (saveAllBtn) {
      saveAllBtn.hidden = Boolean(summary.isReviewMode) || mistakeCands.length === 0;
      saveAllBtn.disabled = unsavedCands.length === 0;
      saveAllBtn.classList.toggle('is-saved', unsavedCands.length === 0 && mistakeCands.length > 0);
      if (saveAllText) {
        saveAllText.textContent = unsavedCands.length > 0
          ? `存入错题本 (${unsavedCands.length})`
          : '已全部存入 ✓';
      }
    }

    const rows = state.logFilter === 'mistakes'
      ? summary.log.filter(item => !item.firstTryCorrect || item.isChase)
      : summary.log;

    if (rows.length === 0) {
      const emptyMsg = state.logFilter === 'mistakes'
        ? (summary.victory ? '零失误完美通关！' : '暂无错题记录')
        : '暂无答题记录';
      listEl.innerHTML = `<div class="manifest-empty">${emptyMsg}</div>`;
      return;
    }

    const typeNames = {
      word_mcq: '选义',
      word_mcq_rev: '逆转',
      context_mcq: '语境',
      exam: '考题',
      phrase: '词组',
      spell: '默写',
      phrase_spell: '词组默写'
    };

    const savedIdSet = new Set(Bridge.getMistakeBook().map(m => m.id));

    listEl.innerHTML = rows.map(item => {
      const logIdx = summary.log.indexOf(item);
      const mId = item.mistakeId || Bridge.buildMistakeId(item);
      const isSaved = Boolean(mId && savedIdSet.has(mId));
      const cls = !item.correct ? 'is-wrong' : (!item.firstTryCorrect ? 'is-retry-ok' : 'is-correct');
      const statusCls = item.skipped ? 'is-skip' : (!item.correct ? 'is-wrong' : (item.firstTryCorrect ? 'is-ok' : 'is-retry'));
      const statusText = item.skipped ? '⏭ 跳过' : (!item.correct ? '✗ 失误' : (item.firstTryCorrect ? '✓ 命中' : '△ 修正'));

      // 左侧：正确答案（词条 + 本次抽查释义加粗）与错误作答信息
      let wrongBlockHtml = '';
      const hasFinalWrong = !item.correct;
      const hasFirstWrong = Boolean(item.correct && !item.firstTryCorrect && item.firstWrongAnswer);
      if (hasFinalWrong || hasFirstWrong) {
        const wrongTag = item.skipped ? '已跳过' : (hasFinalWrong ? '误答' : '首误');
        const wrongVal = item.skipped
          ? '本题未作答并跳过'
          : escapeHtml(hasFinalWrong ? (item.userAnswer || '未作答') : item.firstWrongAnswer);
        const me = item.matchedEntry || (hasFinalWrong && item.firstWrongMatchedEntry) || null;
        const matchedHtml = me && me.word
          ? `<div class="log-matched-entry"><span class="log-match-tag">${me.kind === 'phrase' ? '一致词组' : (me.kind === 'sense' ? '同词他义' : '一致词条')}</span><strong>${escapeHtml(me.word)}</strong>${me.phone ? ` <span class="log-match-phone">${escapeHtml(me.phone)}</span>` : ''}${me.meaning ? ` — ${escapeHtml(me.meaning)}` : ''}</div>`
          : '';
        wrongBlockHtml = `
          <div class="log-wrong-panel">
            <div class="log-user-wrong"><span class="log-wrong-tag">${wrongTag}</span><span class="log-wrong-val">${wrongVal}</span></div>
            ${matchedHtml}
          </div>
        `;
      }

      const promptSnippetHtml = (item.type === 'exam' || item.type === 'context_mcq') && item.prompt
        ? `<div class="log-prompt-snippet">${escapeHtml(item.prompt)}</div>`
        : '';

      const meaningHtml = formatLogMeaningHtml(item.meaning, item.testedMeaning);

      // 右侧：题型 + 特殊信息（追击 / 虹吸 / 罚时等）+ 操作
      const specialBadges = [];
      if (item.isChase) {
        specialBadges.push(`<span class="log-special-pill is-chase">${escapeHtml(item.chaseLabel || '追击')}</span>`);
      }
      if (item.siphonTriggered) {
        specialBadges.push(`<span class="log-special-pill is-siphon">虹吸 +${Engine.SIPHON_BONUS_SEC}s</span>`);
      }
      if (item.siphonPenaltySec > 0) {
        specialBadges.push(`<span class="log-special-pill is-penalty">罚时 -${item.siphonPenaltySec}s</span>`);
      }
      const specialRowHtml = specialBadges.length > 0
        ? `<div class="log-special-tags">${specialBadges.join('')}</div>`
        : '';

      return `
        <div class="log-item ${cls}">
          <span class="log-idx tabular">#${String(item.index).padStart(2, '0')}</span>
          <div class="log-left-main">
            <div class="log-answer-head">
              <strong class="log-word">${escapeHtml(item.word)}</strong>
              ${item.phone ? `<span class="log-phone">${escapeHtml(item.phone)}</span>` : ''}
            </div>
            ${promptSnippetHtml}
            <div class="log-meaning">${meaningHtml}</div>
            ${wrongBlockHtml}
          </div>
          <div class="log-right tabular">
            <div class="log-right-top">
              <span class="log-type-badge">${escapeHtml(typeNames[item.type] || item.type)}</span>
              <span class="log-status-badge ${statusCls}">${statusText}</span>
            </div>
            <div class="log-time-meta">${(item.responseMs / 1000).toFixed(1)}s</div>
            ${specialRowHtml}
            <button type="button" class="log-mistake-toggle ${isSaved ? 'is-saved' : ''}" data-toggle-mistake-idx="${logIdx}" aria-pressed="${isSaved ? 'true' : 'false'}">
              ${isSaved ? '已入错题本 ✓' : '+ 错题本'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ==========================================================================
     本地错题本弹窗渲染器
     ========================================================================== */
  function renderMistakeBookDialog() {
    const mount = $('mistakes-list-mount');
    if (!mount) return;

    const allMistakes = Bridge.getMistakeBook();
    syncMistakeHeaderBadge();

    document.querySelectorAll('[data-mistake-filter]').forEach(btn => {
      const active = btn.getAttribute('data-mistake-filter') === state.mistakeFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    document.querySelectorAll('[data-review-mode]').forEach(btn => {
      const active = btn.getAttribute('data-review-mode') === state.reviewTypeMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    const filtered = filterMistakesByTab(allMistakes, state.mistakeFilter);
    const startBtn = $('btn-start-mistake-review');
    const clearBtn = $('btn-clear-mistakes');
    if (clearBtn) clearBtn.disabled = allMistakes.length === 0;
    if (startBtn) {
      startBtn.disabled = filtered.length === 0;
      startBtn.textContent = filtered.length > 0 ? `开始复习 (${filtered.length})` : '开始复习';
    }

    if (filtered.length === 0) {
      const msg = allMistakes.length === 0
        ? '暂无错题'
        : '当前分类暂无错题';
      mount.innerHTML = `<div class="manifest-empty">${msg}</div>`;
      return;
    }

    const typeNames = {
      word_mcq: '选义',
      word_mcq_rev: '逆转',
      context_mcq: '语境',
      exam: '考题',
      phrase: '词组',
      spell: '默写',
      phrase_spell: '词组默写'
    };

    mount.innerHTML = filtered.map(item => `
      <div class="mistake-row">
        <div class="mistake-row-main">
          <div class="mistake-row-head">
            <strong class="mistake-word">${escapeHtml(item.word)}</strong>
            ${item.phone ? `<span class="mistake-phone">${escapeHtml(item.phone)}</span>` : ''}
            <span class="mistake-type-chip">${escapeHtml(typeNames[item.type] || item.type)}</span>
            <span class="mistake-count-chip tabular">错 ×${item.wrongCount}</span>
          </div>
          <div class="mistake-meaning">${escapeHtml(item.meaning)}</div>
          ${item.lastWrongAnswer ? `<div class="mistake-last-wrong">误答：${escapeHtml(item.lastWrongAnswer)}</div>` : ''}
        </div>
        <button type="button" class="manifest-del-btn mistake-del-btn" data-remove-mistake-id="${escapeHtml(item.id)}" aria-label="从错题本移除 ${escapeHtml(item.word)}" title="移出错题本">
          ${UI_ICONS.trash}
        </button>
      </div>
    `).join('');
  }

  function openMistakeBookDialog() {
    renderMistakeBookDialog();
    openNativeDialog($('dialog-mistakes'));
  }

  /* ==========================================================================
     危机合约意见反馈弹窗控制器（支持验证时机同步 ARIA 与查看回复状态）
     ========================================================================== */
  const FEEDBACK_CATEGORY_LABELS = {
    bug: 'Bug 故障',
    rule: '规则建议',
    contract: '指标平衡',
    lexicon: '词库纠错',
    ui: '界面交互',
    other: '其他意见'
  };

  const FEEDBACK_STATUS_LABELS = {
    pending: { text: '待处理', cls: 'is-pending' },
    replied: { text: '已回复', cls: 'is-replied' },
    resolved: { text: '已解决', cls: 'is-resolved' },
    ignored: { text: '已归档', cls: 'is-ignored' }
  };

  function syncFeedbackFieldAria(field, forceInvalid = false) {
    if (!field) return;
    const errorId = field.dataset ? field.dataset.error : '';
    const isInvalid = forceInvalid || (typeof field.matches === 'function' && field.matches(':user-invalid'));
    field.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
    field.classList.toggle('user-invalid-fallback', isInvalid);
    if (errorId) {
      const ids = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== errorId);
      if (isInvalid) ids.push(errorId);
      if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
      else field.removeAttribute('aria-describedby');
    }
  }

  function updateFeedbackCharCounter() {
    const ta = $('feedback-content');
    const counter = $('feedback-char-count');
    if (ta && counter) {
      counter.textContent = `${ta.value.length} / ${ta.maxLength || 1000}`;
    }
  }

  async function renderMyFeedbackHistory() {
    const sec = $('feedback-history-section');
    const listEl = $('feedback-history-list');
    if (!sec || !listEl) return;
    const auth = Bridge.getAuthState();
    if (auth.isGuest) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    listEl.innerHTML = '<div class="manifest-empty">加载中...</div>';
    const res = await Bridge.fetchMyFeedbackList(20);
    if (!res.ok || !Array.isArray(res.list) || res.list.length === 0) {
      listEl.innerHTML = '<div class="manifest-empty">暂无反馈记录</div>';
      return;
    }
    listEl.innerHTML = res.list.map(row => {
      const st = FEEDBACK_STATUS_LABELS[row.reply_status] || FEEDBACK_STATUS_LABELS.pending;
      const catLabel = FEEDBACK_CATEGORY_LABELS[row.category] || row.category || '其他';
      const dt = row.created_at ? new Date(row.created_at) : null;
      const ts = dt && !Number.isNaN(dt.getTime())
        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
        : '';
      return `
        <div class="feedback-history-card">
          <div class="feedback-history-top">
            <span class="feedback-cat-badge">${escapeHtml(catLabel)}</span>
            <span class="feedback-status-badge ${st.cls}">${escapeHtml(st.text)}</span>
            ${row.reward_mail_sent ? '<span class="feedback-reward-badge">已发谢礼邮件</span>' : ''}
            <span class="feedback-time tabular">${escapeHtml(ts)}</span>
          </div>
          <div class="feedback-history-content">${escapeHtml(row.content)}</div>
          ${row.admin_reply ? `<div class="feedback-admin-reply"><strong>官方回复：</strong>${escapeHtml(row.admin_reply)}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  function openFeedbackDialog() {
    const auth = Bridge.getAuthState();
    const userInput = $('feedback-username');
    const userHint = $('feedback-username-hint');
    const contentEl = $('feedback-content');
    const statusMsg = $('feedback-status-msg');

    if (userInput) {
      if (!auth.isGuest && auth.user) {
        userInput.value = auth.user.username;
        userInput.readOnly = true;
        if (userHint) userHint.textContent = `已绑定「${auth.user.username}」`;
      } else {
        userInput.readOnly = false;
        if (userHint) userHint.textContent = '选填，填写后可接收邮箱回复';
      }
    }
    if (contentEl) {
      contentEl.classList.remove('user-invalid-fallback');
      contentEl.setAttribute('aria-invalid', 'false');
      syncFeedbackFieldAria(contentEl, false);
    }
    if (statusMsg) {
      statusMsg.hidden = true;
      statusMsg.textContent = '';
      statusMsg.className = 'feedback-status-msg';
    }
    updateFeedbackCharCounter();
    openNativeDialog($('dialog-feedback'));
    renderMyFeedbackHistory();
  }

  /* ==========================================================================
     个人战绩档案弹窗 & 独立 Toy 云端危机排行榜渲染器
     ========================================================================== */
  function renderRecordsDialog() {
    const mount = $('records-content');
    if (!mount) return;

    const rec = Bridge.getRecord();
    const hasHistory = Boolean((rec.history && rec.history.length > 0) || rec.totalRuns > 0 || rec.clearedCount > 0);
    const clearBtn = $('btn-clear-records');
    if (clearBtn) {
      clearBtn.disabled = !hasHistory;
    }

    const subStatText = hasHistory
      ? `通关 ${rec.clearedCount} · 共 ${rec.totalRuns} 局`
      : '暂无对局记录';

    const bestTier = normalizeRankTier(rec.bestRankTier || rec.bestRank || 'F');
    const head = `
      <div class="record-row is-summary" data-rank="${bestTier}">
        <div class="record-row-main">
          <div class="record-summary-kicker">历史最佳</div>
          <div class="record-summary-stat tabular">${subStatText}</div>
        </div>
        <div class="record-best-score-wrap">
          <span class="record-rank-icon" data-rank="${bestTier}" aria-label="最佳评级 ${escapeHtml(rec.bestRank || 'F')}">${rankIconSvg(bestTier, 22)}</span>
          <span class="record-row-score tabular">${rec.bestScore}</span>
        </div>
      </div>
    `;
    if (!rec.history || rec.history.length === 0) {
      mount.innerHTML = head + '<div class="manifest-empty">暂无行动记录</div>';
      return;
    }
    const compactDomainLabel = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return '标准词库';
      return s.split('·')[0].trim() || s;
    };
    const rows = rec.history.map((h, i) => {
      const dt = new Date(h.finishedAt || Date.now());
      const ts = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      const scoreVal = h.victory ? h.crisisScore : h.attemptedScore;
      const rowTier = h.victory
        ? normalizeRankTier(h.rankTier || (h.isFullCombo && scoreVal < state.manager.maxPossibleScore ? 'v_fc' : '') || h.rankCode || Engine.getCrisisRank(scoreVal, state.manager.maxPossibleScore, true).tier)
        : 'fail';
      const domainShort = compactDomainLabel(h.domainLabel);
      const metaParts = [ts, `${h.contractCount} 项`];
      if (typeof h.accuracy === 'number' && h.accuracy > 0) metaParts.push(`首答 ${h.accuracy}%`);
      return `
        <div class="record-row ${h.victory ? 'is-win' : 'is-fail'}">
          <div class="record-row-main">
            <div class="record-row-title">
              <span class="record-status-pill ${h.victory ? 'is-win' : 'is-fail'}">${h.victory ? '通关' : '失败'}</span>
              <span>${escapeHtml(domainShort)}</span>
            </div>
            <div class="record-row-meta tabular">${metaParts.join(' · ')}</div>
          </div>
          <div class="record-row-right">
            ${h.victory ? `<span class="record-rank-icon is-mini" data-rank="${rowTier}" aria-hidden="true">${rankIconSvg(rowTier, 16)}</span>` : ''}
            <div class="record-row-score tabular ${h.victory ? '' : 'is-fail'}">${scoreVal}</div>
            ${Array.isArray(h.activeIds) && h.activeIds.length > 0 ? `<button type="button" class="md3-tonal-btn record-apply-btn" data-apply-history="${i}">复用</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
    mount.innerHTML = head + rows;
  }

  /* ==========================================================================
     单轨账号登录控制器（仅支持 B站账号 或 词迹账号二选一，均经 Supabase 与词迹同步）
     ========================================================================== */
  function syncAccountHeaderUI() {
    const auth = typeof Bridge.getAuthState === 'function' ? Bridge.getAuthState() : { isGuest: true, displayName: '游客' };
    const label = $('header-account-label');
    const btn = $('btn-open-account');
    if (label) {
      if (auth.isGuest) {
        label.textContent = auth.pendingSync ? '待同步' : '登录';
      } else {
        label.textContent = auth.displayName;
      }
    }
    if (btn) {
      btn.classList.toggle('is-guest-pending', Boolean(auth.isGuest && auth.pendingSync));
      btn.title = auth.isGuest
        ? '当前为游客状态，点击登录 B站账号或词迹账号以同步排行榜'
        : `已登录${auth.hasBili ? ' B站账号' : '词迹账号'}：${auth.displayName}（点击管理账号）`;
    }
  }

  function renderAccountDialog() {
    const auth = typeof Bridge.getAuthState === 'function' ? Bridge.getAuthState() : { isGuest: true };
    const hint = $('account-guest-hint');
    const activeCard = $('account-active-card');
    const loginOptions = $('account-login-options');

    if (hint) {
      if (auth.isGuest) {
        hint.classList.remove('is-synced');
        hint.textContent = auth.pendingSync
          ? '检测到本机待上传的成绩，请登录后同步成绩。'
          : '当前为游客状态，登录后可同步成绩。';
      } else {
        hint.classList.add('is-synced');
        hint.textContent = auth.hasBili
          ? '已使用「B站」账号登录，成绩将上传至 Toy 云存储，支持「官方榜」。'
          : '已使用「词迹」账号登录，成绩将上传至「词迹」服务器，支持「第三方榜」。';
      }
    }

    if (activeCard) activeCard.hidden = auth.isGuest;
    if (loginOptions) loginOptions.hidden = !auth.isGuest;

    if (!auth.isGuest && auth.user) {
      const activeTag = $('account-active-tag');
      const activeDesc = $('account-active-desc');
      const activeIdentity = $('account-active-identity');
      if (activeTag) {
        activeTag.textContent = auth.hasBili ? 'B站账号' : '词迹账号';
        activeTag.className = 'account-channel-tag ' + (auth.hasBili ? 'is-bili' : 'is-recite');
      }
      if (activeDesc) {
        activeDesc.textContent = auth.hasBili
          ? '最高成绩自动同步至 B站 Toy 云存储。已与词迹链接（用于领取活动奖励），云端不保存历史战绩。如需切换登录方式，请先退出当前账号。'
          : '最高成绩自动同步至词迹第三方榜（用于领取活动奖励），云端不保存历史战绩。仅 B站账号支持官方榜；如需切换登录方式，请先退出当前账号。';
      }
      if (activeIdentity) {
        const avatarHtml = auth.user.avatarUrl
          ? `<img class="account-avatar" src="${escapeHtml(auth.user.avatarUrl)}" alt="" referrerpolicy="no-referrer">`
          : `<span class="account-avatar-fallback ${auth.hasBili ? '' : 'is-recite'}">${auth.hasBili ? 'B' : '词'}</span>`;
        activeIdentity.innerHTML = `
          ${avatarHtml}
          <div class="account-id-text">
            <strong>${escapeHtml(auth.user.displayName)}</strong>
          </div>
        `;
      }
    } else {
      const biliStatus = $('account-bili-status');
      const biliDesc = $('account-bili-desc');
      const btnLinkBili = $('btn-account-link-bili');
      const reciteErr = $('recite-login-error');
      if (reciteErr) {
        reciteErr.hidden = true;
        reciteErr.textContent = '';
      }
      if (biliStatus) {
        biliStatus.textContent = auth.isToyEnv ? '一键登录' : '仅 B站 Toy 可用';
        biliStatus.className = 'account-status-pill is-unlinked';
      }
      if (biliDesc) {
        biliDesc.textContent = auth.isToyEnv
          ? '登录「B站」账号，成绩将上传至 Toy 云储存，支持官方榜。'
          : '当前处于非 B站 Toy 环境，请使用下方词迹账号登录。';
      }
      if (btnLinkBili) {
        btnLinkBili.disabled = !auth.isToyEnv;
      }
    }
  }

  function openAccountDialog(focusRecite = false) {
    renderAccountDialog();
    const dlg = $('dialog-account');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    if (focusRecite && Bridge.isGuest()) {
      const inp = $('recite-login-username');
      if (inp) setTimeout(() => inp.focus(), 50);
    }
  }

  async function handleLinkBiliAction(triggerBtn = null) {
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = '登录同步中...';
    }
    try {
      const res = await Bridge.linkBiliAccount();
      if (!res.ok) {
        showToast(res.message || 'B站账号登录失败', 2400);
        return false;
      }
      const syncedScore = Boolean(
        res.syncRes && (
          (res.syncRes.official && res.syncRes.official.rankSubmitted) ||
          (res.syncRes.thirdParty && res.syncRes.thirdParty.rankSubmitted)
        )
      );
      const nick = (res.user && res.user.displayName) || (res.profile && res.profile.nickname) || 'B站指挥官';
      showToast(syncedScore ? `已登录 B站账号「${nick}」，成绩已同步至排行榜` : `已登录 B站账号「${nick}」`, 2400);
      renderAccountDialog();
      syncAccountHeaderUI();
      scheduleSyncHeaderCompactMode();
      renderTelemetryConsole();
      if (state.screen === 'result') renderResultLeaderboard(true);
      const lbDlg = $('dialog-leaderboard');
      if (lbDlg && lbDlg.open) renderLeaderboardDialog(true);
      return true;
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = !Bridge.getAuthState().isToyEnv;
        triggerBtn.textContent = '使用 B站账号登录';
      }
    }
  }

  function syncLeaderboardTabButtons() {
    document.querySelectorAll('.lb-board-tab').forEach(btn => {
      const tab = btn.getAttribute('data-lb-tab');
      const active = tab === state.leaderboardTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function switchLeaderboardTab(nextTab) {
    if (nextTab !== 'official' && nextTab !== 'third_party') return;
    if (state.leaderboardTab === nextTab) return;
    state.leaderboardTab = nextTab;
    syncLeaderboardTabButtons();
    const lbDlg = $('dialog-leaderboard');
    if (lbDlg && lbDlg.open) renderLeaderboardDialog(false);
    if (state.screen === 'result') renderResultLeaderboard(false);
  }

  async function renderLeaderboardInto({ listEl, myRankEl, sourceEl, force = false }) {
    if (!listEl) return;
    const boardType = state.leaderboardTab === 'official' ? 'official' : 'third_party';
    syncLeaderboardTabButtons();

    listEl.innerHTML = `<div class="manifest-empty">正在读取${boardType === 'official' ? '官方榜单' : '第三方榜单'}...</div>`;

    const lb = await Bridge.fetchLeaderboard(boardType, force);
    const sourceLabels = {
      toy_cloud: '官方',
      toy_cloud_cache: '官方·缓存',
      official_mirror: '官方',
      supabase: '第三方',
      cached_snapshot: boardType === 'official' ? '官方·快照' : '第三方·快照',
      unavailable: '未连接',
      offline: '离线'
    };
    if (sourceEl) {
      sourceEl.textContent = sourceLabels[lb.source] || (boardType === 'official' ? '官方榜' : '第三方榜');
    }

    const auth = typeof Bridge.getAuthState === 'function' ? Bridge.getAuthState() : { isGuest: true };
    if (myRankEl) {
      const maxScore = state.manager.maxPossibleScore;
      const rec = Bridge.getRecord();
      if (boardType === 'official' && !auth.hasBili) {
        myRankEl.hidden = false;
        if (!auth.isToyEnv) {
          myRankEl.innerHTML = `<span>非 Toy 环境仅可查看官方榜</span>`;
        } else if (auth.isGuest) {
          myRankEl.innerHTML = `
            <span>当前为游客（仅查看，登录 B站账号后可上榜）</span>
            <button type="button" class="lb-inline-link-btn" data-lb-open-auth="official">去登录</button>
          `;
        } else {
          myRankEl.innerHTML = `<span>当前为词迹账号（仅查看，B站账号可上官方榜）</span>`;
        }
      } else if (lb.myRank && lb.myRank.ranked && lb.myRank.score > 0) {
        myRankEl.hidden = false;
        myRankEl.innerHTML = `
          <span>${boardType === 'official' ? '官方' : '第三方'}排位：<strong>#${lb.myRank.rank}</strong></span>
          <strong class="tabular">${lb.myRank.score} / ${maxScore}</strong>
        `;
      } else if (!lb.linked) {
        myRankEl.hidden = false;
        myRankEl.innerHTML = `
          <span>未登录账号（登录后自动上榜）</span>
          <button type="button" class="lb-inline-link-btn" data-lb-open-auth="${boardType}">去登录</button>
        `;
      } else if (rec.bestScore > 0) {
        myRankEl.hidden = false;
        myRankEl.innerHTML = `
          <span>本机最佳纪录 [${escapeHtml(rec.bestRank || 'F')}]</span>
          <strong class="tabular">${rec.bestScore} / ${maxScore}</strong>
        `;
      } else {
        myRankEl.hidden = true;
      }
    }

    if (!lb.list || lb.list.length === 0) {
      if (boardType === 'official' && !lb.supported) {
        listEl.innerHTML = '<div class="manifest-empty">官方榜暂不可用，请稍后重试或查看「第三方榜」。</div>';
      } else if (boardType === 'third_party' && !lb.supported) {
        listEl.innerHTML = '<div class="manifest-empty">第三方榜暂不可用</div>';
      } else {
        listEl.innerHTML = '<div class="manifest-empty">暂无记录</div>';
      }
      return;
    }

    const myName = auth.user ? auth.user.username : '';
    const maxPossibleScore = state.manager.maxPossibleScore;
    listEl.innerHTML = lb.list.map((row, idx) => {
      const r = Number(row.rank) || (idx + 1);
      const topCls = r === 1 ? 'is-top1' : (r === 2 ? 'is-top2' : (r === 3 ? 'is-top3' : ''));
      const displayName = row.nickname || row.username || '匿名指挥官';
      const isSelf = Boolean(
        row.isLocalSelf ||
        (myName && (row.username === myName || displayName === myName))
      );
      const numericScore = Math.max(0, Math.round(Number(row.score) || 0));
      const resolvedRankCode = row.rankCode || (
        numericScore > 0 && Engine && typeof Engine.getCrisisRank === 'function'
          ? Engine.getCrisisRank(numericScore, maxPossibleScore, true).code
          : ''
      );
      const rankTier = resolvedRankCode ? normalizeRankTier(resolvedRankCode) : '';
      const rankChip = resolvedRankCode
        ? `<span class="lb-grade-chip" data-rank="${rankTier}" title="评级 ${escapeHtml(resolvedRankCode)}" aria-label="评级 ${escapeHtml(resolvedRankCode)}">${rankIconSvg(rankTier, 17)}</span>`
        : '';
      return `
        <div class="lb-row ${topCls} ${isSelf ? 'is-self' : ''}">
          <div class="lb-row-left">
            <span class="lb-rank-badge tabular">${r}</span>
            <span class="lb-name">${escapeHtml(displayName)}</span>
          </div>
          <div class="lb-row-right">
            ${rankChip}
            <span class="lb-score tabular">${row.score}</span>
          </div>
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
      openNativeDialog($('dialog-presets'));
    });

    $('preset-dialog-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      applyPreset(btn.getAttribute('data-preset'));
      closeNativeDialog($('dialog-presets'));
    });

    $('btn-clear-all').addEventListener('click', () => {
      applyPreset('clear');
    });

    // 分享指标（直接复制配置码到剪贴板）& 导入指标
    $('btn-share-loadout').addEventListener('click', async () => {
      Audio.playKeyTap();
      const code = encodeLoadoutCode(Array.from(state.manager.activeIds));
      const ok = await copyTextToClipboard(code);
      const msg = ok ? `已复制配置码：${code}` : '复制失败，请检查剪贴板权限';
      showToast(msg);
      announce(msg);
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
    syncMistakeHeaderBadge();
      closeNativeDialog($('dialog-import-loadout'));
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

    // 右侧行动清单面板收起 / 展开
    const toggleSidebarBtn = $('btn-toggle-sidebar');
    if (toggleSidebarBtn) {
      toggleSidebarBtn.addEventListener('click', () => {
        setSidebarCollapsed(!state.sidebarCollapsed);
      });
    }
    const sidebarShellEl = $('manifest-sidebar-shell');
    if (sidebarShellEl) {
      sidebarShellEl.addEventListener('transitionend', (e) => {
        if (e.target === sidebarShellEl && (e.propertyName === 'inline-size' || e.propertyName === 'width' || e.propertyName === 'block-size' || e.propertyName === 'height')) {
          scheduleDrawConnectors();
          syncCanvasZoomSizer();
        }
      });
    }

    // 开始行动按钮
    $('btn-deploy-main').addEventListener('click', deployOperation);

    // 顶部功能按钮
    const btnTutorial = $('btn-open-tutorial');
    if (btnTutorial) {
      btnTutorial.addEventListener('click', () => {
        Audio.playKeyTap();
        if (Tutorial) Tutorial.start({ userInitiated: true });
      });
    }
    const btnBriefingReplay = $('btn-briefing-replay-tutorial');
    if (btnBriefingReplay) {
      btnBriefingReplay.addEventListener('click', async () => {
        Audio.playKeyTap();
        await closeNativeDialog($('dialog-briefing'), 'tutorial');
        if (Tutorial) Tutorial.start({ userInitiated: true });
      });
    }
    $('btn-open-briefing').addEventListener('click', () => {
      Audio.playKeyTap();
      openNativeDialog($('dialog-briefing'));
    });
    $('btn-open-records').addEventListener('click', () => {
      Audio.playKeyTap();
      openNativeDialog($('dialog-records'));
      renderRecordsDialog();
    });
    $('btn-clear-records').addEventListener('click', () => {
      Audio.playKeyTap();
      openNativeDialog($('dialog-clear-records'));
    });
    $('btn-open-account').addEventListener('click', () => {
      Audio.playKeyTap();
      openAccountDialog(false);
    });
    $('btn-account-link-bili').addEventListener('click', async () => {
      Audio.playKeyTap();
      await handleLinkBiliAction($('btn-account-link-bili'));
    });
    $('btn-account-logout').addEventListener('click', () => {
      Audio.playKeyTap();
      Bridge.logoutAccount();
      state.leaderboardTab = 'third_party';
      renderAccountDialog();
      syncAccountHeaderUI();
      scheduleSyncHeaderCompactMode();
      syncLeaderboardTabButtons();
      showToast('已退出账号登录');
      const lbDlg = $('dialog-leaderboard');
      if (lbDlg && lbDlg.open) renderLeaderboardDialog(false);
      if (state.screen === 'result') renderResultLeaderboard(false);
    });
    $('btn-account-sync-now').addEventListener('click', async () => {
      Audio.playKeyTap();
      const btn = $('btn-account-sync-now');
      if (btn) btn.disabled = true;
      try {
        const res = await Bridge.syncPendingRecordsAfterAuth();
        showToast(res && res.synced ? '排行榜成绩已同步至最新' : '当前暂无待同步的高分记录');
        renderTelemetryConsole();
        if (state.screen === 'result') renderResultLeaderboard(true);
      } finally {
        if (btn) btn.disabled = false;
      }
    });
    $('btn-toggle-recite-pwd').addEventListener('click', () => {
      const inp = $('recite-login-password');
      const btn = $('btn-toggle-recite-pwd');
      if (!inp || !btn) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.textContent = show ? '隐藏' : '显示';
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    });
    $('form-recite-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      Audio.playKeyTap();
      const userInp = $('recite-login-username');
      const pwdInp = $('recite-login-password');
      const errEl = $('recite-login-error');
      const submitBtn = $('btn-recite-login-submit');
      const username = userInp ? userInp.value.trim() : '';
      const password = pwdInp ? pwdInp.value.trim() : '';

      if (!username || !password) {
        if (errEl) {
          errEl.textContent = !username ? '请输入词迹用户名' : '请输入词迹账号密码';
          errEl.hidden = false;
        }
        if (!username && userInp) userInp.focus();
        else if (pwdInp) pwdInp.focus();
        return;
      }
      if (errEl) errEl.hidden = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '验证同步中...';
      }
      try {
        const res = await Bridge.loginReciteAccount(username, password);
        if (!res.ok) {
          if (errEl) {
            errEl.textContent = res.message || '登录失败，请检查用户名和密码';
            errEl.hidden = false;
          }
          return;
        }
        if (pwdInp) pwdInp.value = '';
        const syncedScore = res.syncRes && res.syncRes.thirdParty && res.syncRes.thirdParty.rankSubmitted;
        showToast(syncedScore ? `已登录词迹账号「${res.account.username}」，成绩已同步至第三方榜` : `已登录词迹账号「${res.account.username}」`, 2600);
        state.leaderboardTab = 'third_party';
        renderAccountDialog();
        syncAccountHeaderUI();
      scheduleSyncHeaderCompactMode();
        syncLeaderboardTabButtons();
        renderTelemetryConsole();
        if (state.screen === 'result') {
          renderResultLeaderboard(true);
        }
        const lbDlg = $('dialog-leaderboard');
        if (lbDlg && lbDlg.open) renderLeaderboardDialog(true);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '登录词迹账号';
        }
      }
    });

    // 官方榜 / 第三方榜分段切换 + 榜单内「去关联」快捷入口
    document.querySelectorAll('.lb-board-tab').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        Audio.playKeyTap();
        const tab = btn.getAttribute('data-lb-tab');
        switchLeaderboardTab(tab);
      });
    });
    ['dialog-lb-my-rank', 'result-lb-my-rank'].forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-lb-open-auth]');
        if (!btn) return;
        Audio.playKeyTap();
        const mode = btn.getAttribute('data-lb-open-auth');
        openAccountDialog(mode === 'third_party');
      });
    });

    window.addEventListener('crisis-auth-change', () => {
      syncAccountHeaderUI();
      scheduleSyncHeaderCompactMode();
      renderTelemetryConsole();
      const accDlg = $('dialog-account');
      if (accDlg && accDlg.open) renderAccountDialog();
    });

    $('btn-open-leaderboard').addEventListener('click', () => {
      Audio.playKeyTap();
      syncLeaderboardTabButtons();
      openNativeDialog($('dialog-leaderboard'));
      renderLeaderboardDialog(false);
    });
    const btnOpenMistakes = $('btn-open-mistakes');
    if (btnOpenMistakes) {
      btnOpenMistakes.addEventListener('click', () => {
        Audio.playKeyTap();
        openMistakeBookDialog();
      });
    }
    const btnOpenFeedback = $('btn-open-feedback');
    if (btnOpenFeedback) {
      btnOpenFeedback.addEventListener('click', () => {
        Audio.playKeyTap();
        openFeedbackDialog();
      });
    }
    document.querySelectorAll('[data-mistake-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-mistake-filter');
        if (!next || next === state.mistakeFilter) return;
        Audio.playKeyTap();
        state.mistakeFilter = next;
        renderMistakeBookDialog();
      });
    });
    document.querySelectorAll('[data-review-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-review-mode');
        if (!next || next === state.reviewTypeMode) return;
        Audio.playKeyTap();
        state.reviewTypeMode = next;
        renderMistakeBookDialog();
      });
    });
    const mistakesMount = $('mistakes-list-mount');
    if (mistakesMount) {
      mistakesMount.addEventListener('click', (e) => {
        const delBtn = e.target.closest('[data-remove-mistake-id]');
        if (!delBtn) return;
        const id = delBtn.getAttribute('data-remove-mistake-id');
        if (!id) return;
        Audio.playKeyTap();
        Bridge.removeMistakeItem(id);
        renderMistakeBookDialog();
        if (state.screen === 'result') renderResultLog();
        showToast('已从本地错题本移除', 1500);
      });
    }
    const btnStartReview = $('btn-start-mistake-review');
    if (btnStartReview) {
      btnStartReview.addEventListener('click', () => {
        Audio.playKeyTap();
        startMistakeReviewSession(state.mistakeFilter, state.reviewTypeMode);
      });
    }
    const btnClearMistakes = $('btn-clear-mistakes');
    if (btnClearMistakes) {
      btnClearMistakes.addEventListener('click', () => {
        Audio.playKeyTap();
        openNativeDialog($('dialog-clear-mistakes'));
      });
    }

    // 意见反馈表单交互与提交（遵循交互后校验 + IME 安全提交）
    const feedbackContentEl = $('feedback-content');
    if (feedbackContentEl) {
      feedbackContentEl.addEventListener('input', () => {
        updateFeedbackCharCounter();
        if (feedbackContentEl.getAttribute('aria-invalid') === 'true' && feedbackContentEl.value.trim().length >= 5) {
          syncFeedbackFieldAria(feedbackContentEl, false);
        }
      });
      feedbackContentEl.addEventListener('blur', () => {
        if (feedbackContentEl.value.length > 0 && feedbackContentEl.value.trim().length < 5) {
          syncFeedbackFieldAria(feedbackContentEl, true);
        }
      });
      feedbackContentEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          const form = $('form-feedback');
          if (form && typeof form.requestSubmit === 'function') form.requestSubmit();
        }
      });
    }
    const btnFeedbackRefresh = $('btn-feedback-refresh');
    if (btnFeedbackRefresh) {
      btnFeedbackRefresh.addEventListener('click', () => {
        Audio.playKeyTap();
        renderMyFeedbackHistory();
      });
    }
    const formFeedback = $('form-feedback');
    if (formFeedback) {
      formFeedback.addEventListener('submit', async (e) => {
        e.preventDefault();
        Audio.playKeyTap();
        const catChecked = formFeedback.querySelector('input[name="feedback_category"]:checked');
        const category = catChecked ? catChecked.value : 'other';
        const userInp = $('feedback-username');
        const contentInp = $('feedback-content');
        const attachChk = $('feedback-attach-context');
        const statusMsg = $('feedback-status-msg');
        const submitBtn = $('btn-feedback-submit');

        const content = contentInp ? contentInp.value.trim() : '';
        const username = userInp ? userInp.value.trim() : '';
        if (content.length < 5) {
          syncFeedbackFieldAria(contentInp, true);
          if (contentInp) contentInp.focus();
          return;
        }
        syncFeedbackFieldAria(contentInp, false);

        const panel = state.manager.computePanel();
        const contextMeta = (attachChk && attachChk.checked)
          ? {
              screen: state.screen,
              loadoutCode: encodeLoadoutCode(Array.from(state.manager.activeIds)),
              activeIds: Array.from(state.manager.activeIds),
              totalScore: panel.totalScore,
              rank: panel.rank && panel.rank.code,
              isMobile: Bridge.isMobileDevice(),
              isToy: Bridge.isToy(),
              viewport: `${window.innerWidth}x${window.innerHeight}`
            }
          : {};

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = Bridge.isToy() ? '安全检测与提交中...' : '提交中...';
        }
        if (statusMsg) {
          statusMsg.hidden = true;
          statusMsg.className = 'feedback-status-msg';
        }
        try {
          const res = await Bridge.submitFeedback({ category, content, username, contextMeta });
          if (!res.ok) {
            if (statusMsg) {
              statusMsg.textContent = res.message || '提交失败，请稍后重试';
              statusMsg.className = 'feedback-status-msg is-error';
              statusMsg.hidden = false;
            }
            return;
          }
          if (contentInp) {
            contentInp.value = '';
            syncFeedbackFieldAria(contentInp, false);
          }
          updateFeedbackCharCounter();
          if (statusMsg) {
            statusMsg.textContent = res.message || '反馈已提交，感谢支持！';
            statusMsg.className = 'feedback-status-msg is-ok';
            statusMsg.hidden = false;
          }
          showToast('反馈已提交', 2200);
          renderMyFeedbackHistory();
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '提交反馈';
          }
        }
      });
    }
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
      openNativeDialog($('dialog-settings'));
    });
    $('setting-page-scale').addEventListener('input', (e) => {
      const pct = Math.min(150, Math.max(80, Number(e.target.value) || 100));
      state.settings.pageScale = Math.round(pct) / 100;
      saveSettings();
      applySettings();
      syncSettingsDialogUI();
    });
    $('setting-mcq-double-confirm').addEventListener('change', (e) => {
      Audio.playKeyTap();
      state.settings.mcqDoubleConfirm = Boolean(e.target.checked);
      if (!state.settings.mcqDoubleConfirm) {
        state.mcqPendingIdx = -1;
      }
      saveSettings();
      applySettings();
      if (state.screen === 'battle' && state.session && state.session.status === 'running') {
        const q = state.session.getCurrentQuestion();
        const body = $('question-body');
        if (q && body && (q.type === 'word_mcq' || q.type === 'word_mcq_rev' || q.type === 'context_mcq' || q.type === 'exam') && !state.session.awaitingAdvance) {
          renderMcqBody(body, q);
        }
      }
    });
    $('setting-phrase-autosubmit').addEventListener('change', (e) => {
      Audio.playKeyTap();
      state.settings.phraseAutoSubmit = Boolean(e.target.checked);
      saveSettings();
      applySettings();
      if (state.screen === 'battle' && state.session && state.session.status === 'running') {
        const q = state.session.getCurrentQuestion();
        if (q && q.type === 'phrase') paintPhraseUI();
      }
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
    const autoSaveMistakesChk = $('setting-auto-save-mistakes');
    if (autoSaveMistakesChk) {
      autoSaveMistakesChk.addEventListener('change', (e) => {
        Audio.playKeyTap();
        state.settings.autoSaveMistakes = Boolean(e.target.checked);
        saveSettings();
      });
    }
    document.querySelectorAll('[data-setting-quality]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qVal = btn.getAttribute('data-setting-quality');
        if (qVal !== 'low' && qVal !== 'medium' && qVal !== 'high') return;
        if (state.settings.graphicsQuality === qVal) return;
        Audio.playKeyTap();
        state.settings.graphicsQuality = qVal;
        saveSettings();
        applySettings();
        syncSettingsDialogUI();
      });
    });
    document.querySelectorAll('[data-setting-fps]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fpsVal = parseInt(btn.getAttribute('data-setting-fps'), 10);
        if (fpsVal !== 30 && fpsVal !== 60 && fpsVal !== 0) return;
        if (state.settings.targetFps === fpsVal) return;
        Audio.playKeyTap();
        state.settings.targetFps = fpsVal;
        saveSettings();
        applySettings();
        syncSettingsDialogUI();
      });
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

    // 顶栏返回按钮（大厅返回词迹，结算页返回调整指标）
    syncBackButtonForScreen();
    $('btn-back-recite').addEventListener('click', () => {
      if (state.screen === 'result') {
        returnToLobbyWithTransition();
      } else {
        returnToReciteWithTransition();
      }
    });

    // 中止作战（复习模式下直接结束并展示复习总结或返回大厅）
    $('btn-abort-battle').addEventListener('click', () => {
      Audio.playKeyTap();
      if (state.session && state.session.isReviewMode) {
        if (state.session.log.length > 0) {
          finishBattle();
        } else {
          stopBattleLoop();
          state.isReviewBattle = false;
          state.session = null;
          setScreen('lobby');
          renderLobby();
        }
        return;
      }
      openNativeDialog($('dialog-abort'));
    });

    // 跳过本题键（直接视为答错）
    const skipBtn = $('btn-skip-question');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        handleSkipQuestion();
      });
    }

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
    syncMistakeHeaderBadge();
        closeNativeDialog($('dialog-records'));
        if (state.screen !== 'lobby') setScreen('lobby');
        showToast(`已复用历史配置（${item.activeIds.length} 项）`);
      }
    });

    // 作战区交互委托（软键盘采用 pointerdown 零延迟触发 + 长按退格连删，显著优化手机端打字手感）
    let _lastKbPointerDownAt = 0;
    let _activeKbBtn = null;
    let _backHoldTimer = null;
    let _backRepeatTimer = null;

    const clearKbHold = () => {
      if (_backHoldTimer) { clearTimeout(_backHoldTimer); _backHoldTimer = null; }
      if (_backRepeatTimer) { clearInterval(_backRepeatTimer); _backRepeatTimer = null; }
      if (_activeKbBtn) {
        _activeKbBtn.classList.remove('is-pressed');
        _activeKbBtn = null;
      }
    };

    const fireKbKey = (k) => {
      if (k === 'CLEAR') clearSpellInput();
      else if (k === 'BACK') handleSpellBackspace();
      else if (k) appendSpellChar(k);
    };

    const qBodyEl = $('question-body');
    qBodyEl.addEventListener('pointerdown', (e) => {
      const kbBtn = e.target.closest('.kb-key');
      if (!kbBtn || kbBtn.disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      clearKbHold();
      _lastKbPointerDownAt = performance.now();
      _activeKbBtn = kbBtn;
      kbBtn.classList.add('is-pressed');

      const k = kbBtn.getAttribute('data-kb-key');
      fireKbKey(k);

      // 非「落子无悔」状态下，长按退格键支持连续快速删除
      if (k === 'BACK' && state.session && !state.session.has('sen_noback')) {
        _backHoldTimer = setTimeout(() => {
          _backRepeatTimer = setInterval(() => {
            if (!state.session || state.session.status !== 'running' || state.spellValue.length === 0) {
              clearKbHold();
              return;
            }
            handleSpellBackspace();
          }, 70);
        }, 320);
      }
    });

    qBodyEl.addEventListener('pointerup', clearKbHold);
    qBodyEl.addEventListener('pointercancel', clearKbHold);
    qBodyEl.addEventListener('pointerleave', clearKbHold);

    qBodyEl.addEventListener('click', (e) => {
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

      const spellSlotBtn = e.target.closest('.spell-char-slot[data-spell-slot]');
      if (spellSlotBtn) {
        const sIdx = parseInt(spellSlotBtn.getAttribute('data-spell-slot'), 10);
        if (!Number.isNaN(sIdx)) setSpellCursor(sIdx, true);
        return;
      }

      const kbBtn = e.target.closest('.kb-key');
      if (kbBtn && !kbBtn.disabled) {
        // 指针事件已即时触发过则跳过合成 click；保留键盘无障碍激活 (Enter/Space)
        if (performance.now() - _lastKbPointerDownAt < 450) return;
        const k = kbBtn.getAttribute('data-kb-key');
        fireKbKey(k);
      }
    });

    // 结算页按钮（含错题本存入、单题增删、一键移出已掌握错题）
    $('btn-log-all').addEventListener('click', () => {
      state.logFilter = 'all';
      renderResultLog();
    });
    $('btn-log-mistakes').addEventListener('click', () => {
      state.logFilter = 'mistakes';
      renderResultLog();
    });
    const btnSaveAllMistakes = $('btn-save-all-mistakes');
    if (btnSaveAllMistakes) {
      btnSaveAllMistakes.addEventListener('click', () => {
        if (!state.lastSummary) return;
        const cands = getUnsavedMistakesFromSummary(state.lastSummary);
        if (cands.length === 0) return;
        Audio.playKeyTap();
        const res = Bridge.saveMistakeItems(cands);
        syncMistakeHeaderBadge();
        renderResultLog();
        showToast(`已存入 ${res.addedCount} 道新错题至本地错题本（共 ${res.total} 题）`, 2200);
      });
    }
    const btnResultOpenMistakes = $('btn-result-open-mistakes');
    if (btnResultOpenMistakes) {
      btnResultOpenMistakes.addEventListener('click', () => {
        Audio.playKeyTap();
        openMistakeBookDialog();
      });
    }
    const btnRemoveMastered = $('btn-remove-mastered');
    if (btnRemoveMastered) {
      btnRemoveMastered.addEventListener('click', () => {
        if (!state.lastSummary || !state.lastSummary.isReviewMode) return;
        const masteredIds = getMasteredMistakeIdsFromSummary(state.lastSummary);
        if (masteredIds.length === 0) return;
        Audio.playKeyTap();
        Bridge.removeMistakeItems(masteredIds);
        syncMistakeHeaderBadge();
        renderResultScreen(state.lastSummary, false, false);
        showToast(`已从本地错题本移出 ${masteredIds.length} 道已掌握错题`, 2200);
      });
    }
    const resultLogList = $('result-log-list');
    if (resultLogList) {
      resultLogList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-toggle-mistake-idx]');
        if (!btn || !state.lastSummary) return;
        const idx = parseInt(btn.getAttribute('data-toggle-mistake-idx'), 10);
        const item = state.lastSummary.log && state.lastSummary.log[idx];
        if (!item) return;
        Audio.playKeyTap();
        const mId = item.mistakeId || Bridge.buildMistakeId(item);
        if (Bridge.hasMistakeItem(mId)) {
          Bridge.removeMistakeItem(mId);
          showToast(`已从本地错题本移除「${item.word}」`, 1500);
        } else {
          Bridge.saveMistakeItems([item]);
          showToast(`已保存「${item.word}」至本地错题本`, 1500);
        }
        syncMistakeHeaderBadge();
        renderResultLog();
      });
    }
    $('btn-retry-same').addEventListener('click', () => {
      if (state.lastSummary && state.lastSummary.isReviewMode) {
        if (Bridge.getMistakeBook().length > 0) {
          startMistakeReviewSession(state.mistakeFilter, state.reviewTypeMode);
        } else {
          showToast('错题本已全部清空，干得漂亮！');
          returnToLobbyWithTransition();
        }
        return;
      }
      deployOperation();
    });
    $('btn-back-lobby').addEventListener('click', () => returnToLobbyWithTransition());

    // 监听窗口尺寸与旋转变更，确保 SVG 连线与缩放画布始终精准对齐
    window.addEventListener('resize', () => {
      scheduleDrawConnectors();
      syncCanvasZoomSizer();
    }, { passive: true });
    window.addEventListener('crisis-layout-change', () => {
      scheduleDrawConnectors();
      syncCanvasZoomSizer();
    });
    if (typeof ResizeObserver === 'function') {
      const stageInner = $('graph-stage-inner');
      const scrollViewport = $('graph-scroll-viewport');
      const ro = new ResizeObserver(() => {
        scheduleDrawConnectors();
        syncCanvasZoomSizer();
      });
      if (stageInner) ro.observe(stageInner);
      if (scrollViewport) ro.observe(scrollViewport);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        scheduleDrawConnectors();
        syncCanvasZoomSizer();
      }).catch(() => {});
    }

    // 全局战斗、大厅、结算页快捷键（兼容中文输入法 e.code 兜底 + Ctrl/Shift+Backspace 一键清空）
    const resolveShortcutKey = (e) => {
      if (e.key && e.key !== 'Process' && e.key !== 'Unidentified') return e.key;
      const code = String(e.code || '');
      if (/^Key([A-Z])$/.test(code)) return RegExp.$1.toLowerCase();
      if (/^Digit([0-9])$/.test(code)) return RegExp.$1;
      if (/^Numpad([0-9])$/.test(code)) return RegExp.$1;
      if (code === 'Enter' || code === 'NumpadEnter') return 'Enter';
      if (code === 'Backspace') return 'Backspace';
      if (code === 'Delete') return 'Delete';
      if (code === 'Escape') return 'Escape';
      if (code === 'Space') return ' ';
      if (code === 'Minus') return '-';
      if (code === 'Quote') return "'";
      return e.key || '';
    };

    const isEditableFieldFocused = (excludeSpellHidden = false) => {
      const ae = document.activeElement;
      if (!ae) return false;
      if (excludeSpellHidden && ae.id === 'spell-hidden-input') return false;
      const tag = String(ae.tagName || '').toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(ae.isContentEditable);
    };

    const triggerRetrySameAction = () => {
      if (state.lastSummary && state.lastSummary.isReviewMode) {
        if (Bridge.getMistakeBook().length > 0) {
          startMistakeReviewSession(state.mistakeFilter, state.reviewTypeMode);
        } else {
          showToast('错题本已全部清空，干得漂亮！');
          returnToLobbyWithTransition();
        }
        return;
      }
      deployOperation();
    };

    document.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog.md3-dialog[open]')) return;
      if (Tutorial && (Tutorial.isBattlePaused() || Tutorial.isCardVisible())) return;

      const physKey = resolveShortcutKey(e);
      const physLower = String(physKey || '').toLowerCase();

      // 1. Ctrl / Shift + Backspace：战斗内词组搭配与默写题一键清空
      if (state.screen === 'battle' && state.session && state.session.status === 'running' && (physKey === 'Backspace' || e.code === 'Backspace') && (e.ctrlKey || e.metaKey || e.shiftKey)) {
        const curQ = state.session.getCurrentQuestion();
        if (curQ && (curQ.type === 'spell' || curQ.type === 'phrase_spell')) {
          e.preventDefault();
          const hi = $('spell-hidden-input');
          if (hi) hi.value = '';
          flashVirtualKbKey('CLEAR');
          clearSpellInput();
          return;
        }
        if (curQ && curQ.type === 'phrase') {
          e.preventDefault();
          clearPhraseSlots();
          return;
        }
      }

      // 2. 大厅快捷键：S 或 Ctrl+Enter 开始行动
      if (state.screen === 'lobby') {
        if ((e.ctrlKey || e.metaKey) && (physKey === 'Enter' || e.code === 'Enter')) {
          e.preventDefault();
          deployOperation();
          return;
        }
        if (!e.ctrlKey && !e.metaKey && !e.altKey && !isEditableFieldFocused(false)) {
          if (physLower === 's') {
            e.preventDefault();
            deployOperation();
            return;
          }
        }
        return;
      }

      // 3. 结算页快捷键（无需开启全键盘模式也可用）：R / Enter 再次行动，L / Esc 调整指标
      if (state.screen === 'result') {
        if ((e.ctrlKey || e.metaKey) && (physKey === 'Enter' || e.code === 'Enter')) {
          e.preventDefault();
          triggerRetrySameAction();
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey || isEditableFieldFocused(false)) return;
        const ae = document.activeElement;
        const onInteractive = Boolean(ae && ae !== document.body && ae.closest('button, a, summary, input, textarea'));
        if (physLower === 'r' || (physKey === 'Enter' && !onInteractive)) {
          e.preventDefault();
          triggerRetrySameAction();
        } else if (physLower === 'l' || physKey === 'Escape') {
          e.preventDefault();
          returnToLobbyWithTransition();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (state.screen !== 'battle' || !state.session || state.session.status !== 'running') return;

      const q = state.session.getCurrentQuestion();
      if (!q) return;
      const isFullKbd = Boolean(state.settings.fullKeyboardMode);

      if (q.type === 'word_mcq' || q.type === 'word_mcq_rev' || q.type === 'context_mcq' || q.type === 'exam') {
        if (physKey === 'Escape' && state.mcqPendingIdx >= 0) {
          e.preventDefault();
          Audio.playKeyTap();
          setMcqPendingConfirm(-1);
          return;
        }
        const numMap = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5 };
        const alphaMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 };
        const idx = physLower in numMap ? numMap[physLower] : (physLower in alphaMap ? alphaMap[physLower] : -1);
        if (idx >= 0 && idx < q.options.length) {
          e.preventDefault();
          handleMcqChoice(idx);
          return;
        }
        if ((physKey === 'Enter' || physKey === ' ') && state.settings.mcqDoubleConfirm && state.mcqPendingIdx >= 0 && state.mcqPendingIdx < q.options.length) {
          e.preventDefault();
          handleMcqChoice(state.mcqPendingIdx);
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
          } else if ((physKey === 'Enter' || physKey === ' ') && state.mcqCursorIdx >= 0 && state.mcqCursorIdx < q.options.length) {
            e.preventDefault();
            handleMcqChoice(state.mcqCursorIdx);
          }
        }
        return;
      }

      if (q.type === 'phrase') {
        if (physKey === 'Backspace') {
          e.preventDefault();
          popLastPhraseSlot();
          return;
        }
        if (physKey === 'Escape') {
          e.preventDefault();
          clearPhraseSlots();
          return;
        }
        if (physKey === 'Enter') {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          handlePhraseSubmit();
          return;
        }
        if (isFullKbd) {
          const numIdx = /^[1-9]$/.test(physKey) ? (parseInt(physKey, 10) - 1) : -1;
          const alphaMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 6, h: 7, i: 8 };
          const chipIdx = numIdx >= 0 ? numIdx : (physLower in alphaMap ? alphaMap[physLower] : -1);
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
          } else if (physKey === ' ' && state.phraseChipCursorIdx >= 0 && state.phraseChipCursorIdx < q.chips.length) {
            const chip = q.chips[state.phraseChipCursorIdx];
            if (chip && !state.phrasePlaced.includes(chip.id)) {
              e.preventDefault();
              placePhraseChip(chip.id);
            }
          }
        }
        return;
      }

      if (q.type === 'spell' || q.type === 'phrase_spell') {
        const hiddenInput = $('spell-hidden-input');
        if (physKey === 'Backspace' || physKey === 'Delete') {
          flashVirtualKbKey('BACK');
        } else if (physKey === 'Escape') {
          flashVirtualKbKey('CLEAR');
        } else if (/^[a-zA-Z]$/.test(physKey)) {
          flashVirtualKbKey(physLower);
        }
        if (document.activeElement !== hiddenInput) {
          const noBack = state.session.has('sen_noback');
          if (physKey === 'Enter') {
            e.preventDefault();
            handleSpellSubmit();
          } else if (physKey === 'Backspace' || physKey === 'Delete') {
            e.preventDefault();
            handleSpellBackspace(physKey === 'Delete');
          } else if (!noBack && e.key === 'ArrowLeft') {
            e.preventDefault();
            setSpellCursor(state.spellCursor - 1);
          } else if (!noBack && e.key === 'ArrowRight') {
            e.preventDefault();
            setSpellCursor(state.spellCursor + 1);
          } else if (!noBack && e.key === 'Home') {
            e.preventDefault();
            setSpellCursor(0);
          } else if (!noBack && e.key === 'End') {
            e.preventDefault();
            setSpellCursor(state.spellTargetLen);
          } else if (physKey === 'Escape') {
            e.preventDefault();
            clearSpellInput();
          } else if (q.type === 'phrase_spell' && physKey === ' ') {
            e.preventDefault();
          } else if (/^[a-zA-Z'-]$/.test(physKey)) {
            e.preventDefault();
            appendSpellChar(physKey);
          }
        }
      }
    });
  }

  /* ==========================================================================
     设置控制器（智能设备缩放 · 词组自动提交 · 全键盘模式）
     ========================================================================== */
  function syncRangeSliderCss(slider) {
    if (!slider) return;
    slider.style.setProperty('--attr-min', slider.min || '0');
    slider.style.setProperty('--attr-max', slider.max || '100');
    slider.style.setProperty('--control-value', slider.value || '100');
    slider.setAttribute('aria-valuetext', `${slider.value}%`);
  }

  function getEffectivePageScale() {
    if (typeof state.settings.pageScale === 'number' && !Number.isNaN(state.settings.pageScale)) {
      return Math.min(1.5, Math.max(0.8, state.settings.pageScale));
    }
    return 1;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.settings.pageScale = (typeof parsed.pageScale === 'number' && !Number.isNaN(parsed.pageScale))
          ? Math.min(1.5, Math.max(0.8, parsed.pageScale))
          : 1;
        if (!parsed.mcqConfirmDefaultV2) {
          state.settings.mcqDoubleConfirm = true;
          state.settings.mcqConfirmDefaultV2 = true;
          saveSettings();
        } else {
          state.settings.mcqDoubleConfirm = typeof parsed.mcqDoubleConfirm === 'boolean' ? parsed.mcqDoubleConfirm : true;
          state.settings.mcqConfirmDefaultV2 = true;
        }
        state.settings.phraseAutoSubmit = Boolean(parsed.phraseAutoSubmit);
        state.settings.fullKeyboardMode = Boolean(parsed.fullKeyboardMode);
        state.settings.autoSaveMistakes = Boolean(parsed.autoSaveMistakes);
        state.settings.graphicsQuality = (parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'medium' || parsed.graphicsQuality === 'high')
          ? parsed.graphicsQuality
          : 'high';
        state.settings.targetFps = (parsed.targetFps === 30 || parsed.targetFps === 60 || parsed.targetFps === 0)
          ? parsed.targetFps
          : 0;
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
    const root = document.documentElement;
    root.style.setProperty('--page-scale', String(scale));
    root.setAttribute('data-quality', state.settings.graphicsQuality || 'high');
    root.setAttribute('data-fps', String(state.settings.targetFps || 0));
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

  const QUALITY_HINTS = {
    low: '关闭背景矢量场景、毛玻璃与弹窗动效',
    medium: '关闭毛玻璃与背景动画，弹窗仅保留轻量淡入淡出',
    high: '完整光影、毛玻璃、弹窗缩放动效与动态战术氛围'
  };

  function syncSettingsDialogUI() {
    const eff = getEffectivePageScale();
    const effPct = Math.round(eff * 100);

    const slider = $('setting-page-scale');
    if (slider) {
      slider.value = String(effPct);
      syncRangeSliderCss(slider);
    }
    const valEl = $('setting-scale-val');
    if (valEl) valEl.textContent = `${effPct}%`;

    const mcqConfirm = $('setting-mcq-double-confirm');
    if (mcqConfirm) mcqConfirm.checked = Boolean(state.settings.mcqDoubleConfirm);
    const autoSub = $('setting-phrase-autosubmit');
    if (autoSub) autoSub.checked = Boolean(state.settings.phraseAutoSubmit);
    const fullKbd = $('setting-full-keyboard');
    if (fullKbd) fullKbd.checked = Boolean(state.settings.fullKeyboardMode);
    const autoSaveMistakes = $('setting-auto-save-mistakes');
    if (autoSaveMistakes) autoSaveMistakes.checked = Boolean(state.settings.autoSaveMistakes);

    const curQuality = state.settings.graphicsQuality || 'high';
    document.querySelectorAll('[data-setting-quality]').forEach(btn => {
      const active = btn.getAttribute('data-setting-quality') === curQuality;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    const qHint = $('setting-quality-hint');
    if (qHint) qHint.textContent = QUALITY_HINTS[curQuality] || QUALITY_HINTS.high;

    const curFps = Number(state.settings.targetFps) || 0;
    document.querySelectorAll('[data-setting-fps]').forEach(btn => {
      const active = parseInt(btn.getAttribute('data-setting-fps'), 10) === curFps;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    const fpsHint = $('setting-fps-hint');
  }

  /* ==========================================================================
     画布控制：电脑端滑动条 + 右下角缩放滑动条 / 手机端自由平移与双指缩放
     （优先使用原生 CSS zoom 重光栅化矢量/文字，彻底避免放大后“必选”/“需前置条件”/引导线模糊）
     ========================================================================== */
  const SUPPORTS_CSS_ZOOM = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('zoom', '1.25');

  function syncCanvasZoomSizer() {
    const sizer = $('graph-zoom-sizer');
    const stageInner = $('graph-stage-inner');
    if (!sizer || !stageInner) return;

    if (Bridge.isMobileDevice()) {
      sizer.style.inlineSize = '';
      sizer.style.blockSize = '';
      applyMobileCanvasTransform(false);
      return;
    }

    const z = state.canvasZoom;
    stageInner.classList.remove('is-gesturing');
    if (SUPPORTS_CSS_ZOOM) {
      stageInner.style.transform = '';
      stageInner.style.transformOrigin = '';
      stageInner.style.zoom = z === 1 ? '' : String(z);
      sizer.style.inlineSize = 'max-content';
      sizer.style.blockSize = 'max-content';
      sizer.style.overflow = 'visible';
      return;
    }

    sizer.style.overflow = '';
    stageInner.style.zoom = '';
    stageInner.style.transformOrigin = 'top left';
    stageInner.style.transform = z === 1 ? '' : `scale(${z})`;
    const baseW = stageInner.offsetWidth || 0;
    const baseH = stageInner.offsetHeight || 0;
    if (baseW > 0 && baseH > 0) {
      const nextW = `${Math.ceil(baseW * z)}px`;
      const nextH = `${Math.ceil(baseH * z)}px`;
      if (sizer.style.inlineSize !== nextW) sizer.style.inlineSize = nextW;
      if (sizer.style.blockSize !== nextH) sizer.style.blockSize = nextH;
    }
  }

  function setSidebarCollapsed(collapsed, { silent = false } = {}) {
    const next = Boolean(collapsed);
    state.sidebarCollapsed = next;
    const workspace = $('lobby-workspace');
    const sidebarInner = $('manifest-sidebar-inner');
    const toggleBtn = $('btn-toggle-sidebar');
    const badgeEl = $('sidebar-toggle-badge');

    if (workspace) {
      workspace.classList.toggle('is-sidebar-collapsed', next);
    }
    if (sidebarInner) {
      sidebarInner.inert = next;
      sidebarInner.setAttribute('aria-hidden', next ? 'true' : 'false');
    }
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', next ? 'false' : 'true');
      const label = next ? '展开行动清单面板' : '收起行动清单面板';
      toggleBtn.setAttribute('aria-label', label);
      toggleBtn.title = next ? '展开右侧清单' : '收起右侧清单';
    }
    if (badgeEl) {
      badgeEl.hidden = !next;
    }
    if (!silent) {
      Audio.playKeyTap();
      announce(next ? '已收起右侧行动清单面板' : '已展开右侧行动清单面板');
    }
    scheduleDrawConnectors();
    syncCanvasZoomSizer();
    setTimeout(() => {
      scheduleDrawConnectors();
      syncCanvasZoomSizer();
    }, 280);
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

  function applyMobileCanvasTransform(isGesturing = false) {
    const stageInner = $('graph-stage-inner');
    if (!stageInner || !Bridge.isMobileDevice()) return;
    const clamped = clampMobilePan(state.mobilePanX, state.mobilePanY, state.mobileScale);
    state.mobilePanX = clamped.x;
    state.mobilePanY = clamped.y;
    stageInner.style.transformOrigin = '0 0';

    if (isGesturing) {
      stageInner.classList.add('is-gesturing');
      stageInner.style.zoom = '';
      stageInner.style.transform = `translate3d(${clamped.x.toFixed(1)}px, ${clamped.y.toFixed(1)}px, 0) scale(${state.mobileScale.toFixed(3)})`;
    } else {
      stageInner.classList.remove('is-gesturing');
      if (SUPPORTS_CSS_ZOOM) {
        const s = state.mobileScale || 1;
        stageInner.style.zoom = Math.abs(s - 1) < 0.002 ? '' : s.toFixed(3);
        const tx = clamped.x / s;
        const ty = clamped.y / s;
        stageInner.style.transform = (Math.abs(tx) < 0.1 && Math.abs(ty) < 0.1)
          ? ''
          : `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
      } else {
        stageInner.style.zoom = '';
        stageInner.style.transform = `translate(${clamped.x.toFixed(1)}px, ${clamped.y.toFixed(1)}px) scale(${state.mobileScale.toFixed(3)})`;
      }
    }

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
    applyMobileCanvasTransform(false);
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
          applyMobileCanvasTransform(true);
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
        applyMobileCanvasTransform(true);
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
        const wasDragging = dragging;
        dragging = false;
        vp.classList.remove('is-panning');
        if (wasDragging) {
          applyMobileCanvasTransform(false);
        }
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
     结算页 -> 大厅（调整指标）过渡 & 进入/返回词迹 deploy-loader 过渡动画
     ========================================================================== */
  let _isReturningToLobby = false;
  async function returnToLobbyWithTransition() {
    if (_isReturningToLobby || state.screen === 'lobby') return;
    _isReturningToLobby = true;
    Audio.playKeyTap();

    const curtain = $('result-transition-curtain');
    const reduced = isLowMotionOrLowQuality();
    try {
      if (!curtain || reduced) {
        renderLobby();
    syncMistakeHeaderBadge();
        setScreen('lobby');
        return;
      }

      const panel = state.manager.computePanel();
      curtain.className = 'result-transition-curtain is-lobby-return';
      const kicker = $('rtc-kicker');
      const title = $('rtc-title');
      const rank = $('rtc-rank');
      if (kicker) kicker.textContent = 'TACTICAL RECONFIG';
      if (title) title.textContent = '调整指标';
      if (rank) {
        rank.removeAttribute('data-rank');
        rank.textContent = `${panel.totalScore} PT`;
      }

      curtain.hidden = false;
      void curtain.offsetWidth;
      curtain.classList.add('is-closing');

      await new Promise((r) => setTimeout(r, 340));
      renderLobby();
    syncMistakeHeaderBadge();
      setScreen('lobby');
      await waitTwoFrames();
      await new Promise((r) => setTimeout(r, 120));

      curtain.classList.remove('is-closing');
      curtain.classList.add('is-opening');
      await new Promise((r) => setTimeout(r, 380));

      curtain.classList.remove('is-opening', 'is-lobby-return');
      curtain.hidden = true;
    } finally {
      _isReturningToLobby = false;
    }
  }

  async function playEnterDeployLoader(initPromise) {
    const root = document.documentElement;
    const loader = $('deploy-loader');
    const barEl = $('loader-progressbar');
    const fillEl = $('loader-fill');
    const reduced = isLowMotionOrLowQuality();

    try { sessionStorage.removeItem('recite_crisis_transition'); } catch (_) {}

    if (!loader || !barEl || !fillEl || reduced) {
      try { await initPromise; } catch (_) {}
      root.removeAttribute('data-boot-loader');
      if (loader) {
        loader.classList.remove('is-visible');
        loader.hidden = true;
      }
      return;
    }

    try {
      // 保持进入过渡期间右上角隐藏且提示与底栏文字完全静态，不发生任何内容跳变
      const readout = $('loader-mission-readout');
      if (readout) readout.hidden = true;

      fillEl.style.transform = 'scaleX(0.12)';
      barEl.setAttribute('aria-valuenow', '12');
      loader.hidden = false;
      loader.classList.add('is-visible');

      let initDone = false;
      const cappedInit = Promise.race([
        Promise.resolve(initPromise).catch(() => {}),
        new Promise((r) => setTimeout(r, 420))
      ]);
      cappedInit.then(() => { initDone = true; });

      const minDurationMs = 240;
      const startTs = performance.now();
      let lastDrawTs = 0;
      let lastPct = -1;
      await new Promise((resolve) => {
        const tick = (now) => {
          const minInterval = getTargetFrameIntervalMs();
          if (minInterval > 0 && lastDrawTs > 0 && (now - lastDrawTs) < minInterval) {
            requestAnimationFrame(tick);
            return;
          }
          lastDrawTs = now;
          const elapsed = now - startTs;
          const timeRatio = Math.min(1, elapsed / minDurationMs);
          const eased = 1 - Math.pow(1 - timeRatio, 2.2);
          const pct = initDone ? Math.round(18 + eased * 82) : Math.min(92, Math.round(18 + eased * 74));
          if (pct !== lastPct) {
            lastPct = pct;
            fillEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
            barEl.setAttribute('aria-valuenow', String(pct));
          }

          if (initDone && elapsed >= minDurationMs) {
            fillEl.style.transform = 'scaleX(1)';
            barEl.setAttribute('aria-valuenow', '100');
            setTimeout(resolve, 45);
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      await waitTwoFrames();
      root.removeAttribute('data-boot-loader');
      void loader.offsetWidth;
      loader.classList.remove('is-visible');
      await waitForFadeOut(loader, 200);
      loader.hidden = true;
    } catch (err) {
      console.error('[Crisis] Enter deploy-loader error:', err);
      root.removeAttribute('data-boot-loader');
      loader.classList.remove('is-visible');
      loader.hidden = true;
    }
  }

  let _isLeavingToRecite = false;
  async function returnToReciteWithTransition() {
    if (_isLeavingToRecite) return;
    _isLeavingToRecite = true;
    Audio.playKeyTap();

    const loader = $('deploy-loader');
    const barEl = $('loader-progressbar');
    const fillEl = $('loader-fill');
    const reduced = isLowMotionOrLowQuality();

    const prepareReturnLoader = (initialPct) => {
      if (!loader || !barEl || !fillEl) return;
      const readout = $('loader-mission-readout');
      if (readout) readout.hidden = true;
      $('loader-tip-title').textContent = '返回词迹主站';
      $('loader-tip-body').textContent = '即将回到词迹活动详情页。';
      $('loader-foot-status').textContent = 'RETURNING TO ACTIVITY DETAIL';
      fillEl.style.transform = `scaleX(${(initialPct / 100).toFixed(3)})`;
      barEl.setAttribute('aria-valuenow', String(initialPct));
      loader.hidden = false;
      void loader.offsetWidth;
      loader.classList.add('is-visible');
    };

    try {
      sessionStorage.setItem('recite_crisis_transition', JSON.stringify({
        dir: 'exit',
        mode: 'deploy-loader',
        target: 'act_crisis_contract',
        ts: Date.now()
      }));
    } catch (_) {}

    // B站 App 内由词迹主站打开的独立 Toy：直接 closeBrowser() 退回栈底主站，零堆叠且无多余遮罩滞留
    if (typeof Bridge.willCloseToyToRecite === 'function' && Bridge.willCloseToyToRecite()) {
      if (typeof Bridge.returnToReciteViaToySync === 'function' && Bridge.returnToReciteViaToySync()) {
        setTimeout(() => {
          _isLeavingToRecite = false;
        }, 1200);
        return;
      }
    }

    // 其他独立 Toy 跳转必须在 click 同步手势上下文中立即触发 toy.navigate，同时立即显示 deploy-loader
    if (typeof Bridge.shouldUseToyNavigateToRecite === 'function' && Bridge.shouldUseToyNavigateToRecite()) {
      prepareReturnLoader(100);
      if (typeof Bridge.returnToReciteViaToySync === 'function' && Bridge.returnToReciteViaToySync()) {
        // 若宿主在新标签页打开或取消跳转，超时后自动收起加载幕避免卡死
        setTimeout(() => {
          _isLeavingToRecite = false;
          if (document.visibilityState === 'visible' && loader) {
            loader.classList.remove('is-visible');
            loader.hidden = true;
          }
        }, 2400);
        return;
      }
    }

    if (loader && barEl && fillEl && !reduced) {
      prepareReturnLoader(0);
      const durationMs = 540;
      const startTs = performance.now();
      await new Promise((resolve) => {
        const tick = (now) => {
          const elapsed = now - startTs;
          const t = Math.min(1, elapsed / durationMs);
          const eased = 1 - Math.pow(1 - t, 2.2);
          const pct = Math.round(eased * 100);
          fillEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
          barEl.setAttribute('aria-valuenow', String(pct));
          if (t >= 1) {
            setTimeout(resolve, 90);
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    } else if (loader && barEl && fillEl) {
      prepareReturnLoader(100);
    }

    // 保持 deploy-loader 处于完全不透明状态直至页面跳转，杜绝退场闪烁旧画面
    Bridge.returnToReciteWords();
  }

  window.addEventListener('pageshow', (e) => {
    _isLeavingToRecite = false;
    if (e && e.persisted) {
      const loader = $('deploy-loader');
      if (loader) {
        loader.classList.remove('is-visible');
        loader.hidden = true;
      }
      document.documentElement.removeAttribute('data-boot-loader');
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      _isLeavingToRecite = false;
      const loader = $('deploy-loader');
      if (loader && !document.documentElement.hasAttribute('data-boot-loader')) {
        loader.classList.remove('is-visible');
        loader.hidden = true;
      }
    }
  });

  /* ==========================================================================
     PRTS 新手教程宿主接口绑定
     ========================================================================== */
  function setupTutorialHost() {
    if (!Tutorial) return;
    Tutorial.bindHost({
      getScreen: () => state.screen,
      setScreen,
      getActiveIds: () => state.manager.activeIds,
      isContractUnlocked: (id) => state.manager.isUnlocked(id),
      computePanel: () => state.manager.computePanel(),
      getLastSummary: () => state.lastSummary,
      applyIdsSilent: (ids) => {
        state.manager.applyIds(ids);
        state.inspectedId = ids && ids.length > 0 ? ids[ids.length - 1] : null;
      },
      triggerContractClick: (id) => handleContractClick(id),
      renderLobby,
      ensureCategoryExpanded: (catId) => {
        if (state.collapsedCats.has(catId)) {
          state.collapsedCats.delete(catId);
          renderContractGraph();
          syncExpandCollapseControls();
        }
      },
      ensureSidebarOpen: () => {
        if (state.sidebarCollapsed) {
          setSidebarCollapsed(false, { silent: true });
        }
      },
      deployTutorialOperation,
      returnToLobbyWithTransition,
      abortBattleQuietly: () => {
        stopBattleLoop();
        if (state.phraseAutoSubmitTimer) {
          clearTimeout(state.phraseAutoSubmitTimer);
          state.phraseAutoSubmitTimer = null;
        }
        state.isTutorialBattle = false;
        state.session = null;
        const ov = $('freeze-overlay');
        if (ov) ov.classList.remove('is-active');
        const qStage = $('question-stage');
        if (qStage) qStage.classList.remove('is-frozen');
      },
      onBattleResumedFromTutorial: (qType) => {
        if ((qType === 'spell' || qType === 'phrase_spell') && !Bridge.isMobileDevice()) {
          const inp = $('spell-hidden-input');
          if (inp) {
            setTimeout(() => {
              if ($('spell-hidden-input') && !(Tutorial && Tutorial.isBattlePaused())) {
                $('spell-hidden-input').focus({ preventScroll: true });
              }
            }, 30);
          }
        }
      },
      focusMobileGraphTarget: (targetEl) => {
        const vp = $('graph-scroll-viewport');
        const stageInner = $('graph-stage-inner');
        if (!vp || !stageInner || !targetEl) return;
        const local = getLocalRect(targetEl, stageInner);
        if (!local) return;
        const s = state.mobileScale || 1;
        state.mobilePanX = (vp.clientWidth / 2) - local.cx * s;
        state.mobilePanY = (vp.clientHeight / 2) - local.cy * s;
        applyMobileCanvasTransform(false);
      },
      closeAllDialogs: () => {
        document.querySelectorAll('dialog.md3-dialog[open]').forEach(dlg => {
          try { dlg.close('tutorial'); } catch (_) {}
        });
      },
      getEffectivePageScale,
      supportsTopLayerExit,
      showToast,
      announce
    });
  }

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
    setupTutorialHost();

    const appHeaderEl = document.querySelector('.app-header');
    if (appHeaderEl && typeof ResizeObserver === 'function') {
      const headerRo = new ResizeObserver(() => scheduleSyncHeaderCompactMode());
      headerRo.observe(appHeaderEl);
    }
    scheduleSyncHeaderCompactMode();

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
        state.manager.applyIds(migrateLegacyContractIds(lastIds));
      }
    }

    renderLobby();
    syncMistakeHeaderBadge();

    const initWork = (async () => {
      await Bridge.init();
      syncBackButtonForScreen();
      const authAfterInit = typeof Bridge.getAuthState === 'function' ? Bridge.getAuthState() : null;
      if (authAfterInit) {
        state.leaderboardTab = authAfterInit.hasBili ? 'official' : 'third_party';
      }
      syncAccountHeaderUI();
      scheduleSyncHeaderCompactMode();
      syncLeaderboardTabButtons();
      renderTelemetryConsole();
      scheduleDrawConnectors();
    })();

    await playEnterDeployLoader(initWork);
    scheduleDrawConnectors();

    if (importedFromUrl) {
      const p = state.manager.computePanel();
      showToast(`已从分享链接载入 ${p.activeCount} 项指标（${p.totalScore} 分）`, 2400);
    } else if (Tutorial) {
      const rec = Bridge.getRecord();
      if (Tutorial.shouldAutoLaunch(rec)) {
        // 大厅稳定呈现后自动弹出 PRTS 新手教程，让输入动画完整呈现
        setTimeout(() => {
          if (state.screen === 'lobby' && !Tutorial.isActive() && !document.querySelector('dialog.md3-dialog[open]')) {
            Tutorial.start({ userInitiated: false });
          }
        }, 120);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
