import {
  OpenAIResponse,
  OpenAIChoice,
  OpenAIStreamChunk,
  AnthropicResponse,
  AnthropicContentBlock,
  AnthropicStreamEvent,
} from "./types";

// Map OpenAI finish reason to Anthropic stop reason
function mapStopReason(finishReason?: string): "end_turn" | "max_tokens" | "tool_use" | null {
  switch (finishReason) {
    case "stop":
      return "end_turn";
    case "length":
      return "max_tokens";
    case "tool_calls":
      return "tool_use";
    default:
      return null;
  }
}

// Convert OpenAI message content to Anthropic content blocks
function convertContent(choice: OpenAIChoice): AnthropicContentBlock[] {
  const blocks: AnthropicContentBlock[] = [];

  // Add thinking block if reasoning exists
  if (choice.message?.reasoning || choice.message?.reasoning_content) {
    blocks.push({
      type: "thinking",
      thinking: choice.message.reasoning || choice.message.reasoning_content,
    });
  }

  // Add text content
  if (choice.message?.content) {
    blocks.push({
      type: "text",
      text: choice.message.content,
    });
  }

  // Add tool use
  if (choice.message?.tool_calls && choice.message.tool_calls.length > 0) {
    for (const toolCall of choice.message.tool_calls) {
      blocks.push({
        type: "tool_use",
        id: toolCall.id,
        name: toolCall.function.name,
        input: JSON.parse(toolCall.function.arguments),
      });
    }
  }

  return blocks;
}

// Convert OpenAI response to Anthropic response
export function openaiToAnthropic(response: OpenAIResponse): AnthropicResponse {
  const choice = response.choices[0];

  return {
    id: response.id,
    type: "message",
    role: "assistant",
    content: convertContent(choice),
    model: response.model,
    stop_reason: mapStopReason(choice.finish_reason ?? undefined),
    stop_sequence: null,
    usage: response.usage
      ? {
          input_tokens: response.usage.prompt_tokens,
          output_tokens: response.usage.completion_tokens,
        }
      : undefined,
  };
}

// Convert OpenAI streaming chunk to Anthropic streaming event
export function openaiStreamToAnthropic(
  chunk: OpenAIStreamChunk,
  eventId: string,
  contentIndex: number
): AnthropicStreamEvent[] {
  const events: AnthropicStreamEvent[] = [];
  const choice = chunk.choices[0];

  if (!choice) return events;

  // Handle text delta (check both content and reasoning_content)
  const deltaContent = choice.delta?.content || choice.delta?.reasoning_content;
  if (deltaContent) {
    events.push({
      type: "content_block_delta",
      index: contentIndex,
      delta: {
        type: "text_delta",
        text: deltaContent,
      },
    });
  }

  // Handle tool call delta
  if (choice.delta?.tool_calls) {
    for (const toolCall of choice.delta.tool_calls) {
      events.push({
        type: "content_block_delta",
        index: contentIndex,
        delta: {
          type: "input_json_delta",
          partial_json: toolCall.function.arguments,
        },
      });
    }
  }

  // Handle finish reason
  if (choice.finish_reason) {
    if (choice.finish_reason === "tool_calls") {
      events.push({
        type: "content_block_stop",
        index: contentIndex,
      });
      events.push({
        type: "message_delta",
        delta: {
          type: "text_delta",
          stop_reason: "tool_use",
        },
      });
    } else if (choice.finish_reason === "stop") {
      events.push({
        type: "content_block_stop",
        index: contentIndex,
      });
      events.push({
        type: "message_delta",
        delta: {
          type: "text_delta",
          stop_reason: "end_turn",
        },
      });
    }
    events.push({
      type: "message_stop",
    });
  }

  return events;
}

// Create initial message start event
export function createMessageStartEvent(model: string): AnthropicStreamEvent {
  return {
    type: "message_start",
    message: {
      id: `msg_${Math.random().toString(36).substring(2, 15)}`,
      type: "message",
      role: "assistant",
      content: [],
      model: model,
      stop_reason: null,
      usage: {
        input_tokens: 0,
        output_tokens: 0,
      },
    },
  };
}

// Create content block start event
export function createContentBlockStartEvent(
  index: number,
  type: "text" | "tool_use" | "thinking",
  id?: string,
  name?: string
): AnthropicStreamEvent {
  if (type === "tool_use") {
    return {
      type: "content_block_start",
      index: index,
      content_block: {
        type: "tool_use",
        id: id || `toolu_${Math.random().toString(36).substring(2, 15)}`,
        name: name || "",
        input: {},
      },
    };
  }
  if (type === "thinking") {
    return {
      type: "content_block_start",
      index: index,
      content_block: {
        type: "thinking",
        thinking: "",
      },
    };
  }
  return {
    type: "content_block_start",
    index: index,
    content_block: {
      type: "text",
      text: "",
    },
  };
}