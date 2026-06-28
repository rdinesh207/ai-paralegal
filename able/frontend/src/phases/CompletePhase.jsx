// Phase 3: completion view — final motion + export
import FinalMotion from '../components/FinalMotion';
import TimelinePanel from '../components/TimelinePanel';

export default function CompletePhase({ motionText, score, threshold, events, wsStatus, onRunAgain }) {
  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Main: final motion */}
      <div className="flex-1 overflow-hidden">
        <FinalMotion
          motionText={motionText}
          score={score}
          threshold={threshold}
          onRunAgain={onRunAgain}
        />
      </div>

      {/* Right: event log */}
      <div className="w-52 shrink-0">
        <TimelinePanel
          phase="complete"
          events={events}
          wsStatus={wsStatus}
          loopBadge={null}
        />
      </div>
    </div>
  );
}
