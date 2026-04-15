import { Hono } from "hono";
import type { StatusCode } from "hono/utils/http-status";
import { OpenAIRequest } from "../../translators/types";
import { getCachedProvider, pooledFetch } from "../../http-client/index";
import { ProviderConfig } from "../../config/schema";
import { addLogEntry } from "../logs";
import { streamSSE } from "hono/streaming";

const app = new Hono();

// Helper to extract response headers
function extractResponseHeaders(response: Response): Record<string, string> {
  const headers: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  return headers;
}

// Forward request to provider (pass-through for OpenAI-compatible)
async function forwardToProvider(
  provider: ProviderConfig,
  request: OpenAIRequest,
  endpoint: string
): Promise<{ response: Response; url: string; headers: Record<string, string> }> {
  const url = `${provider.baseUrl}${endpoint}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${provider.apiKey}`,
    ...provider.headers,
  };

  // Use pooled fetch with connection reuse
  const response = await pooledFetch(
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    },
    {
      providerName: provider.name,
      model: request.model,
      stream: request.stream,
    }
  );

  return { response, url, headers };
}

// Handle chat completions endpoint (pass-through)
app.post("/chat/completions", async (c) => {
  // Use cached provider to avoid filesystem read
  const provider = await getCachedProvider();

  if (!provider) {
    c.status(400);
    return c.json({
      error: {
        message: "No active provider provider configured. Run 'gindev provider use <name>' first.",
        type: "configuration_error",
      },
    });
  }

  const request = await c.req.json<OpenAIRequest>();

  // Get request headers for tool detection
  const reqHeaders: Record<string, string> = {};
  c.req.raw.headers.forEach((value, key) => {
    reqHeaders[key.toLowerCase()] = value;
  });

  // Pass through to provider
  const { response, url, headers } = await forwardToProvider(provider, request, "/chat/completions");
  const startTime = Date.now();

  if (!response.ok) {
    const error = await response.text();
    const responseHeaders = extractResponseHeaders(response);

    // Add audit log for error
    addLogEntry({
      providerName: provider.name,
      model: request.model,
      requestUrl: url,
      requestHeaders: headers,
      originalRequest: request,
      translatedRequest: null,
      originalResponse: { error },
      translatedResponse: null,
      streamOutput: null,
      latencyMs: Date.now() - startTime,
      success: false,
      error,
      providerType: provider.type,
      stream: request.stream || false,
      responseHeaders,
    }, reqHeaders);

    c.status(response.status as StatusCode);
    return c.json({
      error: {
        message: error,
        type: "api_error",
      },
    });
  }

  // For streaming, pass through SSE stream and capture for audit
  if (request.stream) {
    let streamInput = "";  // Raw SSE from provider (OpenAI format)

    return streamSSE(c, async (stream) => {
      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          streamInput += chunk;  // Capture raw stream from provider
          buffer += chunk;
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              await stream.writeSSE({
                data: line.slice(6),
              });
            }
          }
        }
      } finally {
        reader.releaseLock();

        // Add audit log after stream completes
        // Pass-through: streamInput is already OpenAI format, no translation
        const responseHeaders = extractResponseHeaders(response);
        addLogEntry({
          providerName: provider.name,
          model: request.model,
          requestUrl: url,
          requestHeaders: headers,
          originalRequest: request,
          translatedRequest: null,
          originalResponse: null,
          translatedResponse: null,
          streamOutput: null,  // No translation for pass-through
          latencyMs: Date.now() - startTime,
          success: true,
          providerType: provider.type,
          stream: true,
          responseHeaders,
        }, reqHeaders, streamInput);
      }
    });
  }

  // Non-streaming, return JSON directly
  const data = await response.json();
  const responseHeaders = extractResponseHeaders(response);

  // Add audit log
  addLogEntry({
    providerName: provider.name,
    model: request.model,
    requestUrl: url,
    requestHeaders: headers,
    originalRequest: request,
    translatedRequest: null,
    originalResponse: data,
    translatedResponse: null,
    streamOutput: null,
    latencyMs: Date.now() - startTime,
    success: true,
    providerType: provider.type,
    stream: false,
    responseHeaders,
  }, reqHeaders);

  return c.json(data);
});

// Handle completions endpoint (legacy)
app.post("/completions", async (c) => {
  // Use cached provider
  const provider = await getCachedProvider();

  if (!provider) {
    c.status(400);
    return c.json({ error: "No active provider" });
  }

  // Get request headers for tool detection
  const reqHeaders: Record<string, string> = {};
  c.req.raw.headers.forEach((value, key) => {
    reqHeaders[key.toLowerCase()] = value;
  });

  const request = await c.req.json();
  const { response, url, headers } = await forwardToProvider(provider, request, "/completions");
  const startTime = Date.now();

  if (!response.ok) {
    const error = await response.text();
    const responseHeaders = extractResponseHeaders(response);

    addLogEntry({
      providerName: provider.name,
      model: request.model || "unknown",
      requestUrl: url,
      requestHeaders: headers,
      originalRequest: request,
      translatedRequest: null,
      originalResponse: { error },
      translatedResponse: null,
      streamOutput: null,
      latencyMs: Date.now() - startTime,
      success: false,
      error,
      providerType: provider.type,
      stream: false,
      responseHeaders,
    }, reqHeaders);

    c.status(response.status as StatusCode);
    return c.json({ error });
  }

  const data = await response.json();
  const responseHeaders = extractResponseHeaders(response);

  addLogEntry({
    providerName: provider.name,
    model: request.model || "unknown",
    requestUrl: url,
    requestHeaders: headers,
    originalRequest: request,
    translatedRequest: null,
    originalResponse: data,
    translatedResponse: null,
    streamOutput: null,
    latencyMs: Date.now() - startTime,
    success: true,
    providerType: provider.type,
    stream: false,
    responseHeaders,
  }, reqHeaders);

  return c.json(data);
});

// Models endpoint (fetch from provider)
app.get("/models", async (c) => {
  // Use cached provider
  const provider = await getCachedProvider();

  if (!provider) {
    c.status(400);
    return c.json({ error: "No active provider" });
  }

  try {
    const response = await fetch(`${provider.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        ...provider.headers,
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