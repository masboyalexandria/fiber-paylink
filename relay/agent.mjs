// VM-side relay agent: dials the Cloudflare Worker, and for each browser
// connection the Worker forwards, opens a local WebSocket to fnn (127.0.0.1:8229)
// and pipes frames both ways. Reconnects with backoff. Run under systemd or nohup.
import WebSocket from "ws";
import { HttpsProxyAgent } from "https-proxy-agent";

const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy;
const agentOpts = proxyUrl ? { agent: new HttpsProxyAgent(proxyUrl) } : {};

const WORKER_WSS = process.env.RELAY_WSS; // wss://fiber-paylink-relay.<sub>.workers.dev/agent
const FNN_WS = process.env.FNN_WS || "ws://127.0.0.1:8229";
if (!WORKER_WSS) { console.error("RELAY_WSS env required"); process.exit(1); }

const conns = new Map(); // id -> local ws
let backoff = 1000;

function connect() {
  const agent = new WebSocket(WORKER_WSS, agentOpts);
  agent.on("open", () => { backoff = 1000; console.log(new Date().toISOString(), "agent connected"); });
  agent.on("message", (raw) => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.t === "open") {
      const local = new WebSocket(FNN_WS);
      conns.set(msg.id, local);
      local.on("message", (data, isBinary) => {
        if (agent.readyState !== WebSocket.OPEN) return;
        agent.send(JSON.stringify({ t: "data", id: msg.id, bin: isBinary, data: isBinary ? Buffer.from(data).toString("base64") : data.toString() }));
      });
      local.on("close", () => {
        conns.delete(msg.id);
        if (agent.readyState === WebSocket.OPEN) agent.send(JSON.stringify({ t: "close", id: msg.id }));
      });
      local.on("error", () => { try { local.close(); } catch {} });
      // Buffer messages that arrive before local opens.
      local._queue = [];
      local.on("open", () => { for (const q of local._queue) local.send(q); local._queue = null; });
    } else if (msg.t === "data") {
      const local = conns.get(msg.id);
      if (!local) return;
      const payload = msg.bin ? Buffer.from(msg.data, "base64") : msg.data;
      if (local.readyState === WebSocket.OPEN) local.send(payload);
      else if (local._queue) local._queue.push(payload);
    } else if (msg.t === "close") {
      const local = conns.get(msg.id);
      if (local) { conns.delete(msg.id); try { local.close(); } catch {} }
    }
  });
  agent.on("close", () => {
    for (const [, local] of conns) { try { local.close(); } catch {} }
    conns.clear();
    console.log(new Date().toISOString(), "agent disconnected; reconnect in", backoff, "ms");
    setTimeout(connect, backoff);
    backoff = Math.min(backoff * 2, 30000);
  });
  agent.on("error", (e) => console.error("agent error:", e.message));
}
connect();
