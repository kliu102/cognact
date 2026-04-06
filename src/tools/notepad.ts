/**
 * Notepad tool — structured research note accumulator.
 * Notes persist in memory during the task and are available for the compile step.
 */

import { z } from "zod";
import { buildTool } from "../core/tool.js";
import type { ToolContext, ToolResult, Note } from "../core/types.js";

const inputSchema = z.object({
  action: z.enum(["add", "list", "update", "delete"]),
  id: z.string().optional(),
  category: z.string().optional(),
  title: z.string().optional(),
  content: z.string().optional(),
  sourceUrl: z.string().optional(),
});

type NotepadInput = z.infer<typeof inputSchema>;

// In-memory note storage per task
const taskNotes = new Map<string, Note[]>();

function getTaskNotes(taskId: string): Note[] {
  if (!taskNotes.has(taskId)) {
    taskNotes.set(taskId, []);
  }
  return taskNotes.get(taskId)!;
}

export function clearTaskNotes(taskId: string): void {
  taskNotes.delete(taskId);
}

export const notepadTool = buildTool({
  name: "notepad",
  description:
    "Save, list, update, or delete research notes. Use this to accumulate findings during research. Notes are organized by category and can include source URLs.",
  inputSchema,
  isReadOnly: false,

  async call(input: NotepadInput, ctx: ToolContext): Promise<ToolResult> {
    const notes = getTaskNotes(ctx.taskId);

    switch (input.action) {
      case "add": {
        if (!input.title || !input.content) {
          return { content: "title and content are required for adding a note", isError: true };
        }
        const note: Note = {
          id: crypto.randomUUID().slice(0, 8),
          category: input.category || "general",
          title: input.title,
          content: input.content,
          sourceUrl: input.sourceUrl,
          createdAt: new Date(),
        };
        notes.push(note);
        ctx.emit({ type: "note_added", note });
        return {
          content: `Note added: [${note.id}] "${note.title}" in category "${note.category}"`,
          isError: false,
        };
      }

      case "list": {
        if (notes.length === 0) {
          return { content: "No notes yet.", isError: false };
        }
        const filtered = input.category
          ? notes.filter((n) => n.category === input.category)
          : notes;
        const listing = filtered
          .map(
            (n) =>
              `[${n.id}] (${n.category}) ${n.title}\n  ${n.content.slice(0, 200)}${n.content.length > 200 ? "..." : ""}${n.sourceUrl ? `\n  Source: ${n.sourceUrl}` : ""}`,
          )
          .join("\n\n");
        return { content: `${filtered.length} note(s):\n\n${listing}`, isError: false };
      }

      case "update": {
        if (!input.id) {
          return { content: "id is required for updating a note", isError: true };
        }
        const note = notes.find((n) => n.id === input.id);
        if (!note) {
          return { content: `Note not found: ${input.id}`, isError: true };
        }
        if (input.title) note.title = input.title;
        if (input.content) note.content = input.content;
        if (input.category) note.category = input.category;
        if (input.sourceUrl) note.sourceUrl = input.sourceUrl;
        return { content: `Note updated: [${note.id}] "${note.title}"`, isError: false };
      }

      case "delete": {
        if (!input.id) {
          return { content: "id is required for deleting a note", isError: true };
        }
        const idx = notes.findIndex((n) => n.id === input.id);
        if (idx === -1) {
          return { content: `Note not found: ${input.id}`, isError: true };
        }
        notes.splice(idx, 1);
        return { content: `Note deleted: ${input.id}`, isError: false };
      }
    }
  },
});
