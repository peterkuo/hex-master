'use strict';

(() => {
  const CFG = typeof HexConfig !== 'undefined' ? HexConfig : {
    id: 'hex', publicUrl: 'https://peterkuo.github.io/hex/', shortUrlLabel: 'peterkuo.github.io/hex',
    downloadPrefix: 'hex', levels: [1, 2, 3, 4, 5, 6], defaultLevel: 3, defaultSize: 11, sizes: [7, 9, 11], isMaster: false
  };
  const Eng = HexEngine;
  const AI = HexAI;
  const Classics = HexClassics;
  const PvP = typeof BoardPvP !== 'undefined' ? BoardPvP : {
    defaultRules: () => ({ undo: 'consent', assist: 'off', assistCap: 3 }),
    normalizeRules: r => r || { undo: 'consent', assist: 'off', assistCap: 3 },
    canUseAssist: () => false,
    generateRoomCode: () => '0000',
    sanitizeRoomCode: s => String(s || '').replace(/[^0-9]/g, '').slice(0, 6),
    openSession: () => ({ send: () => false, broadcastSpectators: () => {}, sendToSpectator: () => false, close: () => {}, isConnected: () => false })
  };

  const STORAGE_SCHEMA_VERSION = 1;
  const STORAGE_PREFIX = CFG.id + '.';
  const LANG_KEY = STORAGE_PREFIX + 'language';
  const SOUND_KEY = STORAGE_PREFIX + 'sound';
  const THEME_KEY = STORAGE_PREFIX + 'theme';
  const BG_THEME_KEY = STORAGE_PREFIX + 'bgTheme';
  const BG_CUSTOM_KEY = STORAGE_PREFIX + 'bgCustom';
  const STATE_KEY = STORAGE_PREFIX + 'state';

  const $ = id => document.getElementById(id);

  // DOM refs
  const boardSvg = $('boardSvg');
  const evalBar = $('evalBar');
  const evalBarFill = $('evalBarFill');
  const levelSelect = $('levelSelect');
  const languageSelect = $('language');
  const modeBadge = $('modeBadge');
  const statusText = $('statusText');
  const statusMeta = $('statusMeta');
  const moveLog = $('moveLog');
  const pieSwapBtn = $('pieSwapBtn');
  const statusShareBtn = $('statusShareBtn');
  const resumeAiBtn = $('resumeAiBtn');
  const backToStudyBtn = $('backToStudyBtn');
  const playBar = $('playBar');
  const setupBar = $('setupBar');
  const studyBar = $('studyBar');
  const undoBtn = $('undoBtn');
  const redoBtn = $('redoBtn');
  const swapBtn = $('swapBtn');
  const evalBtn = $('evalBtn');
  const evalSpeedSelect = $('evalSpeedSelect');
  const newGameQuickBtn = $('newGameQuickBtn');
  const menuBtn = $('menuBtn');
  const quickShareBtn = $('quickShareBtn');
  const helpBtn = $('help');
  const pvpRoomBadge = $('pvpRoomBadge');
  const pvpExitSpecBtn = $('pvpExitSpecBtn');
  const pvpRulesBtn = $('pvpRulesBtn');
  const pvpRulesSummary = $('pvpRulesSummary');
  const pvpConsentBanner = $('pvpConsentBanner');
  const pvpConsentText = $('pvpConsentText');
  const pvpAcceptBtn = $('pvpAcceptBtn');
  const pvpDeclineBtn = $('pvpDeclineBtn');
  const pvpOppAssistBar = $('pvpOppAssistBar');
  const pvpDrawResignBar = $('pvpDrawResignBar');
  const appToast = $('appToast');
  const errorBanner = $('errorBanner');
  const statusBar = document.querySelector('.status-bar');

  // App state
  let langPref = 'auto';
  let currentLang = 'en';
  let soundEnabled = true;
  let theme = 'paper';
  let bgTheme = 'warm';
  let bgCustom = '#f4f1e8';
  let evalBeforeGuess = false;

  const BG_PRESETS = {
    warm: { bg: '#f4f1e8', surface: '#fbf9f3', surfaceAlt: '#ece7da', ink: '#2c2a26', muted: '#5b564d', line: '#d7d0c0', accent: '#38574a', accentInk: '#ffffff', danger: '#a83c32', dark: false },
    parchment: { bg: '#dfd9cb', surface: '#e8e2d5', surfaceAlt: '#d5cebe', ink: '#27231e', muted: '#524b41', line: '#c4bba8', accent: '#355245', accentInk: '#ffffff', danger: '#a02e26', dark: false },
    sage: { bg: '#d3dfd4', surface: '#dfe9e0', surfaceAlt: '#c8d6c9', ink: '#1e2820', muted: '#465448', line: '#b4c6b6', accent: '#2c5540', accentInk: '#ffffff', danger: '#9e2e26', dark: false },
    slate: { bg: '#d4dce3', surface: '#e0e7ed', surfaceAlt: '#c8d2dc', ink: '#1d252d', muted: '#47535f', line: '#b2beca', accent: '#2b4f6e', accentInk: '#ffffff', danger: '#9e2e26', dark: false },
    walnut: { bg: '#231f1b', surface: '#2e2923', surfaceAlt: '#3a332b', ink: '#f3ece0', muted: '#c2b6a3', line: '#4d443a', accent: '#7da68d', accentInk: '#141c17', danger: '#c95046', dark: true },
    charcoal: { bg: '#161918', surface: '#202523', surfaceAlt: '#2a312e', ink: '#eef1ed', muted: '#b1bbb5', line: '#3b4440', accent: '#7bb396', accentInk: '#111814', danger: '#c95046', dark: true }
  };
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function relLum([r, g, b]) {
    const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function deriveCustomPalette(hex) {
    const rgb = hexToRgb(hex) || [244, 241, 232];
    const dark = relLum(rgb) < 0.32;
    const sh = d => rgbToHex(rgb[0] + d, rgb[1] + d, rgb[2] + d);
    return {
      bg: rgbToHex(...rgb),
      surface: sh(dark ? 14 : 11),
      surfaceAlt: sh(dark ? 26 : -14),
      ink: dark ? '#f2f0eb' : '#1f1d1a',
      muted: dark ? '#c2beb5' : '#4a4640',
      line: sh(dark ? 44 : -32),
      accent: dark ? '#7cb396' : '#2f5242',
      accentInk: dark ? '#101814' : '#ffffff',
      danger: dark ? '#c95046' : '#a83c32',
      dark
    };
  }
  function applyBgTheme(key, customHex) {
    const p = key === 'custom' ? deriveCustomPalette(customHex) : (BG_PRESETS[key] || BG_PRESETS.warm);
    const rs = document.documentElement.style;
    rs.setProperty('--bg', p.bg);
    rs.setProperty('--surface', p.surface);
    rs.setProperty('--surface-alt', p.surfaceAlt);
    rs.setProperty('--ink', p.ink);
    rs.setProperty('--muted', p.muted);
    rs.setProperty('--border', p.line);
    rs.setProperty('--line', p.line);
    rs.setProperty('--accent', p.accent);
    rs.setProperty('--accent-ink', p.accentInk);
    rs.setProperty('--danger', p.danger);
    document.body.dataset.bgDark = p.dark ? '1' : '0';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', p.bg);
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.setAttribute('aria-checked', sw.dataset.bgTheme === key ? 'true' : 'false');
    }
    const picker = $('bgColorPicker');
    if (picker) picker.value = key === 'custom' && /^#[0-9a-f]{6}$/i.test(customHex || '') ? customHex : p.bg;
  }
  let mode = 'ai'; // 'ai' | 'local' | 'online' | 'spectate' | 'study' | 'setup'
  let aiLevel = CFG.defaultLevel || 3;
  let humanSide = Eng.RED;
  let state = Eng.createState({ size: CFG.defaultSize || 11, pieRule: true });
  let viewPly = null; // null = live, integer = reviewing history ply
  let showEval = false;
  let evalSpeed = 'deep';
  let evalCache = [];
  let aiThinking = false;
  let aiTimer = null;
  let aiSignal = null;
  let evalSignal = null;
  let evalSeq = 0;
  let reviewPaused = false;
  let localAssist = 'off';

  // Setup mode state
  let setupState = null;
  let setupTool = Eng.RED; // RED | BLUE | EMPTY

  // Study mode state
  let studyItem = null;
  let studyStates = [];
  let studyIdx = 0;
  let studyPlaying = false;
  let studyPlayTimer = null;
  let studyGuess = false;
  let studyCat = 'all';
  let studyReturnSnapshot = null;

  // Online P2P state
  let pvpSession = null;
  let pvpRole = null; // 'host' | 'guest' | 'spectator'
  let pvpMySide = Eng.RED;
  let pvpRoomCode = '';
  let pvpConnected = false;
  let pvpRules = PvP.defaultRules();
  let pvpPendingConsent = null;
  let pvpSpectators = 0;

  // Audio synthesis (calm wooden click)
  let audioCtx = null;
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => {
    if (!audioCtx || audioCtx.state === 'closed') return;
    audioCtx.close().catch(() => {});
    audioCtx = null;
  });
  function playStoneSound() {
    if (!soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.055);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {}
  }

  function t(key) {
    const dict = messages[currentLang] || messages.en;
    return dict[key] || (messages.en && messages.en[key]) || '';
  }

  function localizedField(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[currentLang] || obj.en || obj['zh-TW'] || Object.values(obj)[0] || '';
  }

  function isNnReady() {
    return typeof HexHexNN !== 'undefined' && typeof HexHexNN.isReady === 'function' && HexHexNN.isReady();
  }

  function engineTagFor(cur) {
    const showEngine = (mode === 'ai' && aiLevel === 6) || showEval;
    if (!showEngine) return '';
    if (cur.size === 11) {
      if (isNnReady()) return 'CNN';
      return window.__HEXHEX_NN_STATE === 'error' ? 'MCTS' : 'CNN…';
    }
    return 'MCTS';
  }

  let toastTimer = null;
  let toastHideTimer = null;
  function showToast(msg, anchorEl) {
    if (!appToast) return;
    appToast.textContent = msg;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    try {
      if (anchorEl && anchorEl.getBoundingClientRect) {
        const rect = anchorEl.getBoundingClientRect();
        appToast.style.top = Math.max(10, Math.min(window.innerHeight - 52, rect.bottom + 8)) + 'px';
        appToast.style.right = Math.max(10, Math.min(window.innerWidth - 140, window.innerWidth - rect.right)) + 'px';
      } else {
        appToast.style.top = '14px';
        appToast.style.right = '14px';
      }
      if (typeof appToast.showPopover === 'function') {
        if (!appToast.matches(':popover-open')) appToast.showPopover();
      } else {
        appToast.style.display = 'block';
      }
      void appToast.offsetWidth;
      appToast.classList.add('is-visible');
    } catch {}
    toastTimer = setTimeout(() => {
      appToast.classList.remove('is-visible');
    }, 1560);
    toastHideTimer = setTimeout(() => {
      try {
        if (typeof appToast.hidePopover === 'function' && appToast.matches(':popover-open')) appToast.hidePopover();
        else appToast.style.display = 'none';
      } catch {}
    }, 1820);
  }

  let errorShown = false;
  function showErrorFallback(errLike) {
    if (!errorBanner || errorShown) return;
    const msg = String(errLike && (errLike.message || errLike.reason || errLike) || '');
    if (/ResizeObserver loop/i.test(msg)) return;
    errorShown = true;
    errorBanner.hidden = false;
  }

  function resetSettingsAndReload() {
    try { localStorage.removeItem(LANG_KEY); } catch {}
    try { localStorage.removeItem(SOUND_KEY); } catch {}
    try { localStorage.removeItem(THEME_KEY); } catch {}
    try { localStorage.removeItem(BG_THEME_KEY); } catch {}
    try { localStorage.removeItem(BG_CUSTOM_KEY); } catch {}
    try { localStorage.removeItem(STATE_KEY); } catch {}
    try { history.go(0); } catch {}
  }

  window.addEventListener('error', ev => {
    if (ev && ev.message) showErrorFallback(ev.message);
  });
  window.addEventListener('unhandledrejection', ev => {
    if (ev && ev.reason) showErrorFallback(ev.reason);
  });

  function effectiveHumanSide() {
    // Role swap flips seats when state.swapped is true
    return state.swapped ? Eng.opponent(humanSide) : humanSide;
  }

  function effectivePvpSide() {
    return state.swapped ? Eng.opponent(pvpMySide) : pvpMySide;
  }

  function activeBoardState() {
    if (mode === 'setup' && setupState) return setupState;
    if (mode === 'study' && studyStates.length > 0) return studyStates[studyIdx] || studyStates[0];
    if (viewPly !== null && viewPly >= 0 && viewPly < state.moves.length) {
      return stateAtPly(state, viewPly);
    }
    return state;
  }

  function stateAtPly(st, ply) {
    const base = Eng.createState({ size: st.size, pieRule: st.pieRule });
    if (st.fromSetup) {
      // Reconstruct by undoing from clone
      const c = Eng.cloneState(st);
      while (c.moves.length > ply) Eng.undoMove(c);
      return c;
    }
    for (let i = 0; i < ply && i < st.moves.length; i++) {
      const m = st.moves[i];
      Eng.applyMove(base, m.swap ? { swap: true } : { idx: m.idx });
    }
    return base;
  }

  function canUseEval() {
    if (mode === 'setup' || mode === 'spectate') return false;
    if (mode === 'local') {
      if (localAssist === 'off') return false;
      if (localAssist === 'both') return true;
      const cur = activeBoardState();
      return (localAssist === 'red' && cur.turn === Eng.RED) || (localAssist === 'blue' && cur.turn === Eng.BLUE);
    }
    if (mode === 'online') {
      return PvP.canUseAssist(pvpRules, effectivePvpSide());
    }
    return true;
  }

  function cancelAiJob() {
    clearTimeout(aiTimer);
    aiTimer = null;
    if (aiSignal) { aiSignal.aborted = true; aiSignal = null; }
    aiThinking = false;
  }

  function cancelEvalJob() {
    if (evalSignal) { evalSignal.aborted = true; evalSignal = null; }
    evalSeq++;
  }

  function computeEvalIfNeeded() {
    cancelEvalJob();
    const cur = activeBoardState();
    if (!showEval || cur.over || aiThinking || mode === 'setup' || !canUseEval()) {
      evalCache = [];
      return;
    }
    const oppLevel = mode === 'ai' ? aiLevel : 6;
    let opts = { profile: evalSpeed, opponentLevel: oppLevel };
    if (mode === 'online' && typeof PvP.assistCapToEvalOptions === 'function') {
      const capOpts = PvP.assistCapToEvalOptions(pvpRules.assistCap);
      if (capOpts && capOpts.profile) opts = { ...opts, profile: capOpts.profile };
    }
    if (typeof AI.evaluateMovesAsync === 'function') {
      const sig = { aborted: false };
      evalSignal = sig;
      const seq = ++evalSeq;
      const snap = Eng.cloneState(cur);
      AI.evaluateMovesAsync(snap, 6, { ...opts, signal: sig }).then(list => {
        if (sig.aborted || seq !== evalSeq || !showEval || !canUseEval() || !list) return;
        evalCache = list;
        renderBoard();
        renderStatus();
      }).catch(() => {});
    } else {
      evalCache = AI.evaluateMoves(cur, 6, opts);
    }
  }

  function saveLocalState() {
    try {
      localStorage.setItem(LANG_KEY, langPref);
      localStorage.setItem(SOUND_KEY, soundEnabled ? '1' : '0');
      localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(BG_THEME_KEY, bgTheme);
      localStorage.setItem(BG_CUSTOM_KEY, bgCustom);
      if (mode === 'ai' || mode === 'local') {
        localStorage.setItem(STATE_KEY, JSON.stringify({
          schemaVersion: STORAGE_SCHEMA_VERSION,
          mode,
          aiLevel,
          humanSide,
          localAssist,
          pos: Eng.encodePosition(state)
        }));
      }
    } catch {}
  }

  function loadLocalState() {
    try {
      const lp = localStorage.getItem(LANG_KEY);
      if (lp && (lp === 'auto' || messages[lp])) langPref = lp;
      const snd = localStorage.getItem(SOUND_KEY);
      if (snd === '0' || snd === '1') soundEnabled = snd !== '0';
      const th = localStorage.getItem(THEME_KEY);
      if (th === 'sage' || th === 'paper') theme = th;
      const bt = localStorage.getItem(BG_THEME_KEY);
      if (bt && ['warm', 'parchment', 'sage', 'slate', 'walnut', 'charcoal', 'custom'].includes(bt)) bgTheme = bt;
      const bc = localStorage.getItem(BG_CUSTOM_KEY);
      if (bc && /^#[0-9a-f]{6}$/i.test(bc)) bgCustom = bc;
      const saved = localStorage.getItem(STATE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const schema = Number(parsed.schemaVersion) || 0;
          if (schema <= STORAGE_SCHEMA_VERSION) {
            const lv = Number(parsed.aiLevel);
            if (Number.isInteger(lv) && lv >= 1 && lv <= 6) aiLevel = lv;
            if (parsed.humanSide === Eng.RED || parsed.humanSide === Eng.BLUE) humanSide = parsed.humanSide;
            if (['off', 'both', 'red', 'blue'].includes(parsed.localAssist)) localAssist = parsed.localAssist;
            if (parsed.mode === 'local' || parsed.mode === 'ai') mode = parsed.mode;
            if (typeof parsed.pos === 'string' && parsed.pos.length > 0) {
              const decoded = Eng.decodePosition(parsed.pos);
              if (decoded) state = decoded;
            }
          }
        }
      }
    } catch {
      // Safely degrade on corrupt JSON or blocked storage without breaking startup.
    }
  }

  // Geometry helpers for pointy-top hex rhombus
  function computeBoardGeometry(size) {
    const rHex = size === 11 ? 18.5 : size === 9 ? 22 : 27;
    const dx = Math.sqrt(3) * rHex;
    const dy = 1.5 * rHex;
    const padX = 40;
    const padY = 38;
    const width = padX * 2 + (size - 1 + (size - 1) * 0.5) * dx + rHex * 2;
    const height = padY * 2 + (size - 1) * dy + rHex * 2;
    const ox = padX + rHex;
    const oy = padY + rHex;

    function center(r, c) {
      return {
        x: ox + (c + r * 0.5) * dx,
        y: oy + r * dy
      };
    }

    function hexPoints(cx, cy, rad) {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 180) * (60 * i - 30);
        pts.push((cx + rad * Math.cos(ang)).toFixed(2) + ',' + (cy + rad * Math.sin(ang)).toFixed(2));
      }
      return pts.join(' ');
    }

    return { rHex, dx, dy, width, height, center, hexPoints };
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function renderBoard() {
    const cur = activeBoardState();
    const size = cur.size;
    const geom = computeBoardGeometry(size);
    boardSvg.setAttribute('viewBox', `0 0 ${geom.width.toFixed(1)} ${geom.height.toFixed(1)}`);
    boardSvg.textContent = '';

    // Tactile ceramic stone radial gradients (pure inline SVG, zero external refs)
    const defs = svgEl('defs');
    const redGrad = svgEl('radialGradient', { id: 'hexRedGrad', cx: '35%', cy: '32%', r: '70%' });
    redGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#e06c5d' }));
    redGrad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': '#c04637' }));
    redGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#8b291e' }));
    const blueGrad = svgEl('radialGradient', { id: 'hexBlueGrad', cx: '35%', cy: '32%', r: '70%' });
    blueGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#558fc3' }));
    blueGrad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': '#2e6496' }));
    blueGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#1d4368' }));
    defs.append(redGrad, blueGrad);
    boardSvg.appendChild(defs);

    // Colored border strips (Red: Top & Bottom, Blue: Left & Right)
    const tl = geom.center(0, 0);
    const tr = geom.center(0, size - 1);
    const bl = geom.center(size - 1, 0);
    const br = geom.center(size - 1, size - 1);
    const edgeOff = geom.rHex * 1.12;

    const borders = svgEl('g', { 'stroke-linecap': 'round', 'stroke-width': Math.max(5, geom.rHex * 0.34).toFixed(1), fill: 'none' });
    // Top Red
    borders.appendChild(svgEl('line', { x1: tl.x - edgeOff * 0.5, y1: tl.y - edgeOff, x2: tr.x + edgeOff * 0.4, y2: tr.y - edgeOff, stroke: 'var(--red)' }));
    // Bottom Red
    borders.appendChild(svgEl('line', { x1: bl.x - edgeOff * 0.4, y1: bl.y + edgeOff, x2: br.x + edgeOff * 0.5, y2: br.y + edgeOff, stroke: 'var(--red)' }));
    // Left Blue
    borders.appendChild(svgEl('line', { x1: tl.x - edgeOff, y1: tl.y - edgeOff * 0.4, x2: bl.x - edgeOff, y2: bl.y + edgeOff * 0.4, stroke: 'var(--blue)' }));
    // Right Blue
    borders.appendChild(svgEl('line', { x1: tr.x + edgeOff, y1: tr.y - edgeOff * 0.4, x2: br.x + edgeOff, y2: br.y + edgeOff * 0.4, stroke: 'var(--blue)' }));
    boardSvg.appendChild(borders);

    // Coordinate labels (a..k on top, 1..11 on left)
    const labels = svgEl('g', { fill: 'var(--muted)', 'font-size': Math.max(10, geom.rHex * 0.58).toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    for (let c = 0; c < size; c++) {
      const p = geom.center(0, c);
      const tx = svgEl('text', { x: p.x, y: p.y - geom.rHex * 1.65 });
      tx.textContent = String.fromCharCode(97 + c);
      labels.appendChild(tx);
    }
    for (let r = 0; r < size; r++) {
      const p = geom.center(r, 0);
      const tx = svgEl('text', { x: p.x - geom.rHex * 1.65, y: p.y });
      tx.textContent = String(r + 1);
      labels.appendChild(tx);
    }
    boardSvg.appendChild(labels);

    const winSet = new Set(cur.winningPath || []);
    const lastRec = cur.moves.length > 0 ? cur.moves[cur.moves.length - 1] : null;
    const lastIdx = lastRec && !lastRec.swap ? lastRec.idx : -1;
    const evalMap = new Map();
    if (showEval && evalCache.length > 0) {
      evalCache.forEach((ev, rank) => {
        if (!ev.swap && ev.idx >= 0) evalMap.set(ev.idx, { ...ev, rank });
      });
    }

    const cellsG = svgEl('g');
    const stonesG = svgEl('g');
    const overlayG = svgEl('g', { 'pointer-events': 'none' });

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const p = geom.center(r, c);
        const val = cur.board[idx];
        const cls = 'hex-cell' + (val !== Eng.EMPTY ? ' occupied' : '') + (winSet.has(idx) ? ' win-cell' : '');
        const poly = svgEl('polygon', {
          points: geom.hexPoints(p.x, p.y, geom.rHex - 0.6),
          class: cls,
          'data-idx': idx,
          tabindex: '0',
          role: 'button',
          'aria-label': Eng.cellToCoord(idx, size)
        });
        poly.addEventListener('click', () => handleCellClick(idx));
        poly.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCellClick(idx);
          }
        });
        cellsG.appendChild(poly);

        if (val !== Eng.EMPTY) {
          const stoneFill = val === Eng.RED ? 'url(#hexRedGrad)' : 'url(#hexBlueGrad)';
          stonesG.appendChild(svgEl('circle', {
            cx: (p.x + 0.6).toFixed(2),
            cy: (p.y + 1.4).toFixed(2),
            r: (geom.rHex * 0.67).toFixed(2),
            fill: 'rgba(28, 26, 22, 0.22)',
            'pointer-events': 'none'
          }));
          const stone = svgEl('circle', {
            cx: p.x.toFixed(2),
            cy: p.y.toFixed(2),
            r: (geom.rHex * 0.66).toFixed(2),
            fill: stoneFill,
            stroke: winSet.has(idx) ? 'var(--win-gold)' : 'rgba(0,0,0,0.2)',
            'stroke-width': winSet.has(idx) ? '2.8' : '1.05',
            'pointer-events': 'none'
          });
          stonesG.appendChild(stone);

          if (idx === lastIdx) {
            stonesG.appendChild(svgEl('circle', {
              cx: p.x.toFixed(2),
              cy: p.y.toFixed(2),
              r: (geom.rHex * 0.22).toFixed(2),
              fill: '#ffffff',
              'fill-opacity': '0.92',
              'pointer-events': 'none'
            }));
          }
        } else if (evalMap.has(idx)) {
          const ev = evalMap.get(idx);
          const isTop = ev.rank === 0;
          const badgeR = geom.rHex * 0.72;
          overlayG.appendChild(svgEl('circle', {
            cx: p.x.toFixed(2),
            cy: p.y.toFixed(2),
            r: badgeR.toFixed(2),
            fill: isTop ? 'var(--accent)' : 'rgba(251, 249, 243, 0.92)',
            stroke: 'var(--accent)',
            'stroke-width': isTop ? '1.8' : '1.3'
          }));
          const txt = svgEl('text', {
            x: p.x.toFixed(2),
            y: p.y.toFixed(2),
            fill: isTop ? '#ffffff' : 'var(--ink)',
            'font-size': Math.max(11.5, geom.rHex * 0.62).toFixed(1),
            'font-weight': '700',
            'text-anchor': 'middle',
            'dominant-baseline': 'central'
          });
          txt.textContent = ev.winRate + '%';
          overlayG.appendChild(txt);
        }
      }
    }

    boardSvg.appendChild(cellsG);
    boardSvg.appendChild(stonesG);
    boardSvg.appendChild(overlayG);
  }

  function renderMoveLog() {
    moveLog.textContent = '';
    if (mode === 'setup' || mode === 'study') return;
    for (let i = 0; i < state.moves.length; i++) {
      const m = state.moves[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCurrent = (viewPly === null && i === state.moves.length - 1) || (viewPly === i + 1);
      btn.className = 'move-chip ' + (m.player === Eng.RED ? 'red' : 'blue') + (isCurrent ? ' active' : '');
      btn.textContent = `${i + 1}.${m.swap ? 'Swap' : m.coord}`;
      btn.addEventListener('click', () => {
        if (i === state.moves.length - 1) {
          viewPly = null;
          reviewPaused = false;
        } else {
          viewPly = i + 1;
          reviewPaused = true;
        }
        computeEvalIfNeeded();
        renderAll();
      });
      moveLog.appendChild(btn);
    }
    if (viewPly === null) moveLog.scrollTop = moveLog.scrollHeight;
  }

  function renderStatus() {
    const cur = activeBoardState();
    const badgeMap = {
      ai: t('badgeSolo'),
      local: t('badgeLocal'),
      online: t('badgeOnline'),
      spectate: t('badgeSpectator'),
      study: t('badgeStudy'),
      setup: t('badgeSetup')
    };
    modeBadge.textContent = badgeMap[mode] || '';

    const engTag = engineTagFor(cur);
    const metaSuffix = engTag ? ` · ${engTag}` : '';
    if (mode === 'setup') {
      statusText.textContent = t('setupHint');
      statusMeta.textContent = `${cur.size}×${cur.size}`;
    } else if (cur.over) {
      if (cur.endReason === 'draw') statusText.textContent = t('drawAgreed');
      else if (cur.endReason === 'resign') statusText.textContent = cur.winner === Eng.RED ? t('winResignRed') : t('winResignBlue');
      else if (cur.endReason === 'timeout') statusText.textContent = cur.winner === Eng.RED ? t('winTimeoutRed') : t('winTimeoutBlue');
      else statusText.textContent = cur.winner === Eng.RED ? t('winRed') : t('winBlue');
      statusMeta.textContent = `${cur.size}×${cur.size}${metaSuffix} · #${cur.moves.length}`;
    } else if (aiThinking) {
      statusText.textContent = t('aiThinking');
      statusMeta.textContent = `${cur.size}×${cur.size}${metaSuffix} · #${cur.moves.length}`;
    } else {
      statusText.textContent = cur.turn === Eng.RED ? t('turnRed') : t('turnBlue');
      statusMeta.textContent = `${cur.size}×${cur.size}${metaSuffix} · #${cur.moves.length}`;
    }

    // Slim #evalBar (zero board shift)
    if (evalBar && evalBarFill) {
      if (showEval && evalCache.length > 0 && !cur.over && mode !== 'setup' && !(mode === 'study' && studyGuess) && canUseEval()) {
        const wr = Math.max(0, Math.min(100, Number(evalCache[0].winRate) || 50));
        const redPct = cur.turn === Eng.RED ? wr : (100 - wr);
        evalBar.hidden = false;
        evalBarFill.style.width = Math.max(2, Math.min(98, Math.round(redPct))) + '%';
      } else {
        evalBar.hidden = true;
      }
    }

    // Pie Rule Swap button visibility (with live CNN win-rate badge when ◎ Evaluate is on)
    const showPie = !aiThinking && mode !== 'setup' && mode !== 'study' && mode !== 'spectate' &&
      viewPly === null && Eng.canSwap(state) &&
      (mode === 'local' || (mode === 'ai' && state.turn === effectiveHumanSide()) || (mode === 'online' && pvpConnected && state.turn === effectivePvpSide()));
    pieSwapBtn.hidden = !showPie;
    if (showPie) {
      const swapEv = showEval ? evalCache.find(e => e.swap) : null;
      pieSwapBtn.textContent = swapEv ? `${t('pieSwapBtn')} (${swapEv.winRate}%)` : t('pieSwapBtn');
    }

    // R053 high-motivation settlement share button
    if (statusShareBtn) statusShareBtn.hidden = !cur.over;
    if (statusBar) statusBar.classList.toggle('is-over', !!cur.over);
    statusText.classList.toggle('is-thinking', aiThinking && !cur.over && mode !== 'setup');
    document.body.toggleAttribute('data-ai-thinking', aiThinking);

    // Resume AI button when reviewing history in Solo AI mode
    const showResumeAi = mode === 'ai' && !aiThinking && !cur.over &&
      (viewPly !== null || (reviewPaused && state.turn !== effectiveHumanSide()));
    resumeAiBtn.hidden = !showResumeAi;

    // Back to study button if user took over from study mode
    backToStudyBtn.hidden = !(studyReturnSnapshot && mode !== 'study');

    // Mode-specific bars
    playBar.hidden = (mode === 'setup' || mode === 'study');
    setupBar.hidden = (mode !== 'setup');
    studyBar.hidden = (mode !== 'study');
    levelSelect.hidden = (mode !== 'ai');

    // Online badges & rules summary
    const isOnline = mode === 'online' || mode === 'spectate';
    pvpRoomBadge.hidden = !isOnline;
    if (isOnline) {
      pvpRoomBadge.textContent = `#${pvpRoomCode}` + (pvpSpectators > 0 ? ` 👁${pvpSpectators}` : '');
    }
    if (pvpExitSpecBtn) pvpExitSpecBtn.hidden = (mode !== 'spectate');
    pvpRulesBtn.hidden = (mode !== 'online');
    const assistLabelMap = { off: 'assistOff', both: 'assistBoth', red: 'assistRed', blue: 'assistBlue' };
    if (pvpRulesSummary) {
      pvpRulesSummary.textContent = mode === 'online'
        ? `${cur.size}×${cur.size} · ${t('assistLabel')}: ${t(assistLabelMap[pvpRules.assist] || 'assistOff')}`
        : '';
    }
    if (pvpOppAssistBar) {
      const showAssistInfo = isOnline && pvpRules.assist !== 'off';
      pvpOppAssistBar.hidden = !showAssistInfo;
      if (showAssistInfo) {
        pvpOppAssistBar.textContent = `${t('assistLabel')}: ${t(assistLabelMap[pvpRules.assist] || 'assistOff')}`;
      }
    }

    // Action button states
    undoBtn.disabled = aiThinking || mode === 'spectate' || state.moves.length === 0;
    redoBtn.disabled = aiThinking || mode === 'spectate' || mode === 'online' || state.redoStack.length === 0;
    swapBtn.disabled = aiThinking || mode === 'spectate' || mode === 'online' || mode === 'local';
    evalBtn.disabled = !canUseEval();
    evalBtn.setAttribute('aria-pressed', showEval ? 'true' : 'false');
    $('studyEvalBtn').setAttribute('aria-pressed', showEval ? 'true' : 'false');
  }

  function renderSetupBar() {
    if (mode !== 'setup' || !setupState) return;
    $('setupSizeBtn').textContent = `${setupState.size}×${setupState.size}`;
    $('setupTurnBtn').textContent = setupState.turn === Eng.RED ? t('toolRed') : t('toolBlue');
    $('toolRedBtn').classList.toggle('active', setupTool === Eng.RED);
    $('toolBlueBtn').classList.toggle('active', setupTool === Eng.BLUE);
    $('toolEraseBtn').classList.toggle('active', setupTool === Eng.EMPTY);
  }

  function renderStudyBar() {
    if (mode !== 'study' || !studyItem) return;
    $('studyTitle').textContent = localizedField(studyItem.title);
    const noteEl = $('studyNote');
    const stepNote = studyIdx > 0 && studyItem.notes && studyItem.notes[studyIdx - 1]
      ? localizedField(studyItem.notes[studyIdx - 1])
      : localizedField(studyItem.summary);
    noteEl.textContent = stepNote;
    noteEl.hidden = !stepNote;

    const movesBox = $('studyMoves');
    movesBox.textContent = '';
    for (let i = 0; i < studyItem.moves.length; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'move-chip' + (studyIdx === i + 1 ? ' active' : '');
      b.textContent = `${i + 1}.${studyItem.moves[i]}`;
      b.addEventListener('click', () => {
        stopStudyPlay();
        studyIdx = i + 1;
        computeEvalIfNeeded();
        renderAll();
      });
      movesBox.appendChild(b);
    }
    $('studyPlayBtn').setAttribute('aria-pressed', studyPlaying ? 'true' : 'false');
    $('studyPlayBtn').querySelector('.btn-label').textContent = studyPlaying ? t('studyPause') : t('studyPlay');
    $('studyGuessBtn').setAttribute('aria-pressed', studyGuess ? 'true' : 'false');
  }

  function renderAll() {
    renderStatus();
    renderMoveLog();
    renderSetupBar();
    renderStudyBar();
    renderBoard();
  }

  function applyAndAdvance(move) {
    if (viewPly !== null) {
      // Branch from historical ply
      while (state.moves.length > viewPly) Eng.undoMove(state);
      state.redoStack = [];
      viewPly = null;
      reviewPaused = false;
    }
    const rec = Eng.applyMove(state, move);
    if (!rec) return false;
    playStoneSound();
    evalCache = [];
    saveLocalState();
    const aiNext = mode === 'ai' && !state.over && state.turn !== effectiveHumanSide();
    if (!aiNext) computeEvalIfNeeded();
    renderAll();

    if (mode === 'online' && pvpSession) {
      pvpSession.send({ type: 'move', move });
      broadcastSpectatorState();
    }
    if (aiNext) {
      scheduleAiMove();
    }
    return true;
  }

  function scheduleAiMove() {
    cancelAiJob();
    if (mode !== 'ai' || state.over || state.turn === effectiveHumanSide()) return;
    aiThinking = true;
    renderStatus();
    const snap = Eng.cloneState(state);
    const sig = { aborted: false };
    aiSignal = sig;

    aiTimer = setTimeout(() => {
      if (sig.aborted) return;
      if (typeof AI.chooseMoveAsync === 'function') {
        AI.chooseMoveAsync(snap, aiLevel, { signal: sig }).then(mv => {
          if (sig.aborted) return;
          aiThinking = false;
          if (mv) applyAndAdvance(mv);
          else renderAll();
        }).catch(() => {
          if (sig.aborted) return;
          aiThinking = false;
          const fallback = AI.chooseMove(snap, aiLevel);
          if (fallback) applyAndAdvance(fallback);
          else renderAll();
        });
      } else {
        const mv = AI.chooseMove(snap, aiLevel);
        aiThinking = false;
        if (mv) applyAndAdvance(mv);
        else renderAll();
      }
    }, 35);
  }

  function handleCellClick(idx) {
    if (mode === 'setup' && setupState) {
      setupState.board[idx] = setupState.board[idx] === setupTool ? Eng.EMPTY : setupTool;
      const w = Eng.detectBoardWinner(setupState.board, setupState.size);
      setupState.over = !!w;
      setupState.winner = w;
      setupState.winningPath = w ? Eng.findWinningPath(setupState.board, setupState.size, w) : [];
      playStoneSound();
      renderAll();
      return;
    }

    if (mode === 'study' && studyItem) {
      if (!studyGuess || studyIdx >= studyItem.moves.length) return;
      const expected = studyItem.moves[studyIdx];
      const clickedCoord = Eng.cellToCoord(idx, studyItem.size);
      if (expected.toLowerCase() === clickedCoord.toLowerCase()) {
        studyIdx++;
        playStoneSound();
        $('studyStatus').textContent = t('guessCorrect');
        computeEvalIfNeeded();
        renderAll();
      } else {
        $('studyStatus').textContent = t('guessWrong');
      }
      return;
    }

    if (mode === 'spectate' || aiThinking) return;
    if (mode === 'online') {
      if (!pvpConnected || state.over || state.turn !== effectivePvpSide()) return;
    }
    if (mode === 'ai' && viewPly === null && state.turn !== effectiveHumanSide()) return;

    const cur = activeBoardState();
    if (cur.over || cur.board[idx] !== Eng.EMPTY) return;
    applyAndAdvance({ idx, swap: false });
  }

  // Study mode helpers
  function stopStudyPlay() {
    studyPlaying = false;
    clearInterval(studyPlayTimer);
    studyPlayTimer = null;
  }

  function loadStudyItem(item) {
    stopStudyPlay();
    cancelAiJob();
    studyItem = item;
    mode = 'study';
    studyIdx = 0;
    studyGuess = false;
    $('studyStatus').textContent = '';

    const base = item.setup
      ? Eng.decodePosition(item.setup)
      : Eng.createState({ size: item.size || 11, pieRule: item.pieRule !== false });
    studyStates = [Eng.cloneState(base)];
    const cur = Eng.cloneState(base);
    for (const tok of item.moves) {
      if (tok.toLowerCase() === 'swap') Eng.applyMove(cur, { swap: true });
      else Eng.applyMove(cur, { idx: Eng.coordToCell(tok, cur.size) });
      studyStates.push(Eng.cloneState(cur));
    }
    computeEvalIfNeeded();
    renderAll();
  }

  function renderStudyLibrary() {
    const q = ($('studySearchInput').value || '').trim().toLowerCase();
    const tabs = $('studyCatTabs');
    tabs.textContent = '';
    const catLabels = { all: 'catAll', opening: 'catOpening', tactic: 'catTactic', classic: 'catClassic', puzzle: 'catPuzzle' };
    for (const cat of Classics.categories()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill-btn' + (studyCat === cat ? ' active' : '');
      b.textContent = t(catLabels[cat] || cat);
      b.addEventListener('click', () => { studyCat = cat; renderStudyLibrary(); });
      tabs.appendChild(b);
    }

    const list = $('studyListContainer');
    list.textContent = '';
    const items = Classics.getAll().filter(it => {
      if (studyCat !== 'all' && it.category !== studyCat) return false;
      if (!q) return true;
      return localizedField(it.title).toLowerCase().includes(q) || localizedField(it.summary).toLowerCase().includes(q);
    });
    for (const it of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'study-card';
      const titleEl = document.createElement('strong');
      titleEl.textContent = `${localizedField(it.title)} (${it.size}×${it.size})`;
      const descEl = document.createElement('span');
      descEl.textContent = localizedField(it.summary);
      card.append(titleEl, descEl);
      card.addEventListener('click', () => {
        $('studyDialog').close();
        loadStudyItem(it);
      });
      list.appendChild(card);
    }
  }

  // QR rendering helper (HexQR is encodeQR directly; use raw matrix -> crisp native SVG)
  function renderQrSvg(container, url) {
    container.textContent = '';
    if (typeof HexQR !== 'function') return;
    try {
      const matrix = HexQR(url, 'raw');
      const n = matrix.length;
      const pad = 2;
      const dim = n + pad * 2;
      const svg = svgEl('svg', { viewBox: `0 0 ${dim} ${dim}`, role: 'img', 'aria-label': 'QR Code' });
      svg.appendChild(svgEl('rect', { x: 0, y: 0, width: dim, height: dim, fill: '#ffffff' }));
      let d = '';
      for (let r = 0; r < n; r++) {
        const row = matrix[r];
        for (let c = 0; c < n; c++) {
          if (row[c]) d += `M${c + pad} ${r + pad}h1v1h-1z`;
        }
      }
      svg.appendChild(svgEl('path', { d, fill: '#111111' }));
      container.appendChild(svg);
    } catch {}
  }

  function buildShareUrl() {
    const base = CFG.publicUrl;
    if (mode === 'online' || mode === 'spectate') {
      return `${base}?room=${encodeURIComponent(pvpRoomCode)}`;
    }
    const cur = activeBoardState();
    const pos = Eng.encodePosition(cur);
    return `${base}#pos=${encodeURIComponent(pos)}`;
  }

  function copyText(text, anchor) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(t('copied'), anchor)).catch(() => fallbackCopy(text, anchor));
    } else {
      fallbackCopy(text, anchor);
    }
  }

  function shareCurrent(anchor) {
    const url = buildShareUrl();
    const title = t('title');
    const cur = activeBoardState();
    let shareText = `${title} · ${statusText.textContent || ''}`.trim();
    if (cur.over) {
      const lvText = mode === 'ai' ? ` · ${t('lv' + aiLevel)}` : '';
      shareText = `${title} · ${cur.size}×${cur.size} · ${statusText.textContent} (#${cur.moves.length}${lvText})`;
    }
    if (navigator.share) {
      navigator.share({ title, text: shareText, url })
        .catch(err => {
          if (err && err.name === 'AbortError') return;
          copyText(url, anchor);
        });
      return;
    }
    copyText(url, anchor);
  }

  function fallbackCopy(text, anchor) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(t('copied'), anchor); } catch {}
    ta.remove();
  }

  // Online P2P helpers
  function closePvp() {
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    pvpConnected = false;
    pvpRole = null;
    pvpPendingConsent = null;
    pvpConsentBanner.hidden = true;
    pvpDrawResignBar.hidden = true;
    pvpOppAssistBar.hidden = true;
    $('pvpActiveBox').hidden = true;
  }

  function broadcastSpectatorState() {
    if (!pvpSession || pvpRole !== 'host') return;
    pvpSession.broadcastSpectators({
      type: 'sync',
      pos: Eng.encodePosition(state),
      rules: pvpRules
    });
  }

  function startPvp(role, code) {
    closePvp();
    cancelAiJob();
    pvpRole = role;
    pvpRoomCode = code;
    pvpMySide = role === 'host' ? Eng.RED : Eng.BLUE;
    mode = role === 'spectator' ? 'spectate' : 'online';
    pvpConnected = false;

    const size = Number($('pvpSizeSelect').value) || 11;
    pvpRules = PvP.normalizeRules({ undo: 'consent', assist: $('pvpAssistSelect').value || 'off', assistCap: 4 });
    if (role === 'host') {
      state = Eng.createState({ size, pieRule: true });
      viewPly = null;
    }

    $('pvpActiveBox').hidden = false;
    $('pvpStatusLine').textContent = t('pvpWaiting');
    const roomUrl = `${CFG.publicUrl}?room=${encodeURIComponent(code)}`;
    renderQrSvg($('pvpQrBox'), roomUrl);

    pvpSession = PvP.openSession(role, CFG.id, code, {
      onStatus(stCode) {
        if (stCode === 'connected') {
          pvpConnected = true;
          $('pvpStatusLine').textContent = t('pvpConnected');
          if (role === 'host') {
            pvpSession.send({ type: 'hello', pos: Eng.encodePosition(state), rules: pvpRules });
            broadcastSpectatorState();
          }
          if ($('pvpDialog').open) $('pvpDialog').close();
        } else if (stCode === 'disconnected' || stCode === 'closed') {
          pvpConnected = false;
          $('pvpStatusLine').textContent = t('pvpDisconnected');
        }
        renderAll();
      },
      onSpectator(peerId, count) {
        pvpSpectators = count || 0;
        if (peerId && role === 'host') {
          pvpSession.sendToSpectator(peerId, { type: 'sync', pos: Eng.encodePosition(state), rules: pvpRules });
        }
        renderStatus();
      },
      onMessage(msg) {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'hello' || msg.type === 'sync') {
          const dec = Eng.decodePosition(msg.pos);
          if (dec) { state = dec; viewPly = null; }
          if (msg.rules) pvpRules = PvP.normalizeRules(msg.rules);
          renderAll();
        } else if (msg.type === 'move' && msg.move) {
          if (Eng.isLegalMove(state, msg.move)) {
            Eng.applyMove(state, msg.move);
            playStoneSound();
            broadcastSpectatorState();
            computeEvalIfNeeded();
            renderAll();
          }
        } else if (msg.type === 'resign') {
          Eng.resign(state, Eng.opponent(effectivePvpSide()));
          broadcastSpectatorState();
          renderAll();
        } else if (msg.type === 'request' && (msg.action === 'undo' || msg.action === 'draw' || msg.action === 'assist')) {
          pvpPendingConsent = msg;
          pvpConsentText.textContent = msg.action === 'undo'
            ? t('pvpConsentUndo')
            : msg.action === 'draw'
              ? t('pvpConsentDraw')
              : t('pvpConsentAssist');
          pvpConsentBanner.hidden = false;
        } else if (msg.type === 'response') {
          pvpConsentBanner.hidden = true;
          if (msg.accepted) {
            if (msg.action === 'undo') { Eng.undoMove(state); broadcastSpectatorState(); computeEvalIfNeeded(); renderAll(); }
            else if (msg.action === 'draw') { Eng.agreeDraw(state); broadcastSpectatorState(); renderAll(); }
            else if (msg.action === 'assist' && msg.rules) {
              pvpRules = PvP.normalizeRules(msg.rules);
              if ($('pvpDialog').open) $('pvpDialog').close();
              renderAll();
            }
          }
        }
      }
    });
    renderAll();
  }

  // Localization application
  function populateLanguages() {
    languageSelect.textContent = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = t('auto');
    languageSelect.appendChild(autoOpt);
    for (const [code, label] of Object.entries(LANGUAGE_NAMES)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = label;
      languageSelect.appendChild(opt);
    }
    languageSelect.value = langPref;
  }

  function populateLevels() {
    levelSelect.textContent = '';
    for (const lv of CFG.levels) {
      const opt = document.createElement('option');
      opt.value = String(lv);
      const cnnBadge = (lv === 6 && state.size === 11 && isNnReady()) ? ' · CNN' : '';
      opt.textContent = t('lv' + lv) + cnnBadge;
      levelSelect.appendChild(opt);
    }
    levelSelect.value = String(aiLevel);
  }

  function applyLanguage() {
    currentLang = langPref === 'auto'
      ? detectLanguage(navigator.languages || [], navigator.language)
      : (messages[langPref] ? langPref : 'en');
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('title');

    document.querySelectorAll('[data-text]').forEach(el => {
      const key = el.getAttribute('data-text');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-placeholder]').forEach(el => {
      const key = el.getAttribute('data-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    if (quickShareBtn) { quickShareBtn.setAttribute('aria-label', t('shareTitle')); quickShareBtn.setAttribute('title', t('shareTitle')); }
    if (helpBtn) { helpBtn.setAttribute('aria-label', t('help')); helpBtn.setAttribute('title', t('help')); }
    if (languageSelect) languageSelect.setAttribute('aria-label', t('auto'));
    document.querySelectorAll('.icon-close').forEach(btn => btn.setAttribute('aria-label', t('close')));
    populateLanguages();
    populateLevels();
    renderAll();
  }

  function applyTheme() {
    document.body.setAttribute('data-theme', theme);
    $('themeSelect').value = theme;
    applyBgTheme(bgTheme, bgCustom);
  }

  // Wire UI events
  function bindEvents() {
    languageSelect.addEventListener('change', () => {
      langPref = languageSelect.value;
      saveLocalState();
      applyLanguage();
    });

    levelSelect.addEventListener('change', () => {
      aiLevel = Number(levelSelect.value) || 3;
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    $('soundToggle').addEventListener('change', e => {
      soundEnabled = !!e.target.checked;
      saveLocalState();
    });

    $('themeSelect').addEventListener('change', e => {
      theme = e.target.value === 'sage' ? 'sage' : 'paper';
      applyTheme();
      saveLocalState();
    });
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.addEventListener('click', () => {
        bgTheme = sw.dataset.bgTheme;
        applyBgTheme(bgTheme, bgCustom);
        saveLocalState();
      });
    }
    const bgPicker = $('bgColorPicker');
    if (bgPicker) {
      bgPicker.addEventListener('input', () => {
        bgTheme = 'custom';
        bgCustom = bgPicker.value;
        applyBgTheme('custom', bgCustom);
        saveLocalState();
      });
    }

    helpBtn.addEventListener('click', () => $('helpDialog').showModal());

    quickShareBtn.addEventListener('click', () => {
      const url = buildShareUrl();
      $('shareUrlText').textContent = url;
      renderQrSvg($('shareQrBox'), url);
      $('shareDialog').showModal();
    });

    if ($('shareNativeBtn')) $('shareNativeBtn').addEventListener('click', e => shareCurrent(e.currentTarget));
    if (statusShareBtn) statusShareBtn.addEventListener('click', e => shareCurrent(e.currentTarget));
    $('shareCopyLinkBtn').addEventListener('click', e => copyText(buildShareUrl(), e.currentTarget));
    $('shareCopyRecordBtn').addEventListener('click', e => copyText(Eng.encodePosition(activeBoardState()), e.currentTarget));

    if ($('errorResetBtn')) $('errorResetBtn').addEventListener('click', resetSettingsAndReload);
    if ($('errorReloadBtn')) $('errorReloadBtn').addEventListener('click', () => { try { history.go(0); } catch {} });

    document.addEventListener('keydown', e => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        if (!pvpDrawResignBar.hidden) pvpDrawResignBar.hidden = true;
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
      if (e.key === '?') {
        if (!document.querySelector('dialog[open]')) {
          e.preventDefault();
          $('helpDialog').showModal();
        }
      }
    });

    pieSwapBtn.addEventListener('click', () => {
      if (Eng.canSwap(state)) applyAndAdvance({ swap: true, idx: -1 });
    });

    resumeAiBtn.addEventListener('click', () => {
      if (viewPly !== null) {
        while (state.moves.length > viewPly) Eng.undoMove(state);
        state.redoStack = [];
        viewPly = null;
      }
      reviewPaused = false;
      if (state.turn === effectiveHumanSide()) {
        humanSide = Eng.opponent(humanSide);
      }
      scheduleAiMove();
      renderAll();
    });

    backToStudyBtn.addEventListener('click', () => {
      if (!studyReturnSnapshot) return;
      cancelAiJob();
      mode = 'study';
      studyItem = studyReturnSnapshot.item;
      studyStates = studyReturnSnapshot.states;
      studyIdx = studyReturnSnapshot.idx;
      studyReturnSnapshot = null;
      computeEvalIfNeeded();
      renderAll();
    });

    undoBtn.addEventListener('click', () => {
      if (aiThinking || state.moves.length === 0) return;
      if (mode === 'online' && pvpSession) {
        pvpSession.send({ type: 'request', action: 'undo' });
        showToast(t('pvpWaiting'), undoBtn);
        return;
      }
      viewPly = null;
      reviewPaused = true;
      Eng.undoMove(state);
      if (mode === 'ai' && state.moves.length > 0 && state.turn !== effectiveHumanSide()) {
        Eng.undoMove(state);
      }
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    redoBtn.addEventListener('click', () => {
      if (aiThinking || state.redoStack.length === 0) return;
      viewPly = null;
      Eng.redoMove(state);
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    swapBtn.addEventListener('click', () => {
      if (aiThinking || mode === 'online' || mode === 'spectate' || mode === 'local') return;
      humanSide = Eng.opponent(humanSide);
      reviewPaused = false;
      saveLocalState();
      if (mode === 'ai' && !state.over && state.turn !== effectiveHumanSide()) {
        scheduleAiMove();
      }
      renderAll();
    });

    evalBtn.addEventListener('click', () => {
      if (!canUseEval()) return;
      showEval = !showEval;
      computeEvalIfNeeded();
      renderAll();
    });

    evalSpeedSelect.addEventListener('change', () => {
      evalSpeed = evalSpeedSelect.value || 'deep';
      computeEvalIfNeeded();
      renderAll();
    });

    newGameQuickBtn.addEventListener('click', () => {
      $('ngSizeSelect').value = String(state.size);
      $('ngSideSelect').value = String(humanSide);
      $('ngPieToggle').checked = state.pieRule;
      $('newGameDialog').showModal();
    });

    $('ngCancelBtn').addEventListener('click', () => $('newGameDialog').close());
    $('ngStartBtn').addEventListener('click', () => {
      cancelAiJob();
      closePvp();
      studyReturnSnapshot = null;
      const size = Number($('ngSizeSelect').value) || 11;
      humanSide = Number($('ngSideSelect').value) === Eng.BLUE ? Eng.BLUE : Eng.RED;
      const pieRule = $('ngPieToggle').checked;
      if (mode !== 'local') mode = 'ai';
      state = Eng.createState({ size, pieRule });
      viewPly = null;
      reviewPaused = false;
      $('newGameDialog').close();
      populateLevels();
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
      if (mode === 'ai' && state.turn !== effectiveHumanSide()) scheduleAiMove();
    });

    menuBtn.addEventListener('click', () => {
      $('localAssistBox').hidden = (mode !== 'local');
      $('localAssistSelect').value = localAssist;
      $('menuDialog').showModal();
    });

    $('modeSoloBtn').addEventListener('click', () => {
      closePvp();
      stopStudyPlay();
      mode = 'ai';
      $('menuDialog').close();
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
      if (!state.over && state.turn !== effectiveHumanSide()) scheduleAiMove();
    });

    $('modeLocalBtn').addEventListener('click', () => {
      closePvp();
      cancelAiJob();
      stopStudyPlay();
      mode = 'local';
      $('localAssistBox').hidden = false;
      $('localAssistSelect').value = localAssist;
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    $('localAssistSelect').addEventListener('change', e => {
      localAssist = e.target.value;
      if (!canUseEval()) showEval = false;
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    $('modeOnlineBtn').addEventListener('click', () => {
      $('menuDialog').close();
      $('pvpDialog').showModal();
    });

    $('modeStudyBtn').addEventListener('click', () => {
      $('menuDialog').close();
      renderStudyLibrary();
      $('studyDialog').showModal();
    });

    $('modeSetupBtn').addEventListener('click', () => {
      $('menuDialog').close();
      cancelAiJob();
      closePvp();
      stopStudyPlay();
      setupState = Eng.createState({ size: state.size, pieRule: false, turn: Eng.RED, fromSetup: true });
      setupTool = Eng.RED;
      mode = 'setup';
      showEval = false;
      renderAll();
    });

    $('modeIoBtn').addEventListener('click', () => {
      $('menuDialog').close();
      const cur = activeBoardState();
      $('ioTextArea').value = Eng.encodePosition(cur);
      $('ioStatus').textContent = '';
      $('ioDialog').showModal();
    });

    // Save/Load #ioDialog
    $('ioCopyBtn').addEventListener('click', e => copyText($('ioTextArea').value, e.currentTarget));
    $('ioDownloadBtn').addEventListener('click', e => {
      const txt = $('ioTextArea').value || Eng.encodePosition(activeBoardState());
      const blob = new Blob([txt + '\n'], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', url);
      a.setAttribute('download', `${CFG.downloadPrefix}-record.txt`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(t('copied'), e.currentTarget);
    });
    $('ioImportBtn').addEventListener('click', () => {
      const parsed = Eng.decodePosition($('ioTextArea').value);
      if (!parsed) {
        $('ioStatus').textContent = t('ioInvalid');
        return;
      }
      cancelAiJob();
      closePvp();
      stopStudyPlay();
      state = parsed;
      viewPly = null;
      reviewPaused = true;
      if (mode === 'setup' || mode === 'study' || mode === 'online' || mode === 'spectate') mode = 'ai';
      $('ioStatus').textContent = t('ioImported');
      $('ioDialog').close();
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    // Setup bar events
    $('setupSizeBtn').addEventListener('click', () => {
      const idx = (Eng.SIZES.indexOf(setupState.size) + 1) % Eng.SIZES.length;
      setupState = Eng.createState({ size: Eng.SIZES[idx], pieRule: false, turn: setupState.turn, fromSetup: true });
      renderAll();
    });
    $('setupTurnBtn').addEventListener('click', () => {
      setupState.turn = Eng.opponent(setupState.turn);
      renderAll();
    });
    $('toolRedBtn').addEventListener('click', () => { setupTool = Eng.RED; renderSetupBar(); });
    $('toolBlueBtn').addEventListener('click', () => { setupTool = Eng.BLUE; renderSetupBar(); });
    $('toolEraseBtn').addEventListener('click', () => { setupTool = Eng.EMPTY; renderSetupBar(); });
    // Two-step inline confirmation for destructive actions (R099: zero blocking dialogs)
    const confirmTimers = new WeakMap();
    function armOrConfirm(btn, defaultKey, confirmKey, onConfirm) {
      if (btn.dataset.confirm === '1') {
        clearTimeout(confirmTimers.get(btn));
        delete btn.dataset.confirm;
        btn.textContent = t(defaultKey);
        onConfirm();
        return;
      }
      btn.dataset.confirm = '1';
      btn.textContent = t(confirmKey);
      clearTimeout(confirmTimers.get(btn));
      confirmTimers.set(btn, setTimeout(() => {
        delete btn.dataset.confirm;
        btn.textContent = t(defaultKey);
      }, 2200));
    }

    $('setupClearBtn').addEventListener('click', e => {
      armOrConfirm(e.currentTarget, 'setupClear', 'confirmClear', () => {
        setupState = Eng.createState({ size: setupState.size, pieRule: false, turn: setupState.turn, fromSetup: true });
        renderAll();
      });
    });
    $('setupCancelBtn').addEventListener('click', () => {
      setupState = null;
      mode = 'ai';
      renderAll();
    });
    $('setupShareBtn').addEventListener('click', () => {
      const url = buildShareUrl();
      $('shareUrlText').textContent = url;
      renderQrSvg($('shareQrBox'), url);
      $('shareDialog').showModal();
    });
    $('setupStartBtn').addEventListener('click', e => {
      if (setupState && setupState.over) {
        showToast(t('setupAlreadyOver'), e.currentTarget);
        return;
      }
      state = Eng.cloneState(setupState);
      setupState = null;
      mode = 'ai';
      humanSide = state.turn;
      viewPly = null;
      reviewPaused = false;
      populateLevels();
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });

    // Study bar events
    $('studySearchInput').addEventListener('input', renderStudyLibrary);
    $('studyFirstBtn').addEventListener('click', () => { stopStudyPlay(); studyIdx = 0; computeEvalIfNeeded(); renderAll(); });
    $('studyPrevBtn').addEventListener('click', () => { stopStudyPlay(); studyIdx = Math.max(0, studyIdx - 1); computeEvalIfNeeded(); renderAll(); });
    $('studyNextBtn').addEventListener('click', () => { stopStudyPlay(); studyIdx = Math.min(studyStates.length - 1, studyIdx + 1); computeEvalIfNeeded(); renderAll(); });
    $('studyPlayBtn').addEventListener('click', () => {
      if (studyPlaying) {
        stopStudyPlay();
      } else {
        studyPlaying = true;
        studyPlayTimer = setInterval(() => {
          if (studyIdx < studyStates.length - 1) {
            studyIdx++;
            computeEvalIfNeeded();
            renderAll();
          } else {
            stopStudyPlay();
            renderAll();
          }
        }, 900);
      }
      renderStudyBar();
    });
    $('studyEvalBtn').addEventListener('click', () => {
      showEval = !showEval;
      computeEvalIfNeeded();
      renderAll();
    });
    $('studyGuessBtn').addEventListener('click', () => {
      studyGuess = !studyGuess;
      if (studyGuess) {
        evalBeforeGuess = showEval;
        showEval = false;
        evalCache = [];
      } else if (evalBeforeGuess) {
        showEval = true;
        evalBeforeGuess = false;
        computeEvalIfNeeded();
      }
      $('studyStatus').textContent = studyGuess ? t('guessPrompt') : '';
      renderStudyBar();
      renderStatus();
      renderBoard();
    });
    $('studyTakeoverBtn').addEventListener('click', () => {
      stopStudyPlay();
      studyReturnSnapshot = { item: studyItem, states: studyStates, idx: studyIdx };
      state = Eng.cloneState(studyStates[studyIdx]);
      mode = 'ai';
      humanSide = state.turn;
      viewPly = null;
      reviewPaused = false;
      computeEvalIfNeeded();
      renderAll();
    });
    $('studyShareBtn').addEventListener('click', () => {
      const url = buildShareUrl();
      $('shareUrlText').textContent = url;
      renderQrSvg($('shareQrBox'), url);
      $('shareDialog').showModal();
    });
    $('studyListBtn').addEventListener('click', () => {
      stopStudyPlay();
      renderStudyLibrary();
      $('studyDialog').showModal();
    });
    $('studyExitBtn').addEventListener('click', () => {
      stopStudyPlay();
      studyItem = null;
      studyStates = [];
      mode = 'ai';
      renderAll();
    });

    // P2P dialog & banners
    $('pvpCreateBtn').addEventListener('click', () => {
      const code = PvP.generateRoomCode();
      $('pvpCodeInput').value = code;
      startPvp('host', code);
    });
    $('pvpJoinBtn').addEventListener('click', () => {
      const code = PvP.sanitizeRoomCode($('pvpCodeInput').value);
      if (code.length >= 4) startPvp('guest', code);
    });
    $('pvpSpectateBtn').addEventListener('click', () => {
      const code = PvP.sanitizeRoomCode($('pvpCodeInput').value);
      if (code.length >= 4) startPvp('spectator', code);
    });
    $('pvpCopyRoomBtn').addEventListener('click', e => copyText(`${CFG.publicUrl}?room=${encodeURIComponent(pvpRoomCode)}`, e.currentTarget));
    $('pvpCopySpecBtn').addEventListener('click', e => copyText(`${CFG.publicUrl}?spectate=${encodeURIComponent(pvpRoomCode)}`, e.currentTarget));
    $('pvpLeaveBtn').addEventListener('click', () => {
      closePvp();
      mode = 'ai';
      $('pvpDialog').close();
      renderAll();
    });

    if (pvpExitSpecBtn) {
      pvpExitSpecBtn.addEventListener('click', () => {
        closePvp();
        mode = 'ai';
        renderAll();
      });
    }

    pvpRulesBtn.addEventListener('click', () => {
      pvpDrawResignBar.hidden = !pvpDrawResignBar.hidden;
    });
    $('pvpBarCancelBtn').addEventListener('click', () => { pvpDrawResignBar.hidden = true; });
    $('pvpBarDrawBtn').addEventListener('click', () => {
      pvpDrawResignBar.hidden = true;
      if (pvpSession) {
        pvpSession.send({ type: 'request', action: 'draw' });
        showToast(t('pvpWaiting'), pvpRulesBtn);
      }
    });
    $('pvpBarResignBtn').addEventListener('click', e => {
      armOrConfirm(e.currentTarget, 'pvpResign', 'confirmResign', () => {
        pvpDrawResignBar.hidden = true;
        Eng.resign(state, effectivePvpSide());
        if (pvpSession) {
          pvpSession.send({ type: 'resign' });
          broadcastSpectatorState();
        }
        renderAll();
      });
    });

    pvpAcceptBtn.addEventListener('click', () => {
      if (!pvpPendingConsent || !pvpSession) return;
      const req = pvpPendingConsent;
      pvpPendingConsent = null;
      pvpConsentBanner.hidden = true;
      pvpSession.send({ type: 'response', action: req.action, accepted: true, rules: req.rules });
      if (req.action === 'undo') { Eng.undoMove(state); broadcastSpectatorState(); computeEvalIfNeeded(); }
      else if (req.action === 'draw') { Eng.agreeDraw(state); broadcastSpectatorState(); }
      else if (req.action === 'assist' && req.rules) pvpRules = PvP.normalizeRules(req.rules);
      renderAll();
    });
    pvpDeclineBtn.addEventListener('click', () => {
      if (!pvpPendingConsent || !pvpSession) return;
      const req = pvpPendingConsent;
      pvpPendingConsent = null;
      pvpConsentBanner.hidden = true;
      pvpSession.send({ type: 'response', action: req.action, accepted: false });
    });
  }

  function handleUrlParams() {
    const params = new URLSearchParams(location.search);
    const qLang = params.get('lang');
    if (qLang && messages[qLang]) langPref = qLang;

    const hash = location.hash ? location.hash.slice(1) : '';
    if (hash) {
      const hp = new URLSearchParams(hash);
      const pos = hp.get('pos');
      if (pos) {
        const dec = Eng.decodePosition(pos);
        if (dec) {
          state = dec;
          mode = 'ai';
          humanSide = state.turn;
          viewPly = null;
        }
      }
    }

    const room = params.get('room');
    const spec = params.get('spectate');
    if (room && PvP.sanitizeRoomCode(room).length >= 4) {
      $('pvpCodeInput').value = PvP.sanitizeRoomCode(room);
      startPvp('guest', PvP.sanitizeRoomCode(room));
    } else if (spec && PvP.sanitizeRoomCode(spec).length >= 4) {
      $('pvpCodeInput').value = PvP.sanitizeRoomCode(spec);
      startPvp('spectator', PvP.sanitizeRoomCode(spec));
    }
  }

  // Refresh CNN readiness badge and evaluation once weights load asynchronously
  window.addEventListener('hexhex-nn-ready', () => {
    populateLevels();
    if (showEval && !aiThinking) computeEvalIfNeeded();
    renderStatus();
  });
  window.addEventListener('hexhex-nn-error', () => {
    renderStatus();
  });

  // Boot
  loadLocalState();
  handleUrlParams();
  applyTheme();
  $('soundToggle').checked = soundEnabled;
  if (typeof RELEASE !== 'undefined') $('version').textContent = RELEASE;
  bindEvents();
  applyLanguage();
})();
