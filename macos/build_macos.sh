#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MAC_DIR="$ROOT_DIR/macos"
APP_SRC="$ROOT_DIR/app"
BUILD_DIR="$MAC_DIR/build"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR" "$ROOT_DIR/releases/macOS-Intel" "$ROOT_DIR/releases/macOS-AppleSilicon" "$ROOT_DIR/windows"

echo "[1/4] Generating HJ AppIcon.icns and Windows app.ico..."
swift "$MAC_DIR/gen_icons.swift" "$BUILD_DIR" "$ROOT_DIR/windows/app.ico"
iconutil -c icns "$BUILD_DIR/AppIcon.iconset" -o "$MAC_DIR/AppIcon.icns"

build_arch_dmg() {
  local ARCH="$1"
  local LABEL="$2"
  local OUT_DIR="$3"
  local DMG_NAME="HJ-SOC-Platform-1.0.0-macOS-${LABEL}.dmg"
  local STAGE="$BUILD_DIR/stage_${ARCH}"
  local APP_BUNDLE="$STAGE/HJ Command Deck.app"

  echo "[Build] Compiling native ${ARCH} (${LABEL}) Mach-O binary..."
  mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources/app"

  swiftc -O -target "${ARCH}-apple-macosx12.0" \
    "$MAC_DIR/main.swift" \
    -framework Cocoa -framework WebKit \
    -o "$APP_BUNDLE/Contents/MacOS/HJCommandDeck"

  cp "$MAC_DIR/Info.plist" "$APP_BUNDLE/Contents/Info.plist"
  cp "$MAC_DIR/AppIcon.icns" "$APP_BUNDLE/Contents/Resources/AppIcon.icns"
  cp -R "$APP_SRC/"* "$APP_BUNDLE/Contents/Resources/app/"

  codesign --force --deep --sign - "$APP_BUNDLE" >/dev/null 2>&1 || true

  ln -s /Applications "$STAGE/Applications"

  echo "[DMG] Packaging $DMG_NAME..."
  rm -f "$OUT_DIR/$DMG_NAME"
  hdiutil create -volname "HJ Command Deck (${LABEL})" \
    -srcfolder "$STAGE" \
    -ov -format UDZO \
    "$OUT_DIR/$DMG_NAME" >/dev/null

  echo "[OK] Created $OUT_DIR/$DMG_NAME ($(du -h "$OUT_DIR/$DMG_NAME" | awk '{print $1}'))"
}

echo "[2/4] Building Intel (x86_64) DMG FIRST..."
build_arch_dmg "x86_64" "Intel" "$ROOT_DIR/releases/macOS-Intel"

echo "[3/4] Building Apple Silicon (arm64) DMG SECOND..."
build_arch_dmg "arm64" "AppleSilicon" "$ROOT_DIR/releases/macOS-AppleSilicon"

echo "[4/4] Cleaning temporary macos/build staging..."
rm -rf "$BUILD_DIR"
