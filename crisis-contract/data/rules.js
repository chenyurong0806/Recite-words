/* Auto-generated from scripts/lexicon_crisis_contract_rules.json */
window.CRISIS_RULES_DATA = {
  "categories": [
    {
      "id": "domain",
      "name": "词典地层"
    },
    {
      "id": "mode",
      "name": "题型改写"
    },
    {
      "id": "signal",
      "name": "信号干扰"
    },
    {
      "id": "sensory",
      "name": "神经封锁"
    },
    {
      "id": "hazard",
      "name": "危机升级"
    },
    {
      "id": "protocol",
      "name": "双刃协议"
    }
  ],
  "contracts": [
    {
      "id": "dom_1",
      "name": "域界：初中考纲 I",
      "category": "domain",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 40,
      "icon": "dom_1",
      "desc": "将初中考纲词汇、初中考纲词组作为词库（必选前提）。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "考纲域",
      "conflicts": [],
      "requires": [],
      "requireMode": "any"
    },
    {
      "id": "dom_2",
      "name": "域界：高中考纲 II",
      "category": "domain",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 95,
      "icon": "dom_2",
      "desc": "将高中考纲、高中518词组作为词库（必选前提），并解锁语境选择题指标。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "考纲域",
      "conflicts": [],
      "requires": [],
      "requireMode": "any"
    },
    {
      "id": "dom_3",
      "name": "域界：考研深渊 III",
      "category": "domain",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 150,
      "icon": "dom_3",
      "desc": "将红宝书(2027)词汇及其中词组作为词库（必选前提），并解锁语境选择题与考研真题指标。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "考纲域",
      "conflicts": [],
      "requires": [],
      "requireMode": "any"
    },
    {
      "id": "dom_long",
      "name": "筛滤：长词纵深",
      "category": "domain",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "dom_long",
      "desc": "单词选择与默写仅抽取 6 字母及以上单词。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "dom_rare",
      "name": "畸变：僻义沉降",
      "category": "domain",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 35,
      "icon": "dom_rare",
      "desc": "多数多义词选择题跳过第一常见义，优先显示后位生僻释义。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_rev",
      "name": "逆转：双极映射",
      "category": "mode",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 25,
      "icon": "mode_rev",
      "desc": "半数单词选择题从“看单词选中文释义”改为“看释义选英文单词”。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_phr1",
      "name": "改写：纠缠 I",
      "category": "mode",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 15,
      "icon": "mode_phr1",
      "desc": "将 2 道单词选择题替换为词组搭配题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "词组变动",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_phr2",
      "name": "改写：纠缠 II",
      "category": "mode",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 35,
      "icon": "mode_phr2",
      "desc": "将 5 道单词选择题替换为词组搭配题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "词组变动",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_phr_add",
      "name": "增援：短语潮汐",
      "category": "mode",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 55,
      "icon": "mode_phr_add",
      "desc": "额外追加 5 道词组搭配题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 5,
      "mutexGroup": "词组变动",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_spell1",
      "name": "改写：铭刻拼写 I",
      "category": "mode",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 20,
      "icon": "mode_spell1",
      "desc": "将 2 道单词选择题替换为单词默写题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "默写变动",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_spell2",
      "name": "改写：铭刻拼写 II",
      "category": "mode",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 45,
      "icon": "mode_spell2",
      "desc": "将 5 道单词选择题替换为单词默写题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "默写变动",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_spell_add",
      "name": "增援：铭刻潮汐",
      "category": "mode",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 70,
      "icon": "mode_spell_add",
      "desc": "额外追加 5 道单词默写题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 5,
      "mutexGroup": "默写变动",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_phr_spell",
      "name": "改写：词组铭刻",
      "category": "mode",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "mode_phr_spell",
      "desc": "将 2 道单词默写题替换为词组默写题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "mode_spell1",
        "mode_spell2",
        "mode_spell_add"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_ctx1",
      "name": "改写：语境辨析",
      "category": "mode",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "mode_ctx1",
      "desc": "将 4 道单词选择题替换为语境选择题（根据例句选出高亮词在语境中的正确释义）。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "语境变动",
      "conflicts": [],
      "requires": [
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_ctx_add",
      "name": "增援：语境潮汐",
      "category": "mode",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 55,
      "icon": "mode_ctx_add",
      "desc": "额外追加 4 道语境选择题（根据例句选出高亮词在语境中的正确释义）。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 4,
      "mutexGroup": "语境变动",
      "conflicts": [],
      "requires": [
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_exam1",
      "name": "改写：真题演练 I",
      "category": "mode",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 20,
      "icon": "mode_exam1",
      "desc": "将 2 道单词选择题替换为 2 道考研真题考题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "考题变动",
      "conflicts": [],
      "requires": [
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_exam_add1",
      "name": "增援：真题增幅 I",
      "category": "mode",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 40,
      "icon": "mode_exam_add1",
      "desc": "额外追加 2 道考研真题考题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 2,
      "mutexGroup": "考题变动",
      "conflicts": [],
      "requires": [
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "mode_exam_add2",
      "name": "增援：真题潮汐 II",
      "category": "mode",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 65,
      "icon": "mode_exam_add2",
      "desc": "额外追加 4 道考研真题考题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 4,
      "mutexGroup": "考题变动",
      "conflicts": [],
      "requires": [
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "sig_opt6",
      "name": "扩散：六重回响",
      "category": "signal",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "sig_opt6",
      "desc": "单词选择题的选项数量由 4 个增至 6 个。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "sig_confuse",
      "name": "畸变：同源镜像",
      "category": "signal",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 40,
      "icon": "sig_confuse",
      "desc": "单词选择题优先混入形近词与同词根干扰项。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "sig_trim1",
      "name": "剥离：词性失真 I",
      "category": "signal",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 15,
      "icon": "sig_trim1",
      "desc": "选择题隐藏词性。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "sig_trim2",
      "name": "截断：孤义孤岛 II",
      "category": "signal",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 25,
      "icon": "sig_trim2",
      "desc": "选择题每词最多保留 2 条释义。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "sig_fog",
      "name": "环境：弥漫",
      "category": "signal",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "sig_fog",
      "desc": "选择题题干仅显示 2 秒后隐藏。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "sen_noback",
      "name": "队列：落子无悔",
      "category": "sensory",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 25,
      "icon": "sen_noback",
      "desc": "默写题无法逐字退格：单词默写直接清空重打，词组默写一次清空一个词块。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "mode_spell2",
        "mode_spell_add"
      ],
      "requireMode": "any"
    },
    {
      "id": "sen_blind",
      "name": "屏蔽：黑箱键入",
      "category": "sensory",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 35,
      "icon": "sen_blind",
      "desc": "默写输入框隐藏已输入字符，显示为圆点。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "mode_spell2",
        "mode_spell_add"
      ],
      "requireMode": "any"
    },
    {
      "id": "sen_flash",
      "name": "环境：闪瞬",
      "category": "sensory",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "sen_flash",
      "desc": "词组与默写开始作答后立即隐藏题干。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "mode_phr2",
        "mode_phr_add",
        "mode_spell2",
        "mode_spell_add"
      ],
      "requireMode": "any"
    },
    {
      "id": "sen_phr_reset",
      "name": "队列：全盘退回",
      "category": "sensory",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 20,
      "icon": "sen_phr_reset",
      "desc": "词组搭配题答错后，不再标出正确词块，直接放回全部词块。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [
        "haz_zero_s"
      ],
      "requires": [
        "mode_phr2",
        "mode_phr_add"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_time1",
      "name": "环境：沙漏倾颓 I",
      "category": "hazard",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 20,
      "icon": "haz_time1",
      "desc": "倒计时 -30 秒（150 秒）。",
      "timeDelta": -30,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "时限压缩",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_time2",
      "name": "环境：沙漏倾颓 II",
      "category": "hazard",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 40,
      "icon": "haz_time2",
      "desc": "倒计时 -50 秒（130 秒）。",
      "timeDelta": -50,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "时限压缩",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_time3",
      "name": "环境：沙漏倾颓 III",
      "category": "hazard",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 65,
      "icon": "haz_time3",
      "desc": "倒计时 -70 秒（110 秒）。",
      "timeDelta": -70,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "时限压缩",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_hp1",
      "name": "衰退：脆弱 I",
      "category": "hazard",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 25,
      "icon": "haz_hp1",
      "desc": "生命上限减少 1 点（4 HP）。",
      "timeDelta": 0,
      "hpDelta": -1,
      "countDelta": 0,
      "mutexGroup": "生命脆弱",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_hp2",
      "name": "衰退：脆弱 II",
      "category": "hazard",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 50,
      "icon": "haz_hp2",
      "desc": "生命上限减少 2 点（3 HP）。",
      "timeDelta": 0,
      "hpDelta": -2,
      "countDelta": 0,
      "mutexGroup": "生命脆弱",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_hp3",
      "name": "衰退：脆弱 III",
      "category": "hazard",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 75,
      "icon": "haz_hp3",
      "desc": "生命上限减少 3 点（2 HP）。",
      "timeDelta": 0,
      "hpDelta": -3,
      "countDelta": 0,
      "mutexGroup": "生命脆弱",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_mud",
      "name": "环境：泥沼",
      "category": "hazard",
      "tier": 1,
      "scoreType": "add",
      "scoreValue": 15,
      "icon": "haz_mud",
      "desc": "任意题型答错后，冻结操作 3 秒。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "失误追击",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_chase2",
      "name": "追击：错义反噬",
      "category": "hazard",
      "tier": 2,
      "scoreType": "add",
      "scoreValue": 25,
      "icon": "haz_chase2",
      "desc": "选择题答错后，末尾追加 1 道错误释义对应的逆向选择题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "失误追击",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_chase3",
      "name": "追击：铭刻",
      "category": "hazard",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 35,
      "icon": "haz_chase3",
      "desc": "选择题答错后，末尾追加 1 道错误释义对应的单词默写题。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "失误追击",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_chase_all",
      "name": "追击：全域反噬",
      "category": "hazard",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 30,
      "icon": "haz_chase_all",
      "desc": "所有题型答错均触发末尾追击：词组/默写追击该词其他释义，考题与语境选择题追击核心词单词选择题（需勾选任一新题型）。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "mode_phr1",
        "mode_phr2",
        "mode_phr_add",
        "mode_spell1",
        "mode_spell2",
        "mode_spell_add",
        "mode_ctx1",
        "mode_ctx_add",
        "mode_exam1",
        "mode_exam_add1",
        "mode_exam_add2"
      ],
      "requireMode": "any"
    },
    {
      "id": "haz_zero_s",
      "name": "队列：零容错",
      "category": "hazard",
      "tier": 3,
      "scoreType": "add",
      "scoreValue": 50,
      "icon": "haz_zero_s",
      "desc": "词组搭配与单词默写只有 1 次作答机会，首错直接扣血。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [
        "sen_phr_reset"
      ],
      "requires": [
        "mode_phr2",
        "mode_phr_add",
        "mode_spell2",
        "mode_spell_add"
      ],
      "requireMode": "any"
    },
    {
      "id": "pro_siphon",
      "name": "协议：时间虹吸",
      "category": "protocol",
      "tier": "dual",
      "scoreType": "add",
      "scoreValue": 0,
      "icon": "pro_siphon",
      "desc": "开局时间 -45 秒；4 秒内答对 +4 秒，答错则额外 -4 秒（双刃战术协议，不计危机分）。",
      "timeDelta": -45,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    },
    {
      "id": "pro_allin",
      "name": "协议：孤注一掷",
      "category": "protocol",
      "tier": "dual",
      "scoreType": "add",
      "scoreValue": 0,
      "icon": "pro_allin",
      "desc": "开局扣除 1 点生命值（最低 1 HP）并隐藏进度至最后 3 题；每连续答对 5 题回复 1 HP（双刃战术协议，不计危机分）。",
      "timeDelta": 0,
      "hpDelta": 0,
      "countDelta": 0,
      "mutexGroup": "",
      "conflicts": [],
      "requires": [
        "dom_1",
        "dom_2",
        "dom_3"
      ],
      "requireMode": "any"
    }
  ]
};
