const os = require('os');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

class MessageCounter {
  constructor(settings) {
    this.settings = settings;

    // Claude Code: auto-tracked from JSONL files
    this.codeApiCalls = [];
    this.codeApiCallIds = new Set();

    // Claude.ai: manually tracked
    this.aiMessages = [];

    // Load limits from settings
    const cfg = settings.getAll();
    this.windowMs = (cfg.windowHours || 5) * 60 * 60 * 1000;
    this.codeLimit = cfg.codeLimit || 225;
    this.aiLimit = cfg.aiLimit || 225;
    this.countMode = cfg.countMode || 'api_calls';
  }

  updateLimits(cfg) {
    this.windowMs = (cfg.windowHours || 5) * 60 * 60 * 1000;
    this.codeLimit = cfg.codeLimit || 225;
    this.aiLimit = cfg.aiLimit || 225;
    this.countMode = cfg.countMode || 'api_calls';
  }

  async fullScan() {
    this.codeApiCalls = [];
    this.codeApiCallIds.clear();

    const projectsDir = path.join(os.homedir(), '.claude', 'projects');
    if (!fs.existsSync(projectsDir)) return;

    const cutoff = Date.now() - this.windowMs;

    const entries = fs.readdirSync(projectsDir, { withFileTypes: true });
    for (const dir of entries) {
      if (!dir.isDirectory()) continue;
      const dirPath = path.join(projectsDir, dir.name);

      let files;
      try {
        files = fs.readdirSync(dirPath).filter(f => f.endsWith('.jsonl'));
      } catch {
        continue;
      }

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        await this._scanFile(filePath, cutoff);
      }

      // Also check subagents directory
      const subagentsDir = path.join(dirPath, 'subagents');
      if (fs.existsSync(subagentsDir)) {
        try {
          const subFiles = fs.readdirSync(subagentsDir).filter(f => f.endsWith('.jsonl'));
          for (const file of subFiles) {
            const filePath = path.join(subagentsDir, file);
            await this._scanFile(filePath, cutoff);
          }
        } catch {
          // ignore permission errors
        }
      }
    }

    this.codeApiCalls.sort((a, b) => a.timestamp - b.timestamp);
  }

  async _scanFile(filePath, cutoff) {
    let stream;
    try {
      stream = fs.createReadStream(filePath, { encoding: 'utf8' });
    } catch {
      return;
    }

    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

    for await (const line of rl) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line);

        if (this.countMode === 'api_calls') {
          if (entry.type !== 'assistant') continue;
          const msgId = entry.message?.id;
          if (!msgId) continue;
          const ts = new Date(entry.timestamp).getTime();
          if (isNaN(ts) || ts < cutoff) continue;
          if (this.codeApiCallIds.has(msgId)) continue;
          this.codeApiCallIds.add(msgId);
          this.codeApiCalls.push({ id: msgId, timestamp: ts });
        } else {
          // human_turns mode: count user messages without toolUseResult
          if (entry.type !== 'user') continue;
          if (entry.toolUseResult) continue;
          const ts = new Date(entry.timestamp).getTime();
          if (isNaN(ts) || ts < cutoff) continue;
          const turnId = `turn_${ts}`;
          if (this.codeApiCallIds.has(turnId)) continue;
          this.codeApiCallIds.add(turnId);
          this.codeApiCalls.push({ id: turnId, timestamp: ts });
        }
      } catch {
        // skip malformed lines
      }
    }
  }

  addApiCall(msgId, timestampStr, type, hasToolUseResult) {
    if (this.countMode === 'api_calls') {
      if (type !== 'assistant') return;
      if (this.codeApiCallIds.has(msgId)) return;
      const ts = new Date(timestampStr).getTime();
      const cutoff = Date.now() - this.windowMs;
      if (isNaN(ts) || ts < cutoff) return;
      this.codeApiCallIds.add(msgId);
      this.codeApiCalls.push({ id: msgId, timestamp: ts });
    } else {
      if (type !== 'user' || hasToolUseResult) return;
      const ts = new Date(timestampStr).getTime();
      const cutoff = Date.now() - this.windowMs;
      if (isNaN(ts) || ts < cutoff) return;
      const turnId = `turn_${ts}`;
      if (this.codeApiCallIds.has(turnId)) return;
      this.codeApiCallIds.add(turnId);
      this.codeApiCalls.push({ id: turnId, timestamp: ts });
    }
  }

  adjustClaudeAi(delta) {
    if (delta > 0) {
      for (let i = 0; i < delta; i++) {
        this.aiMessages.push({ timestamp: Date.now() });
      }
    } else if (delta < 0) {
      const toRemove = Math.min(Math.abs(delta), this.aiMessages.length);
      this.aiMessages.splice(this.aiMessages.length - toRemove, toRemove);
    }
  }

  resetClaudeAi() {
    this.aiMessages = [];
  }

  _prune() {
    const cutoff = Date.now() - this.windowMs;

    const firstValid = this.codeApiCalls.findIndex(m => m.timestamp >= cutoff);
    if (firstValid > 0) {
      const removed = this.codeApiCalls.splice(0, firstValid);
      for (const r of removed) {
        this.codeApiCallIds.delete(r.id);
      }
    } else if (firstValid === -1 && this.codeApiCalls.length > 0) {
      this.codeApiCalls = [];
      this.codeApiCallIds.clear();
    }

    const firstValidAi = this.aiMessages.findIndex(m => m.timestamp >= cutoff);
    if (firstValidAi > 0) {
      this.aiMessages.splice(0, firstValidAi);
    } else if (firstValidAi === -1 && this.aiMessages.length > 0) {
      this.aiMessages = [];
    }
  }

  getUsage() {
    this._prune();

    const now = Date.now();
    const codeUsed = this.codeApiCalls.length;
    const aiUsed = this.aiMessages.length;

    let codeResetMs = 0;
    if (this.codeApiCalls.length > 0) {
      const oldest = this.codeApiCalls[0].timestamp;
      codeResetMs = Math.max(0, (oldest + this.windowMs) - now);
    }

    let aiResetMs = 0;
    if (this.aiMessages.length > 0) {
      const oldest = this.aiMessages[0].timestamp;
      aiResetMs = Math.max(0, (oldest + this.windowMs) - now);
    }

    const codeRemaining = this.codeLimit - codeUsed;
    const codePercentRemaining = this.codeLimit > 0 ? codeRemaining / this.codeLimit : 1;
    const safeToStart = codePercentRemaining >= 0.30 || codeUsed === 0;

    const percentage = this.codeLimit > 0
      ? Math.min(100, (codeUsed / this.codeLimit) * 100)
      : 0;

    return {
      claudeCode: {
        used: codeUsed,
        limit: this.codeLimit,
        percentage: this.codeLimit > 0 ? Math.min(100, (codeUsed / this.codeLimit) * 100) : 0,
        resetMs: codeResetMs,
        resetFormatted: formatDuration(codeResetMs),
        oldestTimestamp: this.codeApiCalls[0]?.timestamp || null,
        newestTimestamp: this.codeApiCalls[this.codeApiCalls.length - 1]?.timestamp || null,
      },
      claudeAi: {
        used: aiUsed,
        limit: this.aiLimit,
        percentage: this.aiLimit > 0 ? Math.min(100, (aiUsed / this.aiLimit) * 100) : 0,
        resetMs: aiResetMs,
        resetFormatted: formatDuration(aiResetMs),
      },
      combined: {
        used: codeUsed,
        limit: this.codeLimit,
        percentage,
      },
      safeToStart,
      windowHours: this.windowMs / (60 * 60 * 1000),
      countMode: this.countMode,
      timestamp: now,
    };
  }
}

function formatDuration(ms) {
  if (ms <= 0) return 'Now';
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

module.exports = { MessageCounter };
