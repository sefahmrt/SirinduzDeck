const express = require('express');
const os = require('os');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');

const router = express.Router();
const LHM_URL = process.env.LHM_URL || 'http://127.0.0.1:8085/data.json';
const GB = 1024 ** 3;
const CPU_MODEL = (os.cpus()[0] || {}).model || '';
const TOTAL_MEM = os.totalmem();
const TOTAL_MEM_GB = Math.round((TOTAL_MEM / GB) * 10) / 10;
const round = (v, d = 1) => (v == null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

const run = (file, args, timeout = 6000) =>
  new Promise((resolve) => {
    execFile(file, args, { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, out) =>
      resolve(err ? null : String(out))
    );
  });

let prevCpu = os.cpus();
function cpuLoad() {
  const cur = os.cpus();
  const cores = cur.map((c, i) => {
    const a = (prevCpu[i] || c).times;
    const b = c.times;
    const total =
      (b.user - a.user) +
      (b.nice - a.nice) +
      (b.sys - a.sys) +
      (b.idle - a.idle) +
      (b.irq - a.irq);
    return total > 0 ? Math.max(0, Math.min(100, 100 * (1 - (b.idle - a.idle) / total))) : 0;
  });
  prevCpu = cur;
  return { cores: cores.map((v) => Math.round(v)), load: cores.reduce((s, v) => s + v, 0) / (cores.length || 1) };
}

const PERF_WORKER_PS = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$maxClock = (Get-CimInstance Win32_Processor | Select-Object -First 1).MaxClockSpeed
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $n = Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface
    $d = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'"
    $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
    $s = Get-CimInstance Win32_PerfFormattedData_PerfOS_System
    $pi = Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'"
    $top = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process |
      Where-Object { $_.Name -ne '_Total' -and $_.Name -ne 'Idle' } |
      Sort-Object PercentProcessorTime, WorkingSetPrivate -Descending | Select-Object -First 8
    $drv = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3"
    $payload = [pscustomobject]@{
      down = ($n | Measure-Object BytesReceivedPersec -Sum).Sum
      up = ($n | Measure-Object BytesSentPersec -Sum).Sum
      read = $d.DiskReadBytesPersec
      write = $d.DiskWriteBytesPersec
      idle = $d.PercentIdleTime
      commit = $m.PercentCommittedBytesInUse
      procs = $s.Processes
      threads = $s.Threads
      perfPct = $pi.PercentProcessorPerformance
      maxClock = $maxClock
      top = @($top | ForEach-Object { @{ name = $_.Name; cpu = $_.PercentProcessorTime; mem = $_.WorkingSetPrivate } })
      drives = @($drv | ForEach-Object { @{ name = $_.DeviceID; size = $_.Size; free = $_.FreeSpace } })
    }
    [Console]::Out.WriteLine(($payload | ConvertTo-Json -Depth 4 -Compress))
  } catch {
    [Console]::Out.WriteLine('{}')
  }
  [Console]::Out.Flush()
}
`;

let perfPs = null;
let perfPsBuf = '';
let perfPsPending = false;
let perfIdleTimer = null;
let winData = null;

function stopPerfWorker() {
  clearTimeout(perfIdleTimer);
  perfIdleTimer = null;
  perfPsPending = false;
  if (perfPs) {
    try {
      perfPs.kill();
    } catch (e) {}
    perfPs = null;
  }
  perfPsBuf = '';
}

function schedulePerfWorkerIdle() {
  clearTimeout(perfIdleTimer);
  perfIdleTimer = setTimeout(stopPerfWorker, 30000);
}

function ensurePerfWorker() {
  if (process.platform !== 'win32') return null;
  schedulePerfWorkerIdle();
  if (perfPs) return perfPs;
  try {
    const file = path.join(os.tmpdir(), 'sirinduzdeck-perf-worker.ps1');
    fs.writeFileSync(file, PERF_WORKER_PS, 'utf8');
    perfPsBuf = '';
    perfPsPending = false;
    perfPs = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], {
      windowsHide: true,
    });
    perfPs.stdout.setEncoding('utf8');
    perfPs.stdout.on('data', (chunk) => {
      perfPsBuf += chunk;
      let idx;
      while ((idx = perfPsBuf.indexOf('\n')) >= 0) {
        const line = perfPsBuf.slice(0, idx).replace(/^\uFEFF/, '').trim();
        perfPsBuf = perfPsBuf.slice(idx + 1);
        perfPsPending = false;
        if (!line) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            winData = parsed;
          }
        } catch (e) {}
      }
    });
    perfPs.stdin.on('error', () => {});
    perfPs.on('error', () => {
      perfPs = null;
      perfPsPending = false;
    });
    perfPs.on('exit', () => {
      perfPs = null;
      perfPsPending = false;
    });
  } catch (e) {
    perfPs = null;
  }
  return perfPs;
}

function triggerWindowsSample() {
  const worker = ensurePerfWorker();
  if (!worker || perfPsPending) return;
  perfPsPending = true;
  try {
    worker.stdin.write('1\n');
  } catch (e) {
    perfPsPending = false;
  }
}

async function readPing() {
  const win = process.platform === 'win32';
  const out = await run('ping', win ? ['-n', '1', '-w', '1500', '1.1.1.1'] : ['-c', '1', '-W', '2', '1.1.1.1'], 3000);
  const m = out && /[=<]\s*(\d+(?:[.,]\d+)?)\s*ms/i.exec(out);
  return m ? Math.round(parseFloat(m[1].replace(',', '.'))) : null;
}

async function readNvidia() {
  const out = await run('nvidia-smi', [
    '--query-gpu=name,utilization.gpu,temperature.gpu,clocks.gr,memory.used,memory.total,power.draw,fan.speed',
    '--format=csv,noheader,nounits',
  ], 2500);
  if (!out) return null;
  const f = out.trim().split('\n')[0].split(',').map((x) => x.trim());
  const n = (i) => (isFinite(parseFloat(f[i])) ? parseFloat(f[i]) : null);
  return {
    name: f[0],
    load: n(1),
    temp: n(2),
    clock: n(3),
    memUsed: n(4) == null ? null : round(n(4) / 1024),
    memTotal: n(5) == null ? null : round(n(5) / 1024),
    power: n(6),
    fan: n(7),
    fanUnit: '%',
  };
}

const getJson = (url) =>
  new Promise((resolve) => {
    const req = http.get(url, { timeout: 900 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve(null);
        }
      });
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(null));
  });

const parseValue = (text) => {
  const m = /-?\d+(?:[.,]\d+)?/.exec(String(text || '').replace(/\s(?=\d{3}\b)/g, ''));
  return m ? parseFloat(m[0].replace(',', '.')) : null;
};

const typeFromGroup = {
  temperatures: 'Temperature',
  load: 'Load',
  clocks: 'Clock',
  powers: 'Power',
  voltages: 'Voltage',
  fans: 'Fan',
  controls: 'Control',
  data: 'Data',
};

function kindOf(id, images) {
  const s = (id || '').toLowerCase();
  if (/^\/(gpu|atigpu|nvidiagpu|intelgpu)/.test(s)) return 'gpu';
  if (/^\/(intelcpu|amdcpu|cpu)/.test(s)) return 'cpu';
  if (/^\/(ram|vram|memory)/.test(s)) return 'ram';
  if (/^\/(nvme|hdd|ssd|ata|scsi|storage)/.test(s)) return 'disk';
  if (/^\/(lpc|motherboard|mainboard)/.test(s)) return 'board';
  const img = images.join(' ').toLowerCase();
  if (/nvidia|\/ati|amdgpu/.test(img)) return 'gpu';
  if (/cpu\.png/.test(img)) return 'cpu';
  if (/ram\.png/.test(img)) return 'ram';
  if (/hdd\.png/.test(img)) return 'disk';
  if (/mainboard|chip\.png/.test(img)) return 'board';
  return null;
}

function flatten(node, ctx = { images: [], group: '' }, out = []) {
  if (!node) return out;
  const kids = node.Children || [];
  if (!kids.length) {
    const type = node.Type || typeFromGroup[ctx.group.toLowerCase()];
    const value = parseValue(node.Value);
    const kind = kindOf(node.SensorId, ctx.images);
    if (type && value != null && kind) out.push({ kind, type, name: node.Text || '', value, id: node.SensorId || '' });
    return out;
  }
  const next = { images: [...ctx.images, node.ImageURL || ''], group: node.Text || '' };
  kids.forEach((k) => flatten(k, next, out));
  return out;
}

function pick(list, kind, type, prefer = [], fallback = true) {
  const set = list.filter((x) => x.kind === kind && (x.type === type || (type === 'SmallData' && x.type === 'Data')));
  for (const re of prefer) {
    const hit = set.find((x) => re.test(x.name));
    if (hit) return hit.value;
  }
  return fallback && set.length ? Math.max(...set.map((x) => x.value)) : null;
}

function readLhm(tree) {
  const all = flatten(tree).filter(
    (x) => !(x.type === 'Temperature' && /limit|resolution|critical|warning|distance|threshold/i.test(x.name))
  );
  if (!all.length) return null;
  const gpuTemp = pick(all, 'gpu', 'Temperature', [/^gpu core$/i, /core/i]);
  return {
    cpu: {
      temp: pick(all, 'cpu', 'Temperature', [/package/i, /tctl|tdie/i, /core average/i]),
      power: pick(all, 'cpu', 'Power', [/package/i]),
      volt: pick(all, 'cpu', 'Voltage', [/^cpu core$/i, /vcore|core \(svi/i]),
    },
    gpu: {
      load: pick(all, 'gpu', 'Load', [/^gpu core$/i, /d3d 3d/i]),
      temp: gpuTemp,
      hotspot: pick(all, 'gpu', 'Temperature', [/hot ?spot/i], false),
      clock: pick(all, 'gpu', 'Clock', [/^gpu core$/i]),
      power: pick(all, 'gpu', 'Power', [/package|total|gpu power/i]),
      fan: pick(all, 'gpu', 'Fan'),
      memUsed: pick(all, 'gpu', 'SmallData', [/^gpu memory used$/i, /d3d dedicated memory used/i], false),
      memTotal: pick(all, 'gpu', 'SmallData', [/^gpu memory total$/i], false),
    },
    disk: { temp: pick(all, 'disk', 'Temperature') },
    board: {
      temp: pick(all, 'board', 'Temperature', [/system|motherboard|mainboard/i, /temperature #1/i], false),
      fan: pick(all, 'board', 'Fan', [/cpu/i, /fan #[12]/i]),
    },
  };
}

let pingMs = null;
let nvidia = null;
let nvidiaMissing = 0;
let lastNvidia = 0;
let lastRefresh = 0;
let lastPing = 0;
let slowBusy = false;

let cachedLhm = null;
let lhmBusy = false;
let lastLhm = 0;
let lhmBackoffMs = 1500;

let cachedPayload = null;
let cachedPayloadAt = 0;

async function refreshLhm() {
  const now = Date.now();
  if (lhmBusy || now - lastLhm < lhmBackoffMs) return;
  lhmBusy = true;
  try {
    const tree = await getJson(LHM_URL);
    if (tree) {
      cachedLhm = readLhm(tree);
      lhmBackoffMs = 1500;
    } else {
      cachedLhm = null;
      lhmBackoffMs = Math.min(15000, lhmBackoffMs * 2);
    }
  } finally {
    lastLhm = Date.now();
    lhmBusy = false;
  }
}

async function refreshSlow() {
  const now = Date.now();
  if (slowBusy || now - lastRefresh < 3000) return;
  slowBusy = true;
  try {
    triggerWindowsSample();
    const wantPing = now - lastPing > 15000;
    const tryNv = nvidiaMissing < 3 || now - lastNvidia > 60000;
    if (tryNv) lastNvidia = now;
    const [n, p] = await Promise.all([
      tryNv ? readNvidia() : Promise.resolve(nvidia),
      wantPing ? readPing() : Promise.resolve(pingMs),
    ]);
    if (tryNv) {
      nvidia = n;
      nvidiaMissing = n ? 0 : nvidiaMissing + 1;
    }
    if (wantPing) {
      lastPing = Date.now();
      pingMs = p;
    }
  } finally {
    lastRefresh = Date.now();
    slowBusy = false;
  }
}

const merge = (base, over) => {
  const out = { ...base };
  Object.entries(over || {}).forEach(([k, v]) => {
    if (v != null) out[k] = v;
  });
  return out;
};

router.get('/perf', (req, res) => {
  try {
    const now = Date.now();
    refreshSlow();
    refreshLhm();
    if (cachedPayload && now - cachedPayloadAt < 800) {
      return res.json(cachedPayload);
    }

    const lhm = cachedLhm;
    const { load, cores } = cpuLoad();
    const w = winData || {};
    const used = TOTAL_MEM - os.freemem();

    let gpu = {};
    if (lhm) {
      const g = { ...lhm.gpu };
      if (g.memUsed != null) g.memUsed = round(g.memUsed / 1024);
      if (g.memTotal != null) g.memTotal = round(g.memTotal / 1024);
      if (g.fan != null) g.fanUnit = 'RPM';
      gpu = merge({}, g);
    }
    if (nvidia) gpu = merge(gpu, nvidia);

    const processes = {};
    (w.top || []).forEach((p) => {
      const name = String(p.name).replace(/#\d+$/, '');
      const item = processes[name] || (processes[name] = { name, cpu: 0, mem: 0 });
      item.cpu += (p.cpu || 0) / (cores.length || 1);
      item.mem += (p.mem || 0) / 1048576;
    });

    cachedPayload = {
      lhm: !!lhm,
      cpu: merge(
        {
          load: round(load),
          cores,
          name: CPU_MODEL,
          clock: w.maxClock && w.perfPct ? Math.round((w.maxClock * w.perfPct) / 100) : null,
        },
        lhm && lhm.cpu
      ),
      ram: {
        load: round((100 * used) / TOTAL_MEM),
        used: round(used / GB),
        free: round((TOTAL_MEM - used) / GB),
        total: TOTAL_MEM_GB,
        commit: w.commit ?? null,
      },
      gpu,
      net: { down: w.down ?? null, up: w.up ?? null },
      disk: merge(
        {
          read: w.read ?? null,
          write: w.write ?? null,
          active: w.idle == null ? null : Math.max(0, Math.min(100, 100 - w.idle)),
          drives: (w.drives || []).filter((d) => d.size > 0).map((d) => ({
            name: d.name,
            total: Math.round(d.size / GB),
            used: Math.round((d.size - d.free) / GB),
            percent: Math.round((100 * (d.size - d.free)) / d.size),
          })),
        },
        lhm && lhm.disk
      ),
      board: lhm ? lhm.board : {},
      sys: { procs: w.procs ?? null, threads: w.threads ?? null, uptime: Math.round(os.uptime()) },
      ping: pingMs,
      top: Object.values(processes)
        .map((p) => ({ name: p.name, cpu: round(p.cpu), mem: Math.round(p.mem) }))
        .sort((a, b) => b.cpu - a.cpu || b.mem - a.mem)
        .slice(0, 8),
    };
    cachedPayloadAt = now;
    res.json(cachedPayload);
  } catch (e) {
    res.status(500).json({ status: 'error', message: e.message });
  }
});

process.on('exit', stopPerfWorker);

router.cleanup = stopPerfWorker;
router._test = { readLhm, parseValue };

module.exports = router;
