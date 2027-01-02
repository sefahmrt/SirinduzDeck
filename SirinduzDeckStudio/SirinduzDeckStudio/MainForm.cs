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

        private readonly StudioApiClient _apiClient = new();
        private readonly ProcessManager _processManager;
        private AppConfig _config = new();
        private string _localIp = "127.0.0.1";
        private bool _forceExit;
        private DeviceInfo? _selectedDevice;
        public DeviceInfo? SelectedDevice => _selectedDevice;
        private readonly System.Windows.Forms.Timer _statusPollTimer = new() { Interval = 2500 };
        private bool _pollingStatus;
        private bool _refreshingDevices;
        private string _lastOnlineSignature = string.Empty;

        public MainForm()
        {
            _processManager = new ProcessManager(_apiClient);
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
                try
                {
                    SelectNav(btnNavLauncher, "Başlatıcı", LauncherView);
                    await LauncherView.EnsureWebViewAsync(_config.ServerProjectPath);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Başlatıcı görünümü yüklenirken hata oluştu", ex);
                }
            };
            btnNavHomeEditor.Click += async (_, _) =>
            {
                try
                {
                    SelectNav(btnNavHomeEditor, "Ana Sayfa", HomeEditorView);
                    await HomeEditorView.LoadContextAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Ana Sayfa düzenleyici yüklenirken hata oluştu", ex);
                }
            };
            btnNavMacros.Click += async (_, _) =>
            {
                try
                {
                    SelectNav(btnNavMacros, "Makrolar", MacroStudioView);
                    await MacroStudioView.LoadContextAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Makro stüdyosu yüklenirken hata oluştu", ex);
                }
            };
            btnNavSettings.Click += async (_, _) =>
            {
                try
                {
                    SelectNav(btnNavSettings, "Ayarlar", SettingsView);
                    await SettingsView.LoadContextAsync(_apiClient, _config.ServerProjectPath, _config.ServerPort, SelectedDevice);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Ayarlar görünümü yüklenirken hata oluştu", ex);
                }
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
            _statusPollTimer.Tick += async (_, _) =>
            {
                if (_pollingStatus || IsDisposed) return;
                _pollingStatus = true;
                try
                {
                    await _processManager.SyncExternalStatesAsync(_config.ServerPort);
                    if (IsDisposed) return;
                    if (_processManager.IsServerRunning)
                    {
                        await RefreshDevicesAsync(forcePush: false);
                    }
                    else
                    {
                        await ClearActiveDeviceAsync();
                    }
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Durum yoklaması sırasında hata oluştu", ex);
                }
                finally
                {
                    _pollingStatus = false;
                }
            };
            _statusPollTimer.Start();

            _ = InitializeServerStateAsync();
        }

        private async Task InitializeServerStateAsync()
        {
            try
            {
                await _processManager.SyncExternalStatesAsync(_config.ServerPort, forceNotify: true);
                if (IsDisposed) return;
                if (_config.AutoStartServer && _processManager.ServerState == ServiceState.Stopped)
                {
                    await _processManager.StartServerAsync(_config.ServerProjectPath, _config.ServerPort);
                }
            }
            catch (Exception ex)
            {
                LogUiError("server", "Başlangıç durum kontrolü sırasında hata oluştu", ex);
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
            LauncherView.ServerStartRequested += async () =>
            {
                try
                {
                    if (_processManager.ServerState != ServiceState.Stopped) await _processManager.StopServerAsync();
                    else await _processManager.StartServerAsync(_config.ServerProjectPath, _config.ServerPort);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Sunucu işlemi sırasında hata oluştu", ex);
                }
            };
            LauncherView.ServerRestartRequested += async () =>
            {
                try
                {
                    await _processManager.RestartServerAsync(_config.ServerProjectPath, _config.ServerPort);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Sunucu yeniden başlatılırken hata oluştu", ex);
                }
            };
            LauncherView.ExpoRestartRequested += async clearCache =>
            {
                try
                {
                    await _processManager.RestartExpoAsync(_config.MobileProjectPath, clearCache);
                }
                catch (Exception ex)
                {
                    LogUiError("expo", "Expo yeniden başlatılırken hata oluştu", ex);
                }
            };
            LauncherView.ExpoStartRequested += async clearCache =>
            {
                try
                {
                    if (_processManager.ExpoState != ServiceState.Stopped) await _processManager.StopExpoAsync();
                    else await _processManager.StartExpoAsync(_config.MobileProjectPath, clearCache);
                }
                catch (Exception ex)
                {
                    LogUiError("expo", "Expo işlemi sırasında hata oluştu", ex);
                }
            };
            LauncherView.OpenFolderRequested += tab => OpenProjectFolder(tab);

            SettingsView.btnSaveSettings.Click += async (_, _) =>
            {
                try
                {
                    SettingsView.ApplyToConfig(_config);
                    bool saved = _config.Save(out string? saveError);
                    ApplyConfigToUi();
                    await _processManager.SyncExternalStatesAsync(_config.ServerPort, forceNotify: true);
                    if (saved)
                    {
                        SettingsView.ShowSavedMessage("Ayarlar kaydedildi.");
                    }
                    else
                    {
                        string detail = string.IsNullOrWhiteSpace(saveError) ? "Bilinmeyen disk hatası." : saveError;
                        LauncherView.AppendLog("server", $"Ayarlar kaydedilemedi: {detail}", Theme.PillRedText);
                        SettingsView.ShowSavedMessage("Ayarlar kaydedilemedi.");
                    }
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Ayarlar kaydedilirken hata oluştu", ex);
                }
            };

            HomeEditorView.DevicesRefreshRequested += () => RefreshDevicesAsync(forcePush: true);
            MacroStudioView.DevicesRefreshRequested += () => RefreshDevicesAsync(forcePush: true);
            SettingsView.DevicesRefreshRequested += () => RefreshDevicesAsync(forcePush: true);

            _processManager.LogReceived += (tab, line, isError) => RunOnUi(() =>
            {
                Color color = isError ? Theme.PillRedText : Theme.TextPrimary;
                LauncherView.AppendLog(tab, line, color);
            });

            _processManager.StatusChanged += (tab, state) => RunOnUi(() =>
            {
                Color amberColor = Color.FromArgb(245, 158, 11);
                if (tab == "server")
                {
                    LauncherView.SetServerState(state);
                    if (state == ServiceState.Running)
                    {
                        lblQuickServerStatus.Text = "●  Sunucu: Çalışıyor";
                        lblQuickServerStatus.ForeColor = Theme.PillGreenText;
                        _ = DelayedRefreshDevicesAsync();
                    }
                    else if (state == ServiceState.Starting)
                    {
                        lblQuickServerStatus.Text = "●  Sunucu: Başlatılıyor...";
                        lblQuickServerStatus.ForeColor = amberColor;
                    }
                    else if (_processManager.HasServerPortConflict)
                    {
                        lblQuickServerStatus.Text = "●  Sunucu: Port Çakışması";
                        lblQuickServerStatus.ForeColor = Theme.PillRedText;
                        _ = ClearActiveDeviceAsync();
                    }
                    else
                    {
                        lblQuickServerStatus.Text = "●  Sunucu: Kapalı";
                        lblQuickServerStatus.ForeColor = Theme.TextMuted;
                        _ = ClearActiveDeviceAsync();
                    }
                }
                else
                {
                    LauncherView.SetExpoState(state);
                    if (state == ServiceState.Running)
                    {
                        if (string.IsNullOrWhiteSpace(LauncherView.CurrentQrUrl))
                        {
                            LauncherView.UpdateConnectionQr($"exp://{_localIp}:{_processManager.ActiveExpoPort}");
                        }
                        lblQuickExpoStatus.Text = "●  Expo: Çalışıyor";
                        lblQuickExpoStatus.ForeColor = Theme.PillGreenText;
                    }
                    else if (state == ServiceState.Starting)
                    {
                        lblQuickExpoStatus.Text = "●  Expo: Başlatılıyor...";
                        lblQuickExpoStatus.ForeColor = amberColor;
                    }
                    else if (_processManager.HasExpoPortConflict)
                    {
                        lblQuickExpoStatus.Text = "●  Expo: Port Çakışması";
                        lblQuickExpoStatus.ForeColor = Theme.PillRedText;
                    }
                    else
                    {
                        lblQuickExpoStatus.Text = "●  Expo: Kapalı";
                        lblQuickExpoStatus.ForeColor = Theme.TextMuted;
                    }
                }
            });

            _processManager.ExpoUrlDetected += url => RunOnUi(() =>
            {
                LauncherView.UpdateConnectionQr(url);
            });

            btnRefreshDevices.Click += async (_, _) =>
            {
                try
                {
                    ContextGate.Invalidate();
                    await RefreshDevicesAsync(forcePush: true);
                }
                catch (Exception ex)
                {
                    LogUiError("server", "Cihaz listesi yenilenirken hata oluştu", ex);
                }
            };
        }

        private void ApplyConfigToUi()
        {
            _apiClient.ServerDir = _config.ServerProjectPath;
            LauncherView.SetServerInfo(_config.ServerPort, _localIp, _config.ServerProjectPath);
            LauncherView.SetDeveloperMode(_config.DeveloperMode);
            if (_processManager.IsExpoRunning && _config.DeveloperMode && string.IsNullOrWhiteSpace(LauncherView.CurrentQrUrl))
            {
                LauncherView.UpdateConnectionQr($"exp://{_localIp}:{_processManager.ActiveExpoPort}");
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
            try
            {
                if (InvokeRequired)
                {
                    BeginInvoke(new Action(() =>
                    {
                        if (IsDisposed) return;
                        try
                        {
                            action();
                        }
                        catch (Exception ex)
                        {
                            LogUiError("server", "Arayüz güncellemesi sırasında hata oluştu", ex);
                        }
                    }));
                }
                else
                {
                    action();
                }
            }
            catch (ObjectDisposedException)
            {
            }
            catch (InvalidOperationException)
            {
            }
        }

        private void LogUiError(string tab, string message, Exception ex)
        {
            try
            {
                if (IsDisposed || LauncherView == null || LauncherView.IsDisposed) return;
                string detail = string.IsNullOrWhiteSpace(ex.Message) ? ex.GetType().Name : ex.Message;
                if (InvokeRequired)
                {
                    if (!IsHandleCreated) return;
                    BeginInvoke(new Action(() =>
                    {
                        if (!IsDisposed && LauncherView != null && !LauncherView.IsDisposed)
                        {
                            LauncherView.AppendLog(tab, $"{message}: {detail}", Theme.PillRedText);
                        }
                    }));
                }
                else
                {
                    LauncherView.AppendLog(tab, $"{message}: {detail}", Theme.PillRedText);
                }
            }
            catch
            {
            }
        }

        private async Task DelayedRefreshDevicesAsync()
        {
            try
            {
                await Task.Delay(1200);
                if (IsDisposed) return;
                await RefreshDevicesAsync(forcePush: true);
            }
            catch (Exception ex)
            {
                LogUiError("server", "Gecikmeli cihaz yenileme sırasında hata oluştu", ex);
            }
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

                List<DeviceInfo> online = devices
                    .Where(d => d.Online)
                    .OrderBy(d => d.DeviceId, StringComparer.OrdinalIgnoreCase)
                    .ToList();

                if (online.Count > 0)
                {
                    string? currentSelectedId = _selectedDevice?.DeviceId;
                    DeviceInfo? preserved = !string.IsNullOrWhiteSpace(currentSelectedId)
                        ? online.FirstOrDefault(d => string.Equals(d.DeviceId, currentSelectedId, StringComparison.OrdinalIgnoreCase))
                        : null;
                    _selectedDevice = preserved ?? online[0];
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

                string selectedId = _selectedDevice?.DeviceId ?? string.Empty;
                string signature = $"{selectedId}::{string.Join("|", online.Select(d => $"{d.DeviceId}:{d.Name}:{d.Platform}"))}";

                if (forcePush || !string.Equals(signature, _lastOnlineSignature, StringComparison.Ordinal))
                {
                    _lastOnlineSignature = signature;
                    await UpdateEditorsAsync(SelectedDevice);
                }
            }
            catch (Exception ex)
            {
                LogUiError("server", "Cihaz listesi alınırken hata oluştu", ex);
            }
            finally
            {
                _refreshingDevices = false;
            }
        }

        private async Task SafeUpdateEditorAsync(Func<Task> updateAction, string editorName)
        {
            if (IsDisposed) return;
            try
            {
                await updateAction();
            }
            catch (Exception ex)
            {
                LogUiError("server", $"{editorName} güncellenirken hata oluştu", ex);
            }
        }

        private Task UpdateEditorsAsync(DeviceInfo? device) => Task.WhenAll(
            SafeUpdateEditorAsync(() => HomeEditorView.UpdateActiveDeviceAsync(device, _config.ServerPort), "Ana Sayfa düzenleyici"),
            SafeUpdateEditorAsync(() => MacroStudioView.UpdateActiveDeviceAsync(device, _config.ServerPort), "Makro stüdyosu"),
            SafeUpdateEditorAsync(() => SettingsView.UpdateActiveDeviceAsync(device, _config.ServerPort), "Ayarlar görünümü"));

        private async Task ClearActiveDeviceAsync()
        {
            try
            {
                if (IsDisposed) return;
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
            catch (Exception ex)
            {
                LogUiError("server", "Aktif cihaz temizlenirken hata oluştu", ex);
            }
        }
    }
}
