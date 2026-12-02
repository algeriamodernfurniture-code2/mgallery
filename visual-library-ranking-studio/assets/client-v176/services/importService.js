import { verifyImageMagicBytes } from '../utils/urlSecurity.js';
import { cleanImageUrl, normalizeGoogleSheetCsvUrl, normalizeUrlKey, } from '../utils/urlCanonicalizer.js';
import { generateUuid } from './databaseService.js';
import { computeStringSha256 } from './exportImportService.js';
/**
 * Validates a local File upload using magic-byte file signature checks, size limits,
 * image dimensions, and SHA-256 content hash calculation.
 */
export async function validateAndReadLocalImageFile(file, maxFileSizeMb = 15, maxDimensionPx = 8192) {
    const maxBytes = maxFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
        throw new Error(`File "${file.name}" (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds maximum size of ${maxFileSizeMb} MB.`);
    }
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const sig = verifyImageMagicBytes(bytes);
    if (!sig.valid || !sig.mimeType) {
        throw new Error(`File "${file.name}" rejected: ${sig.reason || 'Unsupported image signature.'}`);
    }
    // Compute SHA-256 content hash over actual binary bytes
    let contentHash = '';
    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const hashBuf = await crypto.subtle.digest('SHA-256', arrayBuffer);
        contentHash =
            'sha256_' +
                Array.from(new Uint8Array(hashBuf))
                    .map((b) => b.toString(16).padStart(2, '0'))
                    .join('');
    }
    else {
        contentHash = await computeStringSha256(`${file.name}_${file.size}_${bytes[0]}_${bytes[15]}`);
    }
    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
        reader.readAsDataURL(file);
    });
    // Measure actual image dimensions
    const dims = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth || sig.width || 1200, height: img.naturalHeight || sig.height || 900 });
        img.onerror = () => resolve({ width: sig.width || 1200, height: sig.height || 900 });
        img.src = dataUrl;
    });
    if (dims.width > maxDimensionPx || dims.height > maxDimensionPx) {
        throw new Error(`Image dimensions (${dims.width}×${dims.height}px) exceed limit of ${maxDimensionPx}px.`);
    }
    const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    return {
        originalFilename: file.name,
        title: cleanTitle || 'Uploaded Image',
        mimeType: sig.mimeType,
        fileSize: file.size,
        width: dims.width,
        height: dims.height,
        contentHash,
        dataUrl,
        originalImageUrl: '',
        originalWebpageUrl: '',
        importMethod: 'direct_upload',
    };
}
export class DirectUrlImportError extends Error {
    constructor(message, opts) {
        super(message);
        this.name = 'DirectUrlImportError';
        this.isHtmlWebpage = opts?.isHtmlWebpage;
        this.httpStatus = opts?.httpStatus;
    }
}
/**
 * Retrieves and validates a direct image URL through the SSRF-protected backend proxy.
 */
export async function fetchDirectImageUrlCandidate(imageUrl, maxFileSizeMb = 15, webpageUrl = '') {
    const response = await fetch(`${window.VLRS_CONFIG?.restUrl || '/wp-json/vlrs/v1/'}import/image-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.VLRS_CONFIG?.nonce || '' },
        body: JSON.stringify({ url: imageUrl, maxFileSizeMb }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new DirectUrlImportError(data.message || data.error || `Failed to retrieve image from URL (HTTP ${response.status}).`, {
            isHtmlWebpage: Boolean(data.isHtmlWebpage),
            httpStatus: data.httpStatus || response.status,
        });
    }
    const cleanTitle = (data.filename || 'Imported Image')
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ');
    return {
        originalFilename: data.filename,
        title: cleanTitle,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
        width: data.width || 1200,
        height: data.height || 900,
        contentHash: `sha256_${data.contentHash}`,
        remoteUrl: data.sourceUrl || imageUrl,
        originalImageUrl: data.sourceUrl || imageUrl,
        originalWebpageUrl: webpageUrl || '',
        importMethod: webpageUrl ? 'webpage_extract' : 'image_url',
    };
}
/**
 * Fetches a remote CSV or Published Google Sheet CSV through the SSRF-safe backend proxy.
 */
export async function fetchRemoteSheetCsvText(rawSheetUrl) {
    const normalizedUrl = normalizeGoogleSheetCsvUrl(rawSheetUrl);
    const response = await fetch(`${window.VLRS_CONFIG?.restUrl || '/wp-json/vlrs/v1/'}import/sheet-csv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.VLRS_CONFIG?.nonce || '' },
        body: JSON.stringify({ url: normalizedUrl }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || data.error || `Failed to retrieve Google Sheet / CSV (HTTP ${response.status}).`);
    }
    return {
        csvText: String(data.csvText || ''),
        finalUrl: String(data.finalUrl || normalizedUrl),
    };
}
/**
 * Extracts OpenGraph and candidate preview images from a webpage URL via backend.
 */
export async function extractWebpageImageCandidates(webpageUrl) {
    const response = await fetch(`${window.VLRS_CONFIG?.restUrl || '/wp-json/vlrs/v1/'}import/webpage-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.VLRS_CONFIG?.nonce || '' },
        body: JSON.stringify({ url: webpageUrl }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to inspect webpage URL.');
    }
    return data;
}
/**
 * Converts a ValidatedImportCandidate into a complete ImageAsset record ready for WordPress Media Library upload and workspace persistence.
 */
export function buildImageAssetFromCandidate(params) {
    const { candidate, ownerId, customTitle, description = '', categories = [], tags = [], notes = '', } = params;
    const id = generateUuid('asset');
    const now = new Date().toISOString();
    // Store the cleaned canonical source URL in originalImageUrl
    const canonicalSourceUrl = candidate.originalImageUrl
        ? cleanImageUrl(candidate.originalImageUrl).cleanedUrl
        : '';
    return {
        id,
        ownerId,
        originalFilename: candidate.originalFilename,
        title: (customTitle || candidate.title || 'Untitled Image').trim(),
        description,
        originalImageUrl: canonicalSourceUrl || candidate.originalImageUrl,
        originalWebpageUrl: candidate.originalWebpageUrl,
        fileType: candidate.mimeType,
        fileSize: candidate.fileSize,
        width: candidate.width,
        height: candidate.height,
        contentHash: candidate.contentHash,
        uploadDate: now,
        updatedAt: now,
        importMethod: candidate.importMethod,
        categories,
        tags,
        notes,
        favorite: false,
        imageUrl: candidate.dataUrl || candidate.remoteUrl || '',
        pendingRemoteImportUrl: candidate.remoteUrl || '',
    };
}
/**
 * Creates an explicit Webpage Bookmark asset record when webpage image extraction is unsuccessful
 * (Spec §6.C: "Allow saving the URL as a bookmark if image extraction is unsuccessful.
 * Never claim a webpage image was imported successfully when only its URL was saved.")
 */
export function buildWebpageBookmarkAsset(params) {
    const id = generateUuid('asset');
    const now = new Date().toISOString();
    const svgCard = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
    <rect width="100%" height="100%" fill="#18181b" />
    <rect x="48" y="48" width="704" height="504" fill="none" stroke="#3f3f46" stroke-width="2" />
    <text x="88" y="140" fill="#a1a1aa" font-family="monospace" font-size="16">WEBPAGE BOOKMARK REFERENCE (NO IMAGE EXTRACTED)</text>
    <text x="88" y="220" fill="#f4f4f5" font-family="sans-serif" font-size="28" font-weight="600">${(params.pageTitle || 'Saved Webpage Reference').replace(/[<>&"]/g, '').slice(0, 42)}</text>
    <text x="88" y="280" fill="#71717a" font-family="monospace" font-size="15">${params.webpageUrl.replace(/[<>&"]/g, '').slice(0, 62)}</text>
  </svg>`;
    return {
        id,
        ownerId: params.ownerId,
        originalFilename: 'webpage-bookmark.url',
        title: params.pageTitle || params.webpageUrl,
        description: params.pageDescription || 'Saved webpage bookmark (image binary not extracted).',
        originalImageUrl: '',
        originalWebpageUrl: params.webpageUrl,
        fileType: 'bookmark/url',
        fileSize: params.webpageUrl.length,
        width: 800,
        height: 600,
        contentHash: `bookmark_${encodeURIComponent(params.webpageUrl).slice(0, 64)}`,
        uploadDate: now,
        updatedAt: now,
        importMethod: 'webpage_bookmark',
        categories: params.categories || [],
        tags: [...(params.tags || []), 'webpage-bookmark'],
        notes: `Webpage bookmark saved from ${params.webpageUrl}.`,
        favorite: false,
        imageUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svgCard)}`,
    };
}
/**
 * Ports `TrimExistingImportedImageURLs` (`MigrateExistingImageSourceURLs` + `RemoveDuplicateManagedImages`)
 * from the VB script into the Central Library:
 * 1. Normalizes `originalImageUrl` on every existing asset using `cleanImageUrl` (updating metadata only,
 *    preserving the asset's UUID, image binary, gallery links, and rankings).
 * 2. Detects duplicate existing assets that resolve to the exact same canonical `NormalizeURL` key
 *    (or identical SHA-256 `contentHash`), keeps the primary asset, and safely remaps all gallery links,
 *    cover references, and ranking entries before removing the redundant duplicate asset records.
 */
export function cleanAndDeduplicateLibraryAssets(params) {
    const { assets, galleryAssets, rankingEntries, rankings, galleries, options } = params;
    const checkedCount = assets.length;
    let trimmedUrlCount = 0;
    // Step 1: Migrate/clean saved originalImageUrl metadata on all assets
    const migratedAssets = assets.map((asset) => {
        if (!asset.originalImageUrl)
            return asset;
        const cleaned = cleanImageUrl(asset.originalImageUrl, options);
        if (cleaned.cleanedUrl && cleaned.cleanedUrl !== asset.originalImageUrl) {
            trimmedUrlCount++;
            return {
                ...asset,
                originalImageUrl: cleaned.cleanedUrl,
                updatedAt: new Date().toISOString(),
            };
        }
        return asset;
    });
    // Step 2: Detect duplicates by canonical NormalizeURL key OR SHA-256 contentHash
    // Iterate from oldest to newest (or preserve existing order) so the earliest/first asset is kept
    const seenUrlKeyToPrimaryId = new Map();
    const seenHashToPrimaryId = new Map();
    const duplicateIdToPrimaryId = new Map();
    const keptAssets = [];
    for (const asset of migratedAssets) {
        const urlKey = asset.originalImageUrl ? normalizeUrlKey(asset.originalImageUrl, options) : '';
        const hashKey = asset.contentHash ? asset.contentHash.trim() : '';
        let matchedPrimaryId;
        if (urlKey && seenUrlKeyToPrimaryId.has(urlKey)) {
            matchedPrimaryId = seenUrlKeyToPrimaryId.get(urlKey);
        }
        else if (hashKey && seenHashToPrimaryId.has(hashKey)) {
            matchedPrimaryId = seenHashToPrimaryId.get(hashKey);
        }
        if (matchedPrimaryId && matchedPrimaryId !== asset.id) {
            duplicateIdToPrimaryId.set(asset.id, matchedPrimaryId);
        }
        else {
            keptAssets.push(asset);
            if (urlKey)
                seenUrlKeyToPrimaryId.set(urlKey, asset.id);
            if (hashKey)
                seenHashToPrimaryId.set(hashKey, asset.id);
        }
    }
    const removedAssetIds = Array.from(duplicateIdToPrimaryId.keys());
    if (removedAssetIds.length === 0) {
        return {
            assets: migratedAssets,
            galleryAssets,
            rankingEntries,
            rankings,
            galleries,
            checkedCount,
            trimmedUrlCount,
            removedDuplicateCount: 0,
            removedAssetIds: [],
        };
    }
    // Step 3: Safely remap gallery links, coverAssetIds, and rankings so no collection loses an image reference
    const remappedGalleryAssets = [];
    const seenGalleryAssetPairs = new Set();
    for (const link of galleryAssets) {
        const targetAssetId = duplicateIdToPrimaryId.get(link.assetId) || link.assetId;
        const pairKey = `${link.galleryId}::${targetAssetId}`;
        if (!seenGalleryAssetPairs.has(pairKey)) {
            seenGalleryAssetPairs.add(pairKey);
            remappedGalleryAssets.push(targetAssetId === link.assetId ? link : { ...link, assetId: targetAssetId });
        }
    }
    const remappedGalleries = galleries.map((gal) => {
        const replacementCover = duplicateIdToPrimaryId.get(gal.coverAssetId);
        return replacementCover ? { ...gal, coverAssetId: replacementCover } : gal;
    });
    const remappedRankingEntries = [];
    const seenRankingProfileAsset = new Set();
    for (const entry of rankingEntries) {
        const targetAssetId = duplicateIdToPrimaryId.get(entry.assetId) || entry.assetId;
        const key = `${entry.rankingId}::${entry.profileId}::${targetAssetId}`;
        if (!seenRankingProfileAsset.has(key)) {
            seenRankingProfileAsset.add(key);
            remappedRankingEntries.push(targetAssetId === entry.assetId ? entry : { ...entry, assetId: targetAssetId });
        }
    }
    const remappedRankings = rankings.map((rank) => {
        const nextIds = Array.from(new Set(rank.selectedAssetIds.map((id) => duplicateIdToPrimaryId.get(id) || id)));
        return { ...rank, selectedAssetIds: nextIds };
    });
    return {
        assets: keptAssets,
        galleryAssets: remappedGalleryAssets,
        rankingEntries: remappedRankingEntries,
        rankings: remappedRankings,
        galleries: remappedGalleries,
        checkedCount,
        trimmedUrlCount,
        removedDuplicateCount: removedAssetIds.length,
        removedAssetIds,
    };
}
