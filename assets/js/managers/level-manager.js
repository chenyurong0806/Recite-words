/**
 * 用户等级与经验成长系统 (段位与等级分竞技系统 1段 - 9段)
 * Module: assets/js/managers/level-manager.js
 */

const LevelManager = {
    MAX_LEVEL: 9,
    MIN_LEVEL: 1,
    MIN_RANK: 1,
    MAX_RANK: 9,
    MAX_RATING: Infinity, // 等级分无上限，到达9段后可以继续增加

    // 升段奖励配置（1段为初始段位不发放；每个段位奖励每账号仅发放一次）
    RANK_UP_REWARDS: {
        2: [{ item_type: 'rank_double', item_name: '排位翻倍卡', count: 1, days: 30 }],
        3: [{ item_type: 'rank_double', item_name: '排位翻倍卡', count: 1, days: 30 }],
        4: [{ item_type: 'rank_double', item_name: '排位翻倍卡', count: 1, days: 30 }],
        5: [{ item_type: 'rank_protect', item_name: '排位保护卡', count: 1, days: 30 }],
        6: [{ item_type: 'rank_protect', item_name: '排位保护卡', count: 1, days: 30 }],
        7: [
            { item_type: 'rank_protect', item_name: '排位保护卡', count: 1, days: 30 },
            { item_type: 'tier_protect', item_name: '段位保护卡', count: 1, days: 30 }
        ],
        8: [
            { item_type: 'rank_protect', item_name: '排位保护卡', count: 1, days: 30 },
            { item_type: 'tier_protect', item_name: '段位保护卡', count: 1, days: 30 }
        ],
        9: [
            { item_type: 'tier_protect', item_name: '段位保护卡', count: 2, days: 30 },
            { item_type: 'rank_protect', item_name: '排位保护卡', count: 3, days: 30 },
            { item_type: 'rank_double', item_name: '排位翻倍卡', count: 3, days: 30 }
        ]
    },

    getRankUpRewardItems(rank) {
        const r = parseInt(rank, 10) || 1;
        return this.RANK_UP_REWARDS[r] || [];
    },

    getRankUpRewardText(rank) {
        const items = this.getRankUpRewardItems(rank);
        if (!items.length) return '';
        return items.map(it => `${it.item_name}×${it.count}`).join('、');
    },

    // 检查是否为游客
    isGuestUser(username) {
        if (!username) return true;
        if (username.startsWith('游客')) return true;
        if (typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.username === username) {
            return !currentUserProfile.isLoggedIn || currentUserProfile.type === 'guest';
        }
        return false;
    },

    // 根据总等级分反推段位 (1段: 1-100, 2段: 101-200, ..., 9段: 801分及以上无上限)
    getRankFromRating(rating) {
        const r = parseInt(rating) || 0;
        if (r <= 0) return 1;
        return Math.min(this.MAX_RANK, Math.max(1, Math.ceil(r / 100)));
    },

    // 获取某段位的中间等级分 (如 1段 50分, 2段 150分, 3段 250分)
    getRankMidpointRating(rank) {
        const r = Math.max(1, Math.min(this.MAX_RANK, parseInt(rank) || 1));
        return (r - 1) * 100 + 50;
    },

    // 获取用户段位数据
    getUserRankData(username) {
        const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
        if (!u || this.isGuestUser(u)) {
            return {
                isGuest: true,
                rank: 1,
                rating: 0,
                isPromotionReady: false,
                battles: { total: 0, wins: 0, losses: 0, draws: 0 },
                level: 1,
                score: 0,
                progressPercent: 0,
                comparisonText: '游客状态下不参与排位'
            };
        }

        const key = `vocab_rank_data_${u}`;
        let data = null;
        try {
            const raw = SafeStorage.getItem(key);
            if (raw) data = JSON.parse(raw);
        } catch (e) { }

        // 如果本地没有但 currentUserProfile 里有，从 profile 恢复
        if (!data && typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.user_data && currentUserProfile.user_data.rank_data) {
            data = currentUserProfile.user_data.rank_data;
        }

        if (!data || typeof data.rank !== 'number') {
            data = {
                rank: 1,
                rating: 0,
                isPromotionReady: false,
                battles: { total: 0, wins: 0, losses: 0, draws: 0 }
            };
            this.saveUserRankData(u, data);
        }

        // 数据迁移与范围安全保护
        data.rating = Math.max(0, parseInt(data.rating) || 0);
        // 如果旧数据中 rank > 1 但 rating <= 100，自动平滑迁移为连续等级分
        if (data.rank > 1 && data.rating <= 100) {
            data.rating = (data.rank - 1) * 100 + data.rating;
        }
        data.rank = this.getRankFromRating(data.rating);
        const isMaxRank = data.rank >= this.MAX_RANK;
        const withinTier = data.rating <= 0 ? 0 : ((data.rating - 1) % 100) + 1;
        const progressPercent = isMaxRank ? 100 : Math.max(0, Math.min(100, withinTier));
        const tierMax = data.rank * 100;
        const isPromotionReady = (!isMaxRank && data.rating >= tierMax);

        const highestRank = Math.max(data.rank, parseInt(data.highestRank, 10) || 1);
        return {
            isGuest: false,
            rank: data.rank,
            rating: data.rating,
            highestRank: highestRank,
            isMaxRank: isMaxRank,
            isPromotionReady: isPromotionReady,
            battles: data.battles || { total: 0, wins: 0, losses: 0, draws: 0 },
            level: data.rank, // 兼容现有调用 level 的字段
            score: data.rating, // 兼容 score
            tierRating: withinTier,
            progressPercent: progressPercent, // 当前段位内百分比 (0~100%)
            comparisonText: isMaxRank ? `${data.rating} 分 (已达9段，积分无上限)` : `${data.rating} 分 (当前段位 ${progressPercent}/100)`
        };
    },

    // 保存用户段位数据
    saveUserRankData(username, data) {
        if (!username || this.isGuestUser(username)) return;
        try {
            SafeStorage.setItem(`vocab_rank_data_${username}`, JSON.stringify(data));
        } catch (e) { }
    },

    // 仅获取当前段位数 (1 ~ 9)
    getUserLevel(username) {
        return this.getUserRankData(username).rank;
    },

    // 仅获取当前等级分
    getUserRating(username) {
        return this.getUserRankData(username).rating;
    },

    // 获取完整等级与段位信息
    getLevelData(username) {
        const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
        const rankData = this.getUserRankData(u);
        const isMaxRank = rankData.rank >= this.MAX_RANK;
        const withinTier = rankData.rating <= 0 ? 0 : ((rankData.rating - 1) % 100) + 1;
        return {
            ...rankData,
            title: `${rankData.rank}段`,
            neededExp: 100,
            tierRating: withinTier,
            currentLevelExp: isMaxRank ? 100 : withinTier,
            currentThreshold: (rankData.rank - 1) * 100,
            nextThreshold: isMaxRank ? null : rankData.rank * 100
        };
    },

    // 根据分值反推等级（兼容旧接口）
    getLevelFromScore(score) {
        return this.getRankFromRating(score);
    },

    /**
     * 智能计算排位对局得分与失分
     * @param {Object} params
     * @param {boolean} params.isRanked - 是否为排位赛模式
     * @param {boolean} params.isAi - 是否为人机对战
     * @param {boolean} params.playerWin - 我方是否获胜
     * @param {boolean} params.isDraw - 是否平局
     * @param {number} params.userRank - 我方段位 (1~9)
     * @param {number} params.userRating - 我方等级分
     * @param {number} params.oppoRank - 对手段位 (1~9)
     * @param {number} params.oppoRating - 对手等级分
     */
    calculateMatchResult({
        isRanked = true,
        isAi = false,
        playerWin = false,
        isDraw = false,
        userRank = 1,
        userRating = 0,
        oppoRank = 1,
        oppoRating = 50,
        username = '',
        selectedBooks = [],
        meaningMode = 'all'
    } = {}) {
        const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');

        // 0. 游客禁止参与排位赛
        if (this.isGuestUser(u)) {
            isRanked = false;
        }

        // 参数安全校验与清洗 (防止 NaN、undefined 或极端脏数据破坏段位与等级分)
        userRank = Math.max(1, Math.min(this.MAX_RANK, parseInt(userRank) || 1));
        oppoRank = Math.max(1, Math.min(this.MAX_RANK, parseInt(oppoRank) || 1));

        userRating = parseInt(userRating);
        if (isNaN(userRating) || userRating < 0) {
            userRating = this.getRankMidpointRating(userRank);
        }
        oppoRating = parseInt(oppoRating);
        if (isNaN(oppoRating) || oppoRating < 0) {
            oppoRating = this.getRankMidpointRating(oppoRank);
        }

        // 确保等级分与传入的段位在合理的区间内，纠正陈旧或异常等级分
        const expectedUserMin = (userRank - 1) * 100;
        const expectedUserMax = userRank >= this.MAX_RANK ? Infinity : userRank * 100;
        if (userRating < expectedUserMin || (userRank < this.MAX_RANK && userRating > expectedUserMax + 50)) {
            userRating = this.getRankMidpointRating(userRank);
        }

        // 人机等级分固定在每段中间
        if (isAi) {
            oppoRating = this.getRankMidpointRating(oppoRank);
        } else {
            const expectedOppoMin = (oppoRank - 1) * 100;
            const expectedOppoMax = oppoRank >= this.MAX_RANK ? Infinity : oppoRank * 100;
            if (oppoRating < expectedOppoMin || (oppoRank < this.MAX_RANK && oppoRating > expectedOppoMax + 50)) {
                oppoRating = this.getRankMidpointRating(oppoRank);
            }
        }

        // 1. 友谊赛模式不增减积分
        if (!isRanked) {
            return {
                isRanked: false,
                playerWin: Boolean(playerWin),
                isDraw: Boolean(isDraw),
                deltaPoints: 0,
                oldRank: userRank,
                oldRating: userRating,
                newRank: userRank,
                newRating: userRating,
                isPromoted: false,
                isDemoted: false,
                isPromotionMatch: false,
                reason: '友谊赛模式：不计段位与等级分'
            };
        }

        // 2. 平局不增减积分
        if (isDraw) {
            return {
                isRanked: true,
                playerWin: false,
                isDraw: true,
                deltaPoints: 0,
                oldRank: userRank,
                oldRating: userRating,
                newRank: userRank,
                newRating: userRating,
                isPromoted: false,
                isDemoted: false,
                isPromotionMatch: false,
                reason: '双方战平：等级分保持不变'
            };
        }

        // 3. 特殊零分规则：
        // (1) 当赢了等级分为 0 的用户时，不加分
        if (playerWin && oppoRating === 0) {
            return {
                isRanked: true,
                playerWin: true,
                isDraw: false,
                deltaPoints: 0,
                oldRank: userRank,
                oldRating: userRating,
                newRank: userRank,
                newRating: userRating,
                isPromoted: false,
                isDemoted: false,
                isPromotionMatch: false,
                reason: '对手等级分为 0，获胜不增加等级分'
            };
        }

        // (2) 如果自己等级分为 0，则输了不扣分
        if (!playerWin && userRating === 0) {
            return {
                isRanked: true,
                playerWin: false,
                isDraw: false,
                deltaPoints: 0,
                oldRank: userRank,
                oldRating: userRating,
                newRank: userRank,
                newRating: userRating,
                isPromoted: false,
                isDemoted: false,
                isPromotionMatch: false,
                reason: '我方等级分为 0，战败不扣除等级分'
            };
        }

        // 双方分差（限制在 [-300, 300] 内，避免段位悬殊时产生极端分值）
        const rawDiff = oppoRating - userRating;
        const ratingDiff = Math.max(-300, Math.min(300, rawDiff));
        // 剥离段位差后的同段位内细微等级分差，避免与 opponentFactor 重复计算
        const withinTierDiff = Math.max(-100, Math.min(100, rawDiff - (oppoRank - userRank) * 100));

        // 结合词书综合难度、用户段位、对手/AI段位、对战模式及（人机模式下的）词性释义展示方式计算最终等级分倍率
        let difficultyInfo = null;
        let difficultyMultiplier = 1.0;
        let hasUnifiedMultiplier = false;
        if (typeof BookManager !== 'undefined' && typeof BookManager.calculateRankedRatingMultiplier === 'function' && Array.isArray(selectedBooks) && selectedBooks.length > 0) {
            const calc = BookManager.calculateRankedRatingMultiplier(selectedBooks, userRank, {
                oppoRank,
                isAi,
                oppoKnown: true,
                meaningMode: isAi ? (meaningMode || 'all') : 'all'
            });
            if (calc && calc.combinedDifficulty !== null) {
                difficultyInfo = calc;
                difficultyMultiplier = calc.multiplier;
                hasUnifiedMultiplier = true;
            }
        }
        const multValStr = difficultyMultiplier.toFixed(2);
        const buildWinReason = (gain, promoted, newRankVal, usedDouble) => {
            const promoteTail = promoted ? `，恭喜晋升至 ${newRankVal}段！` : '。';
            if (usedDouble) {
                return promoted
                    ? `排位获胜并触发【排位翻倍卡】，本局得分翻倍 +${gain} 分，恭喜晋升至 ${newRankVal}段！`
                    : `排位获胜并触发【排位翻倍卡】，本局得分翻倍，共获得 +${gain} 分！`;
            }
            if (difficultyInfo && difficultyMultiplier >= 1.04) {
                return `排位获胜！本局挑战难度较高，享 ${multValStr}× 等级分加成，共获得 +${gain} 分${promoteTail}`;
            }
            if (difficultyInfo && difficultyMultiplier <= 0.96) {
                return `排位获胜，本局整体难度偏低（${multValStr}× 倍率），本次获得 +${gain} 分${promoteTail}`;
            }
            return `排位获胜，表现稳定，本次获得 +${gain} 分${promoteTail}`;
        };
        const buildLossReason = (loss, demoted, newRankVal) => {
            if (difficultyInfo && difficultyMultiplier >= 1.04) {
                return demoted
                    ? `本局遗憾战败并暂降至 ${newRankVal}段，但因挑战难度较高（${multValStr}× 倍率）已适度减免扣分，本次扣除 ${loss} 分。`
                    : `本局遗憾战败，但因挑战难度较高（${multValStr}× 倍率）已适度减免扣分，本次扣除 ${loss} 分。`;
            }
            if (difficultyInfo && difficultyMultiplier <= 0.96) {
                return demoted
                    ? `本局遗憾战败，由于整体难度低于当前段位基准，扣分略有加重，扣除 ${loss} 分并暂降至 ${newRankVal}段。`
                    : `本局遗憾战败，由于整体难度低于当前段位基准，扣分略有加重，本次扣除 ${loss} 分。`;
            }
            return demoted
                ? `本局遗憾战败，扣除 ${loss} 分并暂降至 ${newRankVal}段，再接再厉！`
                : `本局遗憾战败，本次扣除 ${loss} 分，继续加油！`;
        };

        if (playerWin) {
            // 基础加分：若已启用综合倍率（已含对手/AI段位差），仅以段内分差微调基础分 [17, 23]；否则回退旧版分差逻辑 [12, 36]
            const baseGain = hasUnifiedMultiplier
                ? Math.max(17, Math.min(23, Math.round(20 + withinTierDiff * 0.03)))
                : Math.max(12, Math.min(36, Math.round(20 + ratingDiff * 0.08)));
            // 随段位提升放慢加分速度 (1段 100% 速度，逐步递减至 9段 40% 速度)
            const rankSlowdownFactor = Math.max(0.40, 1.0 - (userRank - 1) * 0.075);
            // 结合最终倍率计算单局胜场加分（限制在 [2, 60]）
            let winGain = Math.max(2, Math.min(60, Math.round(baseGain * rankSlowdownFactor * difficultyMultiplier)));

            // 检查排位翻倍卡：使用后下一次排位赛赢了获取的等级分翻倍
            let usedCard = null;
            const hasRankDouble = (typeof ItemManager !== 'undefined') && ItemManager.hasActiveCard('rank_double', u);
            if (hasRankDouble) {
                winGain *= 2;
                usedCard = 'rank_double';
            }

            let newRating = userRating + winGain;
            let newRank = this.getRankFromRating(newRating);
            // 单局胜利最多提升 1 段，杜绝连跳多段
            newRank = Math.min(userRank + 1, Math.min(this.MAX_RANK, newRank));
            if (newRank < this.MAX_RANK) {
                newRating = Math.min(newRating, newRank * 100);
            }
            const isPromoted = (newRank > userRank);

            return {
                isRanked: true,
                playerWin: true,
                isDraw: false,
                deltaPoints: winGain,
                oldRank: userRank,
                oldRating: userRating,
                newRank: newRank,
                newRating: newRating,
                isPromoted: isPromoted,
                isDemoted: false,
                isPromotionMatch: false,
                usedProtectionCard: usedCard,
                difficultyInfo: difficultyInfo,
                difficultyMultiplier: difficultyMultiplier,
                reason: buildWinReason(winGain, isPromoted, newRank, usedCard === 'rank_double')
            };
        } else {
            // 战败处理：检查排位保护道具（优先级：排位保护卡 ＞ 段位保护卡）
            // 1. 最高优先级：排位保护卡（输了直接不扣分，段位也不会降低）
            const hasRankProtect = (typeof ItemManager !== 'undefined') && ItemManager.hasActiveCard('rank_protect', u);
            if (hasRankProtect) {
                return {
                    isRanked: true,
                    playerWin: false,
                    isDraw: false,
                    deltaPoints: 0,
                    oldRank: userRank,
                    oldRating: userRating,
                    newRank: userRank,
                    newRating: userRating,
                    isPromoted: false,
                    isDemoted: false,
                    isPromotionMatch: false,
                    usedProtectionCard: 'rank_protect',
                    difficultyInfo: difficultyInfo,
                    difficultyMultiplier: difficultyMultiplier,
                    reason: '本局遗憾战败，已自动触发【排位保护卡】，本次免除扣分。'
                };
            }

            // 战败扣分：越级挑战（高倍率）适度减免扣分，低难低段（低倍率）适度加重扣分
            let baseLoss;
            if (hasUnifiedMultiplier) {
                const rawBaseLoss = Math.max(12, Math.min(18, Math.round(15 - withinTierDiff * 0.03)));
                const lossModifier = Math.max(0.75, Math.min(1.35, 1 / Math.sqrt(Math.max(0.35, difficultyMultiplier))));
                baseLoss = Math.round(rawBaseLoss * lossModifier);
            } else {
                baseLoss = Math.max(6, Math.min(26, Math.round(15 - ratingDiff * 0.08)));
            }
            // 最终单局败场扣分严格限制在 [4, 30]
            const lossDeduct = Math.max(4, Math.min(30, Math.min(userRating, baseLoss)));

            let newRating = Math.max(0, userRating - lossDeduct);
            let newRank = this.getRankFromRating(newRating);
            // 单局战败最多降 1 段，绝对不可直接暴跌回 1 段
            newRank = Math.max(Math.max(1, userRank - 1), newRank);
            if (newRank > 1) {
                newRating = Math.max((newRank - 1) * 100 + 1, newRating);
            }
            let isDemoted = (newRank < userRank);

            // 2. 次优先级：段位保护卡（仅在将发生掉段时触发保护，免受一次掉段）
            if (isDemoted) {
                const hasTierProtect = (typeof ItemManager !== 'undefined') && ItemManager.hasActiveCard('tier_protect', u);
                if (hasTierProtect) {
                    newRank = userRank; // 保持当前段位！
                    newRating = Math.max((userRank - 1) * 100 + 1, newRating); // 保存在当前段位最低分
                    isDemoted = false;
                    const actualDelta = newRating - userRating;
                    return {
                        isRanked: true,
                        playerWin: false,
                        isDraw: false,
                        deltaPoints: actualDelta,
                        oldRank: userRank,
                        oldRating: userRating,
                        newRank: newRank,
                        newRating: newRating,
                        isPromoted: false,
                        isDemoted: false,
                        isPromotionMatch: false,
                        usedProtectionCard: 'tier_protect',
                        difficultyInfo: difficultyInfo,
                        difficultyMultiplier: difficultyMultiplier,
                        reason: actualDelta === 0
                            ? `本局遗憾战败，已自动触发【段位保护卡】，成功保住 ${newRank}段（当前 ${newRating} 分）。`
                            : `本局遗憾战败，已自动触发【段位保护卡】保住 ${newRank}段，本次扣除 ${Math.abs(actualDelta)} 分（当前 ${newRating} 分）。`
                    };
                }
            }

            const actualLoss = userRating - newRating;
            return {
                isRanked: true,
                playerWin: false,
                isDraw: false,
                deltaPoints: -actualLoss,
                oldRank: userRank,
                oldRating: userRating,
                newRank: newRank,
                newRating: newRating,
                isPromoted: false,
                isDemoted: isDemoted,
                isPromotionMatch: false,
                difficultyInfo: difficultyInfo,
                difficultyMultiplier: difficultyMultiplier,
                reason: buildLossReason(actualLoss, isDemoted, newRank)
            };
        }
    },

    // 应用结算结果并持久化与云端同步
    async applyMatchResult(username, matchResult) {
        const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
        if (!u || this.isGuestUser(u)) return matchResult;

        // 消耗触发的保护卡道具
        if (matchResult && matchResult.usedProtectionCard && typeof ItemManager !== 'undefined') {
            await ItemManager.consumeProtectionCard(matchResult.usedProtectionCard, u);
        }

        // 记录每日排位活动任务进度
        if (matchResult && matchResult.isRanked) {
            if (typeof ItemManager !== 'undefined') {
                ItemManager.recordTaskProgress('task_daily_ranked', 1);
                if (matchResult.playerWin) {
                    ItemManager.recordTaskProgress('task_win_ranked', 1);
                }
            }
            if (matchResult.playerWin && typeof CoinManager !== 'undefined' && typeof CoinManager.recordDailyTaskComplete === 'function') {
                CoinManager.recordDailyTaskComplete('daily_ranked_first_win');
            }
        }

        const current = this.getUserRankData(u);
        const battles = current.battles || { total: 0, wins: 0, losses: 0, draws: 0 };
        battles.total = (battles.total || 0) + 1;

        if (matchResult.isRanked) {
            if (matchResult.playerWin) {
                battles.wins = (battles.wins || 0) + 1;
            } else if (matchResult.isDraw) {
                battles.draws = (battles.draws || 0) + 1;
            } else {
                battles.losses = (battles.losses || 0) + 1;
            }
        }

        const prevHighestRank = Math.max(
            parseInt(current.highestRank, 10) || 1,
            parseInt(current.rank, 10) || 1
        );
        const highestRank = Math.max(prevHighestRank, matchResult.newRank || 1);
        const isFirstTimeReachRank = Boolean(matchResult.isPromoted && matchResult.newRank > prevHighestRank);
        if (isFirstTimeReachRank) {
            matchResult.rankUpRewardText = this.getRankUpRewardText(matchResult.newRank);
        }

        const updatedData = {
            rank: matchResult.newRank,
            rating: matchResult.newRating,
            highestRank: highestRank,
            isPromotionReady: (matchResult.newRank < this.MAX_RANK && matchResult.newRating >= this.MAX_RATING),
            battles: battles
        };

        this.saveUserRankData(u, updatedData);

        // 若当前操作的是 B站授权用户且为排位赛，同步最新排位段位总分到官方排行榜
        if (matchResult && matchResult.isRanked && u === (typeof currentUser !== 'undefined' ? currentUser : u)) {
            if (typeof window !== 'undefined' && window.OfficialLeaderboardManager && typeof window.OfficialLeaderboardManager.submitRankRating === 'function') {
                window.OfficialLeaderboardManager.submitRankRating(matchResult.newRating).catch(() => { });
            }
        }

        if (typeof currentUserProfile !== 'undefined' && currentUserProfile && currentUserProfile.isLoggedIn) {
            currentUserProfile.level = matchResult.newRank;
            if (!currentUserProfile.user_data) currentUserProfile.user_data = {};
            currentUserProfile.user_data.rank_data = updatedData;
        }

        // 同步至 Supabase 云端；若发生升段则立即强制同步并触发升段奖励邮件发放与邮箱刷新
        if (matchResult && matchResult.isPromoted && matchResult.newRank >= 2) {
            if (typeof syncAllUserDataToCloud === 'function') {
                await syncAllUserDataToCloud(u, { force: true, silent: true }).catch(() => { });
            } else {
                await this.syncUserLevelCloud(u);
            }
            if (typeof MailManager !== 'undefined' && typeof MailManager.ensureRankUpRewards === 'function') {
                MailManager.ensureRankUpRewards(u, highestRank, { force: true, showToastOnNew: true }).catch(() => { });
            }
        } else {
            await this.syncUserLevelCloud(u);
        }

        // 刷新 Hub 与 Profile 界面展示
        if (typeof updateHub === 'function') {
            try { updateHub(); } catch (e) { }
        }
        if (typeof renderMeView === 'function') {
            try { renderMeView(); } catch (e) { }
        }

        // 等级分发生变化时，若用户为新注册且尚未询问过排行榜展示意愿，弹窗询问一次
        if (matchResult && matchResult.isRanked && matchResult.newRating !== matchResult.oldRating && u === (typeof currentUser !== 'undefined' ? currentUser : u)) {
            if (typeof maybePromptLeaderboardOptIn === 'function') {
                setTimeout(() => {
                    maybePromptLeaderboardOptIn('rating_change');
                }, 450);
            }
        }

        return matchResult;
    },

    // 更新并在必要时同步到 Supabase 云端
    async syncUserLevelCloud(username) {
        const u = username || (typeof currentUser !== 'undefined' ? currentUser : '');
        if (!u || this.isGuestUser(u)) return;

        const data = this.getUserRankData(u);
        if (window.SyncManager) {
            window.SyncManager.enqueue('level_update', {
                rank: data.rank,
                rating: data.rating,
                timestamp: Date.now()
            }, true);
        } else if (typeof syncAllUserDataToCloud === 'function') {
            syncAllUserDataToCloud(u);
        }
    },

    // 记录每日任务并触发等级云端同步 (保持兼容)
    recordDailyTask(taskType) {
        if (!currentUser || this.isGuestUser(currentUser)) return;
        this.syncUserLevelCloud(currentUser);
    }
};

window.LevelManager = LevelManager;
