import { useState } from "react";

type Props = {
  providers: string[];
  contexts: Array<{ id: string; label: string; entries: Record<string, string> }>;
  onSubmit: (goal: string, provider: string, contextIds: string[]) => void;
};

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Claude",
  google: "Gemini",
  openai: "GPT",
};

export function GoalInput({ providers, contexts, onSubmit }: Props) {
  const [goal, setGoal] = useState("");
  const [provider, setProvider] = useState(providers[0] || "");
  const [selectedContexts, setSelectedContexts] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || !provider) return;
    onSubmit(goal, provider, selectedContexts);
  };

  const toggleContext = (id: string) => {
    setSelectedContexts((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm text-gray-400 mb-2">What do you want to accomplish?</label>
        <textarea
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder='e.g., "Find the cheapest iPhone 16 Pro Max with cashback, coupon codes, and gift card deals from reputable retailers"'
          className="w-full h-32 bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 resize-none"
          autoFocus
        />
      </div>

      <div className="flex gap-4 items-end">
        <div className="flex-shrink-0">
          <label className="block text-sm text-gray-400 mb-1">AI Provider</label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
            disabled={providers.length === 0}
          >
            {providers.length === 0 && <option value="">No providers configured</option>}
            {providers.map((p) => (
              <option key={p} value={p}>{PROVIDER_LABELS[p] || p}</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={!goal.trim() || !provider}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          Start Research
        </button>
      </div>

      {contexts.length > 0 && (
        <div>
          <label className="block text-sm text-gray-400 mb-2">Attach context (optional)</label>
          <div className="flex flex-wrap gap-2">
            {contexts.map((ctx) => (
              <button
                key={ctx.id}
                type="button"
                onClick={() => toggleContext(ctx.id)}
                className={`px-3 py-1 rounded-full text-sm border transition ${
                  selectedContexts.includes(ctx.id)
                    ? "bg-blue-600 border-blue-500 text-white"
                    : "bg-gray-900 border-gray-700 text-gray-300 hover:border-gray-500"
                }`}
              >
                {ctx.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
