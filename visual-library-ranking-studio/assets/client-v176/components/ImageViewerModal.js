import React, { useMemo, useState } from '../wp-element-react.js';
import { Check, ChevronLeft, ChevronRight, Database, Copy, ExternalLink, Heart, Maximize2, Minimize2, Plus, Sparkles, Trash2, X, ZoomIn, ZoomOut, } from '../icons.js';
import { ResilientImage } from './ResilientImage.js';
import { findSimilarOrDuplicateAssets, requestAiAssetAnalysis, } from '../services/aiService.js';
import { calculateEntryScoreBreakdown } from '../services/rankingEngine.js';
export const ImageViewerModal = ({ asset, allAssets, galleries, galleryAssets, categories, tags, rankings, rankingEntries, criteria, aiEnabled, onClose, onSelectAsset, onUpdateAsset, onDeleteAsset, onToggleAssetInGallery, onAddSuggestedCriterion, }) => {
    const [zoomLevel, setZoomLevel] = useState(1);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [activeTab, setActiveTab] = useState('details');
    // Local editable drafts synced when asset changes
    const [editTitle, setEditTitle] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [newTagInput, setNewTagInput] = useState('');
    const [newCategorySelect, setNewCategorySelect] = useState('');
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [deleteFromMediaCheckbox, setDeleteFromMediaCheckbox] = useState(false);
    const [copiedField, setCopiedField] = useState(null);
    // Optional Gemini AI suggestion state with explicit approval controls
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState(null);
    const [aiSuggestions, setAiSuggestions] = useState(null);
    const [editableAiDesc, setEditableAiDesc] = useState('');
    React.useEffect(() => {
        if (asset) {
            setEditTitle(asset.title);
            setEditDescription(asset.description);
            setEditNotes(asset.notes);
            setZoomLevel(1);
            setConfirmDeleteOpen(false);
            setAiSuggestions(null);
            setAiError(null);
        }
    }, [asset?.id]);
    const currentIndex = useMemo(() => {
        if (!asset)
            return -1;
        return allAssets.findIndex((a) => a.id === asset.id);
    }, [asset, allAssets]);
    const prevAsset = currentIndex > 0 ? allAssets[currentIndex - 1] : null;
    const nextAsset = currentIndex !== -1 && currentIndex < allAssets.length - 1
        ? allAssets[currentIndex + 1]
        : null;
    const associatedGalleryIds = useMemo(() => {
        if (!asset)
            return new Set();
        return new Set(galleryAssets.filter((ga) => ga.assetId === asset.id).map((ga) => ga.galleryId));
    }, [asset, galleryAssets]);
    const associatedRankingsReport = useMemo(() => {
        if (!asset)
            return [];
        const results = [];
        for (const r of rankings) {
            for (const prof of r.profiles) {
                const entry = rankingEntries.find((e) => e.rankingId === r.id && e.profileId === prof.id && e.assetId === asset.id);
                if (entry) {
                    const profCriteria = criteria.filter((c) => prof.criteriaIds.includes(c.id));
                    const bd = calculateEntryScoreBreakdown(entry, profCriteria, prof.customWeights);
                    results.push({
                        rankingId: r.id,
                        rankingTitle: r.title,
                        methodology: r.methodology,
                        profileName: prof.name,
                        position: r.methodology === 'score_based' ? entry.calculatedPosition : entry.manualPosition,
                        score100: bd.normalizedTotalScore,
                        completionPercentage: bd.completionPercentage,
                    });
                }
            }
        }
        return results;
    }, [asset, rankings, rankingEntries, criteria]);
    const similarAssets = useMemo(() => {
        if (!asset)
            return [];
        return findSimilarOrDuplicateAssets(asset, allAssets);
    }, [asset, allAssets]);
    if (!asset)
        return null;
    const handleSaveTextMetadata = () => {
        onUpdateAsset({
            ...asset,
            title: editTitle.trim() || asset.originalFilename,
            description: editDescription.trim(),
            notes: editNotes.trim(),
            updatedAt: new Date().toISOString(),
        });
    };
    const handleToggleFavorite = () => {
        onUpdateAsset({
            ...asset,
            favorite: !asset.favorite,
            updatedAt: new Date().toISOString(),
        });
    };
    const handleAddTag = () => {
        const clean = newTagInput.trim().toLowerCase();
        if (!clean)
            return;
        if (!asset.tags.includes(clean)) {
            onUpdateAsset({
                ...asset,
                tags: [...asset.tags, clean],
                updatedAt: new Date().toISOString(),
            });
        }
        setNewTagInput('');
    };
    const handleRemoveTag = (tagToRemove) => {
        onUpdateAsset({
            ...asset,
            tags: asset.tags.filter((t) => t !== tagToRemove),
            updatedAt: new Date().toISOString(),
        });
    };
    const handleAddCategory = (catName) => {
        if (!catName)
            return;
        if (!asset.categories.includes(catName)) {
            onUpdateAsset({
                ...asset,
                categories: [...asset.categories, catName],
                updatedAt: new Date().toISOString(),
            });
        }
        setNewCategorySelect('');
    };
    const handleRemoveCategory = (catToRemove) => {
        onUpdateAsset({
            ...asset,
            categories: asset.categories.filter((c) => c !== catToRemove),
            updatedAt: new Date().toISOString(),
        });
    };
    const handleCopyText = async (label, value) => {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(value);
            }
            else {
                throw new Error('Clipboard API unavailable');
            }
        }
        catch {
            try {
                const ta = document.createElement('textarea');
                ta.value = value;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            catch {
                // ignore fallback copy errors
            }
        }
        setCopiedField(label);
        setTimeout(() => setCopiedField(null), 1800);
    };
    const handleRunAiAnalysis = async () => {
        setAiLoading(true);
        setAiError(null);
        try {
            const suggestions = await requestAiAssetAnalysis({
                asset,
                existingCategories: categories.map((c) => c.name),
                existingTags: tags.map((t) => t.name),
            });
            setAiSuggestions(suggestions);
            setEditableAiDesc(suggestions.suggestedDescription || '');
        }
        catch (err) {
            setAiError(err?.message || 'AI Assistant could not analyze this asset.');
        }
        finally {
            setAiLoading(false);
        }
    };
    const handleAcceptAiTag = (tag) => {
        const clean = tag.trim().toLowerCase();
        if (!asset.tags.includes(clean)) {
            onUpdateAsset({
                ...asset,
                tags: [...asset.tags, clean],
                updatedAt: new Date().toISOString(),
            });
        }
        if (aiSuggestions) {
            setAiSuggestions({
                ...aiSuggestions,
                suggestedTags: (aiSuggestions.suggestedTags || []).filter((t) => t !== tag),
            });
        }
    };
    const handleAcceptAiCategory = (cat) => {
        if (!asset.categories.includes(cat)) {
            onUpdateAsset({
                ...asset,
                categories: [...asset.categories, cat],
                updatedAt: new Date().toISOString(),
            });
        }
        if (aiSuggestions) {
            setAiSuggestions({
                ...aiSuggestions,
                suggestedCategories: (aiSuggestions.suggestedCategories || []).filter((c) => c !== cat),
            });
        }
    };
    const handleAcceptAiDescription = () => {
        if (!editableAiDesc.trim())
            return;
        setEditDescription(editableAiDesc.trim());
        onUpdateAsset({
            ...asset,
            description: editableAiDesc.trim(),
            updatedAt: new Date().toISOString(),
        });
        if (aiSuggestions) {
            setAiSuggestions({ ...aiSuggestions, suggestedDescription: undefined });
        }
    };
    const handleAcceptAiPaletteAndCharacteristics = () => {
        if (!aiSuggestions)
            return;
        onUpdateAsset({
            ...asset,
            dominantColors: aiSuggestions.dominantColors || asset.dominantColors,
            visualCharacteristics: aiSuggestions.visualCharacteristics || asset.visualCharacteristics,
            updatedAt: new Date().toISOString(),
        });
        setAiSuggestions({
            ...aiSuggestions,
            dominantColors: undefined,
            visualCharacteristics: undefined,
        });
    };
    const formatBytes = (bytes) => {
        if (!bytes)
            return '0 KB';
        if (bytes < 1024 * 1024)
            return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };
    return (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-2 sm:p-4", role: "dialog", "aria-modal": "true", "aria-label": `Image Detail Viewer: ${asset.title}` },
        React.createElement("div", { className: `relative flex flex-col lg:flex-row w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden transition-all ${isFullscreen ? 'h-screen max-w-none' : 'max-w-7xl h-[92vh]'}` },
            React.createElement("div", { className: "relative flex-1 flex flex-col bg-zinc-950 text-zinc-100 min-h-[340px] overflow-hidden" },
                React.createElement("div", { className: "flex items-center justify-between px-4 py-3 border-b border-zinc-800/80 bg-zinc-950/90 z-10" },
                    React.createElement("div", { className: "flex items-center gap-3 min-w-0" },
                        React.createElement("span", { className: "font-mono text-xs text-zinc-400 tabular-nums" },
                            currentIndex + 1,
                            " / ",
                            allAssets.length),
                        React.createElement("h2", { className: "text-sm font-medium text-zinc-100 truncate" }, asset.title)),
                    React.createElement("div", { className: "flex items-center gap-1.5" },
                        React.createElement("button", { type: "button", onClick: () => setZoomLevel((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1)), className: "px-2.5 py-1.5 text-xs font-mono text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 transition-colors flex items-center gap-1.5", title: "Cycle Zoom Level" },
                            zoomLevel > 1 ? React.createElement(ZoomOut, { className: "w-3.5 h-3.5" }) : React.createElement(ZoomIn, { className: "w-3.5 h-3.5" }),
                            React.createElement("span", { className: "tabular-nums" },
                                Math.round(zoomLevel * 100),
                                "%")),
                        React.createElement("button", { type: "button", onClick: handleToggleFavorite, className: `p-1.5 border transition-colors ${asset.favorite
                                ? 'bg-rose-950/60 border-rose-700 text-rose-400'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'}`, title: asset.favorite ? 'Remove from Favorites' : 'Mark as Favorite' },
                            React.createElement(Heart, { className: `w-4 h-4 ${asset.favorite ? 'fill-current' : ''}` })),
                        React.createElement("button", { type: "button", onClick: () => setIsFullscreen((f) => !f), className: "p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors", title: isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen' }, isFullscreen ? (React.createElement(Minimize2, { className: "w-4 h-4" })) : (React.createElement(Maximize2, { className: "w-4 h-4" }))),
                        React.createElement("button", { type: "button", onClick: onClose, className: "p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors lg:hidden", "aria-label": "Close Viewer" },
                            React.createElement(X, { className: "w-4 h-4" })))),
                React.createElement("div", { className: "relative flex-1 flex items-center justify-center overflow-auto p-6 select-none" },
                    prevAsset && (React.createElement("button", { type: "button", onClick: () => onSelectAsset(prevAsset.id), className: "vlrs-image-nav-arrow absolute left-4 top-1/2 -translate-y-1/2 z-20 p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-colors", "aria-label": "Previous Image" },
                        React.createElement(ChevronLeft, { className: "w-4 h-4" }))),
                    React.createElement("div", { className: "transition-transform duration-200 ease-out flex items-center justify-center", style: {
                            transform: `scale(${zoomLevel})`,
                            transformOrigin: 'center center',
                        } },
                        React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, title: asset.title, className: "max-h-[72vh] w-auto object-contain shadow-2xl border border-zinc-800/80" })),
                    nextAsset && (React.createElement("button", { type: "button", onClick: () => onSelectAsset(nextAsset.id), className: "vlrs-image-nav-arrow absolute right-4 top-1/2 -translate-y-1/2 z-20 p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-colors", "aria-label": "Next Image" },
                        React.createElement(ChevronRight, { className: "w-4 h-4" })))),
                React.createElement("div", { className: "px-4 py-2.5 border-t border-zinc-800/80 bg-zinc-950/95 text-xs text-zinc-400 font-mono flex flex-wrap items-center justify-between gap-2" },
                    React.createElement("div", { className: "truncate" },
                        React.createElement("span", null, asset.originalFilename),
                        React.createElement("span", { className: "mx-2 text-zinc-600" }, "\u00B7"),
                        React.createElement("span", { className: "tabular-nums" },
                            asset.width,
                            " \u00D7 ",
                            asset.height,
                            " px"),
                        React.createElement("span", { className: "mx-2 text-zinc-600" }, "\u00B7"),
                        React.createElement("span", { className: "tabular-nums" }, formatBytes(asset.fileSize)),
                        React.createElement("span", { className: "mx-2 text-zinc-600" }, "\u00B7"),
                        React.createElement("span", null, asset.fileType)),
                    React.createElement("div", { className: "text-zinc-500" },
                        "UUID: ",
                        React.createElement("span", { className: "text-zinc-300" }, asset.id)))),
            React.createElement("div", { className: `w-full lg:w-[460px] flex flex-col bg-white dark:bg-zinc-950 border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 ${isFullscreen ? 'hidden lg:flex' : 'flex'}` },
                React.createElement("div", { className: "flex items-center justify-between px-5 pt-4 pb-3 border-b border-zinc-200 dark:border-zinc-800" },
                    React.createElement("div", { className: "flex items-center gap-4 text-xs font-medium tracking-wide uppercase" },
                        React.createElement("button", { type: "button", onClick: () => setActiveTab('details'), className: `pb-1.5 border-b-2 transition-colors ${activeTab === 'details'
                                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` }, "Metadata"),
                        React.createElement("button", { type: "button", onClick: () => setActiveTab('media'), className: `pb-1.5 border-b-2 transition-colors ${activeTab === 'media'
                                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` }, "Source & Media"),
                        React.createElement("button", { type: "button", onClick: () => setActiveTab('associations'), className: `pb-1.5 border-b-2 transition-colors ${activeTab === 'associations'
                                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` }, "Links & Ranks"),
                        aiEnabled && (React.createElement("button", { type: "button", onClick: () => setActiveTab('ai'), className: `pb-1.5 border-b-2 transition-colors flex items-center gap-1 ${activeTab === 'ai'
                                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` },
                            React.createElement(Sparkles, { className: "w-3.5 h-3.5" }),
                            "AI Assist"))),
                    React.createElement("button", { type: "button", onClick: onClose, className: "hidden lg:inline-flex p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors", "aria-label": "Close Inspector" },
                        React.createElement(X, { className: "w-4 h-4" }))),
                React.createElement("div", { className: "flex-1 overflow-y-auto p-5 space-y-5 text-sm" },
                    activeTab === 'details' && (React.createElement(React.Fragment, null,
                        React.createElement("div", { className: "space-y-3" },
                            React.createElement("div", null,
                                React.createElement("label", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Custom Title"),
                                React.createElement("input", { type: "text", value: editTitle, onChange: (e) => setEditTitle(e.target.value), onBlur: handleSaveTextMetadata, className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-300" })),
                            React.createElement("div", null,
                                React.createElement("label", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Editorial Description"),
                                React.createElement("textarea", { rows: 3, value: editDescription, onChange: (e) => setEditDescription(e.target.value), onBlur: handleSaveTextMetadata, placeholder: "Add curatorial description, technical parameters, or lighting notes...", className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-300" })),
                            React.createElement("div", null,
                                React.createElement("label", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Personal Study Notes"),
                                React.createElement("textarea", { rows: 2, value: editNotes, onChange: (e) => setEditNotes(e.target.value), onBlur: handleSaveTextMetadata, placeholder: "Private workspace annotations...", className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-300" }))),
                        React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                            React.createElement("label", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-2" }, "Assigned Categories"),
                            React.createElement("div", { className: "flex flex-wrap items-center gap-2 mb-2" }, asset.categories.length === 0 ? (React.createElement("span", { className: "text-xs text-zinc-400" }, "Uncategorized")) : (asset.categories.map((cat) => (React.createElement("span", { key: cat, className: "inline-flex items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 border-b border-zinc-300 dark:border-zinc-700 pb-0.5" },
                                cat,
                                React.createElement("button", { type: "button", onClick: () => handleRemoveCategory(cat), className: "text-zinc-400 hover:text-rose-600", title: `Remove ${cat}` }, "\u00D7")))))),
                            React.createElement("div", { className: "flex gap-2" },
                                React.createElement("select", { value: newCategorySelect, onChange: (e) => handleAddCategory(e.target.value), className: "flex-1 px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                                    React.createElement("option", { value: "" }, "+ Assign category..."),
                                    categories
                                        .filter((c) => !c.archived && !asset.categories.includes(c.name))
                                        .map((c) => (React.createElement("option", { key: c.id, value: c.name }, c.name)))))),
                        React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                            React.createElement("label", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-2" }, "Taxonomy Tags"),
                            React.createElement("div", { className: "flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-2.5" }, asset.tags.length === 0 ? (React.createElement("span", { className: "text-xs text-zinc-400" }, "No tags assigned")) : (asset.tags.map((tag) => (React.createElement("span", { key: tag, className: "inline-flex items-center gap-1 text-xs font-mono text-zinc-700 dark:text-zinc-300" },
                                "#",
                                tag,
                                React.createElement("button", { type: "button", onClick: () => handleRemoveTag(tag), className: "text-zinc-400 hover:text-rose-600", title: `Remove #${tag}` }, "\u00D7")))))),
                            React.createElement("div", { className: "flex gap-2" },
                                React.createElement("input", { type: "text", value: newTagInput, onChange: (e) => setNewTagInput(e.target.value), onKeyDown: (e) => e.key === 'Enter' && handleAddTag(), placeholder: "Add tag (e.g. brutalism)...", className: "flex-1 px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" }),
                                React.createElement("button", { type: "button", onClick: handleAddTag, className: "px-3 py-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90" }, "Add"))),
                        ((asset.dominantColors && asset.dominantColors.length > 0) ||
                            (asset.visualCharacteristics && asset.visualCharacteristics.length > 0)) && (React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2" },
                            asset.dominantColors && asset.dominantColors.length > 0 && (React.createElement("div", null,
                                React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1.5" }, "Dominant Palette"),
                                React.createElement("div", { className: "flex flex-wrap gap-3" }, asset.dominantColors.map((col, idx) => (React.createElement("div", { key: idx, className: "flex items-center gap-1.5 text-xs font-mono" },
                                    React.createElement("span", { className: "w-3.5 h-3.5 border border-zinc-300 dark:border-zinc-700 inline-block", style: { backgroundColor: col.hex } }),
                                    React.createElement("span", { className: "text-zinc-700 dark:text-zinc-300" }, col.name))))))),
                            asset.visualCharacteristics && asset.visualCharacteristics.length > 0 && (React.createElement("div", null,
                                React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Visual Characteristics"),
                                React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400" }, asset.visualCharacteristics.join(' · ')))))),
                        React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs font-mono text-zinc-500" },
                            React.createElement("div", { className: "flex justify-between" },
                                React.createElement("span", null, "Import Method:"),
                                React.createElement("span", { className: "text-zinc-800 dark:text-zinc-200" }, asset.importMethod)),
                            React.createElement("div", { className: "flex justify-between" },
                                React.createElement("span", null, "Imported Date:"),
                                React.createElement("span", { className: "text-zinc-800 dark:text-zinc-200 tabular-nums" }, new Date(asset.uploadDate).toLocaleDateString())),
                            React.createElement("div", { className: "flex justify-between items-center" },
                                React.createElement("span", null, "Content Hash:"),
                                React.createElement("span", { className: "text-zinc-800 dark:text-zinc-200 truncate max-w-[200px]" }, asset.contentHash))),
                        React.createElement("div", { className: "pt-4 border-t border-zinc-200 dark:border-zinc-800" }, !confirmDeleteOpen ? (React.createElement("button", { type: "button", onClick: () => setConfirmDeleteOpen(true), className: "w-full py-2 px-3 text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center gap-1.5 transition-colors" },
                            React.createElement(Trash2, { className: "w-3.5 h-3.5" }),
                            "Delete Asset from Library")) : (React.createElement("div", { className: "p-3 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 space-y-2.5" },
                            React.createElement("p", { className: "text-xs font-medium text-rose-900 dark:text-rose-200" },
                                "Remove \"",
                                asset.title,
                                "\" from the central library and all associated galleries and rankings?"),
                            asset.attachmentId && (React.createElement("label", { className: "flex items-center gap-2 text-xs text-rose-800 dark:text-rose-300" },
                                React.createElement("input", { type: "checkbox", checked: deleteFromMediaCheckbox, onChange: (e) => setDeleteFromMediaCheckbox(e.target.checked) }),
                                "Also delete the WordPress Media Library attachment (",
                                asset.attachmentId,
                                ")")),
                            React.createElement("div", { className: "flex gap-2" },
                                React.createElement("button", { type: "button", onClick: () => onDeleteAsset(asset.id, deleteFromMediaCheckbox), className: "flex-1 py-1.5 text-xs font-medium bg-rose-600 text-white hover:bg-rose-700" }, "Confirm Delete"),
                                React.createElement("button", { type: "button", onClick: () => setConfirmDeleteOpen(false), className: "flex-1 py-1.5 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300" }, "Cancel"))))))),
                    activeTab === 'media' && (React.createElement("div", { className: "space-y-4" },
                        React.createElement("div", null,
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Original Image Source URL"),
                            asset.originalImageUrl ? (React.createElement("div", { className: "flex items-center gap-2 p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("a", { href: asset.originalImageUrl, target: "_blank", rel: "noopener noreferrer", className: "flex-1 text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline truncate" }, asset.originalImageUrl),
                                React.createElement("button", { type: "button", onClick: () => handleCopyText('imageUrl', asset.originalImageUrl), className: "p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Copy URL" }, copiedField === 'imageUrl' ? (React.createElement(Check, { className: "w-3.5 h-3.5 text-emerald-600" })) : (React.createElement(Copy, { className: "w-3.5 h-3.5" }))),
                                React.createElement("a", { href: asset.originalImageUrl, target: "_blank", rel: "noopener noreferrer", className: "p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Open in new tab" },
                                    React.createElement(ExternalLink, { className: "w-3.5 h-3.5" })))) : (React.createElement("p", { className: "text-xs text-zinc-400 italic" }, "Direct device upload (no external image URL)"))),
                        React.createElement("div", null,
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Original Source Webpage URL"),
                            asset.originalWebpageUrl ? (React.createElement("div", { className: "flex items-center gap-2 p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("a", { href: asset.originalWebpageUrl, target: "_blank", rel: "noopener noreferrer", className: "flex-1 text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline truncate" }, asset.originalWebpageUrl),
                                React.createElement("button", { type: "button", onClick: () => handleCopyText('webpageUrl', asset.originalWebpageUrl), className: "p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Copy Webpage URL" }, copiedField === 'webpageUrl' ? (React.createElement(Check, { className: "w-3.5 h-3.5 text-emerald-600" })) : (React.createElement(Copy, { className: "w-3.5 h-3.5" }))),
                                React.createElement("a", { href: asset.originalWebpageUrl, target: "_blank", rel: "noopener noreferrer", className: "p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Open Webpage" },
                                    React.createElement(ExternalLink, { className: "w-3.5 h-3.5" })))) : (React.createElement("p", { className: "text-xs text-zinc-400 italic" }, "No external webpage URL recorded"))),
                        React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3" },
                            React.createElement("div", { className: "flex items-center justify-between" },
                                React.createElement("span", { className: "text-xs font-mono uppercase tracking-wider text-zinc-500 flex items-center gap-1.5" },
                                    React.createElement(Database, { className: "w-3.5 h-3.5" }),
                                    "WordPress Media Library Record"),
                                React.createElement("span", { className: "text-xs font-mono text-zinc-600 dark:text-zinc-400" }, asset.attachmentId ? 'Attached' : 'External / bookmark')),
                            React.createElement("div", { className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs font-mono" },
                                React.createElement("div", { className: "flex justify-between" },
                                    React.createElement("span", { className: "text-zinc-500" }, "WordPress Attachment ID:"),
                                    React.createElement("span", { className: "text-zinc-900 dark:text-zinc-100" }, asset.attachmentId || 'No local attachment')),
                                React.createElement("div", { className: "flex justify-between" },
                                    React.createElement("span", { className: "text-zinc-500" }, "Asset UUID:"),
                                    React.createElement("span", { className: "text-zinc-900 dark:text-zinc-100" }, asset.id || asset.id)),
                                React.createElement("div", { className: "flex justify-between" },
                                    React.createElement("span", { className: "text-zinc-500" }, "Import method:"),
                                    React.createElement("span", { className: "text-zinc-900 dark:text-zinc-100" }, asset.importMethod || asset.importMethod))),
                            React.createElement("div", null,
                                React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1" }, "Media Source Metadata"),
                                React.createElement("pre", { className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed" }, [
                                    `Original Source URL: ${asset.originalImageUrl || 'Direct Upload'}`,
                                    `Original Webpage URL: ${asset.originalWebpageUrl || 'N/A'}`,
                                    `Imported Date: ${asset.uploadDate.slice(0, 10)}`,
                                    `Asset ID: ${asset.id}`,
                                    `Import Method: ${asset.importMethod}`,
                                ].join('\n')))))),
                    activeTab === 'associations' && (React.createElement("div", { className: "space-y-5" },
                        React.createElement("div", null,
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-2" }, "Gallery Memberships (Zero-Duplication Reuse)"),
                            React.createElement("div", { className: "space-y-1.5" }, galleries.map((gal) => {
                                const isMember = associatedGalleryIds.has(gal.id);
                                return (React.createElement("div", { key: gal.id, className: "flex items-center justify-between p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                    React.createElement("div", { className: "min-w-0" },
                                        React.createElement("p", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate" }, gal.title),
                                        React.createElement("p", { className: "text-[11px] text-zinc-500 font-mono" },
                                            gal.category,
                                            " \u00B7 ",
                                            gal.layout)),
                                    React.createElement("button", { type: "button", onClick: () => onToggleAssetInGallery(gal.id, asset.id), className: `px-2.5 py-1 text-xs font-medium border transition-colors ${isMember
                                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                                            : 'bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:border-zinc-900'}` }, isMember ? 'Included' : '+ Include')));
                            }))),
                        React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-2" },
                                "Rankings & Profile Evaluations (",
                                associatedRankingsReport.length,
                                ")"),
                            associatedRankingsReport.length === 0 ? (React.createElement("p", { className: "text-xs text-zinc-400" }, "This asset is not currently evaluated in any ranking profiles.")) : (React.createElement("div", { className: "space-y-2" }, associatedRankingsReport.map((rep, idx) => (React.createElement("div", { key: `${rep.rankingId}_${idx}`, className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between" },
                                React.createElement("div", null,
                                    React.createElement("p", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100" }, rep.rankingTitle),
                                    React.createElement("p", { className: "text-[11px] text-zinc-500 font-mono" },
                                        "Profile: ",
                                        rep.profileName,
                                        " \u00B7 ",
                                        rep.methodology,
                                        " \u00B7 ",
                                        rep.completionPercentage,
                                        "% scored")),
                                React.createElement("div", { className: "text-right font-mono" },
                                    React.createElement("span", { className: "block text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums" },
                                        "#",
                                        rep.position),
                                    React.createElement("span", { className: "text-[11px] text-zinc-500 tabular-nums" }, rep.score100 !== null ? `${rep.score100} / 100` : 'Manual')))))))),
                        React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500 mb-2" },
                                "Duplicate & Related Asset Detector (",
                                similarAssets.length,
                                ")"),
                            similarAssets.length === 0 ? (React.createElement("p", { className: "text-xs text-zinc-400" }, "No duplicate content hashes or closely overlapping plates detected.")) : (React.createElement("div", { className: "space-y-2" }, similarAssets.map(({ asset: sim, matchType, similarityScore }) => (React.createElement("button", { key: sim.id, type: "button", onClick: () => onSelectAsset(sim.id), className: "w-full text-left p-2.5 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between transition-colors" },
                                React.createElement("div", { className: "min-w-0 pr-2" },
                                    React.createElement("p", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate" }, sim.title),
                                    React.createElement("p", { className: "text-[11px] font-mono text-zinc-500" }, matchType === 'exact_hash'
                                        ? 'Exact SHA-256 Content Match'
                                        : matchType === 'same_source_url'
                                            ? 'Identical Source URL'
                                            : 'Shared Taxonomy Overlap')),
                                React.createElement("span", { className: "text-xs font-mono font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums" },
                                    similarityScore,
                                    "%"))))))))),
                    activeTab === 'ai' && aiEnabled && (React.createElement("div", { className: "space-y-4" },
                        React.createElement("div", { className: "p-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                            React.createElement("div", { className: "flex items-center justify-between" },
                                React.createElement("span", { className: "text-xs font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5" },
                                    React.createElement(Sparkles, { className: "w-3.5 h-3.5" }),
                                    "Optional Gemini Curatorial Assistant")),
                            React.createElement("p", { className: "text-xs text-zinc-500 leading-relaxed" }, "Generates optional suggestions for tags, categories, description, color palette, and evaluation criteria. Nothing is applied without your explicit approval."),
                            React.createElement("button", { type: "button", onClick: handleRunAiAnalysis, disabled: aiLoading, className: "w-full py-2 px-3 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50" }, aiLoading ? 'Analyzing Visual Plate...' : 'Generate Curatorial Suggestions'),
                            aiError && React.createElement("p", { className: "text-xs text-rose-600" }, aiError)),
                        aiSuggestions && (React.createElement("div", { className: "space-y-4" },
                            aiSuggestions.suggestedDescription && (React.createElement("div", { className: "p-3 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                                React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Suggested Description (Editable before accepting)"),
                                React.createElement("textarea", { rows: 3, value: editableAiDesc, onChange: (e) => setEditableAiDesc(e.target.value), className: "w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }),
                                React.createElement("div", { className: "flex gap-2" },
                                    React.createElement("button", { type: "button", onClick: handleAcceptAiDescription, className: "px-3 py-1 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Accept Description"),
                                    React.createElement("button", { type: "button", onClick: () => setAiSuggestions({
                                            ...aiSuggestions,
                                            suggestedDescription: undefined,
                                        }), className: "px-3 py-1 text-xs text-zinc-600 dark:text-zinc-400 border border-zinc-300 dark:border-zinc-700" }, "Reject")))),
                            aiSuggestions.suggestedCategories &&
                                aiSuggestions.suggestedCategories.length > 0 && (React.createElement("div", { className: "p-3 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                                React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Suggested Categories"),
                                React.createElement("div", { className: "space-y-1.5" }, aiSuggestions.suggestedCategories.map((cat) => (React.createElement("div", { key: cat, className: "flex items-center justify-between text-xs py-1 border-b border-zinc-100 dark:border-zinc-900" },
                                    React.createElement("span", null, cat),
                                    React.createElement("div", { className: "flex gap-1.5" },
                                        React.createElement("button", { type: "button", onClick: () => handleAcceptAiCategory(cat), className: "px-2 py-0.5 text-[11px] bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Accept"),
                                        React.createElement("button", { type: "button", onClick: () => setAiSuggestions({
                                                ...aiSuggestions,
                                                suggestedCategories: (aiSuggestions.suggestedCategories || []).filter((c) => c !== cat),
                                            }), className: "px-2 py-0.5 text-[11px] border border-zinc-300 dark:border-zinc-700" }, "Reject")))))))),
                            aiSuggestions.suggestedTags && aiSuggestions.suggestedTags.length > 0 && (React.createElement("div", { className: "p-3 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                                React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Suggested Tags"),
                                React.createElement("div", { className: "flex flex-wrap gap-2" }, aiSuggestions.suggestedTags.map((tag) => (React.createElement("div", { key: tag, className: "inline-flex items-center gap-1.5 text-xs font-mono p-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                    React.createElement("span", null,
                                        "#",
                                        tag),
                                    React.createElement("button", { type: "button", onClick: () => handleAcceptAiTag(tag), className: "text-emerald-600 hover:underline font-sans text-[11px]" }, "Accept"),
                                    React.createElement("button", { type: "button", onClick: () => setAiSuggestions({
                                            ...aiSuggestions,
                                            suggestedTags: (aiSuggestions.suggestedTags || []).filter((t) => t !== tag),
                                        }), className: "text-zinc-400 hover:text-rose-600 font-sans text-[11px]" }, "\u00D7"))))))),
                            ((aiSuggestions.dominantColors && aiSuggestions.dominantColors.length > 0) ||
                                (aiSuggestions.visualCharacteristics &&
                                    aiSuggestions.visualCharacteristics.length > 0)) && (React.createElement("div", { className: "p-3 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                                React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Detected Palette & Visual Characteristics"),
                                aiSuggestions.dominantColors && (React.createElement("div", { className: "flex flex-wrap gap-2" }, aiSuggestions.dominantColors.map((c, i) => (React.createElement("span", { key: i, className: "inline-flex items-center gap-1 text-xs font-mono" },
                                    React.createElement("span", { className: "w-3 h-3 inline-block border border-zinc-400", style: { backgroundColor: c.hex } }),
                                    c.name,
                                    " (",
                                    c.hex,
                                    ")"))))),
                                aiSuggestions.visualCharacteristics && (React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400" }, aiSuggestions.visualCharacteristics.join(' · '))),
                                React.createElement("div", { className: "flex gap-2 pt-1" },
                                    React.createElement("button", { type: "button", onClick: handleAcceptAiPaletteAndCharacteristics, className: "px-3 py-1 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Accept Palette & Traits"),
                                    React.createElement("button", { type: "button", onClick: () => setAiSuggestions({
                                            ...aiSuggestions,
                                            dominantColors: undefined,
                                            visualCharacteristics: undefined,
                                        }), className: "px-3 py-1 text-xs border border-zinc-300 dark:border-zinc-700" }, "Reject")))),
                            aiSuggestions.suggestedCriteria &&
                                aiSuggestions.suggestedCriteria.length > 0 && (React.createElement("div", { className: "p-3 border border-zinc-200 dark:border-zinc-800 space-y-2" },
                                React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Suggested Evaluation Criteria"),
                                React.createElement("div", { className: "space-y-2" }, aiSuggestions.suggestedCriteria.map((sc, idx) => (React.createElement("div", { key: idx, className: "p-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1" },
                                    React.createElement("div", { className: "flex items-center justify-between" },
                                        React.createElement("span", { className: "text-xs font-medium" }, sc.name),
                                        React.createElement("span", { className: "text-[11px] font-mono text-zinc-500" },
                                            "1\u2013",
                                            sc.scaleMax,
                                            " \u00B7 Weight ",
                                            sc.weight,
                                            "x")),
                                    React.createElement("p", { className: "text-[11px] text-zinc-500" }, sc.guidance),
                                    React.createElement("div", { className: "flex gap-2 pt-1" },
                                        React.createElement("button", { type: "button", onClick: () => {
                                                onAddSuggestedCriterion(sc);
                                                setAiSuggestions({
                                                    ...aiSuggestions,
                                                    suggestedCriteria: (aiSuggestions.suggestedCriteria || []).filter((_, i) => i !== idx),
                                                });
                                            }, className: "px-2.5 py-1 text-[11px] font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center gap-1" },
                                            React.createElement(Plus, { className: "w-3 h-3" }),
                                            " Add to Criteria Studio"),
                                        React.createElement("button", { type: "button", onClick: () => setAiSuggestions({
                                                ...aiSuggestions,
                                                suggestedCriteria: (aiSuggestions.suggestedCriteria || []).filter((_, i) => i !== idx),
                                            }), className: "px-2 py-1 text-[11px] border border-zinc-300 dark:border-zinc-700" }, "Reject")))))))))))))))));
};
