const chokidar = require('chokidar');
const os = require('os');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

function createWatcher(counter, onUpdate) {
  const claudeDir = path.join(os.homedir(), '.claude', 'projects');
  const globPattern = path.join(claudeDir, '**', '*.jsonl');

  // Track file sizes to only read new content
  const fileSizes = new Map();

  const watcher = chokidar.watch(globPattern, {
    persistent: true,
    ignoreInitial: false,
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100,
    },
    depth: 3, // projects/[encoded-path]/[subagents]/[uuid].jsonl
  });

  // On initial discovery, record file sizes without processing (fullScan handles initial data)
  watcher.on('add', (filePath) => {
    try {
      const stat = fs.statSync(filePath);
      fileSizes.set(filePath, stat.size);
    } catch {
      // ignore
    }
  });

  watcher.on('change', async (filePath) => {
    try {
      const stat = fs.statSync(filePath);
      const previousSize = fileSizes.get(filePath) || 0;

      if (stat.size <= previousSize) {
        fileSizes.set(filePath, stat.size);
        return;
      }

      const stream = fs.createReadStream(filePath, {
        start: previousSize,
        encoding: 'utf8',
      });

      const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
      let newMessages = 0;

      for await (const line of rl) {
        if (!line.trim()) continue;
        try {
          const entry = JSON.parse(line);
          const msgId = entry.message?.id || `entry_${Date.now()}_${Math.random()}`;
          counter.addApiCall(
            msgId,
            entry.timestamp,
            entry.type,
            !!entry.toolUseResult
          );
          newMessages++;
        } catch {
          // skip malformed lines
        }
      }

      fileSizes.set(filePath, stat.size);

      if (newMessages > 0) {
        onUpdate();
      }
    } catch (err) {
      console.error('Watcher error:', err.message);
    }
  });

  return watcher;
}

module.exports = { createWatcher };
