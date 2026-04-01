# ANSI Code Colorizer

A Chrome extension that automatically converts ANSI escape codes in HTML code blocks into properly styled, colorized text.

## Features

- **ANSI escape code detection** — Supports real ESC sequences (`\x1b[...m`) and stripped bracket sequences (`[...m`, common on GitHub)
- **Full color support** — Standard (30–37, 40–47), bright (90–97, 100–107), 256-color, and true RGB (24-bit)
- **Text styling** — Bold, dim, italic, underline, strikethrough, inverse
- **Dynamic content** — MutationObserver detects code blocks added after page load
- **Configurable URL patterns** — Choose which sites the extension runs on
- **Quick presets** — One-click buttons for GitHub, GitLab, Bitbucket, Jenkins
- **Run on any page** — Manual "Run now" button in the popup

## Default Sites

The extension is pre-configured for:
- `*://github.com/*`
- `*://gitlab.com/*`

Additional sites can be added via the popup or options page using [Chrome match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns).

## Installation

### From source

```bash
./build.sh
```

Then load in Chrome:

1. Navigate to `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `build/` directory

Or use the helper script which opens Chrome and copies the build path to your clipboard (macOS):

```bash
./install.sh
```

### Icon generation

Icons are generated automatically during build. To regenerate manually:

```bash
python3 generate_icons.py
```

Requires the `Pillow` library (`pip install Pillow`).

## Project Structure

```
├── manifest.json        # V3 extension manifest
├── content.js           # ANSI parsing engine (injected into pages)
├── background.js        # Service worker for dynamic content script registration
├── popup.html / .js     # Extension popup UI
├── options.html / .js   # Full settings page
├── generate_icons.py    # Icon generator (colored bars)
├── build.sh             # Build & package script
├── install.sh           # Installation helper
├── icons/               # Generated icons
└── build/               # Build output
```

## How It Works

1. The background service worker registers `content.js` as a content script for user-configured URL patterns.
2. On matching pages, the content script scans all `<pre>` and `<code>` elements for ANSI escape sequences.
3. Detected sequences are parsed into a style state machine that tracks foreground/background colors and text decorations.
4. The original text is replaced with styled `<span>` elements using inline CSS.
5. A MutationObserver watches for dynamically added code blocks and processes them in real time.

## Permissions

| Permission | Purpose |
|---|---|
| `storage` | Persist user-configured URL patterns |
| `activeTab` | Run on the current tab via popup button |
| `scripting` | Dynamically register content scripts |
| `tabs` | Check current tab URL for status display |
| Host permissions | Inject content script on configured sites |

## License

[MIT](LICENSE) © phimage
