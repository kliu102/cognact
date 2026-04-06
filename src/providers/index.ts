/**
 * Provider factory — creates the right LLM provider based on config.
 */

import type { LLMProvider } from "./types.js";
import type { ProviderConfig } from "./types.js";
import { createAnthropicProvider } from "./anthropic.js";
import { createGoogleProvider } from "./google.js";
import { createOpenAIProvider } from "./openai.js";

export function createProvider(config: ProviderConfig): LLMProvider {
  switch (config.provider) {
    case "anthropic":
      return createAnthropicProvider(config.apiKey, config.model);
    case "google":
      return createGoogleProvider(config.apiKey, config.model);
    case "openai":
      return createOpenAIProvider(config.apiKey, config.model);
    default:
      throw new Error(`Unknown provider: ${config.provider}`);
  }
}

export type { LLMProvider, ProviderConfig, StreamChatParams, ToolSchema } from "./types.js";
