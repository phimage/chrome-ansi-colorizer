#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
DIST_DIR="$SCRIPT_DIR/dist"

echo "🔨 Building ANSI Code Colorizer..."

# Clean previous build
rm -rf "$BUILD_DIR" "$DIST_DIR"
mkdir -p "$BUILD_DIR" "$DIST_DIR"

# Copy extension files
cp "$SCRIPT_DIR/manifest.json" "$BUILD_DIR/"
cp "$SCRIPT_DIR/content.js" "$BUILD_DIR/"
cp "$SCRIPT_DIR/background.js" "$BUILD_DIR/"
cp "$SCRIPT_DIR/popup.html" "$BUILD_DIR/"
cp "$SCRIPT_DIR/popup.js" "$BUILD_DIR/"
cp "$SCRIPT_DIR/options.html" "$BUILD_DIR/"
cp "$SCRIPT_DIR/options.js" "$BUILD_DIR/"
cp -r "$SCRIPT_DIR/icons" "$BUILD_DIR/"

# Generate icons if missing
if [ ! -f "$BUILD_DIR/icons/icon128.png" ]; then
  echo "⚙️  Generating icons..."
  python3 "$SCRIPT_DIR/generate_icons.py"
  cp -r "$SCRIPT_DIR/icons" "$BUILD_DIR/"
fi

# Package as .zip for Chrome Web Store or manual distribution
VERSION=$(python3 -c "import json; print(json.load(open('$BUILD_DIR/manifest.json'))['version'])")
ZIP_NAME="ansi-code-colorizer-v${VERSION}.zip"
cd "$BUILD_DIR"
zip -r "$DIST_DIR/$ZIP_NAME" . -x '.*'
cd "$SCRIPT_DIR"

echo ""
echo "✅ Build complete!"
echo "   Build folder: $BUILD_DIR"
echo "   Package:      $DIST_DIR/$ZIP_NAME"
echo ""
echo "To install, run: ./install.sh"
