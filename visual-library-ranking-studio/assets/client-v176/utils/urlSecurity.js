/**
 * Pure SSRF validation, magic-byte file signature verification, and image dimension parser.
 */
export function isPrivateOrReservedIp(ip) {
    const clean = ip.trim().toLowerCase();
    if (clean === 'localhost' ||
        clean === '::1' ||
        clean === '0.0.0.0' ||
        clean === '::' ||
        clean.startsWith('fe80:') ||
        clean.startsWith('fc00:') ||
        clean.startsWith('fd00:') ||
        clean.startsWith('::ffff:127.') ||
        clean.startsWith('::ffff:10.') ||
        clean.startsWith('::ffff:192.168.') ||
        clean.startsWith('::ffff:169.254.')) {
        return true;
    }
    const ipv4Match = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
        const [, a, b] = ipv4Match.map(Number);
        if (a === 0 || a === 10 || a === 127)
            return true;
        if (a === 169 && b === 254)
            return true; // Cloud metadata & link-local
        if (a === 172 && b >= 16 && b <= 31)
            return true;
        if (a === 192 && b === 168)
            return true;
        if (a === 100 && b >= 64 && b <= 127)
            return true; // Carrier-grade NAT
        if (a >= 224)
            return true; // Multicast & reserved
    }
    return false;
}
export function validateExternalUrlSyntax(rawUrl) {
    try {
        const parsed = new URL(rawUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return { valid: false, reason: 'Only HTTP and HTTPS URLs are permitted.' };
        }
        const host = parsed.hostname.toLowerCase();
        if (host === 'localhost' ||
            host.endsWith('.local') ||
            host.endsWith('.internal') ||
            host === 'metadata.google.internal' ||
            isPrivateOrReservedIp(host)) {
            return { valid: false, reason: 'Private, local, or reserved network addresses are blocked (SSRF protection).' };
        }
        return { valid: true, parsed };
    }
    catch {
        return { valid: false, reason: 'Malformed URL syntax.' };
    }
}
export function verifyImageMagicBytes(bytes) {
    if (bytes.length < 16) {
        return { valid: false, reason: 'File is too small to be a valid image.' };
    }
    // Explicitly reject SVG or HTML/XML payloads
    const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 256)).trim().toLowerCase();
    if (headText.includes('<svg') || headText.includes('<!doctype html') || headText.includes('<html') || headText.includes('<script')) {
        return { valid: false, reason: 'Active or vector file formats (SVG/HTML) are rejected for security.' };
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const width = bytes.length >= 24 ? view.getUint32(16, false) : 0;
        const height = bytes.length >= 24 ? view.getUint32(20, false) : 0;
        return { valid: true, mimeType: 'image/png', extension: 'png', width, height };
    }
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
        let width = 0;
        let height = 0;
        let offset = 2;
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        while (offset + 9 < bytes.length) {
            if (bytes[offset] !== 0xff)
                break;
            const marker = bytes[offset + 1];
            if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
                height = view.getUint16(offset + 5, false);
                width = view.getUint16(offset + 7, false);
                break;
            }
            const segLength = view.getUint16(offset + 2, false);
            if (segLength < 2)
                break;
            offset += 2 + segLength;
        }
        return { valid: true, mimeType: 'image/jpeg', extension: 'jpg', width, height };
    }
    // GIF: GIF87a or GIF89a
    if (bytes[0] === 0x47 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x38 &&
        (bytes[4] === 0x37 || bytes[4] === 0x39) &&
        bytes[5] === 0x61) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const width = view.getUint16(6, true);
        const height = view.getUint16(8, true);
        return { valid: true, mimeType: 'image/gif', extension: 'gif', width, height };
    }
    // WebP: RIFF....WEBP
    if (bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50) {
        return { valid: true, mimeType: 'image/webp', extension: 'webp', width: 0, height: 0 };
    }
    return { valid: false, reason: 'Unsupported or unverified file signature. Allowed formats: JPEG, PNG, WebP, GIF.' };
}
