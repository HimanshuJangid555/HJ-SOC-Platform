#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WIN_DIR="$ROOT_DIR/windows"
OUT_DIR="$ROOT_DIR/releases/Windows"
GO_BIN="/Users/himanshusharma/.gemini/antigravity/brain/bd9838ec-752b-43f2-8b44-baca2b28a7c5/scratch/tools/go/bin/go"

if [ ! -x "$GO_BIN" ]; then
  GO_BIN="$(which go)"
fi

mkdir -p "$OUT_DIR"
rm -rf "$WIN_DIR/app" "$WIN_DIR/rsrc_windows_amd64.syso"
cp -R "$ROOT_DIR/app" "$WIN_DIR/app"

cd "$WIN_DIR"

echo "[1/3] Embedding HJ app.ico into Windows PE resource (.syso)..."
if GOPATH="/Users/himanshusharma/.gemini/antigravity/brain/bd9838ec-752b-43f2-8b44-baca2b28a7c5/scratch/gopath" "$GO_BIN" run github.com/akavel/rsrc@v0.10.2 -ico "$WIN_DIR/app.ico" -arch amd64 -o "$WIN_DIR/rsrc_windows_amd64.syso"; then
  echo "[OK] Embedded Windows icon resource."
else
  echo "[WARN] Icon resource embed skipped; building EXE without .syso."
fi

echo "[2/3] Cross-compiling Windows x64 GUI executable..."
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 "$GO_BIN" build \
  -ldflags="-H=windowsgui -s -w" \
  -o "$OUT_DIR/HJ-SOC-Platform-1.0.0-Windows-x64.exe" .

echo "[3/3] Cleaning temporary Windows staging..."
rm -rf "$WIN_DIR/app" "$WIN_DIR/rsrc_windows_amd64.syso"

file "$OUT_DIR/HJ-SOC-Platform-1.0.0-Windows-x64.exe"
ls -lh "$OUT_DIR/HJ-SOC-Platform-1.0.0-Windows-x64.exe"
