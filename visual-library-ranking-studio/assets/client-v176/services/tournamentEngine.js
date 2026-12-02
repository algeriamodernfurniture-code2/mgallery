/** Creates a round-robin set of unique head-to-head matchups. */
export function createRoundRobinMatchups(tournamentId, assetIds) {
    const participants = [...assetIds];
    if (participants.length % 2 === 1) participants.push(null);
    const rounds = [];
    const size = participants.length;
    if (size < 2) return [];
    const rotation = [...participants];
    for (let roundIndex = 0; roundIndex < size - 1; roundIndex += 1) {
        const roundPairs = [];
        for (let slot = 0; slot < size / 2; slot += 1) {
            const assetAId = rotation[slot];
            const assetBId = rotation[size - 1 - slot];
            if (assetAId && assetBId) roundPairs.push({ assetAId, assetBId });
        }
        rounds.push(roundPairs);
        // Keep the first participant fixed; rotate the remaining positions.
        rotation.splice(1, 0, rotation.pop());
    }
    const matchups = [];
    rounds.forEach((pairs, roundIndex) => pairs.forEach((pair, matchIndex) => {
        matchups.push({
            id: `match_${tournamentId}_r${roundIndex + 1}_m${matchIndex + 1}`,
            tournamentId,
            round: roundIndex + 1,
            assetAId: pair.assetAId,
            assetBId: pair.assetBId,
            winnerAssetId: null,
            outcome: 'pending',
            completedAt: null,
            createdAt: new Date().toISOString(),
        });
    }));
    return matchups;
}

export function calculateEloResult(ratingA, ratingB, outcome, kFactor = 32) {
    const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
    const expectedB = 1 - expectedA;
    const scoreA = outcome === 'a' ? 1 : outcome === 'draw' ? 0.5 : 0;
    const scoreB = 1 - scoreA;
    return {
        ratingABefore: ratingA,
        ratingBBefore: ratingB,
        ratingAAfter: Math.round((ratingA + kFactor * (scoreA - expectedA)) * 100) / 100,
        ratingBAfter: Math.round((ratingB + kFactor * (scoreB - expectedB)) * 100) / 100,
        expectedA,
        expectedB,
        scoreA,
        scoreB,
    };
}

/** Create the opening round of a seeded single-elimination bracket. Byes advance automatically. */
export function createKnockoutMatchups(tournamentId, assetIds) {
    const size = assetIds.length;
    if (size < 2) return [];
    let bracketSize = 2;
    while (bracketSize < size) bracketSize *= 2;
    const slots = [...assetIds];
    while (slots.length < bracketSize) slots.push(null);
    const matches = [];
    for (let index = 0; index < bracketSize / 2; index += 1) {
        const assetAId = slots[index];
        const assetBId = slots[bracketSize - 1 - index];
        if (!assetAId && !assetBId) continue;
        const isBye = !assetAId || !assetBId;
        matches.push({
            id: `match_${tournamentId}_r1_m${index + 1}`,
            tournamentId,
            round: 1,
            matchIndex: index + 1,
            assetAId,
            assetBId,
            winnerAssetId: assetAId || assetBId,
            outcome: isBye ? 'bye' : 'pending',
            completedAt: isBye ? new Date().toISOString() : null,
            createdAt: new Date().toISOString(),
        });
    }
    return matches;
}

/** Generate the next knockout round from the previous round's winners. */
export function createKnockoutNextRoundMatchups(tournamentId, winnerIds, round) {
    const matches = [];
    for (let index = 0; index < winnerIds.length; index += 2) {
        const assetAId = winnerIds[index] || null;
        const assetBId = winnerIds[index + 1] || null;
        if (!assetAId && !assetBId) continue;
        const isBye = !assetBId;
        matches.push({
            id: `match_${tournamentId}_r${round}_m${Math.floor(index / 2) + 1}`,
            tournamentId,
            round,
            matchIndex: Math.floor(index / 2) + 1,
            assetAId,
            assetBId,
            winnerAssetId: isBye ? assetAId : null,
            outcome: isBye ? 'bye' : 'pending',
            completedAt: isBye ? new Date().toISOString() : null,
            createdAt: new Date().toISOString(),
        });
    }
    return matches;
}

/** Replay Elo from immutable match results; use after correcting or reversing a result. */
export function rebuildTournamentElo(assetIds, matches, kFactor = 32) {
    const ratings = new Map(assetIds.map((assetId) => [assetId, { assetId, rating: 1500, gamesPlayed: 0, wins: 0, losses: 0, draws: 0 }]));
    const history = [];
    const ordered = [...matches].filter((match) => match.outcome === 'a' || match.outcome === 'b' || match.outcome === 'draw')
        .sort((a, b) => String(a.completedAt || '').localeCompare(String(b.completedAt || '')) || String(a.id).localeCompare(String(b.id)));
    for (const match of ordered) {
        const a = ratings.get(match.assetAId);
        const b = ratings.get(match.assetBId);
        if (!a || !b) continue;
        const result = calculateEloResult(a.rating, b.rating, match.outcome, kFactor);
        const now = match.completedAt || new Date().toISOString();
        const beforeA = a.rating;
        const beforeB = b.rating;
        a.rating = result.ratingAAfter;
        b.rating = result.ratingBAfter;
        a.gamesPlayed += 1; b.gamesPlayed += 1;
        if (match.outcome === 'draw') { a.draws += 1; b.draws += 1; }
        else if (match.outcome === 'a') { a.wins += 1; b.losses += 1; }
        else { b.wins += 1; a.losses += 1; }
        history.push({ id: `elo_hist_${match.id}_${match.assetAId}`, tournamentId: match.tournamentId, matchId: match.id, assetId: match.assetAId, before: beforeA, after: a.rating, createdAt: now });
        history.push({ id: `elo_hist_${match.id}_${match.assetBId}`, tournamentId: match.tournamentId, matchId: match.id, assetId: match.assetBId, before: beforeB, after: b.rating, createdAt: now });
    }
    return { ratings: [...ratings.values()], history };
}
