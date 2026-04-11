# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

GINDEV is a CLI tool that acts as an LLM API proxy, translating between Anthropic and OpenAI formats. It's written in TypeScript and distributed as an npm package.

## Key Commands

```bash
npm run build      # Compile TypeScript to dist/
npm run dev        # Development mode with watch (tsx watch)
npm run start      # Run compiled server
npm install -g .   # Install globally as CLI tool
```

## Architecture

### Core Flow

1. **Request arrives** at `/anthropic/v1/messages` or `/openai/v1/chat/completions`
2. **Anthropic route**: Translates request via `anthropicToOpenAI()`, forwards to provider, translates response via `openaiToAnthropic()`
3. **OpenAI route**: Pass-through to provider (no translation)
4. **Streaming**: SSE events translated with proper block management (thinking, text, tool_use)

### Key Files

| Path | Purpose |
|------|---------|
| `src/index.ts` | Entry point, CLI program |
| `src/server/index.ts` | Hono app, route mounting, server startup |
| `src/server/routes/anthropic.ts` | Anthropic format endpoint + streaming |
| `src/server/routes/openai.ts` | OpenAI format pass-through |
| `src/server/routes/ui.ts` | Web UI for provider management |
| `src/translators/anthropic-to-openai.ts` | Request format conversion |
| `src/translators/openai-to-anthropic.ts` | Response format conversion |
| `src/translators/types.ts` | Shared type definitions |
| `src/config/index.ts` | Config CRUD (stored in ~/.gindev/) |
| `src/config/schema.ts` | Config type definitions |

### Format Translation

**Anthropic → OpenAI:**
- `system` field → first message with `role: "system"`
- `content` array → string content
- `tool_use` blocks → `tool_calls` array
- `tool_result` blocks → `role: "tool"` messages
- `thinking` blocks → `reasoning_content` field
- `input_schema` → `parameters`

**OpenAI → Anthropic:**
- `reasoning`/`reasoning_content` → `thinking` block
- `content` → `text` block
- `tool_calls` → `tool_use` blocks
- `finish_reason` mapping: `stop`→`end_turn`, `length`→`max_tokens`, `tool_calls`→`tool_use`

### Streaming Event Sequence

```
message_start → content_block_start → content_block_delta (N times) → content_block_stop → message_delta → message_stop
```

Critical: Use `messageStopSent` and `currentBlockClosed` flags to prevent duplicate events. Reference: https://github.com/1rgs/claude-code-proxy

### Config Storage

All data in `~/.gindev/`:
- `config.json` - Main config (port, activeProfile)
- `profiles/*.json` - Provider profiles (name, baseUrl, apiKey)

### Provider Types

- `openai-compatible` - Uses `/chat/completions` endpoint
- `anthropic` - Uses Anthropic format directly (future support)

## Endpoints

- `/anthropic/v1/messages` - Anthropic Messages API (translated)
- `/openai/v1/chat/completions` - OpenAI Chat Completions (pass-through)
- `/ui` - Web UI for provider management and testing
- `/status` - JSON status info

## Model Handling

Model names pass through directly to provider (no mapping). User can specify any model name in requests.

## Testing with Claude Code CLI

```bash
export ANTHROPIC_BASE_URL=http://localhost:2712/anthropic/v1
claude
```

API key header: Use `x-api-key` (Anthropic style), value is ignored - GINDEV uses stored provider key.