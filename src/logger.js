const LEVEL_PRIORITY = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
    silent: Number.POSITIVE_INFINITY,
};
function normalizeLogLevel(value) {
    const normalized = value?.trim().toLowerCase();
    if (normalized === 'debug' || normalized === 'info' || normalized === 'warn' || normalized === 'error' || normalized === 'silent') {
        return normalized;
    }
    return undefined;
}
function redactLogText(value) {
    return value
        .replace(/\b(Bearer\s+)[^\s"',;]+/gi, '$1[REDACTED]')
        .replace(/\beyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[REDACTED]')
        .replace(/(\/\/)[^/\s@",;]+@/g, '$1***@')
        .replace(/\b((?:password|passwd|token|access[_-]?token|refresh[_-]?token|api[_-]?key|client[_-]?secret|authorization|cookie|session|jwt)\s*[:=]\s*)[^\s"',;]+/gi, '$1[REDACTED]');
}
function isSensitiveLogKey(key) {
    const compact = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
    return ['password', 'passwd', 'secret', 'token', 'apikey', 'authorization', 'credential', 'cookie', 'privatekey', 'session', 'jwt'].some((word) => compact.includes(word));
}
function normalizeLogValue(value, ancestors) {
    if (typeof value === 'string')
        return redactLogText(value);
    if (typeof value === 'bigint') {
        return value.toString();
    }
    if (typeof value !== 'object' || value === null) {
        return value;
    }
    if (ancestors.has(value)) {
        return '[Circular]';
    }
    ancestors.add(value);
    try {
        if (value instanceof Error) {
            return {
                name: value.name,
                message: redactLogText(value.message),
                ...(value.stack ? { stack: redactLogText(value.stack) } : {}),
                ...('cause' in value && value.cause !== undefined
                    ? { cause: normalizeLogValue(value.cause, ancestors) }
                    : {}),
            };
        }
        if (value instanceof Date) {
            return value.toISOString();
        }
        if (Array.isArray(value)) {
            return value.map((item) => normalizeLogValue(item, ancestors));
        }
        const normalized = {};
        for (const [key, child] of Object.entries(value)) {
            normalized[key] = isSensitiveLogKey(key) ? '[REDACTED]' : normalizeLogValue(child, ancestors);
        }
        return normalized;
    }
    finally {
        ancestors.delete(value);
    }
}
function stringifyLogRecord(record) {
    return JSON.stringify(normalizeLogValue(record, new Set()));
}
export function createLogger(options = {}) {
    const rawLevel = options.level ?? process.env.QWEN_DAP_LOG_LEVEL;
    const normalizedLevel = normalizeLogLevel(rawLevel);
    const sink = options.sink ?? ((line) => process.stderr.write(`${line}\n`));
    const configuredLevel = normalizedLevel ?? 'info';
    if (rawLevel !== undefined && normalizedLevel === undefined) {
        try {
            sink(stringifyLogRecord({
                timestamp: new Date().toISOString(),
                level: 'warn',
                component: 'qwen-dap-mcp',
                message: 'Unrecognized log level; falling back to info',
                fields: { provided: rawLevel, fallback: 'info' },
            }));
        }
        catch {
            // A broken sink must not prevent logger construction.
        }
    }
    const write = (level, message, fields) => {
        if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[configuredLevel])
            return;
        sink(stringifyLogRecord({
            timestamp: new Date().toISOString(),
            level,
            component: 'qwen-dap-mcp',
            message,
            ...(fields && Object.keys(fields).length > 0 ? { fields } : {}),
        }));
    };
    return {
        level: configuredLevel,
        debug: (message, fields) => write('debug', message, fields),
        info: (message, fields) => write('info', message, fields),
        warn: (message, fields) => write('warn', message, fields),
        error: (message, fields) => write('error', message, fields),
    };
}
export const logger = createLogger();