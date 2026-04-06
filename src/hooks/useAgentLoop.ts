/**
 * React hook that runs the agent loop directly in the browser.
 * Replaces the old SSE-based approach — no server needed.
 */

import { useState, useCallback, useRef } from "react";
import { agentLoop, type AgentLoopParams } from "../core/agent-loop.js";
import { createProvider } from "../providers/index.js";
import { buildSystemPrompt } from "../prompts/system.js";
import { notepadTool } from "../tools/notepad.js";
import { plannerTool } from "../tools/planner.js";
import { webSearchTool } from "../tools/web-search.js";
import { webReaderTool } from "../tools/web-reader.js";
import { compileTool } from "../tools/compile.js";
import type { StreamEvent, UserContext, ProviderName } from "../core/types.js";
import { saveTask } from "../storage/db.js";

const ALL_TOOLS = [notepadTool, plannerTool, webSearchTool, webReaderTool, compileTool];

type AgentStatus = "idle" | "running" | "completed" | "failed";

type StartParams = {
  goal: string;
  provider: ProviderName;
  apiKey: string;
  model?: string;
  context?: UserContext[];
};

export function useAgentLoop() {
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [taskId, setTaskId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const start = useCallback(async (params: StartParams) => {
    // Reset state
    const id = crypto.randomUUID().slice(0, 12);
    setTaskId(id);
    setEvents([]);
    setStatus("running");

    const abortController = new AbortController();
    abortRef.current = abortController;

    const provider = createProvider({
      provider: params.provider,
      apiKey: params.apiKey,
      model: params.model,
    });

    const systemPrompt = buildSystemPrompt(params.context);

    // Save task to IndexedDB
    await saveTask({
      id,
      userId: "local",
      goal: params.goal,
      status: "running",
      provider: params.provider,
      model: provider.model,
      context: params.context || [],
      createdAt: new Date(),
    });

    const loopParams: AgentLoopParams = {
      taskId: id,
      goal: params.goal,
      systemPrompt,
      provider,
      tools: ALL_TOOLS,
      abortSignal: abortController.signal,
    };

    try {
      const collectedEvents: StreamEvent[] = [];

      for await (const event of agentLoop(loopParams)) {
        if (abortController.signal.aborted) break;

        collectedEvents.push(event);
        setEvents((prev) => [...prev, event]);

        if (event.type === "task_failed") {
          setStatus("failed");
          await saveTask({
            id,
            userId: "local",
            goal: params.goal,
            status: "failed",
            provider: params.provider,
            model: provider.model,
            context: params.context || [],
            createdAt: new Date(),
            completedAt: new Date(),
          }, collectedEvents);
          return;
        }
      }

      if (!abortController.signal.aborted) {
        setStatus("completed");
        setEvents((prev) => [
          ...prev,
          { type: "task_completed", result: "Research complete" },
        ]);

        await saveTask({
          id,
          userId: "local",
          goal: params.goal,
          status: "completed",
          provider: params.provider,
          model: provider.model,
          context: params.context || [],
          createdAt: new Date(),
          completedAt: new Date(),
        }, collectedEvents);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setEvents((prev) => [...prev, { type: "task_failed", error: message }]);
      setStatus("failed");
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setStatus("idle");
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setEvents([]);
    setStatus("idle");
    setTaskId(null);
  }, []);

  return { events, status, taskId, start, stop, reset };
}
