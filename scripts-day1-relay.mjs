// Day 1 test-harness relay (VM only — production uses direct endpoints).
// The VM's Chrome cannot use the egress proxy, so this relay forwards:
//   http://127.0.0.1:19002/  -> https://testnet.ckbapp.dev/   (CKB RPC)
//   ws://127.0.0.1:19001     -> wss://thrall.fiber.channel   (Fiber peer)
// Node fetch/ws go through the env egress proxy. The WS relay is a
// transparent pipe: the libp2p peer identity is cryptographic, so the
// relayed connection still authenticates as the real public peer.
import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { HttpsProxyAgent } from "https-proxy-agent";

const RPC_UPSTREAM = "https://testnet.ckbapp.dev/";
const WS_UPSTREAM = "wss://thrall.fiber.channel";
const proxy = process.env.https_proxy ?? process.env.HTTPS_PROXY;
const agent = proxy ? new HttpsProxyAgent(proxy) : undefined;

// --- CKB RPC relay ---
const rpcServer = createServer(async (req, res) => {
  console.log("rpc req", req.method, req.url);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    res.end();
    return;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const reqBody = Buffer.concat(chunks).toString();
  console.log("rpc body", reqBody.slice(0, 600));
  try {
    const upstream = await fetch(RPC_UPSTREAM, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: reqBody,
    });
    const text = await upstream.text();
    console.log("rpc resp", upstream.status, text.slice(0, 600));
    res.writeHead(upstream.status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    res.end(text);
  } catch (e) {
    res.writeHead(502, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
    res.end(JSON.stringify({ error: String(e) }));
  }
});
rpcServer.listen(19002, "127.0.0.1", () => console.log("rpc relay on 19002"));

// --- Fiber WSS relay ---
const wss = new WebSocketServer({ port: 19001, host: "127.0.0.1" });
wss.on("connection", (client, req) => {
  console.log("ws client connected", req.url);
  const upstream = new WebSocket(WS_UPSTREAM, { agent });
  const queue = [];
  upstream.on("open", () => {
    console.log("ws upstream open");
    for (const m of queue) upstream.send(m);
    queue.length = 0;
  });
  client.on("message", (data) => {
    if (upstream.readyState === WebSocket.OPEN) upstream.send(data);
    else queue.push(data);
  });
  upstream.on("message", (data) => {
    if (client.readyState === WebSocket.OPEN) client.send(data);
  });
  const closeBoth = () => {
    try { client.close(); } catch {}
    try { upstream.close(); } catch {}
  };
  client.on("close", closeBoth);
  upstream.on("close", closeBoth);
  upstream.on("error", (e) => { console.log("ws upstream error", e.message); closeBoth(); });
  client.on("error", () => closeBoth());
});
console.log("ws relay on 19001");
