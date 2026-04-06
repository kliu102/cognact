/**
 * Shared types for cognact — the agentic research framework.
 */

// -- Task lifecycle --

export type TaskStatus = "pending" | "running" | "paused" | "completed" | "failed";

export type Task = {
  id: string;
  userId: string;
  goal: string;
  status: TaskStatus;
  provider: ProviderName;
  model: string;
  context: UserContext[];
  createdAt: Date;
  completedAt?: Date;
};

// -- LLM messages --

export type MessageRole = "user" | "assistant" | "tool";

export type Message = {
  role: MessageRole;
  content: MessageContent;
};

export type MessageContent =
  | string
  | ContentBlock[];

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

// -- Provider events (normalized across Claude/Gemini/OpenAI) --

export type ProviderEvent =
  | { type: "text_delta"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "message_end"; usage: { inputTokens: number; outputTokens: number } };

export type ProviderName = "anthropic" | "google" | "openai";

// -- SSE stream events (server → client) --

export type StreamEvent =
  | { type: "thinking"; text: string }
  | { type: "tool_start"; name: string; input: unknown }
  | { type: "tool_result"; name: string; content: string; isError: boolean }
  | { type: "plan_update"; plan: PlanState }
  | { type: "note_added"; note: Note }
  | { type: "progress"; phase: string; detail: string }
  | { type: "compact"; summary: string }
  | { type: "artifact"; artifact: Artifact }
  | { type: "task_completed"; result: string }
  | { type: "task_failed"; error: string }
  | { type: "heartbeat" };

// -- Domain types --

export type PlanStep = {
  title: string;
  status: "pending" | "in_progress" | "completed" | "skipped";
  details?: string;
};

export type PlanState = {
  steps: PlanStep[];
  currentStepIndex: number;
};

export type Note = {
  id: string;
  category: string;
  title: string;
  content: string;
  sourceUrl?: string;
  createdAt: Date;
};

export type Artifact = {
  id: string;
  type: "plan" | "note" | "result" | "screenshot";
  content: string;
  createdAt: Date;
};

// -- User context (generic key-value, domain-agnostic) --

export type UserContext = {
  id: string;
  label: string;
  entries: Record<string, string>;
};

// -- Tool types --

export type ToolResult = {
  content: string;
  isError: boolean;
  artifacts?: Artifact[];
};

export type ToolContext = {
  taskId: string;
  abortSignal: AbortSignal;
  emit: (event: StreamEvent) => void;
  getNotes: () => Note[];
  getPlan: () => PlanState | null;
};
