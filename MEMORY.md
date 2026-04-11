# Anthropic Compatible Proxy - GINDEV

GINDEV is an LLM API proxy that translates between Anthropic and OpenAI formats, deployed in this folder.

## Reference Implementation

When struggling with Anthropic compatible implementation, refer to:
**https://github.com/1rgs/claude-code-proxy/tree/main**

This Python implementation handles:
- Streaming event sequence (message_start → content_block_start → content_block_delta → content_block_stop → message_delta → message_stop)
- Tool calling translation (Anthropic tool_use ↔ OpenAI tool_calls)
- Thinking/reasoning blocks handling
- Proper SSE event format with `event:` and `data:` lines

Key patterns to borrow:
- `has_sent_stop_reason` flag to prevent duplicate message_stop
- `text_block_closed` flag to prevent double-closing content blocks
- Tool call streaming with `input_json_delta` type

## Running the Proxy

```bash
node dist/index.js start
# or with custom port
node dist/index.js start --port 3333
```

Default port: **2712**

## Endpoints

| Endpoint | Format | Description |
|----------|--------|-------------|
| `/anthropic/v1/messages` | Anthropic | Translated to provider's OpenAI format |
| `/openai/v1/chat/completions` | OpenAI | Pass-through to provider |
| `/ui` | Web UI | Manage providers and test API |

## Using with Claude Code CLI

```bash
export ANTHROPIC_BASE_URL=http://localhost:2712/anthropic/v1
export ANTHROPIC_API_KEY=dummy  # Value ignored, uses stored provider key
claude
```

## Configuration

All config stored in `~/.gindev/`:
- `config.json` - Port, active profile
- `profiles/*.json` - Provider configurations (baseUrl, apiKey)

Configure providers via Web UI at `http://localhost:2712/ui`

---

## Anthropic API Format (Implemented by GINDEV)

### Request Format

```json
{
  "model": "claude-sonnet-4-20250514",
  "messages": [
    {"role": "user", "content": "Hello"}
  ],
  "system": "You are a helpful assistant",
  "max_tokens": 1024,
  "temperature": 0.7,
  "stream": false,
  "tools": [
    {
      "name": "get_weather",
      "description": "Get weather info",
      "input_schema": {
        "type": "object",
        "properties": {"location": {"type": "string"}},
        "required": ["location"]
      }
    }
  ]
}
```

### Response Format (Non-streaming)

```json
{
  "id": "msg_xxx",
  "type": "message",
  "role": "assistant",
  "model": "claude-sonnet-4-20250514",
  "content": [
    {
      "type": "thinking",
      "thinking": "Let me think about this..."
    },
    {
      "type": "text",
      "text": "Hello! How can I help?"
    }
  ],
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "usage": {
    "input_tokens": 10,
    "output_tokens": 20
  }
}
```

### Streaming Event Sequence

SSE events in this order:

```
event: message_start
data: {"type":"message_start","message":{"id":"msg_xxx","type":"message",...}}

event: content_block_start
data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"Let me..."}}

event: content_block_stop
data: {"type":"content_block_stop","index":0}

event: content_block_start
data: {"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"Hello!"}}

event: content_block_stop
data: {"type":"content_block_stop","index":1}

event: message_delta
data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":20}}

event: message_stop
data: {"type":"message_stop"}
```

### Content Block Types

| Type | Fields | Description |
|------|--------|-------------|
| `text` | `text` | Regular text response |
| `thinking` | `thinking` | Model's reasoning process (for thinking models like Kimi) |
| `tool_use` | `id`, `name`, `input` | Tool/function call |
| `tool_result` | `tool_use_id`, `content`, `is_error` | Tool execution result |

### Stop Reasons

| Value | Meaning |
|-------|---------|
| `end_turn` | Normal completion |
| `max_tokens` | Token limit reached |
| `tool_use` | Tool call requested |
| `stop_sequence` | Custom stop sequence hit |

### Header Format

```
Content-Type: application/json
x-api-key: <any_value>  # GINDEV ignores this, uses stored provider key
```

---

## Features

- **Anthropic ↔ OpenAI translation**: Automatic format conversion
- **Thinking/reasoning blocks**: Supports Kimi K2.5, DeepSeek reasoning models
- **Streaming (SSE)**: Proper Anthropic event format with message_start/stop
- **Tool calling**: Full tool_use/tool_result support
- **Web UI**: Provider management and API testing