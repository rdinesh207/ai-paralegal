// Center panel: side-by-side motion draft viewer (Alpha left, revised right)
// Uses Georgia serif for readable legal text — replaces letter-spaced monospace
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

const mdComponents = (color) => ({
  h1: ({node, ...p}) => <h1 style={{fontFamily:'Georgia,serif', fontSize:'14px', fontWeight:'bold', margin:'1em 0 0.3em', color}} {...p}/>,
  h2: ({node, ...p}) => <h2 style={{fontFamily:'Georgia,serif', fontSize:'13px', fontWeight:'bold', margin:'0.8em 0 0.3em', color}} {...p}/>,
  h3: ({node, ...p}) => <h3 style={{fontFamily:'Georgia,serif', fontSize:'12.5px', fontWeight:'bold', margin:'0.6em 0 0.2em', color}} {...p}/>,
  p:  ({node, ...p}) => <p  style={{fontFamily:'Georgia,serif', fontSize:'12.5px', lineHeight:'1.75', margin:'0 0 0.6em', color}} {...p}/>,
  strong: ({node, ...p}) => <strong style={{fontWeight:'bold'}} {...p}/>,
  em: ({node, ...p}) => <em style={{fontStyle:'italic'}} {...p}/>,
  hr: ({node, ...p}) => <hr style={{border:'none', borderTop:'1px solid #374151', margin:'0.75em 0'}} />,
  blockquote: ({node, ...p}) => <blockquote style={{borderLeft:'3px solid #374151', paddingLeft:'0.75em', color:'#9ca3af', margin:'0.4em 0'}} {...p}/>,
  ul: ({node, ...p}) => <ul style={{paddingLeft:'1.25em', margin:'0.4em 0'}} {...p}/>,
  ol: ({node, ...p}) => <ol style={{paddingLeft:'1.25em', margin:'0.4em 0'}} {...p}/>,
  li: ({node, ...p}) => <li style={{fontFamily:'Georgia,serif', fontSize:'12.5px', lineHeight:'1.75', color, marginBottom:'0.2em'}} {...p}/>,
});

export default function DiffGatePanel({ oldText, newText, iteration, score, threshold, liveAlphaText }) {
  const displayOld = cleanMotionText(oldText || liveAlphaText || '');
  const displayNew = cleanMotionText(newText || '');
  const alphaDisplay = oldText || liveAlphaText || null;
  const hasContent = oldText || newText || liveAlphaText;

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
          {/* Left: Alpha's draft (live stream or previous) */}
          <div className="flex-1 flex flex-col overflow-hidden border-r border-gray-800">
            <div className="px-3 py-1.5 bg-gray-900 border-b border-gray-800 shrink-0">
              <span className="text-xs font-mono text-blue-400 font-bold">α Alpha — Draft</span>
              {liveAlphaText && !oldText && (
                <span className="text-xs font-mono text-blue-600 ml-2">● live</span>
              )}
            </div>
            <div className="flex-1 overflow-auto px-4 py-3">
              {alphaDisplay ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents('#c8d8f0')}>
                  {displayOld}
                </ReactMarkdown>
              ) : (
                <span style={{ color: '#4b5563', fontFamily: 'monospace', fontSize: '12.5px' }}>Waiting for first draft…</span>
              )}
            </div>
          </div>

          {/* Right: Beta-revised / current */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 bg-gray-900 border-b border-gray-800 shrink-0">
              <span className="text-xs font-mono text-red-400 font-bold">β Beta — Revised</span>
            </div>
            <div className="flex-1 overflow-auto px-4 py-3">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents('#e6edf3')}>
                {displayNew}
              </ReactMarkdown>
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
