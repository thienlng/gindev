import {
  AnthropicRequest,
  AnthropicMessage,
  AnthropicContentBlock,
  AnthropicTool,
  OpenAIRequest,
  OpenAIMessage,
  OpenAITool,
  OpenAIToolCall,
} from "./types";

import { ProviderProfile } from "../config/schema";

// Generate a random ID for tool calls
function generateId(): string {
  return `toolu_${Math.random().toString(36).substring(2, 15)}`;
}

// Map Anthropic model name to provider model
export function mapModel(anthropicModel: string, profile: ProviderProfile): string {
  const lowerModel = anthropicModel.toLowerCase();

  if (profile.models) {
    if (lowerModel.includes("haiku") && profile.models.haiku) {
      return profile.models.haiku;
    }
    if (lowerModel.includes("sonnet") && profile.models.sonnet) {
      return profile.models.sonnet;
    }
    if (lowerModel.includes("opus") && profile.models.opus) {
      return profile.models.opus;
    }
  }

  // If no mapping found, use default model or pass through
  return profile.defaultModel || anthropicModel;
}

// Convert Anthropic content block to OpenAI format
function convertContentBlock(block: AnthropicContentBlock): string | OpenAIToolCall[] | null {
  switch (block.type) {
    case "text":
      return block.text || "";

    case "tool_use":
      return [
        {
          id: block.id || generateId(),
          type: "function",
          function: {
            name: block.name || "",
            arguments: JSON.stringify(block.input || {}),
          },
        },
      ];

    case "tool_result":
      // Tool results are handled separately as tool role messages
      return null;

    default:
      return "";
  }
}

// Convert Anthropic message to OpenAI messages
function convertMessage(message: AnthropicMessage): OpenAIMessage[] {
  const messages: OpenAIMessage[] = [];

  if (typeof message.content === "string") {
    messages.push({
      role: message.role,
      content: message.content,
    });
  } else {
    // Handle array of content blocks
    const textBlocks: string[] = [];
    const toolCalls: OpenAIToolCall[] = [];
    const toolResults: { id: string; content: string }[] = [];

    for (const block of message.content) {
      if (block.type === "text" && block.text) {
        textBlocks.push(block.text);
      } else if (block.type === "tool_use") {
        toolCalls.push({
          id: block.id || generateId(),
          type: "function",
          function: {
            name: block.name || "",
            arguments: JSON.stringify(block.input || {}),
          },
        });
      } else if (block.type === "tool_result") {
        toolResults.push({
          id: block.tool_use_id || "",
          content: block.content || "",
        });
      }
    }

    // Build the message
    const msg: OpenAIMessage = {
      role: message.role,
      content: textBlocks.join("\n") || null,
    };

    if (toolCalls.length > 0) {
      msg.tool_calls = toolCalls;
    }

    if (message.role === "user" && toolResults.length > 0) {
      // Tool results become separate tool messages
      for (const result of toolResults) {
        messages.push({
          role: "tool",
          tool_call_id: result.id,
          content: result.content,
        });
      }
    } else {
      messages.push(msg);
    }
  }

  return messages;
}

// Convert Anthropic tools to OpenAI tools
function convertTools(anthropicTools?: AnthropicTool[]): OpenAITool[] | undefined {
  if (!anthropicTools) return undefined;

  return anthropicTools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.input_schema,
    },
  }));
}

// Main translation function
export function anthropicToOpenAI(
  request: AnthropicRequest,
  profile: ProviderProfile
): OpenAIRequest {
  const messages: OpenAIMessage[] = [];

  // Add system message if present
  if (request.system) {
    const systemContent = typeof request.system === "string"
      ? request.system
      : request.system
          .filter((b) => b.type === "text")
          .map((b) => b.text || "")
          .join("\n");

    if (systemContent) {
      messages.push({
        role: "system",
        content: systemContent,
      });
    }
  }

  // Convert messages
  for (const msg of request.messages) {
    const converted = convertMessage(msg);
    messages.push(...converted);
  }

  // Build OpenAI request
  return {
    model: mapModel(request.model, profile),
    messages,
    temperature: request.temperature,
    max_tokens: request.max_tokens,
    tools: convertTools(request.tools),
    stream: request.stream,
  };
}