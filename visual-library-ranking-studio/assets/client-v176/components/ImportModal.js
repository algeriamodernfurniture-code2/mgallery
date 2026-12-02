import React, { useEffect, useMemo, useState } from '../wp-element-react.js';
import { AlertCircle, Bookmark, Check, CloudUpload, FileSpreadsheet, Globe, Database, Layers, Link2, Loader2, RefreshCw, Sparkles, Trash2, Upload, Wand2, X, } from '../icons.js';
import { buildImageAssetFromCandidate, buildWebpageBookmarkAsset, DirectUrlImportError, extractWebpageImageCandidates, fetchDirectImageUrlCandidate, fetchRemoteSheetCsvText, validateAndReadLocalImageFile, } from '../services/importService.js';
import { cleanImageUrl, DEFAULT_BULK_URL_OPTIONS, extractBulkUrlsFromInput, normalizeUrlKey, } from '../utils/urlCanonicalizer.js';
import { ResilientImage } from './ResilientImage.js';
const VB_DEFAULT_PUBLISHED_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQnburdtfAsoRtbDWy9Zmf4-pTocKNH6UopbpiaS0Ajh8eBPz4ve-bJr45QpJxcxvTp3aypq0wnXHIa/pub?gid=1795922484&single=true&output=csv';
export const ImportModal = ({ isOpen, onClose, settings, existingAssets, galleries, categories, defaultGalleryId = '', initialTab = 'direct_upload', onImportAssets, onBatchAddAssetsToGallery, onCleanExistingLibraryUrls, }) => {
    const [activeTab, setActiveTab] = useState(initialTab);
    const [candidates, setCandidates] = useState([]);
    const [customTitle, setCustomTitle] = useState('');
    const [description, setDescription] = useState('');
    const [selectedCategory, setSelectedCategory] = useState(categories[0]?.name || 'Architecture');
    const [tagInput, setTagInput] = useState('');
    const [notes, setNotes] = useState('');
    const [targetGalleryId, setTargetGalleryId] = useState(defaultGalleryId);
    const [imageUrlInput, setImageUrlInput] = useState('');
    const [webpageUrlInput, setWebpageUrlInput] = useState('');
    const [webpageResult, setWebpageResult] = useState(null);
    // Bulk URL & Sheet Studio State
    const [bulkSourceMode, setBulkSourceMode] = useState('multiline');
    const [bulkTextInput, setBulkTextInput] = useState('');
    const [sheetCsvUrl, setSheetCsvUrl] = useState(VB_DEFAULT_PUBLISHED_CSV_URL);
    const [csvUrlColumn, setCsvUrlColumn] = useState(2); // Column B (matches VB URL_COLUMN = 2)
    const [csvTitleColumn, setCsvTitleColumn] = useState(0);
    const [csvFirstDataRow, setCsvFirstDataRow] = useState(1); // Matches VB FIRST_DATA_ROW = 1
    const [urlTransformOpts, setUrlTransformOpts] = useState(DEFAULT_BULK_URL_OPTIONS);
    const [stagedRows, setStagedRows] = useState([]);
    const [bulkStatusFilter, setBulkStatusFilter] = useState('all');
    const [linkExistingDuplicatesToGallery, setLinkExistingDuplicatesToGallery] = useState(true);
    const [libraryCleanupMessage, setLibraryCleanupMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [uploadProgressText, setUploadProgressText] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [duplicateWarning, setDuplicateWarning] = useState(null);
    useEffect(() => {
        if (isOpen) {
            setTargetGalleryId(defaultGalleryId || '');
            if (initialTab) {
                setActiveTab(initialTab);
            }
        }
    }, [isOpen, defaultGalleryId, initialTab]);
    // Build fast lookup maps for existing library assets by canonical URL key and SHA-256 content hash
    const existingLibraryMaps = useMemo(() => {
        const byCanonicalUrl = new Map();
        const byContentHash = new Map();
        for (const asset of existingAssets) {
            if (asset.originalImageUrl) {
                const key = normalizeUrlKey(asset.originalImageUrl, urlTransformOpts);
                if (key && !byCanonicalUrl.has(key)) {
                    byCanonicalUrl.set(key, asset);
                }
            }
            if (asset.originalWebpageUrl) {
                const webKey = normalizeUrlKey(asset.originalWebpageUrl, urlTransformOpts);
                if (webKey && !byCanonicalUrl.has(webKey)) {
                    byCanonicalUrl.set(webKey, asset);
                }
            }
            if (asset.contentHash) {
                byContentHash.set(asset.contentHash, asset);
            }
        }
        return { byCanonicalUrl, byContentHash };
    }, [existingAssets, urlTransformOpts]);
    const checkHashDuplicate = (hash) => {
        if (!hash)
            return null;
        return existingLibraryMaps.byContentHash.get(hash) || null;
    };
    const checkCanonicalUrlDuplicate = (rawOrCleanedUrl) => {
        if (!rawOrCleanedUrl)
            return null;
        const key = normalizeUrlKey(rawOrCleanedUrl, urlTransformOpts);
        if (!key)
            return null;
        return existingLibraryMaps.byCanonicalUrl.get(key) || null;
    };
    const handleFileSelection = async (fileList) => {
        if (!fileList || fileList.length === 0)
            return;
        setErrorMessage('');
        setDuplicateWarning(null);
        setIsLoading(true);
        setUploadProgressText(`Validating ${fileList.length} file(s)...`);
        try {
            const validated = [];
            for (let i = 0; i < fileList.length; i++) {
                const file = fileList[i];
                setUploadProgressText(`Verifying signature & hashing (${i + 1}/${fileList.length}): ${file.name}`);
                const cand = await validateAndReadLocalImageFile(file, settings.importPreferences.maxFileSizeMb, settings.importPreferences.maxDimensionPx);
                const dup = checkHashDuplicate(cand.contentHash);
                if (dup) {
                    setDuplicateWarning(dup);
                    if (settings.importPreferences.rejectDuplicatesByHash) {
                        continue;
                    }
                }
                validated.push(cand);
            }
            setCandidates(validated);
            if (validated.length === 1) {
                setCustomTitle(validated[0].title);
            }
        }
        catch (err) {
            setErrorMessage(err?.message || 'File validation failed.');
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    const handleFetchDirectUrl = async (e) => {
        e.preventDefault();
        if (!imageUrlInput.trim())
            return;
        setErrorMessage('');
        setDuplicateWarning(null);
        setIsLoading(true);
        const cleanedRes = cleanImageUrl(imageUrlInput.trim(), urlTransformOpts);
        const urlToFetch = cleanedRes.cleanedUrl || imageUrlInput.trim();
        // Check pre-flight canonical URL duplicate
        const urlDup = checkCanonicalUrlDuplicate(urlToFetch);
        if (urlDup) {
            setDuplicateWarning(urlDup);
        }
        setUploadProgressText(cleanedRes.wasTrimmed
            ? `Trimmed to full-res URL (${cleanedRes.appliedRules.join(', ')}) — retrieving...`
            : 'Retrieving & verifying remote image signature via backend...');
        try {
            let cand;
            try {
                cand = await fetchDirectImageUrlCandidate(urlToFetch, settings.importPreferences.maxFileSizeMb, webpageUrlInput.trim());
            }
            catch (firstErr) {
                if (cleanedRes.wasTrimmed && urlTransformOpts.autoFallbackToRawOnFail) {
                    setUploadProgressText('Full-res trimmed URL returned error — retrying original URL...');
                    cand = await fetchDirectImageUrlCandidate(cleanedRes.rawUrl, settings.importPreferences.maxFileSizeMb, webpageUrlInput.trim());
                    cand.usedRawFallback = true;
                }
                else {
                    throw firstErr;
                }
            }
            const hashDup = checkHashDuplicate(cand.contentHash);
            if (hashDup)
                setDuplicateWarning(hashDup);
            setCandidates([cand]);
            setCustomTitle(cand.title);
        }
        catch (err) {
            setErrorMessage(err?.message || 'Could not retrieve image from URL.');
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    const handleExtractWebpage = async (e) => {
        e.preventDefault();
        if (!webpageUrlInput.trim())
            return;
        setErrorMessage('');
        setWebpageResult(null);
        setCandidates([]);
        setIsLoading(true);
        setUploadProgressText('Inspecting webpage metadata & OpenGraph tags...');
        try {
            const res = await extractWebpageImageCandidates(webpageUrlInput.trim());
            setWebpageResult(res);
            if (res.pageTitle)
                setCustomTitle(res.pageTitle);
            if (res.pageDescription)
                setDescription(res.pageDescription);
        }
        catch (err) {
            setErrorMessage(err?.message || 'Failed to inspect webpage.');
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    const handleSelectWebpageCandidate = async (candidateUrl) => {
        setErrorMessage('');
        setIsLoading(true);
        const cleaned = cleanImageUrl(candidateUrl, urlTransformOpts);
        setUploadProgressText('Downloading selected candidate image for preview...');
        try {
            let cand;
            try {
                cand = await fetchDirectImageUrlCandidate(cleaned.cleanedUrl, settings.importPreferences.maxFileSizeMb, webpageResult?.webpageUrl || webpageUrlInput.trim());
            }
            catch (firstErr) {
                if (cleaned.wasTrimmed && urlTransformOpts.autoFallbackToRawOnFail) {
                    cand = await fetchDirectImageUrlCandidate(cleaned.rawUrl, settings.importPreferences.maxFileSizeMb, webpageResult?.webpageUrl || webpageUrlInput.trim());
                }
                else {
                    throw firstErr;
                }
            }
            const dup = checkHashDuplicate(cand.contentHash) || checkCanonicalUrlDuplicate(cand.originalImageUrl);
            if (dup)
                setDuplicateWarning(dup);
            setCandidates([cand]);
            if (!customTitle)
                setCustomTitle(webpageResult?.pageTitle || cand.title);
        }
        catch (err) {
            setErrorMessage(`${err?.message || 'Failed to retrieve candidate image.'} You can still save the webpage URL as a bookmark below.`);
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    const handleSaveWebpageBookmarkOnly = async () => {
        if (!webpageResult && !webpageUrlInput.trim())
            return;
        const parsedTags = tagInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
        const bookmarkAsset = buildWebpageBookmarkAsset({
            webpageUrl: webpageResult?.webpageUrl || webpageUrlInput.trim(),
            pageTitle: customTitle || webpageResult?.pageTitle || webpageUrlInput.trim(),
            pageDescription: description || webpageResult?.pageDescription || '',
            ownerId: settings.ownerId,
            categories: selectedCategory ? [selectedCategory] : [],
            tags: parsedTags,
        });
        await onImportAssets([bookmarkAsset], targetGalleryId || undefined);
        onClose();
    };
    // ==========================================================================
    // BULK URL & SHEET IMPORT HANDLERS
    // ==========================================================================
    const buildStagedRowsFromExtracted = (extractedItems) => {
        const seenBatchKeys = new Map();
        const rows = [];
        for (let i = 0; i < extractedItems.length; i++) {
            const item = extractedItems[i];
            const cleaned = cleanImageUrl(item.rawUrl, urlTransformOpts);
            const key = cleaned.canonicalKey;
            // Derive default human-readable title from URL filename if no suggestedTitle
            let defaultRowTitle = item.suggestedTitle || '';
            if (!defaultRowTitle) {
                try {
                    const u = new URL(cleaned.cleanedUrl);
                    const cleanPath = u.pathname.replace(/:(?:orig|small|medium|large|thumb)$/i, '');
                    const base = cleanPath.split('/').pop() || '';
                    defaultRowTitle = base.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
                }
                catch {
                    defaultRowTitle = cleaned.cleanedUrl.split('/').pop() || `Bulk Plate #${i + 1}`;
                }
            }
            // 1. Check against existing library assets by canonical URL key
            const libDup = existingLibraryMaps.byCanonicalUrl.get(key);
            if (libDup) {
                rows.push({
                    id: `bulk_${Date.now()}_${i}`,
                    sourceRowIndex: item.sourceRowIndex,
                    rawUrl: item.rawUrl,
                    cleanedUrl: cleaned.cleanedUrl,
                    canonicalKey: key,
                    wasTrimmed: cleaned.wasTrimmed,
                    appliedRules: cleaned.appliedRules,
                    customTitle: defaultRowTitle || libDup.title,
                    selected: false,
                    status: 'duplicate_library',
                    duplicateReason: `Canonical URL already in library ("${libDup.title}")`,
                    duplicateAsset: libDup,
                });
                continue;
            }
            // 2. Check against earlier rows in this same bulk batch
            if (key && seenBatchKeys.has(key)) {
                const firstRowNum = seenBatchKeys.get(key);
                rows.push({
                    id: `bulk_${Date.now()}_${i}`,
                    sourceRowIndex: item.sourceRowIndex,
                    rawUrl: item.rawUrl,
                    cleanedUrl: cleaned.cleanedUrl,
                    canonicalKey: key,
                    wasTrimmed: cleaned.wasTrimmed,
                    appliedRules: cleaned.appliedRules,
                    customTitle: defaultRowTitle || `Plate #${i + 1}`,
                    selected: false,
                    status: 'duplicate_batch',
                    duplicateReason: `Duplicate of Row #${firstRowNum} (same canonical URL key)`,
                });
                continue;
            }
            if (key) {
                seenBatchKeys.set(key, item.sourceRowIndex);
            }
            rows.push({
                id: `bulk_${Date.now()}_${i}`,
                sourceRowIndex: item.sourceRowIndex,
                rawUrl: item.rawUrl,
                cleanedUrl: cleaned.cleanedUrl,
                canonicalKey: key,
                wasTrimmed: cleaned.wasTrimmed,
                appliedRules: cleaned.appliedRules,
                customTitle: defaultRowTitle || `Plate #${i + 1}`,
                selected: true,
                status: 'pending',
            });
        }
        return rows;
    };
    const handleParseBulkTextInput = () => {
        setErrorMessage('');
        const extracted = extractBulkUrlsFromInput({
            inputText: bulkTextInput,
            mode: 'multiline_or_auto',
            firstDataRow: 1,
            relativeUrlBase: urlTransformOpts.relativeUrlBase,
        });
        if (extracted.length === 0) {
            setErrorMessage('No valid HTTP(S) URLs (or relative paths with a configured Base Domain) were found in the input.');
            return;
        }
        const staged = buildStagedRowsFromExtracted(extracted);
        setStagedRows(staged);
        setBulkStatusFilter('all');
    };
    const handleFetchAndStageGoogleSheetCsv = async () => {
        if (!sheetCsvUrl.trim()) {
            setErrorMessage('Please enter a Published Google Sheet CSV or remote CSV URL.');
            return;
        }
        setErrorMessage('');
        setIsLoading(true);
        setUploadProgressText('Reading published Google Sheet CSV via backend proxy...');
        try {
            const { csvText } = await fetchRemoteSheetCsvText(sheetCsvUrl.trim());
            const extracted = extractBulkUrlsFromInput({
                inputText: csvText,
                mode: 'csv_columns',
                urlColumn: csvUrlColumn,
                titleColumn: csvTitleColumn,
                firstDataRow: csvFirstDataRow,
                relativeUrlBase: urlTransformOpts.relativeUrlBase,
            });
            if (extracted.length === 0) {
                setErrorMessage(`CSV loaded successfully, but no URLs were found in ${csvUrlColumn === 0 ? 'any column' : `Column ${String.fromCharCode(64 + csvUrlColumn)}`} starting at Row ${csvFirstDataRow}. Try setting URL Column to "Auto-Detect" or check your Relative URL Base Domain.`);
                return;
            }
            const staged = buildStagedRowsFromExtracted(extracted);
            setStagedRows(staged);
            setBulkStatusFilter('all');
        }
        catch (err) {
            setErrorMessage(err?.message || 'Failed to read Google Sheet CSV.');
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    const handleUploadLocalCsvFile = async (file) => {
        if (!file)
            return;
        setErrorMessage('');
        try {
            const text = await file.text();
            const extracted = extractBulkUrlsFromInput({
                inputText: text,
                mode: 'csv_columns',
                urlColumn: csvUrlColumn,
                titleColumn: csvTitleColumn,
                firstDataRow: csvFirstDataRow,
                relativeUrlBase: urlTransformOpts.relativeUrlBase,
            });
            if (extracted.length === 0) {
                setErrorMessage('No URLs found in the uploaded CSV file with the selected column settings.');
                return;
            }
            setStagedRows(buildStagedRowsFromExtracted(extracted));
            setBulkStatusFilter('all');
        }
        catch (err) {
            setErrorMessage(err?.message || 'Failed to read CSV file.');
        }
    };
    const handleLoadSampleBulkUrls = () => {
        const sampleAssets = existingAssets.slice(0, 2);
        const existingDupLine = sampleAssets[0]?.originalImageUrl
            ? `${sampleAssets[0].originalImageUrl}`
            : 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/Tour_Eiffel_Wikimedia_Commons.jpg/800px-Tour_Eiffel_Wikimedia_Commons.jpg';
        const sampleText = [
            '# 1. Wikimedia /thumb/ URL (automatically trimmed to full-resolution original)',
            'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Tsunami_by_hokusai_19th_century.jpg/640px-Tsunami_by_hokusai_19th_century.jpg',
            '# 2. Duplicate variation with ?size=small query param (caught by NormalizeURL before download)',
            'https://upload.wikimedia.org/wikipedia/commons/a/a5/Tsunami_by_hokusai_19th_century.jpg?size=small',
            '# 3. Existing library URL check (skipped automatically so duplicates are never re-imported)',
            existingDupLine,
        ].join('\n');
        setBulkSourceMode('multiline');
        setBulkTextInput(sampleText);
        const extracted = extractBulkUrlsFromInput({
            inputText: sampleText,
            mode: 'multiline_or_auto',
            relativeUrlBase: urlTransformOpts.relativeUrlBase,
        });
        setStagedRows(buildStagedRowsFromExtracted(extracted));
        setBulkStatusFilter('all');
    };
    /**
     * Fetches and verifies a single staged row (with optional forceRawUrl override).
     */
    const fetchSingleStagedRow = async (row, forceRawUrl = false, seenBatchHashes) => {
        const primaryUrl = forceRawUrl ? row.rawUrl : row.cleanedUrl;
        try {
            let cand;
            try {
                cand = await fetchDirectImageUrlCandidate(primaryUrl, settings.importPreferences.maxFileSizeMb);
                cand.originalImageUrl = row.cleanedUrl;
            }
            catch (firstErr) {
                if (!forceRawUrl && row.wasTrimmed && urlTransformOpts.autoFallbackToRawOnFail) {
                    cand = await fetchDirectImageUrlCandidate(row.rawUrl, settings.importPreferences.maxFileSizeMb);
                    cand.usedRawFallback = true;
                    cand.originalImageUrl = row.rawUrl;
                }
                else {
                    throw firstErr;
                }
            }
            // Check post-download SHA-256 contentHash against existing library assets
            const existingByHash = existingLibraryMaps.byContentHash.get(cand.contentHash);
            if (existingByHash) {
                return {
                    ...row,
                    selected: false,
                    status: 'duplicate_library',
                    duplicateAsset: existingByHash,
                    duplicateReason: `Binary SHA-256 hash matches existing library asset "${existingByHash.title}"`,
                    candidate: cand,
                    errorMessage: undefined,
                };
            }
            // Check post-download SHA-256 contentHash against earlier verified rows in this batch
            if (seenBatchHashes && seenBatchHashes.has(cand.contentHash)) {
                const earlierRowNum = seenBatchHashes.get(cand.contentHash);
                return {
                    ...row,
                    selected: false,
                    status: 'duplicate_batch',
                    duplicateReason: `Binary SHA-256 hash identical to Row #${earlierRowNum}`,
                    candidate: cand,
                    errorMessage: undefined,
                };
            }
            if (seenBatchHashes) {
                seenBatchHashes.set(cand.contentHash, row.sourceRowIndex);
            }
            return {
                ...row,
                selected: true,
                status: 'verified',
                candidate: cand,
                customTitle: row.customTitle || cand.title,
                errorMessage: undefined,
                isHtmlHint: false,
            };
        }
        catch (err) {
            const isHtml = err instanceof DirectUrlImportError && Boolean(err.isHtmlWebpage);
            return {
                ...row,
                status: 'failed',
                errorMessage: err?.message || 'Failed to download or verify image.',
                isHtmlHint: isHtml,
            };
        }
    };
    /**
     * Batch fetches all selected 'pending' or 'failed' rows with controlled concurrency (3 workers).
     */
    const handleFetchAllStagedRows = async () => {
        const indicesToFetch = stagedRows
            .map((r, idx) => ({ r, idx }))
            .filter(({ r }) => r.selected && (r.status === 'pending' || r.status === 'failed'))
            .map(({ idx }) => idx);
        if (indicesToFetch.length === 0)
            return;
        setErrorMessage('');
        setIsLoading(true);
        // Seed seenBatchHashes with any already-verified rows in this batch
        const seenBatchHashes = new Map();
        for (const r of stagedRows) {
            if (r.status === 'verified' && r.candidate?.contentHash) {
                seenBatchHashes.set(r.candidate.contentHash, r.sourceRowIndex);
            }
        }
        let completed = 0;
        const total = indicesToFetch.length;
        setUploadProgressText(`Fetching & verifying batch images (0 / ${total})...`);
        // Mark target rows as fetching
        setStagedRows((prev) => prev.map((row, idx) => indicesToFetch.includes(idx) ? { ...row, status: 'fetching', errorMessage: undefined } : row));
        const concurrency = 3;
        let cursor = 0;
        const runWorker = async () => {
            while (cursor < indicesToFetch.length) {
                const currentTargetIdx = indicesToFetch[cursor++];
                const targetRow = stagedRows[currentTargetIdx];
                if (!targetRow)
                    continue;
                const updatedRow = await fetchSingleStagedRow(targetRow, false, seenBatchHashes);
                completed++;
                setUploadProgressText(`Fetching & verifying batch images (${completed} / ${total})...`);
                setStagedRows((prev) => prev.map((r, idx) => (idx === currentTargetIdx ? updatedRow : r)));
            }
        };
        try {
            const workers = Array.from({ length: Math.min(concurrency, total) }, () => runWorker());
            await Promise.all(workers);
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    /**
     * Per-Row Recovery 1: Retry a single row (either trimmed URL or raw untrimmed URL).
     */
    const handleRetrySingleRow = async (rowId, forceRawUrl = false) => {
        const targetRow = stagedRows.find((r) => r.id === rowId);
        if (!targetRow)
            return;
        setStagedRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, status: 'fetching', errorMessage: undefined } : r)));
        const seenBatchHashes = new Map();
        for (const r of stagedRows) {
            if (r.id !== rowId && r.status === 'verified' && r.candidate?.contentHash) {
                seenBatchHashes.set(r.candidate.contentHash, r.sourceRowIndex);
            }
        }
        const updated = await fetchSingleStagedRow(targetRow, forceRawUrl, seenBatchHashes);
        setStagedRows((prev) => prev.map((r) => (r.id === rowId ? updated : r)));
    };
    /**
     * Per-Row Recovery 2: Webpage Image Extraction Fallback for a row.
     */
    const handleExtractWebpageForRow = async (rowId) => {
        const targetRow = stagedRows.find((r) => r.id === rowId);
        if (!targetRow)
            return;
        setStagedRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, status: 'fetching', errorMessage: undefined } : r)));
        try {
            const res = await extractWebpageImageCandidates(targetRow.rawUrl);
            setStagedRows((prev) => prev.map((r) => r.id === rowId
                ? {
                    ...r,
                    status: 'webpage_candidates',
                    webpageExtraction: res,
                    customTitle: res.pageTitle || r.customTitle,
                    errorMessage: res.candidates.length === 0
                        ? 'No extractable images found on page — you can save this row as a Webpage Bookmark.'
                        : undefined,
                }
                : r));
        }
        catch (err) {
            setStagedRows((prev) => prev.map((r) => r.id === rowId
                ? {
                    ...r,
                    status: 'failed',
                    errorMessage: err?.message || 'Webpage extraction failed.',
                }
                : r));
        }
    };
    /**
     * Selects a discovered candidate image inside a row's Webpage Extraction fallback.
     */
    const handleSelectRowWebpageCandidate = async (rowId, candidateImgUrl) => {
        const targetRow = stagedRows.find((r) => r.id === rowId);
        if (!targetRow)
            return;
        const cleaned = cleanImageUrl(candidateImgUrl, urlTransformOpts);
        setStagedRows((prev) => prev.map((r) => r.id === rowId
            ? {
                ...r,
                cleanedUrl: cleaned.cleanedUrl,
                canonicalKey: cleaned.canonicalKey,
                wasTrimmed: cleaned.wasTrimmed,
                appliedRules: cleaned.appliedRules,
                status: 'fetching',
                errorMessage: undefined,
            }
            : r));
        try {
            const cand = await fetchDirectImageUrlCandidate(cleaned.cleanedUrl, settings.importPreferences.maxFileSizeMb, targetRow.rawUrl);
            const existingByHash = existingLibraryMaps.byContentHash.get(cand.contentHash);
            if (existingByHash) {
                setStagedRows((prev) => prev.map((r) => r.id === rowId
                    ? {
                        ...r,
                        selected: false,
                        status: 'duplicate_library',
                        duplicateAsset: existingByHash,
                        duplicateReason: `Extracted image matches existing library asset "${existingByHash.title}"`,
                        candidate: cand,
                    }
                    : r));
                return;
            }
            setStagedRows((prev) => prev.map((r) => r.id === rowId
                ? {
                    ...r,
                    selected: true,
                    status: 'verified',
                    candidate: cand,
                    customTitle: r.customTitle || targetRow.webpageExtraction?.pageTitle || cand.title,
                }
                : r));
        }
        catch (err) {
            setStagedRows((prev) => prev.map((r) => r.id === rowId
                ? {
                    ...r,
                    status: 'webpage_candidates',
                    errorMessage: err?.message || 'Could not download candidate image.',
                }
                : r));
        }
    };
    /**
     * Per-Row Recovery 3: Convert row to an explicit Webpage Bookmark asset.
     */
    const handleConvertRowToBookmark = (rowId) => {
        setStagedRows((prev) => prev.map((r) => r.id === rowId
            ? {
                ...r,
                selected: true,
                status: 'bookmark_ready',
                errorMessage: undefined,
            }
            : r));
    };
    /**
     * Commits all selected `verified` and `bookmark_ready` rows from the Bulk URL staging table,
     * and optionally links any `duplicate_library` rows to the selected target gallery.
     */
    const handleConfirmBulkImport = async () => {
        const readyRows = stagedRows.filter((r) => r.selected && (r.status === 'verified' || r.status === 'bookmark_ready'));
        const existingDupIdsToLink = targetGalleryId && linkExistingDuplicatesToGallery
            ? stagedRows
                .filter((r) => r.status === 'duplicate_library' && r.duplicateAsset?.id)
                .map((r) => r.duplicateAsset.id)
            : [];
        if (readyRows.length === 0 && existingDupIdsToLink.length === 0)
            return;
        setErrorMessage('');
        setIsLoading(true);
        try {
            const parsedTags = tagInput
                .split(',')
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean);
            const finalAssets = [];
            for (let i = 0; i < readyRows.length; i++) {
                const row = readyRows[i];
                if (row.status === 'bookmark_ready') {
                    const bookmark = buildWebpageBookmarkAsset({
                        webpageUrl: row.rawUrl,
                        pageTitle: row.customTitle || row.webpageExtraction?.pageTitle || row.rawUrl,
                        pageDescription: description ||
                            row.webpageExtraction?.pageDescription ||
                            'Saved webpage bookmark from bulk URL import.',
                        ownerId: settings.ownerId,
                        categories: selectedCategory ? [selectedCategory] : [],
                        tags: parsedTags,
                    });
                    finalAssets.push(bookmark);
                    continue;
                }
                if (row.status === 'verified' && row.candidate) {
                    const asset = buildImageAssetFromCandidate({
                        candidate: row.candidate,
                        ownerId: settings.ownerId,
                        customTitle: row.customTitle || row.candidate.title,
                        description,
                        categories: selectedCategory ? [selectedCategory] : [],
                        tags: parsedTags,
                        notes,
                    });
                    finalAssets.push(asset);
                }
            }
            if (finalAssets.length > 0) {
                await onImportAssets(finalAssets, targetGalleryId || undefined);
            }
            if (targetGalleryId && existingDupIdsToLink.length > 0 && onBatchAddAssetsToGallery) {
                onBatchAddAssetsToGallery(targetGalleryId, existingDupIdsToLink);
            }
            onClose();
        }
        catch (err) {
            setErrorMessage(err?.message || 'Bulk import failed.');
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    const handleConfirmImport = async () => {
        if (candidates.length === 0)
            return;
        setErrorMessage('');
        setIsLoading(true);
        try {
            const parsedTags = tagInput
                .split(',')
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean);
            const finalAssets = [];
            for (let i = 0; i < candidates.length; i++) {
                const cand = candidates[i];
                const asset = buildImageAssetFromCandidate({
                    candidate: cand,
                    ownerId: settings.ownerId,
                    customTitle: candidates.length === 1 ? customTitle : cand.title,
                    description,
                    categories: selectedCategory ? [selectedCategory] : [],
                    tags: parsedTags,
                    notes,
                });
                finalAssets.push(asset);
            }
            await onImportAssets(finalAssets, targetGalleryId || undefined);
            onClose();
        }
        catch (err) {
            setErrorMessage(err?.message || 'Import operation failed.');
        }
        finally {
            setIsLoading(false);
            setUploadProgressText('');
        }
    };
    // Bulk stats summary
    const bulkStats = useMemo(() => {
        const total = stagedRows.length;
        const trimmed = stagedRows.filter((r) => r.wasTrimmed).length;
        const pending = stagedRows.filter((r) => r.selected && r.status === 'pending').length;
        const verified = stagedRows.filter((r) => r.selected && (r.status === 'verified' || r.status === 'bookmark_ready')).length;
        const duplicates = stagedRows.filter((r) => r.status === 'duplicate_batch' || r.status === 'duplicate_library').length;
        const libraryDups = stagedRows.filter((r) => r.status === 'duplicate_library' && r.duplicateAsset).length;
        const failed = stagedRows.filter((r) => r.status === 'failed' || r.status === 'webpage_candidates').length;
        return { total, trimmed, pending, verified, duplicates, libraryDups, failed };
    }, [stagedRows]);
    const filteredStagedRows = useMemo(() => {
        return stagedRows.filter((r) => {
            if (bulkStatusFilter === 'ready') {
                return r.status === 'verified' || r.status === 'bookmark_ready' || r.status === 'pending';
            }
            if (bulkStatusFilter === 'trimmed')
                return r.wasTrimmed;
            if (bulkStatusFilter === 'duplicates') {
                return r.status === 'duplicate_batch' || r.status === 'duplicate_library';
            }
            if (bulkStatusFilter === 'failed') {
                return r.status === 'failed' || r.status === 'webpage_candidates';
            }
            return true;
        });
    }, [stagedRows, bulkStatusFilter]);
    if (!isOpen)
        return null;
    const previewCandidate = candidates[0];
    const previewMediaDescription = previewCandidate
        ? [
            `Original Image Source URL: ${previewCandidate.originalImageUrl || 'Direct Upload'}`,
            `Original Webpage URL: ${previewCandidate.originalWebpageUrl || 'Not provided'}`,
            `Import Method: ${previewCandidate.importMethod}`,
            `Content Hash: ${previewCandidate.contentHash || 'Not calculated'}`,
            'Storage: WordPress Media Library (media offloading plugin compatible)',
        ].join('\n')
        : '';
    return (React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto", role: "dialog", "aria-modal": "true", "aria-labelledby": "import-modal-title" },
        React.createElement("div", { className: "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-6xl w-full overflow-hidden shadow-xl my-6" },
            React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800" },
                React.createElement("div", null,
                    React.createElement("h2", { id: "import-modal-title", className: "text-lg font-semibold text-zinc-900 dark:text-zinc-100" }, "Import Visual Assets to Central Library"),
                    React.createElement("p", { className: "text-xs text-zinc-500 dark:text-zinc-400" }, "Original files are validated by signature, trimmed to full resolution, deduplicated by canonical URL & SHA-256 hash, and stored in the WordPress Media Library.")),
                React.createElement("button", { type: "button", onClick: onClose, "aria-label": "Close import modal", className: "p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-lg" },
                    React.createElement(X, { className: "w-5 h-5" }))),
            React.createElement("div", { className: "flex flex-wrap items-center gap-2 px-6 pt-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/40" },
                React.createElement("button", { type: "button", onClick: () => {
                        setActiveTab('direct_upload');
                        setErrorMessage('');
                    }, className: `flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${activeTab === 'direct_upload'
                        ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100'
                        : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` },
                    React.createElement(Upload, { className: "w-3.5 h-3.5" }),
                    "Direct File Upload"),
                React.createElement("button", { type: "button", onClick: () => {
                        setActiveTab('image_url');
                        setErrorMessage('');
                    }, className: `flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${activeTab === 'image_url'
                        ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100'
                        : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` },
                    React.createElement(Link2, { className: "w-3.5 h-3.5" }),
                    "Direct Image URL"),
                React.createElement("button", { type: "button", onClick: () => {
                        setActiveTab('webpage_url');
                        setErrorMessage('');
                    }, className: `flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${activeTab === 'webpage_url'
                        ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100'
                        : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` },
                    React.createElement(Globe, { className: "w-3.5 h-3.5" }),
                    "Webpage URL Extractor"),
                React.createElement("button", { type: "button", onClick: () => {
                        setActiveTab('bulk_url');
                        setErrorMessage('');
                    }, className: `flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${activeTab === 'bulk_url'
                        ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100'
                        : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}` },
                    React.createElement(Layers, { className: "w-3.5 h-3.5" }),
                    "Bulk URL & Sheet Import")),
            React.createElement("div", { className: "p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[78vh] overflow-y-auto" },
                React.createElement("div", { className: activeTab === 'bulk_url' ? 'lg:col-span-8 space-y-4' : 'lg:col-span-7 space-y-4' },
                    activeTab === 'direct_upload' && (React.createElement("label", { className: "flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-8 cursor-pointer hover:border-zinc-500 dark:hover:border-zinc-500 transition-colors bg-zinc-50/50 dark:bg-zinc-950/30" },
                        React.createElement(CloudUpload, { className: "w-8 h-8 text-zinc-400 mb-3" }),
                        React.createElement("span", { className: "text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-1" }, "Drop single or multiple image files here, or click to browse"),
                        React.createElement("span", { className: "text-xs text-zinc-500 dark:text-zinc-400" },
                            "Verified formats: JPEG, PNG, WebP, GIF \u00B7 Max",
                            ' ',
                            settings.importPreferences.maxFileSizeMb,
                            " MB per file (SVG rejected)"),
                        React.createElement("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", multiple: true, onChange: (e) => handleFileSelection(e.target.files), className: "hidden" }))),
                    activeTab === 'image_url' && (React.createElement("form", { onSubmit: handleFetchDirectUrl, className: "space-y-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, "Direct Image URL (Auto-trimmed to full resolution & SSRF-validated)"),
                            React.createElement("div", { className: "flex gap-2" },
                                React.createElement("input", { type: "text", required: true, value: imageUrlInput, onChange: (e) => setImageUrlInput(e.target.value), placeholder: "https://pbs.twimg.com/media/example.jpg:small or https://site/galleries/1/thumbs/img.jpg", className: "flex-1 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" }),
                                React.createElement("button", { type: "submit", disabled: isLoading, className: "px-4 py-2 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:opacity-90 whitespace-nowrap shrink-0" }, "Retrieve Preview"))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1" }, "Source Webpage URL (Optional \u2014 saved with the WordPress media attachment)"),
                            React.createElement("input", { type: "url", value: webpageUrlInput, onChange: (e) => setWebpageUrlInput(e.target.value), placeholder: "https://example.com/articles/brutalist-archive", className: "w-full px-3 py-2 text-xs border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" })))),
                    activeTab === 'webpage_url' && (React.createElement("div", { className: "space-y-4" },
                        React.createElement("form", { onSubmit: handleExtractWebpage, className: "space-y-2" },
                            React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300" }, "Webpage URL (Extracts OpenGraph & candidate images)"),
                            React.createElement("div", { className: "flex gap-2" },
                                React.createElement("input", { type: "url", required: true, value: webpageUrlInput, onChange: (e) => setWebpageUrlInput(e.target.value), placeholder: "https://example.com/gallery/spatial-study", className: "flex-1 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" }),
                                React.createElement("button", { type: "submit", disabled: isLoading, className: "px-4 py-2 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:opacity-90 whitespace-nowrap shrink-0" }, "Inspect Page"))),
                        webpageResult && (React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3 bg-zinc-50/40 dark:bg-zinc-950/40" },
                            React.createElement("div", { className: "text-xs" },
                                React.createElement("p", { className: "font-semibold text-zinc-900 dark:text-zinc-100" }, webpageResult.pageTitle),
                                React.createElement("p", { className: "text-zinc-500 dark:text-zinc-400 mt-0.5" },
                                    webpageResult.candidates.length,
                                    " candidate image(s) discovered")),
                            webpageResult.candidates.length > 0 ? (React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto" }, webpageResult.candidates.map((cand, idx) => (React.createElement("button", { key: cand.url + idx, type: "button", onClick: () => handleSelectWebpageCandidate(cand.url), className: "group text-left border border-zinc-200 dark:border-zinc-800 rounded-lg p-1.5 hover:border-zinc-900 dark:hover:border-zinc-200 transition-colors bg-white dark:bg-zinc-900" },
                                React.createElement("div", { className: "aspect-4/3 rounded overflow-hidden bg-zinc-100 dark:bg-zinc-800 mb-1" },
                                    React.createElement(ResilientImage, { src: cand.url, alt: cand.label, className: "w-full h-full" })),
                                React.createElement("p", { className: "text-[11px] font-medium text-zinc-800 dark:text-zinc-200 truncate" }, cand.label),
                                React.createElement("p", { className: "text-[10px] text-zinc-500 truncate" }, cand.source)))))) : (React.createElement("div", { className: "text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg p-3" }, "No extractable image files were found on this webpage. We never claim an image was imported when only a URL is saved \u2014 you may save this URL as an explicit Webpage Bookmark below.")),
                            React.createElement("div", { className: "pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between" },
                                React.createElement("span", { className: "text-[11px] text-zinc-500" }, "Cannot extract image or prefer a URL bookmark?"),
                                React.createElement("button", { type: "button", onClick: handleSaveWebpageBookmarkOnly, className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-300 dark:border-zinc-700 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800" },
                                    React.createElement(Bookmark, { className: "w-3.5 h-3.5" }),
                                    "Save Webpage as Bookmark Only")))))),
                    activeTab === 'bulk_url' && (React.createElement("div", { className: "space-y-4" },
                        React.createElement("div", { className: "p-4 border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50 space-y-3" },
                            React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2" },
                                React.createElement("div", { className: "flex items-center gap-2" },
                                    React.createElement(Wand2, { className: "w-4 h-4 text-zinc-700 dark:text-zinc-300" }),
                                    React.createElement("span", { className: "text-xs font-semibold text-zinc-900 dark:text-zinc-100" }, "Full-Resolution URL Trimmer & Canonical Deduplicator")),
                                onCleanExistingLibraryUrls && (React.createElement("button", { type: "button", onClick: () => {
                                        const res = onCleanExistingLibraryUrls(urlTransformOpts);
                                        setLibraryCleanupMessage(`Checked ${res.checkedCount} existing library plates · Cleaned ${res.trimmedUrlCount} saved URL(s) · Removed ${res.removedDuplicateCount} duplicate(s).`);
                                    }, className: "inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-300 text-zinc-800 dark:text-zinc-200 whitespace-nowrap shrink-0", title: "Normalizes saved source URLs on already-imported library images and consolidates duplicates" },
                                    React.createElement(Sparkles, { className: "w-3 h-3" }),
                                    "Clean & Deduplicate Existing Library URLs"))),
                            libraryCleanupMessage && (React.createElement("div", { className: "p-2.5 text-xs font-mono bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 flex items-center justify-between" },
                                React.createElement("span", null, libraryCleanupMessage),
                                React.createElement("button", { type: "button", onClick: () => setLibraryCleanupMessage(''), className: "text-[10px] underline ml-2" }, "Dismiss"))),
                            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs" },
                                React.createElement("label", { className: "flex items-center gap-2 p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                                    React.createElement("input", { type: "checkbox", checked: urlTransformOpts.rewriteMediaGalleryPath, onChange: (e) => setUrlTransformOpts((prev) => ({
                                            ...prev,
                                            rewriteMediaGalleryPath: e.target.checked,
                                        })), className: "accent-zinc-900 dark:accent-zinc-100" }),
                                    React.createElement("span", { className: "truncate", title: "Rewrites media.site/galleries/id/thumbs/img.jpg to site/media/galleries/id/img.jpg" },
                                        "Media Gallery Host Rewrite (",
                                        React.createElement("code", { className: "font-mono text-[10px]" }, "media.site \u2192 site/media"),
                                        ")")),
                                React.createElement("label", { className: "flex items-center gap-2 p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                                    React.createElement("input", { type: "checkbox", checked: urlTransformOpts.stripThumbnailFolders, onChange: (e) => setUrlTransformOpts((prev) => ({
                                            ...prev,
                                            stripThumbnailFolders: e.target.checked,
                                        })), className: "accent-zinc-900 dark:accent-zinc-100" }),
                                    React.createElement("span", { className: "truncate", title: "Removes /thumbs/, /thumbnails/, Wikimedia /thumb/, and Pinterest /236x/" },
                                        "Strip Thumbnail Folders (",
                                        React.createElement("code", { className: "font-mono text-[10px]" }, "/thumbs/ \u2192 /"),
                                        ")")),
                                React.createElement("label", { className: "flex items-center gap-2 p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                                    React.createElement("input", { type: "checkbox", checked: urlTransformOpts.upgradeTwitterOrig, onChange: (e) => setUrlTransformOpts((prev) => ({
                                            ...prev,
                                            upgradeTwitterOrig: e.target.checked,
                                        })), className: "accent-zinc-900 dark:accent-zinc-100" }),
                                    React.createElement("span", { className: "truncate", title: "Upgrades Twitter/X :small, :medium, :large and ?name=small to :orig / name=orig" },
                                        "Twitter / X Full-Res (",
                                        React.createElement("code", { className: "font-mono text-[10px]" }, ":small / name=small \u2192 :orig"),
                                        ")")),
                                React.createElement("label", { className: "flex items-center gap-2 p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                                    React.createElement("input", { type: "checkbox", checked: urlTransformOpts.stripResizeQueryParams, onChange: (e) => setUrlTransformOpts((prev) => ({
                                            ...prev,
                                            stripResizeQueryParams: e.target.checked,
                                        })), className: "accent-zinc-900 dark:accent-zinc-100" }),
                                    React.createElement("span", { className: "truncate", title: "Removes ?size=, ?w=, ?width=, and WordPress -300x200 dimension suffixes" },
                                        "Strip CDN Resize & ",
                                        React.createElement("code", { className: "font-mono text-[10px]" }, "?size= / -WxH")))),
                            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1" },
                                React.createElement("div", { className: "sm:col-span-7" },
                                    React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "Relative URL Base Domain (Optional \u2014 for relative gallery paths)"),
                                    React.createElement("input", { type: "text", value: urlTransformOpts.relativeUrlBase, onChange: (e) => setUrlTransformOpts((prev) => ({
                                            ...prev,
                                            relativeUrlBase: e.target.value,
                                        })), placeholder: "https://www.example.com/", className: "w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100" })),
                                React.createElement("div", { className: "sm:col-span-5 pt-4" },
                                    React.createElement("label", { className: "flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer" },
                                        React.createElement("input", { type: "checkbox", checked: urlTransformOpts.autoFallbackToRawOnFail, onChange: (e) => setUrlTransformOpts((prev) => ({
                                                ...prev,
                                                autoFallbackToRawOnFail: e.target.checked,
                                            })), className: "accent-zinc-900 dark:accent-zinc-100" }),
                                        React.createElement("span", null, "Auto-fallback to raw URL if trimmed 404s"))))),
                        React.createElement("div", { className: "space-y-3" },
                            React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2" },
                                React.createElement("div", { className: "flex items-center border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950" },
                                    React.createElement("button", { type: "button", onClick: () => setBulkSourceMode('multiline'), className: `px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${bulkSourceMode === 'multiline'
                                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}` }, "Multi-Line URLs / Text / CSV Paste"),
                                    React.createElement("button", { type: "button", onClick: () => setBulkSourceMode('google_sheet'), className: `px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${bulkSourceMode === 'google_sheet'
                                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'}` },
                                        React.createElement(FileSpreadsheet, { className: "w-3.5 h-3.5" }),
                                        "Published Google Sheet / CSV File")),
                                React.createElement("button", { type: "button", onClick: handleLoadSampleBulkUrls, className: "px-2.5 py-1.5 text-[11px] font-mono border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-300 text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0" }, "Load Sample Test Batch")),
                            bulkSourceMode === 'multiline' ? (React.createElement("div", { className: "space-y-2" },
                                React.createElement("textarea", { rows: 4, value: bulkTextInput, onChange: (e) => setBulkTextInput(e.target.value), placeholder: `Paste one URL per line, CSV rows, or Markdown links:\nhttps://pbs.twimg.com/media/Example1.jpg:small\nhttps://media.site.com/galleries/42/thumbs/photo.jpg\nhttps://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Tsunami_by_hokusai_19th_century.jpg/640px-Tsunami_by_hokusai_19th_century.jpg`, className: "w-full px-3 py-2 text-xs font-mono border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" }),
                                React.createElement("div", { className: "flex items-center justify-between" },
                                    React.createElement("span", { className: "text-[11px] text-zinc-500" }, "Supports direct image URLs, thumbnail URLs, webpage URLs, and CSV lines."),
                                    React.createElement("button", { type: "button", onClick: handleParseBulkTextInput, className: "px-4 py-1.5 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 whitespace-nowrap shrink-0" }, "Parse & Stage URLs")))) : (React.createElement("div", { className: "p-3.5 border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-3" },
                                React.createElement("div", null,
                                    React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, "Published Google Sheet CSV URL (or Google Sheet Share URL)"),
                                    React.createElement("div", { className: "flex gap-2" },
                                        React.createElement("input", { type: "url", value: sheetCsvUrl, onChange: (e) => setSheetCsvUrl(e.target.value), placeholder: "https://docs.google.com/spreadsheets/d/e/.../pub?output=csv", className: "flex-1 px-3 py-1.5 text-xs font-mono border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100" }),
                                        React.createElement("button", { type: "button", disabled: isLoading, onClick: handleFetchAndStageGoogleSheetCsv, className: "px-3.5 py-1.5 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 whitespace-nowrap shrink-0" }, "Load Sheet CSV"))),
                                React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end" },
                                    React.createElement("div", null,
                                        React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "URL Column"),
                                        React.createElement("select", { "aria-label": "CSV URL Column", value: csvUrlColumn, onChange: (e) => setCsvUrlColumn(Number(e.target.value)), className: "w-full px-2 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900" },
                                            React.createElement("option", { value: 0 }, "Auto-Detect URL Column"),
                                            React.createElement("option", { value: 1 }, "Column A (1)"),
                                            React.createElement("option", { value: 2 }, "Column B (2 \u2014 VB Default)"),
                                            React.createElement("option", { value: 3 }, "Column C (3)"),
                                            React.createElement("option", { value: 4 }, "Column D (4)"),
                                            React.createElement("option", { value: 5 }, "Column E (5)"))),
                                    React.createElement("div", null,
                                        React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "Title Column (Optional)"),
                                        React.createElement("select", { "aria-label": "CSV Title Column", value: csvTitleColumn, onChange: (e) => setCsvTitleColumn(Number(e.target.value)), className: "w-full px-2 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900" },
                                            React.createElement("option", { value: 0 }, "None (Use Filename)"),
                                            React.createElement("option", { value: 1 }, "Column A (1)"),
                                            React.createElement("option", { value: 2 }, "Column B (2)"),
                                            React.createElement("option", { value: 3 }, "Column C (3)"),
                                            React.createElement("option", { value: 4 }, "Column D (4)"))),
                                    React.createElement("div", null,
                                        React.createElement("label", { className: "block text-[10px] font-mono uppercase text-zinc-500 mb-1" }, "First Data Row"),
                                        React.createElement("select", { "aria-label": "CSV First Data Row", value: csvFirstDataRow, onChange: (e) => setCsvFirstDataRow(Number(e.target.value)), className: "w-full px-2 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900" },
                                            React.createElement("option", { value: 1 }, "Row 1 (No Header)"),
                                            React.createElement("option", { value: 2 }, "Row 2 (Skip Header Row 1)"))),
                                    React.createElement("div", null,
                                        React.createElement("label", { className: "flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-zinc-900 cursor-pointer whitespace-nowrap" },
                                            React.createElement(Upload, { className: "w-3.5 h-3.5" }),
                                            React.createElement("span", null, "Upload Local .CSV"),
                                            React.createElement("input", { type: "file", accept: ".csv,text/csv,text/plain", onChange: (e) => handleUploadLocalCsvFile(e.target.files?.[0] || null), className: "hidden" }))))))),
                        stagedRows.length > 0 && (React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-3 p-4" },
                            React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200 dark:border-zinc-800" },
                                React.createElement("div", { className: "text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-300" },
                                    React.createElement("span", null,
                                        bulkStats.total,
                                        " staged"),
                                    React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                    React.createElement("span", { className: "text-emerald-700 dark:text-emerald-400 font-semibold" },
                                        bulkStats.verified,
                                        " verified"),
                                    React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                    React.createElement("span", null,
                                        bulkStats.trimmed,
                                        " full-res trimmed"),
                                    React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                    React.createElement("span", { className: "text-amber-700 dark:text-amber-400" },
                                        bulkStats.duplicates,
                                        " duplicate(s) blocked"),
                                    bulkStats.failed > 0 && (React.createElement(React.Fragment, null,
                                        React.createElement("span", { className: "mx-1.5" }, "\u00B7"),
                                        React.createElement("span", { className: "text-rose-600 dark:text-rose-400" },
                                            bulkStats.failed,
                                            " need review")))),
                                React.createElement("div", { className: "flex items-center gap-2" },
                                    React.createElement("button", { type: "button", onClick: () => setStagedRows([]), className: "px-2.5 py-1 text-[11px] font-mono text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" }, "Clear List"),
                                    React.createElement("button", { type: "button", disabled: isLoading || (bulkStats.pending === 0 && bulkStats.failed === 0), onClick: handleFetchAllStagedRows, className: "inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0" },
                                        React.createElement(RefreshCw, { className: `w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}` }),
                                        "Fetch & Verify Staged Batch (",
                                        bulkStats.pending + bulkStats.failed,
                                        ")"))),
                            React.createElement("div", { className: "flex flex-wrap items-center gap-1.5 text-[11px] font-mono" }, [
                                { id: 'all', label: `All (${bulkStats.total})` },
                                {
                                    id: 'ready',
                                    label: `Pending / Verified (${bulkStats.pending + bulkStats.verified})`,
                                },
                                { id: 'trimmed', label: `Upgraded Full-Res (${bulkStats.trimmed})` },
                                {
                                    id: 'duplicates',
                                    label: `Duplicates Skipped (${bulkStats.duplicates})`,
                                },
                                { id: 'failed', label: `Failed / Review (${bulkStats.failed})` },
                            ].map((tab) => (React.createElement("button", { key: tab.id, type: "button", onClick: () => setBulkStatusFilter(tab.id), className: `px-2.5 py-1 border transition-colors whitespace-nowrap shrink-0 ${bulkStatusFilter === tab.id
                                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                                    : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'}` }, tab.label)))),
                            React.createElement("div", { className: "divide-y divide-zinc-200 dark:divide-zinc-800 max-h-80 overflow-y-auto border border-zinc-200 dark:border-zinc-800" }, filteredStagedRows.map((row) => {
                                const isDup = row.status === 'duplicate_batch' || row.status === 'duplicate_library';
                                return (React.createElement("div", { key: row.id, className: `p-3 text-xs space-y-2 ${isDup
                                        ? 'bg-zinc-50/80 dark:bg-zinc-900/40 opacity-75'
                                        : 'bg-white dark:bg-zinc-950'}` },
                                    React.createElement("div", { className: "flex items-start gap-3" },
                                        React.createElement("input", { type: "checkbox", "aria-label": `Select row ${row.sourceRowIndex}`, checked: row.selected, disabled: isDup, onChange: (e) => setStagedRows((prev) => prev.map((r) => r.id === row.id ? { ...r, selected: e.target.checked } : r)), className: "mt-1 accent-zinc-900 dark:accent-zinc-100" }),
                                        React.createElement("div", { className: "w-16 h-12 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0 overflow-hidden flex items-center justify-center" }, (row.candidate?.dataUrl || row.candidate?.remoteUrl) ? (React.createElement(ResilientImage, { src: row.candidate.dataUrl || row.candidate.remoteUrl, alt: row.customTitle, fitMode: "contain", className: "w-full h-full" })) : row.duplicateAsset?.imageUrl ? (React.createElement(ResilientImage, { src: row.duplicateAsset.imageUrl, alt: row.duplicateAsset.title, fitMode: "cover", className: "w-full h-full opacity-75" })) : row.status === 'bookmark_ready' ? (React.createElement(Bookmark, { className: "w-4 h-4 text-zinc-500" })) : (React.createElement("span", { className: "text-[10px] font-mono text-zinc-400 tabular-nums" },
                                            "#",
                                            row.sourceRowIndex))),
                                        React.createElement("div", { className: "flex-1 min-w-0 space-y-1" },
                                            React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2" },
                                                React.createElement("input", { type: "text", value: row.customTitle, onChange: (e) => setStagedRows((prev) => prev.map((r) => r.id === row.id
                                                        ? { ...r, customTitle: e.target.value }
                                                        : r)), className: "px-2 py-0.5 text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-transparent text-zinc-900 dark:text-zinc-100 w-56 max-w-full", placeholder: "Plate title" }),
                                                React.createElement("div", { className: "text-[11px] font-mono tabular-nums" },
                                                    row.status === 'pending' && (React.createElement("span", { className: "text-zinc-500" }, "Ready to Fetch")),
                                                    row.status === 'fetching' && (React.createElement("span", { className: "text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1" },
                                                        React.createElement(Loader2, { className: "w-3 h-3 animate-spin" }),
                                                        "Verifying...")),
                                                    row.status === 'verified' && row.candidate && (React.createElement("span", { className: "text-emerald-700 dark:text-emerald-400 font-semibold" },
                                                        "Verified \u00B7 ",
                                                        row.candidate.width,
                                                        "\u00D7",
                                                        row.candidate.height,
                                                        " \u00B7",
                                                        ' ',
                                                        (row.candidate.fileSize / 1024).toFixed(1),
                                                        " KB",
                                                        row.candidate.usedRawFallback ? ' (Raw URL Fallback)' : '')),
                                                    row.status === 'bookmark_ready' && (React.createElement("span", { className: "text-emerald-700 dark:text-emerald-400 font-semibold" }, "Webpage Bookmark Ready")),
                                                    row.status === 'duplicate_library' && (React.createElement("span", { className: "text-amber-700 dark:text-amber-400" }, "Skipped (Already in Library)")),
                                                    row.status === 'duplicate_batch' && (React.createElement("span", { className: "text-amber-700 dark:text-amber-400" }, "Skipped (Batch Duplicate)")),
                                                    row.status === 'webpage_candidates' && (React.createElement("span", { className: "text-amber-700 dark:text-amber-400" }, "Select Webpage Candidate Below")),
                                                    row.status === 'failed' && (React.createElement("span", { className: "text-rose-600 dark:text-rose-400 font-semibold" }, "Failed \u2014 Recovery Available")))),
                                            React.createElement("div", { className: "text-[11px] font-mono text-zinc-600 dark:text-zinc-400 truncate" },
                                                React.createElement("span", { title: row.cleanedUrl }, row.cleanedUrl)),
                                            row.wasTrimmed && (React.createElement("div", { className: "text-[10px] font-mono text-emerald-700 dark:text-emerald-400" },
                                                "Full-Res Trimmed: ",
                                                row.appliedRules.join(' · '),
                                                " (Original:",
                                                ' ',
                                                React.createElement("span", { className: "text-zinc-400 line-through" }, row.rawUrl),
                                                ")")),
                                            row.duplicateReason && (React.createElement("div", { className: "text-[11px] font-mono text-amber-700 dark:text-amber-300" }, row.duplicateReason)),
                                            row.errorMessage && (React.createElement("div", { className: "text-[11px] text-rose-600 dark:text-rose-400" }, row.errorMessage)),
                                            !isDup && (React.createElement("div", { className: "flex flex-wrap items-center gap-2 pt-1" },
                                                React.createElement("button", { type: "button", disabled: row.status === 'fetching', onClick: () => handleRetrySingleRow(row.id, false), className: "px-2 py-0.5 text-[11px] font-mono border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-300" }, row.status === 'verified' ? 'Re-Verify' : 'Fetch / Retry'),
                                                row.wasTrimmed && (React.createElement("button", { type: "button", disabled: row.status === 'fetching', onClick: () => handleRetrySingleRow(row.id, true), className: "px-2 py-0.5 text-[11px] font-mono border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-300", title: "Fetch the original untrimmed URL without /thumbs/ or suffix changes" }, "Try Raw Untrimmed URL")),
                                                React.createElement("button", { type: "button", disabled: row.status === 'fetching', onClick: () => handleExtractWebpageForRow(row.id), className: "px-2 py-0.5 text-[11px] font-mono border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-300" }, "Extract Webpage Images"),
                                                React.createElement("button", { type: "button", onClick: () => handleConvertRowToBookmark(row.id), className: "px-2 py-0.5 text-[11px] font-mono border border-zinc-300 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-300" }, "Save as Bookmark"),
                                                React.createElement("button", { type: "button", onClick: () => setStagedRows((prev) => prev.filter((item) => item.id !== row.id)), className: "px-1.5 py-0.5 text-[11px] text-zinc-400 hover:text-rose-600 ml-auto", title: "Remove row from batch" },
                                                    React.createElement(Trash2, { className: "w-3.5 h-3.5" })))))),
                                    row.webpageExtraction &&
                                        row.webpageExtraction.candidates.length > 0 && (React.createElement("div", { className: "pl-8 pt-2 space-y-1.5" },
                                        React.createElement("p", { className: "text-[11px] font-mono text-zinc-500" },
                                            "Select a discovered image from \"",
                                            row.webpageExtraction.pageTitle,
                                            "\":"),
                                        React.createElement("div", { className: "grid grid-cols-3 sm:grid-cols-4 gap-2" }, row.webpageExtraction.candidates.slice(0, 8).map((cand, cIdx) => (React.createElement("button", { key: cand.url + cIdx, type: "button", onClick: () => handleSelectRowWebpageCandidate(row.id, cand.url), className: "text-left border border-zinc-200 dark:border-zinc-800 p-1 hover:border-zinc-900 dark:hover:border-zinc-200 bg-zinc-50 dark:bg-zinc-900" },
                                            React.createElement("div", { className: "aspect-4/3 bg-zinc-100 dark:bg-zinc-800 overflow-hidden mb-1" },
                                                React.createElement(ResilientImage, { src: cand.url, alt: cand.label, className: "w-full h-full" })),
                                            React.createElement("p", { className: "text-[10px] truncate" }, cand.label)))))))));
                            })))))),
                    isLoading && (React.createElement("div", { className: "flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 py-2" },
                        React.createElement(Loader2, { className: "w-4 h-4 animate-spin" }),
                        React.createElement("span", null, uploadProgressText || 'Processing...'))),
                    errorMessage && (React.createElement("div", { className: "flex items-start gap-2 p-3 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-lg" },
                        React.createElement(AlertCircle, { className: "w-4 h-4 shrink-0 mt-0.5" }),
                        React.createElement("span", null, errorMessage))),
                    duplicateWarning && activeTab !== 'bulk_url' && (React.createElement("div", { className: "p-3 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg" },
                        React.createElement("strong", null, "Duplicate Detected (Canonical URL or SHA-256 Hash):"),
                        " An identical image already exists in your library as",
                        ' ',
                        React.createElement("span", { className: "font-semibold" },
                            "\"",
                            duplicateWarning.title,
                            "\""),
                        " (",
                        duplicateWarning.id,
                        "). You can reuse it across galleries without re-uploading.")),
                    previewCandidate && activeTab !== 'bulk_url' && (React.createElement("div", { className: "border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-3 bg-zinc-50/40 dark:bg-zinc-950/30" },
                        React.createElement("div", { className: "flex items-center justify-between text-xs text-zinc-500" },
                            React.createElement("span", null,
                                "Verified Preview (",
                                candidates.length,
                                " file",
                                candidates.length > 1 ? 's' : '',
                                ")"),
                            React.createElement("span", { className: "font-mono tabular-nums" },
                                previewCandidate.mimeType,
                                " \u00B7 ",
                                previewCandidate.width,
                                "\u00D7",
                                previewCandidate.height,
                                "px \u00B7 ",
                                (previewCandidate.fileSize / 1024).toFixed(1),
                                " KB")),
                        React.createElement("div", { className: "aspect-16/10 max-h-56 w-full rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" },
                            React.createElement(ResilientImage, { src: previewCandidate.dataUrl || previewCandidate.remoteUrl, alt: previewCandidate.title, fitMode: "contain", className: "w-full h-full" })),
                        React.createElement("div", { className: "text-[11px] font-mono tabular-nums bg-zinc-100 dark:bg-zinc-950 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-1" },
                            React.createElement("div", { className: "flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-semibold" },
                                React.createElement(Database, { className: "w-3.5 h-3.5" }),
                                React.createElement("span", null, "Media Metadata (stored with the WordPress attachment):")),
                            React.createElement("pre", { className: "text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-pre-wrap leading-relaxed" }, previewMediaDescription),
                            React.createElement("div", { className: "text-[10px] text-zinc-500 pt-1 border-t border-zinc-200 dark:border-zinc-800 truncate" },
                                "Content Hash: ",
                                previewCandidate.contentHash))))),
                React.createElement("div", { className: activeTab === 'bulk_url' ? 'lg:col-span-4 space-y-4' : 'lg:col-span-5 space-y-4' },
                    activeTab !== 'bulk_url' && (React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, "Custom Title"),
                        React.createElement("input", { type: "text", value: customTitle, onChange: (e) => setCustomTitle(e.target.value), placeholder: "Editorial title for this asset", className: "w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" }))),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, "Assign to Gallery (Optional \u2014 stored once in Central Library)"),
                        React.createElement("select", { value: targetGalleryId, onChange: (e) => setTargetGalleryId(e.target.value), className: "w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" },
                            React.createElement("option", { value: "" }, "Central Library Only (No Gallery Yet)"),
                            galleries
                                .filter((g) => !g.archived)
                                .map((g) => (React.createElement("option", { key: g.id, value: g.id }, g.title))))),
                    activeTab === 'bulk_url' && targetGalleryId && bulkStats.libraryDups > 0 && (React.createElement("label", { className: "flex items-start gap-2 p-3 text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 cursor-pointer" },
                        React.createElement("input", { type: "checkbox", checked: linkExistingDuplicatesToGallery, onChange: (e) => setLinkExistingDuplicatesToGallery(e.target.checked), className: "mt-0.5 accent-zinc-900 dark:accent-zinc-100" }),
                        React.createElement("span", null,
                            "Link the ",
                            React.createElement("strong", null, bulkStats.libraryDups),
                            " already-imported library match(es) directly to the selected gallery without re-importing duplicate files."))),
                    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, "Category"),
                            React.createElement("select", { value: selectedCategory, onChange: (e) => setSelectedCategory(e.target.value), className: "w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" }, categories.map((c) => (React.createElement("option", { key: c.id, value: c.name }, c.name))))),
                        React.createElement("div", null,
                            React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, "Tags (comma-separated)"),
                            React.createElement("input", { type: "text", value: tagInput, onChange: (e) => setTagInput(e.target.value), placeholder: "minimalism, concrete", className: "w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" }))),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, activeTab === 'bulk_url' ? 'Shared Batch Description' : 'Description'),
                        React.createElement("textarea", { rows: 2, value: description, onChange: (e) => setDescription(e.target.value), placeholder: "Context, provenance, or visual characteristics...", className: "w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" })),
                    React.createElement("div", null,
                        React.createElement("label", { className: "block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1" }, activeTab === 'bulk_url'
                            ? 'Shared Evaluation Notes'
                            : 'Personal Evaluation Notes'),
                        React.createElement("textarea", { rows: 2, value: notes, onChange: (e) => setNotes(e.target.value), placeholder: "Private notes on lighting, composition, or reference intent...", className: "w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100" })),
                    React.createElement("div", { className: "pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-3" },
                        React.createElement("button", { type: "button", onClick: onClose, className: "px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100" }, "Cancel"),
                        activeTab === 'bulk_url' ? (React.createElement("button", { type: "button", disabled: isLoading ||
                                (bulkStats.verified === 0 &&
                                    !(targetGalleryId &&
                                        linkExistingDuplicatesToGallery &&
                                        bulkStats.libraryDups > 0)), onClick: handleConfirmBulkImport, className: "inline-flex items-center gap-2 px-5 py-2 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0" },
                            React.createElement(Check, { className: "w-4 h-4" }),
                            "Confirm Bulk Import (",
                            bulkStats.verified,
                            " New",
                            targetGalleryId && linkExistingDuplicatesToGallery && bulkStats.libraryDups > 0
                                ? ` + ${bulkStats.libraryDups} Linked`
                                : '',
                            ")")) : (React.createElement("button", { type: "button", disabled: candidates.length === 0 || isLoading, onClick: handleConfirmImport, className: "inline-flex items-center gap-2 px-5 py-2 text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0" },
                            React.createElement(Check, { className: "w-4 h-4" }),
                            "Confirm & Import (",
                            candidates.length,
                            ")"))))))));
};
