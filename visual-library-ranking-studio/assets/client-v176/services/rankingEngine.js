/**
 * Normalizes a raw score within [minScore, maxScore] to [0, 100].
 */
export function normalizeCriterionScore(rawScore, minScore, maxScore) {
    if (maxScore <= minScore)
        return 100;
    const clamped = Math.max(minScore, Math.min(maxScore, rawScore));
    return ((clamped - minScore) / (maxScore - minScore)) * 100;
}
/**
 * Calculates the normalized weighted average score for a RankingEntry.
 * Formula: Final score = Sum(normalized score * weight) / Sum(weights of completed applicable criteria)
 * Never treats unassigned criteria as zero.
 */
export function calculateEntryScoreBreakdown(entry, criteria, customWeights = {}) {
    const applicable = criteria.filter((c) => c.enabled && !c.archived);
    const totalApplicableCount = applicable.length;
    let weightedSum = 0;
    let completedWeightSum = 0;
    let completedCount = 0;
    const missingCriteriaNames = [];
    const criterionBreakdowns = [];
    const catAccum = {};
    for (const crit of applicable) {
        const effectiveWeight = typeof customWeights[crit.id] === 'number' && customWeights[crit.id] >= 0
            ? customWeights[crit.id]
            : crit.weight;
        const scoreObj = entry.scores?.[crit.id];
        const rawScore = scoreObj && typeof scoreObj.score === 'number' && !Number.isNaN(scoreObj.score)
            ? scoreObj.score
            : null;
        if (rawScore !== null && effectiveWeight > 0) {
            const norm100 = normalizeCriterionScore(rawScore, crit.minScore, crit.maxScore);
            const contrib = norm100 * effectiveWeight;
            weightedSum += contrib;
            completedWeightSum += effectiveWeight;
            completedCount += 1;
            if (!catAccum[crit.categoryId]) {
                catAccum[crit.categoryId] = { weightedSum: 0, weightSum: 0 };
            }
            catAccum[crit.categoryId].weightedSum += contrib;
            catAccum[crit.categoryId].weightSum += effectiveWeight;
            criterionBreakdowns.push({
                criterionId: crit.id,
                criterionName: crit.name,
                categoryId: crit.categoryId,
                rawScore,
                minScore: crit.minScore,
                maxScore: crit.maxScore,
                normalizedScore100: Number(norm100.toFixed(2)),
                effectiveWeight,
                weightedContribution: Number(contrib.toFixed(2)),
                note: scoreObj?.note || '',
            });
        }
        else {
            if (rawScore === null) {
                missingCriteriaNames.push(crit.name);
            }
            else {
                completedCount += 1;
            }
            criterionBreakdowns.push({
                criterionId: crit.id,
                criterionName: crit.name,
                categoryId: crit.categoryId,
                rawScore,
                minScore: crit.minScore,
                maxScore: crit.maxScore,
                normalizedScore100: rawScore !== null ? Number(normalizeCriterionScore(rawScore, crit.minScore, crit.maxScore).toFixed(2)) : null,
                effectiveWeight,
                weightedContribution: null,
                note: scoreObj?.note || '',
            });
        }
    }
    const normalizedTotalScore = completedWeightSum > 0 ? Number((weightedSum / completedWeightSum).toFixed(2)) : null;
    const displayScore10 = normalizedTotalScore !== null ? Number((normalizedTotalScore / 10).toFixed(2)) : null;
    const completionPercentage = totalApplicableCount > 0 ? Math.round((completedCount / totalApplicableCount) * 100) : 100;
    const categorySubtotals = {};
    for (const [catId, acc] of Object.entries(catAccum)) {
        categorySubtotals[catId] = {
            completedWeight: acc.weightSum,
            normalizedScore100: acc.weightSum > 0 ? Number((acc.weightedSum / acc.weightSum).toFixed(2)) : null,
        };
    }
    return {
        normalizedTotalScore,
        displayScore10,
        completionPercentage,
        completedCount,
        totalApplicableCount,
        isProvisional: completedCount < totalApplicableCount,
        missingCriteriaNames,
        criterionBreakdowns,
        categorySubtotals,
    };
}
/**
 * Computes calculated positions from scores and returns updated RankingEntries
 * while strictly preserving manual positions and manual overrides in Manual and Hybrid modes.
 */
export function recomputeRankingPositions(entries, methodology, criteria, customWeights = {}) {
    const breakdowns = {};
    for (const entry of entries) {
        breakdowns[entry.id] = calculateEntryScoreBreakdown(entry, criteria, customWeights);
    }
    // Sort by calculated score descending (unscored items placed at bottom, tie-broken by existing manualPosition)
    const scoreSorted = [...entries].sort((a, b) => {
        const scoreA = breakdowns[a.id]?.normalizedTotalScore;
        const scoreB = breakdowns[b.id]?.normalizedTotalScore;
        if (scoreA === null && scoreB === null)
            return a.manualPosition - b.manualPosition;
        if (scoreA === null)
            return 1;
        if (scoreB === null)
            return -1;
        if (scoreB !== scoreA)
            return scoreB - scoreA;
        return a.manualPosition - b.manualPosition;
    });
    const calculatedPosMap = new Map();
    scoreSorted.forEach((entry, idx) => {
        calculatedPosMap.set(entry.id, idx + 1);
    });
    const updated = entries.map((entry) => {
        const calcPos = calculatedPosMap.get(entry.id) ?? entry.calculatedPosition;
        if (methodology === 'manual') {
            return {
                ...entry,
                calculatedPosition: calcPos,
            };
        }
        if (methodology === 'score_based') {
            return {
                ...entry,
                calculatedPosition: calcPos,
                manualPosition: calcPos,
                isOverridden: false,
            };
        }
        // Hybrid mode: preserve manualPosition if isOverridden is true, otherwise sync with calculatedPosition
        const nextManualPos = entry.isOverridden ? entry.manualPosition : calcPos;
        return {
            ...entry,
            calculatedPosition: calcPos,
            manualPosition: nextManualPos,
        };
    });
    // Sort final returned list according to active methodology
    const ordered = [...updated].sort((a, b) => {
        if (methodology === 'score_based') {
            return a.calculatedPosition - b.calculatedPosition;
        }
        return a.manualPosition - b.manualPosition;
    });
    return { entries: ordered, breakdowns };
}
/**
 * Applies a manual drag-and-drop or up/down move to an entry in Manual or Hybrid mode.
 * In Hybrid mode, marks affected entries as manually overridden while keeping calculated scores untouched.
 */
export function moveEntryManually(entries, entryId, targetIndex, methodology) {
    const sorted = [...entries].sort((a, b) => a.manualPosition - b.manualPosition);
    const currentIndex = sorted.findIndex((e) => e.id === entryId);
    if (currentIndex === -1)
        return entries;
    const clampedTarget = Math.max(0, Math.min(sorted.length - 1, targetIndex));
    if (currentIndex === clampedTarget)
        return sorted;
    const [moved] = sorted.splice(currentIndex, 1);
    sorted.splice(clampedTarget, 0, moved);
    return sorted.map((entry, idx) => {
        const newManualPos = idx + 1;
        const isNowOverridden = methodology === 'hybrid'
            ? entry.id === entryId || entry.isOverridden || newManualPos !== entry.calculatedPosition
            : entry.isOverridden;
        return {
            ...entry,
            manualPosition: newManualPos,
            isOverridden: isNowOverridden,
            updatedAt: new Date().toISOString(),
        };
    });
}
/**
 * Resets all manual overrides in a Hybrid ranking back to the calculated score order.
 */
export function resetHybridOverridesToCalculated(entries) {
    const byCalc = [...entries].sort((a, b) => a.calculatedPosition - b.calculatedPosition);
    return byCalc.map((entry, idx) => ({
        ...entry,
        manualPosition: idx + 1,
        calculatedPosition: idx + 1,
        isOverridden: false,
        updatedAt: new Date().toISOString(),
    }));
}
/**
 * Compares two RankingSnapshots (older vs newer) and reports rank shifts, new/removed items,
 * changed scores, and changed criteria definitions.
 */
export function compareRankingSnapshots(older, newer) {
    const oldByAsset = new Map();
    older.entries.forEach((e) => oldByAsset.set(e.assetId, e));
    const newByAsset = new Map();
    newer.entries.forEach((e) => newByAsset.set(e.assetId, e));
    const movedUp = [];
    const movedDown = [];
    const unchangedRank = [];
    const newEntries = [];
    const removedEntries = [];
    const changedScores = [];
    for (const [assetId, newEntry] of newByAsset.entries()) {
        const oldEntry = oldByAsset.get(assetId);
        if (!oldEntry) {
            newEntries.push(assetId);
            continue;
        }
        const oldRank = older.methodology === 'score_based' ? oldEntry.calculatedPosition : oldEntry.manualPosition;
        const newRank = newer.methodology === 'score_based' ? newEntry.calculatedPosition : newEntry.manualPosition;
        if (newRank < oldRank) {
            movedUp.push({ assetId, fromRank: oldRank, toRank: newRank, delta: oldRank - newRank });
        }
        else if (newRank > oldRank) {
            movedDown.push({ assetId, fromRank: oldRank, toRank: newRank, delta: newRank - oldRank });
        }
        else {
            unchangedRank.push({ assetId, rank: newRank });
        }
        const allCritIds = new Set([
            ...Object.keys(oldEntry.scores || {}),
            ...Object.keys(newEntry.scores || {}),
        ]);
        for (const cid of allCritIds) {
            const sOld = oldEntry.scores?.[cid]?.score ?? null;
            const sNew = newEntry.scores?.[cid]?.score ?? null;
            if (sOld !== sNew) {
                changedScores.push({ assetId, criterionId: cid, oldScore: sOld, newScore: sNew });
            }
        }
    }
    for (const assetId of oldByAsset.keys()) {
        if (!newByAsset.has(assetId)) {
            removedEntries.push(assetId);
        }
    }
    const oldCritMap = new Map(older.criteriaDefinitions.map((c) => [c.id, c]));
    const newCritMap = new Map(newer.criteriaDefinitions.map((c) => [c.id, c]));
    const addedCriteria = [];
    const removedCriteria = [];
    const weightChanges = [];
    for (const [cid, nCrit] of newCritMap.entries()) {
        const oCrit = oldCritMap.get(cid);
        if (!oCrit) {
            addedCriteria.push(nCrit.name);
        }
        else {
            const oWeight = older.customWeights?.[cid] ?? oCrit.weight;
            const nWeight = newer.customWeights?.[cid] ?? nCrit.weight;
            if (oWeight !== nWeight) {
                weightChanges.push({ criterionName: nCrit.name, oldWeight: oWeight, newWeight: nWeight });
            }
        }
    }
    for (const [cid, oCrit] of oldCritMap.entries()) {
        if (!newCritMap.has(cid)) {
            removedCriteria.push(oCrit.name);
        }
    }
    return {
        movedUp,
        movedDown,
        unchangedRank,
        newEntries,
        removedEntries,
        changedScores,
        changedCriteria: {
            addedCriteria,
            removedCriteria,
            weightChanges,
        },
    };
}
/**
 * Computes Elo / Bradley-Terry pairwise preference scores from comparison history
 * to suggest an ordering without ever overwriting manual rankings automatically.
 */
export function computePairwiseSuggestedOrder(assetIds, comparisons, criterionFilter = 'overall') {
    const ratings = new Map();
    for (const id of assetIds) {
        ratings.set(id, { rating: 1200, wins: 0, losses: 0, ties: 0 });
    }
    const K = 32;
    const relevant = comparisons.filter((c) => c.outcome !== 'skip' && (criterionFilter === 'all' || c.criterionId === criterionFilter));
    for (const comp of relevant) {
        const recA = ratings.get(comp.assetAId);
        const recB = ratings.get(comp.assetBId);
        if (!recA || !recB)
            continue;
        const expectedA = 1 / (1 + Math.pow(10, (recB.rating - recA.rating) / 400));
        const expectedB = 1 - expectedA;
        let actualA = 0.5;
        let actualB = 0.5;
        if (comp.outcome === 'A') {
            actualA = 1;
            actualB = 0;
            recA.wins += 1;
            recB.losses += 1;
        }
        else if (comp.outcome === 'B') {
            actualA = 0;
            actualB = 1;
            recB.wins += 1;
            recA.losses += 1;
        }
        else if (comp.outcome === 'equal') {
            recA.ties += 1;
            recB.ties += 1;
        }
        recA.rating = Math.round(recA.rating + K * (actualA - expectedA));
        recB.rating = Math.round(recB.rating + K * (actualB - expectedB));
    }
    const sorted = [...ratings.entries()]
        .map(([assetId, stats]) => ({ assetId, ...stats }))
        .sort((a, b) => b.rating - a.rating);
    return sorted.map((item, idx) => ({
        ...item,
        suggestedRank: idx + 1,
    }));
}
