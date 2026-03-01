# ClaudeMonitor

Menubar app for tracking Claude Code and Claude.ai usage limits in real-time. Sits in your macOS menu bar or Windows system tray and warns you before you hit rate limits mid-task.

![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Version](https://img.shields.io/github/v/release/divergentinc2021/ClaudeMonitor)

## The Problem

Claude Code and Claude.ai have rolling rate limits (e.g. 225 messages per 5-hour window on Max 5x). There's no built-in way to see how close you are to the limit — you only find out when you're blocked halfway through a task.

## The Solution

ClaudeMonitor runs as a lightweight menubar widget that:

- **Auto-detects Claude Code usage** by watching your local JSONL conversation files
- **Tracks Claude.ai usage** via manual +/- buttons
- Shows a **countdown timer** to when your rate limit window resets
- Changes the **tray icon color** as you approach the limit
- Sends **desktop notifications** at configurable thresholds
- Tells you if it's **safe to start a long task**

## Screenshots

```
+-----------------------------------+
|  ClaudeMonitor           [gear]   |
+-----------------------------------+
|                                   |
|       [===PROGRESS RING===]       |
|       |    87 / 225    |          |
|       |  138 remaining |          |
|                                   |
|       Counting: API Calls         |
+-----------------------------------+
|  Claude Code               AUTO   |
|  █████████████░░░░░  87 / 225     |
|  Resets in: 3h 42m                |
+-----------------------------------+
|  Claude.ai              MANUAL    |
|  ██░░░░░░░░░░░░░░░░   5 / 225    |
|  Resets in: 2h 15m                |
|  [-] [+]  [Reset]                 |
+-----------------------------------+
|  Safe to start a long task?       |
|  [  YES - 61% remaining  ]       |
+-----------------------------------+
|  Last update: 2s ago    [Rescan]  |
+-----------------------------------+
```

## Installation

### Download

Grab the latest release from the [Releases page](https://github.com/divergentinc2021/ClaudeMonitor/releases):

| Platform | File | Description |
|----------|------|-------------|
| macOS (Apple Silicon) | `ClaudeMonitor-*-arm64.dmg` | DMG for M1/M2/M3/M4 Macs |
| macOS (Intel) | `ClaudeMonitor-*.dmg` | DMG for Intel Macs |
| Windows | `ClaudeMonitor Setup *.exe` | NSIS installer |
| Windows | `ClaudeMonitor *.exe` | Portable (no install needed) |

### macOS Gatekeeper Note

This app is not signed with an Apple Developer certificate. macOS will show a warning on first launch. To open it:

**Option A — Right-click to open (easiest)**
1. Drag `ClaudeMonitor.app` to Applications
2. **Right-click** (or Control-click) the app in Finder
3. Select **Open**, then click **Open** in the dialog
4. Only needed once — subsequent launches work normally

**Option B — System Settings**
1. Try opening the app (it will be blocked)
2. Go to **System Settings > Privacy & Security**
3. Click **Open Anyway** next to the ClaudeMonitor message

**Option C — Terminal**
```bash
xattr -cr /Applications/ClaudeMonitor.app
```

### Build from Source

```bash
git clone https://github.com/divergentinc2021/ClaudeMonitor.git
cd ClaudeMonitor
npm install
npm start
```

## How It Works

### Claude Code (Automatic)

Claude Code stores conversation data as JSONL files in `~/.claude/projects/`. ClaudeMonitor watches these files with [chokidar](https://github.com/paulmillr/chokidar) and counts unique assistant message IDs within the rolling rate-limit window.

The watcher uses **incremental byte-offset tracking** — it only reads newly appended lines, so even 250MB+ conversation files are handled efficiently.

### Claude.ai (Manual)

Since Claude.ai browser usage has no local log file, you track it manually with the +/- buttons. Messages are timestamped and expire from the same rolling window.

### Counting Modes

| Mode | What it counts | When to use |
|------|---------------|-------------|
| **API Calls** (default) | Unique assistant `message.id` values | Most accurate — a single human turn triggers ~17 API calls due to tool-use loops |
| **Human Turns** | User messages without `toolUseResult` | Simpler, lower numbers |

Switch between modes in Settings.

### Rate Limit Windows

The app tracks a **rolling window** (default 5 hours). As old messages expire, your available capacity increases. The "Resets in" timer shows when the oldest message in your current window will expire.

## Configuration

Click the gear icon to access settings:

| Setting | Default | Description |
|---------|---------|-------------|
| Plan Tier | Max 5x | Sets default limits (Pro: 45, Max 5x: 225, Max 20x: 900) |
| Code Limit | 225 | Max Claude Code messages per window |
| AI Limit | 225 | Max Claude.ai messages per window |
| Window | 5 hours | Rolling window duration |
| Count Mode | API Calls | What to count (see above) |
| Notifications | On | Desktop notifications at thresholds |
| Thresholds | 50, 75, 90, 100% | When to send notifications |
| Launch on Login | Off | Start automatically on boot |

Settings are persisted across restarts via [electron-store](https://github.com/sindresorhus/electron-store).

## Tray Icon States

| Color | Usage | Meaning |
|-------|-------|---------|
| Green | 0–49% | Plenty of capacity |
| Yellow | 50–74% | Getting busy |
| Orange | 75–89% | Slow down |
| Red | 90–100% | Near or at limit |

## Notifications

Desktop notifications fire when crossing thresholds (not repeatedly):

- **50%** — Informational (silent)
- **75%** — "Slow Down" advisory (silent)
- **90%** — "Almost Full" warning (with sound)
- **100%** — "Rate Limit Reached" alert (with sound)

Notifications reset when usage drops back below the lowest threshold.

## Safe to Start Indicator

The badge at the bottom answers "Should I kick off a long Claude Code task right now?"

| Badge | Condition |
|-------|-----------|
| **YES** (green) | 50%+ remaining |
| **CAUTION** (yellow) | 30–49% remaining |
| **NO** (red) | Less than 30% remaining |

## Project Structure

```
ClaudeMonitor/
├── src/
│   ├── main/
│   │   ├── index.js          # App entry, menubar, IPC
│   │   ├── counter.js        # Rolling window counting algorithm
│   │   ├── watcher.js        # JSONL file watcher (chokidar)
│   │   ├── notifier.js       # Desktop notifications
│   │   ├── settings.js       # Persistent settings (electron-store)
│   │   └── tray-icons.js     # Icon selection by usage level
│   ├── renderer/
│   │   ├── index.html        # Popup panel UI
│   │   ├── styles.css        # Dark theme styles
│   │   ├── app.js            # Renderer orchestration
│   │   ├── ring.js           # SVG circular progress ring
│   │   └── components/
│   │       ├── claude-code.js
│   │       ├── claude-ai.js
│   │       ├── safe-indicator.js
│   │       └── settings.js
│   └── preload.js            # Secure IPC bridge (contextBridge)
├── assets/icons/
│   ├── app-icon.{png,icns,ico}
│   └── tray/icon-{green,yellow,orange,red}.png
├── scripts/
│   └── generate-icons.js     # Programmatic icon generation
├── electron-builder.yml       # Build config (macOS + Windows)
└── package.json
```

## Build Scripts

```bash
npm start              # Run the app
npm run build:mac      # Build macOS DMG + ZIP (arm64 & x64)
npm run build:win      # Build Windows NSIS installer + portable
npm run build:all      # Build both platforms
npm run generate-icons # Regenerate all icons from scratch
```

## Tech Stack

- **[Electron](https://www.electronjs.org/)** — Cross-platform desktop framework
- **[menubar](https://github.com/maxogden/menubar)** — Tray-anchored popup window
- **[chokidar](https://github.com/paulmillr/chokidar)** — File system watching
- **[electron-store](https://github.com/sindresorhus/electron-store)** — Persistent JSON settings
- **[electron-builder](https://www.electron.build/)** — Packaging and distribution
- **Vanilla HTML/CSS/JS** — Lightweight renderer (no framework)

## Privacy

All tracking is **100% local**. ClaudeMonitor reads your existing Claude Code conversation logs from `~/.claude/projects/` and never sends any data anywhere. No analytics, no telemetry, no network requests.

## License

MIT

## Author

Laurent de Laroche Souvestre — [Divergent Inc](https://github.com/divergentinc2021)
