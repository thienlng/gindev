/**
 * HTTP Client with Connection Pooling and Caching
 *
 * Performance optimizations (per ARCHITECTURE.md Section 5):
 * 1. Undici global agent - explicit connection pooling settings
 * 2. Provider caching - avoids filesystem reads per request
 * 3. Request metrics - collects latency data for dashboard
 */

import { ProviderConfig } from "../config/schema";
import { getActiveProvider, getProvider } from "../config/index";

// Import undici for explicit connection pooling
// Note: Node.js 18+ has undici built-in for fetch()
import { Agent, setGlobalDispatcher } from 'undici';

// Configure global connection pool per ARCHITECTURE.md Section 5.1
const globalAgent = new Agent({
  keepAliveTimeout: 30000,      // 30s keep-alive (reuse TLS sessions)
  keepAliveMaxTimeout: 60000,   // Max 60s
  connections: 10,              // Max concurrent connections per origin
});

// Set as global dispatcher - all fetch() calls now use pooled connections
setGlobalDispatcher(globalAgent);

// Provider cache - refresh every 5 minutes or on explicit invalidation
let cachedProvider: ProviderConfig | null = null;
let cachedProviderName: string | null = null;
let providerCacheTimestamp: number = 0;
const PROVIDER_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// Request metrics for usage tracking
interface RequestMetrics {
  providerName: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  timestamp: number;
  success: boolean;
  stream: boolean;
}

const metricsBuffer: RequestMetrics[] = [];
const MAX_METRICS_BUFFER = 1000; // Keep last 1000 requests in memory

/**
 * Get cached provider - avoids filesystem read on every request
 */
export async function getCachedProvider(): Promise<ProviderConfig | null> {
  const now = Date.now();

  // Check if cache is still valid
  if (cachedProvider && (now - providerCacheTimestamp) < PROVIDER_CACHE_TTL_MS) {
    return cachedProvider;
  }

  // Cache expired or not set - fetch fresh
  const provider = await getActiveProvider();
  if (provider) {
    cachedProvider = provider;
    cachedProviderName = provider.name;
    providerCacheTimestamp = now;
  }

  return provider;
}

/**
 * Invalidate provider cache - call when provider is updated/deleted
 */
export function invalidateProviderCache(): void {
  cachedProvider = null;
  cachedProviderName = null;
  providerCacheTimestamp = 0;
}

/**
 * Record request metrics
 */
export function recordMetrics(metrics: RequestMetrics): void {
  metricsBuffer.push(metrics);

  // Keep buffer bounded
  if (metricsBuffer.length > MAX_METRICS_BUFFER) {
    metricsBuffer.shift();
  }
}

/**
 * Get accumulated metrics - for usage dashboard
 */
export function getMetrics(): RequestMetrics[] {
  return [...metricsBuffer];
}

/**
 * Clear metrics buffer
 */
export function clearMetrics(): void {
  metricsBuffer.length = 0;
}

/**
 * Optimized HTTP request with connection pooling
 *
 * Node.js native fetch (undici) has built-in connection pooling.
 * This wrapper adds:
 * - Consistent timeout handling
 * - Metrics collection
 * - Error handling patterns
 */
export async function pooledFetch(
  url: string,
  options: {
    method: string;
    headers: Record<string, string>;
    body: string;
    timeout?: number;
  },
  metadata?: {
    providerName?: string;
    model?: string;
    stream?: boolean;
  }
): Promise<Response> {
  const startTime = Date.now();
  const timeout = options.timeout || 120000; // 2 minute default timeout

  try {
    // Create abort controller for timeout
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), timeout);

    const response = await fetch(url, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      signal: abortController.signal,
      // Node.js fetch uses undici which has connection pooling built-in
      // Connection reuse happens automatically for same-host requests
    });

    clearTimeout(timeoutId);

    // Record successful metrics
    if (metadata) {
      recordMetrics({
        providerName: metadata.providerName || 'unknown',
        model: metadata.model || 'unknown',
        inputTokens: 0, // Will be updated by caller if available
        outputTokens: 0,
        latencyMs: Date.now() - startTime,
        timestamp: startTime,
        success: response.ok,
        stream: metadata.stream || false,
      });
    }

    return response;
  } catch (error) {
    // Record failed metrics
    if (metadata) {
      recordMetrics({
        providerName: metadata.providerName || 'unknown',
        model: metadata.model || 'unknown',
        inputTokens: 0,
        outputTokens: 0,
        latencyMs: Date.now() - startTime,
        timestamp: startTime,
        success: false,
        stream: metadata.stream || false,
      });
    }

    throw error;
  }
}

/**
 * Fetch with streaming response handling
 * Optimized for SSE streaming - collects TTFB metrics
 */
export async function pooledStreamingFetch(
  url: string,
  options: {
    method: string;
    headers: Record<string, string>;
    body: string;
  },
  metadata?: {
    providerName?: string;
    model?: string;
  }
): Promise<{ response: Response; timeToFirstByteMs: number }> {
  const startTime = Date.now();
  let ttfb = 0;

  const response = await fetch(url, {
    method: options.method,
    headers: options.headers,
    body: options.body,
  });

  // Mark TTFB when we get response headers
  ttfb = Date.now() - startTime;

  // Record initial metrics
  if (metadata) {
    recordMetrics({
      providerName: metadata.providerName || 'unknown',
      model: metadata.model || 'unknown',
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: ttfb, // For streaming, this represents TTFB initially
      timestamp: startTime,
      success: response.ok,
      stream: true,
    });
  }

  return { response, timeToFirstByteMs: ttfb };
}

/**
 * Update metrics with token counts (called after response is processed)
 */
export function updateTokenCounts(
  providerName: string,
  inputTokens: number,
  outputTokens: number
): void {
  // Find the most recent metric for this provider and update
  const recentMetric = metricsBuffer.find(
    m => m.providerName === providerName && m.inputTokens === 0
  );

  if (recentMetric) {
    recentMetric.inputTokens = inputTokens;
    recentMetric.outputTokens = outputTokens;
  }
}

// Export agent for reference/debugging
export { globalAgent };

// Legacy aliases for backward compatibility
export { getCachedProvider as getCachedProfile };
export { invalidateProviderCache as invalidateProfileCache };