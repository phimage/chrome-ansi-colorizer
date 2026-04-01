(() => {
  "use strict";

  const LOG_PREFIX = "[ANSI Colorizer BG]";
  function log(...args) { console.log(LOG_PREFIX, ...args); }

  log("Background service worker started");

  const DEFAULT_PATTERNS = [
    "*://github.com/*",
    "*://gitlab.com/*",
  ];

  /**
   * Register content scripts dynamically based on user-defined URL patterns.
   */
  async function updateContentScriptRegistration() {
    const { patterns } = await chrome.storage.sync.get({ patterns: DEFAULT_PATTERNS });
    log("Updating registration with patterns:", patterns);

    // Unregister existing dynamic content scripts
    try {
      await chrome.scripting.unregisterContentScripts({ ids: ["ansi-colorizer"] });
      log("Unregistered previous content scripts");
    } catch {
      // Ignore if not registered
    }

    if (patterns.length === 0) {
      log("No patterns to register");
      return;
    }

    // Filter out invalid patterns
    const validPatterns = patterns.filter((p) =>
      /^(\*|https?|ftp):\/\/(\*|(\*\.)?[^/*]+)\/(.*)?$/.test(p)
    );

    if (validPatterns.length === 0) {
      logWarn("No valid patterns found");
      return;
    }

    try {
      // Ensure we have host permissions for these patterns
      const hasPermission = await chrome.permissions.contains({ origins: validPatterns });
      if (!hasPermission) {
        log("Requesting host permissions for:", validPatterns);
        const granted = await chrome.permissions.request({ origins: validPatterns }).catch(() => false);
        if (!granted) {
          log("Host permissions not granted, trying to register anyway...");
        } else {
          log("Host permissions granted");
        }
      } else {
        log("Already have host permissions");
      }

      await chrome.scripting.registerContentScripts([
        {
          id: "ansi-colorizer",
          matches: validPatterns,
          js: ["content.js"],
          runAt: "document_idle",
        },
      ]);
      log("Registered for:", validPatterns);
    } catch (err) {
      console.error(LOG_PREFIX, "Registration error:", err);
    }
  }

  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((message) => {
    log("Received message:", message.type);
    if (message.type === "patterns-updated") {
      updateContentScriptRegistration();
    }
  });

  // Register on install/update
  chrome.runtime.onInstalled.addListener((details) => {
    log("Extension installed/updated:", details.reason);
    updateContentScriptRegistration();
  });

  // Register on startup
  chrome.runtime.onStartup.addListener(() => {
    log("Browser startup - registering content scripts");
    updateContentScriptRegistration();
  });
})();
