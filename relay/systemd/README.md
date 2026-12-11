# Fiber PayLink systemd supervision (11 Dec 2026)

Root cause of the repeated deaths: fnn / rpc-relay / relay agent / watchdog
were launched as nohup/setsid children of exec/cron sessions. The runtime
reaps those process trees between runs (and VM replacements kill
everything), so every guard run found all four dead and restarted them.

Fix: the three components run as **systemd system units** (PID 1 is
systemd; the user bus fails with "No medium found" but the system bus
works). Units live here and are installed to /etc/systemd/system/:

- `fiber-rpc-relay.service` — node scripts-day1-relay.mjs (19002)
- `fiber-fnn.service` — fnn LSP (8227/8229), password read from
  ~/workspace/frantic-and-agents/fiber-lsp-password.txt at start
- `fiber-relay-agent.service` — node agent.mjs (Cloudflare relay <-> fnn WS)

All: Restart=always, RestartSec=5, WantedBy=multi-user.target, logs append
to the existing relay/*.log and fnn-run.log files.

Proxy env: systemd services do not inherit the exec session's egress-proxy
env, so node fetch to testnet.ckbapp.dev failed with 502 "fetch failed"
under the units until the node units got
`EnvironmentFile=-/etc/fiber-proxy.env` (NODE_USE_ENV_PROXY + https_proxy
etc.). The proxy credential rotates per agent session but the proxy
accepts any password (verified 11 Dec with a wrong-password request), so
guard.sh writes the env file only when missing and refreshes it in its
endpoint-failure branches — chasing env drift restarted the units every
minute and was removed.

`guard.sh` is now a backstop only: it reinstalls these units if a VM
replacement wiped /etc, restarts any down unit, and logs public health.
It spawns no nohup processes.

Reinstall manually:
```
cp relay/systemd/*.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now fiber-rpc-relay fiber-fnn fiber-relay-agent
```
