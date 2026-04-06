/**
 * Web reader tool — fetches and extracts content from web pages.
 * Replaces the Playwright browser tool for the browser-only architecture.
 * Uses a CORS proxy for cross-origin requests.
 */

import { z } from "zod";
import { buildTool } from "../core/tool.js";
import type { ToolContext, ToolResult } from "../core/types.js";

const inputSchema = z.object({
  url: z.string().describe("The URL to fetch and read"),
  selector: z.string().optional().describe("CSS selector to extract specific content (optional)"),
});

type WebReaderInput = z.infer<typeof inputSchema>;

// Public CORS proxies — fallback chain
const CORS_PROXIES = [
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
];

export const webReaderTool = buildTool({
  name: "web_reader",
  description:
    "Fetch and read the content of a web page. Returns the text content extracted from the HTML. Use this to read pages found via web_search. Provide a CSS selector to extract specific parts of the page.",
  inputSchema,
  isReadOnly: true,

  async call(input: WebReaderInput, ctx: ToolContext): Promise<ToolResult> {
    // SSRF protection
    const urlCheck = validateUrl(input.url);
    if (!urlCheck.safe) {
      return { content: `Blocked URL: ${urlCheck.reason}`, isError: true };
    }

    // Try fetching through CORS proxies
    let html: string | null = null;
    let lastError = "";

    for (const proxyFn of CORS_PROXIES) {
      try {
        const proxyUrl = proxyFn(input.url);
        const response = await fetch(proxyUrl, {
          signal: ctx.abortSignal,
          headers: { Accept: "text/html,application/xhtml+xml,*/*" },
        });

        if (!response.ok) {
          lastError = `HTTP ${response.status}`;
          continue;
        }

        html = await response.text();
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        continue;
      }
    }

    if (!html) {
      return { content: `Failed to fetch ${input.url}: ${lastError}`, isError: true };
    }

    // Parse HTML and extract text
    const doc = new DOMParser().parseFromString(html, "text/html");

    // Remove script and style elements
    for (const el of doc.querySelectorAll("script, style, noscript, svg, iframe")) {
      el.remove();
    }

    let text: string;
    if (input.selector) {
      const el = doc.querySelector(input.selector);
      text = el?.textContent?.trim() || `No content found for selector: ${input.selector}`;
    } else {
      // Extract main content — try common content selectors first
      const mainEl =
        doc.querySelector("main") ||
        doc.querySelector("article") ||
        doc.querySelector('[role="main"]') ||
        doc.querySelector(".content") ||
        doc.querySelector("#content") ||
        doc.body;

      text = mainEl?.textContent?.trim() || "No readable content found";
    }

    // Clean up whitespace
    text = text
      .replace(/\s+/g, " ")
      .replace(/\n\s*\n/g, "\n\n")
      .trim();

    // Extract page title
    const title = doc.querySelector("title")?.textContent?.trim() || "";

    // Extract meta description
    const metaDesc =
      doc.querySelector('meta[name="description"]')?.getAttribute("content") || "";

    const parts: string[] = [];
    if (title) parts.push(`# ${title}`);
    if (metaDesc) parts.push(`> ${metaDesc}`);
    parts.push(`URL: ${input.url}`);
    parts.push("");
    parts.push(truncate(text, 8000));

    return { content: parts.join("\n"), isError: false };
  },
});

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + `\n\n... (truncated, ${text.length} total chars)`;
}

function validateUrl(url: string): { safe: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { safe: false, reason: "Invalid URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { safe: false, reason: `Blocked protocol: ${parsed.protocol}` };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname === "::1" ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("169.254.") ||
    hostname === "metadata.google.internal"
  ) {
    return { safe: false, reason: "Blocked: private/local address" };
  }

  return { safe: true };
}
