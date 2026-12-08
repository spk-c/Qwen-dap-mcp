import * as z from 'zod/v4';
import type { McpServer } from '@modelcontextprotocol/server';
import { runWithDapOperationContext } from '../dap/operation-context.js';
import { SESSION_ID_PATTERN, type DapSessionRegistry } from '../dap/session-registry.js';
type SessionToolConfig = { inputSchema?: z.ZodObject<z.ZodRawShape> };

const sessionIdSchema = z
    .string()
    .min(1)
    .max(64)
    .regex(SESSION_ID_PATTERN)
    .describe('Optional DAP session ID. Omit to use the backward-compatible default session.');
function extendInputSchema(config: unknown): unknown {
    const inputSchema = (config as SessionToolConfig | null | undefined)?.inputSchema;
    if (!inputSchema || typeof inputSchema.extend !== 'function')
        return config;
    return {
        ...(config as SessionToolConfig),
        inputSchema: inputSchema.extend({ sessionId: sessionIdSchema.optional() }),
    };
}
/**
 * Add an optional sessionId to existing debug tool schemas and bind each tool
 * invocation to that session for the lifetime of the async handler.
 *
 * Every debug tool also gets its MCP request lifetime bound to a DAP operation
 * context, so a client notifications/cancelled aborts pending DAP requests and
 * event waits instead of letting them run to their request timeout.
 *
 * debug_sessions itself is excluded from sessionId routing because its
 * sessionId field identifies the session being managed rather than the session
 * that should receive a routed debugger operation. debug_compare_runs is also
 * excluded because it explicitly owns two independent session IDs in one
 * read-only comparison request. Both keep their original argument contract.
 */
export function routeSessionToolRegistrar<T extends McpServer>(registrar: T, registry: DapSessionRegistry): T {
    return new Proxy(registrar, {
        get(target, property, receiver) {
            if (property === 'registerTool') {
                return (name: string, ...args: unknown[]) => {
                    if (!name.startsWith('debug_')) {
                        return (target.registerTool as (...parameters: unknown[]) => unknown).call(target, name, ...args);
                    }
                    const sessionRouted = name !== 'debug_sessions' && name !== 'debug_compare_runs';
                    const config = sessionRouted ? extendInputSchema(args[0]) : args[0];
                    const handler = args[1];
                    if (typeof handler !== 'function') {
                        return (target.registerTool as (...parameters: unknown[]) => unknown).call(target, name, config, ...args.slice(1));
                    }
                    const routedHandler = async (rawArgs: unknown, ...handlerRest: unknown[]) => {
                        const input = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
                            ? rawArgs as Record<string, unknown>
                            : {};
                        let handlerArgs: Record<string, unknown> = input;
                        let requestedSessionId: string | undefined;
                        if (sessionRouted) {
                            requestedSessionId = typeof input.sessionId === 'string' ? input.sessionId : undefined;
                            const { sessionId: _sessionId, ...rest } = input;
                            handlerArgs = rest;
                        }
                        // Tools without an inputSchema receive only the request
                        // context, so the context is the first positional argument.
                        const requestContext = handlerRest.length > 0 ? handlerRest[0] : rawArgs;
                        const mcpReq = requestContext && typeof requestContext === 'object'
                            ? (requestContext as { mcpReq?: { signal?: AbortSignal } }).mcpReq
                            : undefined;
                        const signal = mcpReq && typeof mcpReq === 'object' ? mcpReq.signal : undefined;
                        return runWithDapOperationContext(
                            { label: `mcp:${name}`, ...(signal ? { signal } : {}) },
                            () => sessionRouted
                                ? registry.runWithSession(requestedSessionId, () => handler(handlerArgs, ...handlerRest))
                                : handler(handlerArgs, ...handlerRest),
                        );
                    };
                    return (target.registerTool as (...parameters: unknown[]) => unknown).call(target, name, config, routedHandler, ...args.slice(2));
                };
            }
            const value = Reflect.get(target, property, receiver);
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });
}