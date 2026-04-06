/**
 * Google Gemini provider — runs directly in the browser.
 * Google's generative AI SDK natively supports browser usage.
 */

import { GoogleGenerativeAI, type Part, type Content, type FunctionDeclaration } from "@google/generative-ai";
import type { ProviderEvent } from "../core/types.js";
import type { LLMProvider, StreamChatParams, ToolSchema } from "./types.js";

const DEFAULT_MODEL = "gemini-2.5-flash";

export function createGoogleProvider(apiKey: string, model?: string): LLMProvider {
  const genAI = new GoogleGenerativeAI(apiKey);
  const selectedModel = model || DEFAULT_MODEL;

  return {
    name: "google",
    model: selectedModel,
    contextWindow: 1_000_000,

    async *streamChat(params: StreamChatParams): AsyncGenerator<ProviderEvent> {
      const geminiModel = genAI.getGenerativeModel({
        model: selectedModel,
        systemInstruction: params.systemPrompt,
        tools: [{
          functionDeclarations: params.tools.map(toolToGeminiFunctionDeclaration),
        }],
      });

      const contents = messagesToGeminiContents(params.messages);
      const result = await geminiModel.generateContentStream({ contents });

      let inputTokens = 0;
      let outputTokens = 0;

      for await (const chunk of result.stream) {
        if (params.abortSignal?.aborted) break;

        if (chunk.usageMetadata) {
          inputTokens = chunk.usageMetadata.promptTokenCount ?? 0;
          outputTokens = chunk.usageMetadata.candidatesTokenCount ?? 0;
        }

        const candidate = chunk.candidates?.[0];
        if (!candidate?.content?.parts) continue;

        for (const part of candidate.content.parts) {
          if ("text" in part && part.text) {
            yield { type: "text_delta", text: part.text };
          } else if ("functionCall" in part && part.functionCall) {
            yield {
              type: "tool_use",
              id: `tool_${crypto.randomUUID().slice(0, 8)}`,
              name: part.functionCall.name,
              input: (part.functionCall.args ?? {}) as Record<string, unknown>,
            };
          }
        }
      }

      yield { type: "message_end", usage: { inputTokens, outputTokens } };
    },
  };
}

function toolToGeminiFunctionDeclaration(tool: ToolSchema): FunctionDeclaration {
  return { name: tool.name, description: tool.description, parameters: { ...tool.input_schema } } as FunctionDeclaration;
}

function messagesToGeminiContents(messages: Array<{ role: string; content: unknown }>): Content[] {
  return messages.map((msg) => {
    const role = msg.role === "assistant" ? "model" : "user";
    const parts: Part[] = [];

    if (typeof msg.content === "string") {
      parts.push({ text: msg.content });
    } else if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (block.type === "text") {
          parts.push({ text: block.text });
        } else if (block.type === "tool_use") {
          parts.push({ functionCall: { name: block.name, args: block.input } } as Part);
        } else if (block.type === "tool_result") {
          parts.push({ functionResponse: { name: "tool", response: { content: block.content } } } as Part);
        }
      }
    }

    return { role, parts };
  });
}
