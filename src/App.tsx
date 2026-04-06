import { useState } from "react";
import { GoalInput } from "./components/GoalInput.js";
import { TaskView } from "./components/TaskView.js";
import { Settings } from "./components/Settings.js";
import { useAgentLoop } from "./hooks/useAgentLoop.js";
import type { ProviderName } from "./core/types.js";

type View = "home" | "task" | "settings";

type AppConfig = {
  apiKeys: Record<string, { key: string; model?: string }>;
  contexts: Array<{ id: string; label: string; entries: Record<string, string> }>;
};

const DEFAULT_CONFIG: AppConfig = { apiKeys: {}, contexts: [] };

function loadConfig(): AppConfig {
  try {
    const stored = localStorage.getItem("cognact-config");
    if (stored) return { ...DEFAULT_CONFIG, ...JSON.parse(stored) };
  } catch {}
  return DEFAULT_CONFIG;
}

function saveConfig(config: AppConfig) {
  localStorage.setItem("cognact-config", JSON.stringify(config));
}

export function App() {
  const [config, setConfig] = useState<AppConfig>(loadConfig);
  const [view, setView] = useState<View>("home");
  const agent = useAgentLoop();

  const updateConfig = (updates: Partial<AppConfig>) => {
    const next = { ...config, ...updates };
    setConfig(next);
    saveConfig(next);
  };

  const providers = Object.keys(config.apiKeys).filter((k) => config.apiKeys[k]?.key);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => { setView("home"); agent.reset(); }}
          className="text-lg font-bold tracking-tight hover:text-white transition"
        >
          cognact <span className="text-gray-500 text-sm font-normal ml-1">知行合一</span>
        </button>
        <div className="flex gap-3">
          {agent.status === "running" && (
            <button
              onClick={agent.stop}
              className="text-sm text-red-400 hover:text-red-300 px-3 py-1 rounded border border-red-800 hover:border-red-600 transition"
            >
              Stop
            </button>
          )}
          <button
            onClick={() => setView("settings")}
            className="text-sm text-gray-400 hover:text-white px-3 py-1 rounded border border-gray-700 hover:border-gray-500 transition"
          >
            Settings
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 p-6 max-w-6xl mx-auto w-full">
        {view === "settings" && (
          <Settings config={config} onUpdate={updateConfig} onBack={() => setView("home")} />
        )}

        {view === "home" && (
          <div className="space-y-8">
            {providers.length === 0 && (
              <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-4 text-yellow-200 text-sm">
                No API keys configured.{" "}
                <button onClick={() => setView("settings")} className="underline hover:text-yellow-100">
                  Add one in Settings
                </button>{" "}
                to get started.
              </div>
            )}

            <GoalInput
              providers={providers}
              contexts={config.contexts}
              onSubmit={async (goal, provider, contextIds) => {
                const keyConfig = config.apiKeys[provider];
                if (!keyConfig) return;

                const selectedContexts = config.contexts.filter((c) => contextIds.includes(c.id));

                setView("task");
                agent.start({
                  goal,
                  provider: provider as ProviderName,
                  apiKey: keyConfig.key,
                  model: keyConfig.model,
                  context: selectedContexts,
                });
              }}
            />
          </div>
        )}

        {view === "task" && (
          <TaskView
            events={agent.events}
            status={agent.status}
            onBack={() => { setView("home"); agent.reset(); }}
          />
        )}
      </main>
    </div>
  );
}
