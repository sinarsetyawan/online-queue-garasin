#!/usr/bin/env bash
# Stop Next.js
cd "$(dirname "$0")"
PID_FILE=app.pid

if [ ! -f "$PID_FILE" ]; then
  echo ">> Tidak ada PID file. Service tidak berjalan?"
  exit 0
fi

PID=$(cat "$PID_FILE")
if kill -0 "$PID" 2>/dev/null; then
  echo ">> Menghentikan PID $PID..."
  kill "$PID"
  for i in $(seq 1 10); do
    kill -0 "$PID" 2>/dev/null || break
    sleep 1
  done
  kill -0 "$PID" 2>/dev/null && { echo ">> Force kill..."; kill -9 "$PID"; }
fi
rm -f "$PID_FILE"
echo ">> Berhenti."
