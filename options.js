(() => {
  "use strict";

  const patternTableEl = document.getElementById("patternTable");
  const newPatternEl = document.getElementById("newPattern");
  const addBtnEl = document.getElementById("addBtn");
  const errorMsgEl = document.getElementById("errorMsg");
  const toastEl = document.getElementById("toast");

  const DEFAULT_PATTERNS = ["*://github.com/*", "*://gitlab.com/*"];

  async function loadPatterns() {
    const result = await chrome.storage.sync.get({ patterns: DEFAULT_PATTERNS });
    return result.patterns;
  }

  async function savePatterns(patterns) {
    await chrome.storage.sync.set({ patterns });
    chrome.runtime.sendMessage({ type: "patterns-updated", patterns });
    showToast();
  }

  function showToast() {
    toastEl.style.display = "block";
    setTimeout(() => { toastEl.style.display = "none"; }, 1500);
  }

  function isValidPattern(pattern) {
    return /^(\*|https?|ftp):\/\/(\*|(\*\.)?[^/*]+)\/(.*)?$/.test(pattern);
  }

  async function renderPatterns() {
    const patterns = await loadPatterns();
    patternTableEl.innerHTML = "";

    if (patterns.length === 0) {
      patternTableEl.innerHTML = '<tr><td colspan="2" class="empty">No patterns configured</td></tr>';
      return;
    }

    patterns.forEach((pattern, index) => {
      const tr = document.createElement("tr");
      const tdPattern = document.createElement("td");
      const tdAction = document.createElement("td");
      tdPattern.innerHTML = `<span class="pattern">${escapeHtml(pattern)}</span>`;
      const btn = document.createElement("button");
      btn.className = "remove-btn";
      btn.textContent = "Remove";
      btn.addEventListener("click", async () => {
        const current = await loadPatterns();
        current.splice(index, 1);
        await savePatterns(current);
        renderPatterns();
      });
      tdAction.appendChild(btn);
      tr.appendChild(tdPattern);
      tr.appendChild(tdAction);
      patternTableEl.appendChild(tr);
    });
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  async function addPattern(pattern) {
    pattern = pattern.trim();
    if (!pattern) return;

    if (!isValidPattern(pattern)) {
      errorMsgEl.textContent = "Invalid match pattern. Use format: *://hostname/*";
      errorMsgEl.style.display = "block";
      setTimeout(() => { errorMsgEl.style.display = "none"; }, 3000);
      return;
    }

    const patterns = await loadPatterns();
    if (patterns.includes(pattern)) {
      errorMsgEl.textContent = "Pattern already exists.";
      errorMsgEl.style.display = "block";
      setTimeout(() => { errorMsgEl.style.display = "none"; }, 2000);
      return;
    }

    patterns.push(pattern);
    await savePatterns(patterns);
    newPatternEl.value = "";
    renderPatterns();
  }

  addBtnEl.addEventListener("click", () => addPattern(newPatternEl.value));
  newPatternEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPattern(newPatternEl.value);
  });

  // Preset buttons
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pattern = btn.dataset.pattern;
      if (pattern) addPattern(pattern);
    });
  });

  renderPatterns();
})();
