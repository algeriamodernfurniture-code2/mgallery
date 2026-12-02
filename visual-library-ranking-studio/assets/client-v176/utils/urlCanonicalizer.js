/**
 * Full-Resolution Image URL Trimmer, Canonical Duplicate Key Generator,
 * and RFC-4180 Quote-Aware CSV / Multi-Line URL Extractor.
 *
 * Ports all rules from the user's VB script (CleanImageURL, RewriteMediaGalleryURL,
 * SetQueryParameterValue, RemoveQueryParameter, NormalizeURL, ParseCSV, CleanCell, IsHTTPURL)
 * and extends them with common CDN / WordPress / Wikimedia / Reddit / Pinterest full-res upgrades.
 */
export const DEFAULT_BULK_URL_OPTIONS = {
    relativeUrlBase: '',
    rewriteMediaGalleryPath: true,
    stripThumbnailFolders: true,
    upgradeTwitterOrig: true,
    stripResizeQueryParams: true,
    autoFallbackToRawOnFail: true,
};
/**
 * Strips UTF-8 BOM (\uFEFF) and leading/trailing whitespace from a CSV cell or line.
 * Matches `CleanCell` in the VB script.
 */
export function cleanCell(value) {
    if (!value)
        return '';
    let trimmed = value.trim();
    if (trimmed.length > 0 && trimmed.charCodeAt(0) === 0xfeff) {
        trimmed = trimmed.slice(1);
    }
    return trimmed.trim();
}
/**
 * Checks whether a string is a valid HTTP(S) URL or a valid relative path when relativeUrlBase is configured.
 * Matches `IsHTTPURL` in the VB script.
 */
export function isHttpOrSupportedRelativeUrl(value, relativeUrlBase = '') {
    const trimmed = cleanCell(value);
    if (!trimmed)
        return false;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
        return true;
    }
    // Also recognise bare media.<domain>/galleries/... paths from the VB script comments
    if (lower.startsWith('media.') && lower.includes('/galleries/')) {
        return true;
    }
    const base = relativeUrlBase.trim().toLowerCase();
    if (base.length > 0 && !base.includes('your-website-domain')) {
        return trimmed.includes('/') && !trimmed.includes(' ');
    }
    return false;
}
/**
 * Converts media.<domain>/galleries/... into <domain>/media/galleries/...
 * and repairs legacy /media.site/galleries/ paths.
 * Matches `RewriteMediaGalleryURL` in the VB script.
 */
export function rewriteMediaGalleryUrl(inputUrl) {
    const trimmed = inputUrl.trim();
    if (!trimmed)
        return { url: '', changed: false };
    let url = trimmed;
    let changed = false;
    const schemeIdx = url.indexOf('://');
    let schemePrefix = '';
    let rest = url;
    if (schemeIdx >= 0) {
        schemePrefix = url.slice(0, schemeIdx + 3);
        rest = url.slice(schemeIdx + 3);
    }
    const slashIdx = rest.indexOf('/');
    let authority = slashIdx >= 0 ? rest.slice(0, slashIdx) : rest;
    const pathAndQuery = slashIdx >= 0 ? rest.slice(slashIdx) : '';
    if (authority.toLowerCase().startsWith('media.') &&
        pathAndQuery.toLowerCase().startsWith('/galleries/')) {
        authority = authority.slice(6);
        url = `${schemePrefix}${authority}/media${pathAndQuery}`;
        return { url, changed: true };
    }
    // Compatibility for legacy saved paths where relativeUrlBase was prepended before media.<site> rewrite:
    // https://example.com/media.site/galleries/... -> https://example.com/site/media/galleries/...
    const legacyReplaced = url.replace(/\/media\.([^/]+)\/galleries\//gi, '/$1/media/galleries/');
    if (legacyReplaced !== url) {
        url = legacyReplaced;
        changed = true;
    }
    return { url, changed };
}
/**
 * Updates an existing query parameter's value without adding the parameter if it is not present.
 * Matches `SetQueryParameterValue` in the VB script.
 */
export function setQueryParameterValueIfPresent(query, parameterName, parameterValue) {
    if (!query)
        return { query: '', changed: false };
    const parts = query.split('&');
    const targetLower = parameterName.trim().toLowerCase();
    let changed = false;
    const rebuilt = [];
    for (const part of parts) {
        if (!part)
            continue;
        const eqPos = part.indexOf('=');
        const key = eqPos >= 0 ? part.slice(0, eqPos) : part;
        const currentVal = eqPos >= 0 ? part.slice(eqPos + 1) : '';
        if (key.trim().toLowerCase() === targetLower) {
            if (currentVal !== parameterValue) {
                changed = true;
            }
            rebuilt.push(`${key}=${parameterValue}`);
        }
        else {
            rebuilt.push(part);
        }
    }
    return { query: rebuilt.join('&'), changed };
}
/**
 * Removes one or more query parameters by name (case-insensitive) from a full URL.
 * Generalizes `RemoveQueryParameter` from the VB script.
 */
export function removeQueryParameters(url, parameterNamesToRemove) {
    const qPos = url.indexOf('?');
    if (qPos < 0)
        return { url, removedParams: [] };
    const baseUrl = url.slice(0, qPos);
    const rawQuery = url.slice(qPos + 1);
    // Preserve hash fragment if present after query
    const hashPos = rawQuery.indexOf('#');
    const query = hashPos >= 0 ? rawQuery.slice(0, hashPos) : rawQuery;
    const hashPart = hashPos >= 0 ? rawQuery.slice(hashPos) : '';
    const removeSet = new Set(parameterNamesToRemove.map((p) => p.toLowerCase()));
    const params = query.split('&');
    const kept = [];
    const removedParams = [];
    for (const p of params) {
        if (!p)
            continue;
        const eqPos = p.indexOf('=');
        const key = (eqPos >= 0 ? p.slice(0, eqPos) : p).trim().toLowerCase();
        if (removeSet.has(key)) {
            removedParams.push(key);
        }
        else {
            kept.push(p);
        }
    }
    const rebuiltUrl = kept.length > 0 ? `${baseUrl}?${kept.join('&')}${hashPart}` : `${baseUrl}${hashPart}`;
    return { url: rebuiltUrl, removedParams };
}
/**
 * Cleans and upgrades an image URL to its highest-resolution canonical download URL.
 * Ports `CleanImageURL` from the VB script and improves on it with additional CDN rules.
 */
export function cleanImageUrl(rawInputUrl, userOptions) {
    const opts = {
        ...DEFAULT_BULK_URL_OPTIONS,
        ...(userOptions || {}),
    };
    const rawUrl = cleanCell(rawInputUrl);
    if (!rawUrl) {
        return {
            rawUrl: '',
            cleanedUrl: '',
            canonicalKey: '',
            wasTrimmed: false,
            appliedRules: [],
        };
    }
    let url = rawUrl;
    const appliedRules = [];
    // 1. Media gallery host/path rewrite (media.site/galleries/id/thumbs/photo.jpg -> site/media/galleries/id/thumbs/photo.jpg)
    if (opts.rewriteMediaGalleryPath) {
        const mediaRes = rewriteMediaGalleryUrl(url);
        if (mediaRes.changed) {
            url = mediaRes.url;
            appliedRules.push('media.site → site/media');
        }
    }
    // 2. Thumbnail folder removal (/thumbs/, \thumbs\, plus /thumbnails/ and Wikimedia /thumb/)
    if (opts.stripThumbnailFolders) {
        // Special Wikimedia Commons thumbnail unwrapping:
        // https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/File.jpg/800px-File.jpg
        // -> https://upload.wikimedia.org/wikipedia/commons/a/a8/File.jpg
        const wikiThumbRegex = /(\/wikipedia\/[^/]+\/)thumb\/([^/]+\/[^/]+\/[^/?#]+)\/[^/?#]+$/i;
        if (wikiThumbRegex.test(url)) {
            url = url.replace(wikiThumbRegex, '$1$2');
            appliedRules.push('Wikimedia /thumb/ → original');
        }
        // Standard /thumbs/ and \thumbs\ from VB script + /thumbnails/
        const beforeThumbs = url;
        url = url.replace(/\/thumbs\//gi, '/');
        url = url.replace(/\\thumbs\\/gi, '\\');
        url = url.replace(/\/thumbnails\//gi, '/');
        if (url !== beforeThumbs) {
            appliedRules.push('Removed /thumbs/ path');
        }
        // Pinterest 236x / 474x / 564x / 736x -> originals
        if (/pinimg\.com\/(?:236x|474x|564x|736x)\//i.test(url)) {
            url = url.replace(/pinimg\.com\/(?:236x|474x|564x|736x)\//i, 'pinimg.com/originals/');
            appliedRules.push('Pinterest → /originals/');
        }
    }
    // 3. Twitter / X (:small, :medium, :large, :thumb -> :orig and ?name=small -> name=orig)
    const isTwitterImage = /twimg\.com/i.test(url);
    const qPos = url.indexOf('?');
    let basePart = qPos >= 0 ? url.slice(0, qPos) : url;
    let queryPart = qPos >= 0 ? url.slice(qPos + 1) : '';
    if (opts.upgradeTwitterOrig) {
        const lowerBase = basePart.toLowerCase();
        const twitterSuffixes = [':small', ':medium', ':large', ':thumb'];
        for (const suffix of twitterSuffixes) {
            if (lowerBase.endsWith(suffix)) {
                basePart = basePart.slice(0, basePart.length - suffix.length) + ':orig';
                appliedRules.push(`Twitter ${suffix} → :orig`);
                break;
            }
        }
        if (queryPart && isTwitterImage) {
            const updatedQuery = setQueryParameterValueIfPresent(queryPart, 'name', 'orig');
            if (updatedQuery.changed) {
                queryPart = updatedQuery.query;
                appliedRules.push('Twitter name=orig');
            }
        }
    }
    // 4. WordPress & Shopify dimension suffix trimming on filename (e.g. image-300x200.jpg -> image.jpg)
    if (opts.stripResizeQueryParams) {
        // WordPress -NNNxNNN.(jpg|jpeg|png|webp|gif)
        const wpSuffixRegex = /-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp|gif))$/i;
        if (wpSuffixRegex.test(basePart)) {
            basePart = basePart.replace(wpSuffixRegex, '$1');
            appliedRules.push('Trimmed -WxH suffix');
        }
        // Shopify _NNNxNNN or _NNNx before extension
        if (/cdn\.shopify\.com/i.test(basePart)) {
            const shopifyRegex = /_(?:\d+x\d*|\d*x\d+|small|medium|large|grande|compact|pico|icon|thumb)(\.(?:jpe?g|png|webp|gif))$/i;
            if (shopifyRegex.test(basePart)) {
                basePart = basePart.replace(shopifyRegex, '$1');
                appliedRules.push('Shopify full-res filename');
            }
        }
    }
    url = queryPart ? `${basePart}?${queryPart}` : basePart;
    // 5. Remove generic "size" query parameter (always, per VB script) + optional CDN resize parameters
    const paramsToStrip = ['size'];
    if (opts.stripResizeQueryParams && !isTwitterImage) {
        paramsToStrip.push('w', 'h', 'width', 'height', 'resize', 'fit', 'crop', 'quality', 'q', 'scale', 'downsize');
    }
    const strippedRes = removeQueryParameters(url, paramsToStrip);
    if (strippedRes.removedParams.length > 0) {
        url = strippedRes.url;
        appliedRules.push(`Removed ?${strippedRes.removedParams.join(', ?')}`);
    }
    // 6. Prepend relativeUrlBase if the URL does not start with http:// or https://
    const lowerUrl = url.toLowerCase();
    if (!lowerUrl.startsWith('http://') && !lowerUrl.startsWith('https://')) {
        let baseUrl = (opts.relativeUrlBase || '').trim();
        if (baseUrl && !baseUrl.toLowerCase().includes('your-website-domain')) {
            if (!baseUrl.endsWith('/')) {
                baseUrl += '/';
            }
            while (url.startsWith('/')) {
                url = url.slice(1);
            }
            url = baseUrl + url;
            appliedRules.push('Prepended base domain');
        }
    }
    // 7. Remove trailing '?' or '&' separators
    while (url.endsWith('?') || url.endsWith('&')) {
        url = url.slice(0, -1);
    }
    const canonicalKey = normalizeUrlKey(url, opts);
    return {
        rawUrl,
        cleanedUrl: url,
        canonicalKey,
        wasTrimmed: url !== rawUrl,
        appliedRules,
    };
}
/**
 * Computes the canonical identity key for duplicate detection.
 * Directly ports and extends `NormalizeURL` from the VB script:
 *  - Runs `CleanImageURL` first (so `media.site/galleries/.../thumbs/file` and
 *    `site/media/galleries/.../file` produce the exact same canonical key).
 *  - Strips all whitespace and `#fragment`.
 *  - Strips trailing `:orig` from the path so Twitter `:small`, `:large`, `:orig`,
 *    and bare `.jpg` URLs all map to a single key.
 *  - Ignores `size` (and on Twitter `twimg.com`, ignores `name` and `format` query params).
 *  - Sorts remaining query parameters alphabetically (`a=1&b=2` === `b=2&a=1`).
 *  - Lowercases the final key.
 */
export function normalizeUrlKey(rawInputUrl, userOptions) {
    const opts = {
        ...DEFAULT_BULK_URL_OPTIONS,
        ...(userOptions || {}),
    };
    let trimmed = cleanCell(rawInputUrl);
    if (!trimmed)
        return '';
    // Run the URL cleaning transformations without recursion
    if (opts.rewriteMediaGalleryPath) {
        trimmed = rewriteMediaGalleryUrl(trimmed).url;
    }
    if (opts.stripThumbnailFolders) {
        const wikiThumbRegex = /(\/wikipedia\/[^/]+\/)thumb\/([^/]+\/[^/]+\/[^/?#]+)\/[^/?#]+$/i;
        trimmed = trimmed.replace(wikiThumbRegex, '$1$2');
        trimmed = trimmed.replace(/\/thumbs\//gi, '/');
        trimmed = trimmed.replace(/\\thumbs\\/gi, '\\');
        trimmed = trimmed.replace(/\/thumbnails\//gi, '/');
        trimmed = trimmed.replace(/pinimg\.com\/(?:236x|474x|564x|736x)\//i, 'pinimg.com/originals/');
    }
    const isTwitterImage = /twimg\.com/i.test(trimmed);
    // Remove all whitespace
    let url = trimmed.replace(/\s+/g, '');
    // Strip #fragment
    const hashPos = url.indexOf('#');
    if (hashPos >= 0) {
        url = url.slice(0, hashPos);
    }
    const qPos = url.indexOf('?');
    let basePart = qPos >= 0 ? url.slice(0, qPos) : url;
    let queryPart = qPos >= 0 ? url.slice(qPos + 1) : '';
    // Strip any Twitter suffix (:small, :medium, :large, :thumb, :orig) so all variations match bare URL
    const lowerBase = basePart.toLowerCase();
    for (const suffix of [':small', ':medium', ':large', ':thumb', ':orig']) {
        if (lowerBase.endsWith(suffix)) {
            basePart = basePart.slice(0, basePart.length - suffix.length);
            break;
        }
    }
    if (opts.stripResizeQueryParams) {
        const wpSuffixRegex = /-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp|gif))$/i;
        basePart = basePart.replace(wpSuffixRegex, '$1');
    }
    // Prepend relativeUrlBase if relative
    if (!basePart.toLowerCase().startsWith('http://') && !basePart.toLowerCase().startsWith('https://')) {
        let baseUrl = (opts.relativeUrlBase || '').trim();
        if (baseUrl && !baseUrl.toLowerCase().includes('your-website-domain')) {
            if (!baseUrl.endsWith('/'))
                baseUrl += '/';
            while (basePart.startsWith('/'))
                basePart = basePart.slice(1);
            basePart = baseUrl + basePart;
        }
    }
    // Filter and sort query parameters
    const ignoredParams = new Set(['size']);
    if (isTwitterImage) {
        ignoredParams.add('name');
        ignoredParams.add('format');
    }
    if (opts.stripResizeQueryParams && !isTwitterImage) {
        for (const p of ['w', 'h', 'width', 'height', 'resize', 'fit', 'crop', 'quality', 'q', 'scale', 'downsize']) {
            ignoredParams.add(p);
        }
    }
    if (queryPart) {
        const rawParams = queryPart.split('&');
        const filtered = [];
        for (const p of rawParams) {
            if (!p)
                continue;
            const eqPos = p.indexOf('=');
            const keyName = (eqPos >= 0 ? p.slice(0, eqPos) : p).trim().toLowerCase();
            if (!ignoredParams.has(keyName)) {
                filtered.push(p);
            }
        }
        filtered.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
        queryPart = filtered.join('&');
    }
    const finalUrl = queryPart ? `${basePart}?${queryPart}` : basePart;
    return finalUrl.toLowerCase();
}
/**
 * Quote-aware RFC-4180 CSV parser matching `ParseCSV` from the VB script.
 */
export function parseCsvRows(csvText) {
    const rows = [];
    let currentRow = [];
    let value = '';
    let inQuotes = false;
    const n = csvText.length;
    for (let i = 0; i < n; i++) {
        const ch = csvText[i];
        if (ch === '"') {
            if (inQuotes && i + 1 < n && csvText[i + 1] === '"') {
                value += '"';
                i++;
            }
            else {
                inQuotes = !inQuotes;
            }
        }
        else if (ch === ',' && !inQuotes) {
            currentRow.push(cleanCell(value));
            value = '';
        }
        else if ((ch === '\r' || ch === '\n') && !inQuotes) {
            currentRow.push(cleanCell(value));
            if (currentRow.some((cell) => cell.length > 0)) {
                rows.push(currentRow);
            }
            currentRow = [];
            value = '';
            if (ch === '\r' && i + 1 < n && csvText[i + 1] === '\n') {
                i++;
            }
        }
        else {
            value += ch;
        }
    }
    if (value.length > 0 || currentRow.length > 0) {
        currentRow.push(cleanCell(value));
        if (currentRow.some((cell) => cell.length > 0)) {
            rows.push(currentRow);
        }
    }
    return rows;
}
/**
 * Extracts image/webpage URLs from either:
 *  - Structured CSV text (using explicit `urlColumn` 1-indexed e.g. 2 for Column B, or 0 for auto-detect)
 *  - Multi-line pasted text, Markdown image links `![title](url)`, or whitespace/comma-separated URLs.
 */
export function extractBulkUrlsFromInput(params) {
    const { inputText, mode, urlColumn = 2, titleColumn = 0, firstDataRow = 1, relativeUrlBase = '', } = params;
    if (!inputText || !inputText.trim())
        return [];
    const results = [];
    if (mode === 'csv_columns') {
        const rows = parseCsvRows(inputText);
        const startIdx = Math.max(0, firstDataRow - 1);
        for (let r = startIdx; r < rows.length; r++) {
            const row = rows[r];
            let candidateUrl = '';
            let suggestedTitle = '';
            if (urlColumn > 0 && row.length >= urlColumn) {
                candidateUrl = cleanCell(row[urlColumn - 1]);
            }
            else if (urlColumn === 0) {
                // Auto-detect first cell in the row that looks like a URL
                const foundCell = row.find((cell) => isHttpOrSupportedRelativeUrl(cell, relativeUrlBase));
                if (foundCell)
                    candidateUrl = cleanCell(foundCell);
            }
            if (titleColumn > 0 && row.length >= titleColumn) {
                suggestedTitle = cleanCell(row[titleColumn - 1]);
            }
            if (isHttpOrSupportedRelativeUrl(candidateUrl, relativeUrlBase)) {
                results.push({
                    rawUrl: candidateUrl,
                    suggestedTitle: suggestedTitle || undefined,
                    sourceRowIndex: r + 1,
                });
            }
        }
        return results;
    }
    // 'multiline_or_auto' mode: handles raw lines, Markdown `![alt](url)`, or multi-column CSV paste
    const lines = inputText.split(/\r?\n/);
    const startIdx = Math.max(0, firstDataRow - 1);
    for (let i = startIdx; i < lines.length; i++) {
        const rawLine = cleanCell(lines[i]);
        if (!rawLine || rawLine.startsWith('#') || rawLine.startsWith('//'))
            continue;
        // 1. Check for Markdown image/link syntax: ![Alt Title](https://...) or [Title](https://...)
        const mdMatch = rawLine.match(/!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/i);
        if (mdMatch) {
            results.push({
                rawUrl: mdMatch[2].trim(),
                suggestedTitle: mdMatch[1].trim() || undefined,
                sourceRowIndex: i + 1,
            });
            continue;
        }
        // 2. If the entire line is a single URL or relative path
        if (!rawLine.includes(',') && !rawLine.includes('\t') && isHttpOrSupportedRelativeUrl(rawLine, relativeUrlBase)) {
            results.push({
                rawUrl: rawLine,
                sourceRowIndex: i + 1,
            });
            continue;
        }
        // 3. If the line looks like a CSV or TSV row, parse cells and pick the URL cell (and optional title cell)
        const cells = rawLine.includes('\t')
            ? rawLine.split('\t').map(cleanCell)
            : parseCsvRows(rawLine)[0] || [rawLine];
        let foundUrl = '';
        let foundTitle = '';
        for (const cell of cells) {
            if (!foundUrl && isHttpOrSupportedRelativeUrl(cell, relativeUrlBase)) {
                foundUrl = cell;
            }
            else if (!foundTitle && cell && !isHttpOrSupportedRelativeUrl(cell, relativeUrlBase) && isNaN(Number(cell))) {
                foundTitle = cell;
            }
        }
        if (foundUrl) {
            results.push({
                rawUrl: foundUrl,
                suggestedTitle: foundTitle || undefined,
                sourceRowIndex: i + 1,
            });
        }
    }
    return results;
}
/**
 * Converts a standard Google Sheets share/edit URL or Published HTML URL into a direct CSV export URL if needed.
 */
export function normalizeGoogleSheetCsvUrl(inputUrl) {
    const trimmed = inputUrl.trim();
    if (!trimmed)
        return '';
    // Already a published CSV URL (like the VB script's PUBLISHED_CSV_URL)
    if (/output=csv/i.test(trimmed) || /\/export\?.*format=csv/i.test(trimmed)) {
        return trimmed;
    }
    // Published HTML link (/pubhtml -> /pub?output=csv)
    if (/\/spreadsheets\/d\/e\/[^/]+\/pubhtml/i.test(trimmed)) {
        return trimmed.replace(/\/pubhtml(\?.*)?$/i, '/pub?output=csv');
    }
    // Standard Google Sheet URL: https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit#gid=<GID>
    const stdMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)\/(?:edit|view)?(?:\?[^#]*)?(?:#gid=(\d+))?/i);
    if (stdMatch && stdMatch[1] !== 'e') {
        const sheetId = stdMatch[1];
        const gid = stdMatch[2] || '0';
        return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
    }
    return trimmed;
}
