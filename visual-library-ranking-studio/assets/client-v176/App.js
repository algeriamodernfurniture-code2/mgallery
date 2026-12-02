import React, { useEffect, useMemo, useRef, useState } from './wp-element-react.js';
import { Award, Download, FolderKanban, FolderPlus, Heart, Image as ImageIcon, Layers, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Search, Settings, Sliders, Tag, Trophy, Upload, X, } from './icons.js';
import { generateUuid, createEmptyWorkspace, loadLocalWorkspace, saveLocalWorkspace, } from './services/databaseService.js';
import { loadWordPressWorkspace, saveWordPressWorkspace, prepareAssetsForWordPress, deleteWordPressMedia, requestAiLibrarySearch, restoreWorkspaceRecoveryPoint, } from './services/wordpressApi.js';
import { buildIndividualExportJson } from './services/exportImportService.js';
import { cleanAndDeduplicateLibraryAssets } from './services/importService.js';
import { normalizeUrlKey } from './utils/urlCanonicalizer.js';
import { ResilientImage, StudioErrorBoundary } from './components/ResilientImage.js';
import { ImportModal } from './components/ImportModal.js';
import { ImageViewerModal } from './components/ImageViewerModal.js';
import { GalleriesView } from './components/GalleriesView.js';
import { FavoritesView, ImageLibraryView, TaxonomyView, } from './components/LibraryAndTaxonomyViews.js';
import { CriteriaStudioView } from './components/CriteriaStudioView.js';
import { RankingStudioView } from './components/RankingStudioView.js';
import { TournamentStudioView } from './components/TournamentStudioView.js';
import { createRoundRobinMatchups, createKnockoutMatchups, createKnockoutNextRoundMatchups, calculateEloResult, rebuildTournamentElo } from './services/tournamentEngine.js';
import { SettingsAndBackupView, } from './components/SettingsAndBackupView.js';
export default function App({ appRoot = null, initialSection = 'dashboard', focusMode = false, initialSettingsTab = 'general', autoOpenImport = false, initialImportTab = 'direct_upload' } = {}) {
    const [ownerId] = useState(window.VLRS_CONFIG?.ownerId || 'wp_user_1');
    const [workspace, setWorkspace] = useState(() => createEmptyWorkspace(window.VLRS_CONFIG?.ownerId || 'wp_user_1'));
    const [workspaceReady, setWorkspaceReady] = useState(false);
    const [workspaceLoadSucceeded, setWorkspaceLoadSucceeded] = useState(false);
    const [saveStatus, setSaveStatus] = useState('loading');
    const saveQueueRef = useRef(Promise.resolve());
    const saveGenerationRef = useRef(0);
    const workspaceRevisionRef = useRef(0);
    const saveConflictRef = useRef(false);
    const processedTournamentMatchesRef = useRef(new Set());
    const [saveConflict, setSaveConflict] = useState(false);
    const [activeSection, setActiveSection] = useState(initialSection || 'dashboard');
    const [settingsTab, setSettingsTab] = useState(initialSettingsTab || 'general');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try { return localStorage.getItem('vlrs_sidebar_collapsed') === '1'; } catch { return false; }
    });
    const [sidebarHidden, setSidebarHidden] = useState(() => {
        try { return localStorage.getItem('vlrs_sidebar_hidden') === '1'; } catch { return false; }
    });
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    // Selected entity drilldowns
    const [selectedGalleryId, setSelectedGalleryId] = useState(null);
    const [selectedRankingId, setSelectedRankingId] = useState(null);
    const [viewerAssetId, setViewerAssetId] = useState(null);
    // Import Modal state
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importDefaultGalleryId, setImportDefaultGalleryId] = useState('');
    const [importInitialTab, setImportInitialTab] = useState(initialImportTab || 'direct_upload');
    const [hasAutoOpenedImport, setHasAutoOpenedImport] = useState(false);
    // Dashboard Global Search state
    const [globalSearchQuery, setGlobalSearchQuery] = useState('');
    // Apply Light / Dark theme class & Typography Preset on documentElement
    useEffect(() => {
        const root = appRoot;
        if (!root)
            return;
        root.classList.toggle('dark', workspace.settings.theme === 'dark');
    }, [workspace.settings.theme, appRoot]);
    useEffect(() => {
        if (appRoot) appRoot.dataset.fontPreset = workspace.settings.fontPreset || 'modern';
    }, [workspace.settings.fontPreset, appRoot]);
    useEffect(() => {
        try {
            localStorage.setItem('vlrs_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
            localStorage.setItem('vlrs_sidebar_hidden', sidebarHidden ? '1' : '0');
        } catch {
            // Sidebar presentation is a convenience preference; storage can be unavailable.
        }
    }, [sidebarCollapsed, sidebarHidden]);
    useEffect(() => {
        if (!appRoot)
            return;
        const savedAccent = String(workspace.settings.accentColor || '').toLowerCase();
        const accent = !savedAccent || savedAccent === '#18181b' ? '#0f766e' : savedAccent;
        appRoot.style.setProperty('--vlrs-accent', accent);
        appRoot.style.setProperty('--accent-primary', accent);
        appRoot.style.setProperty('--accent-highlight', accent);
    }, [workspace.settings.accentColor, appRoot]);
    // Dedicated import shortcode opens the import center after the server workspace is ready.
    useEffect(() => {
        if (autoOpenImport && workspaceReady && workspaceLoadSucceeded && !hasAutoOpenedImport) {
            setImportModalOpen(true);
            setHasAutoOpenedImport(true);
        }
    }, [autoOpenImport, workspaceReady, workspaceLoadSucceeded, hasAutoOpenedImport]);
    // Hydrate the administrator's workspace from the WordPress database.
    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const remote = await loadWordPressWorkspace();
                if (!active)
                    return;
                workspaceRevisionRef.current = Number(remote.revision || 0);
                const loadedWorkspace = remote.workspace || createEmptyWorkspace(ownerId);
                // v1.5 workspaces are hydrated with empty v1.6 feature collections without data loss.
                for (const key of ['tournaments', 'tournamentMatchups', 'eloRatings', 'eloRatingHistory', 'smartCollections']) {
                    if (!Array.isArray(loadedWorkspace[key])) loadedWorkspace[key] = [];
                }
                setWorkspace(loadedWorkspace);
                setWorkspaceLoadSucceeded(true);
                setSaveStatus('saved');
            }
            catch (error) {
                console.error('Could not load WordPress workspace:', error);
                if (!active)
                    return;
                setWorkspace(loadLocalWorkspace(ownerId));
                // Keep the cache available for recovery, but never let an offline fallback
                // overwrite a server workspace we failed to read.
                setWorkspaceLoadSucceeded(false);
                setSaveStatus('error');
            }
            finally {
                if (active)
                    setWorkspaceReady(true);
            }
        })();
        return () => { active = false; };
    }, [ownerId]);
    // Keep a lightweight browser cache, while WordPress remains the source of truth.
    useEffect(() => {
        if (!workspaceReady)
            return;
        saveLocalWorkspace(ownerId, workspace);
    }, [ownerId, workspace, workspaceReady]);
    // Debounced full-workspace persistence to the WordPress custom tables.
    useEffect(() => {
        if (!workspaceReady || !workspaceLoadSucceeded)
            return;
        const generation = ++saveGenerationRef.current;
        setSaveStatus('saving');
        const timer = window.setTimeout(() => {
            saveQueueRef.current = saveQueueRef.current
                .catch(() => undefined)
                .then(() => {
                    if (saveConflictRef.current) throw new Error('Workspace save queue is paused because a revision conflict needs attention.');
                    return saveWordPressWorkspace(workspace, workspaceRevisionRef.current);
                })
                .then((result) => {
                if (typeof result.revision === 'number') workspaceRevisionRef.current = result.revision;
                if (generation === saveGenerationRef.current) {
                    setSaveStatus('saved');
                    setSaveConflict(false);
                }
            })
                .catch((error) => {
                console.error('WordPress workspace save failed:', error);
                if (generation === saveGenerationRef.current) {
                    if (error?.status === 409 || error?.code === 'vlrs_revision_conflict') {
                        saveConflictRef.current = true;
                        setSaveConflict(true);
                        // Keep the current local workspace visible in read-only mode so the user
                        // can export it before choosing to reload the newer server revision.
                        setSaveStatus('conflict');
                    } else {
                        setSaveStatus('error');
                    }
                }
            });
        }, 700);
        return () => window.clearTimeout(timer);
    }, [workspace, workspaceReady, workspaceLoadSucceeded]);
    // Restoring a legacy ZIP/JSON may contain embedded image data. Move those
    // binaries into the WordPress Media Library before committing the restored state.
    const handleReplaceWorkspaceState = async (nextState) => {
        const assets = await prepareAssetsForWordPress(nextState.assets || []);
        setWorkspace({ ...nextState, assets, tournaments: nextState.tournaments || [], tournamentMatchups: nextState.tournamentMatchups || [], eloRatings: nextState.eloRatings || [], eloRatingHistory: nextState.eloRatingHistory || [], smartCollections: nextState.smartCollections || [] });
    };
    const viewerAsset = useMemo(() => workspace.assets.find((a) => a.id === viewerAssetId) || null, [workspace.assets, viewerAssetId]);
    const handleAiLibrarySearch = async (query) => requestAiLibrarySearch(query);
    const handleBatchUpdateAssets = (updatedAssets) => {
        const updates = new Map(updatedAssets.map((asset) => [asset.id, asset]));
        setWorkspace((prev) => ({ ...prev, assets: prev.assets.map((asset) => updates.get(asset.id) || asset) }));
    };
    const handleCreateSmartCollection = (params) => {
        const item = { id: generateUuid('smart_collection'), ownerId: workspace.settings.ownerId, name: params.name, filters: params.filters, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        setWorkspace((prev) => ({ ...prev, smartCollections: [...(prev.smartCollections || []), item] }));
    };
    const handleCreateTournament = (rankingId, profileId, format = 'round_robin') => {
        const ranking = workspace.rankings.find((item) => item.id === rankingId);
        const profile = ranking?.profiles.find((item) => item.id === profileId);
        if (!ranking || !profile) return;
        const assetIds = workspace.rankingEntries
            .filter((entry) => entry.rankingId === rankingId && entry.profileId === profileId)
            .sort((a, b) => (a.manualPosition || 9999) - (b.manualPosition || 9999))
            .map((entry) => entry.assetId);
        if (assetIds.length < 2) { window.alert('This ranking profile needs at least two assets to start a tournament.'); return; }
        if (assetIds.length > 32 || (format === 'round_robin' && assetIds.length > 16)) { window.alert(format === 'round_robin' ? 'Round-robin tournaments are limited to 16 assets.' : 'Knockout tournaments are limited to 32 assets.'); return; }
        const tournamentId = generateUuid('tournament');
        const now = new Date().toISOString();
        const tournament = { id: tournamentId, ownerId: workspace.settings.ownerId, title: `${ranking.title} · ${profile.name} · ${format === 'knockout' ? 'Knockout' : 'Round Robin'}`, rankingId, profileId, format, assetIds, status: 'active', kFactor: 32, createdAt: now, updatedAt: now };
        const matchups = format === 'knockout' ? createKnockoutMatchups(tournamentId, assetIds) : createRoundRobinMatchups(tournamentId, assetIds);
        const ratings = assetIds.map((assetId) => ({ id: `${tournamentId}_${assetId}`, tournamentId, rankingId, assetId, rating: 1500, gamesPlayed: 0, wins: 0, losses: 0, draws: 0, updatedAt: now }));
        setWorkspace((prev) => ({ ...prev, tournaments: [...(prev.tournaments || []), tournament], tournamentMatchups: [...(prev.tournamentMatchups || []), ...matchups], eloRatings: [...(prev.eloRatings || []), ...ratings] }));
        return tournamentId;
    };
    const handleRecordTournamentResult = (match, outcome) => {
        const tournament = workspace.tournaments.find((item) => item.id === match.tournamentId);
        if (!tournament || match.outcome !== 'pending' || processedTournamentMatchesRef.current.has(match.id)) return;
        if (tournament.format === 'knockout' && outcome === 'draw') return;
        const ratingA = workspace.eloRatings.find((item) => item.tournamentId === match.tournamentId && item.assetId === match.assetAId);
        const ratingB = workspace.eloRatings.find((item) => item.tournamentId === match.tournamentId && item.assetId === match.assetBId);
        if (!ratingA || !ratingB) return;
        processedTournamentMatchesRef.current.add(match.id);
        const result = calculateEloResult(ratingA.rating, ratingB.rating, outcome, tournament.kFactor || 32);
        const now = new Date().toISOString();
        const nextA = { ...ratingA, rating: result.ratingAAfter, gamesPlayed: ratingA.gamesPlayed + 1, wins: ratingA.wins + (outcome === 'a' ? 1 : 0), losses: ratingA.losses + (outcome === 'b' ? 1 : 0), draws: ratingA.draws + (outcome === 'draw' ? 1 : 0), updatedAt: now };
        const nextB = { ...ratingB, rating: result.ratingBAfter, gamesPlayed: ratingB.gamesPlayed + 1, wins: ratingB.wins + (outcome === 'b' ? 1 : 0), losses: ratingB.losses + (outcome === 'a' ? 1 : 0), draws: ratingB.draws + (outcome === 'draw' ? 1 : 0), updatedAt: now };
        const updatedMatch = { ...match, outcome, winnerAssetId: outcome === 'a' ? match.assetAId : outcome === 'b' ? match.assetBId : '', completedAt: now };
        const history = [
            { id: generateUuid('elo_hist'), tournamentId: match.tournamentId, matchId: match.id, assetId: match.assetAId, before: result.ratingABefore, after: result.ratingAAfter, createdAt: now },
            { id: generateUuid('elo_hist'), tournamentId: match.tournamentId, matchId: match.id, assetId: match.assetBId, before: result.ratingBBefore, after: result.ratingBAfter, createdAt: now },
        ];
        setWorkspace((prev) => {
            let nextMatches = prev.tournamentMatchups.map((item) => item.id === match.id ? updatedMatch : item);
            let newMatches = [];
            let status = 'active';
            if (tournament.format === 'knockout') {
                const roundMatches = nextMatches.filter((item) => item.tournamentId === tournament.id && item.round === match.round);
                const roundComplete = roundMatches.length > 0 && roundMatches.every((item) => item.outcome !== 'pending' && item.outcome !== 'waiting');
                if (roundComplete) {
                    const winners = roundMatches.slice().sort((a, b) => (a.matchIndex || 0) - (b.matchIndex || 0)).map((item) => item.winnerAssetId).filter(Boolean);
                    if (winners.length > 1) {
                        newMatches = createKnockoutNextRoundMatchups(tournament.id, winners, match.round + 1);
                        nextMatches = [...nextMatches, ...newMatches];
                    } else {
                        status = 'completed';
                    }
                }
            } else {
                const isComplete = nextMatches.filter((item) => item.tournamentId === tournament.id).every((item) => item.outcome !== 'pending');
                if (isComplete) status = 'completed';
            }
            return {
                ...prev,
                tournamentMatchups: nextMatches,
                eloRatings: prev.eloRatings.map((item) => item.id === nextA.id ? nextA : item.id === nextB.id ? nextB : item),
                eloRatingHistory: [...(prev.eloRatingHistory || []), ...history],
                tournaments: prev.tournaments.map((item) => item.id === tournament.id ? { ...item, status, updatedAt: now } : item),
            };
        });
    };
    const handleReverseTournamentResult = (match) => {
        const tournament = workspace.tournaments.find((item) => item.id === match.tournamentId);
        if (!tournament || !['a', 'b', 'draw'].includes(match.outcome)) return;
        if (!window.confirm('Reverse this result? Elo ratings and history will be recalculated.')) return;
        setWorkspace((prev) => {
            let nextMatches = prev.tournamentMatchups.map((item) => item.id === match.id ? { ...item, outcome: 'pending', winnerAssetId: null, completedAt: null } : item);
            if (tournament.format === 'knockout') {
                nextMatches = nextMatches.filter((item) => item.tournamentId !== tournament.id || item.round <= match.round);
            }
            const remaining = nextMatches.filter((item) => item.tournamentId === tournament.id);
            const rebuilt = rebuildTournamentElo(tournament.assetIds || [], remaining, tournament.kFactor || 32);
            const mappedRatings = rebuilt.ratings.map((rating) => ({ id: `${tournament.id}_${rating.assetId}`, tournamentId: tournament.id, rankingId: tournament.rankingId, ...rating, updatedAt: new Date().toISOString() }));
            const otherRatings = prev.eloRatings.filter((item) => item.tournamentId !== tournament.id);
            const nextHistory = [...(prev.eloRatingHistory || []).filter((item) => item.tournamentId !== tournament.id), ...rebuilt.history];
            // Clear duplicate-click guards for this tournament so regenerated bracket IDs can be played again.
            nextMatches.filter((item) => item.tournamentId === tournament.id).forEach((item) => processedTournamentMatchesRef.current.delete(item.id));
            return {
                ...prev,
                tournamentMatchups: nextMatches,
                eloRatings: [...otherRatings, ...mappedRatings],
                eloRatingHistory: nextHistory,
                tournaments: prev.tournaments.map((item) => item.id === tournament.id ? { ...item, status: 'active', updatedAt: new Date().toISOString() } : item),
            };
        });
    };
    // Global search results on Dashboard
    const globalSearchResults = useMemo(() => {
        const q = globalSearchQuery.trim().toLowerCase();
        if (!q)
            return null;
        const matchedGalleries = workspace.galleries.filter((g) => g.title.toLowerCase().includes(q) ||
            g.description.toLowerCase().includes(q) ||
            g.category.toLowerCase().includes(q) ||
            g.tags.some((t) => t.toLowerCase().includes(q)));
        const matchedAssets = workspace.assets.filter((a) => a.title.toLowerCase().includes(q) ||
            a.originalFilename.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.notes.toLowerCase().includes(q) ||
            a.originalImageUrl.toLowerCase().includes(q) ||
            a.originalWebpageUrl.toLowerCase().includes(q) ||
            a.tags.some((t) => t.toLowerCase().includes(q)));
        const matchedRankings = workspace.rankings.filter((r) => r.title.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q));
        return {
            galleries: matchedGalleries,
            assets: matchedAssets,
            rankings: matchedRankings,
        };
    }, [globalSearchQuery, workspace]);
    // ==========================================================================
    // HANDLERS: ASSETS & IMPORT
    // ==========================================================================
    const handleImportAssets = async (incomingAssets, targetGalleryId) => {
        const now = new Date().toISOString();
        // Map existing assets by ID, contentHash, and canonical NormalizeURL key to strictly prevent duplicates
        const existingById = new Map(workspace.assets.map((a) => [a.id, a]));
        const existingByHash = new Map();
        const existingByUrlKey = new Map();
        for (const a of workspace.assets) {
            if (a.contentHash)
                existingByHash.set(a.contentHash, a);
            if (a.originalImageUrl) {
                const key = normalizeUrlKey(a.originalImageUrl);
                if (key)
                    existingByUrlKey.set(key, a);
            }
        }
        const trulyNewAssets = [];
        const targetAssetIdsForGallery = [];
        for (const incoming of incomingAssets) {
            const incomingUrlKey = incoming.originalImageUrl
                ? normalizeUrlKey(incoming.originalImageUrl)
                : '';
            const existingMatch = existingById.get(incoming.id) ||
                (incoming.contentHash ? existingByHash.get(incoming.contentHash) : undefined) ||
                (incomingUrlKey ? existingByUrlKey.get(incomingUrlKey) : undefined);
            if (existingMatch) {
                targetAssetIdsForGallery.push(existingMatch.id);
            }
            else {
                trulyNewAssets.push(incoming);
                targetAssetIdsForGallery.push(incoming.id);
                existingById.set(incoming.id, incoming);
                if (incoming.contentHash)
                    existingByHash.set(incoming.contentHash, incoming);
                if (incomingUrlKey)
                    existingByUrlKey.set(incomingUrlKey, incoming);
            }
        }
        const wordpressAssets = await prepareAssetsForWordPress(trulyNewAssets);
        const newLinks = [];
        if (targetGalleryId) {
            const existingInGal = workspace.galleryAssets.filter((ga) => ga.galleryId === targetGalleryId);
            const linkedSet = new Set(existingInGal.map((ga) => ga.assetId));
            let nextOrder = existingInGal.length;
            for (const assetId of targetAssetIdsForGallery) {
                if (!linkedSet.has(assetId)) {
                    linkedSet.add(assetId);
                    newLinks.push({
                        id: generateUuid('ga'),
                        ownerId: workspace.settings.ownerId,
                        galleryId: targetGalleryId,
                        assetId,
                        orderIndex: nextOrder++,
                        createdAt: now,
                        updatedAt: now,
                    });
                }
            }
        }
        // Add any new tags automatically to taxonomy
        const existingTagNames = new Set(workspace.tags.map((t) => t.name));
        const addedTags = [];
        for (const a of trulyNewAssets) {
            for (const t of a.tags) {
                if (!existingTagNames.has(t)) {
                    existingTagNames.add(t);
                    addedTags.push({
                        id: generateUuid('tag'),
                        ownerId: workspace.settings.ownerId,
                        name: t,
                        color: '#0f766e',
                        createdAt: now,
                        updatedAt: now,
                    });
                }
            }
        }
        setWorkspace((prev) => ({
            ...prev,
            assets: [...wordpressAssets, ...prev.assets],
            galleryAssets: [...prev.galleryAssets, ...newLinks],
            tags: [...prev.tags, ...addedTags],
        }));
    };
    const handleCleanExistingLibraryUrls = (options) => {
        const cleaned = cleanAndDeduplicateLibraryAssets({
            assets: workspace.assets,
            galleryAssets: workspace.galleryAssets,
            rankingEntries: workspace.rankingEntries,
            rankings: workspace.rankings,
            galleries: workspace.galleries,
            options,
        });
        setWorkspace((prev) => ({
            ...prev,
            assets: cleaned.assets,
            galleryAssets: cleaned.galleryAssets,
            rankingEntries: cleaned.rankingEntries,
            rankings: cleaned.rankings,
            galleries: cleaned.galleries,
        }));
        for (const removedId of cleaned.removedAssetIds) {
        }
        return {
            checkedCount: cleaned.checkedCount,
            trimmedUrlCount: cleaned.trimmedUrlCount,
            removedDuplicateCount: cleaned.removedDuplicateCount,
        };
    };
    const handleUpdateAsset = async (updated) => {
        setWorkspace((prev) => ({
            ...prev,
            assets: prev.assets.map((a) => (a.id === updated.id ? updated : a)),
        }));
    };
    const handleDeleteAsset = async (assetId, deleteFromMedia) => {
        const target = workspace.assets.find((a) => a.id === assetId);
        if (deleteFromMedia && target?.attachmentId) {
            try {
                await deleteWordPressMedia(target.attachmentId);
            }
            catch (err) {
                console.warn('Could not delete WordPress media attachment:', err);
            }
        }
        setViewerAssetId(null);
        setWorkspace((prev) => ({
            ...prev,
            assets: prev.assets.filter((a) => a.id !== assetId),
            galleryAssets: prev.galleryAssets.filter((ga) => ga.assetId !== assetId),
            rankingEntries: prev.rankingEntries.filter((re) => re.assetId !== assetId),
            galleries: prev.galleries.map((g) => g.coverAssetId === assetId ? { ...g, coverAssetId: '' } : g),
        }));
    };
    // ==========================================================================
    // HANDLERS: GALLERIES
    // ==========================================================================
    const handleCreateGallery = async (params) => {
        const now = new Date().toISOString();
        const gallery = {
            id: generateUuid('gal'),
            ownerId: workspace.settings.ownerId,
            title: params.title,
            description: params.description,
            coverAssetId: params.coverAssetId,
            coverFocalPoint: { x: 50, y: 50, zoom: 1 },
            category: params.category,
            tags: params.tags,
            visibility: 'private',
            archived: false,
            favorite: false,
            notes: '',
            layout: params.layout,
            sortBy: 'manual',
            createdAt: now,
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            galleries: [gallery, ...prev.galleries],
        }));
    };
    const handleUpdateGallery = async (updated) => {
        setWorkspace((prev) => ({
            ...prev,
            galleries: prev.galleries.map((g) => (g.id === updated.id ? updated : g)),
        }));
    };
    const handleDuplicateGallery = async (galleryId) => {
        const orig = workspace.galleries.find((g) => g.id === galleryId);
        if (!orig)
            return;
        const now = new Date().toISOString();
        const copyId = generateUuid('gal');
        const copyGallery = {
            ...orig,
            id: copyId,
            title: `${orig.title} (Copy)`,
            createdAt: now,
            updatedAt: now,
        };
        const origLinks = workspace.galleryAssets.filter((ga) => ga.galleryId === galleryId);
        const copyLinks = origLinks.map((link) => ({
            ...link,
            id: generateUuid('ga'),
            galleryId: copyId,
            createdAt: now,
            updatedAt: now,
        }));
        setWorkspace((prev) => ({
            ...prev,
            galleries: [copyGallery, ...prev.galleries],
            galleryAssets: [...prev.galleryAssets, ...copyLinks],
        }));
    };
    const handleDeleteGallery = async (galleryId) => {
        if (selectedGalleryId === galleryId) {
            setSelectedGalleryId(null);
        }
        setWorkspace((prev) => ({
            ...prev,
            galleries: prev.galleries.filter((g) => g.id !== galleryId),
            galleryAssets: prev.galleryAssets.filter((ga) => ga.galleryId !== galleryId),
        }));
    };
    const handleToggleAssetInGallery = (galleryId, assetId) => {
        const now = new Date().toISOString();
        setWorkspace((prev) => {
            const existing = prev.galleryAssets.find((ga) => ga.galleryId === galleryId && ga.assetId === assetId);
            if (existing) {
                return {
                    ...prev,
                    galleryAssets: prev.galleryAssets.filter((ga) => ga.id !== existing.id),
                };
            }
            const countInGal = prev.galleryAssets.filter((ga) => ga.galleryId === galleryId).length;
            const newLink = {
                id: generateUuid('ga'),
                ownerId: prev.settings.ownerId,
                galleryId,
                assetId,
                orderIndex: countInGal,
                createdAt: now,
                updatedAt: now,
            };
            return {
                ...prev,
                galleryAssets: [...prev.galleryAssets, newLink],
            };
        });
    };
    const handleBatchAddAssetsToGallery = (galleryId, assetIds) => {
        const now = new Date().toISOString();
        setWorkspace((prev) => {
            const existingSet = new Set(prev.galleryAssets
                .filter((ga) => ga.galleryId === galleryId)
                .map((ga) => ga.assetId));
            let nextOrder = existingSet.size;
            const addedLinks = [];
            for (const aid of assetIds) {
                if (!existingSet.has(aid)) {
                    existingSet.add(aid);
                    addedLinks.push({
                        id: generateUuid('ga'),
                        ownerId: prev.settings.ownerId,
                        galleryId,
                        assetId: aid,
                        orderIndex: nextOrder++,
                        createdAt: now,
                        updatedAt: now,
                    });
                }
            }
            return {
                ...prev,
                galleryAssets: [...prev.galleryAssets, ...addedLinks],
            };
        });
    };
    const handleReorderGalleryAssets = (galleryId, orderedAssetIds) => {
        const now = new Date().toISOString();
        setWorkspace((prev) => ({
            ...prev,
            galleryAssets: prev.galleryAssets.map((ga) => {
                if (ga.galleryId !== galleryId)
                    return ga;
                const idx = orderedAssetIds.indexOf(ga.assetId);
                return idx === -1 ? ga : { ...ga, orderIndex: idx, updatedAt: now };
            }),
        }));
    };
    // ==========================================================================
    // HANDLERS: TAXONOMY (CATEGORIES & TAGS)
    // ==========================================================================
    const handleCreateCategory = (name, parentId, description) => {
        const now = new Date().toISOString();
        const newCat = {
            id: generateUuid('cat'),
            ownerId: workspace.settings.ownerId,
            name,
            parentId,
            description,
            archived: false,
            createdAt: now,
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            categories: [...prev.categories, newCat],
        }));
    };
    const handleUpdateCategory = (updated, oldName) => {
        setWorkspace((prev) => ({
            ...prev,
            categories: prev.categories.map((c) => (c.id === updated.id ? updated : c)),
            assets: oldName && oldName !== updated.name
                ? prev.assets.map((a) => ({
                    ...a,
                    categories: a.categories.map((cn) => (cn === oldName ? updated.name : cn)),
                }))
                : prev.assets,
            galleries: oldName && oldName !== updated.name
                ? prev.galleries.map((g) => g.category === oldName ? { ...g, category: updated.name } : g)
                : prev.galleries,
        }));
    };
    const handleMergeCategory = (sourceCategoryId, targetCategoryName) => {
        const source = workspace.categories.find((c) => c.id === sourceCategoryId);
        if (!source)
            return;
        setWorkspace((prev) => ({
            ...prev,
            categories: prev.categories.filter((c) => c.id !== sourceCategoryId),
            assets: prev.assets.map((a) => {
                if (!a.categories.includes(source.name))
                    return a;
                const nextCats = Array.from(new Set(a.categories.map((cn) => (cn === source.name ? targetCategoryName : cn))));
                return { ...a, categories: nextCats };
            }),
            galleries: prev.galleries.map((g) => g.category === source.name ? { ...g, category: targetCategoryName } : g),
        }));
    };
    const handleDeleteCategory = (categoryId) => {
        const target = workspace.categories.find((c) => c.id === categoryId);
        setWorkspace((prev) => ({
            ...prev,
            categories: prev.categories.filter((c) => c.id !== categoryId),
            assets: target
                ? prev.assets.map((a) => ({
                    ...a,
                    categories: a.categories.filter((cn) => cn !== target.name),
                }))
                : prev.assets,
        }));
    };
    const handleCreateTag = (name, color) => {
        const now = new Date().toISOString();
        setWorkspace((prev) => {
            if (prev.tags.some((t) => t.name === name))
                return prev;
            return {
                ...prev,
                tags: [
                    ...prev.tags,
                    {
                        id: generateUuid('tag'),
                        ownerId: prev.settings.ownerId,
                        name,
                        color,
                        createdAt: now,
                        updatedAt: now,
                    },
                ],
            };
        });
    };
    const handleRenameTag = (tagId, newName) => {
        const oldTag = workspace.tags.find((t) => t.id === tagId);
        if (!oldTag)
            return;
        setWorkspace((prev) => ({
            ...prev,
            tags: prev.tags.map((t) => t.id === tagId ? { ...t, name: newName, updatedAt: new Date().toISOString() } : t),
            assets: prev.assets.map((a) => ({
                ...a,
                tags: Array.from(new Set(a.tags.map((tn) => (tn === oldTag.name ? newName : tn)))),
            })),
            galleries: prev.galleries.map((g) => ({
                ...g,
                tags: Array.from(new Set(g.tags.map((tn) => (tn === oldTag.name ? newName : tn)))),
            })),
        }));
    };
    const handleMergeTag = (sourceTagId, targetTagName) => {
        const source = workspace.tags.find((t) => t.id === sourceTagId);
        if (!source)
            return;
        setWorkspace((prev) => ({
            ...prev,
            tags: prev.tags.filter((t) => t.id !== sourceTagId),
            assets: prev.assets.map((a) => ({
                ...a,
                tags: Array.from(new Set(a.tags.map((tn) => (tn === source.name ? targetTagName : tn)))),
            })),
            galleries: prev.galleries.map((g) => ({
                ...g,
                tags: Array.from(new Set(g.tags.map((tn) => (tn === source.name ? targetTagName : tn)))),
            })),
        }));
    };
    const handleDeleteTag = (tagId) => {
        const target = workspace.tags.find((t) => t.id === tagId);
        setWorkspace((prev) => ({
            ...prev,
            tags: prev.tags.filter((t) => t.id !== tagId),
            assets: target
                ? prev.assets.map((a) => ({
                    ...a,
                    tags: a.tags.filter((tn) => tn !== target.name),
                }))
                : prev.assets,
        }));
    };
    // ==========================================================================
    // HANDLERS: CRITERIA STUDIO & TEMPLATES
    // ==========================================================================
    const handleCreateCriteriaCategory = (name, description) => {
        const now = new Date().toISOString();
        setWorkspace((prev) => ({
            ...prev,
            criteriaCategories: [
                ...prev.criteriaCategories,
                {
                    id: generateUuid('ccat'),
                    ownerId: prev.settings.ownerId,
                    name,
                    description,
                    orderIndex: prev.criteriaCategories.length,
                    createdAt: now,
                    updatedAt: now,
                },
            ],
        }));
    };
    const handleDeleteCriteriaCategory = (categoryId) => {
        setWorkspace((prev) => ({
            ...prev,
            criteriaCategories: prev.criteriaCategories.filter((c) => c.id !== categoryId),
        }));
    };
    const handleCreateCriterion = async (params) => {
        const now = new Date().toISOString();
        const crit = {
            ...params,
            id: generateUuid('crit'),
            ownerId: workspace.settings.ownerId,
            orderIndex: workspace.criteria.length,
            createdAt: now,
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            criteria: [...prev.criteria, crit],
        }));
    };
    const handleUpdateCriterion = async (updated) => {
        setWorkspace((prev) => ({
            ...prev,
            criteria: prev.criteria.map((c) => (c.id === updated.id ? updated : c)),
        }));
    };
    const handleDuplicateCriterion = async (criterionId) => {
        const orig = workspace.criteria.find((c) => c.id === criterionId);
        if (!orig)
            return;
        const now = new Date().toISOString();
        const copy = {
            ...orig,
            id: generateUuid('crit'),
            name: `${orig.name} (Copy)`,
            orderIndex: workspace.criteria.length,
            createdAt: now,
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            criteria: [...prev.criteria, copy],
        }));
    };
    const handleDeleteCriterion = async (criterionId) => {
        setWorkspace((prev) => ({
            ...prev,
            criteria: prev.criteria.filter((c) => c.id !== criterionId),
        }));
    };
    const handleReorderCriterion = (criterionId, direction) => {
        setWorkspace((prev) => {
            const sorted = [...prev.criteria].sort((a, b) => a.orderIndex - b.orderIndex);
            const idx = sorted.findIndex((c) => c.id === criterionId);
            if (idx === -1)
                return prev;
            const targetIdx = idx + direction;
            if (targetIdx < 0 || targetIdx >= sorted.length)
                return prev;
            const [moved] = sorted.splice(idx, 1);
            sorted.splice(targetIdx, 0, moved);
            return {
                ...prev,
                criteria: sorted.map((c, i) => ({ ...c, orderIndex: i })),
            };
        });
    };
    const handleSaveCriteriaTemplate = (name, description, criteriaIds) => {
        const now = new Date().toISOString();
        const snapshot = workspace.criteria.filter((c) => criteriaIds.includes(c.id));
        setWorkspace((prev) => ({
            ...prev,
            criteriaTemplates: [
                ...prev.criteriaTemplates,
                {
                    id: generateUuid('ctpl'),
                    ownerId: prev.settings.ownerId,
                    name,
                    description,
                    criteriaIds,
                    criteriaSnapshot: snapshot,
                    createdAt: now,
                    updatedAt: now,
                },
            ],
        }));
    };
    const handleApplyCriteriaTemplate = (templateId) => {
        const tpl = workspace.criteriaTemplates.find((t) => t.id === templateId);
        if (!tpl)
            return;
        const tplSet = new Set(tpl.criteriaIds);
        setWorkspace((prev) => ({
            ...prev,
            criteria: prev.criteria.map((c) => ({
                ...c,
                enabled: tplSet.has(c.id),
            })),
        }));
    };
    const handleDeleteCriteriaTemplate = (templateId) => {
        setWorkspace((prev) => ({
            ...prev,
            criteriaTemplates: prev.criteriaTemplates.filter((t) => t.id !== templateId),
        }));
    };
    // ==========================================================================
    // HANDLERS: RANKINGS, PROFILES, PAIRWISE & SNAPSHOTS
    // ==========================================================================
    const handleCreateRanking = async (params) => {
        const now = new Date().toISOString();
        const rankingId = generateUuid('rank');
        const profileId = generateUuid('prof');
        const initialProfile = {
            id: profileId,
            name: params.initialProfileName,
            description: 'Primary evaluation profile',
            criteriaIds: params.criteriaIds,
            customWeights: {},
            notes: '',
            createdAt: now,
            updatedAt: now,
        };
        const newRanking = {
            id: rankingId,
            ownerId: workspace.settings.ownerId,
            title: params.title,
            description: params.description,
            coverAssetId: params.selectedAssetIds[0] || '',
            category: params.category,
            sourceGalleryIds: params.sourceGalleryIds,
            selectedAssetIds: params.selectedAssetIds,
            methodology: params.methodology,
            activeProfileId: profileId,
            profiles: [initialProfile],
            favorite: false,
            notes: '',
            sortBy: 'rank_order',
            createdAt: now,
            updatedAt: now,
        };
        const newEntries = params.selectedAssetIds.map((assetId, idx) => ({
            id: generateUuid('re'),
            ownerId: workspace.settings.ownerId,
            rankingId,
            profileId,
            assetId,
            manualPosition: idx + 1,
            calculatedPosition: idx + 1,
            tiedRank: null,
            isOverridden: false,
            evaluationNote: '',
            scores: {},
            createdAt: now,
            updatedAt: now,
        }));
        setWorkspace((prev) => ({
            ...prev,
            rankings: [newRanking, ...prev.rankings],
            rankingEntries: [...prev.rankingEntries, ...newEntries],
        }));
        setSelectedRankingId(rankingId);
    };
    const handleUpdateRanking = async (updated) => {
        setWorkspace((prev) => ({
            ...prev,
            rankings: prev.rankings.map((r) => (r.id === updated.id ? updated : r)),
        }));
    };
    const handleDeleteRanking = async (rankingId) => {
        if (selectedRankingId === rankingId) {
            setSelectedRankingId(null);
        }
        setWorkspace((prev) => ({
            ...prev,
            rankings: prev.rankings.filter((r) => r.id !== rankingId),
            rankingEntries: prev.rankingEntries.filter((re) => re.rankingId !== rankingId),
            snapshots: prev.snapshots.filter((s) => s.rankingId !== rankingId),
        }));
    };
    const handleUpdateProfileEntries = (rankingId, profileId, updatedEntries) => {
        setWorkspace((prev) => {
            const others = prev.rankingEntries.filter((re) => !(re.rankingId === rankingId && re.profileId === profileId));
            return {
                ...prev,
                rankingEntries: [...others, ...updatedEntries],
            };
        });
    };
    const handleAddRankingProfile = async (rankingId, name, description, criteriaIds) => {
        const ranking = workspace.rankings.find((r) => r.id === rankingId);
        if (!ranking)
            return;
        const now = new Date().toISOString();
        const newProfileId = generateUuid('prof');
        const newProfile = {
            id: newProfileId,
            name,
            description,
            criteriaIds,
            customWeights: {},
            notes: '',
            createdAt: now,
            updatedAt: now,
        };
        const newEntries = ranking.selectedAssetIds.map((assetId, idx) => ({
            id: generateUuid('re'),
            ownerId: workspace.settings.ownerId,
            rankingId,
            profileId: newProfileId,
            assetId,
            manualPosition: idx + 1,
            calculatedPosition: idx + 1,
            tiedRank: null,
            isOverridden: false,
            evaluationNote: '',
            scores: {},
            createdAt: now,
            updatedAt: now,
        }));
        const updatedRanking = {
            ...ranking,
            activeProfileId: newProfileId,
            profiles: [...ranking.profiles, newProfile],
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            rankings: prev.rankings.map((r) => (r.id === rankingId ? updatedRanking : r)),
            rankingEntries: [...prev.rankingEntries, ...newEntries],
        }));
    };
    const handleRecordPairwiseComparison = (record) => {
        const newRec = {
            ...record,
            id: generateUuid('pair'),
            createdAt: new Date().toISOString(),
        };
        setWorkspace((prev) => ({
            ...prev,
            pairwiseComparisons: [...prev.pairwiseComparisons, newRec],
        }));
    };
    const handleCreateSnapshot = (rankingId, profileId, notes) => {
        const ranking = workspace.rankings.find((r) => r.id === rankingId);
        const profile = ranking?.profiles.find((p) => p.id === profileId);
        if (!ranking || !profile)
            return;
        const now = new Date().toISOString();
        const entries = workspace.rankingEntries.filter((re) => re.rankingId === rankingId && re.profileId === profileId);
        const critDefs = workspace.criteria.filter((c) => profile.criteriaIds.includes(c.id));
        const snap = {
            id: generateUuid('snap'),
            ownerId: workspace.settings.ownerId,
            rankingId,
            profileId,
            profileName: profile.name,
            title: `${ranking.title} — ${profile.name}`,
            methodology: ranking.methodology,
            entries: JSON.parse(JSON.stringify(entries)),
            criteriaDefinitions: JSON.parse(JSON.stringify(critDefs)),
            customWeights: { ...profile.customWeights },
            notes,
            createdAt: now,
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            snapshots: [snap, ...prev.snapshots],
        }));
    };
    const handleRestoreSnapshot = (snapshotId) => {
        const snap = workspace.snapshots.find((s) => s.id === snapshotId);
        if (!snap)
            return;
        setWorkspace((prev) => {
            const otherEntries = prev.rankingEntries.filter((re) => !(re.rankingId === snap.rankingId && re.profileId === snap.profileId));
            return {
                ...prev,
                rankingEntries: [...otherEntries, ...JSON.parse(JSON.stringify(snap.entries))],
                rankings: prev.rankings.map((r) => r.id === snap.rankingId
                    ? {
                        ...r,
                        methodology: snap.methodology,
                        activeProfileId: snap.profileId,
                        updatedAt: new Date().toISOString(),
                    }
                    : r),
            };
        });
    };
    // ==========================================================================
    // HANDLERS: INDIVIDUAL EXPORTS & BACKUP LEDGER
    // ==========================================================================
    const handleDownloadIndividual = (targetType, targetId, subProfileId) => {
        const { filename, payload } = buildIndividualExportJson(workspace, targetType, targetId, subProfileId);
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };
    const handleRestoreRecoveryPoint = async (recoveryId) => {
        const result = await restoreWorkspaceRecoveryPoint(recoveryId, workspaceRevisionRef.current);
        const remote = await loadWordPressWorkspace();
        workspaceRevisionRef.current = Number(remote.revision || result.revision || 0);
        if (!remote.workspace) throw new Error('The restored workspace could not be loaded.');
        setWorkspace(remote.workspace);
        setWorkspaceLoadSucceeded(true);
        saveConflictRef.current = false;
        setSaveConflict(false);
        setSaveStatus('saved');
        return result;
    };
    const handleRecordBackup = (rec) => {
        const now = new Date().toISOString();
        const fullRec = {
            ...rec,
            id: generateUuid('bkp'),
            ownerId: workspace.settings.ownerId,
            createdAt: now,
            updatedAt: now,
        };
        setWorkspace((prev) => ({
            ...prev,
            backupRecords: [fullRec, ...prev.backupRecords],
        }));
    };
    // ==========================================================================
    // RENDER SHELL & VIEWS
    // ==========================================================================
    const assetMap = useMemo(() => new Map(workspace.assets.map((a) => [a.id, a])), [workspace.assets]);
    const navigateToSection = (sec, subSettingsTab) => {
        setActiveSection(sec);
        if (subSettingsTab)
            setSettingsTab(subSettingsTab);
        setMobileNavOpen(false);
    };
    if (!workspaceReady) {
        return (React.createElement("div", { className: "min-h-[70vh] flex items-center justify-center bg-[#FAF8F5] text-zinc-700 px-6" },
            React.createElement("div", { className: "text-center max-w-sm" },
                React.createElement("div", { className: "mx-auto mb-4 h-9 w-9 rounded-full border-2 border-zinc-300 border-t-zinc-900 animate-spin", "aria-hidden": "true" }),
                React.createElement("p", { className: "font-serif text-2xl" }, "Opening your archive"),
                React.createElement("p", { className: "mt-2 text-sm text-zinc-500" }, "Loading your private workspace from the WordPress database."))));
    }
    if (!workspaceLoadSucceeded) {
        return (React.createElement("div", { className: "min-h-[70vh] flex items-center justify-center bg-[#FAF8F5] text-zinc-800 px-6" },
            React.createElement("div", { className: "w-full max-w-lg border border-amber-200 bg-white p-6 sm:p-8 shadow-sm" },
                React.createElement("p", { className: "text-[10px] font-mono uppercase tracking-[0.18em] text-amber-700" }, "Workspace connection issue"),
                React.createElement("h1", { className: "mt-2 font-serif text-3xl" }, "Your archive could not be loaded."),
                React.createElement("p", { className: "mt-3 text-sm leading-6 text-zinc-600" }, "The WordPress database could not be reached. Your browser recovery copy is available for export only; it will not be used to overwrite server data. Check that you are signed in as the plugin owner and that the WordPress REST API is available, then retry."),
                React.createElement("div", { className: "mt-5 flex flex-wrap gap-2" },
                    React.createElement("button", { type: "button", onClick: () => { const blob = new Blob([JSON.stringify({ application: 'VLRS browser recovery copy', exportedAt: new Date().toISOString(), workspace }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `vlrs-browser-recovery-${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); }, className: "inline-flex items-center gap-2 rounded-md border border-amber-300 bg-white px-4 py-2.5 text-sm font-medium text-amber-800 hover:bg-amber-50" }, "Export browser recovery copy"),
                    React.createElement("button", { type: "button", onClick: () => window.location.reload(), className: "inline-flex items-center gap-2 rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700" }, "Retry connection")))));
    }
    return (React.createElement(StudioErrorBoundary, null,
        React.createElement("div", { className: `vlrs-app-frame min-h-screen flex flex-col bg-[#FAF8F5] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 transition-colors ${focusMode ? 'vlrs-focused' : ''}` },
            React.createElement("header", { className: "vlrs-app-header sticky top-0 z-30 h-16 px-3 sm:px-6 bg-[#FAF8F5]/95 dark:bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 sm:gap-4" },
                React.createElement("div", { className: "flex items-center gap-2 sm:gap-3 min-w-0" },
                    React.createElement("button", { type: "button", onClick: () => setMobileNavOpen((o) => !o), className: "lg:hidden p-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 shrink-0", "aria-label": "Toggle Navigation Drawer" }, mobileNavOpen ? React.createElement(X, { className: "w-5 h-5" }) : React.createElement(Menu, { className: "w-5 h-5" })),
                    React.createElement("button", { type: "button", onClick: () => setSidebarHidden((hidden) => !hidden), className: "hidden lg:inline-flex items-center justify-center h-9 w-9 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0", title: sidebarHidden ? 'Show sidebar' : 'Hide sidebar', 'aria-label': sidebarHidden ? 'Show sidebar' : 'Hide sidebar', 'aria-expanded': !sidebarHidden }, React.createElement(sidebarHidden ? PanelLeftOpen : PanelLeftClose, { className: "w-4 h-4" })),
                    React.createElement("button", { type: "button", onClick: () => {
                            setSelectedGalleryId(null);
                            setSelectedRankingId(null);
                            navigateToSection('dashboard');
                        }, className: "font-semibold text-base sm:text-lg tracking-tight text-zinc-900 dark:text-zinc-100 truncate" },
                        React.createElement("span", { className: "hidden sm:inline" }, "Visual Library & Ranking Studio"),
                        React.createElement("span", { className: "sm:hidden" }, "Visual Library Studio"))),
                React.createElement("div", { className: "shrink-0" },
                    React.createElement("button", { type: "button", onClick: () => {
                            setImportDefaultGalleryId(selectedGalleryId || '');
                            setImportModalOpen(true);
                        }, className: "vlrs-header-action px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity whitespace-nowrap flex items-center gap-1.5", style: {
                            backgroundColor: (workspace.settings.accentColor !== '#0f766e' && workspace.settings.accentColor !== '#18181b')
                                ? workspace.settings.accentColor
                                : undefined,
                            color: (workspace.settings.accentColor !== '#0f766e' && workspace.settings.accentColor !== '#18181b') ? '#ffffff' : undefined,
                        } },
                        React.createElement(Upload, { className: "w-3.5 h-3.5" }),
                        "Import Images"))),
            mobileNavOpen && (React.createElement("div", { className: "vlrs-mobile-nav lg:hidden bg-white dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 px-5 py-4 space-y-2 z-20" }, [
                { id: 'dashboard', label: 'Dashboard' },
                { id: 'galleries', label: 'Galleries' },
                { id: 'library', label: 'Image Library' },
                { id: 'taxonomy', label: 'Categories & Tags' },
                { id: 'rankings', label: 'Rankings' },
                { id: 'tournaments', label: 'Tournament & Elo' },
                { id: 'criteria', label: 'Criteria Studio' },
                { id: 'favorites', label: 'Favorites & Notes' },
                { id: 'settings', label: 'All Settings' },
            ].map((item) => (React.createElement("button", { key: item.id, type: "button", onClick: () => navigateToSection(item.id), className: `block w-full text-left py-2 text-xs font-mono uppercase tracking-wider ${activeSection === item.id
                    ? 'text-zinc-900 dark:text-zinc-100 font-semibold'
                    : 'text-zinc-500'}` }, item.label))))),
            React.createElement("div", { className: "vlrs-workspace-layout flex-1 flex min-w-0" },
                !sidebarHidden && React.createElement("aside", { className: `vlrs-app-sidebar hidden lg:flex flex-col justify-between border-r border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-slate-950/80 transition-all shrink-0 ${sidebarCollapsed ? 'w-16' : 'w-60'}`, "aria-label": "Main navigation" },
                    React.createElement("div", { className: "p-3 space-y-1" },
                        React.createElement("div", { className: `flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} px-2 pt-1 pb-3 mb-2 border-b border-zinc-100 dark:border-zinc-800` },
                            !sidebarCollapsed && React.createElement("span", { className: "text-[10px] font-semibold tracking-[0.14em] uppercase text-zinc-400" }, "Workspace"),
                            React.createElement("button", { type: "button", onClick: () => setSidebarCollapsed((collapsed) => !collapsed), className: "inline-flex items-center justify-center h-8 w-8 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100", title: sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar', 'aria-label': sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar' }, React.createElement(sidebarCollapsed ? PanelLeftOpen : PanelLeftClose, { className: "w-4 h-4" }))),
                        [
                            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                            { id: 'galleries', label: 'Galleries', icon: FolderKanban },
                            { id: 'library', label: 'Image Library', icon: ImageIcon },
                            { id: 'taxonomy', label: 'Categories & Tags', icon: Tag },
                            { id: 'rankings', label: 'Rankings', icon: Trophy },
                            { id: 'tournaments', label: 'Tournament & Elo', icon: Award },
                            { id: 'criteria', label: 'Criteria Studio', icon: Sliders },
                            { id: 'favorites', label: 'Favorites', icon: Heart },
                        ].map((nav) => {
                            const Icon = nav.icon;
                            const isActive = activeSection === nav.id;
                            return React.createElement("button", { key: nav.id, type: "button", onClick: () => {
                                    if (nav.id === 'galleries') setSelectedGalleryId(null);
                                    if (nav.id === 'rankings') setSelectedRankingId(null);
                                    navigateToSection(nav.id);
                                }, className: `vlrs-nav-item w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors ${isActive
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-xs'
                                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'}`, title: nav.label },
                                React.createElement(Icon, { className: "w-4 h-4 shrink-0" }),
                                !sidebarCollapsed && React.createElement("span", { className: "truncate" }, nav.label));
                        }),
                        React.createElement("div", { className: "pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1" },
                            React.createElement("button", { type: "button", onClick: () => navigateToSection('settings', 'general'), className: `vlrs-nav-item w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors ${activeSection === 'settings'
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-xs'
                                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'}`, title: "All Settings" },
                                React.createElement(Settings, { className: "w-4 h-4 shrink-0" }),
                                !sidebarCollapsed && React.createElement("span", null, "All Settings")))),
                    React.createElement("div", { className: "p-3 border-t border-zinc-200 dark:border-zinc-800" },
                        !sidebarCollapsed && React.createElement("div", { className: "rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 px-3 py-2.5" },
                            React.createElement("p", { className: "text-[11px] font-semibold text-slate-700 dark:text-slate-200" }, "Private workspace"),
                            React.createElement("p", { className: "text-[10px] text-slate-500 dark:text-slate-400 mt-0.5" }, "Synced with WordPress")))),
                React.createElement("main", { className: `vlrs-app-main flex-1 min-w-0 w-full px-4 sm:px-6 xl:px-8 py-6 ${(saveStatus === 'error' || saveStatus === 'conflict') ? 'vlrs-offline-readonly' : ''}` },

                    React.createElement("div", { className: "vlrs-save-status flex flex-wrap justify-end items-center gap-3 mb-3 text-[10px] font-mono uppercase tracking-wider text-zinc-500", "aria-live": "polite" }, saveStatus === 'loading' ? 'Loading workspace' : saveStatus === 'saving' ? 'Saving to WordPress' : saveStatus === 'error' ? 'Could not save — check connection' : saveStatus === 'conflict' ? 'Conflict — latest server version is protected' : 'Saved to WordPress', saveConflict && React.createElement("button", { type: "button", onClick: () => window.location.reload(), className: "rounded-md border border-amber-300 dark:border-amber-800 px-2 py-1 text-amber-800 dark:text-amber-300" }, 'Reload server version'), (saveStatus === 'error' || saveStatus === 'conflict') && React.createElement("span", { className: "flex flex-wrap items-center gap-2" }, React.createElement("button", { type: "button", onClick: () => { const blob = new Blob([JSON.stringify({ application: 'VLRS local recovery copy', exportedAt: new Date().toISOString(), workspace }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `vlrs-local-recovery-${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); }, className: "rounded-md border border-amber-300 dark:border-amber-800 px-2 py-1 text-amber-800 dark:text-amber-300" }, 'Export local recovery copy'), saveStatus === 'error' && React.createElement("button", { type: "button", onClick: () => window.location.reload(), className: "rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-1" }, 'Reconnect')) ),
                    activeSection === 'dashboard' && (React.createElement("div", { className: "space-y-10" },
                        React.createElement("div", { className: "flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
                            React.createElement("div", null,
                                React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Curatorial Archive & Evaluation Studio"),
                                React.createElement("h1", { className: "font-serif text-3xl sm:text-5xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Workspace Overview")),
                            React.createElement("div", { className: "flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto" },
                                React.createElement("div", { className: "relative w-full sm:w-80" },
                                    React.createElement(Search, { className: "w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" }),
                                    React.createElement("input", { type: "text", value: globalSearchQuery, onChange: (e) => setGlobalSearchQuery(e.target.value), placeholder: "Global search galleries, plates, URLs, rankings...", className: "w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900" })))),
                        globalSearchResults && (React.createElement("div", { className: "p-6 bg-white dark:bg-zinc-950 border border-zinc-900 dark:border-zinc-200 space-y-4" },
                            React.createElement("div", { className: "flex items-center justify-between" },
                                React.createElement("h2", { className: "font-serif text-xl" },
                                    "Global Search Results for \"",
                                    globalSearchQuery,
                                    "\""),
                                React.createElement("button", { type: "button", onClick: () => setGlobalSearchQuery(''), className: "text-xs font-mono text-zinc-500 underline" }, "Clear Search")),
                            React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-6 text-xs" },
                                React.createElement("div", null,
                                    React.createElement("span", { className: "font-mono uppercase text-zinc-500 block mb-2" },
                                        "Matching Galleries (",
                                        globalSearchResults.galleries.length,
                                        ")"),
                                    React.createElement("div", { className: "space-y-1.5" }, globalSearchResults.galleries.map((g) => (React.createElement("button", { key: g.id, type: "button", onClick: () => {
                                            setSelectedGalleryId(g.id);
                                            navigateToSection('galleries');
                                        }, className: "block w-full text-left p-2 bg-zinc-50 dark:bg-zinc-900 hover:underline font-medium" }, g.title))))),
                                React.createElement("div", null,
                                    React.createElement("span", { className: "font-mono uppercase text-zinc-500 block mb-2" },
                                        "Matching Library Plates (",
                                        globalSearchResults.assets.length,
                                        ")"),
                                    React.createElement("div", { className: "space-y-1.5" }, globalSearchResults.assets.map((a) => (React.createElement("button", { key: a.id, type: "button", onClick: () => setViewerAssetId(a.id), className: "block w-full text-left p-2 bg-zinc-50 dark:bg-zinc-900 hover:underline font-medium truncate" },
                                        a.title,
                                        " (",
                                        a.originalFilename,
                                        ")"))))),
                                React.createElement("div", null,
                                    React.createElement("span", { className: "font-mono uppercase text-zinc-500 block mb-2" },
                                        "Matching Rankings (",
                                        globalSearchResults.rankings.length,
                                        ")"),
                                    React.createElement("div", { className: "space-y-1.5" }, globalSearchResults.rankings.map((r) => (React.createElement("button", { key: r.id, type: "button", onClick: () => {
                                            setSelectedRankingId(r.id);
                                            navigateToSection('rankings');
                                        }, className: "block w-full text-left p-2 bg-zinc-50 dark:bg-zinc-900 hover:underline font-medium" }, r.title)))))))),
                        React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4" },
                            React.createElement("div", { onClick: () => navigateToSection('galleries'), className: "p-5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1 transition-all" },
                                React.createElement("span", { className: "text-[11px] font-mono uppercase tracking-wider text-zinc-500" }, "Total Galleries"),
                                React.createElement("div", { className: "font-serif text-3xl text-zinc-900 dark:text-zinc-100 tabular-nums" }, workspace.galleries.filter((g) => !g.archived).length),
                                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" },
                                    workspace.galleryAssets.length,
                                    " linked references")),
                            React.createElement("div", { onClick: () => navigateToSection('library'), className: "p-5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1 transition-all" },
                                React.createElement("span", { className: "text-[11px] font-mono uppercase tracking-wider text-zinc-500" }, "Saved Images"),
                                React.createElement("div", { className: "font-serif text-3xl text-zinc-900 dark:text-zinc-100 tabular-nums" }, workspace.assets.length),
                                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" }, "Zero-duplication UUID index")),
                            React.createElement("div", { onClick: () => navigateToSection('rankings'), className: "p-5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1 transition-all" },
                                React.createElement("span", { className: "text-[11px] font-mono uppercase tracking-wider text-zinc-500" }, "Ranking Lists"),
                                React.createElement("div", { className: "font-serif text-3xl text-zinc-900 dark:text-zinc-100 tabular-nums" }, workspace.rankings.length),
                                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" },
                                    workspace.criteria.filter((c) => c.enabled).length,
                                    " active criteria")),
                            React.createElement("div", { onClick: () => navigateToSection('favorites'), className: "p-5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1 transition-all" },
                                React.createElement("span", { className: "text-[11px] font-mono uppercase tracking-wider text-zinc-500" }, "Favorites"),
                                React.createElement("div", { className: "font-serif text-3xl text-zinc-900 dark:text-zinc-100 tabular-nums" }, workspace.assets.filter((a) => a.favorite).length +
                                    workspace.galleries.filter((g) => g.favorite).length +
                                    workspace.rankings.filter((r) => r.favorite).length),
                                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" }, "Starred plates & collections")),
                            React.createElement("div", { onClick: () => navigateToSection('settings', 'backup_history'), className: "p-5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1 col-span-2 sm:col-span-1 transition-all" },
                                React.createElement("span", { className: "text-[11px] font-mono uppercase tracking-wider text-zinc-500" }, "Recent Activity"),
                                React.createElement("div", { className: "font-serif text-3xl text-zinc-900 dark:text-zinc-100 tabular-nums" }, workspace.snapshots.length + workspace.backupRecords.length),
                                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" }, "Snapshots & verified backups"))),
                        React.createElement("div", { className: "p-4 rounded-xl bg-zinc-100/80 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3" },
                            React.createElement("span", { className: "text-xs font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-400" }, "Quick Studio Actions"),
                            React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                                React.createElement("button", { type: "button", onClick: () => {
                                        setSelectedGalleryId(null);
                                        navigateToSection('galleries');
                                    }, className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 flex items-center gap-1.5" },
                                    React.createElement(FolderPlus, { className: "w-3.5 h-3.5" }),
                                    "Create Gallery"),
                                React.createElement("button", { type: "button", onClick: () => {
                                        setImportDefaultGalleryId('');
                                        setImportInitialTab('direct_upload');
                                        setImportModalOpen(true);
                                    }, className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 flex items-center gap-1.5" },
                                    React.createElement(Upload, { className: "w-3.5 h-3.5" }),
                                    "Import Images"),
                                React.createElement("button", { type: "button", onClick: () => {
                                        setImportDefaultGalleryId('');
                                        setImportInitialTab('bulk_url');
                                        setImportModalOpen(true);
                                    }, className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 flex items-center gap-1.5" },
                                    React.createElement(Layers, { className: "w-3.5 h-3.5" }),
                                    "Bulk URL Import"),
                                React.createElement("button", { type: "button", onClick: () => {
                                        setSelectedRankingId(null);
                                        navigateToSection('rankings');
                                    }, className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 flex items-center gap-1.5" },
                                    React.createElement(Trophy, { className: "w-3.5 h-3.5" }),
                                    "Create Ranking"),
                                React.createElement("button", { type: "button", onClick: () => navigateToSection('criteria'), className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 flex items-center gap-1.5" },
                                    React.createElement(Sliders, { className: "w-3.5 h-3.5" }),
                                    "Manage Criteria"),
                                React.createElement("button", { type: "button", onClick: () => navigateToSection('settings', 'export_import'), className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center gap-1.5" },
                                    React.createElement(Download, { className: "w-3.5 h-3.5" }),
                                    "Backup & Export Data"))),
                        React.createElement("div", { className: "space-y-4" },
                            React.createElement("div", { className: "flex items-center justify-between" },
                                React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Recent & Favorite Galleries"),
                                React.createElement("button", { type: "button", onClick: () => navigateToSection('galleries'), className: "text-xs font-mono uppercase text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" }, "View All Galleries \u2192")),
                            React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-6" }, workspace.galleries.slice(0, 3).map((gal) => {
                                const links = workspace.galleryAssets.filter((ga) => ga.galleryId === gal.id);
                                const cover = gal.coverAssetId
                                    ? assetMap.get(gal.coverAssetId)
                                    : links[0]
                                        ? assetMap.get(links[0].assetId)
                                        : undefined;
                                return (React.createElement("div", { key: gal.id, onClick: () => {
                                        setSelectedGalleryId(gal.id);
                                        navigateToSection('galleries');
                                    }, className: "group rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 hover:shadow-md cursor-pointer overflow-hidden flex flex-col transition-all" },
                                    React.createElement("div", { className: "aspect-[16/10] bg-zinc-100 dark:bg-zinc-900 overflow-hidden" }, cover && (React.createElement(ResilientImage, { src: cover.imageUrl, alt: gal.title, focalPoint: gal.coverFocalPoint, className: "w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" }))),
                                    React.createElement("div", { className: "p-4 space-y-1.5" },
                                        React.createElement("div", { className: "flex items-center justify-between" },
                                            React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, gal.title),
                                            gal.favorite && (React.createElement(Heart, { className: "w-3.5 h-3.5 text-rose-500 fill-current" }))),
                                        React.createElement("p", { className: "text-xs text-zinc-500 line-clamp-2" }, gal.description),
                                        React.createElement("p", { className: "text-[11px] font-mono text-zinc-400 pt-1" },
                                            React.createElement("span", { className: "tabular-nums" },
                                                links.length,
                                                " plates"),
                                            React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                            React.createElement("span", null, gal.category)))));
                            }))),
                        React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-12 gap-8" },
                            React.createElement("div", { className: "lg:col-span-7 space-y-4" },
                                React.createElement("div", { className: "flex items-center justify-between" },
                                    React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Recently Added Visual Plates"),
                                    React.createElement("button", { type: "button", onClick: () => navigateToSection('library'), className: "text-xs font-mono uppercase text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" }, "Full Library \u2192")),
                                React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-4" }, workspace.assets.slice(0, 6).map((asset) => (React.createElement("div", { key: asset.id, onClick: () => setViewerAssetId(asset.id), className: "group rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 hover:shadow-md cursor-pointer overflow-hidden transition-all" },
                                    React.createElement("div", { className: "aspect-[4/3] bg-zinc-100 dark:bg-zinc-900 overflow-hidden" },
                                        React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, className: "w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" })),
                                    React.createElement("div", { className: "p-2.5" },
                                        React.createElement("p", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate" }, asset.title),
                                        React.createElement("p", { className: "text-[10px] font-mono text-zinc-500 truncate mt-0.5" },
                                            asset.width,
                                            "\u00D7",
                                            asset.height,
                                            " \u00B7 ",
                                            asset.categories[0] || 'Plate'))))))),
                            React.createElement("div", { className: "lg:col-span-5 space-y-4" },
                                React.createElement("div", { className: "flex items-center justify-between" },
                                    React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" }, "Active Ranking Studios"),
                                    React.createElement("button", { type: "button", onClick: () => navigateToSection('rankings'), className: "text-xs font-mono uppercase text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" }, "All Rankings \u2192")),
                                React.createElement("div", { className: "space-y-3" }, workspace.rankings.map((rank) => (React.createElement("div", { key: rank.id, onClick: () => {
                                        setSelectedRankingId(rank.id);
                                        navigateToSection('rankings');
                                    }, className: "p-4 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-2 transition-all" },
                                    React.createElement("div", { className: "flex items-center justify-between" },
                                        React.createElement("h3", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, rank.title),
                                        React.createElement("span", { className: "text-[11px] font-mono uppercase text-zinc-500" }, rank.methodology)),
                                    React.createElement("p", { className: "text-xs text-zinc-500 line-clamp-2" }, rank.description),
                                    React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" },
                                        React.createElement("span", { className: "tabular-nums" },
                                            rank.selectedAssetIds.length,
                                            " plates"),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", { className: "tabular-nums" },
                                            rank.profiles.length,
                                            " evaluation profiles"),
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", null,
                                            "Active: ",
                                            rank.profiles.find((p) => p.id === rank.activeProfileId)?.name)))))))))),
                    activeSection === 'galleries' && (React.createElement(GalleriesView, { galleries: workspace.galleries, assets: workspace.assets, galleryAssets: workspace.galleryAssets, categories: workspace.categories, selectedGalleryId: selectedGalleryId, onSelectGallery: setSelectedGalleryId, onOpenAssetViewer: setViewerAssetId, onOpenImportForGallery: (galId) => {
                            setImportDefaultGalleryId(galId);
                            setImportModalOpen(true);
                        }, onCreateGallery: handleCreateGallery, onUpdateGallery: handleUpdateGallery, onDuplicateGallery: handleDuplicateGallery, onDeleteGallery: handleDeleteGallery, onToggleAssetInGallery: handleToggleAssetInGallery, onReorderGalleryAssets: handleReorderGalleryAssets, onExportSingleGallery: (galId) => handleDownloadIndividual('gallery', galId) })),
                    activeSection === 'library' && (React.createElement(ImageLibraryView, { assets: workspace.assets, galleries: workspace.galleries, galleryAssets: workspace.galleryAssets, categories: workspace.categories, tags: workspace.tags, aiEnabled: workspace.settings.aiPreferences.enabled, smartCollections: workspace.smartCollections || [], onCreateSmartCollection: handleCreateSmartCollection, onAiSearch: handleAiLibrarySearch, onBatchUpdateAssets: handleBatchUpdateAssets, onOpenAssetViewer: setViewerAssetId, onOpenImportModal: () => {
                            setImportDefaultGalleryId('');
                            setImportModalOpen(true);
                        }, onUpdateAsset: handleUpdateAsset, onBatchAddAssetsToGallery: handleBatchAddAssetsToGallery })),
                    activeSection === 'taxonomy' && (React.createElement(TaxonomyView, { categories: workspace.categories, tags: workspace.tags, assets: workspace.assets, galleries: workspace.galleries, onCreateCategory: handleCreateCategory, onUpdateCategory: handleUpdateCategory, onMergeCategory: handleMergeCategory, onDeleteCategory: handleDeleteCategory, onCreateTag: handleCreateTag, onRenameTag: handleRenameTag, onMergeTag: handleMergeTag, onDeleteTag: handleDeleteTag })),
                    activeSection === 'rankings' && (React.createElement(RankingStudioView, { rankings: workspace.rankings, rankingEntries: workspace.rankingEntries, galleries: workspace.galleries, galleryAssets: workspace.galleryAssets, assets: workspace.assets, criteriaCategories: workspace.criteriaCategories, criteria: workspace.criteria, pairwiseComparisons: workspace.pairwiseComparisons, snapshots: workspace.snapshots, selectedRankingId: selectedRankingId, aiEnabled: workspace.settings.aiPreferences.enabled, confirmBeforeResetOverrides: workspace.settings.rankingPreferences.confirmBeforeResettingOverrides, onSelectRanking: setSelectedRankingId, onOpenAssetViewer: setViewerAssetId, onCreateRanking: handleCreateRanking, onUpdateRanking: handleUpdateRanking, onDeleteRanking: handleDeleteRanking, onUpdateProfileEntries: handleUpdateProfileEntries, onAddRankingProfile: handleAddRankingProfile, onRecordPairwiseComparison: handleRecordPairwiseComparison, onCreateSnapshot: handleCreateSnapshot, onRestoreSnapshot: handleRestoreSnapshot, onExportSingleRanking: (rankId, profId) => handleDownloadIndividual(profId ? 'ranking_profile' : 'ranking', rankId, profId) })),
                    activeSection === 'tournaments' && (React.createElement(TournamentStudioView, { rankings: workspace.rankings, assets: workspace.assets, tournaments: workspace.tournaments || [], matchups: workspace.tournamentMatchups || [], eloRatings: workspace.eloRatings || [], eloRatingHistory: workspace.eloRatingHistory || [], onCreateTournament: handleCreateTournament, onRecordResult: handleRecordTournamentResult, onReverseResult: handleReverseTournamentResult })),
                    activeSection === 'criteria' && (React.createElement(CriteriaStudioView, { criteriaCategories: workspace.criteriaCategories, criteria: workspace.criteria, criteriaTemplates: workspace.criteriaTemplates, onCreateCriteriaCategory: handleCreateCriteriaCategory, onDeleteCriteriaCategory: handleDeleteCriteriaCategory, onCreateCriterion: handleCreateCriterion, onUpdateCriterion: handleUpdateCriterion, onDuplicateCriterion: handleDuplicateCriterion, onDeleteCriterion: handleDeleteCriterion, onReorderCriterion: handleReorderCriterion, onSaveCriteriaTemplate: handleSaveCriteriaTemplate, onApplyCriteriaTemplate: handleApplyCriteriaTemplate, onDeleteCriteriaTemplate: handleDeleteCriteriaTemplate, onExportCriteriaCollection: () => handleDownloadIndividual('criteria_collection', 'all') })),
                    activeSection === 'favorites' && (React.createElement(FavoritesView, { assets: workspace.assets, galleries: workspace.galleries, rankings: workspace.rankings, onOpenAssetViewer: setViewerAssetId, onOpenGallery: (galId) => {
                            setSelectedGalleryId(galId);
                            navigateToSection('galleries');
                        }, onOpenRanking: (rankId) => {
                            setSelectedRankingId(rankId);
                            navigateToSection('rankings');
                        } })),
                    activeSection === 'settings' && (React.createElement(SettingsAndBackupView, { workspace: workspace, activeTab: settingsTab, onSelectTab: setSettingsTab, onUpdateSettings: (nextSettings) => setWorkspace((prev) => ({ ...prev, settings: nextSettings })), onReplaceWorkspaceState: handleReplaceWorkspaceState, onRecordBackup: handleRecordBackup, onRestoreRecoveryPoint: handleRestoreRecoveryPoint })))),
            React.createElement(ImportModal, { isOpen: importModalOpen, onClose: () => setImportModalOpen(false), settings: workspace.settings, existingAssets: workspace.assets, galleries: workspace.galleries, categories: workspace.categories, tags: workspace.tags, defaultGalleryId: importDefaultGalleryId, initialTab: importInitialTab, onImportAssets: handleImportAssets, onBatchAddAssetsToGallery: handleBatchAddAssetsToGallery, onCleanExistingLibraryUrls: handleCleanExistingLibraryUrls }),
            React.createElement(ImageViewerModal, { asset: viewerAsset, allAssets: workspace.assets, galleries: workspace.galleries, galleryAssets: workspace.galleryAssets, categories: workspace.categories, tags: workspace.tags, rankings: workspace.rankings, rankingEntries: workspace.rankingEntries, criteria: workspace.criteria, aiEnabled: workspace.settings.aiPreferences.enabled, onClose: () => setViewerAssetId(null), onSelectAsset: setViewerAssetId, onUpdateAsset: handleUpdateAsset, onDeleteAsset: handleDeleteAsset, onToggleAssetInGallery: handleToggleAssetInGallery, onAddSuggestedCriterion: (sc) => {
                    handleCreateCriterion({
                        name: sc.name,
                        description: `Suggested for ${sc.category}`,
                        categoryId: workspace.criteriaCategories[0]?.id || 'ccat_visual',
                        scaleType: sc.scaleMax === 5 ? '1-5' : sc.scaleMax === 100 ? '0-100' : '1-10',
                        minScore: 1,
                        maxScore: sc.scaleMax || 10,
                        allowDecimals: true,
                        weight: sc.weight || 1.5,
                        importance: 'standard',
                        enabled: true,
                        guidance: sc.guidance,
                        archived: false,
                    });
                } }))));
}
