#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"

# Build first if needed
if [ ! -d "$BUILD_DIR" ] || [ ! -f "$BUILD_DIR/manifest.json" ]; then
  echo "📦 Build not found, building first..."
  bash "$SCRIPT_DIR/build.sh"
fi

echo ""
echo "🚀 Installing ANSI Code Colorizer..."
echo ""
echo "Opening Chrome extensions page..."
echo "Follow these steps:"
echo ""
echo "  1. Enable 'Developer mode' (toggle in top-right)"
echo "  2. Click 'Load unpacked'"
echo "  3. Select this folder:"
echo ""
echo "     $BUILD_DIR"
echo ""

# Open Chrome extensions page
if [[ "$OSTYPE" == "darwin"* ]]; then
  open "chrome://extensions/" 2>/dev/null || \
  open -a "Google Chrome" "chrome://extensions/" 2>/dev/null || \
  open -a "Google Chrome Canary" "chrome://extensions/" 2>/dev/null || \
  open -a "Chromium" "chrome://extensions/" 2>/dev/null || \
  echo "⚠️  Could not open Chrome. Open chrome://extensions/ manually."
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
  xdg-open "chrome://extensions/" 2>/dev/null || \
  google-chrome "chrome://extensions/" 2>/dev/null || \
  chromium-browser "chrome://extensions/" 2>/dev/null || \
  echo "⚠️  Could not open Chrome. Open chrome://extensions/ manually."
fi

# Copy path to clipboard on macOS
if [[ "$OSTYPE" == "darwin"* ]]; then
  echo "$BUILD_DIR" | pbcopy
  echo "📋 Build path copied to clipboard — paste it in the folder picker."
fi

echo ""
echo "✅ Done! The extension should appear in Chrome after loading."
