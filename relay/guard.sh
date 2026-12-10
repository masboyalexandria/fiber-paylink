#!/bin/bash
# Fiber PayLink endpoint guard: keeps fnn LSP + relay agent + local relays alive
# so the public judge path (fiber-paylink.vercel.app -> Cloudflare relay -> fnn)
# stays up through judging. Run by cron every 30 min.
LOG=~/workspace/fiber-hackathon/fiber-paylink/relay/guard.log
ts() { date -u +%FT%TZ; }

# 1. CKB RPC relay (19002) — fnn needs it
if ! curl -s -m 8 -X POST http://127.0.0.1:19002/ -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"get_tip_block_number","params":[]}' | grep -q result; then
  echo "$(ts) rpc-relay down, restarting" >> "$LOG"
  (cd ~/workspace/fiber-hackathon/fiber-paylink && NODE_EXTRA_CA_CERTS=/run/hatch/egress-tls/ca-bundle.pem nohup node scripts-day1-relay.mjs >> relay/rpc-relay.log 2>&1 &)
  sleep 5
fi

# 2. fnn LSP (8227 RPC)
if ! curl -s -m 8 -X POST http://127.0.0.1:8227 -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}' | grep -q pubkey; then
  echo "$(ts) fnn down, restarting" >> "$LOG"
  (cd ~/workspace/fiber-hackathon/fnn-lsp && FIBER_SECRET_KEY_PASSWORD=$(cat ~/workspace/frantic-and-agents/fiber-lsp-password.txt) FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=50000000000 nohup ./fnn -d /home/hatch/workspace/fiber-hackathon/fnn-lsp/data -c /home/hatch/workspace/fiber-hackathon/fnn-lsp/data/config.yml >> fnn-run.log 2>&1 &)
  sleep 10
fi

# 3. Relay agent process
if ! pgrep -f "relay/agent.mjs" >/dev/null; then
  echo "$(ts) relay agent down, restarting" >> "$LOG"
  (cd ~/workspace/fiber-hackathon/fiber-paylink/relay && NODE_EXTRA_CA_CERTS=/run/hatch/egress-tls/ca-bundle.pem RELAY_WSS=wss://fiber-paylink-relay.masboyalexandria.workers.dev/agent FNN_WS=ws://127.0.0.1:8229 nohup node agent.mjs >> agent.log 2>&1 &)
  sleep 5
fi

# 4. Public relay health
H=$(curl -s -m 15 https://fiber-paylink-relay.masboyalexandria.workers.dev/health)
echo "$(ts) health=$H fnn=$(curl -s -m 8 -X POST http://127.0.0.1:8227 -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}' | grep -o '"channel_count":"0x[0-9a-f]*"')" >> "$LOG"
