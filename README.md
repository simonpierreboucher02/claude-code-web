<div align="center">

# ⚡ Claude Code Web

### Ultra-complete web interface for Claude Code terminal — accessible from any browser or smartphone

[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![WebSocket](https://img.shields.io/badge/WebSocket-Real--time-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![xterm.js](https://img.shields.io/badge/xterm.js-5.5.0-2b2b2b?style=for-the-badge&logo=gnometerminal&logoColor=white)](https://xtermjs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-7c6ff7?style=for-the-badge)](LICENSE)

[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Linux%20%7C%20Windows-informational?style=flat-square&logo=linux&logoColor=white)](https://nodejs.org)
[![Mobile Ready](https://img.shields.io/badge/Mobile-Ready-22d3ee?style=flat-square&logo=ios&logoColor=white)](#mobile-usage)
[![PTY](https://img.shields.io/badge/PTY-node--pty-blueviolet?style=flat-square)](https://github.com/microsoft/node-pty)
[![Multi Session](https://img.shields.io/badge/Sessions-Multi--tab-success?style=flat-square)](#features)
[![Themes](https://img.shields.io/badge/Themes-6%20built--in-orange?style=flat-square)](#themes)
[![REST API](https://img.shields.io/badge/REST-API%20included-ff69b4?style=flat-square)](#rest-api)

<br/>

![Claude Code Web Screenshot](https://img.shields.io/badge/UI-Ultra%20Modern%20Dark%20Theme-7c6ff7?style=for-the-badge)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Mobile Usage](#mobile-usage)
- [Terminal Themes](#themes)
- [REST API Reference](#rest-api)
- [WebSocket Protocol](#websocket-protocol)
- [File Structure](#file-structure)
- [Configuration](#configuration)
- [Security Considerations](#security-considerations)
- [Authors](#authors)

---

## Overview

**Claude Code Web** is a production-grade, real-PTY web terminal that lets you run [Claude Code](https://claude.ai/code) (and any shell command) directly from your browser — including on **smartphones and tablets**. No SSH client required. No VPN. Just open a URL.

Built with a real pseudoterminal (`node-pty`), full xterm.js rendering, multi-session tab management, a file browser, and an ultra-modern glassmorphism UI — this is the most complete self-hosted web terminal for Claude Code available.

---

## Features

### Terminal Engine
| Feature | Details |
|---|---|
| **Real PTY** | `node-pty` creates genuine pseudoterminals — full ANSI/VT100 support, raw input, interactive programs |
| **xterm.js v5** | Professional terminal emulator with GPU-accelerated rendering |
| **Multi-session** | Create unlimited named terminal tabs, each with its own PTY process |
| **Auto-resize** | Terminal resizes automatically with the browser window via ResizeObserver + FitAddon |
| **Full color** | `TERM=xterm-256color` + `COLORTERM=truecolor` — 16M colors |
| **Shell detection** | Automatically uses your system shell (`$SHELL`) — zsh, bash, fish, etc. |
| **Unicode** | Full UTF-8 support for international characters and emoji |

### UI & Design
| Feature | Details |
|---|---|
| **Ultra-modern dark theme** | Deep purple/indigo palette (`#0b0c18` base, `#7c6ff7` accent) |
| **Glassmorphism** | `backdrop-filter: blur()` frosted glass panels throughout |
| **Inter typography** | Google Fonts Inter for crisp, modern text rendering |
| **Gradient accents** | Purple→Indigo→Cyan gradient highlights on active elements |
| **6 built-in themes** | Dark, Light, Tokyo Night, Dracula, Monokai, Nord |
| **Status bar** | Live shell / CWD / session count display |
| **Animated transitions** | Smooth tab switching, panel reveals, button feedback |

### Mobile & Touch
| Feature | Details |
|---|---|
| **Fully responsive** | Fluid layout from 320px to 4K |
| **Virtual keyboard** | One-tap Ctrl combos, arrows, Tab, Escape, Page Up/Down |
| **Claude shortcuts** | Pre-built buttons for common Claude Code workflows |
| **Touch-optimized** | 44px tap targets, `touchstart` prevention for focus retention |
| **PWA-ready** | `apple-mobile-web-app-capable`, theme-color, viewport-fit=cover |
| **iOS safe areas** | `env(safe-area-inset-*)` padding for notched devices |

### File Browser
| Feature | Details |
|---|---|
| **Directory listing** | Navigate the server filesystem directly from the sidebar |
| **File preview** | Read files ≤ 512 KB inline in the UI |
| **Hidden files** | Toggle `.dotfiles` visibility |
| **Quick open** | Click any file to `cat` it in the active terminal |
| **Smart sorting** | Directories first, then alphabetical |

### Connectivity
| Feature | Details |
|---|---|
| **WebSocket** | Full-duplex real-time communication — zero polling |
| **Auto-reconnect** | Client automatically reconnects on disconnect |
| **Ping/pong** | Heartbeat to detect and recover from stale connections |
| **LAN access** | Serves on `0.0.0.0` — accessible from any device on your network |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser / Phone                       │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   xterm.js   │  │  File Panel  │  │  Quick Keys  │  │
│  │  (renderer)  │  │  (REST API)  │  │  (WS input)  │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                 │                  │           │
│         └─────────────────┴──────────────────┘           │
│                           │                              │
│              WebSocket / HTTP (LAN)                      │
└───────────────────────────┼──────────────────────────────┘
                            │
┌───────────────────────────▼──────────────────────────────┐
│                   Node.js Server                          │
│                                                          │
│  ┌─────────────────────────────────────────────────────┐ │
│  │                 Express HTTP Server                  │ │
│  │   /api/files  •  /api/file  •  /api/system          │ │
│  │   static: public/                                   │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
│  ┌─────────────────────────────────────────────────────┐ │
│  │              WebSocket Server (ws@8)                 │ │
│  │                                                      │ │
│  │  Per client connection:                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │ │
│  │  │ Session 1│  │ Session 2│  │ Session N│   ...      │ │
│  │  │  node-pty│  │  node-pty│  │  node-pty│           │ │
│  │  │  /bin/zsh│  │  /bin/zsh│  │  /bin/zsh│           │ │
│  │  └──────────┘  └──────────┘  └──────────┘           │ │
│  └─────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

### Key Design Decisions

- **One PTY per session** — each browser tab gets its own shell process; sessions are isolated
- **Clean PTY environment** — strips `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, `CLAUDE_SESSION_ID` so you can run `claude` from within the web terminal without "nested session" errors
- **Display vs Input separation** — `xterm.write()` renders locally; `ws.send({type:'input'})` actually sends keystrokes to the PTY
- **ESM importmap** — loads xterm.js directly from CDN with native ES modules, no bundler needed

---

## Getting Started

### Prerequisites

```bash
node --version   # v18+ required (v20+ recommended)
npm --version    # v8+
```

> **Note:** `node-pty` is a native addon — it will be compiled from source during `npm install`. You need build tools:
> - **macOS**: `xcode-select --install`
> - **Linux**: `sudo apt install build-essential python3`
> - **Windows**: `npm install --global windows-build-tools`

### Installation

```bash
# Clone the repository
git clone https://github.com/simonpierreboucher02/claude-code-web.git
cd claude-code-web

# Install dependencies (compiles node-pty from source)
npm install

# If node-pty binary fails on your Node.js version, rebuild:
npx node-gyp rebuild --directory node_modules/node-pty
```

### Run

```bash
# Production
npm start

# Development (auto-restart on changes)
npm run dev
```

### Access

```
Local:   http://localhost:3000
Network: http://<your-local-ip>:3000   ← open on your phone
```

The server prints both URLs on startup.

---

## Mobile Usage

1. Ensure your phone is on the **same Wi-Fi network** as the server
2. Open **http://\<server-ip\>:3000** in your mobile browser
3. For the best experience on iOS, tap **Share → Add to Home Screen** (PWA mode)

### Virtual Keyboard Shortcuts

The bottom toolbar provides one-tap access to:

| Row | Buttons |
|---|---|
| **ctrl** | Ctrl+C, Ctrl+D, Ctrl+Z, Ctrl+L, Ctrl+A, Ctrl+E, Ctrl+U, Ctrl+K, Ctrl+R |
| **nav** | ↑ ↓ ← → Tab Esc Home End PgUp PgDn |
| **claude** | `claude`, `claude --resume`, `exit` and more |

---

## Themes

Switch themes via the **⚙ Settings** panel in the sidebar.

| Theme | Background | Accent | Style |
|---|---|---|---|
| **Dark** (default) | `#0b0c18` | `#7c6ff7` | Deep purple/indigo glassmorphism |
| **Light** | `#f8f9fc` | `#6366f1` | Clean minimal |
| **Tokyo Night** | `#1a1b2e` | `#bb9af7` | Tokyo Night inspired |
| **Dracula** | `#282a36` | `#bd93f9` | Classic Dracula |
| **Monokai** | `#272822` | `#a6e22e` | Monokai green |
| **Nord** | `#2e3440` | `#88c0d0` | Nordic blue |

---

## REST API

The server exposes a small REST API for filesystem and system access:

### `GET /api/files`

List directory contents.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `path` | string | `$HOME` | Absolute directory path |
| `hidden` | boolean | `false` | Include dotfiles |

**Response:**
```json
{
  "path": "/Users/simon/projects",
  "parent": "/Users/simon",
  "files": [
    {
      "name": "server.js",
      "path": "/Users/simon/projects/server.js",
      "type": "file",
      "ext": "js",
      "size": 4821,
      "mtime": "2025-02-20T14:32:00.000Z"
    }
  ]
}
```

### `GET /api/file`

Read file contents (≤ 512 KB).

| Parameter | Type | Description |
|---|---|---|
| `path` | string | Absolute file path |

**Response:**
```json
{
  "path": "/Users/simon/projects/server.js",
  "content": "...",
  "size": 4821
}
```

### `GET /api/system`

Server system information.

**Response:**
```json
{
  "hostname": "Mac",
  "username": "simon",
  "platform": "darwin",
  "arch": "arm64",
  "shell": "/bin/zsh",
  "home": "/Users/simon",
  "cwd": "/Users/simon/projects/claude-code-web",
  "uptime": 86400,
  "nodeVersion": "v25.6.1",
  "memory": { "total": 51539607552, "free": 31217303552 }
}
```

---

## WebSocket Protocol

All messages are JSON objects with a `type` field.

### Client → Server

| Message | Fields | Description |
|---|---|---|
| `create_session` | `sessionId?`, `cwd?`, `cols?`, `rows?` | Spawn a new PTY shell |
| `input` | `sessionId`, `data` | Send keystrokes to PTY |
| `resize` | `sessionId`, `cols`, `rows` | Resize the PTY |
| `kill_session` | `sessionId` | Terminate the PTY process |
| `ping` | — | Heartbeat |

### Server → Client

| Message | Fields | Description |
|---|---|---|
| `connected` | `clientId`, `info` | Welcome message with system info |
| `session_created` | `sessionId`, `shell`, `cwd` | PTY spawned successfully |
| `output` | `sessionId`, `data` | PTY output data |
| `session_exit` | `sessionId`, `exitCode`, `signal` | PTY process exited |
| `session_killed` | `sessionId` | PTY was killed on request |
| `pong` | `ts` | Heartbeat response |
| `error` | `message` | Error notification |

---

## File Structure

```
claude-code-web/
├── server.js              # Node.js backend — Express + WebSocket + PTY
├── package.json           # Dependencies & scripts
├── package-lock.json      # Lockfile
├── public/
│   ├── index.html         # App shell — importmap, layout, meta tags
│   ├── style.css          # Full design system — 6 themes, glassmorphism
│   └── app.js             # Frontend JS — TermApp, TermSession, FilePanel
└── README.md              # This file
```

---

## Configuration

| Environment Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP/WS listen port |
| `HOST` | `0.0.0.0` | Bind address (`127.0.0.1` for local-only) |
| `SHELL` | System shell | Override the shell spawned for sessions |

```bash
# Example: run on port 8080, localhost only
PORT=8080 HOST=127.0.0.1 npm start
```

---

## Security Considerations

> **This server provides full shell access to the host machine.** Deploy responsibly.

- **Local network only** — intended for personal/LAN use, not public internet exposure
- **No authentication** — add HTTP basic auth or a reverse proxy (nginx, Caddy) with TLS for any exposed deployment
- **File API** — exposes the entire filesystem readable by the Node.js process
- **PTY isolation** — each WebSocket client gets its own PTY map; sessions are not shared between clients, but all clients run as the same OS user

For production use, consider wrapping behind:
```nginx
# nginx example with basic auth
location / {
    auth_basic "Claude Code Web";
    auth_basic_user_file /etc/nginx/.htpasswd;
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

---

## Authors

<table>
<tr>
<td align="center" width="50%">

### Simon-Pierre Boucher

[![Email](https://img.shields.io/badge/Email-spbou4%40protonmail.com-6D4AFF?style=for-the-badge&logo=protonmail&logoColor=white)](mailto:spbou4@protonmail.com)
[![Website](https://img.shields.io/badge/Website-www.spboucher.ai-22d3ee?style=for-the-badge&logo=safari&logoColor=white)](https://www.spboucher.ai)
[![GitHub](https://img.shields.io/badge/GitHub-simonpierreboucher02-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/simonpierreboucher02)

Project creator, architect & lead developer.
Built the full-stack vision: real PTY backend, multi-session management, mobile-first terminal UI, and the ultra-modern design system.

</td>
<td align="center" width="50%">

### Claude (Anthropic)

[![Model](https://img.shields.io/badge/Model-Claude%20Sonnet%204.6-7c6ff7?style=for-the-badge&logo=anthropic&logoColor=white)](https://claude.ai)
[![Tool](https://img.shields.io/badge/Tool-Claude%20Code-000000?style=for-the-badge&logo=anthropic&logoColor=white)](https://claude.ai/code)

AI pair-programmer — co-designed the architecture, wrote the full codebase, debugged native module compatibility (node-pty + Node.js v25), resolved the Claude Code nested session environment issue, and designed the complete glassmorphism UI system.

</td>
</tr>
</table>

---

<div align="center">

Built with ❤️ by **Simon-Pierre Boucher** & **Claude**

[![Made with Claude](https://img.shields.io/badge/Made%20with-Claude%20Code-7c6ff7?style=for-the-badge&logo=anthropic&logoColor=white)](https://claude.ai/code)
[![Node.js](https://img.shields.io/badge/Powered%20by-Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)

*"Any terminal, any device, anywhere."*

</div>
