import { useState, useEffect, useRef, useCallback } from 'react';
import PlaywrightPanel from './components/PlaywrightPanel';
import DiffGatePanel from './components/DiffGatePanel';
import OrchestratorPanel from './components/OrchestratorPanel';

export default function App() {
  const [wsStatus, setWsStatus] = useState('DISCONNECTED');
  const [isRunning, setIsRunning] = useState(false);
  const [events, setEvents] = useState([]);
  const [currentFrame, setCurrentFrame] = useState(null);
  const [diffState, setDiffState] = useState({ oldText: '', newText: '', iteration: null, score: null, threshold: 0.85 });
  const [hitlModal, setHitlModal] = useState(null);
  const [loopBadge, setLoopBadge] = useState(null); // { iteration, score, status }

  const workerRef = useRef(null);

  const handleMessage = useCallback((msg) => {
    switch (msg.type) {
      case 'playwright_frame':
        setCurrentFrame(msg);
        break;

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
        if (msg.score !== null) {
          setDiffState(prev => ({ ...prev, score: msg.score, threshold: msg.threshold }));
        }
        break;

      case 'hitl_required':
        setHitlModal(msg);
        break;

      case 'task_complete':
        setEvents(prev => [...prev, msg]);
        setIsRunning(false);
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

  const handleRunAble = () => {
    if (wsStatus !== 'CONNECTED' || isRunning) return;
    setIsRunning(true);
    setEvents([]);
    setCurrentFrame(null);
    setLoopBadge(null);
    setDiffState({ oldText: '', newText: '', iteration: null, score: null, threshold: 0.85 });
    workerRef.current.postMessage({
      type: 'SEND',
      payload: { action: 'run_able', case: 'Smith v. State' }
    });
  };

  const handleHitlConfirm = (confirmed) => {
    workerRef.current.postMessage({
      type: 'SEND',
      payload: { action: 'hitl_response', confirmed }
    });
    setHitlModal(null);
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-gray-100">
      <header className="flex items-center justify-between px-4 py-2 bg-gray-900 border-b border-gray-700 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-white font-mono font-bold text-sm tracking-wider">⚖ ABLE</span>
          <span className="text-gray-500 font-mono text-xs hidden sm:block">
            Autonomous Back-Office Litigation Engine
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-gray-500">
            Smith v. State | 2024-CV-08821
          </span>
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
          <button
            onClick={handleRunAble}
            disabled={wsStatus !== 'CONNECTED' || isRunning}
            className={`px-4 py-1.5 text-xs font-mono font-bold rounded transition-all ${
              wsStatus !== 'CONNECTED'
                ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                : isRunning
                ? 'bg-yellow-900 text-yellow-300 cursor-not-allowed animate-pulse'
                : 'bg-green-900 text-green-300 hover:bg-green-800 cursor-pointer'
            }`}
          >
            {isRunning ? '⟳ RUNNING...' : '▶ RUN ABLE'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-[30%] shrink-0">
          <PlaywrightPanel frame={currentFrame} />
        </div>

        <div className="flex-1">
          <DiffGatePanel
            oldText={diffState.oldText}
            newText={diffState.newText}
            iteration={diffState.iteration}
            score={diffState.score}
            threshold={diffState.threshold}
          />
        </div>

        <div className="w-[30%] shrink-0">
          <OrchestratorPanel events={events} status={wsStatus} />
        </div>
      </div>

      {hitlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/70">
          <div className="bg-gray-900 border border-red-700 rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl">
            <div className="text-red-400 font-mono font-bold text-sm mb-2">
              ⚠ HUMAN CONFIRMATION REQUIRED
            </div>
            <div className="text-gray-300 font-mono text-xs mb-1">Action: {hitlModal.action}</div>
            <div className="text-gray-400 font-mono text-xs mb-4 p-2 bg-gray-950 rounded border border-gray-800">
              {hitlModal.details}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => handleHitlConfirm(true)}
                className="flex-1 py-2 bg-green-900 text-green-300 font-mono text-xs rounded hover:bg-green-800"
              >
                ✓ CONFIRM
              </button>
              <button
                onClick={() => handleHitlConfirm(false)}
                className="flex-1 py-2 bg-red-900 text-red-300 font-mono text-xs rounded hover:bg-red-800"
              >
                ✗ DENY
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
