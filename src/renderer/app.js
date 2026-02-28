let currentUsage = null;

// Listen for real-time updates from main process
window.claude.onUsageUpdate((usage) => {
  currentUsage = usage;
  render(usage);
});

// Initial load
window.claude.getUsage().then((usage) => {
  currentUsage = usage;
  render(usage);
});

function render(usage) {
  updateRing(usage);
  updateClaudeCode(usage.claudeCode);
  updateClaudeAi(usage.claudeAi);
  updateSafeIndicator(usage.safeToStart, usage.claudeCode);
  updateFooter(usage.timestamp);
  updateModeIndicator(usage.countMode);
}

function updateFooter(timestamp) {
  const el = document.getElementById('lastScan');
  if (!timestamp) {
    el.textContent = 'Last update: --';
    return;
  }

  const now = Date.now();
  const diff = Math.floor((now - timestamp) / 1000);

  if (diff < 5) {
    el.textContent = 'Last update: just now';
  } else if (diff < 60) {
    el.textContent = `Last update: ${diff}s ago`;
  } else {
    const mins = Math.floor(diff / 60);
    el.textContent = `Last update: ${mins}m ago`;
  }
}

function updateModeIndicator(countMode) {
  const el = document.getElementById('modeIndicator');
  el.textContent = countMode === 'api_calls'
    ? 'Counting: API Calls'
    : 'Counting: Human Turns';
}

// Claude.ai manual counter
document.getElementById('aiIncrement').addEventListener('click', async () => {
  const usage = await window.claude.adjustClaudeAi(1);
  render(usage);
});

document.getElementById('aiDecrement').addEventListener('click', async () => {
  const usage = await window.claude.adjustClaudeAi(-1);
  render(usage);
});

document.getElementById('aiResetBtn').addEventListener('click', async () => {
  const usage = await window.claude.resetClaudeAi();
  // resetClaudeAi doesn't return usage, so fetch it
  const freshUsage = await window.claude.getUsage();
  render(freshUsage);
});

// Rescan button
document.getElementById('rescanBtn').addEventListener('click', async () => {
  document.getElementById('lastScan').textContent = 'Scanning...';
  const usage = await window.claude.forceRescan();
  render(usage);
});

// Settings toggle
document.getElementById('settingsBtn').addEventListener('click', () => {
  const usageView = document.getElementById('usageView');
  const settingsView = document.getElementById('settingsView');

  if (settingsView.classList.contains('content--hidden')) {
    usageView.classList.add('content--hidden');
    settingsView.classList.remove('content--hidden');
    loadSettings();
  } else {
    usageView.classList.remove('content--hidden');
    settingsView.classList.add('content--hidden');
  }
});

document.getElementById('backBtn').addEventListener('click', () => {
  document.getElementById('usageView').classList.remove('content--hidden');
  document.getElementById('settingsView').classList.add('content--hidden');
});

document.getElementById('saveSettings').addEventListener('click', () => {
  saveSettings();
});
