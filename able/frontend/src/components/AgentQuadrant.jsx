// Single CU agent window in the 2x2 research grid
export default function AgentQuadrant({ agentId, label, frame, status, finding }) {
  const { data: base64, action, x, y } = frame || {};

  const statusColor = {
    waiting: 'text-gray-500',
    researching: 'text-yellow-400 animate-pulse',
    complete: 'text-green-400',
  }[status || 'waiting'] || 'text-gray-500';

  const statusDot = {
    waiting: '○',
    researching: '●',
    complete: '✓',
  }[status || 'waiting'] || '○';

  return (
    <div className="flex flex-col bg-gray-950 border border-gray-800 overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between px-2 py-1 bg-gray-900 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className={`text-xs font-bold ${statusColor}`}>{statusDot}</span>
          <span className="text-xs font-mono font-bold text-gray-300">{label}</span>
        </div>
        <span className="text-xs font-mono text-gray-600">{agentId}</span>
      </div>

      {/* Screenshot — fills container, no dead space */}
      <div className="relative flex-1 overflow-hidden bg-black" style={{ minHeight: 0 }}>
        {base64 ? (
          <>
            <img
              src={`data:image/png;base64,${base64}`}
              alt={`${label} browser state`}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'fill',
                display: 'block',
              }}
            />
            {/* Crosshair overlay */}
            {x > 0 && y > 0 && (
              <div
                className="absolute pointer-events-none transition-all duration-150"
                style={{
                  left: `${(x / 1440) * 100}%`,
                  top: `${(y / 900) * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 20 20">
                  <circle cx="10" cy="10" r="7" fill="none" stroke="#ef4444" strokeWidth="2" opacity="0.85" />
                  <line x1="10" y1="2" x2="10" y2="18" stroke="#ef4444" strokeWidth="1.5" opacity="0.85" />
                  <line x1="2" y1="10" x2="18" y2="10" stroke="#ef4444" strokeWidth="1.5" opacity="0.85" />
                </svg>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-700 text-xs font-mono text-center p-3">
            <div>
              <div className="text-2xl mb-1">🔭</div>
              <div>Waiting for agent...</div>
            </div>
          </div>
        )}
      </div>

      {/* Footer bar */}
      <div className="px-2 py-1 bg-gray-900 border-t border-gray-800 shrink-0">
        {finding && status === 'complete' ? (
          <span className="text-xs text-green-400 font-mono line-clamp-1" title={finding}>
            ✓ {finding.slice(0, 80)}{finding.length > 80 ? '...' : ''}
          </span>
        ) : (
          <span className="text-xs text-gray-600 font-mono">
            {action ? `→ ${action}` : 'idle'}
          </span>
        )}
      </div>
    </div>
  );
}
