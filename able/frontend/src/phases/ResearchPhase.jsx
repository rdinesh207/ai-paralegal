// Phase 1: 2x2 CU agent grid + live findings strip
import AgentQuadrant from '../components/AgentQuadrant';
import FeedbackGate from '../components/FeedbackGate';

const AGENTS = [
  { id: 'cu1', label: '🏛 Court Portal' },
  { id: 'cu2', label: '📚 Precedents' },
  { id: 'cu3', label: '🔍 Opp. Counsel' },
  { id: 'cu4', label: '🗂 Evidence' },
];

export default function ResearchPhase({
  frames,
  agentStatus,
  findings,
  phase,
  feedbackPrompt,
  researchFindings,
  onFeedbackSubmit,
  onFeedbackSkip,
}) {
  const allDone = AGENTS.every(a => agentStatus[a.id] === 'complete');

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* 2x2 agent grid */}
      <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-0 overflow-hidden">
        {AGENTS.map(agent => (
          <AgentQuadrant
            key={agent.id}
            agentId={agent.id}
            label={agent.label}
            frame={frames[agent.id]}
            status={agentStatus[agent.id] || 'waiting'}
            finding={findings[agent.id]}
          />
        ))}
      </div>

      {/* Live findings strip */}
      <div className="shrink-0 bg-gray-900 border-t border-gray-800 px-4 py-2">
        <div className="text-xs font-mono font-bold text-gray-500 mb-1.5">RESEARCH FINDINGS</div>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {AGENTS.map(agent => {
            const done = agentStatus[agent.id] === 'complete';
            const pending = agentStatus[agent.id] === 'researching';
            const finding = findings[agent.id];
            return (
              <div
                key={agent.id}
                className={`shrink-0 max-w-xs px-3 py-1.5 rounded-lg border text-xs font-mono ${
                  done
                    ? 'border-green-800 bg-green-950/30 text-green-300'
                    : pending
                    ? 'border-yellow-800 bg-yellow-950/20 text-yellow-400 animate-pulse'
                    : 'border-gray-800 bg-gray-900 text-gray-600'
                }`}
              >
                <span className="font-bold">{agent.label}</span>
                {done && finding
                  ? <span className="text-green-400 ml-2">{finding.slice(0, 60)}{finding.length > 60 ? '…' : ''}</span>
                  : pending
                  ? <span className="ml-2">⟳ researching...</span>
                  : <span className="ml-2">waiting</span>
                }
              </div>
            );
          })}
        </div>
      </div>

      {/* Gate 1 overlay */}
      {(phase === 'gate1' || feedbackPrompt?.gate === 1) && (
        <FeedbackGate
          gate={1}
          prompt={feedbackPrompt?.prompt}
          placeholder={feedbackPrompt?.placeholder}
          timeout={feedbackPrompt?.timeout || 60}
          findings={researchFindings}
          onSubmit={onFeedbackSubmit}
          onSkip={onFeedbackSkip}
        />
      )}
    </div>
  );
}
