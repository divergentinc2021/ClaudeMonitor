const path = require('path');
const { nativeImage } = require('electron');

const ICONS_DIR = path.join(__dirname, '..', '..', 'assets', 'icons', 'tray');

function getTrayIcon(level, platform) {
  const iconPath = path.join(ICONS_DIR, `icon-${level}.png`);
  const icon = nativeImage.createFromPath(iconPath);

  // On macOS, resize to 22x22 for menu bar
  if (platform === 'darwin') {
    return icon.resize({ width: 22, height: 22 });
  }

  // On Windows, resize to 16x16 for system tray
  return icon.resize({ width: 16, height: 16 });
}

module.exports = { getTrayIcon };
