const { Notification } = require('electron');

class NotificationManager {
  constructor(settings) {
    this.settings = settings;
    this.lastNotifiedThreshold = 0;
  }

  check(usage) {
    const cfg = this.settings.getAll();
    if (!cfg.notificationsEnabled) return;

    const thresholds = cfg.notificationThresholds || [50, 75, 90, 100];
    const pct = usage.claudeCode.percentage;

    let crossedThreshold = 0;
    for (const t of thresholds) {
      if (pct >= t) crossedThreshold = t;
    }

    if (crossedThreshold > this.lastNotifiedThreshold && crossedThreshold > 0) {
      this.lastNotifiedThreshold = crossedThreshold;
      this._send(crossedThreshold, usage);
    }

    if (pct < (thresholds[0] || 50)) {
      this.lastNotifiedThreshold = 0;
    }
  }

  _send(threshold, usage) {
    const titles = {
      50: 'Claude Usage at 50%',
      75: 'Claude Usage at 75% - Slow Down',
      90: 'Claude Usage at 90% - Almost Full',
      100: 'Rate Limit Reached',
    };

    const bodies = {
      50: `${usage.claudeCode.used}/${usage.claudeCode.limit} messages used. Window resets in ${usage.claudeCode.resetFormatted}.`,
      75: `${usage.claudeCode.used}/${usage.claudeCode.limit} messages used. Consider pausing long tasks.`,
      90: `${usage.claudeCode.used}/${usage.claudeCode.limit} messages. Avoid starting new tasks.`,
      100: `Rate limit reached. Window resets in ${usage.claudeCode.resetFormatted}.`,
    };

    const notification = new Notification({
      title: titles[threshold] || `Usage at ${threshold}%`,
      body: bodies[threshold] || `${usage.claudeCode.used}/${usage.claudeCode.limit} messages used.`,
      silent: threshold < 90,
    });

    notification.show();
  }
}

module.exports = { NotificationManager };
