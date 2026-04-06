/**
 * OpenAI GPT provider — runs directly in the browser.
 * Uses dangerouslyAllowBrowser since the user provides their own API key.
 */

import OpenAI from "openai";
import type { ProviderEvent } from "../core/types.js";
import type { LLMProvider, StreamChatParams, ToolSchema } from "./types.js";

const DEFAULT_MODEL = "gpt-4o";

export function createOpenAIProvider(apiKey: string, model?: string): LLMProvider {
  const client = new OpenAI({
    apiKey,
    dangerouslyAllowBrowser: true,
  });
  const selectedModel = model || DEFAULT_MODEL;

  return {
    name: "openai",
    model: selectedModel,
    contextWindow: 128_000,

    async *streamChat(params: StreamChatParams): AsyncGenerator<ProviderEvent> {
      const messages = messagesToOpenAIFormat(params.messages, params.systemPrompt);
      const tools = params.tools.map(toolToOpenAIFormat);

      const stream = await client.chat.completions.create({
        model: selectedModel,
        max_tokens: params.maxTokens,
        messages,
        tools: tools.length > 0 ? tools : undefined,
        stream: true,
        stream_options: { include_usage: true },
      });

      const toolCallAccumulators = new Map<
        number,
        { id: string; name: string; argumentsJson: string }
      >();

      let inputTokens = 0;
      let outputTokens = 0;

      for await (const chunk of stream) {
        if (params.abortSignal?.aborted) break;

        if (chunk.usage) {
          inputTokens = chunk.usage.prompt_tokens;
          outputTokens = chunk.usage.completion_tokens;
        }

        const choice = chunk.choices?.[0];
        if (!choice) continue;

        const delta = choice.delta;

        if (delta.content) {
          yield { type: "text_delta", text: delta.content };
        }

        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index;
            if (!toolCallAccumulators.has(idx)) {
              toolCallAccumulators.set(idx, { id: tc.id || "", name: tc.function?.name || "", argumentsJson: "" });
            }
            const acc = toolCallAccumulators.get(idx)!;
            if (tc.id) acc.id = tc.id;
            if (tc.function?.name) acc.name = tc.function.name;
            if (tc.function?.arguments) acc.argumentsJson += tc.function.arguments;
          }
        }

        if (choice.finish_reason === "tool_calls" || choice.finish_reason === "stop") {
          for (const [, acc] of toolCallAccumulators) {
            let input: Record<string, unknown> = {};
            try { input = JSON.parse(acc.argumentsJson); } catch {}
            yield { type: "tool_use", id: acc.id, name: acc.name, input };
          }
          toolCallAccumulators.clear();
        }
      }

      yield { type: "message_end", usage: { inputTokens, outputTokens } };
    },
  };
}

function toolToOpenAIFormat(tool: ToolSchema): OpenAI.ChatCompletionTool {
  return {
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.input_schema as Record<string, unknown> },
  };
}

function messagesToOpenAIFormat(
  messages: Array<{ role: string; content: unknown }>,
  systemPrompt: string,
): OpenAI.ChatCompletionMessageParam[] {
  const result: OpenAI.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
  ];

  for (const msg of messages) {
    if (msg.role === "user") {
      if (typeof msg.content === "string") {
        result.push({ role: "user", content: msg.content });
      } else if (Array.isArray(msg.content)) {
        const toolResults = msg.content.filter((b: Record<string, unknown>) => b.type === "tool_result");
        if (toolResults.length > 0) {
          for (const tr of toolResults) {
            result.push({ role: "tool", tool_call_id: tr.tool_use_id, content: tr.content } as OpenAI.ChatCompletionToolMessageParam);
          }
        } else {
          const text = msg.content.filter((b: Record<string, unknown>) => b.type === "text").map((b: Record<string, unknown>) => b.text).join("\n");
          result.push({ role: "user", content: text });
        }
      }
    } else if (msg.role === "assistant") {
      if (typeof msg.content === "string") {
        result.push({ role: "assistant", content: msg.content });
      } else if (Array.isArray(msg.content)) {
        const textParts = msg.content.filter((b: Record<string, unknown>) => b.type === "text");
        const toolUseParts = msg.content.filter((b: Record<string, unknown>) => b.type === "tool_use");
        result.push({
          role: "assistant",
          content: textParts.map((b: Record<string, unknown>) => b.text).join("") || null,
          tool_calls: toolUseParts.length > 0
            ? toolUseParts.map((b: Record<string, unknown>) => ({
                id: b.id as string, type: "function" as const,
                function: { name: b.name as string, arguments: JSON.stringify(b.input) },
              }))
            : undefined,
        } as OpenAI.ChatCompletionAssistantMessageParam);
      }
    }
  }

  return result;
}
