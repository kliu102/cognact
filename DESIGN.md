# cognact — Design Document

**Browser-based Agentic Research Framework**
**知行合一 — The Unity of Knowledge and Action**

**Author:** kunpeng
**Date:** 2026-04-01
**Status:** v0.1 — Working Prototype

---

## 1. Vision

cognact is a **zero-infrastructure, browser-hosted agentic framework** where users provide a high-level goal, and an autonomous AI agent researches, plans, and delivers structured results — all running entirely in the user's browser.

Users bring their own AI subscription (Claude, Gemini, or OpenAI), and the agent works autonomously for as long as needed, using web search, page reading, note-taking, planning, and result compilation to accomplish the goal.

### Why "cognact"?

From Latin *cognitio* (knowledge) + *actio* (action). Embodies 知行合一 — Wang Yangming's philosophical principle that knowledge and action are inseparable. The agent doesn't just research — it synthesizes knowledge into actionable results.

### Example Use Cases

- **Deal hunting:** "Find the cheapest iPhone 16 Pro Max with cashback, coupon codes, and gift card deals from reputable retailers"
- **Travel planning:** "Plan a 2-week Japan trip for March, budget $5000, using my 80K United miles"
- **Market research:** "Analyze the competitive landscape for AI code editors in 2026"
- **Product comparison:** "Compare the top 5 electric SUVs under $60K on range, charging speed, and total cost of ownership"

---

## 2. Architecture

### 2.1 Design Principles

1. **Zero infrastructure.** Everything runs in the browser. No server, no database server, no Docker, no deployment. Users open a static webpage and start working.

2. **BYOK (Bring Your Own Key).** Users provide their own LLM API keys. Keys are stored locally in the browser (localStorage) and sent directly to provider APIs — they never touch any intermediary server.

3. **Domain-agnostic.** The framework has no domain-specific logic. Travel planning, deal hunting, and market research all use the same agent loop, tools, and prompt structure. Domain knowledge comes from the user's goal and optional context blocks.

4. **Long-running resilience.** The agent can run for hundreds of turns. Context compaction automatically summarizes conversation history when approaching the context window limit, allowing indefinite operation.

5. **Real-time visibility.** Every action the agent takes (search, read, note, plan update) streams to the UI in real-time. Users can watch the agent work, review its plan, read its notes, and see the final compiled result.

### 2.2 System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (Single Page App)              │
│                                                          │
│  ┌──────────┐    ┌──────────────────────────────────┐   │
│  │ React UI │◄──►│          useAgentLoop()           │   │
│  │          │    │                                    │   │
│  │ GoalInput│    │  ┌────────────────────────────┐   │   │
│  │ StreamLog│    │  │      Agent Loop             │   │   │
│  │ PlanView │    │  │  while(true):               │   │   │
│  │ Notes    │    │  │    call LLM ──────────────┐ │   │   │
│  │ Result   │    │  │    execute tools          │ │   │   │
│  │ Settings │    │  │    append results         │ │   │   │
│  │          │    │  │    compact if needed       │ │   │   │
│  └──────────┘    │  │    continue or exit        │ │   │   │
│                  │  └────────────────────────────┘ │   │   │
│                  │                                  │   │   │
│                  │  ┌──────────┐  ┌──────────────┐ │   │   │
│                  │  │ Provider │  │    Tools      │ │   │   │
│                  │  │ Adapter  │  │              │ │   │   │
│                  │  │          │  │  web_search  │ │   │   │
│                  │  │ Claude   │  │  web_reader  │ │   │   │
│                  │  │ Gemini   │  │  notepad     │ │   │   │
│                  │  │ OpenAI   │  │  planner     │ │   │   │
│                  │  │          │  │  compile     │ │   │   │
│                  │  └────┬─────┘  └──────────────┘ │   │   │
│                  └───────┼─────────────────────────┘   │   │
│                          │                              │   │
│  ┌───────────────┐       │                              │   │
│  │  IndexedDB    │       │                              │   │
│  │  (tasks,      │       │                              │   │
│  │   notes,      │       │                              │   │
│  │   artifacts)  │       │                              │   │
│  └───────────────┘       │                              │   │
│                          │                              │   │
└──────────────────────────┼──────────────────────────────┘   │
                           │                                   │
                           ▼                                   │
              ┌────────────────────────┐                       │
              │   LLM Provider APIs    │ (direct from browser) │
              │   • api.anthropic.com  │                       │
              │   • generativelanguage │                       │
              │     .googleapis.com    │                       │
              │   • api.openai.com     │                       │
              └────────────────────────┘                       │
                                                               │
              ┌────────────────────────┐                       │
              │   Search / Read APIs   │                       │
              │   • api.tavily.com     │                       │
              │   • CORS proxy → any   │                       │
              │     public webpage     │                       │
              └────────────────────────┘
```

### 2.3 What Changed from Server Architecture

The original design had a Hono/Bun backend server with SQLite, SSE streaming, and Playwright browser automation. The browser-only refactor made these changes:

| Before (server) | After (browser-only) | Why |
|-----------------|---------------------|-----|
| Hono HTTP server | No server | Zero infrastructure |
| SSE streaming | React state via AsyncGenerator | Direct in-process; no network latency |
| SQLite + Drizzle | IndexedDB via `idb` library | Browser-native persistence |
| Playwright browser | `web_reader` tool (fetch + DOMParser) | Playwright requires Node.js |
| Server-side task manager | `useAgentLoop()` React hook | Task lifecycle is client-side state |
| Encrypted API key storage | localStorage (browser-local) | Keys never leave the browser |

**Trade-offs accepted:**
- No Playwright means no JavaScript-rendered pages. The `web_reader` tool fetches raw HTML and parses it. For most research tasks, web search results + raw HTML extraction is sufficient.
- No server means no multi-device sync. Tasks live in the browser where they were created.
- API keys in localStorage are accessible to same-origin JavaScript. Since there's no server and no third-party scripts, this is acceptable for a BYOK tool.

---

## 3. Core Components

### 3.1 Agent Loop (`src/core/agent-loop.ts`)

The agent loop is the heart of cognact. It is an **AsyncGenerator** that yields `StreamEvent` objects consumed by the React UI.

```
agentLoop(params) → AsyncGenerator<StreamEvent>

Loop:
  1. Check context budget → compact if >80% of context window
  2. Stream LLM response via provider
  3. Yield text_delta events (agent thinking)
  4. Collect tool_use blocks
  5. If no tool calls → break (agent is done)
  6. Execute each tool:
     - Validate input via Zod schema
     - Call tool.call(input, context)
     - Yield tool_start and tool_result events
  7. Append tool results to message history
  8. Check abort signal / max turns
  9. Continue loop
```

**Design decisions:**

- **AsyncGenerator over callbacks/events**: Provides natural backpressure, clean cancellation via `return()`, and composability. The consumer (React hook) controls the iteration rate.

- **Inline context compaction**: When estimated tokens exceed 80% of the provider's context window, the loop pauses to summarize older messages via a separate LLM call. The summary replaces old messages, keeping the recent 6 messages intact. This allows indefinite operation.

- **Fail-safe tool execution**: Tool errors are caught and returned as error results to the LLM, which can then adjust its approach. The loop only terminates on LLM API errors or abort signals.

- **Max turns (default 200)**: Safety limit to prevent runaway loops. Can be increased for complex tasks.

### 3.2 Tool System (`src/core/tool.ts`)

Every agent capability is a self-contained tool with a Zod schema, description, and execution function.

```typescript
type ToolDef<TInput> = {
  name: string;
  description: string;          // Shown to the LLM
  inputSchema: z.ZodType<TInput>; // Validates LLM-generated input
  call: (input: TInput, ctx: ToolContext) => Promise<ToolResult>;
  isReadOnly?: boolean;         // Safe defaults to false
};
```

**`buildTool(def)`** fills safe defaults, mirroring the pattern from claude-code's `Tool.ts`.

**`toolToJsonSchema(tool)`** converts Zod schemas to JSON Schema for the LLM API. This is done at registration time and cached.

**`ToolContext`** is the dependency injection bag passed to every tool:
- `taskId` — identifies the current task
- `abortSignal` — for cancellation
- `emit(event)` — side-channel for emitting events (plan updates, notes)
- `getNotes()` / `getPlan()` — read accumulated state from other tools

### 3.3 Tool Catalog

| Tool | Purpose | Read-Only |
|------|---------|-----------|
| `web_search` | Search the web via Tavily API. Returns structured results with titles, URLs, snippets. | Yes |
| `web_reader` | Fetch and parse a web page. Extracts text content via DOMParser. Uses CORS proxies for cross-origin access. Includes SSRF protection. | Yes |
| `notepad` | CRUD for structured research notes. Organized by category with source URLs. Notes accumulate across the session and are available to the compile tool. | No |
| `planner` | Create, read, and update a step-based plan. The agent creates a plan at the start, updates step status as it progresses. Emits plan_update events for real-time UI updates. | No |
| `compile` | Compile accumulated notes and plan into a final structured deliverable. Produces markdown or JSON with sections and sources. Emits an artifact event. | No |

**Tool interaction flow (typical research task):**

```
1. planner.create(steps)     → Plan created with N steps
2. web_search(query)         → Search results
3. web_reader(url)           → Page content
4. notepad.add(finding)      → Note saved
5. planner.update_step(0, "completed")
6. web_search(next query)    → More results
7. web_reader(another url)   → More content
8. notepad.add(...)          → More notes
9. ... (repeat for each plan step)
10. compile(title, sections, sources) → Final result artifact
```

### 3.4 Provider Abstraction (`src/providers/`)

All three LLM providers are normalized to a single interface:

```typescript
interface LLMProvider {
  name: ProviderName;
  model: string;
  contextWindow: number;  // For compaction threshold
  streamChat(params: StreamChatParams): AsyncGenerator<ProviderEvent>;
}
```

**ProviderEvent** is the normalized event type across all providers:
- `{ type: "text_delta", text: string }` — streamed text
- `{ type: "tool_use", id: string, name: string, input: Record<string, unknown> }` — tool call
- `{ type: "message_end", usage: { inputTokens, outputTokens } }` — usage stats

Each provider maps its native streaming format to these events:

| Provider | SDK | Native Format | Browser Support |
|----------|-----|---------------|-----------------|
| Anthropic | `@anthropic-ai/sdk` | `content_block_delta` / `content_block_stop` | `dangerouslyAllowBrowser: true` |
| Google | `@google/generative-ai` | `functionCall` parts in candidates | Native browser support |
| OpenAI | `openai` | `tool_calls` chunks in stream | `dangerouslyAllowBrowser: true` |

### 3.5 User Context System

User context is a **generic key-value system** — domain-agnostic by design.

```typescript
type UserContext = {
  id: string;
  label: string;                    // e.g., "Airline Miles"
  entries: Record<string, string>;  // e.g., { "United MileagePlus": "80,000 miles" }
};
```

Users create named context blocks in Settings. When starting a task, they can attach any combination of context blocks. The selected contexts are injected into the system prompt:

```
## User Context
### Airline Miles
  - United MileagePlus: 80,000 miles
  - Marriott Bonvoy: 50,000 points
### Budget
  - Maximum: $5,000
  - Preferred: Under $3,000
```

This design means the framework never needs domain-specific code. Loyalty programs, dietary restrictions, budget constraints, tool preferences — they're all just user context.

### 3.6 Storage (`src/storage/db.ts`)

Browser persistence via **IndexedDB** using the `idb` library.

**Stores:**
| Store | Key | Indexes | Purpose |
|-------|-----|---------|---------|
| `tasks` | `id` | `by-userId` | Task metadata and serialized event log |
| `notes` | `id` | `by-taskId` | Research notes (persisted from notepad tool) |
| `artifacts` | `id` | `by-taskId` | Compiled results, screenshots |
| `contexts` | `id` | — | User context blocks |

Tasks store a serialized `eventsJson` field containing the full event log. This allows replaying a completed task's execution in the UI.

API keys and UI config live in **localStorage** (simple key-value, no IndexedDB overhead).

### 3.7 React Integration

The `useAgentLoop()` hook is the bridge between the agent loop and React:

```typescript
function useAgentLoop() → {
  events: StreamEvent[];   // Accumulated events for rendering
  status: AgentStatus;     // idle | running | completed | failed
  taskId: string | null;
  start(params): void;     // Begin a new task
  stop(): void;            // Abort the running task
  reset(): void;           // Clear state
}
```

Internally, it:
1. Creates an `AbortController` for cancellation
2. Instantiates the chosen LLM provider with the user's API key
3. Builds the system prompt with attached user context
4. Runs the agent loop AsyncGenerator in a detached async context
5. Accumulates yielded events into React state via `setEvents`
6. Saves the task to IndexedDB on completion/failure

The UI components are purely presentational — they render `events` array slices:
- `StreamLog` — renders all events as a scrolling feed
- `PlanView` — finds the latest `plan_update` event and renders the plan
- `NotesList` — filters `note_added` events
- `ResultView` — filters `artifact` events

---

## 4. System Prompt Design

The system prompt (`src/prompts/system.ts`) follows a structured template:

1. **Identity** — "You are an autonomous research agent"
2. **Methodology** — Plan first, research systematically, take notes, compile results
3. **Tool guidance** — Usage tips for each tool
4. **Output expectations** — Comprehensive, cited, actionable
5. **User context** (dynamic) — Injected from attached context blocks

The prompt is **domain-agnostic**. It does not contain travel-specific, shopping-specific, or any other domain logic. The agent infers the domain from the user's goal and adapts its approach accordingly.

---

## 5. Data Flow

### 5.1 Task Lifecycle

```
User types goal
    │
    ▼
GoalInput → onSubmit(goal, provider, contextIds)
    │
    ▼
useAgentLoop.start({goal, provider, apiKey, model, context})
    │
    ├── Create AbortController
    ├── createProvider(config)
    ├── buildSystemPrompt(context)
    ├── Save task to IndexedDB (status: "running")
    │
    ▼
agentLoop() → AsyncGenerator<StreamEvent>
    │
    ├── yield thinking events ──► setEvents() ──► StreamLog renders
    ├── yield tool_start events ──► StreamLog shows tool card
    ├── yield tool_result events ──► StreamLog shows result
    ├── yield plan_update events ──► PlanView updates
    ├── yield note_added events ──► Notes tab updates
    ├── yield artifact events ──► Result tab updates
    ├── yield compact events ──► StreamLog shows compaction notice
    │
    ▼
Loop ends (no tool calls / abort / max turns)
    │
    ├── yield task_completed
    ├── Save task to IndexedDB (status: "completed", eventsJson)
    ▼
UI shows final state
```

### 5.2 Context Compaction Flow

```
Before each LLM call:
    │
    ├── estimateTokens(messages) → rough token count
    │
    ├── if tokens > contextWindow * 0.8:
    │       │
    │       ├── Split messages into OLD (to summarize) and RECENT (to keep)
    │       ├── Send OLD to LLM with summarization prompt
    │       ├── Replace OLD with [CONTEXT SUMMARY] message
    │       ├── yield compact event
    │       │
    │       └── Continue with compacted messages
    │
    └── else: proceed normally
```

---

## 6. Security Considerations

### 6.1 API Key Safety

- Keys stored in localStorage — accessible only to same-origin JavaScript
- Keys sent directly to provider APIs (api.anthropic.com, etc.) — no intermediary
- No third-party scripts loaded — the app is a self-contained static site
- Keys never appear in URLs or logs

### 6.2 SSRF Protection

The `web_reader` tool validates all URLs before fetching:
- Only `http:` and `https:` protocols allowed
- Blocks localhost, 127.0.0.1, ::1, *.local
- Blocks private IP ranges (10.x, 172.16-31.x, 192.168.x, 169.254.x)
- Blocks cloud metadata endpoints (169.254.169.254, metadata.google.internal)

### 6.3 Content Safety

- Web content is parsed via DOMParser — no script execution
- `<script>`, `<style>`, `<iframe>`, `<svg>` elements stripped before text extraction
- Tool results are truncated to 8KB to prevent context injection via large pages

---

## 7. Deployment

cognact is a static site. Deploy anywhere that serves HTML/JS/CSS:

```bash
# Build
npm run build   # or: bun run build

# Output: dist/
#   index.html
#   assets/
#     index-[hash].js
#     index-[hash].css

# Deploy to any static host:
#   - GitHub Pages
#   - Vercel (zero-config)
#   - Netlify (zero-config)
#   - Cloudflare Pages
#   - Any S3 bucket + CloudFront
#   - Even file:// (with CORS limitations)
```

No environment variables needed for deployment. The Tavily API key is optional — if not set, web search returns an error and the agent adapts.

---

## 8. File Structure

```
cognact/                          (34 files)
├── index.html                    Vite entry point
├── package.json                  Dependencies (React, LLM SDKs, Zod, idb)
├── vite.config.ts                Vite + React plugin
├── tsconfig.json                 TypeScript strict mode
├── tailwind.config.ts            Tailwind CSS
├── postcss.config.js             PostCSS for Tailwind
├── .env.example                  Optional: TAVILY_API_KEY
├── .gitignore
│
└── src/
    ├── main.tsx                  React root
    ├── App.tsx                   Router + config (localStorage)
    │
    ├── core/
    │   ├── agent-loop.ts         The while(true) loop — heart of the system
    │   ├── store.ts              35-line reactive store (from claude-code)
    │   ├── tool.ts               Tool interface + buildTool + Zod→JSON Schema
    │   └── types.ts              All shared types
    │
    ├── providers/
    │   ├── types.ts              LLMProvider interface
    │   ├── anthropic.ts          Claude (dangerouslyAllowBrowser)
    │   ├── google.ts             Gemini (native browser)
    │   ├── openai.ts             GPT (dangerouslyAllowBrowser)
    │   └── index.ts              Factory: createProvider(config)
    │
    ├── tools/
    │   ├── web-search.ts         Tavily API search
    │   ├── web-reader.ts         Fetch + DOMParser page reader
    │   ├── notepad.ts            Structured research notes
    │   ├── planner.ts            Step-based plan manager
    │   └── compile.ts            Final result compiler
    │
    ├── hooks/
    │   └── useAgentLoop.ts       React hook: runs agent loop, manages state
    │
    ├── storage/
    │   └── db.ts                 IndexedDB: tasks, notes, artifacts, contexts
    │
    ├── prompts/
    │   └── system.ts             Domain-agnostic system prompt builder
    │
    ├── components/
    │   ├── GoalInput.tsx          Goal textarea + provider + context selector
    │   ├── TaskView.tsx           Split view: Stream | Plan | Notes | Result
    │   ├── StreamLog.tsx          Real-time event renderer
    │   ├── PlanView.tsx           Plan checklist
    │   ├── ResultView.tsx         Artifact display + copy
    │   └── Settings.tsx           API keys + context blocks editor
    │
    └── styles/
        └── globals.css            Tailwind imports
```

---

## 9. Extension Points

### Adding a New Tool

1. Create `src/tools/my-tool.ts`
2. Define Zod input schema
3. Implement `call(input, ctx)` returning `ToolResult`
4. Export via `buildTool(def)`
5. Add to `ALL_TOOLS` array in `src/hooks/useAgentLoop.ts`

### Adding a New Provider

1. Create `src/providers/my-provider.ts`
2. Implement `LLMProvider` interface with `streamChat()` AsyncGenerator
3. Map provider-native events to `ProviderEvent`
4. Add to factory in `src/providers/index.ts`
5. Add to provider list in `src/components/Settings.tsx`

### Adding Persistence

The `storage/db.ts` module wraps IndexedDB. To add a new data type:
1. Add a store in the `upgrade` handler
2. Add CRUD functions
3. Call from tools or hooks as needed

---

## 10. Limitations and Future Work

### Current Limitations

| Limitation | Cause | Mitigation |
|-----------|-------|------------|
| No JS-rendered pages | No Playwright in browser | web_reader extracts from raw HTML; most content is accessible |
| CORS restrictions | Browser security model | CORS proxies (allorigins, corsproxy.io); Tavily returns pre-extracted content |
| Single-tab operation | Agent loop runs in main thread | Web Workers could parallelize (future) |
| No multi-device sync | Browser-local storage | Could add optional cloud sync layer |
| Token estimation is rough | Character-based heuristic | Could use tiktoken-wasm for accurate counts |

### Future Directions

- **Web Worker agent loop** — Move the loop off the main thread to prevent UI jank during long tool executions
- **Tool plugins** — Allow users to define custom tools via configuration (e.g., custom API integrations)
- **Task history** — Browse and replay past tasks from IndexedDB
- **Collaborative context** — Share context blocks via URL (encoded in hash)
- **Streaming web reader** — Use ReadableStream to process large pages incrementally
- **More providers** — Groq, Mistral, local models via WebLLM
- **PWA** — Service worker for offline access to past results

---

## 11. References

- [claude-code source](../claude-code/) — Agent loop, tool system, store, SSE patterns
- [openclaw source](../openclaw/) — Browser tool schema, SSRF protection, run state machine
- [Anthropic API docs](https://docs.anthropic.com/en/api) — Claude tool use and streaming
- [Google Generative AI SDK](https://ai.google.dev/gemini-api/docs) — Gemini function calling
- [OpenAI API docs](https://platform.openai.com/docs/api-reference) — GPT tool calls
- [Tavily API](https://docs.tavily.com/) — AI-optimized web search
- [idb library](https://github.com/jakearchibald/idb) — IndexedDB with Promises
- Wang Yangming, 传习录 (Instructions for Practical Living) — 知行合一
