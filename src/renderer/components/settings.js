const PLAN_LIMITS = {
  '1x': 45,
  '5x': 225,
  '20x': 900,
};

async function loadSettings() {
  const cfg = await window.claude.getSettings();

  document.getElementById('planTier').value = cfg.planTier || '5x';
  document.getElementById('codeLimitInput').value = cfg.codeLimit || 225;
  document.getElementById('aiLimitInput').value = cfg.aiLimit || 225;
  document.getElementById('windowHours').value = cfg.windowHours || 5;
  document.getElementById('countMode').value = cfg.countMode || 'api_calls';
  document.getElementById('notificationsEnabled').checked = cfg.notificationsEnabled !== false;
  document.getElementById('launchOnLogin').checked = cfg.launchOnLogin || false;

  const thresholds = cfg.notificationThresholds || [50, 75, 90, 100];
  document.getElementById('thresh50').checked = thresholds.includes(50);
  document.getElementById('thresh75').checked = thresholds.includes(75);
  document.getElementById('thresh90').checked = thresholds.includes(90);
  document.getElementById('thresh100').checked = thresholds.includes(100);
}

async function saveSettings() {
  const planTier = document.getElementById('planTier').value;
  const thresholds = [];
  if (document.getElementById('thresh50').checked) thresholds.push(50);
  if (document.getElementById('thresh75').checked) thresholds.push(75);
  if (document.getElementById('thresh90').checked) thresholds.push(90);
  if (document.getElementById('thresh100').checked) thresholds.push(100);

  const newSettings = {
    planTier,
    codeLimit: parseInt(document.getElementById('codeLimitInput').value, 10) || 225,
    aiLimit: parseInt(document.getElementById('aiLimitInput').value, 10) || 225,
    windowHours: parseFloat(document.getElementById('windowHours').value) || 5,
    countMode: document.getElementById('countMode').value,
    notificationsEnabled: document.getElementById('notificationsEnabled').checked,
    notificationThresholds: thresholds,
    launchOnLogin: document.getElementById('launchOnLogin').checked,
  };

  await window.claude.setSettings(newSettings);

  // Switch back to usage view
  document.getElementById('usageView').classList.remove('content--hidden');
  document.getElementById('settingsView').classList.add('content--hidden');
}

// Auto-update limits when plan tier changes
document.getElementById('planTier').addEventListener('change', (e) => {
  const limit = PLAN_LIMITS[e.target.value] || 225;
  document.getElementById('codeLimitInput').value = limit;
  document.getElementById('aiLimitInput').value = limit;
});
