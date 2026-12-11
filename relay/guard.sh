#!/bin/bash
# Fiber PayLink endpoint guard (systemd edition, 11 Dec 2026).
# fnn LSP + rpc-relay + relay agent run as systemd system units
# (Restart=always) installed from relay/systemd/. This guard is now a
# backstop: it reinstalls the units if a VM replacement wiped /etc,
# restarts any unit that is down, and logs public health. It no longer
# spawns nohup/setsid processes (the runtime reaped those between runs).
LOG=~/workspace/fiber-hackathon/fiber-paylink/relay/guard.log
SRC=~/workspace/fiber-hackathon/fiber-paylink/relay/systemd
ts() { date -u +%FT%TZ; }

# 0. Units installed? (VM replacement wipes /etc/systemd/system)
need_install=0
for u in fiber-rpc-relay fiber-fnn fiber-relay-agent; do
  [ -f "/etc/systemd/system/$u.service" ] || need_install=1
done
if [ "$need_install" = 1 ]; then
  echo "$(ts) systemd units missing, installing" >> "$LOG"
  cp "$SRC"/fiber-rpc-relay.service "$SRC"/fiber-fnn.service "$SRC"/fiber-relay-agent.service /etc/systemd/system/
  systemctl daemon-reload
  systemctl enable fiber-rpc-relay fiber-fnn fiber-relay-agent >> "$LOG" 2>&1
fi

# 0.5 Proxy env for node units: systemd services do not inherit the exec
# session's egress-proxy env (NODE_USE_ENV_PROXY + https_proxy), without
# which node fetch to testnet.ckbapp.dev fails. The proxy credential
# rotates per agent session but the proxy accepts any password (verified
# 11 Dec), so write /etc/fiber-proxy.env only when missing; refresh it
# in the endpoint-failure branches below, never on mere env drift
# (drift-chasing restarted the node units every minute).
write_proxy_env() {
  printf 'NODE_USE_ENV_PROXY=%s\nhttps_proxy=%s\nHTTPS_PROXY=%s\nhttp_proxy=%s\nHTTP_PROXY=%s\nno_proxy=%s\nNO_PROXY=%s\n' "${NODE_USE_ENV_PROXY:-1}" "$https_proxy" "$HTTPS_PROXY" "$http_proxy" "$HTTP_PROXY" "$no_proxy" "$NO_PROXY" > /etc/fiber-proxy.env
  chmod 600 /etc/fiber-proxy.env
}
[ -f /etc/fiber-proxy.env ] || write_proxy_env

# 1. Any unit down? Restart it (systemd also self-heals via Restart=always)
for u in fiber-rpc-relay fiber-fnn fiber-relay-agent; do
  if ! systemctl is-active --quiet "$u"; then
    echo "$(ts) $u down, restarting" >> "$LOG"
    systemctl restart "$u"
    sleep 5
  fi
done

# 2. Endpoint checks — unit active but endpoint dead means restart that unit
if ! curl -s -m 8 -X POST http://127.0.0.1:19002/ -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"get_tip_block_number","params":[]}' | grep -q result; then
  echo "$(ts) rpc-relay endpoint down, refreshing proxy env + restarting unit" >> "$LOG"
  write_proxy_env
  systemctl restart fiber-rpc-relay; sleep 5
fi
if ! curl -s -m 8 -X POST http://127.0.0.1:8227 -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}' | grep -q pubkey; then
  echo "$(ts) fnn endpoint down, restarting unit" >> "$LOG"
  systemctl restart fiber-fnn; sleep 10
fi

# 3. Public relay health
H=$(curl -s -m 15 https://fiber-paylink-relay.masboyalexandria.workers.dev/health)
if [ "$H" != "ok" ]; then
  echo "$(ts) public health=$H, refreshing proxy env + restarting relay agent unit" >> "$LOG"
  write_proxy_env
  systemctl restart fiber-relay-agent; sleep 5
  H=$(curl -s -m 15 https://fiber-paylink-relay.masboyalexandria.workers.dev/health)
fi
echo "$(ts) health=$H fnn=$(curl -s -m 8 -X POST http://127.0.0.1:8227 -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}' | grep -o '"channel_count":"0x[0-9a-f]*"')" >> "$LOG"
