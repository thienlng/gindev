// Bucket aggregation logic - updates time_buckets and daily_stats
import { getDatabase } from "./index";

const BUCKET_SIZE_MS = 5000; // 5 seconds

// Update time bucket after each request (efficient upsert)
export function updateTimeBucket(
  timestamp: number,
  latencyMs: number,
  success: boolean,
  inputTokens: number,
  outputTokens: number,
  stream: boolean
): void {
  const db = getDatabase();

  // Calculate bucket start (round down to 5-second boundary)
  const bucketStart = Math.floor(timestamp / BUCKET_SIZE_MS) * BUCKET_SIZE_MS;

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
    success ? 1 : 0,
    success ? 0 : 1,
    latencyMs,
    inputTokens,
    outputTokens,
    stream ? 1 : 0
  );
}

// Update daily stats after each request
export function updateDailyStats(
  timestamp: number,
  tool: string,
  success: boolean,
  latencyMs: number,
  inputTokens: number,
  outputTokens: number
): void {
  const db = getDatabase();

  const date = new Date(timestamp).toISOString().split("T")[0];

  // Get current tool breakdown
  const existingStmt = db.prepare("SELECT tool_breakdown FROM daily_stats WHERE date = ?");
  const existing = existingStmt.get(date) as { tool_breakdown: string } | undefined;

  let toolBreakdown: Record<string, number> = {};
  if (existing?.tool_breakdown) {
    toolBreakdown = JSON.parse(existing.tool_breakdown);
  }
  toolBreakdown[tool] = (toolBreakdown[tool] || 0) + 1;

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
    success ? 1 : 0,
    success ? 0 : 1,
    latencyMs,
    inputTokens,
    outputTokens,
    JSON.stringify(toolBreakdown)
  );
}

// Record a complete request with all aggregations
export function recordRequest(
  timestamp: number,
  tool: string,
  providerName: string,
  model: string,
  latencyMs: number,
  success: boolean,
  stream: boolean,
  inputTokens: number,
  outputTokens: number
): void {
  // Update time bucket
  updateTimeBucket(timestamp, latencyMs, success, inputTokens, outputTokens, stream);

  // Update daily stats
  updateDailyStats(timestamp, tool, success, latencyMs, inputTokens, outputTokens);
}