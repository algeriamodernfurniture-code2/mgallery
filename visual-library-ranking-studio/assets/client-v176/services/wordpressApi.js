function getConfig() {
    const config = window.VLRS_CONFIG;
    if (!config?.restUrl || !config?.nonce) {
        throw new Error('WordPress application configuration is missing. Reload the page or contact the site administrator.');
    }
    return config;
}
export async function wpApiRequest(path, options = {}) {
    const config = getConfig();
    const headers = new Headers(options.headers || {});
    headers.set('X-WP-Nonce', config.nonce);
    if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(`${config.restUrl}${path.replace(/^\//, '')}`, {
        ...options,
        headers,
        credentials: 'same-origin',
    });
    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await response.json() : await response.text();
    if (!response.ok) {
        const message = typeof payload === 'object' && payload ? payload.message || payload.error : payload;
        const error = new Error(String(message || `WordPress request failed (${response.status}).`));
        error.status = response.status;
        error.code = typeof payload === 'object' && payload ? payload.code : '';
        throw error;
    }
    return payload;
}
export async function loadWordPressWorkspace() {
    const response = await wpApiRequest('workspace');
    return { workspace: response.workspace || null, revision: Number(response.revision || 0) };
}
export async function saveWordPressWorkspace(workspace, revision = 0) {
    return wpApiRequest('workspace', {
        method: 'PUT',
        body: JSON.stringify({ workspace, revision }),
    });
}
export async function requestAiLibrarySearch(query) {
    const response = await wpApiRequest('ai/assist', { method: 'POST', body: JSON.stringify({ action: 'interpret_library_search', query }) });
    return response.suggestions || {};
}
export async function getServerPerceptualHash(attachmentId, assetId) {
    const result = await wpApiRequest(`media/${encodeURIComponent(attachmentId)}/perceptual-hash?assetId=${encodeURIComponent(assetId)}`);
    return result.perceptualHash || '';
}
export async function getWorkspaceRecoveryPoints() {
    return wpApiRequest('recovery');
}
export async function restoreWorkspaceRecoveryPoint(id, revision) {
    return wpApiRequest(`recovery/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
        body: JSON.stringify({ revision }),
    });
}
function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(',');
    if (parts.length < 2)
        throw new Error('Invalid image data.');
    const match = parts[0].match(/^data:([^;]+);base64$/i);
    if (!match)
        throw new Error('Unsupported image encoding.');
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1)
        bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: match[1] });
}
export async function uploadImageAssetToWordPress(asset) {
    if (asset.pendingRemoteImportUrl && !asset.attachmentId) {
        const media = await wpApiRequest('import/attach-remote', {
            method: 'POST',
            body: JSON.stringify({
                url: asset.pendingRemoteImportUrl,
                title: asset.title || asset.originalFilename || 'Imported image',
                assetId: asset.id,
                contentHash: asset.contentHash || '',
                sourceWebpageUrl: asset.originalWebpageUrl || '',
                maxFileSizeMb: 25,
            }),
        });
        return {
            ...asset,
            attachmentId: media.id,
            imageUrl: media.url,
            fileType: media.mime || asset.fileType,
            fileSize: media.fileSize || asset.fileSize,
            width: media.width || asset.width,
            height: media.height || asset.height,
            contentHash: media.contentHash || asset.contentHash,
            pendingRemoteImportUrl: '',
        };
    }
    const source = asset.imageUrl || '';
    if (!source.startsWith('data:image/') || source.startsWith('data:image/svg+xml'))
        return asset;
    if (asset.attachmentId) {
        try {
            const verified = await wpApiRequest(`media/${asset.attachmentId}/verify?assetId=${encodeURIComponent(asset.id)}&contentHash=${encodeURIComponent(asset.contentHash || '')}`);
            if (verified.valid && verified.url) {
                return { ...asset, imageUrl: verified.url, fileType: verified.mime || asset.fileType };
            }
        }
        catch {
            // An attachment from another WordPress site or an older backup is re-created below.
        }
    }
    const blob = dataUrlToBlob(source);
    const form = new FormData();
    const safeName = (asset.originalFilename || `${asset.id}.jpg`).replace(/[\\/\0]/g, '-');
    form.append('file', blob, safeName);
    form.append('title', asset.title || safeName);
    form.append('asset_id', asset.id);
    form.append('content_hash', asset.contentHash || '');
    form.append('original_source_url', asset.originalImageUrl || '');
    form.append('original_webpage_url', asset.originalWebpageUrl || '');
    const media = await wpApiRequest('media', {
        method: 'POST',
        body: form,
    });
    return {
        ...asset,
        attachmentId: media.id,
        imageUrl: media.url,
        fileType: media.mime || asset.fileType,
        fileSize: media.fileSize || asset.fileSize,
    };
}
export async function prepareAssetsForWordPress(assets) {
    const output = [];
    // Small batches avoid overwhelming shared hosting during multi-file imports.
    for (let index = 0; index < assets.length; index += 3) {
        const batch = assets.slice(index, index + 3);
        const uploaded = await Promise.all(batch.map((asset) => uploadImageAssetToWordPress(asset)));
        output.push(...uploaded);
    }
    return output;
}
export async function deleteWordPressMedia(attachmentId) {
    await wpApiRequest(`media/${attachmentId}`, { method: 'DELETE' });
}
