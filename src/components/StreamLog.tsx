import { useEffect, useRef } from "react";
import type { StreamEvent } from "../core/types.js";

type Props = { events: StreamEvent[] };

export function StreamLog({ events }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events.length]);

  if (events.length === 0) {
    return <div className="text-gray-500 text-sm animate-pulse">Waiting for agent to start...</div>;
  }

  return (
    <div className="space-y-1 max-h-[70vh] overflow-y-auto pr-2">
      {events.map((event, i) => <EventCard key={i} event={event} />)}
      <div ref={bottomRef} />
    </div>
  );
}

function EventCard({ event }: { event: StreamEvent }) {
  switch (event.type) {
    case "thinking":
      return <span className="text-gray-300 text-sm">{event.text}</span>;

    case "tool_start":
      return (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 mt-2">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-yellow-400">&#9654;</span>
            <span className="font-mono text-blue-400">{event.name}</span>
            <span className="text-gray-500 truncate max-w-md">{JSON.stringify(event.input).slice(0, 100)}</span>
          </div>
        </div>
      );

    case "tool_result":
      return (
        <div className={`bg-gray-900 border rounded-lg p-3 text-sm ${event.isError ? "border-red-800" : "border-gray-800"}`}>
          <div className="flex items-center gap-2 mb-1">
            <span className={event.isError ? "text-red-400" : "text-green-400"}>{event.isError ? "✗" : "✓"}</span>
            <span className="font-mono text-gray-400">{event.name}</span>
          </div>
          <pre className="text-xs text-gray-400 whitespace-pre-wrap max-h-40 overflow-y-auto">{event.content.slice(0, 500)}</pre>
        </div>
      );

    case "plan_update":
      return <div className="bg-indigo-950/50 border border-indigo-800 rounded-lg p-3 text-sm"><span className="text-indigo-400">Plan updated</span></div>;

    case "note_added":
      return <div className="bg-emerald-950/50 border border-emerald-800 rounded-lg p-3 text-sm"><span className="text-emerald-400">Note: {(event as Record<string, unknown>).note && ((event as Record<string, unknown>).note as { title: string }).title}</span></div>;

    case "compact":
      return <div className="bg-amber-950/50 border border-amber-800 rounded-lg p-2 text-xs text-amber-300">Context compacted</div>;

    case "progress":
      return <div className="text-xs text-gray-500 py-1">[{event.phase}] {event.detail}</div>;

    case "artifact":
      return <div className="bg-purple-950/50 border border-purple-800 rounded-lg p-3 text-sm"><span className="text-purple-400">Result compiled</span></div>;

    case "task_completed":
      return <div className="bg-green-950/50 border border-green-700 rounded-lg p-3 text-sm text-green-300 mt-2">Task completed</div>;

    case "task_failed":
      return <div className="bg-red-950/50 border border-red-700 rounded-lg p-3 text-sm text-red-300 mt-2">Failed: {event.error}</div>;

    default:
      return null;
  }
}
