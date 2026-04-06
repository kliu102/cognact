/**
 * Tool interface and buildTool factory — simplified from claude-code's Tool.ts pattern.
 *
 * Each tool defines its name, description, Zod input schema, and a call function.
 * The buildTool factory fills safe defaults.
 */

import { z } from "zod";
import type { ToolContext, ToolResult } from "./types.js";

export type ToolDef<TInput = unknown> = {
  name: string;
  description: string;
  inputSchema: z.ZodType<TInput>;
  call: (input: TInput, ctx: ToolContext) => Promise<ToolResult>;
  isReadOnly?: boolean;
};

export type Tool<TInput = unknown> = Required<ToolDef<TInput>>;

/**
 * Build a tool with safe defaults. Mirrors claude-code's buildTool pattern.
 */
export function buildTool<TInput>(def: ToolDef<TInput>): Tool<TInput> {
  return {
    isReadOnly: false,
    ...def,
  };
}

/**
 * Convert a Tool's Zod schema to JSON Schema for sending to the LLM.
 */
export function toolToJsonSchema(tool: Tool): {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
} {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: zodToJsonSchema(tool.inputSchema),
  };
}

/**
 * Minimal Zod-to-JSON-Schema converter for tool input schemas.
 * Handles the common shapes: object, string, number, boolean, enum, array, optional.
 */
function zodToJsonSchema(schema: z.ZodType): Record<string, unknown> {
  // Unwrap ZodOptional / ZodDefault
  if (schema instanceof z.ZodOptional) {
    return zodToJsonSchema(schema.unwrap());
  }
  if (schema instanceof z.ZodDefault) {
    return zodToJsonSchema(schema.removeDefault());
  }

  if (schema instanceof z.ZodString) {
    return { type: "string" };
  }
  if (schema instanceof z.ZodNumber) {
    return { type: "number" };
  }
  if (schema instanceof z.ZodBoolean) {
    return { type: "boolean" };
  }
  if (schema instanceof z.ZodEnum) {
    return { type: "string", enum: schema.options };
  }
  if (schema instanceof z.ZodArray) {
    return { type: "array", items: zodToJsonSchema(schema.element) };
  }
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      const fieldSchema = value as z.ZodType;
      properties[key] = zodToJsonSchema(fieldSchema);

      // A field is required if it's not optional
      if (!(fieldSchema instanceof z.ZodOptional)) {
        required.push(key);
      }
    }

    return {
      type: "object",
      properties,
      ...(required.length > 0 ? { required } : {}),
    };
  }

  // Fallback
  return { type: "string" };
}
