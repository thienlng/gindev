/**
 * Metrics API Endpoint for Usage Dashboard
 *
 * Provides request metrics collected by the HTTP client module:
 * - Request counts per provider
 * - Latency statistics
 * - Error rates
 * - Streaming vs non-streaming breakdown
 */

import { Hono } from "hono";
import { getMetrics, clearMetrics } from "../../http-client/index";

const app = new Hono();

// Get all metrics
app.get("/", async (c) => {
  const metrics = getMetrics();

  // Aggregate by provider
  const providerStats: Record<string, {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    avgLatencyMs: number;
    minLatencyMs: number;
    maxLatencyMs: number;
    streamingRequests: number;
    nonStreamingRequests: number;
    modelsUsed: string[];
  }> = {};

  for (const m of metrics) {
    if (!providerStats[m.providerName]) {
      providerStats[m.providerName] = {
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        avgLatencyMs: 0,
        minLatencyMs: Infinity,
        maxLatencyMs: 0,
        streamingRequests: 0,
        nonStreamingRequests: 0,
        modelsUsed: [],
      };
    }

    const stats = providerStats[m.providerName];
    stats.totalRequests++;
    if (m.success) stats.successfulRequests++;
    else stats.failedRequests++;
    stats.avgLatencyMs += m.latencyMs;
    stats.minLatencyMs = Math.min(stats.minLatencyMs, m.latencyMs);
    stats.maxLatencyMs = Math.max(stats.maxLatencyMs, m.latencyMs);
    if (m.stream) stats.streamingRequests++;
    else stats.nonStreamingRequests++;
    if (!stats.modelsUsed.includes(m.model)) {
      stats.modelsUsed.push(m.model);
    }
  }

  // Calculate averages
  for (const provider of Object.keys(providerStats)) {
    const stats = providerStats[provider];
    if (stats.totalRequests > 0) {
      stats.avgLatencyMs = stats.avgLatencyMs / stats.totalRequests;
    }
  }

  return c.json({
    totalRequests: metrics.length,
    providers: providerStats,
    recentRequests: metrics.slice(-50), // Last 50 requests
  });
});

// Get recent requests
app.get("/recent", async (c) => {
  const limit = parseInt(c.req.query("limit") || "100");
  const metrics = getMetrics();
  return c.json(metrics.slice(-limit));
});

// Clear metrics (for testing)
app.post("/clear", async (c) => {
  clearMetrics();
  return c.json({ message: "Metrics cleared" });
});

// Get latency statistics
app.get("/latency", async (c) => {
  const metrics = getMetrics();

  if (metrics.length === 0) {
    return c.json({
      avg: 0,
      min: 0,
      max: 0,
      p50: 0,
      p95: 0,
      p99: 0,
    });
  }

  const latencies = metrics.map(m => m.latencyMs).sort((a, b) => a - b);

  return c.json({
    avg: latencies.reduce((a, b) => a + b, 0) / latencies.length,
    min: latencies[0],
    max: latencies[latencies.length - 1],
    p50: latencies[Math.floor(latencies.length * 0.5)],
    p95: latencies[Math.floor(latencies.length * 0.95)],
    p99: latencies[Math.floor(latencies.length * 0.99)],
    samples: latencies.length,
  });
});

// Get error rate
app.get("/errors", async (c) => {
  const metrics = getMetrics();

  const total = metrics.length;
  const errors = metrics.filter(m => !m.success).length;

  return c.json({
    total,
    errors,
    errorRate: total > 0 ? (errors / total) * 100 : 0,
    recentErrors: metrics.filter(m => !m.success).slice(-10),
  });
});

export default app;