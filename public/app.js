/**
 * Claude Code Web — Ultra-complete mobile-ready terminal interface
 * ESM module using @xterm/xterm v5 + WebSocket + node-pty backend
 */

import { Terminal }      from '@xterm/xterm';
import { FitAddon }      from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { SearchAddon }   from '@xterm/addon-search';

// ══════════════════════════════════════════════════════════════════════════
// Settings
// ══════════════════════════════════════════════════════════════════════════

const DEFAULTS = {
  theme:           'dark',
  fontSize:        14,
  fontFamily:      "'Fira Code', 'Cascadia Code', monospace",
  cursorStyle:     'block',
  cursorBlink:     true,
  lineHeight:      1.2,
  scrollback:      5000,
  bell:            false,
  quickActions:    true,
  swipe:           true,
  pinchZoom:       true,
  reconnect:       true,
  reconnectDelay:  3000,
  customShortcuts: [],
};

class Settings {
  constructor() {
    this._data = { ...DEFAULTS };
    this._load();
  }

  _load() {
    try {
      const saved = JSON.parse(localStorage.getItem('ccweb-settings') || '{}');
      Object.assign(this._data, saved);
    } catch {}
  }

  save() {
    localStorage.setItem('ccweb-settings', JSON.stringify(this._data));
  }

  get(key) { return this._data[key]; }

  set(key, value) {
    this._data[key] = value;
    this.save();
  }

  reset() {
    this._data = { ...DEFAULTS };
    this.save();
  }

  all() { return { ...this._data }; }
}

// ══════════════════════════════════════════════════════════════════════════
// Terminal colour themes
// ══════════════════════════════════════════════════════════════════════════

const TERM_THEMES = {
  dark: {
    background:  '#080910', foreground: '#e4e6f4',
    cursor:      '#a78bfa', cursorAccent: '#080910',
    selectionBackground: 'rgba(124,111,247,.28)',
    black:'#0d0e18', red:'#f87171',  green:'#4ade80', yellow:'#fbbf24',
    blue:'#818cf8',  magenta:'#c084fc', cyan:'#22d3ee', white:'#cbd5e1',
    brightBlack:'#3d3f6b', brightRed:'#fca5a5', brightGreen:'#86efac',
    brightYellow:'#fde68a', brightBlue:'#a5b4fc', brightMagenta:'#d8b4fe',
    brightCyan:'#67e8f9', brightWhite:'#e4e6f4',
  },
  light: {
    background:  '#1a1b2e', foreground: '#e4e6f4',
    cursor:      '#818cf8', cursorAccent: '#1a1b2e',
    selectionBackground: 'rgba(91,92,246,.3)',
    black:'#232437', red:'#f87171', green:'#4ade80', yellow:'#fbbf24',
    blue:'#818cf8',  magenta:'#c084fc', cyan:'#22d3ee', white:'#cbd5e1',
    brightBlack:'#3d3f6b', brightRed:'#fca5a5', brightGreen:'#86efac',
    brightYellow:'#fde68a', brightBlue:'#a5b4fc', brightMagenta:'#d8b4fe',
    brightCyan:'#67e8f9', brightWhite:'#f1f5f9',
  },
  'tokyo-night': {
    background:  '#1a1b26', foreground: '#c0caf5',
    cursor:      '#c0caf5', cursorAccent: '#1a1b26',
    selectionBackground: 'rgba(122,162,247,.3)',
    black:'#15161e', red:'#f7768e', green:'#9ece6a', yellow:'#e0af68',
    blue:'#7aa2f7', magenta:'#bb9af7', cyan:'#7dcfff', white:'#a9b1d6',
    brightBlack:'#414868', brightRed:'#f7768e', brightGreen:'#9ece6a',
    brightYellow:'#e0af68', brightBlue:'#7aa2f7', brightMagenta:'#bb9af7',
    brightCyan:'#7dcfff', brightWhite:'#c0caf5',
  },
  dracula: {
    background:  '#282a36', foreground: '#f8f8f2',
    cursor:      '#f8f8f2', cursorAccent: '#282a36',
    selectionBackground: 'rgba(189,147,249,.3)',
    black:'#21222c', red:'#ff5555', green:'#50fa7b', yellow:'#f1fa8c',
    blue:'#bd93f9', magenta:'#ff79c6', cyan:'#8be9fd', white:'#f8f8f2',
    brightBlack:'#6272a4', brightRed:'#ff6e6e', brightGreen:'#69ff94',
    brightYellow:'#ffffa5', brightBlue:'#d6acff', brightMagenta:'#ff92df',
    brightCyan:'#a4ffff', brightWhite:'#ffffff',
  },
  monokai: {
    background:  '#272822', foreground: '#f8f8f2',
    cursor:      '#f8f8f2', cursorAccent: '#272822',
    selectionBackground: 'rgba(166,226,46,.3)',
    black:'#272822', red:'#f92672', green:'#a6e22e', yellow:'#f4bf75',
    blue:'#66d9e8', magenta:'#ae81ff', cyan:'#a1efe4', white:'#f8f8f2',
    brightBlack:'#75715e', brightRed:'#f92672', brightGreen:'#a6e22e',
    brightYellow:'#f4bf75', brightBlue:'#66d9e8', brightMagenta:'#ae81ff',
    brightCyan:'#a1efe4', brightWhite:'#f9f8f5',
  },
  nord: {
    background:  '#2e3440', foreground: '#eceff4',
    cursor:      '#eceff4', cursorAccent: '#2e3440',
    selectionBackground: 'rgba(136,192,208,.3)',
    black:'#3b4252', red:'#bf616a', green:'#a3be8c', yellow:'#ebcb8b',
    blue:'#81a1c1', magenta:'#b48ead', cyan:'#88c0d0', white:'#e5e9f0',
    brightBlack:'#4c566a', brightRed:'#bf616a', brightGreen:'#a3be8c',
    brightYellow:'#ebcb8b', brightBlue:'#81a1c1', brightMagenta:'#b48ead',
    brightCyan:'#8fbcbb', brightWhite:'#eceff4',
  },
};

// ══════════════════════════════════════════════════════════════════════════
// WebSocket Manager
// ══════════════════════════════════════════════════════════════════════════

class WSManager {
  constructor(onMessage, onStateChange) {
    this._onMessage     = onMessage;
    this._onStateChange = onStateChange;
    this._ws            = null;
    this._reconnectTimer = null;
    this._dead          = false;
    this._delay         = 3000;
    this.connect();
  }

  get url() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${location.host}`;
  }

  connect() {
    if (this._dead) return;
    this._onStateChange('connecting');
    this._ws = new WebSocket(this.url);

    this._ws.onopen = () => {
      this._onStateChange('connected');
      this._resetReconnect();
    };

    this._ws.onmessage = (e) => {
      try { this._onMessage(JSON.parse(e.data)); } catch {}
    };

    this._ws.onclose = () => {
      this._onStateChange('disconnected');
      this._scheduleReconnect();
    };

    this._ws.onerror = () => {
      this._onStateChange('error');
    };
  }

  send(obj) {
    if (this._ws && this._ws.readyState === WebSocket.OPEN) {
      this._ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  _scheduleReconnect() {
    if (this._dead || this._reconnectTimer) return;
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      this.connect();
    }, this._delay);
  }

  _resetReconnect() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }

  setReconnectDelay(ms) { this._delay = ms; }

  destroy() {
    this._dead = true;
    this._resetReconnect();
    if (this._ws) this._ws.close();
  }
}

// ══════════════════════════════════════════════════════════════════════════
// Terminal Session
// ══════════════════════════════════════════════════════════════════════════

let _sessionCounter = 0;

class TermSession {
  constructor(ws, settings, containerId) {
    this.id        = 'sess-' + (++_sessionCounter);
    this.ws        = ws;
    this.settings  = settings;
    this.alive     = false;
    this.name      = `Terminal ${_sessionCounter}`;
    this._containerId = containerId;

    this._buildTerminal();
  }

  _buildTerminal() {
    const s = this.settings;
    this.fitAddon     = new FitAddon();
    this.linksAddon   = new WebLinksAddon();
    this.searchAddon  = new SearchAddon();

    this.xterm = new Terminal({
      fontFamily:     s.get('fontFamily'),
      fontSize:       s.get('fontSize'),
      lineHeight:     s.get('lineHeight'),
      cursorStyle:    s.get('cursorStyle'),
      cursorBlink:    s.get('cursorBlink'),
      scrollback:     s.get('scrollback'),
      bellStyle:      s.get('bell') ? 'sound' : 'none',
      theme:          TERM_THEMES[s.get('theme')] || TERM_THEMES.dark,
      allowProposedApi: true,
      macOptionIsMeta: true,
      rightClickSelectsWord: true,
    });

    this.xterm.loadAddon(this.fitAddon);
    this.xterm.loadAddon(this.linksAddon);
    this.xterm.loadAddon(this.searchAddon);

    this.xterm.onData((data) => {
      this.ws.send({ type: 'input', sessionId: this.id, data });
    });

    this.xterm.onBinary((data) => {
      this.ws.send({ type: 'input', sessionId: this.id, data });
    });
  }

  mount(container) {
    this.xterm.open(container);
    this.fitAddon.fit();

    this._resizeObserver = new ResizeObserver(() => this._doFit());
    this._resizeObserver.observe(container);

    // Also handle visual viewport (iOS keyboard)
    if (window.visualViewport) {
      this._vpHandler = () => this._doFit();
      window.visualViewport.addEventListener('resize', this._vpHandler);
    }
  }

  _doFit() {
    try {
      this.fitAddon.fit();
      const { cols, rows } = this.xterm;
      this.ws.send({ type: 'resize', sessionId: this.id, cols, rows });
    } catch {}
  }

  start(cwd) {
    const { cols, rows } = this.xterm;
    this.ws.send({
      type: 'create_session',
      sessionId: this.id,
      cols, rows,
      cwd: cwd || null,
    });
  }

  /** Render PTY output into the terminal display */
  write(data) { this.xterm.write(data); }

  /** Send user input to the PTY on the server */
  sendInput(data) {
    this.ws.send({ type: 'input', sessionId: this.id, data });
  }

  focus() { this.xterm.focus(); }

  kill() {
    this.ws.send({ type: 'kill_session', sessionId: this.id });
    this.alive = false;
  }

  updateOptions(opts) {
    this.xterm.options = { ...this.xterm.options, ...opts };
    if (opts.theme) this.xterm.options.theme = opts.theme;
  }

  search(query, opts) {
    if (!query) { this.searchAddon.clearDecorations(); return; }
    this.searchAddon.findNext(query, opts);
  }

  searchPrev(query, opts) { this.searchAddon.findPrevious(query, opts); }
  clearSearch() { this.searchAddon.clearDecorations(); }

  destroy() {
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._vpHandler && window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this._vpHandler);
    }
    try { this.xterm.dispose(); } catch {}
  }
}

// ══════════════════════════════════════════════════════════════════════════
// Toast Notifications
// ══════════════════════════════════════════════════════════════════════════

class Toasts {
  constructor(container) { this._el = container; }

  show(msg, type = 'info', duration = 3000) {
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `
      <span class="toast-icon">${icons[type] || 'ℹ'}</span>
      <span class="toast-msg">${msg}</span>
      <button class="toast-close" title="Close">✕</button>`;

    this._el.appendChild(t);
    t.querySelector('.toast-close').onclick = () => this._remove(t);

    if (duration > 0) setTimeout(() => this._remove(t), duration);
    return t;
  }

  _remove(t) {
    t.style.opacity = '0';
    t.style.transform = 'translateX(20px)';
    t.style.transition = 'opacity .2s, transform .2s';
    setTimeout(() => t.remove(), 220);
  }

  success(msg, dur) { return this.show(msg, 'success', dur); }
  error(msg, dur)   { return this.show(msg, 'error',   dur); }
  info(msg, dur)    { return this.show(msg, 'info',    dur); }
}

// ══════════════════════════════════════════════════════════════════════════
// File Explorer
// ══════════════════════════════════════════════════════════════════════════

class FileExplorer {
  constructor(el, pathLabel, onCd) {
    this._el         = el;
    this._pathLabel  = pathLabel;
    this._onCd       = onCd;
    this._currentPath = null;
    this._showHidden  = false;
  }

  async load(dir) {
    this._el.innerHTML = '<div class="file-loading">Loading…</div>';
    try {
      const params = new URLSearchParams({ path: dir, hidden: this._showHidden });
      const res    = await fetch(`/api/files?${params}`);
      const data   = await res.json();
      if (data.error) throw new Error(data.error);

      this._currentPath = data.path;
      this._pathLabel.textContent  = this._shortPath(data.path);
      this._pathLabel.title        = data.path;

      this._render(data.files, data.parent, data.path);
    } catch (err) {
      this._el.innerHTML = `<div class="file-empty">Error: ${err.message}</div>`;
    }
  }

  _render(files, parent, current) {
    this._el.innerHTML = '';

    // Back / parent item
    if (parent !== current) {
      const back = this._makeItem('📁', '..', 'dir', true);
      back.addEventListener('click', () => this.load(parent));
      this._el.appendChild(back);
    }

    if (!files.length) {
      this._el.innerHTML += '<div class="file-empty">Empty directory</div>';
      return;
    }

    files.forEach(f => {
      const icon = f.type === 'dir' ? '📁' : this._fileIcon(f.ext);
      const item = this._makeItem(icon, f.name, f.type);

      item.addEventListener('click', () => {
        if (f.type === 'dir') {
          this.load(f.path);
        } else {
          this._onCd(f.path, 'file');
        }
      });

      this._el.appendChild(item);
    });
  }

  _makeItem(icon, name, type, isParent = false) {
    const div = document.createElement('div');
    div.className = `file-item ${type === 'dir' ? 'is-dir' : ''}`;
    div.innerHTML = `
      <span class="file-icon">${icon}</span>
      <span class="file-name" title="${name}">${name}</span>`;
    return div;
  }

  _fileIcon(ext) {
    const map = {
      js:'🟨', ts:'🔷', jsx:'⚛', tsx:'⚛', json:'📋', md:'📝',
      py:'🐍', rs:'🦀', go:'🐹', rb:'💎', sh:'🐚', bash:'🐚',
      html:'🌐', css:'🎨', svg:'🖼', png:'🖼', jpg:'🖼', jpeg:'🖼',
      gif:'🖼', pdf:'📄', zip:'📦', tar:'📦', gz:'📦',
      yaml:'⚙', yml:'⚙', toml:'⚙', env:'🔒', lock:'🔒',
    };
    return map[ext] || '📄';
  }

  _shortPath(p) {
    const home = '/Users/' + (p.split('/')[2] || '');
    return p.startsWith(home) ? '~' + p.slice(home.length) : p;
  }

  get currentPath() { return this._currentPath; }

  toggleHidden() {
    this._showHidden = !this._showHidden;
    if (this._currentPath) this.load(this._currentPath);
    return this._showHidden;
  }

  refresh() {
    if (this._currentPath) this.load(this._currentPath);
  }
}

// ══════════════════════════════════════════════════════════════════════════
// App
// ══════════════════════════════════════════════════════════════════════════

class App {
  constructor() {
    this.settings  = new Settings();
    this.sessions  = new Map();   // id → TermSession
    this.activeId  = null;
    this.serverInfo = null;

    this._initDOM();
    this._applyTheme(this.settings.get('theme'));
    this._applyQuickActionsVisibility();

    this.toasts = new Toasts(document.getElementById('toasts'));

    // WebSocket
    this.ws = new WSManager(
      (msg)   => this._handleWS(msg),
      (state) => this._handleConnState(state),
    );
    this.ws.setReconnectDelay(this.settings.get('reconnectDelay'));

    this._bindEvents();
    this._loadSystemInfo();
    this._loadFiles();
    this._bindTouchGestures();
    this._bindPinchZoom();
    this._restoreSidebarState();
  }

  // ── DOM References ─────────────────────────────────────────────────────

  _initDOM() {
    this.$ = (id) => document.getElementById(id);

    this.connBadge    = this.$('conn-badge');
    this.tabsEl       = this.$('tabs');
    this.terminalsEl  = this.$('terminals');
    this.sidebar      = this.$('sidebar');
    this.sidebarOverlay = this.$('sidebar-overlay');
    this.fileTree     = this.$('file-tree');
    this.filePathLabel = this.$('file-path-label');
    this.sessionsList = this.$('sessions-list');
    this.systemInfoEl = this.$('system-info');
    this.qaRows       = this.$('qa-rows');
    this.qaEl         = this.$('quick-actions');
    this.searchBar    = this.$('search-bar');
    this.searchInput  = this.$('search-input');

    // File explorer
    this.explorer = new FileExplorer(
      this.fileTree,
      this.filePathLabel,
      (path, type) => this._onFileClick(path, type),
    );
  }

  // ── Event Binding ──────────────────────────────────────────────────────

  _bindEvents() {
    // Sidebar toggle
    this.$('btn-sidebar').onclick = () => this._toggleSidebar();
    this.sidebarOverlay.onclick   = () => this._closeSidebar();

    // Sidebar tabs
    document.querySelectorAll('.sb-tab').forEach(tab => {
      tab.onclick = () => this._switchSidebarPanel(tab.dataset.panel);
    });

    // New session buttons
    this.$('btn-new-session').onclick    = () => this._newSession();
    this.$('btn-new-session-sb').onclick = () => { this._newSession(); this._closeSidebar(); };
    this.$('btn-new-tab').onclick        = () => this._newSession();

    // Theme toggle
    this.$('btn-theme').onclick = () => {
      const current = this.settings.get('theme');
      const next = current === 'dark' ? 'light' : 'dark';
      this._applyTheme(next);
      this.settings.set('theme', next);
    };

    // Search
    this.$('btn-search-toggle').onclick = () => this._toggleSearch();
    this.$('btn-search-close').onclick  = () => this._toggleSearch(false);
    this.$('btn-search-prev').onclick   = () => this._searchDir('prev');
    this.$('btn-search-next').onclick   = () => this._searchDir('next');
    this.searchInput.addEventListener('input', (e) => this._doSearch(e.target.value));
    this.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._searchDir(e.shiftKey ? 'prev' : 'next');
      if (e.key === 'Escape') this._toggleSearch(false);
    });

    // Fullscreen
    this.$('btn-fullscreen').onclick = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    };

    document.addEventListener('fullscreenchange', () => {
      const btn = this.$('btn-fullscreen');
      if (document.fullscreenElement) {
        btn.title = 'Exit fullscreen';
        btn.querySelector('svg').innerHTML = `
          <polyline points="4 14 10 14 10 20"/>
          <polyline points="20 10 14 10 14 4"/>
          <line x1="10" y1="14" x2="3" y2="21"/>
          <line x1="21" y1="3" x2="14" y2="10"/>`;
      } else {
        btn.title = 'Fullscreen';
        btn.querySelector('svg').innerHTML = `
          <polyline points="15 3 21 3 21 9"/>
          <polyline points="9 21 3 21 3 15"/>
          <line x1="21" y1="3" x2="14" y2="10"/>
          <line x1="3" y1="21" x2="10" y2="14"/>`;
      }
    });

    // Settings
    this.$('btn-settings').onclick        = () => this._openSettings();
    this.$('btn-settings-close').onclick  = () => this._closeSettings();
    this.$('settings-overlay').onclick    = (e) => {
      if (e.target === this.$('settings-overlay')) this._closeSettings();
    };

    // Quick actions toggle
    this.$('qa-toggle').onclick = () => {
      this.qaEl.classList.toggle('collapsed');
    };

    // Quick key buttons — use touchstart on mobile to avoid focus loss
    const qaHandler = (e) => {
      const btn = e.target.closest('[data-ctrl],[data-arrow],[data-special],[data-cmd]');
      if (!btn) return;
      e.preventDefault(); // Prevents focus loss on mobile
      this._handleQaButton(btn);
    };
    this.qaRows.addEventListener('click',      qaHandler);
    this.qaRows.addEventListener('touchstart', qaHandler, { passive: false });

    // File toolbar
    this.$('btn-file-home').onclick    = () => this.explorer.load(this.serverInfo?.home || '~');
    this.$('btn-file-up').onclick      = () => {
      const cur = this.explorer.currentPath;
      if (cur) this.explorer.load(this._parentPath(cur));
    };
    this.$('btn-file-hidden').onclick  = () => {
      const hidden = this.explorer.toggleHidden();
      this.$('btn-file-hidden').style.color = hidden ? 'var(--accent)' : '';
    };
    this.$('btn-file-refresh').onclick = () => this.explorer.refresh();

    // Click/tap on terminal area → focus the active terminal (important on mobile)
    this.terminalsEl.addEventListener('click', () => {
      const s = this.sessions.get(this.activeId);
      if (s) s.focus();
    });
    this.terminalsEl.addEventListener('touchend', (e) => {
      // Only focus if not a scroll gesture
      if (e.changedTouches.length === 1) {
        const s = this.sessions.get(this.activeId);
        if (s) s.focus();
      }
    }, { passive: true });

    // Settings form (live update)
    this._bindSettingsForm();

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this._handleGlobalKey(e));
  }

  _parentPath(p) {
    const parts = p.replace(/\/$/, '').split('/');
    parts.pop();
    return parts.join('/') || '/';
  }

  _bindSettingsForm() {
    const onChange = (id, key, parse) => {
      const el = this.$(id);
      if (!el) return;
      el.addEventListener('change', () => {
        const value = parse ? parse(el) : el.value;
        this.settings.set(key, value);
        this._applySettingToTerminals(key, value);
      });
      if (el.type === 'range') {
        el.addEventListener('input', () => {
          const value = parse ? parse(el) : el.value;
          this.settings.set(key, value);
          this._applySettingToTerminals(key, value);
        });
      }
    };

    const getNum  = (el) => parseFloat(el.value);
    const getInt  = (el) => parseInt(el.value);
    const getBool = (el) => el.checked;

    onChange('set-theme',          'theme',          (el) => { this._applyTheme(el.value); return el.value; });
    onChange('set-font-size',      'fontSize',       getNum);
    onChange('set-font-family',    'fontFamily',     null);
    onChange('set-cursor',         'cursorStyle',    null);
    onChange('set-cursor-blink',   'cursorBlink',    getBool);
    onChange('set-line-height',    'lineHeight',     getNum);
    onChange('set-scrollback',     'scrollback',     getInt);
    onChange('set-bell',           'bell',           getBool);
    onChange('set-quick-actions',  'quickActions',   (el) => { this._applyQuickActionsVisibility(el.checked); return el.checked; });
    onChange('set-reconnect',      'reconnect',      getBool);
    onChange('set-reconnect-delay','reconnectDelay', (el) => { this.ws.setReconnectDelay(parseInt(el.value)); return parseInt(el.value); });

    // Slider labels
    const sliders = [
      ['set-font-size',   'font-size-val',    (v) => `${v}px`],
      ['set-line-height', 'line-height-val',  (v) => v],
    ];
    sliders.forEach(([sliderId, labelId, fmt]) => {
      const slider = this.$(sliderId);
      const label  = this.$(labelId);
      if (!slider || !label) return;
      slider.addEventListener('input', () => { label.textContent = fmt(slider.value); });
    });

    // Add custom shortcut
    this.$('btn-add-shortcut').onclick    = () => this._addCustomShortcut();
    this.$('btn-clear-settings').onclick  = () => {
      if (confirm('Reset all settings to defaults?')) {
        this.settings.reset();
        location.reload();
      }
    };
  }

  _applySettingToTerminals(key, value) {
    const termOpts = {
      fontSize:    () => ({ fontSize: value }),
      fontFamily:  () => ({ fontFamily: value }),
      cursorStyle: () => ({ cursorStyle: value }),
      cursorBlink: () => ({ cursorBlink: value }),
      lineHeight:  () => ({ lineHeight: value }),
      scrollback:  () => ({ scrollback: value }),
      theme:       () => ({ theme: TERM_THEMES[value] || TERM_THEMES.dark }),
    };
    const optsFn = termOpts[key];
    if (!optsFn) return;
    this.sessions.forEach(s => {
      try { s.xterm.options = { ...s.xterm.options, ...optsFn() }; } catch {}
      try { s._doFit(); } catch {}
    });
  }

  _handleGlobalKey(e) {
    // Ctrl+Shift+T — new terminal
    if (e.ctrlKey && e.shiftKey && e.key === 'T') { e.preventDefault(); this._newSession(); }
    // Ctrl+Shift+W — close terminal
    if (e.ctrlKey && e.shiftKey && e.key === 'W') { e.preventDefault(); if (this.activeId) this._closeSession(this.activeId); }
    // Ctrl+Shift+F — search
    if (e.ctrlKey && e.shiftKey && e.key === 'F') { e.preventDefault(); this._toggleSearch(); }
    // Escape in search
    if (e.key === 'Escape' && !this.searchBar.classList.contains('hidden')) {
      this._toggleSearch(false);
    }
  }

  // ── WebSocket Message Handler ──────────────────────────────────────────

  _handleWS(msg) {
    switch (msg.type) {

      case 'connected':
        this.serverInfo = msg.info;
        this._newSession();
        break;

      case 'session_created': {
        const s = this.sessions.get(msg.sessionId);
        if (s) { s.alive = true; this._updateSessionUI(msg.sessionId); }
        break;
      }

      case 'output': {
        const s = this.sessions.get(msg.sessionId);
        if (s) s.write(msg.data);
        break;
      }

      case 'session_exit': {
        const s = this.sessions.get(msg.sessionId);
        if (s) {
          s.alive = false;
          s.xterm.writeln('\r\n\x1b[90m[Session exited]\x1b[0m');
          this._updateSessionUI(msg.sessionId);
        }
        break;
      }

      case 'session_killed': {
        const s = this.sessions.get(msg.sessionId);
        if (s) s.alive = false;
        break;
      }

      case 'error':
        this.toasts.error(msg.message);
        break;

      case 'pong':
        break;
    }
  }

  _handleConnState(state) {
    const badge = this.connBadge;
    const map = {
      connecting:   ['badge-warn', 'Connecting…'],
      connected:    ['badge-ok',   'Connected'],
      disconnected: ['badge-err',  'Disconnected'],
      error:        ['badge-err',  'Error'],
    };
    const [cls, label] = map[state] || ['badge-warn', state];
    badge.className = `badge ${cls}`;
    badge.querySelector('.badge-label').textContent = label;

    if (state === 'disconnected' && this.settings.get('reconnect')) {
      this.toasts.info('Reconnecting…', 2000);
    }
    if (state === 'connected' && this.sessions.size === 0) {
      // sessions will be created on 'connected' msg
    }
  }

  // ── Session Management ─────────────────────────────────────────────────

  _newSession(cwd) {
    const container = document.createElement('div');
    container.className = 'terminal-wrapper';
    this.terminalsEl.appendChild(container);

    const session = new TermSession(this.ws, this.settings, container.id);
    container.id = 'tw-' + session.id;
    this.sessions.set(session.id, session);

    session.mount(container);
    session.start(cwd || this.serverInfo?.home || null);

    this._addTab(session);
    this._activateSession(session.id);
    this._updateSessionsSidebar();

    return session;
  }

  _activateSession(id) {
    this.activeId = id;

    // Tabs
    document.querySelectorAll('.tab').forEach(t => {
      t.classList.toggle('active', t.dataset.sessionId === id);
    });

    // Wrappers
    document.querySelectorAll('.terminal-wrapper').forEach(w => {
      w.classList.toggle('active', w.id === 'tw-' + id);
    });

    const session = this.sessions.get(id);
    if (session) {
      setTimeout(() => { session._doFit(); session.focus(); }, 50);
    }

    this._updateSessionsSidebar();
    this._updateStatusBar();
  }

  _updateStatusBar() {
    const count = this.sessions.size;
    const sb    = this.serverInfo;

    const shellEl = document.getElementById('sb-shell-val');
    const cwdEl   = document.getElementById('sb-cwd-val');
    const sessEl  = document.getElementById('sb-sess-val');

    if (shellEl && sb) shellEl.textContent = sb.shell.split('/').pop() || sb.shell;
    if (cwdEl   && sb) {
      const home = sb.home || '';
      const cwd  = sb.home || '~';
      cwdEl.textContent = cwd.startsWith(home) ? '~' + cwd.slice(home.length) : cwd;
    }
    if (sessEl) sessEl.textContent = `${count} session${count !== 1 ? 's' : ''}`;
  }

  _closeSession(id) {
    const session = this.sessions.get(id);
    if (!session) return;

    session.kill();
    session.destroy();
    this.sessions.delete(id);

    // Remove tab
    const tab = document.querySelector(`.tab[data-session-id="${id}"]`);
    if (tab) tab.remove();

    // Remove terminal wrapper
    const wrapper = document.getElementById('tw-' + id);
    if (wrapper) wrapper.remove();

    // Activate another session if needed
    if (this.activeId === id) {
      const remaining = [...this.sessions.keys()];
      if (remaining.length) {
        this._activateSession(remaining[remaining.length - 1]);
      } else {
        this.activeId = null;
        this._newSession();
      }
    }

    this._updateSessionsSidebar();
  }

  _addTab(session) {
    const tab = document.createElement('div');
    tab.className = 'tab';
    tab.dataset.sessionId = session.id;
    tab.innerHTML = `
      <span class="tab-status" id="ts-${session.id}"></span>
      <span class="tab-icon">⌨</span>
      <span class="tab-title" id="tt-${session.id}">${session.name}</span>
      <button class="tab-close" title="Close">✕</button>`;

    tab.addEventListener('click', (e) => {
      if (!e.target.classList.contains('tab-close')) {
        this._activateSession(session.id);
      }
    });

    tab.querySelector('.tab-close').addEventListener('click', (e) => {
      e.stopPropagation();
      this._closeSession(session.id);
    });

    // Double-click to rename
    tab.querySelector('.tab-title').addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this._renameSession(session);
    });

    this.tabsEl.appendChild(tab);
  }

  _renameSession(session) {
    const name = prompt('Rename session:', session.name);
    if (name && name.trim()) {
      session.name = name.trim();
      const el = document.getElementById('tt-' + session.id);
      if (el) el.textContent = session.name;
      this._updateSessionsSidebar();
    }
  }

  _updateSessionUI(id) {
    const session = this.sessions.get(id);
    if (!session) return;

    const statusTab = document.getElementById('ts-' + id);
    if (statusTab) statusTab.classList.toggle('dead', !session.alive);
    this._updateSessionsSidebar();
  }

  _updateSessionsSidebar() {
    const list = this.sessionsList;
    list.innerHTML = '';
    this.sessions.forEach((s, id) => {
      const item = document.createElement('div');
      item.className = `session-item ${id === this.activeId ? 'active' : ''}`;
      item.innerHTML = `
        <span class="session-dot ${s.alive ? '' : 'dead'}"></span>
        <div class="session-info">
          <div class="session-name">${s.name}</div>
          <div class="session-meta">${s.alive ? 'Running' : 'Exited'}</div>
        </div>
        <button class="session-kill" title="Kill session">✕</button>`;

      item.addEventListener('click', (e) => {
        if (!e.target.classList.contains('session-kill')) {
          this._activateSession(id);
          this._closeSidebar();
        }
      });

      item.querySelector('.session-kill').addEventListener('click', (e) => {
        e.stopPropagation();
        this._closeSession(id);
      });

      list.appendChild(item);
    });
  }

  // ── Quick Actions ──────────────────────────────────────────────────────

  _handleQaButton(btn) {
    const session = this.sessions.get(this.activeId);
    if (!session) return;

    let data = '';

    if (btn.dataset.ctrl) {
      // Convert letter to control character code (e.g. 'c' → Ctrl+C = \x03)
      data = String.fromCharCode(btn.dataset.ctrl.charCodeAt(0) - 96);
    } else if (btn.dataset.arrow) {
      const arrows = { up:'\x1b[A', down:'\x1b[B', right:'\x1b[C', left:'\x1b[D' };
      data = arrows[btn.dataset.arrow] || '';
    } else if (btn.dataset.special) {
      const specials = {
        tab: '\t', escape: '\x1b',
        home: '\x1b[H', end: '\x1b[F',
        pageup: '\x1b[5~', pagedown: '\x1b[6~',
      };
      data = specials[btn.dataset.special] || '';
    } else if (btn.dataset.cmd) {
      data = btn.dataset.cmd.replace(/\\n/g, '\n');
    }

    if (data) {
      // Send input directly to the PTY (NOT to the local display)
      session.sendInput(data);
    }
    session.focus();
  }

  // ── Sidebar ────────────────────────────────────────────────────────────

  _toggleSidebar() {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      const open = this.sidebar.classList.toggle('open');
      this.sidebarOverlay.classList.toggle('visible', open);
    } else {
      this.sidebar.classList.toggle('collapsed');
    }
    this._saveSidebarState();
    // Refit terminals after animation
    setTimeout(() => this.sessions.forEach(s => s._doFit()), 280);
  }

  _closeSidebar() {
    this.sidebar.classList.remove('open');
    this.sidebarOverlay.classList.remove('visible');
  }

  _switchSidebarPanel(name) {
    document.querySelectorAll('.sb-tab').forEach(t => t.classList.toggle('active', t.dataset.panel === name));
    document.querySelectorAll('.sb-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${name}`));
    if (name === 'info') this._loadSystemInfo();
  }

  _saveSidebarState() {
    localStorage.setItem('ccweb-sidebar', this.sidebar.classList.contains('collapsed') ? 'collapsed' : 'open');
  }

  _restoreSidebarState() {
    if (window.innerWidth > 768) {
      const state = localStorage.getItem('ccweb-sidebar');
      if (state === 'collapsed') this.sidebar.classList.add('collapsed');
    }
  }

  // ── Search ─────────────────────────────────────────────────────────────

  _toggleSearch(forceOpen) {
    const open = forceOpen !== undefined ? forceOpen : this.searchBar.classList.contains('hidden');
    this.searchBar.classList.toggle('hidden', !open);
    if (open) {
      this.searchInput.focus();
      this.searchInput.select();
    } else {
      const s = this.sessions.get(this.activeId);
      if (s) { s.clearSearch(); s.focus(); }
      this.$('search-count').textContent = '—';
    }
    setTimeout(() => this.sessions.forEach(s => s._doFit()), 50);
  }

  _doSearch(query) {
    const s = this.sessions.get(this.activeId);
    if (!s) return;
    if (!query) { s.clearSearch(); this.$('search-count').textContent = '—'; return; }
    s.search(query, { incremental: true });
  }

  _searchDir(dir) {
    const s = this.sessions.get(this.activeId);
    if (!s) return;
    const q = this.searchInput.value;
    if (!q) return;
    dir === 'next' ? s.search(q) : s.searchPrev(q);
  }

  // ── Theme ──────────────────────────────────────────────────────────────

  _applyTheme(name) {
    document.documentElement.dataset.theme = name;

    // Toggle sun/moon icon
    const isDark = name !== 'light';
    this.$('icon-moon').style.display = isDark ? '' : 'none';
    this.$('icon-sun').style.display  = isDark ? 'none' : '';

    // Update all terminals
    const termTheme = TERM_THEMES[name] || TERM_THEMES.dark;
    this.sessions.forEach(s => {
      try { s.xterm.options.theme = termTheme; } catch {}
    });

    // Sync settings dropdown
    const sel = this.$('set-theme');
    if (sel) sel.value = name;
  }

  // ── Quick Actions Visibility ───────────────────────────────────────────

  _applyQuickActionsVisibility(show) {
    const val = show !== undefined ? show : this.settings.get('quickActions');
    this.qaEl.style.display = val ? '' : 'none';
    setTimeout(() => this.sessions.forEach(s => s._doFit()), 50);
  }

  // ── File Explorer ──────────────────────────────────────────────────────

  _loadFiles() {
    const home = this.serverInfo?.home || localStorage.getItem('ccweb-lastdir') || '~';
    this.explorer.load(home);
  }

  _onFileClick(path, type) {
    const session = this.sessions.get(this.activeId);
    if (!session) return;

    if (type === 'file') {
      session.sendInput(`cat "${path}"\n`);
    } else {
      session.sendInput(`cd "${path}"\n`);
    }
    session.focus();
    this._closeSidebar();
    localStorage.setItem('ccweb-lastdir', path);
  }

  // ── System Info ────────────────────────────────────────────────────────

  async _loadSystemInfo() {
    try {
      const res  = await fetch('/api/system');
      const info = await res.json();
      const rows = [
        ['Host',     info.hostname],
        ['User',     info.username],
        ['Platform', `${info.platform} (${info.arch})`],
        ['Shell',    info.shell],
        ['Node',     info.nodeVersion],
        ['Uptime',   this._formatUptime(info.uptime)],
        ['RAM',      `${this._fmtBytes(info.memory.free)} free / ${this._fmtBytes(info.memory.total)}`],
      ];
      this.systemInfoEl.innerHTML = `
        <table>${rows.map(([k,v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`;
    } catch {
      this.systemInfoEl.textContent = 'Unavailable';
    }
  }

  _formatUptime(s) {
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return [d && `${d}d`, h && `${h}h`, `${m}m`].filter(Boolean).join(' ') || '< 1m';
  }

  _fmtBytes(b) {
    const gb = b / 1024 / 1024 / 1024;
    return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(b/1024/1024).toFixed(0)} MB`;
  }

  // ── Settings Panel ─────────────────────────────────────────────────────

  _openSettings() {
    const s = this.settings.all();
    const setVal = (id, val) => { const el = this.$(id); if (el) { if (el.type==='checkbox') el.checked=val; else el.value=val; } };

    setVal('set-theme',          s.theme);
    setVal('set-font-size',      s.fontSize);
    setVal('set-font-family',    s.fontFamily);
    setVal('set-cursor',         s.cursorStyle);
    setVal('set-cursor-blink',   s.cursorBlink);
    setVal('set-line-height',    s.lineHeight);
    setVal('set-scrollback',     s.scrollback);
    setVal('set-bell',           s.bell);
    setVal('set-quick-actions',  s.quickActions);
    setVal('set-swipe',          s.swipe);
    setVal('set-pinch-zoom',     s.pinchZoom);
    setVal('set-reconnect',      s.reconnect);
    setVal('set-reconnect-delay',s.reconnectDelay);

    this.$('font-size-val').textContent  = `${s.fontSize}px`;
    this.$('line-height-val').textContent = s.lineHeight;

    this._renderCustomShortcuts();
    this.$('settings-overlay').classList.remove('hidden');
  }

  _closeSettings() {
    this.$('settings-overlay').classList.add('hidden');
    const s = this.sessions.get(this.activeId);
    if (s) s.focus();
  }

  _renderCustomShortcuts() {
    const shortcuts = this.settings.get('customShortcuts') || [];
    const el = this.$('custom-shortcuts');
    el.innerHTML = '';
    shortcuts.forEach((sc, i) => {
      const row = document.createElement('div');
      row.className = 'shortcut-item';
      row.innerHTML = `
        <input type="text" placeholder="Label" value="${sc.label || ''}" data-idx="${i}" data-field="label">
        <input type="text" placeholder="Command" value="${sc.cmd || ''}"   data-idx="${i}" data-field="cmd">
        <button data-idx="${i}" title="Remove">✕</button>`;

      row.querySelectorAll('input').forEach(inp => {
        inp.addEventListener('change', () => {
          const scs = this.settings.get('customShortcuts');
          scs[parseInt(inp.dataset.idx)][inp.dataset.field] = inp.value;
          this.settings.set('customShortcuts', scs);
          this._rebuildCustomShortcutsRow();
        });
      });

      row.querySelector('button').addEventListener('click', (e) => {
        const scs = this.settings.get('customShortcuts');
        scs.splice(parseInt(e.target.dataset.idx), 1);
        this.settings.set('customShortcuts', scs);
        this._renderCustomShortcuts();
        this._rebuildCustomShortcutsRow();
      });

      el.appendChild(row);
    });
  }

  _addCustomShortcut() {
    const scs = this.settings.get('customShortcuts') || [];
    scs.push({ label: 'New', cmd: '' });
    this.settings.set('customShortcuts', scs);
    this._renderCustomShortcuts();
    this._rebuildCustomShortcutsRow();
  }

  _rebuildCustomShortcutsRow() {
    // Remove old custom row
    document.querySelectorAll('.qa-custom').forEach(r => r.remove());

    const shortcuts = this.settings.get('customShortcuts') || [];
    if (!shortcuts.length) return;

    const row = document.createElement('div');
    row.className = 'qa-row qa-custom';
    shortcuts.forEach(sc => {
      if (!sc.label) return;
      const btn = document.createElement('button');
      btn.className = 'qk qk-cmd';
      btn.textContent = sc.label;
      btn.dataset.cmd = sc.cmd;
      row.appendChild(btn);
    });
    this.qaRows.appendChild(row);
  }

  // ── Touch Gestures ─────────────────────────────────────────────────────

  _bindTouchGestures() {
    if (!this.settings.get('swipe')) return;

    let startX = 0, startY = 0;
    const threshold = 60;

    document.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (!this.settings.get('swipe')) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;

      if (Math.abs(dx) < threshold || Math.abs(dy) > Math.abs(dx) * 1.5) return;

      // Swipe right (from left edge) → open sidebar
      if (dx > threshold && startX < 40) {
        this.sidebar.classList.add('open');
        this.sidebarOverlay.classList.add('visible');
      }

      // Swipe left on sidebar → close it
      if (dx < -threshold && this.sidebar.classList.contains('open')) {
        this._closeSidebar();
      }
    }, { passive: true });
  }

  // ── Pinch Zoom ────────────────────────────────────────────────────────

  _bindPinchZoom() {
    if (!this.settings.get('pinchZoom')) return;

    let initialDist = 0;
    let initialSize = this.settings.get('fontSize');

    const dist = (t) => Math.hypot(
      t[0].clientX - t[1].clientX,
      t[0].clientY - t[1].clientY,
    );

    this.terminalsEl.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        initialDist = dist(e.touches);
        initialSize = this.settings.get('fontSize');
      }
    }, { passive: true });

    this.terminalsEl.addEventListener('touchmove', (e) => {
      if (!this.settings.get('pinchZoom')) return;
      if (e.touches.length !== 2) return;
      const ratio   = dist(e.touches) / initialDist;
      const newSize = Math.round(Math.min(28, Math.max(8, initialSize * ratio)));
      if (newSize !== this.settings.get('fontSize')) {
        this.settings.set('fontSize', newSize);
        this._applySettingToTerminals('fontSize', newSize);
        // Sync slider
        const slider = this.$('set-font-size');
        if (slider) slider.value = newSize;
        this.$('font-size-val').textContent = `${newSize}px`;
      }
    }, { passive: true });
  }
}

// ══════════════════════════════════════════════════════════════════════════
// Bootstrap
// ══════════════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  window._app = new App();
});
