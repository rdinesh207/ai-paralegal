import { useState, useEffect, useRef, useCallback } from 'react';
import PhaseHeader from './components/PhaseHeader';
import ConfigPhase from './phases/ConfigPhase';
import ResearchPhase from './phases/ResearchPhase';
import DraftingPhase from './phases/DraftingPhase';
import CompletePhase from './phases/CompletePhase';

const INITIAL_DIFF = { oldText: '', newText: '', iteration: null, score: null, threshold: 0.85 };

export default function App() {
  const [wsStatus, setWsStatus] = useState('DISCONNECTED');
  const [isRunning, setIsRunning] = useState(false);

  // Phase state machine: config | research | gate1 | drafting | complete
  const [phase, setPhase] = useState('config');

  // Research phase
  const [frames, setFrames] = useState({});          // { cu1: frame, cu2: frame, ... }
  const [agentStatus, setAgentStatus] = useState({}); // { cu1: 'waiting'|'researching'|'complete' }
  const [findings, setFindings] = useState({});       // { cu1: "finding text", ... }
  const [researchFindings, setResearchFindings] = useState({});

  // Drafting phase
  const [diffState, setDiffState] = useState(INITIAL_DIFF);
  const [events, setEvents] = useState([]);
  const [loopBadge, setLoopBadge] = useState(null);

  // Feedback gates
  const [feedbackPrompt, setFeedbackPrompt] = useState(null); // { gate, prompt, placeholder, timeout }

  // Complete phase
  const [finalMotion, setFinalMotion] = useState(null);

  // Case config (sent with run_able, shown in header)
  const [caseConfig, setCaseConfig] = useState(null);

  const workerRef = useRef(null);

  const handleMessage = useCallback((msg) => {
    switch (msg.type) {
      // Phase transitions
      case 'phase_change':
        if (msg.phase === 'research') {
          setPhase('research');
        } else if (msg.phase === 'drafting') {
          setPhase('drafting');
          setFeedbackPrompt(null);
        } else if (msg.phase === 'complete') {
          // wait for task_complete to set phase
        }
        break;

      // Research: per-agent frames
      case 'research_frame':
        setFrames(prev => ({ ...prev, [msg.agent_id]: msg }));
        break;

      // Research: per-agent status updates
      case 'agent_status':
        setAgentStatus(prev => ({ ...prev, [msg.agent_id]: msg.status }));
        if (msg.finding) {
          setFindings(prev => ({ ...prev, [msg.agent_id]: msg.finding }));
        }
        break;

      // Research: individual finding extracted
      case 'research_finding':
        setFindings(prev => ({ ...prev, [msg.agent_id]: msg.finding }));
        break;

      // Research complete — store full findings object
      case 'research_complete':
        setResearchFindings(msg.findings || {});
        break;

      // Feedback gate prompt from backend
      case 'feedback_prompt':
        setFeedbackPrompt(msg);
        if (msg.gate === 1) {
          setPhase('gate1');
        }
        break;

      // Drafting events
      case 'agent_text':
        setEvents(prev => {
          const last = prev[prev.length - 1];
          if (last?.type === 'agent_text' && last.agent === msg.agent && !last.text?.endsWith('\n')) {
            return [...prev.slice(0, -1), { ...last, text: last.text + msg.text }];
          }
          return [...prev, msg];
        });
        break;

      case 'thought':
        setEvents(prev => [...prev, msg]);
        break;

      case 'diff_update':
        setDiffState(prev => ({
          ...prev,
          oldText: prev.newText || '',
          newText: msg.new_text,
          iteration: msg.iteration,
        }));
        break;

      case 'loop_status':
        setEvents(prev => [...prev, msg]);
        setLoopBadge({ iteration: msg.iteration, score: msg.score, status: msg.status });
        if (msg.score != null) {
          setDiffState(prev => ({ ...prev, score: msg.score, threshold: msg.threshold }));
        }
        break;

      // Run complete
      case 'task_complete':
        setPhase('complete');
        setIsRunning(false);
        setFeedbackPrompt(null);
        if (msg.motion_text) {
          setFinalMotion(msg.motion_text);
        }
        setEvents(prev => [...prev, msg]);
        break;

      case 'error':
        setEvents(prev => [...prev, msg]);
        setIsRunning(false);
        break;

      default:
        break;
    }
  }, []);

  useEffect(() => {
    workerRef.current = new Worker(
      new URL('./workers/websocket.worker.js', import.meta.url),
      { type: 'module' }
    );

    workerRef.current.onmessage = (event) => {
      const { type, data } = event.data;
      if (type === 'STATUS') {
        setWsStatus(data);
        if (data === 'DISCONNECTED' || data === 'ERROR') {
          setIsRunning(false);
        }
      }
      if (type === 'MESSAGE') {
        handleMessage(data);
      }
    };

    workerRef.current.postMessage({ type: 'CONNECT' });
    return () => workerRef.current?.terminate();
  }, [handleMessage]);

  const handleStart = (config) => {
    if (wsStatus !== 'CONNECTED' || isRunning) return;

    // Reset all state
    setCaseConfig(config);
    setIsRunning(true);
    setPhase('research');
    setFrames({});
    setAgentStatus({});
    setFindings({});
    setResearchFindings({});
    setEvents([]);
    setDiffState(INITIAL_DIFF);
    setLoopBadge(null);
    setFeedbackPrompt(null);
    setFinalMotion(null);

    workerRef.current.postMessage({
      type: 'SEND',
      payload: { action: 'run_able', ...config },
    });
  };

  const handleFeedbackSubmit = (text) => {
    const gate = feedbackPrompt?.gate || 1;
    workerRef.current.postMessage({
      type: 'SEND',
      payload: { action: 'user_feedback', gate, text },
    });
    setFeedbackPrompt(null);
    if (gate === 1) {
      setPhase('drafting');
    }
  };

  const handleFeedbackSkip = () => {
    const gate = feedbackPrompt?.gate || 1;
    workerRef.current.postMessage({
      type: 'SEND',
      payload: { action: 'user_feedback', gate, text: '' },
    });
    setFeedbackPrompt(null);
    if (gate === 1) {
      setPhase('drafting');
    }
  };

  const handleAddGuidance = (text) => {
    workerRef.current.postMessage({
      type: 'SEND',
      payload: { action: 'user_feedback', gate: 2, text },
    });
  };

  const handleReset = () => {
    setPhase('config');
    setIsRunning(false);
    setFrames({});
    setAgentStatus({});
    setFindings({});
    setResearchFindings({});
    setEvents([]);
    setDiffState(INITIAL_DIFF);
    setLoopBadge(null);
    setFeedbackPrompt(null);
    setFinalMotion(null);
    setCaseConfig(null);
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-gray-100">
      <PhaseHeader
        phase={phase}
        wsStatus={wsStatus}
        loopBadge={loopBadge}
        caseConfig={caseConfig}
        onReset={handleReset}
      />

      {phase === 'config' && (
        <ConfigPhase wsStatus={wsStatus} onStart={handleStart} />
      )}

      {(phase === 'research' || phase === 'gate1') && (
        <ResearchPhase
          frames={frames}
          agentStatus={agentStatus}
          findings={findings}
          phase={phase}
          feedbackPrompt={feedbackPrompt}
          researchFindings={researchFindings}
          onFeedbackSubmit={handleFeedbackSubmit}
          onFeedbackSkip={handleFeedbackSkip}
        />
      )}

      {phase === 'drafting' && (
        <DraftingPhase
          findings={researchFindings}
          diffState={diffState}
          events={events}
          wsStatus={wsStatus}
          loopBadge={loopBadge}
          phase={phase}
          feedbackPrompt={feedbackPrompt?.gate === 2 ? feedbackPrompt : null}
          onFeedbackSubmit={handleFeedbackSubmit}
          onFeedbackSkip={handleFeedbackSkip}
          onAddGuidance={handleAddGuidance}
          liveAlphaText={events
            .filter(e => e.type === 'agent_text' && e.agent === 'alpha')
            .map(e => e.text)
            .join('')}
        />
      )}

      {phase === 'complete' && (
        <CompletePhase
          motionText={finalMotion}
          score={diffState.score}
          threshold={diffState.threshold}
          events={events}
          wsStatus={wsStatus}
          onRunAgain={handleReset}
        />
      )}
    </div>
  );
}
