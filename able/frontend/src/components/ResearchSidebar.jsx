// Collapsible research findings sidebar for DraftingPhase
import { useState } from 'react';

const AGENT_META = {
  cu1: { icon: '🏛', label: 'Court Portal', color: 'text-blue-400' },
  cu2: { icon: '📚', label: 'Precedents', color: 'text-purple-400' },
  cu3: { icon: '🔍', label: 'Opp. Counsel', color: 'text-orange-400' },
  cu4: { icon: '🗂', label: 'Evidence', color: 'text-green-400' },
};

export default function ResearchSidebar({ findings, onAddGuidance }) {
  const [collapsed, setCollapsed] = useState(false);
  const [guidanceText, setGuidanceText] = useState('');

  if (collapsed) {
    return (
      <div className="w-8 shrink-0 border-r border-gray-800 flex flex-col items-center py-3 bg-gray-950 cursor-pointer"
           onClick={() => setCollapsed(false)}>
        <span className="text-gray-600 text-xs font-mono rotate-90 whitespace-nowrap select-none" style={{ writingMode: 'vertical-rl' }}>
          RESEARCH
        </span>
      </div>
    );
  }

  return (
    <div className="w-56 shrink-0 border-r border-gray-800 flex flex-col bg-gray-950 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-900 border-b border-gray-800 shrink-0">
        <span className="text-xs font-mono font-bold text-blue-400">RESEARCH</span>
        <button onClick={() => setCollapsed(true)} className="text-gray-600 hover:text-gray-400 text-xs">◁</button>
      </div>

      {/* Findings */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3">
        {Object.entries(AGENT_META).map(([aid, meta]) => {
          const finding = findings?.[aid];
          return (
            <div key={aid} className="text-xs">
              <div className={`flex items-center gap-1.5 mb-1 font-mono font-bold ${meta.color}`}>
                <span>{meta.icon}</span>
                <span>{meta.label}</span>
              </div>
              {finding ? (
                <p className="text-gray-400 leading-relaxed">{finding}</p>
              ) : (
                <p className="text-gray-700 italic">No data</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Guidance input */}
      <div className="px-3 py-2 border-t border-gray-800 shrink-0">
        <div className="text-xs font-mono text-gray-600 mb-1.5">Add guidance:</div>
        <div className="flex gap-1">
          <input
            type="text"
            value={guidanceText}
            onChange={e => setGuidanceText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && guidanceText.trim()) {
                onAddGuidance?.(guidanceText.trim());
                setGuidanceText('');
              }
            }}
            placeholder="e.g. Cite Freund..."
            className="flex-1 px-2 py-1 bg-gray-900 border border-gray-800 rounded text-xs text-gray-300 placeholder-gray-700 outline-none focus:border-blue-700"
          />
          <button
            onClick={() => {
              if (guidanceText.trim()) {
                onAddGuidance?.(guidanceText.trim());
                setGuidanceText('');
              }
            }}
            className="px-2 py-1 bg-blue-900 text-blue-300 text-xs rounded hover:bg-blue-800"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
