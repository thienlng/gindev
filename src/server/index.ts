import { Hono } from "hono";
import { cors } from "hono/cors";
import anthropicRoutes from "./routes/anthropic";
import openaiRoutes from "./routes/openai";
import uiRoutes from "./routes/ui";
import { loadConfig, getActiveProfile, initGindev } from "../config/index";

const app = new Hono();

// Enable CORS
app.use("*", cors());

// Health check
app.get("/", (c) => {
  return c.json({
    name: "gindev",
    version: "1.0.0",
    status: "running",
  });
});

// Health check
app.get("/health", (c) => {
  return c.json({ status: "ok" });
});

// Status endpoint - shows active profile
app.get("/status", async (c) => {
  const config = await loadConfig();
  const profile = await getActiveProfile();

  return c.json({
    port: config.port,
    activeProfile: config.activeProfile,
    profile: profile ? {
      name: profile.name,
      type: profile.type,
      baseUrl: profile.baseUrl,
    } : null,
  });
});

// Mount route handlers
app.route("/ui", uiRoutes);
app.route("/anthropic/v1", anthropicRoutes);
app.route("/openai/v1", openaiRoutes);

// Legacy aliases for convenience (v1 at root)
app.route("/v1/messages", anthropicRoutes);
app.route("/v1/chat/completions", openaiRoutes);

export default app;

// Start server function
export async function startServer(port?: number): Promise<void> {
  // Initialize on startup
  await initGindev();

  const config = await loadConfig();
  const actualPort = port || config.port;

  console.log(`\nGINDEV Proxy Server starting...`);
  console.log(`Port: ${actualPort}`);
  console.log(`Web UI: http://localhost:${actualPort}/ui`);

  const profile = await getActiveProfile();
  if (profile) {
    console.log(`Active Profile: ${profile.name}`);
    console.log(`Provider Type: ${profile.type}`);
    console.log(`Base URL: ${profile.baseUrl}`);
  } else {
    console.log(`No active profile - configure via Web UI`);
  }

  console.log(`\nEndpoints:`);
  console.log(`  - http://localhost:${actualPort}/anthropic/v1/messages`);
  console.log(`  - http://localhost:${actualPort}/openai/v1/chat/completions`);
  console.log(`\nReady! Press Ctrl+C to stop.\n`);

  const { serve } = await import("@hono/node-server");
  const server = serve({ fetch: app.fetch, port: actualPort });

  // Handle shutdown signals
  const shutdown = () => {
    console.log("\nShutting down...");
    server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);  // Ctrl+C
  process.on("SIGTERM", shutdown); // kill command
}