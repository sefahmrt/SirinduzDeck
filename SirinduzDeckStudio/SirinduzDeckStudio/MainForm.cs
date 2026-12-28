using System.Diagnostics;
using System.Runtime.InteropServices;
using SirinduzDeckStudio.Controls;
using SirinduzDeckStudio.Services;
using SirinduzDeckStudio.Views;

namespace SirinduzDeckStudio
{
    public partial class MainForm : Form
    {
        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public LauncherView LauncherView { get; private set; } = null!;
        public SettingsView SettingsView { get; private set; } = null!;
        public HomeEditorView HomeEditorView { get; private set; } = null!;
        public MacroStudioView MacroStudioView { get; private set; } = null!;

        private readonly ProcessManager _processManager = new();
        private AppConfig _config = new();
        private string _localIp = "127.0.0.1";
        private bool _forceExit;
        private readonly StudioApiClient _apiClient = new();
        private DeviceInfo? _selectedDevice;
        public DeviceInfo? SelectedDevice => _selectedDevice;
        private readonly System.Windows.Forms.Timer _statusPollTimer = new() { Interval = 2500 };
        private bool _refreshingDevices;
        private string _lastOnlineSignature = string.Empty;

        public MainForm()
        {
            InitializeComponent();
            Theme.EnableDoubleBuffer(pnlSidebar);
            Theme.EnableDoubleBuffer(pnlTopBar);
            Theme.EnableDoubleBuffer(pnlContent);
            pnlSidebar.Paint += PnlSidebar_Paint;
            pnlTopBar.Paint += PnlTopBar_Paint;
            pnlContent.Paint += PnlContent_Paint;
            Resize += (_, _) =>
            {
                if (WindowState == FormWindowState.Minimized || !IsHandleCreated) return;
                pnlSidebar.Invalidate();
                pnlTopBar.Invalidate();
                pnlContent.Invalidate();
            };
            btnNavLauncher.Click += async (_, _) =>
            {
                SelectNav(btnNavLauncher, "Başlatıcı", LauncherView);
                await LauncherView.EnsureWebViewAsync(_config.ServerProjectPath);
            };
            btnNavHomeEditor.Click += async (_, _) =>
            {
                SelectNav(btnNavHomeEditor, "Ana Sayfa", HomeEditorView);
                await HomeEditorView.LoadContextAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice);
            };
            btnNavMacros.Click += async (_, _) =>
            {
                SelectNav(btnNavMacros, "Makrolar", MacroStudioView);
                await MacroStudioView.LoadContextAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice);
            };
            btnNavSettings.Click += async (_, _) =>
            {
                SelectNav(btnNavSettings, "Ayarlar", SettingsView);
                await SettingsView.LoadContextAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice);
            };
            miTrayShow.Click += (_, _) => ShowFromTray();
            miTrayExit.Click += MiTrayExit_Click;
            trayIcon.DoubleClick += (_, _) => ShowFromTray();
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            if (!DesignMode)
            {
                int dark = 1;
                _ = DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));
                int corners = 2;
                _ = DwmSetWindowAttribute(Handle, 33, ref corners, sizeof(int));
                int borderColor = 0x00443428;
                _ = DwmSetWindowAttribute(Handle, 34, ref borderColor, sizeof(int));
                int captionColor = 0x00160E0B;
                _ = DwmSetWindowAttribute(Handle, 35, ref captionColor, sizeof(int));
                int backdrop = 2;
                _ = DwmSetWindowAttribute(Handle, 38, ref backdrop, sizeof(int));
            }
        }

        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            if (DesignMode) return;

            _config = AppConfig.Load();
            if (!string.IsNullOrWhiteSpace(_config.ServerProjectPath)) _ = SharedWebViewEnv.GetAsync();
            _localIp = ProcessManager.GetLocalIpAddress();

            LauncherView = new LauncherView();
            SettingsView = new SettingsView();
            HomeEditorView = new HomeEditorView();
            MacroStudioView = new MacroStudioView();

            pnlContent.Controls.Clear();
            foreach (UserControl view in new UserControl[] { LauncherView, HomeEditorView, MacroStudioView, SettingsView })
            {
                view.Dock = DockStyle.Fill;
                view.Bounds = pnlContent.ClientRectangle;
                view.Visible = false;
                pnlContent.Controls.Add(view);
            }

            SettingsView.LoadFromConfig(_config);
            ApplyConfigToUi();
            WireEvents();

            trayIcon.Icon = Icon ?? SystemIcons.Application;
            trayIcon.Visible = true;

            SelectNav(btnNavLauncher, "Başlatıcı", LauncherView);
            _processManager.SyncExternalStates(_config.ServerPort, forceNotify: true);
            _statusPollTimer.Tick += async (_, _) =>
            {
                _processManager.SyncExternalStates(_config.ServerPort);
                if (_processManager.IsServerRunning)
                {
                    await RefreshDevicesAsync(forcePush: false);
                }
            };
            _statusPollTimer.Start();

            if (_config.AutoStartServer)
            {
                _processManager.StartServer(_config.ServerProjectPath, _config.ServerPort);
            }
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            if (DesignMode) return;
            _ = PrewarmEditorsAsync();
        }

        private async Task PrewarmEditorsAsync()
        {
            if (string.IsNullOrWhiteSpace(_config.ServerProjectPath)) return;
            try
            {
                await Task.Yield();
                if (IsDisposed) return;
                await LauncherView.PrewarmAsync(_config.ServerProjectPath);
                if (IsDisposed) return;
                await Task.WhenAll(
                    HomeEditorView.PrewarmAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice),
                    MacroStudioView.PrewarmAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice),
                    SettingsView.PrewarmAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice));
            }
            catch
            {
            }
        }

        private void WireEvents()
        {
            LauncherView.ServerStartRequested += () => { if (LauncherView.IsServerRunning) _processManager.StopServer(); else _processManager.StartServer(_config.ServerProjectPath, _config.ServerPort); };
            LauncherView.ServerRestartRequested += async () => await _processManager.RestartServerAsync(_config.ServerProjectPath, _config.ServerPort);
            LauncherView.ExpoRestartRequested += async clearCache => await _processManager.RestartExpoAsync(_config.MobileProjectPath, clearCache);
            LauncherView.ExpoStartRequested += clearCache => { if (LauncherView.IsExpoRunning) _processManager.StopExpo(); else _processManager.StartExpo(_config.MobileProjectPath, clearCache); };
            LauncherView.OpenFolderRequested += tab => OpenProjectFolder(tab);

            SettingsView.btnSaveSettings.Click += (_, _) =>
            {
                SettingsView.ApplyToConfig(_config);
                _config.Save();
                ApplyConfigToUi();
                _processManager.SyncExternalStates(_config.ServerPort, forceNotify: true);
                SettingsView.ShowSavedMessage("Ayarlar kaydedildi.");
            };

            HomeEditorView.DevicesRefreshRequested += () => RefreshDevicesAsync(forcePush: true);
            MacroStudioView.DevicesRefreshRequested += () => RefreshDevicesAsync(forcePush: true);
            SettingsView.DevicesRefreshRequested += () => RefreshDevicesAsync(forcePush: true);

            _processManager.LogReceived += (tab, line, isError) => RunOnUi(() =>
            {
                Color color = isError ? Theme.PillRedText : Theme.TextPrimary;
                LauncherView.AppendLog(tab, line, color);
            });

            _processManager.StatusChanged += (tab, running) => RunOnUi(() =>
            {
                if (tab == "server")
                {
                    LauncherView.SetServerRunning(running);
                    lblQuickServerStatus.Text = running ? "●  Sunucu: Çalışıyor" : "●  Sunucu: Kapalı";
                    lblQuickServerStatus.ForeColor = running ? Theme.PillGreenText : Theme.TextMuted;
                    if (running)
                    {
                        _ = Task.Delay(1200).ContinueWith(_ => RunOnUi(async () => await RefreshDevicesAsync(forcePush: true)));
                    }
                    else
                    {
                        _ = ClearActiveDeviceAsync();
                    }
                }
                else
                {
                    LauncherView.SetExpoRunning(running);
                    if (running)
                    {
                        LauncherView.UpdateConnectionQr($"exp://{_localIp}:8081");
                    }
                    lblQuickExpoStatus.Text = running ? "●  Expo: Çalışıyor" : "●  Expo: Kapalı";
                    lblQuickExpoStatus.ForeColor = running ? Theme.PillGreenText : Theme.TextMuted;
                }
            });

            _processManager.ExpoUrlDetected += url => RunOnUi(() =>
            {
                LauncherView.UpdateConnectionQr(url);
            });

            btnRefreshDevices.Click += async (_, _) =>
            {
                ContextGate.Invalidate();
                await RefreshDevicesAsync(forcePush: true);
            };
        }

        private void ApplyConfigToUi()
        {
            _apiClient.ServerDir = _config.ServerProjectPath;
            LauncherView.SetServerInfo(_config.ServerPort, _localIp, _config.ServerProjectPath);
            LauncherView.SetDeveloperMode(_config.DeveloperMode);
            if (_processManager.IsExpoRunning && _config.DeveloperMode)
            {
                LauncherView.UpdateConnectionQr($"exp://{_localIp}:8081");
            }
        }

        private void OpenProjectFolder(string tab)
        {
            string targetDir = tab == "expo"
                ? _config.MobileProjectPath
                : _config.ServerProjectPath;

            if (string.IsNullOrWhiteSpace(targetDir) || !Directory.Exists(targetDir))
            {
                LauncherView.AppendLog(tab, "Klasör yolu tanımlı değil veya bulunamadı.", Theme.PillRedText);
                return;
            }

            Process.Start(new ProcessStartInfo("explorer.exe", targetDir) { UseShellExecute = true });
        }

        private void RunOnUi(Action action)
        {
            if (IsDisposed || !IsHandleCreated) return;
            if (InvokeRequired) BeginInvoke(action);
            else action();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!_forceExit && _config.MinimizeToTray && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                return;
            }
            _statusPollTimer.Stop();
            _statusPollTimer.Dispose();
            _processManager.Dispose();
            _apiClient.Dispose();
            trayIcon.Visible = false;
            base.OnFormClosing(e);
        }

        private void PnlSidebar_Paint(object? sender, PaintEventArgs e)
        {
            Theme.PaintAmbientBackdrop(pnlSidebar, e.Graphics, glassPanelTint: true);
            using Pen p = new(Theme.GlassBorder, 1);
            e.Graphics.DrawLine(p, pnlSidebar.Width - 1, 0, pnlSidebar.Width - 1, pnlSidebar.Height);
        }

        private void PnlTopBar_Paint(object? sender, PaintEventArgs e)
        {
            Theme.PaintAmbientBackdrop(pnlTopBar, e.Graphics, glassPanelTint: true);
            using Pen p = new(Theme.GlassBorder, 1);
            e.Graphics.DrawLine(p, 0, pnlTopBar.Height - 1, pnlTopBar.Width, pnlTopBar.Height - 1);
        }

        private void PnlContent_Paint(object? sender, PaintEventArgs e)
        {
            Theme.PaintAmbientBackdrop(pnlContent, e.Graphics, glassPanelTint: false);
        }

        private void MiTrayExit_Click(object? sender, EventArgs e)
        {
            _forceExit = true;
            trayIcon.Visible = false;
            Close();
        }

        private void ShowFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
        }

        private void SelectNav(RadiusButton activeBtn, string title, UserControl view)
        {
            if (view == null) return;
            if (view.Visible && lblPageTitle.Text == title) return;

            foreach (RadiusButton btn in new[] { btnNavLauncher, btnNavHomeEditor, btnNavMacros, btnNavSettings })
            {
                bool active = btn == activeBtn;
                Color targetFill = active ? Theme.Blue : Color.Transparent;
                Color targetHover = active ? Theme.BlueHover : Theme.BgSecondary;
                Color targetFore = active ? Theme.TextPrimary : Theme.TextMuted;

                if (btn.FillColor != targetFill) btn.FillColor = targetFill;
                if (btn.HoverColor != targetHover) btn.HoverColor = targetHover;
                if (btn.ForeColor != targetFore) btn.ForeColor = targetFore;
            }

            lblPageTitle.Text = title;

            pnlContent.SuspendLayout();
            try
            {
                foreach (UserControl candidate in new UserControl[] { LauncherView, HomeEditorView, MacroStudioView, SettingsView })
                {
                    if (candidate == null || candidate == view) continue;
                    candidate.Visible = false;
                }

                view.Visible = true;
                view.BringToFront();
            }
            finally
            {
                pnlContent.ResumeLayout(true);
            }

            pnlContent.Invalidate(true);
            view.Refresh();
        }

        private async Task RefreshDevicesAsync(bool forcePush = true)
        {
            if (_refreshingDevices || IsDisposed) return;
            _refreshingDevices = true;

            try
            {
                if (!_processManager.IsServerRunning)
                {
                    await ClearActiveDeviceAsync();
                    return;
                }

                List<DeviceInfo> devices = await _apiClient.GetDevicesAsync(_config.ServerPort);
                if (IsDisposed) return;

                List<DeviceInfo> online = devices.Where(d => d.Online).ToList();
                string signature = string.Join("|", online.Select(d => $"{d.DeviceId}:{d.Name}:{d.Platform}"));

                if (online.Count > 0)
                {
                    _selectedDevice = online[0];
                    lblActiveDevice.Text = string.Join(", ", online.Select(d => d.Name));
                    lblActiveDevice.ForeColor = Color.FromArgb(243, 244, 246);
                    lblDeviceDot.ForeColor = Theme.PillGreenText;
                }
                else
                {
                    _selectedDevice = null;
                    lblActiveDevice.Text = "Cihaz Bekleniyor...";
                    lblActiveDevice.ForeColor = Theme.TextMuted;
                    lblDeviceDot.ForeColor = Theme.TextMuted;
                }

                if (forcePush || !string.Equals(signature, _lastOnlineSignature, StringComparison.Ordinal))
                {
                    _lastOnlineSignature = signature;
                    await UpdateEditorsAsync(SelectedDevice);
                }
            }
            finally
            {
                _refreshingDevices = false;
            }
        }

        private Task UpdateEditorsAsync(DeviceInfo? device) => Task.WhenAll(
            HomeEditorView.UpdateActiveDeviceAsync(device, _config.ServerPort),
            MacroStudioView.UpdateActiveDeviceAsync(device, _config.ServerPort),
            SettingsView.UpdateActiveDeviceAsync(device, _config.ServerPort));

        private async Task ClearActiveDeviceAsync()
        {
            bool hadDevice = _selectedDevice != null || !string.IsNullOrEmpty(_lastOnlineSignature);
            _selectedDevice = null;
            _lastOnlineSignature = string.Empty;
            lblActiveDevice.Text = "Cihaz Bekleniyor...";
            lblActiveDevice.ForeColor = Theme.TextMuted;
            lblDeviceDot.ForeColor = Theme.TextMuted;

            if (hadDevice)
            {
                await UpdateEditorsAsync(null);
            }
        }
    }
}
