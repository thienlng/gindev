// Database connection and initialization
import Database from "better-sqlite3";
import * as path from "path";
import * as fs from "fs";
import { homedir } from "os";

export const LOGS_DIR = path.join(homedir(), ".gindev", "logs");
export const DB_PATH = path.join(LOGS_DIR, "gindev.db");

// Current session ID (generated on server start)
export const SESSION_ID = `session_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

let db: Database.Database | null = null;

const SCHEMA_SQL = `
-- Request logs (replaces JSON audit files)
CREATE TABLE IF NOT EXISTS request_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp INTEGER NOT NULL,
  session_id TEXT NOT NULL,
  client_session_id TEXT,
  tool TEXT NOT NULL,
  user_agent TEXT,
  profile_name TEXT NOT NULL,
  model TEXT NOT NULL,
  provider_type TEXT NOT NULL,
  request_url TEXT,
  latency_ms INTEGER NOT NULL,
  success INTEGER NOT NULL DEFAULT 1,
  stream INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  error_message TEXT,
  original_request TEXT,
  translated_request TEXT,
  original_response TEXT,
  translated_response TEXT,
  stream_input TEXT,
  stream_output TEXT,
  request_headers TEXT,
  client_headers TEXT,
  response_headers TEXT
);

CREATE INDEX IF NOT EXISTS idx_request_logs_timestamp ON request_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_request_logs_tool ON request_logs(tool);
CREATE INDEX IF NOT EXISTS idx_request_logs_session ON request_logs(session_id);

-- 5-second buckets (for request volume graph)
CREATE TABLE IF NOT EXISTS time_buckets (
  bucket_start INTEGER PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  avg_latency_ms INTEGER NOT NULL DEFAULT 0,
  total_input_tokens INTEGER NOT NULL DEFAULT 0,
  total_output_tokens INTEGER NOT NULL DEFAULT 0,
  streaming_count INTEGER NOT NULL DEFAULT 0
);

-- Daily stats (for contribution graph)
CREATE TABLE IF NOT EXISTS daily_stats (
  date TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  avg_latency_ms INTEGER NOT NULL DEFAULT 0,
  total_input_tokens INTEGER NOT NULL DEFAULT 0,
  total_output_tokens INTEGER NOT NULL DEFAULT 0,
  tool_breakdown TEXT
);

CREATE INDEX IF NOT EXISTS idx_daily_stats_date ON daily_stats(date DESC);
`;

export function getDatabase(): Database.Database {
  if (!db) {
    // Ensure directory exists
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }

    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("synchronous = NORMAL");
    db.pragma("cache_size = 10000");

    initializeSchema(db);
  }
  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}

function initializeSchema(db: Database.Database): void {
  db.exec(SCHEMA_SQL);
}

// Cleanup old data
export function cleanupOldData(): void {
  const database = getDatabase();

  // Clean time buckets older than 24 hours
  const timeCutoff = Date.now() - 24 * 60 * 60 * 1000;
  database.prepare("DELETE FROM time_buckets WHERE bucket_start < ?").run(timeCutoff);

  // Clean request logs older than 30 days
  const logCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  database.prepare("DELETE FROM request_logs WHERE timestamp < ?").run(logCutoff);

  // Clean daily stats older than 90 days
  const dateCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
    .toISOString().split("T")[0];
  database.prepare("DELETE FROM daily_stats WHERE date < ?").run(dateCutoff);
}

// Re-export from migrations.ts
export { runMigrations } from "./migrations";

// Re-export from async-logger.ts
export { startAsyncLogger, stopAsyncLogger } from "./async-logger";