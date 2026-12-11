#!/bin/bash
# Fiber PayLink watchdog: checks every 60s and restarts dead components.
# Started with setsid by guard.sh so it survives exec-session cleanup.
# Logs only restarts to guard.log (prefixed "watchdog").
LOG=~/workspace/fiber-hackathon/fiber-paylink/relay/guard.log
ts() { date -u +%FT%TZ; }
while true; do
  if ! curl -s -m 8 -X POST http://127.0.0.1:19002/ -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"get_tip_block_number","params":[]}' | grep -q result; then
    echo "$(ts) watchdog rpc-relay down, restarting" >> "$LOG"
    (cd ~/workspace/fiber-hackathon/fiber-paylink && NODE_EXTRA_CA_CERTS=/run/hatch/egress-tls/ca-bundle.pem setsid nohup node scripts-day1-relay.mjs >> relay/rpc-relay.log 2>&1 < /dev/null &)
    sleep 5
  fi
  if ! curl -s -m 8 -X POST http://127.0.0.1:8227 -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}' | grep -q pubkey; then
    echo "$(ts) watchdog fnn down, restarting" >> "$LOG"
    (cd ~/workspace/fiber-hackathon/fnn-lsp && FIBER_SECRET_KEY_PASSWORD=$(cat ~/workspace/frantic-and-agents/fiber-lsp-password.txt) FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=50000000000 setsid nohup ./fnn -d /home/hatch/workspace/fiber-hackathon/fnn-lsp/data -c /home/hatch/workspace/fiber-hackathon/fnn-lsp/data/config.yml >> fnn-run.log 2>&1 < /dev/null &)
    sleep 10
  fi
  if ! pgrep -f "^node agent.mjs" >/dev/null; then
    echo "$(ts) watchdog relay agent down, restarting" >> "$LOG"
    (cd ~/workspace/fiber-hackathon/fiber-paylink/relay && NODE_EXTRA_CA_CERTS=/run/hatch/egress-tls/ca-bundle.pem RELAY_WSS=wss://fiber-paylink-relay.masboyalexandria.workers.dev/agent FNN_WS=ws://127.0.0.1:8229 setsid nohup node agent.mjs >> agent.log 2>&1 < /dev/null &)
    sleep 5
  fi
  sleep 60
done
