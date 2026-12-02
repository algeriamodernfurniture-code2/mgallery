import React, { useMemo, useState } from '../wp-element-react.js';
import { Trophy, Undo2, Medal } from '../icons.js';

const h = React.createElement;
const selectClass = 'min-w-0 w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2.5 text-sm';

export function TournamentStudioView({ rankings, assets, tournaments, matchups, eloRatings, eloRatingHistory = [], onCreateTournament, onRecordResult, onReverseResult }) {
    const [rankingId, setRankingId] = useState(rankings[0]?.id || '');
    const [profileId, setProfileId] = useState('');
    const [format, setFormat] = useState('round_robin');
    const [activeTournamentId, setActiveTournamentId] = useState(tournaments[0]?.id || '');
    const [historyAssetId, setHistoryAssetId] = useState('');
    const chosenRanking = rankings.find((ranking) => ranking.id === rankingId) || null;
    const currentTournament = tournaments.find((item) => item.id === activeTournamentId) || tournaments[0] || null;
    const tournamentMatches = useMemo(() => currentTournament ? matchups.filter((match) => match.tournamentId === currentTournament.id) : [], [matchups, currentTournament]);
    const ratings = useMemo(() => currentTournament ? eloRatings.filter((rating) => rating.tournamentId === currentTournament.id).sort((a, b) => b.rating - a.rating) : [], [eloRatings, currentTournament]);
    const assetMap = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);
    const pending = tournamentMatches.filter((match) => match.outcome === 'pending');
    const completedMatches = tournamentMatches.filter((match) => ['a', 'b', 'draw'].includes(match.outcome)).sort((a, b) => (b.round || 1) - (a.round || 1) || String(b.completedAt || '').localeCompare(String(a.completedAt || '')));
    const currentRound = currentTournament?.format === 'knockout' ? Math.min(...pending.map((match) => match.round || 1), Math.max(1, ...tournamentMatches.map((match) => match.round || 1))) : 0;
    const champion = currentTournament?.status === 'completed' && currentTournament.format === 'knockout'
        ? tournamentMatches.filter((match) => match.round === Math.max(...tournamentMatches.map((item) => item.round || 1))).map((match) => match.winnerAssetId).find(Boolean)
        : null;
    const chosenHistoryAssetId = historyAssetId && ratings.some((rating) => rating.assetId === historyAssetId) ? historyAssetId : ratings[0]?.assetId || '';
    const chosenHistory = eloRatingHistory.filter((item) => item.tournamentId === currentTournament?.id && item.assetId === chosenHistoryAssetId).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    const historyValues = chosenHistory.length ? [1500, ...chosenHistory.map((item) => Number(item.after || 1500))] : [];
    const historyMin = historyValues.length ? Math.min(...historyValues, 1500) - 12 : 1488;
    const historyMax = historyValues.length ? Math.max(...historyValues, 1500) + 12 : 1512;
    const historyPoints = historyValues.map((value, index) => `${historyValues.length < 2 ? 12 : 12 + index * (296 / (historyValues.length - 1))},${76 - ((value - historyMin) / Math.max(1, historyMax - historyMin)) * 58}`).join(' ');
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const handlePrintTournamentReport = () => {
        if (!currentTournament) return;
        const popup = window.open('about:blank', '_blank');
        if (!popup) { window.alert('Allow pop-ups for this WordPress site to print the tournament report.'); return; }
        popup.opener = null;
        const rows = ratings.map((rating, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(assetMap.get(rating.assetId)?.title || 'Asset')}</td><td>${Math.round(rating.rating)}</td><td>${rating.wins || 0}</td><td>${rating.draws || 0}</td><td>${rating.losses || 0}</td></tr>`).join('');
        const results = completedMatches.map((match) => `<tr><td>${match.round || 1}</td><td>${escapeHtml(assetMap.get(match.assetAId)?.title || 'Asset')}</td><td>${escapeHtml(assetMap.get(match.assetBId)?.title || 'Asset')}</td><td>${match.outcome === 'draw' ? 'Tie' : escapeHtml(assetMap.get(match.winnerAssetId)?.title || 'Winner')}</td><td>${escapeHtml(match.completedAt || '')}</td></tr>`).join('');
        popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(currentTournament.title)} — Report</title><style>body{font:14px system-ui,sans-serif;margin:28px;color:#172033}h1{font-size:25px}h2{margin-top:28px;font-size:17px}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{padding:8px;text-align:left;border-bottom:1px solid #dbe2ea;font-size:12px}th{background:#f1f5f9}footer{margin-top:24px;color:#64748b;font-size:11px}@media print{body{margin:12mm}}</style></head><body><h1>${escapeHtml(currentTournament.title)}</h1><p>${escapeHtml(currentTournament.format || 'ranking')} · ${completedMatches.length} decisions · Generated ${new Date().toLocaleString()}</p><h2>Elo standings</h2><table><thead><tr><th>Rank</th><th>Asset</th><th>Rating</th><th>W</th><th>D</th><th>L</th></tr></thead><tbody>${rows}</tbody></table><h2>Recorded results</h2><table><thead><tr><th>Round</th><th>Asset A</th><th>Asset B</th><th>Outcome</th><th>Date</th></tr></thead><tbody>${results}</tbody></table><footer>VLRS preference ratings are estimates from pairwise choices, not objective quality scores. Initial Elo: 1500 · K-factor: 32.</footer><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),400));</script></body></html>`);
        popup.document.close();
    };

    const handleCreate = () => {
        const createdId = onCreateTournament(rankingId, profileId || chosenRanking?.activeProfileId, format);
        if (createdId) setActiveTournamentId(createdId);
    };

    return h('div', { className: 'space-y-6 min-w-0' },
        h('header', { className: 'flex flex-col sm:flex-row sm:items-end justify-between gap-3' },
            h('div', null,
                h('h1', { className: 'text-2xl sm:text-3xl font-semibold tracking-tight' }, 'Tournament & Elo'),
                h('p', { className: 'text-sm text-zinc-500 mt-1' }, 'Run preference comparisons with round-robin or single-elimination brackets. Elo remains separate from criteria scores.')),
            h('span', { className: 'text-xs text-zinc-500' }, 'Elo starts at 1500 · K = 32')),
        h('section', { className: 'rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 sm:p-5 space-y-3' },
            h('h2', { className: 'font-semibold' }, 'Create a tournament'),
            h('div', { className: 'grid grid-cols-1 md:grid-cols-4 gap-3' },
                h('select', { value: rankingId, onChange: (event) => { setRankingId(event.target.value); setProfileId(''); }, className: selectClass },
                    h('option', { value: '' }, 'Choose ranking'), rankings.map((ranking) => h('option', { key: ranking.id, value: ranking.id }, ranking.title))),
                h('select', { value: profileId || chosenRanking?.activeProfileId || '', onChange: (event) => setProfileId(event.target.value), className: selectClass },
                    h('option', { value: '' }, 'Choose profile'), (chosenRanking?.profiles || []).map((profile) => h('option', { key: profile.id, value: profile.id }, profile.name))),
                h('select', { value: format, onChange: (event) => setFormat(event.target.value), className: selectClass },
                    h('option', { value: 'round_robin' }, 'Round robin · max 16'), h('option', { value: 'knockout' }, 'Knockout · max 32')),
                h('button', { type: 'button', disabled: !chosenRanking, onClick: handleCreate, className: 'rounded-lg px-4 py-2.5 text-sm font-medium bg-teal-700 text-white disabled:opacity-40 hover:bg-teal-800' }, 'Create tournament')),
            h('p', { className: 'text-xs text-zinc-500' }, format === 'round_robin' ? 'Every pair is compared once; ties are allowed.' : 'Single-elimination bracket. Byes advance automatically; knockout matches cannot end in a tie.')),
        tournaments.length > 0 ? h(React.Fragment, null,
            h('div', { className: 'flex flex-col sm:flex-row sm:items-center justify-between gap-3' },
                h('select', { value: currentTournament?.id || '', onChange: (event) => setActiveTournamentId(event.target.value), className: 'min-w-0 max-w-full sm:max-w-md rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2.5 text-sm' },
                    tournaments.map((tournament) => h('option', { key: tournament.id, value: tournament.id }, tournament.title))),
                currentTournament ? h('div', { className: 'flex flex-wrap items-center gap-2' }, h('span', { className: 'text-xs text-zinc-500 tabular-nums' }, `${completedMatches.length} decisions recorded · ${pending.length} remaining`), h('button', { type: 'button', onClick: handlePrintTournamentReport, className: 'rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900' }, 'Print report / PDF')) : null),
            currentTournament ? h('div', { className: 'grid grid-cols-1 xl:grid-cols-3 gap-5 min-w-0' },
                h('section', { className: 'xl:col-span-2 space-y-3 min-w-0' },
                    h('div', { className: 'flex items-center justify-between gap-2' },
                        h('h2', { className: 'font-semibold' }, currentTournament.format === 'knockout' ? `Round ${currentRound || Math.max(1, ...tournamentMatches.map((match) => match.round || 1))}` : 'Match queue'),
                        h('span', { className: 'text-xs text-zinc-500' }, `${pending.length} remaining`)),
                    pending.length === 0
                        ? h('div', { className: 'rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 text-center text-sm text-zinc-500' }, currentTournament.status === 'completed' ? h('span', { className: 'inline-flex items-center gap-2' }, h(Medal, { className: 'w-5 h-5 text-amber-500' }), `Champion: ${assetMap.get(champion)?.title || 'Winner'}`) : 'No pending comparisons.')
                        : pending.map((match) => {
                            const assetA = assetMap.get(match.assetAId);
                            const assetB = assetMap.get(match.assetBId);
                            if (!assetA || !assetB) return null;
                            return h('article', { key: match.id, className: 'rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 sm:p-4 space-y-3' },
                                h('div', { className: 'flex items-center justify-between text-[11px] text-zinc-500' }, h('span', null, `Round ${match.round || 1} · Match ${match.matchIndex || ''}`), h('span', null, currentTournament.format === 'knockout' ? 'Pick one winner' : 'Preference comparison')),
                                h('div', { className: 'grid grid-cols-2 gap-3' }, [assetA, assetB].map((asset, index) => h('div', { key: asset.id, className: 'min-w-0 space-y-2' },
                                    h('div', { className: 'aspect-[4/3] overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-900' }, h('img', { src: asset.imageUrl, alt: asset.title, loading: 'lazy', className: 'w-full h-full object-contain' })),
                                    h('p', { className: 'text-xs font-medium truncate' }, asset.title),
                                    h('button', { type: 'button', onClick: () => onRecordResult(match, index === 0 ? 'a' : 'b'), className: 'w-full rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs py-2.5 font-medium' }, `Choose ${index === 0 ? 'A' : 'B'}`)))),
                                currentTournament.format !== 'knockout' ? h('button', { type: 'button', onClick: () => onRecordResult(match, 'draw'), className: 'w-full rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs py-2 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900' }, 'Record a tie') : null);
                        }),
                    completedMatches.length > 0 ? h('details', { className: 'rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950' },
                        h('summary', { className: 'cursor-pointer px-4 py-3 text-sm font-medium' }, `Recorded results (${completedMatches.length})`),
                        h('div', { className: 'divide-y divide-zinc-100 dark:divide-zinc-800 px-4' }, completedMatches.map((match) => {
                            const a = assetMap.get(match.assetAId);
                            const b = assetMap.get(match.assetBId);
                            return h('div', { key: match.id, className: 'flex items-center justify-between gap-3 py-2 text-xs' },
                                h('div', { className: 'min-w-0' }, h('span', { className: 'text-zinc-500 mr-2' }, `R${match.round || 1}`), `${a?.title || 'Asset'} vs ${b?.title || 'Asset'}`, h('span', { className: 'ml-2 text-teal-700 dark:text-teal-300' }, match.outcome === 'draw' ? 'Tie' : `Winner: ${assetMap.get(match.winnerAssetId)?.title || 'A'}`)),
                                h('button', { type: 'button', onClick: () => onReverseResult?.(match), className: 'inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-700 px-2 py-1 text-[10px] text-zinc-600 dark:text-zinc-300' }, h(Undo2, { className: 'w-3 h-3' }), 'Reverse'));
                        }))) : null),
                h('section', { className: 'rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3 min-w-0' },
                    h('div', { className: 'flex items-center gap-2' }, h(Trophy, { className: 'w-4 h-4 text-amber-600' }), h('h2', { className: 'font-semibold' }, 'Elo standings')),
                    ratings.length === 0 ? h('p', { className: 'text-xs text-zinc-500' }, 'Ratings appear after the first comparison.') : ratings.map((rating, index) => h('div', { key: rating.id, className: 'flex items-center justify-between gap-3 py-2 border-b border-zinc-100 dark:border-zinc-800 last:border-0' },
                        h('div', { className: 'min-w-0 flex items-center gap-2' }, h('span', { className: 'text-xs text-zinc-400 tabular-nums' }, index + 1), h('span', { className: 'text-xs truncate' }, assetMap.get(rating.assetId)?.title || 'Asset')),
                        h('div', { className: 'text-right shrink-0' }, h('strong', { className: 'text-sm tabular-nums' }, Math.round(rating.rating)), h('p', { className: 'text-[10px] text-zinc-400' }, `${rating.wins || 0}W · ${rating.draws || 0}D · ${rating.losses || 0}L`)))),
                    ratings.length > 0 ? h('div', { className: 'pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2' }, h('div', { className: 'flex items-center justify-between gap-2' }, h('h3', { className: 'text-xs font-semibold' }, 'Rating progression'), h('select', { value: chosenHistoryAssetId, onChange: (event) => setHistoryAssetId(event.target.value), className: 'max-w-[58%] min-w-0 rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 py-1 text-[10px]' }, ratings.map((rating) => h('option', { key: rating.assetId, value: rating.assetId }, assetMap.get(rating.assetId)?.title || 'Asset')))), historyPoints.length > 1 ? h('svg', { viewBox: '0 0 320 90', role: 'img', 'aria-label': 'Elo rating progression', className: 'w-full h-24 overflow-visible' }, h('line', { x1: 12, y1: 76, x2: 308, y2: 76, stroke: 'currentColor', opacity: '.18' }), h('line', { x1: 12, y1: 18, x2: 308, y2: 18, stroke: 'currentColor', opacity: '.12' }), h('polyline', { points: historyPoints, fill: 'none', stroke: '#0F766E', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' })) : h('p', { className: 'text-[10px] text-zinc-500' }, 'A progression line appears after this image has completed multiple comparisons.'), chosenHistory.length ? h('p', { className: 'text-[10px] text-zinc-500 tabular-nums' }, `${chosenHistory.length} rating updates · current ${Math.round(ratings.find((rating) => rating.assetId === chosenHistoryAssetId)?.rating || 1500)}`) : null) : null,
                    h('p', { className: 'text-[11px] text-zinc-400 pt-2' }, 'Ratings are rebuilt from saved results whenever a result is reversed.')))
            : null)
        : h('div', { className: 'rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-sm text-zinc-500' }, 'Create a tournament to start comparing images.'),
        h('p', { className: 'text-[11px] text-zinc-400' }, 'New assets begin at 1500 Elo. K-factor is 32. Elo is a preference estimate, not an objective quality score.'));
}
