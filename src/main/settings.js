const Store = require('electron-store');

const defaults = {
  planTier: '5x',
  codeLimit: 225,
  aiLimit: 225,
  windowHours: 5,
  notificationsEnabled: true,
  notificationThresholds: [50, 75, 90, 100],
  countMode: 'api_calls',
  launchOnLogin: false,
};

class Settings {
  constructor() {
    this.store = new Store({
      name: 'claude-monitor-settings',
      defaults,
    });
  }

  getAll() {
    return this.store.store;
  }

  get(key) {
    return this.store.get(key);
  }

  set(key, value) {
    this.store.set(key, value);
  }

  update(partial) {
    for (const [key, value] of Object.entries(partial)) {
      this.store.set(key, value);
    }
  }
}

module.exports = { Settings };
