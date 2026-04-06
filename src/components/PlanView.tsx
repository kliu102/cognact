type PlanStep = { title: string; status: string; details?: string };
type Plan = { steps: PlanStep[]; currentStepIndex: number };

export function PlanView({ plan }: { plan: Plan | null }) {
  if (!plan) return <p className="text-gray-500 text-sm">No plan yet. The agent will create one when it starts.</p>;

  return (
    <div className="space-y-2">
      {plan.steps.map((step, i) => {
        const isCurrent = i === plan.currentStepIndex;
        return (
          <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border transition ${
            isCurrent ? "bg-blue-950/30 border-blue-700" : step.status === "completed" ? "bg-gray-900/50 border-gray-800" : "bg-gray-900 border-gray-800"
          }`}>
            <div className="mt-0.5">
              {step.status === "completed" ? <span className="text-green-400 text-sm">&#10003;</span>
                : step.status === "in_progress" ? <span className="text-blue-400 text-sm animate-pulse">&#9654;</span>
                : step.status === "skipped" ? <span className="text-gray-500 text-sm">&#8212;</span>
                : <span className="text-gray-600 text-sm">&#9675;</span>}
            </div>
            <div className="flex-1">
              <div className={`text-sm font-medium ${
                step.status === "completed" || step.status === "skipped" ? "text-gray-400 line-through" : "text-white"
              }`}>{step.title}</div>
              {step.details && <div className="text-xs text-gray-500 mt-0.5">{step.details}</div>}
            </div>
            <span className="text-xs text-gray-600">{i + 1}</span>
          </div>
        );
      })}
    </div>
  );
}
