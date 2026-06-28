// Left panel: live Playwright browser screenshot stream with crosshair overlay
export default function PlaywrightPanel({ frame }) {
  const { data: base64, action, x, y } = frame || {};

  return (
    <div className="flex flex-col h-full bg-gray-950 border-r border-gray-800">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
        <span className="text-xs text-green-400 font-mono font-bold">PLAYWRIGHT MIRROR</span>
        <span className="text-xs text-gray-500 font-mono">{action || 'idle'}</span>
      </div>

      <div className="relative flex-1 overflow-hidden bg-gray-950 flex items-center justify-center">
        {base64 ? (
          <>
            <img
              src={`data:image/png;base64,${base64}`}
              alt="Browser state"
              className="w-full h-full object-contain"
              style={{ imageRendering: 'crisp-edges' }}
            />
            {x > 0 && y > 0 && (
              <div
                className="absolute pointer-events-none transition-all duration-200"
                style={{
                  left: `${(x / 1440) * 100}%`,
                  top: `${(y / 900) * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="8" fill="none" stroke="#ef4444" strokeWidth="2" opacity="0.8" />
                  <line x1="12" y1="4" x2="12" y2="20" stroke="#ef4444" strokeWidth="1.5" opacity="0.8" />
                  <line x1="4" y1="12" x2="20" y2="12" stroke="#ef4444" strokeWidth="1.5" opacity="0.8" />
                </svg>
              </div>
            )}
          </>
        ) : (
          <div className="text-gray-600 text-xs font-mono text-center px-4">
            <div className="text-2xl mb-2">&#9878;</div>
            <div>Awaiting portal navigation...</div>
            <div className="mt-1 text-gray-700">Click "Run ABLE" to begin</div>
          </div>
        )}
      </div>

      <div className="px-3 py-1 bg-gray-900 border-t border-gray-800">
        <span className="text-xs text-gray-500 font-mono">
          {action ? `→ ${action} @ (${x}, ${y})` : 'No active action'}
        </span>
      </div>
    </div>
  );
}
