#!/usr/bin/env bash
# Build production Next.js (antrian)
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo ">> node_modules belum ada, menjalankan npm ci..."
  npm ci
fi

echo ">> Build antrian (production)..."
npm run build

echo ">> Selesai. Output: .next/"
