import { Hono } from "hono";
import type { StatusCode } from "hono/utils/http-status";
import { OpenAIRequest } from "../../translators/types";
import { getActiveProfile } from "../../config/index";
import { ProviderProfile } from "../../config/schema";

const app = new Hono();

// Forward request to provider (pass-through for OpenAI-compatible)
async function forwardToProvider(
  profile: ProviderProfile,
  request: OpenAIRequest,
  endpoint: string
): Promise<Response> {
  const url = `${profile.baseUrl}${endpoint}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${profile.apiKey}`,
    ...profile.headers,
  };

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(request),
  });

  return response;
}

// Handle chat completions endpoint (pass-through)
app.post("/chat/completions", async (c) => {
  const profile = await getActiveProfile();

  if (!profile) {
    c.status(400);
    return c.json({
      error: {
        message: "No active provider profile configured. Run 'gindev provider use <name>' first.",
        type: "configuration_error",
      },
    });
  }

  const request = await c.req.json<OpenAIRequest>();

  // Pass through to provider
  const response = await forwardToProvider(profile, request, "/chat/completions");

  if (!response.ok) {
    const error = await response.text();
    c.status(response.status as StatusCode);
    return c.json({
      error: {
        message: error,
        type: "api_error",
      },
    });
  }

  // For streaming, just pass through the SSE stream
  if (request.stream) {
    return new Response(response.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }

  // Non-streaming, return JSON directly
  const data = await response.json();
  return c.json(data);
});

// Handle completions endpoint (legacy)
app.post("/completions", async (c) => {
  const profile = await getActiveProfile();

  if (!profile) {
    c.status(400);
    return c.json({ error: "No active profile" });
  }

  const request = await c.req.json();
  const response = await forwardToProvider(profile, request, "/completions");

  if (!response.ok) {
    c.status(response.status as StatusCode);
    return c.json({ error: await response.text() });
  }

  return c.json(await response.json());
});

// Models endpoint (fetch from provider)
app.get("/models", async (c) => {
  const profile = await getActiveProfile();

  if (!profile) {
    c.status(400);
    return c.json({ error: "No active profile" });
  }

  try {
    const response = await fetch(`${profile.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${profile.apiKey}`,
        ...profile.headers,
      },
    });

    if (!response.ok) {
      c.status(response.status as StatusCode);
      return c.json({ error: await response.text() });
    }

    return c.json(await response.json());
  } catch (error) {
    c.status(500);
    return c.json({ error: String(error) });
  }
});

export default app;