# GINDEV Enhancement Architecture Design

**Version:** 2.0 (Final MVP)  
**Author:** Solution Architect  
**Date:** 2026-04-11  
**Status:** Approved - Ready for Implementation

---

## Executive Summary

This document defines the technical architecture for enhancing GINDEV with MVP features:
1. Usage tracking and dashboard (aggregated counters)
2. Test API improvements (templates, curl export)
3. Provider management enhancements
4. UI redesign (moved to root `/`)

**Target:** GINDEV TypeScript (Hono framework)

---

## 1. Usage Tracking System (HIGH Priority)

### 1.1 Architecture Decision: Aggregated Counters Only

**Final MVP Approach:**
- Track aggregated counters (NO per-request logs)
- In-memory counters updated on each request
- Persist to daily JSON files on shutdown or every 100 requests
- Calculate summaries on-demand from file data

**Why:**
- Simple implementation, no per-record storage overhead
- Sufficient for dashboard metric cards
- Easy file rotation (keep last 30 days)

### 1.2 Metrics to Track

```typescript
interface DailyMetrics {
  date: string;             // "2026-04-11"
  
  // Aggregated counters
  requestCount: number;
  inputTokens: number;
  outputTokens: number;
  errorCount: number;
  avgLatencyMs: number;     // Running average
  
  // Per-provider breakdown
  byProvider: Map<string, ProviderMetrics>;
}

interface ProviderMetrics {
  requestCount: number;
  inputTokens: number;
  outputTokens: number;
  errorCount: number;
  avgLatencyMs: number;
}
```

### 1.3 Storage Architecture

```
~/.gindev/
├── config.json            # Existing config
├── profiles/*.json        # Existing profiles
├── metrics/
│   ├── 2026-04-11.json    # Daily aggregated counters
│   ├── 2026-04-10.json
│   └── ...                # Keep last 30 days
```

### 1.4 Implementation Components

```
gindev/src/
├── metrics/
│   ├── collector.ts       # Middleware hook, update counters
│   ├── store.ts           # In-memory counters + daily file persistence
│   └── types.ts           # DailyMetrics, ProviderMetrics types
```

### 1.5 Collection Flow

```
Request → Middleware hook → Start timer (requestStart)
   ↓
Provider call
   ↓
Response → Extract tokens from usage field → Stop timer
   ↓
Update in-memory counters (provider bucket)
   ↓
If counter >= 100: Persist to daily file
```

**Key Integration Points:**
- Wrap the forward functions in `anthropic.ts` and `openai.ts`
- Extract `usage.input_tokens` / `usage.output_tokens` from response
- Calculate latency: `Date.now() - requestStart`

### 1.6 API Endpoints

```typescript
// GET /metrics/summary
// Returns: Current day summary JSON
{
  requestCount: 1234,
  inputTokens: 45200,
  outputTokens: 12300,
  errorCount: 5,
  avgLatencyMs: 234,
  byProvider: {
    "openrouter": { requestCount: 1000, ... },
    "anthropic": { requestCount: 234, ... }
  }
}

// GET /metrics/history?days=7
// Returns: Array of daily metrics for last 7 days
[
  { date: "2026-04-11", requestCount: 1234, ... },
  { date: "2026-04-10", requestCount: 890, ... },
  ...
]
```

---

## 2. Provider Management (HIGH Priority)

### 2.1 New Fields in ProviderProfile

```typescript
interface ProviderProfile {
  name: string;
  type: ProviderType;
  baseUrl: string;
  apiKey: string;
  headers?: Record<string, string>;
  
  // NEW fields
  timeout?: number;         // Override default 120000ms
  enabled: boolean;         // Toggle without delete
  createdAt: string;        // ISO timestamp
  updatedAt: string;        // ISO timestamp
}
```

### 2.2 API Endpoints

Keep existing routes under `/ui/provider` for consistency:

```typescript
// POST /ui/provider (exists - add new fields)
// Body: { name, type, url, key, timeout? }
// Sets enabled=true, createdAt, updatedAt

// PUT /ui/provider/:name (NEW)
// Body: { baseUrl?, apiKey?, timeout?, enabled?, headers? }
// Updates updatedAt timestamp
// Returns: { success } or { error: "Name collision" }

// DELETE /ui/provider/:name (NEW)
// If deleting active profile:
//   - If only one provider: set activeProfile="" + toast warning
//   - If multiple: require selecting new active first (frontend handles)
// Returns: { success }

// POST /ui/profile/:name/use (exists)
// Sets active profile
```

### 2.3 Frontend UX

- **Inline edit**: Click row to edit fields directly in table
- **Delete confirmation**: Modal dialog before delete
- **Enable/disable toggle**: Switch button in table row
- **API key masked**: Show "••••••••" with reveal button
- **Name collision**: Show error toast "Provider 'name' already exists"

---

## 3. Test API Improvements (HIGH Priority)

### 3.1 Built-in Templates (4 hardcoded)

```typescript
const TEST_TEMPLATES = [
  {
    name: "Simple Chat",
    description: "Single user message",
    config: {
      system: "",
      messages: [{ role: "user", content: "Hello, how are you?" }],
      tools: [],
      maxTokens: 100,
      temperature: 0.7,
      stream: false
    }
  },
  {
    name: "Tool Use",
    description: "Example with calculator tool",
    config: {
      system: "You have access to a calculator tool.",
      messages: [{ role: "user", content: "What is 15 * 23?" }],
      tools: [CALCULATOR_TOOL],
      maxTokens: 500,
      temperature: 0.7,
      stream: false
    }
  },
  {
    name: "Multi-Turn",
    description: "2 messages (user + assistant + user)",
    config: {
      system: "",
      messages: [
        { role: "user", content: "What is Python?" },
        { role: "assistant", content: "Python is a programming language..." },
        { role: "user", content: "What are its main features?" }
      ],
      tools: [],
      maxTokens: 200,
      temperature: 0.7,
      stream: false
    }
  },
  {
    name: "Streaming",
    description: "Test SSE streaming",
    config: {
      system: "",
      messages: [{ role: "user", content: "Write a short poem about coding." }],
      tools: [],
      maxTokens: 200,
      temperature: 0.9,
      stream: true
    }
  }
];
```

### 3.2 Predefined Example Tools

```typescript
const CALCULATOR_TOOL = {
  name: "calculator",
  description: "Perform arithmetic calculations",
  input_schema: {
    type: "object",
    properties: {
      expression: { type: "string", description: "Math expression to evaluate" }
    },
    required: ["expression"]
  }
};

const WEATHER_TOOL = {
  name: "get_weather",
  description: "Get current weather for a location",
  input_schema: {
    type: "object",
    properties: {
      location: { type: "string", description: "City name" }
    },
    required: ["location"]
  }
};
```

### 3.3 Curl Export Feature

```typescript
function generateCurlCommand(request: TestRequest, profile: ProviderProfile, usePlaceholder: boolean): string {
  const endpoint = profile.type === "anthropic" 
    ? `${profile.baseUrl}/v1/messages`
    : `${profile.baseUrl}/chat/completions`;
  
  const apiKey = usePlaceholder ? "$API_KEY" : profile.apiKey;
  const authHeader = profile.type === "anthropic" 
    ? `-H "x-api-key: ${apiKey}"`
    : `-H "Authorization: Bearer ${apiKey}"`;
  
  return `curl -X POST "${endpoint}" \
  -H "Content-Type: application/json" \
  ${authHeader} \
  -d '${JSON.stringify(request, null, 2)}'`;
}
```

### 3.4 Test UI Components

```
┌─────────────────────────────────────────────┐
│  Test API                                   │
├─────────────────────────────────────────────┤
│  Template: [Simple Chat ▼] [Load]          │
├─────────────────────────────────────────────┤
│  Model: [claude-sonnet-4-20250514]          │
│  Endpoint: [Anthropic | OpenAI]  Stream: □ │
├─────────────────────────────────────────────┤
│  System Message                             │
│  [textarea]                                 │
├─────────────────────────────────────────────┤
│  Messages                                   │
│  ┌─────────────────────────────────────┐   │
│  │ [User] [textarea]                    │   │
│  │ [+ Add Turn] [- Remove]              │   │
│  └─────────────────────────────────────┘   │
├─────────────────────────────────────────────┤
│  Tools                                      │
│  [Calculator] [Weather] [+ Custom]         │
│  Custom JSON: [textarea]                   │
├─────────────────────────────────────────────┤
│  Settings                                   │
│  Max Tokens: [100]  Temperature: [0.7]     │
├─────────────────────────────────────────────┤
│  [Send Request] [Export as cURL]           │
├─────────────────────────────────────────────┤
│  Response                                   │
│  Time: 234ms                                │
│  [textarea - raw JSON or streaming output] │
└─────────────────────────────────────────────┘
```

---

## 4. Frontend Architecture (MEDIUM Priority)

### 4.1 Route Restructuring

**Current:** `/ui/*` routes  
**New:** Move to root `/`

```typescript
// gindev/src/server/index.ts changes

// OLD:
app.route("/ui", uiRoutes);

// NEW:
app.route("/", dashboardRoutes);    // Dashboard at /
app.route("/providers", providerRoutes);  // Provider management
app.route("/test", testRoutes);     // Test API

// Redirect for backwards compatibility:
app.get("/ui", (c) => c.redirect("/"));
app.get("/ui/*", (c) => c.redirect("/"));
```

### 4.2 Navigation Structure

```
┌─────────────────────────────────────────────┐
│  GINDEV                                     │
│  [Dashboard] [Providers] [Test]             │ ← Top nav bar
├─────────────────────────────────────────────┤
│  [Page content]                             │
└─────────────────────────────────────────────┘
```

### 4.3 Dashboard Page (`/`)

**Layout:**
```
┌─────────────────────────────────────────────┐
│  [Dashboard] [Providers] [Test]             │
├─────────────────────────────────────────────┤
│  Status Bar                                 │
│  Port: 2712 | Active: openrouter | ↑ 2h    │
├─────────────────────────────────────────────┤
│  Quick Stats (metric cards - NO charts)     │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐       │
│  │ Req  │ │In Tok│ │OutTok│ │ Avg  │       │
│  │ 1,234│ │45.2K │ │12.3K │ │ 234ms│       │
│  └──────┘ └──────┘ └──────┘ └──────┘       │
│  ┌──────┐                                   │
│  │Errors│                                   │
│  │  5   │                                   │
│  └──────┘                                   │
├─────────────────────────────────────────────┤
│  Provider Breakdown Table                   │
│  Provider | Requests | Tokens | Errors     │
└─────────────────────────────────────────────┘
```

### 4.4 UI Components

**Loading Spinners (CSS only):**
```css
.spinner {
  border: 3px solid #f3f3f3;
  border-top: 3px solid #007bff;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  animation: spin 1s linear infinite;
}
```

**Toast Notifications:**
```javascript
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}
```

**Confirmation Modal:**
```javascript
function confirmDelete(name) {
  if (confirm(`Delete provider "${name}"?`)) {
    fetch(`/ui/provider/${name}`, { method: 'DELETE' });
  }
}
```

---

## 5. Performance Optimization Strategy

### 5.1 HTTP Connection Pooling (P0)

**Implementation:**
```typescript
// gindev/src/http/clientPool.ts

import { Agent, setGlobalDispatcher } from 'undici';

// Global agent for all requests
const globalAgent = new Agent({
  keepAliveTimeout: 30000,      // 30s keep-alive
  keepAliveMaxTimeout: 60000,   // Max 60s
  connections: 10,              // Max concurrent connections per origin
});

setGlobalDispatcher(globalAgent);

// All fetch() calls now use pooled connections automatically
```

**Benchmark Impact:** 50-200ms per request saved on connection overhead

### 5.2 Caching (Optional Enhancement)

```typescript
// gindev/src/cache/index.ts

const cache = new Map<string, { value: any; expiresAt: number }>();

// Cache provider config for 5 minutes
export function getCachedProfile(name: string): ProviderProfile | null {
  const entry = cache.get(`profile:${name}`);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value;
  }
  return null;
}

export function setCachedProfile(name: string, profile: ProviderProfile): void {
  cache.set(`profile:${name}`, { 
    value: profile, 
    expiresAt: Date.now() + 300000 // 5 minutes
  });
}
```

---

## 6. Module Organization

### 6.1 Final File Structure

```
gindev/src/
├── index.ts              # Entry point
├── cli/
│   ├── index.ts          # CLI commands
│   └── start.ts          # Server start
├── config/
│   ├── index.ts          # Config CRUD (enhanced with new fields)
│   └── schema.ts         # Types (add new fields)
├── metrics/              # NEW
│   ├── collector.ts      # Request middleware hook
│   ├── store.ts          # In-memory counters + file persistence
│   └── types.ts          # DailyMetrics, ProviderMetrics
├── cache/                # NEW (optional)
│   └── index.ts          # Simple TTL cache
├── http/                 # NEW
│   └── clientPool.ts     # Connection pooling setup
├── server/
│   ├── index.ts          # Hono app (route restructuring)
│   ├── middleware/       # NEW
│   │   └── metricsCollector.ts
│   ├── routes/
│   │   ├── anthropic.ts  # Add metrics collection
│   │   ├── openai.ts     # Add metrics collection
│   │   ├── dashboard.ts  # NEW: Dashboard page + metrics API
│   │   ├── providers.ts  # NEW: Provider CRUD UI + API
│   │   └── test.ts       # NEW: Test API UI
│   │   └── ui.ts         # REMOVE or redirect to /
├── translators/
│   ├── anthropic-to-openai.ts
│   ├── openai-to-anthropic.ts
│   └── types.ts
├── templates/            # NEW (constants, not files)
│   ├── testTemplates.ts  # Hardcoded test templates
│   └── tools.ts          # Calculator, Weather tools
```

### 6.2 Template Constants (not files)

Templates are hardcoded TypeScript constants, not HTML files:

```typescript
// gindev/src/templates/testTemplates.ts
export const TEST_TEMPLATES = [...];

// gindev/src/templates/tools.ts
export const CALCULATOR_TOOL = {...};
export const WEATHER_TOOL = {...};
```

---

## 7. Implementation Phases

### Phase 1: Usage Tracking (HIGH)
1. Add metrics module (collector, store, types)
2. Wrap request handlers with timing/token extraction
3. Create `/metrics/summary` and `/metrics/history` endpoints
4. Add metric cards to dashboard

### Phase 2: Provider Management (HIGH)
1. Add new fields to ProviderProfile schema
2. Implement PUT/DELETE endpoints
3. Add inline edit UI in providers table
4. Add enable/disable toggle

### Phase 3: Test API (HIGH)
1. Create test templates constants
2. Implement tool definitions (Calculator, Weather)
3. Add curl export function
4. Build test UI with multi-turn support

### Phase 4: UI Restructuring (MEDIUM)
1. Move routes from `/ui` to root `/`
2. Create top navigation bar
3. Add toast notifications
4. Add confirmation dialogs

### Phase 5: Performance (HIGH)
1. Add undici connection pooling
2. Optional: Add profile caching

---

## 8. API Route Summary

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/` | GET | Dashboard page |
| `/providers` | GET | Provider management page |
| `/test` | GET | Test API page |
| `/metrics/summary` | GET | Current day metrics JSON |
| `/metrics/history?days=7` | GET | Last N days metrics |
| `/ui/provider` | POST | Create provider (enhanced) |
| `/ui/provider/:name` | PUT | Update provider (NEW) |
| `/ui/provider/:name` | DELETE | Delete provider (NEW) |
| `/ui/profile/:name/use` | POST | Set active profile (exists) |
| `/anthropic/v1/messages` | POST | Anthropic endpoint (enhanced) |
| `/openai/v1/chat/completions` | POST | OpenAI endpoint (enhanced) |

---

## 9. Deferred Features (NOT in MVP)

| Feature | Reason |
|---------|--------|
| Cost calculation | Requires pricing data, deferred |
| SQLite storage | JSON files sufficient for MVP |
| Charts | Metric cards sufficient for MVP |
| API key validation | Adds complexity, accept any string |
| Test connection | Requires provider-specific logic |
| Saved test configs storage | Templates hardcoded sufficient |
| Per-request log history | Aggregated counters only |

---

## 10. Final Decisions Summary

| Component | Decision | Rationale |
|-----------|----------|-----------|
| Metrics storage | Daily JSON files | Simple, aggregated counters only |
| Dashboard | Metric cards | NO charts for MVP |
| Templates | Hardcoded constants | 4 built-in templates |
| Tools | Calculator + Weather | 2 example tools |
| Curl export | `$API_KEY` placeholder | Security, copyable |
| Provider edit | Inline table edit | Simple UX |
| Navigation | Top nav bar | Flexbox responsive |
| Connection pooling | Undici global agent | 50-200ms improvement |
| Frontend | Inline HTML | No framework, CLI simplicity |

---

**Document Status:** FINAL - Approved by PM  
**Ready for:** Frontend (#6) and Performance (#3) implementation