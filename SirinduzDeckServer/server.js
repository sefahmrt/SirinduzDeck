const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');

try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of envContent.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && !Object.prototype.hasOwnProperty.call(process.env, key)) {
        process.env[key] = val;
      }
    }
  }
} catch (e) {}
const {
  createActions,
  openTarget,
  getStats,
  getClipboard,
  setClipboard,
  startBackground,
  stopBackground,
} = require('./actions');
const { createMacroEngine } = require('./macroEngine');
const perfRouter = require('./perf');
const audioMixer = require('./audioMixer');
const { createDeviceStore, sanitizeDeviceId } = require('./deviceStore');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const TOKEN_FILE = path.join(__dirname, 'sirinduzdeck-token.txt');
const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function isLoopbackRequest(req) {
  const remoteIp = String((req && req.socket && req.socket.remoteAddress) || (req && req.ip) || '').trim();
  return LOOPBACK_IPS.has(remoteIp);
}

function graphHasRunCmd(graph) {
  if (!graph || !Array.isArray(graph.nodes)) return false;
  return graph.nodes.some((n) => n && typeof n.type === 'string' && n.type.trim().toLowerCase() === 'run_cmd');
}

function backupCorruptJsonFile(filePath, label) {
  try {
    if (!fs.existsSync(filePath)) return;
    const backupPath = `${filePath}.corrupt.${Date.now()}.bak`;
    try {
      fs.renameSync(filePath, backupPath);
    } catch (e) {
      fs.copyFileSync(filePath, backupPath);
    }
    console.error(`[${label}] Bozuk JSON yedeklendi:`, backupPath);
  } catch (e) {}
}

function loadJsonFileSafe(filePath, label) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    backupCorruptJsonFile(filePath, label);
    return null;
  }
}

function resolveServerToken() {
  const fromSirinduz = String(process.env.SIRINDUZ_TOKEN || '').trim();
  if (fromSirinduz) return fromSirinduz;
  const fromEnv = String(process.env.TOKEN || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const fromFile = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
    if (fromFile) return fromFile;
  } catch (e) {}
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(TOKEN_FILE, generated, 'utf8');
  } catch (e) {
    console.error('[token] Token dosyaya kaydedilemedi:', e.message);
  }
  return generated;
}

const TOKEN = resolveServerToken();
const TOKEN_BUFFER = Buffer.from(TOKEN, 'utf8');

function tokenMatches(candidate) {
  if (typeof candidate !== 'string' || !candidate) return false;
  const candidateBuffer = Buffer.from(candidate, 'utf8');
  if (candidateBuffer.length !== TOKEN_BUFFER.length) {
    crypto.timingSafeEqual(TOKEN_BUFFER, TOKEN_BUFFER);
    return false;
  }
  return crypto.timingSafeEqual(candidateBuffer, TOKEN_BUFFER);
}

function firstHeader(value) {
  return Array.isArray(value) ? value[0] : value;
}

function isRequestAuthorized(req, searchParams) {
  const headerToken = firstHeader(req.headers['x-sirinduz-token']);
  if (typeof headerToken === 'string' && tokenMatches(headerToken.trim())) return true;
  const authHeader = firstHeader(req.headers.authorization);
  if (typeof authHeader === 'string') {
    const m = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (m && tokenMatches(m[1].trim())) return true;
  }
  const queryToken = searchParams ? searchParams.get('token') : null;
  return tokenMatches(queryToken);
}

function isAllowedCorsOrigin(origin) {
  if (typeof origin !== 'string' || !origin) return false;
  if (origin.startsWith('chrome-extension://')) return true;
  return origin === `http://127.0.0.1:${PORT}` || origin === `http://localhost:${PORT}`;
}

const AUTH_EXEMPT_PATHS = new Set(['/ping', '/spotify/callback']);
const SCROLL_UP = 1;

let sysVolState = { level: null, muted: false, at: 0 };
const actionsMap = createActions({
  scrollUp: SCROLL_UP,
  onVolumeChanged: (level) => {
    sysVolState = { level, muted: level === 0, at: Date.now() };
  },
});

const deviceStore = createDeviceStore({
  sanitizeMacroGraph: (raw) => sanitizeMacroGraph(raw),
});

function getRequestDeviceId(req) {
  const raw = req && req.headers ? req.headers['x-device-id'] : '';
  const val = Array.isArray(raw) ? raw[0] : raw;
  return sanitizeDeviceId(typeof val === 'string' ? val : '') || '';
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const originAllowed = isAllowedCorsOrigin(origin);
  if (originAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Sirinduz-Token, X-Device-Id, x-device-id');
    res.setHeader('Access-Control-Expose-Headers', 'X-Profile-Updated-At');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(originAllowed ? 204 : 403);
  next();
});

app.get('/ping', (req, res) => {
  res.json({ ok: true, service: 'SirinduzDeckServer' });
});

app.use((req, res, next) => {
  if (!AUTH_EXEMPT_PATHS.has(req.path) && !isRequestAuthorized(req, new URLSearchParams(req.query && typeof req.query.token === 'string' ? { token: req.query.token } : {}))) {
    return res.status(401).json({ error: 'Yetkisiz erişim. Geçerli sunucu tokenı gerekli.' });
  }
  const deviceId = getRequestDeviceId(req);
  if (deviceId) {
    const touched = deviceStore.touchDevice(deviceId);
    if (touched && touched.profileUpdatedAt > 0) {
      res.setHeader('X-Profile-Updated-At', String(touched.profileUpdatedAt));
    }
  }
  next();
});

app.get('/studio/identity', (req, res) => {
  res.json({ ok: true, service: 'SirinduzDeckServer', pid: process.pid });
});

app.use(express.json({ limit: '16mb' }));
app.use(express.urlencoded({ extended: true, limit: '16mb' }));

app.use(perfRouter);

let shuttingDown = false;
const restartTimers = new Set();

function scheduleRestart(fn, ms) {
  if (shuttingDown) return;
  const id = setTimeout(() => {
    restartTimers.delete(id);
    if (!shuttingDown) fn();
  }, ms);
  restartTimers.add(id);
}

const MEDIA_PS = String.raw`
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]

$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
})[0]

function Await($op, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $null = $task.Wait(-1)
  return $task.Result
}

$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime]

function Get-Art($props) {
  try {
    if ($null -eq $props.Thumbnail) {
      if ($artTries -eq 1) { [Console]::Error.WriteLine('art: Thumbnail yok (uygulama kapak vermiyor)') }
      return ''
    }
    $rs = Await ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    $bytes = $null

    try {
      $asStreamM = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1
      } | Select-Object -First 1
      $stream = $asStreamM.Invoke($null, @($rs))
      $ms = New-Object System.IO.MemoryStream
      $stream.CopyTo($ms)
      $bytes = $ms.ToArray()
    } catch {
      if ($artTries -eq 1) { [Console]::Error.WriteLine('art yontem1 hata: ' + $_.Exception.Message) }
    }

    if ($null -eq $bytes -or $bytes.Length -eq 0) {
      try {
        $getIn = [Windows.Storage.Streams.IRandomAccessStream].GetMethod('GetInputStreamAt')
        $ins = $getIn.Invoke($rs, @([uint64]0))
        $reader = [Windows.Storage.Streams.DataReader].GetConstructors()[0].Invoke(@($ins))
        $n = Await ($reader.LoadAsync([uint32]5000000)) ([uint32])
        if ($n -gt 0) {
          $bytes = New-Object byte[] $n
          $reader.ReadBytes($bytes)
        }
      } catch {
        if ($artTries -eq 1) { [Console]::Error.WriteLine('art yontem2 hata: ' + $_.Exception.Message) }
      }
    }

    if ($null -eq $bytes -or $bytes.Length -eq 0) {
      if ($artTries -eq 1) { [Console]::Error.WriteLine('art: akis bos (uygulama kapagi Windows ile paylasmiyor)') }
      return ''
    }
    return [Convert]::ToBase64String($bytes)
  } catch {
    if ($artTries -eq 1) { [Console]::Error.WriteLine('art hata: ' + $_.Exception.Message) }
    return ''
  }
}

$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$lastKey = ''
$art = ''
$artTries = 0

while ($true) {
  $out = $null
  try {
    $s = $mgr.GetCurrentSession()
    if ($s) {
      $props = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $key = "$($props.Title)|$($props.Artist)"
      if ($key -ne $lastKey) { $lastKey = $key; $art = ''; $artTries = 0 }
      $sendArt = ''
      if (-not $art -and $artTries -lt 75) {
        $artTries++
        $art = Get-Art $props
        if ($art) { $sendArt = $art }
      }
      $status = $s.GetPlaybackInfo().PlaybackStatus.ToString()
      $tl = $s.GetTimelineProperties()
      $posNow = $tl.Position.TotalSeconds
      $durNow = ($tl.EndTime - $tl.StartTime).TotalSeconds
      if ($status -eq 'Playing') {
        $age = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds
        if ($age -gt 0 -and $age -lt 86400) { $posNow += $age }
      }
      if ($durNow -gt 0 -and $posNow -gt $durNow) { $posNow = $durNow }
      $out = @{
        has = $true
        key = $key
        title = [string]$props.Title
        artist = [string]$props.Artist
        app = [string]$s.SourceAppUserModelId
        playing = ($status -eq 'Playing')
        pos = [math]::Round($posNow, 3)
        dur = [math]::Round($durNow, 1)
        art = $sendArt
      }
    } else {
      $out = @{ has = $false }
    }
  } catch {
    $out = @{ has = $false }
  }
  [Console]::Out.WriteLine(($out | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 250
}
`;

let media = { has: false };
let lastKey = '';
let lastLyricsPrefetchKey = '';
let artBuf = null;
let artVer = '0';
let mediaBuf = '';
let mediaPs = null;
let lastMediaEmitAt = 0;
let mediaWatchdogTimer = null;
const MEDIA_WATCHDOG_TIMEOUT_MS = 8000;
const seekHold = { until: 0, pos: 0, at: 0 };

const ytLiveByTab = new Map();

function computeArtHash(buf) {
  if (!buf || !buf.length) return '0';
  return crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
}

let missCount = 0;
function handleMedia(d) {
  if (!d.has) {
    if (++missCount >= 4) media = { has: false };
    return;
  }
  missCount = 0;
  if (d.key !== lastKey) {
    lastKey = d.key;
    artBuf = null;
    artVer = '0';
  }
  if (d.art) {
    artBuf = Buffer.from(d.art, 'base64');
    artVer = computeArtHash(artBuf);
  }
  if (Date.now() < seekHold.until) {
    d.pos = Math.round((seekHold.pos + (d.playing ? (Date.now() - seekHold.at) / 1000 : 0)) * 1000) / 1000;
  }
  d.at = Date.now();
  media = d;

  const prefetchTitle = typeof d.title === 'string' ? d.title.trim() : '';
  const prefetchArtist = typeof d.artist === 'string' ? d.artist.trim() : '';
  const prefetchDur = Number(d.dur) || 0;
  if (
    prefetchTitle &&
    prefetchArtist &&
    prefetchDur > 10 &&
    !/^(google chrome|microsoft edge|firefox|brave|opera|vivaldi|arc|bilinmeyen sanatçı)$/i.test(prefetchArtist)
  ) {
    const prefetchKey = buildLyricsCacheKey(prefetchTitle, prefetchArtist, prefetchDur);
    if (
      prefetchKey !== lastLyricsPrefetchKey &&
      !lyricsCache.has(prefetchKey) &&
      !lyricsInFlight.has(prefetchKey)
    ) {
      lastLyricsPrefetchKey = prefetchKey;
      getOrFetchLyrics(prefetchTitle, prefetchArtist, prefetchDur).catch(() => {});
    }
  }
}

function startMediaWatchdog() {
  if (mediaWatchdogTimer) return;
  mediaWatchdogTimer = setInterval(() => {
    if (shuttingDown || !mediaPs || !lastMediaEmitAt) return;
    if (Date.now() - lastMediaEmitAt > MEDIA_WATCHDOG_TIMEOUT_MS) {
      console.error('[medya] Medya işçisi yanıt vermiyor, yeniden başlatılıyor.');
      const stalled = mediaPs;
      mediaPs = null;
      lastMediaEmitAt = 0;
      try {
        stalled.kill();
      } catch (e) {}
      scheduleRestart(startMediaWorker, 1000);
    }
  }, 2500);
  if (typeof mediaWatchdogTimer.unref === 'function') {
    mediaWatchdogTimer.unref();
  }
}

function startMediaWorker() {
  if (shuttingDown) return;
  try {
    const file = path.join(os.tmpdir(), 'sirinduzdeck-media.ps1');
    fs.writeFileSync(file, MEDIA_PS, 'utf8');
    mediaBuf = '';
    const ps = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
      { windowsHide: true }
    );
    mediaPs = ps;
    lastMediaEmitAt = Date.now();
    startMediaWatchdog();
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (chunk) => {
      mediaBuf += chunk;
      let i;
      while ((i = mediaBuf.indexOf('\n')) >= 0) {
        const line = mediaBuf.slice(0, i).replace(/^\uFEFF/, '').trim();
        mediaBuf = mediaBuf.slice(i + 1);
        if (!line) continue;
        try {
          lastMediaEmitAt = Date.now();
          handleMedia(JSON.parse(line));
        } catch (e) {}
      }
    });
    ps.stderr.setEncoding('utf8');
    ps.stderr.on('data', (e) => console.log('[medya]', e.trim()));
    ps.on('error', (err) => {
      console.error('[medya] İşçi hatası:', err && err.message ? err.message : err);
    });
    ps.on('exit', () => {
      if (mediaPs === ps) {
        mediaPs = null;
        lastMediaEmitAt = 0;
      }
      scheduleRestart(startMediaWorker, 2000);
    });
  } catch (e) {
    console.error('[medya] İşçi başlatılamadı:', e && e.message ? e.message : e);
    mediaPs = null;
    lastMediaEmitAt = 0;
    scheduleRestart(startMediaWorker, 3000);
  }
}

const BRIGHT_PS = String.raw`
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    if ($line.StartsWith('=')) {
      $new = [Math]::Max(0, [Math]::Min(100, [int]$line.Substring(1)))
    } else {
      $delta = [int]$line
      $cur = (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness | Select-Object -First 1).CurrentBrightness
      $new = [Math]::Max(0, [Math]::Min(100, $cur + $delta))
    }
    Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$new } | Out-Null
  } catch {}
  [Console]::Out.WriteLine('ok')
  [Console]::Out.Flush()
}
`;

let brightPs = null;
let brightPending = 0;

function startBrightnessWorker() {
  if (shuttingDown) return;
  try {
    const file = path.join(os.tmpdir(), 'sirinduzdeck-brightness.ps1');
    fs.writeFileSync(file, BRIGHT_PS, 'utf8');
    brightPending = 0;
    const ps = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
      { windowsHide: true }
    );
    brightPs = ps;
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (chunk) => {
      const n = (chunk.match(/ok/g) || []).length;
      brightPending = Math.max(0, brightPending - n);
    });
    ps.stdin.on('error', () => {});
    ps.on('error', (err) => {
      console.error('[parlaklık] İşçi hatası:', err && err.message ? err.message : err);
    });
    ps.on('exit', () => {
      if (brightPs === ps) brightPs = null;
      scheduleRestart(startBrightnessWorker, 2000);
    });
  } catch (e) {
    console.error('[parlaklık] İşçi başlatılamadı:', e && e.message ? e.message : e);
    brightPs = null;
    scheduleRestart(startBrightnessWorker, 3000);
  }
}

function changeBrightness(delta) {
  if (!brightPs) return;
  if (brightPending >= 2) return;
  brightPending++;
  brightPs.stdin.write(`${delta}\n`);
}

function setBrightness(value) {
  if (!brightPs) return 'Parlaklık servisi hazır değil';
  brightPending++;
  brightPs.stdin.write(`=${value}\n`);
  return `Parlaklık %${value}`;
}

const MAX_ICON_DATA_LEN = 5 * 1024 * 1024;

function sanitizeIconValue(val, fallback) {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed)) {
    return trimmed.length <= MAX_ICON_DATA_LEN ? trimmed : fallback;
  }
  return trimmed.slice(0, 120);
}

function sanitizeImageData(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed) && trimmed.length <= MAX_ICON_DATA_LEN) {
    return trimmed;
  }
  return '';
}

const MACROS_FILE = path.join(__dirname, 'macros.json');
let savedMacros = [];

function resolveMacroById(req, macroId) {
  if (!macroId) return null;
  const reqDeviceId = getRequestDeviceId(req);
  const fromDevice = deviceStore.findMacro(reqDeviceId, macroId);
  if (fromDevice) return fromDevice;
  return savedMacros.find((m) => m.id === macroId) || null;
}

const macroEngine = createMacroEngine({
  actionsMap,
  openTarget,
  getClipboard,
  setClipboard,
  setBrightness,
  changeBrightness,
  getMacros: () => {
    const byId = new Map();
    savedMacros.forEach((m) => {
      if (m && m.id) byId.set(m.id, m);
    });
    deviceStore.getAllMacros().forEach((m) => {
      if (m && m.id) byId.set(m.id, m);
    });
    return Array.from(byId.values());
  },
});

function sanitizeMacroGraph(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().slice(0, 80);
  if (!id) return null;
  const name = String(raw.name || 'Yeni Makro').trim().slice(0, 60) || 'Yeni Makro';
  const icon = sanitizeIconValue(raw.icon, 'git-network-outline');
  const customIcon = sanitizeImageData(raw.customIcon);
  const color = typeof raw.color === 'string' && raw.color.trim() ? raw.color.trim().slice(0, 24) : '#3b82f6';
  const repeatInfinite = Boolean(raw.repeatInfinite);
  const rawRepeatDelay = Number(raw.repeatDelayMs);
  const repeatDelayMs = Number.isFinite(rawRepeatDelay) ? Math.max(15, Math.min(60000, Math.round(rawRepeatDelay))) : 100;
  const nodes = Array.isArray(raw.nodes)
    ? raw.nodes
        .slice(0, 300)
        .map((n) => {
          if (!n || typeof n !== 'object') return null;
          const nid = String(n.id || '').trim().slice(0, 80);
          const type = String(n.type || '').trim().slice(0, 50);
          if (!nid || !type) return null;
          const x = Number.isFinite(Number(n.x)) ? Math.round(Number(n.x)) : 0;
          const y = Number.isFinite(Number(n.y)) ? Math.round(Number(n.y)) : 0;
          const params = n.params && typeof n.params === 'object' && !Array.isArray(n.params) ? n.params : {};
          return { id: nid, type, x, y, params };
        })
        .filter(Boolean)
    : [];
  const edges = Array.isArray(raw.edges)
    ? raw.edges
        .slice(0, 600)
        .map((e, idx) => {
          if (!e || typeof e !== 'object') return null;
          const fromNode = String(e.fromNode || '').trim().slice(0, 80);
          const toNode = String(e.toNode || '').trim().slice(0, 80);
          if (!fromNode || !toNode || fromNode === toNode) return null;
          const fromPin = String(e.fromPin || 'out').trim().slice(0, 30);
          const toPin = String(e.toPin || 'in').trim().slice(0, 30);
          const eid = String(e.id || `e_${idx}_${fromNode}_${fromPin}_${toNode}`).trim().slice(0, 120);
          return { id: eid, fromNode, fromPin, toNode, toPin };
        })
        .filter(Boolean)
    : [];
  return { id, name, icon, ...(customIcon ? { customIcon } : {}), color, repeatInfinite, repeatDelayMs, nodes, edges };
}

{
  const rawMacros = loadJsonFileSafe(MACROS_FILE, 'macros');
  const list = Array.isArray(rawMacros) ? rawMacros : (rawMacros && Array.isArray(rawMacros.macros) ? rawMacros.macros : []);
  savedMacros = list.map(sanitizeMacroGraph).filter(Boolean);
}

function persistMacros(list) {
  const tmp = MACROS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ macros: list }, null, 2), 'utf8');
  fs.renameSync(tmp, MACROS_FILE);
  savedMacros = list;
}

const SEEK_PS = String.raw`
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
})[0]
function Await($op, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $null = $task.Wait(-1)
  return $task.Result
}
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $sec = [double]::Parse($line.Trim(), [System.Globalization.CultureInfo]::InvariantCulture)
    $s = $mgr.GetCurrentSession()
    if ($s) {
      $start = $s.GetTimelineProperties().StartTime.Ticks
      $ticks = [long]($start + [TimeSpan]::FromSeconds($sec).Ticks)
      $ok = Await ($s.TryChangePlaybackPositionAsync($ticks)) ([bool])
      [Console]::Error.WriteLine('seek ' + $sec + ' -> ' + $ok)
    }
  } catch {
    [Console]::Error.WriteLine('seek hata: ' + $_.Exception.Message)
  }
}
`;

let seekPs = null;

function startSeekWorker() {
  if (shuttingDown) return;
  try {
    const file = path.join(os.tmpdir(), 'sirinduzdeck-seek.ps1');
    fs.writeFileSync(file, SEEK_PS, 'utf8');
    const ps = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
      { windowsHide: true }
    );
    seekPs = ps;
    ps.stderr.setEncoding('utf8');
    ps.stderr.on('data', (e) => console.log('[seek]', e.trim()));
    ps.stdin.on('error', () => {});
    ps.on('error', (err) => {
      console.error('[seek] İşçi hatası:', err && err.message ? err.message : err);
    });
    ps.on('exit', () => {
      if (seekPs === ps) seekPs = null;
      scheduleRestart(startSeekWorker, 2000);
    });
  } catch (e) {
    console.error('[seek] İşçi başlatılamadı:', e && e.message ? e.message : e);
    seekPs = null;
    scheduleRestart(startSeekWorker, 3000);
  }
}

app.get('/control', async (req, res) => {
  const action = String(req.query.action || '');

  try {
    let message;
    if (action === 'vol_set') {
      const rawVal = req.query.val;
      if (rawVal !== undefined && rawVal !== '') {
        const val = parseInt(rawVal, 10);
        if (!isNaN(val)) {
          message = await actionsMap.vol_set(val);
        }
      }
    } else if (action === 'open_target') {
      message = await actionsMap.open_target(req.query.target);
    } else if (action === 'run_macro') {
      const macroId = String(req.query.macroId || '').trim();
      const targetMacro = resolveMacroById(req, macroId);
      if (!targetMacro) return res.status(404).send({ status: 'error', message: 'Makro bulunamadı' });
      macroEngine.runGraph(targetMacro);
      message = `${targetMacro.name} başlatıldı`;
    } else if (Object.prototype.hasOwnProperty.call(actionsMap, action)) {
      message = await actionsMap[action]();
    } else {
      switch (action) {
        case 'bright_up':
          changeBrightness(5);
          break;
        case 'bright_down':
          changeBrightness(-5);
          break;
        case 'bright_min':
          message = setBrightness(0);
          break;
        case 'bright_mid':
          message = setBrightness(50);
          break;
        case 'bright_max':
          message = setBrightness(100);
          break;
        case 'bright_set': {
          const bVal = parseInt(req.query.val, 10);
          if (!isNaN(bVal)) {
            message = setBrightness(Math.max(0, Math.min(100, bVal)));
          }
          break;
        }
        default:
          console.log('Bilinmeyen komut:', action);
          return res.send({ status: 'unknown', message: 'Komut tanımlı değil' });
      }
    }
    if (typeof message === 'string' && message) return res.send({ status: 'success', message });
    res.send({ status: 'success' });
  } catch (e) {
    console.error('Komut işleme hatası:', action, e && e.message ? e.message : e);
    res.send({ status: 'error', message: e && e.message ? e.message : 'Komut çalıştırılamadı' });
  }
});

app.post('/open-target', async (req, res) => {
  const target = req.body && req.body.target;
  try {
    const message = await actionsMap.open_target(target);
    res.json({ ok: true, status: 'success', message });
  } catch (e) {
    res.status(400).json({ ok: false, status: 'error', message: e && e.message ? e.message : 'Hedef açılamadı' });
  }
});

const CLIPBOARD_MEDIA_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.gif', '.mp4', '.mov']);
const CLIPBOARD_MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.csv': 'text/csv; charset=utf-8',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};
let clipboardFileMap = new Map();

app.get('/clipboard', async (req, res) => {
  try {
    const data = await getClipboard();
    if (data.type === 'files') {
      clipboardFileMap = new Map();
      const safeFiles = (Array.isArray(data.files) ? data.files : []).map((f, idx) => {
        const id = `${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 8)}`;
        const ext = String(f.ext || path.extname(f.name || '')).toLowerCase();
        clipboardFileMap.set(id, {
          id,
          path: f.path,
          name: f.name,
          size: f.size,
          ext,
        });
        return {
          id,
          name: f.name,
          size: f.size,
          ext,
          isMedia: CLIPBOARD_MEDIA_EXTS.has(ext),
        };
      });
      return res.json({
        ok: true,
        type: 'files',
        files: safeFiles,
        skippedFolders: Number(data.skippedFolders) || 0,
      });
    }
    res.json({
      ok: true,
      type: data.type || 'text',
      text: typeof data.text === 'string' ? data.text : '',
      imageBase64: data.imageBase64 || null,
      mime: data.mime || null,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'PC panosu okunamadı' });
  }
});

app.get('/clipboard/file/:id', (req, res) => {
  const id = String(req.params.id || '');
  const entry = clipboardFileMap.get(id);
  if (!entry || !entry.path) {
    return res.status(404).json({ ok: false, error: 'Dosya bulunamadı' });
  }
  try {
    if (!fs.existsSync(entry.path)) {
      return res.status(404).json({ ok: false, error: 'Dosya artık mevcut değil' });
    }
    const stat = fs.statSync(entry.path);
    if (!stat.isFile()) {
      return res.status(404).json({ ok: false, error: 'Geçersiz dosya' });
    }
    const ext = (entry.ext || path.extname(entry.name || '')).toLowerCase();
    const contentType = CLIPBOARD_MIME_TYPES[ext] || 'application/octet-stream';
    const asciiName = String(entry.name || 'dosya').replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const encodedName = encodeURIComponent(entry.name || 'dosya');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`);
    const stream = fs.createReadStream(entry.path);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Dosya okunamadı' });
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  } catch (e) {
    if (!res.headersSent) {
      res.status(500).json({ ok: false, error: 'Dosya okunamadı' });
    }
  }
});

app.post('/clipboard', async (req, res) => {
  const body = req.body || {};
  const hasImage = typeof body.imageBase64 === 'string' && body.imageBase64.length > 0;
  const hasText = typeof body.text === 'string';
  if (!hasImage && !hasText) {
    return res.status(400).json({ ok: false, error: 'Geçersiz pano verisi' });
  }
  try {
    if (hasImage) {
      await setClipboard({ imageBase64: body.imageBase64 });
    } else {
      await setClipboard({ text: body.text });
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'PC panosuna yazılamadı' });
  }
});

const TABS_FILE = path.join(__dirname, 'sirinduzdeck-tabs.json');
let customTabs = [];
{
  const d = loadJsonFileSafe(TABS_FILE, 'tabs');
  if (d && Array.isArray(d.tabs)) customTabs = d.tabs;
}

app.get('/tabs', (req, res) => {
  res.json({ tabs: customTabs });
});

app.post('/tabs', express.json({ limit: '16mb' }), (req, res) => {
  const raw = req.body && req.body.tabs;
  if (!Array.isArray(raw)) return res.send({ status: 'error', message: 'Geçersiz veri' });
  const tabs = raw
    .slice(0, 60)
    .map((x) => {
      const tabCustomIcon = sanitizeImageData(x && x.customIcon);
      return {
        id: String((x && x.id) || '').slice(0, 40),
        title: String((x && x.title) || 'Sekme').slice(0, 40),
        icon: sanitizeIconValue(x && x.icon, 'star-outline'),
        ...(tabCustomIcon ? { customIcon: tabCustomIcon } : {}),
        items: Array.isArray(x && x.items)
          ? x.items
              .map((i) => {
                if (typeof i === 'string') return i.slice(0, 60);
                if (i && typeof i === 'object' && i.action === 'open_target') {
                  const target = typeof i.target === 'string' ? i.target.trim().slice(0, 500) : '';
                  if (!target) return null;
                  const id = typeof i.id === 'string' && i.id.trim() ? i.id.trim().slice(0, 60) : 'ot_' + Date.now().toString(36);
                  const label = typeof i.label === 'string' && i.label.trim() ? i.label.trim().slice(0, 40) : 'Kısayol';
                  const icon = sanitizeIconValue(i.icon, 'open-outline');
                  const customIcon = sanitizeImageData(i.customIcon);
                  const color = typeof i.color === 'string' && i.color.trim() ? i.color.trim().slice(0, 24) : '';
                  return {
                    id,
                    action: 'open_target',
                    target,
                    label,
                    icon,
                    ...(customIcon ? { customIcon } : {}),
                    ...(color ? { color } : {}),
                  };
                }
                if (i && typeof i === 'object' && i.action === 'run_macro') {
                  const macroId = typeof i.macroId === 'string' ? i.macroId.trim().slice(0, 80) : '';
                  if (!macroId) return null;
                  const id = typeof i.id === 'string' && i.id.trim() ? i.id.trim().slice(0, 60) : 'mc_' + Date.now().toString(36);
                  const label = typeof i.label === 'string' && i.label.trim() ? i.label.trim().slice(0, 40) : 'Makro';
                  const icon = sanitizeIconValue(i.icon, 'git-network-outline');
                  const customIcon = sanitizeImageData(i.customIcon);
                  const color = typeof i.color === 'string' && i.color.trim() ? i.color.trim().slice(0, 24) : '';
                  return {
                    id,
                    action: 'run_macro',
                    macroId,
                    label,
                    icon,
                    ...(customIcon ? { customIcon } : {}),
                    ...(color ? { color } : {}),
                  };
                }
                if (i && typeof i === 'object' && typeof i.action === 'string' && i.action.trim()) {
                  const act = i.action.trim().slice(0, 60);
                  const id = typeof i.id === 'string' && i.id.trim() ? i.id.trim().slice(0, 60) : 'cb_' + Date.now().toString(36);
                  const label = typeof i.label === 'string' && i.label.trim() ? i.label.trim().slice(0, 40) : '';
                  const icon = sanitizeIconValue(i.icon, '');
                  const customIcon = sanitizeImageData(i.customIcon);
                  const color = typeof i.color === 'string' && i.color.trim() ? i.color.trim().slice(0, 24) : '';
                  return {
                    id,
                    action: act,
                    ...(label ? { label } : {}),
                    ...(icon ? { icon } : {}),
                    ...(customIcon ? { customIcon } : {}),
                    ...(color ? { color } : {}),
                  };
                }
                return null;
              })
              .filter(Boolean)
              .slice(0, 300)
          : [],
      };
    })
    .filter((x) => x.id);
  try {
    const tmp = TABS_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ tabs }, null, 2), 'utf8');
    fs.renameSync(tmp, TABS_FILE);
    customTabs = tabs;
    res.send({ status: 'success' });
  } catch (e) {
    console.error('Sekmeler kaydedilemedi:', e.message);
    res.send({ status: 'error', message: 'Dosyaya yazılamadı' });
  }
});

const SETTINGS_FILE = path.join(__dirname, 'sirinduzdeck-settings.json');
let appSettings = null;
{
  const d = loadJsonFileSafe(SETTINGS_FILE, 'settings');
  if (d && typeof d === 'object' && d.settings && typeof d.settings === 'object') appSettings = d.settings;
}

app.get('/settings', (req, res) => {
  res.json({ settings: appSettings });
});

app.post('/settings', (req, res) => {
  const incoming = req.body && req.body.settings;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return res.send({ status: 'error', message: 'Geçersiz veri' });
  }
  try {
    const json = JSON.stringify({ settings: incoming }, null, 2);
    if (json.length > 60000) return res.send({ status: 'error', message: 'Ayarlar çok büyük' });
    const tmp = SETTINGS_FILE + '.tmp';
    fs.writeFileSync(tmp, json, 'utf8');
    fs.renameSync(tmp, SETTINGS_FILE);
    appSettings = incoming;
    res.send({ status: 'success' });
  } catch (e) {
    console.error('Ayarlar kaydedilemedi:', e.message);
    res.send({ status: 'error', message: 'Dosyaya yazılamadı' });
  }
});

const MOUSE_PS = String.raw`
Add-Type -TypeDefinition @'
using System;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading;
using System.Diagnostics;

public static class DeckMouse {
  [StructLayout(LayoutKind.Sequential)]
  struct INPUT {
    public uint type;
    public MOUSEINPUT mi;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct MOUSEINPUT {
    public int dx;
    public int dy;
    public uint mouseData;
    public uint dwFlags;
    public uint time;
    public IntPtr dwExtraInfo;
  }

  [DllImport("user32.dll", SetLastError = true)]
  static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

  [DllImport("winmm.dll")]
  static extern uint timeBeginPeriod(uint ms);

  [DllImport("winmm.dll")]
  static extern uint timeEndPeriod(uint ms);

  const uint INPUT_MOUSE = 0;
  const uint MOUSEEVENTF_MOVE = 0x0001;
  const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
  const uint MOUSEEVENTF_LEFTUP = 0x0004;
  const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
  const uint MOUSEEVENTF_RIGHTUP = 0x0010;
  const uint MOUSEEVENTF_MIDDLEDOWN = 0x0020;
  const uint MOUSEEVENTF_MIDDLEUP = 0x0040;
  const uint MOUSEEVENTF_WHEEL = 0x0800;

  static readonly int INPUT_SIZE = Marshal.SizeOf(typeof(INPUT));
  static readonly INPUT[] singleInput = new INPUT[1];
  static readonly INPUT[] clickInputs = new INPUT[2];
  static readonly object gate = new object();
  static readonly AutoResetEvent wake = new AutoResetEvent(false);
  static double pendX = 0;
  static double pendY = 0;
  static Thread pump = null;
  const double STEP_MS = 4.0;
  const double WINDOW_MS = 14.0;

  static int Whole(double v) {
    return (int)Math.Truncate(v);
  }

  static void FlushPending() {
    int ix = Whole(pendX);
    int iy = Whole(pendY);
    if (ix != 0 || iy != 0) {
      pendX -= ix;
      pendY -= iy;
      SendOne(ix, iy, 0, MOUSEEVENTF_MOVE);
    }
  }

  static void PumpLoop() {
    Stopwatch sw = Stopwatch.StartNew();
    double next = 0;
    while (true) {
      bool idle;
      lock (gate) {
        idle = Math.Abs(pendX) < 1.0 && Math.Abs(pendY) < 1.0;
      }
      if (idle) {
        wake.WaitOne();
        next = sw.Elapsed.TotalMilliseconds;
        continue;
      }
      double wait = next - sw.Elapsed.TotalMilliseconds;
      if (wait > 0.5) Thread.Sleep((int)wait);
      next = sw.Elapsed.TotalMilliseconds + STEP_MS;
      lock (gate) {
        double share = STEP_MS / WINDOW_MS;
        int ix = Whole(pendX * share);
        int iy = Whole(pendY * share);
        if (ix == 0 && Math.Abs(pendX) >= 1.0) ix = pendX > 0 ? 1 : -1;
        if (iy == 0 && Math.Abs(pendY) >= 1.0) iy = pendY > 0 ? 1 : -1;
        if (ix != 0 || iy != 0) {
          pendX -= ix;
          pendY -= iy;
          SendOne(ix, iy, 0, MOUSEEVENTF_MOVE);
        }
      }
    }
  }

  static void StartPump() {
    if (pump != null) return;
    pump = new Thread(PumpLoop);
    pump.IsBackground = true;
    pump.Priority = ThreadPriority.AboveNormal;
    pump.Start();
  }

  static void SendOne(int dx, int dy, uint data, uint flags) {
    singleInput[0].type = INPUT_MOUSE;
    singleInput[0].mi.dx = dx;
    singleInput[0].mi.dy = dy;
    singleInput[0].mi.mouseData = data;
    singleInput[0].mi.dwFlags = flags;
    singleInput[0].mi.time = 0;
    singleInput[0].mi.dwExtraInfo = IntPtr.Zero;
    SendInput(1, singleInput, INPUT_SIZE);
  }

  public static void Move(int dx, int dy) {
    lock (gate) {
      pendX += dx;
      pendY += dy;
    }
    wake.Set();
  }

  public static void Down(int btn) {
    uint f = btn == 1 ? MOUSEEVENTF_RIGHTDOWN : (btn == 2 ? MOUSEEVENTF_MIDDLEDOWN : MOUSEEVENTF_LEFTDOWN);
    lock (gate) {
      FlushPending();
      SendOne(0, 0, 0, f);
    }
  }

  public static void Up(int btn) {
    uint f = btn == 1 ? MOUSEEVENTF_RIGHTUP : (btn == 2 ? MOUSEEVENTF_MIDDLEUP : MOUSEEVENTF_LEFTUP);
    lock (gate) {
      FlushPending();
      SendOne(0, 0, 0, f);
    }
  }

  public static void Click(int btn) {
    uint downF = btn == 1 ? MOUSEEVENTF_RIGHTDOWN : (btn == 2 ? MOUSEEVENTF_MIDDLEDOWN : MOUSEEVENTF_LEFTDOWN);
    uint upF = btn == 1 ? MOUSEEVENTF_RIGHTUP : (btn == 2 ? MOUSEEVENTF_MIDDLEUP : MOUSEEVENTF_LEFTUP);
    clickInputs[0].type = INPUT_MOUSE;
    clickInputs[0].mi.dx = 0;
    clickInputs[0].mi.dy = 0;
    clickInputs[0].mi.mouseData = 0;
    clickInputs[0].mi.dwFlags = downF;
    clickInputs[0].mi.time = 0;
    clickInputs[0].mi.dwExtraInfo = IntPtr.Zero;
    clickInputs[1].type = INPUT_MOUSE;
    clickInputs[1].mi.dx = 0;
    clickInputs[1].mi.dy = 0;
    clickInputs[1].mi.mouseData = 0;
    clickInputs[1].mi.dwFlags = upF;
    clickInputs[1].mi.time = 0;
    clickInputs[1].mi.dwExtraInfo = IntPtr.Zero;
    lock (gate) {
      FlushPending();
      SendInput(2, clickInputs, INPUT_SIZE);
    }
  }

  public static void Wheel(int delta) {
    lock (gate) {
      FlushPending();
      SendOne(0, 0, unchecked((uint)delta), MOUSEEVENTF_WHEEL);
    }
  }

  public static void RunLoop() {
    timeBeginPeriod(1);
    try {
      RunLoopInner();
    } finally {
      timeEndPeriod(1);
    }
  }

  static void RunLoopInner() {
    StartPump();
    Console.Out.WriteLine("READY");
    Console.Out.Flush();
    string line;
    while ((line = Console.In.ReadLine()) != null) {
      if (line.Length < 3) continue;
      char cmd = line[0];
      if (cmd == 'M') {
        int sp = line.IndexOf(' ', 2);
        if (sp > 2) {
          int dx, dy;
          if (int.TryParse(line.Substring(2, sp - 2), NumberStyles.Integer, CultureInfo.InvariantCulture, out dx) &&
              int.TryParse(line.Substring(sp + 1), NumberStyles.Integer, CultureInfo.InvariantCulture, out dy)) {
            Move(dx, dy);
          }
        }
      } else if (cmd == 'W') {
        int delta;
        if (int.TryParse(line.Substring(2), NumberStyles.Integer, CultureInfo.InvariantCulture, out delta)) {
          Wheel(delta);
        }
      } else if (cmd == 'C' || cmd == 'D' || cmd == 'U') {
        char b = line[2];
        int btn = b == 'R' ? 1 : (b == 'M' ? 2 : 0);
        if (cmd == 'C') Click(btn);
        else if (cmd == 'D') Down(btn);
        else Up(btn);
      }
    }
  }
}
'@
[DeckMouse]::RunLoop()
`;

const MOUSE_MAX_MOVE = 4000;
const MOUSE_MAX_WHEEL = 2400;
const MOUSE_MAX_QUEUE = 128;
const HTTP_MOUSE_HOLD_TIMEOUT_MS = 10000;

let mousePs = null;
let mouseReady = false;
let mouseEverStarted = false;
let mouseWritePaused = false;
let mouseBatching = false;
let mouseStdoutBuf = '';
const mouseQueue = [];
const httpHeldButtonTimers = new Map();

function refreshHttpHeldButtons() {
  for (const [btn, timer] of httpHeldButtonTimers.entries()) {
    clearTimeout(timer);
    const nextTimer = setTimeout(() => {
      httpHeldButtonTimers.delete(btn);
      enqueueMouseLine(`U ${btn}`);
    }, HTTP_MOUSE_HOLD_TIMEOUT_MS);
    if (typeof nextTimer.unref === 'function') nextTimer.unref();
    httpHeldButtonTimers.set(btn, nextTimer);
  }
}

function markHttpButtonDown(btn) {
  const prev = httpHeldButtonTimers.get(btn);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => {
    httpHeldButtonTimers.delete(btn);
    enqueueMouseLine(`U ${btn}`);
  }, HTTP_MOUSE_HOLD_TIMEOUT_MS);
  if (typeof timer.unref === 'function') timer.unref();
  httpHeldButtonTimers.set(btn, timer);
}

function clearHttpButtonDown(btn) {
  const prev = httpHeldButtonTimers.get(btn);
  if (prev) {
    clearTimeout(prev);
    httpHeldButtonTimers.delete(btn);
  }
}

function clearAllHttpHeldButtons() {
  for (const [, timer] of httpHeldButtonTimers.entries()) {
    clearTimeout(timer);
  }
  httpHeldButtonTimers.clear();
}

function clampMouseInt(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

function normalizeMouseButton(value) {
  if (value === undefined || value === null || value === '') return 'L';
  const raw = String(value).trim().toLowerCase();
  if (raw === 'left' || raw === 'l') return 'L';
  if (raw === 'right' || raw === 'r') return 'R';
  if (raw === 'middle' || raw === 'm') return 'M';
  return null;
}

function flushMouseQueue() {
  if (!mouseReady || mouseWritePaused || !mousePs || !mousePs.stdin || !mousePs.stdin.writable) return;
  if (!mouseQueue.length) return;
  const batch = mouseQueue.splice(0, mouseQueue.length).join('\n') + '\n';
  try {
    const ok = mousePs.stdin.write(batch);
    if (!ok) mouseWritePaused = true;
  } catch (e) {}
}

function startMouseWorker() {
  if (shuttingDown || mousePs) return;
  mouseReady = false;
  mouseWritePaused = false;
  mouseStdoutBuf = '';
  try {
    const file = path.join(os.tmpdir(), 'sirinduzdeck-mouse.ps1');
    fs.writeFileSync(file, MOUSE_PS, 'utf8');
    const ps = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', file],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
    );
    mousePs = ps;
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (chunk) => {
      mouseStdoutBuf += chunk;
      let i;
      while ((i = mouseStdoutBuf.indexOf('\n')) >= 0) {
        const line = mouseStdoutBuf.slice(0, i).replace(/^\uFEFF/, '').trim();
        mouseStdoutBuf = mouseStdoutBuf.slice(i + 1);
        if (line === 'READY' && mousePs === ps) {
          mouseReady = true;
          flushMouseQueue();
        }
      }
    });
    ps.stderr.setEncoding('utf8');
    ps.stderr.on('data', (e) => {
      const msg = String(e || '').trim();
      if (msg) console.log('[fare]', msg.slice(0, 300));
    });
    ps.stdin.on('drain', () => {
      if (mousePs === ps) {
        mouseWritePaused = false;
        flushMouseQueue();
      }
    });
    ps.stdin.on('error', () => {});
    ps.on('error', (err) => {
      console.error('[fare] İşçi hatası:', err && err.message ? err.message : err);
    });
    ps.on('exit', () => {
      if (mousePs === ps) {
        mousePs = null;
        mouseReady = false;
        mouseWritePaused = false;
      }
      if (!shuttingDown && mouseEverStarted) {
        scheduleRestart(startMouseWorker, 1000);
      }
    });
  } catch (e) {
    console.error('[fare] İşçi başlatılamadı:', e && e.message ? e.message : e);
    mousePs = null;
    mouseReady = false;
    mouseWritePaused = false;
    if (!shuttingDown && mouseEverStarted) {
      scheduleRestart(startMouseWorker, 2000);
    }
  }
}

function ensureMouseWorker() {
  if (shuttingDown) return;
  mouseEverStarted = true;
  if (!mousePs) startMouseWorker();
}

function pushMouseQueueLine(line) {
  const len = mouseQueue.length;
  if (len > 0) {
    const prev = mouseQueue[len - 1];
    if (line.charCodeAt(0) === 77 && prev.charCodeAt(0) === 77) {
      const prevSp = prev.indexOf(' ', 2);
      const nextSp = line.indexOf(' ', 2);
      const sumDx = Number(prev.slice(2, prevSp)) + Number(line.slice(2, nextSp));
      const sumDy = Number(prev.slice(prevSp + 1)) + Number(line.slice(nextSp + 1));
      if (
        Number.isFinite(sumDx) &&
        Number.isFinite(sumDy) &&
        Math.abs(sumDx) <= MOUSE_MAX_MOVE &&
        Math.abs(sumDy) <= MOUSE_MAX_MOVE
      ) {
        if (sumDx === 0 && sumDy === 0) {
          mouseQueue.pop();
        } else {
          mouseQueue[len - 1] = `M ${sumDx} ${sumDy}`;
        }
        return;
      }
    } else if (line.charCodeAt(0) === 87 && prev.charCodeAt(0) === 87) {
      const sumDelta = Number(prev.slice(2)) + Number(line.slice(2));
      if (Number.isFinite(sumDelta) && Math.abs(sumDelta) <= MOUSE_MAX_WHEEL) {
        if (sumDelta === 0) {
          mouseQueue.pop();
        } else {
          mouseQueue[len - 1] = `W ${sumDelta}`;
        }
        return;
      }
    }
  }
  if (mouseQueue.length >= MOUSE_MAX_QUEUE) {
    if (mouseQueue[0].charCodeAt(0) === 77 && mouseQueue.length > 1) {
      const idx = mouseQueue.findIndex((item, i) => i > 0 && item.charCodeAt(0) === 77);
      if (idx > 0) {
        const a = mouseQueue.shift();
        const b = mouseQueue[idx - 1];
        const aSp = a.indexOf(' ', 2);
        const bSp = b.indexOf(' ', 2);
        const mergedDx = clampMouseInt(Number(a.slice(2, aSp)) + Number(b.slice(2, bSp)), -MOUSE_MAX_MOVE, MOUSE_MAX_MOVE);
        const mergedDy = clampMouseInt(Number(a.slice(aSp + 1)) + Number(b.slice(bSp + 1)), -MOUSE_MAX_MOVE, MOUSE_MAX_MOVE);
        if (mergedDx !== null && mergedDy !== null) {
          mouseQueue[idx - 1] = `M ${mergedDx} ${mergedDy}`;
        }
      } else {
        mouseQueue.splice(1, 1);
      }
    } else {
      mouseQueue.shift();
    }
  }
  mouseQueue.push(line);
}

function enqueueMouseLine(line) {
  ensureMouseWorker();
  if (!mouseBatching && mouseReady && !mouseWritePaused && mouseQueue.length === 0 && mousePs && mousePs.stdin && mousePs.stdin.writable) {
    try {
      const ok = mousePs.stdin.write(line + '\n');
      if (!ok) mouseWritePaused = true;
      return;
    } catch (e) {}
  }
  pushMouseQueueLine(line);
  if (!mouseBatching) flushMouseQueue();
}

function handleCompactMouseLine(rawLine, heldButtons = null) {
  const line = rawLine.trim();
  if (line.length < 3) return false;
  if (line.charCodeAt(1) !== 32) return false;
  const cmd = line.charCodeAt(0);
  if (cmd === 77 || cmd === 109) {
    const sp = line.indexOf(' ', 2);
    if (sp <= 2) return false;
    const dx = clampMouseInt(line.slice(2, sp), -MOUSE_MAX_MOVE, MOUSE_MAX_MOVE);
    const dy = clampMouseInt(line.slice(sp + 1), -MOUSE_MAX_MOVE, MOUSE_MAX_MOVE);
    if (dx === null || dy === null) return false;
    if (dx !== 0 || dy !== 0) enqueueMouseLine(`M ${dx} ${dy}`);
    return true;
  }
  if (cmd === 87 || cmd === 119) {
    const delta = clampMouseInt(line.slice(2), -MOUSE_MAX_WHEEL, MOUSE_MAX_WHEEL);
    if (delta === null) return false;
    if (delta !== 0) enqueueMouseLine(`W ${delta}`);
    return true;
  }
  if (cmd === 67 || cmd === 99 || cmd === 68 || cmd === 100 || cmd === 85 || cmd === 117) {
    const btn = normalizeMouseButton(line.slice(2));
    if (!btn) return false;
    const prefix = cmd === 67 || cmd === 99 ? 'C' : cmd === 68 || cmd === 100 ? 'D' : 'U';
    if (heldButtons) {
      if (prefix === 'D') heldButtons.add(btn);
      else if (prefix === 'U' || prefix === 'C') heldButtons.delete(btn);
    }
    enqueueMouseLine(`${prefix} ${btn}`);
    return true;
  }
  return false;
}

function handleMousePayload(payload, heldButtons = null, isHttp = false) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Geçersiz fare verisi' };
  }
  const action = String(payload.action || '').trim().toLowerCase();
  if (action === 'move') {
    const hasDx = payload.dx !== undefined && payload.dx !== null && payload.dx !== '';
    const hasDy = payload.dy !== undefined && payload.dy !== null && payload.dy !== '';
    if (!hasDx && !hasDy) return { ok: false, error: 'Geçersiz hareket değeri' };
    const dx = hasDx ? clampMouseInt(payload.dx, -MOUSE_MAX_MOVE, MOUSE_MAX_MOVE) : 0;
    const dy = hasDy ? clampMouseInt(payload.dy, -MOUSE_MAX_MOVE, MOUSE_MAX_MOVE) : 0;
    if (dx === null || dy === null) return { ok: false, error: 'Geçersiz hareket değeri' };
    if (isHttp && httpHeldButtonTimers.size > 0) refreshHttpHeldButtons();
    if (dx !== 0 || dy !== 0) enqueueMouseLine(`M ${dx} ${dy}`);
    return { ok: true };
  }
  if (action === 'click' || action === 'down' || action === 'up') {
    const btn = normalizeMouseButton(payload.button);
    if (!btn) return { ok: false, error: 'Geçersiz fare tuşu' };
    const prefix = action === 'click' ? 'C' : action === 'down' ? 'D' : 'U';
    if (heldButtons) {
      if (prefix === 'D') heldButtons.add(btn);
      else if (prefix === 'U' || prefix === 'C') heldButtons.delete(btn);
    }
    if (isHttp) {
      if (prefix === 'D') markHttpButtonDown(btn);
      else clearHttpButtonDown(btn);
    }
    enqueueMouseLine(`${prefix} ${btn}`);
    return { ok: true };
  }
  if (action === 'scroll') {
    const delta = clampMouseInt(payload.delta, -MOUSE_MAX_WHEEL, MOUSE_MAX_WHEEL);
    if (delta === null) return { ok: false, error: 'Geçersiz kaydırma değeri' };
    if (isHttp && httpHeldButtonTimers.size > 0) refreshHttpHeldButtons();
    if (delta !== 0) enqueueMouseLine(`W ${delta}`);
    return { ok: true };
  }
  return { ok: false, error: 'Geçersiz fare komutu' };
}

app.post('/api/mouse', (req, res) => {
  const result = handleMousePayload(req.body, null, true);
  if (!result.ok) {
    return res.status(400).json({ ok: false, error: result.error });
  }
  res.json({ ok: true });
});

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const WS_MAX_PAYLOAD = 65536;
const wsClients = new Set();

function buildWsFrame(opcode, payloadBuf) {
  const payload = Buffer.isBuffer(payloadBuf) ? payloadBuf : Buffer.from(String(payloadBuf || ''), 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendWsJson(socket, obj) {
  if (!socket || socket.destroyed || !socket.writable) return;
  try {
    socket.write(buildWsFrame(0x1, JSON.stringify(obj)));
  } catch (e) {}
}

function handleWsMessage(socket, text, heldButtons) {
  if (!text) return;
  const trimmed = text.trim();
  if (!trimmed) return;
  if (trimmed.charCodeAt(0) !== 123) {
    if (trimmed.indexOf('\n') === -1) {
      if (handleCompactMouseLine(trimmed, heldButtons)) return;
      if (trimmed === 'PING' || trimmed === 'ping' || trimmed === 'P') {
        if (socket && !socket.destroyed && socket.writable) {
          try {
            socket.write(buildWsFrame(0x1, 'PONG'));
          } catch (e) {}
        }
        return;
      }
      sendWsJson(socket, { type: 'mouse', ok: false, error: 'Geçersiz fare komutu' });
      return;
    }
    const lines = trimmed.split(/\r?\n/);
    let anyValid = false;
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      if (handleCompactMouseLine(lines[i], heldButtons)) anyValid = true;
    }
    if (!anyValid) {
      sendWsJson(socket, { type: 'mouse', ok: false, error: 'Geçersiz fare komutu' });
    }
    return;
  }
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch (e) {
    sendWsJson(socket, { type: 'mouse', ok: false, error: 'Geçersiz JSON verisi' });
    return;
  }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
  if (msg.type === 'ping') {
    sendWsJson(socket, { type: 'pong' });
    return;
  }
  if (msg.type === 'mouse' || (msg.type === undefined && typeof msg.action === 'string')) {
    const result = handleMousePayload(msg, heldButtons, false);
    if (!result.ok) {
      const errOut = { type: 'mouse', ok: false, error: result.error };
      if (msg.id !== undefined) errOut.id = msg.id;
      sendWsJson(socket, errOut);
    } else if (msg.id !== undefined) {
      sendWsJson(socket, { type: 'mouse', ok: true, id: msg.id });
    }
  }
}

function attachMouseWebSocket(httpServer) {
  httpServer.on('upgrade', (req, socket, head) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://localhost');
    } catch (e) {
      socket.destroy();
      return;
    }
    if (parsedUrl.pathname !== '/ws/mouse' && parsedUrl.pathname !== '/ws/mouse/' && parsedUrl.pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    if (!isRequestAuthorized(req, parsedUrl.searchParams)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    const upgradeHdr = String(req.headers.upgrade || '').trim().toLowerCase();
    const connectionHdr = String(req.headers.connection || '').toLowerCase();
    const rawKey = req.headers['sec-websocket-key'];
    const wsKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (upgradeHdr !== 'websocket' || !connectionHdr.includes('upgrade') || typeof wsKey !== 'string' || !wsKey.trim()) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    const acceptKey = crypto.createHash('sha1').update(wsKey.trim() + WS_GUID).digest('base64');
    const rawProto = req.headers['sec-websocket-protocol'];
    const protoStr = Array.isArray(rawProto) ? rawProto.join(',') : String(rawProto || '');
    const selectedProtocol = protoStr
      .split(',')
      .map((p) => p.trim())
      .find((p) => p.length > 0 && !/[\r\n]/.test(p));

    const responseLines = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
    ];
    if (selectedProtocol) {
      responseLines.push(`Sec-WebSocket-Protocol: ${selectedProtocol}`);
    }

    socket.setNoDelay(true);
    socket.setKeepAlive(true, 15000);
    socket.setTimeout(0);
    socket.write(responseLines.join('\r\n') + '\r\n\r\n');

    ensureMouseWorker();
    wsClients.add(socket);
    const remoteAddr = req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : '';
    console.log(remoteAddr ? `[mouse-ws] connected (${remoteAddr})` : '[mouse-ws] connected');

    let buffer = Buffer.alloc(0);
    let fragChunks = [];
    let fragBytes = 0;
    let closed = false;
    const heldButtons = new Set();

    const cleanupSocket = () => {
      if (closed) return;
      closed = true;
      if (heldButtons.size > 0) {
        heldButtons.forEach((btn) => {
          enqueueMouseLine(`U ${btn}`);
        });
        heldButtons.clear();
      }
      wsClients.delete(socket);
      buffer = Buffer.alloc(0);
      fragChunks = [];
      fragBytes = 0;
      console.log(remoteAddr ? `[mouse-ws] closed (${remoteAddr})` : '[mouse-ws] closed');
    };

    socket.on('close', cleanupSocket);
    socket.on('end', () => {
      if (!socket.destroyed) socket.end();
    });
    socket.on('error', () => {
      cleanupSocket();
      try {
        socket.destroy();
      } catch (e) {}
    });

    const processBuffer = () => {
      let pos = 0;
      const bufLen = buffer.length;
      mouseBatching = true;
      try {
        while (bufLen - pos >= 2) {
          const b0 = buffer[pos];
          const b1 = buffer[pos + 1];
          const fin = (b0 & 0x80) !== 0;
          const opcode = b0 & 0x0f;
          const masked = (b1 & 0x80) !== 0;
          let payloadLen = b1 & 0x7f;
          let offset = pos + 2;

          if (payloadLen === 126) {
            if (bufLen - pos < 4) break;
            payloadLen = buffer.readUInt16BE(pos + 2);
            offset = pos + 4;
          } else if (payloadLen === 127) {
            if (bufLen - pos < 10) break;
            const bigLen = buffer.readBigUInt64BE(pos + 2);
            if (bigLen > BigInt(WS_MAX_PAYLOAD)) {
              try {
                socket.write(buildWsFrame(0x8, Buffer.alloc(0)));
              } catch (e) {}
              socket.destroy();
              pos = bufLen;
              return;
            }
            payloadLen = Number(bigLen);
            offset = pos + 10;
          }

          if (payloadLen > WS_MAX_PAYLOAD) {
            try {
              socket.write(buildWsFrame(0x8, Buffer.alloc(0)));
            } catch (e) {}
            socket.destroy();
            pos = bufLen;
            return;
          }

          let maskOffset = -1;
          if (masked) {
            if (bufLen < offset + 4) break;
            maskOffset = offset;
            offset += 4;
          }

          if (bufLen < offset + payloadLen) break;

          let payload;
          if (masked) {
            payload = Buffer.allocUnsafe(payloadLen);
            for (let i = 0; i < payloadLen; i++) {
              payload[i] = buffer[offset + i] ^ buffer[maskOffset + (i & 3)];
            }
          } else {
            payload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
          }
          pos = offset + payloadLen;

          if (opcode === 0x8) {
            const closePayload = payload.length >= 2 ? payload.subarray(0, 2) : Buffer.alloc(0);
            try {
              socket.end(buildWsFrame(0x8, closePayload));
            } catch (e) {}
            cleanupSocket();
            pos = bufLen;
            return;
          }
          if (opcode === 0x9) {
            try {
              socket.write(buildWsFrame(0xa, payload));
            } catch (e) {}
            continue;
          }
          if (opcode === 0xa) {
            continue;
          }
          if (opcode === 0x1 || opcode === 0x2 || opcode === 0x0) {
            if (opcode !== 0x0) {
              if (fin && fragChunks.length === 0) {
                handleWsMessage(socket, payload.toString('utf8'), heldButtons);
                continue;
              }
              fragChunks = [];
              fragBytes = 0;
            } else if (fragChunks.length === 0) {
              continue;
            }
            fragBytes += payload.length;
            if (fragBytes > WS_MAX_PAYLOAD) {
              try {
                socket.write(buildWsFrame(0x8, Buffer.alloc(0)));
              } catch (e) {}
              socket.destroy();
              pos = bufLen;
              return;
            }
            fragChunks.push(payload);
            if (fin) {
              const full = fragChunks.length === 1 ? fragChunks[0] : Buffer.concat(fragChunks);
              fragChunks = [];
              fragBytes = 0;
              handleWsMessage(socket, full.toString('utf8'), heldButtons);
            }
          }
        }
      } finally {
        mouseBatching = false;
        flushMouseQueue();
        if (closed || pos >= bufLen) {
          buffer = Buffer.alloc(0);
        } else if (pos > 0) {
          buffer = Buffer.from(buffer.subarray(pos));
        }
      }
    };

    socket.on('data', (chunk) => {
      if (buffer.length + chunk.length > WS_MAX_PAYLOAD * 2) {
        socket.destroy();
        return;
      }
      buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
      processBuffer();
    });

    if (head && head.length > 0) {
      buffer = Buffer.from(head);
      processBuffer();
    }
  });
}

app.post('/api/devices/register', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawDeviceId =
    typeof body.deviceId === 'string' && body.deviceId.trim() ? body.deviceId.trim() : getRequestDeviceId(req);
  if (!rawDeviceId) {
    return res.status(400).json({ ok: false, message: 'Cihaz kimliği eksik' });
  }
  const deviceId = sanitizeDeviceId(rawDeviceId);
  if (!deviceId) {
    return res.status(400).json({ ok: false, message: 'Geçersiz cihaz kimliği' });
  }
  try {
    const device = deviceStore.registerDevice({
      deviceId,
      name: body.name,
      platform: body.platform,
      screen: body.screen,
    });
    if (!device) {
      return res.status(400).json({ ok: false, message: 'Geçersiz cihaz kimliği' });
    }
    res.json({ ok: true, device });
  } catch (e) {
    console.error('[deviceStore] Cihaz kaydedilemedi:', e && e.message ? e.message : e);
    res.status(500).json({ ok: false, message: 'Cihaz verisi kaydedilemedi' });
  }
});

app.get('/api/devices', (req, res) => {
  res.json({ devices: deviceStore.listDevices() });
});

app.get('/api/devices/:id/profile', (req, res) => {
  const rawId = String(req.params.id || '').trim();
  if (!rawId) {
    return res.status(400).json({ ok: false, message: 'Cihaz kimliği eksik' });
  }
  const id = sanitizeDeviceId(rawId);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'Geçersiz cihaz kimliği' });
  }
  const result = deviceStore.getProfile(id);
  res.json({
    deviceId: result.deviceId,
    updatedAt: result.updatedAt,
    profile: result.profile,
  });
});

app.put('/api/devices/:id/profile', (req, res) => {
  const rawId = String(req.params.id || '').trim();
  if (!rawId) {
    return res.status(400).json({ ok: false, message: 'Cihaz kimliği eksik' });
  }
  const id = sanitizeDeviceId(rawId);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'Geçersiz cihaz kimliği' });
  }
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawBaseUpdatedAt =
    body.baseUpdatedAt !== undefined && body.baseUpdatedAt !== null
      ? body.baseUpdatedAt
      : body.profile && typeof body.profile === 'object' && !Array.isArray(body.profile)
        ? body.profile.baseUpdatedAt
        : undefined;
  try {
    const saved = deviceStore.saveProfile(id, {
      profile: body.profile !== undefined ? body.profile : body,
      source: body.source,
      baseUpdatedAt: rawBaseUpdatedAt,
    });
    if (!saved) {
      return res.status(400).json({ ok: false, message: 'Geçersiz cihaz kimliği' });
    }
    if (saved.conflict) {
      return res.status(409).json({
        ok: false,
        error: 'conflict',
        updatedAt: saved.updatedAt,
        profile: saved.profile,
      });
    }
    res.setHeader('X-Profile-Updated-At', String(saved.updatedAt));
    res.json(saved);
  } catch (e) {
    console.error('[deviceStore] Profil kaydedilemedi:', e && e.message ? e.message : e);
    res.status(500).json({ ok: false, message: 'Cihaz profili kaydedilemedi' });
  }
});

app.get('/macros', (req, res) => {
  res.json({ ok: true, macros: savedMacros });
});

app.post('/macros', express.json({ limit: '16mb' }), (req, res) => {
  const raw = req.body && req.body.macros;
  if (!Array.isArray(raw)) {
    return res.status(400).json({ ok: false, status: 'error', message: 'Geçersiz makro listesi' });
  }
  const clean = raw.slice(0, 120).map(sanitizeMacroGraph).filter(Boolean);
  try {
    persistMacros(clean);
    res.json({ ok: true, status: 'success', macros: savedMacros });
  } catch (e) {
    res.status(500).json({ ok: false, status: 'error', message: 'Makrolar kaydedilemedi' });
  }
});

app.post('/macro/run', (req, res) => {
  const body = req.body || {};
  const runOpts = {
    forceRepeat: Boolean(body.forceRepeat),
    repeatLoopContinuous: Boolean(body.repeatLoopContinuous),
  };
  try {
    if (body.graph && typeof body.graph === 'object') {
      const cleanGraph = sanitizeMacroGraph({
        id: body.graph.id || 'live_test',
        name: body.graph.name || 'Test Makrosu',
        icon: body.graph.icon,
        customIcon: body.graph.customIcon,
        color: body.graph.color,
        repeatInfinite: body.graph.repeatInfinite,
        repeatDelayMs: body.graph.repeatDelayMs,
        nodes: body.graph.nodes,
        edges: body.graph.edges,
      });
      if (!cleanGraph) {
        return res.status(400).json({ ok: false, status: 'error', message: 'Geçersiz makro grafiği' });
      }
      if (graphHasRunCmd(cleanGraph) && !isLoopbackRequest(req)) {
        return res.status(403).json({
          ok: false,
          status: 'error',
          message: 'Satır içi run_cmd düğümü yalnızca yerel istemcilerden çalıştırılabilir',
        });
      }
      const out = macroEngine.runGraph(cleanGraph, runOpts);
      return res.json({ ok: true, status: 'success', runId: out.runId, activeMacroId: cleanGraph.id, running: true, message: `${cleanGraph.name} çalışıyor` });
    }
    const macroId = String(body.macroId || '').trim();
    if (!macroId) {
      return res.status(400).json({ ok: false, status: 'error', message: 'Makro kimliği eksik' });
    }
    const found = resolveMacroById(req, macroId);
    if (!found) {
      return res.status(404).json({ ok: false, status: 'error', message: 'Makro bulunamadı' });
    }
    const out = macroEngine.runGraph(found, runOpts);
    return res.json({ ok: true, status: 'success', runId: out.runId, activeMacroId: macroId, running: true, message: `${found.name} başlatıldı` });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      status: 'error',
      message: (e && e.message) || 'Makro başlatılamadı',
    });
  }
});

app.post('/macro/toggle', async (req, res) => {
  const body = req.body || {};
  const macroId = String(body.macroId || '').trim();
  if (!macroId) {
    return res.status(400).json({ ok: false, status: 'error', message: 'Makro kimliği eksik' });
  }
  try {
    const status = macroEngine.getStatus();
    if (status.running && status.activeMacroId === macroId) {
      await macroEngine.stop();
      return res.json({ ok: true, toggled: 'stopped', running: false, activeMacroId: null });
    }
    const found = resolveMacroById(req, macroId);
    if (!found) {
      return res.status(404).json({ ok: false, status: 'error', message: 'Makro bulunamadı' });
    }
    if (status.running) {
      await macroEngine.stop();
    }
    const out = macroEngine.runGraph(found, {
      forceRepeat: Boolean(body.forceRepeat),
      repeatLoopContinuous: Boolean(body.repeatLoopContinuous),
    });
    return res.json({ ok: true, toggled: 'started', running: true, activeMacroId: macroId, runId: out.runId });
  } catch (e) {
    return res.status(500).json({ ok: false, status: 'error', message: (e && e.message) || 'Makro geçişi yapılamadı' });
  }
});

app.post('/macro/stop', async (req, res) => {
  try {
    await macroEngine.stop();
    res.json({ ok: true, status: 'success', running: false, activeMacroId: null, message: 'Makro durduruldu' });
  } catch (e) {
    res.status(500).json({ ok: false, status: 'error', message: 'Makro durdurulamadı' });
  }
});

app.get('/macro/status', (req, res) => {
  const st = macroEngine.getStatus();
  res.json({
    ok: true,
    running: Boolean(st.running),
    activeMacroId: st.activeMacroId || null,
    currentNodeId: st.currentNodeId || null,
    runId: st.runId || null,
    stepsExecuted: st.stepsExecuted || 0,
    lastError: st.lastError || null,
  });
});

app.get('/audio/mixer', async (req, res) => {
  try {
    const data = await audioMixer.list();
    res.json(data);
  } catch (e) {
    res.status(500).json({ ok: false, message: (e && e.message) || 'Ses mikseri verileri alınamadı' });
  }
});

app.post('/audio/mixer/master', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const data = await audioMixer.setMaster({ volume: body.volume, muted: body.muted });
    res.json(data);
  } catch (e) {
    res.status(500).json({ ok: false, message: (e && e.message) || 'Ana ses ayarı güncellenemedi' });
  }
});

app.post('/audio/mixer/app', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const data = await audioMixer.setApp({
      id: body.id,
      processName: body.processName,
      volume: body.volume,
      muted: body.muted,
    });
    res.json(data);
  } catch (e) {
    res.status(500).json({ ok: false, message: (e && e.message) || 'Uygulama ses ayarı güncellenemedi' });
  }
});

app.get('/macro/cursor', async (req, res) => {
  try {
    const pos = await macroEngine.getCursorPosition();
    res.json(pos);
  } catch (e) {
    res.status(500).json({ ok: false, message: (e && e.message) || 'Fare konumu okunamadı' });
  }
});

app.get('/macro/pixel', async (req, res) => {
  try {
    const px = await macroEngine.getPixelColor(req.query.x, req.query.y);
    res.json(px);
  } catch (e) {
    res.status(500).json({ ok: false, message: (e && e.message) || 'Piksel rengi okunamadı' });
  }
});

app.get('/macro/active-window', async (req, res) => {
  try {
    const aw = await macroEngine.getActiveWindow();
    res.json(aw);
  } catch (e) {
    res.status(500).json({ ok: false, message: (e && e.message) || 'Aktif pencere bilgisi alınamadı' });
  }
});

app.get('/macro/catalog', (req, res) => {
  res.json(macroEngine.getCatalog());
});

app.get('/stats', (req, res) => {
  res.json(getStats());
});

app.post('/youtube-sync', (req, res) => {
  const b = req.body || {};
  const tabId = typeof b.tabId === 'string' && b.tabId.trim() ? b.tabId.trim().slice(0, 80) : 'default';
  const videoId =
    typeof b.videoId === 'string' && /^[a-zA-Z0-9_-]{6,20}$/.test(b.videoId.trim())
      ? b.videoId.trim()
      : null;
  const active = Boolean(b.active && videoId);
  if (!active) {
    ytLiveByTab.delete(tabId);
    return res.send({ status: 'ok' });
  }
  const time = Number.isFinite(Number(b.time)) ? Math.max(0, Number(b.time)) : 0;
  const duration = Number.isFinite(Number(b.duration)) ? Math.max(0, Number(b.duration)) : 0;
  if (ytLiveByTab.size >= 50 && !ytLiveByTab.has(tabId)) {
    const oldestKey = ytLiveByTab.keys().next().value;
    if (oldestKey !== undefined) ytLiveByTab.delete(oldestKey);
  }
  ytLiveByTab.set(tabId, {
    tabId,
    active: true,
    videoId,
    title: typeof b.title === 'string' ? b.title.slice(0, 120) : '',
    time: Math.round(time * 100) / 100,
    duration: Math.round(duration * 100) / 100,
    playing: Boolean(b.playing),
    updatedAt: Date.now(),
  });
  res.send({ status: 'ok' });
});

function getActiveYoutube() {
  const now = Date.now();
  let bestPlaying = null;
  let bestIdle = null;
  for (const [key, entry] of ytLiveByTab.entries()) {
    if (!entry || !entry.active || !entry.videoId || !entry.updatedAt || now - entry.updatedAt > 8000) {
      ytLiveByTab.delete(key);
      continue;
    }
    if (entry.playing) {
      if (!bestPlaying || entry.updatedAt > bestPlaying.updatedAt) {
        bestPlaying = entry;
      }
    } else if (!bestIdle || entry.updatedAt > bestIdle.updatedAt) {
      bestIdle = entry;
    }
  }
  const chosen = bestPlaying || bestIdle;
  if (!chosen) return null;
  let liveTime = chosen.time;
  if (chosen.playing) {
    liveTime += (now - chosen.updatedAt) / 1000;
  }
  if (chosen.duration > 0) {
    liveTime = Math.min(chosen.duration, liveTime);
  }
  return {
    videoId: chosen.videoId,
    title: chosen.title,
    time: Math.round(liveTime * 100) / 100,
    duration: chosen.duration,
    playing: chosen.playing,
    updatedAt: chosen.updatedAt,
  };
}

function isBrowserMediaApp(appId) {
  return /chrome|msedge|edge|firefox|brave|opera|vivaldi|arc/i.test(String(appId || ''));
}

function currentPos() {
  let p = media.pos || 0;
  if (media.playing && media.at) p += (Date.now() - media.at) / 1000;
  const d = media.dur || 0;
  return Math.round((d > 0 ? Math.min(d, p) : p) * 1000) / 1000;
}

function prettySource(id) {
  const s = String(id || '');
  if (/chrome/i.test(s)) return 'Google Chrome';
  if (/msedge/i.test(s)) return 'Microsoft Edge';
  if (/firefox/i.test(s)) return 'Firefox';
  if (/brave/i.test(s)) return 'Brave';
  if (/opera/i.test(s)) return 'Opera';
  if (/netflix/i.test(s)) return 'Netflix';
  const last = s.split(/[!\\/]/).pop().replace(/\.exe$/i, '').split('.').pop();
  return last ? last.charAt(0).toUpperCase() + last.slice(1) : '';
}

app.get('/media-info', (req, res) => {
  refreshSpotifyPlaybackStateIfStale();
  const yt = getActiveYoutube();
  const spotifyPlaybackFields = {
    shuffleState: spotifyPlaybackState.shuffleState,
    repeatState: spotifyPlaybackState.repeatState,
    spotifyPlaybackControlsAvailable: spotifyPlaybackState.spotifyPlaybackControlsAvailable,
    spotifyVolume: spotifyPlaybackState.spotifyVolume,
  };
  if (!media.has) {
    return res.json({
      title: yt && yt.title ? yt.title : 'Medya Çalmıyor',
      artist: yt ? 'YouTube Canlı' : 'Spotify / YouTube',
      kind: yt ? 'video' : 'music',
      artwork: null,
      position: yt ? yt.time : 0,
      duration: yt ? yt.duration : 0,
      isPlaying: yt ? yt.playing : false,
      youtube: yt,
      serverTimeMs: Date.now(),
      ...spotifyPlaybackFields,
    });
  }
  const allowYtOverlay = Boolean(yt && (!media.app || isBrowserMediaApp(media.app)));
  const activeYt = allowYtOverlay ? yt : null;
  res.json({
    title: media.title || 'Bilinmeyen Parça',
    artist: media.artist || prettySource(media.app) || 'Bilinmeyen Sanatçı',
    kind: activeYt || (!media.artist && !artBuf) ? 'video' : 'music',
    source: prettySource(media.app),
    artwork: artBuf
      ? `http://${req.headers.host}/artwork?v=${artVer}&token=${encodeURIComponent(TOKEN)}`
      : null,
    position: activeYt ? activeYt.time : currentPos(),
    duration: activeYt && activeYt.duration > 0 ? activeYt.duration : (media.dur || 0),
    isPlaying: activeYt ? activeYt.playing : !!media.playing,
    youtube: activeYt,
    serverTimeMs: Date.now(),
    ...spotifyPlaybackFields,
  });
});

app.get('/debug', (req, res) => {
  res.json({
    media: { ...media, art: undefined },
    artBytes: artBuf ? artBuf.length : 0,
    artVer,
    youtube: getActiveYoutube(),
  });
});

app.get('/seek', (req, res) => {
  const pos = parseFloat(req.query.pos);
  if (!isFinite(pos) || pos < 0) return res.send({ status: 'error', message: 'Geçersiz konum' });
  if (!seekPs) return res.send({ status: 'error', message: 'Seek servisi hazır değil' });
  seekHold.pos = pos;
  seekHold.at = Date.now();
  seekHold.until = Date.now() + 2500;
  if (media.has) {
    media.pos = pos;
    media.at = Date.now();
  }
  seekPs.stdin.write(`${pos}\n`);
  res.send({ status: 'success' });
});

app.get('/artwork', (req, res) => {
  if (!artBuf) return res.sendStatus(404);
  const etag = `"art-${artVer}"`;
  if (req.headers['if-none-match'] === etag) return res.sendStatus(304);
  res.type(artBuf[0] === 0x89 ? 'png' : 'jpeg');
  res.set('ETag', etag);
  res.set('Cache-Control', req.query.v ? 'public, max-age=3600' : 'no-store');
  res.send(artBuf);
});

async function getJsonHttps(url, timeout = 5000, headers) {
  let lastErr;
  for (let i = 0; i < 2; i++) {
    try {
      return await getJsonOnce(url, timeout, headers);
    } catch (e) {
      lastErr = e;
      if (!/HTTP (429|5\d\d)|zaman|ECONN|ENOTFOUND|EAI_AGAIN|socket/i.test(String(e && e.message))) break;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw lastErr;
}

function getJsonOnce(url, timeout = 7000, headers) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { timeout, headers: headers || { 'User-Agent': 'SirinduzDeckRemote/1.0', Accept: 'application/json' } },
      (res) => {
        if (res.statusCode === 404) {
          res.resume();
          return resolve(null);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error('HTTP ' + res.statusCode));
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('zaman aşımı')));
    req.on('error', reject);
  });
}

const LYRICSPLUS_HOSTS = ['https://lyricsplus.binimum.org'];

const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]/;

function parseTimestampMs(minStr, secStr) {
  const mins = Number(minStr);
  const secs = Number(String(secStr).replace(':', '.'));
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return Math.max(0, Math.round((mins * 60 + secs) * 1000));
}

function normalizeWordTimings(rawWords) {
  const words = [];
  for (const w of rawWords) {
    const text = String(w && w.text != null ? w.text : '').trim();
    if (!text) continue;
    let startMs = Number(w.startMs);
    let endMs = Number(w.endMs);
    if (!Number.isFinite(startMs) || startMs < 0) continue;
    startMs = Math.round(startMs);
    if (words.length > 0) {
      const prev = words[words.length - 1];
      if (startMs < prev.endMs) {
        startMs = prev.endMs;
      }
    }
    endMs = Number.isFinite(endMs) ? Math.round(endMs) : startMs + 40;
    if (endMs < startMs + 40) {
      endMs = startMs + 40;
    }
    words.push({ text, startMs, endMs });
  }
  return words;
}

function parseEnhancedLrcWords(body, lineStartMs) {
  const tagRe = /<(\d+):(\d+(?:[.:]\d+)?)>/g;
  const tags = [];
  let match;
  while ((match = tagRe.exec(body)) !== null) {
    const ms = parseTimestampMs(match[1], match[2]);
    if (ms !== null) {
      tags.push({ ms, index: match.index, endIndex: match.index + match[0].length });
    }
  }
  if (!tags.length) return null;

  const chunks = [];
  const prefixText = body.slice(0, tags[0].index);
  if (prefixText.trim()) {
    chunks.push({ rawText: prefixText, startMs: lineStartMs, endMs: tags[0].ms });
  }
  for (let i = 0; i < tags.length; i++) {
    const cur = tags[i];
    const next = i + 1 < tags.length ? tags[i + 1] : null;
    const rawText = body.slice(cur.endIndex, next ? next.index : body.length);
    if (!rawText) continue;
    chunks.push({
      rawText,
      startMs: cur.ms,
      endMs: next ? next.ms : null,
    });
  }

  const mergedRaw = [];
  let curText = '';
  let curStart = null;
  let curEnd = null;

  const flushWord = () => {
    const trimmed = curText.trim();
    if (trimmed && curStart !== null) {
      mergedRaw.push({
        text: trimmed,
        startMs: curStart,
        endMs: curEnd !== null ? Math.max(curStart + 40, curEnd) : null,
      });
    }
    curText = '';
    curStart = null;
    curEnd = null;
  };

  for (const ch of chunks) {
    const rawText = ch.rawText;
    if (/^\s/.test(rawText) && curText.trim()) {
      flushWord();
    }
    if (!rawText.trim()) {
      flushWord();
      continue;
    }
    if (curStart === null) {
      curStart = ch.startMs;
      curEnd = ch.endMs;
    } else if (ch.endMs !== null) {
      curEnd = curEnd !== null ? Math.max(curEnd, ch.endMs) : ch.endMs;
    } else {
      curEnd = null;
    }
    curText += rawText;
    if (/\s$/.test(rawText)) {
      flushWord();
    }
  }
  flushWord();

  return mergedRaw.length ? mergedRaw : null;
}

function parseLrc(text) {
  const entries = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const m = /^((?:\[\d+:\d+(?:[.:]\d+)?\])+)\s*(.*)$/.exec(raw.trim());
    if (!m) continue;
    const body = m[2].trim();
    const prefixes = [...m[1].matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    const hasInlineTags = /<\d+:\d+(?:[.:]\d+)?>/.test(body);
    const plainBody = hasInlineTags ? body.replace(/<\d+:\d+(?:[.:]\d+)?>/g, '').replace(/\s+/g, ' ').trim() : body;

    for (const t of prefixes) {
      const startMs = parseTimestampMs(t[1], t[2]);
      if (startMs === null) continue;
      let rawWords = null;
      if (hasInlineTags) {
        const parsed = parseEnhancedLrcWords(body, startMs);
        if (parsed && (prefixes.length === 1 || Math.abs(parsed[0].startMs - startMs) <= 5000)) {
          rawWords = parsed;
        }
      }
      entries.push({ startMs, text: plainBody, rawWords });
    }
  }
  entries.sort((a, b) => a.startMs - b.startMs);

  const lines = [];
  let hasWordSync = false;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.rawWords && entry.rawWords.length > 0) {
      const nextStartMs = i + 1 < entries.length ? entries[i + 1].startMs : null;
      const prepared = entry.rawWords.map((w, idx) => {
        if (w.endMs !== null) return w;
        const isLast = idx === entry.rawWords.length - 1;
        const fallbackEnd =
          isLast && nextStartMs !== null && nextStartMs > w.startMs
            ? Math.min(nextStartMs, w.startMs + 1500)
            : w.startMs + 800;
        return { ...w, endMs: Math.max(w.startMs + 40, fallbackEnd) };
      });
      const words = normalizeWordTimings(prepared);
      if (words.length > 0) {
        const lineStartMs = words[0].startMs;
        const lineEndMs = words[words.length - 1].endMs;
        const lineText = entry.text || words.map((w) => w.text).join(' ').trim();
        lines.push({
          t: Number((lineStartMs / 1000).toFixed(3)),
          startMs: lineStartMs,
          endMs: lineEndMs,
          text: lineText,
          words,
        });
        hasWordSync = true;
        continue;
      }
    }
    lines.push({
      t: Number((entry.startMs / 1000).toFixed(3)),
      startMs: entry.startMs,
      text: entry.text,
    });
  }
  return { lines, wordSynced: hasWordSync };
}

function parseNeteaseYrc(text) {
  const lines = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const trimmedLine = raw.trim();
    const lineMatch = /^\[(\d+),(\d+)\](.*)$/.exec(trimmedLine);
    if (!lineMatch) continue;
    const lineStart = Number(lineMatch[1]);
    const lineDur = Number(lineMatch[2]);
    const rest = lineMatch[3];
    if (!Number.isFinite(lineStart) || lineStart < 0) continue;

    const tokenRe = /\((\d+),(\d+),\d+\)([\s\S]*?)(?=\(\d+,\d+,\d+\)|$)/g;
    const rawTokens = [];
    const mergedRaw = [];
    let curText = '';
    let curStart = null;
    let curEnd = null;

    const flushWord = () => {
      const trimmed = curText.trim();
      if (trimmed && curStart !== null) {
        mergedRaw.push({
          text: trimmed,
          startMs: curStart,
          endMs: Math.max(curStart + 40, curEnd !== null ? curEnd : curStart + 40),
        });
      }
      curText = '';
      curStart = null;
      curEnd = null;
    };

    let m;
    while ((m = tokenRe.exec(rest)) !== null) {
      const wStart = Number(m[1]);
      const wDur = Number(m[2]);
      const wText = m[3];
      if (!Number.isFinite(wStart) || wStart < 0 || typeof wText !== 'string') continue;
      rawTokens.push(wText);
      const wEnd = wStart + (Number.isFinite(wDur) && wDur > 0 ? wDur : 0);

      if (!wText.trim()) {
        flushWord();
        continue;
      }
      if (CJK_RE.test(wText)) {
        flushWord();
        mergedRaw.push({
          text: wText.trim(),
          startMs: Math.round(wStart),
          endMs: Math.max(Math.round(wStart) + 40, Math.round(wEnd)),
        });
        continue;
      }
      if (/^\s/.test(wText) && curText.trim()) {
        flushWord();
      }
      if (curStart === null) {
        curStart = Math.round(wStart);
        curEnd = Math.round(wEnd);
      } else {
        curEnd = Math.max(curEnd, Math.round(wEnd));
      }
      curText += wText;
      if (/\s$/.test(wText)) {
        flushWord();
      }
    }
    flushWord();

    const words = normalizeWordTimings(mergedRaw);
    if (!words.length) continue;
    const lineStartMs = words[0].startMs;
    const lineEndMs = Math.max(
      words[words.length - 1].endMs,
      Number.isFinite(lineDur) && lineDur > 0 ? Math.round(lineStart + lineDur) : 0
    );
    const lineText = rawTokens.join('').trim() || words.map((w) => w.text).join(' ');
    lines.push({
      t: Number((lineStartMs / 1000).toFixed(3)),
      startMs: lineStartMs,
      endMs: lineEndMs,
      text: lineText,
      words,
    });
  }
  lines.sort((a, b) => a.startMs - b.startMs);
  return lines;
}

function parseLyricsPlus(data, expectedDuration) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.lyrics) || !data.lyrics.length) {
    return null;
  }
  const rawTotalDur = Number(data.metadata && data.metadata.totalDuration);
  if (Number.isFinite(rawTotalDur) && rawTotalDur > 0 && expectedDuration > 0) {
    const durSec =
      rawTotalDur > 1000 && Math.abs(rawTotalDur / 1000 - expectedDuration) < Math.abs(rawTotalDur - expectedDuration)
        ? rawTotalDur / 1000
        : rawTotalDur;
    if (Math.abs(durSec - expectedDuration) > 10) {
      return null;
    }
  }
  const rawType = String(data.type || '').trim().toLowerCase();
  const isWordMode = rawType === 'word' || rawType === 'syllable';
  const lines = [];
  let hasWordSync = false;

  for (const item of data.lyrics) {
    if (!item || typeof item !== 'object') continue;
    const itemStart = Number(item.time);
    const itemDur = Number(item.duration);
    const fallbackStartMs = Number.isFinite(itemStart) && itemStart >= 0 ? Math.round(itemStart) : null;
    const fallbackEndMs =
      fallbackStartMs !== null && Number.isFinite(itemDur) && itemDur > 0
        ? Math.round(itemStart + itemDur)
        : null;

    const hasSyllabus = Array.isArray(item.syllabus) && item.syllabus.length > 0;
    if ((isWordMode || hasSyllabus) && hasSyllabus) {
      const validSyllables = item.syllabus.filter(
        (s) =>
          s &&
          typeof s === 'object' &&
          typeof s.text === 'string' &&
          s.text.length > 0 &&
          Number.isFinite(Number(s.time)) &&
          Number(s.time) >= 0
      );
      const leadSyllables = validSyllables.filter((s) => s.isBackground !== true);
      const activeSyllables = leadSyllables.length > 0 ? leadSyllables : validSyllables;

      const mergedRaw = [];
      let curText = '';
      let curStart = null;
      let curEnd = null;

      const flushWord = () => {
        const trimmed = curText.trim();
        if (trimmed && curStart !== null) {
          mergedRaw.push({
            text: trimmed,
            startMs: curStart,
            endMs: Math.max(curStart + 40, curEnd !== null ? curEnd : curStart + 40),
          });
        }
        curText = '';
        curStart = null;
        curEnd = null;
      };

      for (const s of activeSyllables) {
        const rawText = s.text;
        const sStart = Math.round(Number(s.time));
        const sDur = Number.isFinite(Number(s.duration)) && Number(s.duration) > 0 ? Number(s.duration) : 0;
        const sEnd = Math.round(sStart + sDur);

        if (/^\s/.test(rawText) && curText.trim()) {
          flushWord();
        }
        if (!rawText.trim()) {
          flushWord();
          continue;
        }
        if (curStart === null) {
          curStart = sStart;
          curEnd = sEnd;
        } else {
          curEnd = Math.max(curEnd, sEnd);
        }
        curText += rawText;
        if (/\s$/.test(rawText)) {
          flushWord();
        }
      }
      flushWord();

      const words = normalizeWordTimings(mergedRaw);
      if (words.length > 0) {
        const lineStartMs = words[0].startMs;
        const lineEndMs = Math.max(
          words[words.length - 1].endMs,
          fallbackEndMs !== null ? fallbackEndMs : 0
        );
        const lineText = words.map((w) => w.text).join(' ').trim() || String(item.text || '').trim();
        lines.push({
          t: Number((lineStartMs / 1000).toFixed(3)),
          startMs: lineStartMs,
          endMs: lineEndMs,
          text: lineText,
          words,
        });
        hasWordSync = true;
        continue;
      }
    }

    if (fallbackStartMs !== null) {
      const lineText = String(item.text || '').trim();
      const lineEndMs = fallbackEndMs !== null && fallbackEndMs > fallbackStartMs ? fallbackEndMs : fallbackStartMs;
      lines.push({
        t: Number((fallbackStartMs / 1000).toFixed(3)),
        startMs: fallbackStartMs,
        endMs: lineEndMs,
        text: lineText,
      });
    }
  }

  lines.sort((a, b) => a.startMs - b.startMs);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].endMs <= lines[i].startMs) {
      const nextStart = i + 1 < lines.length ? lines[i + 1].startMs : lines[i].startMs + 3000;
      lines[i].endMs = nextStart > lines[i].startMs ? nextStart : lines[i].startMs + 3000;
    }
  }

  if (!lines.length || !lines.some((l) => l.text)) return null;
  return {
    wordSynced: hasWordSync,
    provider: hasWordSync ? 'lyricsplus' : 'lyricsplus-line',
    lines,
  };
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('zaman aşımı')), ms);
      if (typeof timer.unref === 'function') timer.unref();
    }),
  ]).finally(() => clearTimeout(timer));
}

async function findLyricsPlus(title, artist, duration) {
  const cleanTitle = cleanTrackTitle(title);
  const titlesToTry = [...new Set([title, cleanTitle].filter(Boolean))];
  const headers = { 'User-Agent': 'SirinduzDeckRemote/1.0', Accept: 'application/json' };
  let lineCandidate = null;
  let lastErr = null;
  let anySucceeded = false;

  for (const host of LYRICSPLUS_HOSTS) {
    let hostFailed = false;
    for (const qTitle of titlesToTry) {
      const params = [
        `title=${encodeURIComponent(qTitle)}`,
        `artist=${encodeURIComponent(artist)}`,
      ];
      if (duration > 0) params.push(`duration=${Math.round(duration)}`);
      params.push('source=apple,lyricsplus,musixmatch,spotify,musixmatch-word');
      const url = `${host}/v2/lyrics/get?${params.join('&')}`;
      try {
        const data = await getJsonOnce(url, 2600, headers);
        anySucceeded = true;
        const parsed = parseLyricsPlus(data, duration);
        if (parsed) {
          if (parsed.wordSynced) return parsed;
          if (!lineCandidate) lineCandidate = parsed;
        }
      } catch (e) {
        lastErr = e;
        hostFailed = true;
        break;
      }
    }
    if (!hostFailed && lineCandidate) {
      return lineCandidate;
    }
  }
  if (lineCandidate) return lineCandidate;
  if (!anySucceeded && lastErr) throw lastErr;
  return null;
}

function cleanTrackTitle(title) {
  return String(title || '')
    .replace(/\s*[\(\[\{].*?(remaster|live|feat\.?|ft\.?|official|video|audio|edit|remix|version|karaoke|sped up|slowed).*?[\)\]\}]/gi, '')
    .replace(/\s*-\s*(remaster(ed)?|live|official\s*(music\s*)?video|radio\s*edit).*$/i, '')
    .trim();
}

function lyricsMatchScore(expected, candidate) {
  const normalize = (value) =>
    String(value || '')
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const left = normalize(expected);
  const right = normalize(candidate);
  if (!left || !right) return 0;
  if (left === right) return 1;
  const leftWords = new Set(left.split(/\s+/));
  const rightWords = new Set(right.split(/\s+/));
  const shared = [...leftWords].filter((word) => rightWords.has(word)).length;
  const union = leftWords.size + rightWords.size - shared;
  return (shared / Math.min(leftWords.size, rightWords.size)) * 0.65 + (shared / union) * 0.35;
}

function isLyricsMatch(title, artist, duration, candidate) {
  const titleScore = lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(candidate.title));
  const artistScore = lyricsMatchScore(artist, candidate.artist);
  if (titleScore < 0.88 || (artist && candidate.artist && artistScore < 0.5)) return false;
  if (artist && !candidate.artist && titleScore < 0.98) return false;
  return !(duration > 0 && candidate.duration > 0 && Math.abs(candidate.duration - duration) > 8);
}

const lyricsCache = new Map();
const lyricsInFlight = new Map();

async function findLrclib(title, artist, duration) {
  const qs = (o) =>
    Object.entries(o)
      .filter(([, v]) => v !== '' && v != null)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
  const base = 'https://lrclib.net/api';
  const cleanTitle = cleanTrackTitle(title);

  for (const t of [...new Set([title, cleanTitle].filter(Boolean))]) {
    if (t && artist) {
      try {
        const rec = await getJsonHttps(
          `${base}/get?${qs({ track_name: t, artist_name: artist, duration: duration > 0 ? Math.round(duration) : '' })}`
        );
        if (
          rec &&
          rec.syncedLyrics &&
          isLyricsMatch(title, artist, duration, {
            title: rec.trackName,
            artist: rec.artistName,
            duration: rec.duration,
          })
        ) {
          const parsed = parseLrc(rec.syncedLyrics);
          if (parsed.lines.length) {
            return {
              wordSynced: parsed.wordSynced,
              provider: parsed.wordSynced ? 'lrclib-elrc' : 'lrclib',
              lines: parsed.lines,
            };
          }
        }
      } catch (e) {}
    }
    const list = await getJsonHttps(
      `${base}/search?${qs(artist ? { track_name: t, artist_name: artist } : { q: t })}`
    );
    if (Array.isArray(list)) {
      const cands = list
        .filter((r) => r && r.syncedLyrics)
        .filter((r) =>
          isLyricsMatch(title, artist, duration, {
            title: r.trackName,
            artist: r.artistName,
            duration: r.duration,
          })
        )
        .sort(
          (a, b) =>
            lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(b.trackName)) -
              lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(a.trackName)) ||
            lyricsMatchScore(artist, b.artistName) - lyricsMatchScore(artist, a.artistName) ||
            Math.abs((a.duration || duration) - duration) - Math.abs((b.duration || duration) - duration)
        );
      if (cands.length) {
        const parsed = parseLrc(cands[0].syncedLyrics);
        if (parsed.lines.length) {
          return {
            wordSynced: parsed.wordSynced,
            provider: parsed.wordSynced ? 'lrclib-elrc' : 'lrclib',
            lines: parsed.lines,
          };
        }
      }
    }
  }
  return null;
}

async function findNetease(title, artist, duration) {
  const H = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
    Referer: 'https://music.163.com/',
    Accept: 'application/json',
  };
  const cleanTitle = cleanTrackTitle(title) || title;
  const q = encodeURIComponent(`${cleanTitle} ${artist}`.trim());
  const r = await getJsonOnce(
    `https://music.163.com/api/search/get/web?csrf_token=&s=${q}&type=1&offset=0&total=true&limit=8`,
    1900,
    H
  );
  const songs = (r && r.result && r.result.songs) || [];
  const cands = songs
    .map((song) => ({
      ...song,
      lyricArtist: Array.isArray(song.artists)
        ? song.artists.map((entry) => entry && entry.name).filter(Boolean).join(' ')
        : '',
      lyricDuration: song.duration > 0 ? song.duration / 1000 : 0,
    }))
    .filter((song) =>
      isLyricsMatch(title, artist, duration, {
        title: song.name,
        artist: song.lyricArtist,
        duration: song.lyricDuration,
      })
    )
    .sort(
      (a, b) =>
        lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(b.name)) -
          lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(a.name)) ||
        lyricsMatchScore(artist, b.lyricArtist) - lyricsMatchScore(artist, a.lyricArtist) ||
        Math.abs((a.lyricDuration || duration) - duration) - Math.abs((b.lyricDuration || duration) - duration)
    );
  for (const c of cands.slice(0, 2)) {
    const l = await getJsonOnce(`https://music.163.com/api/song/lyric?id=${c.id}&lv=1&kv=1&yv=1&tv=-1`, 1800, H);
    if (l && l.yrc && l.yrc.lyric) {
      const yrcLines = parseNeteaseYrc(l.yrc.lyric);
      if (yrcLines.length) {
        return { wordSynced: true, provider: 'netease-yrc', lines: yrcLines };
      }
    }
    const parsed = parseLrc(l && l.lrc && l.lrc.lyric);
    if (parsed.lines.length) {
      return {
        wordSynced: parsed.wordSynced,
        provider: parsed.wordSynced ? 'netease-yrc' : 'netease',
        lines: parsed.lines,
      };
    }
  }
  return null;
}

async function findQqMusic(title, artist, duration) {
  const H = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
    Referer: 'https://y.qq.com/',
    Accept: 'application/json',
  };
  const cleanTitle = cleanTrackTitle(title) || title;
  const kw = encodeURIComponent(`${cleanTitle} ${artist}`.trim());
  const searchData = await getJsonOnce(
    `https://c.y.qq.com/soso/fcgi-bin/client_search_cp?format=json&n=5&w=${kw}`,
    2200,
    H
  );
  const songList = searchData && searchData.data && searchData.data.song && searchData.data.song.list;
  if (!Array.isArray(songList) || !songList.length) return null;

  const filtered = songList
    .filter((s) => s && s.songmid)
    .filter((s) =>
      isLyricsMatch(title, artist, duration, {
        title: s.songname,
        artist: Array.isArray(s.singer)
          ? s.singer.map((entry) => entry && (entry.name || entry.title)).filter(Boolean).join(' ')
          : s.singer,
        duration: s.interval || 0,
      })
    )
    .sort(
      (a, b) =>
        lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(b.songname)) -
          lyricsMatchScore(cleanTrackTitle(title), cleanTrackTitle(a.songname)) ||
        lyricsMatchScore(
          artist,
          Array.isArray(b.singer) ? b.singer.map((entry) => entry && (entry.name || entry.title)).filter(Boolean).join(' ') : b.singer
        ) -
          lyricsMatchScore(
            artist,
            Array.isArray(a.singer) ? a.singer.map((entry) => entry && (entry.name || entry.title)).filter(Boolean).join(' ') : a.singer
          ) ||
        Math.abs((a.interval || duration) - duration) - Math.abs((b.interval || duration) - duration)
    );

  for (const s of filtered.slice(0, 2)) {
    const lyricData = await getJsonOnce(
      `https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?format=json&nobase64=1&songmid=${encodeURIComponent(s.songmid)}`,
      2200,
      H
    );
    const rawLyric = lyricData && lyricData.lyric;
    if (!rawLyric) continue;
    const decoded = rawLyric
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
    const parsed = parseLrc(decoded);
    if (parsed.lines.length) {
      return {
        wordSynced: parsed.wordSynced,
        provider: parsed.wordSynced ? 'qqmusic-elrc' : 'qqmusic',
        lines: parsed.lines,
      };
    }
  }
  return null;
}

const WORD_SYNC_PRIORITY = ['lyricsplus', 'netease-yrc', 'lrclib-elrc', 'qqmusic-elrc'];
const LINE_SYNC_PRIORITY = ['lyricsplus-line', 'lrclib', 'netease', 'qqmusic'];

function lyricsResultRank(result) {
  if (!result || !Array.isArray(result.lines) || result.lines.length === 0) return 999;
  if (result.wordSynced) {
    const idx = WORD_SYNC_PRIORITY.indexOf(result.provider);
    return idx === -1 ? 50 : idx;
  }
  const idx = LINE_SYNC_PRIORITY.indexOf(result.provider);
  return 100 + (idx === -1 ? 50 : idx);
}

function isStrictlyBetterLyrics(candidate, current) {
  return lyricsResultRank(candidate) < lyricsResultRank(current);
}

function buildLyricsCacheKey(title, artist, duration) {
  const t = String(title || '').trim();
  const a = String(artist || '').trim();
  const d = Number(duration) || 0;
  return `${t}|${a}|${Math.round(d / 5)}`;
}

function setLyricsCache(key, out) {
  if (lyricsCache.has(key)) {
    lyricsCache.delete(key);
  } else if (lyricsCache.size >= 200) {
    lyricsCache.delete(lyricsCache.keys().next().value);
  }
  lyricsCache.set(key, out);
}

function formatLyricsOutput(result) {
  const lines = result && Array.isArray(result.lines) ? result.lines : [];
  return lines.length
    ? { status: 'ok', wordSynced: Boolean(result.wordSynced), provider: result.provider, lines }
    : { status: 'none', wordSynced: false, provider: null, lines: [] };
}

function findLyrics(title, artist, duration, onUpgrade) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let resolvedResult = null;
    let lpSettled = false;
    let pendingCount = 3;
    let anyFulfilled = false;
    let firstError = null;
    let best = null;
    const timers = new Set();

    const clearAllTimers = () => {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    };

    const scheduleGrace = (ms, fn) => {
      if (settled) return;
      const id = setTimeout(() => {
        timers.delete(id);
        if (!settled) fn();
      }, ms);
      if (typeof id.unref === 'function') id.unref();
      timers.add(id);
    };

    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearAllTimers();
      resolvedResult = res;
      resolve(res);
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      clearAllTimers();
      reject(err);
    };

    const onPrimaryDone = (name, ok, valueOrErr) => {
      pendingCount -= 1;
      if (name === 'lp') lpSettled = true;

      let usable = null;
      if (ok) {
        anyFulfilled = true;
        if (valueOrErr && Array.isArray(valueOrErr.lines) && valueOrErr.lines.length > 0) {
          usable = {
            wordSynced: Boolean(valueOrErr.wordSynced),
            provider: valueOrErr.provider,
            lines: valueOrErr.lines,
          };
        }
      } else if (!firstError) {
        firstError = valueOrErr;
      }

      if (settled) {
        if (usable && isStrictlyBetterLyrics(usable, resolvedResult)) {
          resolvedResult = usable;
          if (typeof onUpgrade === 'function') {
            onUpgrade(usable);
          }
        }
        return;
      }

      if (usable && (!best || isStrictlyBetterLyrics(usable, best))) {
        best = usable;
      }

      if (name === 'lp' && usable && usable.wordSynced) {
        finish(usable);
        return;
      }

      if (lpSettled && best && best.wordSynced) {
        finish(best);
        return;
      }

      if ((name === 'ne' || name === 'lrc') && usable && usable.wordSynced && !lpSettled) {
        scheduleGrace(500, () => {
          if (best) finish(best);
        });
      }

      if (name === 'lp' && usable && !usable.wordSynced) {
        if (pendingCount === 0) {
          finish(best);
          return;
        }
        scheduleGrace(450, () => {
          if (best) finish(best);
        });
      }

      if (name === 'lrc' && usable && !usable.wordSynced && !lpSettled) {
        scheduleGrace(900, () => {
          if (best) finish(best);
        });
      }

      if (pendingCount === 0) {
        if (best) {
          finish(best);
          return;
        }
        clearAllTimers();
        withTimeout(findQqMusic(title, artist, duration), 2500)
          .then((qqRes) => {
            if (qqRes && Array.isArray(qqRes.lines) && qqRes.lines.length > 0) {
              finish({
                wordSynced: Boolean(qqRes.wordSynced),
                provider: qqRes.provider,
                lines: qqRes.lines,
              });
            } else {
              finish({ wordSynced: false, provider: null, lines: [] });
            }
          })
          .catch((qqErr) => {
            if (!anyFulfilled && (firstError || qqErr)) {
              fail(firstError || qqErr);
            } else {
              finish({ wordSynced: false, provider: null, lines: [] });
            }
          });
      }
    };

    withTimeout(findLyricsPlus(title, artist, duration), 2800).then(
      (val) => onPrimaryDone('lp', true, val),
      (err) => onPrimaryDone('lp', false, err)
    );
    withTimeout(findLrclib(title, artist, duration), 2400).then(
      (val) => onPrimaryDone('lrc', true, val),
      (err) => onPrimaryDone('lrc', false, err)
    );
    withTimeout(findNetease(title, artist, duration), 2200).then(
      (val) => onPrimaryDone('ne', true, val),
      (err) => onPrimaryDone('ne', false, err)
    );
  });
}

async function getOrFetchLyrics(title, artist, duration) {
  const cleanT = String(title || '').trim();
  const cleanA = String(artist || '').trim();
  const dur = Number(duration) || 0;
  if (!cleanT) return { status: 'none', wordSynced: false, provider: null, lines: [] };
  const key = buildLyricsCacheKey(cleanT, cleanA, dur);
  if (lyricsCache.has(key)) {
    const hit = lyricsCache.get(key);
    lyricsCache.delete(key);
    lyricsCache.set(key, hit);
    return hit;
  }
  let task = lyricsInFlight.get(key);
  if (!task) {
    task = findLyrics(cleanT, cleanA, dur, (upgraded) => {
      setLyricsCache(key, formatLyricsOutput(upgraded));
    })
      .then((result) => {
        const out = formatLyricsOutput(result);
        setLyricsCache(key, out);
        return out;
      })
      .finally(() => {
        lyricsInFlight.delete(key);
      });
    lyricsInFlight.set(key, task);
  }
  return task;
}

app.get('/lyrics', async (req, res) => {
  const title = String(req.query.title || '').trim();
  const artist = String(req.query.artist || '').trim();
  const duration = parseFloat(req.query.duration) || 0;
  if (!title) return res.json({ status: 'none', wordSynced: false, provider: null, lines: [] });
  try {
    const out = await getOrFetchLyrics(title, artist, duration);
    res.json(out);
  } catch (e) {
    console.log('[sozler]', e && e.message ? e.message : e);
    res.json({ status: 'error', wordSynced: false, provider: null, lines: [] });
  }
});

const VOLREAD_PS = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr p);
  int UnregisterControlChangeNotify(IntPtr p);
  int GetChannelCount(out uint n);
  int SetMasterVolumeLevel(float l, ref Guid g);
  int SetMasterVolumeLevelScalar(float l, ref Guid g);
  int GetMasterVolumeLevel(out float l);
  int GetMasterVolumeLevelScalar(out float l);
  int SetChannelVolumeLevel(uint c, float l, ref Guid g);
  int SetChannelVolumeLevelScalar(uint c, float l, ref Guid g);
  int GetChannelVolumeLevel(uint c, out float l);
  int GetChannelVolumeLevelScalar(uint c, out float l);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, uint ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int flow, int state, out IntPtr devs);
  int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice dev);
}

public static class TBMix {
  [DllImport("ole32.dll")] static extern int CoCreateInstance(ref Guid clsid, IntPtr outer, uint ctx, ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  public static string Read(out int level, out int muted) {
    level = -1; muted = 0;
    IMMDeviceEnumerator en = null; IMMDevice dev = null; object o = null;
    try {
      Guid clsid = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");
      Guid iidEn = typeof(IMMDeviceEnumerator).GUID;
      object eo;
      int hr = CoCreateInstance(ref clsid, IntPtr.Zero, 23, ref iidEn, out eo);
      if (hr != 0) return "CoCreateInstance=0x" + hr.ToString("X8") + " proc64=" + Environment.Is64BitProcess + " os64=" + Environment.Is64BitOperatingSystem;
      en = (IMMDeviceEnumerator)eo;
      int rc = en.GetDefaultAudioEndpoint(0, 1, out dev);
      if (rc != 0) return "GetDefaultAudioEndpoint=" + rc;
      Guid iid = typeof(IAudioEndpointVolume).GUID;
      rc = dev.Activate(ref iid, 23, IntPtr.Zero, out o);
      if (rc != 0) return "Activate=" + rc;
      IAudioEndpointVolume ep = (IAudioEndpointVolume)o;
      float f;
      rc = ep.GetMasterVolumeLevelScalar(out f);
      if (rc != 0) return "GetVolume=" + rc;
      bool m;
      ep.GetMute(out m);
      level = (int)Math.Round(f * 100.0);
      muted = m ? 1 : 0;
      return "";
    } catch (Exception e) {
      return e.Message;
    } finally {
      if (o != null) Marshal.ReleaseComObject(o);
      if (dev != null) Marshal.ReleaseComObject(dev);
      if (en != null) Marshal.ReleaseComObject(en);
    }
  }
}
'@
$lastV = -1
$lastM = -1
$errShown = $false
while ($true) {
  $lv = 0
  $mu = 0
  $err = [TBMix]::Read([ref]$lv, [ref]$mu)
  if (-not $err) {
    if ($lv -ne $lastV -or $mu -ne $lastM) {
      $lastV = $lv
      $lastM = $mu
      [Console]::Out.WriteLine("V $lv $mu")
      [Console]::Out.Flush()
    }
  } elseif (-not $errShown) {
    $errShown = $true
    [Console]::Out.WriteLine('E ses okuma hatasi: ' + $err)
    [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 300
}
`;

let volPs = null;
let sysVolBuf = '';
let sysVolFails = 0;
let sysVolErrLogged = false;

function startVolumeReader() {
  if (shuttingDown) return;
  if (sysVolFails >= 3) {
    console.log('[ses-oku] okunamadı, ses senkronu kapalı (kontrol yine de çalışır).');
    return;
  }
  try {
    const file = path.join(os.tmpdir(), 'sirinduzdeck-volread.ps1');
    fs.writeFileSync(file, VOLREAD_PS, 'utf8');
    let gotValue = false;
    let psExe = 'powershell.exe';
    if (process.arch === 'ia32' && process.env.PROCESSOR_ARCHITEW6432) {
      psExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'sysnative', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    }
    sysVolBuf = '';
    const ps = spawn(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], {
      windowsHide: true,
    });
    volPs = ps;
    ps.on('error', (err) => {
      console.error('[ses-oku] İşçi hatası:', err && err.message ? err.message : err);
    });
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (chunk) => {
      sysVolBuf += chunk;
      let i;
      while ((i = sysVolBuf.indexOf('\n')) >= 0) {
        const line = sysVolBuf.slice(0, i).trim();
        sysVolBuf = sysVolBuf.slice(i + 1);
        const m = /^V (\d+) (\d)/.exec(line);
        if (m) {
          gotValue = true;
          sysVolState = { level: Number(m[1]), muted: m[2] === '1', at: Date.now() };
        } else if (line.startsWith('E ') && !sysVolErrLogged) {
          sysVolErrLogged = true;
          console.log('[ses-oku]', line.slice(0, 250));
        }
      }
    });
    ps.stderr.setEncoding('utf8');
    ps.stderr.on('data', (e) => console.log('[ses-oku]', String(e).trim().slice(0, 300)));
    ps.on('exit', () => {
      if (volPs === ps) volPs = null;
      if (!gotValue) sysVolFails++;
      scheduleRestart(startVolumeReader, 3000);
    });
  } catch (e) {
    console.error('[ses-oku] İşçi başlatılamadı:', e && e.message ? e.message : e);
    volPs = null;
    sysVolFails++;
    scheduleRestart(startVolumeReader, 3000);
  }
}

app.get('/volume', (req, res) => {
  res.json({ volume: sysVolState.level, muted: sysVolState.muted });
});

const SPOTIFY_CLIENT_ID = 'df3c931cedc24fb58330781473a4e48a';
const SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
const SPOTIFY_REDIRECT_URI = `http://127.0.0.1:${PORT}/spotify/callback`;
const SPOTIFY_TOKEN_FILE = path.join(__dirname, 'sirinduzdeck-spotify.json');
const SPOTIFY_SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ');

const VALID_REPEAT_STATES = new Set(['off', 'track', 'context']);
const SPOTIFY_PLAYBACK_CACHE_TTL_MS = 3000;
const SPOTIFY_PLAYBACK_RATE_LIMIT_BACKOFF_MS = 15000;

let spotifyAuth = null;
let tokenRefreshPromise = null;
const SPOTIFY_STATE_TTL_MS = 10 * 60 * 1000;
let pendingSpotifyState = null;
const spotifyPlaylistCache = new Map();
let spotifyPlaylistsListCache = { at: 0, data: null };
let spotifyPlaybackState = {
  shuffleState: false,
  repeatState: 'off',
  spotifyPlaybackControlsAvailable: false,
  spotifyVolume: null,
  updatedAt: 0,
  backoffUntil: 0,
};
let spotifyPlaybackRevision = 0;
let spotifyPlaybackInFlight = null;

function clearSpotifyAuth() {
  spotifyAuth = null;
  spotifyPlaylistsListCache = { at: 0, data: null };
  spotifyPlaylistCache.clear();
  spotifyPlaybackState.shuffleState = false;
  spotifyPlaybackState.repeatState = 'off';
  spotifyPlaybackState.spotifyPlaybackControlsAvailable = false;
  spotifyPlaybackState.spotifyVolume = null;
  spotifyPlaybackState.updatedAt = Date.now();
  spotifyPlaybackState.backoffUntil = 0;
  try {
    if (fs.existsSync(SPOTIFY_TOKEN_FILE)) fs.unlinkSync(SPOTIFY_TOKEN_FILE);
  } catch (e) {}
}

function applySpotifyPlaybackResponse(status, data, retryAfterMs = 0, expectedRev) {
  const now = Date.now();
  if (status === 429) {
    const backoffMs = retryAfterMs > 0 ? retryAfterMs : SPOTIFY_PLAYBACK_RATE_LIMIT_BACKOFF_MS;
    spotifyPlaybackState.backoffUntil = now + backoffMs;
    spotifyPlaybackState.updatedAt = now;
    return;
  }
  if (expectedRev !== undefined && expectedRev !== spotifyPlaybackRevision) {
    return;
  }
  if (status === 200 && data && typeof data === 'object') {
    const rawRepeat = typeof data.repeat_state === 'string' ? data.repeat_state.trim().toLowerCase() : 'off';
    const rawVol =
      data.device && typeof data.device.volume_percent === 'number' && Number.isFinite(data.device.volume_percent)
        ? Math.max(0, Math.min(100, Math.round(data.device.volume_percent)))
        : null;
    spotifyPlaybackState.shuffleState = Boolean(data.shuffle_state);
    spotifyPlaybackState.repeatState = VALID_REPEAT_STATES.has(rawRepeat) ? rawRepeat : 'off';
    spotifyPlaybackState.spotifyPlaybackControlsAvailable = Boolean(data.device || data.item);
    spotifyPlaybackState.spotifyVolume = rawVol;
    spotifyPlaybackState.updatedAt = now;
    spotifyPlaybackState.backoffUntil = 0;
    return;
  }
  if (status === 204) {
    spotifyPlaybackState.shuffleState = false;
    spotifyPlaybackState.repeatState = 'off';
    spotifyPlaybackState.spotifyPlaybackControlsAvailable = false;
    spotifyPlaybackState.spotifyVolume = null;
    spotifyPlaybackState.updatedAt = now;
    return;
  }
  if (status === 401 || status === 403 || status === 404) {
    spotifyPlaybackState.spotifyPlaybackControlsAvailable = false;
    spotifyPlaybackState.spotifyVolume = null;
    spotifyPlaybackState.updatedAt = now;
  }
}

function refreshSpotifyPlaybackStateIfStale() {
  if (!spotifyAuth || !spotifyAuth.refresh_token) {
    spotifyPlaybackState.shuffleState = false;
    spotifyPlaybackState.repeatState = 'off';
    spotifyPlaybackState.spotifyPlaybackControlsAvailable = false;
    return;
  }
  const now = Date.now();
  if (spotifyPlaybackInFlight) return;
  if (now < spotifyPlaybackState.backoffUntil) return;
  if (spotifyPlaybackState.updatedAt && now - spotifyPlaybackState.updatedAt < SPOTIFY_PLAYBACK_CACHE_TTL_MS) return;

  const startRev = spotifyPlaybackRevision;
  spotifyPlaybackInFlight = (async () => {
    try {
      const r = await spotifyApiRequest('GET', 'https://api.spotify.com/v1/me/player');
      applySpotifyPlaybackResponse(r.status, r.data, r.retryAfterMs, startRev);
    } catch (e) {
      spotifyPlaybackState.updatedAt = Date.now();
    } finally {
      spotifyPlaybackInFlight = null;
    }
  })();
}

function sendSpotifyControlError(res, r, fallbackMessage) {
  const apiMessage = r && r.data && r.data.error && r.data.error.message ? String(r.data.error.message) : '';
  if (r.status === 403) {
    return res.status(403).json({
      ok: false,
      status: 403,
      error: apiMessage || 'Spotify Premium hesabı veya gerekli oynatma yetkisi bulunamadı.',
    });
  }
  if (r.status === 404) {
    spotifyPlaybackState.spotifyPlaybackControlsAvailable = false;
    spotifyPlaybackState.updatedAt = Date.now();
    return res.status(404).json({
      ok: false,
      status: 404,
      error: apiMessage || 'Aktif Spotify cihazı bulunamadı.',
    });
  }
  if (r.status === 429) {
    const backoffMs = r && r.retryAfterMs > 0 ? r.retryAfterMs : SPOTIFY_PLAYBACK_RATE_LIMIT_BACKOFF_MS;
    spotifyPlaybackState.backoffUntil = Date.now() + backoffMs;
    spotifyPlaybackState.updatedAt = Date.now();
    return res.status(429).json({
      ok: false,
      status: 429,
      error: apiMessage || 'Spotify istek sınırı aşıldı. Lütfen biraz sonra tekrar deneyin.',
    });
  }
  return res.status(r.status >= 400 && r.status < 600 ? r.status : 502).json({
    ok: false,
    status: r.status || 502,
    error: apiMessage || fallbackMessage,
  });
}

{
  const rawSp = loadJsonFileSafe(SPOTIFY_TOKEN_FILE, 'spotify');
  if (rawSp && typeof rawSp === 'object' && rawSp.refresh_token) {
    spotifyAuth = {
      access_token: rawSp.access_token || '',
      refresh_token: rawSp.refresh_token,
      expires_at: Number(rawSp.expires_at) || 0,
    };
  }
}

function saveSpotifyAuth(nextAuth) {
  spotifyAuth = nextAuth;
  try {
    const tmp = SPOTIFY_TOKEN_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(nextAuth, null, 2), 'utf8');
    fs.renameSync(tmp, SPOTIFY_TOKEN_FILE);
  } catch (e) {
    console.error('[spotify] token kaydedilemedi:', e.message);
  }
}

function spotifyRequest(method, urlStr, bodyObj, basicAuthHeader, bearerToken) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const bodyStr = bodyObj ? (typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj)) : null;
    const headers = {};
    if (basicAuthHeader) headers.Authorization = `Basic ${basicAuthHeader}`;
    else if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
    if (typeof bodyObj === 'string') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    } else if (bodyObj) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: `${u.pathname}${u.search}`,
        method,
        headers,
        timeout: 8000,
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          let parsed = null;
          if (data) {
            try {
              parsed = JSON.parse(data);
            } catch (e) {
              parsed = data;
            }
          }
          const retryAfterRaw = res.headers && res.headers['retry-after'];
          const retryAfterSec = retryAfterRaw !== undefined ? Number(retryAfterRaw) : NaN;
          const retryAfterMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? Math.ceil(retryAfterSec * 1000) : 0;
          resolve({ status: res.statusCode, data: parsed, retryAfterMs });
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('zaman aşımı')));
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function spotifyApiRequest(method, urlStr, bodyObj = null) {
  const token = await getSpotifyToken(false);
  let r = await spotifyRequest(method, urlStr, bodyObj, null, token);
  if (r.status === 401 && spotifyAuth && spotifyAuth.refresh_token) {
    const freshToken = await getSpotifyToken(true);
    r = await spotifyRequest(method, urlStr, bodyObj, null, freshToken);
  }
  return r;
}

async function getSpotifyPlaylistItems(playlistId) {
  const items = [];
  let nextUrl = `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/items?limit=50`;
  let pageCount = 0;
  while (nextUrl) {
    if (pageCount >= 200) throw new Error('Çalma listesi sayfa sınırını aştı');
    pageCount += 1;
    const page = await spotifyApiRequest('GET', nextUrl);
    if (page.status !== 200 || !page.data || !Array.isArray(page.data.items)) {
      return { status: page.status, data: page.data, items: null };
    }
    items.push(...page.data.items.map((item, index) => ({ ...item, _playlistPosition: items.length + index })));
    nextUrl = page.data.next || null;
  }
  return { status: 200, data: null, items };
}

async function getSpotifyToken(forceRefresh = false) {
  if (!spotifyAuth || !spotifyAuth.refresh_token) {
    throw new Error('Spotify bağlı değil. Tarayıcıda /spotify/auth adresine girin.');
  }
  if (!forceRefresh && spotifyAuth.access_token && Date.now() < spotifyAuth.expires_at - 30000) {
    return spotifyAuth.access_token;
  }
  if (!tokenRefreshPromise) {
    tokenRefreshPromise = (async () => {
      const basic = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64');
      const form = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: spotifyAuth.refresh_token,
      }).toString();
      const r = await spotifyRequest('POST', 'https://accounts.spotify.com/api/token', form, basic, null);
      if (r.data && r.data.error === 'invalid_grant') {
        clearSpotifyAuth();
        throw new Error('Spotify oturumu geçersiz hale geldi. Lütfen yeniden bağlanın.');
      }
      if (r.status !== 200 || !r.data || !r.data.access_token) {
        throw new Error('Spotify oturumu yenilenemedi');
      }
      saveSpotifyAuth({
        access_token: r.data.access_token,
        refresh_token: r.data.refresh_token || spotifyAuth.refresh_token,
        expires_at: Date.now() + (Number(r.data.expires_in) || 3600) * 1000,
      });
      return spotifyAuth.access_token;
    })().finally(() => {
      tokenRefreshPromise = null;
    });
  }
  return tokenRefreshPromise;
}

app.get('/spotify/status', (req, res) => {
  res.json({ connected: Boolean(spotifyAuth && spotifyAuth.refresh_token) });
});

function verifyAndConsumeSpotifyState(candidate) {
  if (!pendingSpotifyState || !pendingSpotifyState.value) return false;
  if (Date.now() > pendingSpotifyState.expiresAt) {
    pendingSpotifyState = null;
    return false;
  }
  if (typeof candidate !== 'string' || !candidate) return false;
  const expectedBuf = Buffer.from(pendingSpotifyState.value, 'utf8');
  const candidateBuf = Buffer.from(candidate, 'utf8');
  if (candidateBuf.length !== expectedBuf.length) {
    crypto.timingSafeEqual(expectedBuf, expectedBuf);
    return false;
  }
  const matched = crypto.timingSafeEqual(candidateBuf, expectedBuf);
  if (matched) {
    pendingSpotifyState = null;
  }
  return matched;
}

app.get('/spotify/auth', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  pendingSpotifyState = {
    value: state,
    expiresAt: Date.now() + SPOTIFY_STATE_TTL_MS,
  };
  const params = new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID,
    response_type: 'code',
    redirect_uri: SPOTIFY_REDIRECT_URI,
    scope: SPOTIFY_SCOPES,
    show_dialog: 'true',
    state,
  });
  res.redirect(`https://accounts.spotify.com/authorize?${params.toString()}`);
});

app.get('/spotify/callback', async (req, res) => {
  const incomingState = typeof req.query.state === 'string' ? req.query.state : '';
  if (!verifyAndConsumeSpotifyState(incomingState)) {
    return res.status(400).send('Geçersiz veya süresi dolmuş yetkilendirme durumu. Lütfen /spotify/auth adresinden yeniden deneyin.');
  }
  const code = String(req.query.code || '');
  if (!code) return res.status(400).send('Yetkilendirme kodu gelmedi.');
  try {
    const basic = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString('base64');
    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: SPOTIFY_REDIRECT_URI,
    }).toString();
    const r = await spotifyRequest('POST', 'https://accounts.spotify.com/api/token', form, basic, null);
    if (r.status !== 200 || !r.data || !r.data.access_token) {
      return res.status(500).send('Oturum bilgisi alınamadı.');
    }
    saveSpotifyAuth({
      access_token: r.data.access_token,
      refresh_token: r.data.refresh_token || (spotifyAuth && spotifyAuth.refresh_token) || '',
      expires_at: Date.now() + (Number(r.data.expires_in) || 3600) * 1000,
    });
    res.send('Spotify bağlantısı tamamlandı. Bu sekmeyi kapatabilirsiniz.');
  } catch (e) {
    res.status(500).send(`Hata: ${e.message}`);
  }
});

app.get('/spotify/playlists', async (req, res) => {
  try {
    if (!req.query.fresh && spotifyPlaylistsListCache.data && Date.now() - spotifyPlaylistsListCache.at < 10000) {
      return res.json(spotifyPlaylistsListCache.data);
    }
    const r = await spotifyApiRequest('GET', 'https://api.spotify.com/v1/me/playlists?limit=50');
    if (r.status !== 200 || !r.data || !Array.isArray(r.data.items)) {
      const message = (r.data && r.data.error && r.data.error.message) || `Spotify hatası (${r.status})`;
      return res.json({ status: 'error', message, playlists: [] });
    }

    const playlists = r.data.items
      .filter((playlist) => playlist && playlist.id && playlist.uri)
      .map((playlist) => ({
        id: playlist.id,
        uri: playlist.uri,
        name: playlist.name || 'Liste',
        owner: (playlist.owner && (playlist.owner.display_name || playlist.owner.id)) || '',
        artwork:
          (Array.isArray(playlist.images) && playlist.images[0] && playlist.images[0].url) || null,
      }));
    const payload = { status: 'ok', playlists };
    spotifyPlaylistsListCache = { at: Date.now(), data: payload };
    res.json(payload);
  } catch (e) {
    console.error('[spotify] listeler alınamadı:', e && e.message ? e.message : e);
    res.json({ status: 'error', message: e.message || 'Çalma listeleri alınamadı', playlists: [] });
  }
});

app.get('/spotify/playlist', async (req, res) => {
  try {
    const startRev = spotifyPlaybackRevision;
    const [player, queue] = await Promise.all([
      spotifyApiRequest('GET', 'https://api.spotify.com/v1/me/player'),
      spotifyApiRequest('GET', 'https://api.spotify.com/v1/me/player/queue'),
    ]);

    applySpotifyPlaybackResponse(player.status, player.data, player.retryAfterMs, startRev);
    if (player.status !== 200 && player.status !== 204) {
      const message = (player.data && player.data.error && player.data.error.message) || `Spotify hatası (${player.status})`;
      return res.json({ status: 'error', message, tracks: [] });
    }

    const playerData = player.status === 200 && player.data ? player.data : {};
    const queueData = queue.status === 200 && queue.data ? queue.data : {};
    const currentItem = playerData.item || queueData.currently_playing || null;
    const contextUri = (playerData.context && playerData.context.uri) || null;
    const contextParts = contextUri ? contextUri.split(':') : [];
    const playlistIndex = contextParts.lastIndexOf('playlist');
    const contextType = playlistIndex >= 0 ? 'playlist' : contextParts.length > 1 ? contextParts[1] : '';
    const contextId = playlistIndex >= 0 ? contextParts[playlistIndex + 1] : contextParts.length > 2 ? contextParts[2] : '';
    let contextName = contextType ? contextType.charAt(0).toUpperCase() + contextType.slice(1) : 'Kuyruk';
    let contextItems = [];

    if (contextId && contextType === 'playlist') {
      const [metadata, items] = await Promise.all([
        spotifyApiRequest('GET', `https://api.spotify.com/v1/playlists/${encodeURIComponent(contextId)}`),
        getSpotifyPlaylistItems(contextId),
      ]);
      if (metadata.status === 200 && metadata.data) contextName = metadata.data.name || contextName;
      if (items.status === 200 && Array.isArray(items.items)) contextItems = items.items;
    } else if (contextId && contextType === 'album') {
      const [metadata, items] = await Promise.all([
        spotifyApiRequest('GET', `https://api.spotify.com/v1/albums/${encodeURIComponent(contextId)}`),
        spotifyApiRequest(
          'GET',
          `https://api.spotify.com/v1/albums/${encodeURIComponent(contextId)}/tracks?limit=50`
        ),
      ]);
      if (metadata.status === 200 && metadata.data) contextName = metadata.data.name || contextName;
      if (items.status === 200 && items.data && Array.isArray(items.data.items)) {
        const artwork =
          (Array.isArray(metadata.data && metadata.data.images) && metadata.data.images[0] && metadata.data.images[0].url) || null;
        contextItems = items.data.items.map((track) => ({
          ...track,
          album: track.album || { images: artwork ? [{ url: artwork }] : [] },
        }));
      }
    }

    const sourceItems = contextItems.length
      ? contextItems
      : [currentItem, ...(Array.isArray(queueData.queue) ? queueData.queue : [])].filter(Boolean);
    const tracks = sourceItems
      .map((entry, index) => {
        const track = (entry && (entry.track || entry.item)) || entry;
        if (!track || !track.uri || track.type === 'episode') return null;
        return {
          uri: track.uri,
          title: track.name || 'Bilinmeyen Parça',
          artist: Array.isArray(track.artists) ? track.artists.map((artist) => artist.name).filter(Boolean).join(', ') : '',
          duration: Math.round((track.duration_ms || 0) / 1000),
          artwork:
            (track.album && Array.isArray(track.album.images) && track.album.images[track.album.images.length - 1]?.url) ||
            null,
          contextPosition: Number.isInteger(entry && entry._playlistPosition) ? entry._playlistPosition : index,
        };
      })
      .filter(Boolean);

    res.json({
      status: 'ok',
      contextName,
      contextUri,
      currentUri: (currentItem && currentItem.uri) || null,
      tracks,
    });
  } catch (e) {
    console.error('[spotify] aktif liste alınamadı:', e && e.message ? e.message : e);
    res.json({ status: 'error', message: e.message || 'Aktif liste alınamadı', tracks: [] });
  }
});

app.post('/spotify/play', async (req, res) => {
  const uri = String((req.body && req.body.uri) || '').trim();
  const contextUri =
    req.body && typeof req.body.contextUri === 'string' && req.body.contextUri.trim() ? req.body.contextUri.trim() : null;
  const uris = Array.isArray(req.body && req.body.uris)
    ? req.body.uris.map((u) => String(u || '').trim()).filter(Boolean)
    : [];
  const offsetIndex = Number.isInteger(req.body && req.body.offsetIndex) && req.body.offsetIndex >= 0 ? req.body.offsetIndex : 0;
  if (!uri && !contextUri) return res.send({ status: 'error', message: 'Parça veya liste bilgisi eksik' });
  try {
    if (contextUri) {
      const contextBody = { context_uri: contextUri };
      if (uri) contextBody.offset = { position: offsetIndex };
      let rCtx = await spotifyApiRequest('PUT', 'https://api.spotify.com/v1/me/player/play', contextBody);
      if (rCtx.status !== 204 && rCtx.status !== 200 && uri) {
        rCtx = await spotifyApiRequest(
          'PUT',
          'https://api.spotify.com/v1/me/player/play',
          { context_uri: contextUri, offset: { uri } }
        );
      }
      if (rCtx.status === 204 || rCtx.status === 200) {
        return res.send({ status: 'success' });
      }
      const errMsg = (rCtx.data && rCtx.data.error && rCtx.data.error.message) || `Spotify hatası (${rCtx.status})`;
      return res.send({ status: 'error', message: errMsg });
    }

    const rDirect = await spotifyApiRequest('PUT', 'https://api.spotify.com/v1/me/player/play', { uris: [uri].filter(Boolean) });
    if (rDirect.status !== 204 && rDirect.status !== 200) {
      const errMsg = (rDirect.data && rDirect.data.error && rDirect.data.error.message) || `Spotify hatası (${rDirect.status})`;
      return res.send({ status: 'error', message: errMsg });
    }

    if (uris.length > 1) {
      const idx = Math.min(uris.length - 1, Math.max(0, offsetIndex));
      const nextList = [...uris.slice(idx + 1), ...uris.slice(0, idx)].slice(0, 20);
      for (const nextUri of nextList) {
        const queued = await spotifyApiRequest(
          'POST',
          `https://api.spotify.com/v1/me/player/queue?uri=${encodeURIComponent(nextUri)}`
        );
        if (queued.status !== 204 && queued.status !== 200) {
          const errMsg = (queued.data && queued.data.error && queued.data.error.message) || `Spotify kuyruk hatası (${queued.status})`;
          return res.send({ status: 'error', message: errMsg });
        }
      }
    }

    res.send({ status: 'success' });
  } catch (e) {
    res.send({ status: 'error', message: e.message || 'Çalma başlatılamadı' });
  }
});

app.post('/spotify/shuffle', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  let nextState;
  if (body.state === undefined) {
    nextState = !spotifyPlaybackState.shuffleState;
  } else if (typeof body.state === 'boolean') {
    nextState = body.state;
  } else {
    return res.status(400).json({ ok: false, error: 'Geçersiz karışık çalma durumu. Boolean bekleniyor.' });
  }
  try {
    const r = await spotifyApiRequest(
      'PUT',
      `https://api.spotify.com/v1/me/player/shuffle?state=${nextState ? 'true' : 'false'}`
    );
    if (r.status === 200 || r.status === 204) {
      spotifyPlaybackRevision++;
      spotifyPlaybackState.shuffleState = nextState;
      spotifyPlaybackState.spotifyPlaybackControlsAvailable = true;
      spotifyPlaybackState.updatedAt = Date.now();
      return res.json({ ok: true, shuffleState: nextState });
    }
    return sendSpotifyControlError(res, r, `Spotify karışık çalma ayarlanamadı (${r.status})`);
  } catch (e) {
    console.error('[spotify] karışık çalma hatası:', e && e.message ? e.message : e);
    return res.status(503).json({ ok: false, error: e && e.message ? e.message : 'Karışık çalma değiştirilemedi' });
  }
});

app.post('/spotify/repeat', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const nextState = typeof body.state === 'string' ? body.state.trim().toLowerCase() : '';
  if (!VALID_REPEAT_STATES.has(nextState)) {
    return res.status(400).json({ ok: false, error: 'Geçersiz tekrar modu. Geçerli değerler: off, track, context' });
  }
  try {
    const r = await spotifyApiRequest(
      'PUT',
      `https://api.spotify.com/v1/me/player/repeat?state=${encodeURIComponent(nextState)}`
    );
    if (r.status === 200 || r.status === 204) {
      spotifyPlaybackRevision++;
      spotifyPlaybackState.repeatState = nextState;
      spotifyPlaybackState.spotifyPlaybackControlsAvailable = true;
      spotifyPlaybackState.updatedAt = Date.now();
      return res.json({ ok: true, repeatState: nextState });
    }
    return sendSpotifyControlError(res, r, `Spotify tekrar modu ayarlanamadı (${r.status})`);
  } catch (e) {
    console.error('[spotify] tekrar modu hatası:', e && e.message ? e.message : e);
    return res.status(503).json({ ok: false, error: e && e.message ? e.message : 'Tekrar modu değiştirilemedi' });
  }
});

async function findSpotifyMixerApp() {
  try {
    const mix = await audioMixer.list();
    const apps = mix && Array.isArray(mix.apps) ? mix.apps : [];
    return (
      apps.find((a) => {
        const proc = String((a && (a.processName || a.name || a.id)) || '').toLowerCase();
        return proc.includes('spotify');
      }) || null
    );
  } catch (e) {
    return null;
  }
}

app.get('/spotify/volume', async (req, res) => {
  if (spotifyAuth && spotifyAuth.refresh_token) {
    if (
      typeof spotifyPlaybackState.spotifyVolume === 'number' &&
      spotifyPlaybackState.updatedAt &&
      Date.now() - spotifyPlaybackState.updatedAt < SPOTIFY_PLAYBACK_CACHE_TTL_MS
    ) {
      return res.json({ ok: true, volume: spotifyPlaybackState.spotifyVolume, source: 'spotify' });
    }
    try {
      const startRev = spotifyPlaybackRevision;
      const r = await spotifyApiRequest('GET', 'https://api.spotify.com/v1/me/player');
      applySpotifyPlaybackResponse(r.status, r.data, r.retryAfterMs, startRev);
      if (typeof spotifyPlaybackState.spotifyVolume === 'number') {
        return res.json({ ok: true, volume: spotifyPlaybackState.spotifyVolume, source: 'spotify' });
      }
    } catch (e) {}
  }
  const spApp = await findSpotifyMixerApp();
  if (spApp && Number.isFinite(Number(spApp.volume))) {
    const vol = Math.max(0, Math.min(100, Math.round(Number(spApp.volume))));
    return res.json({ ok: true, volume: vol, source: 'mixer' });
  }
  return res.json({ ok: false, volume: null, source: null });
});

app.post('/spotify/volume', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawVol = Number(body.volume);
  if (!Number.isFinite(rawVol)) {
    return res.status(400).json({ ok: false, error: 'Geçersiz ses değeri. 0-100 arası sayı bekleniyor.' });
  }
  const volume = Math.max(0, Math.min(100, Math.round(rawVol)));

  const tryMixerFallback = async () => {
    const spApp = await findSpotifyMixerApp();
    if (!spApp) return null;
    try {
      const setRes = await audioMixer.setApp({
        id: spApp.id || undefined,
        processName: spApp.processName || 'Spotify',
        volume,
        muted: volume > 0 ? false : undefined,
      });
      if (setRes && setRes.ok !== false) {
        spotifyPlaybackState.spotifyVolume = volume;
        return { ok: true, volume, source: 'mixer' };
      }
    } catch (e) {}
    return null;
  };

  if (spotifyAuth && spotifyAuth.refresh_token) {
    try {
      const r = await spotifyApiRequest(
        'PUT',
        `https://api.spotify.com/v1/me/player/volume?volume_percent=${volume}`
      );
      if (r.status === 200 || r.status === 204) {
        spotifyPlaybackRevision++;
        spotifyPlaybackState.spotifyVolume = volume;
        spotifyPlaybackState.spotifyPlaybackControlsAvailable = true;
        spotifyPlaybackState.updatedAt = Date.now();
        return res.json({ ok: true, volume, source: 'spotify' });
      }
      if (r.status === 403 || r.status === 404) {
        const fb = await tryMixerFallback();
        if (fb) return res.json(fb);
      }
      return sendSpotifyControlError(res, r, `Spotify ses seviyesi ayarlanamadı (${r.status})`);
    } catch (e) {
      const fb = await tryMixerFallback();
      if (fb) return res.json(fb);
      console.error('[spotify] ses ayarı hatası:', e && e.message ? e.message : e);
      return res.status(503).json({ ok: false, error: e && e.message ? e.message : 'Spotify sesi ayarlanamadı' });
    }
  }

  const fb = await tryMixerFallback();
  if (fb) return res.json(fb);
  return res.status(404).json({ ok: false, error: 'Spotify bağlı değil veya aktif Spotify ses oturumu bulunamadı.' });
});

app.post('/spotify/skip', async (req, res) => {
  const direction = req.body && req.body.direction;
  if (direction !== 'next' && direction !== 'previous') {
    return res.status(400).json({ status: 'error', message: 'Geçersiz şarkı yönü' });
  }
  try {
    const r = await spotifyApiRequest('POST', `https://api.spotify.com/v1/me/player/${direction}`);
    if (r.status === 204 || r.status === 200) return res.json({ status: 'success' });
    const message = (r.data && r.data.error && r.data.error.message) || `Spotify hatası (${r.status})`;
    return res.json({ status: 'error', message });
  } catch (e) {
    console.error('[spotify] parça geçişi başarısız:', e && e.message ? e.message : e);
    return res.json({ status: 'error', message: e.message || 'Şarkı değiştirilemedi' });
  }
});

app.get('/spotify/playlist/:id/tracks', async (req, res) => {
  try {
    const plId = String(req.params.id || '').trim();
    if (!plId) return res.json({ status: 'error', message: 'Liste kimliği eksik', tracks: [] });

    const cached = spotifyPlaylistCache.get(plId);
    if (!req.query.fresh && cached && Date.now() - cached.at < 4000) {
      return res.json(cached.payload);
    }

    const startRev = spotifyPlaybackRevision;
    const [plMeta, plItems, pb] = await Promise.all([
      spotifyApiRequest('GET', `https://api.spotify.com/v1/playlists/${encodeURIComponent(plId)}`),
      getSpotifyPlaylistItems(plId),
      spotifyApiRequest('GET', 'https://api.spotify.com/v1/me/player'),
    ]);

    applySpotifyPlaybackResponse(pb.status, pb.data, pb.retryAfterMs, startRev);
    const contextName = (plMeta.status === 200 && plMeta.data && plMeta.data.name) || 'Çalma Listesi';
    const contextUri = (plMeta.status === 200 && plMeta.data && plMeta.data.uri) || `spotify:playlist:${plId}`;
    const currentUri = pb.status === 200 && pb.data && pb.data.item ? pb.data.item.uri : null;

    const endpointItems = plItems.status === 200 && Array.isArray(plItems.items) ? plItems.items : [];
    const metadataItems =
      plMeta.status === 200 && plMeta.data && plMeta.data.items && Array.isArray(plMeta.data.items.items)
        ? plMeta.data.items.items
        : plMeta.status === 200 && plMeta.data && plMeta.data.tracks && Array.isArray(plMeta.data.tracks.items)
        ? plMeta.data.tracks.items
        : [];
    const rawItems = endpointItems.length
      ? endpointItems
      : metadataItems.map((item, index) => ({ ...item, _playlistPosition: index }));

    const tracks = rawItems
      .map((entry, index) => {
        const track = (entry && (entry.track || entry.item)) || entry;
        if (!track || !track.uri || track.type === 'episode') return null;
        return {
          uri: track.uri,
          title: track.name || 'Bilinmeyen Parça',
          artist: Array.isArray(track.artists) ? track.artists.map((a) => a.name).join(', ') : '',
          duration: Math.round((track.duration_ms || 0) / 1000),
          artwork: (track.album && Array.isArray(track.album.images) && track.album.images[track.album.images.length - 1]?.url) || null,
          contextPosition: Number.isInteger(entry && entry._playlistPosition) ? entry._playlistPosition : index,
        };
      })
      .filter(Boolean);

    if (!tracks.length && [403, 404].some((status) => plItems.status === status || plMeta.status === status)) {
      const spotifyMessage =
        (plItems.data && plItems.data.error && plItems.data.error.message) ||
        (plMeta.data && plMeta.data.error && plMeta.data.error.message) ||
        '';
      const status = [403, 404].includes(plItems.status) ? plItems.status : plMeta.status;
      return res.json({
        status: 'error',
        forbidden: true,
        contextName,
        contextUri,
        currentUri,
        message: `Spotify bu listenin öğelerini API üzerinden göstermiyor (HTTP ${status}). Yalnızca sahibi olduğunuz veya ortak olduğunuz listeler okunabilir.${spotifyMessage ? ` Spotify yanıtı: ${spotifyMessage}` : ''}`,
        tracks: [],
      });
    }

    if (!tracks.length && plItems.status !== 200) {
      const errMsg = (plItems.data && plItems.data.error && plItems.data.error.message) || `Spotify hatası (${plItems.status})`;
      return res.json({ status: 'error', message: errMsg, tracks: [] });
    }

    const payload = { status: 'ok', contextName, contextUri, currentUri, tracks };
    if (spotifyPlaylistCache.size >= 30) spotifyPlaylistCache.delete(spotifyPlaylistCache.keys().next().value);
    spotifyPlaylistCache.set(plId, { at: Date.now(), payload });
    res.json(payload);
  } catch (e) {
    res.json({ status: 'error', message: e.message || 'Liste şarkıları alınamadı', tracks: [] });
  }
});

function cleanupWorkers() {
  shuttingDown = true;
  restartTimers.forEach((id) => clearTimeout(id));
  restartTimers.clear();
  if (mediaWatchdogTimer) {
    clearInterval(mediaWatchdogTimer);
    mediaWatchdogTimer = null;
  }
  lastMediaEmitAt = 0;
  clearAllHttpHeldButtons();
  if (mousePs) {
    try {
      if (mousePs.stdin && !mousePs.stdin.destroyed) mousePs.stdin.end();
    } catch (e) {}
  }
  [mediaPs, volPs, brightPs, seekPs, mousePs].forEach((ps) => {
    try {
      if (ps) ps.kill();
    } catch (e) {}
  });
  mediaPs = null;
  volPs = null;
  brightPs = null;
  seekPs = null;
  mousePs = null;
  mouseReady = false;
  mouseWritePaused = false;
  mouseBatching = false;
  mouseQueue.length = 0;
  wsClients.forEach((socket) => {
    try {
      socket.destroy();
    } catch (e) {}
  });
  wsClients.clear();
  macroEngine.cleanup();
  stopBackground();
  audioMixer.shutdown();
  deviceStore.flushSync();
  if (typeof perfRouter.cleanup === 'function') perfRouter.cleanup();
}

process.on('exit', cleanupWorkers);
process.on('SIGINT', () => {
  cleanupWorkers();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanupWorkers();
  process.exit(0);
});

const server = http.createServer(app);
attachMouseWebSocket(server);

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`[sunucu] Port ${PORT} zaten kullanımda.`);
  } else {
    console.error('[sunucu] Sunucu başlatma hatası:', err && err.message ? err.message : err);
  }
  cleanupWorkers();
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  startMediaWorker();
  startVolumeReader();
  startBrightnessWorker();
  startSeekWorker();
  ensureMouseWorker();
  startBackground();
  console.log(`Sirinduz Deck sunucusu çalışıyor: ${PORT}`);
  console.log(`Sunucu tokenı aktif (dosya: ${TOKEN_FILE})`);
});
