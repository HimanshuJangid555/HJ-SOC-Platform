#!/usr/bin/env bash
set -euo pipefail

# One-line macOS Installer for HJ COMMAND DECK v4.2 PRO
# Usage: curl -fsSL https://raw.githubusercontent.com/HimanshuJangid555/HJ-SOC-Platform/main/install-macos.sh | bash

REPO="HimanshuJangid555/HJ-SOC-Platform"
VERSION="v1.0.0"
ARCH="$(uname -m)"

if [ "$ARCH" = "arm64" ]; then
  DMG_NAME="HJ-SOC-Platform-1.0.0-macOS-AppleSilicon.dmg"
  echo "[HJ] Detected Apple Silicon (arm64)"
else
  DMG_NAME="HJ-SOC-Platform-1.0.0-macOS-Intel.dmg"
  echo "[HJ] Detected Intel Mac (x86_64)"
fi

URL="https://github.com/${REPO}/releases/download/${VERSION}/${DMG_NAME}"
TMP_DIR="$(mktemp -d)"
DMG_PATH="${TMP_DIR}/${DMG_NAME}"
MNT_DIR="${TMP_DIR}/mnt"

cleanup() {
  hdiutil detach "$MNT_DIR" -quiet 2>/dev/null || true
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "[HJ] Downloading ${DMG_NAME}..."
curl -fL --progress-bar "$URL" -o "$DMG_PATH"

mkdir -p "$MNT_DIR"
echo "[HJ] Mounting disk image..."
hdiutil attach "$DMG_PATH" -mountpoint "$MNT_DIR" -nobrowse -quiet

echo "[HJ] Installing HJ Command Deck.app to /Applications..."
rm -rf "/Applications/HJ Command Deck.app"
cp -R "$MNT_DIR/HJ Command Deck.app" "/Applications/HJ Command Deck.app"

echo "[HJ] Clearing macOS Gatekeeper quarantine attribute..."
xattr -cr "/Applications/HJ Command Deck.app" 2>/dev/null || true

echo "[HJ] Installed successfully! Launching HJ Command Deck..."
open "/Applications/HJ Command Deck.app"
