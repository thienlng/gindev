import { Hono } from "hono";
import { cors } from "hono/cors";
import anthropicRoutes from "./routes/anthropic";
import openaiRoutes from "./routes/openai";
import dashboardRoutes from "./routes/dashboard";
import providersRoutes from "./routes/providers";
import testRoutes from "./routes/test";
import apiProvidersRoutes from "./routes/api-providers";
import apiUsageRoutes from "./routes/api-usage";
import apiLogsRoutes from "./routes/api-logs";
import logsRoutes from "./routes/logs";
import metricsRoutes from "./routes/metrics";
import { loadConfig, getActiveProvider, initGindev, GINDEV_DIR } from "../config/index";
import { runMigrations, closeDatabase, cleanupOldData } from "../db/index";
import { startAsyncLogger, stopAsyncLogger } from "../db/async-logger";
import { writeFileSync, unlinkSync, existsSync } from "fs";
import { join } from "path";

const app = new Hono();

// Enable CORS
app.use("*", cors());

// Health check
app.get("/health", (c) => {
  return c.json({ status: "ok" });
});

// Status endpoint - shows active provider
app.get("/status", async (c) => {
  const config = await loadConfig();
  const provider = await getActiveProvider();

  return c.json({
    port: config.port,
    activeProvider: config.activeProvider,
    provider: provider ? {
      name: provider.name,
      type: provider.type,
      baseUrl: provider.baseUrl,
    } : null,
  });
});

// API routes (for frontend data fetching)
app.route("/api/providers", apiProvidersRoutes);
app.route("/api/usage", apiUsageRoutes);
app.route("/api/logs", apiLogsRoutes);
app.route("/metrics", metricsRoutes);

// UI routes (moved to root)
app.route("/", dashboardRoutes);
app.route("/providers", providersRoutes);
app.route("/test", testRoutes);
app.route("/logs", logsRoutes);

// API proxy routes
app.route("/anthropic/v1", anthropicRoutes);
app.route("/openai/v1", openaiRoutes);

// Legacy aliases for convenience (v1 at root)
app.route("/v1/messages", anthropicRoutes);
app.route("/v1/chat/completions", openaiRoutes);

export default app;

// PID file path for tracking the running server
const PID_FILE = join(GINDEV_DIR, "server.pid");

// Start server function
export async function startServer(port?: number): Promise<void> {
  // Initialize on startup
  await initGindev();

  // Run database migrations
  await runMigrations();

  // Cleanup old data on startup
  cleanupOldData();

  // Start async logger (background flush every 100ms)
  startAsyncLogger();

  const config = await loadConfig();
  const actualPort = port || config.port;

  console.log(`\nGINDEV Proxy Server starting...`);
  console.log(`Port: ${actualPort}`);
  console.log(`Web UI: http://localhost:${actualPort}/`);

  const provider = await getActiveProvider();
  if (provider) {
    console.log(`Active Profile: ${provider.name}`);
    console.log(`Provider Type: ${provider.type}`);
    console.log(`Base URL: ${provider.baseUrl}`);
  } else {
    console.log(`No active provider - configure via Web UI`);
  }

  console.log(`\nEndpoints:`);
  console.log(`  - http://localhost:${actualPort}/anthropic/v1/messages`);
  console.log(`  - http://localhost:${actualPort}/openai/v1/chat/completions`);
  console.log(`\nUI Pages:`);
  console.log(`  - http://localhost:${actualPort}/ (Dashboard)`);
  console.log(`  - http://localhost:${actualPort}/providers (Provider Management)`);
  console.log(`  - http://localhost:${actualPort}/test (Test API)`);
  console.log(`  - http://localhost:${actualPort}/logs (Request Logs)`);
  console.log(`\nReady! Press Ctrl+C to stop.\n`);

  const { serve } = await import("@hono/node-server");
  const server = serve({ fetch: app.fetch, port: actualPort });

  // Save PID to file for stop command
  writeFileSync(PID_FILE, process.pid.toString());

  // Cleanup old data periodically (every hour)
  const cleanupInterval = setInterval(cleanupOldData, 3600000);

  // Handle shutdown signals
  const shutdown = async () => {
    console.log("\nShutting down...");
    clearInterval(cleanupInterval);

    // Stop async logger and flush remaining logs
    await stopAsyncLogger();

    server.close();
    closeDatabase();

    // Remove PID file on shutdown
    if (existsSync(PID_FILE)) {
      unlinkSync(PID_FILE);
    }
    process.exit(0);
  };

  process.on("SIGINT", shutdown);  // Ctrl+C
  process.on("SIGTERM", shutdown); // kill command
}