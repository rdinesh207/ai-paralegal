// Top header: ABLE logo + phase breadcrumb + case info + status
const PHASE_STEPS = [
  { key: 'config', label: 'Config' },
  { key: 'research', label: 'Research' },
  { key: 'gate1', label: 'Review' },
  { key: 'drafting', label: 'Draft' },
  { key: 'complete', label: 'Complete' },
];

const PHASE_ORDER = ['config', 'research', 'gate1', 'drafting', 'complete'];

export default function PhaseHeader({ phase, wsStatus, loopBadge, caseConfig, onReset }) {
  const currentIdx = PHASE_ORDER.indexOf(phase);

  return (
    <header className="flex items-center gap-4 px-4 py-2 bg-gray-900 border-b border-gray-700 shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-white font-mono font-bold text-sm tracking-wider">⚖ ABLE</span>
        <span className="text-gray-600 font-mono text-xs hidden md:block">v2</span>
      </div>

      {/* Phase stepper */}
      <div className="flex items-center gap-1 flex-1 justify-center">
        {PHASE_STEPS.map((step, idx) => {
          const stepIdx = PHASE_ORDER.indexOf(step.key);
          const isDone = stepIdx < currentIdx;
          const isCurrent = step.key === phase || (phase === 'gate1' && step.key === 'gate1');
          const isFuture = stepIdx > currentIdx;

          return (
            <div key={step.key} className="flex items-center gap-1">
              <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-bold transition-all ${
                isCurrent
                  ? 'bg-blue-900 text-blue-300 border border-blue-700'
                  : isDone
                  ? 'text-green-400'
                  : 'text-gray-600'
              }`}>
                {isDone ? (
                  <span className="text-green-400">✓</span>
                ) : isCurrent ? (
                  <span className="inline-block w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse"></span>
                ) : (
                  <span className="inline-block w-1.5 h-1.5 bg-gray-700 rounded-full"></span>
                )}
                {step.label}
              </div>
              {idx < PHASE_STEPS.length - 1 && (
                <span className={`text-xs ${isDone ? 'text-green-700' : 'text-gray-800'}`}>›</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Right side: case info + badges */}
      <div className="flex items-center gap-2 shrink-0">
        {caseConfig?.case && (
          <span className="text-xs font-mono text-gray-500 hidden lg:block">
            {caseConfig.case}
          </span>
        )}
        {loopBadge && (
          <span className={`text-xs font-mono px-2 py-0.5 rounded border ${
            loopBadge.score >= 0.85
              ? 'border-green-700 bg-green-950 text-green-300'
              : loopBadge.score >= 0.6
              ? 'border-yellow-700 bg-yellow-950 text-yellow-300'
              : loopBadge.score !== null
              ? 'border-red-700 bg-red-950 text-red-300'
              : 'border-gray-700 bg-gray-900 text-gray-400'
          }`}>
            iter {loopBadge.iteration}
            {loopBadge.score !== null ? ` · ${loopBadge.score.toFixed(2)}` : ` · ${loopBadge.status}`}
          </span>
        )}
        <span className={`text-xs font-mono flex items-center gap-1 ${
          wsStatus === 'CONNECTED' ? 'text-green-500' : 'text-red-500'
        }`}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${
            wsStatus === 'CONNECTED' ? 'bg-green-500' : 'bg-red-500'
          }`}></span>
          {wsStatus}
        </span>
        {phase !== 'config' && (
          <button
            onClick={onReset}
            className="text-xs font-mono text-gray-500 hover:text-gray-300 px-2 py-0.5 rounded hover:bg-gray-800"
          >
            ↺ New Run
          </button>
        )}
      </div>
    </header>
  );
}
