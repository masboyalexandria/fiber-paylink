// Local CONNECT forwarder (VM harness only): accepts HTTP CONNECT on
// 127.0.0.1:18080 and chains it through the VM egress proxy, so tools
// that honor HTTPS_PROXY (Go's default transport in cloudflared) can
// reach the internet from this VM. The egress proxy only allows
// CONNECT to standard web ports, which is exactly what this tests.
import { createServer, connect } from "node:net";

const upstream = new URL(process.env.https_proxy ?? process.env.HTTPS_PROXY);
const server = createServer((client) => {
  let buf = Buffer.alloc(0);
  const onData = (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    const end = buf.indexOf("\r\n\r\n");
    if (end === -1) return;
    client.off("data", onData);
    const head = buf.subarray(0, end).toString();
    const m = head.match(/^CONNECT ([^:]+):(\d+)/);
    if (!m) {
      client.end("HTTP/1.1 400 Bad Request\r\n\r\n");
      return;
    }
    const [, host, port] = m;
    console.log(`CONNECT ${host}:${port}`);
    const up = connect(Number(upstream.port), upstream.hostname, () => {
      up.write(`CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}\r\n\r\n`);
    });
    let ubuf = Buffer.alloc(0);
    const onUp = (c) => {
      ubuf = Buffer.concat([ubuf, c]);
      const uend = ubuf.indexOf("\r\n\r\n");
      if (uend === -1) return;
      up.off("data", onUp);
      const status = ubuf.subarray(0, uend).toString().split("\r\n")[0];
      console.log(`  upstream: ${status}`);
      if (!status.includes(" 200")) {
        client.end(`HTTP/1.1 502 Bad Gateway\r\n\r\n`);
        up.end();
        return;
      }
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      const rest = ubuf.subarray(uend + 4);
      if (rest.length) client.write(rest);
      const leftover = buf.subarray(end + 4);
      if (leftover.length) up.write(leftover);
      client.pipe(up);
      up.pipe(client);
    };
    up.on("data", onUp);
    up.on("error", (e) => {
      console.log(`  upstream error: ${e.message}`);
      client.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    });
    client.on("error", () => up.destroy());
  };
  client.on("data", onData);
});
server.listen(18080, "127.0.0.1", () => console.log("connect forwarder on 18080"));
