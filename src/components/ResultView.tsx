type Artifact = { id: string; type: string; content: string };

export function ResultView({ artifacts }: { artifacts: Artifact[] }) {
  if (artifacts.length === 0) return <p className="text-gray-500 text-sm">No results yet.</p>;

  return (
    <div className="space-y-4">
      {artifacts.map((artifact) => (
        <div key={artifact.id} className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-gray-800/50">
            <span className="text-sm text-gray-300 capitalize">{artifact.type}</span>
            <button
              onClick={() => navigator.clipboard.writeText(artifact.content)}
              className="text-xs text-gray-400 hover:text-white px-2 py-1 rounded hover:bg-gray-700 transition"
            >
              Copy
            </button>
          </div>
          <div className="p-4">
            <div className="text-sm text-gray-300 whitespace-pre-wrap font-mono leading-relaxed">
              {artifact.content}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
