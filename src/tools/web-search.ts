/**
 * Web search tool — Tavily API wrapper for AI-optimized search results.
 */

import { z } from "zod";
import { buildTool } from "../core/tool.js";
import type { ToolContext, ToolResult } from "../core/types.js";

const inputSchema = z.object({
  query: z.string().describe("The search query"),
  maxResults: z.number().min(1).max(10).default(5).optional(),
});

type WebSearchInput = z.infer<typeof inputSchema>;

export const webSearchTool = buildTool({
  name: "web_search",
  description:
    "Search the web for information. Returns structured results with titles, URLs, snippets, and content. Use specific, targeted queries for best results.",
  inputSchema,
  isReadOnly: true,

  async call(input: WebSearchInput, ctx: ToolContext): Promise<ToolResult> {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return {
        content: "TAVILY_API_KEY not configured. Set it in .env to enable web search.",
        isError: true,
      };
    }

    try {
      const response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKey,
          query: input.query,
          max_results: input.maxResults ?? 5,
          include_answer: true,
          include_raw_content: false,
        }),
        signal: ctx.abortSignal,
      });

      if (!response.ok) {
        const text = await response.text();
        return { content: `Search API error (${response.status}): ${text}`, isError: true };
      }

      const data = (await response.json()) as TavilyResponse;

      const parts: string[] = [];

      if (data.answer) {
        parts.push(`**AI Summary:** ${data.answer}\n`);
      }

      if (data.results && data.results.length > 0) {
        parts.push(`**Results (${data.results.length}):**\n`);
        for (const r of data.results) {
          parts.push(`### ${r.title}`);
          parts.push(`URL: ${r.url}`);
          if (r.content) {
            parts.push(r.content.slice(0, 500));
          }
          parts.push("");
        }
      } else {
        parts.push("No results found.");
      }

      return { content: parts.join("\n"), isError: false };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { content: `Search failed: ${message}`, isError: true };
    }
  },
});

type TavilyResponse = {
  answer?: string;
  results: Array<{
    title: string;
    url: string;
    content?: string;
    score?: number;
  }>;
};
