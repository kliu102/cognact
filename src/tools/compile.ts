/**
 * Compile tool — produces the final structured result from accumulated notes and plan.
 */

import { z } from "zod";
import { buildTool } from "../core/tool.js";
import type { ToolContext, ToolResult, Artifact } from "../core/types.js";

const inputSchema = z.object({
  format: z.enum(["markdown", "json"]).default("markdown"),
  title: z.string().describe("Title for the compiled result"),
  summary: z.string().describe("Executive summary of findings"),
  sections: z.array(
    z.object({
      heading: z.string(),
      content: z.string(),
    }),
  ).describe("Structured sections of the result"),
  sources: z.array(z.string()).optional().describe("List of source URLs referenced"),
});

type CompileInput = z.infer<typeof inputSchema>;

export const compileTool = buildTool({
  name: "compile",
  description:
    "Compile your research notes into a final structured result document. Call this when you have enough research to produce a comprehensive deliverable. Include a title, summary, structured sections, and source URLs.",
  inputSchema,
  isReadOnly: false,

  async call(input: CompileInput, ctx: ToolContext): Promise<ToolResult> {
    let content: string;

    if (input.format === "json") {
      content = JSON.stringify(
        {
          title: input.title,
          summary: input.summary,
          sections: input.sections,
          sources: input.sources,
          notes: ctx.getNotes(),
          plan: ctx.getPlan(),
          compiledAt: new Date().toISOString(),
        },
        null,
        2,
      );
    } else {
      const parts: string[] = [];
      parts.push(`# ${input.title}\n`);
      parts.push(`## Summary\n\n${input.summary}\n`);

      for (const section of input.sections) {
        parts.push(`## ${section.heading}\n\n${section.content}\n`);
      }

      if (input.sources && input.sources.length > 0) {
        parts.push(`## Sources\n`);
        for (const src of input.sources) {
          parts.push(`- ${src}`);
        }
      }

      content = parts.join("\n");
    }

    const artifact: Artifact = {
      id: crypto.randomUUID().slice(0, 8),
      type: "result",
      content,
      createdAt: new Date(),
    };

    ctx.emit({ type: "artifact", artifact });

    return {
      content: `Result compiled: "${input.title}" (${input.sections.length} sections, ${input.format} format)`,
      isError: false,
      artifacts: [artifact],
    };
  },
});
