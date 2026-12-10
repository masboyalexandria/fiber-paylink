// Fiber PayLink LSP relay: splices browser WSS connections to the VM agent,
// which pipes each connection to the local fnn WebSocket listener (127.0.0.1:8229).
// Transport-only: libp2p identity stays cryptographic end-to-end.

export class RelayRoom {
  constructor(state) {
    this.state = state;
    this.agent = null; // WebSocket from the VM agent
    this.clients = new Map(); // id -> WebSocket (browser)
    this.nextId = 1;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("fiber-paylink relay", { status: 200 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    if (url.pathname === "/agent") {
      // VM agent connection (single). Replace any stale one.
      if (this.agent) {
        try { this.agent.close(1012, "replaced"); } catch {}
      }
      this.agent = server;
      server.addEventListener("message", (ev) => this.onAgentMessage(ev));
      server.addEventListener("close", () => {
        if (this.agent === server) this.agent = null;
        for (const [id, ws] of this.clients) {
          try { ws.close(1011, "relay agent disconnected"); } catch {}
          this.clients.delete(id);
        }
      });
      server.send(JSON.stringify({ t: "ready" }));
      return new Response(null, { status: 101, webSocket: client });
    }

    // Browser client connection.
    if (!this.agent) {
      server.close(1011, "relay agent offline");
      return new Response(null, { status: 101, webSocket: client });
    }
    const id = String(this.nextId++);
    this.clients.set(id, server);
    this.agent.send(JSON.stringify({ t: "open", id }));
    server.addEventListener("message", (ev) => {
      if (!this.agent) return;
      const data = typeof ev.data === "string" ? ev.data : bufToB64(ev.data);
      this.agent.send(JSON.stringify({ t: "data", id, data, bin: typeof ev.data !== "string" }));
    });
    const cleanup = () => {
      if (this.clients.delete(id) && this.agent) {
        try { this.agent.send(JSON.stringify({ t: "close", id })); } catch {}
      }
    };
    server.addEventListener("close", cleanup);
    server.addEventListener("error", cleanup);
    return new Response(null, { status: 101, webSocket: client });
  }

  onAgentMessage(ev) {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    const ws = this.clients.get(msg.id);
    if (!ws) return;
    if (msg.t === "data") {
      ws.send(msg.bin ? b64ToBuf(msg.data) : msg.data);
    } else if (msg.t === "close") {
      this.clients.delete(msg.id);
      try { ws.close(1000, "upstream closed"); } catch {}
    }
  }
}

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(s);
}

function b64ToBuf(b64) {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes.buffer;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response("ok", { status: 200 });
    }
    const id = env.RELAY.idFromName("fiber-paylink-lsp");
    const stub = env.RELAY.get(id);
    return stub.fetch(request);
  },
};
