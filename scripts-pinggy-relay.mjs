// Fixed-target TCP relay (VM harness only): listens on 127.0.0.1:18081
// and chains every connection through the VM egress proxy (CONNECT) to
// a.pinggy.io:443, so `ssh` can reach Pinggy's SSH-over-443 endpoint
// from this VM. Usage: node scripts-pinggy-relay.mjs
import { createServer, connect } from "node:net";

const upstream = new URL(process.env.https_proxy ?? process.env.HTTPS_PROXY);
const TARGET_HOST = "a.pinggy.io";
const TARGET_PORT = 443;

const server = createServer((client) => {
  const up = connect(Number(upstream.port), upstream.hostname, () => {
    up.write(
      `CONNECT ${TARGET_HOST}:${TARGET_PORT} HTTP/1.1\r\nHost: ${TARGET_HOST}:${TARGET_PORT}\r\n\r\n`,
    );
  });
  let ubuf = Buffer.alloc(0);
  const onUp = (c) => {
    ubuf = Buffer.concat([ubuf, c]);
    const uend = ubuf.indexOf("\r\n\r\n");
    if (uend === -1) return;
    up.off("data", onUp);
    const status = ubuf.subarray(0, uend).toString().split("\r\n")[0];
    console.log(`upstream CONNECT: ${status}`);
    if (!status.includes(" 200")) {
      client.end();
      up.end();
      return;
    }
    const rest = ubuf.subarray(uend + 4);
    if (rest.length) client.write(rest);
    client.pipe(up);
    up.pipe(client);
  };
  up.on("data", onUp);
  up.on("error", (e) => {
    console.log(`upstream error: ${e.message}`);
    client.destroy();
  });
  client.on("error", () => up.destroy());
});
server.listen(18081, "127.0.0.1", () =>
  console.log(`pinggy relay on 18081 -> ${TARGET_HOST}:${TARGET_PORT}`),
);
