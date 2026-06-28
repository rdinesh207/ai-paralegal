// Right panel: phase stepper + scrollable event log
import { useEffect, useRef } from 'react';

const PHASE_STEPS = [
  { key: 'research', label: 'Research', icon: '🔭' },
  { key: 'gate1', label: 'Review', icon: '👁' },
  { key: 'drafting', label: 'Draft', icon: '✍' },
  { key: 'complete', label: 'Done', icon: '✅' },
];

const PHASE_ORDER = ['config', 'research', 'gate1', 'drafting', 'complete'];

function AgentBadge({ agent }) {
  const styles = {
    alpha: 'text-blue-400',
    beta: 'text-red-400',
    system: 'text-gray-500',
    computer_use: 'text-green-400',
  };
  const labels = { alpha: 'α', beta: 'β', system: '⚙', computer_use: '🖥' };
  return (
    <span className={`text-xs font-bold font-mono ${styles[agent] || 'text-gray-400'}`}>
      {labels[agent] || agent?.slice(0, 3).toUpperCase()}
    </span>
  );
}

function ThoughtTrace({ agent, text }) {
  return (
    <details className="mb-1 border border-gray-800 rounded text-xs font-mono">
      <summary className="px-2 py-1 cursor-pointer text-gray-500 hover:bg-gray-900 flex gap-2 items-center">
        <AgentBadge agent={agent} />
        <span className="text-gray-600">thought trace</span>
      </summary>
      <div className="px-2 py-1.5 text-gray-500 bg-gray-950 whitespace-pre-wrap text-xs border-t border-gray-800">
        {text?.slice(0, 400)}{text?.length > 400 ? '...' : ''}
      </div>
    </details>
  );
}

export default function TimelinePanel({ phase, events, wsStatus, loopBadge }) {
  const bottomRef = useRef(null);
  const currentIdx = PHASE_ORDER.indexOf(phase);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [events]);

  return (
    <div className="flex flex-col h-full bg-gray-950 border-l border-gray-800">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-800 bg-gray-900 shrink-0">
        <span className="text-xs font-mono font-bold text-yellow-400">TIMELINE</span>
      </div>

      {/* Phase stepper */}
      <div className="px-3 py-3 border-b border-gray-800 shrink-0">
        {PHASE_STEPS.map((step) => {
          const stepIdx = PHASE_ORDER.indexOf(step.key);
          const isDone = stepIdx < currentIdx;
          const isCurrent = stepIdx === currentIdx || (phase === 'gate1' && step.key === 'gate1');
          return (
            <div key={step.key} className="flex items-center gap-2 mb-2">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0 border ${
                isDone
                  ? 'bg-green-900 border-green-700 text-green-300'
                  : isCurrent
                  ? 'bg-blue-900 border-blue-700 text-blue-300 animate-pulse'
                  : 'bg-gray-900 border-gray-700 text-gray-600'
              }`}>
                {isDone ? '✓' : step.icon}
              </div>
              <span className={`text-xs font-mono ${
                isDone ? 'text-green-400' : isCurrent ? 'text-blue-300 font-bold' : 'text-gray-600'
              }`}>
                {step.label}
              </span>
              {isCurrent && loopBadge && step.key === 'drafting' && (
                <span className="text-xs font-mono text-gray-500">
                  iter {loopBadge.iteration}
                  {loopBadge.score != null ? ` · ${loopBadge.score.toFixed(2)}` : ''}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Event log */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5 font-mono text-xs">
        {events.length === 0 ? (
          <div className="text-gray-700 text-center mt-6">
            <div className="text-xl mb-1">🔮</div>
            <div>Events will appear here</div>
          </div>
        ) : (
          events.map((event, i) => {
            if (event.type === 'agent_text') {
              return (
                <span key={i} className={
                  event.agent === 'alpha' ? 'text-blue-300' :
                  event.agent === 'beta' ? 'text-red-300' :
                  'text-gray-400'
                }>
                  {event.text}
                </span>
              );
            }
            if (event.type === 'thought') {
              return <ThoughtTrace key={i} agent={event.agent} text={event.text} />;
            }
            if (event.type === 'loop_status') {
              return (
                <div key={i} className="p-1.5 rounded bg-gray-900 border border-gray-800 my-1">
                  <div className="text-gray-400 mb-1">
                    Iter {event.iteration} —{' '}
                    {event.status === 'drafting' ? '✍ Alpha drafting' :
                     event.status === 'critiquing' ? '⚔ Beta critiquing' :
                     event.score != null
                       ? `score ${event.score.toFixed(2)} ${event.score >= event.threshold ? '✅' : '🔄'}`
                       : event.status}
                  </div>
                  {event.score != null && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-800 rounded-full h-1">
                        <div
                          className="h-1 rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(event.score * 100, 100)}%`,
                            backgroundColor: event.score >= event.threshold ? '#4ade80' : event.score >= 0.6 ? '#facc15' : '#f87171',
                          }}
                        />
                      </div>
                      <span className="text-gray-500">{event.score.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              );
            }
            if (event.type === 'task_complete') {
              return (
                <div key={i} className="p-1.5 rounded bg-green-950 border border-green-800 text-green-300 my-1">
                  ✅ Complete
                </div>
              );
            }
            if (event.type === 'error') {
              return (
                <div key={i} className="p-1.5 rounded bg-red-950 border border-red-800 text-red-300 my-1">
                  ⚠ {event.message?.slice(0, 80)}
                </div>
              );
            }
            return null;
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Footer */}
      <div className="px-3 py-1.5 border-t border-gray-800 bg-gray-900 shrink-0">
        <span className={`text-xs font-mono ${wsStatus === 'CONNECTED' ? 'text-green-500' : 'text-red-500'}`}>
          ● {wsStatus}
        </span>
      </div>
    </div>
  );
}
