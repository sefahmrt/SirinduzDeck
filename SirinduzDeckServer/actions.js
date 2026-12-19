const robot = require('robotjs');
const { exec, execFile, spawn } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

/* ------------------------------------------------------------------ */
/*  Ayarlar                                                             */
/* ------------------------------------------------------------------ */
const MOUSE_STEP = 25; // fare yön tuşu başına piksel
const SCROLL_STEP = 120; // bir tekerlek çentiği (Windows WHEEL_DELTA)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const two = (n) => String(n).padStart(2, '0');

/* ------------------------------------------------------------------ */
/*  PowerShell yardımcıları                                             */
/*  Komutlar -EncodedCommand ile gönderilir → tırnak/kaçış sorunu yok   */
/* ------------------------------------------------------------------ */
// PowerShell tek tırnaklı string
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

const PS_HEAD =
  "$ProgressPreference='SilentlyContinue';try{[Console]::OutputEncoding=[System.Text.Encoding]::UTF8}catch{};";

function psArgs(command) {
  const encoded = Buffer.from(PS_HEAD + command, 'utf16le').toString('base64');
  return [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-OutputFormat',
    'Text',
    '-EncodedCommand',
    encoded,
  ];
}

// Sonucu beklemeden çalıştırır (uyku, ekran kapatma gibi)
function psRun(command) {
  const child = execFile('powershell.exe', psArgs(command), { windowsHide: true }, (err, stdout, stderr) => {
    if (err) console.error('PowerShell hatası:', String(stderr || err.message).trim().slice(0, 300));
  });
  if (child.stdin) child.stdin.end();
}

// Çıktıyı döndürür; hata olursa reject eder
function psExec(command, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'powershell.exe',
      psArgs(command),
      { windowsHide: true, timeout, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(String(stderr || err.message).trim() || 'PowerShell hatası'));
        resolve(String(stdout).trim());
      }
    );
    if (child.stdin) child.stdin.end();
  });
}

// cmd komutu çalıştırıp çıktıyı döndürür
function execP(cmd, timeout = 10000) {
  return new Promise((resolve, reject) => {
    exec(cmd, { windowsHide: true, encoding: 'utf8', timeout }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        return reject(err);
      }
      resolve(String(stdout));
    });
  });
}

// Uygulama / belge / URL açan komut. Açılamazsa telefonda hata bildirimi çıkar.
const launch = (label, script) => async () => {
  try {
    await psExec(`$ErrorActionPreference='Stop';${script}`, 15000);
  } catch (e) {
    console.error(`${label} açılamadı:`, e.message.slice(0, 300));
    throw new Error(`${label} açılamadı (yüklü mü?)`);
  }
};
const start = (label, target, extra = '') => launch(label, `Start-Process ${q(target)} ${extra}`);
// shell: klasörleri (boşluk içerenler dahil) explorer ile aç
const shellFolder = (label, shell) =>
  launch(label, `Start-Process 'explorer.exe' -ArgumentList ${q('"' + shell + '"')}`);
// Önce birini dene, olmazsa diğerini
const startOr = (label, first, second) =>
  launch(label, `try { Start-Process ${q(first)} } catch { Start-Process ${q(second)} }`);

/* ------------------------------------------------------------------ */
/*  Klavye / fare yardımcıları                                          */
/* ------------------------------------------------------------------ */
// Çoklu tuş kombinasyonu (örn: Ctrl + C). Hata olsa bile tuşlar basılı kalmaz.
function keyCombo(modifiers, key) {
  const pressed = [];
  try {
    for (const m of modifiers) {
      robot.keyToggle(m, 'down');
      pressed.push(m);
    }
    robot.keyTap(key);
  } finally {
    pressed.reverse().forEach((m) => robot.keyToggle(m, 'up'));
  }
}
const combo = (mods, key) => () => {
  keyCombo(mods, key);
};
const tap = (key) => () => {
  robot.keyTap(key);
};
// VS Code'daki iki aşamalı kısayollar (Ctrl+K, sonra ...)
const chord = (second) => async () => {
  keyCombo(['control'], 'k');
  await sleep(150);
  second();
};

function moveMouse(dx, dy) {
  const { x, y } = robot.getMousePos();
  const { width, height } = robot.getScreenSize();
  const nx = Math.min(width - 1, Math.max(0, x + dx));
  const ny = Math.min(height - 1, Math.max(0, y + dy));
  robot.moveMouse(nx, ny);
}

function zoom(dir) {
  try {
    keyCombo(['control'], dir > 0 ? 'numpad_+' : 'numpad_-');
  } catch (e) {
    keyCombo(['control'], dir > 0 ? '=' : '-');
  }
}

const typeNow = (fn) => () => {
  robot.typeString(fn());
};
const dateTR = (d) => `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`;
const timeHM = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const dateISO = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/* ------------------------------------------------------------------ */
/*  Sistem durumu (CPU / RAM / pil) — App.js'in /stats isteği için      */
/* ------------------------------------------------------------------ */
let cpuPrev = os.cpus();
let cpuPct = 0;
let battery = null;
let noBattery = false;
let disk = null; // { used, total, percent } (GB) — sistem sürücüsü

function sampleCpu() {
  const cur = os.cpus();
  let idle = 0;
  let total = 0;
  cur.forEach((c, i) => {
    const p = cpuPrev[i];
    if (!p) return;
    for (const k of Object.keys(c.times)) total += c.times[k] - p.times[k];
    idle += c.times.idle - p.times.idle;
  });
  cpuPrev = cur;
  if (total > 0) cpuPct = Math.max(0, Math.min(100, Math.round(100 * (1 - idle / total))));
}

async function sampleBattery() {
  try {
    const out = await psExec(
      "$b = Get-CimInstance Win32_Battery | Select-Object -First 1; if ($b) { [string]$b.EstimatedChargeRemaining + '|' + [string]$b.BatteryStatus }"
    );
    const m = /^(\d+)\|(\d+)/.exec(out);
    if (m) {
      const status = Number(m[2]);
      battery = { percent: Number(m[1]), charging: [2, 3, 6, 7, 8, 9].includes(status) };
    } else {
      battery = null;
      noBattery = true; // masaüstü bilgisayar: tekrar tekrar sorma
    }
  } catch (e) {
    /* sessizce geç */
  }
}

async function sampleDisk() {
  try {
    const out = await psExec(
      "$d = Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Where-Object { $_.DeviceID -eq $env:SystemDrive } | Select-Object -First 1; if ($d) { [string]$d.Size + '|' + [string]$d.FreeSpace }"
    );
    const m = /^(\d+)\|(\d+)/.exec(out);
    if (m) {
      const t = Number(m[1]);
      const f = Number(m[2]);
      const gb = (n) => Math.round((n / 1073741824) * 10) / 10;
      if (t > 0) disk = { used: gb(t - f), total: gb(t), percent: Math.round((100 * (t - f)) / t) };
    }
  } catch (e) {
    /* sessizce geç */
  }
}

function getStats() {
  const total = os.totalmem();
  const free = os.freemem();
  const gb = (n) => Math.round((n / 1073741824) * 10) / 10;
  return {
    cpu: cpuPct,
    ramUsed: gb(total - free),
    ramTotal: gb(total),
    battery,
    disk,
    uptime: Math.floor(os.uptime()),
    cores: os.cpus().length,
    host: os.hostname(),
  };
}

/* ------------------------------------------------------------------ */
/*  SES: NirCmd + Gecikme Önleyici (Debounce) Sistem Kontrolü        */
/* ------------------------------------------------------------------ */

function execQuiet(cmd, timeout = 3000) {
  return new Promise((resolve) => {
    exec(cmd, { windowsHide: true, timeout }, (err) => {
      if (err) console.log('[ses] nircmd hatası:', String(err.message).trim().slice(0, 200));
      resolve(!err);
    });
  });
}

let volRunning = false;
let volNext = null; // beklerken gelen en son istenen değer

async function pumpVolume() {
  if (volRunning) return;
  volRunning = true;
  try {
    while (volNext !== null) {
      const target = volNext;
      volNext = null;
      await execQuiet(`nircmd.exe setsysvolume ${Math.round((target / 100) * 65535)}`);
    }
  } finally {
    volRunning = false; // ne olursa olsun kilit açılır
  }
}

async function volumeStep(delta) {
  const n = Math.round((delta / 100) * 65535);
  await execQuiet(`nircmd.exe changesysvolume ${n}`);
  return 'Ses güncellendi';
}

async function volumeSet(percent) {
  const p = Math.max(0, Math.min(100, Math.round(Number(percent))));
  if (!Number.isFinite(p)) return;
  volNext = p; // araya girenler atlanır, en sonuncusu mutlaka uygulanır
  pumpVolume();
  return `Ses %${p}`;
  
}

function startAudioWorker() {
  console.log('[ses] NirCmd optimize altyapı hazır.');
}


/* ------------------------------------------------------------------ */
/*  Bilgi yardımcıları                                                  */
/* ------------------------------------------------------------------ */
function localIps() {
  const all = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const n of nets[name] || []) {
      const v4 = n.family === 'IPv4' || n.family === 4;
      if (v4 && !n.internal && !n.address.startsWith('169.254.')) all.push({ name, address: n.address });
    }
  }
  const real = all.filter((a) => !/vethernet|vmware|virtualbox|loopback|bluetooth|hyper-v|wsl/i.test(a.name));
  return (real.length ? real : all).map((a) => a.address);
}

function httpsGet(url, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(data.trim()));
    });
    req.on('timeout', () => req.destroy(new Error('zaman aşımı')));
    req.on('error', reject);
  });
}

/* ------------------------------------------------------------------ */
/*  Aksiyon tablosu: id → fonksiyon                                     */
/*  Fonksiyon bir metin döndürürse telefonda bildirim olarak görünür;   */
/*  hata fırlatırsa hata mesajı bildirim olur.                          */
/* ------------------------------------------------------------------ */
function createActions(ctx = {}) {
  const dirSign = ctx.scrollUp === -1 ? -1 : 1;
  const scroll = (dir) => () => {
    robot.scrollMouse(0, dir * dirSign * SCROLL_STEP);
  };
  const mouse = (dx, dy) => () => moveMouse(dx, dy);
  const setting = (label, page) => start(label, `ms-settings:${page}`);
  const web = (label, url) => start(label, url);

  return {
    /* --- MEDYA & SES --- */
    play_pause: tap('audio_play'),
    next: tap('audio_next'),
    prev: tap('audio_prev'),
    media_stop: tap('audio_stop'),
    vol_up: tap('audio_vol_up'),
    vol_down: tap('audio_vol_down'),
    tool_mute: tap('audio_mute'),
    vol_up5: () => volumeStep(5),
    vol_down5: () => volumeStep(-5),
    vol_min: () => volumeSet(0),
    vol_max: () => volumeSet(100),
    vol_set: (val) => volumeSet(val),

    /* --- YOUTUBE (tarayıcıda YouTube sekmesi açıkken) --- */
    yt_play: tap('k'),
    yt_seek_back: tap('j'),
    yt_seek_fwd: tap('l'),
    yt_prev: combo(['shift'], 'p'),
    yt_next: combo(['shift'], 'n'),
    yt_subs: tap('c'),
    yt_fullscreen: tap('f'),
    yt_theater: tap('t'),
    yt_mute: tap('m'),

    /* --- SİSTEM GÜÇ --- */
    lock: () => {
      exec('rundll32.exe user32.dll,LockWorkStation', { windowsHide: true });
    },
    sleep: () => {
      psRun(
        'Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState([System.Windows.Forms.PowerState]::Suspend, $false, $false)'
      );
    },
    hibernate: () => {
      exec('shutdown /h', { windowsHide: true });
    },
    monitor_off: () => {
      psRun(
        "Add-Type -Namespace Win32 -Name Native -MemberDefinition '[DllImport(\"user32.dll\")] public static extern int SendMessage(int hWnd, int hMsg, int wParam, int lParam);'; [void][Win32.Native]::SendMessage(0xffff, 0x0112, 0xF170, 2)"
      );
    },
    keep_awake: () => toggleKeepAwake(),
    shutdown: () => {
      exec('shutdown /s /t 0', { windowsHide: true });
    },
    restart: () => {
      exec('shutdown /r /t 0', { windowsHide: true });
    },
    signout: () => {
      exec('shutdown /l', { windowsHide: true });
    },
    shutdown_30: async () => {
      try {
        await execP('shutdown /s /t 1800');
        return 'PC 30 dk sonra kapanacak';
      } catch (e) {
        throw new Error(
          e && e.code === 1190
            ? 'Zaten planlı bir kapatma var — önce “Kapatmayı İptal”e bas'
            : 'Kapatma zamanlanamadı'
        );
      }
    },
    shutdown_cancel: async () => {
      try {
        await execP('shutdown /a');
        return 'Planlı kapatma iptal edildi';
      } catch (e) {
        return 'İptal edilecek planlı kapatma yok';
      }
    },

    /* --- WINDOWS KISAYOLLARI --- */
    start_menu: tap('command'),
    show_desktop: combo(['command'], 'd'),
    task_view: combo(['command'], 'tab'),
    minimize_all: combo(['command'], 'm'),
    restore_all: combo(['command', 'shift'], 'm'),
    win_search: combo(['command'], 's'),
    action_center: combo(['command'], 'a'),
    notifications: combo(['command'], 'n'),
    win_settings: combo(['command'], 'i'),
    run_dialog: combo(['command'], 'r'),
    widgets: combo(['command'], 'w'),
    emoji: combo(['command'], '.'),
    clipboard_hist: combo(['command'], 'v'),
    snap_layouts: combo(['command'], 'z'),
    project: combo(['command'], 'p'),
    cast: combo(['command'], 'k'),
    game_bar: combo(['command'], 'g'),
    quick_link: combo(['command'], 'x'),

    /* --- PENCERE YÖNETİMİ --- */
    win_left: combo(['command'], 'left'),
    win_right: combo(['command'], 'right'),
    win_up: combo(['command'], 'up'),
    win_down: combo(['command'], 'down'),
    move_mon_left: combo(['command', 'shift'], 'left'),
    move_mon_right: combo(['command', 'shift'], 'right'),
    alt_tab: combo(['alt'], 'tab'),
    alt_tab_back: combo(['alt', 'shift'], 'tab'),
    new_desktop: combo(['command', 'control'], 'd'),
    desktop_left: combo(['command', 'control'], 'left'),
    desktop_right: combo(['command', 'control'], 'right'),
    close_desktop: combo(['command', 'control'], 'f4'),
    fullscreen: tap('f11'),
    close_window: combo(['alt'], 'f4'),

    /* --- DÜZENLEME --- */
    copy: combo(['control'], 'c'),
    paste: combo(['control'], 'v'),
    cut: combo(['control'], 'x'),
    paste_plain: combo(['control', 'shift'], 'v'),
    undo: combo(['control'], 'z'),
    redo: combo(['control'], 'y'),
    select_all: combo(['control'], 'a'),
    save: combo(['control'], 's'),
    find: combo(['control'], 'f'),
    replace: combo(['control'], 'h'),
    print: combo(['control'], 'p'),
    new_doc: combo(['control'], 'n'),
    open_doc: combo(['control'], 'o'),
    bold: combo(['control'], 'b'),
    italic: combo(['control'], 'i'),
    underline: combo(['control'], 'u'),

    /* --- TEMEL TUŞLAR --- */
    esc: tap('escape'),
    key_enter: tap('enter'),
    key_backspace: tap('backspace'),
    key_delete: tap('delete'),
    key_tab: tap('tab'),
    key_space: tap('space'),
    key_up: tap('up'),
    key_down: tap('down'),
    key_left: tap('left'),
    key_right: tap('right'),
    key_home: tap('home'),
    key_end: tap('end'),
    key_pgup: tap('pageup'),
    key_pgdn: tap('pagedown'),

    /* --- TARAYICI --- */
    tab_new: combo(['control'], 't'),
    tab_close: combo(['control'], 'w'),
    tab_reopen: combo(['control', 'shift'], 't'),
    tab_prev: combo(['control'], 'pageup'),
    tab_next: combo(['control'], 'pagedown'),
    tab_first: combo(['control'], '1'),
    tab_last: combo(['control'], '9'),
    nav_back: combo(['alt'], 'left'),
    nav_forward: combo(['alt'], 'right'),
    reload: tap('f5'),
    hard_reload: combo(['control'], 'f5'),
    address_bar: combo(['control'], 'l'),
    incognito: combo(['control', 'shift'], 'n'),
    bookmark: combo(['control'], 'd'),
    history: combo(['control'], 'h'),
    downloads: combo(['control'], 'j'),
    devtools: tap('f12'),
    zoom_in: () => zoom(1),
    zoom_out: () => zoom(-1),
    zoom_reset: combo(['control'], '0'),
    view_source: combo(['control'], 'u'),
    tab_search: combo(['control', 'shift'], 'a'),

    /* --- WEB --- */
    web_google: web('Google', 'https://google.com'),
    web_youtube: web('YouTube', 'https://youtube.com'),
    web_github: web('GitHub', 'https://github.com'),
    web_gmail: web('Gmail', 'https://mail.google.com'),
    web_drive: web('Drive', 'https://drive.google.com'),
    web_maps: web('Haritalar', 'https://maps.google.com'),
    web_translate: web('Çeviri', 'https://translate.google.com'),
    web_claude: web('Claude', 'https://claude.ai'),

    /* --- UYGULAMALAR --- */
    app_spotify: start('Spotify', 'spotify:'),
    app_chrome: start('Chrome', 'chrome'),
    app_code: start('VS Code', 'code', '-WindowStyle Hidden'),
    app_discord: start('Discord', 'discord:'),
    app_edge: start('Edge', 'msedge'),
    app_firefox: start('Firefox', 'firefox'),
    app_explorer: start('Dosyalar', 'explorer.exe'),
    app_notepad: start('Not Defteri', 'notepad'),
    tool_calc: start('Hesap Makinesi', 'calc'),
    app_paint: start('Paint', 'mspaint'),
    app_cmd: start('CMD', 'cmd'),
    app_powershell: start('PowerShell', 'powershell'),
    app_terminal: launch(
      'Terminal',
      "if (Get-Command wt -ErrorAction SilentlyContinue) { Start-Process 'wt' } else { Start-Process 'powershell' }"
    ),
    app_taskmgr: combo(['control', 'shift'], 'escape'),
    app_word: start('Word', 'winword'),
    app_excel: start('Excel', 'excel'),
    app_ppt: start('PowerPoint', 'powerpnt'),
    app_outlook: startOr('Outlook', 'outlook', 'ms-outlook:'),
    app_teams: startOr('Teams', 'ms-teams:', 'msteams:'),
    app_whatsapp: startOr('WhatsApp', 'whatsapp:', 'https://web.whatsapp.com'),
    app_telegram: startOr('Telegram', 'tg:', 'https://web.telegram.org'),
    app_steam: start('Steam', 'steam://open/main'),
    app_store: start('Mağaza', 'ms-windows-store:'),
    app_camera: start('Kamera', 'microsoft.windows.camera:'),
    app_photos: start('Fotoğraflar', 'ms-photos:'),
    app_clock: start('Saat', 'ms-clock:'),
    app_calendar: startOr('Takvim', 'outlookcal:', 'https://calendar.google.com'),
    launch_vettakip: start('VetTakip', 'C:\\Projeler\\VetTakip\\bin\\Debug\\VetTakip.exe'),
    launch_unity: start('Unity Hub', 'C:\\Program Files\\Unity Hub\\Unity Hub.exe'),

    /* --- ARAÇLAR --- */
    tool_shot: combo(['command', 'shift'], 's'), // alan seçerek ekran görüntüsü
    shot_full: tap('printscreen'), // tüm ekran → panoya
    shot_window: combo(['alt'], 'printscreen'), // aktif pencere → panoya
    shot_save: combo(['command'], 'printscreen'), // tüm ekran → Resimler\Ekran Görüntüleri
    app_snip: start('Kesme Aracı', 'snippingtool'),
    screen_record: combo(['command', 'alt'], 'r'), // Xbox Game Bar kaydı aç/kapat
    osk: start('Ekran Klavyesi', 'osk'),
    narrator: combo(['command', 'control'], 'enter'),

    /* --- KLASÖRLER --- */
    folder_downloads: shellFolder('İndirilenler', 'shell:Downloads'),
    folder_documents: shellFolder('Belgeler', 'shell:Personal'),
    folder_desktop: shellFolder('Masaüstü', 'shell:Desktop'),
    folder_pictures: shellFolder('Resimler', 'shell:My Pictures'),
    folder_music: shellFolder('Müzik', 'shell:My Music'),
    folder_videos: shellFolder('Videolar', 'shell:My Video'),
    folder_screenshots: launch(
      'Ekran Görüntüleri',
      "$p = Join-Path ([Environment]::GetFolderPath('MyPictures')) 'Screenshots'; if (-not (Test-Path $p)) { New-Item -ItemType Directory -Path $p | Out-Null }; Invoke-Item $p"
    ),
    folder_recent: shellFolder('Son Kullanılan', 'shell:Recent'),
    folder_startup: shellFolder('Başlangıç', 'shell:Startup'),
    folder_temp: launch('Temp', 'Invoke-Item $env:TEMP'),
    folder_thispc: shellFolder('Bu Bilgisayar', 'shell:MyComputerFolder'),
    folder_recycle: shellFolder('Geri Dönüşüm Kutusu', 'shell:RecycleBinFolder'),
    empty_recycle: async () => {
      try {
        await psExec("$ErrorActionPreference='SilentlyContinue'; Clear-RecycleBin -Force; exit 0");
        return 'Geri dönüşüm kutusu boşaltıldı';
      } catch (e) {
        throw new Error('Geri dönüşüm kutusu boşaltılamadı');
      }
    },

    /* --- WINDOWS AYARLARI --- */
    set_display: setting('Ekran ayarları', 'display'),
    set_sound: setting('Ses ayarları', 'sound'),
    set_bluetooth: setting('Bluetooth ayarları', 'bluetooth'),
    set_wifi: setting('Wi-Fi ayarları', 'network-wifi'),
    set_network: setting('Ağ ayarları', 'network'),
    set_airplane: setting('Uçak modu ayarları', 'network-airplanemode'),
    set_vpn: setting('VPN ayarları', 'network-vpn'),
    set_battery: setting('Pil ayarları', 'batterysaver'),
    set_power: setting('Güç ve uyku ayarları', 'powersleep'),
    set_apps: setting('Uygulama ayarları', 'appsfeatures'),
    set_startup: setting('Başlangıç uygulamaları', 'startupapps'),
    set_update: setting('Windows Update', 'windowsupdate'),
    set_personal: setting('Kişiselleştirme', 'personalization'),
    set_nightlight: setting('Gece ışığı ayarları', 'nightlight'),
    set_storage: setting('Depolama ayarları', 'storagesense'),
    set_notif: setting('Bildirim ayarları', 'notifications'),
    set_defaults: setting('Varsayılan uygulamalar', 'defaultapps'),
    set_mouse: setting('Fare ayarları', 'mousetouchpad'),
    set_datetime: setting('Tarih ve saat ayarları', 'dateandtime'),
    set_language: setting('Dil ayarları', 'regionlanguage'),
    set_privacy: setting('Gizlilik ayarları', 'privacy'),
    set_about: setting('Hakkında', 'about'),

    /* --- YÖNETİM ARAÇLARI --- */
    ctl_devmgr: start('Aygıt Yöneticisi', 'devmgmt.msc'),
    ctl_disk: start('Disk Yönetimi', 'diskmgmt.msc'),
    ctl_services: start('Hizmetler', 'services.msc'),
    ctl_events: start('Olay Günlüğü', 'eventvwr.msc'),
    ctl_msconfig: start('Sistem Yapılandırması', 'msconfig'),
    ctl_sysinfo: start('Sistem Bilgisi', 'msinfo32'),
    ctl_netconn: start('Ağ Bağlantıları', 'ncpa.cpl'),
    ctl_programs: start('Programlar ve Özellikler', 'appwiz.cpl'),
    ctl_sound: start('Ses Aygıtları', 'mmsys.cpl'),
    ctl_firewall: start('Güvenlik Duvarı', 'wf.msc'),
    ctl_resmon: start('Kaynak İzleyici', 'resmon'),
    ctl_dxdiag: start('DxDiag', 'dxdiag'),
    ctl_tasksched: start('Görev Zamanlayıcı', 'taskschd.msc'),
    ctl_cleanmgr: start('Disk Temizleme', 'cleanmgr'),
    ctl_comp: start('Bilgisayar Yönetimi', 'compmgmt.msc'),
    ctl_rdp: start('Uzak Masaüstü', 'mstsc'),
    ctl_control: start('Denetim Masası', 'control'),
    ctl_charmap: start('Karakter Haritası', 'charmap'),
    ctl_sysprops: start('Sistem Özellikleri', 'sysdm.cpl'),
    ctl_regedit: start('Kayıt Defteri', 'regedit'),

    /* --- BİLGİ (sonuç telefonda bildirim olarak görünür) --- */
    info_ip_local: () => {
      const ips = localIps();
      return ips.length ? `Yerel IP: ${ips.join(' | ')}` : 'Yerel IP bulunamadı';
    },
    info_ip_public: async () => {
      try {
        const ip = await httpsGet('https://api.ipify.org');
        if (!/^[0-9a-f:.]+$/i.test(ip)) throw new Error('geçersiz yanıt');
        return `Genel IP: ${ip}`;
      } catch (e) {
        throw new Error('Genel IP alınamadı (internet bağlantısı?)');
      }
    },
    copy_ip: async () => {
      const ips = localIps();
      if (!ips.length) throw new Error('Kopyalanacak IP bulunamadı');
      try {
        await psExec(`Set-Clipboard -Value ${q(ips[0])}`);
      } catch (e) {
        throw new Error('IP panoya kopyalanamadı');
      }
      return `Yerel IP panoya kopyalandı: ${ips[0]}`;
    },
    info_wifi: async () => {
      try {
        const out = await execP('chcp 65001>nul & netsh wlan show interfaces');
        const m = /^\s*SSID\s*:\s*(.+?)\s*$/m.exec(out);
        return m ? `Wi-Fi: ${m[1]}` : 'Wi-Fi bağlı değil (kablolu bağlantı olabilir)';
      } catch (e) {
        return 'Wi-Fi adaptörü bulunamadı';
      }
    },
    info_ping: async () => {
      try {
        const out = await execP('ping -n 1 -w 2000 8.8.8.8');
        const m = /[=<]\s*(\d+)\s*ms/i.exec(out);
        if (!m) throw new Error('yanıt yok');
        return `Ping: ${m[1]} ms (8.8.8.8)`;
      } catch (e) {
        throw new Error('Ping başarısız — internet yok gibi');
      }
    },
    net_flushdns: async () => {
      try {
        await execP('ipconfig /flushdns');
        return 'DNS önbelleği temizlendi';
      } catch (e) {
        throw new Error('DNS temizlenemedi — sunucuyu yönetici olarak çalıştır');
      }
    },
    info_battery: async () => {
      if (!noBattery) await sampleBattery();
      if (!battery) return 'Pil bulunamadı (masaüstü bilgisayar olabilir)';
      return `Pil: %${battery.percent}${battery.charging ? ' (şarjda)' : ''}`;
    },
    info_ram: () => {
      const s = getStats();
      return `RAM: ${s.ramUsed} / ${s.ramTotal} GB (%${Math.round((100 * s.ramUsed) / s.ramTotal)})`;
    },
    info_cpu: () => `İşlemci: %${cpuPct} kullanımda (${os.cpus().length} çekirdek)`,
    info_disk: async () => {
      try {
        const out = await psExec(
          "Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object { $_.DeviceID + ' ' + [math]::Round($_.FreeSpace/1GB) + '/' + [math]::Round($_.Size/1GB) + ' GB' }"
        );
        const parts = out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        return parts.length ? `Disk (boş/toplam): ${parts.join(' | ')}` : 'Disk bilgisi alınamadı';
      } catch (e) {
        throw new Error('Disk bilgisi alınamadı');
      }
    },
    info_uptime: () => {
      const t = Math.floor(os.uptime());
      const d = Math.floor(t / 86400);
      const h = Math.floor((t % 86400) / 3600);
      const m = Math.floor((t % 3600) / 60);
      return `Açık kalma: ${d > 0 ? d + ' gün ' : ''}${h} sa ${m} dk`;
    },
    info_hostname: () => {
      let user = '';
      try {
        user = os.userInfo().username;
      } catch (e) {}
      return `Bilgisayar: ${os.hostname()}${user ? ' (' + user + ')' : ''}`;
    },
    info_date: () =>
      new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),

    /* --- MAKRO (PC'de aktif olan yere yazar) --- */
    type_date: typeNow(() => dateTR(new Date())),
    type_time: typeNow(() => timeHM(new Date())),
    type_datetime: typeNow(() => `${dateTR(new Date())} ${timeHM(new Date())}`),
    type_iso: typeNow(() => dateISO(new Date())),
    type_timestamp: typeNow(() => String(Math.floor(Date.now() / 1000))),
    type_uuid: typeNow(() => crypto.randomUUID()),

    /* --- SUNUM (PowerPoint / PDF / Slides) --- */
    ppt_start: tap('f5'),
    ppt_start_cur: combo(['shift'], 'f5'),
    ppt_prev: tap('left'),
    ppt_next: tap('right'),
    ppt_first: tap('home'),
    ppt_last: tap('end'),
    ppt_black: tap('b'),
    ppt_white: tap('w'),
    ppt_end: tap('escape'),

    /* --- FARE --- */
    mouse_up: mouse(0, -MOUSE_STEP),
    mouse_down: mouse(0, MOUSE_STEP),
    mouse_left: mouse(-MOUSE_STEP, 0),
    mouse_right: mouse(MOUSE_STEP, 0),
    click_left: () => {
      robot.mouseClick('left');
    },
    click_right: () => {
      robot.mouseClick('right');
    },
    click_double: () => {
      robot.mouseClick('left', true);
    },
    click_middle: () => {
      robot.mouseClick('middle');
    },
    scroll_up: scroll(1),
    scroll_down: scroll(-1),

    /* --- VS CODE --- */
    code_palette: combo(['control', 'shift'], 'p'),
    code_quickopen: combo(['control'], 'p'),
    code_panel: combo(['control'], 'j'),
    code_sidebar: combo(['control'], 'b'),
    code_find_all: combo(['control', 'shift'], 'f'),
    code_format: combo(['shift', 'alt'], 'f'),
    code_comment: chord(() => keyCombo(['control'], 'c')), // Ctrl+K Ctrl+C
    code_uncomment: chord(() => keyCombo(['control'], 'u')), // Ctrl+K Ctrl+U
    code_goto_line: combo(['control'], 'g'),
    code_rename: tap('f2'),
    code_definition: tap('f12'),
    code_run: tap('f5'),
    code_stop: combo(['shift'], 'f5'),
    code_save_all: chord(() => robot.keyTap('s')), // Ctrl+K S
    code_line_up: combo(['alt'], 'up'),
    code_line_down: combo(['alt'], 'down'),
    code_dup_down: combo(['shift', 'alt'], 'down'),
    code_del_line: combo(['control', 'shift'], 'k'),
    code_extensions: combo(['control', 'shift'], 'x'),
    code_problems: combo(['control', 'shift'], 'm'),
    code_zen: chord(() => robot.keyTap('z')), // Ctrl+K Z
  };
}

/* ------------------------------------------------------------------ */
/*  Arka plan servisleri (sunucu açılırken bir kez başlatılır)          */
/* ------------------------------------------------------------------ */
let bgStarted = false;
function startBackground() {
  if (bgStarted) return;
  bgStarted = true;
  setInterval(sampleCpu, 2000);
  sampleBattery();
  sampleDisk();
  setInterval(() => {
    if (!noBattery) sampleBattery();
  }, 60000);
  setInterval(sampleDisk, 120000);
  startAudioWorker();
}

process.on('exit', () => {
  try {
    if (keepAwakePs) keepAwakePs.kill();
    if (audio.ps) audio.ps.kill();
  } catch (e) {}
});

module.exports = { createActions, psRun, psExec, getStats, startBackground };