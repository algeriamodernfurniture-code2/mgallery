/**
 * Client-side perceptual duplicate detection.
 * Computes a 64-bit DCT perceptual hash when the image URL permits canvas access.
 * Remote offloaders must allow anonymous CORS for cross-origin files; exact SHA-256
 * matching remains available when a visual hash cannot be computed.
 */
function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Image could not be loaded for visual comparison.'));
        image.src = url;
    });
}

export async function computePerceptualHash(url) {
    if (!url || typeof document === 'undefined') throw new Error('Image URL is unavailable.');
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas processing is unavailable in this browser.');
    context.drawImage(image, 0, 0, 32, 32);
    const rgba = context.getImageData(0, 0, 32, 32).data;
    const gray = new Float64Array(1024);
    for (let i = 0; i < 1024; i += 1) {
        const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
        gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }
    const coefficients = [];
    for (let v = 0; v < 8; v += 1) {
        for (let u = 0; u < 8; u += 1) {
            let sum = 0;
            for (let y = 0; y < 32; y += 1) {
                const cy = Math.cos(((2 * y + 1) * v * Math.PI) / 64);
                for (let x = 0; x < 32; x += 1) {
                    sum += gray[y * 32 + x] * Math.cos(((2 * x + 1) * u * Math.PI) / 64) * cy;
                }
            }
            coefficients.push(sum);
        }
    }
    const sorted = coefficients.slice(1).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    let bits = '';
    for (let i = 0; i < coefficients.length; i += 1) bits += coefficients[i] > median ? '1' : '0';
    return BigInt(`0b${bits}`).toString(16).padStart(16, '0');
}

export function perceptualHashDistance(hashA, hashB) {
    if (!/^[0-9a-f]{16}$/i.test(hashA || '') || !/^[0-9a-f]{16}$/i.test(hashB || '')) return Infinity;
    let value = BigInt(`0x${hashA}`) ^ BigInt(`0x${hashB}`);
    let count = 0;
    while (value) { count += Number(value & 1n); value >>= 1n; }
    return count;
}

export async function scanLibraryForDuplicates(assets, onProgress = () => {}, serverHashFallback = null) {
    const hashes = new Map();
    const skipped = [];
    const updatedAssets = [];
    for (let index = 0; index < assets.length; index += 1) {
        const asset = assets[index];
        let hash = /^[0-9a-f]{16}$/i.test(asset.perceptualHash || '') ? asset.perceptualHash : '';
        if (!hash) {
            try {
                hash = await computePerceptualHash(asset.imageUrl);
            } catch (error) {
                if (asset.attachmentId && typeof serverHashFallback === 'function') {
                    try { hash = await serverHashFallback(asset.attachmentId, asset.id); }
                    catch (serverError) { skipped.push({ assetId: asset.id, reason: serverError.message || error.message }); }
                } else {
                    skipped.push({ assetId: asset.id, reason: error.message });
                }
            }
        }
        if (hash) hashes.set(asset.id, hash);
        if (hash && hash !== asset.perceptualHash) updatedAssets.push({ ...asset, perceptualHash: hash, updatedAt: new Date().toISOString() });
        if ((index + 1) % 10 === 0 || index === assets.length - 1) onProgress(index + 1, assets.length);
    }

    const groups = [];
    const consumed = new Set();
    const exactMap = new Map();
    for (const asset of assets) {
        const hash = String(asset.contentHash || '').toLowerCase();
        if (!hash) continue;
        if (!exactMap.has(hash)) exactMap.set(hash, []);
        exactMap.get(hash).push(asset);
    }
    for (const [hash, members] of exactMap) {
        if (members.length > 1) {
            groups.push({ id: `exact_${hash.slice(0, 12)}`, matchType: 'exact', distance: 0, assets: members });
            members.forEach((asset) => consumed.add(asset.id));
        }
    }

    // Index nine disjoint bit bands. Any two 64-bit hashes within Hamming
    // distance 8 must share at least one band, dramatically reducing pair checks.
    const hashedAssets = assets.filter((asset) => hashes.has(asset.id) && !consumed.has(asset.id));
    const buckets = Array.from({ length: 9 }, () => new Map());
    const bandsFor = (hash) => {
        const bits = BigInt(`0x${hash}`).toString(2).padStart(64, '0');
        const bands = [];
        let start = 0;
        for (let band = 0; band < 9; band += 1) {
            const width = band === 8 ? 8 : 7;
            bands.push(bits.slice(start, start + width));
            start += width;
        }
        return bands;
    };
    const assetBands = hashedAssets.map((asset) => bandsFor(hashes.get(asset.id)));
    assetBands.forEach((bands, index) => bands.forEach((bandValue, bandIndex) => {
        const bucket = buckets[bandIndex];
        if (!bucket.has(bandValue)) bucket.set(bandValue, []);
        bucket.get(bandValue).push(index);
    }));

    for (let i = 0; i < hashedAssets.length; i += 1) {
        const assetA = hashedAssets[i];
        if (consumed.has(assetA.id)) continue;
        const candidates = new Set();
        assetBands[i].forEach((bandValue, bandIndex) => {
            for (const candidateIndex of buckets[bandIndex].get(bandValue) || []) {
                if (candidateIndex > i) candidates.add(candidateIndex);
            }
        });
        const matches = [];
        for (const candidateIndex of candidates) {
            const assetB = hashedAssets[candidateIndex];
            if (consumed.has(assetB.id)) continue;
            const distance = perceptualHashDistance(hashes.get(assetA.id), hashes.get(assetB.id));
            if (distance <= 8) matches.push({ asset: assetB, distance });
        }
        if (matches.length) {
            const members = [assetA, ...matches.map((match) => match.asset)];
            groups.push({ id: `visual_${assetA.id}`, matchType: 'visual', distance: Math.min(...matches.map((match) => match.distance)), assets: members });
            members.forEach((asset) => consumed.add(asset.id));
        }
    }
    groups.sort((a, b) => (a.matchType === b.matchType ? a.distance - b.distance : a.matchType === 'exact' ? -1 : 1));
    return { groups, updatedAssets, skippedCount: skipped.length, skipped };
}
