#!/usr/bin/env node
// ssh ProxyCommand helper: pipes stdin/stdout to the local pinggy relay.
import { connect } from "node:net";
const s = connect(18081, "127.0.0.1");
process.stdin.pipe(s);
s.pipe(process.stdout);
s.on("error", () => process.exit(1));
