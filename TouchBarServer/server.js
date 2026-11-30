const express = require('express');
const { spawn, exec } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const { createActions, getStats, startBackground } = require('./actions');

const app = express();
app.use(require('./perf'));
const PORT = 3000;
const TOKEN = ''; // İstersen buraya bir parola yaz; App.js'teki TOKEN ile aynı olmalı
const SCROLL_UP = 1; // Fare tekerleği ters çalışırsa -1 yap
const actionsMap = createActions({ scrollUp: SCROLL_UP });
app.use(express.json());

app.use((req, res, next) => {
  if (TOKEN && req.query.t !== TOKEN) return res.status(401).send({ status: 'unauthorized' });
  next();
});

/* ------------------------------------------------------------------ */
/*  MEDYA: Windows'un "şu an çalan" oturumunu sürekli okuyan PowerShell */
/*  (tek bir kalıcı işlem; her istekte yeni PowerShell açılmıyor)       */
/* ------------------------------------------------------------------ */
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

    # Yontem 1: .NET akisina cevirip oku (Size 0 bildirse bile calisir)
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

    # Yontem 2: DataReader ile boyuta bakmadan oku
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
        # Uygulama konumu seyrek bildirir (örn. Chrome): bildirimden beri geçen süreyi ekle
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
        pos = [math]::Round($posNow, 2)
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
  Start-Sleep -Milliseconds 400
}
`;

let media = { has: false };
let lastKey = '';
let artBuf = null;
let artVer = 0;
let mediaBuf = '';
const seekHold = { until: 0, pos: 0, at: 0 };

let missCount = 0;
function handleMedia(d) {
  if (!d.has) {
    // Tek tek başarısız okumalar "Medya Çalmıyor" yanıp sönmesine yol açıyordu: 4 üst üste boş okumayı bekle
    if (++missCount >= 4) media = { has: false };
    return;
  }
  missCount = 0;
  if (d.key !== lastKey) {
    lastKey = d.key;
    artBuf = null;
    artVer++;
  }
  if (d.art) {
    artBuf = Buffer.from(d.art, 'base64');
    artVer++;
  }
  // Seek'ten hemen sonra bazı uygulamalar (Chrome vb.) konumu geç günceller; o sürede bizim hedefimizi kullan
  if (Date.now() < seekHold.until) {
    d.pos = Math.round((seekHold.pos + (d.playing ? (Date.now() - seekHold.at) / 1000 : 0)) * 10) / 10;
  }
  d.at = Date.now();
  media = d;
}

function startMediaWorker() {
  const file = path.join(os.tmpdir(), 'touchbar-media.ps1');
  fs.writeFileSync(file, MEDIA_PS, 'utf8');
  const ps = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
    { windowsHide: true }
  );
  ps.stdout.setEncoding('utf8');
  ps.stdout.on('data', (chunk) => {
    mediaBuf += chunk;
    let i;
    while ((i = mediaBuf.indexOf('\n')) >= 0) {
      const line = mediaBuf.slice(0, i).replace(/^\uFEFF/, '').trim();
      mediaBuf = mediaBuf.slice(i + 1);
      if (!line) continue;
      try {
        handleMedia(JSON.parse(line));
      } catch (e) { }
    }
  });
  ps.stderr.setEncoding('utf8');
  ps.stderr.on('data', (e) => console.log('[medya]', e.trim()));
  ps.on('exit', () => setTimeout(startMediaWorker, 2000));
}

/* ------------------------------------------------------------------ */
/*  PARLAKLIK: kalıcı PowerShell, istekleri sırayla işler              */
/*  (eskiden her 100 ms'de yeni PowerShell açılıyordu -> bozuluyordu)   */
/* ------------------------------------------------------------------ */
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
  const file = path.join(os.tmpdir(), 'touchbar-brightness.ps1');
  fs.writeFileSync(file, BRIGHT_PS, 'utf8');
  brightPending = 0;
  brightPs = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
    { windowsHide: true }
  );
  brightPs.stdout.setEncoding('utf8');
  brightPs.stdout.on('data', (chunk) => {
    const n = (chunk.match(/ok/g) || []).length;
    brightPending = Math.max(0, brightPending - n);
  });
  brightPs.stdin.on('error', () => { });
  brightPs.on('exit', () => {
    brightPs = null;
    setTimeout(startBrightnessWorker, 2000);
  });
}

function changeBrightness(delta) {
  if (!brightPs) return;
  if (brightPending >= 2) return; // iş birikmesin, basılı tutarken akıcı kalsın
  brightPending++;
  brightPs.stdin.write(`${delta}\n`);
}

function setBrightness(value) {
  if (!brightPs) return 'Parlaklık servisi hazır değil';
  brightPending++;
  brightPs.stdin.write(`=${value}\n`);
  return `Parlaklık %${value}`;
}

/* ------------------------------------------------------------------ */
/*  SEEK: kalıcı PowerShell (her seek'te yeni PowerShell açılmıyor)     */
/* ------------------------------------------------------------------ */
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
  const file = path.join(os.tmpdir(), 'touchbar-seek.ps1');
  fs.writeFileSync(file, SEEK_PS, 'utf8');
  seekPs = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
    { windowsHide: true }
  );
  seekPs.stderr.setEncoding('utf8');
  seekPs.stderr.on('data', (e) => console.log('[seek]', e.trim()));
  seekPs.stdin.on('error', () => { });
  seekPs.on('exit', () => {
    seekPs = null;
    setTimeout(startSeekWorker, 2000);
  });
}

/* ------------------------------------------------------------------ */
/*  ROUTES                                                              */
/* ------------------------------------------------------------------ */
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
        default:
          console.log('Bilinmeyen komut:', action);
          return res.send({ status: 'unknown', message: 'Komut tanımlı değil' });
      }
    }
    // Sadece metin döndüren komutlar telefonda bildirim olur
    if (typeof message === 'string' && message) return res.send({ status: 'success', message });
    res.send({ status: 'success' });

  } catch (e) {
    console.error('Komut işleme hatası:', action, e && e.message ? e.message : e);
    res.send({ status: 'error', message: e && e.message ? e.message : 'Komut çalıştırılamadı' });
  }

});

/* ------------------------------------------------------------------ */
/*  ÖZEL SEKMELER: touchbar-tabs.json dosyasında kalıcı saklanır        */
/* ------------------------------------------------------------------ */
const TABS_FILE = path.join(__dirname, 'touchbar-tabs.json');
let customTabs = [];
try {
  const d = JSON.parse(fs.readFileSync(TABS_FILE, 'utf8'));
  if (Array.isArray(d.tabs)) customTabs = d.tabs;
} catch (e) { }

app.get('/tabs', (req, res) => {
  res.json({ tabs: customTabs });
});

app.post('/tabs', (req, res) => {
  const raw = req.body && req.body.tabs;
  if (!Array.isArray(raw)) return res.send({ status: 'error', message: 'Geçersiz veri' });
  const tabs = raw.slice(0, 60).map((x) => ({
    id: String((x && x.id) || '').slice(0, 40),
    title: String((x && x.title) || 'Sekme').slice(0, 40),
    items: Array.isArray(x && x.items)
      ? x.items.filter((i) => typeof i === 'string').map((i) => i.slice(0, 60)).slice(0, 300)
      : [],
  })).filter((x) => x.id);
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

/* ------------------------------------------------------------------ */
/*  UYGULAMA AYARLARI (tema, widget düzeni, tercihler):                 */
/*  touchbar-settings.json dosyasında kalıcı saklanır                   */
/* ------------------------------------------------------------------ */
const SETTINGS_FILE = path.join(__dirname, 'touchbar-settings.json');
let appSettings = null;
try {
  const d = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  if (d && typeof d === 'object' && d.settings && typeof d.settings === 'object') appSettings = d.settings;
} catch (e) { }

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

app.get('/stats', (req, res) => {
  res.json(getStats());
});

function currentPos() {
  let p = media.pos || 0;
  if (media.playing && media.at) p += (Date.now() - media.at) / 1000;
  const d = media.dur || 0;
  return Math.round((d > 0 ? Math.min(d, p) : p) * 100) / 100;
}

// Kaynak uygulama kimliğinden okunur ad (sanatçı boşsa gösterilir)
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
  if (!media.has) {
    return res.json({
      title: 'Medya Çalmıyor',
      artist: 'Spotify / YouTube',
      artwork: null,
      position: 0,
      duration: 0,
      isPlaying: false,
    });
  }
  res.json({
    title: media.title || 'Bilinmeyen Parça',
    artist: media.artist || prettySource(media.app) || 'Bilinmeyen Sanatçı',
    kind: !media.artist && !artBuf ? 'video' : 'music',
    source: prettySource(media.app),
    artwork: artBuf
      ? `http://${req.headers.host}/artwork?v=${artVer}${TOKEN ? '&t=' + encodeURIComponent(TOKEN) : ''}`
      : null,
    position: currentPos(),
    duration: media.dur || 0,
    isPlaying: !!media.playing,
  });
});

app.get('/debug', (req, res) => {
  res.json({ media: { ...media, art: undefined }, artBytes: artBuf ? artBuf.length : 0, artVer });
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
  res.type(artBuf[0] === 0x89 ? 'png' : 'jpeg');
  res.set('Cache-Control', 'no-store');
  res.send(artBuf);
});

/* ------------------------------------------------------------------ */
/*  SÖZLER: LRCLIB'den zaman damgalı sözleri çeker (önbellekli)         */
/* ------------------------------------------------------------------ */
async function getJsonHttps(url, timeout = 5000, headers) {
  // LRCLIB ara sıra 502/503/504 verir: kısa bekleyip 3 kez dene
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
    const req = https.get(url, { timeout, headers: headers || { 'User-Agent': 'TouchBarRemote/1.0', Accept: 'application/json' } }, (res) => {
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
    });
    req.on('timeout', () => req.destroy(new Error('zaman aşımı')));
    req.on('error', reject);
  });
}

function parseLrc(text) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const m = /^((?:\[\d+:\d+(?:[.:]\d+)?\])+)\s*(.*)$/.exec(raw.trim());
    if (!m) continue;
    const body = m[2].trim();
    for (const t of m[1].matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)) {
      out.push({ t: Number(t[1]) * 60 + Number(t[2].replace(':', '.')), text: body });
    }
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

const lyricsCache = new Map();

async function findLrclib(title, artist, duration) {
  const qs = (o) =>
    Object.entries(o)
      .filter(([, v]) => v !== '' && v != null)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
  const base = 'https://lrclib.net/api';
  let rec = null;
  if (title && artist) {
    try {
      rec = await getJsonHttps(`${base}/get?${qs({ track_name: title, artist_name: artist, duration: duration > 0 ? Math.round(duration) : '' })}`);
    } catch (e) { }
    if (rec && rec.syncedLyrics) return parseLrc(rec.syncedLyrics);
  }
  const list = await getJsonHttps(
    `${base}/search?${qs(artist ? { track_name: title, artist_name: artist } : { q: title })}`
  );
  if (Array.isArray(list)) {
    const cands = list
      .filter((r) => r && r.syncedLyrics)
      .filter((r) => !(duration > 0) || !r.duration || Math.abs(r.duration - duration) <= 6)
      .sort((a, b) => Math.abs((a.duration || 0) - duration) - Math.abs((b.duration || 0) - duration));
    if (cands.length) return parseLrc(cands[0].syncedLyrics);
  }
  return [];
}


// Yedek kaynak: NetEase (anahtar gerekmez; Türkçe şarkıların bir kısmı burada da bulunur)
async function findNetease(title, artist, duration) {
  const H = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    Referer: 'https://music.163.com/',
    Accept: 'application/json',
  };
  const q = encodeURIComponent(`${title} ${artist}`.trim());
  const r = await getJsonHttps(
    `https://music.163.com/api/search/get/web?csrf_token=&s=${q}&type=1&offset=0&total=true&limit=8`,
    7000,
    H
  );
  const songs = (r && r.result && r.result.songs) || [];
  const norm = (x) => String(x || '').toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '');
  const nt = norm(title);
  const cands = songs
    .filter((x) => !(duration > 0) || !x.duration || Math.abs(x.duration / 1000 - duration) <= 6)
    .sort((a, b) => Number(norm(b.name).includes(nt)) - Number(norm(a.name).includes(nt)));
  for (const c of cands.slice(0, 3)) {
    if (!norm(c.name).includes(nt) && !nt.includes(norm(c.name))) continue;
    const l = await getJsonHttps(`https://music.163.com/api/song/lyric?id=${c.id}&lv=1&kv=1&tv=-1`, 7000, H);
    const lines = parseLrc(l && l.lrc && l.lrc.lyric);
    if (lines.length) return lines;
  }
  return [];
}

async function findLyrics(title, artist, duration) {
  // İki kaynağı aynı anda ara, ilk bulunanı kullan
  let lastErr = null;
  const wrap = (p) =>
    p.then(
      (lines) => {
        if (lines.length) return lines;
        throw new Error('__bos');
      },
      (e) => {
        lastErr = e;
        throw e;
      }
    );
  try {
    return await Promise.any([wrap(findLrclib(title, artist, duration)), wrap(findNetease(title, artist, duration))]);
  } catch (e) {
    if (lastErr) throw lastErr; // bir kaynak hata verdiyse "error" dön (önbelleğe alınmaz, tekrar denenir)
    return [];
  }
}

app.get('/lyrics', async (req, res) => {
  const title = String(req.query.title || '').trim();
  const artist = String(req.query.artist || '').trim();
  const duration = parseFloat(req.query.duration) || 0;
  if (!title) return res.json({ status: 'none', lines: [] });
  const key = `${title}|${artist}|${Math.round(duration / 5)}`;
  if (lyricsCache.has(key)) return res.json(lyricsCache.get(key));
  try {
    const lines = await findLyrics(title, artist, duration);
    const out = lines.length ? { status: 'ok', lines } : { status: 'none', lines: [] };
    if (lyricsCache.size > 200) lyricsCache.delete(lyricsCache.keys().next().value);
    lyricsCache.set(key, out);
    res.json(out);
  } catch (e) {
    console.log('[sozler]', e && e.message ? e.message : e);
    res.json({ status: 'error', lines: [] }); // önbelleğe alınmaz, uygulama kısa süre sonra tekrar dener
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
  // Varsayilan hoparlorun ana ses seviyesini (0-100) ve sessiz durumunu okur (Core Audio / WASAPI)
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
  Start-Sleep -Milliseconds 250
}
`;

let sysVolState = { level: null, muted: false, at: 0 };
let sysVolBuf = '';
let sysVolFails = 0;
let sysVolErrLogged = false;

function startVolumeReader() {
  if (sysVolFails >= 3) {
    console.log('[ses-oku] okunamadı, ses senkronu kapalı (kontrol yine de çalışır).');
    return;
  }
  const file = path.join(os.tmpdir(), 'touchbar-volread.ps1');
  fs.writeFileSync(file, VOLREAD_PS, 'utf8');
  let gotValue = false;
  // 32-bit Node 32-bit PowerShell başlatır; ses COM sınıfı 64-bit tarafta kayıtlı olabilir -> sysnative ile 64-bit PowerShell
  let psExe = 'powershell.exe';
  if (process.arch === 'ia32' && process.env.PROCESSOR_ARCHITEW6432) {
    psExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'sysnative', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  }
  const ps = spawn(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], {
    windowsHide: true,
  });
  ps.on('error', () => { });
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
    if (!gotValue) sysVolFails++;
    setTimeout(startVolumeReader, 3000);
  });
}

app.get('/volume', (req, res) => {
  res.json({ volume: sysVolState.level, muted: sysVolState.muted });
});

app.listen(PORT, '0.0.0.0', () => {
  startMediaWorker();
  startVolumeReader();
  startBrightnessWorker();
  startSeekWorker();
  startBackground(); // ses servisi, CPU/RAM/pil istatistikleri
  console.log(`Touch Bar sunucusu çalışıyor: ${PORT}`);
});