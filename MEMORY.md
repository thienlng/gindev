# Anthropic Compatible Proxy - GINDEV

GINDEV is an LLM API proxy that translates between Anthropic and OpenAI formats, deployed in this folder.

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

## Features

- **Anthropic ↔ OpenAI translation**: Automatic format conversion
- **Thinking/reasoning blocks**: Supports Kimi K2.5, DeepSeek reasoning models
- **Streaming (SSE)**: Proper Anthropic event format
- **Tool calling**: Full tool_use/tool_result support
- **Web UI**: Provider management and API testing