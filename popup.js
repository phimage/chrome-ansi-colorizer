(() => {
  "use strict";

  const patternListEl = document.getElementById("patternList");
  const newPatternEl = document.getElementById("newPattern");
  const addBtnEl = document.getElementById("addBtn");
  const runNowEl = document.getElementById("runNow");
  const statusEl = document.getElementById("status");
  const statusTextEl = document.getElementById("statusText");
  const quickAddEl = document.getElementById("quickAdd");
  const addCurrentSiteEl = document.getElementById("addCurrentSite");
  const optionsLinkEl = document.getElementById("optionsLink");
  const countInfoEl = document.getElementById("countInfo");

  let currentTabUrl = "";

  // Default patterns
  const DEFAULT_PATTERNS = [
    "*://github.com/*",
    "*://gitlab.com/*",
  ];

  /**
   * Load patterns from storage.
   */
  async function loadPatterns() {
    const result = await chrome.storage.sync.get({ patterns: DEFAULT_PATTERNS });
    return result.patterns;
  }

  /**
   * Save patterns to storage.
   */
  async function savePatterns(patterns) {
    await chrome.storage.sync.set({ patterns });
    // Notify background to update content script registration
    chrome.runtime.sendMessage({ type: "patterns-updated", patterns });
  }

  /**
   * Check if a URL matches any of the patterns.
   */
  function urlMatchesPattern(url, pattern) {
    // Convert Chrome match pattern to regex
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\\\*/g, ".*");
    try {
      return new RegExp(`^${escaped}$`).test(url);
    } catch {
      return false;
    }
  }

  /**
   * Render the pattern list.
   */
  async function renderPatterns() {
    const patterns = await loadPatterns();
    patternListEl.innerHTML = "";

    if (patterns.length === 0) {
      patternListEl.innerHTML = '<li class="empty-msg">No patterns configured</li>';
      return;
    }

    patterns.forEach((pattern, index) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.className = "pattern-text";
      span.textContent = pattern;
      const btn = document.createElement("button");
      btn.className = "toggle-btn";
      btn.textContent = "✕";
      btn.title = "Remove pattern";
      btn.addEventListener("click", async () => {
        const current = await loadPatterns();
        current.splice(index, 1);
        await savePatterns(current);
        renderPatterns();
      });
      li.appendChild(span);
      li.appendChild(btn);
      patternListEl.appendChild(li);
    });

    // Update status
    const isActive = patterns.some((p) => urlMatchesPattern(currentTabUrl, p));
    statusEl.className = `status ${isActive ? "active" : "inactive"}`;
    statusTextEl.textContent = isActive
      ? "Active on this page"
      : "Not active on this page";

    countInfoEl.textContent = `${patterns.length} pattern(s)`;

    // Show quick-add if current site isn't matched
    const currentHost = extractHostPattern(currentTabUrl);
    if (currentHost && !patterns.includes(currentHost)) {
      quickAddEl.style.display = "block";
      addCurrentSiteEl.textContent = `+ ${currentHost}`;
    } else {
      quickAddEl.style.display = "none";
    }
  }

  /**
   * Extract a match pattern from a URL.
   */
  function extractHostPattern(url) {
    try {
      const u = new URL(url);
      if (u.protocol === "http:" || u.protocol === "https:") {
        return `*://${u.hostname}/*`;
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Validate a Chrome match pattern.
   */
  function isValidPattern(pattern) {
    // Basic match pattern validation
    return /^(\*|https?|ftp):\/\/(\*|(\*\.)?[^/*]+)\/(.*)?$/.test(pattern);
  }

  /**
   * Add a new pattern.
   */
  async function addPattern(pattern) {
    pattern = pattern.trim();
    if (!pattern) return;

    if (!isValidPattern(pattern)) {
      newPatternEl.style.borderColor = "#f38ba8";
      newPatternEl.placeholder = "Invalid pattern! e.g. *://github.com/*";
      setTimeout(() => {
        newPatternEl.style.borderColor = "";
        newPatternEl.placeholder = "e.g. *://github.com/*";
      }, 2000);
      return;
    }

    // Request host permission for this pattern (must be from user gesture)
    try {
      const granted = await chrome.permissions.request({ origins: [pattern] });
      if (!granted) {
        console.warn("[ANSI Colorizer] Permission denied for:", pattern);
        return;
      }
    } catch (err) {
      console.warn("[ANSI Colorizer] Permission request failed:", err);
    }

    const patterns = await loadPatterns();
    if (patterns.includes(pattern)) return;
    patterns.push(pattern);
    await savePatterns(patterns);
    newPatternEl.value = "";
    renderPatterns();
  }

  // Event listeners
  addBtnEl.addEventListener("click", () => addPattern(newPatternEl.value));
  newPatternEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPattern(newPatternEl.value);
  });

  addCurrentSiteEl.addEventListener("click", async () => {
    const pattern = extractHostPattern(currentTabUrl);
    if (pattern) {
      await addPattern(pattern);
    }
  });

  runNowEl.addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
      runNowEl.textContent = "✓ Done!";
      runNowEl.style.background = "#94e2d5";
      setTimeout(() => {
        runNowEl.textContent = "▶ Colorize this page now";
        runNowEl.style.background = "";
      }, 1500);
    }
  });

  optionsLinkEl.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  // Initialize
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.url) {
      currentTabUrl = tabs[0].url;
    }
    renderPatterns();
  });
})();
