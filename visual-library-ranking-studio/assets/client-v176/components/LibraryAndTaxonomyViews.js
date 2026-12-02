import React, { useEffect, useMemo, useState } from '../wp-element-react.js';
import { Archive, CheckSquare, Edit3, ExternalLink, GitMerge, Heart, Maximize2, Minimize2, Search, Sliders, Square, Tag, Trash2, Upload, } from '../icons.js';
import { ResilientImage } from './ResilientImage.js';
import { computePerceptualHash, perceptualHashDistance, scanLibraryForDuplicates } from '../services/duplicateDetection.js';
import { getServerPerceptualHash } from '../services/wordpressApi.js';
export const TAG_COLOR_SCHEMES = [
    {
        hex: '#2563eb',
        label: 'Cobalt Blue',
        inactiveClasses: 'bg-blue-50/90 text-blue-700 border-blue-200/90 hover:bg-blue-100 hover:border-blue-300 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/80 dark:hover:bg-blue-900/60',
        activeClasses: 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-500/30 dark:bg-blue-500 dark:text-zinc-950 dark:border-blue-400',
        dotClass: 'bg-blue-500 dark:bg-blue-400',
    },
    {
        hex: '#d97706',
        label: 'Amber Ochre',
        inactiveClasses: 'bg-amber-50/90 text-amber-800 border-amber-200/90 hover:bg-amber-100 hover:border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80 dark:hover:bg-amber-900/60',
        activeClasses: 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-500/30 dark:bg-amber-500 dark:text-zinc-950 dark:border-amber-400',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
    },
    {
        hex: '#be123c',
        label: 'Crimson Rose',
        inactiveClasses: 'bg-rose-50/90 text-rose-700 border-rose-200/90 hover:bg-rose-100 hover:border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80 dark:hover:bg-rose-900/60',
        activeClasses: 'bg-rose-600 text-white border-rose-600 ring-2 ring-rose-500/30 dark:bg-rose-500 dark:text-zinc-950 dark:border-rose-400',
        dotClass: 'bg-rose-500 dark:bg-rose-400',
    },
    {
        hex: '#059669',
        label: 'Emerald Viridian',
        inactiveClasses: 'bg-emerald-50/90 text-emerald-800 border-emerald-200/90 hover:bg-emerald-100 hover:border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80 dark:hover:bg-emerald-900/60',
        activeClasses: 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-500/30 dark:bg-emerald-500 dark:text-zinc-950 dark:border-emerald-400',
        dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    },
    {
        hex: '#7c3aed',
        label: 'Violet Iris',
        inactiveClasses: 'bg-violet-50/90 text-violet-700 border-violet-200/90 hover:bg-violet-100 hover:border-violet-300 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/80 dark:hover:bg-violet-900/60',
        activeClasses: 'bg-violet-600 text-white border-violet-600 ring-2 ring-violet-500/30 dark:bg-violet-500 dark:text-zinc-950 dark:border-violet-400',
        dotClass: 'bg-violet-500 dark:bg-violet-400',
    },
    {
        hex: '#0f766e',
        label: 'Mineral Teal',
        inactiveClasses: 'bg-emerald-50/90 text-emerald-800 border-emerald-200/90 hover:bg-emerald-100 hover:border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80 dark:hover:bg-emerald-900/60',
        activeClasses: 'bg-emerald-700 text-white border-emerald-700 ring-2 ring-emerald-500/30 dark:bg-emerald-500 dark:text-zinc-950 dark:border-emerald-400',
        dotClass: 'bg-emerald-700 dark:bg-emerald-400',
    },
    {
        hex: '#78716c',
        label: 'Warm Travertine',
        inactiveClasses: 'bg-stone-100 text-stone-700 border-stone-300/90 hover:bg-stone-200/80 hover:border-stone-400 dark:bg-stone-900/70 dark:text-stone-300 dark:border-stone-700 dark:hover:bg-stone-800',
        activeClasses: 'bg-stone-700 text-white border-stone-700 ring-2 ring-stone-500/30 dark:bg-stone-300 dark:text-zinc-950 dark:border-stone-200',
        dotClass: 'bg-stone-500 dark:bg-stone-400',
    },
    {
        hex: '#52525b',
        label: 'Architectural Graphite',
        inactiveClasses: 'bg-zinc-100 text-zinc-700 border-zinc-300/90 hover:bg-zinc-200/80 hover:border-zinc-400 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700 dark:hover:bg-zinc-700',
        activeClasses: 'bg-zinc-900 text-white border-zinc-900 ring-2 ring-zinc-500/30 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100',
        dotClass: 'bg-zinc-500 dark:bg-zinc-400',
    },
];
export function resolveTagColorScheme(tagName, tags) {
    const cleanName = tagName.toLowerCase().trim();
    const tagRecord = tags.find((t) => t.name.toLowerCase() === cleanName);
    const targetHex = tagRecord?.color?.toLowerCase() || '';
    if (targetHex && targetHex !== '#18181b') {
        const exact = TAG_COLOR_SCHEMES.find((s) => s.hex.toLowerCase() === targetHex);
        if (exact)
            return exact;
    }
    // Deterministic vibrant color assignment by tag name hash so every tag has a distinct colored badge
    let hash = 0;
    for (let i = 0; i < cleanName.length; i++) {
        hash = (hash * 31 + cleanName.charCodeAt(i)) >>> 0;
    }
    return TAG_COLOR_SCHEMES[hash % (TAG_COLOR_SCHEMES.length - 1)];
}
const DEFAULT_LIBRARY_DISPLAY = {
    layoutMode: 'standard_grid',
    imageFit: 'cover',
    aspectRatio: '4:3',
    cardSize: 'md',
    customHeightPx: 0,
    gridGap: 'normal',
    fitBackdrop: 'neutral',
    showTitle: true,
    showCategory: true,
    showDimensions: true,
    showGalleryCount: true,
    showImportMethod: true,
    showTags: true,
    showDescription: false,
    showSourceLink: true,
};
const LIBRARY_DISPLAY_STORAGE_KEY = 'vlrs_library_display_options_v1';
const LOCAL_VISUAL_SYNONYMS = {
    warm: ['warm', 'amber', 'golden', 'sunlit', 'gold'],
    lighting: ['lighting', 'light', 'illuminated', 'sunlight', 'shadow'],
    minimalist: ['minimalist', 'minimal', 'simple', 'clean', 'uncluttered'],
    neutral: ['neutral', 'beige', 'cream', 'ivory', 'taupe', 'gray', 'grey'],
    blue: ['blue', 'navy', 'cobalt', 'azure', 'teal'],
    dark: ['dark', 'black', 'moody', 'low-light', 'shadow'],
    luxury: ['luxury', 'premium', 'elegant', 'refined', 'high-end'],
    architecture: ['architecture', 'architectural', 'building', 'interior', 'facade'],
    symmetrical: ['symmetrical', 'symmetry', 'balanced', 'centered'],
    nature: ['nature', 'natural', 'organic', 'botanical', 'landscape'],
};
function buildLocalVisualSearchTerms(query) {
    const stop = new Set(['find','show','me','the','with','and','images','image','that','have','for','of','in','on','from','to','please','some','a','an','this','these','those','which','would','fit']);
    const raw = String(query || '').toLowerCase().split(/[^a-z0-9#-]+/).filter((word) => word.length > 1 && !stop.has(word));
    const terms = new Set(raw);
    for (const word of raw) {
        const synonyms = LOCAL_VISUAL_SYNONYMS[word];
        if (synonyms) synonyms.forEach((term) => terms.add(term));
    }
    return [...terms].slice(0, 18);
}

export const ImageLibraryView = ({ assets, galleries, galleryAssets, categories, tags, aiEnabled = false, smartCollections = [], onCreateSmartCollection, onAiSearch, onOpenAssetViewer, onOpenImportModal, onUpdateAsset, onBatchUpdateAssets, onBatchAddAssetsToGallery, }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [aiQuery, setAiQuery] = useState('');
    const [semanticTerms, setSemanticTerms] = useState([]);
    const [aiSearchLoading, setAiSearchLoading] = useState(false);
    const [aiSearchError, setAiSearchError] = useState('');
    const [duplicateGroups, setDuplicateGroups] = useState([]);
    const [duplicateScanLoading, setDuplicateScanLoading] = useState(false);
    const [duplicateScanStatus, setDuplicateScanStatus] = useState('');
    const [visualReferenceAssetId, setVisualReferenceAssetId] = useState('');
    const [visualMatches, setVisualMatches] = useState([]);
    const [visualSearchLoading, setVisualSearchLoading] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [tagFilter, setTagFilter] = useState('all');
    const [galleryFilter, setGalleryFilter] = useState('all');
    const [methodFilter, setMethodFilter] = useState('all');
    const [aspectFilter, setAspectFilter] = useState('all');
    const [resolutionFilter, setResolutionFilter] = useState('all');
    const [colorFilter, setColorFilter] = useState('all');
    const [favoritesOnly, setFavoritesOnly] = useState(false);
    const [sortBy, setSortBy] = useState('newest');
    // Persisted Image Library Fit/Cover & Layout Settings
    const [isLibraryDisplayOpen, setIsLibraryDisplayOpen] = useState(false);
    const [libDisplay, setLibDisplay] = useState(() => {
        try {
            const raw = localStorage.getItem(LIBRARY_DISPLAY_STORAGE_KEY);
            if (raw) {
                return { ...DEFAULT_LIBRARY_DISPLAY, ...JSON.parse(raw) };
            }
        }
        catch {
            // ignore
        }
        return DEFAULT_LIBRARY_DISPLAY;
    });
    useEffect(() => {
        try {
            localStorage.setItem(LIBRARY_DISPLAY_STORAGE_KEY, JSON.stringify(libDisplay));
        }
        catch {
            // ignore
        }
    }, [libDisplay]);
    // Multi-select batch curation
    const [selectedAssetIds, setSelectedAssetIds] = useState([]);
    const [batchTargetGalleryId, setBatchTargetGalleryId] = useState('');
    // Saved Filter Presets
    const defaultPresets = [
        {
            id: 'preset_editorial',
            name: 'Architectural Plates',
            category: 'Architecture',
            tag: 'all',
            galleryId: 'all',
            importMethod: 'all',
            favoritesOnly: false,
        },
        {
            id: 'preset_favorites',
            name: 'Starred Highlights',
            category: 'all',
            tag: 'all',
            galleryId: 'all',
            importMethod: 'all',
            favoritesOnly: true,
        },
    ];
    const savedPresets = [...defaultPresets, ...smartCollections.map((item) => ({ id: item.id, name: item.name, ...(item.filters || {}) }))];
    const [newPresetName, setNewPresetName] = useState('');
    // Compute all unique tags across taxonomy + assets with usage counts
    const allLibraryTags = useMemo(() => {
        const countMap = new Map();
        for (const t of tags) {
            countMap.set(t.name, 0);
        }
        for (const a of assets) {
            for (const t of a.tags) {
                countMap.set(t, (countMap.get(t) || 0) + 1);
            }
        }
        return Array.from(countMap.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    }, [tags, assets]);
    const handleAiSearch = async () => {
        if (!aiQuery.trim() || !onAiSearch || !aiEnabled) return;
        setAiSearchLoading(true);
        setAiSearchError('');
        try {
            const parsed = await onAiSearch(aiQuery.trim());
            const terms = [...(parsed.keywords || []), ...(parsed.tags || []), ...(parsed.colors || []), ...(parsed.visualConcepts || [])]
                .filter((term) => typeof term === 'string' && term.trim()).slice(0, 12);
            setSemanticTerms(terms.length ? terms.map((term) => term.toLowerCase()) : buildLocalVisualSearchTerms(aiQuery));
            setSearchQuery('');
        } catch (error) {
            setAiSearchError(error?.message || 'AI search could not interpret this query.');
        } finally {
            setAiSearchLoading(false);
        }
    };
    const handleDuplicateScan = async () => {
        setDuplicateScanLoading(true);
        setDuplicateScanStatus('Computing exact and visual fingerprints…');
        setDuplicateGroups([]);
        try {
            const result = await scanLibraryForDuplicates(assets, (done, total) => setDuplicateScanStatus(`Analyzing ${done} of ${total} images…`), getServerPerceptualHash);
            if (result.updatedAssets.length) onBatchUpdateAssets?.(result.updatedAssets);
            setDuplicateGroups(result.groups);
            setDuplicateScanStatus(result.groups.length ? `${result.groups.length} potential duplicate groups found.` : 'No duplicate groups found.');
            if (result.skippedCount) setDuplicateScanStatus((previous) => `${previous} ${result.skippedCount} images could not be analyzed (often due to offloader CORS settings).`);
        } catch (error) {
            setDuplicateScanStatus(error?.message || 'Duplicate scan failed.');
        } finally {
            setDuplicateScanLoading(false);
        }
    };
    const handleVisualSimilaritySearch = async () => {
        const reference = assets.find((asset) => asset.id === visualReferenceAssetId) || assets[0];
        if (!reference) return;
        setVisualReferenceAssetId(reference.id);
        setVisualSearchLoading(true);
        setVisualMatches([]);
        setDuplicateScanStatus(`Finding visual neighbors for “${reference.title}”…`);
        const getHash = async (asset) => {
            if (/^[0-9a-f]{16}$/i.test(asset.perceptualHash || '')) return asset.perceptualHash;
            try { return await computePerceptualHash(asset.imageUrl); }
            catch (browserError) {
                if (asset.attachmentId) return getServerPerceptualHash(asset.attachmentId, asset.id);
                throw browserError;
            }
        };
        try {
            const referenceHash = await getHash(reference);
            const matches = [];
            const hashUpdates = [];
            let skipped = 0;
            for (let index = 0; index < assets.length; index += 1) {
                const asset = assets[index];
                if (asset.id === reference.id) continue;
                try {
                    const hash = await getHash(asset);
                    const distance = perceptualHashDistance(referenceHash, hash);
                    if (Number.isFinite(distance)) matches.push({ asset, distance });
                    if (hash && hash !== asset.perceptualHash) hashUpdates.push({ ...asset, perceptualHash: hash, updatedAt: new Date().toISOString() });
                } catch { skipped += 1; }
                if ((index + 1) % 10 === 0) setDuplicateScanStatus(`Checking visual neighbors ${index + 1} of ${assets.length}…`);
            }
            if (hashUpdates.length) onBatchUpdateAssets?.(hashUpdates);
            matches.sort((a, b) => a.distance - b.distance);
            setVisualMatches(matches.slice(0, 12));
            setDuplicateScanStatus(`${matches.length} visual neighbor(s) checked; showing the closest ${Math.min(12, matches.length)}. ${skipped ? `${skipped} image(s) could not be analyzed.` : ''}`);
        } catch (error) {
            setDuplicateScanStatus(error?.message || 'Visual similarity search failed.');
        } finally {
            setVisualSearchLoading(false);
        }
    };
    const visualSimilarityPanel = visualMatches.length ? React.createElement("section", { className: "space-y-3 pt-3 border-t border-zinc-100 dark:border-zinc-800" },
        React.createElement("div", { className: "flex items-center justify-between gap-2" }, React.createElement("h3", { className: "text-sm font-semibold" }, "Closest visual matches"), React.createElement("button", { type: "button", onClick: () => setVisualMatches([]), className: "text-xs text-zinc-500" }, "Dismiss")),
        React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2" }, ...visualMatches.map(({ asset, distance }) => React.createElement("button", { key: asset.id, type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "min-w-0 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden text-left" }, React.createElement("div", { className: "aspect-[4/3] bg-zinc-100 dark:bg-zinc-900" }, React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, fitMode: "contain", className: "w-full h-full" })), React.createElement("p", { className: "p-2 text-xs font-medium truncate" }, asset.title), React.createElement("p", { className: "px-2 pb-2 text-[10px] text-zinc-500" }, `${distance} / 64 hash bits different`))))) : null;
    const duplicateReviewPanel = duplicateGroups.length ? React.createElement("section", { className: "space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800" },
        React.createElement("header", { className: "flex items-center justify-between gap-2" },
            React.createElement("h3", { className: "text-sm font-semibold" }, "Duplicate review"),
            React.createElement("button", { type: "button", onClick: () => setDuplicateGroups([]), className: "text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" }, "Dismiss")),
        ...duplicateGroups.map((group) => React.createElement("article", { key: group.id, className: "rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 space-y-2" },
            React.createElement("div", { className: "flex items-center justify-between gap-2" },
                React.createElement("span", { className: "text-xs font-semibold" }, group.matchType === "exact" ? "Exact file duplicates" : `Visually similar · ${group.distance} hash bits apart`),
                React.createElement("span", { className: "text-[10px] uppercase tracking-wide text-amber-700 dark:text-amber-400" }, "Review manually")),
            React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-2" },
                ...group.assets.map((asset) => React.createElement("button", { key: asset.id, type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "min-w-0 text-left rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800" },
                    React.createElement("div", { className: "aspect-[4/3] bg-zinc-100 dark:bg-zinc-900" }, React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, fitMode: "contain", className: "w-full h-full" })),
                    React.createElement("p", { className: "p-2 text-[11px] truncate" }, asset.title),
                    React.createElement("button", { type: "button", onClick: () => {
                        const merged = { ...asset,
                            tags: [...new Set(group.assets.flatMap((item) => item.tags || []))],
                            categories: [...new Set(group.assets.flatMap((item) => item.categories || []))],
                            description: asset.description || group.assets.find((item) => item.description)?.description || '',
                            notes: [asset.notes, ...group.assets.filter((item) => item.id !== asset.id).map((item) => item.notes)].filter(Boolean).join(' · ').slice(0, 4000),
                            duplicateReview: { mergedFrom: group.assets.filter((item) => item.id !== asset.id).map((item) => item.id), mergedAt: new Date().toISOString() },
                            updatedAt: new Date().toISOString() };
                        onUpdateAsset?.(merged);
                        setDuplicateGroups((current) => current.filter((item) => item.id !== group.id));
                        setDuplicateScanStatus('Metadata merged into the selected primary image. Other files were preserved.');
                    }, className: "m-2 mt-0 rounded-md border border-teal-200 dark:border-teal-900 px-2 py-1 text-[10px] text-teal-800 dark:text-teal-300" }, 'Use as primary + merge metadata'))))))) : null;
    const filteredAssets = useMemo(() => {
        const galleryAssetSet = galleryFilter !== 'all'
            ? new Set(galleryAssets
                .filter((ga) => ga.galleryId === galleryFilter)
                .map((ga) => ga.assetId))
            : null;
        return assets
            .filter((a) => {
            if (favoritesOnly && !a.favorite)
                return false;
            if (categoryFilter !== 'all' && !a.categories.includes(categoryFilter))
                return false;
            if (tagFilter !== 'all' && !a.tags.includes(tagFilter))
                return false;
            if (galleryAssetSet && !galleryAssetSet.has(a.id))
                return false;
            if (methodFilter !== 'all' && a.importMethod !== methodFilter)
                return false;
            const ratio = Number(a.width || 0) / Math.max(1, Number(a.height || 0));
            if (aspectFilter === 'landscape' && ratio < 1.15) return false;
            if (aspectFilter === 'portrait' && ratio > 0.87) return false;
            if (aspectFilter === 'square' && (ratio < 0.87 || ratio > 1.15)) return false;
            if (resolutionFilter === 'large' && Math.max(Number(a.width || 0), Number(a.height || 0)) < 2000) return false;
            if (resolutionFilter === 'small' && Math.max(Number(a.width || 0), Number(a.height || 0)) >= 1200) return false;
            if (colorFilter !== 'all') { const colors = (a.dominantColors || []).map((item) => (typeof item === 'string' ? item : `${item.name || ''} ${item.hex || ''}`)).join(' ').toLowerCase(); const tagsText = [...(a.tags || []), ...(a.categories || [])].join(' ').toLowerCase(); if (!colors.includes(colorFilter) && !tagsText.includes(colorFilter)) return false; }
            if (searchQuery.trim()) {
                const terms = buildLocalVisualSearchTerms(searchQuery);
                const searchable = [a.title, a.originalFilename, a.description, a.notes, a.originalImageUrl, a.originalWebpageUrl, ...(a.tags || []), ...(a.categories || [])].join(' ').toLowerCase();
                if (!terms.every((term) => searchable.includes(term))) return false;
            }
            if (semanticTerms.length) {
                const searchable = [a.title, a.originalFilename, a.description, a.notes, a.originalImageUrl, a.originalWebpageUrl, ...(a.tags || []), ...(a.categories || []), ...(a.visualCharacteristics || []), ...(a.dominantColors || []).map((color) => typeof color === 'string' ? color : `${color.name || ''} ${color.hex || ''}`)].join(' ').toLowerCase();
                if (!semanticTerms.some((term) => searchable.includes(term))) return false;
            }
            return true;
        })
            .sort((a, b) => {
            if (semanticTerms.length) {
                const score = (asset) => {
                    const title = String(asset.title || '').toLowerCase();
                    const tagsText = (asset.tags || []).join(' ').toLowerCase();
                    const searchable = [title, asset.originalFilename, asset.description, asset.notes, ...(asset.tags || []), ...(asset.categories || []), ...(asset.visualCharacteristics || []), ...(asset.dominantColors || []).map((color) => typeof color === 'string' ? color : `${color.name || ''} ${color.hex || ''}`)].join(' ').toLowerCase();
                    return semanticTerms.reduce((total, term) => total + (title.includes(term) ? 4 : 0) + (tagsText.includes(term) ? 3 : 0) + (searchable.includes(term) ? 1 : 0), 0);
                };
                const difference = score(b) - score(a);
                if (difference) return difference;
            }
            if (sortBy === 'newest') {
                return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime();
            }
            if (sortBy === 'oldest') {
                return new Date(a.uploadDate).getTime() - new Date(b.uploadDate).getTime();
            }
            if (sortBy === 'title') {
                return a.title.localeCompare(b.title);
            }
            return b.fileSize - a.fileSize;
        });
    }, [
        assets,
        favoritesOnly,
        categoryFilter,
        tagFilter,
        galleryFilter,
        galleryAssets,
        methodFilter,
        aspectFilter,
        resolutionFilter,
        colorFilter,
        searchQuery,
        semanticTerms,
        sortBy,
    ]);
    const handleToggleSelect = (assetId) => {
        setSelectedAssetIds((prev) => prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId]);
    };
    const handleToggleTagFilter = (clickedTag) => {
        setTagFilter((prev) => (prev === clickedTag ? 'all' : clickedTag));
    };
    const handleBatchAssign = () => {
        if (!batchTargetGalleryId || selectedAssetIds.length === 0)
            return;
        onBatchAddAssetsToGallery(batchTargetGalleryId, selectedAssetIds);
        setSelectedAssetIds([]);
        setBatchTargetGalleryId('');
    };
    const handleSaveFilterPreset = () => {
        if (!newPresetName.trim())
            return;
        const preset = {
            id: `preset_${Date.now()}`,
            name: newPresetName.trim(),
            category: categoryFilter,
            tag: tagFilter,
            galleryId: galleryFilter,
            importMethod: methodFilter,
            favoritesOnly,
            searchQuery,
            aspect: aspectFilter,
            resolution: resolutionFilter,
            color: colorFilter,
        };
        onCreateSmartCollection?.({ name: preset.name, filters: { category: preset.category, tag: preset.tag, galleryId: preset.galleryId, importMethod: preset.importMethod, favoritesOnly: preset.favoritesOnly, searchQuery: preset.searchQuery, aspect: preset.aspect, resolution: preset.resolution, color: preset.color } });
        setNewPresetName('');
    };
    const handleApplyPreset = (preset) => {
        setCategoryFilter(preset.category);
        setTagFilter(preset.tag);
        setGalleryFilter(preset.galleryId);
        setMethodFilter(preset.importMethod);
        setAspectFilter(preset.aspect || 'all');
        setResolutionFilter(preset.resolution || 'all');
        setColorFilter(preset.color || 'all');
        setFavoritesOnly(preset.favoritesOnly);
        setSearchQuery(preset.searchQuery || '');
    };
    return (React.createElement("div", { className: "vlrs-library-view space-y-8" },
        React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
            React.createElement("div", null,
                React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Master Visual Repository"),
                React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Central Image Library")),
            React.createElement("div", { className: "flex items-center gap-3" },
                React.createElement("span", { className: "text-xs font-mono text-zinc-500 tabular-nums" },
                    "Showing ",
                    filteredAssets.length,
                    " of ",
                    assets.length,
                    " plates"),
                React.createElement("button", { type: "button", onClick: onOpenImportModal, className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md hover:opacity-90 flex items-center gap-1.5 shadow-2xs transition-all" },
                    React.createElement(Upload, { className: "w-3.5 h-3.5" }),
                    "Import Images"))),
        React.createElement("section", { className: "rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3" },
            React.createElement("div", { className: "flex flex-col sm:flex-row gap-2" },
                React.createElement("input", { value: aiQuery, onChange: (event) => setAiQuery(event.target.value), onKeyDown: (event) => { if (event.key === 'Enter') handleAiSearch(); }, placeholder: "Describe the images you are looking for…", className: "min-w-0 flex-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2.5 text-sm" }),
                React.createElement("button", { type: "button", disabled: !aiQuery.trim(), onClick: () => { setSemanticTerms(buildLocalVisualSearchTerms(aiQuery)); setSearchQuery(''); }, className: "rounded-lg border border-zinc-200 dark:border-zinc-700 px-4 py-2.5 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40" }, 'Search locally'),
                React.createElement("button", { type: "button", disabled: !aiEnabled || aiSearchLoading || !aiQuery.trim(), onClick: handleAiSearch, className: "rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-40" }, aiSearchLoading ? 'Interpreting…' : 'AI refine'), semanticTerms.length ? React.createElement("button", { type: "button", onClick: () => setSemanticTerms([]), className: "rounded-lg px-3 py-2 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" }, 'Clear concepts') : null),
            React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2" },
                React.createElement("p", { className: "text-[11px] text-zinc-500" }, aiEnabled ? 'Search locally without AI, or use Gemini to interpret visual concepts before matching local metadata.' : 'Local phrase search is available now; enable Gemini in Settings for AI query interpretation.'),
                React.createElement("div", { className: "flex min-w-0 flex-wrap items-center gap-2" }, React.createElement("select", { value: visualReferenceAssetId, onChange: (event) => setVisualReferenceAssetId(event.target.value), className: "max-w-56 min-w-0 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-2 text-xs", 'aria-label': 'Visual similarity reference image' }, React.createElement("option", { value: "" }, "Choose reference image"), assets.map((asset) => React.createElement("option", { key: asset.id, value: asset.id }, asset.title))), React.createElement("button", { type: "button", disabled: visualSearchLoading || assets.length < 2, onClick: handleVisualSimilaritySearch, className: "rounded-lg border border-teal-200 dark:border-teal-900 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30 disabled:opacity-40" }, visualSearchLoading ? 'Finding…' : 'Find visually similar')),
                React.createElement("button", { type: "button", disabled: duplicateScanLoading || assets.length < 2, onClick: handleDuplicateScan, className: "rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40" }, duplicateScanLoading ? 'Scanning…' : 'Scan for duplicates')),
            aiSearchError ? React.createElement("p", { role: "alert", className: "text-xs text-rose-600" }, aiSearchError) : null,
            duplicateScanStatus ? React.createElement("p", { role: "status", className: "text-xs text-zinc-500" }, duplicateScanStatus) : null,
            visualSimilarityPanel,
            duplicateReviewPanel,
        React.createElement("div", { className: "vlrs-library-control-card p-4 bg-white dark:bg-zinc-950 border border-zinc-200/90 dark:border-zinc-800 rounded-xl shadow-2xs space-y-4" },
            React.createElement("div", { className: "vlrs-library-filter-grid" },
                React.createElement("div", { className: "vlrs-library-search-field relative" },
                    React.createElement(Search, { className: "w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" }),
                    React.createElement("input", { type: "text", value: searchQuery, onChange: (e) => setSearchQuery(e.target.value), placeholder: "Search title, filename, notes, source URL...", className: "w-full pl-9 pr-3 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-300" })),
                React.createElement("select", { value: galleryFilter, onChange: (e) => setGalleryFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                    React.createElement("option", { value: "all" }, "All Galleries"),
                    galleries.map((g) => (React.createElement("option", { key: g.id, value: g.id },
                        "Gallery: ",
                        g.title)))),
                React.createElement("select", { value: categoryFilter, onChange: (e) => setCategoryFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                    React.createElement("option", { value: "all" }, "All Categories"),
                    categories.map((c) => (React.createElement("option", { key: c.id, value: c.name }, c.name)))),
                React.createElement("select", { "aria-label": "Filter by Tag", value: tagFilter, onChange: (e) => setTagFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                    React.createElement("option", { value: "all" }, "All Tags"),
                    allLibraryTags.map((t) => (React.createElement("option", { key: t.name, value: t.name },
                        "#",
                        t.name,
                        " (",
                        t.count,
                        ")")))),
                React.createElement("select", { value: methodFilter, onChange: (e) => setMethodFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                    React.createElement("option", { value: "all" }, "All Import Methods"),
                    React.createElement("option", { value: "direct_upload" }, "Direct Device Upload"),
                    React.createElement("option", { value: "image_url" }, "Direct Image URL"),
                    React.createElement("option", { value: "webpage_extract" }, "Webpage Image Extract"),
                    React.createElement("option", { value: "webpage_bookmark" }, "Webpage Bookmark"),
                    React.createElement("option", { value: "legacy_import" }, "Legacy Metadata Import"),
                    React.createElement("option", { value: "sample_seed" }, "Sample Editorial Plates")),
                React.createElement("select", { value: aspectFilter, onChange: (e) => setAspectFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }, React.createElement("option", { value: "all" }, "Any Aspect Ratio"), React.createElement("option", { value: "landscape" }, "Landscape"), React.createElement("option", { value: "portrait" }, "Portrait"), React.createElement("option", { value: "square" }, "Square")),
                React.createElement("select", { value: resolutionFilter, onChange: (e) => setResolutionFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }, React.createElement("option", { value: "all" }, "Any Resolution"), React.createElement("option", { value: "large" }, "Large · 2000px+"), React.createElement("option", { value: "small" }, "Small · under 1200px")),
                React.createElement("select", { value: colorFilter, onChange: (e) => setColorFilter(e.target.value), className: "px-2.5 py-2 text-xs rounded-md bg-zinc-50/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }, React.createElement("option", { value: "all" }, "Any Color"), ...['black','white','gray','grey','beige','cream','brown','red','orange','yellow','green','blue','purple','pink','teal'].map((color) => React.createElement("option", { key: color, value: color }, color[0].toUpperCase() + color.slice(1)))),
            React.createElement("div", { className: "vlrs-library-toolbar pt-3 border-t border-zinc-100 dark:border-zinc-900" },
                React.createElement("div", { className: "vlrs-library-presets" },
                    React.createElement("span", { className: "text-[11px] font-mono uppercase text-zinc-400 shrink-0" }, "Presets:"),
                    savedPresets.map((preset) => (React.createElement("button", { key: preset.id, type: "button", onClick: () => handleApplyPreset(preset), className: "px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-300 text-zinc-700 dark:text-zinc-300 transition-colors whitespace-nowrap" }, preset.name))),
                    React.createElement("div", { className: "flex items-center gap-1" },
                        React.createElement("input", { type: "text", value: newPresetName, onChange: (e) => setNewPresetName(e.target.value), placeholder: "Save current filter...", className: "px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-36" }),
                        React.createElement("button", { type: "button", onClick: handleSaveFilterPreset, className: "px-2.5 py-1 text-xs font-mono rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save"))),
                React.createElement("div", { className: "vlrs-library-view-controls" },
                    React.createElement("div", { className: "inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 overflow-hidden vlrs-library-control-group", role: "group", "aria-label": "Library Layout Mode" }, [
                        { id: 'standard_grid', label: 'Grid' },
                        { id: 'masonry', label: 'Masonry' },
                        { id: 'compact_grid', label: 'Compact' },
                        { id: 'list', label: 'List' },
                    ].map((mode) => (React.createElement("button", { key: mode.id, type: "button", onClick: () => setLibDisplay((d) => ({
                            ...d,
                            layoutMode: mode.id,
                            aspectRatio: mode.id === 'compact_grid'
                                ? '1:1'
                                : mode.id === 'masonry'
                                    ? 'auto'
                                    : d.aspectRatio === 'auto'
                                        ? '4:3'
                                        : d.aspectRatio,
                        })), className: `px-2.5 py-1 text-xs font-mono transition-colors ${libDisplay.layoutMode === mode.id
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}` }, mode.label)))),
                    React.createElement("div", { className: "inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 overflow-hidden vlrs-library-control-group", role: "group", "aria-label": "Library Image Fit or Cover" },
                        React.createElement("button", { type: "button", onClick: () => setLibDisplay((d) => ({ ...d, imageFit: 'cover' })), className: `px-2.5 py-1 text-xs font-mono flex items-center gap-1 transition-colors ${libDisplay.imageFit === 'cover'
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}`, title: "Cover: Fill image frame" },
                            React.createElement(Maximize2, { className: "w-3 h-3" }),
                            "Cover"),
                        React.createElement("button", { type: "button", onClick: () => setLibDisplay((d) => ({ ...d, imageFit: 'contain' })), className: `px-2.5 py-1 text-xs font-mono flex items-center gap-1 transition-colors ${libDisplay.imageFit === 'contain'
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}`, title: "Fit: Show full uncropped image inside box" },
                            React.createElement(Minimize2, { className: "w-3 h-3" }),
                            "Fit")),
                    React.createElement("div", { className: "inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 overflow-hidden vlrs-library-control-group", role: "group", "aria-label": "Library Card Size" },
                        React.createElement("span", { className: "px-2 text-[10px] font-mono uppercase text-zinc-400" }, "Size"),
                        ['sm', 'md', 'lg', 'xl'].map((sz) => (React.createElement("button", { key: sz, type: "button", onClick: () => setLibDisplay((d) => ({ ...d, cardSize: sz })), className: `px-2 py-1 text-xs font-mono uppercase transition-colors ${libDisplay.cardSize === sz
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}` }, sz)))),
                    React.createElement("button", { type: "button", onClick: () => setFavoritesOnly((f) => !f), className: `px-3 py-1 text-xs font-medium rounded-lg border flex items-center gap-1.5 transition-colors ${favoritesOnly
                            ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-700 dark:text-rose-300'
                            : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}` },
                        React.createElement(Heart, { className: `w-3.5 h-3.5 ${favoritesOnly ? 'fill-current' : ''}` }),
                        "Favorites Only"),
                    React.createElement("select", { value: sortBy, onChange: (e) => setSortBy(e.target.value), className: "px-2.5 py-1 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                        React.createElement("option", { value: "newest" }, "Sort: Newest Imported"),
                        React.createElement("option", { value: "oldest" }, "Sort: Oldest Imported"),
                        React.createElement("option", { value: "title" }, "Sort: Title (A\u2013Z)"),
                        React.createElement("option", { value: "size" }, "Sort: File Size")),
                    React.createElement("button", { type: "button", onClick: () => setIsLibraryDisplayOpen((o) => !o), className: `px-3 py-1 text-xs font-medium rounded-lg border flex items-center gap-1.5 transition-colors ${isLibraryDisplayOpen
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                            : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900'}` },
                        React.createElement(Sliders, { className: "w-3.5 h-3.5" }),
                        "Layout & Display"))),
            isLibraryDisplayOpen && (React.createElement("div", { className: "vlrs-library-display-panel pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4" },
                React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2" },
                    React.createElement("div", null,
                        React.createElement("h3", { className: "font-serif text-base text-zinc-900 dark:text-zinc-100" }, "Image Library Layout, Fit/Cover & Card Display Settings"),
                        React.createElement("p", { className: "text-xs text-zinc-500" }, "Customize frame aspect ratios, fixed card height, grid spacing, fit frame backdrop, and front metadata fields.")),
                    React.createElement("button", { type: "button", onClick: () => setLibDisplay(DEFAULT_LIBRARY_DISPLAY), className: "text-xs font-mono text-zinc-500 underline" }, "Reset Defaults")),
                React.createElement("div", { className: "vlrs-library-display-grid" },
                    React.createElement("div", { className: "vlrs-library-display-section space-y-3" },
                        React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "1. Frame Aspect Ratio, Dimensions & Fit Backdrop"),
                        React.createElement("div", { className: "vlrs-library-aspect-options" }, [
                            { id: '4:3', label: '4:3 Classic' },
                            { id: '1:1', label: '1:1 Square' },
                            { id: '16:10', label: '16:10 Editorial' },
                            { id: '16:9', label: '16:9 Wide' },
                            { id: '3:4', label: '3:4 Portrait' },
                            { id: 'auto', label: 'Auto (Natural)' },
                        ].map((ar) => (React.createElement("button", { key: ar.id, type: "button", onClick: () => setLibDisplay((d) => ({
                                ...d,
                                aspectRatio: ar.id,
                                customHeightPx: 0,
                            })), className: `px-2.5 py-1 text-xs font-mono rounded-md border whitespace-nowrap ${libDisplay.aspectRatio === ar.id && libDisplay.customHeightPx === 0
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 font-semibold'
                                : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'}` }, ar.label)))),
                        React.createElement("div", { className: "vlrs-library-display-controls pt-1" },
                            React.createElement("div", null,
                                React.createElement("div", { className: "flex justify-between text-[11px] font-mono text-zinc-500 mb-1" },
                                    React.createElement("span", null, "Fixed Height"),
                                    React.createElement("span", { className: "tabular-nums" }, libDisplay.customHeightPx > 0
                                        ? `${libDisplay.customHeightPx}px`
                                        : 'Auto')),
                                React.createElement("div", { className: "flex items-center gap-1.5" },
                                    React.createElement("input", { type: "range", min: 0, max: 480, step: 20, value: libDisplay.customHeightPx, onChange: (e) => setLibDisplay((d) => ({
                                            ...d,
                                            customHeightPx: Number(e.target.value),
                                        })), className: "w-full" }),
                                    libDisplay.customHeightPx > 0 && (React.createElement("button", { type: "button", onClick: () => setLibDisplay((d) => ({ ...d, customHeightPx: 0 })), className: "text-[10px] font-mono underline text-zinc-500" }, "Auto")))),
                            React.createElement("div", null,
                                React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Grid Spacing (Gap)"),
                                React.createElement("select", { value: libDisplay.gridGap, onChange: (e) => setLibDisplay((d) => ({
                                        ...d,
                                        gridGap: e.target.value,
                                    })), className: "w-full px-2 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                    React.createElement("option", { value: "tight" }, "Tight (12px)"),
                                    React.createElement("option", { value: "normal" }, "Normal (24px)"),
                                    React.createElement("option", { value: "relaxed" }, "Relaxed (32px)"))),
                            React.createElement("div", null,
                                React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Fit Frame Backdrop"),
                                React.createElement("select", { value: libDisplay.fitBackdrop, onChange: (e) => setLibDisplay((d) => ({
                                        ...d,
                                        fitBackdrop: e.target.value,
                                    })), className: "w-full px-2 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                    React.createElement("option", { value: "neutral" }, "Neutral Studio Gray"),
                                    React.createElement("option", { value: "dark" }, "Darkroom Obsidian"),
                                    React.createElement("option", { value: "transparent" }, "Transparent Box"))))),
                    React.createElement("div", { className: "vlrs-library-display-section vlrs-library-display-metadata space-y-3" },
                        React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "2. What Data Shown on Library Picture Boxes"),
                        React.createElement("div", { className: "vlrs-library-display-fields text-xs" }, [ 
                            { key: 'showTitle', label: 'Plate Title' },
                            { key: 'showCategory', label: 'Category' },
                            { key: 'showDimensions', label: 'Dimensions (W×H)' },
                            { key: 'showGalleryCount', label: 'Gallery Count' },
                            { key: 'showImportMethod', label: 'Import Method' },
                            { key: 'showTags', label: 'Colored Tag Badges' },
                            { key: 'showDescription', label: 'Description' },
                            { key: 'showSourceLink', label: 'Source URL Icon' },
                        ].map((item) => (React.createElement("label", { key: item.key, className: "flex items-center gap-2 p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                            React.createElement("input", { type: "checkbox", checked: Boolean(libDisplay[item.key]), onChange: (e) => setLibDisplay((d) => ({
                                    ...d,
                                    [item.key]: e.target.checked,
                                })) }),
                            React.createElement("span", { className: "truncate" }, item.label)))))))))),
        selectedAssetIds.length > 0 && (React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm" },
            React.createElement("span", { className: "text-xs font-mono tabular-nums" },
                selectedAssetIds.length,
                " plates selected for zero-duplication reuse"),
            React.createElement("div", { className: "flex items-center gap-2" },
                React.createElement("select", { value: batchTargetGalleryId, onChange: (e) => setBatchTargetGalleryId(e.target.value), className: "px-2.5 py-1.5 text-xs rounded-lg bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900 border border-zinc-700" },
                    React.createElement("option", { value: "" }, "Choose target gallery..."),
                    galleries.map((g) => (React.createElement("option", { key: g.id, value: g.id }, g.title)))),
                React.createElement("button", { type: "button", onClick: handleBatchAssign, disabled: !batchTargetGalleryId, className: "px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white disabled:opacity-40" }, "Link to Gallery"),
                React.createElement("button", { type: "button", onClick: () => setSelectedAssetIds([]), className: "px-2.5 py-1.5 text-xs font-mono underline" }, "Clear")))),
        filteredAssets.length === 0 ? (React.createElement("div", { className: "p-12 border border-dashed border-zinc-300 dark:border-zinc-800 rounded-xl text-center space-y-3" },
            React.createElement("p", { className: "text-sm text-zinc-500" }, "No visual assets match your current filter query."),
            React.createElement("button", { type: "button", onClick: () => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setTagFilter('all');
                    setGalleryFilter('all');
                    setMethodFilter('all');
                    setFavoritesOnly(false);
                }, className: "px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700" }, "Reset All Filters"))) : libDisplay.layoutMode === 'list' ? (React.createElement("div", { className: "rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden bg-white dark:bg-zinc-950" }, filteredAssets.map((asset) => {
            const isSelected = selectedAssetIds.includes(asset.id);
            const memberCount = galleryAssets.filter((ga) => ga.assetId === asset.id).length;
            const backdropClass = libDisplay.fitBackdrop === 'dark'
                ? 'bg-zinc-950'
                : libDisplay.fitBackdrop === 'transparent'
                    ? 'bg-transparent'
                    : 'bg-zinc-100 dark:bg-zinc-900';
            return (React.createElement("div", { key: asset.id, className: `p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${isSelected
                    ? 'bg-zinc-100/80 dark:bg-zinc-900'
                    : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50'}` },
                React.createElement("div", { className: "flex items-center gap-4 min-w-0" },
                    React.createElement("button", { type: "button", onClick: () => handleToggleSelect(asset.id), className: "p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 shrink-0", title: "Select for batch gallery assignment" }, isSelected ? (React.createElement(CheckSquare, { className: "w-4 h-4" })) : (React.createElement(Square, { className: "w-4 h-4" }))),
                    React.createElement("div", { onClick: () => onOpenAssetViewer(asset.id), className: `w-28 h-20 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 shrink-0 cursor-pointer ${backdropClass} ${libDisplay.imageFit === 'contain'
                            ? 'flex items-center justify-center p-1'
                            : ''}` },
                        React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, fitMode: libDisplay.imageFit, className: "w-full h-full" })),
                    React.createElement("div", { className: "min-w-0 space-y-1" },
                        libDisplay.showTitle && (React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "font-serif text-base font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate block text-left" }, asset.title)),
                        libDisplay.showDescription && asset.description && (React.createElement("p", { className: "text-xs text-zinc-500 line-clamp-1" }, asset.description)),
                        React.createElement("p", { className: "text-[11px] font-mono text-zinc-500 truncate" },
                            libDisplay.showCategory && (React.createElement("span", null,
                                asset.categories.join(' · ') || 'Uncategorized',
                                " \u00B7 ")),
                            libDisplay.showDimensions && (React.createElement("span", { className: "tabular-nums" },
                                asset.width,
                                "\u00D7",
                                asset.height,
                                " \u00B7",
                                ' ')),
                            libDisplay.showGalleryCount && (React.createElement("span", { className: "tabular-nums" },
                                memberCount,
                                " galleries \u00B7 ")),
                            libDisplay.showImportMethod && React.createElement("span", null, asset.importMethod)),
                        libDisplay.showTags && asset.tags.length > 0 && (React.createElement("div", { className: "flex flex-wrap items-center gap-1.5 pt-1" }, asset.tags.map((tagName) => {
                            const scheme = resolveTagColorScheme(tagName, tags);
                            const isActive = tagFilter === tagName;
                            return (React.createElement("button", { key: tagName, type: "button", onClick: (e) => {
                                    e.stopPropagation();
                                    handleToggleTagFilter(tagName);
                                }, className: `inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border transition-all ${isActive ? scheme.activeClasses : scheme.inactiveClasses}` },
                                React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${isActive ? 'bg-current' : scheme.dotClass}` }),
                                React.createElement("span", null,
                                    "#",
                                    tagName)));
                        }))))),
                React.createElement("div", { className: "flex items-center gap-2 shrink-0" },
                    libDisplay.showSourceLink && asset.originalWebpageUrl && (React.createElement("a", { href: asset.originalWebpageUrl, target: "_blank", rel: "noopener noreferrer", className: "p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: `Source Webpage: ${asset.originalWebpageUrl}` },
                        React.createElement(ExternalLink, { className: "w-3.5 h-3.5" }))),
                    React.createElement("button", { type: "button", onClick: () => onUpdateAsset({
                            ...asset,
                            favorite: !asset.favorite,
                            updatedAt: new Date().toISOString(),
                        }), className: `p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 ${asset.favorite ? 'text-rose-500' : 'text-zinc-400 hover:text-zinc-900'}`, title: "Toggle Favorite" },
                        React.createElement(Heart, { className: `w-3.5 h-3.5 ${asset.favorite ? 'fill-current' : ''}` })))));
        }))) : ((() => {
            const libGapClass = libDisplay.gridGap === 'tight'
                ? 'gap-3'
                : libDisplay.gridGap === 'relaxed'
                    ? 'gap-8'
                    : 'gap-6';
            const libGridCols = libDisplay.cardSize === 'sm'
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                : libDisplay.cardSize === 'lg'
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    : libDisplay.cardSize === 'xl'
                        ? 'grid-cols-1 md:grid-cols-2'
                        : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
            const libMasonryCols = libDisplay.cardSize === 'sm'
                ? 'columns-2 sm:columns-3 md:columns-4 lg:columns-5'
                : libDisplay.cardSize === 'lg'
                    ? 'columns-1 sm:columns-2 lg:columns-3'
                    : libDisplay.cardSize === 'xl'
                        ? 'columns-1 md:columns-2'
                        : 'columns-1 sm:columns-2 md:columns-3 lg:columns-4';
            const aspectRatioClass = libDisplay.customHeightPx > 0
                ? ''
                : libDisplay.aspectRatio === '1:1'
                    ? 'aspect-square'
                    : libDisplay.aspectRatio === '4:3'
                        ? 'aspect-[4/3]'
                        : libDisplay.aspectRatio === '3:4'
                            ? 'aspect-[3/4]'
                            : libDisplay.aspectRatio === '16:10'
                                ? 'aspect-[16/10]'
                                : libDisplay.aspectRatio === '16:9'
                                    ? 'aspect-video'
                                    : '';
            const backdropClass = libDisplay.fitBackdrop === 'dark'
                ? 'bg-zinc-950'
                : libDisplay.fitBackdrop === 'transparent'
                    ? 'bg-transparent'
                    : 'bg-zinc-100 dark:bg-zinc-900';
            const isMasonry = libDisplay.layoutMode === 'masonry' &&
                libDisplay.aspectRatio === 'auto' &&
                libDisplay.customHeightPx === 0;
            const hasFixedFrame = libDisplay.customHeightPx > 0 || libDisplay.aspectRatio !== 'auto';
            const hasAnyCardBody = libDisplay.showTitle ||
                libDisplay.showCategory ||
                libDisplay.showDimensions ||
                libDisplay.showGalleryCount ||
                libDisplay.showImportMethod ||
                libDisplay.showTags ||
                libDisplay.showDescription ||
                libDisplay.showSourceLink;
            return (React.createElement("div", { className: isMasonry
                    ? `${libMasonryCols} ${libGapClass} space-y-6`
                    : `grid ${libGridCols} ${libGapClass}` }, filteredAssets.map((asset) => {
                const isSelected = selectedAssetIds.includes(asset.id);
                const memberCount = galleryAssets.filter((ga) => ga.assetId === asset.id).length;
                const metaTokens = [];
                if (libDisplay.showDimensions)
                    metaTokens.push(`${asset.width}×${asset.height}`);
                if (libDisplay.showGalleryCount)
                    metaTokens.push(`${memberCount} galleries`);
                if (libDisplay.showImportMethod)
                    metaTokens.push(asset.importMethod);
                return (React.createElement("div", { key: asset.id, className: `group flex flex-col bg-white dark:bg-zinc-950 border rounded-xl transition-all duration-200 overflow-hidden break-inside-avoid ${isSelected
                        ? 'border-zinc-900 dark:border-zinc-100 ring-1 ring-zinc-900 dark:ring-zinc-100'
                        : 'border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 hover:shadow-md'}` },
                    React.createElement("div", { style: libDisplay.customHeightPx > 0
                            ? { height: `${libDisplay.customHeightPx}px` }
                            : undefined, className: `relative ${aspectRatioClass} ${backdropClass} overflow-hidden ${libDisplay.imageFit === 'contain'
                            ? 'flex items-center justify-center p-2'
                            : ''}` },
                        React.createElement("div", { onClick: () => onOpenAssetViewer(asset.id), className: "w-full h-full cursor-pointer flex items-center justify-center" },
                            React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, title: asset.title, fitMode: libDisplay.imageFit, className: `w-full transition-transform duration-500 group-hover:scale-[1.03] ${hasFixedFrame ? 'h-full' : 'h-auto'}` })),
                        React.createElement("button", { type: "button", onClick: () => handleToggleSelect(asset.id), className: "absolute top-2.5 left-2.5 p-1.5 rounded-lg bg-black/65 text-white hover:bg-black transition-colors", title: "Select for batch gallery assignment" }, isSelected ? (React.createElement(CheckSquare, { className: "w-4 h-4" })) : (React.createElement(Square, { className: "w-4 h-4" }))),
                        React.createElement("button", { type: "button", onClick: () => onUpdateAsset({
                                ...asset,
                                favorite: !asset.favorite,
                                updatedAt: new Date().toISOString(),
                            }), className: `absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/65 transition-colors ${asset.favorite ? 'text-rose-400' : 'text-zinc-300 hover:text-white'}`, title: "Toggle Favorite" },
                            React.createElement(Heart, { className: `w-3.5 h-3.5 ${asset.favorite ? 'fill-current' : ''}` }))),
                    hasAnyCardBody && (React.createElement("div", { className: "p-4 flex-1 flex flex-col justify-between space-y-3" },
                        React.createElement("div", { className: "space-y-1" },
                            (libDisplay.showCategory || libDisplay.showSourceLink) && (React.createElement("div", { className: "flex items-center justify-between gap-2" },
                                libDisplay.showCategory ? (React.createElement("span", { className: "text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate" }, asset.categories.join(' · ') || 'Uncategorized')) : (React.createElement("span", null)),
                                libDisplay.showSourceLink && asset.originalWebpageUrl && (React.createElement("a", { href: asset.originalWebpageUrl, target: "_blank", rel: "noopener noreferrer", className: "text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 shrink-0", title: `Source Webpage: ${asset.originalWebpageUrl}` },
                                    React.createElement(ExternalLink, { className: "w-3.5 h-3.5" }))))),
                            libDisplay.showTitle && (React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "font-serif text-base font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate block text-left w-full" }, asset.title)),
                            libDisplay.showDescription && asset.description && (React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed" }, asset.description)),
                            metaTokens.length > 0 && (React.createElement("p", { className: "text-[11px] font-mono text-zinc-500 truncate" }, metaTokens.join(' · ')))),
                        libDisplay.showTags && asset.tags.length > 0 && (React.createElement("div", { className: "pt-2.5 border-t border-zinc-100 dark:border-zinc-900 flex flex-wrap items-center gap-1.5" }, asset.tags.map((tagName) => {
                            const scheme = resolveTagColorScheme(tagName, tags);
                            const isActive = tagFilter === tagName;
                            return (React.createElement("button", { key: tagName, type: "button", onClick: (e) => {
                                    e.stopPropagation();
                                    handleToggleTagFilter(tagName);
                                }, title: isActive
                                    ? `Active filter: #${tagName} (click to show all)`
                                    : `Filter library by #${tagName}`, className: `inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border transition-all cursor-pointer whitespace-nowrap shrink-0 ${isActive ? scheme.activeClasses : scheme.inactiveClasses}` },
                                React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${isActive ? 'bg-current' : scheme.dotClass}` }),
                                React.createElement("span", null,
                                    "#",
                                    tagName)));
                        })))))));
            })));
        })())))));
};
export const TaxonomyView = ({ categories, tags, assets, galleries, onCreateCategory, onUpdateCategory, onMergeCategory, onDeleteCategory, onCreateTag, onRenameTag, onMergeTag, onDeleteTag, }) => {
    const [catName, setCatName] = useState('');
    const [catParentId, setCatParentId] = useState('');
    const [catDesc, setCatDesc] = useState('');
    const [editingCatId, setEditingCatId] = useState(null);
    const [editCatName, setEditCatName] = useState('');
    const [editCatDesc, setEditCatDesc] = useState('');
    const [mergeSourceCatId, setMergeSourceCatId] = useState(null);
    const [mergeTargetCatName, setMergeTargetCatName] = useState('');
    const [tagName, setTagName] = useState('');
    const [tagColor, setTagColor] = useState(TAG_COLOR_SCHEMES[0].hex);
    const [editingTagId, setEditingTagId] = useState(null);
    const [editTagName, setEditTagName] = useState('');
    const [mergeSourceTagId, setMergeSourceTagId] = useState(null);
    const [mergeTargetTagName, setMergeTargetTagName] = useState('');
    const handleAddCategory = (e) => {
        e.preventDefault();
        if (!catName.trim())
            return;
        onCreateCategory(catName.trim(), catParentId, catDesc.trim());
        setCatName('');
        setCatParentId('');
        setCatDesc('');
    };
    const handleAddTag = (e) => {
        e.preventDefault();
        const clean = tagName.trim().toLowerCase().replace(/^#/, '');
        if (!clean)
            return;
        onCreateTag(clean, tagColor);
        setTagName('');
    };
    return (React.createElement("div", { className: "space-y-10" },
        React.createElement("div", { className: "pb-6 border-b border-zinc-200 dark:border-zinc-800" },
            React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Classification & Ontology"),
            React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Categories, Subcategories & Tags")),
        React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-10" },
            React.createElement("div", { className: "space-y-6" },
                React.createElement("div", { className: "flex items-center justify-between" },
                    React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                        "Categories & Subcategories (",
                        categories.length,
                        ")")),
                React.createElement("form", { onSubmit: handleAddCategory, className: "p-4 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg space-y-3" },
                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Create Category or Nested Subcategory"),
                    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" },
                        React.createElement("input", { type: "text", required: true, value: catName, onChange: (e) => setCatName(e.target.value), placeholder: "Category name...", className: "px-3 py-2 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }),
                        React.createElement("select", { value: catParentId, onChange: (e) => setCatParentId(e.target.value), className: "px-3 py-2 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement("option", { value: "" }, "Top-Level Category (No Parent)"),
                            categories
                                .filter((c) => !c.parentId)
                                .map((c) => (React.createElement("option", { key: c.id, value: c.id },
                                "Subcategory of: ",
                                c.name))))),
                    React.createElement("div", { className: "flex gap-2" },
                        React.createElement("input", { type: "text", value: catDesc, onChange: (e) => setCatDesc(e.target.value), placeholder: "Description or curatorial scope...", className: "flex-1 px-3 py-2 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }),
                        React.createElement("button", { type: "submit", className: "px-4 py-2 text-xs font-medium rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Add Category"))),
                React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-800" }, categories.map((cat) => {
                    const parent = cat.parentId
                        ? categories.find((p) => p.id === cat.parentId)
                        : undefined;
                    const assetUsage = assets.filter((a) => a.categories.includes(cat.name)).length;
                    const galUsage = galleries.filter((g) => g.category === cat.name).length;
                    return (React.createElement("div", { key: cat.id, className: "p-4 bg-white dark:bg-zinc-950 space-y-2" },
                        React.createElement("div", { className: "flex items-start justify-between gap-3" },
                            React.createElement("div", null,
                                React.createElement("div", { className: "flex items-center gap-2" },
                                    parent && (React.createElement("span", { className: "text-xs font-mono text-zinc-400" },
                                        parent.name,
                                        " /")),
                                    React.createElement("span", { className: `text-sm font-medium ${cat.archived
                                            ? 'line-through text-zinc-400'
                                            : 'text-zinc-900 dark:text-zinc-100'}` }, cat.name)),
                                cat.description && (React.createElement("p", { className: "text-xs text-zinc-500 mt-0.5" }, cat.description)),
                                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400 mt-1" },
                                    React.createElement("span", { className: "tabular-nums" },
                                        assetUsage,
                                        " images"),
                                    React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                    React.createElement("span", { className: "tabular-nums" },
                                        galUsage,
                                        " galleries"),
                                    cat.archived && (React.createElement(React.Fragment, null,
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", null, "Archived"))))),
                            React.createElement("div", { className: "flex items-center gap-1" },
                                React.createElement("button", { type: "button", onClick: () => {
                                        setEditingCatId(cat.id);
                                        setEditCatName(cat.name);
                                        setEditCatDesc(cat.description);
                                    }, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Rename or Edit Category" },
                                    React.createElement(Edit3, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => {
                                        setMergeSourceCatId(cat.id);
                                        setMergeTargetCatName(categories.find((c) => c.id !== cat.id)?.name || '');
                                    }, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Merge & Reassign Category" },
                                    React.createElement(GitMerge, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => onUpdateCategory({
                                        ...cat,
                                        archived: !cat.archived,
                                        updatedAt: new Date().toISOString(),
                                    }), className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: cat.archived ? 'Restore Category' : 'Archive Category' },
                                    React.createElement(Archive, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => onDeleteCategory(cat.id), className: "p-1.5 text-zinc-500 hover:text-rose-600", title: "Delete Category" },
                                    React.createElement(Trash2, { className: "w-3.5 h-3.5" })))),
                        editingCatId === cat.id && (React.createElement("div", { className: "pt-2 border-t border-zinc-100 dark:border-zinc-900 flex flex-col sm:flex-row gap-2" },
                            React.createElement("input", { type: "text", value: editCatName, onChange: (e) => setEditCatName(e.target.value), className: "px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700" }),
                            React.createElement("input", { type: "text", value: editCatDesc, onChange: (e) => setEditCatDesc(e.target.value), placeholder: "Description", className: "flex-1 px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700" }),
                            React.createElement("button", { type: "button", onClick: () => {
                                    onUpdateCategory({
                                        ...cat,
                                        name: editCatName.trim() || cat.name,
                                        description: editCatDesc.trim(),
                                        updatedAt: new Date().toISOString(),
                                    }, cat.name);
                                    setEditingCatId(null);
                                }, className: "px-3 py-1 text-xs rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save"),
                            React.createElement("button", { type: "button", onClick: () => setEditingCatId(null), className: "px-2.5 py-1 text-xs rounded-md border border-zinc-300 dark:border-zinc-700" }, "Cancel"))),
                        mergeSourceCatId === cat.id && (React.createElement("div", { className: "pt-2 border-t border-zinc-100 dark:border-zinc-900 flex items-center gap-2" },
                            React.createElement("span", { className: "text-xs font-mono text-zinc-500" }, "Merge into:"),
                            React.createElement("select", { value: mergeTargetCatName, onChange: (e) => setMergeTargetCatName(e.target.value), className: "flex-1 px-2 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700" }, categories
                                .filter((c) => c.id !== cat.id)
                                .map((c) => (React.createElement("option", { key: c.id, value: c.name }, c.name)))),
                            React.createElement("button", { type: "button", onClick: () => {
                                    if (mergeTargetCatName) {
                                        onMergeCategory(cat.id, mergeTargetCatName);
                                        setMergeSourceCatId(null);
                                    }
                                }, className: "px-3 py-1 text-xs rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Confirm Merge"),
                            React.createElement("button", { type: "button", onClick: () => setMergeSourceCatId(null), className: "px-2 py-1 text-xs rounded-md border border-zinc-300 dark:border-zinc-700" }, "Cancel")))));
                }))),
            React.createElement("div", { className: "space-y-6" },
                React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                    "Taxonomy Tags (",
                    tags.length,
                    ")"),
                React.createElement("form", { onSubmit: handleAddTag, className: "p-4 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg space-y-3" },
                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Create Reusable Colored Tag Badge"),
                    React.createElement("div", { className: "flex gap-2" },
                        React.createElement("input", { type: "text", required: true, value: tagName, onChange: (e) => setTagName(e.target.value), placeholder: "Tag identifier (e.g. monolith, key-light)...", className: "flex-1 px-3 py-2 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }),
                        React.createElement("button", { type: "submit", className: "px-4 py-2 text-xs font-medium rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Create Tag")),
                    React.createElement("div", { className: "flex flex-wrap items-center gap-2 pt-1" },
                        React.createElement("span", { className: "text-[11px] font-mono text-zinc-500" }, "Badge Color:"),
                        TAG_COLOR_SCHEMES.map((scheme) => (React.createElement("button", { key: scheme.hex, type: "button", onClick: () => setTagColor(scheme.hex), title: scheme.label, className: `inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-medium rounded-md border transition-all ${tagColor === scheme.hex ? scheme.activeClasses : scheme.inactiveClasses}` },
                            React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${tagColor === scheme.hex ? 'bg-current' : scheme.dotClass}` }),
                            React.createElement("span", null, scheme.label.split(' ')[0])))))),
                React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-800" }, tags.map((tag) => {
                    const usageCount = assets.filter((a) => a.tags.includes(tag.name)).length;
                    const scheme = resolveTagColorScheme(tag.name, tags);
                    return (React.createElement("div", { key: tag.id, className: "p-3.5 bg-white dark:bg-zinc-950 space-y-2" },
                        React.createElement("div", { className: "flex items-center justify-between" },
                            React.createElement("div", { className: "flex items-center gap-2.5" },
                                React.createElement("span", { className: `inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-md border ${scheme.inactiveClasses}` },
                                    React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${scheme.dotClass}` }),
                                    React.createElement("span", null,
                                        "#",
                                        tag.name)),
                                React.createElement("span", { className: "text-xs font-mono text-zinc-500 tabular-nums" },
                                    usageCount,
                                    " plates")),
                            React.createElement("div", { className: "flex items-center gap-1" },
                                React.createElement("button", { type: "button", onClick: () => {
                                        setEditingTagId(tag.id);
                                        setEditTagName(tag.name);
                                    }, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Rename Tag" },
                                    React.createElement(Edit3, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => {
                                        setMergeSourceTagId(tag.id);
                                        setMergeTargetTagName(tags.find((t) => t.id !== tag.id)?.name || '');
                                    }, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Merge Tag into Another" },
                                    React.createElement(GitMerge, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => onDeleteTag(tag.id), className: "p-1.5 text-zinc-500 hover:text-rose-600", title: "Delete Tag" },
                                    React.createElement(Trash2, { className: "w-3.5 h-3.5" })))),
                        editingTagId === tag.id && (React.createElement("div", { className: "flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-900" },
                            React.createElement("input", { type: "text", value: editTagName, onChange: (e) => setEditTagName(e.target.value), className: "flex-1 px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700" }),
                            React.createElement("button", { type: "button", onClick: () => {
                                    if (editTagName.trim()) {
                                        onRenameTag(tag.id, editTagName.trim().toLowerCase());
                                        setEditingTagId(null);
                                    }
                                }, className: "px-3 py-1 text-xs rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save"),
                            React.createElement("button", { type: "button", onClick: () => setEditingTagId(null), className: "px-2 py-1 text-xs rounded-md border border-zinc-300 dark:border-zinc-700" }, "Cancel"))),
                        mergeSourceTagId === tag.id && (React.createElement("div", { className: "flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-900" },
                            React.createElement("span", { className: "text-xs font-mono text-zinc-500" }, "Merge into:"),
                            React.createElement("select", { value: mergeTargetTagName, onChange: (e) => setMergeTargetTagName(e.target.value), className: "flex-1 px-2 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700" }, tags
                                .filter((t) => t.id !== tag.id)
                                .map((t) => (React.createElement("option", { key: t.id, value: t.name },
                                "#",
                                t.name)))),
                            React.createElement("button", { type: "button", onClick: () => {
                                    if (mergeTargetTagName) {
                                        onMergeTag(tag.id, mergeTargetTagName);
                                        setMergeSourceTagId(null);
                                    }
                                }, className: "px-3 py-1 text-xs rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Merge"),
                            React.createElement("button", { type: "button", onClick: () => setMergeSourceTagId(null), className: "px-2 py-1 text-xs rounded-md border border-zinc-300 dark:border-zinc-700" }, "Cancel")))));
                }))))));
};
export const FavoritesView = ({ assets, galleries, rankings, onOpenAssetViewer, onOpenGallery, onOpenRanking, }) => {
    const [notesQuery, setNotesQuery] = useState('');
    const favAssets = useMemo(() => assets.filter((a) => (a.favorite || a.notes.trim().length > 0) &&
        (!notesQuery.trim() ||
            a.title.toLowerCase().includes(notesQuery.toLowerCase()) ||
            a.notes.toLowerCase().includes(notesQuery.toLowerCase()))), [assets, notesQuery]);
    const favGalleries = useMemo(() => galleries.filter((g) => (g.favorite || g.notes.trim().length > 0) &&
        (!notesQuery.trim() ||
            g.title.toLowerCase().includes(notesQuery.toLowerCase()) ||
            g.notes.toLowerCase().includes(notesQuery.toLowerCase()))), [galleries, notesQuery]);
    const favRankings = useMemo(() => rankings.filter((r) => (r.favorite || r.notes.trim().length > 0) &&
        (!notesQuery.trim() ||
            r.title.toLowerCase().includes(notesQuery.toLowerCase()) ||
            r.notes.toLowerCase().includes(notesQuery.toLowerCase()))), [rankings, notesQuery]);
    return (React.createElement("div", { className: "space-y-8" },
        React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
            React.createElement("div", null,
                React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Starred Items & Curatorial Annotations"),
                React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Favorites & Study Notes")),
            React.createElement("div", { className: "relative w-full sm:w-80" },
                React.createElement(Search, { className: "w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" }),
                React.createElement("input", { type: "text", value: notesQuery, onChange: (e) => setNotesQuery(e.target.value), placeholder: "Search personal notes & favorites...", className: "w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" }))),
        React.createElement("div", { className: "space-y-3" },
            React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                "Starred Galleries & Collection Notes (",
                favGalleries.length,
                ")"),
            React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" }, favGalleries.map((g) => (React.createElement("div", { key: g.id, onClick: () => onOpenGallery(g.id), className: "p-4 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1.5 transition-all" },
                React.createElement("div", { className: "flex items-center justify-between" },
                    React.createElement("span", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, g.title),
                    g.favorite && React.createElement(Heart, { className: "w-4 h-4 text-rose-500 fill-current" })),
                React.createElement("p", { className: "text-xs text-zinc-500" }, g.notes || g.description)))))),
        React.createElement("div", { className: "space-y-3" },
            React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                "Starred Rankings & Evaluation Notes (",
                favRankings.length,
                ")"),
            React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" }, favRankings.map((r) => (React.createElement("div", { key: r.id, onClick: () => onOpenRanking(r.id), className: "p-4 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer space-y-1.5 transition-all" },
                React.createElement("div", { className: "flex items-center justify-between" },
                    React.createElement("span", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, r.title),
                    r.favorite && React.createElement(Heart, { className: "w-4 h-4 text-rose-500 fill-current" })),
                React.createElement("p", { className: "text-xs text-zinc-500" }, r.notes || r.description),
                React.createElement("p", { className: "text-[11px] font-mono text-zinc-400" },
                    "Methodology: ",
                    r.methodology,
                    " \u00B7 ",
                    r.profiles.length,
                    " profiles")))))),
        React.createElement("div", { className: "space-y-3" },
            React.createElement("h2", { className: "font-serif text-2xl text-zinc-900 dark:text-zinc-100" },
                "Starred & Annotated Visual Plates (",
                favAssets.length,
                ")"),
            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" }, favAssets.map((a) => (React.createElement("div", { key: a.id, onClick: () => onOpenAssetViewer(a.id), className: "flex gap-3 p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 cursor-pointer transition-all" },
                React.createElement("div", { className: "w-20 h-16 shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-900 overflow-hidden" },
                    React.createElement(ResilientImage, { src: a.imageUrl, alt: a.title, className: "w-full h-full object-cover" })),
                React.createElement("div", { className: "min-w-0 flex-1" },
                    React.createElement("div", { className: "flex items-center justify-between gap-1" },
                        React.createElement("span", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate" }, a.title),
                        a.favorite && React.createElement(Heart, { className: "w-3.5 h-3.5 text-rose-500 fill-current shrink-0" })),
                    React.createElement("p", { className: "text-xs text-zinc-500 line-clamp-2 mt-1" }, a.notes || a.description)))))))));
};
