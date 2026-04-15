import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { StatusCode } from "hono/utils/http-status";
import { anthropicToOpenAI } from "../../translators/anthropic-to-openai";
import {
  openaiToAnthropic,
  createMessageStartEvent,
  createContentBlockStartEvent,
} from "../../translators/openai-to-anthropic";
import { AnthropicRequest, OpenAIRequest, OpenAIStreamChunk, OpenAIResponse } from "../../translators/types";
import { getCachedProvider, pooledFetch, updateTokenCounts } from "../../http-client/index";
import { ProviderConfig } from "../../config/schema";
import { addLogEntry } from "../logs";

const app = new Hono();

// Helper to extract response headers
function extractResponseHeaders(response: Response): Record<string, string> {
  const headers: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  return headers;
}

// Forward request to Anthropic-native provider (no translation)
async function forwardToAnthropicProvider(
  profile: ProviderConfig,
  anthropicRequest: AnthropicRequest,
  stream: boolean
): Promise<{ response: Response; url: string; headers: Record<string, string> }> {
  // Anthropic provider uses /v1/messages endpoint directly
  const url = `${profile.baseUrl}/v1/messages`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-api-key": profile.apiKey,
    ...profile.headers,
  };

  // Use pooled fetch with connection reuse
  const response = await pooledFetch(
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ ...anthropicRequest, stream }),
    },
    {
      providerName: profile.name,
      model: anthropicRequest.model,
      stream,
    }
  );

  return { response, url, headers };
}

// Forward request to OpenAI-compatible provider (with translation)
async function forwardToOpenAIProvider(
  profile: ProviderConfig,
  openaiRequest: OpenAIRequest,
  stream: boolean
): Promise<{ response: Response; url: string; headers: Record<string, string> }> {
  const url = `${profile.baseUrl}/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${profile.apiKey}`,
    ...profile.headers,
  };

  // Use pooled fetch with connection reuse
  const response = await pooledFetch(
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ ...openaiRequest, stream }),
    },
    {
      providerName: profile.name,
      model: openaiRequest.model,
      stream,
    }
  );

  return { response, url, headers };
}

// Handle Anthropic messages endpoint
app.post("/messages", async (c) => {
  // Use cached profile to avoid filesystem read on every request
  const profile = await getCachedProvider();

  if (!profile) {
    c.status(400);
    return c.json({
      type: "error",
      error: {
        type: "configuration_error",
        message: "No active provider profile configured. Configure one in Web UI.",
      },
    });
  }

  const anthropicRequest = await c.req.json<AnthropicRequest>();
  const stream = anthropicRequest.stream ?? false;

  // Get request headers for tool detection
  const reqHeaders: Record<string, string> = {};
  c.req.raw.headers.forEach((value, key) => {
    reqHeaders[key.toLowerCase()] = value;
  });

  // Check if provider is Anthropic-native (pass-through) or OpenAI-compatible (translate)
  if (profile.type === "anthropic") {
    // Pass-through: no translation needed
    const { response, url, headers } = await forwardToAnthropicProvider(profile, anthropicRequest, stream);
    const startTime = Date.now();

    if (!response.ok) {
      const error = await response.text();
      const responseHeaders = extractResponseHeaders(response);

      // Add audit log for error
      addLogEntry({
        providerName: profile.name,
        model: anthropicRequest.model,
        requestUrl: url,
        requestHeaders: headers,
        originalRequest: anthropicRequest,
        translatedRequest: null,
        originalResponse: { error },
        translatedResponse: null,
        streamOutput: null,
        latencyMs: Date.now() - startTime,
        success: false,
        error,
        providerType: profile.type,
        stream: anthropicRequest.stream || false,
        responseHeaders,
      }, reqHeaders);

      c.status(response.status as StatusCode);
      return c.json({
        type: "error",
        error: {
          type: "api_error",
          message: error,
        },
      });
    }

    if (stream) {
      // Pass-through SSE stream directly, capturing for audit
      let streamInput = "";  // Raw SSE from Anthropic provider (already Anthropic format)
      const responseHeaders = extractResponseHeaders(response);

      return streamSSE(c, async (stream) => {
        const reader = response.body?.getReader();
        if (!reader) return;

        const decoder = new TextDecoder();
        let buffer = "";
        let currentEvent = "";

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
              if (line.startsWith("event: ")) {
                currentEvent = line.slice(7);
              } else if (line.startsWith("data: ")) {
                // Write event and data together
                await stream.writeSSE({
                  event: currentEvent,
                  data: line.slice(6),
                });
                currentEvent = "";
              }
            }
          }
        } finally {
          reader.releaseLock();

          // Add audit log after stream completes
          // Pass-through: streamInput is already Anthropic format, no translation
          addLogEntry({
            providerName: profile.name,
            model: anthropicRequest.model,
            requestUrl: url,
            requestHeaders: headers,
            originalRequest: anthropicRequest,
            translatedRequest: null,
            originalResponse: null,
            translatedResponse: null,
            streamOutput: null,  // No translation for pass-through
            latencyMs: Date.now() - startTime,
            success: true,
            providerType: profile.type,
            stream: true,
            responseHeaders,
          }, reqHeaders, streamInput);
        }
      });
    } else {
      // Non-streaming: return response directly
      const data = await response.json();
      const responseHeaders = extractResponseHeaders(response);

      // Add audit log
      addLogEntry({
        providerName: profile.name,
        model: anthropicRequest.model,
        requestUrl: url,
        requestHeaders: headers,
        originalRequest: anthropicRequest,
        translatedRequest: null,
        originalResponse: data,
        translatedResponse: null,
        streamOutput: null,
        latencyMs: Date.now() - startTime,
        success: true,
        providerType: profile.type,
        stream: false,
        responseHeaders,
      }, reqHeaders);

      return c.json(data);
    }
  }

  // OpenAI-compatible provider: translate request
  const openaiRequest = anthropicToOpenAI(anthropicRequest);

  // Forward to provider
  const { response, url, headers } = await forwardToOpenAIProvider(profile, openaiRequest, stream);
  const startTime = Date.now();

  if (!response.ok) {
    const error = await response.text();
    const responseHeaders = extractResponseHeaders(response);

    // Add audit log for error
    addLogEntry({
      providerName: profile.name,
      model: anthropicRequest.model,
      requestUrl: url,
      requestHeaders: headers,
      originalRequest: anthropicRequest,
      translatedRequest: openaiRequest,
      originalResponse: { error },
      translatedResponse: null,
      streamOutput: null,
      latencyMs: Date.now() - startTime,
      success: false,
      error,
      providerType: profile.type,
      stream: anthropicRequest.stream || false,
      responseHeaders,
    }, reqHeaders);

    c.status(response.status as StatusCode);
    return c.json({
      type: "error",
      error: {
        type: "api_error",
        message: error,
      },
    });
  }

  if (stream) {
    // Streaming response - capture both input and translated output for audit
    let streamInput = "";   // Raw SSE from provider (OpenAI format)
    let streamOutput = "";  // Translated SSE to client (Anthropic format)
    const responseHeaders = extractResponseHeaders(response);

    return streamSSE(c, async (stream) => {
      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = "";
      let contentIndex = 0;
      let currentBlockType: "text" | "tool_use" | "thinking" | null = null;
      let messageStopSent = false;
      let currentBlockClosed = false;
      const model = openaiRequest.model;

      // Helper to capture output SSE event
      const writeAndCapture = async (event: { event?: string; data: string }) => {
        const eventStr = event.event ? `event: ${event.event}\n` : "";
        const outputLine = `${eventStr}data: ${event.data}\n\n`;
        streamOutput += outputLine;
        await stream.writeSSE(event);
      };

      // Send message start event
      await writeAndCapture({
        event: "message_start",
        data: JSON.stringify(createMessageStartEvent(model)),
      });

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          streamInput += chunk;  // Capture raw input stream
          buffer += chunk;
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                // Close current block if open and not already closed
                if (currentBlockType !== null && !currentBlockClosed) {
                  await writeAndCapture({
                    event: "content_block_stop",
                    data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                  });
                  currentBlockClosed = true;
                }
                // Send message_stop only if not already sent
                if (!messageStopSent) {
                  await writeAndCapture({
                    event: "message_stop",
                    data: "{}",
                  });
                  messageStopSent = true;
                }
                continue;
              }

              try {
                const chunkData = JSON.parse(data) as OpenAIStreamChunk;
                const choice = chunkData.choices[0];

                // Handle reasoning/thinking
                const reasoningContent = choice?.delta?.reasoning || choice?.delta?.reasoning_content;
                if (reasoningContent) {
                  if (currentBlockType !== "thinking") {
                    // Close previous block if exists and not already closed
                    if (currentBlockType !== null && !currentBlockClosed) {
                      await writeAndCapture({
                        event: "content_block_stop",
                        data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                      });
                      contentIndex++;
                    }
                    await writeAndCapture({
                      event: "content_block_start",
                      data: JSON.stringify(createContentBlockStartEvent(contentIndex, "thinking")),
                    });
                    currentBlockType = "thinking";
                    currentBlockClosed = false;
                  }

                  await writeAndCapture({
                    event: "content_block_delta",
                    data: JSON.stringify({
                      type: "content_block_delta",
                      index: contentIndex,
                      delta: {
                        type: "thinking_delta",
                        thinking: reasoningContent,
                      },
                    }),
                  });
                }

                // Handle text content
                if (choice?.delta?.content) {
                  if (currentBlockType !== "text") {
                    // Close previous block if exists and not already closed
                    if (currentBlockType !== null && !currentBlockClosed) {
                      await writeAndCapture({
                        event: "content_block_stop",
                        data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                      });
                      contentIndex++;
                    }
                    await writeAndCapture({
                      event: "content_block_start",
                      data: JSON.stringify(createContentBlockStartEvent(contentIndex, "text")),
                    });
                    currentBlockType = "text";
                    currentBlockClosed = false;
                  }

                  await writeAndCapture({
                    event: "content_block_delta",
                    data: JSON.stringify({
                      type: "content_block_delta",
                      index: contentIndex,
                      delta: {
                        type: "text_delta",
                        text: choice.delta.content,
                      },
                    }),
                  });
                }

                if (choice?.delta?.tool_calls) {
                  // Tool calls
                  for (const tc of choice.delta.tool_calls) {
                    if (currentBlockType !== "tool_use") {
                      // Close previous block if exists and not already closed
                      if (currentBlockType !== null && !currentBlockClosed) {
                        await writeAndCapture({
                          event: "content_block_stop",
                          data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                        });
                        contentIndex++;
                      }
                      await writeAndCapture({
                        event: "content_block_start",
                        data: JSON.stringify(
                          createContentBlockStartEvent(contentIndex, "tool_use", tc.id, tc.function.name)
                        ),
                      });
                      currentBlockType = "tool_use";
                      currentBlockClosed = false;
                    }

                    await writeAndCapture({
                      event: "content_block_delta",
                      data: JSON.stringify({
                        type: "content_block_delta",
                        index: contentIndex,
                        delta: {
                          type: "input_json_delta",
                          partial_json: tc.function.arguments,
                        },
                      }),
                    });
                  }
                }

                if (choice?.finish_reason) {
                  // Close current block if open and not already closed
                  if (currentBlockType !== null && !currentBlockClosed) {
                    await writeAndCapture({
                      event: "content_block_stop",
                      data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                    });
                    currentBlockClosed = true;
                  }

                  // Send message_delta with stop_reason (only once)
                  if (!messageStopSent) {
                    await writeAndCapture({
                      event: "message_delta",
                      data: JSON.stringify({
                        type: "message_delta",
                        delta: {
                          stop_reason: choice.finish_reason === "tool_calls" ? "tool_use" :
                                       choice.finish_reason === "length" ? "max_tokens" : "end_turn",
                        },
                        usage: {
                          output_tokens: 0,
                        },
                      }),
                    });
                    messageStopSent = true;
                  }
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }

        // Final message_stop if stream ended without finish_reason
        if (!messageStopSent) {
          if (currentBlockType !== null && !currentBlockClosed) {
            await writeAndCapture({
              event: "content_block_stop",
              data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
            });
          }
          await writeAndCapture({
            event: "message_stop",
            data: "{}",
          });
        }
      } finally {
        reader.releaseLock();

        // Add audit log after stream completes with both input and output
        addLogEntry({
          providerName: profile.name,
          model: anthropicRequest.model,
          requestUrl: url,
          requestHeaders: headers,
          originalRequest: anthropicRequest,
          translatedRequest: openaiRequest,
          originalResponse: null,
          translatedResponse: null,
          streamOutput,  // Translated Anthropic SSE
          latencyMs: Date.now() - startTime,
          success: true,
          providerType: profile.type,
          stream: true,
          responseHeaders,
        }, reqHeaders, streamInput);  // Raw OpenAI SSE as third param
      }
    });
  } else {
    // Non-streaming response
    const openaiResponse = await response.json() as OpenAIResponse;
    const anthropicResponse = openaiToAnthropic(openaiResponse);
    const responseHeaders = extractResponseHeaders(response);

    // Add audit log entry
    addLogEntry({
      providerName: profile.name,
      model: anthropicRequest.model,
      requestUrl: url,
      requestHeaders: headers,
      originalRequest: anthropicRequest,
      translatedRequest: openaiRequest,
      originalResponse: openaiResponse,
      translatedResponse: anthropicResponse,
      streamOutput: null,
      latencyMs: Date.now() - startTime,
      success: true,
      providerType: profile.type,
      stream: false,
      responseHeaders,
    }, reqHeaders);

    return c.json(anthropicResponse);
  }
});

// Models endpoint - returns info
app.get("/models", async (c) => {
  // Use cached profile
  const profile = await getCachedProvider();

  if (!profile) {
    c.status(400);
    return c.json({ error: "No active profile" });
  }

  return c.json({
    data: [
      { id: "any", name: "Use any model name - no mapping required" }
    ],
    info: "Model names are passed through directly to the provider"
  });
});

export default app;