// CRUD operations for the database
import { getDatabase } from "./index";
import type { RequestLogEntry, DailyStats, TimeBucket, NewRequestLog } from "./schema";

// Insert a new request log
export function insertRequestLog(entry: NewRequestLog): number {
  const db = getDatabase();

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

// Query daily counts for contribution graph (last N days)
export function getDailyCounts(days: number = 84): DailyStats[] {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT date, request_count, success_count, error_count,
           avg_latency_ms, total_input_tokens, total_output_tokens,
           tool_breakdown
    FROM daily_stats
    ORDER BY date DESC
    LIMIT ?
  `);

  const rows = stmt.all(days) as any[];
  return rows.map(row => ({
    date: row.date,
    requestCount: row.request_count,
    successCount: row.success_count,
    errorCount: row.error_count,
    avgLatencyMs: row.avg_latency_ms,
    totalInputTokens: row.total_input_tokens,
    totalOutputTokens: row.total_output_tokens,
    toolBreakdown: row.tool_breakdown ? JSON.parse(row.tool_breakdown) : {},
  }));
}

// Get all dates in range (for contribution graph - fills gaps with 0)
export function getDailyCountsInRange(startDate: string, endDate: string): Map<string, number> {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT date, request_count
    FROM daily_stats
    WHERE date >= ? AND date <= ?
    ORDER BY date ASC
  `);

  const rows = stmt.all(startDate, endDate) as { date: string; request_count: number }[];

  const result = new Map<string, number>();
  for (const row of rows) {
    result.set(row.date, row.request_count);
  }

  return result;
}

// Query time buckets for request volume graph
export function getTimeBuckets(limit: number = 720): TimeBucket[] {
  // 720 buckets = 1 hour at 5-second buckets
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT bucket_start, request_count, success_count, error_count,
           avg_latency_ms, total_input_tokens, total_output_tokens, streaming_count
    FROM time_buckets
    ORDER BY bucket_start DESC
    LIMIT ?
  `);

  const rows = stmt.all(limit) as any[];
  return rows.map(row => ({
    bucketStart: row.bucket_start,
    requestCount: row.request_count,
    successCount: row.success_count,
    errorCount: row.error_count,
    avgLatencyMs: row.avg_latency_ms,
    totalInputTokens: row.total_input_tokens,
    totalOutputTokens: row.total_output_tokens,
    streamingCount: row.streaming_count,
  }));
}

// Get 10-minute buckets for 24h view (aggregated from request_logs)
export function get10MinuteBuckets(hours: number = 24): { bucketStart: number; requestCount: number; successCount: number; errorCount: number }[] {
  const db = getDatabase();
  const bucketSizeMs = 10 * 60 * 1000; // 10 minutes in ms
  const bucketsCount = hours * 6; // 6 buckets per hour

  // Calculate time range
  const now = Date.now();
  const startTime = now - (hours * 60 * 60 * 1000);

  const stmt = db.prepare(`
    SELECT
      FLOOR(timestamp / ?) * ? as bucket_start,
      COUNT(*) as request_count,
      SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as success_count,
      SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as error_count
    FROM request_logs
    WHERE timestamp >= ?
    GROUP BY bucket_start
    ORDER BY bucket_start ASC
  `);

  const rows = stmt.all(bucketSizeMs, bucketSizeMs, startTime) as any[];

  // Fill in missing buckets with zeros
  const result: { bucketStart: number; requestCount: number; successCount: number; errorCount: number }[] = [];
  const firstBucket = Math.floor(startTime / bucketSizeMs) * bucketSizeMs;

  for (let i = 0; i < bucketsCount; i++) {
    const expectedBucket = firstBucket + (i * bucketSizeMs);
    const foundRow = rows.find(r => r.bucket_start === expectedBucket);
    result.push({
      bucketStart: expectedBucket,
      requestCount: foundRow?.request_count || 0,
      successCount: foundRow?.success_count || 0,
      errorCount: foundRow?.error_count || 0,
    });
  }

  return result;
}

// Get time buckets in range
export function getTimeBucketsInRange(startMs: number, endMs: number): TimeBucket[] {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT bucket_start, request_count, success_count, error_count,
           avg_latency_ms, total_input_tokens, total_output_tokens, streaming_count
    FROM time_buckets
    WHERE bucket_start >= ? AND bucket_start <= ?
    ORDER BY bucket_start ASC
  `);

  const rows = stmt.all(startMs, endMs) as any[];
  return rows.map(row => ({
    bucketStart: row.bucket_start,
    requestCount: row.request_count,
    successCount: row.success_count,
    errorCount: row.error_count,
    avgLatencyMs: row.avg_latency_ms,
    totalInputTokens: row.total_input_tokens,
    totalOutputTokens: row.total_output_tokens,
    streamingCount: row.streaming_count,
  }));
}

// Get all request logs (for audit UI)
export function getAllRequestLogs(limit: number = 200): RequestLogEntry[] {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM request_logs
    ORDER BY timestamp DESC
    LIMIT ?
  `);

  const rows = stmt.all(limit) as any[];
  return rows.map(parseRequestLogRow);
}

// Get logs by session
export function getRequestLogsBySession(sessionId: string): RequestLogEntry[] {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM request_logs
    WHERE session_id = ?
    ORDER BY timestamp DESC
  `);

  const rows = stmt.all(sessionId) as any[];
  return rows.map(parseRequestLogRow);
}

// Get logs by tool
export function getRequestLogsByTool(tool: string, limit: number = 100): RequestLogEntry[] {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT * FROM request_logs
    WHERE tool = ?
    ORDER BY timestamp DESC
    LIMIT ?
  `);

  const rows = stmt.all(tool, limit) as any[];
  return rows.map(parseRequestLogRow);
}

// Get a specific log by ID
export function getRequestLogById(id: number): RequestLogEntry | null {
  const db = getDatabase();

  const stmt = db.prepare("SELECT * FROM request_logs WHERE id = ?");
  const row = stmt.get(id) as any;

  return row ? parseRequestLogRow(row) : null;
}

// Clear all logs (for current session)
export function clearSessionLogs(sessionId: string): void {
  const db = getDatabase();
  db.prepare("DELETE FROM request_logs WHERE session_id = ?").run(sessionId);
}

// Helper to parse JSON fields
function parseRequestLogRow(row: any): RequestLogEntry {
  return {
    id: row.id,
    timestamp: row.timestamp,
    sessionId: row.session_id,
    clientSessionId: row.client_session_id,
    tool: row.tool,
    userAgent: row.user_agent,
    providerName: row.profile_name,
    model: row.model,
    providerType: row.provider_type,
    requestUrl: row.request_url,
    latencyMs: row.latency_ms,
    success: row.success === 1,
    stream: row.stream === 1,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    errorMessage: row.error_message,
    originalRequest: JSON.parse(row.original_request || "{}"),
    translatedRequest: row.translated_request ? JSON.parse(row.translated_request) : null,
    originalResponse: row.original_response ? JSON.parse(row.original_response) : null,
    translatedResponse: row.translated_response ? JSON.parse(row.translated_response) : null,
    streamInput: row.stream_input,
    streamOutput: row.stream_output,
    requestHeaders: JSON.parse(row.request_headers || "{}"),
    clientHeaders: JSON.parse(row.client_headers || "{}"),
    responseHeaders: row.response_headers ? JSON.parse(row.response_headers) : null,
  };
}

// Get total request count
export function getTotalRequestCount(): number {
  const db = getDatabase();
  const result = db.prepare("SELECT COUNT(*) as count FROM request_logs").get() as { count: number };
  return result.count;
}

// Get today's request count
export function getTodayRequestCount(): number {
  const db = getDatabase();
  const today = new Date().toISOString().split("T")[0];
  const result = db.prepare("SELECT request_count FROM daily_stats WHERE date = ?").get(today) as { request_count: number } | undefined;
  return result?.request_count || 0;
}

// Get provider stats (request counts per provider from request_logs - only successful requests)
export function getProviderStats(): Map<string, { requestCount: number; models: Map<string, number>; avgLatencyMs: number }> {
  const db = getDatabase();

  const stmt = db.prepare(`
    SELECT profile_name, model, COUNT(*) as count, AVG(latency_ms) as avg_latency
    FROM request_logs
    WHERE success = 1
    GROUP BY profile_name, model
    ORDER BY profile_name, count DESC
  `);

  const rows = stmt.all() as { profile_name: string; model: string; count: number; avg_latency: number }[];

  const result = new Map<string, { requestCount: number; models: Map<string, number>; avgLatencyMs: number }>();

  for (const row of rows) {
    const providerName = row.profile_name.toUpperCase();
    if (!result.has(providerName)) {
      result.set(providerName, { requestCount: 0, models: new Map(), avgLatencyMs: 0 });
    }
    const stats = result.get(providerName)!;
    stats.requestCount += row.count;
    stats.models.set(row.model, row.count);
    stats.avgLatencyMs = row.avg_latency;
  }

  return result;
}