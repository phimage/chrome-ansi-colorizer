(() => {
  "use strict";

  const LOG_PREFIX = "[ANSI Colorizer]";

  function log(...args) {
    console.log(LOG_PREFIX, ...args);
  }

  function logWarn(...args) {
    console.warn(LOG_PREFIX, ...args);
  }

  log("Content script loaded on", window.location.href);

  // ANSI SGR code to CSS mapping
  const ANSI_COLORS = {
    // Standard foreground colors (30-37)
    30: "#000000", // black
    31: "#cc0000", // red
    32: "#4e9a06", // green
    33: "#c4a000", // yellow
    34: "#3465a4", // blue
    35: "#75507b", // magenta
    36: "#06989a", // cyan
    37: "#d3d7cf", // white
    // Bright foreground colors (90-97)
    90: "#555753", // bright black (gray)
    91: "#ef2929", // bright red
    92: "#8ae234", // bright green
    93: "#fce94f", // bright yellow
    94: "#729fcf", // bright blue
    95: "#ad7fa8", // bright magenta
    96: "#34e2e2", // bright cyan
    97: "#eeeeec", // bright white
  };

  const ANSI_BG_COLORS = {
    // Standard background colors (40-47)
    40: "#000000",
    41: "#cc0000",
    42: "#4e9a06",
    43: "#c4a000",
    44: "#3465a4",
    45: "#75507b",
    46: "#06989a",
    47: "#d3d7cf",
    // Bright background colors (100-107)
    100: "#555753",
    101: "#ef2929",
    102: "#8ae234",
    103: "#fce94f",
    104: "#729fcf",
    105: "#ad7fa8",
    106: "#34e2e2",
    107: "#eeeeec",
  };

  // Regex to match ANSI escape sequences in various encodings:
  // - \x1b[ (real ESC character + bracket)
  // - \u001b[ (same ESC as unicode)
  // - \033[ (octal representation sometimes seen in text)
  const ANSI_REGEX = /\x1b\[([0-9;]*)m/g;

  // Also detect when ESC has been stripped and only [<codes>m remains
  // This is common on GitHub where ESC is removed but brackets stay
  const ANSI_REGEX_BARE = /\[([0-9;]+)m/g;

  /**
   * Check if text contains ANSI escape sequences.
   * Inspects raw char codes to detect ESC (\x1b = 27).
   */
  function containsAnsi(text) {
    // Check for real ESC char
    if (/\x1b\[[0-9;]*m/.test(text)) {
      return "esc";
    }
    // Check for bare bracket sequences (ESC stripped) — require multiple occurrences
    // to avoid false positives on normal text like "[0m"
    const bareMatches = text.match(/\[([0-9;]+)m/g);
    if (bareMatches && bareMatches.length >= 2) {
      // Verify these look like real ANSI codes (common codes: 0, 1, 30-37, 40-47, 90-97)
      const validCodes = bareMatches.filter((m) => {
        const codes = m.slice(1, -1).split(";").map(Number);
        return codes.some((c) => c === 0 || c === 1 || c === 2 || c === 3 || c === 4 ||
          (c >= 30 && c <= 37) || (c >= 40 && c <= 47) ||
          (c >= 90 && c <= 97) || (c >= 100 && c <= 107) ||
          c === 38 || c === 48 || c === 39 || c === 49);
      });
      if (validCodes.length >= 2) {
        return "bare";
      }
    }
    return null;
  }

  /**
   * Dump first N chars as hex codes for debugging.
   */
  function hexDump(text, n) {
    return Array.from(text.slice(0, n))
      .map((c) => "U+" + c.charCodeAt(0).toString(16).padStart(4, "0"))
      .join(" ");
  }

  /**
   * Parse a 256-color code and return CSS color string.
   */
  function get256Color(n) {
    if (n < 0 || n > 255) return null;
    if (n < 16) {
      // Standard + bright colors
      const map = [
        "#000000","#cc0000","#4e9a06","#c4a000",
        "#3465a4","#75507b","#06989a","#d3d7cf",
        "#555753","#ef2929","#8ae234","#fce94f",
        "#729fcf","#ad7fa8","#34e2e2","#eeeeec",
      ];
      return map[n];
    }
    if (n < 232) {
      // 216-color cube (6x6x6)
      const idx = n - 16;
      const r = Math.floor(idx / 36);
      const g = Math.floor((idx % 36) / 6);
      const b = idx % 6;
      const toHex = (v) => {
        const val = v === 0 ? 0 : 55 + v * 40;
        return val.toString(16).padStart(2, "0");
      };
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }
    // Grayscale (232-255)
    const val = 8 + (n - 232) * 10;
    const hex = val.toString(16).padStart(2, "0");
    return `#${hex}${hex}${hex}`;
  }

  /**
   * Convert ANSI-encoded text to HTML with inline styles.
   */
  function ansiToHtml(text, mode) {
    const parts = [];
    let lastIndex = 0;
    let currentStyles = {
      fg: null,
      bg: null,
      bold: false,
      dim: false,
      italic: false,
      underline: false,
      strikethrough: false,
      inverse: false,
    };

    const regex = mode === "esc" ? ANSI_REGEX : ANSI_REGEX_BARE;
    let processed = text;

    let match;
    regex.lastIndex = 0;
    let matchCount = 0;

    while ((match = regex.exec(processed)) !== null) {
      matchCount++;
      // Push text before this match
      if (match.index > lastIndex) {
        const chunk = processed.substring(lastIndex, match.index);
        parts.push(styledSpan(chunk, currentStyles));
      }
      lastIndex = match.index + match[0].length;

      // Parse the SGR codes
      const codes = match[1] ? match[1].split(";").map(Number) : [0];
      let i = 0;
      while (i < codes.length) {
        const code = codes[i];
        if (code === 0) {
          // Reset
          currentStyles = { fg: null, bg: null, bold: false, dim: false, italic: false, underline: false, strikethrough: false, inverse: false };
        } else if (code === 1) {
          currentStyles.bold = true;
        } else if (code === 2) {
          currentStyles.dim = true;
        } else if (code === 3) {
          currentStyles.italic = true;
        } else if (code === 4) {
          currentStyles.underline = true;
        } else if (code === 7) {
          currentStyles.inverse = true;
        } else if (code === 9) {
          currentStyles.strikethrough = true;
        } else if (code === 22) {
          currentStyles.bold = false;
          currentStyles.dim = false;
        } else if (code === 23) {
          currentStyles.italic = false;
        } else if (code === 24) {
          currentStyles.underline = false;
        } else if (code === 27) {
          currentStyles.inverse = false;
        } else if (code === 29) {
          currentStyles.strikethrough = false;
        } else if (code >= 30 && code <= 37) {
          currentStyles.fg = ANSI_COLORS[code];
        } else if (code === 38) {
          // Extended foreground: 38;5;n or 38;2;r;g;b
          if (codes[i + 1] === 5 && i + 2 < codes.length) {
            currentStyles.fg = get256Color(codes[i + 2]);
            i += 2;
          } else if (codes[i + 1] === 2 && i + 4 < codes.length) {
            const r = codes[i + 2], g = codes[i + 3], b = codes[i + 4];
            currentStyles.fg = `rgb(${r},${g},${b})`;
            i += 4;
          }
        } else if (code === 39) {
          currentStyles.fg = null;
        } else if (code >= 40 && code <= 47) {
          currentStyles.bg = ANSI_BG_COLORS[code];
        } else if (code === 48) {
          // Extended background: 48;5;n or 48;2;r;g;b
          if (codes[i + 1] === 5 && i + 2 < codes.length) {
            currentStyles.bg = get256Color(codes[i + 2]);
            i += 2;
          } else if (codes[i + 1] === 2 && i + 4 < codes.length) {
            const r = codes[i + 2], g = codes[i + 3], b = codes[i + 4];
            currentStyles.bg = `rgb(${r},${g},${b})`;
            i += 4;
          }
        } else if (code === 49) {
          currentStyles.bg = null;
        } else if (code >= 90 && code <= 97) {
          currentStyles.fg = ANSI_COLORS[code];
        } else if (code >= 100 && code <= 107) {
          currentStyles.bg = ANSI_BG_COLORS[code];
        }
        i++;
      }
    }

    // Push remaining text
    if (lastIndex < processed.length) {
      parts.push(styledSpan(processed.substring(lastIndex), currentStyles));
    }

    log(`  Parsed ${matchCount} ANSI sequences (mode: ${mode})`);
    return parts.join("");
  }

  /**
   * Create styled span HTML for a text chunk.
   */
  function styledSpan(text, styles) {
    if (!text) return "";

    const cssProps = [];
    let fg = styles.fg;
    let bg = styles.bg;

    if (styles.inverse) {
      [fg, bg] = [bg || "#000000", fg || "#ffffff"];
    }

    if (fg) cssProps.push(`color:${fg}`);
    if (bg) cssProps.push(`background-color:${bg}`);
    if (styles.bold) cssProps.push("font-weight:bold");
    if (styles.dim) cssProps.push("opacity:0.5");
    if (styles.italic) cssProps.push("font-style:italic");

    const decorations = [];
    if (styles.underline) decorations.push("underline");
    if (styles.strikethrough) decorations.push("line-through");
    if (decorations.length) cssProps.push(`text-decoration:${decorations.join(" ")}`);

    if (cssProps.length === 0) {
      return escapeHtml(text);
    }

    return `<span style="${cssProps.join(";")}">${escapeHtml(text)}</span>`;
  }

  /**
   * Escape HTML special characters.
   */
  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Process all code blocks on the page.
   */
  function processCodeBlocks() {
    const codeBlocks = document.querySelectorAll("pre > code, pre, code");
    const processed = new Set();
    let count = 0;

    log(`Found ${codeBlocks.length} code/pre blocks on page`);

    codeBlocks.forEach((block, idx) => {
      if (processed.has(block) || block.dataset.ansiProcessed) return;

      // Skip if a parent was already processed
      const parentPre = block.closest("pre");
      if (parentPre && processed.has(parentPre)) return;
      if (block.tagName === "PRE" && block.querySelector("code[data-ansi-processed]")) return;

      processed.add(block);

      const rawText = block.textContent || "";

      if (rawText.length === 0) return;

      // Debug: show first chars hex codes for first few blocks
      if (idx < 5) {
        log(`Block #${idx} <${block.tagName}> (${rawText.length} chars): first 80 chars hex:`, hexDump(rawText, 80));
        log(`Block #${idx} text preview:`, JSON.stringify(rawText.slice(0, 200)));
      }

      const mode = containsAnsi(rawText);
      if (!mode) {
        if (idx < 5) {
          log(`Block #${idx}: no ANSI detected`);
        }
        return;
      }

      log(`Block #${idx}: ANSI detected (mode=${mode}), processing...`);

      const html = ansiToHtml(rawText, mode);
      block.innerHTML = html;
      block.dataset.ansiProcessed = "true";
      block.style.backgroundColor = block.style.backgroundColor || "#1e1e1e";
      block.style.color = block.style.color || "#d4d4d4";
      block.style.padding = block.style.padding || "12px";

      // Also style parent <pre> if present
      const parent = block.closest("pre");
      if (parent) {
        parent.style.backgroundColor = parent.style.backgroundColor || "#1e1e1e";
        parent.style.color = parent.style.color || "#d4d4d4";
        parent.style.padding = parent.style.padding || "12px";
        parent.style.borderRadius = parent.style.borderRadius || "6px";
        parent.style.overflow = "auto";
      }

      count++;
    });

    return count;
  }

  /**
   * Initialize: process existing blocks and observe for new ones.
   */
  function init() {
    log("Initializing... DOM state:", document.readyState);
    log("Page URL:", window.location.href);
    log("Page title:", document.title);

    const count = processCodeBlocks();
    log(`Done: processed ${count} code block(s) with ANSI codes`);

    if (count === 0) {
      log("No ANSI blocks found. Watching for dynamic content...");
    }

    // Watch for dynamically added code blocks
    const observer = new MutationObserver((mutations) => {
      let shouldProcess = false;
      for (const mutation of mutations) {
        if (mutation.addedNodes.length > 0) {
          shouldProcess = true;
          break;
        }
      }
      if (shouldProcess) {
        const newCount = processCodeBlocks();
        if (newCount > 0) {
          log(`MutationObserver: processed ${newCount} new block(s)`);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  // Run when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
