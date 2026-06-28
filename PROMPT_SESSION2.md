# Claude Code Prompt — Session 2: React Frontend
## Copy this entire prompt into Claude Code at session start

---

You are building the React frontend for **ABLE (Autonomous Back-Office Litigation Engine)**, a recursive multi-agent legal AI system. The Python backend from Session 1 is already complete and running at `localhost:8000`.

## Context

The backend streams WebSocket messages from `ws://localhost:8000/ws`. You need to build a 3-panel React dashboard that visualizes all of them in real time. This is NOT a chat interface — it is an operational command center.

**Working directory**: `able/` (already exists from Session 1)

---

## WebSocket Message Types (from backend)

```json
// Left panel: live browser screenshot
{"type": "playwright_frame", "data": "<base64_jpeg>", "action": "click_at", "x": 450, "y": 320}

// Right panel: agent streaming text
{"type": "agent_text", "agent": "alpha"|"beta"|"system"|"computer_use", "text": "...", "thinking": false}

// Right panel: collapsible thought trace
{"type": "thought", "agent": "beta", "text": "The argument fails because..."}

// Center panel: diff update
{"type": "diff_update", "old_text": "...", "new_text": "...", "iteration": 2}

// Right panel: status card
{"type": "loop_status", "iteration": 2, "score": 0.79, "threshold": 0.85, "status": "scoring"}

// Full screen modal
{"type": "hitl_required", "action": "submit_filing", "details": "About to click Submit"}

// End state
{"type": "task_complete", "output_path": "./output/motion_final.md", "message": "..."}

// Error
{"type": "error", "message": "..."}
```

---

## Step 1: Project Structure

Create inside `able/frontend/`:
```
frontend/
├── package.json
├── vite.config.js
├── index.html
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── components/
    │   ├── PlaywrightPanel.jsx
    │   ├── DiffGatePanel.jsx
    │   └── OrchestratorPanel.jsx
    └── workers/
        └── websocket.worker.js
```

---

## Step 2: Configuration Files

### `able/frontend/package.json`
```json
{
  "name": "able-frontend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-diff-viewer-continued": "^3.4.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.0",
    "vite": "^5.3.0",
    "tailwindcss": "^3.4.4",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.39"
  }
}
```

### `able/frontend/vite.config.js`
```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,
      }
    }
  }
})
```

### `able/frontend/index.html`
```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ABLE — Autonomous Back-Office Litigation Engine</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { background: #0d1117; color: #e6edf3; font-family: 'Courier New', monospace; overflow: hidden; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

Create `able/frontend/tailwind.config.js`:
```js
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {} },
  plugins: [],
}
```

Create `able/frontend/postcss.config.js`:
```js
export default {
  plugins: { tailwindcss: {}, autoprefixer: {} }
}
```

---

## Step 3: Web Worker (WebSocket lives here, NOT in main thread)

### `able/frontend/src/workers/websocket.worker.js`

```js
// This file runs in a background thread — no DOM access, no React
let socket = null;

self.onmessage = (event) => {
  const { type, payload } = event.data;

  if (type === 'CONNECT') {
    // Use proxied path so Vite forwards to backend
    socket = new WebSocket('ws://localhost:8000/ws');

    socket.onopen = () => {
      self.postMessage({ type: 'STATUS', data: 'CONNECTED' });
    };

    socket.onmessage = (wsEvent) => {
      try {
        const parsed = JSON.parse(wsEvent.data);
        self.postMessage({ type: 'MESSAGE', data: parsed });
      } catch (e) {
        console.error('Worker parse error', e);
      }
    };

    socket.onerror = (e) => {
      self.postMessage({ type: 'STATUS', data: 'ERROR' });
    };

    socket.onclose = () => {
      self.postMessage({ type: 'STATUS', data: 'DISCONNECTED' });
    };
  }

  if (type === 'SEND') {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  }

  if (type === 'DISCONNECT') {
    if (socket) socket.close();
  }
};
```

---

## Step 4: Components

### `able/frontend/src/components/PlaywrightPanel.jsx`

```jsx
// Left panel: live Playwright browser screenshot stream with crosshair overlay
import { useEffect, useRef } from 'react';

export default function PlaywrightPanel({ frame }) {
  const { data: base64, action, x, y } = frame || {};

  return (
    <div className="flex flex-col h-full bg-gray-950 border-r border-gray-800">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
        <span className="text-xs text-green-400 font-mono font-bold">PLAYWRIGHT MIRROR</span>
        <span className="text-xs text-gray-500 font-mono">{action || 'idle'}</span>
      </div>

      {/* Screenshot + crosshair overlay */}
      <div className="relative flex-1 overflow-hidden bg-gray-950 flex items-center justify-center">
        {base64 ? (
          <>
            <img
              src={`data:image/jpeg;base64,${base64}`}
              alt="Browser state"
              className="w-full h-full object-contain"
              style={{ imageRendering: 'crisp-edges' }}
            />
            {/* Crosshair overlay — positioned at click target */}
            {x > 0 && y > 0 && (
              <div
                className="absolute pointer-events-none transition-all duration-200"
                style={{
                  left: `${(x / 1440) * 100}%`,
                  top: `${(y / 900) * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="8" fill="none" stroke="#ef4444" strokeWidth="2" opacity="0.8" />
                  <line x1="12" y1="4" x2="12" y2="20" stroke="#ef4444" strokeWidth="1.5" opacity="0.8" />
                  <line x1="4" y1="12" x2="20" y2="12" stroke="#ef4444" strokeWidth="1.5" opacity="0.8" />
                </svg>
              </div>
            )}
          </>
        ) : (
          <div className="text-gray-600 text-xs font-mono text-center px-4">
            <div className="text-2xl mb-2">⚖️</div>
            <div>Awaiting portal navigation...</div>
            <div className="mt-1 text-gray-700">Click "Run ABLE" to begin</div>
          </div>
        )}
      </div>

      {/* Action label */}
      <div className="px-3 py-1 bg-gray-900 border-t border-gray-800">
        <span className="text-xs text-gray-500 font-mono">
          {action ? `→ ${action} @ (${x}, ${y})` : 'No active action'}
        </span>
      </div>
    </div>
  );
}
```

### `able/frontend/src/components/DiffGatePanel.jsx`

```jsx
// Center panel: Alpha draft vs Beta-revised diff view
import ReactDiffViewer from 'react-diff-viewer-continued';

export default function DiffGatePanel({ oldText, newText, iteration, score, threshold }) {
  const hasContent = oldText || newText;

  return (
    <div className="flex flex-col h-full bg-gray-950 border-r border-gray-800">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
        <span className="text-xs text-blue-400 font-mono font-bold">DIFF GATE</span>
        <div className="flex items-center gap-3">
          {iteration && (
            <span className="text-xs text-gray-400 font-mono">iter {iteration}</span>
          )}
          {score !== null && score !== undefined && (
            <span
              className="text-xs font-mono font-bold px-2 py-0.5 rounded"
              style={{
                color: score >= threshold ? '#4ade80' : score >= 0.6 ? '#facc15' : '#f87171',
                backgroundColor: score >= threshold ? '#052e16' : score >= 0.6 ? '#1c1c00' : '#1c0000',
              }}
            >
              {score.toFixed(2)} / {threshold}
            </span>
          )}
        </div>
      </div>

      {/* Diff viewer */}
      <div className="flex-1 overflow-auto">
        {hasContent ? (
          <div style={{ fontSize: '11px', fontFamily: 'Courier New, monospace' }}>
            <ReactDiffViewer
              oldValue={oldText || ''}
              newValue={newText || ''}
              splitView={true}
              hideLineNumbers={false}
              leftTitle="Agent Alpha — Draft"
              rightTitle="Agent Beta — Revised"
              styles={{
                variables: {
                  dark: {
                    diffViewerBackground: '#0d1117',
                    addedBackground: '#0d2b0d',
                    removedBackground: '#2b0d0d',
                    wordAddedBackground: '#1a4a1a',
                    wordRemovedBackground: '#4a1a1a',
                    addedColor: '#4ade80',
                    removedColor: '#f87171',
                    defaultColor: '#e6edf3',
                    titleBackground: '#161b22',
                    titleColor: '#8b949e',
                  }
                },
                contentText: { fontSize: '11px' },
              }}
              useDarkTheme={true}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-600 text-xs font-mono text-center px-4">
            <div className="text-2xl mb-2">📄</div>
            <div>Diff view will appear</div>
            <div>after first agent iteration</div>
          </div>
        )}
      </div>
    </div>
  );
}
```

### `able/frontend/src/components/OrchestratorPanel.jsx`

```jsx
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
    drafting: '✍️ Alpha drafting...',
    critiquing: '⚔️ Beta critiquing...',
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
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 bg-gray-900">
        <span className="text-xs text-yellow-400 font-mono font-bold">ORCHESTRATION CONSOLE</span>
        <span className={`text-xs font-mono ${status === 'CONNECTED' ? 'text-green-400' : 'text-red-400'}`}>
          ⬤ {status}
        </span>
      </div>

      {/* Event log */}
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
                ⚠️ {event.message}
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
```

---

## Step 5: App Root

### `able/frontend/src/App.jsx`

```jsx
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

  const workerRef = useRef(null);

  // Initialize Web Worker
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

    // Auto-connect
    workerRef.current.postMessage({ type: 'CONNECT' });

    return () => workerRef.current?.terminate();
  }, []);

  const handleMessage = useCallback((msg) => {
    switch (msg.type) {
      case 'playwright_frame':
        setCurrentFrame(msg);
        break;

      case 'agent_text':
        // Accumulate text chunks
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

  const handleRunAble = () => {
    if (wsStatus !== 'CONNECTED' || isRunning) return;
    setIsRunning(true);
    setEvents([]);
    setCurrentFrame(null);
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
      {/* Header */}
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

      {/* 3-Panel Layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Playwright Mirror (30%) */}
        <div className="w-[30%] shrink-0">
          <PlaywrightPanel frame={currentFrame} />
        </div>

        {/* Center: Diff Gate (40%) */}
        <div className="flex-1">
          <DiffGatePanel
            oldText={diffState.oldText}
            newText={diffState.newText}
            iteration={diffState.iteration}
            score={diffState.score}
            threshold={diffState.threshold}
          />
        </div>

        {/* Right: Orchestration Console (30%) */}
        <div className="w-[30%] shrink-0">
          <OrchestratorPanel events={events} status={wsStatus} />
        </div>
      </div>

      {/* HITL Modal */}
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
```

### `able/frontend/src/main.jsx`
```jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

Create `able/frontend/src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

* { scrollbar-width: thin; scrollbar-color: #374151 #0d1117; }
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: #0d1117; }
::-webkit-scrollbar-thumb { background: #374151; border-radius: 2px; }
```

---

## Step 6: Install and Run

```bash
cd able/frontend
npm install
npm run dev
```

Open `http://localhost:5173` — you should see the 3-panel dashboard.

Make sure the backend is running at `localhost:8000` first:
```bash
# In another terminal:
cd able/backend && source venv/bin/activate && uvicorn main:app --reload --port 8000
```

---

## Step 7: Verify

- [ ] Three panels visible: Playwright Mirror (left), Diff Gate (center), Orchestration Console (right)
- [ ] "Run ABLE" button activates when backend is connected (status shows green dot CONNECTED)
- [ ] Clicking "Run ABLE" sends message to backend and button shows "⟳ RUNNING..."
- [ ] Screenshots appear in left panel as backend streams playwright_frame events
- [ ] Agent text streams into right panel in real time (blue for Alpha, red for Beta)
- [ ] Diff view populates in center panel on diff_update events
- [ ] Score progress bar appears in right panel on loop_status events
- [ ] No console errors; UI stays smooth during streaming
- [ ] HITL modal appears when backend sends hitl_required event (test by temporarily adding one to main.py)

---

## Important Notes

- **Do not use localStorage** — all state is in React useState hooks
- **react-diff-viewer-continued** may need `useDarkTheme={true}` prop to avoid white flash
- The WebSocket worker path must use `new URL('./workers/websocket.worker.js', import.meta.url)` — not a raw string
- **Tailwind**: Only use core utility classes (no plugins). The project uses CDN-free Tailwind via PostCSS.
- The `handleMessage` function is intentionally defined inside App.jsx — do not move it to a separate file or worker
