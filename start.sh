#!/usr/bin/env bash
# Start Next.js (production) di background
set -e
cd "$(dirname "$0")"

PORT=3001
PID_FILE=app.pid
LOG_FILE=app.log

if [ ! -d .next ]; then
  echo "!! Build belum ada. Jalankan ./build.sh dulu."
  exit 1
fi

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "!! Sudah berjalan (PID $(cat "$PID_FILE")). Jalankan ./stop.sh dulu."
  exit 1
fi

echo ">> Start Next.js (production) di port $PORT..."
# .env.local dibaca otomatis oleh Next.js. Jalankan binary `next` langsung agar
# PID yang disimpan adalah proses next itu sendiri (bukan wrapper npm), sehingga
# ./stop.sh bisa menghentikannya dengan bersih dan membebaskan port.
nohup ./node_modules/.bin/next start --port "$PORT" > "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"
echo ">> Berjalan dengan PID $(cat "$PID_FILE") di http://localhost:$PORT. Log: tail -f $LOG_FILE"
