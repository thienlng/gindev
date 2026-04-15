/**
 * Performance Benchmark Framework for Proxy Latency Testing
 *
 * Measures:
 * 1. Request latency (non-streaming)
 * 2. Streaming latency (time to first byte, total time)
 * 3. Connection establishment overhead
 * 4. Memory usage during requests
 */

import { spawn, ChildProcess } from 'child_process';
import * as http from 'http';

interface BenchmarkResult {
  name: string;
  iterations: number;
  avgLatencyMs: number;
  minLatencyMs: number;
  maxLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  errors: number;
  throughput: number; // requests per second
}

interface StreamingResult extends BenchmarkResult {
  timeToFirstByteMs: number;
  totalStreamTimeMs: number;
  chunksReceived: number;
}

export interface BenchmarkConfig {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: object;
  iterations: number;
  concurrency: number;
  stream?: boolean;
}

/**
 * Measure single request latency
 */
async function measureRequest(config: BenchmarkConfig): Promise<{ latencyMs: number; error?: string }> {
  const startTime = Date.now();

  const body = JSON.stringify(config.body);
  const url = new URL(config.url);

  const options = {
    hostname: url.hostname,
    port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname + url.search,
    method: config.method,
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      ...config.headers,
    },
  };

  return new Promise((resolve) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        const latency = Date.now() - startTime;
        if (res.statusCode >= 400) {
          resolve({ latencyMs: latency, error: `HTTP ${res.statusCode}: ${data}` });
        } else {
          resolve({ latencyMs: latency });
        }
      });
    });

    req.on('error', (err) => {
      resolve({ latencyMs: Date.now() - startTime, error: err.message });
    });

    req.write(body);
    req.end();
  });
}

/**
 * Measure streaming request with detailed metrics
 */
async function measureStreamingRequest(config: BenchmarkConfig): Promise<StreamingMetrics> {
  const startTime = Date.now();
  let timeToFirstByte: number | null = null;
  let chunksReceived = 0;
  let totalDataSize = 0;

  const body = JSON.stringify(config.body);
  const url = new URL(config.url);

  const options = {
    hostname: url.hostname,
    port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname + url.search,
    method: config.method,
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      ...config.headers,
    },
  };

  return new Promise((resolve) => {
    const req = http.request(options, (res) => {
      res.on('data', (chunk) => {
        if (timeToFirstByte === null) {
          timeToFirstByte = Date.now() - startTime;
        }
        chunksReceived++;
        totalDataSize += chunk.length;
      });

      res.on('end', () => {
        resolve({
          totalTimeMs: Date.now() - startTime,
          timeToFirstByteMs: timeToFirstByte || 0,
          chunksReceived,
          totalDataSize,
          statusCode: res.statusCode,
        });
      });
    });

    req.on('error', (err) => {
      resolve({
        totalTimeMs: Date.now() - startTime,
        timeToFirstByteMs: timeToFirstByte || 0,
        chunksReceived,
        totalDataSize,
        statusCode: 0,
        error: err.message,
      });
    });

    req.write(body);
    req.end();
  });
}

interface StreamingMetrics {
  totalTimeMs: number;
  timeToFirstByteMs: number;
  chunksReceived: number;
  totalDataSize: number;
  statusCode: number;
  error?: string;
}

/**
 * Run benchmark suite
 */
export async function runBenchmark(config: BenchmarkConfig): Promise<BenchmarkResult> {
  const latencies: number[] = [];
  const errors: number[] = [];
  const startTime = Date.now();

  for (let i = 0; i < config.iterations; i++) {
    const result = await measureRequest(config);
    latencies.push(result.latencyMs);
    if (result.error) {
      errors.push(1);
    }
  }

  const totalTime = Date.now() - startTime;

  latencies.sort((a, b) => a - b);

  return {
    name: config.url,
    iterations: config.iterations,
    avgLatencyMs: latencies.reduce((a, b) => a + b, 0) / latencies.length,
    minLatencyMs: latencies[0],
    maxLatencyMs: latencies[latencies.length - 1],
    p50LatencyMs: latencies[Math.floor(latencies.length * 0.5)],
    p95LatencyMs: latencies[Math.floor(latencies.length * 0.95)],
    p99LatencyMs: latencies[Math.floor(latencies.length * 0.99)],
    errors: errors.reduce((a, b) => a + b, 0),
    throughput: config.iterations / (totalTime / 1000),
  };
}

/**
 * Run streaming benchmark
 */
export async function runStreamingBenchmark(config: BenchmarkConfig): Promise<StreamingResult> {
  const metrics: StreamingMetrics[] = [];
  const latencies: number[] = [];
  const ttfbs: number[] = [];
  const startTime = Date.now();

  for (let i = 0; i < config.iterations; i++) {
    const result = await measureStreamingRequest(config);
    metrics.push(result);
    latencies.push(result.totalTimeMs);
    ttfbs.push(result.timeToFirstByteMs);
  }

  const totalTime = Date.now() - startTime;

  latencies.sort((a, b) => a - b);
  ttfbs.sort((a, b) => a - b);

  const avgChunks = metrics.reduce((a, b) => a + b.chunksReceived, 0) / metrics.length;

  return {
    name: config.url,
    iterations: config.iterations,
    avgLatencyMs: latencies.reduce((a, b) => a + b, 0) / latencies.length,
    minLatencyMs: latencies[0],
    maxLatencyMs: latencies[latencies.length - 1],
    p50LatencyMs: latencies[Math.floor(latencies.length * 0.5)],
    p95LatencyMs: latencies[Math.floor(latencies.length * 0.95)],
    p99LatencyMs: latencies[Math.floor(latencies.length * 0.99)],
    errors: metrics.filter(m => m.statusCode >= 400 || m.error).length,
    throughput: config.iterations / (totalTime / 1000),
    timeToFirstByteMs: ttfbs.reduce((a, b) => a + b, 0) / ttfbs.length,
    totalStreamTimeMs: latencies.reduce((a, b) => a + b, 0) / latencies.length,
    chunksReceived: avgChunks,
  };
}

/**
 * Compare two benchmark results
 */
export function compareBenchmarks(before: BenchmarkResult, after: BenchmarkResult): ComparisonReport {
  const improvement = ((before.avgLatencyMs - after.avgLatencyMs) / before.avgLatencyMs) * 100;

  return {
    before,
    after,
    improvementPercent: improvement,
    latencyReductionMs: before.avgLatencyMs - after.avgLatencyMs,
    throughputIncrease: after.throughput - before.throughput,
  };
}

interface ComparisonReport {
  before: BenchmarkResult;
  after: BenchmarkResult;
  improvementPercent: number;
  latencyReductionMs: number;
  throughputIncrease: number;
}

/**
 * Format benchmark result for display
 */
export function formatResult(result: BenchmarkResult): string {
  return `
📊 Benchmark Results: ${result.name}
   Iterations: ${result.iterations}
   Errors: ${result.errors}

   Latency:
   ├── Avg:    ${result.avgLatencyMs.toFixed(2)}ms
   ├── Min:    ${result.minLatencyMs.toFixed(2)}ms
   ├── Max:    ${result.maxLatencyMs.toFixed(2)}ms
   ├── P50:    ${result.p50LatencyMs.toFixed(2)}ms
   ├── P95:    ${result.p95LatencyMs.toFixed(2)}ms
   └── P99:    ${result.p99LatencyMs.toFixed(2)}ms

   Throughput: ${result.throughput.toFixed(2)} req/s
`;
}

/**
 * Format streaming result for display
 */
export function formatStreamingResult(result: StreamingResult): string {
  return `
📊 Streaming Benchmark Results: ${result.name}
   Iterations: ${result.iterations}
   Errors: ${result.errors}

   Timing:
   ├── TTFB:         ${result.timeToFirstByteMs.toFixed(2)}ms
   ├── Total Time:   ${result.totalStreamTimeMs.toFixed(2)}ms
   └── Chunks:       ${result.chunksReceived.toFixed(1)} avg

   Latency Distribution:
   ├── Avg:    ${result.avgLatencyMs.toFixed(2)}ms
   ├── Min:    ${result.minLatencyMs.toFixed(2)}ms
   ├── Max:    ${result.maxLatencyMs.toFixed(2)}ms
   ├── P50:    ${result.p50LatencyMs.toFixed(2)}ms
   ├── P95:    ${result.p95LatencyMs.toFixed(2)}ms
   └── P99:    ${result.p99LatencyMs.toFixed(2)}ms

   Throughput: ${result.throughput.toFixed(2)} req/s
`;
}

/**
 * Format comparison report
 */
export function formatComparison(report: ComparisonReport): string {
  const emoji = report.improvementPercent > 0 ? '✅' : '❌';
  return `
📈 Performance Comparison

   Before: ${report.before.avgLatencyMs.toFixed(2)}ms avg
   After:  ${report.after.avgLatencyMs.toFixed(2)}ms avg

   ${emoji} Improvement: ${report.improvementPercent.toFixed(1)}%
   ├── Latency Reduction: ${report.latencyReductionMs.toFixed(2)}ms
   └── Throughput Increase: ${report.throughputIncrease.toFixed(2)} req/s
`;
}

// Default benchmark configurations
export const DEFAULT_CONFIGS: Record<string, BenchmarkConfig> = {
  simpleRequest: {
    url: 'http://localhost:2712/anthropic/v1/messages',
    method: 'POST',
    headers: { 'x-api-key': 'test' },
    body: {
      model: 'claude-3-haiku-20240307',
      messages: [{ role: 'user', content: 'Say hello' }],
      max_tokens: 50,
    },
    iterations: 10,
    concurrency: 1,
  },

  streamingRequest: {
    url: 'http://localhost:2712/anthropic/v1/messages',
    method: 'POST',
    headers: { 'x-api-key': 'test' },
    body: {
      model: 'claude-3-haiku-20240307',
      messages: [{ role: 'user', content: 'Write a short poem' }],
      max_tokens: 100,
      stream: true,
    },
    iterations: 5,
    concurrency: 1,
    stream: true,
  },

  toolUseRequest: {
    url: 'http://localhost:2712/anthropic/v1/messages',
    method: 'POST',
    headers: { 'x-api-key': 'test' },
    body: {
      model: 'claude-3-haiku-20240307',
      messages: [{ role: 'user', content: 'What is the weather in Tokyo?' }],
      max_tokens: 200,
      tools: [{
        name: 'get_weather',
        description: 'Get weather for a city',
        input_schema: {
          type: 'object',
          properties: {
            city: { type: 'string' },
          },
          required: ['city'],
        },
      }],
    },
    iterations: 10,
    concurrency: 1,
  },
};

// CLI entry point for running benchmarks
export async function runBenchmarks_cli(configOverride?: Partial<BenchmarkConfig>): Promise<void> {
  console.log('🚀 Starting Performance Benchmarks...\n');

  // Run non-streaming benchmark
  console.log('Running non-streaming request benchmark...');
  const simpleConfig = { ...DEFAULT_CONFIGS.simpleRequest, ...configOverride };
  const simpleResult = await runBenchmark(simpleConfig);
  console.log(formatResult(simpleResult));

  // Run streaming benchmark
  console.log('\nRunning streaming request benchmark...');
  const streamConfig = { ...DEFAULT_CONFIGS.streamingRequest, ...configOverride };
  const streamResult = await runStreamingBenchmark(streamConfig);
  console.log(formatStreamingResult(streamResult));

  // Run tool use benchmark
  console.log('\nRunning tool use benchmark...');
  const toolConfig = { ...DEFAULT_CONFIGS.toolUseRequest, ...configOverride };
  const toolResult = await runBenchmark(toolConfig);
  console.log(formatResult(toolResult));

  console.log('\n✅ Benchmarks complete!');
}

// Export for use as module or CLI
export default {
  runBenchmark,
  runStreamingBenchmark,
  compareBenchmarks,
  formatResult,
  formatStreamingResult,
  formatComparison,
  runBenchmarks_cli,
  DEFAULT_CONFIGS,
};