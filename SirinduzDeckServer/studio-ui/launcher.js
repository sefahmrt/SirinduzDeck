(function () {
  const webview = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const maxLines = 500;
  let qrUrl = '';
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

  function setStatus(pill, textEl, running) {
    pill.classList.toggle('active', Boolean(running));
    textEl.textContent = running ? 'Çalışıyor' : 'Durduruldu';
  }

  function setButtonRunning(btn, running) {
    btn.classList.toggle('running', Boolean(running));
    btn.textContent = running ? '■  Durdur' : '▶  Başlat';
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

  function applyState(msg) {
    if (typeof msg.port === 'number' && msg.ip) {
      els.serverInfo.textContent = `Port: ${msg.port}  •  IP: ${msg.ip}`;
    }
    if (typeof msg.serverRunning === 'boolean') {
      setStatus(els.serverStatus, els.serverStatusText, msg.serverRunning);
      setButtonRunning(els.btnServerStart, msg.serverRunning);
      els.btnServerRestart.disabled = !msg.serverRunning;
    }
    if (typeof msg.expoRunning === 'boolean') {
      setStatus(els.expoStatus, els.expoStatusText, msg.expoRunning);
      setButtonRunning(els.btnExpoStart, msg.expoRunning);
      els.btnExpoRestart.disabled = !msg.expoRunning;
    }
    if (typeof msg.developerMode === 'boolean') {
      els.expoCard.classList.toggle('hidden', !msg.developerMode);
      els.expoConsoleCard.classList.toggle('hidden', !msg.developerMode);
      els.topGrid.classList.toggle('single', !msg.developerMode);
      els.consoleGrid.classList.toggle('single', !msg.developerMode);
    }
    if ('qrUrl' in msg) {
      qrUrl = msg.qrUrl || '';
      els.btnExpoQr.classList.toggle('hidden', !qrUrl || !msg.expoRunning);
      if (msg.qrBase64) {
        els.qrImage.src = 'data:image/png;base64,' + msg.qrBase64;
      }
      els.qrUrl.textContent = qrUrl;
    }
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
    if (!qrUrl) return;
    els.qrUrl.textContent = qrUrl;
    els.qrModal.classList.add('open');
  });
  els.btnCloseQr.addEventListener('click', () => els.qrModal.classList.remove('open'));
  els.btnServerQr.addEventListener('click', () => {
    renderServerQr();
    els.serverQrModal.classList.add('open');
    post({ type: 'action', action: 'serverQrRefresh' });
  });
  els.btnServerQrRefresh.addEventListener('click', () => post({ type: 'action', action: 'serverQrRefresh' }));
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
  post({ type: 'ready' });
})();
