import React, { useEffect, useMemo, useState } from '../wp-element-react.js';
import { Archive, ArrowLeft, ChevronLeft, ChevronRight, Copy, Download, Edit3, Eye, FolderPlus, Heart, Image as ImageIcon, Layers, Maximize2, Minimize2, Palette, Pause, Play, Plus, Search, Sliders, Trash2, Upload, } from '../icons.js';
import { ResilientImage } from './ResilientImage.js';
export const DEFAULT_GALLERY_CARD_DISPLAY = {
    imageFit: 'cover',
    aspectRatio: '4:3',
    cardSize: 'lg',
    customHeightPx: 0,
    gridGap: 'normal',
    fitBackdrop: 'neutral',
    showTitle: true,
    showDescription: false,
    showNotes: false,
    showOrderIndex: true,
    showDimensions: true,
    showFileSize: false,
    showCategory: true,
    showTags: false,
    showImportMethod: false,
    showDate: false,
    showFavoriteBadge: true,
    showActionButtons: true,
};
const DEFAULT_DIRECTORY_DISPLAY = {
    directoryLayout: 'grid',
    cardStyleMode: 'standard',
    inCardCarouselEnabled: true,
    carouselAutoPlay: false,
    carouselSpeedMs: 3500,
    overlayTextColor: '#FAF8F5',
    overlayGradientColor: '#09090B',
    overlayOpacity: 74,
    imageFit: 'cover',
    aspectRatio: '16:10',
    cardSize: 'lg',
    customHeightPx: 0,
    gridGap: 'normal',
    showTitle: true,
    showFavoriteBadge: true,
    showDescription: true,
    showPlateCount: true,
    showCategory: true,
    showTags: true,
    showLayoutMode: true,
    showUpdatedDate: false,
    showActionFooter: true,
};
export const CAROUSEL_SPEED_PRESETS = [
    { label: '1.5s Fast', ms: 1500 },
    { label: '3.5s Standard', ms: 3500 },
    { label: '5.0s Editorial', ms: 5000 },
    { label: '8.0s Slow', ms: 8000 },
];
export const OVERLAY_COLOR_PRESETS = [
    {
        id: 'obsidian',
        label: 'Obsidian & Ivory',
        textColor: '#FAF8F5',
        overlayColor: '#09090B',
        opacity: 74,
    },
    {
        id: 'espresso',
        label: 'Espresso & Cream',
        textColor: '#FEF3C7',
        overlayColor: '#27170A',
        opacity: 78,
    },
    {
        id: 'cobalt',
        label: 'Cobalt Blueprint',
        textColor: '#EFF6FF',
        overlayColor: '#0F172A',
        opacity: 78,
    },
    {
        id: 'forest',
        label: 'Forest Archive',
        textColor: '#ECFDF5',
        overlayColor: '#062419',
        opacity: 76,
    },
    {
        id: 'crimson',
        label: 'Crimson Salon',
        textColor: '#FFF1F2',
        overlayColor: '#3B0712',
        opacity: 76,
    },
    {
        id: 'alabaster',
        label: 'Alabaster & Ink',
        textColor: '#18181B',
        overlayColor: '#FAF8F5',
        opacity: 86,
    },
];
function hexToRgba(hex, alphaPercent) {
    const clean = (hex || '#09090B').replace('#', '').trim();
    const full = clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const a = Math.max(0, Math.min(1, alphaPercent / 100));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}
const DIRECTORY_DISPLAY_STORAGE_KEY = 'vlrs_directory_card_display_v2';
export const GalleriesView = ({ galleries, assets, galleryAssets, categories, selectedGalleryId, onSelectGallery, onOpenAssetViewer, onOpenImportForGallery, onCreateGallery, onUpdateGallery, onDuplicateGallery, onDeleteGallery, onToggleAssetInGallery, onReorderGalleryAssets, onExportSingleGallery, }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [moodboardZoom, setMoodboardZoom] = useState(1);
    const [moodboardGrid, setMoodboardGrid] = useState(true);
    const [moodboardSnap, setMoodboardSnap] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [showArchived, setShowArchived] = useState(false);
    // Expandable Display & Card Front Data drawers
    const [isDetailDisplayPanelOpen, setIsDetailDisplayPanelOpen] = useState(false);
    const [isDirectoryDisplayPanelOpen, setIsDirectoryDisplayPanelOpen] = useState(false);
    // Persisted Directory Card Display Options
    const [dirDisplay, setDirDisplay] = useState(() => {
        try {
            const raw = localStorage.getItem(DIRECTORY_DISPLAY_STORAGE_KEY);
            if (raw) {
                return { ...DEFAULT_DIRECTORY_DISPLAY, ...JSON.parse(raw) };
            }
        }
        catch {
            // ignore
        }
        return DEFAULT_DIRECTORY_DISPLAY;
    });
    useEffect(() => {
        try {
            localStorage.setItem(DIRECTORY_DISPLAY_STORAGE_KEY, JSON.stringify(dirDisplay));
        }
        catch {
            // ignore
        }
    }, [dirDisplay]);
    // Create Gallery modal state
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [newCategory, setNewCategory] = useState('Architectural Editorial');
    const [newTagsText, setNewTagsText] = useState('');
    const [newCoverId, setNewCoverId] = useState('');
    const [newLayout, setNewLayout] = useState('masonry');
    // Detail sub-modals
    const [isEditMetaOpen, setIsEditMetaOpen] = useState(false);
    const [isCoverEditorOpen, setIsCoverEditorOpen] = useState(false);
    const [isLibraryPickerOpen, setIsLibraryPickerOpen] = useState(false);
    const [confirmDeleteGalleryId, setConfirmDeleteGalleryId] = useState(null);
    // Detail edit drafts
    const [editTitle, setEditTitle] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [editCategory, setEditCategory] = useState('');
    const [editTagsText, setEditTagsText] = useState('');
    const [editNotes, setEditNotes] = useState('');
    // Cover focal point drafts
    const [draftCoverId, setDraftCoverId] = useState('');
    const [focalX, setFocalX] = useState(50);
    const [focalY, setFocalY] = useState(50);
    const [focalZoom, setFocalZoom] = useState(1);
    // Directory Carousel & In-Card Slider state
    const [directoryCarouselIndex, setDirectoryCarouselIndex] = useState(0);
    const [cardSlideIndices, setCardSlideIndices] = useState({});
    // Quick Peek Modal state
    const [quickPeekGalleryId, setQuickPeekGalleryId] = useState(null);
    const [quickPeekSlideIndex, setQuickPeekSlideIndex] = useState(0);
    const [quickPeekAutoPlay, setQuickPeekAutoPlay] = useState(false);
    const [quickPeekShowOverlay, setQuickPeekShowOverlay] = useState(true);
    const [quickPeekImageFit, setQuickPeekImageFit] = useState('cover');
    // Per-Gallery Front Card Style & Custom Overlay Color Modal state
    const [styleModalGalleryId, setStyleModalGalleryId] = useState(null);
    const [draftFrontStyle, setDraftFrontStyle] = useState({
        cardMode: 'inherit',
        useCustomColors: false,
        textColor: '#FAF8F5',
        overlayColor: '#09090B',
        overlayOpacity: 74,
        enableInCardCarousel: 'inherit',
    });
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const handlePrintGalleryContactSheet = () => {
        if (!activeGallery) return;
        const popup = window.open('about:blank', '_blank');
        if (!popup) {
            window.alert('Your browser blocked the contact-sheet window. Allow pop-ups for this WordPress site and try again.');
            return;
        }
        popup.opener = null;
        const cards = activeGalleryAssets.map(({ asset }) => {
            const src = String(asset.imageUrl || '');
            const safeSrc = /^(https?:\/\/|data:image\/(?:jpeg|png|webp|gif);base64,)/i.test(src) ? escapeHtml(src) : '';
            return `<article><img src="${safeSrc}" alt="${escapeHtml(asset.title)}"><h2>${escapeHtml(asset.title)}</h2><p>${escapeHtml(asset.description || asset.originalFilename || '')}</p><small>${escapeHtml(asset.width || '')} × ${escapeHtml(asset.height || '')}</small></article>`;
        }).join('');
        popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(activeGallery.title)} — Contact Sheet</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#172033}header{margin-bottom:24px}h1{font-size:24px;margin:0 0 6px}p{color:#64748b}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}article{break-inside:avoid;border:1px solid #dbe2ea;border-radius:10px;padding:10px}img{width:100%;height:180px;object-fit:contain;background:#f1f5f9;border-radius:6px}h2{font-size:13px;margin:8px 0 3px}small{color:#64748b}@media(max-width:700px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media print{body{margin:10mm}.grid{grid-template-columns:repeat(3,minmax(0,1fr))}article{page-break-inside:avoid}}</style></head><body><header><h1>${escapeHtml(activeGallery.title)}</h1><p>${escapeHtml(activeGallery.description || '')} · ${activeGalleryAssets.length} images · Generated ${new Date().toLocaleString()}</p></header><main class="grid">${cards}</main><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),500));</script></body></html>`);
        popup.document.close();
    };
    const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
    const activeGallery = useMemo(() => galleries.find((g) => g.id === selectedGalleryId) || null, [galleries, selectedGalleryId]);
    const filteredGalleries = useMemo(() => {
        return galleries.filter((g) => {
            if (g.archived !== showArchived)
                return false;
            if (categoryFilter !== 'all' && g.category !== categoryFilter)
                return false;
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchTitle = g.title.toLowerCase().includes(q);
                const matchDesc = g.description.toLowerCase().includes(q);
                const matchTag = g.tags.some((t) => t.toLowerCase().includes(q));
                if (!matchTitle && !matchDesc && !matchTag)
                    return false;
            }
            return true;
        });
    }, [galleries, showArchived, categoryFilter, searchQuery]);
    // Keep directoryCarouselIndex in bounds
    useEffect(() => {
        if (directoryCarouselIndex >= filteredGalleries.length && filteredGalleries.length > 0) {
            setDirectoryCarouselIndex(0);
        }
    }, [filteredGalleries.length, directoryCarouselIndex]);
    // Optional autoplay for Directory Carousel using custom carouselSpeedMs
    useEffect(() => {
        if (!dirDisplay.carouselAutoPlay ||
            dirDisplay.directoryLayout === 'grid' ||
            filteredGalleries.length <= 1) {
            return;
        }
        const intervalMs = Math.max(1000, Math.min(10000, dirDisplay.carouselSpeedMs || 3500));
        const timer = window.setInterval(() => {
            setDirectoryCarouselIndex((prev) => (prev + 1) % filteredGalleries.length);
        }, intervalMs);
        return () => window.clearInterval(timer);
    }, [
        dirDisplay.carouselAutoPlay,
        dirDisplay.carouselSpeedMs,
        dirDisplay.directoryLayout,
        filteredGalleries.length,
    ]);
    const getGalleryOrderedPlates = (gal) => {
        const galLinks = galleryAssets
            .filter((ga) => ga.galleryId === gal.id)
            .sort((a, b) => a.orderIndex - b.orderIndex);
        const seen = new Set();
        const list = [];
        if (gal.coverAssetId) {
            const cov = assetMap.get(gal.coverAssetId);
            if (cov) {
                seen.add(cov.id);
                list.push(cov);
            }
        }
        for (const link of galLinks) {
            if (!seen.has(link.assetId)) {
                const asset = assetMap.get(link.assetId);
                if (asset) {
                    seen.add(asset.id);
                    list.push(asset);
                }
            }
        }
        return list;
    };
    const handleStepCardSlide = (galId, totalSlides, delta) => {
        if (totalSlides <= 1)
            return;
        setCardSlideIndices((prev) => {
            const curr = prev[galId] ?? 0;
            const next = (curr + delta + totalSlides) % totalSlides;
            return { ...prev, [galId]: next };
        });
    };
    const handleSetCardSlide = (galId, slideIdx) => {
        setCardSlideIndices((prev) => ({ ...prev, [galId]: slideIdx }));
    };
    const quickPeekGallery = useMemo(() => galleries.find((g) => g.id === quickPeekGalleryId) || null, [galleries, quickPeekGalleryId]);
    const quickPeekOrderedPlates = useMemo(() => (quickPeekGallery ? getGalleryOrderedPlates(quickPeekGallery) : []), [quickPeekGallery, galleryAssets, assetMap]);
    const handleOpenQuickPeek = (gal) => {
        const startIdx = cardSlideIndices[gal.id] ?? 0;
        setQuickPeekGalleryId(gal.id);
        setQuickPeekSlideIndex(startIdx);
        setQuickPeekShowOverlay(true);
        setQuickPeekImageFit(dirDisplay.imageFit);
    };
    // Autoplay & Keyboard Navigation inside Quick Peek Modal
    useEffect(() => {
        if (!quickPeekGallery || !quickPeekAutoPlay || quickPeekOrderedPlates.length <= 1) {
            return;
        }
        const intervalMs = Math.max(1000, Math.min(10000, dirDisplay.carouselSpeedMs || 3500));
        const timer = window.setInterval(() => {
            setQuickPeekSlideIndex((prev) => (prev + 1) % quickPeekOrderedPlates.length);
        }, intervalMs);
        return () => window.clearInterval(timer);
    }, [
        quickPeekGallery,
        quickPeekAutoPlay,
        quickPeekOrderedPlates.length,
        dirDisplay.carouselSpeedMs,
    ]);
    useEffect(() => {
        if (!quickPeekGallery)
            return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setQuickPeekGalleryId(null);
            }
            else if (e.key === 'ArrowRight' && quickPeekOrderedPlates.length > 1) {
                setQuickPeekSlideIndex((prev) => (prev + 1) % quickPeekOrderedPlates.length);
            }
            else if (e.key === 'ArrowLeft' && quickPeekOrderedPlates.length > 1) {
                setQuickPeekSlideIndex((prev) => (prev - 1 + quickPeekOrderedPlates.length) % quickPeekOrderedPlates.length);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [quickPeekGallery, quickPeekOrderedPlates.length]);
    const handleOpenFrontStyleModal = (gal) => {
        const existing = gal.frontCardStyle;
        setDraftFrontStyle({
            cardMode: existing?.cardMode ?? 'inherit',
            useCustomColors: existing?.useCustomColors ?? false,
            textColor: existing?.textColor ?? dirDisplay.overlayTextColor,
            overlayColor: existing?.overlayColor ?? dirDisplay.overlayGradientColor,
            overlayOpacity: existing?.overlayOpacity ?? dirDisplay.overlayOpacity,
            enableInCardCarousel: existing?.enableInCardCarousel ?? 'inherit',
        });
        setStyleModalGalleryId(gal.id);
    };
    const handleSaveFrontStyleModal = () => {
        if (!styleModalGalleryId)
            return;
        const target = galleries.find((g) => g.id === styleModalGalleryId);
        if (!target)
            return;
        onUpdateGallery({
            ...target,
            frontCardStyle: { ...draftFrontStyle },
            updatedAt: new Date().toISOString(),
        });
        setStyleModalGalleryId(null);
    };
    // Assets linked to the currently open gallery, sorted by activeGallery.sortBy
    const activeGalleryAssets = useMemo(() => {
        if (!activeGallery)
            return [];
        const links = galleryAssets
            .filter((ga) => ga.galleryId === activeGallery.id)
            .sort((a, b) => a.orderIndex - b.orderIndex);
        const pairs = links
            .map((link) => {
            const asset = assetMap.get(link.assetId);
            return asset ? { link, asset } : null;
        })
            .filter((item) => item !== null);
        const sortBy = activeGallery.sortBy;
        if (sortBy === 'manual') {
            return pairs;
        }
        return [...pairs].sort((a, b) => {
            if (sortBy === 'recently_added') {
                return new Date(b.link.createdAt).getTime() - new Date(a.link.createdAt).getTime();
            }
            if (sortBy === 'oldest_first') {
                return new Date(a.link.createdAt).getTime() - new Date(b.link.createdAt).getTime();
            }
            if (sortBy === 'alphabetical') {
                return a.asset.title.localeCompare(b.asset.title);
            }
            if (sortBy === 'recently_modified') {
                return new Date(b.asset.updatedAt).getTime() - new Date(a.asset.updatedAt).getTime();
            }
            return a.link.orderIndex - b.link.orderIndex;
        });
    }, [activeGallery, galleryAssets, assetMap]);
    const getEffectiveDisplayOptions = (gal) => {
        const base = {
            ...DEFAULT_GALLERY_CARD_DISPLAY,
            aspectRatio: gal.layout === 'compact_grid'
                ? '1:1'
                : gal.layout === 'masonry' || gal.layout === 'moodboard'
                    ? 'auto'
                    : '4:3',
            cardSize: gal.layout === 'compact_grid' ? 'sm' : 'lg',
        };
        return gal.displayOptions ? { ...base, ...gal.displayOptions } : base;
    };
    const handleUpdateDisplayOptions = (patch) => {
        if (!activeGallery)
            return;
        const current = getEffectiveDisplayOptions(activeGallery);
        onUpdateGallery({
            ...activeGallery,
            displayOptions: {
                ...current,
                ...patch,
            },
            updatedAt: new Date().toISOString(),
        });
    };
    const handleApplyDisplayPreset = (preset) => {
        if (!activeGallery)
            return;
        const current = getEffectiveDisplayOptions(activeGallery);
        if (preset === 'full_curatorial') {
            handleUpdateDisplayOptions({
                showTitle: true,
                showDescription: true,
                showNotes: true,
                showOrderIndex: true,
                showDimensions: true,
                showFileSize: true,
                showCategory: true,
                showTags: true,
                showImportMethod: true,
                showDate: true,
                showFavoriteBadge: true,
                showActionButtons: true,
            });
        }
        else if (preset === 'editorial_standard') {
            handleUpdateDisplayOptions({
                showTitle: true,
                showDescription: false,
                showNotes: false,
                showOrderIndex: true,
                showDimensions: true,
                showFileSize: false,
                showCategory: true,
                showTags: false,
                showImportMethod: false,
                showDate: false,
                showFavoriteBadge: true,
                showActionButtons: true,
            });
        }
        else if (preset === 'compact_caption') {
            handleUpdateDisplayOptions({
                showTitle: true,
                showDescription: false,
                showNotes: false,
                showOrderIndex: true,
                showDimensions: false,
                showFileSize: false,
                showCategory: false,
                showTags: false,
                showImportMethod: false,
                showDate: false,
                showFavoriteBadge: false,
                showActionButtons: false,
            });
        }
        else if (preset === 'pure_plate') {
            handleUpdateDisplayOptions({
                ...current,
                showTitle: false,
                showDescription: false,
                showNotes: false,
                showOrderIndex: false,
                showDimensions: false,
                showFileSize: false,
                showCategory: false,
                showTags: false,
                showImportMethod: false,
                showDate: false,
                showFavoriteBadge: false,
                showActionButtons: false,
            });
        }
    };
    const handleOpenEditMeta = (gal) => {
        setEditTitle(gal.title);
        setEditDesc(gal.description);
        setEditCategory(gal.category);
        setEditTagsText(gal.tags.join(', '));
        setEditNotes(gal.notes);
        setIsEditMetaOpen(true);
    };
    const handleSaveEditMeta = () => {
        if (!activeGallery)
            return;
        onUpdateGallery({
            ...activeGallery,
            title: editTitle.trim() || activeGallery.title,
            description: editDesc.trim(),
            category: editCategory.trim() || 'Uncategorized',
            tags: editTagsText
                .split(',')
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean),
            notes: editNotes.trim(),
            updatedAt: new Date().toISOString(),
        });
        setIsEditMetaOpen(false);
    };
    const handleOpenCoverEditor = (gal) => {
        setDraftCoverId(gal.coverAssetId);
        setFocalX(gal.coverFocalPoint?.x ?? 50);
        setFocalY(gal.coverFocalPoint?.y ?? 50);
        setFocalZoom(gal.coverFocalPoint?.zoom ?? 1);
        setIsCoverEditorOpen(true);
    };
    const handleSaveCoverEditor = () => {
        if (!activeGallery)
            return;
        onUpdateGallery({
            ...activeGallery,
            coverAssetId: draftCoverId,
            coverFocalPoint: {
                x: focalX,
                y: focalY,
                zoom: focalZoom,
            },
            updatedAt: new Date().toISOString(),
        });
        setIsCoverEditorOpen(false);
    };
    const handleCreateSubmit = (e) => {
        e.preventDefault();
        if (!newTitle.trim())
            return;
        onCreateGallery({
            title: newTitle.trim(),
            description: newDesc.trim(),
            category: newCategory.trim() || 'Uncategorized',
            tags: newTagsText
                .split(',')
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean),
            coverAssetId: newCoverId,
            layout: newLayout,
        });
        setNewTitle('');
        setNewDesc('');
        setNewTagsText('');
        setNewCoverId('');
        setIsCreateOpen(false);
    };
    const handleMoveManualOrder = (assetId, direction) => {
        if (!activeGallery)
            return;
        const orderedIds = activeGalleryAssets.map((item) => item.asset.id);
        const idx = orderedIds.indexOf(assetId);
        if (idx === -1)
            return;
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= orderedIds.length)
            return;
        const next = [...orderedIds];
        const [removed] = next.splice(idx, 1);
        next.splice(targetIdx, 0, removed);
        if (activeGallery.sortBy !== 'manual') {
            onUpdateGallery({
                ...activeGallery,
                sortBy: 'manual',
                updatedAt: new Date().toISOString(),
            });
        }
        onReorderGalleryAssets(activeGallery.id, next);
    };
    const formatBytes = (bytes) => {
        if (!bytes)
            return '0 KB';
        if (bytes < 1024 * 1024)
            return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };
    const getAspectRatioClass = (ratio) => {
        switch (ratio) {
            case '1:1':
                return 'aspect-square';
            case '4:3':
                return 'aspect-[4/3]';
            case '3:4':
                return 'aspect-[3/4]';
            case '16:10':
                return 'aspect-[16/10]';
            case '16:9':
                return 'aspect-video';
            case 'auto':
            default:
                return '';
        }
    };
    // ==========================================================================
    // RENDER 1: GALLERY DETAIL VIEW
    // ==========================================================================
    if (activeGallery) {
        const disp = getEffectiveDisplayOptions(activeGallery);
        const activeFrontFieldCount = [
            disp.showTitle,
            disp.showDescription,
            disp.showNotes,
            disp.showOrderIndex,
            disp.showDimensions,
            disp.showFileSize,
            disp.showCategory,
            disp.showTags,
            disp.showImportMethod,
            disp.showDate,
            disp.showFavoriteBadge,
            disp.showActionButtons,
        ].filter(Boolean).length;
        const hasAnyCardFooterContent = disp.showTitle ||
            disp.showDescription ||
            disp.showNotes ||
            disp.showOrderIndex ||
            disp.showDimensions ||
            disp.showFileSize ||
            disp.showCategory ||
            disp.showTags ||
            disp.showImportMethod ||
            disp.showDate ||
            disp.showActionButtons;
        const gapClass = disp.gridGap === 'tight'
            ? 'gap-2.5'
            : disp.gridGap === 'relaxed'
                ? 'gap-8'
                : 'gap-5';
        const masonryColumnsClass = disp.cardSize === 'sm'
            ? 'columns-2 sm:columns-3 md:columns-4 lg:columns-5'
            : disp.cardSize === 'md'
                ? 'columns-1 sm:columns-2 md:columns-3 lg:columns-4'
                : disp.cardSize === 'xl'
                    ? 'columns-1 lg:columns-2'
                    : 'columns-1 sm:columns-2 lg:columns-3';
        const gridColumnsClass = disp.cardSize === 'sm'
            ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
            : disp.cardSize === 'md'
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                : disp.cardSize === 'xl'
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
        const backdropClass = disp.fitBackdrop === 'dark'
            ? 'bg-zinc-950'
            : disp.fitBackdrop === 'transparent'
                ? 'bg-transparent'
                : 'bg-zinc-100 dark:bg-zinc-900';
        return (React.createElement("div", { className: "space-y-6" },
            React.createElement("div", { className: "flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800" },
                React.createElement("div", { className: "space-y-1.5" },
                    React.createElement("button", { type: "button", onClick: () => onSelectGallery(null), className: "inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors" },
                        React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }),
                        "All Galleries"),
                    React.createElement("div", { className: "flex items-center gap-3" },
                        React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100" }, activeGallery.title),
                        React.createElement("button", { type: "button", onClick: () => onUpdateGallery({
                                ...activeGallery,
                                favorite: !activeGallery.favorite,
                                updatedAt: new Date().toISOString(),
                            }), className: `p-1.5 border transition-colors ${activeGallery.favorite
                                ? 'border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`, title: "Toggle Favorite Gallery" },
                            React.createElement(Heart, { className: `w-4 h-4 ${activeGallery.favorite ? 'fill-current' : ''}` }))),
                    React.createElement("p", { className: "text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl" }, activeGallery.description || 'No description provided.'),
                    React.createElement("p", { className: "text-xs font-mono text-zinc-500 pt-1" },
                        React.createElement("span", null, activeGallery.category),
                        React.createElement("span", { className: "mx-2" }, "\u00B7"),
                        React.createElement("span", { className: "tabular-nums" },
                            activeGalleryAssets.length,
                            " plates"),
                        activeGallery.tags.length > 0 && (React.createElement(React.Fragment, null,
                            React.createElement("span", { className: "mx-2" }, "\u00B7"),
                            React.createElement("span", null, activeGallery.tags.map((t) => `#${t}`).join('  ')))),
                        React.createElement("span", { className: "mx-2" }, "\u00B7"),
                        React.createElement("span", null,
                            "Updated ",
                            new Date(activeGallery.updatedAt).toLocaleDateString()))),
                React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                    React.createElement("button", { type: "button", onClick: () => onOpenImportForGallery(activeGallery.id), className: "px-3.5 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 flex items-center gap-1.5" },
                        React.createElement(Upload, { className: "w-3.5 h-3.5" }),
                        "Import Images Here"),
                    React.createElement("button", { type: "button", onClick: () => setIsLibraryPickerOpen(true), className: "px-3.5 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-zinc-900 dark:hover:border-zinc-300 flex items-center gap-1.5" },
                        React.createElement(Plus, { className: "w-3.5 h-3.5" }),
                        "Reuse from Library"),
                    React.createElement("button", { type: "button", onClick: () => handleOpenCoverEditor(activeGallery), className: "px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 flex items-center gap-1.5" },
                        React.createElement(ImageIcon, { className: "w-3.5 h-3.5" }),
                        "Cover & Focal Point"),
                    React.createElement("button", { type: "button", onClick: () => handleOpenEditMeta(activeGallery), className: "px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 flex items-center gap-1.5" },
                        React.createElement(Edit3, { className: "w-3.5 h-3.5" }),
                        "Edit Info"),
                    React.createElement("button", { type: "button", onClick: handlePrintGalleryContactSheet, className: "px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 flex items-center gap-1.5", title: "Print or save as PDF contact sheet" },
                        React.createElement(Download, { className: "w-3.5 h-3.5" }),
                        "Contact Sheet PDF"),
                    React.createElement("button", { type: "button", onClick: () => onExportSingleGallery(activeGallery.id), className: "px-3 py-2 text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 flex items-center gap-1.5", title: "Export Single Gallery JSON" },
                        React.createElement(Download, { className: "w-3.5 h-3.5" }),
                        "Export JSON"))),
            React.createElement("div", { className: "space-y-3" },
                React.createElement("div", { className: "flex flex-col xl:flex-row xl:items-center justify-between gap-3 py-3 px-4 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800" },
                    React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap" },
                        React.createElement("span", { className: "text-xs font-mono uppercase tracking-wider text-zinc-500 mr-1" }, "Layout:"),
                        [
                            { id: 'masonry', label: 'Masonry' },
                            { id: 'standard_grid', label: 'Standard Grid' },
                            { id: 'compact_grid', label: 'Compact Grid' },
                            { id: 'list', label: 'Detailed List' },
                            { id: 'moodboard', label: 'Moodboard' },
                        ].map((mode) => (React.createElement("button", { key: mode.id, type: "button", onClick: () => onUpdateGallery({
                                ...activeGallery,
                                layout: mode.id,
                                displayOptions: {
                                    ...disp,
                                    aspectRatio: mode.id === 'compact_grid'
                                        ? '1:1'
                                        : mode.id === 'masonry' || mode.id === 'moodboard'
                                            ? 'auto'
                                            : '4:3',
                                    cardSize: mode.id === 'compact_grid' ? 'sm' : disp.cardSize,
                                },
                                updatedAt: new Date().toISOString(),
                            }), className: `px-2.5 py-1 text-xs font-medium border transition-colors ${activeGallery.layout === mode.id
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                                : 'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:text-zinc-900'}` }, mode.label)))),
                    React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                        React.createElement("div", { className: "inline-flex items-center border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950", role: "group", "aria-label": "Image Fit or Cover Mode" },
                            React.createElement("button", { type: "button", onClick: () => handleUpdateDisplayOptions({ imageFit: 'cover' }), className: `px-2.5 py-1 text-xs font-mono flex items-center gap-1 transition-colors ${disp.imageFit === 'cover'
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}`, title: "Cover: Fill card frame (crops edges)" },
                                React.createElement(Maximize2, { className: "w-3 h-3" }),
                                "Cover"),
                            React.createElement("button", { type: "button", onClick: () => handleUpdateDisplayOptions({ imageFit: 'contain' }), className: `px-2.5 py-1 text-xs font-mono flex items-center gap-1 transition-colors ${disp.imageFit === 'contain'
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}`, title: "Fit: Show entire uncropped image inside frame" },
                                React.createElement(Minimize2, { className: "w-3 h-3" }),
                                "Fit")),
                        React.createElement("div", { className: "inline-flex items-center border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950", role: "group", "aria-label": "Card Dimension Size" },
                            React.createElement("span", { className: "px-2 text-[10px] font-mono uppercase text-zinc-400" }, "Size"),
                            ['sm', 'md', 'lg', 'xl'].map((sz) => (React.createElement("button", { key: sz, type: "button", onClick: () => handleUpdateDisplayOptions({ cardSize: sz }), className: `px-2 py-1 text-xs font-mono uppercase transition-colors ${disp.cardSize === sz
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}`, title: `Card Dimension: ${sz.toUpperCase()}` }, sz)))),
                        React.createElement("select", { value: activeGallery.sortBy, onChange: (e) => onUpdateGallery({
                                ...activeGallery,
                                sortBy: e.target.value,
                                updatedAt: new Date().toISOString(),
                            }), "aria-label": "Sort Order", className: "px-2.5 py-1 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                            React.createElement("option", { value: "manual" }, "Sort: Manual Order"),
                            React.createElement("option", { value: "recently_added" }, "Sort: Recently Added"),
                            React.createElement("option", { value: "oldest_first" }, "Sort: Oldest First"),
                            React.createElement("option", { value: "alphabetical" }, "Sort: Alphabetical (A\u2013Z)"),
                            React.createElement("option", { value: "recently_modified" }, "Sort: Recently Modified")),
                        React.createElement("button", { type: "button", onClick: () => setIsDetailDisplayPanelOpen((o) => !o), className: `px-3 py-1 text-xs font-medium border flex items-center gap-1.5 transition-colors ${isDetailDisplayPanelOpen
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                                : 'bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 border-zinc-300 dark:border-zinc-700 hover:border-zinc-900'}` },
                            React.createElement(Sliders, { className: "w-3.5 h-3.5" }),
                            React.createElement("span", null, "Card Display & Front Data"),
                            React.createElement("span", { className: "font-mono text-[11px] opacity-75 tabular-nums" },
                                "(",
                                activeFrontFieldCount,
                                ")")))),
                isDetailDisplayPanelOpen && (React.createElement("div", { className: "p-5 bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 shadow-sm space-y-5" },
                    React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800" },
                        React.createElement("div", null,
                            React.createElement("h3", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, "Gallery Card Display, Dimensions & Front Data Studio"),
                            React.createElement("p", { className: "text-xs text-zinc-500" }, "Customize what metadata appears on the front of each card, adjust card dimensions and aspect ratios, and toggle between Cover (fill) and Fit (uncropped).")),
                        React.createElement("div", { className: "flex flex-wrap items-center gap-1.5" },
                            React.createElement("span", { className: "text-[11px] font-mono uppercase text-zinc-400 mr-1" }, "Presets:"),
                            React.createElement("button", { type: "button", onClick: () => handleApplyDisplayPreset('full_curatorial'), className: "px-2.5 py-1 text-xs border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-300" }, "Full Data"),
                            React.createElement("button", { type: "button", onClick: () => handleApplyDisplayPreset('editorial_standard'), className: "px-2.5 py-1 text-xs border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-300" }, "Editorial Standard"),
                            React.createElement("button", { type: "button", onClick: () => handleApplyDisplayPreset('compact_caption'), className: "px-2.5 py-1 text-xs border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-300" }, "Title Only"),
                            React.createElement("button", { type: "button", onClick: () => handleApplyDisplayPreset('pure_plate'), className: "px-2.5 py-1 text-xs border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-300" }, "Pure Image Only"))),
                    React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-12 gap-6" },
                        React.createElement("div", { className: "lg:col-span-6 space-y-4" },
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500" }, "1. Card Dimensions, Aspect Ratio & Image Fit / Cover"),
                            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" },
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Image Framing Mode"),
                                    React.createElement("div", { className: "grid grid-cols-2 border border-zinc-200 dark:border-zinc-800" },
                                        React.createElement("button", { type: "button", onClick: () => handleUpdateDisplayOptions({ imageFit: 'cover' }), className: `py-1.5 text-xs font-medium ${disp.imageFit === 'cover'
                                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                                : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'}` }, "Cover (Fill/Crop)"),
                                        React.createElement("button", { type: "button", onClick: () => handleUpdateDisplayOptions({ imageFit: 'contain' }), className: `py-1.5 text-xs font-medium ${disp.imageFit === 'contain'
                                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                                : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'}` }, "Fit (Full Image)"))),
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Card Width / Column Density"),
                                    React.createElement("select", { value: disp.cardSize, onChange: (e) => handleUpdateDisplayOptions({
                                            cardSize: e.target.value,
                                        }), className: "w-full px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                        React.createElement("option", { value: "sm" }, "Small / Compact (5 Columns)"),
                                        React.createElement("option", { value: "md" }, "Medium (4 Columns)"),
                                        React.createElement("option", { value: "lg" }, "Large Standard (3 Columns)"),
                                        React.createElement("option", { value: "xl" }, "Exhibition Extra-Large (2 Columns)")))),
                            React.createElement("div", null,
                                React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Card Frame Aspect Ratio"),
                                React.createElement("div", { className: "flex flex-wrap gap-1.5" }, [
                                    { id: 'auto', label: 'Auto (Natural)' },
                                    { id: '1:1', label: '1:1 Square' },
                                    { id: '4:3', label: '4:3 Classic' },
                                    { id: '3:4', label: '3:4 Portrait' },
                                    { id: '16:10', label: '16:10 Editorial' },
                                    { id: '16:9', label: '16:9 Wide' },
                                ].map((ar) => (React.createElement("button", { key: ar.id, type: "button", onClick: () => handleUpdateDisplayOptions({
                                        aspectRatio: ar.id,
                                        customHeightPx: 0,
                                    }), className: `px-2.5 py-1 text-xs font-mono border ${disp.aspectRatio === ar.id && disp.customHeightPx === 0
                                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                        : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'}` }, ar.label))))),
                            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1" },
                                React.createElement("div", null,
                                    React.createElement("div", { className: "flex items-center justify-between text-[11px] font-mono text-zinc-500 mb-1" },
                                        React.createElement("span", null, "Fixed Height"),
                                        React.createElement("span", { className: "tabular-nums" }, disp.customHeightPx > 0 ? `${disp.customHeightPx}px` : 'Auto Ratio')),
                                    React.createElement("div", { className: "flex items-center gap-1.5" },
                                        React.createElement("input", { type: "range", min: 0, max: 520, step: 20, value: disp.customHeightPx, onChange: (e) => handleUpdateDisplayOptions({
                                                customHeightPx: Number(e.target.value),
                                            }), className: "w-full" }),
                                        disp.customHeightPx > 0 && (React.createElement("button", { type: "button", onClick: () => handleUpdateDisplayOptions({ customHeightPx: 0 }), className: "text-[10px] font-mono underline text-zinc-500" }, "Auto")))),
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Card Spacing (Gap)"),
                                    React.createElement("select", { value: disp.gridGap, onChange: (e) => handleUpdateDisplayOptions({
                                            gridGap: e.target.value,
                                        }), className: "w-full px-2 py-1 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                        React.createElement("option", { value: "tight" }, "Tight (10px)"),
                                        React.createElement("option", { value: "normal" }, "Normal (20px)"),
                                        React.createElement("option", { value: "relaxed" }, "Relaxed (32px)"))),
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Fit Frame Backdrop"),
                                    React.createElement("select", { value: disp.fitBackdrop, onChange: (e) => handleUpdateDisplayOptions({
                                            fitBackdrop: e.target.value,
                                        }), className: "w-full px-2 py-1 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                        React.createElement("option", { value: "neutral" }, "Neutral Studio Gray"),
                                        React.createElement("option", { value: "dark" }, "Darkroom Obsidian"),
                                        React.createElement("option", { value: "transparent" }, "Transparent Card"))))),
                        React.createElement("div", { className: "lg:col-span-6 space-y-3 border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 pt-4 lg:pt-0 lg:pl-6" },
                            React.createElement("span", { className: "block text-xs font-mono uppercase tracking-wider text-zinc-500" }, "2. What Data Shown on Card Front"),
                            React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs" }, [
                                { key: 'showTitle', label: 'Plate Title' },
                                { key: 'showOrderIndex', label: 'Order Index (#1)' },
                                { key: 'showDimensions', label: 'Dimensions (W×H)' },
                                { key: 'showCategory', label: 'Category' },
                                { key: 'showTags', label: 'Taxonomy Tags' },
                                { key: 'showDescription', label: 'Description' },
                                { key: 'showNotes', label: 'Personal Notes' },
                                { key: 'showFileSize', label: 'File Size & Type' },
                                { key: 'showImportMethod', label: 'Import Method' },
                                { key: 'showDate', label: 'Upload Date' },
                                { key: 'showFavoriteBadge', label: 'Favorite Heart' },
                                { key: 'showActionButtons', label: 'Reorder / Unlink' },
                            ].map((item) => (React.createElement("label", { key: item.key, className: "flex items-center gap-2 p-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-zinc-400" },
                                React.createElement("input", { type: "checkbox", checked: Boolean(disp[item.key]), onChange: (e) => handleUpdateDisplayOptions({
                                        [item.key]: e.target.checked,
                                    }) }),
                                React.createElement("span", { className: "truncate" }, item.label)))))))))),
            activeGalleryAssets.length === 0 ? (React.createElement("div", { className: "p-12 border border-dashed border-zinc-300 dark:border-zinc-800 text-center space-y-3" },
                React.createElement("p", { className: "text-sm text-zinc-600 dark:text-zinc-400" }, "This gallery currently contains no visual plates."),
                React.createElement("div", { className: "flex items-center justify-center gap-3" },
                    React.createElement("button", { type: "button", onClick: () => onOpenImportForGallery(activeGallery.id), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Import New Image"),
                    React.createElement("button", { type: "button", onClick: () => setIsLibraryPickerOpen(true), className: "px-4 py-2 text-xs font-medium border border-zinc-300 dark:border-zinc-700" }, "Link Existing Library Plates")))) : activeGallery.layout === 'list' ? (React.createElement("div", { className: "rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden" }, activeGalleryAssets.map(({ asset }, index) => {
                const metaTokens = [];
                if (disp.showDimensions)
                    metaTokens.push(`${asset.width}×${asset.height}`);
                if (disp.showFileSize)
                    metaTokens.push(`${formatBytes(asset.fileSize)} (${asset.fileType})`);
                if (disp.showCategory && asset.categories[0])
                    metaTokens.push(asset.categories[0]);
                if (disp.showImportMethod)
                    metaTokens.push(asset.importMethod);
                if (disp.showDate)
                    metaTokens.push(new Date(asset.uploadDate).toLocaleDateString());
                return (React.createElement("div", { key: asset.id, className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white dark:bg-zinc-950 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors" },
                    React.createElement("div", { className: "flex items-center gap-4 min-w-0" },
                        disp.showOrderIndex && (React.createElement("span", { className: "font-mono text-xs text-zinc-400 w-6 tabular-nums" },
                            "#",
                            index + 1)),
                        React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: `w-24 h-16 shrink-0 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 ${backdropClass}` },
                            React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, fitMode: disp.imageFit, className: "w-full h-full" })),
                        React.createElement("div", { className: "min-w-0" },
                            disp.showTitle && (React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate block text-left" }, asset.title)),
                            disp.showDescription && (React.createElement("p", { className: "text-xs text-zinc-500 truncate" }, asset.description || asset.originalFilename)),
                            disp.showNotes && asset.notes && (React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400 italic truncate" },
                                "Note: ",
                                asset.notes)),
                            metaTokens.length > 0 && (React.createElement("p", { className: "text-[11px] font-mono text-zinc-400 mt-0.5" }, metaTokens.join(' · '))),
                            disp.showTags && asset.tags.length > 0 && (React.createElement("p", { className: "text-[11px] font-mono text-zinc-500 mt-0.5" }, asset.tags.map((t) => `#${t}`).join('  '))))),
                    disp.showActionButtons && (React.createElement("div", { className: "flex items-center gap-2 shrink-0" },
                        React.createElement("button", { type: "button", onClick: () => handleMoveManualOrder(asset.id, -1), disabled: index === 0, className: "p-1.5 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 disabled:opacity-30", title: "Move Earlier in Manual Order" },
                            React.createElement(ChevronLeft, { className: "w-3.5 h-3.5" })),
                        React.createElement("button", { type: "button", onClick: () => handleMoveManualOrder(asset.id, 1), disabled: index === activeGalleryAssets.length - 1, className: "p-1.5 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 disabled:opacity-30", title: "Move Later in Manual Order" },
                            React.createElement(ChevronRight, { className: "w-3.5 h-3.5" })),
                        React.createElement("button", { type: "button", onClick: () => onUpdateGallery({
                                ...activeGallery,
                                coverAssetId: asset.id,
                                updatedAt: new Date().toISOString(),
                            }), className: `px-2.5 py-1 text-xs font-mono border ${activeGallery.coverAssetId === asset.id
                                ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}` }, activeGallery.coverAssetId === asset.id ? 'Active Cover' : 'Set Cover'),
                        React.createElement("button", { type: "button", onClick: () => onToggleAssetInGallery(activeGallery.id, asset.id), className: "px-2.5 py-1 text-xs text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30", title: "Remove from Gallery (keeps asset in Central Library)" }, "Unlink")))));
            }))) : (React.createElement("div", { className: activeGallery.layout === 'moodboard'
                    ? 'vlrs-moodboard-canvas relative w-full min-h-[760px] overflow-auto rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700'
                    : activeGallery.layout === 'masonry' &&
                        disp.aspectRatio === 'auto' &&
                        disp.customHeightPx === 0
                        ? `${masonryColumnsClass} ${gapClass} space-y-5`
                        : `grid ${gridColumnsClass} ${gapClass}`, style: activeGallery.layout === 'moodboard' ? { minHeight: `${Math.max(760, Math.ceil(activeGalleryAssets.length / 3) * 340 + 40)}px`, width: '100%', minWidth: 0, zoom: moodboardZoom, backgroundImage: moodboardGrid ? 'linear-gradient(to right, rgba(148,163,184,.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,.13) 1px, transparent 1px)' : 'none', backgroundSize: '24px 24px' } : undefined }, activeGallery.layout === 'moodboard' && React.createElement("div", { className: "vlrs-moodboard-toolbar sticky top-2 z-20 mx-auto flex w-fit max-w-[calc(100%-16px)] flex-wrap items-center justify-center gap-1 rounded-xl bg-white/95 dark:bg-zinc-950/95 border border-zinc-200 dark:border-zinc-800 px-2 py-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 shadow-lg" }, React.createElement("span", { className: "px-2" }, "Moodboard"), React.createElement("button", { type: "button", onClick: () => setMoodboardZoom((value) => Math.max(0.5, Math.round((value - 0.1) * 10) / 10)), className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800", title: "Zoom out" }, "−"), React.createElement("span", { className: "min-w-10 text-center tabular-nums" }, `${Math.round(moodboardZoom * 100)}%`), React.createElement("button", { type: "button", onClick: () => setMoodboardZoom((value) => Math.min(1.8, Math.round((value + 0.1) * 10) / 10)), className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800", title: "Zoom in" }, "+"), React.createElement("button", { type: "button", onClick: () => setMoodboardZoom(1), className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800" }, "Reset"), React.createElement("button", { type: "button", onClick: () => setMoodboardGrid((value) => !value), className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800" }, moodboardGrid ? "Hide grid" : "Show grid"), React.createElement("button", { type: "button", onClick: () => setMoodboardSnap((value) => !value), className: `px-2 py-1 rounded ${moodboardSnap ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'}`, title: "Snap objects to grid" }, moodboardSnap ? "Snap on" : "Snap off"), React.createElement("button", { type: "button", onClick: () => { const text = window.prompt('Add a moodboard note'); if (text && text.trim()) { const notes = activeGallery.moodboardNotes || []; onUpdateGallery({ ...activeGallery, moodboardNotes: [...notes, { id: `note_${Date.now()}`, type: 'text', text: text.trim().slice(0, 500), x: 24 + (notes.length % 4) * 270, y: 110 + Math.floor(notes.length / 4) * 150, width: 230, height: 120, zIndex: Date.now() }], updatedAt: new Date().toISOString() }); } }, className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800" }, "+ Note"), React.createElement("button", { type: "button", onClick: () => { const color = window.prompt('Enter a color swatch hex value', '#0F766E'); if (color && /^#[0-9a-f]{6}$/i.test(color)) { const notes = activeGallery.moodboardNotes || []; onUpdateGallery({ ...activeGallery, moodboardNotes: [...notes, { id: `swatch_${Date.now()}`, type: 'color', text: color.toUpperCase(), color: color.toUpperCase(), x: 24 + (notes.length % 4) * 270, y: 110 + Math.floor(notes.length / 4) * 150, width: 150, height: 100, zIndex: Date.now() }], updatedAt: new Date().toISOString() }); } }, className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800" }, "+ Color"), React.createElement("button", { type: "button", onClick: () => window.print(), className: "px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800" }, "Print / PDF")), activeGalleryAssets.map(({ asset }, index) => {
                const savedBoardItem = activeGallery.moodboardItems?.[asset.id] || {};
                const moodboardStyle = activeGallery.layout === 'moodboard' ? {
                    position: 'absolute',
                    left: `${Math.max(0, Number(savedBoardItem.x ?? (20 + (index % 3) * 280)))}px`,
                    top: `${Math.max(0, Number(savedBoardItem.y ?? (55 + Math.floor(index / 3) * 330)))}px`,
                    width: `${Math.max(170, Math.min(560, Number(savedBoardItem.width || 250)))}px`,
                    height: `${Math.max(180, Math.min(700, Number(savedBoardItem.height || 310)))}px`,
                    resize: 'both',
                    overflow: 'auto',
                    zIndex: Number(savedBoardItem.zIndex || 1),
                } : undefined;
                const moodboardSpan = '';
                const aspectClass = disp.customHeightPx > 0 ? '' : getAspectRatioClass(disp.aspectRatio);
                const hasFixedFrame = disp.customHeightPx > 0 || disp.aspectRatio !== 'auto';
                // Build front metadata tokens dynamically according to user checkboxes
                const metaParts = [];
                if (disp.showOrderIndex)
                    metaParts.push(`#${index + 1}`);
                if (disp.showDimensions)
                    metaParts.push(`${asset.width}×${asset.height}`);
                if (disp.showFileSize)
                    metaParts.push(formatBytes(asset.fileSize));
                if (disp.showCategory && asset.categories[0])
                    metaParts.push(asset.categories[0]);
                if (disp.showImportMethod)
                    metaParts.push(asset.importMethod);
                if (disp.showDate)
                    metaParts.push(new Date(asset.uploadDate).toLocaleDateString());
                return (React.createElement("div", { key: asset.id, "data-moodboard-card": asset.id, onPointerDown: (event) => {
                        if (activeGallery.layout !== 'moodboard' || !event.target.closest('[data-vlrs-move-handle]')) return;
                        event.preventDefault();
                        const node = event.currentTarget;
                        const rect = node.getBoundingClientRect();
                        node.dataset.pointerId = String(event.pointerId);
                        node.dataset.pointerOffsetX = String(event.clientX - rect.left);
                        node.dataset.pointerOffsetY = String(event.clientY - rect.top);
                        node.setPointerCapture(event.pointerId);
                        node.style.zIndex = String(Date.now());
                    }, onPointerMove: (event) => {
                        const node = event.currentTarget;
                        if (node.dataset.pointerId !== String(event.pointerId)) return;
                        const canvas = node.parentElement;
                        const rect = canvas.getBoundingClientRect();
                        const x = Math.max(0, (event.clientX - rect.left + canvas.scrollLeft - Number(node.dataset.pointerOffsetX || 0)) / moodboardZoom);
                        const y = Math.max(40, (event.clientY - rect.top + canvas.scrollTop - Number(node.dataset.pointerOffsetY || 0)) / moodboardZoom);
                        node.style.left = `${Math.round(x)}px`;
                        node.style.top = `${Math.round(y)}px`;
                    }, onPointerUp: (event) => {
                        const node = event.currentTarget;
                        if (node.dataset.pointerId !== String(event.pointerId)) return;
                        const current = activeGallery.moodboardItems || {};
                        const old = current[asset.id] || {};
                        const rect = node.getBoundingClientRect();
                        const canvasRect = node.parentElement.getBoundingClientRect();
                        const rawX = Math.max(0, Math.round((rect.left - canvasRect.left + node.parentElement.scrollLeft) / moodboardZoom));
                        const rawY = Math.max(40, Math.round((rect.top - canvasRect.top + node.parentElement.scrollTop) / moodboardZoom));
                        const x = moodboardSnap ? Math.round(rawX / 24) * 24 : rawX;
                        const y = moodboardSnap ? Math.round(rawY / 24) * 24 : rawY;
                        delete node.dataset.pointerId;
                        onUpdateGallery({ ...activeGallery, moodboardItems: { ...current, [asset.id]: { ...old, x, y, width: Math.round(rect.width / moodboardZoom), height: Math.round(rect.height / moodboardZoom), zIndex: Date.now() } }, updatedAt: new Date().toISOString() });
                    }, onPointerCancel: (event) => { delete event.currentTarget.dataset.pointerId; }, onMouseUp: (event) => {
                        if (activeGallery.layout !== 'moodboard') return;
                        const node = event.currentTarget;
                        const rect = node.getBoundingClientRect();
                        const current = activeGallery.moodboardItems || {};
                        const old = current[asset.id] || {};
                        const canvasRect = node.parentElement.getBoundingClientRect();
                        const rawX = Math.max(0, Math.round((rect.left - canvasRect.left + node.parentElement.scrollLeft) / moodboardZoom));
                        const rawY = Math.max(40, Math.round((rect.top - canvasRect.top + node.parentElement.scrollTop) / moodboardZoom));
                        const x = moodboardSnap ? Math.round(rawX / 24) * 24 : rawX;
                        const y = moodboardSnap ? Math.round(rawY / 24) * 24 : rawY;
                        const width = Math.round(rect.width / moodboardZoom);
                        const height = Math.round(rect.height / moodboardZoom);
                        if (Math.abs((old.width || 250) - width) > 12 || Math.abs((old.height || 310) - height) > 12 || old.x !== x || old.y !== y) {
                            onUpdateGallery({ ...activeGallery, moodboardItems: { ...current, [asset.id]: { ...old, x, y, width, height } }, updatedAt: new Date().toISOString() });
                        }
                    }, style: moodboardStyle, className: `group relative rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 overflow-hidden transition-all hover:border-zinc-400 dark:hover:border-zinc-600 break-inside-avoid flex flex-col ${moodboardSpan} ${activeGallery.layout === 'moodboard' ? 'cursor-grab active:cursor-grabbing shadow-md' : ''}` },
                    activeGallery.layout === 'moodboard' && React.createElement("div", { 'data-vlrs-move-handle': 'true', className: "h-7 shrink-0 flex items-center justify-center bg-zinc-100 dark:bg-zinc-900 text-[9px] font-semibold tracking-widest text-zinc-500 cursor-grab active:cursor-grabbing select-none", style: { touchAction: 'none' } }, "MOVE CARD"),
                    React.createElement("div", { onClick: () => onOpenAssetViewer(asset.id), style: disp.customHeightPx > 0
                            ? { height: `${disp.customHeightPx}px` }
                            : undefined, className: `relative cursor-pointer overflow-hidden ${backdropClass} ${aspectClass} ${disp.imageFit === 'contain' ? 'flex items-center justify-center p-2' : ''}` },
                        React.createElement(ResilientImage, { src: asset.imageUrl, alt: asset.title, title: asset.title, fitMode: disp.imageFit, className: `w-full transition-transform duration-500 group-hover:scale-[1.02] ${hasFixedFrame ? 'h-full' : 'h-auto'}` }),
                        disp.showFavoriteBadge && asset.favorite && (React.createElement("span", { className: "absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/65 text-rose-400", title: "Favorite Plate" },
                            React.createElement(Heart, { className: "w-3.5 h-3.5 fill-current" })))),
                    hasAnyCardFooterContent && (React.createElement("div", { className: "p-3.5 flex-1 flex flex-col justify-between gap-2" },
                        React.createElement("div", { className: "flex items-start justify-between gap-3" },
                            React.createElement("div", { className: "min-w-0 flex-1 space-y-1" },
                                disp.showTitle && (React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(asset.id), className: "w-full text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:underline truncate block text-left" }, asset.title)),
                                disp.showDescription && asset.description && (React.createElement("p", { className: "text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed" }, asset.description)),
                                disp.showNotes && asset.notes && (React.createElement("p", { className: "text-xs text-zinc-500 italic line-clamp-2" },
                                    "Note: ",
                                    asset.notes)),
                                metaParts.length > 0 && (React.createElement("p", { className: "text-xs font-mono text-zinc-500 truncate" }, metaParts.join(' · '))),
                                disp.showTags && asset.tags.length > 0 && (React.createElement("p", { className: "text-[11px] font-mono text-zinc-400 truncate" }, asset.tags.map((t) => `#${t}`).join('  ')))),
                            disp.showActionButtons && (React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
                                React.createElement("button", { type: "button", onClick: () => handleMoveManualOrder(asset.id, -1), disabled: index === 0, className: "p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25", title: "Move Earlier" },
                                    React.createElement(ChevronLeft, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => handleMoveManualOrder(asset.id, 1), disabled: index === activeGalleryAssets.length - 1, className: "p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-25", title: "Move Later" },
                                    React.createElement(ChevronRight, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => onToggleAssetInGallery(activeGallery.id, asset.id), className: "p-1 text-zinc-400 hover:text-rose-600", title: "Unlink from gallery (preserves asset in library)" },
                                    React.createElement(Trash2, { className: "w-3.5 h-3.5" })))))))));
            })), activeGallery.layout === 'moodboard' && (activeGallery.moodboardNotes || []).map((note) => React.createElement("div", { key: note.id, onPointerDown: (event) => { if (event.target.closest('button')) return; event.preventDefault(); const node = event.currentTarget; const rect = node.getBoundingClientRect(); node.dataset.pointerId = String(event.pointerId); node.dataset.pointerOffsetX = String(event.clientX - rect.left); node.dataset.pointerOffsetY = String(event.clientY - rect.top); node.setPointerCapture(event.pointerId); }, onPointerMove: (event) => { const node = event.currentTarget; if (node.dataset.pointerId !== String(event.pointerId)) return; const canvas = node.parentElement; const rect = canvas.getBoundingClientRect(); node.style.left = `${Math.max(0, (event.clientX - rect.left + canvas.scrollLeft - Number(node.dataset.pointerOffsetX || 0)) / moodboardZoom)}px`; node.style.top = `${Math.max(40, (event.clientY - rect.top + canvas.scrollTop - Number(node.dataset.pointerOffsetY || 0)) / moodboardZoom)}px`; }, onPointerUp: (event) => { const node = event.currentTarget; if (node.dataset.pointerId !== String(event.pointerId)) return; const rect = node.getBoundingClientRect(); const canvasRect = node.parentElement.getBoundingClientRect(); const rawX = Math.max(0, Math.round((rect.left - canvasRect.left + node.parentElement.scrollLeft) / moodboardZoom)); const rawY = Math.max(40, Math.round((rect.top - canvasRect.top + node.parentElement.scrollTop) / moodboardZoom)); const x = moodboardSnap ? Math.round(rawX / 24) * 24 : rawX; const y = moodboardSnap ? Math.round(rawY / 24) * 24 : rawY; delete node.dataset.pointerId; onUpdateGallery({ ...activeGallery, moodboardNotes: (activeGallery.moodboardNotes || []).map((item) => item.id === note.id ? { ...item, x, y, zIndex: Date.now() } : item), updatedAt: new Date().toISOString() }); }, onPointerCancel: (event) => { delete event.currentTarget.dataset.pointerId; }, style: { position: 'absolute', left: `${note.x || 24}px`, top: `${note.y || 110}px`, width: `${note.width || 220}px`, minHeight: `${note.height || 100}px`, zIndex: note.zIndex || 2, touchAction: 'none', backgroundColor: note.type === 'color' ? (note.color || '#0F766E') : '#FFF7CC', color: note.type === 'color' ? '#FFFFFF' : '#373018' }, className: "group rounded-xl border border-black/10 p-3 shadow-md cursor-grab active:cursor-grabbing" }, React.createElement("div", { className: "flex items-start justify-between gap-2" }, React.createElement("p", { className: "text-xs font-medium whitespace-pre-wrap break-words" }, note.text), React.createElement("button", { type: "button", onClick: () => onUpdateGallery({ ...activeGallery, moodboardNotes: (activeGallery.moodboardNotes || []).filter((item) => item.id !== note.id), updatedAt: new Date().toISOString() }), className: "rounded px-1.5 py-0.5 bg-black/10 text-[10px] opacity-70 hover:opacity-100", title: "Remove note" }, "×")), note.type === 'color' && React.createElement("div", { className: "mt-3 h-2 rounded-full bg-white/30" }))),
            isCoverEditorOpen && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
                React.createElement("div", { className: "w-full max-w-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-5 max-h-[90vh] overflow-y-auto" },
                    React.createElement("div", { className: "flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                        React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Gallery Cover & Focal Point Studio"),
                        React.createElement("button", { type: "button", onClick: () => setIsCoverEditorOpen(false), className: "text-xs font-mono text-zinc-500 hover:text-zinc-900" }, "CLOSE")),
                    React.createElement("div", { className: "space-y-2" },
                        React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "Cover Frame Preview (16:10 Editorial Aspect)"),
                        React.createElement("div", { className: "w-full aspect-[16/10] max-h-64 overflow-hidden border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900" }, draftCoverId && assetMap.get(draftCoverId) ? (React.createElement(ResilientImage, { src: assetMap.get(draftCoverId).imageUrl, alt: "Cover Preview", focalPoint: { x: focalX, y: focalY, zoom: focalZoom }, className: "w-full h-full object-cover" })) : (React.createElement("div", { className: "w-full h-full flex flex-col items-center justify-center text-zinc-400 font-mono text-xs" },
                            React.createElement("span", null, "Default Architectural Placeholder Cover"))))),
                    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "flex justify-between text-xs font-mono text-zinc-600 dark:text-zinc-400 mb-1" },
                                React.createElement("span", null, "Horizontal (X)"),
                                React.createElement("span", { className: "tabular-nums" },
                                    focalX,
                                    "%")),
                            React.createElement("input", { type: "range", min: 0, max: 100, value: focalX, onChange: (e) => setFocalX(Number(e.target.value)), className: "w-full" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "flex justify-between text-xs font-mono text-zinc-600 dark:text-zinc-400 mb-1" },
                                React.createElement("span", null, "Vertical (Y)"),
                                React.createElement("span", { className: "tabular-nums" },
                                    focalY,
                                    "%")),
                            React.createElement("input", { type: "range", min: 0, max: 100, value: focalY, onChange: (e) => setFocalY(Number(e.target.value)), className: "w-full" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "flex justify-between text-xs font-mono text-zinc-600 dark:text-zinc-400 mb-1" },
                                React.createElement("span", null, "Crop Zoom"),
                                React.createElement("span", { className: "tabular-nums" },
                                    focalZoom.toFixed(2),
                                    "\u00D7")),
                            React.createElement("input", { type: "range", min: 1, max: 2.4, step: 0.05, value: focalZoom, onChange: (e) => setFocalZoom(Number(e.target.value)), className: "w-full" }))),
                    React.createElement("div", { className: "space-y-2" },
                        React.createElement("div", { className: "flex items-center justify-between" },
                            React.createElement("span", { className: "text-xs font-mono uppercase text-zinc-500" }, "Select Reusable Cover Asset (or Default Placeholder)"),
                            React.createElement("button", { type: "button", onClick: () => setDraftCoverId(''), className: "text-xs font-mono text-zinc-600 dark:text-zinc-400 underline" }, "Use Default Placeholder")),
                        React.createElement("div", { className: "grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto p-1" }, assets.map((a) => (React.createElement("button", { key: a.id, type: "button", onClick: () => setDraftCoverId(a.id), className: `group relative aspect-[4/3] overflow-hidden border-2 text-left ${draftCoverId === a.id
                                ? 'border-zinc-900 dark:border-zinc-100'
                                : 'border-transparent opacity-75 hover:opacity-100'}` },
                            React.createElement(ResilientImage, { src: a.imageUrl, alt: a.title, className: "w-full h-full object-cover" }),
                            React.createElement("span", { className: "absolute inset-x-0 bottom-0 bg-black/70 text-[10px] text-white px-1.5 py-0.5 truncate" }, a.title)))))),
                    React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                        React.createElement("button", { type: "button", onClick: () => setIsCoverEditorOpen(false), className: "px-4 py-2 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                        React.createElement("button", { type: "button", onClick: handleSaveCoverEditor, className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save Cover Configuration"))))),
            isEditMetaOpen && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
                React.createElement("div", { className: "w-full max-w-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Edit Gallery Metadata"),
                    React.createElement("div", { className: "space-y-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Gallery Title"),
                            React.createElement("input", { type: "text", value: editTitle, onChange: (e) => setEditTitle(e.target.value), className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Description"),
                            React.createElement("textarea", { rows: 3, value: editDesc, onChange: (e) => setEditDesc(e.target.value), className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Primary Category"),
                            React.createElement("input", { type: "text", value: editCategory, onChange: (e) => setEditCategory(e.target.value), className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Tags (comma separated)"),
                            React.createElement("input", { type: "text", value: editTagsText, onChange: (e) => setEditTagsText(e.target.value), className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Curatorial Notes"),
                            React.createElement("textarea", { rows: 2, value: editNotes, onChange: (e) => setEditNotes(e.target.value), className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }))),
                    React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                        React.createElement("button", { type: "button", onClick: () => setIsEditMetaOpen(false), className: "px-4 py-2 text-xs border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                        React.createElement("button", { type: "button", onClick: handleSaveEditMeta, className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save Changes"))))),
            isLibraryPickerOpen && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
                React.createElement("div", { className: "w-full max-w-3xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 max-h-[88vh] flex flex-col" },
                    React.createElement("div", { className: "flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                        React.createElement("div", null,
                            React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Link Images from Central Library"),
                            React.createElement("p", { className: "text-xs text-zinc-500" },
                                "Reusing an image links its Asset UUID to \"",
                                activeGallery.title,
                                "\" without duplicating files in WordPress Media Library.")),
                        React.createElement("button", { type: "button", onClick: () => setIsLibraryPickerOpen(false), className: "text-xs font-mono text-zinc-500 hover:text-zinc-900" }, "DONE")),
                    React.createElement("div", { className: "flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3 pr-1" }, assets.map((a) => {
                        const isLinked = activeGalleryAssets.some((item) => item.asset.id === a.id);
                        return (React.createElement("div", { key: a.id, className: `rounded-xl border p-2 flex flex-col justify-between transition-colors ${isLinked
                                ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900'
                                : 'border-zinc-200 dark:border-zinc-800'}` },
                            React.createElement("div", { className: "aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 mb-2" },
                                React.createElement(ResilientImage, { src: a.imageUrl, alt: a.title, className: "w-full h-full object-cover" })),
                            React.createElement("div", { className: "flex items-center justify-between gap-2" },
                                React.createElement("span", { className: "text-xs font-medium truncate" }, a.title),
                                React.createElement("button", { type: "button", onClick: () => onToggleAssetInGallery(activeGallery.id, a.id), className: `px-2 py-1 text-[11px] font-medium rounded-md shrink-0 ${isLinked
                                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                        : 'border border-zinc-300 dark:border-zinc-700'}` }, isLinked ? 'Linked' : '+ Link'))));
                    }))))))));
    }
    // ==========================================================================
    // RENDER 2: GALLERIES OVERVIEW DIRECTORY
    // ==========================================================================
    const dirGridCols = dirDisplay.cardSize === 'sm'
        ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
        : dirDisplay.cardSize === 'md'
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : dirDisplay.cardSize === 'xl'
                ? 'grid-cols-1'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    const dirGapClass = dirDisplay.gridGap === 'tight'
        ? 'gap-3'
        : dirDisplay.gridGap === 'relaxed'
            ? 'gap-8'
            : 'gap-6';
    const dirAspectClass = dirDisplay.customHeightPx > 0 ? '' : getAspectRatioClass(dirDisplay.aspectRatio);
    // Helper to render any Gallery Card in Standard Split or Full-Box Image Overlay mode
    const renderDirectoryGalleryCard = (gal, options) => {
        const isHero = Boolean(options?.isHeroStage);
        const galLinks = galleryAssets.filter((ga) => ga.galleryId === gal.id);
        const orderedPlates = getGalleryOrderedPlates(gal);
        const totalSlides = orderedPlates.length;
        const rawSlideIdx = cardSlideIndices[gal.id] ?? 0;
        const activeSlideIdx = totalSlides > 0 ? rawSlideIdx % totalSlides : 0;
        const activePlate = orderedPlates[activeSlideIdx];
        // Resolve effective card style mode (per-gallery override or global directory default)
        const effectiveCardMode = gal.frontCardStyle?.cardMode && gal.frontCardStyle.cardMode !== 'inherit'
            ? gal.frontCardStyle.cardMode
            : dirDisplay.cardStyleMode;
        // Resolve effective in-card carousel toggle
        const effectiveInCardCarousel = gal.frontCardStyle?.enableInCardCarousel === 'on'
            ? true
            : gal.frontCardStyle?.enableInCardCarousel === 'off'
                ? false
                : dirDisplay.inCardCarouselEnabled;
        // Resolve effective custom overlay & text colors
        const useCustom = Boolean(gal.frontCardStyle?.useCustomColors);
        const effectiveTextColor = useCustom
            ? gal.frontCardStyle.textColor
            : dirDisplay.overlayTextColor;
        const effectiveOverlayColor = useCustom
            ? gal.frontCardStyle.overlayColor
            : dirDisplay.overlayGradientColor;
        const effectiveOpacity = useCustom
            ? gal.frontCardStyle.overlayOpacity
            : dirDisplay.overlayOpacity;
        const metaItems = [];
        if (dirDisplay.showPlateCount)
            metaItems.push(`${galLinks.length} plates`);
        if (dirDisplay.showCategory && gal.category)
            metaItems.push(gal.category);
        if (dirDisplay.showLayoutMode)
            metaItems.push(gal.layout);
        if (dirDisplay.showUpdatedDate)
            metaItems.push(new Date(gal.updatedAt).toLocaleDateString());
        const hasCardBody = dirDisplay.showTitle ||
            dirDisplay.showFavoriteBadge ||
            dirDisplay.showDescription ||
            metaItems.length > 0 ||
            (dirDisplay.showTags && gal.tags.length > 0) ||
            dirDisplay.showActionFooter ||
            confirmDeleteGalleryId === gal.id;
        // In-Card Slider Overlay Controls (Prev/Next Chevrons + Slide Counter + Dots)
        const renderInCardSliderControls = (isFullOverlayCard = false) => {
            if (!effectiveInCardCarousel || totalSlides <= 1)
                return null;
            const chevronPositionClass = isFullOverlayCard
                ? 'top-11'
                : 'top-1/2 -translate-y-1/2';
            return (React.createElement(React.Fragment, null,
                React.createElement("button", { type: "button", onClick: (e) => {
                        e.stopPropagation();
                        handleStepCardSlide(gal.id, totalSlides, -1);
                    }, className: `vlrs-gallery-slide-arrow absolute left-2.5 ${chevronPositionClass} z-20 w-7 h-7 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity shadow-sm`, title: "Previous Image in Gallery", "aria-label": "Previous Image in Gallery" },
                    React.createElement(ChevronLeft, { className: "w-4 h-4" })),
                React.createElement("button", { type: "button", onClick: (e) => {
                        e.stopPropagation();
                        handleStepCardSlide(gal.id, totalSlides, 1);
                    }, className: `vlrs-gallery-slide-arrow absolute right-2.5 ${chevronPositionClass} z-20 w-7 h-7 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity shadow-sm`, title: "Next Image in Gallery", "aria-label": "Next Image in Gallery" },
                    React.createElement(ChevronRight, { className: "w-4 h-4" })),
                React.createElement("div", { onClick: (e) => e.stopPropagation(), className: "absolute top-2.5 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-auto" },
                    React.createElement("div", { className: "flex items-center gap-1 flex-1 max-w-[180px]" }, orderedPlates.slice(0, 8).map((plate, idx) => (React.createElement("button", { key: plate.id, type: "button", onClick: () => handleSetCardSlide(gal.id, idx), className: `vlrs-gallery-slide-indicator h-1 flex-1 rounded-full transition-all ${idx === activeSlideIdx
                            ? 'bg-white shadow-xs scale-y-125'
                            : 'bg-white/45 hover:bg-white/75'}`, title: `Slide ${idx + 1}: ${plate.title}`, "aria-label": `Go to slide ${idx + 1}` })))),
                    React.createElement("span", { className: "vlrs-gallery-slide-counter px-2 py-0.5 rounded bg-black/65 text-white font-mono text-[10px] tabular-nums backdrop-blur-xs" },
                        activeSlideIdx + 1,
                        " / ",
                        totalSlides))));
        };
        // ========================================================================
        // MODE A: FULL-BOX IMAGE OVERLAY CARD (Full image on box + custom colored text info)
        // ========================================================================
        if (effectiveCardMode === 'full_overlay') {
            const bottomRgba = hexToRgba(effectiveOverlayColor, effectiveOpacity);
            const midRgba = hexToRgba(effectiveOverlayColor, Math.round(effectiveOpacity * 0.68));
            const topRgba = hexToRgba(effectiveOverlayColor, Math.round(effectiveOpacity * 0.22));
            const fullBoxHeightStyle = isHero
                ? { minHeight: '420px' }
                : dirDisplay.customHeightPx > 0
                    ? { height: `${dirDisplay.customHeightPx}px` }
                    : { minHeight: '340px' };
            return (React.createElement("div", { key: gal.id, style: fullBoxHeightStyle, className: "group relative w-full min-w-0 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-end" },
                React.createElement("div", { onClick: () => onSelectGallery(gal.id), className: `absolute inset-0 bg-zinc-900 cursor-pointer overflow-hidden ${dirDisplay.imageFit === 'contain' ? 'flex items-center justify-center p-2' : ''}` },
                    activePlate ? (React.createElement(ResilientImage, { src: activePlate.imageUrl, alt: activePlate.title || gal.title, title: activePlate.title || gal.title, focalPoint: activeSlideIdx === 0 ? gal.coverFocalPoint : undefined, fitMode: dirDisplay.imageFit, className: "w-full h-full transition-transform duration-700 group-hover:scale-[1.04]" })) : (React.createElement("div", { className: "w-full h-full flex flex-col items-center justify-center text-zinc-400 font-mono text-xs p-4 text-center" },
                        React.createElement(ImageIcon, { className: "w-6 h-6 mb-1.5 stroke-1" }),
                        React.createElement("span", null, gal.title))),
                    React.createElement("div", { className: "absolute inset-0 pointer-events-none transition-opacity duration-300", style: {
                            background: `linear-gradient(to top, ${bottomRgba} 0%, ${midRgba} 55%, ${topRgba} 100%)`,
                        } })),
                renderInCardSliderControls(true),
                hasCardBody && (React.createElement("div", { style: { color: effectiveTextColor }, className: "relative z-10 p-5 pt-20 flex flex-col justify-end space-y-3 pointer-events-none" },
                    (dirDisplay.showTitle ||
                        dirDisplay.showFavoriteBadge ||
                        dirDisplay.showDescription) && (React.createElement("div", { className: "space-y-1.5 pointer-events-auto" },
                        (dirDisplay.showTitle || dirDisplay.showFavoriteBadge) && (React.createElement("div", { className: "flex items-start justify-between gap-2" },
                            dirDisplay.showTitle ? (React.createElement("button", { type: "button", onClick: () => onSelectGallery(gal.id), style: { color: effectiveTextColor }, className: `font-serif ${isHero ? 'text-2xl sm:text-3xl' : 'text-xl'} font-medium hover:underline text-left leading-snug drop-shadow-xs` }, gal.title)) : (React.createElement("span", null)),
                            React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
                                React.createElement("button", { type: "button", onClick: (e) => {
                                        e.stopPropagation();
                                        handleOpenQuickPeek(gal);
                                    }, style: { color: effectiveTextColor }, className: "px-2 py-1 rounded-full bg-black/40 hover:bg-black/65 backdrop-blur-xs text-[11px] font-mono flex items-center gap-1 transition-all", title: "Quick Peek: Expand modal carousel with full image list & custom overlay" },
                                    React.createElement(Eye, { className: "w-3.5 h-3.5" }),
                                    React.createElement("span", null, "Quick Peek")),
                                React.createElement("button", { type: "button", onClick: (e) => {
                                        e.stopPropagation();
                                        handleOpenFrontStyleModal(gal);
                                    }, style: { color: effectiveTextColor }, className: "p-1.5 rounded-full bg-black/30 hover:bg-black/55 backdrop-blur-xs opacity-90 hover:opacity-100 transition-all", title: "Customize This Gallery's Card Mode & Overlay Colors" },
                                    React.createElement(Palette, { className: "w-3.5 h-3.5" })),
                                dirDisplay.showFavoriteBadge && (React.createElement("button", { type: "button", onClick: (e) => {
                                        e.stopPropagation();
                                        onUpdateGallery({
                                            ...gal,
                                            favorite: !gal.favorite,
                                            updatedAt: new Date().toISOString(),
                                        });
                                    }, style: {
                                        color: gal.favorite ? '#fb7185' : effectiveTextColor,
                                    }, className: "p-1.5 rounded-full bg-black/30 hover:bg-black/55 backdrop-blur-xs transition-all", title: "Favorite Gallery" },
                                    React.createElement(Heart, { className: `w-4 h-4 ${gal.favorite ? 'fill-current' : ''}` })))))),
                        dirDisplay.showDescription && (React.createElement("p", { style: { color: effectiveTextColor, opacity: 0.88 }, className: `${isHero ? 'text-sm max-w-2xl' : 'text-xs'} line-clamp-2 leading-relaxed` }, gal.description || 'No description')),
                        activePlate && totalSlides > 1 && effectiveInCardCarousel && (React.createElement("p", { style: { color: effectiveTextColor, opacity: 0.75 }, className: "text-[11px] font-mono truncate" },
                            "Plate ",
                            activeSlideIdx + 1,
                            ": ",
                            activePlate.title)))),
                    (metaItems.length > 0 ||
                        (dirDisplay.showTags && gal.tags.length > 0) ||
                        dirDisplay.showActionFooter ||
                        confirmDeleteGalleryId === gal.id) && (React.createElement("div", { style: { borderColor: hexToRgba(effectiveTextColor, 24) }, className: "pt-2.5 border-t space-y-2 pointer-events-auto" },
                        metaItems.length > 0 && (React.createElement("p", { style: { color: effectiveTextColor, opacity: 0.82 }, className: "text-[11px] font-mono truncate" }, metaItems.join(' · '))),
                        dirDisplay.showTags && gal.tags.length > 0 && (React.createElement("div", { className: "flex flex-wrap gap-1" }, gal.tags.map((t) => (React.createElement("span", { key: t, style: {
                                color: effectiveTextColor,
                                backgroundColor: hexToRgba(effectiveTextColor, 14),
                                borderColor: hexToRgba(effectiveTextColor, 28),
                            }, className: "px-2 py-0.5 rounded-md text-[10px] font-mono border backdrop-blur-xs" },
                            "#",
                            t))))),
                        dirDisplay.showActionFooter && (React.createElement("div", { className: "flex items-center justify-between gap-2 pt-1" },
                            React.createElement("div", { className: "flex items-center gap-2" },
                                React.createElement("button", { type: "button", onClick: () => onSelectGallery(gal.id), style: { color: effectiveTextColor }, className: "text-xs font-medium hover:underline flex items-center gap-1" }, "Open Collection \u2192"),
                                React.createElement("button", { type: "button", onClick: () => handleOpenQuickPeek(gal), style: {
                                        color: effectiveTextColor,
                                        borderColor: hexToRgba(effectiveTextColor, 35),
                                        backgroundColor: hexToRgba(effectiveTextColor, 12),
                                    }, className: "px-2 py-0.5 rounded-md border text-[11px] font-mono flex items-center gap-1 hover:opacity-100 opacity-90 transition-opacity", title: "Quick Peek full image list & sliding carousel" },
                                    React.createElement(Eye, { className: "w-3 h-3" }),
                                    React.createElement("span", null, "Quick Peek"))),
                            React.createElement("div", { className: "flex items-center gap-1" },
                                React.createElement("button", { type: "button", onClick: () => handleOpenFrontStyleModal(gal), style: { color: effectiveTextColor }, className: "p-1.5 opacity-80 hover:opacity-100", title: "Card Style & Custom Overlay Colors" },
                                    React.createElement(Palette, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => onDuplicateGallery(gal.id), style: { color: effectiveTextColor }, className: "p-1.5 opacity-80 hover:opacity-100", title: "Duplicate Gallery" },
                                    React.createElement(Copy, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => onUpdateGallery({
                                        ...gal,
                                        archived: !gal.archived,
                                        updatedAt: new Date().toISOString(),
                                    }), style: { color: effectiveTextColor }, className: "p-1.5 opacity-80 hover:opacity-100", title: gal.archived ? 'Restore Gallery' : 'Archive Gallery' },
                                    React.createElement(Archive, { className: "w-3.5 h-3.5" })),
                                React.createElement("button", { type: "button", onClick: () => setConfirmDeleteGalleryId(gal.id), style: { color: effectiveTextColor }, className: "p-1.5 opacity-80 hover:opacity-100", title: "Delete Gallery" },
                                    React.createElement(Trash2, { className: "w-3.5 h-3.5" }))))),
                        confirmDeleteGalleryId === gal.id && (React.createElement("div", { className: "p-2.5 rounded-lg bg-rose-950/90 border border-rose-500 text-white space-y-2" },
                            React.createElement("p", { className: "text-[11px]" },
                                "Delete \"",
                                gal.title,
                                "\"? Linked images remain safe in your Central Image Library."),
                            React.createElement("div", { className: "flex gap-2" },
                                React.createElement("button", { type: "button", onClick: () => {
                                        onDeleteGallery(gal.id);
                                        setConfirmDeleteGalleryId(null);
                                    }, className: "px-2.5 py-1 text-[11px] font-medium bg-rose-600 text-white rounded-md" }, "Confirm Delete"),
                                React.createElement("button", { type: "button", onClick: () => setConfirmDeleteGalleryId(null), className: "px-2.5 py-1 text-[11px] border border-white/40 rounded-md" }, "Cancel"))))))))));
        }
        // ========================================================================
        // MODE B: STANDARD SPLIT CARD (Image frame on top + custom/themed card body below)
        // ========================================================================
        return (React.createElement("div", { key: gal.id, style: useCustom
                ? {
                    backgroundColor: effectiveOverlayColor,
                    color: effectiveTextColor,
                }
                : undefined, className: `group flex flex-col rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 shadow-xs hover:shadow-md transition-all overflow-hidden ${!useCustom ? 'bg-white dark:bg-zinc-950' : ''}` },
            React.createElement("div", { onClick: () => onSelectGallery(gal.id), style: isHero
                    ? { height: '360px' }
                    : dirDisplay.customHeightPx > 0
                        ? { height: `${dirDisplay.customHeightPx}px` }
                        : undefined, className: `relative ${isHero ? '' : dirAspectClass} bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer ${dirDisplay.imageFit === 'contain' ? 'flex items-center justify-center p-2' : ''}` },
                activePlate ? (React.createElement(ResilientImage, { src: activePlate.imageUrl, alt: activePlate.title || gal.title, title: activePlate.title || gal.title, focalPoint: activeSlideIdx === 0 ? gal.coverFocalPoint : undefined, fitMode: dirDisplay.imageFit, className: "w-full h-full transition-transform duration-500 group-hover:scale-[1.03]" })) : (React.createElement("div", { className: "w-full h-full flex flex-col items-center justify-center text-zinc-400 font-mono text-xs p-4 text-center" },
                    React.createElement(ImageIcon, { className: "w-6 h-6 mb-1.5 stroke-1" }),
                    React.createElement("span", null, gal.title))),
                renderInCardSliderControls(),
                React.createElement("div", { className: "absolute bottom-2 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 pointer-events-none" },
                    activePlate && totalSlides > 1 && effectiveInCardCarousel ? (React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-mono truncate max-w-[65%] backdrop-blur-xs" }, activePlate.title)) : (React.createElement("span", null)),
                    React.createElement("button", { type: "button", onClick: (e) => {
                            e.stopPropagation();
                            handleOpenQuickPeek(gal);
                        }, className: "pointer-events-auto px-2.5 py-1 rounded-md bg-black/70 hover:bg-black/90 text-white text-[11px] font-mono flex items-center gap-1 backdrop-blur-xs shadow-xs transition-all", title: "Quick Peek: View full image list & sliding carousel in modal" },
                        React.createElement(Eye, { className: "w-3 h-3" }),
                        React.createElement("span", null, "Quick Peek")))),
            hasCardBody && (React.createElement("div", { className: "p-5 flex-1 flex flex-col justify-between space-y-4" },
                (dirDisplay.showTitle ||
                    dirDisplay.showFavoriteBadge ||
                    dirDisplay.showDescription) && (React.createElement("div", { className: "space-y-1.5" },
                    (dirDisplay.showTitle || dirDisplay.showFavoriteBadge) && (React.createElement("div", { className: "flex items-start justify-between gap-2" },
                        dirDisplay.showTitle ? (React.createElement("button", { type: "button", onClick: () => onSelectGallery(gal.id), style: useCustom ? { color: effectiveTextColor } : undefined, className: `font-serif ${isHero ? 'text-2xl' : 'text-xl'} text-zinc-900 dark:text-zinc-100 hover:underline text-left leading-snug` }, gal.title)) : (React.createElement("span", null)),
                        React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
                            React.createElement("button", { type: "button", onClick: () => handleOpenQuickPeek(gal), style: useCustom ? { color: effectiveTextColor } : undefined, className: "p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors", title: "Quick Peek Gallery Carousel & Full Image List" },
                                React.createElement(Eye, { className: "w-3.5 h-3.5" })),
                            React.createElement("button", { type: "button", onClick: () => handleOpenFrontStyleModal(gal), style: useCustom ? { color: effectiveTextColor } : undefined, className: "p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors", title: "Customize Gallery Card Mode & Colors" },
                                React.createElement(Palette, { className: "w-3.5 h-3.5" })),
                            dirDisplay.showFavoriteBadge && (React.createElement("button", { type: "button", onClick: () => onUpdateGallery({
                                    ...gal,
                                    favorite: !gal.favorite,
                                    updatedAt: new Date().toISOString(),
                                }), className: `p-1 ${gal.favorite
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`, title: "Favorite Gallery" },
                                React.createElement(Heart, { className: `w-4 h-4 ${gal.favorite ? 'fill-current' : ''}` })))))),
                    dirDisplay.showDescription && (React.createElement("p", { style: useCustom ? { color: effectiveTextColor, opacity: 0.85 } : undefined, className: "text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed" }, gal.description || 'No description')))),
                (metaItems.length > 0 ||
                    (dirDisplay.showTags && gal.tags.length > 0) ||
                    dirDisplay.showActionFooter ||
                    confirmDeleteGalleryId === gal.id) && (React.createElement("div", { style: useCustom
                        ? { borderColor: hexToRgba(effectiveTextColor, 20) }
                        : undefined, className: "pt-3 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5" },
                    metaItems.length > 0 && (React.createElement("p", { style: useCustom ? { color: effectiveTextColor, opacity: 0.75 } : undefined, className: "text-[11px] font-mono text-zinc-500 truncate" }, metaItems.join(' · '))),
                    dirDisplay.showTags && gal.tags.length > 0 && (React.createElement("p", { style: useCustom ? { color: effectiveTextColor, opacity: 0.7 } : undefined, className: "text-[11px] font-mono text-zinc-400 truncate" }, gal.tags.map((t) => `#${t}`).join('  '))),
                    dirDisplay.showActionFooter && (React.createElement("div", { className: "flex items-center justify-between gap-2 pt-1" },
                        React.createElement("div", { className: "flex items-center gap-2" },
                            React.createElement("button", { type: "button", onClick: () => onSelectGallery(gal.id), style: useCustom ? { color: effectiveTextColor } : undefined, className: "text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline" }, "Open Collection \u2192"),
                            React.createElement("button", { type: "button", onClick: () => handleOpenQuickPeek(gal), style: useCustom
                                    ? {
                                        color: effectiveTextColor,
                                        borderColor: hexToRgba(effectiveTextColor, 35),
                                    }
                                    : undefined, className: "px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-600 dark:text-zinc-300 hover:border-zinc-900 dark:hover:border-zinc-400 flex items-center gap-1 transition-colors" },
                                React.createElement(Eye, { className: "w-3 h-3" }),
                                React.createElement("span", null, "Quick Peek"))),
                        React.createElement("div", { className: "flex items-center gap-1" },
                            React.createElement("button", { type: "button", onClick: () => handleOpenFrontStyleModal(gal), style: useCustom ? { color: effectiveTextColor } : undefined, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Card Style & Custom Overlay Colors" },
                                React.createElement(Palette, { className: "w-3.5 h-3.5" })),
                            React.createElement("button", { type: "button", onClick: () => onDuplicateGallery(gal.id), style: useCustom ? { color: effectiveTextColor } : undefined, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: "Duplicate Gallery (reuses image references)" },
                                React.createElement(Copy, { className: "w-3.5 h-3.5" })),
                            React.createElement("button", { type: "button", onClick: () => onUpdateGallery({
                                    ...gal,
                                    archived: !gal.archived,
                                    updatedAt: new Date().toISOString(),
                                }), style: useCustom ? { color: effectiveTextColor } : undefined, className: "p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100", title: gal.archived ? 'Restore Gallery' : 'Archive Gallery' },
                                React.createElement(Archive, { className: "w-3.5 h-3.5" })),
                            React.createElement("button", { type: "button", onClick: () => setConfirmDeleteGalleryId(gal.id), className: "p-1.5 text-zinc-500 hover:text-rose-600", title: "Delete Gallery" },
                                React.createElement(Trash2, { className: "w-3.5 h-3.5" }))))),
                    confirmDeleteGalleryId === gal.id && (React.createElement("div", { className: "p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 space-y-2" },
                        React.createElement("p", { className: "text-[11px] text-rose-900 dark:text-rose-200" },
                            "Delete \"",
                            gal.title,
                            "\"? Linked images remain safe in your Central Image Library."),
                        React.createElement("div", { className: "flex gap-2" },
                            React.createElement("button", { type: "button", onClick: () => {
                                    onDeleteGallery(gal.id);
                                    setConfirmDeleteGalleryId(null);
                                }, className: "px-2.5 py-1 text-[11px] font-medium rounded-md bg-rose-600 text-white" }, "Confirm Delete"),
                            React.createElement("button", { type: "button", onClick: () => setConfirmDeleteGalleryId(null), className: "px-2.5 py-1 text-[11px] rounded-md border border-zinc-300 dark:border-zinc-700" }, "Cancel"))))))))));
    };
    return (React.createElement("div", { className: "space-y-6 vlrs-galleries-page" },
        React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800 vlrs-gallery-header" },
            React.createElement("div", null,
                React.createElement("p", { className: "text-xs font-mono uppercase tracking-widest text-zinc-500" }, "Curated Collections"),
                React.createElement("h1", { className: "font-serif text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-100 mt-1" }, "Galleries Studio")),
            React.createElement("div", { className: "flex flex-wrap items-center gap-2 vlrs-gallery-view-actions" },
                React.createElement("div", { className: "inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden" }, [
                    { id: 'grid', label: 'Grid' },
                    { id: 'carousel', label: 'Carousel' },
                    { id: 'hero_and_grid', label: 'Hero + Grid' },
                ].map((mode) => (React.createElement("button", { key: mode.id, type: "button", onClick: () => setDirDisplay((d) => ({ ...d, directoryLayout: mode.id })), className: `px-3 py-2 text-xs font-mono transition-colors ${dirDisplay.directoryLayout === mode.id
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}` }, mode.label)))),
                React.createElement("div", { className: "inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden" },
                    React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({ ...d, cardStyleMode: 'standard' })), className: `px-2.5 py-2 text-xs font-mono transition-colors ${dirDisplay.cardStyleMode === 'standard'
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`, title: "Standard Split Card: Image above, text panel below" }, "Split Card"),
                    React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({ ...d, cardStyleMode: 'full_overlay' })), className: `px-2.5 py-2 text-xs font-mono flex items-center gap-1 transition-colors ${dirDisplay.cardStyleMode === 'full_overlay'
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`, title: "Full-Box Image Mode: Cover image fills 100% of card box with custom colored text overlay" },
                        React.createElement(Layers, { className: "w-3.5 h-3.5" }),
                        "Full-Box Overlay")),
                React.createElement("button", { type: "button", onClick: () => setIsDirectoryDisplayPanelOpen((o) => !o), className: `px-3 py-2 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors ${isDirectoryDisplayPanelOpen
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                        : 'bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-900'}` },
                    React.createElement(Sliders, { className: "w-3.5 h-3.5" }),
                    "Card Display & Colors"),
                React.createElement("button", { type: "button", onClick: () => setShowArchived((s) => !s), className: `px-3 py-2 text-xs font-mono rounded-md border transition-colors ${showArchived
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                        : 'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'}` }, showArchived ? 'Showing Archived' : 'Active Galleries'),
                React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(true), className: "px-4 py-2 text-xs font-medium rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 flex items-center gap-1.5" },
                    React.createElement(FolderPlus, { className: "w-3.5 h-3.5" }),
                    "New Gallery"))),
        React.createElement("div", { className: "flex flex-col md:flex-row gap-3 vlrs-gallery-filter-toolbar" },
            React.createElement("div", { className: "relative flex-1 vlrs-gallery-search" },
                React.createElement(Search, { className: "w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" }),
                React.createElement("input", { type: "text", value: searchQuery, onChange: (e) => setSearchQuery(e.target.value), placeholder: "Search galleries by title, description, or tag...", className: "w-full pl-9 pr-3 py-2 text-xs rounded-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900" })),
            React.createElement("div", { className: "flex flex-wrap items-center gap-2 vlrs-gallery-filter-actions" },
                React.createElement("select", { value: categoryFilter, onChange: (e) => setCategoryFilter(e.target.value), className: "px-3 py-2 text-xs rounded-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100" },
                    React.createElement("option", { value: "all" }, "All Categories"),
                    Array.from(new Set(galleries.map((g) => g.category))).map((cat) => (React.createElement("option", { key: cat, value: cat }, cat)))),
                React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({
                        ...d,
                        inCardCarouselEnabled: !d.inCardCarouselEnabled,
                    })), className: `px-3 py-2 text-xs font-mono rounded-md border flex items-center gap-1.5 transition-colors ${dirDisplay.inCardCarouselEnabled
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 font-semibold'
                        : 'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'}`, title: "Enable interactive multi-image slider inside each gallery card" },
                    "In-Card Slider: ",
                    dirDisplay.inCardCarouselEnabled ? 'ON' : 'OFF'),
                React.createElement("div", { className: "inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden" },
                    React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({ ...d, imageFit: 'cover' })), className: `px-2.5 py-2 text-xs font-mono flex items-center gap-1 ${dirDisplay.imageFit === 'cover'
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400'}`, title: "Cover: Fill gallery card cover frame" },
                        React.createElement(Maximize2, { className: "w-3 h-3" }),
                        "Cover"),
                    React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({ ...d, imageFit: 'contain' })), className: `px-2.5 py-2 text-xs font-mono flex items-center gap-1 ${dirDisplay.imageFit === 'contain'
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400'}`, title: "Fit: Show full uncropped cover image" },
                        React.createElement(Minimize2, { className: "w-3 h-3" }),
                        "Fit")),
                React.createElement("div", { className: "inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden" },
                    React.createElement("span", { className: "px-2 text-[10px] font-mono uppercase text-zinc-400" }, "Size"),
                    ['sm', 'md', 'lg', 'xl'].map((sz) => (React.createElement("button", { key: sz, type: "button", onClick: () => setDirDisplay((d) => ({ ...d, cardSize: sz })), className: `px-2 py-2 text-xs font-mono uppercase ${dirDisplay.cardSize === sz
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400'}` }, sz)))))),
        isDirectoryDisplayPanelOpen && (React.createElement("div", { className: "p-5 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 space-y-5 shadow-xs vlrs-gallery-display-panel" },
            React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-200 dark:border-zinc-800" },
                React.createElement("div", null,
                    React.createElement("h3", { className: "font-serif text-lg text-zinc-900 dark:text-zinc-100" }, "Gallery Collection Cards \u2014 Carousel, Full-Box Overlay Colors & Front Data"),
                    React.createElement("p", { className: "text-xs text-zinc-500" }, "Configure global front-page defaults. Individual galleries can also override card mode and colors via the palette icon on each card.")),
                React.createElement("button", { type: "button", onClick: () => setDirDisplay(DEFAULT_DIRECTORY_DISPLAY), className: "text-xs font-mono text-zinc-500 underline self-start sm:self-auto" }, "Reset Defaults")),
            React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-12 gap-6" },
                React.createElement("div", { className: "lg:col-span-4 space-y-3" },
                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "1. Dimensions, Aspect Ratio & Carousel"),
                    React.createElement("div", { className: "flex flex-wrap gap-1.5" }, [
                        { id: '16:10', label: '16:10 Editorial' },
                        { id: '4:3', label: '4:3 Classic' },
                        { id: '1:1', label: '1:1 Square' },
                        { id: '16:9', label: '16:9 Wide' },
                        { id: '3:4', label: '3:4 Portrait' },
                    ].map((ar) => (React.createElement("button", { key: ar.id, type: "button", onClick: () => setDirDisplay((d) => ({
                            ...d,
                            aspectRatio: ar.id,
                            customHeightPx: 0,
                        })), className: `px-2.5 py-1 text-xs font-mono rounded border ${dirDisplay.aspectRatio === ar.id && dirDisplay.customHeightPx === 0
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                            : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'}` }, ar.label)))),
                    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1" },
                        React.createElement("div", null,
                            React.createElement("div", { className: "flex justify-between text-[11px] font-mono text-zinc-500 mb-1" },
                                React.createElement("span", null, "Fixed Card/Cover Height"),
                                React.createElement("span", { className: "tabular-nums" }, dirDisplay.customHeightPx > 0
                                    ? `${dirDisplay.customHeightPx}px`
                                    : 'Auto Aspect')),
                            React.createElement("div", { className: "flex items-center gap-2" },
                                React.createElement("input", { type: "range", min: 0, max: 520, step: 20, value: dirDisplay.customHeightPx, onChange: (e) => setDirDisplay((d) => ({
                                        ...d,
                                        customHeightPx: Number(e.target.value),
                                    })), className: "w-full" }),
                                dirDisplay.customHeightPx > 0 && (React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({ ...d, customHeightPx: 0 })), className: "text-[10px] font-mono underline" }, "Auto")))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-[11px] font-mono text-zinc-500 mb-1" }, "Grid Spacing (Gap)"),
                            React.createElement("select", { value: dirDisplay.gridGap, onChange: (e) => setDirDisplay((d) => ({
                                    ...d,
                                    gridGap: e.target.value,
                                })), className: "w-full px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "tight" }, "Tight"),
                                React.createElement("option", { value: "normal" }, "Normal"),
                                React.createElement("option", { value: "relaxed" }, "Relaxed")))),
                    React.createElement("div", { className: "pt-2 border-t border-zinc-100 dark:border-zinc-900 space-y-2" },
                        React.createElement("div", { className: "flex items-center justify-between text-[11px] font-mono text-zinc-500" },
                            React.createElement("span", null, "Custom Carousel Speed"),
                            React.createElement("span", { className: "tabular-nums font-semibold text-zinc-900 dark:text-zinc-100" },
                                ((dirDisplay.carouselSpeedMs || 3500) / 1000).toFixed(1),
                                "s / slide")),
                        React.createElement("div", { className: "flex flex-wrap gap-1" }, CAROUSEL_SPEED_PRESETS.map((sp) => (React.createElement("button", { key: sp.ms, type: "button", onClick: () => setDirDisplay((d) => ({ ...d, carouselSpeedMs: sp.ms })), className: `px-2 py-0.5 text-[10px] font-mono rounded-md border transition-colors ${dirDisplay.carouselSpeedMs === sp.ms
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 font-semibold'
                                : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}` }, sp.label)))),
                        React.createElement("input", { type: "range", min: 1000, max: 10000, step: 500, value: dirDisplay.carouselSpeedMs || 3500, onChange: (e) => setDirDisplay((d) => ({
                                ...d,
                                carouselSpeedMs: Number(e.target.value),
                            })), className: "w-full", "aria-label": "Custom Carousel Speed Milliseconds" }))),
                React.createElement("div", { className: "lg:col-span-4 space-y-3 border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 pt-4 lg:pt-0 lg:pl-6" },
                    React.createElement("div", { className: "flex items-center justify-between" },
                        React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "2. Full-Box Image & Custom Overlay Colors"),
                        React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({
                                ...d,
                                cardStyleMode: d.cardStyleMode === 'full_overlay' ? 'standard' : 'full_overlay',
                            })), className: `px-2 py-0.5 text-[11px] font-mono rounded border ${dirDisplay.cardStyleMode === 'full_overlay'
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'}` }, dirDisplay.cardStyleMode === 'full_overlay'
                            ? 'Full-Box Active'
                            : 'Enable Full-Box')),
                    React.createElement("div", { className: "flex flex-wrap gap-1.5" }, OVERLAY_COLOR_PRESETS.map((preset) => (React.createElement("button", { key: preset.id, type: "button", onClick: () => setDirDisplay((d) => ({
                            ...d,
                            cardStyleMode: 'full_overlay',
                            overlayTextColor: preset.textColor,
                            overlayGradientColor: preset.overlayColor,
                            overlayOpacity: preset.opacity,
                        })), className: "px-2 py-1 rounded text-[11px] font-mono border border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 hover:border-zinc-500 transition-colors" },
                        React.createElement("span", { className: "w-3 h-3 rounded-full border border-black/20 shrink-0", style: {
                                backgroundColor: preset.overlayColor,
                                boxShadow: `inset 0 0 0 2px ${preset.textColor}`,
                            } }),
                        React.createElement("span", null, preset.label))))),
                    React.createElement("div", { className: "grid grid-cols-3 gap-2.5 pt-1" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "Text Color"),
                            React.createElement("div", { className: "flex items-center gap-1.5" },
                                React.createElement("input", { type: "color", value: dirDisplay.overlayTextColor, onChange: (e) => setDirDisplay((d) => ({
                                        ...d,
                                        overlayTextColor: e.target.value,
                                    })), className: "w-7 h-7 rounded border border-zinc-300 dark:border-zinc-700 cursor-pointer bg-transparent", "aria-label": "Global Overlay Text Color" }),
                                React.createElement("span", { className: "text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400" }, dirDisplay.overlayTextColor))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "Overlay Scrim"),
                            React.createElement("div", { className: "flex items-center gap-1.5" },
                                React.createElement("input", { type: "color", value: dirDisplay.overlayGradientColor, onChange: (e) => setDirDisplay((d) => ({
                                        ...d,
                                        overlayGradientColor: e.target.value,
                                    })), className: "w-7 h-7 rounded border border-zinc-300 dark:border-zinc-700 cursor-pointer bg-transparent", "aria-label": "Global Overlay Gradient Color" }),
                                React.createElement("span", { className: "text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400" }, dirDisplay.overlayGradientColor))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "flex justify-between text-[10px] font-mono uppercase text-zinc-500 mb-1" },
                                React.createElement("span", null, "Opacity"),
                                React.createElement("span", { className: "tabular-nums" },
                                    dirDisplay.overlayOpacity,
                                    "%")),
                            React.createElement("input", { type: "range", min: 0, max: 95, step: 5, value: dirDisplay.overlayOpacity, onChange: (e) => setDirDisplay((d) => ({
                                    ...d,
                                    overlayOpacity: Number(e.target.value),
                                })), className: "w-full mt-1.5", "aria-label": "Global Overlay Backdrop Opacity" })))),
                React.createElement("div", { className: "lg:col-span-4 space-y-3 border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 pt-4 lg:pt-0 lg:pl-6" },
                    React.createElement("span", { className: "block text-xs font-mono uppercase text-zinc-500" }, "3. What Data Shown on Gallery Card Front"),
                    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs" }, [
                        { key: 'showTitle', label: 'Gallery Title' },
                        { key: 'showFavoriteBadge', label: 'Favorite Heart' },
                        { key: 'showDescription', label: 'Description' },
                        { key: 'showPlateCount', label: 'Plate Count' },
                        { key: 'showCategory', label: 'Category' },
                        { key: 'showTags', label: 'Tags (#tag)' },
                        { key: 'showLayoutMode', label: 'Layout Mode' },
                        { key: 'showUpdatedDate', label: 'Updated Date' },
                        { key: 'showActionFooter', label: 'Action Footer' },
                    ].map((item) => (React.createElement("label", { key: item.key, className: "flex items-center gap-2 p-2 rounded bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                        React.createElement("input", { type: "checkbox", checked: Boolean(dirDisplay[item.key]), onChange: (e) => setDirDisplay((d) => ({
                                ...d,
                                [item.key]: e.target.checked,
                            })) }),
                        React.createElement("span", { className: "truncate" }, item.label))))))))),
        filteredGalleries.length === 0 ? (React.createElement("div", { className: "p-12 border border-dashed border-zinc-300 dark:border-zinc-800 text-center space-y-3" },
            React.createElement("p", { className: "text-sm text-zinc-500" }, "No galleries match the current filter criteria."),
            React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(true), className: "px-4 py-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Create First Gallery"))) : (React.createElement("div", { className: "space-y-8" },
            (dirDisplay.directoryLayout === 'carousel' ||
                dirDisplay.directoryLayout === 'hero_and_grid') && (React.createElement("div", { className: "p-5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-4" },
                React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-3" },
                    React.createElement("div", { className: "flex items-center gap-2.5" },
                        React.createElement("span", { className: "px-2.5 py-1 rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-mono text-[11px] uppercase tracking-wider" }, "Gallery Showcase Carousel"),
                        React.createElement("span", { className: "text-xs font-mono text-zinc-500 tabular-nums" },
                            "Collection ",
                            (directoryCarouselIndex % filteredGalleries.length) + 1,
                            " of",
                            ' ',
                            filteredGalleries.length)),
                    React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                        React.createElement("div", { className: "flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement("span", { className: "text-[10px] font-mono uppercase text-zinc-500" }, "Speed"),
                            React.createElement("input", { type: "range", min: 1000, max: 10000, step: 500, value: dirDisplay.carouselSpeedMs || 3500, onChange: (e) => setDirDisplay((d) => ({
                                    ...d,
                                    carouselSpeedMs: Number(e.target.value),
                                })), className: "w-20", "aria-label": "Carousel Speed" }),
                            React.createElement("span", { className: "text-[11px] font-mono tabular-nums text-zinc-800 dark:text-zinc-200" },
                                ((dirDisplay.carouselSpeedMs || 3500) / 1000).toFixed(1),
                                "s")),
                        React.createElement("button", { type: "button", onClick: () => setDirDisplay((d) => ({
                                ...d,
                                carouselAutoPlay: !d.carouselAutoPlay,
                            })), className: `px-2.5 py-1.5 rounded-lg text-xs font-mono border flex items-center gap-1.5 transition-colors ${dirDisplay.carouselAutoPlay
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}` }, dirDisplay.carouselAutoPlay ? (React.createElement(React.Fragment, null,
                            React.createElement(Pause, { className: "w-3 h-3" }),
                            "Auto-Cycle ON")) : (React.createElement(React.Fragment, null,
                            React.createElement(Play, { className: "w-3 h-3" }),
                            "Auto-Cycle"))),
                        React.createElement("button", { type: "button", onClick: () => setDirectoryCarouselIndex((prev) => (prev - 1 + filteredGalleries.length) % filteredGalleries.length), className: "p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 text-zinc-700 dark:text-zinc-300", title: "Previous Gallery Collection", "aria-label": "Previous Gallery Collection" },
                            React.createElement(ChevronLeft, { className: "w-4 h-4" })),
                        React.createElement("button", { type: "button", onClick: () => setDirectoryCarouselIndex((prev) => (prev + 1) % filteredGalleries.length), className: "p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 text-zinc-700 dark:text-zinc-300", title: "Next Gallery Collection", "aria-label": "Next Gallery Collection" },
                            React.createElement(ChevronRight, { className: "w-4 h-4" })))),
                React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch" },
                    React.createElement("div", { className: "lg:col-span-8" }, renderDirectoryGalleryCard(filteredGalleries[directoryCarouselIndex % filteredGalleries.length], { isHeroStage: true })),
                    React.createElement("div", { className: "lg:col-span-4 flex flex-col justify-between space-y-2 max-h-[440px] overflow-y-auto pr-1" },
                        React.createElement("div", { className: "space-y-2" },
                            React.createElement("span", { className: "block text-[11px] font-mono uppercase tracking-wider text-zinc-500" },
                                "Jump to Collection (",
                                filteredGalleries.length,
                                ")"),
                            filteredGalleries.map((gal, idx) => {
                                const isCurrent = idx === directoryCarouselIndex % filteredGalleries.length;
                                const plates = getGalleryOrderedPlates(gal);
                                const thumb = plates[0];
                                return (React.createElement("button", { key: gal.id, type: "button", onClick: () => setDirectoryCarouselIndex(idx), className: `w-full p-2.5 rounded-xl border text-left flex items-center gap-3 transition-all ${isCurrent
                                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100/90 dark:bg-zinc-900 shadow-xs'
                                        : 'border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-400'}` },
                                    React.createElement("div", { className: "w-16 h-12 rounded-lg overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0" }, thumb ? (React.createElement(ResilientImage, { src: thumb.imageUrl, alt: gal.title, className: "w-full h-full object-cover" })) : null),
                                    React.createElement("div", { className: "min-w-0 flex-1" },
                                        React.createElement("p", { className: "font-serif text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate" }, gal.title),
                                        React.createElement("p", { className: "text-[11px] font-mono text-zinc-500 truncate" },
                                            plates.length,
                                            " plates \u00B7 ",
                                            gal.category))));
                            })),
                        React.createElement("div", { className: "pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500" },
                            React.createElement("button", { type: "button", onClick: () => handleOpenQuickPeek(filteredGalleries[directoryCarouselIndex % filteredGalleries.length]), className: "px-2.5 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 flex items-center gap-1 hover:border-zinc-900" },
                                React.createElement(Eye, { className: "w-3 h-3" }),
                                React.createElement("span", null, "Quick Peek")),
                            React.createElement("button", { type: "button", onClick: () => onSelectGallery(filteredGalleries[directoryCarouselIndex % filteredGalleries.length].id), className: "text-zinc-900 dark:text-zinc-100 font-semibold underline" }, "Enter Gallery \u2192")))))),
            (dirDisplay.directoryLayout === 'grid' ||
                dirDisplay.directoryLayout === 'hero_and_grid') && (React.createElement("div", { className: `grid ${dirGridCols} ${dirGapClass}` }, filteredGalleries.map((gal) => renderDirectoryGalleryCard(gal)))))),
        styleModalGalleryId && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
            React.createElement("div", { className: "w-full max-w-lg rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-5 shadow-xl" },
                React.createElement("div", { className: "flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                    React.createElement("div", null,
                        React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Gallery Front Card Style & Custom Colors"),
                        React.createElement("p", { className: "text-xs text-zinc-500" },
                            "Customize how \"",
                            galleries.find((g) => g.id === styleModalGalleryId)?.title,
                            "\" appears on the Galleries front page.")),
                    React.createElement("button", { type: "button", onClick: () => setStyleModalGalleryId(null), className: "text-xs font-mono text-zinc-500 hover:text-zinc-900" }, "CLOSE")),
                React.createElement("div", { className: "space-y-4" },
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1.5" }, "Card Layout Mode"),
                        React.createElement("div", { className: "grid grid-cols-3 gap-2" }, [
                            { id: 'inherit', label: 'Use Global Default' },
                            { id: 'full_overlay', label: 'Full-Box Overlay' },
                            { id: 'standard', label: 'Standard Split Card' },
                        ].map((opt) => (React.createElement("button", { key: opt.id, type: "button", onClick: () => setDraftFrontStyle((prev) => ({ ...prev, cardMode: opt.id })), className: `py-2 px-2.5 text-xs font-mono rounded border transition-colors ${draftFrontStyle.cardMode === opt.id
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 font-semibold'
                                : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'}` }, opt.label))))),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1.5" }, "In-Card Image Slider"),
                        React.createElement("div", { className: "grid grid-cols-3 gap-2" }, [
                            { id: 'inherit', label: 'Inherit Global' },
                            { id: 'on', label: 'Always Enabled' },
                            { id: 'off', label: 'Cover Only (Off)' },
                        ].map((opt) => (React.createElement("button", { key: opt.id, type: "button", onClick: () => setDraftFrontStyle((prev) => ({
                                ...prev,
                                enableInCardCarousel: opt.id,
                            })), className: `py-1.5 px-2.5 text-xs font-mono rounded border transition-colors ${draftFrontStyle.enableInCardCarousel === opt.id
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 font-semibold'
                                : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'}` }, opt.label))))),
                    React.createElement("div", { className: "p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3" },
                        React.createElement("label", { className: "flex items-center justify-between cursor-pointer" },
                            React.createElement("span", { className: "text-xs font-medium text-zinc-900 dark:text-zinc-100" }, "Use Custom Text & Overlay Colors for This Gallery"),
                            React.createElement("input", { type: "checkbox", checked: draftFrontStyle.useCustomColors, onChange: (e) => setDraftFrontStyle((prev) => ({
                                    ...prev,
                                    useCustomColors: e.target.checked,
                                })) })),
                        draftFrontStyle.useCustomColors && (React.createElement("div", { className: "space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800" },
                            React.createElement("div", { className: "flex flex-wrap gap-1.5" }, OVERLAY_COLOR_PRESETS.map((preset) => (React.createElement("button", { key: preset.id, type: "button", onClick: () => setDraftFrontStyle((prev) => ({
                                    ...prev,
                                    textColor: preset.textColor,
                                    overlayColor: preset.overlayColor,
                                    overlayOpacity: preset.opacity,
                                })), className: "px-2 py-1 rounded text-[10px] font-mono border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 flex items-center gap-1" },
                                React.createElement("span", { className: "w-2.5 h-2.5 rounded-full", style: { backgroundColor: preset.overlayColor } }),
                                React.createElement("span", null, preset.label))))),
                            React.createElement("div", { className: "grid grid-cols-3 gap-3" },
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "Text Color"),
                                    React.createElement("div", { className: "flex items-center gap-1.5" },
                                        React.createElement("input", { type: "color", value: draftFrontStyle.textColor, onChange: (e) => setDraftFrontStyle((prev) => ({
                                                ...prev,
                                                textColor: e.target.value,
                                            })), className: "w-7 h-7 rounded border border-zinc-300 cursor-pointer" }),
                                        React.createElement("span", { className: "text-xs font-mono uppercase" }, draftFrontStyle.textColor))),
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "Overlay Color"),
                                    React.createElement("div", { className: "flex items-center gap-1.5" },
                                        React.createElement("input", { type: "color", value: draftFrontStyle.overlayColor, onChange: (e) => setDraftFrontStyle((prev) => ({
                                                ...prev,
                                                overlayColor: e.target.value,
                                            })), className: "w-7 h-7 rounded border border-zinc-300 cursor-pointer" }),
                                        React.createElement("span", { className: "text-xs font-mono uppercase" }, draftFrontStyle.overlayColor))),
                                React.createElement("div", null,
                                    React.createElement("label", { className: "flex justify-between text-[10px] font-mono uppercase text-zinc-500 mb-1" },
                                        React.createElement("span", null, "Opacity"),
                                        React.createElement("span", { className: "tabular-nums" },
                                            draftFrontStyle.overlayOpacity,
                                            "%")),
                                    React.createElement("input", { type: "range", min: 0, max: 95, step: 5, value: draftFrontStyle.overlayOpacity, onChange: (e) => setDraftFrontStyle((prev) => ({
                                            ...prev,
                                            overlayOpacity: Number(e.target.value),
                                        })), className: "w-full mt-1.5" }))))))),
                React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                    React.createElement("button", { type: "button", onClick: () => setStyleModalGalleryId(null), className: "px-4 py-2 text-xs rounded border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                    React.createElement("button", { type: "button", onClick: handleSaveFrontStyleModal, className: "px-4 py-2 text-xs font-medium rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Save Card Style"))))),
        isCreateOpen && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" },
            React.createElement("form", { onSubmit: handleCreateSubmit, className: "w-full max-w-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4" },
                React.createElement("div", { className: "flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3" },
                    React.createElement("h3", { className: "font-serif text-xl text-zinc-900 dark:text-zinc-100" }, "Create New Curated Gallery"),
                    React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(false), className: "text-xs font-mono text-zinc-500" }, "CLOSE")),
                React.createElement("div", { className: "space-y-3" },
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Title *"),
                        React.createElement("input", { type: "text", required: true, value: newTitle, onChange: (e) => setNewTitle(e.target.value), placeholder: "e.g. Nordic Minimalist Facades", className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Description"),
                        React.createElement("textarea", { rows: 2, value: newDesc, onChange: (e) => setNewDesc(e.target.value), placeholder: "Curatorial thesis or visual reference notes...", className: "w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Category"),
                            React.createElement("input", { type: "text", value: newCategory, onChange: (e) => setNewCategory(e.target.value), list: "gallery-categories-datalist", className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" }),
                            React.createElement("datalist", { id: "gallery-categories-datalist" }, categories.map((c) => (React.createElement("option", { key: c.id, value: c.name }))))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Default Layout Mode"),
                            React.createElement("select", { value: newLayout, onChange: (e) => setNewLayout(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("option", { value: "masonry" }, "Masonry Grid"),
                                React.createElement("option", { value: "standard_grid" }, "Standard Grid"),
                                React.createElement("option", { value: "compact_grid" }, "Compact Grid"),
                                React.createElement("option", { value: "list" }, "Detailed List"),
                                React.createElement("option", { value: "moodboard" }, "Moodboard")))),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Tags (comma separated)"),
                        React.createElement("input", { type: "text", value: newTagsText, onChange: (e) => setNewTagsText(e.target.value), placeholder: "architecture, monolith, daylight", className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-mono uppercase text-zinc-500 mb-1" }, "Cover Image (Optional \u2014 reusable across galleries)"),
                        React.createElement("select", { value: newCoverId, onChange: (e) => setNewCoverId(e.target.value), className: "w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement("option", { value: "" }, "Default Architectural Placeholder"),
                            assets.map((a) => (React.createElement("option", { key: a.id, value: a.id },
                                a.title,
                                " (",
                                a.originalFilename,
                                ")")))))),
                React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800" },
                    React.createElement("button", { type: "button", onClick: () => setIsCreateOpen(false), className: "px-4 py-2 text-xs rounded-md border border-zinc-300 dark:border-zinc-700" }, "Cancel"),
                    React.createElement("button", { type: "submit", className: "px-4 py-2 text-xs font-medium rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900" }, "Create Gallery"))))),
        quickPeekGallery && (() => {
            const totalQuickPlates = quickPeekOrderedPlates.length;
            const safeQuickIdx = totalQuickPlates > 0 ? quickPeekSlideIndex % totalQuickPlates : 0;
            const activeQuickPlate = quickPeekOrderedPlates[safeQuickIdx];
            const useCustom = Boolean(quickPeekGallery.frontCardStyle?.useCustomColors);
            const effectiveTextColor = useCustom
                ? quickPeekGallery.frontCardStyle.textColor
                : dirDisplay.overlayTextColor;
            const effectiveOverlayColor = useCustom
                ? quickPeekGallery.frontCardStyle.overlayColor
                : dirDisplay.overlayGradientColor;
            const effectiveOpacity = useCustom
                ? quickPeekGallery.frontCardStyle.overlayOpacity
                : dirDisplay.overlayOpacity;
            const bottomRgba = hexToRgba(effectiveOverlayColor, effectiveOpacity);
            const midRgba = hexToRgba(effectiveOverlayColor, Math.round(effectiveOpacity * 0.65));
            const topRgba = hexToRgba(effectiveOverlayColor, Math.round(effectiveOpacity * 0.18));
            return (React.createElement("div", { onClick: () => setQuickPeekGalleryId(null), className: "fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6" },
                React.createElement("div", { onClick: (e) => e.stopPropagation(), className: "w-full max-w-6xl max-h-[92vh] rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden" },
                    React.createElement("div", { className: "p-4 sm:px-6 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/70 dark:bg-zinc-900/50" },
                        React.createElement("div", { className: "flex items-center gap-3 min-w-0" },
                            React.createElement("span", { className: "px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 shrink-0" },
                                React.createElement(Eye, { className: "w-3.5 h-3.5" }),
                                "Quick Peek"),
                            React.createElement("div", { className: "min-w-0" },
                                React.createElement("h2", { className: "font-serif text-xl sm:text-2xl text-zinc-900 dark:text-zinc-100 truncate" }, quickPeekGallery.title),
                                React.createElement("p", { className: "text-xs font-mono text-zinc-500 truncate" },
                                    quickPeekGallery.category,
                                    " \u00B7 ",
                                    totalQuickPlates,
                                    " plates \u00B7 Custom Overlay (",
                                    effectiveTextColor,
                                    " on ",
                                    effectiveOverlayColor,
                                    " @ ",
                                    effectiveOpacity,
                                    "%)"))),
                        React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
                            totalQuickPlates > 1 && (React.createElement("button", { type: "button", onClick: () => setQuickPeekAutoPlay((a) => !a), className: `px-2.5 py-1.5 rounded-lg text-xs font-mono border flex items-center gap-1.5 transition-colors ${quickPeekAutoPlay
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                    : 'bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'}` }, quickPeekAutoPlay ? (React.createElement(React.Fragment, null,
                                React.createElement(Pause, { className: "w-3.5 h-3.5" }),
                                React.createElement("span", null, "Playing"))) : (React.createElement(React.Fragment, null,
                                React.createElement(Play, { className: "w-3.5 h-3.5" }),
                                React.createElement("span", null, "Auto-Slide"))))),
                            React.createElement("div", { className: "flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800" },
                                React.createElement("span", { className: "text-[10px] font-mono uppercase text-zinc-500" }, "Speed"),
                                React.createElement("input", { type: "range", min: 1000, max: 10000, step: 500, value: dirDisplay.carouselSpeedMs || 3500, onChange: (e) => setDirDisplay((d) => ({
                                        ...d,
                                        carouselSpeedMs: Number(e.target.value),
                                    })), className: "w-16 sm:w-20", "aria-label": "Quick Peek Carousel Speed" }),
                                React.createElement("span", { className: "text-[11px] font-mono tabular-nums text-zinc-800 dark:text-zinc-200" },
                                    ((dirDisplay.carouselSpeedMs || 3500) / 1000).toFixed(1),
                                    "s")),
                            React.createElement("div", { className: "inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden" },
                                React.createElement("button", { type: "button", onClick: () => setQuickPeekImageFit('cover'), className: `px-2 py-1.5 text-xs font-mono flex items-center gap-1 ${quickPeekImageFit === 'cover'
                                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                        : 'text-zinc-600 dark:text-zinc-400'}` },
                                    React.createElement(Maximize2, { className: "w-3 h-3" }),
                                    "Cover"),
                                React.createElement("button", { type: "button", onClick: () => setQuickPeekImageFit('contain'), className: `px-2 py-1.5 text-xs font-mono flex items-center gap-1 ${quickPeekImageFit === 'contain'
                                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                                        : 'text-zinc-600 dark:text-zinc-400'}` },
                                    React.createElement(Minimize2, { className: "w-3 h-3" }),
                                    "Fit")),
                            React.createElement("button", { type: "button", onClick: () => setQuickPeekShowOverlay((s) => !s), className: `px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors ${quickPeekShowOverlay
                                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                                    : 'bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}`, title: "Toggle custom color overlay info on slide stage" },
                                "Overlay: ",
                                quickPeekShowOverlay ? 'ON' : 'OFF'),
                            React.createElement("button", { type: "button", onClick: () => handleOpenFrontStyleModal(quickPeekGallery), className: "p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900", title: "Customize Overlay Colors for This Gallery" },
                                React.createElement(Palette, { className: "w-4 h-4" })),
                            React.createElement("button", { type: "button", onClick: () => {
                                    const targetId = quickPeekGallery.id;
                                    setQuickPeekGalleryId(null);
                                    onSelectGallery(targetId);
                                }, className: "px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90" }, "Enter Full Gallery \u2192"),
                            React.createElement("button", { type: "button", onClick: () => setQuickPeekGalleryId(null), className: "px-2.5 py-1.5 rounded-lg text-xs font-mono border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800" }, "CLOSE"))),
                    React.createElement("div", { className: "flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6" },
                        React.createElement("div", { className: "lg:col-span-7 flex flex-col space-y-3" },
                            React.createElement("div", { className: "relative flex-1 min-h-[360px] sm:min-h-[460px] rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 flex flex-col justify-end shadow-md" },
                                React.createElement("div", { onClick: () => activeQuickPlate && onOpenAssetViewer(activeQuickPlate.id), className: `absolute inset-0 cursor-pointer overflow-hidden ${quickPeekImageFit === 'contain'
                                        ? 'flex items-center justify-center p-3'
                                        : ''}` },
                                    activeQuickPlate ? (React.createElement(ResilientImage, { src: activeQuickPlate.imageUrl, alt: activeQuickPlate.title, title: activeQuickPlate.title, focalPoint: safeQuickIdx === 0
                                            ? quickPeekGallery.coverFocalPoint
                                            : undefined, fitMode: quickPeekImageFit, className: "w-full h-full transition-all duration-500" })) : (React.createElement("div", { className: "w-full h-full flex flex-col items-center justify-center text-zinc-400 font-mono text-xs" },
                                        React.createElement(ImageIcon, { className: "w-8 h-8 mb-2 stroke-1" }),
                                        React.createElement("span", null, "No plates linked to this gallery yet"))),
                                    quickPeekShowOverlay && (React.createElement("div", { className: "absolute inset-0 pointer-events-none transition-opacity duration-300", style: {
                                            background: `linear-gradient(to top, ${bottomRgba} 0%, ${midRgba} 52%, ${topRgba} 100%)`,
                                        } }))),
                                totalQuickPlates > 0 && (React.createElement("div", { className: "absolute top-3 inset-x-4 z-20 flex items-center justify-between gap-3" },
                                    React.createElement("div", { className: "flex items-center gap-1.5 flex-1 max-w-md" }, quickPeekOrderedPlates.map((plate, idx) => (React.createElement("button", { key: plate.id, type: "button", onClick: () => {
                                            setQuickPeekSlideIndex(idx);
                                            handleSetCardSlide(quickPeekGallery.id, idx);
                                        }, className: `vlrs-quickpeek-indicator h-1 flex-1 rounded-full transition-all ${idx === safeQuickIdx
                                            ? 'bg-white shadow-xs scale-y-125'
                                            : 'bg-white/40 hover:bg-white/75'}`, title: `Plate ${idx + 1}: ${plate.title}` })))),
                                    React.createElement("span", { className: "vlrs-quickpeek-counter px-2 py-0.5 rounded-md bg-black/70 text-white font-mono text-[10px] tabular-nums backdrop-blur-xs" },
                                        "Plate ",
                                        safeQuickIdx + 1,
                                        " / ",
                                        totalQuickPlates))),
                                totalQuickPlates > 1 && (React.createElement(React.Fragment, null,
                                    React.createElement("button", { type: "button", onClick: () => {
                                            const nextIdx = (safeQuickIdx - 1 + totalQuickPlates) % totalQuickPlates;
                                            setQuickPeekSlideIndex(nextIdx);
                                            handleSetCardSlide(quickPeekGallery.id, nextIdx);
                                        }, className: "vlrs-quickpeek-arrow absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/65 hover:bg-black/90 text-white flex items-center justify-center shadow-md transition-all", title: "Previous Plate (Left Arrow)", "aria-label": "Previous Plate" },
                                        React.createElement(ChevronLeft, { className: "w-5 h-5" })),
                                    React.createElement("button", { type: "button", onClick: () => {
                                            const nextIdx = (safeQuickIdx + 1) % totalQuickPlates;
                                            setQuickPeekSlideIndex(nextIdx);
                                            handleSetCardSlide(quickPeekGallery.id, nextIdx);
                                        }, className: "vlrs-quickpeek-arrow absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/65 hover:bg-black/90 text-white flex items-center justify-center shadow-md transition-all", title: "Next Plate (Right Arrow)", "aria-label": "Next Plate" },
                                        React.createElement(ChevronRight, { className: "w-4 h-4" })))),
                                quickPeekShowOverlay && (React.createElement("div", { style: { color: effectiveTextColor }, className: "relative z-10 p-5 sm:p-6 pt-16 space-y-2.5 pointer-events-none" },
                                    React.createElement("div", { className: "flex flex-wrap items-end justify-between gap-3 pointer-events-auto" },
                                        React.createElement("div", { className: "space-y-1 max-w-xl" },
                                            React.createElement("span", { style: { color: effectiveTextColor, opacity: 0.78 }, className: "text-[11px] font-mono uppercase tracking-wider block" },
                                                quickPeekGallery.title,
                                                " \u00B7 ",
                                                quickPeekGallery.category),
                                            React.createElement("h3", { className: "font-serif text-2xl sm:text-3xl font-medium leading-tight drop-shadow-xs" }, activeQuickPlate
                                                ? activeQuickPlate.title
                                                : quickPeekGallery.title),
                                            React.createElement("p", { style: { color: effectiveTextColor, opacity: 0.88 }, className: "text-xs sm:text-sm line-clamp-2 leading-relaxed" }, activeQuickPlate?.description ||
                                                quickPeekGallery.description ||
                                                'Curated visual reference plate')),
                                        activeQuickPlate && (React.createElement("button", { type: "button", onClick: () => onOpenAssetViewer(activeQuickPlate.id), style: {
                                                color: effectiveTextColor,
                                                borderColor: hexToRgba(effectiveTextColor, 40),
                                                backgroundColor: hexToRgba(effectiveTextColor, 15),
                                            }, className: "px-3 py-1.5 rounded-lg border text-xs font-mono backdrop-blur-xs hover:opacity-100 opacity-95 transition-opacity shrink-0" }, "Inspect Full Plate \u2197"))),
                                    activeQuickPlate && (React.createElement("div", { style: { borderColor: hexToRgba(effectiveTextColor, 24) }, className: "pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-mono pointer-events-auto" },
                                        React.createElement("span", { style: { color: effectiveTextColor, opacity: 0.85 } },
                                            "#",
                                            safeQuickIdx + 1,
                                            " \u00B7 ",
                                            activeQuickPlate.width,
                                            "\u00D7",
                                            activeQuickPlate.height,
                                            " \u00B7",
                                            ' ',
                                            activeQuickPlate.categories.join(', ') || 'Plate'),
                                        activeQuickPlate.tags.length > 0 && (React.createElement("div", { className: "flex flex-wrap gap-1" }, activeQuickPlate.tags.map((t) => (React.createElement("span", { key: t, style: {
                                                color: effectiveTextColor,
                                                backgroundColor: hexToRgba(effectiveTextColor, 16),
                                                borderColor: hexToRgba(effectiveTextColor, 30),
                                            }, className: "px-2 py-0.5 rounded-md text-[10px] border" },
                                            "#",
                                            t))))))))))),
                        React.createElement("div", { className: "lg:col-span-5 flex flex-col space-y-3 max-h-[520px]" },
                            React.createElement("div", { className: "flex items-center justify-between" },
                                React.createElement("span", { className: "text-xs font-mono uppercase tracking-wider text-zinc-500" },
                                    "Full Gallery Image List (",
                                    totalQuickPlates,
                                    " Plates)"),
                                React.createElement("span", { className: "text-[11px] font-mono text-zinc-400" }, "Click any box to slide")),
                            totalQuickPlates === 0 ? (React.createElement("div", { className: "p-8 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800 text-center text-xs text-zinc-500" }, "No visual plates in this gallery yet.")) : (React.createElement("div", { className: "flex-1 overflow-y-auto space-y-2.5 pr-1" }, quickPeekOrderedPlates.map((plate, idx) => {
                                const isCurrentSlide = idx === safeQuickIdx;
                                return (React.createElement("div", { key: plate.id, onClick: () => {
                                        setQuickPeekSlideIndex(idx);
                                        handleSetCardSlide(quickPeekGallery.id, idx);
                                    }, className: `group p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${isCurrentSlide
                                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100/90 dark:bg-zinc-900 shadow-xs'
                                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-zinc-400'}` },
                                    React.createElement("div", { className: "flex items-center gap-3 min-w-0" },
                                        React.createElement("span", { className: "text-xs font-mono text-zinc-400 w-6 tabular-nums shrink-0" },
                                            "#",
                                            idx + 1),
                                        React.createElement("div", { className: "w-20 h-14 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 shrink-0" },
                                            React.createElement(ResilientImage, { src: plate.imageUrl, alt: plate.title, fitMode: quickPeekImageFit, className: "w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" })),
                                        React.createElement("div", { className: "min-w-0" },
                                            React.createElement("p", { className: "font-serif text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate" }, plate.title),
                                            React.createElement("p", { className: "text-[11px] font-mono text-zinc-500 truncate" },
                                                plate.width,
                                                "\u00D7",
                                                plate.height,
                                                " \u00B7",
                                                ' ',
                                                plate.categories[0] || 'Plate'),
                                            plate.tags.length > 0 && (React.createElement("p", { className: "text-[10px] font-mono text-zinc-400 truncate mt-0.5" }, plate.tags.map((t) => `#${t}`).join('  '))))),
                                    React.createElement("div", { className: "flex items-center gap-1.5 shrink-0" },
                                        isCurrentSlide && (React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[10px] font-mono" }, "Active")),
                                        React.createElement("button", { type: "button", onClick: (e) => {
                                                e.stopPropagation();
                                                onOpenAssetViewer(plate.id);
                                            }, className: "px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-[11px] font-mono text-zinc-600 dark:text-zinc-300 hover:border-zinc-900", title: "Open Full Plate Inspector" }, "Inspect"))));
                            }))))))));
        })()));
};
