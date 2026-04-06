/**
 * LLM provider interface — normalized across Claude, Gemini, and OpenAI.
 * Each provider implements streamChat as an AsyncGenerator yielding ProviderEvents.
 */

import type { ProviderEvent, ProviderName } from "../core/types.js";

export type ToolSchema = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};

export type StreamChatParams = {
  messages: Array<{
    role: "user" | "assistant";
    content: unknown;
  }>;
  tools: ToolSchema[];
  systemPrompt: string;
  maxTokens: number;
  abortSignal?: AbortSignal;
};

export interface LLMProvider {
  name: ProviderName;
  model: string;
  contextWindow: number;
  streamChat(params: StreamChatParams): AsyncGenerator<ProviderEvent>;
}

export type ProviderConfig = {
  provider: ProviderName;
  apiKey: string;
  model?: string;
};
