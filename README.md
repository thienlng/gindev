# GINDEV

A CLI tool for managing LLM API proxies with format translation between Anthropic and OpenAI formats.

## Features

- **Dual Endpoints**: `/v1/openai/*` for OpenAI-compatible format, `/v1/anthropic/*` for Anthropic-compatible format
- **Multi-provider Profiles**: Configure multiple LLM providers with model mappings
- **Format Translation**: Automatic translation between Anthropic and OpenAI API formats
- **Streaming Support**: SSE streaming with proper event translation
- **Tool/Function Calling**: Support for Anthropic tool_use and OpenAI function calling
- **Local Storage**: All configuration stored in `~/.gindev/`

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
# Initialize
gindev init

# Add a provider (e.g., OpenRouter)
gindev provider add openrouter --type openai-compatible --url https://openrouter.ai/api/v1 --key YOUR_API_KEY

# Map model names (optional)
gindev provider map openrouter sonnet moonshotai/kimi-k2
gindev provider map openrouter haiku qwen/qwen-2.5-coder-32b-instruct

# Activate provider
gindev provider use openrouter

# Start proxy server
gindev start
```

## CLI Commands

### Configuration

```bash
gindev init                    # Initialize GINDEV
gindev config show             # Show current configuration
gindev config set port 2712    # Set configuration value
gindev config set logging true # Enable logging
```

### Provider Management

```bash
gindev provider add <name> --type <type> --url <url> --key <key>  # Add provider
gindev provider list                                               # List providers
gindev provider show <name>                                        # Show provider details
gindev provider update <name> --key <key>                          # Update provider
gindev provider map <name> <claude> <provider>                     # Map model
gindev provider unmap <name> <claude>                              # Remove mapping
gindev provider use <name>                                         # Switch active provider
gindev provider remove <name>                                      # Remove provider
```

### Server

```bash
gindev start                    # Start proxy on default port (2712)
gindev start --port 3333        # Start on custom port
gindev start --profile <name>   # Start with specific provider
```

## API Endpoints

When the proxy is running, it exposes these endpoints:

### Anthropic Format (for Claude Code CLI)

```
POST /v1/anthropic/messages  # Anthropic Messages API (translated)
GET  /v1/anthropic/models    # List mapped models
POST /v1/messages            # Alias for /v1/anthropic/messages
```

### OpenAI Format (pass-through)

```
POST /v1/openai/chat/completions  # OpenAI Chat Completions (pass-through)
POST /v1/openai/completions       # Legacy completions (pass-through)
GET  /v1/openai/models            # List provider models
POST /v1/chat/completions         # Alias for /v1/openai/chat/completions
```

### Utility

```
GET  /         # Service info
GET  /health   # Health check
GET  /status   # Current status
```

## Using with Claude Code CLI

Set the Anthropic base URL to point to GINDEV:

```bash
export ANTHROPIC_BASE_URL=http://localhost:2712/v1/anthropic
claude
```

## Configuration Storage

All configuration is stored in `~/.gindev/`:

```
~/.gindev/
├── config.json       # Main config (port, active profile)
└── profiles/
    └── openrouter.json  # Provider profiles
```

## Model Mapping

GINDEV can map Claude model names to provider-specific models:

```bash
gindev provider map openrouter haiku qwen/qwen-2.5-coder-32b-instruct
gindev provider map openrouter sonnet moonshotai/kimi-k2
gindev provider map openrouter opus deepseek/deepseek-r1
```

When a request comes in for `claude-sonnet`, it will be translated to `moonshotai/kimi-k2`.

## License

MIT