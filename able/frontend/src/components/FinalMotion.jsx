// Phase 3: readable final motion viewer with export options
export default function FinalMotion({ motionText, score, threshold, onRunAgain }) {
  const handleCopy = () => {
    if (motionText) navigator.clipboard.writeText(motionText).catch(() => {});
  };

  const handleDownload = () => {
    if (!motionText) return;
    const blob = new Blob([motionText], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'motion_final.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const pct = score != null ? Math.min(Math.round(score * 100), 100) : null;
  const scoreColor = score == null ? '#9ca3af'
    : score >= (threshold || 0.85) ? '#4ade80'
    : score >= 0.6 ? '#facc15'
    : '#f87171';

  return (
    <div className="flex flex-col h-full bg-gray-950 overflow-hidden">
      {/* Score banner */}
      <div className="px-6 py-4 bg-gray-900 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-6 flex-wrap">
          <div>
            <div className="text-xs font-mono text-gray-500 mb-1">FINAL QUALITY SCORE</div>
            <div className="flex items-center gap-3">
              <span className="text-3xl font-mono font-bold" style={{ color: scoreColor }}>
                {score != null ? score.toFixed(2) : '—'}
              </span>
              {pct != null && (
                <div className="flex-1 min-w-32">
                  <div className="bg-gray-800 rounded-full h-2 w-32">
                    <div
                      className="h-2 rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, backgroundColor: scoreColor }}
                    />
                  </div>
                  <div className="text-xs text-gray-600 font-mono mt-0.5">
                    threshold {threshold || 0.85}
                  </div>
                </div>
              )}
              {score != null && score >= (threshold || 0.85) && (
                <span className="text-green-400 text-sm font-mono">✅ Approved</span>
              )}
            </div>
          </div>

          <div className="ml-auto flex gap-2">
            <button
              onClick={handleDownload}
              disabled={!motionText}
              className="flex items-center gap-1.5 px-3 py-2 bg-blue-900 hover:bg-blue-800 text-blue-200 text-xs font-mono font-bold rounded disabled:opacity-40"
            >
              ⬇ Download .md
            </button>
            <button
              onClick={handleCopy}
              disabled={!motionText}
              className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-mono rounded disabled:opacity-40"
            >
              📋 Copy
            </button>
            <button
              onClick={onRunAgain}
              className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-mono rounded"
            >
              ↺ Run Again
            </button>
          </div>
        </div>
      </div>

      {/* Motion text */}
      <div className="flex-1 overflow-auto px-8 py-6">
        {motionText ? (
          <div
            className="max-w-3xl mx-auto"
            style={{
              fontFamily: "'Georgia', 'Times New Roman', serif",
              fontSize: '14px',
              lineHeight: '1.85',
              color: '#e0e6f0',
              letterSpacing: 'normal',
              wordSpacing: 'normal',
            }}
          >
            <pre style={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: 'inherit',
              fontSize: 'inherit',
              lineHeight: 'inherit',
              margin: 0,
            }}>
              {motionText}
            </pre>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-600 text-sm font-mono text-center">
            <div>
              <div className="text-3xl mb-3">📄</div>
              <div>Final motion will appear here</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
