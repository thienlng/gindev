# GINDEV

A CLI tool for managing LLM API proxies with format translation between Anthropic and OpenAI formats.

## Features

- **Simple CLI**: Just `gindev start` - everything else is managed via Web UI
- **Web UI**: Manage providers and model mappings at `http://localhost:2712/ui`
- **Dual Endpoints**: `/v1/openai/*` and `/v1/anthropic/*` for different formats
- **Format Translation**: Automatic translation between Anthropic and OpenAI API formats
- **Streaming Support**: SSE streaming with proper event translation
- **Tool/Function Calling**: Full support for Anthropic tool_use and OpenAI function calling

## Installation

```bash
npm install -g gindev
```

Or for development:

```bash
git clone <repo>
cd gindev
npm install
npm run build
npm install -g .
```

## Quick Start

```bash
# Start the proxy server
gindev start

# Or with custom port
gindev start --port 3333
```

Then open **http://localhost:2712/ui** in your browser to:
- Add providers (OpenRouter, OpenAI, etc.)
- Configure API keys
- Set model mappings
- Switch active provider

## Web UI

The Web UI at `/ui` allows you to:

1. **View Status** - See current port, active profile, logging status
2. **Manage Providers** - Add new providers with name, type, URL, and API key
3. **Switch Providers** - Click "Use" to activate a provider
4. **Model Mappings** - Map Claude model names to provider-specific models

## API Endpoints

When the proxy is running:

### Anthropic Format (for Claude Code CLI)

```
POST /anthropic/v1/messages  # Anthropic Messages API (translated)
GET  /anthropic/v1/models    # List mapped models
POST /v1/messages            # Alias for /anthropic/v1/messages
```

### OpenAI Format (pass-through)

```
POST /openai/v1/chat/completions  # OpenAI Chat Completions (pass-through)
POST /openai/v1/completions       # Legacy completions (pass-through)
GET  /openai/v1/models            # List provider models
POST /v1/chat/completions         # Alias for /openai/v1/chat/completions
```

### Utility

```
GET  /        # Service info
GET  /health  # Health check
GET  /status  # Current status
GET  /ui      # Web UI
```

## Using with Claude Code CLI

Set the Anthropic base URL to point to GINDEV:

```bash
export ANTHROPIC_BASE_URL=http://localhost:2712/anthropic/v1
claude
```

Or with curl:
```bash
curl http://localhost:2712/anthropic/v1/messages \
  -H "Content-Type: application/json" \
  -H "x-api-key: dummy" \
  -d '{"model": "claude-sonnet-4-20250514", "messages": [{"role": "user", "content": "Hello"}], "max_tokens": 100}'
```

## Model Mapping

In the Web UI, you can map Claude model names to provider-specific models:

| Claude Model | Provider Model |
|--------------|----------------|
| haiku | `qwen/qwen-2.5-coder-32b-instruct` |
| sonnet | `moonshotai/kimi-k2` |
| opus | `deepseek/deepseek-r1` |

When a request comes in for `claude-sonnet`, it will be translated to the mapped model.

## Configuration Storage

All configuration is stored in `~/.gindev/`:

```
~/.gindev/
├── config.json       # Main config (port, active profile)
└── profiles/
    └── openrouter.json  # Provider profiles
```

## License

MIT