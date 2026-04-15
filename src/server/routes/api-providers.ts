import { Hono } from "hono";
import {
  listProviders,
  getProvider,
  saveProvider,
  deleteProvider,
  setActiveProvider,
  loadConfig,
  saveConfig,
} from "../../config/index";
import { ProviderConfig, ProviderType } from "../../config/schema";
import { invalidateProviderCache } from "../../http-client/index";

const app = new Hono();

// Mask API key for display (show first 4 and last 4 chars)
function maskApiKey(key: string): string {
  if (!key || key.length < 12) return key ? "••••••••" : "";
  return key.slice(0, 4) + "••••••••" + key.slice(-4);
}

// GET /api/providers - List all providers (without full API keys)
app.get("/", async (c) => {
  const providers = await listProviders();
  // Mask API keys in response
  return c.json(providers.map(p => ({
    name: p.name,
    type: p.type,
    baseUrl: p.baseUrl,
    headers: p.headers,
    apiKeyMasked: maskApiKey(p.apiKey),
    hasApiKey: !!p.apiKey,
  })));
});

// GET /api/providers/:name - Get single provider (with masked API key, full key for copy)
app.get("/:name", async (c) => {
  const name = c.req.param("name");
  const provider = await getProvider(name);

  if (!provider) {
    return c.json({ error: "Provider not found" }, 404);
  }

  return c.json({
    name: provider.name,
    type: provider.type,
    baseUrl: provider.baseUrl,
    headers: provider.headers,
    apiKey: provider.apiKey || "", // Full key for copying
    apiKeyMasked: maskApiKey(provider.apiKey),
    hasApiKey: !!provider.apiKey,
  });
});

// POST /api/providers - Create new provider
app.post("/", async (c) => {
  const body = await c.req.json();

  // Validate required fields
  if (!body.name || !body.baseUrl) {
    return c.json({ error: "name and baseUrl are required" }, 400);
  }

  // Check for duplicate name
  const existing = await getProvider(body.name);
  if (existing) {
    return c.json({ error: `Provider "${body.name}" already exists` }, 400);
  }

  const provider: ProviderConfig = {
    name: body.name,
    type: body.type as ProviderType || "openai-compatible",
    baseUrl: body.baseUrl,
    apiKey: body.apiKey || "",
    headers: body.headers,
  };

  await saveProvider(provider);

  // Invalidate cache
  invalidateProviderCache();

  // If no active provider, set this as active
  const config = await loadConfig();
  if (!config.activeProvider) {
    await setActiveProvider(body.name);
  }

  return c.json({ success: true, name: provider.name });
});

// PUT /api/providers/:name - Update provider (supports renaming)
app.put("/:name", async (c) => {
  const name = c.req.param("name");
  const existing = await getProvider(name);

  if (!existing) {
    return c.json({ error: "Provider not found" }, 404);
  }

  const body = await c.req.json();
  const newName = body.name || name;

  // If renaming, check for duplicate and delete old file
  if (newName !== name) {
    const duplicate = await getProvider(newName);
    if (duplicate) {
      return c.json({ error: `Provider "${newName}" already exists` }, 400);
    }

    // Delete old provider file
    await deleteProvider(name);
  }

  // Update fields
  const updated: ProviderConfig = {
    name: newName,
    type: body.type as ProviderType || existing.type,
    baseUrl: body.baseUrl || existing.baseUrl,
    apiKey: body.apiKey || existing.apiKey,
    headers: body.headers || existing.headers,
  };

  await saveProvider(updated);

  // If renaming and this was active, update active provider name
  if (newName !== name) {
    const config = await loadConfig();
    if (config.activeProvider === name) {
      config.activeProvider = newName;
      await saveConfig(config);
    }
  }

  // Invalidate cache
  invalidateProviderCache();

  return c.json({ success: true, name: newName });
});

// DELETE /api/providers/:name - Delete provider
app.delete("/:name", async (c) => {
  const name = c.req.param("name");
  const config = await loadConfig();

  // If this is the active provider, check if there are others
  if (config.activeProvider === name) {
    const providers = await listProviders();
    if (providers.length === 1) {
      return c.json({ error: "Cannot delete the only provider" }, 400);
    }
    // Note: Frontend should handle selecting new active before deletion
  }

  const deleted = await deleteProvider(name);

  if (!deleted) {
    return c.json({ error: "Provider not found" }, 404);
  }

  // Invalidate cache
  invalidateProviderCache();

  // Clear active provider if deleted
  if (config.activeProvider === name) {
    config.activeProvider = undefined as any;
    await saveConfig(config);
  }

  return c.json({ success: true });
});

// POST /api/providers/:name/activate - Set as active provider
app.post("/:name/activate", async (c) => {
  const name = c.req.param("name");
  const provider = await getProvider(name);

  if (!provider) {
    return c.json({ error: "Provider not found" }, 404);
  }

  const success = await setActiveProvider(name);

  // Invalidate cache
  invalidateProviderCache();

  return c.json({ success });
});

export default app;