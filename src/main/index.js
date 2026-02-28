const { app, ipcMain } = require('electron');
const { menubar } = require('menubar');
const path = require('path');
const { createWatcher } = require('./watcher');
const { MessageCounter } = require('./counter');
const { NotificationManager } = require('./notifier');
const { Settings } = require('./settings');
const { getTrayIcon } = require('./tray-icons');

let mb;
let counter;
let watcher;
let notifier;
let settings;
let updateInterval;

function createApp() {
  settings = new Settings();
  counter = new MessageCounter(settings);
  notifier = new NotificationManager(settings);

  // Register IPC handlers BEFORE creating menubar (preloadWindow loads renderer immediately)
  registerIPC();

  const iconPath = path.join(__dirname, '..', '..', 'assets', 'icons', 'tray', 'icon-green.png');

  mb = menubar({
    index: `file://${path.join(__dirname, '..', 'renderer', 'index.html')}`,
    icon: iconPath,
    preloadWindow: true,
    showDockIcon: false,
    browserWindow: {
      width: 360,
      height: 560,
      resizable: false,
      skipTaskbar: true,
      transparent: false,
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    },
    tooltip: 'ClaudeMonitor',
  });

  mb.on('ready', () => {
    console.log('ClaudeMonitor ready');

    // Start file watcher
    watcher = createWatcher(counter, () => onUsageUpdate());

    // Periodic refresh every 30 seconds
    updateInterval = setInterval(() => onUsageUpdate(), 30_000);

    // Initial full scan
    counter.fullScan().then(() => {
      onUsageUpdate();
      console.log('Initial scan complete');
    });

    // Set launch on login (wrap in try/catch for permission errors)
    try {
      app.setLoginItemSettings({
        openAtLogin: settings.get('launchOnLogin'),
        openAsHidden: true,
      });
    } catch (err) {
      console.warn('Could not set login item:', err.message);
    }
  });

  mb.on('after-show', () => {
    sendUsageToRenderer();
  });
}

function onUsageUpdate() {
  const usage = counter.getUsage();
  const level = getUsageLevel(usage.claudeCode.percentage);

  // Update tray icon
  try {
    const icon = getTrayIcon(level, process.platform);
    mb.tray.setImage(icon);
  } catch (err) {
    // Icon may not exist yet during development
    console.error('Icon error:', err.message);
  }

  // Update tooltip
  mb.tray.setToolTip(
    `Claude Code: ${usage.claudeCode.used}/${usage.claudeCode.limit} | Reset: ${usage.claudeCode.resetFormatted}`
  );

  // Check notifications
  notifier.check(usage);

  sendUsageToRenderer();
}

function getUsageLevel(percentage) {
  if (percentage >= 90) return 'red';
  if (percentage >= 75) return 'orange';
  if (percentage >= 50) return 'yellow';
  return 'green';
}

function sendUsageToRenderer() {
  if (mb.window && !mb.window.isDestroyed()) {
    mb.window.webContents.send('usage-update', counter.getUsage());
  }
}

function registerIPC() {
  ipcMain.handle('get-usage', () => counter.getUsage());

  ipcMain.handle('get-settings', () => settings.getAll());

  ipcMain.handle('set-settings', (_event, newSettings) => {
    settings.update(newSettings);

    if ('launchOnLogin' in newSettings) {
      try {
        app.setLoginItemSettings({
          openAtLogin: newSettings.launchOnLogin,
          openAsHidden: true,
        });
      } catch (err) {
        console.warn('Could not set login item:', err.message);
      }
    }

    counter.updateLimits(settings.getAll());
    onUsageUpdate();
  });

  ipcMain.handle('claude-ai-adjust', (_event, delta) => {
    counter.adjustClaudeAi(delta);
    onUsageUpdate();
    return counter.getUsage();
  });

  ipcMain.handle('claude-ai-reset', () => {
    counter.resetClaudeAi();
    onUsageUpdate();
    return counter.getUsage();
  });

  ipcMain.handle('force-rescan', async () => {
    await counter.fullScan();
    onUsageUpdate();
    return counter.getUsage();
  });
}

app.on('window-all-closed', (e) => e.preventDefault());
app.whenReady().then(createApp);
