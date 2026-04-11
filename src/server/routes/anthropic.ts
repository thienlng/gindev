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
        message: "No active provider profile configured. Run 'gindev provider use <name>' first.",
      },
    });
  }

  const anthropicRequest = await c.req.json<AnthropicRequest>();
  const stream = anthropicRequest.stream ?? false;

  // Translate request
  const openaiRequest = anthropicToOpenAI(anthropicRequest, profile);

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
      let currentBlockType: "text" | "tool_use" = "text";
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
                await stream.writeSSE({
                  event: "message_stop",
                  data: "{}",
                });
                continue;
              }

              try {
                const chunk = JSON.parse(data) as OpenAIStreamChunk;
                const choice = chunk.choices[0];

                if (choice?.delta?.content || choice?.delta?.reasoning_content) {
                  // Text content (handle both content and reasoning_content)
                  const textContent = choice.delta.content || choice.delta.reasoning_content;
                  if (currentBlockType !== "text") {
                    await stream.writeSSE({
                      event: "content_block_start",
                      data: JSON.stringify(createContentBlockStartEvent(contentIndex, "text")),
                    });
                    currentBlockType = "text";
                  }

                  await stream.writeSSE({
                    event: "content_block_delta",
                    data: JSON.stringify({
                      type: "content_block_delta",
                      index: contentIndex,
                      delta: {
                        type: "text_delta",
                        text: textContent,
                      },
                    }),
                  });
                }

                if (choice?.delta?.tool_calls) {
                  // Tool calls
                  for (const tc of choice.delta.tool_calls) {
                    if (currentBlockType !== "tool_use") {
                      await stream.writeSSE({
                        event: "content_block_start",
                        data: JSON.stringify(
                          createContentBlockStartEvent(contentIndex, "tool_use", tc.id, tc.function.name)
                        ),
                      });
                      currentBlockType = "tool_use";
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
                  await stream.writeSSE({
                    event: "content_block_stop",
                    data: JSON.stringify({ type: "content_block_stop", index: contentIndex }),
                  });

                  await stream.writeSSE({
                    event: "message_delta",
                    data: JSON.stringify({
                      type: "message_delta",
                      delta: {
                        type: "text_delta",
                        stop_reason: choice.finish_reason === "tool_calls" ? "tool_use" : "end_turn",
                      },
                      usage: {
                        output_tokens: 0,
                      },
                    }),
                  });

                  await stream.writeSSE({
                    event: "message_stop",
                    data: "{}",
                  });
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    });
  } else {
    // Non-streaming response
    const rawResponse = await response.json();
    console.log("Raw OpenAI response:", JSON.stringify(rawResponse, null, 2));
    const openaiResponse = rawResponse as OpenAIResponse;
    const anthropicResponse = openaiToAnthropic(openaiResponse);
    console.log("Translated Anthropic response:", JSON.stringify(anthropicResponse, null, 2));
    return c.json(anthropicResponse);
  }
});

// Models endpoint (returns mapped models)
app.get("/models", async (c) => {
  const profile = await getActiveProfile();

  if (!profile) {
    c.status(400);
    return c.json({ error: "No active profile" });
  }

  const models = [];
  if (profile.models?.haiku) {
    models.push({ id: "claude-haiku", name: profile.models.haiku });
  }
  if (profile.models?.sonnet) {
    models.push({ id: "claude-sonnet", name: profile.models.sonnet });
  }
  if (profile.models?.opus) {
    models.push({ id: "claude-opus", name: profile.models.opus });
  }
  if (profile.defaultModel) {
    models.push({ id: "default", name: profile.defaultModel });
  }

  return c.json({
    data: models,
  });
});

export default app;