/**
 * Shared DAP address-string parser for the diagnostic surfaces.
 *
 * The surfaces intentionally differ in strictness, so every call site must
 * pass its mode explicitly:
 *
 * | mode       | normalization              | hex match    | signed decimal | used by              |
 * |------------|----------------------------|--------------|----------------|----------------------|
 * | 'lenient'  | trim + strip ` ' _ and ws  | anywhere     | yes            | intelligent-diagnosis|
 * | 'hex-only' | strip backticks only       | anywhere     | no             | runtime-v2           |
 * | 'exact'    | trim + strip ` ' _ and ws  | full match   | no             | analyze-snapshot     |
 *
 * 'lenient' powers heuristic register/local correlation, where a decimal
 * such as "4096" may still be worth correlating. 'hex-only' keeps pointer
 * provenance conservative (only 0x-prefixed hex counts as an address).
 * 'exact' is used where values must be well-formed addresses (disassembly
 * IP / instruction matching). Keep all modes in sync via the shared table
 * in test/address-parser-regression.test.mjs.
 *
 * A leading '-' is honored for hex input in every mode ('-0x1f' parses as
 * -31n instead of silently dropping the sign); signed decimal input stays
 * lenient-only.
 */
export type AddressParseMode = 'lenient' | 'hex-only' | 'exact';
export function parseAddress(value: string | undefined, mode: AddressParseMode): bigint | undefined {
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
