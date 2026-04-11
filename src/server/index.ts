import { Hono } from "hono";
import { cors } from "hono/cors";
import anthropicRoutes from "./routes/anthropic";
import openaiRoutes from "./routes/openai";
import { loadConfig, getActiveProfile } from "../config/index";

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
      models: profile.models,
    } : null,
  });
});

// Mount route handlers
app.route("/v1/anthropic", anthropicRoutes);
app.route("/v1/openai", openaiRoutes);

// Legacy aliases for convenience
app.route("/v1/messages", anthropicRoutes);
app.route("/v1/chat/completions", openaiRoutes);

export default app;

// Start server function
export async function startServer(port?: number): Promise<void> {
  const config = await loadConfig();
  const actualPort = port || config.port;

  console.log(`\nGINDEV Proxy Server starting...`);
  console.log(`Port: ${actualPort}`);

  const profile = await getActiveProfile();
  if (profile) {
    console.log(`Active Profile: ${profile.name}`);
    console.log(`Provider Type: ${profile.type}`);
    console.log(`Base URL: ${profile.baseUrl}`);
  } else {
    console.log(`Warning: No active profile configured`);
    console.log(`Run 'gindev provider use <name>' to set one`);
  }

  console.log(`\nEndpoints:`);
  console.log(`  - http://localhost:${actualPort}/v1/anthropic/messages`);
  console.log(`  - http://localhost:${actualPort}/v1/openai/chat/completions`);
  console.log(`\nReady to proxy requests!\n`);

  // Note: Hono requires a separate adapter for Node.js
  // For development, we'll use the serve-static middleware approach
  // For production, we'll use @hono/node-server

  const { serve } = await import("@hono/node-server");
  serve({ fetch: app.fetch, port: actualPort });
}