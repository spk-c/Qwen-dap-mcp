function isWindowsStylePath(value: string): boolean {
    return /^[a-z]:[\\/]/i.test(value)
        || /^\\\\/.test(value)
        || (!value.startsWith('/') && value.includes('\\'));
}
/**
 * Normalize debugger/source paths without erasing POSIX case semantics.
 *
 * Windows drive/UNC/backslash paths are separator- and case-insensitive for
 * comparison. POSIX paths preserve case because `/Project/a.cpp` and
 * `/project/a.cpp` can be different files on the same machine.
 */
export function normalizeDiagnosticPath(value: string | undefined | null): string | undefined {
    if (!value)
        return undefined;
    if (isWindowsStylePath(value)) {
        let normalized = value.replace(/\\/g, '/');
        if (!/^[a-z]:\/+$/i.test(normalized)) {
            normalized = normalized.replace(/\/+$/, '');
        }
        else {
            normalized = `${normalized.slice(0, 2)}/`;
        }
        return normalized.toLowerCase();
    }
    if (value === '/')
        return '/';
    return value.replace(/\/+$/, '');
}
/**
 * Collapse `.`/`..` segments before a containment check: a raw string prefix
 * test accepts `c:/proj/sub/../../evil.dll` for root `c:/proj` even though the
 * resolved path leaves the root.
 */
function resolveDotSegments(value: string): string {
    if (!value)
        return value;
    const anchor = value.startsWith('//') ? '//' : value.startsWith('/') ? '/' : '';
    const resolved: string[] = [];
    for (const segment of value.split('/')) {
        if (segment === '' || segment === '.')
            continue;
        if (segment !== '..') {
            resolved.push(segment);
            continue;
        }
        if (resolved.length > 0)
            resolved.pop();
        else if (!anchor)
            resolved.push('..');
    }
    if (resolved.length === 0)
        return anchor || '.';
    return `${anchor}${resolved.join('/')}`;
}
export function diagnosticPathWithinRoot(candidate: string, root: string): boolean {
    const normalizedCandidate = resolveDotSegments(normalizeDiagnosticPath(candidate) ?? candidate);
    const normalizedRoot = resolveDotSegments(normalizeDiagnosticPath(root) ?? root);
    if (normalizedCandidate === normalizedRoot)
        return true;
    const prefix = normalizedRoot.endsWith('/') ? normalizedRoot : `${normalizedRoot}/`;
    return normalizedCandidate.startsWith(prefix);
}