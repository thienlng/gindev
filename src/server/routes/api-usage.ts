import { Hono } from "hono";
import { getMetrics } from "../../http-client/index";
import { getTimeBuckets, get10MinuteBuckets, getTodayRequestCount, getDailyCounts, getTotalRequestCount } from "../../db/queries";

const app = new Hono();

// GET /api/usage - Get all metrics (from http-client memory buffer)
app.get("/", async (c) => {
  const metrics = getMetrics();
  return c.json(metrics);
});

// GET /api/usage/summary - Get aggregated summary from SQLite
app.get("/summary", async (c) => {
  const todayCount = getTodayRequestCount();
  const totalCount = getTotalRequestCount();

  // Get daily stats for more detail
  const dailyStats = getDailyCounts(1);

  if (dailyStats.length === 0) {
    return c.json({
      totalRequests: todayCount,
      allTimeRequests: totalCount,
      totalTokens: { input: 0, output: 0 },
      avgLatencyMs: 0,
      errorRate: 0,
    });
  }

  const today = dailyStats.find(s => s.date === new Date().toISOString().split('T')[0]) || dailyStats[0];

  return c.json({
    totalRequests: today.requestCount,
    allTimeRequests: totalCount,
    totalTokens: {
      input: today.totalInputTokens,
      output: today.totalOutputTokens,
    },
    avgLatencyMs: today.avgLatencyMs,
    errorRate: today.requestCount > 0 ? (today.errorCount / today.requestCount) * 100 : 0,
  });
});

// GET /api/usage/timeseries - Get time-series data
app.get("/timeseries", async (c) => {
  const duration = c.req.query("duration") || "1h";

  if (duration === "24h") {
    // Use 10-minute buckets for 24h view
    const buckets = get10MinuteBuckets(24);
    const data = buckets.map(b => ({
      time: new Date(b.bucketStart).toISOString(),
      requests: b.requestCount,
      successCount: b.successCount,
      errorCount: b.errorCount,
    }));
    return c.json(data);
  }

  // For shorter durations, use 5-second buckets
  const bucketCount = duration === "1h" ? 720 :    // 1 hour = 720 * 5s
                      duration === "30m" ? 360 :   // 30 min
                      duration === "5m" ? 60 :     // 5 min
                      1440;                         // 2 hours default

  const buckets = getTimeBuckets(bucketCount);

  // Reverse to get chronological order (oldest first)
  const data = buckets.reverse().map(b => ({
    time: b.bucketStart && b.bucketStart > 0 ? new Date(b.bucketStart).toISOString() : null,
    requests: b.requestCount,
    successCount: b.successCount,
    errorCount: b.errorCount,
    avgLatencyMs: b.avgLatencyMs,
    tokens: b.totalInputTokens + b.totalOutputTokens,
  }));

  return c.json(data);
});

// GET /api/usage/daily - Get daily stats for contribution graph
app.get("/daily", async (c) => {
  const days = parseInt(c.req.query("days") || "84");

  const stats = getDailyCounts(days);

  return c.json(stats.map(s => ({
    date: s.date,
    requests: s.requestCount,
    successCount: s.successCount,
    errorCount: s.errorCount,
    avgLatencyMs: s.avgLatencyMs,
    tokens: s.totalInputTokens + s.totalOutputTokens,
    toolBreakdown: s.toolBreakdown,
  })));
});

// GET /api/usage/recent - Get recent requests (from http-client memory buffer)
app.get("/recent", async (c) => {
  const limit = parseInt(c.req.query("limit") || "10");
  const metrics = getMetrics();
  return c.json(metrics.slice(-limit));
});

export default app;