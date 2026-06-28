// Phase 2: 3-panel drafting view — ResearchSidebar | DiffGate | Timeline
import ResearchSidebar from '../components/ResearchSidebar';
import DiffGatePanel from '../components/DiffGatePanel';
import TimelinePanel from '../components/TimelinePanel';
import FeedbackGate from '../components/FeedbackGate';

export default function DraftingPhase({
  findings,
  diffState,
  events,
  wsStatus,
  loopBadge,
  phase,
  feedbackPrompt,
  onFeedbackSubmit,
  onFeedbackSkip,
  onAddGuidance,
  liveAlphaText,
}) {
  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Left: Research context sidebar */}
      <ResearchSidebar
        findings={findings}
        onAddGuidance={onAddGuidance}
      />

      {/* Center: Diff panel */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Gate 2 feedback card (non-blocking, shown above diff) */}
        {feedbackPrompt?.gate === 2 && (
          <FeedbackGate
            gate={2}
            prompt={feedbackPrompt.prompt}
            placeholder={feedbackPrompt.placeholder}
            timeout={feedbackPrompt.timeout || 20}
            onSubmit={onFeedbackSubmit}
            onSkip={onFeedbackSkip}
          />
        )}

        <DiffGatePanel
          oldText={diffState.oldText}
          newText={diffState.newText}
          iteration={diffState.iteration}
          score={diffState.score}
          threshold={diffState.threshold}
          liveAlphaText={liveAlphaText}
        />
      </div>

      {/* Right: Timeline */}
      <div className="w-52 shrink-0">
        <TimelinePanel
          phase={phase}
          events={events}
          wsStatus={wsStatus}
          loopBadge={loopBadge}
        />
      </div>
    </div>
  );
}
