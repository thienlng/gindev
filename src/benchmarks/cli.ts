#!/usr/bin/env node
/**
 * CLI tool to run performance benchmarks
 */

import { runBenchmarks_cli, DEFAULT_CONFIGS } from './index';
import type { BenchmarkConfig } from './index';

const args = process.argv.slice(2);

// Parse CLI arguments
const configOverride: Partial<BenchmarkConfig> = {};

for (const arg of args) {
  if (arg.startsWith('--url=')) {
    configOverride.url = arg.split('=')[1];
  } else if (arg.startsWith('--iterations=')) {
    configOverride.iterations = parseInt(arg.split('=')[1], 10);
  } else if (arg.startsWith('--model=')) {
    configOverride.body = { ...DEFAULT_CONFIGS.simpleRequest.body, model: arg.split('=')[1] };
  } else if (arg === '--help') {
    console.log(`
Usage: npx tsx src/benchmarks/cli.ts [options]

Options:
  --url=<url>         Override target URL (default: http://localhost:2712/anthropic/v1/messages)
  --iterations=<n>    Number of iterations per benchmark (default: 10)
  --model=<name>      Override model name
  --help              Show this help

Examples:
  npx tsx src/benchmarks/cli.ts
  npx tsx src/benchmarks/cli.ts --url=http://localhost:3000/v1/messages --iterations=20
`);
    process.exit(0);
  }
}

runBenchmarks_cli(configOverride).catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});