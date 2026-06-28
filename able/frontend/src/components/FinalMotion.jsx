// Phase 3: readable final motion viewer with export options
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function cleanMotionText(raw) {
  if (!raw) return raw;
  return raw
    // Strip leading CA line numbers: "1  text" or "12 text"
    .replace(/^[ \t]*\d{1,2}[ \t]{1,3}/gm, '')
    // Remove lines that became just whitespace or a lone digit
    .replace(/^[ \t]*\d{0,2}[ \t]*$/gm, '')
    // Remove underscore divider lines
    .replace(/^[_ \t]{10,}$/gm, '')
    // Collapse 3+ blank lines to 2
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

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
          <div className="max-w-3xl mx-auto">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({node, ...p}) => <h1 style={{fontFamily:'Georgia,serif', fontSize:'18px', fontWeight:'bold', margin:'1.2em 0 0.4em', color:'#e0e6f0'}} {...p}/>,
                h2: ({node, ...p}) => <h2 style={{fontFamily:'Georgia,serif', fontSize:'16px', fontWeight:'bold', margin:'1em 0 0.4em', color:'#d0daf0'}} {...p}/>,
                h3: ({node, ...p}) => <h3 style={{fontFamily:'Georgia,serif', fontSize:'14px', fontWeight:'bold', margin:'0.8em 0 0.3em', color:'#c8d4f0'}} {...p}/>,
                p:  ({node, ...p}) => <p  style={{fontFamily:'Georgia,serif', fontSize:'14px', lineHeight:'1.85', margin:'0 0 0.75em', color:'#e0e6f0'}} {...p}/>,
                strong: ({node, ...p}) => <strong style={{fontWeight:'bold', color:'#f0f4ff'}} {...p}/>,
                em: ({node, ...p}) => <em style={{fontStyle:'italic'}} {...p}/>,
                hr: ({node, ...p}) => <hr style={{border:'none', borderTop:'1px solid #374151', margin:'1em 0'}} />,
                blockquote: ({node, ...p}) => <blockquote style={{borderLeft:'3px solid #374151', paddingLeft:'1em', color:'#9ca3af', margin:'0.5em 0'}} {...p}/>,
                ul: ({node, ...p}) => <ul style={{paddingLeft:'1.5em', margin:'0.5em 0'}} {...p}/>,
                ol: ({node, ...p}) => <ol style={{paddingLeft:'1.5em', margin:'0.5em 0'}} {...p}/>,
                li: ({node, ...p}) => <li style={{fontFamily:'Georgia,serif', fontSize:'14px', lineHeight:'1.75', color:'#e0e6f0', marginBottom:'0.25em'}} {...p}/>,
              }}
            >
              {cleanMotionText(motionText)}
            </ReactMarkdown>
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
