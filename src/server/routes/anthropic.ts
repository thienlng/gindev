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
import { getActiveProfile } from "../../config/index";
import { ProviderProfile } from "../../config/schema";

const app = new Hono();

// Forward request to provider
async function forwardToProvider(
  profile: ProviderProfile,
  openaiRequest: OpenAIRequest,
  stream: boolean
): Promise<Response> {
  const url = `${profile.baseUrl}/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${profile.apiKey}`,
    ...profile.headers,
  };

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...openaiRequest, stream }),
  });

  return response;
}

// Handle Anthropic messages endpoint
app.post("/messages", async (c) => {
  const profile = await getActiveProfile();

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

  // Translate request
  const openaiRequest = anthropicToOpenAI(anthropicRequest);

  // Forward to provider
  const response = await forwardToProvider(profile, openaiRequest, stream);

  if (!response.ok) {
    const error = await response.text();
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
    // Streaming response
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

      // Send message start event
      await stream.writeSSE({
        event: "message_start",
        data: JSON.stringify(createMessageStartEvent(model)),
      });

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                // Close current block if open and not already closed
                if (currentBlockType !== null && !currentBlockClosed) {
                  await stream.writeSSE({
                    event: "content_block_stop",
                    data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                  });
                  currentBlockClosed = true;
                }
                // Send message_stop only if not already sent
                if (!messageStopSent) {
                  await stream.writeSSE({
                    event: "message_stop",
                    data: "{}",
                  });
                  messageStopSent = true;
                }
                continue;
              }

              try {
                const chunk = JSON.parse(data) as OpenAIStreamChunk;
                const choice = chunk.choices[0];

                // Handle reasoning/thinking
                const reasoningContent = choice?.delta?.reasoning || choice?.delta?.reasoning_content;
                if (reasoningContent) {
                  if (currentBlockType !== "thinking") {
                    // Close previous block if exists and not already closed
                    if (currentBlockType !== null && !currentBlockClosed) {
                      await stream.writeSSE({
                        event: "content_block_stop",
                        data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                      });
                      contentIndex++;
                    }
                    await stream.writeSSE({
                      event: "content_block_start",
                      data: JSON.stringify(createContentBlockStartEvent(contentIndex, "thinking")),
                    });
                    currentBlockType = "thinking";
                    currentBlockClosed = false;
                  }

                  await stream.writeSSE({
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
                      await stream.writeSSE({
                        event: "content_block_stop",
                        data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                      });
                      contentIndex++;
                    }
                    await stream.writeSSE({
                      event: "content_block_start",
                      data: JSON.stringify(createContentBlockStartEvent(contentIndex, "text")),
                    });
                    currentBlockType = "text";
                    currentBlockClosed = false;
                  }

                  await stream.writeSSE({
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
                        await stream.writeSSE({
                          event: "content_block_stop",
                          data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                        });
                        contentIndex++;
                      }
                      await stream.writeSSE({
                        event: "content_block_start",
                        data: JSON.stringify(
                          createContentBlockStartEvent(contentIndex, "tool_use", tc.id, tc.function.name)
                        ),
                      });
                      currentBlockType = "tool_use";
                      currentBlockClosed = false;
                    }

                    await stream.writeSSE({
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
                    await stream.writeSSE({
                      event: "content_block_stop",
                      data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                    });
                    currentBlockClosed = true;
                  }

                  // Send message_delta with stop_reason (only once)
                  if (!messageStopSent) {
                    await stream.writeSSE({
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
            await stream.writeSSE({
              event: "content_block_stop",
              data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
            });
          }
          await stream.writeSSE({
            event: "message_stop",
            data: "{}",
          });
        }
      } finally {
        reader.releaseLock();
      }
    });
  } else {
    // Non-streaming response
    const openaiResponse = await response.json() as OpenAIResponse;
    const anthropicResponse = openaiToAnthropic(openaiResponse);
    return c.json(anthropicResponse);
  }
});

// Models endpoint - returns info
app.get("/models", async (c) => {
  const profile = await getActiveProfile();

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