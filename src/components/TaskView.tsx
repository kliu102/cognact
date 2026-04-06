import { useState } from "react";
import { StreamLog } from "./StreamLog.js";
import { PlanView } from "./PlanView.js";
import { ResultView } from "./ResultView.js";
import type { StreamEvent } from "../core/types.js";

type Props = {
  events: StreamEvent[];
  status: string;
  onBack: () => void;
};

type Tab = "stream" | "plan" | "notes" | "result";

export function TaskView({ events, status, onBack }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("stream");

  const plan = getLatestPlan(events);
  const notes = getNotes(events);
  const artifacts = getArtifacts(events);
  const isRunning = status === "running";
  const isCompleted = events.some((e) => e.type === "task_completed");
  const isFailed = events.some((e) => e.type === "task_failed");

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "stream", label: "Live" },
    { id: "plan", label: "Plan", count: plan?.steps?.length },
    { id: "notes", label: "Notes", count: notes.length },
    { id: "result", label: "Result", count: artifacts.length },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="text-sm text-gray-400 hover:text-white transition">
          &larr; Back
        </button>
        <div className="flex items-center gap-3">
          <span className={`inline-block w-2 h-2 rounded-full ${
            isRunning ? "bg-green-500 animate-pulse" : isCompleted ? "bg-blue-500" : isFailed ? "bg-red-500" : "bg-gray-500"
          }`} />
          <span className="text-sm text-gray-400">
            {isRunning ? "Running" : isCompleted ? "Completed" : isFailed ? "Failed" : "Idle"}
          </span>
        </div>
      </div>

      <div className="flex gap-1 border-b border-gray-800">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
              activeTab === tab.id ? "border-blue-500 text-white" : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className="ml-1.5 text-xs bg-gray-800 px-1.5 py-0.5 rounded-full">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      <div className="min-h-[60vh]">
        {activeTab === "stream" && <StreamLog events={events} />}
        {activeTab === "plan" && <PlanView plan={plan} />}
        {activeTab === "notes" && <NotesList notes={notes} />}
        {activeTab === "result" && <ResultView artifacts={artifacts} />}
      </div>
    </div>
  );
}

function getLatestPlan(events: StreamEvent[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i] as Record<string, unknown>;
    if (e.type === "plan_update") return e.plan as { steps: Array<{ title: string; status: string; details?: string }>; currentStepIndex: number };
  }
  return null;
}

function getNotes(events: StreamEvent[]) {
  return events
    .filter((e) => e.type === "note_added")
    .map((e) => (e as Record<string, unknown>).note as { id: string; category: string; title: string; content: string; sourceUrl?: string });
}

function getArtifacts(events: StreamEvent[]) {
  return events
    .filter((e) => e.type === "artifact")
    .map((e) => (e as Record<string, unknown>).artifact as { id: string; type: string; content: string });
}

function NotesList({ notes }: { notes: Array<{ id: string; category: string; title: string; content: string; sourceUrl?: string }> }) {
  if (notes.length === 0) return <p className="text-gray-500 text-sm">No notes yet.</p>;

  return (
    <div className="space-y-3">
      {notes.map((note) => (
        <div key={note.id} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs bg-gray-800 px-2 py-0.5 rounded text-gray-400">{note.category}</span>
            <h3 className="text-sm font-medium text-white">{note.title}</h3>
          </div>
          <p className="text-sm text-gray-300 whitespace-pre-wrap">{note.content}</p>
          {note.sourceUrl && (
            <a href={note.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 hover:text-blue-300 mt-2 inline-block">
              {note.sourceUrl}
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
