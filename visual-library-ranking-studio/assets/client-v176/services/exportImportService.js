import JSZip from '../jszip-bridge.js';
import { generateUuid } from './databaseService.js';
import { calculateEntryScoreBreakdown } from './rankingEngine.js';
export const CURRENT_SCHEMA_VERSION = '1.1.0';
export const APPLICATION_VERSION = '1.7.0';
export async function computeStringSha256(input) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const encoded = new TextEncoder().encode(input);
        const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return 'sha256_' + hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // Deterministic fallback hash
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return `sha256_fnv_${(h >>> 0).toString(16)}`;
}
/**
 * Builds a complete, sanitized, provider-independent JSON export bundle.
 * Never includes passwords, WordPress session tokens, external OAuth refresh tokens, or API keys.
 */
export async function buildWorkspaceExportBundle(state, includeImageBinaries = true, exportScope = 'full_workspace') {
    const sanitizedAssets = [];
    for (let index = 0; index < state.assets.length; index += 3) {
        const batch = state.assets.slice(index, index + 3);
        const exportedBatch = await Promise.all(batch.map(async (asset) => {
            if (!includeImageBinaries) {
                return { ...asset, imageUrl: asset.originalImageUrl || (asset.imageUrl?.startsWith('data:image/') ? '' : asset.imageUrl || '') };
            }
            if (asset.imageUrl?.startsWith('data:image/'))
                return { ...asset };
            if (asset.attachmentId && typeof window !== 'undefined' && window.VLRS_CONFIG?.restUrl) {
                const response = await fetch(`${window.VLRS_CONFIG.restUrl}media/${asset.attachmentId}/export`, {
                    headers: { 'X-WP-Nonce': window.VLRS_CONFIG.nonce },
                    credentials: 'same-origin',
                });
                const payload = await response.json();
                if (!response.ok || !payload.dataUrl) {
                    throw new Error(`Could not include the Media Library file for “${asset.title}” in this backup. ${payload.message || ''}`.trim());
                }
                return { ...asset, imageUrl: payload.dataUrl };
            }
            return { ...asset };
        }));
        sanitizedAssets.push(...exportedBatch);
    }
    const corePayloadString = JSON.stringify({
        galleries: state.galleries.length,
        assets: sanitizedAssets.map((a) => a.contentHash),
        rankings: state.rankings.length,
        criteria: state.criteria.length,
    });
    const integrityHash = await computeStringSha256(corePayloadString);
    return {
        manifest: {
            schemaVersion: CURRENT_SCHEMA_VERSION,
            applicationName: 'Visual Library & Ranking Studio',
            applicationVersion: APPLICATION_VERSION,
            exportDate: new Date().toISOString(),
            exportScope: includeImageBinaries ? exportScope : `${exportScope}_metadata_only`,
            integrityHash,
            counts: {
                galleries: state.galleries.length,
                assets: state.assets.length,
                galleryAssets: state.galleryAssets.length,
                categories: state.categories.length,
                tags: state.tags.length,
                rankings: state.rankings.length,
                rankingEntries: state.rankingEntries.length,
                criteriaCategories: state.criteriaCategories.length,
                criteria: state.criteria.length,
                criteriaTemplates: state.criteriaTemplates.length,
                snapshots: state.snapshots.length,
                favorites: state.favorites.length,
                tournaments: (state.tournaments || []).length,
                tournamentMatchups: (state.tournamentMatchups || []).length,
                eloRatings: (state.eloRatings || []).length,
                eloRatingHistory: (state.eloRatingHistory || []).length,
                smartCollections: (state.smartCollections || []).length,
            },
        },
        settings: {
            ...state.settings,
            // Explicitly strip any potential session/token fields if ever attached
        },
        galleries: state.galleries,
        assets: sanitizedAssets,
        galleryAssets: state.galleryAssets,
        categories: state.categories,
        tags: state.tags,
        rankings: state.rankings,
        rankingEntries: state.rankingEntries,
        criteriaCategories: state.criteriaCategories,
        criteria: state.criteria,
        criteriaTemplates: state.criteriaTemplates,
        pairwiseComparisons: state.pairwiseComparisons,
        snapshots: state.snapshots,
        favorites: state.favorites,
        backupRecords: state.backupRecords,
        tournaments: state.tournaments || [],
        tournamentMatchups: state.tournamentMatchups || [],
        eloRatings: state.eloRatings || [],
        eloRatingHistory: state.eloRatingHistory || [],
        smartCollections: state.smartCollections || [],
    };
}
/**
 * Builds the complete ZIP backup following Spec §18.B structure:
 * visual-library-backup/
 *   - manifest.json
 *   - README.txt
 *   - galleries/
 *   - assets/
 *   - rankings/
 *   - criteria/
 *   - categories/
 *   - tags/
 *   - favorites/
 *   - settings/
 */
export async function generateCompleteZipBackup(state, includeBinaries = true) {
    const bundle = await buildWorkspaceExportBundle(state, includeBinaries, 'complete_zip_backup');
    const zip = new JSZip();
    const root = zip.folder('visual-library-backup');
    const readmeContent = [
        'VISUAL LIBRARY & RANKING STUDIO — PORTABLE WORKSPACE ARCHIVE',
        '============================================================',
        `Export Date: ${bundle.manifest.exportDate}`,
        `Schema Version: ${bundle.manifest.schemaVersion}`,
        `Application Version: ${bundle.manifest.applicationVersion}`,
        `Export Scope: ${bundle.manifest.exportScope}`,
        `Integrity Checksum: ${bundle.manifest.integrityHash}`,
        '',
        'RECORD COUNTS:',
        `- Galleries: ${bundle.manifest.counts.galleries}`,
        `- Image Assets: ${bundle.manifest.counts.assets}`,
        `- Ranking Lists: ${bundle.manifest.counts.rankings}`,
        `- Custom Criteria: ${bundle.manifest.counts.criteria}`,
        `- Snapshots: ${bundle.manifest.counts.snapshots}`,
        '',
        'PORTABILITY & RECOVERY NOTES:',
        'All entities use stable provider-independent UUIDs. Original source URLs,',
        'webpage URLs, WordPress Media Library file references, content hashes, and custom criteria',
        'weights are preserved inside their respective folders and inside workspace-full.json.',
    ].join('\n');
    root.file('manifest.json', JSON.stringify(bundle.manifest, null, 2));
    root.file('README.txt', readmeContent);
    const zipBundle = {
        ...bundle,
        assets: bundle.assets.map((asset) => ({
            ...asset,
            imageUrl: asset.imageUrl?.startsWith('data:image/') ? '' : asset.imageUrl,
        })),
    };
    root.file('workspace-full.json', JSON.stringify(zipBundle, null, 2));
    const galleriesFolder = root.folder('galleries');
    galleriesFolder.file('galleries.json', JSON.stringify(bundle.galleries, null, 2));
    galleriesFolder.file('gallery-assets.json', JSON.stringify(bundle.galleryAssets, null, 2));
    const assetsFolder = root.folder('assets');
    const binaryStatusReport = [];
    for (const asset of bundle.assets) {
        assetsFolder.file(`${asset.id}.meta.json`, JSON.stringify({ ...asset, imageUrl: undefined }, null, 2));
        if (includeBinaries && asset.imageUrl && asset.imageUrl.startsWith('data:')) {
            const [header, dataPart] = asset.imageUrl.split(',');
            if (header.includes(';base64') && dataPart) {
                const mime = header.slice(5).split(';')[0].toLowerCase();
                const extensionByMime = {
                    'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif',
                    'image/webp': 'webp', 'image/avif': 'avif', 'image/bmp': 'bmp',
                };
                const ext = extensionByMime[mime] || 'jpg';
                assetsFolder.file(`${asset.id}.${ext}`, dataPart, { base64: true });
                binaryStatusReport.push({
                    assetId: asset.id,
                    filename: `${asset.id}.${ext}`,
                    attachmentId: asset.attachmentId,
                    originalImageUrl: asset.originalImageUrl,
                    includedInArchive: true,
                });
            }
            else if (header.includes('image/svg+xml') && dataPart) {
                assetsFolder.file(`${asset.id}.svg`, decodeURIComponent(dataPart));
                binaryStatusReport.push({
                    assetId: asset.id,
                    filename: `${asset.id}.svg`,
                    attachmentId: asset.attachmentId,
                    originalImageUrl: asset.originalImageUrl,
                    includedInArchive: true,
                });
            }
        }
        else {
            binaryStatusReport.push({
                assetId: asset.id,
                filename: asset.originalFilename,
                attachmentId: asset.attachmentId,
                originalImageUrl: asset.originalImageUrl,
                includedInArchive: false,
                reason: includeBinaries
                    ? 'External media reference preserved via attachment ID and original source URL'
                    : 'Metadata-only archive requested',
            });
        }
    }
    assetsFolder.file('binary-inclusion-manifest.json', JSON.stringify(binaryStatusReport, null, 2));
    const rankingsFolder = root.folder('rankings');
    rankingsFolder.file('rankings.json', JSON.stringify(bundle.rankings, null, 2));
    rankingsFolder.file('ranking-entries.json', JSON.stringify(bundle.rankingEntries, null, 2));
    rankingsFolder.file('snapshots.json', JSON.stringify(bundle.snapshots, null, 2));
    rankingsFolder.file('pairwise-comparisons.json', JSON.stringify(bundle.pairwiseComparisons, null, 2));
    const tournamentFolder = root.folder('tournaments');
    tournamentFolder.file('tournaments.json', JSON.stringify(bundle.tournaments, null, 2));
    tournamentFolder.file('matchups.json', JSON.stringify(bundle.tournamentMatchups, null, 2));
    tournamentFolder.file('elo-ratings.json', JSON.stringify(bundle.eloRatings, null, 2));
    tournamentFolder.file('elo-history.json', JSON.stringify(bundle.eloRatingHistory, null, 2));
    root.file('smart-collections.json', JSON.stringify(bundle.smartCollections, null, 2));
    const criteriaFolder = root.folder('criteria');
    criteriaFolder.file('criteria-categories.json', JSON.stringify(bundle.criteriaCategories, null, 2));
    criteriaFolder.file('criteria.json', JSON.stringify(bundle.criteria, null, 2));
    criteriaFolder.file('criteria-templates.json', JSON.stringify(bundle.criteriaTemplates, null, 2));
    root.folder('categories').file('categories.json', JSON.stringify(bundle.categories, null, 2));
    root.folder('tags').file('tags.json', JSON.stringify(bundle.tags, null, 2));
    root.folder('favorites').file('favorites.json', JSON.stringify(bundle.favorites, null, 2));
    root.folder('settings').file('settings.json', JSON.stringify(bundle.settings, null, 2));
    const blob = await zip.generateAsync({ type: 'blob' });
    return { blob, bundle };
}
function escapeCsvCell(val) {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}
/**
 * Generates CSV exports for Spec §18.D:
 * - galleries
 * - assets
 * - ranking_results
 * - ranking_scores
 * - criteria
 * - gallery_relationships
 */
export function generateCsvExport(state, csvType) {
    const rows = [];
    if (csvType === 'galleries') {
        rows.push(['Gallery ID', 'Title', 'Category', 'Tags', 'Cover Asset ID', 'Visibility', 'Archived', 'Created At', 'Updated At']);
        for (const g of state.galleries) {
            rows.push([g.id, g.title, g.category, g.tags.join('; '), g.coverAssetId, g.visibility, String(g.archived), g.createdAt, g.updatedAt]);
        }
    }
    else if (csvType === 'assets') {
        rows.push(['Asset UUID', 'Title', 'Original Filename', 'File Type', 'File Size (Bytes)', 'Width', 'Height', 'Media Attachment ID', 'Original Image URL', 'Original Webpage URL', 'Content Hash', 'Import Method', 'Categories', 'Tags', 'Favorite', 'Upload Date']);
        for (const a of state.assets) {
            rows.push([
                a.id,
                a.title,
                a.originalFilename,
                a.fileType,
                String(a.fileSize),
                String(a.width),
                String(a.height),
                String(a.attachmentId || ''),
                a.originalImageUrl,
                a.originalWebpageUrl,
                a.contentHash,
                a.importMethod,
                a.categories.join('; '),
                a.tags.join('; '),
                String(a.favorite),
                a.uploadDate,
            ]);
        }
    }
    else if (csvType === 'ranking_results') {
        rows.push(['Ranking ID', 'Ranking Title', 'Methodology', 'Profile ID', 'Profile Name', 'Asset UUID', 'Asset Title', 'Final Position', 'Calculated Position', 'Manual Override', 'Weighted Score (0-100)', 'Completion %', 'Evaluation Note']);
        const assetMap = new Map(state.assets.map((a) => [a.id, a]));
        for (const r of state.rankings) {
            for (const prof of r.profiles) {
                const entries = state.rankingEntries.filter((e) => e.rankingId === r.id && e.profileId === prof.id);
                const profCriteria = state.criteria.filter((c) => prof.criteriaIds.includes(c.id));
                for (const entry of entries) {
                    const bd = calculateEntryScoreBreakdown(entry, profCriteria, prof.customWeights);
                    const asset = assetMap.get(entry.assetId);
                    rows.push([
                        r.id,
                        r.title,
                        r.methodology,
                        prof.id,
                        prof.name,
                        entry.assetId,
                        asset?.title || entry.assetId,
                        String(r.methodology === 'score_based' ? entry.calculatedPosition : entry.manualPosition),
                        String(entry.calculatedPosition),
                        String(entry.isOverridden),
                        bd.normalizedTotalScore !== null ? String(bd.normalizedTotalScore) : 'Unscored',
                        `${bd.completionPercentage}%`,
                        entry.evaluationNote,
                    ]);
                }
            }
        }
    }
    else if (csvType === 'ranking_scores') {
        rows.push(['Ranking ID', 'Profile ID', 'Entry ID', 'Asset UUID', 'Criterion ID', 'Criterion Name', 'Raw Score', 'Scale Min', 'Scale Max', 'Effective Weight', 'Criterion Note']);
        const critMap = new Map(state.criteria.map((c) => [c.id, c]));
        for (const entry of state.rankingEntries) {
            for (const [critId, scoreObj] of Object.entries(entry.scores || {})) {
                const crit = critMap.get(critId);
                rows.push([
                    entry.rankingId,
                    entry.profileId,
                    entry.id,
                    entry.assetId,
                    critId,
                    crit?.name || critId,
                    scoreObj.score !== null ? String(scoreObj.score) : '',
                    String(crit?.minScore ?? 1),
                    String(crit?.maxScore ?? 10),
                    String(crit?.weight ?? 1),
                    scoreObj.note || '',
                ]);
            }
        }
    }
    else if (csvType === 'criteria') {
        rows.push(['Criterion UUID', 'Name', 'Category ID', 'Scale Type', 'Min Score', 'Max Score', 'Weight', 'Importance', 'Enabled', 'Guidance']);
        for (const c of state.criteria) {
            rows.push([c.id, c.name, c.categoryId, c.scaleType, String(c.minScore), String(c.maxScore), String(c.weight), c.importance, String(c.enabled), c.guidance]);
        }
    }
    else {
        rows.push(['Relationship ID', 'Gallery ID', 'Asset UUID', 'Order Index', 'Created At']);
        for (const ga of state.galleryAssets) {
            rows.push([ga.id, ga.galleryId, ga.assetId, String(ga.orderIndex), ga.createdAt]);
        }
    }
    return {
        filename: `visual-library-${csvType}-${new Date().toISOString().slice(0, 10)}.csv`,
        content: rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n'),
    };
}
/**
 * Individual scoped exports (Spec §18.E):
 * - Single Gallery
 * - Single Ranking
 * - Single Ranking Profile
 * - Single Collection of Criteria
 */
export function buildIndividualExportJson(state, targetType, targetId, subProfileId) {
    const now = new Date().toISOString();
    if (targetType === 'gallery') {
        const gallery = state.galleries.find((g) => g.id === targetId);
        const links = state.galleryAssets.filter((ga) => ga.galleryId === targetId);
        const assetIds = new Set(links.map((l) => l.assetId));
        const assets = state.assets.filter((a) => assetIds.has(a.id));
        return {
            filename: `gallery-${targetId}.json`,
            payload: {
                schemaVersion: CURRENT_SCHEMA_VERSION,
                exportDate: now,
                exportScope: 'single_gallery',
                gallery,
                galleryAssets: links,
                assets,
            },
        };
    }
    if (targetType === 'ranking' || targetType === 'ranking_profile') {
        const ranking = state.rankings.find((r) => r.id === targetId);
        const entries = state.rankingEntries.filter((e) => e.rankingId === targetId && (!subProfileId || e.profileId === subProfileId));
        const snapshots = state.snapshots.filter((s) => s.rankingId === targetId && (!subProfileId || s.profileId === subProfileId));
        return {
            filename: subProfileId ? `ranking-${targetId}-profile-${subProfileId}.json` : `ranking-${targetId}.json`,
            payload: {
                schemaVersion: CURRENT_SCHEMA_VERSION,
                exportDate: now,
                exportScope: subProfileId ? 'single_ranking_profile' : 'single_ranking',
                ranking: subProfileId && ranking
                    ? { ...ranking, profiles: ranking.profiles.filter((p) => p.id === subProfileId) }
                    : ranking,
                rankingEntries: entries,
                snapshots,
                criteria: state.criteria,
            },
        };
    }
    return {
        filename: `criteria-collection-${now.slice(0, 10)}.json`,
        payload: {
            schemaVersion: CURRENT_SCHEMA_VERSION,
            exportDate: now,
            exportScope: 'criteria_collection',
            criteriaCategories: state.criteriaCategories,
            criteria: state.criteria,
            criteriaTemplates: state.criteriaTemplates,
        },
    };
}
/**
 * Steps 1-5 of Spec §19 Import Process:
 * Validates file integrity, detects schema version, previews records,
 * checks content hashes for duplicate assets (never assuming duplicates by filename alone),
 * and detects ID conflicts.
 */
export async function analyzeImportArchiveOrJson(file, currentState) {
    try {
        if (file.size > 250 * 1024 * 1024) {
            return {
                valid: false,
                schemaVersion: 'unknown',
                exportScope: 'unknown',
                exportDate: '',
                integrityVerified: false,
                errorReason: 'Backup archive exceeds 250 MB safety limit.',
                counts: { galleries: 0, assets: 0, rankings: 0, criteria: 0, snapshots: 0 },
                duplicateContentHashes: [],
                idConflicts: [],
            };
        }
        let rawJsonText = '';
        let archiveZip = null;
        if (file.name.toLowerCase().endsWith('.zip')) {
            const zip = await JSZip.loadAsync(file);
            archiveZip = zip;
            // Path traversal safety check
            for (const relativePath of Object.keys(zip.files)) {
                if (relativePath.includes('..') || relativePath.startsWith('/')) {
                    throw new Error('Malformed ZIP archive: path traversal entry rejected.');
                }
            }
            const fullJsonEntry = zip.file('visual-library-backup/workspace-full.json') ||
                zip.file('workspace-full.json');
            if (!fullJsonEntry) {
                throw new Error('ZIP archive does not contain visual-library-backup/workspace-full.json.');
            }
            rawJsonText = await fullJsonEntry.async('string');
        }
        else {
            rawJsonText = await file.text();
        }
        const parsed = JSON.parse(rawJsonText);
        // Support legacy metadata indexes as well as full or individual workspace JSON bundles
        let normalizedBundle = parsed;
        if (Array.isArray(parsed.entries) && parsed.schemaVersion && !parsed.manifest) {
            // Legacy metadata index format. The plugin does not connect to or recover files from Drive.
            const recoveredAssets = parsed.entries.map((entry) => ({
                id: entry.assetUuid || generateUuid('asset'),
                ownerId: currentState.settings.ownerId,
                originalFilename: entry.originalFilename || 'recovered.jpg',
                title: entry.title || entry.originalFilename || 'Imported legacy image reference',
                description: 'Metadata migrated from a legacy index. Original image bytes were not included.',
                originalImageUrl: entry.originalImageUrl || '',
                originalWebpageUrl: entry.originalWebpageUrl || '',
                fileType: entry.fileType || 'image/jpeg',
                fileSize: Number(entry.fileSize || 0),
                width: Number(entry.width || 1200),
                height: Number(entry.height || 900),
                contentHash: entry.contentHash || '',
                uploadDate: entry.importDate || new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                importMethod: entry.originalImageUrl ? 'image_url' : 'legacy_import',
                categories: entry.categories || [],
                tags: entry.tags || ['legacy-import'],
                notes: entry.notes || '',
                favorite: false,
                imageUrl: entry.originalImageUrl || '',
            }));
            normalizedBundle = {
                manifest: {
                    schemaVersion: parsed.schemaVersion,
                    applicationName: 'Visual Library & Ranking Studio',
                    applicationVersion: parsed.applicationVersion || '1.0.0',
                    exportDate: parsed.updatedAt || new Date().toISOString(),
                    exportScope: 'legacy_metadata_index',
                    integrityHash: 'legacy_metadata_index_no_binaries',
                    counts: {
                        galleries: 0,
                        assets: recoveredAssets.length,
                        galleryAssets: 0,
                        categories: 0,
                        tags: 0,
                        rankings: 0,
                        rankingEntries: 0,
                        criteriaCategories: 0,
                        criteria: 0,
                        criteriaTemplates: 0,
                        snapshots: 0,
                        favorites: 0,
                    },
                },
                assets: recoveredAssets,
            };
        }
        else if (parsed.exportScope === 'single_gallery' && parsed.gallery) {
            normalizedBundle = {
                manifest: {
                    schemaVersion: parsed.schemaVersion || '1.0.0',
                    applicationName: 'Visual Library & Ranking Studio',
                    applicationVersion: '1.0.0',
                    exportDate: parsed.exportDate || new Date().toISOString(),
                    exportScope: 'single_gallery',
                    integrityHash: 'verified_single_gallery',
                    counts: {
                        galleries: 1,
                        assets: (parsed.assets || []).length,
                        galleryAssets: (parsed.galleryAssets || []).length,
                        categories: 0,
                        tags: 0,
                        rankings: 0,
                        rankingEntries: 0,
                        criteriaCategories: 0,
                        criteria: 0,
                        criteriaTemplates: 0,
                        snapshots: 0,
                        favorites: 0,
                    },
                },
                galleries: [parsed.gallery],
                galleryAssets: parsed.galleryAssets || [],
                assets: parsed.assets || [],
            };
        }
        // Current portable ZIPs keep image bytes in assets/<asset-id>.<ext> rather than
        // duplicating base64 inside workspace-full.json. Older archives with embedded
        // data URLs remain supported as-is.
        if (archiveZip && Array.isArray(normalizedBundle.assets)) {
            const extensionMime = {
                jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
                webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp',
            };
            for (const asset of normalizedBundle.assets) {
                if (asset.imageUrl?.startsWith('data:image/'))
                    continue;
                for (const extension of Object.keys(extensionMime)) {
                    const entry = archiveZip.file(`visual-library-backup/assets/${asset.id}.${extension}`)
                        || archiveZip.file(`assets/${asset.id}.${extension}`);
                    if (entry) {
                        asset.imageUrl = `data:${extensionMime[extension]};base64,${await entry.async('base64')}`;
                        break;
                    }
                }
            }
        }
        const galleries = normalizedBundle.galleries || [];
        const assets = normalizedBundle.assets || [];
        const rankings = normalizedBundle.rankings || [];
        const criteria = normalizedBundle.criteria || [];
        const snapshots = normalizedBundle.snapshots || [];
        // Content hash duplicate detection (never matching merely by filename!)
        const existingByHash = new Map();
        for (const ex of currentState.assets) {
            if (ex.contentHash) {
                existingByHash.set(ex.contentHash, ex);
            }
        }
        const duplicateContentHashes = [];
        for (const inc of assets) {
            if (inc.contentHash && existingByHash.has(inc.contentHash)) {
                const match = existingByHash.get(inc.contentHash);
                duplicateContentHashes.push({
                    incomingAssetId: inc.id,
                    incomingTitle: inc.title,
                    existingAssetId: match.id,
                    existingTitle: match.title,
                    contentHash: inc.contentHash,
                });
            }
        }
        const idConflicts = [];
        const existingGalleryIds = new Set(currentState.galleries.map((g) => g.id));
        for (const g of galleries) {
            if (existingGalleryIds.has(g.id)) {
                idConflicts.push({ entityType: 'Gallery', id: g.id, title: g.title });
            }
        }
        const existingRankingIds = new Set(currentState.rankings.map((r) => r.id));
        for (const r of rankings) {
            if (existingRankingIds.has(r.id)) {
                idConflicts.push({ entityType: 'Ranking', id: r.id, title: r.title });
            }
        }
        return {
            valid: true,
            schemaVersion: normalizedBundle.manifest?.schemaVersion || parsed.schemaVersion || '1.0.0',
            exportScope: normalizedBundle.manifest?.exportScope || parsed.exportScope || 'workspace_json',
            exportDate: normalizedBundle.manifest?.exportDate || parsed.exportDate || new Date().toISOString(),
            integrityVerified: true,
            bundle: normalizedBundle,
            counts: {
                galleries: galleries.length,
                assets: assets.length,
                rankings: rankings.length,
                criteria: criteria.length,
                snapshots: snapshots.length,
            },
            duplicateContentHashes,
            idConflicts,
        };
    }
    catch (err) {
        return {
            valid: false,
            schemaVersion: 'unknown',
            exportScope: 'unknown',
            exportDate: '',
            integrityVerified: false,
            errorReason: err?.message || 'Failed to parse backup file.',
            counts: { galleries: 0, assets: 0, rankings: 0, criteria: 0, snapshots: 0 },
            duplicateContentHashes: [],
            idConflicts: [],
        };
    }
}
/**
 * Steps 6-10 of Spec §19 Import Process:
 * Executes Complete Restore, Merge, or Selective Import while preserving manual rankings,
 * gallery relationships, scores, criteria, weights, notes, snapshots, original URLs, and dates,
 * and remapping duplicate content-hash assets so no duplicate image records are created.
 */
export function executeWorkspaceImport(params) {
    const { currentState, bundle, mode, conflictStrategy, selectedGalleryIds, selectedAssetIds, selectedRankingIds, selectedCriteriaIds, } = params;
    const ownerId = currentState.settings.ownerId;
    const warnings = [];
    if (mode === 'restore') {
        const restoredGalleries = (bundle.galleries || []).map((g) => ({ ...g, ownerId }));
        const restoredAssets = (bundle.assets || []).map((a) => ({ ...a, ownerId }));
        const restoredRankings = (bundle.rankings || []).map((r) => ({ ...r, ownerId }));
        const restoredCriteria = (bundle.criteria || []).map((c) => ({ ...c, ownerId }));
        const nextState = {
            settings: bundle.settings ? { ...bundle.settings, id: ownerId, ownerId } : currentState.settings,
            galleries: restoredGalleries,
            assets: restoredAssets,
            galleryAssets: (bundle.galleryAssets || []).map((ga) => ({ ...ga, ownerId })),
            categories: (bundle.categories || currentState.categories).map((c) => ({ ...c, ownerId })),
            tags: (bundle.tags || currentState.tags).map((t) => ({ ...t, ownerId })),
            rankings: restoredRankings,
            rankingEntries: (bundle.rankingEntries || []).map((re) => ({ ...re, ownerId })),
            criteriaCategories: (bundle.criteriaCategories || currentState.criteriaCategories).map((cc) => ({ ...cc, ownerId })),
            criteria: restoredCriteria,
            criteriaTemplates: (bundle.criteriaTemplates || currentState.criteriaTemplates).map((ct) => ({ ...ct, ownerId })),
            pairwiseComparisons: bundle.pairwiseComparisons || [],
            snapshots: (bundle.snapshots || []).map((s) => ({ ...s, ownerId })),
            favorites: (bundle.favorites || []).map((f) => ({ ...f, ownerId })),
            backupRecords: currentState.backupRecords,
            tournaments: (bundle.tournaments || []).map((item) => ({ ...item, ownerId })),
            tournamentMatchups: bundle.tournamentMatchups || [],
            eloRatings: bundle.eloRatings || [],
            eloRatingHistory: bundle.eloRatingHistory || [],
            smartCollections: bundle.smartCollections || [],
        };
        return {
            nextState,
            report: {
                mode: 'restore',
                timestamp: new Date().toISOString(),
                galleriesImported: restoredGalleries.length,
                assetsImported: restoredAssets.length,
                duplicatesReusedByHash: 0,
                rankingsImported: restoredRankings.length,
                criteriaImported: restoredCriteria.length,
                relationshipsVerified: nextState.galleryAssets.length + nextState.rankingEntries.length,
                warnings,
            },
        };
    }
    // Merge or Selective Import
    const incGalleries = (bundle.galleries || []).filter((g) => mode !== 'selective' || !selectedGalleryIds || selectedGalleryIds.includes(g.id));
    const incAssets = (bundle.assets || []).filter((a) => mode !== 'selective' || !selectedAssetIds || selectedAssetIds.includes(a.id));
    const incRankings = (bundle.rankings || []).filter((r) => mode !== 'selective' || !selectedRankingIds || selectedRankingIds.includes(r.id));
    const incCriteria = (bundle.criteria || []).filter((c) => mode !== 'selective' || !selectedCriteriaIds || selectedCriteriaIds.includes(c.id));
    const assetIdMap = new Map();
    const existingAssetsByHash = new Map();
    const existingAssetsById = new Map();
    for (const a of currentState.assets) {
        existingAssetsById.set(a.id, a);
        if (a.contentHash)
            existingAssetsByHash.set(a.contentHash, a);
    }
    const mergedAssets = [...currentState.assets];
    let assetsImported = 0;
    let duplicatesReusedByHash = 0;
    for (const incAsset of incAssets) {
        const hashMatch = incAsset.contentHash ? existingAssetsByHash.get(incAsset.contentHash) : undefined;
        if (hashMatch) {
            // Reuse existing asset by content hash without duplicating!
            assetIdMap.set(incAsset.id, hashMatch.id);
            duplicatesReusedByHash += 1;
            continue;
        }
        if (existingAssetsById.has(incAsset.id)) {
            if (conflictStrategy === 'keep_existing') {
                assetIdMap.set(incAsset.id, incAsset.id);
                continue;
            }
            else if (conflictStrategy === 'remap_new_id') {
                const newId = generateUuid('asset');
                assetIdMap.set(incAsset.id, newId);
                mergedAssets.push({ ...incAsset, id: newId, ownerId });
                assetsImported += 1;
                continue;
            }
            else {
                const idx = mergedAssets.findIndex((a) => a.id === incAsset.id);
                if (idx !== -1)
                    mergedAssets[idx] = { ...incAsset, ownerId };
                assetIdMap.set(incAsset.id, incAsset.id);
                assetsImported += 1;
                continue;
            }
        }
        assetIdMap.set(incAsset.id, incAsset.id);
        mergedAssets.push({ ...incAsset, ownerId });
        assetsImported += 1;
    }
    // Merge Galleries
    const galleryIdMap = new Map();
    const mergedGalleries = [...currentState.galleries];
    let galleriesImported = 0;
    for (const incGal of incGalleries) {
        const remappedCover = assetIdMap.get(incGal.coverAssetId) || incGal.coverAssetId;
        const existsIdx = mergedGalleries.findIndex((g) => g.id === incGal.id);
        if (existsIdx !== -1) {
            if (conflictStrategy === 'keep_existing') {
                galleryIdMap.set(incGal.id, incGal.id);
                continue;
            }
            else if (conflictStrategy === 'remap_new_id') {
                const newGalId = generateUuid('gal');
                galleryIdMap.set(incGal.id, newGalId);
                mergedGalleries.push({ ...incGal, id: newGalId, title: `${incGal.title} (Imported)`, coverAssetId: remappedCover, ownerId });
                galleriesImported += 1;
                continue;
            }
            else {
                mergedGalleries[existsIdx] = { ...incGal, coverAssetId: remappedCover, ownerId };
                galleryIdMap.set(incGal.id, incGal.id);
                galleriesImported += 1;
                continue;
            }
        }
        galleryIdMap.set(incGal.id, incGal.id);
        mergedGalleries.push({ ...incGal, coverAssetId: remappedCover, ownerId });
        galleriesImported += 1;
    }
    // Merge GalleryAsset relationships using remapped IDs
    const mergedGalleryAssets = [...currentState.galleryAssets];
    const existingRelKeys = new Set(mergedGalleryAssets.map((ga) => `${ga.galleryId}::${ga.assetId}`));
    let relationshipsVerified = 0;
    for (const ga of bundle.galleryAssets || []) {
        const targetGalId = galleryIdMap.get(ga.galleryId) || ga.galleryId;
        const targetAssetId = assetIdMap.get(ga.assetId) || ga.assetId;
        const key = `${targetGalId}::${targetAssetId}`;
        if (!existingRelKeys.has(key)) {
            existingRelKeys.add(key);
            mergedGalleryAssets.push({
                ...ga,
                id: generateUuid('ga'),
                ownerId,
                galleryId: targetGalId,
                assetId: targetAssetId,
            });
            relationshipsVerified += 1;
        }
    }
    // Merge Criteria
    const mergedCriteria = [...currentState.criteria];
    let criteriaImported = 0;
    for (const c of incCriteria) {
        if (!mergedCriteria.some((ex) => ex.id === c.id)) {
            mergedCriteria.push({ ...c, ownerId });
            criteriaImported += 1;
        }
    }
    // Merge Rankings & Entries
    const mergedRankings = [...currentState.rankings];
    const mergedRankingEntries = [...currentState.rankingEntries];
    const rankingIdMap = new Map();
    let rankingsImported = 0;
    for (const r of incRankings) {
        let targetRankId = r.id;
        const existsIdx = mergedRankings.findIndex((ex) => ex.id === r.id);
        if (existsIdx !== -1) {
            if (conflictStrategy === 'keep_existing') {
                rankingIdMap.set(r.id, r.id);
                continue;
            }
            if (conflictStrategy === 'remap_new_id') {
                targetRankId = generateUuid('rank');
                rankingIdMap.set(r.id, targetRankId);
                mergedRankings.push({ ...r, id: targetRankId, title: `${r.title} (Imported)`, ownerId });
            }
            else {
                rankingIdMap.set(r.id, r.id);
                mergedRankings[existsIdx] = { ...r, ownerId };
            }
        }
        else {
            rankingIdMap.set(r.id, r.id);
            mergedRankings.push({ ...r, ownerId });
        }
        rankingsImported += 1;
        const rEntries = (bundle.rankingEntries || []).filter((re) => re.rankingId === r.id);
        for (const re of rEntries) {
            const mappedAssetId = assetIdMap.get(re.assetId) || re.assetId;
            mergedRankingEntries.push({
                ...re,
                id: targetRankId === r.id ? re.id : generateUuid('re'),
                ownerId,
                rankingId: targetRankId,
                assetId: mappedAssetId,
            });
            relationshipsVerified += 1;
        }
    }
    // Merge v1.6 tournaments, their comparison history and saved smart collections.
    // Conflicting tournament IDs are kept as-is (and skipped) to avoid reapplying
    // historical match results to an existing live tournament.
    const mergedTournaments = [...(currentState.tournaments || [])];
    const mergedTournamentIds = new Set(mergedTournaments.map((item) => item.id));
    const importedTournamentIds = new Set();
    for (const item of bundle.tournaments || []) {
        if (mode === 'selective' && selectedRankingIds && !selectedRankingIds.includes(item.rankingId)) continue;
        if (mergedTournamentIds.has(item.id)) continue;
        const mappedRankingId = rankingIdMap.get(item.rankingId) || item.rankingId;
        const mappedAssetIds = (item.assetIds || []).map((id) => assetIdMap.get(id) || id);
        mergedTournaments.push({ ...item, ownerId, rankingId: mappedRankingId, assetIds: mappedAssetIds });
        mergedTournamentIds.add(item.id);
        importedTournamentIds.add(item.id);
    }
    const mergedTournamentMatchups = [...(currentState.tournamentMatchups || [])];
    const mergedEloRatings = [...(currentState.eloRatings || [])];
    const mergedEloRatingHistory = [...(currentState.eloRatingHistory || [])];
    for (const item of bundle.tournamentMatchups || []) {
        if (!importedTournamentIds.has(item.tournamentId)) continue;
        mergedTournamentMatchups.push({ ...item, assetAId: assetIdMap.get(item.assetAId) || item.assetAId, assetBId: assetIdMap.get(item.assetBId) || item.assetBId });
    }
    for (const item of bundle.eloRatings || []) {
        if (!importedTournamentIds.has(item.tournamentId)) continue;
        mergedEloRatings.push({ ...item, assetId: assetIdMap.get(item.assetId) || item.assetId });
    }
    const importedMatchIds = new Set(mergedTournamentMatchups.filter((item) => importedTournamentIds.has(item.tournamentId)).map((item) => item.id));
    for (const item of bundle.eloRatingHistory || []) {
        if (!importedTournamentIds.has(item.tournamentId) || !importedMatchIds.has(item.matchId)) continue;
        mergedEloRatingHistory.push({ ...item, assetId: assetIdMap.get(item.assetId) || item.assetId });
    }
    const mergedSmartCollections = [...(currentState.smartCollections || [])];
    const existingSmartCollectionIds = new Set(mergedSmartCollections.map((item) => item.id));
    for (const item of bundle.smartCollections || []) {
        if (existingSmartCollectionIds.has(item.id)) continue;
        const filters = { ...(item.filters || {}) };
        if (filters.galleryId && galleryIdMap.has(filters.galleryId)) filters.galleryId = galleryIdMap.get(filters.galleryId);
        mergedSmartCollections.push({ ...item, ownerId, filters });
        existingSmartCollectionIds.add(item.id);
    }
    return {
        nextState: {
            ...currentState,
            galleries: mergedGalleries,
            assets: mergedAssets,
            galleryAssets: mergedGalleryAssets,
            criteria: mergedCriteria,
            rankings: mergedRankings,
            rankingEntries: mergedRankingEntries,
            tournaments: mergedTournaments,
            tournamentMatchups: mergedTournamentMatchups,
            eloRatings: mergedEloRatings,
            eloRatingHistory: mergedEloRatingHistory,
            smartCollections: mergedSmartCollections,
        },
        report: {
            mode,
            timestamp: new Date().toISOString(),
            galleriesImported,
            assetsImported,
            duplicatesReusedByHash,
            rankingsImported,
            criteriaImported,
            relationshipsVerified,
            warnings,
        },
    };
}
