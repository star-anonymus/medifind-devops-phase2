#!/usr/bin/env bash
# Prints the public address of the running quick tunnel.
kubectl -n medifind logs deploy/cloudflared --tail=-1 \
  | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | grep -v '^https://api\.' | tail -1
