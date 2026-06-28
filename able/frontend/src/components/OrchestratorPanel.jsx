// Right panel: real-time event log, thought traces, status cards
import { useEffect, useRef, useState } from 'react';

function AgentBadge({ agent }) {
  const colors = {
    alpha: 'text-blue-400',
    beta: 'text-red-400',
    system: 'text-gray-400',
    computer_use: 'text-green-400',
  };
  const labels = {
    alpha: 'ALPHA',
    beta: 'BETA',
    system: 'SYS',
    computer_use: 'CU',
  };
  return (
    <span className={`text-xs font-bold font-mono ${colors[agent] || 'text-gray-400'}`}>
      [{labels[agent] || agent.toUpperCase()}]
    </span>
  );
}

function ThoughtTrace({ agent, text }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-2 border border-gray-800 rounded">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left px-2 py-1 text-xs text-gray-500 font-mono flex justify-between items-center hover:bg-gray-900"
      >
        <span><AgentBadge agent={agent} /> ▸ thought trace</span>
        <span>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="px-3 py-2 text-xs text-gray-400 font-mono bg-gray-950 whitespace-pre-wrap border-t border-gray-800">
          {text}
        </div>
      )}
    </div>
  );
}

function StatusCard({ iteration, score, threshold, status }) {
  const statusLabel = {
    drafting: '✍ Alpha drafting...',
    critiquing: '⚔ Beta critiquing...',
    scoring: '📊 Scoring...',
    scored: score !== null ? (score >= threshold ? '✅ Threshold met!' : '🔄 Needs revision') : '',
  }[status] || status;

  return (
    <div className="mb-2 p-2 rounded bg-gray-900 border border-gray-700 font-mono text-xs">
      <div className="text-gray-300">Loop iteration {iteration} — {statusLabel}</div>
      {score !== null && (
        <div className="mt-1 flex gap-2 items-center">
          <div className="flex-1 bg-gray-800 rounded-full h-1.5">
            <div
              className="h-1.5 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(score * 100, 100)}%`,
                backgroundColor: score >= threshold ? '#4ade80' : score >= 0.6 ? '#facc15' : '#f87171',
              }}
            />
          </div>
          <span className="text-gray-400">{score?.toFixed(2)}</span>
        </div>
      )}
    </div>
  );
}

export default function OrchestratorPanel({ events, status }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [events]);

  return (
    <div className="flex flex-col h-full bg-gray-950">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
        <span className="text-xs text-yellow-400 font-mono font-bold">ORCHESTRATION CONSOLE</span>
        <span className={`text-xs font-mono ${status === 'CONNECTED' ? 'text-green-400' : 'text-red-400'}`}>
          ● {status}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1 font-mono text-xs">
        {events.length === 0 && (
          <div className="text-gray-600 text-center mt-8">
            <div className="text-2xl mb-2">🔮</div>
            <div>Awaiting events...</div>
          </div>
        )}

        {events.map((event, i) => {
          if (event.type === 'agent_text') {
            return (
              <span key={i} className={
                event.agent === 'alpha' ? 'text-blue-300' :
                event.agent === 'beta' ? 'text-red-300' :
                event.agent === 'computer_use' ? 'text-green-300' :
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
            return <StatusCard key={i} {...event} />;
          }
          if (event.type === 'task_complete') {
            return (
              <div key={i} className="p-2 rounded bg-green-950 border border-green-800 text-green-300">
                ✅ {event.message}
              </div>
            );
          }
          if (event.type === 'error') {
            return (
              <div key={i} className="p-2 rounded bg-red-950 border border-red-800 text-red-300">
                ⚠ {event.message}
              </div>
            );
          }
          return null;
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
