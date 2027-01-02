(function () {
  const webview = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const maxLines = 500;
  let qrUrl = '';
  let serverState = 'stopped';
  let expoState = 'stopped';
  let serverQr = { ok: false, payload: '', qrBase64: '', message: 'QR kodu için önce sunucuyu başlatın.' };

  const els = {
    topGrid: document.getElementById('topGrid'),
    consoleGrid: document.getElementById('consoleGrid'),
    expoCard: document.getElementById('expoCard'),
    expoConsoleCard: document.getElementById('expoConsoleCard'),
    serverInfo: document.getElementById('serverInfo'),
    serverStatus: document.getElementById('serverStatus'),
    serverStatusText: document.getElementById('serverStatusText'),
    expoStatus: document.getElementById('expoStatus'),
    expoStatusText: document.getElementById('expoStatusText'),
    chkExpoClearCache: document.getElementById('chkExpoClearCache'),
    btnServerStart: document.getElementById('btnServerStart'),
    btnServerRestart: document.getElementById('btnServerRestart'),
    btnExpoStart: document.getElementById('btnExpoStart'),
    btnExpoRestart: document.getElementById('btnExpoRestart'),
    btnExpoQr: document.getElementById('btnExpoQr'),
    btnOpenFolder: document.getElementById('btnOpenFolder'),
    btnClearLog: document.getElementById('btnClearLog'),
    btnExpoOpenFolder: document.getElementById('btnExpoOpenFolder'),
    btnExpoClearLog: document.getElementById('btnExpoClearLog'),
    serverLogs: document.getElementById('serverLogs'),
    expoLogs: document.getElementById('expoLogs'),
    qrModal: document.getElementById('qrModal'),
    qrImage: document.getElementById('qrImage'),
    qrUrl: document.getElementById('qrUrl'),
    btnCopyQr: document.getElementById('btnCopyQr'),
    btnCloseQr: document.getElementById('btnCloseQr'),
    btnServerQr: document.getElementById('btnServerQr'),
    serverQrModal: document.getElementById('serverQrModal'),
    serverQrFrame: document.getElementById('serverQrFrame'),
    serverQrImage: document.getElementById('serverQrImage'),
    serverQrMessage: document.getElementById('serverQrMessage'),
    serverQrCaption: document.getElementById('serverQrCaption'),
    btnServerQrRefresh: document.getElementById('btnServerQrRefresh'),
    btnServerQrClose: document.getElementById('btnServerQrClose')
  };

  function renderServerQr() {
    const ok = Boolean(serverQr.ok && serverQr.qrBase64);
    els.serverQrFrame.classList.toggle('hidden', !ok);
    els.serverQrCaption.classList.toggle('hidden', !ok);
    els.serverQrMessage.classList.toggle('hidden', ok);
    if (ok) {
      els.serverQrImage.src = 'data:image/png;base64,' + serverQr.qrBase64;
      els.serverQrMessage.textContent = '';
    } else {
      els.serverQrImage.removeAttribute('src');
      els.serverQrMessage.textContent = serverQr.message || 'QR kodu için önce sunucuyu başlatın.';
    }
  }

  function post(payload) {
    if (webview) webview.postMessage(payload);
  }

  function normalizeState(state, legacyRunning) {
    if (state === 'starting' || state === 'running' || state === 'stopped') return state;
    return legacyRunning ? 'running' : 'stopped';
  }

  function setStatus(pill, textEl, state) {
    pill.classList.toggle('active', state === 'running');
    pill.classList.toggle('starting', state === 'starting');
    if (state === 'running') textEl.textContent = 'Çalışıyor';
    else if (state === 'starting') textEl.textContent = 'Başlatılıyor...';
    else textEl.textContent = 'Durduruldu';
  }

  function setButtonState(btn, state) {
    const canStop = state === 'starting' || state === 'running';
    btn.classList.toggle('btn-stop', canStop);
    btn.classList.toggle('btn-play', !canStop);
    btn.classList.toggle('running', canStop);
    btn.classList.toggle('starting', state === 'starting');
    btn.textContent = canStop ? '■  Durdur' : '▶  Başlat';
  }

  function appendLog(tab, time, message, color) {
    const box = tab === 'expo' ? els.expoLogs : els.serverLogs;
    const line = document.createElement('div');
    line.className = 'log-line';

    const tSpan = document.createElement('span');
    tSpan.className = 'log-time';
    tSpan.textContent = time;

    const mSpan = document.createElement('span');
    mSpan.style.color = color || '#f3f4f6';
    mSpan.textContent = message;

    line.append(tSpan, mSpan);
    box.appendChild(line);

    while (box.childElementCount > maxLines) {
      box.removeChild(box.firstElementChild);
    }
    box.scrollTop = box.scrollHeight;
  }

  function updateQrButtons() {
    const canShowServerQr = serverState === 'running';
    els.btnServerQr.classList.toggle('hidden', !canShowServerQr);
    els.btnServerQr.disabled = !canShowServerQr;
    if (!canShowServerQr) els.serverQrModal.classList.remove('open');

    const canShowExpoQr = expoState === 'running' && Boolean(qrUrl);
    els.btnExpoQr.classList.toggle('hidden', !canShowExpoQr);
    els.btnExpoQr.disabled = !canShowExpoQr;
    if (!canShowExpoQr) els.qrModal.classList.remove('open');
  }

  function applyState(msg) {
    if (typeof msg.port === 'number' && msg.ip) {
      els.serverInfo.textContent = `Port: ${msg.port}  •  IP: ${msg.ip}`;
    }
    if (typeof msg.serverState === 'string' || typeof msg.serverRunning === 'boolean') {
      serverState = normalizeState(msg.serverState, msg.serverRunning);
      setStatus(els.serverStatus, els.serverStatusText, serverState);
      setButtonState(els.btnServerStart, serverState);
      els.btnServerRestart.disabled = serverState === 'stopped';
    }
    if (typeof msg.expoState === 'string' || typeof msg.expoRunning === 'boolean') {
      expoState = normalizeState(msg.expoState, msg.expoRunning);
      setStatus(els.expoStatus, els.expoStatusText, expoState);
      setButtonState(els.btnExpoStart, expoState);
      els.btnExpoRestart.disabled = expoState === 'stopped';
    }
    if (typeof msg.developerMode === 'boolean') {
      els.expoCard.classList.toggle('hidden', !msg.developerMode);
      els.expoConsoleCard.classList.toggle('hidden', !msg.developerMode);
      els.topGrid.classList.toggle('single', !msg.developerMode);
      els.consoleGrid.classList.toggle('single', !msg.developerMode);
    }
    if ('qrUrl' in msg) {
      qrUrl = msg.qrUrl || '';
      if (msg.qrBase64) {
        els.qrImage.src = 'data:image/png;base64,' + msg.qrBase64;
      }
      els.qrUrl.textContent = qrUrl;
    }
    updateQrButtons();
  }

  els.btnServerStart.addEventListener('click', () => post({ type: 'action', action: 'serverToggle' }));
  els.btnServerRestart.addEventListener('click', () => post({ type: 'action', action: 'serverRestart' }));
  els.btnExpoStart.addEventListener('click', () => post({ type: 'action', action: 'expoToggle', clearCache: els.chkExpoClearCache.checked }));
  els.btnExpoRestart.addEventListener('click', () => post({ type: 'action', action: 'expoRestart', clearCache: els.chkExpoClearCache.checked }));
  els.btnOpenFolder.addEventListener('click', () => post({ type: 'action', action: 'openFolder', tab: 'server' }));
  els.btnExpoOpenFolder.addEventListener('click', () => post({ type: 'action', action: 'openFolder', tab: 'expo' }));
  els.btnClearLog.addEventListener('click', () => {
    els.serverLogs.innerHTML = '';
    post({ type: 'action', action: 'clearLog', tab: 'server' });
  });
  els.btnExpoClearLog.addEventListener('click', () => {
    els.expoLogs.innerHTML = '';
    post({ type: 'action', action: 'clearLog', tab: 'expo' });
  });
  els.btnExpoQr.addEventListener('click', () => {
    if (expoState !== 'running' || !qrUrl) return;
    els.qrUrl.textContent = qrUrl;
    els.qrModal.classList.add('open');
  });
  els.btnCloseQr.addEventListener('click', () => els.qrModal.classList.remove('open'));
  els.btnServerQr.addEventListener('click', () => {
    if (serverState !== 'running') return;
    renderServerQr();
    els.serverQrModal.classList.add('open');
    post({ type: 'action', action: 'serverQrRefresh' });
  });
  els.btnServerQrRefresh.addEventListener('click', () => {
    if (serverState !== 'running') return;
    post({ type: 'action', action: 'serverQrRefresh' });
  });
  els.btnServerQrClose.addEventListener('click', () => els.serverQrModal.classList.remove('open'));
  els.btnCopyQr.addEventListener('click', () => {
    if (!qrUrl) return;
    post({ type: 'action', action: 'copyQr', url: qrUrl });
    els.btnCopyQr.textContent = 'Kopyalandı';
  });

  if (webview) {
    webview.addEventListener('message', (event) => {
      let msg = event.data;
      if (typeof msg === 'string') {
        try { msg = JSON.parse(msg); } catch { return; }
      }
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'state') {
        applyState(msg);
      } else if (msg.type === 'serverQr') {
        serverQr = { ok: Boolean(msg.ok), payload: msg.payload || '', qrBase64: msg.qrBase64 || '', message: msg.message || '' };
        renderServerQr();
      } else if (msg.type === 'log') {
        appendLog(msg.tab, msg.time, msg.message, msg.color);
      } else if (msg.type === 'clearLog') {
        const box = msg.tab === 'expo' ? els.expoLogs : els.serverLogs;
        box.innerHTML = '';
      } else if (msg.type === 'bulkLogs') {
        const box = msg.tab === 'expo' ? els.expoLogs : els.serverLogs;
        box.innerHTML = '';
        (msg.items || []).forEach((it) => appendLog(msg.tab, it.time, it.message, it.color));
      }
    });
  }

  renderServerQr();
  updateQrButtons();
  post({ type: 'ready' });
})();
