// Center panel: Alpha draft vs Beta-revised diff view
import ReactDiffViewer from 'react-diff-viewer-continued';

export default function DiffGatePanel({ oldText, newText, iteration, score, threshold }) {
  const hasContent = oldText || newText;

  return (
    <div className="flex flex-col h-full bg-gray-950 border-r border-gray-800">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
        <span className="text-xs text-blue-400 font-mono font-bold">DIFF GATE</span>
        <div className="flex items-center gap-3">
          {iteration && (
            <span className="text-xs text-gray-400 font-mono">iter {iteration}</span>
          )}
          {score !== null && score !== undefined && (
            <span
              className="text-xs font-mono font-bold px-2 py-0.5 rounded"
              style={{
                color: score >= threshold ? '#4ade80' : score >= 0.6 ? '#facc15' : '#f87171',
                backgroundColor: score >= threshold ? '#052e16' : score >= 0.6 ? '#1c1c00' : '#1c0000',
              }}
            >
              {score.toFixed(2)} / {threshold}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {hasContent ? (
          <div style={{ fontSize: '11px', fontFamily: 'Courier New, monospace' }}>
            <ReactDiffViewer
              oldValue={oldText || ''}
              newValue={newText || ''}
              splitView={true}
              hideLineNumbers={false}
              leftTitle="Agent Alpha — Draft"
              rightTitle="Agent Beta — Revised"
              styles={{
                variables: {
                  dark: {
                    diffViewerBackground: '#0d1117',
                    addedBackground: '#0d2b0d',
                    removedBackground: '#2b0d0d',
                    wordAddedBackground: '#1a4a1a',
                    wordRemovedBackground: '#4a1a1a',
                    addedColor: '#4ade80',
                    removedColor: '#f87171',
                    defaultColor: '#e6edf3',
                    titleBackground: '#161b22',
                    titleColor: '#8b949e',
                  }
                },
                contentText: { fontSize: '11px' },
              }}
              useDarkTheme={true}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-600 text-xs font-mono text-center px-4">
            <div className="text-2xl mb-2">&#128196;</div>
            <div>Diff view will appear</div>
            <div>after first agent iteration</div>
          </div>
        )}
      </div>
    </div>
  );
}
