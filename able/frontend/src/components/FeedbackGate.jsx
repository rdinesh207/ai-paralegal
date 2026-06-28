// Reusable feedback gate component.
// gate=1: full-screen blocking overlay showing research findings
// gate=2: inline card in the drafting panel
import { useState, useEffect } from 'react';

function CountdownBar({ seconds, total }) {
  return (
    <div className="w-full bg-gray-800 rounded-full h-1 mt-2">
      <div
        className="h-1 rounded-full bg-blue-500 transition-all duration-1000"
        style={{ width: `${(seconds / total) * 100}%` }}
      />
    </div>
  );
}

export default function FeedbackGate({ gate, prompt, placeholder, timeout, findings, onSubmit, onSkip }) {
  const [text, setText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(timeout || 60);

  useEffect(() => {
    if (!timeout) return;
    const start = timeout;
    setSecondsLeft(start);
    const interval = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          onSkip?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timeout]);

  const handleSubmit = () => {
    onSubmit(text);
  };

  const handleSkip = () => {
    onSkip?.();
  };

  // Gate 2: inline compact card
  if (gate === 2) {
    return (
      <div className="border border-yellow-700 rounded-lg bg-yellow-950/40 p-3 mx-2 mb-2">
        <div className="text-yellow-400 font-mono text-xs font-bold mb-1">
          ✏ GATE 2 — REVISION GUIDANCE
        </div>
        <div className="text-gray-300 text-xs mb-2">{prompt}</div>
        <div className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            placeholder={placeholder}
            className="flex-1 px-2 py-1.5 bg-gray-900 border border-gray-700 rounded text-xs text-gray-200 placeholder-gray-600 outline-none focus:border-yellow-600"
          />
          <button
            onClick={handleSubmit}
            className="px-3 py-1.5 bg-yellow-700 hover:bg-yellow-600 text-yellow-100 text-xs font-bold rounded font-mono"
          >
            Add
          </button>
          <button
            onClick={handleSkip}
            className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-400 text-xs rounded font-mono"
          >
            Skip ({secondsLeft}s)
          </button>
        </div>
        <CountdownBar seconds={secondsLeft} total={timeout || 20} />
      </div>
    );
  }

  // Gate 1: full-screen overlay
  const agentLabels = {
    cu1: { icon: '🏛', label: 'Court Portal' },
    cu2: { icon: '📚', label: 'Precedents' },
    cu3: { icon: '🔍', label: 'Opposing Counsel' },
    cu4: { icon: '🗂', label: 'Evidence' },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-gray-900 border border-blue-700 rounded-xl max-w-2xl w-full mx-4 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-blue-950 border-b border-blue-800 px-6 py-4">
          <div className="text-blue-300 font-mono font-bold text-sm mb-1">
            ✅ GATE 1 — RESEARCH COMPLETE
          </div>
          <div className="text-gray-400 font-mono text-xs">
            All 4 agents finished. Review findings before drafting begins.
          </div>
        </div>

        {/* Findings */}
        {findings && (
          <div className="px-6 py-4 space-y-2 max-h-64 overflow-y-auto">
            {Object.entries(findings).map(([aid, finding]) => {
              const { icon, label } = agentLabels[aid] || { icon: '🤖', label: aid };
              return (
                <div key={aid} className="flex gap-3 p-3 bg-gray-800 rounded-lg border border-gray-700">
                  <span className="text-lg shrink-0">{icon}</span>
                  <div>
                    <div className="text-xs font-bold text-gray-400 font-mono mb-1">{label}</div>
                    <div className="text-xs text-gray-300 leading-relaxed">{finding}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Guidance input */}
        <div className="px-6 py-4 border-t border-gray-800">
          <div className="text-xs text-gray-400 font-mono mb-2">{prompt}</div>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={placeholder}
            rows={3}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 placeholder-gray-600 outline-none focus:border-blue-600 resize-none"
          />
        </div>

        {/* Actions */}
        <div className="px-6 py-4 bg-gray-950 border-t border-gray-800 flex gap-3 items-center">
          <button
            onClick={handleSubmit}
            className="flex-1 py-2.5 bg-blue-700 hover:bg-blue-600 text-white font-mono font-bold text-sm rounded-lg"
          >
            ▶ Start Drafting{text ? ' with Guidance' : ''}
          </button>
          <button
            onClick={handleSkip}
            className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-400 font-mono text-sm rounded-lg"
          >
            Skip ({secondsLeft}s)
          </button>
        </div>
        <CountdownBar seconds={secondsLeft} total={timeout || 60} />
      </div>
    </div>
  );
}
