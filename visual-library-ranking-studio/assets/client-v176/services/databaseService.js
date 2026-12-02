import { createInitialSampleWorkspace } from './sampleSeedData.js';
const LOCAL_STORAGE_KEY = 'vlrs_portable_workspace_v1';
export function generateUuid(prefix) {
    const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    return `${prefix}_${rand}`;
}
/** A clean first-run workspace. Demo/sample records are not silently inserted. */
export function createEmptyWorkspace(ownerId = 'wp_user') {
    const seeded = createInitialSampleWorkspace(ownerId);
    return {
        ...seeded,
        settings: {
            ...seeded.settings,
            id: ownerId,
            ownerId,
            displayName: typeof window !== 'undefined' ? (window.VLRS_CONFIG?.displayName || 'Visual Library Workspace') : 'Visual Library Workspace',
            email: typeof window !== 'undefined' ? (window.VLRS_CONFIG?.email || '') : '',
            importPreferences: {
                ...seeded.settings.importPreferences,
                autoUploadToMediaLibrary: true,
            },
        },
        galleries: [],
        assets: [],
        galleryAssets: [],
        categories: [],
        tags: [],
        rankings: [],
        rankingEntries: [],
        criteriaCategories: [],
        criteria: [],
        criteriaTemplates: [],
        pairwiseComparisons: [],
        snapshots: [],
        favorites: [],
        backupRecords: [],
        tournaments: [],
        tournamentMatchups: [],
        eloRatings: [],
        eloRatingHistory: [],
        smartCollections: [],
    };
}
export function loadLocalWorkspace(ownerId = 'demo_user') {
    try {
        const raw = localStorage.getItem(`${LOCAL_STORAGE_KEY}_${ownerId}`);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.assets) && Array.isArray(parsed.galleries)) {
                return parsed;
            }
        }
    }
    catch (err) {
        console.warn('Could not read local workspace cache:', err);
    }
    return createEmptyWorkspace(ownerId);
}
export function saveLocalWorkspace(ownerId, state) {
    try {
        // The canonical copy lives in WordPress. This cache is a lightweight recovery aid.
        const safeCopy = {
            ...state,
            assets: state.assets.map((asset) => ({
                ...asset,
                imageUrl: asset.imageUrl?.startsWith('data:image/') ? '' : asset.imageUrl,
            })),
        };
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_${ownerId}`, JSON.stringify(safeCopy));
    }
    catch (err) {
        console.warn('Local workspace cache warning:', err);
    }
}
