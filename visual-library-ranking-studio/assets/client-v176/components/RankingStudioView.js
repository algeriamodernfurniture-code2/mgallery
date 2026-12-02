import React, { useMemo, useState } from '../wp-element-react.js';
import { ArrowLeft, ChevronDown, ChevronUp, Download, Heart, Plus, RotateCcw, Sparkles, Trash2, } from '../icons.js';
import { compareRankingSnapshots, computePairwiseSuggestedOrder, moveEntryManually, recomputeRankingPositions, resetHybridOverridesToCalculated, } from '../services/rankingEngine.js';
import { requestAiPairwiseNeutralComparison } from '../services/aiService.js';
import { ResilientImage } from './ResilientImage.js';
export const RankingStudioView = ({ rankings, rankingEntries, galleries, galleryAssets, assets, criteriaCategories, criteria, pairwiseComparisons, snapshots, selectedRankingId, aiEnabled, confirmBeforeResetOverrides, onSelectRanking, onOpenAssetViewer, onCreateRanking, onUpdateRanking, onDeleteRanking, onUpdateProfileEntries, onAddRankingProfile, onRecordPairwiseComparison, onCreateSnapshot, onRestoreSnapshot, onExportSingleRanking, }) => {
    const [subTab, setSubTab] = useState('table');
    const [expandedEntryId, setExpandedEntryId] = useState(null);
    const [completionFilter, setCompletionFilter] = useState('all');
    const [sortCriterionFilter, setSortCriterionFilter] = useState('default');
    // Create Ranking Modal state
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [newCategory, setNewCategory] = useState('Architectural Evaluation');
    const [newMethodology, setNewMethodology] = useState('hybrid');
    const [newProfileName, setNewProfileName] = useState('Primary Curatorial Profile');
    const [selectedSourceGalleryIds, setSelectedSourceGalleryIds] = useState([]);
    const [selectedDirectAssetIds, setSelectedDirectAssetIds] = useState([]);
    // New Profile Modal state
    const [isNewProfileOpen, setIsNewProfileOpen] = useState(false);
    const [profName, setProfName] = useState('');
    const [profDesc, setProfDesc] = useState('');
    // Reset Hybrid Override confirmation
    const [confirmResetOverridesOpen, setConfirmResetOverridesOpen] = useState(false);
    // Pairwise Comparison state
    const [pairIdxA, setPairIdxA] = useState(0);
    const [pairIdxB, setPairIdxB] = useState(1);
    const [pairCriterionId, setPairCriterionId] = useState('overall');
    const [confirmApplyPairwiseOpen, setConfirmApplyPairwiseOpen] = useState(false);
    const [aiPairSummary, setAiPairSummary] = useState(null);
    const [aiPairLoading, setAiPairLoading] = useState(false);
    // Snapshot state
    const [snapshotNoteInput, setSnapshotNoteInput] = useState('');
    const [compareOlderId, setCompareOlderId] = useState('');
    const [compareNewerId, setCompareNewerId] = useState('');
    const [confirmRestoreSnapId, setConfirmRestoreSnapId] = useState(null);
    const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
    const activeRanking = useMemo(() => rankings.find((r) => r.id === selectedRankingId) || null, [rankings, selectedRankingId]);
    const activeProfile = useMemo(() => {
        if (!activeRanking)
            return null;
        return (activeRanking.profiles.find((p) => p.id === activeRanking.activeProfileId) ||
            activeRanking.profiles[0] ||
            null);
    }, [activeRanking]);
    const profileCriteria = useMemo(() => {
        if (!activeProfile)
            return [];
        return criteria
            .filter((c) => activeProfile.criteriaIds.includes(c.id))
            .sort((a, b) => a.orderIndex - b.orderIndex);
    }, [activeProfile, criteria]);
    // Live recomputation of entries and score breakdowns for the active profile
    const { computedEntries, breakdowns } = useMemo(() => {
        if (!activeRanking || !activeProfile) {
            return {
                computedEntries: [],
                breakdowns: {},
            };
        }
        const rawEntries = rankingEntries.filter((e) => e.rankingId === activeRanking.id && e.profileId === activeProfile.id);
        const res = recomputeRankingPositions(rawEntries, activeRanking.methodology, profileCriteria, activeProfile.customWeights);
        return { computedEntries: res.entries, breakdowns: res.breakdowns };
    }, [activeRanking, activeProfile, rankingEntries, profileCriteria]);
    // Filtered and sorted entries for display
    const displayedEntries = useMemo(() => {
        return computedEntries
            .filter((entry) => {
            const bd = breakdowns[entry.id];
            if (!bd)
                return true;
            if (completionFilter === 'complete' && bd.isProvisional)
                return false;
            if (completionFilter === 'provisional' && !bd.isProvisional)
                return false;
            return true;
        })
            .sort((a, b) => {
            if (sortCriterionFilter !== 'default') {
                const scoreA = a.scores?.[sortCriterionFilter]?.score ?? -1;
                const scoreB = b.scores?.[sortCriterionFilter]?.score ?? -1;
                return scoreB - scoreA;
            }
            if (activeRanking?.methodology === 'score_based') {
                return a.calculatedPosition - b.calculatedPosition;
            }
            return a.manualPosition - b.manualPosition;
        });
    }, [computedEntries, breakdowns, completionFilter, sortCriterionFilter, activeRanking]);
    // Pairwise Comparison Elo Suggested Order
    const pairwiseSuggested = useMemo(() => {
        if (!activeRanking || !activeProfile)
            return [];
        const assetIds = computedEntries.map((e) => e.assetId);
        const relevantComparisons = pairwiseComparisons.filter((c) => c.rankingId === activeRanking.id && c.profileId === activeProfile.id);
        return computePairwiseSuggestedOrder(assetIds, relevantComparisons, pairCriterionId);
    }, [activeRanking, activeProfile, computedEntries, pairwiseComparisons, pairCriterionId]);
    // Snapshots for this ranking
    const rankingSnapshots = useMemo(() => {
        if (!activeRanking)
            return [];
        return snapshots
            .filter((s) => s.rankingId === activeRanking.id)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [activeRanking, snapshots]);
    const snapshotDiff = useMemo(() => {
        const older = rankingSnapshots.find((s) => s.id === compareOlderId);
        const newer = rankingSnapshots.find((s) => s.id === compareNewerId);
        if (!older || !newer)
            return null;
        return compareRankingSnapshots(older, newer);
    }, [rankingSnapshots, compareOlderId, compareNewerId]);
    // Handlers
    const handleCreateRankingSubmit = (e) => {
        e.preventDefault();
        if (!newTitle.trim())
            return;
        const fromGalleries = galleryAssets
            .filter((ga) => selectedSourceGalleryIds.includes(ga.galleryId))
            .map((ga) => ga.assetId);
        const combinedAssetIds = Array.from(new Set([...fromGalleries, ...selectedDirectAssetIds]));
        const fallbackAssetIds = combinedAssetIds.length > 0 ? combinedAssetIds : assets.slice(0, 4).map((a) => a.id);
        onCreateRanking({
            title: newTitle.trim(),
            description: newDesc.trim(),
            category: newCategory.trim() || 'Visual Evaluation',
            methodology: newMethodology,
            sourceGalleryIds: selectedSourceGalleryIds,
            selectedAssetIds: fallbackAssetIds,
            initialProfileName: newProfileName.trim() || 'Primary Profile',
            criteriaIds: criteria.filter((c) => c.enabled && !c.archived).map((c) => c.id),
        });
        setNewTitle('');
        setNewDesc('');
        setSelectedSourceGalleryIds([]);
        setSelectedDirectAssetIds([]);
        setIsCreateOpen(false);
    };
    const handleScoreChange = (entryId, criterionId, rawVal) => {
        if (!activeRanking || !activeProfile)
            return;
        const numVal = rawVal === '' ? null : Number(rawVal);
        const nextEntries = computedEntries.map((entry) => {
            if (entry.id !== entryId)
                return entry;
            const prevScoreObj = entry.scores?.[criterionId] || {
                criterionId,
                score: null,
                note: '',
                updatedAt: new Date().toISOString(),
            };
            return {
                ...entry,
                scores: {
                    ...entry.scores,
                    [criterionId]: {
                        ...prevScoreObj,
                        score: numVal,
                        updatedAt: new Date().toISOString(),
                    },
                },
                updatedAt: new Date().toISOString(),
            };
        });
        const recomputed = recomputeRankingPositions(nextEntries, activeRanking.methodology, profileCriteria, activeProfile.customWeights);
        onUpdateProfileEntries(activeRanking.id, activeProfile.id, recomputed.entries);
    };
    const handleEvaluationNoteChange = (entryId, note) => {
        if (!activeRanking || !activeProfile)
            return;
        const nextEntries = computedEntries.map((e) => e.id === entryId ? { ...e, evaluationNote: note, updatedAt: new Date().toISOString() } : e);
        onUpdateProfileEntries(activeRanking.id, activeProfile.id, nextEntries);
    };
    const handleMoveManualPosition = (entryId, delta) => {
        if (!activeRanking || !activeProfile)
            return;
        const idx = computedEntries.findIndex((e) => e.id === entryId);
        if (idx === -1)
            return;
        const moved = moveEntryManually(computedEntries, entryId, idx + delta, activeRanking.methodology);
        onUpdateProfileEntries(activeRanking.id, activeProfile.id, moved);
    };
    const handleToggleTieWithAbove = (entryId, index) => {
        if (!activeRanking || !activeProfile || index === 0)
            return;
        const aboveEntry = computedEntries[index - 1];
        const targetRank = aboveEntry.tiedRank ||
            (activeRanking.methodology === 'score_based'
                ? aboveEntry.calculatedPosition
                : aboveEntry.manualPosition);
        const nextEntries = computedEntries.map((e) => {
            if (e.id === entryId) {
                return {
                    ...e,
                    tiedRank: e.tiedRank === targetRank ? null : targetRank,
                    updatedAt: new Date().toISOString(),
                };
            }
            return e;
        });
        onUpdateProfileEntries(activeRanking.id, activeProfile.id, nextEntries);
    };
    const handleResetHybridOverrides = () => {
        if (!activeRanking || !activeProfile)
            return;
        const reset = resetHybridOverridesToCalculated(computedEntries);
        onUpdateProfileEntries(activeRanking.id, activeProfile.id, reset);
        setConfirmResetOverridesOpen(false);
    };
    const handleCustomWeightChange = (criterionId, nextWeight) => {
        if (!activeRanking || !activeProfile)
            return;
        const updatedProfiles = activeRanking.profiles.map((p) => {
            if (p.id !== activeProfile.id)
                return p;
            return {
                ...p,
                customWeights: {
                    ...p.customWeights,
                    [criterionId]: Math.max(0, nextWeight),
                },
                updatedAt: new Date().toISOString(),
            };
        });
        onUpdateRanking({
            ...activeRanking,
            profiles: updatedProfiles,
            updatedAt: new Date().toISOString(),
        });
    };
    const handlePairwiseChoice = (outcome) => {
        if (!activeRanking || !activeProfile || computedEntries.length < 2)
            return;
        const entryA = computedEntries[pairIdxA % computedEntries.length];
        const entryB = computedEntries[pairIdxB % computedEntries.length];
        if (!entryA || !entryB || entryA.assetId === entryB.assetId)
            return;
        onRecordPairwiseComparison({
            rankingId: activeRanking.id,
            profileId: activeProfile.id,
            criterionId: pairCriterionId,
            assetAId: entryA.assetId,
            assetBId: entryB.assetId,
            outcome,
        });
        setAiPairSummary(null);
        // Advance pair indices deterministically
        const len = computedEntries.length;
        const nextA = (pairIdxA + 1) % len;
        let nextB = (pairIdxB + 1) % len;
        if (nextB === nextA) {
            nextB = (nextA + 1) % len;
        }
        setPairIdxA(nextA);
        setPairIdxB(nextB);
    };
    const handleApplyPairwiseOrderConfirmed = () => {
        if (!activeRanking || !activeProfile)
            return;
        const rankMap = new Map(pairwiseSuggested.map((item) => [item.assetId, item.suggestedRank]));
        const reordered = [...computedEntries]
            .map((entry) => {
            const nextPos = rankMap.get(entry.assetId) ?? entry.manualPosition;
            return {
                ...entry,
                manualPosition: nextPos,
                isOverridden: activeRanking.methodology === 'hybrid' ? true : entry.isOverridden,
                updatedAt: new Date().toISOString(),
            };
        })
            .sort((a, b) => a.manualPosition - b.manualPosition);
        onUpdateProfileEntries(activeRanking.id, activeProfile.id, reordered);
        setConfirmApplyPairwiseOpen(false);
        setSubTab('table');
    };
    const handleRunAiNeutralPairComparison = async (assetA, assetB) => {
        setAiPairLoading(true);
        setAiPairSummary(null);
        try {
            const res = await requestAiPairwiseNeutralComparison(assetA, assetB);
            setAiPairSummary(res.comparisonSummary ||
                'Both plates exhibit distinct compositional balance; evaluate according to your active profile weightings.');
        }
        catch (err) {
            setAiPairSummary(err?.message || 'AI comparison unavailable.');
        }
        finally {
            setAiPairLoading(false);
        }
    };
    // RENDER RANKING DETAIL STUDIO
    if (activeRanking && activeProfile) {
        const hasHybridOverrides = activeRanking.methodology === 'hybrid' && computedEntries.some((e) => e.isOverridden);
        const pairEntryA = computedEntries.length >= 2 ? computedEntries[pairIdxA % computedEntries.length] : null;
        const pairEntryB = computedEntries.length >= 2 ? computedEntries[pairIdxB % computedEntries.length] : null;
        const pairAssetA = pairEntryA ? assetMap.get(pairEntryA.assetId) : undefined;
        const pairAssetB = pairEntryB ? assetMap.get(pairEntryB.assetId) : undefined;
        return (React.createElement("div", { className: "space-y-8" },
            React.createElement("div", { className: "flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
                React.createElement("div", { className: "space-y-1.5" },
                    React.createElement("button", { type: "button", onClick: () => onSelectRanking(null), className: "inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" },
                        React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }),
                        "All Ranking Lists"),
                    React.createElement("div", { className: "flex items-center gap-3" },
                        React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100" }, activeRanking.title),
                        React.createElement("button", { type: "button", onClick: () => onUpdateRanking({
                                ...activeRanking,
                                favorite: !activeRanking.favorite,
                                updatedAt: new Date().toISOString(),
                            }), className: `p-1.5 border ${activeRanking.favorite
                                ? 'border-rose-400 text-rose-500'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-400'}`, title: "Favorite Ranking" },
                            React.createElement(Heart, { className: `w-4 h-4 ${activeRanking.favorite ? 'fill-current' : ''}` }))),
                    React.createElement("p", { className: "text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl" }, activeRanking.description),
                    React.createElement("p", { className: "text-xs font-mono text-zinc-500" },
                        React.createElement("span", null, activeRanking.category),
                        React.createElement("span", { className: "mx-2" }, "\u00B7"),
                        React.createElement("span", { className: "tabular-nums" },
                            computedEntries.length,
                            " evaluated plates"),
                        React.createElement("span", { className: "mx-2" }, "\u00B7"),
                        React.createElement("span", { className: "tabular-nums" },
                            activeRanking.profiles.length,
                            " profiles"),
                        React.createElement("span", { className: "mx-2" }, "\u00B7"),
                        React.createElement("span", { className: "tabular-nums" },
                            rankingSnapshots.length,
                            " snapshots"))),
                React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                    React.createElement("div", { className: "flex items-center border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950" }, [
                        { id: 'manual', label: 'Manual Rank' },
                        { id: 'score_based', label: 'Score-Based' },
                        { id: 'hybrid', label: 'Hybrid Mode' },
                    ].map((m) => (React.createElement("button", { key: m.id, type: "button", onClick: () => onUpdateRanking({
                            ...activeRanking,
                            methodology: m.id,
                            updatedAt: new Date().toISOString(),
                        }), className: `px-3 py-2 text-xs font-medium transition-colors ${activeRanking.methodology === m.id
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}` }, m.label)))),
                    React.createElement("button", { type: "button", onClick: () => onExportSingleRanking(activeRanking.id, activeProfile.id), className: "px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 flex items-center gap-1.5", title: "Export Active Profile JSON" },
                        React.createElement(Download, { className: "w-3.5 h-3.5" }),
                        "Export Profile JSON"))),
            React.createElement("div", { className: "p-4 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3" },
                React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                    React.createElement("span", { className: "text-xs font-mono uppercase tracking-wider text-zinc-500 mr-1" }, "Active Ranking Profile:"),
                    activeRanking.profiles.map((prof) => (React.createElement("button", { key: prof.id, type: "button", onClick: () => onUpdateRanking({
                            ...activeRanking,
                            activeProfileId: prof.id,
                            updatedAt: new Date().toISOString(),
                        }), className: `px-3 py-1.5 text-xs font-medium border transition-colors ${activeProfile.id === prof.id
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                            : 'bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-900'}` }, prof.name))),
                    React.createElement("button", { type: "button", onClick: () => setIsNewProfileOpen(true), className: "px-2.5 py-1.5 text-xs font-mono border border-dashed border-zinc-400 dark:border-zinc-600 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 flex items-center gap-1" },
                        React.createElement(Plus, { className: "w-3 h-3" }),
                        "New Profile")),
                React.createElement("p", { className: "text-xs text-zinc-500" }, activeProfile.description)),
            React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                React.createElement("div", { className: "flex items-center gap-4 text-xs font-mono uppercase tracking-wider" },
                    React.createElement("button", { type: "button", onClick: () => setSubTab('table'), className: `pb-2 border-b-2 transition-colors ${subTab === 'table'
                            ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100 font-semibold'
                            : 'border-transparent text-zinc-500 hover:text-zinc-900'}` }, "1. Ranked Leaderboard & Scoring"),
                    React.createElement("button", { type: "button", onClick: () => setSubTab('weights'), className: `pb-2 border-b-2 transition-colors ${subTab === 'weights'
                            ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100 font-semibold'
                            : 'border-transparent text-zinc-500 hover:text-zinc-900'}` },
                        "2. Profile Criteria & Weights (",
                        profileCriteria.length,
                        ")"),
                    React.createElement("button", { type: "button", onClick: () => setSubTab('pairwise'), className: `pb-2 border-b-2 transition-colors ${subTab === 'pairwise'
                            ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100 font-semibold'
                            : 'border-transparent text-zinc-500 hover:text-zinc-900'}` }, "3. Pairwise Comparison Studio"),
                    React.createElement("button", { type: "button", onClick: () => setSubTab('snapshots'), className: `pb-2 border-b-2 transition-colors ${subTab === 'snapshots'
                            ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100 font-semibold'
                            : 'border-transparent text-zinc-500 hover:text-zinc-900'}` },
                        "4. History & Snapshots (",
                        rankingSnapshots.length,
                        ")")),
                hasHybridOverrides && subTab === 'table' && (React.createElement("div", { className: "flex items-center gap-2" }, !confirmResetOverridesOpen ? (React.createElement("button", { type: "button", onClick: () => confirmBeforeResetOverrides
                        ? setConfirmResetOverridesOpen(true)
                        : handleResetHybridOverrides(), className: "px-3 py-1 text-xs font-mono border border-amber-500/60 text-amber-700 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/30 flex items-center gap-1.5" },
                    React.createElement(RotateCcw, { className: "w-3.5 h-3.5" }),
                    "Reset Manual Hybrid Overrides")) : (React.createElement("div", { className: "flex items-center gap-2 p-1.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-400 text-xs" },
                    React.createElement("span", { className: "text-amber-900 dark:text-amber-200" }, "Reset all manual overrides to calculated score order?"),
                    React.createElement("button", { type: "button", onClick: handleResetHybridOverrides, className: "px-2 py-0.5 bg-amber-700 text-white font-medium" }, "Confirm Reset"),
                    React.createElement("button", { type: "button", onClick: () => setConfirmResetOverridesOpen(false), className: "px-2 py-0.5 border border-zinc-300 dark:border-zinc-700" }, "Cancel")))))),
            subTab === 'table' && (React.createElement("div", { className: "space-y-4" },
                React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-3" },
                    React.createElement("div", { className: "flex items-center gap-2 text-xs" },
                        React.createElement("span", { className: "font-mono uppercase text-zinc-500" }, "Filter Completion:"),
                        ['all', 'complete', 'provisional'].map((status) => (React.createElement("button", { key: status, type: "button", onClick: () => setCompletionFilter(status), className: `px-2.5 py-1 border capitalize ${completionFilter === status
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                : 'bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}` }, status === 'all'
                            ? 'All Entries'
                            : status === 'complete'
                                ? '100% Complete'
                                : 'Provisional (Incomplete)')))),
                    React.createElement("div", { className: "flex items-center gap-2 text-xs" },
                        React.createElement("span", { className: "font-mono uppercase text-zinc-500" }, "Sort By Criterion:"),
                        React.createElement("select", { value: sortCriterionFilter, onChange: (e) => setSortCriterionFilter(e.target.value), className: "px-2.5 py-1 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement("option", { value: "default" },
                                "Active Methodology (",
                                activeRanking.methodology,
                                ")"),
                            profileCriteria.map((c) => (React.createElement("option", { key: c.id, value: c.id },
                                "Criterion: ",
                                c.name)))))),
                React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800" }, displayedEntries.map((entry, idx) => {
                    const asset = assetMap.get(entry.assetId);
                    const bd = breakdowns[entry.id];
                    const isExpanded = expandedEntryId === entry.id;
                    const finalPosition = entry.tiedRank ||
                        (activeRanking.methodology === 'score_based'
                            ? entry.calculatedPosition
                            : entry.manualPosition);
                    if (!asset || !bd)
                        return null;
                    return (React.createElement("div", { key: entry.id, className: "bg-white dark:bg-zinc-950" },
                        React.createElement("div", { className: "p-4 flex flex-col md:flex-row md:items-center justify-between gap-4" },
                            React.createElement("div", { className: "flex items-center gap-4 min-w-0" },
                                React.createElement("div", { className: "flex flex-col items-center justify-center w-12 shrink-0" },
                                    React.createElement("span", { className: "font-serif text-2xl font-normal text-zinc-900 dark:text-zinc-100 tabular-nums" },
                                        "#",
                                        finalPosition),
                                    entry.tiedRank && (React.createElement("span", { className: "text-[10px] font-mono uppercase text-zinc-500" }, "Tied")),
                                    activeRanking.methodology !== 'score_based' && (React.createElement("div", { className: "flex items-center gap-1 mt-1" },
                                        React.createElement("button", { type: "button", onClick: () => handleMoveManualPosition(entry.id, -1), disabled: idx === 0, className: "p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25", title: "Move Up in Manual Order" },
                                            React.createElement(ChevronUp, { className: "w-3.5 h-3.5" })),
                                        React.createElement("button", { type: "button", onClick: () => handleMoveManualPosition(entry.id, 1), disabled: idx === displayedEntries.length - 1, className: "p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25", title: "Move Down in Manual Order" },
                                            React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }))))),
                                React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "w-24 h-16 shrink-0 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden" },
                                    React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, className: "w-full h-full object-cover" })),
                                React.createElement("div", { className: "min-w-0 space-y-1" },
                                    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" },
                                        React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "text-base font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate text-left" }, asset.title)),
                                    React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400 line-clamp-1" }, entry.evaluationNote || asset.description || 'No evaluation note yet'),
                                    React.createElement("p", { className: "text-[11px] font-mono text-zinc-500" },
                                        React.createElement("span", { className: "tabular-nums" },
                                            "Calculated Rank #",
                                            entry.calculatedPosition),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", { className: "tabular-nums" },
                                            bd.completedCount,
                                            "/",
                                            bd.totalApplicableCount,
                                            " criteria scored (",
                                            bd.completionPercentage,
                                            "%)"),
                                        bd.isProvisional && (React.createElement(React.Fragment, null,
                                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                            React.createElement("span", { className: "text-amber-600 dark:text-amber-400" },
                                                "Provisional (Missing: ",
                                                bd.missingCriteriaNames.join(', '),
                                                ")"))),
                                        activeRanking.methodology === 'hybrid' && entry.isOverridden && (React.createElement(React.Fragment, null,
                                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                            React.createElement("span", { className: "text-blue-600 dark:text-blue-400 font-semibold" }, "Manual Hybrid Override Active")))))),
                            React.createElement("div", { className: "flex items-center justify-between md:justify-end gap-4 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-zinc-100 dark:border-zinc-900" },
                                React.createElement("div", { className: "text-right font-mono" },
                                    React.createElement("div", { className: "text-xl font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums" },
                                        bd.normalizedTotalScore !== null
                                            ? `${bd.normalizedTotalScore.toFixed(1)}`
                                            : '—',
                                        React.createElement("span", { className: "text-xs text-zinc-400 font-normal" }, " / 100")),
                                    React.createElement("div", { className: "text-[11px] text-zinc-500 tabular-nums" }, bd.displayScore10 !== null
                                        ? `${bd.displayScore10.toFixed(2)} / 10 scale`
                                        : 'Unscored')),
                                React.createElement("div", { className: "flex items-center gap-1.5" },
                                    idx > 0 && activeRanking.methodology !== 'score_based' && (React.createElement("button", { type: "button", onClick: () => handleToggleTieWithAbove(entry.id, idx), className: `px-2.5 py-1.5 text-xs font-mono border ${entry.tiedRank
                                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                            : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}`, title: "Tie rank position with entry above" }, entry.tiedRank ? 'Untie' : 'Tie ↑')),
                                    React.createElement("button", { type: "button", onClick: () => setExpandedEntryId(isExpanded ? null : entry.id), className: `px-3 py-1.5 text-xs font-medium border transition-colors ${isExpanded
                                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                            : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800 hover:border-zinc-900'}` }, isExpanded ? 'Close Rubric' : 'Score Criteria')))),
                        isExpanded && (React.createElement("div", { className: "p-5 bg-zinc-50/90 dark:bg-zinc-900/50 border-t border-zinc-200 dark:border-zinc-800 space-y-5" },
                            React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" }, bd.criterionBreakdowns.map((cb) => {
                                const critDef = profileCriteria.find((c) => c.id === cb.criterionId);
                                if (!critDef)
                                    return null;
                                return (React.createElement("div", { key: cb.criterionId, className: "p-3.5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                                    React.createElement("div", { className: "flex items-start justify-between gap-2" },
                                        React.createElement("div", null,
                                            React.createElement("span", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100" }, cb.criterionName),
                                            React.createElement("p", { className: "text-[11px] font-mono text-zinc-500" },
                                                "Scale ",
                                                cb.minScore,
                                                "\u2013",
                                                cb.maxScore,
                                                " \u00B7 Effective Weight",
                                                ' ',
                                                cb.effectiveWeight,
                                                "\u00D7")),
                                        React.createElement("div", { className: "text-right font-mono" },
                                            React.createElement("span", { className: "text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums" }, cb.rawScore !== null
                                                ? `${cb.rawScore} / ${cb.maxScore}`
                                                : 'Unassigned'),
                                            cb.normalizedScore100 !== null && (React.createElement("span", { className: "block text-[10px] text-zinc-400 tabular-nums" },
                                                "Norm: ",
                                                cb.normalizedScore100,
                                                "%")))),
                                    critDef.guidance && (React.createElement("p", { className: "text-[11px] text-zinc-500 italic" }, critDef.guidance)),
                                    React.createElement("div", { className: "flex items-center gap-3 pt-1" },
                                        React.createElement("input", { type: "range", min: critDef.minScore, max: critDef.maxScore, step: critDef.allowDecimals ? 0.5 : 1, value: cb.rawScore ?? critDef.minScore, onChange: (e) => handleScoreChange(entry.id, cb.criterionId, e.target.value), className: "flex-1" }),
                                        React.createElement("input", { type: "number", min: critDef.minScore, max: critDef.maxScore, step: critDef.allowDecimals ? 0.1 : 1, value: cb.rawScore ?? '', placeholder: "\u2014", onChange: (e) => handleScoreChange(entry.id, cb.criterionId, e.target.value), className: "w-16 px-2 py-1 text-xs font-mono text-right bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 tabular-nums" }),
                                        cb.rawScore !== null && (React.createElement("button", { type: "button", onClick: () => handleScoreChange(entry.id, cb.criterionId, ''), className: "text-[11px] font-mono text-zinc-400 hover:text-rose-600", title: "Clear score (excluded from weighted denominator, never treated as 0)" }, "Clear")))));
                            })),
                            React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800" },
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" },
                                        "Entry Evaluation Note (",
                                        activeProfile.name,
                                        ")"),
                                    React.createElement("input", { type: "text", value: entry.evaluationNote, onChange: (e) => handleEvaluationNoteChange(entry.id, e.target.value), placeholder: "Record curatorial justification for this entry's score or override...", className: "w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" })),
                                React.createElement("div", null,
                                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Normalized Category Subtotals"),
                                    React.createElement("div", { className: "flex flex-wrap gap-4 text-xs font-mono pt-1" }, Object.entries(bd.categorySubtotals).map(([catId, sub]) => {
                                        const catName = criteriaCategories.find((c) => c.id === catId)?.name || catId;
                                        return (React.createElement("div", { key: catId },
                                            React.createElement("span", { className: "text-zinc-500" },
                                                catName,
                                                ": "),
                                            React.createElement("span", { className: "font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums" }, sub.normalizedScore100 !== null
                                                ? `${sub.normalizedScore100}%`
                                                : '—')));
                                    }))))))));
                })))),
            subTab === 'weights' && (React.createElement("div", { className: "space-y-6" },
                React.createElement("div", { className: "p-4 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" },
                        "Profile Weight Multipliers \u2014 ",
                        activeProfile.name),
                    React.createElement("p", { className: "text-xs text-zinc-500 mt-1" },
                        "Formula:",
                        ' ',
                        React.createElement("code", { className: "font-mono text-zinc-800 dark:text-zinc-200" }, "Final Score = Sum(normalized_score \u00D7 weight) / Sum(weights of completed criteria)"),
                        ". Unscored criteria are excluded from the denominator and never penalized as zero.")),
                React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800" }, criteria.map((crit) => {
                    const isIncluded = activeProfile.criteriaIds.includes(crit.id);
                    const effectiveWeight = activeProfile.customWeights?.[crit.id] ?? crit.weight;
                    return (React.createElement("div", { key: crit.id, className: "p-4 bg-white dark:bg-zinc-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4" },
                        React.createElement("div", { className: "space-y-1" },
                            React.createElement("label", { className: "flex items-center gap-2.5 cursor-pointer" },
                                React.createElement("input", { type: "checkbox", checked: isIncluded, onChange: () => {
                                        const nextIds = isIncluded
                                            ? activeProfile.criteriaIds.filter((id) => id !== crit.id)
                                            : [...activeProfile.criteriaIds, crit.id];
                                        const updatedProfiles = activeRanking.profiles.map((p) => p.id === activeProfile.id ? { ...p, criteriaIds: nextIds } : p);
                                        onUpdateRanking({
                                            ...activeRanking,
                                            profiles: updatedProfiles,
                                            updatedAt: new Date().toISOString(),
                                        });
                                    } }),
                                React.createElement("span", { className: "text-sm font-medium text-zinc-900 dark:text-zinc-100" }, crit.name)),
                            React.createElement("p", { className: "text-xs text-zinc-500 pl-6" },
                                "Scale ",
                                crit.minScore,
                                "\u2013",
                                crit.maxScore,
                                " \u00B7 Default Weight ",
                                crit.weight,
                                "\u00D7 \u00B7",
                                ' ',
                                crit.description)),
                        isIncluded && (React.createElement("div", { className: "flex items-center gap-3 pl-6 sm:pl-0" },
                            React.createElement("span", { className: "text-xs font-mono text-zinc-500" }, "Profile Weight:"),
                            React.createElement("input", { type: "range", min: 0, max: 10, step: 0.1, value: effectiveWeight, onChange: (e) => handleCustomWeightChange(crit.id, Number(e.target.value)), className: "w-32" }),
                            React.createElement("span", { className: "w-12 text-right font-mono text-xs font-semibold tabular-nums" },
                                effectiveWeight.toFixed(1),
                                "\u00D7")))));
                })))),
            subTab === 'pairwise' && (React.createElement("div", { className: "space-y-8" },
                React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800" },
                    React.createElement("div", null,
                        React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Side-by-Side Pairwise Evaluation"),
                        React.createElement("p", { className: "text-xs text-zinc-500" }, "Compare plates head-to-head to generate an Elo preference rating. Suggested orders never overwrite your manual rankings without confirmation.")),
                    React.createElement("div", { className: "flex items-center gap-2" },
                        React.createElement("span", { className: "text-xs font-mono uppercase text-zinc-500" }, "Focus:"),
                        React.createElement("select", { value: pairCriterionId, onChange: (e) => setPairCriterionId(e.target.value), className: "px-2.5 py-1.5 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement("option", { value: "overall" }, "Overall Curatorial Preference"),
                            profileCriteria.map((c) => (React.createElement("option", { key: c.id, value: c.id },
                                "Criterion: ",
                                c.name)))))),
                pairAssetA && pairAssetB ? (React.createElement("div", { className: "space-y-6" },
                    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-6" },
                        React.createElement("div", { className: "flex flex-col bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 overflow-hidden" },
                            React.createElement("div", { className: "aspect-[16/11] bg-zinc-100 dark:bg-zinc-900 overflow-hidden" },
                                React.createElement(ResilientImage, { src: pairAssetA.imageUrl, alt: pairAssetA.title, className: "w-full h-full object-contain" })),
                            React.createElement("div", { className: "p-4 flex items-center justify-between gap-3" },
                                React.createElement("div", { className: "min-w-0" },
                                    React.createElement("span", { className: "text-xs font-mono uppercase text-zinc-400" }, "Candidate A"),
                                    React.createElement("h4", { className: "text-base font-medium text-zinc-900 dark:text-zinc-100 truncate" }, pairAssetA.title)),
                                React.createElement("button", { type: "button", onClick: () => handlePairwiseChoice('A'), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 shrink-0" }, "Prefer Image A"))),
                        React.createElement("div", { className: "flex flex-col bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 overflow-hidden" },
                            React.createElement("div", { className: "aspect-[16/11] bg-zinc-100 dark:bg-zinc-900 overflow-hidden" },
                                React.createElement(ResilientImage, { src: pairAssetB.imageUrl, alt: pairAssetB.title, className: "w-full h-full object-contain" })),
                            React.createElement("div", { className: "p-4 flex items-center justify-between gap-3" },
                                React.createElement("div", { className: "min-w-0" },
                                    React.createElement("span", { className: "text-xs font-mono uppercase text-zinc-400" }, "Candidate B"),
                                    React.createElement("h4", { className: "text-base font-medium text-zinc-900 dark:text-zinc-100 truncate" }, pairAssetB.title)),
                                React.createElement("button", { type: "button", onClick: () => handlePairwiseChoice('B'), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 shrink-0" }, "Prefer Image B")))),
                    React.createElement("div", { className: "flex flex-wrap items-center justify-center gap-3" },
                        React.createElement("button", { type: "button", onClick: () => handlePairwiseChoice('equal'), className: "px-4 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900" }, "Mark Equal Tie"),
                        React.createElement("button", { type: "button", onClick: () => handlePairwiseChoice('skip'), className: "px-4 py-2 text-xs font-mono text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800" }, "Skip Pair \u2192"),
                        aiEnabled && (React.createElement("button", { type: "button", onClick: () => handleRunAiNeutralPairComparison(pairAssetA, pairAssetB), disabled: aiPairLoading, className: "px-4 py-2 text-xs font-medium border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5" },
                            React.createElement(Sparkles, { className: "w-3.5 h-3.5" }),
                            aiPairLoading ? 'Comparing...' : 'Optional AI Neutral Comparison'))),
                    aiPairSummary && (React.createElement("div", { className: "p-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300" },
                        React.createElement("span", { className: "font-mono uppercase text-zinc-500 block mb-1" }, "Neutral Visual Comparison Notes (Does not auto-decide winner):"),
                        aiPairSummary)),
                    React.createElement("div", { className: "pt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-4" },
                        React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3" },
                            React.createElement("div", null,
                                React.createElement("h4", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, "Pairwise Elo Suggested Ordering"),
                                React.createElement("p", { className: "text-xs text-zinc-500" }, "Review the suggested order below before deciding whether to apply it to your profile ranking.")),
                            !confirmApplyPairwiseOpen ? (React.createElement("button", { type: "button", onClick: () => setConfirmApplyPairwiseOpen(true), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Apply Suggested Order to Profile...")) : (React.createElement("div", { className: "flex items-center gap-2 p-2 bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs" },
                                React.createElement("span", null, "Overwrite current manual positions with Elo order?"),
                                React.createElement("button", { type: "button", onClick: handleApplyPairwiseOrderConfirmed, className: "px-3 py-1 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium" }, "Confirm Apply"),
                                React.createElement("button", { type: "button", onClick: () => setConfirmApplyPairwiseOpen(false), className: "px-2.5 py-1 border border-zinc-300 dark:border-zinc-700" }, "Cancel")))),
                        React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800" }, pairwiseSuggested.map((item) => {
                            const asset = assetMap.get(item.assetId);
                            return (React.createElement("div", { key: item.assetId, className: "p-3 bg-white dark:bg-zinc-950 flex items-center justify-between text-xs" },
                                React.createElement("div", { className: "flex items-center gap-3" },
                                    React.createElement("span", { className: "font-mono font-semibold w-8 tabular-nums" },
                                        "#",
                                        item.suggestedRank),
                                    React.createElement("span", { className: "font-medium text-zinc-900 dark:text-zinc-100" }, asset?.title || item.assetId)),
                                React.createElement("div", { className: "font-mono text-zinc-500 tabular-nums" },
                                    "Rating ",
                                    item.rating,
                                    " \u00B7 ",
                                    item.wins,
                                    "W \u2013 ",
                                    item.losses,
                                    "L \u2013 ",
                                    item.ties,
                                    "T")));
                        }))))) : (React.createElement("p", { className: "text-sm text-zinc-500" }, "At least 2 entries are required in this ranking to run pairwise comparisons.")))),
            subTab === 'snapshots' && (React.createElement("div", { className: "space-y-8" },
                React.createElement("div", { className: "p-4 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row gap-3" },
                    React.createElement("input", { type: "text", value: snapshotNoteInput, onChange: (e) => setSnapshotNoteInput(e.target.value), placeholder: "Snapshot version note (e.g. Pre-revision baseline after lighting audit)...", className: "flex-1 px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" }),
                    React.createElement("button", { type: "button", onClick: () => {
                            onCreateSnapshot(activeRanking.id, activeProfile.id, snapshotNoteInput.trim() || `Snapshot of ${activeProfile.name}`);
                            setSnapshotNoteInput('');
                        }, className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shrink-0" }, "Save Ranking Snapshot")),
                rankingSnapshots.length >= 1 && (React.createElement("div", { className: "p-5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Compare Ranking Snapshots"),
                    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Older Baseline Snapshot"),
                            React.createElement("select", { value: compareOlderId, onChange: (e) => setCompareOlderId(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "" }, "Select older snapshot..."),
                                rankingSnapshots.map((s) => (React.createElement("option", { key: s.id, value: s.id },
                                    new Date(s.createdAt).toLocaleString(),
                                    " \u2014 ",
                                    s.profileName,
                                    " (",
                                    s.notes,
                                    ")"))))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Newer Target Snapshot"),
                            React.createElement("select", { value: compareNewerId, onChange: (e) => setCompareNewerId(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "" }, "Select newer snapshot..."),
                                rankingSnapshots.map((s) => (React.createElement("option", { key: s.id, value: s.id },
                                    new Date(s.createdAt).toLocaleString(),
                                    " \u2014 ",
                                    s.profileName,
                                    " (",
                                    s.notes,
                                    ")")))))),
                    snapshotDiff && (React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 text-xs" },
                        React.createElement("div", { className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5" },
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block" }, "Position Shifts"),
                            snapshotDiff.movedUp.map((m) => (React.createElement("p", { key: m.assetId, className: "text-emerald-600 dark:text-emerald-400 font-mono" },
                                "\u2191 ",
                                assetMap.get(m.assetId)?.title || m.assetId,
                                ": #",
                                m.fromRank,
                                " \u2192 #",
                                m.toRank,
                                " (+",
                                m.delta,
                                ")"))),
                            snapshotDiff.movedDown.map((m) => (React.createElement("p", { key: m.assetId, className: "text-rose-600 dark:text-rose-400 font-mono" },
                                "\u2193 ",
                                assetMap.get(m.assetId)?.title || m.assetId,
                                ": #",
                                m.fromRank,
                                " \u2192 #",
                                m.toRank,
                                " (-",
                                m.delta,
                                ")"))),
                            snapshotDiff.movedUp.length === 0 &&
                                snapshotDiff.movedDown.length === 0 && (React.createElement("p", { className: "text-zinc-500" }, "No rank position changes between snapshots."))),
                        React.createElement("div", { className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5" },
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block" }, "Score & Membership Changes"),
                            React.createElement("p", { className: "font-mono" },
                                "Changed Criterion Scores: ",
                                snapshotDiff.changedScores.length),
                            React.createElement("p", { className: "font-mono" },
                                "New Entries Added: ",
                                snapshotDiff.newEntries.length),
                            React.createElement("p", { className: "font-mono" },
                                "Removed Entries: ",
                                snapshotDiff.removedEntries.length)),
                        React.createElement("div", { className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5" },
                            React.createElement("span", { className: "font-mono uppercase text-zinc-500 block" }, "Criteria & Weight Diff"),
                            React.createElement("p", { className: "font-mono" },
                                "Added Criteria: ",
                                snapshotDiff.changedCriteria.addedCriteria.length),
                            React.createElement("p", { className: "font-mono" },
                                "Removed Criteria: ",
                                snapshotDiff.changedCriteria.removedCriteria.length),
                            React.createElement("p", { className: "font-mono" },
                                "Weight Adjustments: ",
                                snapshotDiff.changedCriteria.weightChanges.length)))))),
                React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800" }, rankingSnapshots.map((snap) => (React.createElement("div", { key: snap.id, className: "p-4 bg-white dark:bg-zinc-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3" },
                    React.createElement("div", null,
                        React.createElement("div", { className: "flex items-center gap-2" },
                            React.createElement("span", { className: "text-sm font-medium text-zinc-900 dark:text-zinc-100" }, snap.notes || snap.title)),
                        React.createElement("p", { className: "text-xs font-mono text-zinc-500 mt-0.5" },
                            React.createElement("span", null,
                                "Profile: ",
                                snap.profileName),
                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                            React.createElement("span", null,
                                "Methodology: ",
                                snap.methodology),
                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                            React.createElement("span", { className: "tabular-nums" },
                                snap.entries.length,
                                " entries"),
                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                            React.createElement("span", null, new Date(snap.createdAt).toLocaleString()))),
                    React.createElement("div", null, confirmRestoreSnapId !== snap.id ? (React.createElement("button", { type: "button", onClick: () => setConfirmRestoreSnapId(snap.id), className: "px-3 py-1.5 text-xs font-medium border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900" }, "Restore Snapshot...")) : (React.createElement("div", { className: "flex items-center gap-2" },
                        React.createElement("button", { type: "button", onClick: () => {
                                onRestoreSnapshot(snap.id);
                                setConfirmRestoreSnapId(null);
                                setSubTab('table');
                            }, className: "px-3 py-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Confirm Restore"),
                        React.createElement("button", { type: "button", onClick: () => setConfirmRestoreSnapId(null), className: "px-2.5 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel")))))))))),
            isNewProfileOpen && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
                React.createElement("div", { className: "w-full max-w-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Create Independent Ranking Profile"),
                    React.createElement("p", { className: "text-xs text-zinc-500" }, "Evaluate the same collection under a separate perspective (e.g. \"Technical Execution\", \"Color Harmony\", or \"Personal Preference\") with independent criteria weights and scores."),
                    React.createElement("div", { className: "space-y-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Profile Name *"),
                            React.createElement("input", { type: "text", value: profName, onChange: (e) => setProfName(e.target.value), placeholder: "e.g. Color Harmony & Mood", className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Profile Description"),
                            React.createElement("input", { type: "text", value: profDesc, onChange: (e) => setProfDesc(e.target.value), placeholder: "Focus of this evaluation profile...", className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }))),
                    React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                        React.createElement("button", { type: "button", onClick: () => setIsNewProfileOpen(false), className: "px-4 py-2 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                        React.createElement("button", { type: "button", onClick: () => {
                                if (!profName.trim())
                                    return;
                                onAddRankingProfile(activeRanking.id, profName.trim(), profDesc.trim(), criteria.filter((c) => c.enabled && !c.archived).map((c) => c.id));
                                setProfName('');
                                setProfDesc('');
                                setIsNewProfileOpen(false);
                            }, className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Create Profile")))))));
    }
    // RENDER RANKING LISTS DIRECTORY
    return (React.createElement("div", { className: "space-y-8" },
        React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
            React.createElement("div", null,
                React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Structured Visual Evaluation"),
                React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Ranking Studio")),
            React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(true), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 flex items-center gap-1.5" },
                React.createElement(Plus, { className: "w-3.5 h-3.5" }),
                "New Ranking List")),
        React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-6" }, rankings.map((rank) => {
            const coverAsset = rank.coverAssetId
                ? assetMap.get(rank.coverAssetId)
                : rank.selectedAssetIds[0]
                    ? assetMap.get(rank.selectedAssetIds[0])
                    : undefined;
            return (React.createElement("div", { key: rank.id, className: "flex flex-col sm:flex-row bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all overflow-hidden" },
                React.createElement("div", { onClick: () => onSelectRanking(rank.id), className: "sm:w-48 aspect-[16/10] sm:aspect-auto bg-zinc-100 dark:bg-zinc-900 cursor-pointer shrink-0 overflow-hidden" }, coverAsset && (React.createElement(ResilientImage, { src: coverAsset.imageUrl, alt: rank.title, className: "w-full h-full object-cover" }))),
                React.createElement("div", { className: "p-5 flex-1 flex flex-col justify-between space-y-4" },
                    React.createElement("div", { className: "space-y-1.5" },
                        React.createElement("div", { className: "flex items-start justify-between gap-2" },
                            React.createElement("button", { type: "button", onClick: () => onSelectRanking(rank.id), className: "font-serif text-xl text-zinc-900 dark:text-zinc-100 hover:underline text-left" }, rank.title),
                            React.createElement("button", { type: "button", onClick: () => onDeleteRanking(rank.id), className: "p-1 text-zinc-400 hover:text-rose-600", title: "Delete Ranking List" },
                                React.createElement(Trash2, { className: "w-3.5 h-3.5" }))),
                        React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2" }, rank.description)),
                    React.createElement("div", { className: "pt-3 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between" },
                        React.createElement("p", { className: "text-[11px] font-mono text-zinc-500" },
                            React.createElement("span", { className: "uppercase" }, rank.methodology),
                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                            React.createElement("span", { className: "tabular-nums" },
                                rank.selectedAssetIds.length,
                                " plates"),
                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                            React.createElement("span", { className: "tabular-nums" },
                                rank.profiles.length,
                                " profiles")),
                        React.createElement("button", { type: "button", onClick: () => onSelectRanking(rank.id), className: "text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline" }, "Open Studio \u2192")))));
        })),
        isCreateOpen && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
            React.createElement("form", { onSubmit: handleCreateRankingSubmit, className: "w-full max-w-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto" },
                React.createElement("div", { className: "flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Create New Ranking & Evaluation List"),
                    React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(false), className: "text-xs font-mono text-zinc-500" }, "CLOSE")),
                React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" },
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Ranking Title *"),
                        React.createElement("input", { type: "text", required: true, value: newTitle, onChange: (e) => setNewTitle(e.target.value), placeholder: "e.g. 2026 Architectural Facade Shortlist", className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Ranking Methodology"),
                        React.createElement("select", { value: newMethodology, onChange: (e) => setNewMethodology(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement("option", { value: "hybrid" }, "Hybrid (Weighted Criteria Scores + Manual Override Control)"),
                            React.createElement("option", { value: "score_based" }, "Score-Based (Automatic Weighted Criteria Calculation)"),
                            React.createElement("option", { value: "manual" }, "Manual Ranking (Direct Curatorial Ordering)")))),
                React.createElement("div", null,
                    React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Description"),
                    React.createElement("input", { type: "text", value: newDesc, onChange: (e) => setNewDesc(e.target.value), placeholder: "Evaluation objective and curatorial context...", className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" },
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Initial Profile Name"),
                        React.createElement("input", { type: "text", value: newProfileName, onChange: (e) => setNewProfileName(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Category"),
                        React.createElement("input", { type: "text", value: newCategory, onChange: (e) => setNewCategory(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }))),
                React.createElement("div", null,
                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1.5" }, "Include Plates from Galleries (Optional)"),
                    React.createElement("div", { className: "flex flex-wrap gap-2" }, galleries.map((g) => {
                        const checked = selectedSourceGalleryIds.includes(g.id);
                        return (React.createElement("button", { key: g.id, type: "button", onClick: () => setSelectedSourceGalleryIds((prev) => checked ? prev.filter((id) => id !== g.id) : [...prev, g.id]), className: `px-2.5 py-1 text-xs border ${checked
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                : 'border-zinc-200 dark:border-zinc-800'}` }, g.title));
                    }))),
                React.createElement("div", null,
                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1.5" }, "Or Pick Individual Plates from Central Library"),
                    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1 border border-zinc-200 dark:border-zinc-800" }, assets.map((a) => {
                        const checked = selectedDirectAssetIds.includes(a.id);
                        return (React.createElement("label", { key: a.id, className: "flex items-center gap-2 p-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 cursor-pointer" },
                            React.createElement("input", { type: "checkbox", checked: checked, onChange: () => setSelectedDirectAssetIds((prev) => checked ? prev.filter((id) => id !== a.id) : [...prev, a.id]) }),
                            React.createElement("span", { className: "truncate" }, a.title)));
                    }))),
                React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                    React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(false), className: "px-4 py-2 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                    React.createElement("button", { type: "submit", className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Create Ranking Studio")))))));
};
