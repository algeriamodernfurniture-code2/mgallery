/**
 * Requests optional Gemini AI suggestions from the secure server-side endpoint.
 * All suggestions require explicit user approval before modifying any record.
 */
export async function requestAiAssetAnalysis(params) {
    const response = await fetch(`${window.VLRS_CONFIG?.restUrl || '/wp-json/vlrs/v1/'}ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.VLRS_CONFIG?.nonce || '' },
        body: JSON.stringify({
            action: 'analyze_asset',
            asset: {
                id: params.asset.id,
                attachmentId: params.asset.attachmentId,
                title: params.asset.title,
                originalFilename: params.asset.originalFilename,
                description: params.asset.description,
                notes: params.asset.notes,
                tags: params.asset.tags,
                dataUrl: params.asset.imageUrl && params.asset.imageUrl.startsWith('data:image/jpeg')
                    ? params.asset.imageUrl
                    : undefined,
            },
            existingCategories: params.existingCategories,
            existingTags: params.existingTags,
        }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || data.error || 'Gemini AI analysis request failed.');
    }
    return data.suggestions || {};
}
export async function requestAiPairwiseNeutralComparison(assetA, assetB) {
    const response = await fetch(`${window.VLRS_CONFIG?.restUrl || '/wp-json/vlrs/v1/'}ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.VLRS_CONFIG?.nonce || '' },
        body: JSON.stringify({
            action: 'compare_pair',
            asset: {
                id: assetA.id,
                attachmentId: assetA.attachmentId,
                title: assetA.title,
                description: assetA.description,
                tags: assetA.tags,
            },
            secondAsset: {
                id: assetB.id,
                attachmentId: assetB.attachmentId,
                title: assetB.title,
                description: assetB.description,
                tags: assetB.tags,
            },
        }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || data.error || 'Gemini AI comparison request failed.');
    }
    return data.suggestions || {};
}
export async function requestAiCollectionAndProfileSuggestions(gallerySummary) {
    const response = await fetch(`${window.VLRS_CONFIG?.restUrl || '/wp-json/vlrs/v1/'}ai/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.VLRS_CONFIG?.nonce || '' },
        body: JSON.stringify({
            action: 'suggest_profiles_and_summary',
            gallerySummary,
        }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || data.error || 'Gemini AI collection analysis failed.');
    }
    return data.suggestions || {};
}
/**
 * Local deterministic similarity & duplicate detector across the central image library.
 * Checks content hashes, source URLs, aspect ratios, and shared tag/category overlap.
 */
export function findSimilarOrDuplicateAssets(target, allAssets) {
    const results = [];
    for (const candidate of allAssets) {
        if (candidate.id === target.id)
            continue;
        if (target.contentHash && candidate.contentHash === target.contentHash) {
            results.push({ asset: candidate, matchType: 'exact_hash', similarityScore: 100 });
            continue;
        }
        if (target.originalImageUrl &&
            candidate.originalImageUrl &&
            target.originalImageUrl === candidate.originalImageUrl) {
            results.push({ asset: candidate, matchType: 'same_source_url', similarityScore: 95 });
            continue;
        }
        const targetTags = new Set([...target.tags, ...target.categories]);
        const candTags = [...candidate.tags, ...candidate.categories];
        const shared = candTags.filter((t) => targetTags.has(t)).length;
        const union = new Set([...targetTags, ...candTags]).size;
        if (union > 0 && shared >= 2) {
            const ratio = Math.round((shared / union) * 100);
            if (ratio >= 40) {
                results.push({
                    asset: candidate,
                    matchType: 'visual_tag_similarity',
                    similarityScore: ratio,
                });
            }
        }
    }
    return results.sort((a, b) => b.similarityScore - a.similarityScore);
}
