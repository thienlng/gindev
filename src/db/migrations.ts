// Migration utilities - import existing JSON audit files to SQLite
import * as fs from "fs";
import * as path from "path";
import { homedir } from "os";
import { getDatabase } from "./index";
import { insertRequestLog } from "./queries";
import { updateTimeBucket, updateDailyStats } from "./aggregations";
import type { NewRequestLog } from "./schema";

const OLD_AUDIT_DIR = path.join(homedir(), ".gindev", "audit");

// Add missing columns to existing database
function addMissingColumns(): void {
  const db = getDatabase();

  // Check if response_headers column exists
  const tableInfo = db.prepare("PRAGMA table_info(request_logs)").all() as { name: string }[];
  const hasResponseHeaders = tableInfo.some(col => col.name === "response_headers");

  if (!hasResponseHeaders) {
    console.log("Adding response_headers column to request_logs...");
    db.exec("ALTER TABLE request_logs ADD COLUMN response_headers TEXT");
  }
}

export async function migrateFromJsonFiles(): Promise<void> {
  // Skip if old directory doesn't exist
  if (!fs.existsSync(OLD_AUDIT_DIR)) {
    console.log("No existing audit files to migrate");
    return;
  }

  console.log("Migrating audit files to SQLite...");

  const db = getDatabase();

  // Check if database already has data
  const countResult = db.prepare("SELECT COUNT(*) as count FROM request_logs").get() as { count: number };
  if (countResult.count > 0) {
    console.log("Database already has data, skipping migration");
    return;
  }

  // Read all JSON files
  const tools = fs.readdirSync(OLD_AUDIT_DIR);
  let totalMigrated = 0;

  for (const tool of tools) {
    const toolDir = path.join(OLD_AUDIT_DIR, tool);
    if (!fs.statSync(toolDir).isDirectory()) continue;

    const sessions = fs.readdirSync(toolDir);
    for (const sessionFile of sessions) {
      if (!sessionFile.endsWith(".json")) continue;

      const filePath = path.join(toolDir, sessionFile);
      try {
        const data = fs.readFileSync(filePath, "utf-8");
        const entries = JSON.parse(data);

        for (const entry of entries) {
          const timestamp = new Date(entry.timestamp).getTime();

          // Insert log entry
          const logEntry: NewRequestLog = {
            timestamp,
            sessionId: entry.session || "unknown",
            clientSessionId: entry.clientSessionId || null,
            tool: entry.tool || tool,
            userAgent: entry.userAgent || null,
            providerName: entry.providerName || entry.profileName || "unknown",
            model: entry.model || "unknown",
            providerType: entry.providerType || "unknown",
            requestUrl: entry.requestUrl || "",
            latencyMs: entry.latencyMs || 0,
            success: entry.success || false,
            stream: !!entry.streamInput,
            inputTokens: 0, // Old format didn't track tokens well
            outputTokens: 0,
            errorMessage: entry.error || null,
            originalRequest: entry.originalRequest || {},
            translatedRequest: entry.translatedRequest || null,
            originalResponse: entry.originalResponse || null,
            translatedResponse: entry.translatedResponse || null,
            streamInput: entry.streamInput || null,
            streamOutput: entry.streamOutput || null,
            requestHeaders: entry.requestHeaders || {},
            clientHeaders: entry.clientHeaders || {},
            responseHeaders: entry.responseHeaders || null,
          };

          insertRequestLog(logEntry);

          // Update aggregations
          updateTimeBucket(timestamp, entry.latencyMs || 0, entry.success || false, 0, 0, !!entry.streamInput);
          updateDailyStats(timestamp, entry.tool || tool, entry.success || false, entry.latencyMs || 0, 0, 0);

          totalMigrated++;
        }
      } catch (e) {
        console.error(`Failed to migrate ${filePath}:`, e);
      }
    }
  }

  console.log(`Migrated ${totalMigrated} log entries to SQLite`);

  // Rename old audit folder to backup
  const backupDir = path.join(homedir(), ".gindev", "audit_backup");
  if (totalMigrated > 0) {
    try {
      fs.renameSync(OLD_AUDIT_DIR, backupDir);
      console.log(`Renamed old audit folder to ${backupDir}`);
    } catch (e) {
      console.log("Could not rename audit folder (may still have files)");
    }
  }
}

// Run migrations on server startup
export async function runMigrations(): Promise<void> {
  // First, add any missing columns to existing database
  addMissingColumns();

  // Then migrate from old JSON files if needed
  await migrateFromJsonFiles();
}