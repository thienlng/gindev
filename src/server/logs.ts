// Request/response logging for inspection
// Uses async SQLite logging (non-blocking)

import { SESSION_ID, LOGS_DIR } from "../db/index";
import { getAllRequestLogs, getRequestLogsByTool, getRequestLogById, clearSessionLogs } from "../db/queries";
import { queueRecordRequest } from "../db/async-logger";
import type { NewRequestLog } from "../db/schema";

export interface LogEntry {
  id: number;
  timestamp: number;
  session: string;
  clientSessionId: string | null;
  tool: string;
  userAgent: string | null;
  providerName: string;
  model: string;
  requestUrl: string;
  requestHeaders: Record<string, string>;
  clientHeaders: Record<string, string>;
  responseHeaders: Record<string, string> | null;
  originalRequest: unknown;
  translatedRequest: unknown | null;
  originalResponse: unknown;
  translatedResponse: unknown | null;
  streamInput: string | null;
  streamOutput: string | null;
  latencyMs: number;
  success: boolean;
  error?: string;
  providerType: string;
  stream: boolean;
}

// Detect tool/client name from request headers only
export function detectToolName(headers: Record<string, string>): string {
  // Normalize headers (case-insensitive)
  const normalizedHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    normalizedHeaders[key.toLowerCase()] = value;
  }

  const userAgent = normalizedHeaders["user-agent"] || "";
  const clientName = normalizedHeaders["x-client-name"] || normalizedHeaders["client-name"] || "";
  const xApp = normalizedHeaders["x-app"] || "";

  // Claude Code CLI detection
  if (userAgent.toLowerCase().startsWith("claude-cli") ||
      userAgent.toLowerCase().includes("claude-code") ||
      (userAgent.toLowerCase().includes("claude") && xApp === "cli")) {
    return "claude_code";
  }

  // OpenCode detection
  if (userAgent.toLowerCase().includes("opencode") || clientName.toLowerCase().includes("opencode")) {
    return "opencode";
  }

  // Codex detection
  if (userAgent.toLowerCase().includes("codex") || clientName.toLowerCase().includes("codex")) {
    return "codex";
  }

  // Cursor detection
  if (userAgent.toLowerCase().includes("cursor") || clientName.toLowerCase().includes("cursor")) {
    return "cursor";
  }

  // Zed detection
  if (userAgent.toLowerCase().includes("zed") || clientName.toLowerCase().includes("zed")) {
    return "zed";
  }

  // Aider detection
  if (userAgent.toLowerCase().includes("aider") || clientName.toLowerCase().includes("aider")) {
    return "aider";
  }

  // Generic Claude (web/API) detection
  if (userAgent.toLowerCase().includes("claude")) {
    return "claude";
  }

  // Default unknown
  return "unknown";
}

// Extract client session ID from headers
export function extractClientSessionId(headers: Record<string, string>): string | null {
  const normalizedHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    normalizedHeaders[key.toLowerCase()] = value;
  }

  if (normalizedHeaders["x-claude-code-session-id"]) {
    return normalizedHeaders["x-claude-code-session-id"];
  }

  if (normalizedHeaders["x-session-id"]) {
    return normalizedHeaders["x-session-id"];
  }

  return null;
}

// Extract raw user-agent string
export function extractUserAgent(headers: Record<string, string>): string | null {
  const normalizedHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    normalizedHeaders[key.toLowerCase()] = value;
  }
  return normalizedHeaders["user-agent"] || null;
}

// Add a new log entry - uses async SQLite (non-blocking)
export function addLogEntry(
  entry: Omit<LogEntry, 'id' | 'timestamp' | 'session' | 'tool' | 'clientHeaders' | 'clientSessionId' | 'userAgent' | 'streamInput' | 'responseHeaders'> & { responseHeaders?: Record<string, string> | null },
  clientHeaders?: Record<string, string>,
  streamInput?: string
): number {
  const tool = clientHeaders ? detectToolName(clientHeaders) : "unknown";
  const clientSessionId = clientHeaders ? extractClientSessionId(clientHeaders) : null;
  const userAgent = clientHeaders ? extractUserAgent(clientHeaders) : null;
  const timestamp = Date.now();

  // Create log entry (queued for async write)
  const logEntry: NewRequestLog = {
    timestamp,
    sessionId: SESSION_ID,
    clientSessionId,
    tool,
    userAgent,
    providerName: entry.providerName,
    model: entry.model,
    providerType: entry.providerType,
    requestUrl: entry.requestUrl || "",
    latencyMs: entry.latencyMs,
    success: entry.success,
    stream: entry.stream, // Use stream from entry (comes from request body)
    inputTokens: 0, // Will be updated by http-client if available
    outputTokens: 0,
    errorMessage: entry.error || null,
    originalRequest: entry.originalRequest,
    translatedRequest: entry.translatedRequest,
    originalResponse: entry.originalResponse,
    translatedResponse: entry.translatedResponse,
    streamInput: streamInput || null,
    streamOutput: entry.streamOutput || null,
    requestHeaders: entry.requestHeaders,
    clientHeaders: clientHeaders || {},
    responseHeaders: entry.responseHeaders || null,
  };

  // Queue async logging (non-blocking) - returns placeholder ID
  queueRecordRequest(
    timestamp,
    tool,
    entry.providerName,
    entry.model,
    entry.latencyMs,
    entry.success,
    entry.stream,
    0,
    0,
    logEntry
  );

  // Return placeholder ID (actual ID assigned async)
  return 0;
}

// Get all log entries (from SQLite)
export function getLogEntries(): LogEntry[] {
  const logs = getAllRequestLogs(100);
  return logs.map(log => ({
    id: log.id,
    timestamp: log.timestamp,
    session: log.sessionId,
    clientSessionId: log.clientSessionId,
    tool: log.tool,
    userAgent: log.userAgent,
    providerName: log.providerName,
    model: log.model,
    requestUrl: log.requestUrl,
    requestHeaders: log.requestHeaders,
    clientHeaders: log.clientHeaders,
    responseHeaders: log.responseHeaders,
    originalRequest: log.originalRequest,
    translatedRequest: log.translatedRequest,
    originalResponse: log.originalResponse,
    translatedResponse: log.translatedResponse,
    streamInput: log.streamInput,
    streamOutput: log.streamOutput,
    latencyMs: log.latencyMs,
    success: log.success,
    error: log.errorMessage,
    providerType: log.providerType,
    stream: log.stream,
  }));
}

// Load all log entries from all sessions
export function getAllLogEntries(): LogEntry[] {
  const logs = getAllRequestLogs(200);
  return logs.map(log => ({
    id: log.id,
    timestamp: log.timestamp,
    session: log.sessionId,
    clientSessionId: log.clientSessionId,
    tool: log.tool,
    userAgent: log.userAgent,
    providerName: log.providerName,
    model: log.model,
    requestUrl: log.requestUrl,
    requestHeaders: log.requestHeaders,
    clientHeaders: log.clientHeaders,
    responseHeaders: log.responseHeaders,
    originalRequest: log.originalRequest,
    translatedRequest: log.translatedRequest,
    originalResponse: log.originalResponse,
    translatedResponse: log.translatedResponse,
    streamInput: log.streamInput,
    streamOutput: log.streamOutput,
    latencyMs: log.latencyMs,
    success: log.success,
    error: log.errorMessage,
    providerType: log.providerType,
    stream: log.stream,
  }));
}

// Get a specific log entry by ID
export function getLogEntry(id: number): LogEntry | undefined {
  const log = getRequestLogById(id);
  if (!log) return undefined;

  return {
    id: log.id,
    timestamp: log.timestamp,
    session: log.sessionId,
    clientSessionId: log.clientSessionId,
    tool: log.tool,
    userAgent: log.userAgent,
    providerName: log.providerName,
    model: log.model,
    requestUrl: log.requestUrl,
    requestHeaders: log.requestHeaders,
    clientHeaders: log.clientHeaders,
    responseHeaders: log.responseHeaders,
    originalRequest: log.originalRequest,
    translatedRequest: log.translatedRequest,
    originalResponse: log.originalResponse,
    translatedResponse: log.translatedResponse,
    streamInput: log.streamInput,
    streamOutput: log.streamOutput,
    latencyMs: log.latencyMs,
    success: log.success,
    error: log.errorMessage,
    providerType: log.providerType,
    stream: log.stream,
  };
}

// Clear all log entries (current session)
export function clearLogEntries(): void {
  clearSessionLogs(SESSION_ID);
}

// Get recent log entries (last N)
export function getRecentLogEntries(count: number = 20): LogEntry[] {
  const logs = getAllRequestLogs(count);
  return logs.map(log => ({
    id: log.id,
    timestamp: log.timestamp,
    session: log.sessionId,
    clientSessionId: log.clientSessionId,
    tool: log.tool,
    userAgent: log.userAgent,
    providerName: log.providerName,
    model: log.model,
    requestUrl: log.requestUrl,
    requestHeaders: log.requestHeaders,
    clientHeaders: log.clientHeaders,
    responseHeaders: log.responseHeaders,
    originalRequest: log.originalRequest,
    translatedRequest: log.translatedRequest,
    originalResponse: log.originalResponse,
    translatedResponse: log.translatedResponse,
    streamInput: log.streamInput,
    streamOutput: log.streamOutput,
    latencyMs: log.latencyMs,
    success: log.success,
    error: log.errorMessage,
    providerType: log.providerType,
    stream: log.stream,
  }));
}

// Get log entries by tool
export function getLogEntriesByTool(tool: string): LogEntry[] {
  const logs = getRequestLogsByTool(tool);
  return logs.map(log => ({
    id: log.id,
    timestamp: log.timestamp,
    session: log.sessionId,
    clientSessionId: log.clientSessionId,
    tool: log.tool,
    userAgent: log.userAgent,
    providerName: log.providerName,
    model: log.model,
    requestUrl: log.requestUrl,
    requestHeaders: log.requestHeaders,
    clientHeaders: log.clientHeaders,
    responseHeaders: log.responseHeaders,
    originalRequest: log.originalRequest,
    translatedRequest: log.translatedRequest,
    originalResponse: log.originalResponse,
    translatedResponse: log.translatedResponse,
    streamInput: log.streamInput,
    streamOutput: log.streamOutput,
    latencyMs: log.latencyMs,
    success: log.success,
    error: log.errorMessage,
    providerType: log.providerType,
    stream: log.stream,
  }));
}

// Get current session ID
export function getCurrentSession(): string {
  return SESSION_ID;
}

// Export logs directory
export { LOGS_DIR };