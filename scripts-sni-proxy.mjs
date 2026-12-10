// SNI transparent proxy (VM harness only): cloudflared ignores
// HTTPS_PROXY, so /etc/hosts points its hosts (api.trycloudflare.com,
// region1/region2.v2.argotunnel.com) at 127.0.0.1 and this proxy
// peeks the TLS ClientHello SNI, CONNECTs through the VM egress
// proxy to SNI:<listenPort>, and pipes raw TLS end to end —
// certificates stay genuine, cloudflared needs no proxy support.
import { createServer, connect } from "node:net";

const upstream = new URL(process.env.https_proxy ?? process.env.HTTPS_PROXY);

function parseSni(buf) {
  try {
    if (buf[0] !== 0x16) return null;
    let off = 5; // record header
    if (buf[off] !== 0x01) return null; // ClientHello
    off += 4; // handshake header
    off += 2 + 32; // version + random
    const sidLen = buf[off];
    off += 1 + sidLen;
    const csLen = buf.readUInt16BE(off);
    off += 2 + csLen;
    const compLen = buf[off];
    off += 1 + compLen;
    const extLen = buf.readUInt16BE(off);
    off += 2;
    const extEnd = off + extLen;
    while (off + 4 <= extEnd) {
      const type = buf.readUInt16BE(off);
      const len = buf.readUInt16BE(off + 2);
      if (type === 0x0000) {
        let p = off + 4;
        p += 2; // server_name_list length
        const nameType = buf[p];
        const nameLen = buf.readUInt16BE(p + 1);
        if (nameType === 0) return buf.subarray(p + 3, p + 3 + nameLen).toString();
      }
      off += 4 + len;
    }
  } catch {}
  return null;
}

function listen(port) {
  const server = createServer((client) => {
    let buf = Buffer.alloc(0);
    const onData = (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length < 5) return;
      const recLen = buf.readUInt16BE(3);
      if (buf.length < 5 + recLen) return;
      client.off("data", onData);
      const sni = parseSni(buf);
      if (!sni) {
        console.log(`:${port} no SNI, dropping`);
        client.end();
        return;
      }
      console.log(`:${port} SNI ${sni}`);
      const up = connect(Number(upstream.port), upstream.hostname, () => {
        up.write(`CONNECT ${sni}:${port} HTTP/1.1\r\nHost: ${sni}:${port}\r\n\r\n`);
      });
      let ubuf = Buffer.alloc(0);
      const onUp = (c) => {
        ubuf = Buffer.concat([ubuf, c]);
        const uend = ubuf.indexOf("\r\n\r\n");
        if (uend === -1) return;
        up.off("data", onUp);
        const status = ubuf.subarray(0, uend).toString().split("\r\n")[0];
        console.log(`  CONNECT ${sni}:${port} -> ${status}`);
        if (!status.includes(" 200")) {
          client.end();
          up.end();
          return;
        }
        const rest = ubuf.subarray(uend + 4);
        if (rest.length) client.write(rest);
        up.write(buf);
        client.pipe(up);
        up.pipe(client);
      };
      up.on("data", onUp);
      up.on("error", (e) => {
        console.log(`  upstream error: ${e.message}`);
        client.destroy();
      });
      client.on("error", () => up.destroy());
    };
    client.on("data", onData);
  });
  server.listen(port, "127.0.0.1", () => console.log(`sni proxy on ${port}`));
}

listen(443);
listen(7844);
