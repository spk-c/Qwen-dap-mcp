export function parseAddress(value, mode) {
    if (!value)
        return undefined;
    const normalized = mode === 'hex-only'
        ? value.replace(/\`/g, '')
        : value.trim().replace(/[`'_\s]/g, '');
    const negative = /^\s*-/.test(normalized);
    const unsigned = negative ? normalized.replace(/^\s*-/, '') : normalized;
    const hex = mode === 'exact'
        ? /^0x([0-9a-f]+)$/i.exec(unsigned)?.[1]
        : /0x([0-9a-f]+)/i.exec(unsigned)?.[1];
    if (hex !== undefined) {
        try {
            const magnitude = BigInt(`0x${hex}`);
            return negative ? -magnitude : magnitude;
        }
        catch {
            return undefined;
        }
    }
    if (mode === 'lenient' && /^-?\d+$/.test(normalized)) {
        try {
            return BigInt(normalized);
        }
        catch {
            return undefined;
        }
    }
    return undefined;
}
