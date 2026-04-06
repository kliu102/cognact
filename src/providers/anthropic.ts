/**
 * Anthropic Claude provider — runs directly in the browser.
 * Uses dangerouslyAllowBrowser since the user provides their own API key.
 */

import Anthropic from "@anthropic-ai/sdk";
import type { ProviderEvent } from "../core/types.js";
import type { LLMProvider, StreamChatParams } from "./types.js";

const DEFAULT_MODEL = "claude-sonnet-4-20250514";

export function createAnthropicProvider(apiKey: string, model?: string): LLMProvider {
  const client = new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
  });
  const selectedModel = model || DEFAULT_MODEL;

  return {
    name: "anthropic",
    model: selectedModel,
    contextWindow: 200_000,

    async *streamChat(params: StreamChatParams): AsyncGenerator<ProviderEvent> {
      const response = client.messages.stream({
        model: selectedModel,
        max_tokens: params.maxTokens,
        system: params.systemPrompt,
        messages: params.messages as Anthropic.MessageParam[],
        tools: params.tools as Anthropic.Tool[],
      });

      let currentToolId: string | null = null;
      let currentToolName: string | null = null;
      let currentToolInputJson = "";

      for await (const event of response) {
        if (params.abortSignal?.aborted) break;

        switch (event.type) {
          case "content_block_start": {
            const block = event.content_block;
            if (block.type === "tool_use") {
              currentToolId = block.id;
              currentToolName = block.name;
              currentToolInputJson = "";
            }
            break;
          }

          case "content_block_delta": {
            if (event.delta.type === "text_delta") {
              yield { type: "text_delta", text: event.delta.text };
            } else if (event.delta.type === "input_json_delta") {
              currentToolInputJson += event.delta.partial_json;
            }
            break;
          }

          case "content_block_stop": {
            if (currentToolId && currentToolName) {
              let input: Record<string, unknown> = {};
              try {
                input = JSON.parse(currentToolInputJson);
              } catch {
                input = {};
              }
              yield {
                type: "tool_use",
                id: currentToolId,
                name: currentToolName,
                input,
              };
              currentToolId = null;
              currentToolName = null;
              currentToolInputJson = "";
            }
            break;
          }
        }
      }

      const finalMessage = await response.finalMessage();
      yield {
        type: "message_end",
        usage: {
          inputTokens: finalMessage.usage.input_tokens,
          outputTokens: finalMessage.usage.output_tokens,
        },
      };
    },
  };
}
