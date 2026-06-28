// Center panel: side-by-side motion draft viewer (Alpha left, revised right)
// Uses Georgia serif for readable legal text — replaces letter-spaced monospace

export default function DiffGatePanel({ oldText, newText, iteration, score, threshold }) {
  const hasContent = oldText || newText;

  const scoreColor = score == null ? null
    : score >= threshold ? '#4ade80'
    : score >= 0.6 ? '#facc15'
    : '#f87171';

  return (
    <div className="flex flex-col h-full bg-gray-950">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900 shrink-0">
        <span className="text-xs text-blue-400 font-mono font-bold">DIFF GATE</span>
        <div className="flex items-center gap-3">
          {iteration != null && (
            <span className="text-xs text-gray-500 font-mono">iter {iteration}</span>
          )}
          {score != null && (
            <span
              className="text-xs font-mono font-bold px-2 py-0.5 rounded"
              style={{ color: scoreColor, backgroundColor: score >= threshold ? '#052e16' : score >= 0.6 ? '#1c1c00' : '#1c0000' }}
            >
              {score.toFixed(2)} / {threshold}
            </span>
          )}
          {score != null && (
            <div className="w-20 bg-gray-800 rounded-full h-1.5">
              <div
                className="h-1.5 rounded-full transition-all duration-700"
                style={{ width: `${Math.min(score / threshold * 100, 100)}%`, backgroundColor: scoreColor }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      {hasContent ? (
        <div className="flex flex-1 overflow-hidden">
          {/* Left: Alpha's draft (or previous) */}
          <div className="flex-1 flex flex-col overflow-hidden border-r border-gray-800">
            <div className="px-3 py-1.5 bg-gray-900 border-b border-gray-800 shrink-0">
              <span className="text-xs font-mono text-blue-400 font-bold">α Alpha — Draft</span>
            </div>
            <div
              className="flex-1 overflow-auto px-4 py-3"
              style={{
                fontFamily: "'Georgia', 'Times New Roman', serif",
                fontSize: '12.5px',
                lineHeight: '1.75',
                letterSpacing: 'normal',
                wordSpacing: 'normal',
                color: '#c8d8f0',
              }}
            >
              {oldText
                ? <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', margin: 0 }}>{oldText}</pre>
                : <span style={{ color: '#4b5563', fontFamily: 'monospace' }}>Waiting for first draft…</span>
              }
            </div>
          </div>

          {/* Right: Beta-revised / current */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 bg-gray-900 border-b border-gray-800 shrink-0">
              <span className="text-xs font-mono text-red-400 font-bold">β Beta — Revised</span>
            </div>
            <div
              className="flex-1 overflow-auto px-4 py-3"
              style={{
                fontFamily: "'Georgia', 'Times New Roman', serif",
                fontSize: '12.5px',
                lineHeight: '1.75',
                letterSpacing: 'normal',
                wordSpacing: 'normal',
                color: '#e6edf3',
              }}
            >
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', margin: 0 }}>{newText}</pre>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-600 text-xs font-mono text-center px-4">
          <div className="text-3xl mb-3">📄</div>
          <div>Diff view appears after first agent iteration</div>
          <div className="mt-1 text-gray-700">Georgia serif · readable legal text</div>
        </div>
      )}
    </div>
  );
}
