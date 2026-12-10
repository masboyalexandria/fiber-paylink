#!/usr/bin/env bash
# Fiber PayLink demo infrastructure bring-up (VM only).
# Starts, in order: CKB RPC relay (19002) + thrall WS relay (19001),
# PayLink LSP fnn (RPC 8227, WS 8229), vite preview (4173), CONNECT
# forwarder (18080), Pinggy relay (18081) and the Pinggy SSH tunnel
# exposing the LSP WS port publicly. Idempotent: skips anything
# already answering. Tunnel URL lands in /tmp/pinggy-url.txt.
set -u
cd "$HOME/workspace/fiber-hackathon/fiber-paylink"

up() { curl -s -o /dev/null --max-time 3 "$1" 2>/dev/null; }

if ! up http://127.0.0.1:19002/; then
  nohup node scripts-day1-relay.mjs > /tmp/fiber-relay.log 2>&1 &
  echo "relay started"
fi

if ! curl -s --max-time 3 -X POST http://127.0.0.1:8227/ -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}' | grep -q pubkey; then
  cd "$HOME/workspace/fiber-hackathon/fnn-lsp"
  FIBER_SECRET_KEY_PASSWORD=$(cat "$HOME/workspace/frantic-and-agents/fiber-lsp-password.txt") \
  FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=200000000000 \
  nohup ./fnn -d "$HOME/workspace/fiber-hackathon/fnn-lsp/data" -c "$HOME/workspace/fiber-hackathon/fnn-lsp/data/config.yml" > /tmp/fiber-lsp.log 2>&1 &
  cd "$HOME/workspace/fiber-hackathon/fiber-paylink"
  echo "lsp started"
fi

if ! up http://localhost:4173/; then
  nohup npx vite preview --port 4173 --host 127.0.0.1 > /tmp/fiber-preview.log 2>&1 &
  echo "preview started"
fi

if ! up http://127.0.0.1:18080/; then
  nohup node scripts-connect-forwarder.mjs > /tmp/connect-forwarder.log 2>&1 &
  echo "forwarder started"
fi

# Pinggy relay has no HTTP surface; check by process.
if ! pgrep -f scripts-pinggy-relay.mjs > /dev/null; then
  nohup node scripts-pinggy-relay.mjs > /tmp/pinggy-relay.log 2>&1 &
  echo "pinggy relay started"
fi

sleep 4

if ! pgrep -f "a.pinggy.io" > /dev/null; then
  nohup ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    -o ServerAliveInterval=20 -o ExitOnForwardFailure=yes \
    -o ProxyCommand="node $PWD/scripts-ssh-proxycommand.mjs" \
    -p 443 -R0:127.0.0.1:8229 a.pinggy.io > /tmp/pinggy-tunnel.log 2>&1 &
  echo "pinggy tunnel started"
fi

for i in $(seq 1 15); do
  URL=$(grep -o "https://[a-z0-9.-]*run.pinggy-free.link" /tmp/pinggy-tunnel.log 2>/dev/null | head -n1)
  [ -n "$URL" ] && break
  sleep 2
done
echo "${URL:-}" > /tmp/pinggy-url.txt
echo "tunnel: ${URL:-NOT UP}"
curl -s --max-time 5 -X POST http://127.0.0.1:8227/ -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"list_channels","params":[{}]}' | head -c 200; echo
curl -s -o /dev/null -w "preview %{http_code}\n" http://localhost:4173/ --max-time 5
