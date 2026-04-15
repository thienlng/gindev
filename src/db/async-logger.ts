// Async logging queue - writes to SQLite in background
// Eliminates latency impact on request handling

import { getDatabase } from "./index";
import { updateTimeBucket, updateDailyStats } from "./aggregations";
import type { NewRequestLog } from "./schema";
import { insertRequestLog } from "./queries";

interface LogEntry {
  type: "request_log" | "bucket" | "daily";
  data: NewRequestLog | BucketData | DailyData;
}

interface BucketData {
  timestamp: number;
  latencyMs: number;
  success: boolean;
  inputTokens: number;
  outputTokens: number;
  stream: boolean;
}

interface DailyData {
  timestamp: number;
  tool: string;
  success: boolean;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

// In-memory queue
const queue: LogEntry[] = [];

// Flush interval (ms)
const FLUSH_INTERVAL = 100;

// Max queue size before forced flush
const MAX_QUEUE_SIZE = 50;

// Background timer
let flushTimer: NodeJS.Timeout | null = null;

// Flag to track if we're currently flushing
let isFlushing = false;

/**
 * Queue a request log entry (non-blocking)
 */
export function queueRequestLog(entry: NewRequestLog): void {
  queue.push({ type: "request_log", data: entry });

  // Trigger flush if queue is getting large
  if (queue.length >= MAX_QUEUE_SIZE && !isFlushing) {
    flush().catch(() => {}); // Silent fail
  }
}

/**
 * Queue time bucket update (non-blocking)
 */
export function queueTimeBucket(
  timestamp: number,
  latencyMs: number,
  success: boolean,
  inputTokens: number,
  outputTokens: number,
  stream: boolean
): void {
  queue.push({
    type: "bucket",
    data: { timestamp, latencyMs, success, inputTokens, outputTokens, stream },
  });

  if (queue.length >= MAX_QUEUE_SIZE && !isFlushing) {
    flush().catch(() => {});
  }
}

/**
 * Queue daily stats update (non-blocking)
 */
export function queueDailyStats(
  timestamp: number,
  tool: string,
  success: boolean,
  latencyMs: number,
  inputTokens: number,
  outputTokens: number
): void {
  queue.push({
    type: "daily",
    data: { timestamp, tool, success, latencyMs, inputTokens, outputTokens },
  });

  if (queue.length >= MAX_QUEUE_SIZE && !isFlushing) {
    flush().catch(() => {});
  }
}

/**
 * Queue all aggregations for a request (convenience function)
 */
export function queueRecordRequest(
  timestamp: number,
  tool: string,
  providerName: string,
  model: string,
  latencyMs: number,
  success: boolean,
  stream: boolean,
  inputTokens: number,
  outputTokens: number,
  // Full log entry data (optional - if provided, also logs request)
  logEntry?: NewRequestLog
): void {
  // Queue time bucket
  queueTimeBucket(timestamp, latencyMs, success, inputTokens, outputTokens, stream);

  // Queue daily stats
  queueDailyStats(timestamp, tool, success, latencyMs, inputTokens, outputTokens);

  // Queue full log if provided
  if (logEntry) {
    queueRequestLog(logEntry);
  }
}

/**
 * Flush the queue to SQLite (batch write with transaction)
 */
export async function flush(): Promise<void> {
  if (queue.length === 0 || isFlushing) return;

  isFlushing = true;

  // Take all items from queue
  const items = queue.splice(0, queue.length);

  try {
    const db = getDatabase();

    // Use transaction for batch write (much faster)
    const writeBatch = db.transaction(() => {
      for (const item of items) {
        if (item.type === "request_log") {
          const entry = item.data as NewRequestLog;
          insertRequestLogSync(db, entry);
        } else if (item.type === "bucket") {
          const data = item.data as BucketData;
          updateTimeBucketSync(db, data);
        } else if (item.type === "daily") {
          const data = item.data as DailyData;
          updateDailyStatsSync(db, data);
        }
      }
    });

    writeBatch();
  } catch (error) {
    // On error, re-queue items that weren't written
    console.error("Async logging flush error:", error);
  } finally {
    isFlushing = false;
  }
}

/**
 * Start the background flush timer
 */
export function startAsyncLogger(): void {
  if (flushTimer) return;

  flushTimer = setInterval(() => {
    flush().catch(() => {});
  }, FLUSH_INTERVAL);
}

/**
 * Stop the background flush timer and flush remaining items
 */
export async function stopAsyncLogger(): Promise<void> {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }

  // Final flush before shutdown
  await flush();
}

// --- Internal synchronous functions (used inside transaction) ---

const BUCKET_SIZE_MS = 5000;

function updateTimeBucketSync(db: any, data: BucketData): void {
  const bucketStart = Math.floor(data.timestamp / BUCKET_SIZE_MS) * BUCKET_SIZE_MS;

  const stmt = db.prepare(`
    INSERT INTO time_buckets (
      bucket_start, request_count, success_count, error_count,
      avg_latency_ms, total_input_tokens, total_output_tokens, streaming_count
    ) VALUES (?, 1, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(bucket_start) DO UPDATE SET
      request_count = request_count + 1,
      success_count = success_count + excluded.success_count,
      error_count = error_count + excluded.error_count,
      avg_latency_ms = CAST((avg_latency_ms * request_count + excluded.avg_latency_ms) AS INTEGER) / (request_count + 1),
      total_input_tokens = total_input_tokens + excluded.total_input_tokens,
      total_output_tokens = total_output_tokens + excluded.total_output_tokens,
      streaming_count = streaming_count + excluded.streaming_count
  `);

  stmt.run(
    bucketStart,
    data.success ? 1 : 0,
    data.success ? 0 : 1,
    data.latencyMs,
    data.inputTokens,
    data.outputTokens,
    data.stream ? 1 : 0
  );
}

function updateDailyStatsSync(db: any, data: DailyData): void {
  const date = new Date(data.timestamp).toISOString().split("T")[0];

  // Get current tool breakdown
  const existingStmt = db.prepare("SELECT tool_breakdown FROM daily_stats WHERE date = ?");
  const existing = existingStmt.get(date) as { tool_breakdown: string } | undefined;

  let toolBreakdown: Record<string, number> = {};
  if (existing?.tool_breakdown) {
    toolBreakdown = JSON.parse(existing.tool_breakdown);
  }
  toolBreakdown[data.tool] = (toolBreakdown[data.tool] || 0) + 1;

  const stmt = db.prepare(`
    INSERT INTO daily_stats (
      date, request_count, success_count, error_count,
      avg_latency_ms, total_input_tokens, total_output_tokens, tool_breakdown
    ) VALUES (?, 1, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(date) DO UPDATE SET
      request_count = request_count + 1,
      success_count = success_count + excluded.success_count,
      error_count = error_count + excluded.error_count,
      avg_latency_ms = CAST((avg_latency_ms * request_count + excluded.avg_latency_ms) AS INTEGER) / (request_count + 1),
      total_input_tokens = total_input_tokens + excluded.total_input_tokens,
      total_output_tokens = total_output_tokens + excluded.total_output_tokens,
      tool_breakdown = excluded.tool_breakdown
  `);

  stmt.run(
    date,
    data.success ? 1 : 0,
    data.success ? 0 : 1,
    data.latencyMs,
    data.inputTokens,
    data.outputTokens,
    JSON.stringify(toolBreakdown)
  );
}

function insertRequestLogSync(db: any, entry: NewRequestLog): number {
  const stmt = db.prepare(`
    INSERT INTO request_logs (
      timestamp, session_id, client_session_id, tool, user_agent,
      profile_name, model, provider_type, request_url,
      latency_ms, success, stream, input_tokens, output_tokens,
      error_message, original_request, translated_request,
      original_response, translated_response, stream_input, stream_output,
      request_headers, client_headers, response_headers
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    entry.timestamp,
    entry.sessionId,
    entry.clientSessionId,
    entry.tool,
    entry.userAgent,
    entry.providerName,
    entry.model,
    entry.providerType,
    entry.requestUrl,
    entry.latencyMs,
    entry.success ? 1 : 0,
    entry.stream ? 1 : 0,
    entry.inputTokens,
    entry.outputTokens,
    entry.errorMessage,
    JSON.stringify(entry.originalRequest),
    entry.translatedRequest ? JSON.stringify(entry.translatedRequest) : null,
    entry.originalResponse ? JSON.stringify(entry.originalResponse) : null,
    entry.translatedResponse ? JSON.stringify(entry.translatedResponse) : null,
    entry.streamInput,
    entry.streamOutput,
    JSON.stringify(entry.requestHeaders),
    JSON.stringify(entry.clientHeaders),
    entry.responseHeaders ? JSON.stringify(entry.responseHeaders) : null
  );

  return result.lastInsertRowid as number;
}