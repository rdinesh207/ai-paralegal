// This file runs in a background thread — no DOM access, no React
let socket = null;

self.onmessage = (event) => {
  const { type, payload } = event.data;

  if (type === 'CONNECT') {
    const proto = self.location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${proto}//${self.location.host}/ws`);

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

    socket.onerror = () => {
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
