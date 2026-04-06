/**
 * Planner tool — step-based plan management.
 * The agent creates a plan at the start, updates steps as it progresses.
 * Plan state is emitted as SSE events so the UI can show real-time progress.
 */

import { z } from "zod";
import { buildTool } from "../core/tool.js";
import type { ToolContext, ToolResult, PlanState, PlanStep } from "../core/types.js";

const stepSchema = z.object({
  title: z.string(),
  status: z.enum(["pending", "in_progress", "completed", "skipped"]).default("pending"),
  details: z.string().optional(),
});

const inputSchema = z.object({
  action: z.enum(["create", "read", "update_step", "add_step", "mark_complete"]),
  steps: z.array(stepSchema).optional(),
  stepIndex: z.number().optional(),
  status: z.enum(["pending", "in_progress", "completed", "skipped"]).optional(),
  details: z.string().optional(),
  title: z.string().optional(),
});

type PlannerInput = z.infer<typeof inputSchema>;

// In-memory plan storage per task
const taskPlans = new Map<string, PlanState>();

export function clearTaskPlan(taskId: string): void {
  taskPlans.delete(taskId);
}

export const plannerTool = buildTool({
  name: "planner",
  description:
    "Create, read, and update a structured task plan. Create a plan at the start of every task. Update step status as you progress. The user sees the plan in real-time.",
  inputSchema,
  isReadOnly: false,

  async call(input: PlannerInput, ctx: ToolContext): Promise<ToolResult> {
    switch (input.action) {
      case "create": {
        if (!input.steps || input.steps.length === 0) {
          return { content: "steps are required for creating a plan", isError: true };
        }
        const plan: PlanState = {
          steps: input.steps.map((s) => ({
            title: s.title,
            status: s.status || "pending",
            details: s.details,
          })),
          currentStepIndex: 0,
        };
        taskPlans.set(ctx.taskId, plan);
        ctx.emit({ type: "plan_update", plan });
        return {
          content: `Plan created with ${plan.steps.length} steps:\n${formatPlan(plan)}`,
          isError: false,
        };
      }

      case "read": {
        const plan = taskPlans.get(ctx.taskId);
        if (!plan) {
          return { content: "No plan exists yet. Create one first.", isError: false };
        }
        return { content: formatPlan(plan), isError: false };
      }

      case "update_step": {
        const plan = taskPlans.get(ctx.taskId);
        if (!plan) {
          return { content: "No plan exists yet. Create one first.", isError: true };
        }
        if (input.stepIndex === undefined || input.stepIndex < 0 || input.stepIndex >= plan.steps.length) {
          return { content: `Invalid step index: ${input.stepIndex}. Plan has ${plan.steps.length} steps (0-indexed).`, isError: true };
        }
        const step = plan.steps[input.stepIndex];
        if (input.status) step.status = input.status;
        if (input.details) step.details = input.details;
        if (input.title) step.title = input.title;

        // Auto-advance currentStepIndex
        if (input.status === "completed" || input.status === "skipped") {
          const nextPending = plan.steps.findIndex(
            (s, i) => i > input.stepIndex! && s.status === "pending",
          );
          if (nextPending !== -1) {
            plan.currentStepIndex = nextPending;
          }
        }

        ctx.emit({ type: "plan_update", plan });
        return {
          content: `Step ${input.stepIndex} updated: "${step.title}" → ${step.status}`,
          isError: false,
        };
      }

      case "add_step": {
        const plan = taskPlans.get(ctx.taskId);
        if (!plan) {
          return { content: "No plan exists yet. Create one first.", isError: true };
        }
        if (!input.title) {
          return { content: "title is required for adding a step", isError: true };
        }
        const newStep: PlanStep = {
          title: input.title,
          status: "pending",
          details: input.details,
        };
        plan.steps.push(newStep);
        ctx.emit({ type: "plan_update", plan });
        return {
          content: `Step added at index ${plan.steps.length - 1}: "${newStep.title}"`,
          isError: false,
        };
      }

      case "mark_complete": {
        const plan = taskPlans.get(ctx.taskId);
        if (!plan) {
          return { content: "No plan exists yet.", isError: true };
        }
        // Mark all remaining steps as completed
        for (const step of plan.steps) {
          if (step.status === "pending" || step.status === "in_progress") {
            step.status = "completed";
          }
        }
        ctx.emit({ type: "plan_update", plan });
        return { content: "All steps marked as completed.", isError: false };
      }
    }
  },
});

function formatPlan(plan: PlanState): string {
  return plan.steps
    .map((s, i) => {
      const marker =
        s.status === "completed" ? "[x]"
        : s.status === "in_progress" ? "[>]"
        : s.status === "skipped" ? "[-]"
        : "[ ]";
      const current = i === plan.currentStepIndex ? " ← current" : "";
      return `${i}. ${marker} ${s.title}${s.details ? ` (${s.details})` : ""}${current}`;
    })
    .join("\n");
}
