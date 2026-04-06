/**
 * Core agent loop — runs entirely in the browser.
 *
 * AsyncGenerator that yields StreamEvents. The React hook consumes these
 * events to update UI state in real-time.
 */

import type { Tool } from "./tool.js";
import { toolToJsonSchema } from "./tool.js";
import type {
  StreamEvent,
  ToolContext,
  ToolResult,
  ContentBlock,
  Note,
  PlanState,
} from "./types.js";
import type { LLMProvider } from "../providers/types.js";
import type { ToolSchema } from "../providers/types.js";

export type AgentLoopParams = {
  taskId: string;
  goal: string;
  systemPrompt: string;
  provider: LLMProvider;
  tools: Tool[];
  maxTurns?: number;
  maxTokens?: number;
  abortSignal: AbortSignal;
};

type ToolUseBlock = {
  id: string;
  name: string;
  input: Record<string, unknown>;
};

/**
 * Estimate token count from messages.
 * Rough: ~4 chars per token for English.
 */
function estimateTokens(messages: Array<{ role: string; content: unknown }>): number {
  let chars = 0;
  for (const msg of messages) {
    chars += typeof msg.content === "string"
      ? msg.content.length
      : JSON.stringify(msg.content).length;
  }
  return Math.ceil(chars / 4);
}

/**
 * Compact messages by summarizing older history.
 */
async function compactMessages(
  messages: Array<{ role: "user" | "assistant"; content: unknown }>,
  provider: LLMProvider,
  keepRecent = 6,
): Promise<{ messages: Array<{ role: "user" | "assistant"; content: unknown }>; summary: string }> {
  if (messages.length <= keepRecent) return { messages, summary: "" };

  const old = messages.slice(0, -keepRecent);
  const recent = messages.slice(-keepRecent);

  const conversationText = old
    .map((m) => `[${m.role}]: ${typeof m.content === "string" ? m.content : JSON.stringify(m.content)}`)
    .join("\n\n---\n\n");

  let summary = "";
  try {
    for await (const event of provider.streamChat({
      messages: [{ role: "user", content: `Summarize this conversation:\n\n${conversationText}` }],
      tools: [],
      systemPrompt: "Produce a structured summary preserving: the original goal, key findings (with URLs), current plan status, notes taken, and decisions made. Be concise but complete.",
      maxTokens: 4096,
    })) {
      if (event.type === "text_delta") summary += event.text;
    }
  } catch {
    summary = `[Summary of ${old.length} previous messages — summarization failed, some context may be lost]`;
  }

  return {
    messages: [
      { role: "user" as const, content: `[CONTEXT SUMMARY]\n\n${summary}\n\n[END SUMMARY]` },
      ...recent,
    ],
    summary,
  };
}

export async function* agentLoop(params: AgentLoopParams): AsyncGenerator<StreamEvent> {
  const {
    taskId,
    goal,
    systemPrompt,
    provider,
    tools,
    maxTurns = 200,
    maxTokens = 8192,
    abortSignal,
  } = params;

  const toolSchemas: ToolSchema[] = tools.map(toolToJsonSchema);
  const toolMap = new Map(tools.map((t) => [t.name, t]));

  const notes: Note[] = [];
  let plan: PlanState | null = null;

  const messages: Array<{ role: "user" | "assistant"; content: unknown }> = [
    { role: "user", content: goal },
  ];

  let turnCount = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  while (true) {
    if (abortSignal.aborted) break;
    if (turnCount >= maxTurns) {
      yield { type: "progress", phase: "limit", detail: `Reached max turns (${maxTurns})` };
      break;
    }

    // Context compaction
    const estimatedTokens = estimateTokens(messages);
    if (estimatedTokens > provider.contextWindow * 0.8) {
      yield { type: "progress", phase: "compacting", detail: "Compacting conversation history..." };
      const { messages: compacted, summary } = await compactMessages(messages, provider);
      messages.length = 0;
      messages.push(...compacted);
      yield { type: "compact", summary };
    }

    // Stream LLM response
    const toolUseBlocks: ToolUseBlock[] = [];
    let assistantText = "";

    try {
      for await (const event of provider.streamChat({
        messages,
        tools: toolSchemas,
        systemPrompt,
        maxTokens,
        abortSignal,
      })) {
        if (abortSignal.aborted) break;

        switch (event.type) {
          case "text_delta":
            assistantText += event.text;
            yield { type: "thinking", text: event.text };
            break;
          case "tool_use":
            toolUseBlocks.push({ id: event.id, name: event.name, input: event.input });
            break;
          case "message_end":
            totalInputTokens += event.usage.inputTokens;
            totalOutputTokens += event.usage.outputTokens;
            break;
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      yield { type: "task_failed", error: `LLM error: ${message}` };
      return;
    }

    // Build assistant content for history
    const assistantContent: ContentBlock[] = [];
    if (assistantText) assistantContent.push({ type: "text", text: assistantText });
    for (const tu of toolUseBlocks) {
      assistantContent.push({ type: "tool_use", id: tu.id, name: tu.name, input: tu.input });
    }
    messages.push({ role: "assistant", content: assistantContent });

    // No tool calls → done
    if (toolUseBlocks.length === 0) break;

    // Execute tools
    const toolResultBlocks: ContentBlock[] = [];

    for (const tu of toolUseBlocks) {
      if (abortSignal.aborted) break;

      yield { type: "tool_start", name: tu.name, input: tu.input };

      const tool = toolMap.get(tu.name);
      let result: ToolResult;

      if (!tool) {
        result = { content: `Unknown tool: ${tu.name}`, isError: true };
      } else {
        const parsed = tool.inputSchema.safeParse(tu.input);
        if (!parsed.success) {
          result = { content: `Invalid input: ${parsed.error.message}`, isError: true };
        } else {
          const toolContext: ToolContext = {
            taskId,
            abortSignal,
            emit: (event: StreamEvent) => {
              if (event.type === "note_added") notes.push(event.note);
              else if (event.type === "plan_update") plan = event.plan;
            },
            getNotes: () => notes,
            getPlan: () => plan,
          };

          try {
            result = await tool.call(parsed.data, toolContext);
          } catch (error) {
            result = { content: `Tool error: ${error instanceof Error ? error.message : String(error)}`, isError: true };
          }
        }
      }

      yield { type: "tool_result", name: tu.name, content: result.content, isError: result.isError };
      toolResultBlocks.push({ type: "tool_result", tool_use_id: tu.id, content: result.content, is_error: result.isError });
    }

    messages.push({ role: "user", content: toolResultBlocks });
    turnCount++;
  }

  yield {
    type: "progress",
    phase: "complete",
    detail: `Finished in ${turnCount} turns (${totalInputTokens} input, ${totalOutputTokens} output tokens)`,
  };
}
