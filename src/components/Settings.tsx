import { useState } from "react";

type AppConfig = {
  apiKeys: Record<string, { key: string; model?: string }>;
  contexts: Array<{ id: string; label: string; entries: Record<string, string> }>;
};

type Props = {
  config: AppConfig;
  onUpdate: (updates: Partial<AppConfig>) => void;
  onBack: () => void;
};

const PROVIDERS = [
  { id: "anthropic", name: "Anthropic (Claude)", defaultModel: "claude-sonnet-4-20250514", models: ["claude-sonnet-4-20250514", "claude-opus-4-20250514"] },
  { id: "google", name: "Google (Gemini)", defaultModel: "gemini-2.5-flash", models: ["gemini-2.5-flash", "gemini-2.5-pro"] },
  { id: "openai", name: "OpenAI (GPT)", defaultModel: "gpt-4o", models: ["gpt-4o", "gpt-4o-mini", "o3-mini"] },
];

export function Settings({ config, onUpdate, onBack }: Props) {
  return (
    <div className="space-y-8 max-w-2xl">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="text-sm text-gray-400 hover:text-white transition">&larr; Back</button>
        <h1 className="text-xl font-bold">Settings</h1>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-200">AI Providers (BYOK)</h2>
        <p className="text-sm text-gray-500">Your API keys stay in your browser — they are never sent to any server.</p>

        {PROVIDERS.map((p) => {
          const current = config.apiKeys[p.id];
          return <APIKeyRow key={p.id} provider={p} currentKey={current?.key || ""} currentModel={current?.model || p.defaultModel}
            onChange={(key, model) => onUpdate({ apiKeys: { ...config.apiKeys, [p.id]: { key, model } } })} />;
        })}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-200">Context Blocks</h2>
        <p className="text-sm text-gray-500">Add custom context the agent can reference (e.g., airline miles, budget, preferences).</p>

        {config.contexts.map((ctx) => (
          <ContextBlock key={ctx.id} context={ctx}
            onUpdate={(updated) => onUpdate({ contexts: config.contexts.map((c) => c.id === ctx.id ? updated : c) })}
            onDelete={() => onUpdate({ contexts: config.contexts.filter((c) => c.id !== ctx.id) })} />
        ))}

        <button onClick={() => onUpdate({ contexts: [...config.contexts, { id: crypto.randomUUID().slice(0, 8), label: "New Context", entries: {} }] })}
          className="text-sm text-blue-400 hover:text-blue-300 transition">+ Add context block</button>
      </section>
    </div>
  );
}

function APIKeyRow({ provider, currentKey, currentModel, onChange }: {
  provider: { id: string; name: string; defaultModel: string; models: string[] };
  currentKey: string; currentModel: string;
  onChange: (key: string, model: string) => void;
}) {
  const [showKey, setShowKey] = useState(false);
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{provider.name}</span>
        {currentKey && <span className="text-xs text-green-400">Connected</span>}
      </div>
      <div className="flex gap-2">
        <input type={showKey ? "text" : "password"} value={currentKey} onChange={(e) => onChange(e.target.value, currentModel)}
          placeholder="API Key" className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500" />
        <button onClick={() => setShowKey(!showKey)} className="text-xs text-gray-400 hover:text-white px-2">{showKey ? "Hide" : "Show"}</button>
      </div>
      <select value={currentModel} onChange={(e) => onChange(currentKey, e.target.value)}
        className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500">
        {provider.models.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
    </div>
  );
}

function ContextBlock({ context, onUpdate, onDelete }: {
  context: { id: string; label: string; entries: Record<string, string> };
  onUpdate: (updated: typeof context) => void; onDelete: () => void;
}) {
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const addEntry = () => { if (!newKey.trim()) return; onUpdate({ ...context, entries: { ...context.entries, [newKey]: newValue } }); setNewKey(""); setNewValue(""); };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <input value={context.label} onChange={(e) => onUpdate({ ...context, label: e.target.value })}
          className="bg-transparent text-sm font-medium text-white focus:outline-none border-b border-transparent focus:border-gray-600" />
        <button onClick={onDelete} className="text-xs text-red-400 hover:text-red-300">Delete</button>
      </div>
      {Object.entries(context.entries).map(([k, v]) => (
        <div key={k} className="flex items-center gap-2 text-sm">
          <span className="text-gray-400 min-w-[120px]">{k}:</span>
          <input value={v} onChange={(e) => onUpdate({ ...context, entries: { ...context.entries, [k]: e.target.value } })}
            className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-white text-sm focus:outline-none" />
          <button onClick={() => { const { [k]: _, ...rest } = context.entries; onUpdate({ ...context, entries: rest }); }}
            className="text-gray-500 hover:text-red-400 text-xs">&times;</button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <input value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="Key"
          className="w-32 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white placeholder-gray-600 focus:outline-none" />
        <input value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="Value" onKeyDown={(e) => e.key === "Enter" && addEntry()}
          className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white placeholder-gray-600 focus:outline-none" />
        <button onClick={addEntry} className="text-xs text-blue-400 hover:text-blue-300">Add</button>
      </div>
    </div>
  );
}
