'use strict';

const express  = require('express');
const http     = require('http');
const WebSocket = require('ws');
const pty      = require('node-pty');
const path     = require('path');
const fs       = require('fs');
const os       = require('os');

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// ─── Helpers ────────────────────────────────────────────────────────────────

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function getLocalIP() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

// ─── WebSocket / PTY ────────────────────────────────────────────────────────

wss.on('connection', (ws) => {
  const clientId = genId();
  const ptySessions = new Map(); // sessionId → ptyProcess

  function send(obj) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  console.log(`[+] Client ${clientId} connected`);

  // Welcome
  send({
    type: 'connected',
    clientId,
    info: {
      hostname: os.hostname(),
      username: os.userInfo().username,
      platform: process.platform,
      shell: process.env.SHELL || (process.platform === 'win32' ? 'powershell.exe' : 'bash'),
      home: os.homedir(),
    }
  });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {

      // ── Create session ──────────────────────────────────────────────────
      case 'create_session': {
        const sid   = msg.sessionId || genId();
        const shell = process.env.SHELL || (process.platform === 'win32' ? 'powershell.exe' : 'bash');
        const cwd   = msg.cwd || os.homedir();
        const cols  = Math.max(10, msg.cols || 80);
        const rows  = Math.max(2,  msg.rows || 24);

        try {
          // Build clean env — strip Claude Code session markers so nested
          // invocations of `claude` work without the "nested session" error.
          const cleanEnv = { ...process.env };
          delete cleanEnv.CLAUDECODE;
          delete cleanEnv.CLAUDE_CODE_ENTRYPOINT;
          delete cleanEnv.CLAUDE_SESSION_ID;
          cleanEnv.TERM       = 'xterm-256color';
          cleanEnv.COLORTERM  = 'truecolor';
          cleanEnv.LANG       = process.env.LANG || 'en_US.UTF-8';

          const ptyProc = pty.spawn(shell, [], {
            name: 'xterm-256color',
            cols, rows, cwd,
            env: cleanEnv,
          });

          ptySessions.set(sid, ptyProc);

          ptyProc.onData((data) => send({ type: 'output', sessionId: sid, data }));

          ptyProc.onExit(({ exitCode, signal }) => {
            send({ type: 'session_exit', sessionId: sid, exitCode, signal });
            ptySessions.delete(sid);
          });

          send({ type: 'session_created', sessionId: sid, shell, cwd });
          console.log(`  Session ${sid} (shell: ${shell}, cwd: ${cwd})`);
        } catch (err) {
          send({ type: 'error', message: `Shell spawn failed: ${err.message}` });
        }
        break;
      }

      // ── User input ──────────────────────────────────────────────────────
      case 'input': {
        const proc = ptySessions.get(msg.sessionId);
        if (proc) proc.write(msg.data);
        break;
      }

      // ── Terminal resize ─────────────────────────────────────────────────
      case 'resize': {
        const proc = ptySessions.get(msg.sessionId);
        if (proc) {
          const cols = Math.max(10, msg.cols);
          const rows = Math.max(2,  msg.rows);
          proc.resize(cols, rows);
        }
        break;
      }

      // ── Kill session ────────────────────────────────────────────────────
      case 'kill_session': {
        const proc = ptySessions.get(msg.sessionId);
        if (proc) {
          try { proc.kill(); } catch {}
          ptySessions.delete(msg.sessionId);
          send({ type: 'session_killed', sessionId: msg.sessionId });
        }
        break;
      }

      // ── Ping ────────────────────────────────────────────────────────────
      case 'ping':
        send({ type: 'pong', ts: Date.now() });
        break;
    }
  });

  ws.on('close', () => {
    console.log(`[-] Client ${clientId} disconnected`);
    ptySessions.forEach((proc) => { try { proc.kill(); } catch {} });
    ptySessions.clear();
  });

  ws.on('error', (err) => console.error(`WS error [${clientId}]:`, err.message));
});

// ─── REST API ────────────────────────────────────────────────────────────────

// List directory
app.get('/api/files', (req, res) => {
  let dirPath = req.query.path || os.homedir();
  const showHidden = req.query.hidden === 'true';

  try {
    dirPath = path.resolve(dirPath);
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    const files = entries
      .filter(e => showHidden || !e.name.startsWith('.'))
      .map(e => {
        const fullPath = path.join(dirPath, e.name);
        const isDir = e.isDirectory();
        let size = 0, mtime = null;
        try { const st = fs.statSync(fullPath); size = st.size; mtime = st.mtime.toISOString(); } catch {}
        return {
          name: e.name,
          path: fullPath,
          type: isDir ? 'dir' : 'file',
          ext:  isDir ? null : path.extname(e.name).slice(1).toLowerCase(),
          size,
          mtime,
        };
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    res.json({ path: dirPath, parent: path.dirname(dirPath), files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read file (≤512 KB)
app.get('/api/file', (req, res) => {
  const fp = req.query.path;
  if (!fp) return res.status(400).json({ error: 'Missing path parameter' });
  try {
    const st = fs.statSync(fp);
    if (st.size > 512 * 1024) return res.status(413).json({ error: 'File too large (>512 KB)' });
    const content = fs.readFileSync(fp, 'utf8');
    res.json({ path: fp, content, size: st.size });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// System info
app.get('/api/system', (_req, res) => {
  res.json({
    hostname:    os.hostname(),
    username:    os.userInfo().username,
    platform:    process.platform,
    arch:        os.arch(),
    shell:       process.env.SHELL || 'bash',
    home:        os.homedir(),
    cwd:         process.cwd(),
    uptime:      Math.floor(os.uptime()),
    nodeVersion: process.version,
    memory: {
      total: os.totalmem(),
      free:  os.freemem(),
    }
  });
});

// ─── Start ───────────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT || '3000');
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
  const ip = getLocalIP();
  const pad = (s, n) => s + ' '.repeat(Math.max(0, n - s.length));
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║       ⚡  Claude Code Web Interface               ║');
  console.log('╠══════════════════════════════════════════════════╣');
  console.log(`║  ${pad(`Local:   http://localhost:${PORT}`, 48)}║`);
  console.log(`║  ${pad(`Network: http://${ip}:${PORT}`, 48)}║`);
  console.log('╠══════════════════════════════════════════════════╣');
  console.log('║  Open the URL above on your phone or browser      ║');
  console.log('╚══════════════════════════════════════════════════╝\n');
});
