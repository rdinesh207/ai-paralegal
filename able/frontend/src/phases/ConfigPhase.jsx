// Gate 0: pre-run task configuration form
import { useState } from 'react';

const MOTION_TYPES = [
  { value: 'msj', label: 'Motion for Summary Judgment' },
  { value: 'mtd', label: 'Motion to Dismiss' },
  { value: 'demurrer', label: 'Demurrer' },
  { value: 'mpc', label: 'Motion for Protective Order' },
];

export default function ConfigPhase({ wsStatus, onStart }) {
  const [caseNum, setCaseNum] = useState('2024-CV-08821');
  const [motionType, setMotionType] = useState('msj');
  const [focus, setFocus] = useState('temporal proximity, pretext defense, whistleblower protection');
  const [instructions, setInstructions] = useState('');

  const canStart = wsStatus === 'CONNECTED' && caseNum.trim();

  const handleStart = () => {
    if (!canStart) return;
    const motionLabel = MOTION_TYPES.find(m => m.value === motionType)?.label || motionType;
    onStart({
      case: caseNum.trim(),
      task: `Draft ${motionLabel}`,
      focus: focus.trim(),
      instructions: instructions.trim(),
    });
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-gray-950 p-6">
      <div className="w-full max-w-xl">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="text-4xl mb-3">⚖</div>
          <h1 className="text-2xl font-bold text-white font-mono tracking-wide">ABLE v2</h1>
          <p className="text-gray-500 text-sm mt-2">Autonomous Back-Office Litigation Engine</p>
          <p className="text-gray-600 text-xs mt-1">4 parallel Computer Use agents · adversarial drafting loop · human oversight</p>
        </div>

        {/* Form card */}
        <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 space-y-4">
          <div>
            <label className="block text-xs font-mono font-bold text-gray-400 mb-1.5 uppercase tracking-wider">
              Case Number / Name
            </label>
            <input
              type="text"
              value={caseNum}
              onChange={e => setCaseNum(e.target.value)}
              className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm font-mono outline-none focus:border-blue-600"
              placeholder="e.g. 2024-CV-08821 or Smith v. State"
            />
          </div>

          <div>
            <label className="block text-xs font-mono font-bold text-gray-400 mb-1.5 uppercase tracking-wider">
              Motion Type
            </label>
            <select
              value={motionType}
              onChange={e => setMotionType(e.target.value)}
              className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm font-mono outline-none focus:border-blue-600"
            >
              {MOTION_TYPES.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono font-bold text-gray-400 mb-1.5 uppercase tracking-wider">
              Focus Areas
            </label>
            <input
              type="text"
              value={focus}
              onChange={e => setFocus(e.target.value)}
              className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm font-mono outline-none focus:border-blue-600"
              placeholder="e.g. temporal proximity, pretext defense"
            />
            <p className="text-xs text-gray-600 mt-1">Comma-separated legal theories to emphasize</p>
          </div>

          <div>
            <label className="block text-xs font-mono font-bold text-gray-400 mb-1.5 uppercase tracking-wider">
              Additional Instructions <span className="text-gray-600 normal-case">(optional)</span>
            </label>
            <textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              rows={3}
              className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm font-mono outline-none focus:border-blue-600 resize-none"
              placeholder="Special instructions for Agent Alpha..."
            />
          </div>

          <button
            onClick={handleStart}
            disabled={!canStart}
            className={`w-full py-3.5 rounded-lg text-base font-mono font-bold transition-all ${
              !canStart
                ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                : 'bg-green-800 hover:bg-green-700 text-green-200 cursor-pointer shadow-lg shadow-green-900/30'
            }`}
          >
            {wsStatus !== 'CONNECTED'
              ? `● ${wsStatus} — waiting for backend`
              : '▶ START ABLE — 4 Parallel Research Agents'}
          </button>
        </div>

        {/* Info pills */}
        <div className="flex gap-3 mt-4 justify-center flex-wrap">
          {[
            { icon: '🏛', text: 'Court Portal' },
            { icon: '📚', text: 'Precedents' },
            { icon: '🔍', text: 'Opp. Counsel' },
            { icon: '🗂', text: 'Evidence' },
          ].map(({ icon, text }) => (
            <div key={text} className="flex items-center gap-1.5 px-3 py-1 bg-gray-900 border border-gray-800 rounded-full text-xs text-gray-500 font-mono">
              <span>{icon}</span>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
