# cognact

**Browser-based Agentic Research Framework**
**知行合一 — The Unity of Knowledge and Action**

A zero-infrastructure, browser-hosted agentic framework where users provide a high-level goal and an autonomous AI agent researches, plans, and delivers structured results — all running entirely in the browser.

## What It Does

Give it a goal. It works autonomously:

1. **Plans** — breaks the goal into research steps
2. **Searches** — finds relevant information across the web
3. **Reads** — extracts content from web pages
4. **Takes Notes** — saves key findings in a structured notepad
5. **Compiles** — synthesizes everything into a final result

### Example Goals

- "Find the cheapest iPhone 16 Pro Max with cashback, coupon codes, and gift card deals"
- "Plan a 2-week Japan trip for March, budget $5000, using my 80K United miles"
- "Analyze the competitive landscape for AI code editors in 2026"
- "Compare the top 5 electric SUVs under $60K on range, charging speed, and total cost"

## Key Features

- **Zero infrastructure** — runs entirely in the browser, no server needed
- **Bring your own AI** — works with Claude, Gemini, or OpenAI (your API key, your quota)
- **Multi-provider** — switch between Anthropic, Google, and OpenAI models
- **Autonomous agent loop** — plans, executes tools, adapts based on results
- **Built-in tools** — web search, page reader, notepad, planner, result compiler
- **Live streaming** — watch the agent think and work in real-time
- **Persistent storage** — tasks and notes saved in IndexedDB

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS** for styling
- **IndexedDB** (via `idb`) for persistent storage
- **Zod** for schema validation
- AI SDKs: `@anthropic-ai/sdk`, `@google/generative-ai`, `openai`

## Tools

| Tool | Description |
|---|---|
| `web_search` | Search the web for information |
| `web_reader` | Read and extract content from a URL |
| `notepad` | Save, list, and manage research notes |
| `planner` | Create and update a multi-step research plan |
| `compile` | Synthesize notes into a final structured result |

## Setup

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
```

Open `http://localhost:5173` in your browser.

### API Keys

Enter your API key in the Settings panel. Keys are stored in your browser's localStorage — never sent to any server except the AI provider's API.

| Provider | Get a key |
|---|---|
| Anthropic (Claude) | [console.anthropic.com](https://console.anthropic.com) |
| Google (Gemini) | [aistudio.google.com](https://aistudio.google.com) |
| OpenAI | [platform.openai.com](https://platform.openai.com) |

## Build

```bash
# Production build
npm run build

# Preview production build
npm run preview
```

Output goes to `dist/`. Deploy the `dist/` folder to any static hosting (Vercel, Netlify, GitHub Pages, etc.).

## Project Structure

```
cognact/
├── src/
│   ├── core/
│   │   ├── agent-loop.ts    # Autonomous agent execution loop
│   │   ├── store.ts         # State management
│   │   ├── tool.ts          # Tool registry and execution
│   │   └── types.ts         # Shared TypeScript types
│   ├── providers/
│   │   ├── anthropic.ts     # Claude API integration
│   │   ├── google.ts        # Gemini API integration
│   │   ├── openai.ts        # OpenAI API integration
│   │   └── types.ts         # Provider interface
│   ├── tools/
│   │   ├── web-search.ts    # Web search tool
│   │   ├── web-reader.ts    # Page content extraction
│   │   ├── notepad.ts       # Note management
│   │   ├── planner.ts       # Research planning
│   │   └── compile.ts       # Result compilation
│   ├── components/
│   │   ├── GoalInput.tsx    # Goal entry form
│   │   ├── PlanView.tsx     # Plan progress display
│   │   ├── TaskView.tsx     # Task management
│   │   ├── StreamLog.tsx    # Real-time agent output
│   │   ├── ResultView.tsx   # Final compiled result
│   │   └── Settings.tsx     # API key configuration
│   ├── hooks/
│   │   └── useAgentLoop.ts  # React hook for agent execution
│   ├── storage/
│   │   └── db.ts            # IndexedDB persistence
│   ├── prompts/
│   │   └── system.ts        # System prompt for the agent
│   ├── styles/              # Tailwind styles
│   ├── App.tsx              # Root component
│   └── main.tsx             # Entry point
├── index.html
├── vite.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

## Philosophy

From Latin *cognitio* (knowledge) + *actio* (action). Embodies 知行合一 — Wang Yangming's principle that knowledge and action are inseparable. The agent doesn't just research — it synthesizes knowledge into actionable results.

## License

MIT
